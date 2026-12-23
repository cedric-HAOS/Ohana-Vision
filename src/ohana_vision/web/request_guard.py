"""Refuse what another website sends to Vision through the user's browser.

Vision has no login: being on the LAN is enough. Any page opened on a computer of
the house could therefore order a reboot or a repair by posting to Vision, or read
everything by making its own domain name point at INFRA-01 (DNS rebinding).

Programs (Agent, Home Assistant, Installer) send no `Origin` and are unaffected.
"""

import ipaddress
import json
import logging
from collections.abc import Iterable
from urllib.parse import urlsplit

from starlette.datastructures import Headers

LOGGER = logging.getLogger("ohana_vision.access")

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
# Suffixes that no public domain can use: a rebinding page cannot own such a name.
PRIVATE_SUFFIXES = (".lan", ".local", ".localhost", ".internal", ".home.arpa")
FRAME_HEADERS = (
    (b"content-security-policy", b"frame-ancestors 'self'"),
    (b"x-frame-options", b"SAMEORIGIN"),
)


class CrossSiteRequestGuard:
    """ASGI wrapper: check the Host of everything, the Origin of every action."""

    def __init__(self, app, *, allowed_hosts: Iterable[str] = ()) -> None:
        self.app = app
        self.allowed_hosts = frozenset(name.lower() for name in allowed_hosts)

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] not in {"http", "websocket"}:
            await self.app(scope, receive, send)
            return

        reason = self._refusal(scope)
        if reason is None:
            await self.app(scope, receive, _without_foreign_frames(send))
            return

        LOGGER.warning("Refused %s: %s", scope["path"], reason)
        if scope["type"] == "websocket":
            await receive()
            await send({"type": "websocket.close", "code": 1008})
            return
        body = json.dumps({"detail": reason}, ensure_ascii=False).encode()
        await send(
            {
                "type": "http.response.start",
                "status": 403,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode()),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})

    def _refusal(self, scope) -> str | None:
        headers = Headers(scope=scope)
        host = headers.get("host", "").lower()
        if host and not self._is_known_host(host):
            return "Adresse de Vision non reconnue."

        # A WebSocket handshake is a GET, but the browser lets any page open it.
        if scope["type"] == "http" and scope["method"] in SAFE_METHODS:
            return None

        origin = headers.get("origin")
        if origin is not None:
            same = _network_location(origin) == host
        else:
            # Absent for programs; browsers that omit Origin still send this one.
            same = headers.get("sec-fetch-site", "none") in {"same-origin", "none"}
        return None if same else "Requête envoyée par un autre site."

    def _is_known_host(self, host: str) -> bool:
        try:
            name = urlsplit(f"//{host}").hostname
        except ValueError:
            return False
        if not name:
            return False
        name = name.rstrip(".")
        if name in self.allowed_hosts:
            return True
        try:
            ipaddress.ip_address(name)
        except ValueError:
            return "." not in name or name.endswith(PRIVATE_SUFFIXES)
        return True


def _network_location(origin: str) -> str | None:
    try:
        return urlsplit(origin).netloc.lower() or None
    except ValueError:
        return None


def _without_foreign_frames(send):
    """Forbid other sites to show Vision in a frame and steal a click."""

    async def send_protected(message) -> None:
        if message["type"] == "http.response.start":
            message = {**message, "headers": [*message["headers"], *FRAME_HEADERS]}
        await send(message)

    return send_protected
