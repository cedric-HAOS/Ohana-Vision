"""Durable password and sessions, kept apart from the observations database."""

import hashlib
import hmac
import secrets
import sqlite3
import time
import unicodedata
from collections.abc import Callable
from contextlib import closing
from enum import Enum
from pathlib import Path
from threading import Lock

MINIMUM_PASSWORD_LENGTH = 12
SESSION_SECONDS = 30 * 24 * 3600
# A visit extends the session, but writes to the SD card at most once an hour.
RENEWAL_SECONDS = 3600

SCRYPT_COST = 2**15
SCRYPT_BLOCK_SIZE = 8
SCRYPT_PARALLELISM = 3

_SCHEMA = """
CREATE TABLE IF NOT EXISTS password (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    salt BLOB NOT NULL,
    hash BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash BLOB PRIMARY KEY,
    last_seen REAL NOT NULL
) WITHOUT ROWID;
"""


class PasswordTooShortError(ValueError):
    """Raised when a new password is shorter than the minimum."""


class SessionState(Enum):
    """What a session cookie is worth."""

    REFUSED = "refused"
    VALID = "valid"
    RENEWED = "renewed"


class AccessStore:
    """One password for the house, one session per device.

    Every operation opens its own connection: ``ohana-vision --set-password``
    writes to the same file while the service is running.
    """

    def __init__(self, path: Path, *, clock: Callable[[], float] = time.time) -> None:
        self._path = path
        self._clock = clock
        # One hash at a time: 32 MiB each, on a Raspberry Pi.
        self._hashing = Lock()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch(mode=0o600, exist_ok=True)
        with closing(self._connect()) as connection:
            connection.executescript(_SCHEMA)

    def has_password(self) -> bool:
        return self._password() is not None

    def set_password(self, password: str) -> None:
        """Replace the password and close every session."""
        if len(password) < MINIMUM_PASSWORD_LENGTH:
            raise PasswordTooShortError
        salt = secrets.token_bytes(16)
        hashed = self._hash(password, salt)
        with closing(self._connect()) as connection, connection:
            connection.execute(
                "INSERT OR REPLACE INTO password (id, salt, hash) VALUES (1, ?, ?)",
                (salt, hashed),
            )
            connection.execute("DELETE FROM sessions")

    def verify(self, password: str) -> bool:
        stored = self._password()
        if stored is None:
            return False
        salt, expected = stored
        return hmac.compare_digest(self._hash(password, salt), expected)

    def open_session(self) -> str:
        """Return the token of a new session; only its hash is stored."""
        token = secrets.token_urlsafe(32)
        now = self._clock()
        with closing(self._connect()) as connection, connection:
            connection.execute(
                "DELETE FROM sessions WHERE last_seen < ?", (now - SESSION_SECONDS,)
            )
            connection.execute(
                "INSERT INTO sessions (token_hash, last_seen) VALUES (?, ?)",
                (_digest(token), now),
            )
        return token

    def check_session(self, token: str) -> SessionState:
        now = self._clock()
        with closing(self._connect()) as connection, connection:
            row = connection.execute(
                "SELECT last_seen FROM sessions WHERE token_hash = ?",
                (_digest(token),),
            ).fetchone()
            if row is None or now - row[0] > SESSION_SECONDS:
                return SessionState.REFUSED
            if now - row[0] < RENEWAL_SECONDS:
                return SessionState.VALID
            connection.execute(
                "UPDATE sessions SET last_seen = ? WHERE token_hash = ?",
                (now, _digest(token)),
            )
        return SessionState.RENEWED

    def close_session(self, token: str) -> None:
        with closing(self._connect()) as connection, connection:
            connection.execute(
                "DELETE FROM sessions WHERE token_hash = ?", (_digest(token),)
            )

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self._path, timeout=5)

    def _password(self) -> tuple[bytes, bytes] | None:
        with closing(self._connect()) as connection:
            return connection.execute("SELECT salt, hash FROM password").fetchone()

    def _hash(self, password: str, salt: bytes) -> bytes:
        # A PC and an iPhone may encode the same accented letter differently.
        normalized = unicodedata.normalize("NFKC", password).encode()
        with self._hashing:
            return hashlib.scrypt(
                normalized,
                salt=salt,
                n=SCRYPT_COST,
                r=SCRYPT_BLOCK_SIZE,
                p=SCRYPT_PARALLELISM,
                maxmem=128 * 1024 * 1024,
            )


def _digest(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()
