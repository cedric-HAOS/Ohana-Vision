"""Who may reach what, once Vision is served in HTTPS behind a password.

HTTPS: everything needs a session, except the login page and what carries its own
credential (Shizune). HTTP stays open for the programs of the house only: Home
Assistant reads the vitals, the Agent of the same machine delivers its
observations. A browser arriving in HTTP is sent to the HTTPS address.
"""

import ipaddress
import json
import logging
from http.cookies import CookieError, SimpleCookie
from urllib.parse import quote

from starlette.datastructures import Headers

from ohana_vision.access import SESSION_SECONDS, AccessStore, SessionState
from ohana_vision.configuration import SecurityConfiguration

LOGGER = logging.getLogger("ohana_vision.access")

# `__Host-`: the browser only accepts it in HTTPS, for this exact host.
COOKIE_NAME = "__Host-ohana-vision"
AUTHORITY_PATH = "/ohana-vision-ca.crt"
READING = frozenset({"GET", "HEAD"})

# In both HTTP and HTTPS: no secret, and needed before any login.
ALWAYS_READABLE = frozenset({"/api/runtime/vitals", AUTHORITY_PATH})
# Requests of the Agent, only from the machine itself.
LOCAL_REQUESTS = frozenset(
    {
        ("POST", "/api/observations"),
        ("PUT", "/api/infrastructure"),
        ("GET", "/api/version"),
    }
)
UI_PAGES = frozenset({"/ui", "/ui/", "/ui/index.html"})


def session_cookie(token: str, *, max_age: int = SESSION_SECONDS) -> str:
    """`Lax`: a link to Vision opens it; writing still needs the same origin."""
    return (
        f"{COOKIE_NAME}={token}; Max-Age={max_age}; Path=/; "
        "Secure; HttpOnly; SameSite=Lax"
    )


def session_token(headers: Headers) -> str | None:
    try:
        morsel = SimpleCookie(headers.get("cookie", "")).get(COOKIE_NAME)
    except CookieError:
        return None
    return morsel.value if morsel is not None and morsel.value else None


class AccessGate:
    """ASGI wrapper refusing by default what is not listed above."""

    def __init__(
        self, app, *, security: SecurityConfiguration, store: AccessStore
    ) -> None:
        self.app = app
        self.store = store
        self.address = f"https://{security.public_name}:{security.https_port}"

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] not in {"http", "websocket"}:
            await self.app(scope, receive, send)
        elif scope["scheme"] in {"https", "wss"}:
            await self._secure(scope, receive, send)
        else:
            await self._plain(scope, receive, send)

    async def _plain(self, scope, receive, send) -> None:
        if scope["type"] == "websocket":
            await _close(receive, send)
            return
        method, path = scope["method"], scope["path"]
        reading = method in READING
        if (reading and path in ALWAYS_READABLE) or (
            (method, path) in LOCAL_REQUESTS and _is_local(scope)
        ):
            await self.app(scope, receive, send)
        elif reading and not path.startswith("/api/"):
            # No HSTS: it would also move port 8000 of this name to HTTPS.
            query = scope.get("query_string", b"").decode("latin-1")
            target = quote(path, safe="/") + (f"?{query}" if query else "")
            await _redirect(send, 307, self.address + target)
        else:
            await _refuse(send, 403, f"Vision s'ouvre maintenant sur {self.address}.")

    async def _secure(self, scope, receive, send) -> None:
        token = session_token(Headers(scope=scope))
        state = self.store.check_session(token) if token else SessionState.REFUSED

        if scope["type"] == "websocket":
            if state is SessionState.REFUSED:
                await _close(receive, send)
            else:
                await self.app(scope, receive, send)
            return

        if state is SessionState.RENEWED:
            send = _with_cookie(send, session_cookie(token))
        if state is not SessionState.REFUSED or _is_public(
            scope["method"], scope["path"]
        ):
            await self.app(scope, receive, send)
        elif scope["method"] in READING and not scope["path"].startswith("/api/"):
            await _redirect(send, 303, "/login")
        else:
            await _refuse(
                send,
                401,
                "Connexion à Vision requise.",
                # Tells the interface apart from a 401 relayed from the Agent.
                (b"x-ohana-login", b"required"),
            )


def _is_public(method: str, path: str) -> bool:
    if path == "/api/session" or path.startswith("/api/shizune/"):
        return True
    if method not in READING:
        return False
    return (
        path in ALWAYS_READABLE
        or path in {"/login", "/shizune"}
        or path.startswith("/shizune/")
        # The interface's files hold no data; its page leads to the login.
        or (path.startswith("/ui/") and path not in UI_PAGES)
    )


def _is_local(scope) -> bool:
    client = scope.get("client")
    try:
        address = ipaddress.ip_address(client[0]) if client else None
    except ValueError:
        return False
    if address is None:
        return False
    mapped = getattr(address, "ipv4_mapped", None)
    return (mapped or address).is_loopback


def _with_cookie(send, cookie: str):
    async def send_with_cookie(message) -> None:
        if message["type"] == "http.response.start" and not any(
            name.lower() == b"set-cookie" for name, _value in message["headers"]
        ):
            headers = [*message["headers"], (b"set-cookie", cookie.encode())]
            message = {**message, "headers": headers}
        await send(message)

    return send_with_cookie


async def _close(receive, send) -> None:
    await receive()
    await send({"type": "websocket.close", "code": 1008})


async def _redirect(send, status: int, location: str) -> None:
    await _respond(send, status, b"", (b"location", location.encode("latin-1")))


async def _refuse(send, status: int, detail: str, *headers) -> None:
    body = json.dumps({"detail": detail}, ensure_ascii=False).encode()
    await _respond(send, status, body, (b"content-type", b"application/json"), *headers)


async def _respond(send, status: int, body: bytes, *headers) -> None:
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-length", str(len(body)).encode()),
                (b"cache-control", b"no-store"),
                *headers,
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})
