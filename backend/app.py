from datetime import datetime
import os
import sys

from flask import Flask, jsonify, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from database import DB_PATH, init_db
from routes import files_bp, notes_bp, settings_bp

FRONTEND_DIR = os.path.abspath(
    os.path.join(BASE_DIR, "..", "frontend")
)


def create_app(db_path=None):
    """Create and configure the SYSTEM-1 MINI OS Flask application."""
    target_db = db_path or DB_PATH
    init_db(target_db)

    flask_app = Flask(
        __name__,
        static_folder=FRONTEND_DIR,
        static_url_path="/static",
    )
    flask_app.config["DATABASE"] = target_db

    flask_app.register_blueprint(files_bp)
    flask_app.register_blueprint(notes_bp)
    flask_app.register_blueprint(settings_bp)

    @flask_app.route("/")
    def home():
        return send_from_directory(FRONTEND_DIR, "index.html")

    @flask_app.route("/api/status")
    def system_status():
        return jsonify({
            "system": "SYSTEM-1 MINI OS",
            "version": "2.0",
            "status": "Running",
            "server_time": datetime.now().strftime("%H:%M:%S"),
        })

    @flask_app.route("/api/health")
    def health():
        return jsonify({
            "message": "Backend connected successfully",
        })

    return flask_app


app = create_app()


if __name__ == "__main__":
    print("SYSTEM-1 MINI OS starting...")
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True,
    )
