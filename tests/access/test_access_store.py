"""Password, sessions and delay after wrong passwords."""

import sqlite3
from pathlib import Path

import pytest

from ohana_vision.access import (
    SESSION_SECONDS,
    AccessStore,
    LoginThrottle,
    PasswordTooShortError,
    SessionState,
)

PASSWORD = "mot de passe d'essai"


class Clock:
    def __init__(self) -> None:
        self.now = 1_000_000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def store(tmp_path: Path, clock: Clock) -> AccessStore:
    return AccessStore(tmp_path / "state" / "access.db", clock=clock)


def test_nothing_opens_before_a_password_is_defined(store: AccessStore) -> None:
    assert not store.has_password()
    assert not store.verify("")
    assert not store.verify(PASSWORD)


def test_password_is_checked_and_never_stored_in_clear(
    store: AccessStore, tmp_path: Path
) -> None:
    store.set_password(PASSWORD)
    token = store.open_session()

    assert store.verify(PASSWORD)
    assert not store.verify(PASSWORD + " ")
    content = (tmp_path / "state" / "access.db").read_bytes()
    assert PASSWORD.encode() not in content
    assert token.encode() not in content


def test_accents_match_between_devices(store: AccessStore) -> None:
    store.set_password("été à la maison")

    assert store.verify("e\u0301te\u0301 a\u0300 la maison")


def test_short_password_changes_nothing(store: AccessStore) -> None:
    store.set_password(PASSWORD)
    token = store.open_session()

    with pytest.raises(PasswordTooShortError):
        store.set_password("trop court")

    assert store.verify(PASSWORD)
    assert store.check_session(token) is SessionState.VALID


def test_new_password_closes_every_session(store: AccessStore, tmp_path: Path) -> None:
    store.set_password(PASSWORD)
    token = store.open_session()

    # Another process: the command, while the service is running.
    AccessStore(tmp_path / "state" / "access.db").set_password("un autre, plus long")

    assert store.check_session(token) is SessionState.REFUSED
    assert not store.verify(PASSWORD)


def test_session_lives_30_days_after_the_last_visit(
    store: AccessStore, clock: Clock
) -> None:
    token = store.open_session()
    clock.now += SESSION_SECONDS - 1
    assert store.check_session(token) is SessionState.RENEWED
    assert store.check_session(token) is SessionState.VALID

    clock.now += SESSION_SECONDS + 1
    assert store.check_session(token) is SessionState.REFUSED


def test_closed_or_invented_session_is_refused(store: AccessStore) -> None:
    token = store.open_session()
    other = store.open_session()
    store.close_session(token)

    assert store.check_session(token) is SessionState.REFUSED
    assert store.check_session("invented") is SessionState.REFUSED
    assert store.check_session(other) is SessionState.VALID


def test_forgotten_sessions_are_deleted(
    store: AccessStore, clock: Clock, tmp_path: Path
) -> None:
    store.open_session()
    clock.now += SESSION_SECONDS + 1
    store.open_session()

    connection = sqlite3.connect(tmp_path / "state" / "access.db")
    assert connection.execute("SELECT COUNT(*) FROM sessions").fetchone() == (1,)
    connection.close()


def test_delay_grows_for_the_failing_address_only(clock: Clock) -> None:
    throttle = LoginThrottle(clock=clock)
    for _ in range(5):
        throttle.failure("192.168.1.66")
    assert throttle.retry_after("192.168.1.66") == 0

    throttle.failure("192.168.1.66")
    assert throttle.retry_after("192.168.1.66") == 2
    throttle.failure("192.168.1.66")
    assert throttle.retry_after("192.168.1.66") == 4
    for _ in range(50):
        throttle.failure("192.168.1.66")
    assert throttle.retry_after("192.168.1.66") == 900
    assert throttle.retry_after("192.168.1.50") == 0

    throttle.success("192.168.1.66")
    assert throttle.retry_after("192.168.1.66") == 0
