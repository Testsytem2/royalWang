"""
Royal Palace Portal — Local Persistent Server (SQLite + File Uploads)
Zero external dependencies (Python 3 standard library only).
"""

import base64
import json
import mimetypes
import os
import re
import sqlite3
import threading
import uuid
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STORAGE_DIR = os.path.join(BASE_DIR, "storage")
UPLOAD_DIR = os.path.join(STORAGE_DIR, "uploads")
DB_PATH = os.path.join(STORAGE_DIR, "palace.db")
MASTER_PASSCODE = "Gomahya"

DB_LOCK = threading.Lock()


def ensure_storage():
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    with DB_LOCK:
        conn = sqlite3.connect(DB_PATH)
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS portal_state (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    state_json TEXT,
                    version INTEGER NOT NULL DEFAULT 1,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.commit()
        finally:
            conn.close()


def get_db_state():
    with DB_LOCK:
        conn = sqlite3.connect(DB_PATH)
        try:
            row = conn.execute(
                "SELECT state_json, version, updated_at FROM portal_state WHERE id = 1"
            ).fetchone()
            if not row:
                return None, 0, None
            state_obj = json.loads(row[0]) if row[0] else None
            return state_obj, int(row[1]), row[2]
        finally:
            conn.close()


def save_db_state(state_obj):
    now_iso = datetime.now().isoformat(timespec="seconds")
    serialized = json.dumps(state_obj, ensure_ascii=False)
    with DB_LOCK:
        conn = sqlite3.connect(DB_PATH)
        try:
            row = conn.execute(
                "SELECT version FROM portal_state WHERE id = 1"
            ).fetchone()
            next_version = (int(row[0]) + 1) if row else 1
            conn.execute(
                """
                INSERT INTO portal_state (id, state_json, version, updated_at)
                VALUES (1, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    state_json = excluded.state_json,
                    version = excluded.version,
                    updated_at = excluded.updated_at
                """,
                (serialized, next_version, now_iso),
            )
            conn.commit()
            return next_version, now_iso
        finally:
            conn.close()


def safe_filename(name):
    base = os.path.basename(name or "attachment")
    cleaned = re.sub(r"[^A-Za-z0-9ก-๙._-]+", "_", base).strip("._")
    if not cleaned:
        cleaned = "file"
    ext = os.path.splitext(cleaned)[1][:12]
    stem = os.path.splitext(cleaned)[0][:60]
    return f"{uuid.uuid4().hex[:8]}_{stem}{ext}"


class PalaceHTTPHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        super().end_headers()

    def send_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self, max_bytes=12 * 1024 * 1024):
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > max_bytes:
            return None
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            _, version, updated_at = get_db_state()
            self.send_json(
                200,
                {
                    "ok": True,
                    "mode": "sqlite",
                    "version": version,
                    "updatedAt": updated_at,
                },
            )
            return

        if path == "/api/state":
            state_obj, version, updated_at = get_db_state()
            self.send_json(
                200,
                {
                    "ok": True,
                    "state": state_obj,
                    "version": version,
                    "updatedAt": updated_at,
                },
            )
            return

        if path.startswith("/uploads/"):
            rel = unquote(path[len("/uploads/"):])
            fname = os.path.basename(rel)
            fpath = os.path.join(UPLOAD_DIR, fname)
            if not fname or not os.path.isfile(fpath):
                self.send_error(404, "File not found")
                return
            ctype, _ = mimetypes.guess_type(fpath)
            with open(fpath, "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if path.startswith("/storage/"):
            self.send_error(403, "Forbidden")
            return

        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        try:
            data = self.read_json_body()
        except Exception as exc:
            self.send_json(400, {"ok": False, "error": f"Invalid JSON: {exc}"})
            return

        if data is None:
            self.send_json(400, {"ok": False, "error": "Empty or oversized request body"})
            return

        if path == "/api/state":
            state_obj = data.get("state")
            if not isinstance(state_obj, dict):
                self.send_json(400, {"ok": False, "error": "Missing state object"})
                return
            version, updated_at = save_db_state(state_obj)
            self.send_json(200, {"ok": True, "version": version, "updatedAt": updated_at})
            return

        if path == "/api/upload":
            filename = data.get("filename") or "document.bin"
            b64 = data.get("dataBase64") or ""
            if "," in b64:
                b64 = b64.split(",", 1)[1]
            try:
                raw_bytes = base64.b64decode(b64)
            except Exception:
                self.send_json(400, {"ok": False, "error": "Invalid base64 data"})
                return
            if len(raw_bytes) > 8 * 1024 * 1024:
                self.send_json(413, {"ok": False, "error": "File too large (max 8MB)"})
                return
            saved_name = safe_filename(filename)
            with open(os.path.join(UPLOAD_DIR, saved_name), "wb") as f:
                f.write(raw_bytes)
            self.send_json(
                200,
                {
                    "ok": True,
                    "filename": filename,
                    "storedName": saved_name,
                    "url": f"/uploads/{saved_name}",
                },
            )
            return

        if path == "/api/auth/verify":
            passcode = str(data.get("passcode") or "").strip()
            if passcode == MASTER_PASSCODE:
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "level": "super",
                        "label": "แอดมินสูงสุด",
                    },
                )
                return
            state_obj, _, _ = get_db_state()
            subs = (state_obj or {}).get("subAdmins") or []
            for sa in subs:
                if sa.get("passcode") == passcode and sa.get("active", True):
                    self.send_json(
                        200,
                        {
                            "ok": True,
                            "level": "officer",
                            "label": f"{sa.get('name', '')} ({sa.get('role', '')})",
                            "permissions": sa.get("permissions") or {"petitions": True},
                        },
                    )
                    return
            self.send_json(401, {"ok": False, "error": "Invalid passcode"})
            return

        self.send_json(404, {"ok": False, "error": "Unknown API endpoint"})


def main():
    ensure_storage()
    port = int(os.environ.get("PALACE_PORT", "8765"))
    server = ThreadingHTTPServer(("0.0.0.0", port), PalaceHTTPHandler)
    print(f"Royal Palace Portal running on http://localhost:{port}")
    print(f"SQLite DB: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    main()
