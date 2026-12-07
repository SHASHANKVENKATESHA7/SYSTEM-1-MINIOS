import sqlite3
from flask import Blueprint, current_app, jsonify, request

from database.db import get_connection, utc_now_iso

files_bp = Blueprint("files", __name__, url_prefix="/api/files")


def _row_to_dict(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "type": row["type"],
        "content": row["content"],
        "parent": row["parent"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


@files_bp.get("")
def list_files():
    """Return all virtual files or filter by parent folder when provided."""
    db_path = current_app.config.get("DATABASE")
    parent = request.args.get("parent")

    with get_connection(db_path) as conn:
        if "parent" in request.args:
            if parent == "" or parent == "null":
                rows = conn.execute(
                    "SELECT * FROM files WHERE parent IS NULL ORDER BY id"
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM files WHERE parent = ? ORDER BY id",
                    (parent,),
                ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM files ORDER BY id").fetchall()

    return jsonify({"files": [_row_to_dict(row) for row in rows]})


@files_bp.post("")
def create_file():
    """Create a new virtual file or folder."""
    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    item_type = payload.get("type")
    content = payload.get("content", "")
    parent = payload.get("parent") or None

    if not name:
        return jsonify({"error": "Name is required."}), 400
    if item_type not in ("file", "folder"):
        return jsonify({"error": "Type must be 'file' or 'folder'."}), 400

    db_path = current_app.config.get("DATABASE")
    now = utc_now_iso()

    try:
        with get_connection(db_path) as conn:
            cursor = conn.execute(
                """
                INSERT INTO files (name, type, content, parent, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (name, item_type, content if item_type == "file" else "", parent, now, now),
            )
            conn.commit()
            created = conn.execute(
                "SELECT * FROM files WHERE id = ?", (cursor.lastrowid,)
            ).fetchone()
    except sqlite3.IntegrityError:
        return jsonify({"error": "An item with this name already exists."}), 409

    return jsonify({"file": _row_to_dict(created)}), 201


@files_bp.put("/<int:file_id>")
def update_file(file_id):
    """Update a virtual file's content or name."""
    payload = request.get_json(silent=True) or {}
    db_path = current_app.config.get("DATABASE")

    with get_connection(db_path) as conn:
        existing = conn.execute(
            "SELECT * FROM files WHERE id = ?", (file_id,)
        ).fetchone()
        if not existing:
            return jsonify({"error": "File not found."}), 404

        new_name = payload.get("name")
        name = new_name.strip() if isinstance(new_name, str) and new_name.strip() else existing["name"]
        content = payload.get("content", existing["content"])
        now = utc_now_iso()

        try:
            conn.execute(
                """
                UPDATE files
                SET name = ?, content = ?, updated_at = ?
                WHERE id = ?
                """,
                (name, content, now, file_id),
            )
            conn.commit()
        except sqlite3.IntegrityError:
            return jsonify({"error": "An item with this name already exists."}), 409

        updated = conn.execute(
            "SELECT * FROM files WHERE id = ?", (file_id,)
        ).fetchone()

    return jsonify({"file": _row_to_dict(updated)})


@files_bp.delete("/<int:file_id>")
def delete_file(file_id):
    """Delete a virtual file or an empty virtual folder."""
    db_path = current_app.config.get("DATABASE")

    with get_connection(db_path) as conn:
        existing = conn.execute(
            "SELECT * FROM files WHERE id = ?", (file_id,)
        ).fetchone()
        if not existing:
            return jsonify({"error": "File not found."}), 404

        if existing["type"] == "folder":
            has_children = conn.execute(
                """
                SELECT 1 FROM files
                WHERE parent = ? OR parent = ?
                LIMIT 1
                """,
                (str(existing["id"]), existing["name"]),
            ).fetchone()
            if has_children:
                return jsonify({"error": "Delete the contents of this folder first."}), 400

        conn.execute("DELETE FROM files WHERE id = ?", (file_id,))
        conn.commit()

    return jsonify({"deleted": file_id})
