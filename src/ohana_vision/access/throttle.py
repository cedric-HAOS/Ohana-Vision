"""Growing delay after repeated wrong passwords, per address."""

import time
from collections.abc import Callable

FREE_ATTEMPTS = 5
BASE_DELAY_SECONDS = 2.0
MAXIMUM_DELAY_SECONDS = 900.0
MAXIMUM_ADDRESSES = 1_000


class LoginThrottle:
    """In memory: one process, and a restart starts again from zero."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._failures: dict[str, tuple[int, float]] = {}

    def retry_after(self, address: str) -> float:
        """Seconds to wait before this address may try again."""
        _count, allowed_at = self._failures.get(address, (0, 0.0))
        return max(0.0, allowed_at - self._clock())

    def failure(self, address: str) -> None:
        count = self._failures.pop(address, (0, 0.0))[0] + 1
        excess = min(count - FREE_ATTEMPTS, 20)
        delay = (
            min(MAXIMUM_DELAY_SECONDS, BASE_DELAY_SECONDS * 2 ** (excess - 1))
            if excess > 0
            else 0.0
        )
        self._failures[address] = (count, self._clock() + delay)
        if len(self._failures) > MAXIMUM_ADDRESSES:
            self._failures.pop(next(iter(self._failures)))

    def success(self, address: str) -> None:
        self._failures.pop(address, None)
