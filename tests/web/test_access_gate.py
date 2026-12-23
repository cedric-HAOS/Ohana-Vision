"""What HTTP and HTTPS let through once the login is active."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from ohana_vision.access import AccessStore
from ohana_vision.configuration import ApplicationConfiguration, SecurityConfiguration
from ohana_vision.web import create_app
from ohana_vision.web.access_gate import COOKIE_NAME
from ohana_vision.web.bootstrap import build_application_context

PASSWORD = "mot de passe d'essai"
SECURE = "https://vision.ohana.lan:8443"
PLAIN = "http://192.168.1.10:8000"
REBOOT = "/api/administration/agent/system-updates/reboot"


class FakeAgent:
    def __init__(self) -> None:
        self.calls = 0

    def request_system_update(self, _action: str) -> dict[str, str]:
        self.calls += 1
        return {"status": "requested"}


class Vision:
    def __init__(self, directory: Path) -> None:
        self.authority = directory / "ca.crt"
        self.authority.write_text("CERTIFICATE", encoding="utf-8")
        security = SecurityConfiguration(
            database_path=directory / "access.db", authority_file=self.authority
        )
        self.agent = FakeAgent()
        self.app = create_app(
            context=build_application_context(),
            configuration=ApplicationConfiguration(security=security),
            administration_client=self.agent,  # type: ignore[arg-type]
        )
        self.store = AccessStore(security.database_path)
        self.store.set_password(PASSWORD)

    def client(self, base_url: str, address: str = "192.168.1.50") -> TestClient:
        return TestClient(
            self.app,
            base_url=base_url,
            client=(address, 50000),
            follow_redirects=False,
        )

    def logged_in(self) -> TestClient:
        client = self.client(SECURE)
        answer = client.post("/api/session", json={"password": PASSWORD})
        assert answer.status_code == 204
        return client


@pytest.fixture
def vision(tmp_path: Path) -> Vision:
    return Vision(tmp_path)


def test_every_route_needs_a_session_unless_listed(vision: Vision) -> None:
    """A route added later is protected without anyone thinking about it."""
    client = vision.client(SECURE)
    reachable = set()
    for path, operations in vision.app.openapi()["paths"].items():
        concrete = path.replace("{", "").replace("}", "")
        for method in operations:
            answer = client.request(method, concrete)
            if answer.headers.get("x-ohana-login") == "required":
                assert answer.status_code == 401
            elif answer.headers.get("location") != "/login":
                reachable.add(path)

    assert {path for path in reachable if not path.startswith("/api/shizune/")} == {
        "/api/session",
        "/api/runtime/vitals",
    }
    assert client.get("/route/added/later").headers["location"] == "/login"
    assert vision.agent.calls == 0


def test_login_opens_vision_and_logout_closes_it(vision: Vision) -> None:
    client = vision.logged_in()

    assert client.get("/ui/").status_code == 200
    assert client.post(REBOOT).status_code == 200
    with client.websocket_connect("wss://vision.ohana.lan:8443/ws") as socket:
        assert socket.receive_json()["type"] == "connected"

    stolen = client.cookies[COOKIE_NAME]
    assert client.delete("/api/session").status_code == 204
    assert COOKIE_NAME not in client.cookies
    answer = client.post(REBOOT, headers={"Cookie": f"{COOKIE_NAME}={stolen}"})
    assert answer.status_code == 401
    assert vision.agent.calls == 1


def test_cookie_is_kept_from_scripts_and_plain_http(vision: Vision) -> None:
    client = vision.client(SECURE)
    cookie = client.post("/api/session", json={"password": PASSWORD}).headers[
        "set-cookie"
    ]

    assert cookie.startswith("__Host-")
    for attribute in (
        "Secure",
        "HttpOnly",
        "SameSite=Lax",
        "Path=/",
        "Max-Age=2592000",
    ):
        assert attribute in cookie


@pytest.mark.parametrize(
    "cookie", ["", "x", f"{COOKIE_NAME}=", f"{COOKIE_NAME}=invented", "=;;=\x7f"]
)
def test_wrong_cookie_is_refused(vision: Vision, cookie: str) -> None:
    client = vision.client(SECURE)

    assert client.post(REBOOT, headers={"Cookie": cookie}).status_code == 401
    assert vision.agent.calls == 0


def test_wrong_passwords_are_slowed_down(vision: Vision) -> None:
    client = vision.client(SECURE)
    for _ in range(6):
        answer = client.post("/api/session", json={"password": "faux"})
        assert answer.status_code == 401
        assert "x-ohana-login" not in answer.headers

    blocked = client.post("/api/session", json={"password": PASSWORD})
    assert blocked.status_code == 429
    assert int(blocked.headers["retry-after"]) >= 1

    other = vision.client(SECURE, address="192.168.1.51")
    assert other.post("/api/session", json={"password": PASSWORD}).status_code == 204


def test_another_site_cannot_use_an_open_session(vision: Vision) -> None:
    client = vision.logged_in()

    answer = client.post(REBOOT, headers={"Origin": "https://example.com"})

    assert answer.status_code == 403
    assert vision.agent.calls == 0


def test_page_without_session_leads_to_the_login(vision: Vision) -> None:
    client = vision.client(SECURE)

    for path in ("/", "/ui/", "/ui/index.html"):
        answer = client.get(path)
        assert (answer.status_code, answer.headers["location"]) == (303, "/login")
    assert "Mot de passe" in client.get("/login").text
    assert client.get("/ui/login.js").status_code == 200


def test_websocket_needs_a_session(vision: Vision) -> None:
    with (
        pytest.raises(WebSocketDisconnect),
        vision.client(SECURE).websocket_connect("wss://vision.ohana.lan:8443/ws"),
    ):
        pass


def test_shizune_keeps_its_own_credential(vision: Vision) -> None:
    answer = vision.client(SECURE).get("/api/shizune/summary")

    assert answer.status_code == 401
    assert "x-ohana-login" not in answer.headers


def test_plain_http_only_serves_the_programs(vision: Vision) -> None:
    house = vision.client(PLAIN)
    agent = vision.client("http://127.0.0.1:8000", address="127.0.0.1")

    assert house.get("/api/runtime/vitals").status_code == 200
    assert house.get("/ohana-vision-ca.crt").text == "CERTIFICATE"
    assert agent.get("/api/version").status_code == 200
    # 422: the empty body reached the route.
    assert agent.post("/api/observations", json={}).status_code == 422
    assert agent.put("/api/infrastructure", json={}).status_code == 422

    assert house.get("/api/version").status_code == 403
    assert house.post("/api/observations", json={}).status_code == 403
    assert house.put("/api/infrastructure", json={}).status_code == 403
    for client in (house, agent):
        assert client.post(REBOOT).status_code == 403
        assert client.post("/api/session", json={"password": PASSWORD}).is_error
        assert client.get("/api/shizune/summary").status_code == 403
        assert client.get("/api/observations").status_code == 403
        with pytest.raises(WebSocketDisconnect), client.websocket_connect("/ws"):
            pass
    assert vision.agent.calls == 0


def test_session_is_worthless_in_plain_http(vision: Vision) -> None:
    token = vision.store.open_session()

    answer = vision.client(PLAIN).post(
        REBOOT, headers={"Cookie": f"{COOKIE_NAME}={token}"}
    )

    assert answer.status_code == 403


@pytest.mark.parametrize(
    ("path", "target"),
    [
        ("/", "/"),
        ("/ui/?a=1&b=2", "/ui/?a=1&b=2"),
        ("/shizune/", "/shizune/"),
        ("/%0d%0aSet-Cookie:x", "/%0D%0ASet-Cookie%3Ax"),
        ("//example.com/", "//example.com/"),
    ],
)
def test_browser_is_sent_to_https(vision: Vision, path: str, target: str) -> None:
    answer = vision.client(PLAIN).get(PLAIN + path)

    assert answer.status_code == 307
    assert answer.headers["location"] == SECURE + target
    assert "strict-transport-security" not in answer.headers


def test_without_the_section_nothing_changes() -> None:
    app = create_app()
    client = TestClient(app, base_url=PLAIN, follow_redirects=False)

    assert client.get("/ui/").status_code == 200
    assert client.get("/api/session").json() == {
        "required": False,
        "password_defined": False,
    }
    assert client.post("/api/session", json={"password": "x"}).status_code == 409
    assert client.get("/ohana-vision-ca.crt").status_code == 404


def test_missing_password_says_what_to_do(tmp_path: Path) -> None:
    security = SecurityConfiguration(database_path=tmp_path / "access.db")
    app = create_app(configuration=ApplicationConfiguration(security=security))
    client = TestClient(app, base_url=SECURE)

    answer = client.post("/api/session", json={"password": ""})

    assert answer.status_code == 409
    assert "ohana vision-access" in answer.json()["detail"]
