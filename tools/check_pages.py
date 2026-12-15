"""Stage only static site assets. Test the same NFC paths a project Pages site uses."""

import hashlib
import json
import re
import shutil
import threading
import unicodedata
from functools import partial
from html.parser import HTMLParser
from http.client import HTTPConnection
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import quote

if __package__:
    from . import seo
else:
    import seo

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
STAGE = ROOT / ".test" / "pages" / "teacher-shortcuts"
ASSETS = {
    ".nojekyll",
    "site.webmanifest",
    "favicon.ico",
    "favicon-96.png",
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "share.png",
    "index.html",
    "style.css",
    "desk.webp",
    "icons.webp",
    "mark.png",
    "catalog.js",
    "results.js",
    "app.js",
}


class AssetLinks(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {"href", "src"} and value not in ASSETS | {
                "app.js?v=lavender-2",
                "style.css?v=lavender",
                seo.BASE,
                *(grade[1] for grade in seo.GRADES.values()),
            }:
                raise ValueError(f"예상하지 않은 정적 경로: {value}")


def stage():
    for folder in (
        ROOT / ".test",
        STAGE.parent,
        STAGE,
        STAGE / "files",
        SITE,
        SITE / "files",
    ):
        if folder.is_symlink():
            raise ValueError(f"심볼릭 링크로 된 디렉터리: {folder}")
    (STAGE / "files").mkdir(exist_ok=True, parents=True)
    for filename in ASSETS:
        source, target = SITE / filename, STAGE / filename
        if source.is_symlink() or target.is_symlink():
            raise ValueError(filename)
        shutil.copyfile(source, target)
    AssetLinks().feed((STAGE / "index.html").read_text(encoding="utf-8"))

    client = (STAGE / "app.js").read_text(encoding="utf-8")
    if "files/${encodeURIComponent(e.file)}" not in client:
        raise ValueError("다운로드의 저장소 상대 경로를 확인하세요.")
    payload = (STAGE / "catalog.js").read_text(encoding="utf-8").strip()
    items = json.loads(payload.removeprefix("const catalog = ").removesuffix(";"))[
        "items"
    ]
    expected = {f"{grade}{i:03d}" for grade in "EMH" for i in range(1, 101)}
    if len(items) != 300 or {item["id"] for item in items} != expected:
        raise ValueError("학교급별 단축어 ID가 맞지 않습니다.")

    links = [item["icloud"] for item in items if "icloud" in item]
    if any(
        not re.fullmatch(r"https://www\.icloud\.com/shortcuts/[0-9a-f]{32}", url)
        for url in links
    ) or len(set(links)) != len(links):
        raise ValueError("iCloud 공유 주소 형식 또는 중복을 확인하세요.")
    files = {}
    for source in (SITE / "files").glob("*.shortcut"):
        key = unicodedata.normalize("NFC", source.name)
        if source.is_symlink() or key in files:
            raise ValueError(f"중복 또는 심볼릭 링크 파일: {key}")
        files[key] = source

    for item in items:
        name = item["file"]
        if name not in files or not name.startswith(item["id"] + " "):
            raise ValueError(f"목록과 NFC 파일명 불일치: {name}")
        target = STAGE / "files" / name
        if target.is_symlink():
            raise ValueError(name)
        shutil.copyfile(files.pop(name), target)

    pages = seo.build(SITE)
    for name, data in pages.items():
        target = STAGE / name
        if target.is_symlink() or target.parent != STAGE:
            raise ValueError(name)
        target.write_bytes(data)
    allowed = (
        ASSETS | set(pages) | {"files"} | {"files/" + item["file"] for item in items}
    )
    actual = {
        unicodedata.normalize("NFC", p.relative_to(STAGE).as_posix())
        for p in STAGE.rglob("*")
    }
    if files or actual != allowed:
        raise ValueError(
            f"파일 목록을 확인하세요. {sorted(files)} {sorted(actual ^ allowed)}"
        )
    return items


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def verify(items):
    handler = partial(QuietHandler, directory=str(STAGE.parent))
    targets = {
        name: hashlib.sha256((SITE / name).read_bytes()).hexdigest() for name in ASSETS
    }
    pages = seo.build(SITE)
    targets.update(
        {name: hashlib.sha256(data).hexdigest() for name, data in pages.items()}
    )
    targets.update({"files/" + item["file"]: item["sha256"] for item in items})
    with HTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for name, checksum in targets.items():
                url = "/" + STAGE.name + "/" + quote(name)
                conn = HTTPConnection(*server.server_address, timeout=10)
                try:
                    conn.request("GET", url)
                    resp = conn.getresponse()
                    if (
                        resp.status != 200
                        or hashlib.sha256(resp.read()).hexdigest() != checksum
                    ):
                        raise ValueError(f"HTTP 응답 또는 SHA-256 오류: {name}")
                finally:
                    conn.close()
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    catalog = stage()
    verify(catalog)
    print(
        f"/{STAGE.name}/ HTTP 200 및 SHA-256 일치 · 단축어 {len(catalog)}개, 정적 파일 {len(ASSETS)}개, 생성 파일 {len(seo.build(SITE))}개"
    )
