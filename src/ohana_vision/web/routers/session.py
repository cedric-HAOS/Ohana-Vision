"""Login page and device session."""

import logging
import math
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from ohana_vision.access import AccessStore, LoginThrottle
from ohana_vision.web.access_gate import (
    AUTHORITY_PATH,
    session_cookie,
    session_token,
)

LOGGER = logging.getLogger("ohana_vision.access")
LOGIN_PAGE = Path(__file__).parents[1] / "static" / "login.html"

router = APIRouter(tags=["session"])


class LoginRequest(BaseModel):
    """Password typed on the login page."""

    password: str = Field(max_length=1024, repr=False)


def _store(request: Request) -> AccessStore:
    store = request.app.state.access_store
    if store is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La connexion à Vision n'est pas activée.",
        )
    return store


@router.get("/login", include_in_schema=False)
def read_login_page() -> FileResponse:
    return FileResponse(LOGIN_PAGE, headers={"Cache-Control": "no-cache"})


@router.get(AUTHORITY_PATH, include_in_schema=False)
def read_authority(request: Request) -> FileResponse:
    """Public certificate to trust once on each device."""
    security = request.app.state.configuration.security
    if security is None or not security.authority_file.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return FileResponse(
        security.authority_file,
        media_type="application/x-x509-ca-cert",
        filename="ohana-vision-ca.crt",
    )


@router.get("/api/session")
def read_session(request: Request, response: Response) -> dict[str, bool]:
    """Tell the page whether a login is needed, and possible."""
    response.headers["Cache-Control"] = "no-store"
    store = request.app.state.access_store
    return {
        "required": store is not None,
        "password_defined": store is not None and store.has_password(),
    }


@router.post("/api/session", status_code=status.HTTP_204_NO_CONTENT)
def open_session(request: Request, payload: LoginRequest) -> Response:
    store = _store(request)
    throttle: LoginThrottle = request.app.state.login_throttle
    address = request.client.host if request.client else "-"

    if not store.has_password():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Aucun mot de passe n'est défini : lancez "
                "« sudo ohana vision-access » sur INFRA-01."
            ),
        )
    wait = math.ceil(throttle.retry_after(address))
    if wait > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Trop d'essais : réessayez dans {wait} s.",
            headers={"Retry-After": str(wait)},
        )
    # Counted before the slow check: parallel attempts must not all slip through.
    throttle.failure(address)
    if not store.verify(payload.password):
        LOGGER.warning("Login refused for %s: wrong password", address)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Mot de passe incorrect.",
        )

    throttle.success(address)
    LOGGER.info("Login accepted for %s", address)
    return Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={
            "Set-Cookie": session_cookie(store.open_session()),
            "Cache-Control": "no-store",
        },
    )


@router.delete("/api/session", status_code=status.HTTP_204_NO_CONTENT)
def close_session(request: Request) -> Response:
    store = _store(request)
    token = session_token(request.headers)
    if token:
        store.close_session(token)
    return Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={"Set-Cookie": session_cookie("", max_age=0)},
    )
