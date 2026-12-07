from flask import Blueprint, current_app, jsonify, request

from database.db import get_connection, utc_now_iso

notes_bp = Blueprint("notes", __name__, url_prefix="/api/notes")


@notes_bp.get("")
def list_notes():
    """Return all saved notes keyed by file name."""
    db_path = current_app.config.get("DATABASE")
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT name, content FROM notes ORDER BY name").fetchall()

    return jsonify({"notes": {row["name"]: row["content"] for row in rows}})


@notes_bp.post("")
def save_note():
    """Create or update a note by name."""
    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    content = payload.get("content", "")

    if not name:
        return jsonify({"error": "Note name is required."}), 400

    db_path = current_app.config.get("DATABASE")
    now = utc_now_iso()

    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO notes (name, content, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(name) DO UPDATE SET
                content = excluded.content,
                updated_at = excluded.updated_at
            """,
            (name, content, now),
        )
        conn.commit()

    return jsonify({"name": name, "content": content, "updated_at": now})
