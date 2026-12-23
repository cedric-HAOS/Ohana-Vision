"""FastAPI application factory for Ohana-Vision."""

import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from ohana_vision import __version__
from ohana_vision.access import AccessStore, LoginThrottle
from ohana_vision.administration import AgentAdministrationClient, AgentCompanionClient
from ohana_vision.configuration import (
    ApplicationConfiguration,
)
from ohana_vision.topology import Topology
from ohana_vision.web.access_gate import AccessGate
from ohana_vision.web.api.topology_router import (
    router as topology_router,
)
from ohana_vision.web.application_context import ApplicationContext
from ohana_vision.web.request_guard import CrossSiteRequestGuard
from ohana_vision.web.routers import (
    api_router,
    root_router,
    session_router,
    websocket_router,
)
from ohana_vision.web.websocket_hub import WebSocketHub

APPLICATION_NAME = "Ohana Vision"

STATIC_DIRECTORY = Path(__file__).parent / "static"
SHIZUNE_DIRECTORY = Path("/var/www/shizune")


ACCESS_LOGGER = logging.getLogger("ohana_vision.access")


class RefusedRequestLogger:
    """Log refused (4xx) and failed (5xx) HTTP requests, path only.

    A plain ASGI wrapper around the response start: it leaves streaming
    responses, WebSockets and server shutdown untouched.
    """

    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_logged(message) -> None:
            if message["type"] == "http.response.start" and message["status"] >= 400:
                status = message["status"]
                client = scope.get("client")
                ACCESS_LOGGER.log(
                    logging.WARNING if status >= 500 else logging.INFO,
                    '%s "%s %s" %s',
                    client[0] if client else "-",
                    scope["method"],
                    scope["path"],
                    status,
                )
            await send(message)

        await self.app(scope, receive, send_logged)


class RevalidatedStaticFiles(StaticFiles):
    """Serve the Vision UI so browsers revalidate every file before reuse.

    Module URLs carry no version: without this header, a browser kept old
    ES modules after an upgrade (« Dépend de » stayed empty until the cache
    was cleared). ETags keep unchanged files at a 304 round trip.
    """

    def file_response(self, *args, **kwargs):
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = "no-cache"
        return response


def create_app(
    context: ApplicationContext | None = None,
    *,
    configuration: ApplicationConfiguration | None = None,
    websocket_hub: WebSocketHub | None = None,
    topology: Topology | None = None,
    administration_client: AgentAdministrationClient | None = None,
    companion_client: AgentCompanionClient | None = None,
) -> FastAPI:
    """Create and configure the Ohana-Vision application."""
    resolved_configuration = configuration or ApplicationConfiguration()

    documentation_enabled = resolved_configuration.web.documentation_enabled

    app = FastAPI(
        title=resolved_configuration.name,
        version=__version__,
        debug=resolved_configuration.debug,
        docs_url="/docs" if documentation_enabled else None,
        redoc_url="/redoc" if documentation_enabled else None,
        openapi_url=("/openapi.json" if documentation_enabled else None),
    )

    resolved_topology = topology or Topology(
        topology_id="unconfigured",
        label="Infrastructure non configurée",
    )

    security = resolved_configuration.security
    access_store = AccessStore(security.database_path) if security else None
    allowed_hosts = list(resolved_configuration.web.allowed_hosts)
    if security is not None:
        app.add_middleware(AccessGate, security=security, store=access_store)
        allowed_hosts.append(security.public_name)
    app.add_middleware(CrossSiteRequestGuard, allowed_hosts=allowed_hosts)
    # Added last, so it wraps the guard and logs its refusals too.
    app.add_middleware(RefusedRequestLogger)

    app.state.configuration = resolved_configuration
    app.state.base_topology = resolved_topology
    app.state.topology = resolved_topology
    app.state.infrastructure_snapshot = None
    app.state.administration_client = administration_client
    app.state.companion_client = companion_client
    app.state.access_store = access_store
    app.state.login_throttle = LoginThrottle()

    if context is not None:
        app.state.context = context
        gateway = getattr(context.runtime, "shizune_gateway", None)
        if gateway is not None:
            gateway.configured = companion_client is not None

    app.state.websocket_hub = websocket_hub or WebSocketHub()
    if context is not None and hasattr(context.runtime, "detail_sources"):
        hub = app.state.websocket_hub
        context.runtime.detail_sources["websocket"] = lambda: {
            "clients": hub.connection_count
        }

    app.include_router(root_router)
    app.include_router(session_router)
    app.include_router(api_router)
    app.include_router(websocket_router)

    app.mount(
        "/ui",
        RevalidatedStaticFiles(
            directory=STATIC_DIRECTORY,
            html=True,
        ),
        name="ui",
    )

    # Shizune is a static PWA installed by Ohana-Installer.  It deliberately
    # shares Vision's listener so no additional port or service is required.
    # Revalidated too: Safari kept Shizune 0.3.0's app.js from its heuristic
    # HTTP cache, even inside the 0.4.0 service-worker cache.
    app.mount(
        "/shizune",
        RevalidatedStaticFiles(
            directory=SHIZUNE_DIRECTORY,
            html=True,
            check_dir=False,
        ),
        name="shizune",
    )

    app.include_router(topology_router)

    return app
