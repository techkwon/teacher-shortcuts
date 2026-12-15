"""Build crawlable school and shortcut pages from the same examples as the app."""

import json
import re
from html import escape as esc
from pathlib import Path
from urllib.parse import quote

BASE = "https://techkwon.github.io/teacher-shortcuts/"
GRADES = {
    "E": ("초등학교", "elementary.html", "pack"),
    "M": ("중학교", "middle.html", "book"),
    "H": ("고등학교", "high.html", "cap"),
}
KINDS = {
    "form": "문구 작성",
    "lines": "일괄 변환",
    "count": "줄 수 집계",
    "pick": "무작위 추첨",
}


def example(row):
    _, _, _, kind, _, _, inputs, template = row
    lines = [line for line in inputs[0].splitlines() if line.strip()]
    if kind == "lines":
        return "\n".join(template.replace("{1}", line) for line in lines)
    fields = {str(i + 1): value for i, value in enumerate(inputs)}
    if kind in ("pick", "count"):
        fields["R"] = lines[0] if kind == "pick" else str(len(lines))
    elif kind != "form":
        a, b = map(int, inputs)
        result = {
            "add": lambda: a + b,
            "sub": lambda: a - b,
            "mul": lambda: a * b,
            "div": lambda: a / b,
            "ceil": lambda: -(-a // b),
        }[kind]()
        fields["R"] = str(int(result) if int(result) == result else result)
    return re.sub(r"\{([123R])\}", lambda m: fields[m[1]], template)


def page(filename, heading, desc, content, crumbs, kind):
    title = esc(heading + " | 교실맥")
    url = BASE + filename
    description = esc(desc)
    trail = [("교실맥", "")] + crumbs
    schema = {
        "@context": "https://schema.org",
        "@type": kind,
        "name": heading,
        "inLanguage": "ko-KR",
        "url": url,
        "description": desc,
        "breadcrumb": {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {
                    "@type": "ListItem",
                    "position": i + 1,
                    "name": label,
                    "item": BASE + path,
                }
                for i, (label, path) in enumerate(trail)
            ],
        },
    }
    structured = json.dumps(schema, ensure_ascii=False).replace("<", "\\u003c")
    links = "".join(f'<a href="{path}">{label}</a>' for label, path in trail[1:-1])
    return f"""<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>{title}</title><meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="교실맥">
<meta property="og:type" content="website"><meta property="og:url" content="{url}">
<meta property="og:title" content="{title}"><meta property="og:description" content="{description}">
<meta property="og:image" content="{BASE}share.png"><meta property="og:image:alt" content="맥북과 오리 선생님, 교실맥">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="apple-touch-icon.png" sizes="180x180">
<link rel="manifest" href="site.webmanifest"><link rel="stylesheet" href="style.css?v=lavender">
<script type="application/ld+json">{structured}</script>
</head><body class="reference"><header><div class="wrap bar">
<a class="brand" href="index.html"><img src="mark.png" alt="" width="50" height="50">교실맥</a>
<nav aria-label="자료실">{links}<a href="index.html">단축어 검색</a></nav></div></header>
<main class="wrap">{content}</main></body></html>""".encode()


def detail(entry, sources):
    code = entry["id"]
    school, listing, symbol = GRADES[code[0]]
    title, group, key, kind, desc, prompts, inputs, _ = entry["row"]
    org, source, href, _ = sources[key]
    if not href.startswith("https://"):
        raise ValueError(key)
    label = KINDS.get(kind, "계산")
    fields = "".join(
        f"<dt>{esc(q)}</dt><dd>{esc(a)}</dd>" for q, a in zip(prompts, inputs)
    )
    cloud = entry.get("icloud", "")
    add = ""
    if re.fullmatch(r"https://www\.icloud\.com/shortcuts/[a-f0-9]{32}", cloud):
        add = f'<a class="icloud" href="{cloud}" rel="noopener noreferrer" target="_blank"><i class="icon cloud"></i>iCloud로 추가</a>'
    file = entry["file"]
    hint = " · 실행할 때마다 무작위 선택" if kind == "pick" else ""
    content = f"""<section class="sheet">
    <a class="eyebrow" href="{listing}"><i class="icon {symbol}"></i>{school} · {esc(group)} · {label} · {code}</a>
    <h1>{esc(title)}</h1><p>{esc(desc)}</p>
    <div class="actions wide"><a class="download" href="files/{quote(file, safe="")}" download="{esc(file)}"><i class="icon get"></i>설치 파일 받기</a>{add}</div>
    <p class="note">iCloud 링크에서 Safari가 앱 열기를 물으면 ‘허용’을 선택하세요. 앱이 열리지 않으면 설치 파일을 받아 Finder에서 두 번 클릭하세요. 단축어 앱에서 이름과 동작을 확인한 뒤 ‘단축어 추가’를 누르세요.</p>
    <h2>입력 예시</h2><dl>{fields}</dl>
    <h2>결과 예시{hint}</h2><div class="preview">{esc(example(entry["row"]))}</div>
    <p class="note">가상 입력을 사용한 예시입니다. 실명과 학번은 입력하지 마세요. 자동 예약·조회·발송·AI 판단은 하지 않습니다.</p>
    <h2>관련 업무 근거</h2><a class="source" rel="noreferrer" href="{esc(href)}">{esc(org)} · {esc(source)}<i class="icon right"></i></a>
    </section>"""
    return page(
        code + ".html",
        f"{title} · {school} 교사용 맥 단축어 {code}",
        f"{school} {group}용 Mac 단축어입니다. {desc} 입력 예시와 결과를 확인하고 iCloud 또는 설치 파일로 추가하세요.",
        content,
        [(school + " 단축어", listing), (title, code + ".html")],
        "WebPage",
    )


def build(site: Path):
    raw = (site / "catalog.js").read_text(encoding="utf-8").strip()
    catalog = json.loads(raw.removeprefix("const catalog = ").removesuffix(";"))
    entries = catalog["items"]
    pages = {}
    for prefix, (school, filename, symbol) in GRADES.items():
        rows = []
        for entry in entries:
            code = entry["id"]
            if not re.fullmatch(r"[EMH](?:0[0-9][0-9]|100)", code):
                raise ValueError(code)
            if code[0] != prefix:
                continue
            title, group, _, _, desc = entry["row"][:5]
            pages[code + ".html"] = detail(entry, catalog["sources"])
            rows.append(
                f'<li><a href="{code}.html"><small>{code} · {esc(group)}</small><strong>{esc(title)}</strong>{esc(desc)}</a></li>'
            )
        if len(rows) != 100:
            raise ValueError(school)
        heading = f"{school} 교사용 Mac 단축어 100개"
        summary = f"{school} 수업 준비, 학급 운영, 평가·기록, 가정 소통, 진로·활동, 행정 업무에 쓸 맥 단축어를 찾아보세요."
        content = f'<h1><i class="icon {symbol}"></i>{heading}</h1><p>{summary}</p><ul class="directory">{"".join(rows)}</ul>'
        pages[filename] = page(
            filename, heading, summary, content, [(heading, filename)], "CollectionPage"
        )
    urls = "".join(f"<url><loc>{BASE}{name}</loc></url>\n" for name in ["", *pages])
    pages["sitemap.xml"] = (
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'.encode()
    )
    return pages
