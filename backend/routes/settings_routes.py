from flask import Blueprint, current_app, jsonify, request

from database.db import get_connection

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


@settings_bp.get("")
def get_settings():
    """Return all OS settings as a key-value map."""
    db_path = current_app.config.get("DATABASE")
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()

    return jsonify({"settings": {row["key"]: row["value"] for row in rows}})


@settings_bp.post("")
def update_setting():
    """Persist a single OS setting key-value pair."""
    payload = request.get_json(silent=True) or {}
    key = (payload.get("key") or "").strip()
    value = payload.get("value")

    if not key or value is None:
        return jsonify({"error": "Both 'key' and 'value' are required."}), 400

    db_path = current_app.config.get("DATABASE")
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO settings (key, value)
            VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (key, str(value)),
        )
        conn.commit()

    return jsonify({"key": key, "value": str(value)})
