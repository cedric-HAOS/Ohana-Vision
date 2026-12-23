"""Command-line entry point for Ohana-Vision."""

from __future__ import annotations

import argparse
import getpass
import logging
import os
import sys
from collections.abc import Sequence
from pathlib import Path

import uvicorn

from ohana_vision import __version__
from ohana_vision.access import (
    MINIMUM_PASSWORD_LENGTH,
    AccessStore,
    PasswordTooShortError,
)
from ohana_vision.configuration import (
    ConfigurationError,
    ConfigurationLoader,
    SecurityConfiguration,
)
from ohana_vision.server import serve_securely
from ohana_vision.web.bootstrap import build_application

APPLICATION_VERSION = __version__

DEFAULT_CONFIGURATION_PATH = Path("config/vision.yaml")

LOGGER = logging.getLogger(__name__)


def create_argument_parser() -> argparse.ArgumentParser:
    """Create the Ohana-Vision command-line argument parser."""
    parser = argparse.ArgumentParser(
        prog="ohana-vision",
        description="Run Ohana-Vision.",
    )
    parser.add_argument(
        "--config",
        type=Path,
        default=DEFAULT_CONFIGURATION_PATH,
        help=(
            f"Application configuration file (default: {DEFAULT_CONFIGURATION_PATH})."
        ),
    )
    parser.add_argument(
        "--set-password",
        action="store_true",
        help="Define the login password, close every session, then exit.",
    )
    parser.add_argument(
        "--version",
        action="version",
        version=f"%(prog)s {APPLICATION_VERSION}",
    )

    return parser


def parse_arguments(
    arguments: Sequence[str] | None = None,
) -> argparse.Namespace:
    """Parse Ohana-Vision command-line arguments."""
    parser = create_argument_parser()
    return parser.parse_args(arguments)


def configure_logging(level: str) -> None:
    """Configure console logging for production execution."""
    resolved_level = getattr(
        logging,
        level.upper(),
        logging.INFO,
    )

    logging.basicConfig(
        level=resolved_level,
        format=("%(asctime)s %(levelname)s %(name)s — %(message)s"),
    )


def run(
    configuration_path: Path,
) -> int:
    """Load the configuration and run Ohana-Vision."""
    try:
        configuration = ConfigurationLoader.load(configuration_path)
    except ConfigurationError as error:
        logging.basicConfig(
            level=logging.ERROR,
            format=("%(asctime)s %(levelname)s %(name)s — %(message)s"),
        )
        LOGGER.error("%s", error)
        return 1

    configure_logging(configuration.server.log_level)

    LOGGER.info(
        "Starting %s in %s mode",
        configuration.name,
        configuration.environment.value,
    )
    LOGGER.info(
        "Listening on %s:%s",
        configuration.server.host,
        configuration.server.port,
    )

    application = build_application(
        configuration=configuration,
    )

    if configuration.security is not None:
        LOGGER.info("Listening in HTTPS on port %s", configuration.security.https_port)
        try:
            serve_securely(
                application,
                server=configuration.server,
                security=configuration.security,
            )
        except OSError as error:
            # Never fall back to plain HTTP: it would remove the login.
            LOGGER.error("HTTPS cannot start: %s", error)
            return 1
        return 0

    uvicorn.run(
        application,
        host=configuration.server.host,
        port=configuration.server.port,
        log_level=configuration.server.log_level.lower(),
        # Every Agent observation export and UI refresh was an INFO line in
        # the INFRA-01 journal; refused and failed requests are logged by the
        # application middleware instead.
        access_log=False,
    )

    return 0


def set_password(configuration_path: Path) -> int:
    """Read a new password from the terminal, or one line of standard input."""
    if hasattr(os, "geteuid") and os.geteuid() == 0:
        # The service could no longer write to a database created by root.
        print(
            "À lancer avec l'utilisateur du service : sudo ohana vision-access",
            file=sys.stderr,
        )
        return 1
    try:
        configuration = ConfigurationLoader.load(configuration_path)
    except ConfigurationError as error:
        print(error, file=sys.stderr)
        return 1

    if sys.stdin.isatty():
        password = getpass.getpass(
            f"Nouveau mot de passe de Vision ({MINIMUM_PASSWORD_LENGTH} caractères "
            "au moins) : "
        )
        if password != getpass.getpass("Le même, une seconde fois : "):
            print("Les deux mots de passe sont différents.", file=sys.stderr)
            return 1
    else:
        password = sys.stdin.readline().rstrip("\r\n")

    security = configuration.security or SecurityConfiguration()
    try:
        AccessStore(security.database_path).set_password(password)
    except PasswordTooShortError:
        print(
            f"Le mot de passe doit avoir {MINIMUM_PASSWORD_LENGTH} caractères au "
            "moins.",
            file=sys.stderr,
        )
        return 1
    print("Mot de passe enregistré ; les appareils connectés devront se reconnecter.")
    return 0


def main(
    arguments: Sequence[str] | None = None,
) -> int:
    """Run the Ohana-Vision command-line application."""
    parsed_arguments = parse_arguments(arguments)

    if parsed_arguments.set_password:
        return set_password(parsed_arguments.config)

    return run(
        configuration_path=parsed_arguments.config,
    )


if __name__ == "__main__":
    raise SystemExit(main())
