"""Serve one application on two listeners: HTTP for programs, HTTPS for people."""

import asyncio
import contextlib
import signal
from collections.abc import Iterator

import uvicorn

from ohana_vision.configuration import SecurityConfiguration, ServerConfiguration


class _Listener(uvicorn.Server):
    """A server whose signals are handled for both listeners at once."""

    @contextlib.contextmanager
    def capture_signals(self) -> Iterator[None]:
        yield


def serve_securely(
    application, *, server: ServerConfiguration, security: SecurityConfiguration
) -> None:
    """Run until a signal; one listener never survives without the other."""
    common = {
        "host": server.host,
        "log_level": server.log_level.lower(),
        "access_log": False,
        # The scheme and the address decide who may enter: never from a header.
        "proxy_headers": False,
    }
    secure = _Listener(
        uvicorn.Config(
            application,
            port=security.https_port,
            ssl_certfile=security.certificate_file,
            ssl_keyfile=security.private_key_file,
            lifespan="off",
            **common,
        )
    )
    # Reads the certificate now: a missing file must not leave HTTP alone.
    secure.config.load()
    plain = _Listener(uvicorn.Config(application, port=server.port, **common))
    listeners = (plain, secure)

    def stop(number: int, frame) -> None:
        for listener in listeners:
            listener.handle_exit(number, frame)

    async def run() -> None:
        tasks = [asyncio.create_task(listener.serve()) for listener in listeners]
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for listener in listeners:
            listener.should_exit = True
        await asyncio.gather(*tasks)

    previous = {
        number: signal.signal(number, stop)
        for number in (signal.SIGINT, signal.SIGTERM)
    }
    try:
        with asyncio.Runner(loop_factory=plain.config.get_loop_factory()) as runner:
            runner.run(run())
    finally:
        for number, handler in previous.items():
            signal.signal(number, handler)
