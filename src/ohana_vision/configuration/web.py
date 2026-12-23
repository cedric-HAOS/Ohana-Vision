"""Web interface configuration for Ohana-Vision."""

from ohana_vision.configuration.base import ConfigurationModel


class WebConfiguration(ConfigurationModel):
    """Configuration of the HTTP and documentation interfaces."""

    documentation_enabled: bool = True
    # Public domain names Vision may be opened with; private ones always work.
    allowed_hosts: tuple[str, ...] = ()
