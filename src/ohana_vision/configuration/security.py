"""HTTPS and login configuration for Ohana-Vision."""

from pathlib import Path

from pydantic import Field

from ohana_vision.configuration.base import ConfigurationModel


class SecurityConfiguration(ConfigurationModel):
    """Serve Vision in HTTPS behind a password.

    The section is written by ``ohana vision-access``. Without it, Vision keeps
    answering everything in plain HTTP.
    """

    https_port: int = Field(default=8443, ge=1, le=65535)
    public_name: str = Field(
        default="vision.ohana.lan", pattern=r"^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$"
    )
    certificate_file: Path = Path("/etc/ohana-vision/tls/vision.crt")
    private_key_file: Path = Path("/etc/ohana-vision/tls/vision.key")
    authority_file: Path = Path("/etc/ohana-vision/tls/ohana-vision-ca.crt")
    database_path: Path = Path("/var/lib/ohana-vision/access.db")
