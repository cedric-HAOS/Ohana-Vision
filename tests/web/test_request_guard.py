"""Requests that another website sends through the user's browser."""

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from ohana_vision.configuration import ApplicationConfiguration, WebConfiguration
from ohana_vision.web import create_app

VISION = "http://192.168.1.10:8000"
REBOOT = "/api/administration/agent/system-updates/reboot"


class FakeAgent:
    def __init__(self) -> None:
        self.reboots = 0

    def request_system_reboot(self, *_args) -> dict[str, str]:
        self.reboots += 1
        return {"status": "requested"}

    def __getattr__(self, name: str):
        return self.request_system_reboot


def make_client(base_url: str = VISION, **web) -> tuple[TestClient, FakeAgent]:
    agent = FakeAgent()
    app = create_app(
        administration_client=agent,  # type: ignore[arg-type]
        configuration=ApplicationConfiguration(web=WebConfiguration(**web)),
    )
    return TestClient(app, base_url=base_url), agent


@pytest.mark.parametrize(
    "headers",
    [
        {"Origin": "https://example.com"},
        {"Origin": "http://192.168.1.10:8123"},
        {"Origin": "null"},
        {"Origin": "http://[broken"},
        {"Sec-Fetch-Site": "cross-site"},
        {"Sec-Fetch-Site": "same-site"},
    ],
)
def test_another_site_cannot_reboot_the_host(headers: dict[str, str]) -> None:
    client, agent = make_client()

    response = client.post(REBOOT, headers=headers)

    assert response.status_code == 403
    assert response.json() == {"detail": "Requête envoyée par un autre site."}
    assert agent.reboots == 0


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Origin": VISION},
        {"Origin": VISION, "Sec-Fetch-Site": "same-origin"},
        {"Sec-Fetch-Site": "none"},
    ],
)
def test_vision_and_programs_still_act(headers: dict[str, str]) -> None:
    client, agent = make_client()

    assert client.post(REBOOT, headers=headers).status_code == 200
    assert agent.reboots == 1


@pytest.mark.parametrize("method", ["PUT", "DELETE", "PATCH"])
def test_every_writing_method_is_checked(method: str) -> None:
    client, _agent = make_client()

    response = client.request(
        method, "/api/infrastructure", headers={"Origin": "https://example.com"}
    )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "base_url",
    [
        "http://192.168.1.10:8000",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "http://infra-01:8000",
        "http://infra-01.ohana.lan:8000",
        "http://INFRA-01.ohana.lan.:8000",
        "http://infra-01.local:8000",
    ],
)
def test_vision_answers_on_its_private_addresses(base_url: str) -> None:
    client, _agent = make_client(base_url)

    assert client.get("/api/version").status_code == 200


@pytest.mark.parametrize("host", ["example.com:8000", "ohana.lan.example.com"])
def test_public_name_pointed_at_vision_reads_nothing(host: str) -> None:
    """DNS rebinding: Origin and Host agree, only the name betrays the page."""
    client, _agent = make_client()

    response = client.get(
        "/api/version", headers={"Host": host, "Origin": f"http://{host}"}
    )

    assert response.status_code == 403
    assert response.json() == {"detail": "Adresse de Vision non reconnue."}


def test_vision_answers_on_ipv6() -> None:
    client, _agent = make_client()

    assert client.get("/api/version", headers={"Host": "[::1]:8000"}).is_success


def test_public_name_can_be_allowed_by_configuration() -> None:
    client, agent = make_client(
        "http://vision.example.com", allowed_hosts=("Vision.example.com",)
    )

    response = client.post(REBOOT, headers={"Origin": "http://vision.example.com"})

    assert response.status_code == 200
    assert agent.reboots == 1


def test_websocket_is_refused_to_another_site() -> None:
    client, _agent = make_client()
    url = "ws://192.168.1.10:8000/ws"

    with (
        pytest.raises(WebSocketDisconnect),
        client.websocket_connect(url, headers={"Origin": "https://example.com"}),
    ):
        pass

    with client.websocket_connect(url, headers={"Origin": VISION}) as socket:
        assert socket.receive_json()["type"] == "connected"


def test_vision_cannot_be_framed_by_another_site() -> None:
    client, _agent = make_client()

    headers = client.get("/ui/").headers

    assert headers["content-security-policy"] == "frame-ancestors 'self'"
    assert headers["x-frame-options"] == "SAMEORIGIN"
    assert headers["cache-control"] == "no-cache"


def test_refusal_is_logged_without_the_query(caplog: pytest.LogCaptureFixture) -> None:
    client, _agent = make_client()

    with caplog.at_level("INFO", logger="ohana_vision.access"):
        client.post(f"{REBOOT}?token=secret", headers={"Origin": "https://example.com"})

    assert "un autre site" in caplog.text
    assert "secret" not in caplog.text
