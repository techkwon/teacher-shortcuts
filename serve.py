"""교실맥 loopback server. Open only catalogued and hash-matched signed files."""

import hashlib
import io
import json
import re
import secrets
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import ClassVar
from urllib.parse import quote, urlsplit

from tools import seo

SITE = Path(__file__).resolve().parent / "site"
HOST = "127.0.0.1:8765"
ORIGIN = "http://" + HOST
TOKEN = secrets.token_hex(32)


def file_for(code):
    payload = (
        (SITE / "catalog.js")
        .read_text()
        .removeprefix("const catalog = ")
        .removesuffix(";\n")
    )
    item = next((v for v in json.loads(payload)["items"] if v["id"] == code), None)
    if not item:
        return None
    name = item["file"]
    if (
        Path(name).name != name
        or not name.startswith(code + " ")
        or not name.endswith(".shortcut")
    ):
        return None
    path = SITE / "files" / name
    if (
        path.is_symlink()
        or not path.is_file()
        or path.resolve().parent != SITE / "files"
    ):
        return None
    data = path.read_bytes()
    if data.startswith(b"AEA1") and hashlib.sha256(data).hexdigest() == item["sha256"]:
        return path
    return None


class Library(SimpleHTTPRequestHandler):
    pages: ClassVar = {}
    extensions_map: ClassVar = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".shortcut": "application/octet-stream",
    }

    def send_head(self):
        if self.headers.get("Host") != HOST:
            self.send_error(403)
            return None
        key = urlsplit(self.path).path[1:]
        if key in self.pages:
            data = self.pages[key]
            self.send_response(200)
            self.send_header("Content-Type", self.guess_type(key) + "; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            return io.BytesIO(data)
        if sys.platform == "darwin" and urlsplit(self.path).path in (
            "/",
            "/index.html",
        ):
            html = (
                (SITE / "index.html")
                .read_text()
                .replace(
                    "</head>", f'<meta name="install-key" content="{TOKEN}"></head>'
                )
                .encode()
            )
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.end_headers()
            return io.BytesIO(html)
        return super().send_head()

    def do_POST(self):
        if (
            sys.platform != "darwin"
            or self.headers.get("Host") != HOST
            or self.headers.get("Origin") != ORIGIN
            or not secrets.compare_digest(
                self.headers.get("X-Install-Key", "").encode(), TOKEN.encode()
            )
        ):
            self.send_error(403)
            return
        match = re.fullmatch(r"/install/([EMH]\d{3})", self.path)
        if not match:
            self.send_error(404)
            return
        try:
            file = file_for(match[1])
            if not file:
                self.send_error(409)
                return
            subprocess.run(
                ["/usr/bin/open", "-b", "com.apple.shortcuts", str(file)],
                check=True,
                timeout=8,
                capture_output=True,
            )
        except (OSError, ValueError, subprocess.SubprocessError):
            self.send_error(503)
            return
        # LaunchServices accepting an open request is not proof of installation.
        self.send_response(202)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        file = Path(self.translate_path(self.path))
        if file.suffix == ".shortcut" and file.is_file():
            self.send_header(
                "Content-Disposition",
                f"attachment; filename={file.name[:4]}.shortcut; filename*=UTF-8''{quote(file.name)}",
            )
        super().end_headers()

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    Library.pages = seo.build(SITE)
    handler = partial(Library, directory=str(SITE))
    with ThreadingHTTPServer(("127.0.0.1", 8765), handler) as server:
        print(ORIGIN, flush=True)
        if "--open" in sys.argv and sys.platform == "darwin":
            subprocess.run(["/usr/bin/open", ORIGIN + "/"], check=True)
            print("이 창을 열어 두세요. 서버를 종료하려면 Ctrl+C를 누르세요.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
