from contextlib import contextmanager
from datetime import datetime, timezone
import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "system1.db")

DEFAULT_FILES = [
    ("Documents", "folder", "", None),
    ("Pictures", "folder", "", None),
    ("Welcome.txt", "file", "Welcome to SYSTEM-1 MINI OS!", None),
    ("Downloads", "folder", "", None),
]


def utc_now_iso():
    """Return the current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection(db_path=None):
    """Yield a SQLite connection, committing on exit and always closing it."""
    conn = sqlite3.connect(db_path or DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path=None):
    """Initialize SQLite tables and seed default OS items when empty."""
    target_path = db_path or DB_PATH
    os.makedirs(os.path.dirname(target_path), exist_ok=True)

    with get_connection(target_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                type TEXT NOT NULL CHECK(type IN ('file', 'folder')),
                content TEXT NOT NULL DEFAULT '',
                parent TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS idx_files_parent_name
            ON files (COALESCE(parent, ''), name)
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                name TEXT PRIMARY KEY,
                content TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )

        existing_count = conn.execute("SELECT COUNT(*) FROM files").fetchone()[0]
        if existing_count == 0:
            now = utc_now_iso()
            conn.executemany(
                """
                INSERT INTO files (name, type, content, parent, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [(name, ftype, content, parent, now, now) for name, ftype, content, parent in DEFAULT_FILES],
            )

        conn.execute(
            """
            INSERT OR IGNORE INTO settings (key, value)
            VALUES ('wallpaper', '1')
            """
        )
        conn.commit()
