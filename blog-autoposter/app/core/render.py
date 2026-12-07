"""원고 JSON 을 네이버 붙여넣기용 HTML, 일반 글자, Markdown 으로 바꿉니다.

중개사무소 정보 상자와 해시태그는 Claude 가 아니라 이 코드가 넣습니다
(사무소 정보는 Claude 에 보내지 않습니다).
"""
from __future__ import annotations

import html
import re
from dataclasses import dataclass, field

HIGHLIGHT_STYLE = "background-color:#fff59d"
HEADING_STYLE = "font-size:19px"
PHOTO_STYLE = "color:#8c8c8c"

AI_NOTICE = "이 글은 AI 도구의 도움을 받아 초안을 만든 뒤 대표 공인중개사가 직접 확인하고 고쳐 작성했습니다."

OFFICE_FIELDS = [
    ("name", "상호"),
    ("owner", "대표 공인중개사"),
    ("address", "소재지"),
    ("phone", "연락처"),
    ("reg_no", "등록번호"),
]


def count_chars(text: str) -> int:
    """공백(띄어쓰기·줄바꿈) 제외 글자수."""
    return len(re.sub(r"\s", "", text))


@dataclass
class Rendered:
    html: str
    plain: str
    body_plain: str                       # 글자수 계산용 (사무소 정보·해시태그 제외)
    body_chars: int
    total_chars: int
    highlights_missing: list[str] = field(default_factory=list)
    photo_count: int = 0


def _esc(s: str) -> str:
    return html.escape(s, quote=False)


def _mark(text: str, remaining: list[str]) -> str:
    """text 안에서 아직 칠하지 않은 강조 구절을 처음 한 번만 노란색으로 칠합니다."""
    spans: list[tuple[int, int]] = []
    for phrase in list(remaining):
        if not phrase:
            remaining.remove(phrase)
            continue
        start = text.find(phrase)
        if start < 0:
            continue
        end = start + len(phrase)
        if any(not (end <= s or start >= e) for s, e in spans):
            continue  # 이미 칠한 구절과 겹치면 건너뜀
        spans.append((start, end))
        remaining.remove(phrase)
    spans.sort()
    out, pos = [], 0
    for s, e in spans:
        out.append(_esc(text[pos:s]))
        out.append(f'<span style="{HIGHLIGHT_STYLE}">{_esc(text[s:e])}</span>')
        pos = e
    out.append(_esc(text[pos:]))
    return "".join(out)


def _paragraphs(text: str, remaining: list[str]) -> list[str]:
    lines = [ln.strip() for ln in text.split("\n")]
    return [f"<p>{_mark(ln, remaining)}</p>" for ln in lines if ln]


def _clean_tag(tag: str) -> str:
    tag = tag.strip().lstrip("#").replace(" ", "")
    return tag


def office_complete(office: dict) -> bool:
    return all((office.get(k) or "").strip() for k, _ in OFFICE_FIELDS)


def office_box_html(office: dict) -> str:
    rows = "".join(
        f"<tr><td><b>{label}</b></td><td>{_esc(office.get(key, '').strip())}</td></tr>"
        for key, label in OFFICE_FIELDS
    )
    return (
        '<table border="1" style="border-collapse:collapse">'
        '<tr><td colspan="2"><b>중개사무소 정보</b></td></tr>'
        f"{rows}</table>"
    )


def office_box_plain(office: dict) -> str:
    lines = ["[중개사무소 정보]"]
    lines += [f"{label}: {office.get(key, '').strip()}" for key, label in OFFICE_FIELDS]
    return "\n".join(lines)


def render_post(
    content: dict,
    office: dict,
    *,
    office_position: str = "bottom",
    ai_notice: bool = False,
) -> Rendered:
    remaining = [h.strip() for h in content.get("highlights", []) if h.strip()]
    h: list[str] = []          # HTML 조각
    p: list[str] = []          # 일반 글자 조각
    body: list[str] = []       # 글자수 계산용
    photos = 0

    show_top = office_position in ("top", "both") and office_complete(office)
    show_bottom = office_position in ("bottom", "both") and office_complete(office)

    if show_top:
        h.append(office_box_html(office))
        h.append("<p><br></p>")
        p.append(office_box_plain(office))
        p.append("")

    intro = content.get("intro", "").strip()
    if intro:
        h += _paragraphs(intro, remaining)
        h.append("<p><br></p>")
        p += [intro, ""]
        body.append(intro)

    for sec in content.get("sections", []):
        heading = sec.get("heading", "").strip()
        if heading:
            h.append(f'<p><b><span style="{HEADING_STYLE}">{_esc(heading)}</span></b></p>')
            p.append(f"■ {heading}")
            body.append(heading)
        for blk in sec.get("blocks", []):
            kind = blk.get("kind")
            text = (blk.get("text") or "").strip()
            if kind == "paragraph" and text:
                h += _paragraphs(text, remaining)
                p.append(text)
                body.append(text)
            elif kind == "quote" and text:
                h.append(f"<blockquote><p>{_mark(text, remaining)}</p></blockquote>")
                p.append(f"“{text}”")
                body.append(text)
            elif kind == "bullets":
                items = [i.strip() for i in blk.get("items", []) if i.strip()]
                if items:
                    h.append("<ul>" + "".join(f"<li>{_mark(i, remaining)}</li>" for i in items) + "</ul>")
                    p += [f"· {i}" for i in items]
                    body += items
            elif kind == "table":
                rows = [r for r in blk.get("rows", []) if r]
                if rows:
                    head = "".join(f"<td><b>{_esc(c)}</b></td>" for c in rows[0])
                    rest = "".join(
                        "<tr>" + "".join(f"<td>{_mark(c, remaining)}</td>" for c in r) + "</tr>"
                        for r in rows[1:]
                    )
                    h.append(f'<table border="1" style="border-collapse:collapse"><tr>{head}</tr>{rest}</table>')
                    p += [" | ".join(r) for r in rows]
                    body += [" ".join(r) for r in rows]
            elif kind == "photo":
                photos += 1
                caption = text or "사진"
                h.append(f'<p style="{PHOTO_STYLE}">[사진 자리 {photos}] {_esc(caption)}</p>')
                p.append(f"[사진 자리 {photos}] {caption}")
        h.append("<p><br></p>")
        p.append("")

    closing = content.get("closing", "").strip()
    if closing:
        h += _paragraphs(closing, remaining)
        h.append("<p><br></p>")
        p += [closing, ""]
        body.append(closing)

    faq = [f for f in content.get("faq", []) if f.get("q") and f.get("a")]
    if faq:
        h.append(f'<p><b><span style="{HEADING_STYLE}">자주 묻는 질문</span></b></p>')
        p.append("■ 자주 묻는 질문")
        body.append("자주 묻는 질문")
        for f in faq:
            h.append(f"<p><b>Q. {_esc(f['q'].strip())}</b></p>")
            h.append(f"<p>A. {_mark(f['a'].strip(), remaining)}</p>")
            p += [f"Q. {f['q'].strip()}", f"A. {f['a'].strip()}"]
            body += [f["q"], f["a"]]
        h.append("<p><br></p>")
        p.append("")

    if ai_notice:
        h.append(f'<p style="{PHOTO_STYLE}">{_esc(AI_NOTICE)}</p>')
        p.append(AI_NOTICE)

    if show_bottom:
        h.append(office_box_html(office))
        h.append("<p><br></p>")
        p += [office_box_plain(office), ""]

    tags = [_clean_tag(t) for t in content.get("hashtags", []) if _clean_tag(t)]
    if tags:
        line = " ".join(f"#{t}" for t in tags)
        h.append(f"<p>{_esc(line)}</p>")
        p.append(line)

    body_plain = "\n".join(body)
    plain = "\n".join(p).strip() + "\n"
    return Rendered(
        html="\n".join(h),
        plain=plain,
        body_plain=body_plain,
        body_chars=count_chars(body_plain),
        total_chars=count_chars(plain),
        highlights_missing=remaining,
        photo_count=photos,
    )


def to_markdown(content: dict, office: dict | None = None) -> str:
    """웹사이트 문구·챗봇 지식으로 다시 쓰기 좋은 Markdown."""
    out = [f"# {content.get('title', '').strip()}", ""]
    if content.get("intro"):
        out += [content["intro"].strip(), ""]
    for sec in content.get("sections", []):
        out += [f"## {sec.get('heading', '').strip()}", ""]
        for blk in sec.get("blocks", []):
            kind = blk.get("kind")
            if kind in ("paragraph", "quote") and blk.get("text", "").strip():
                prefix = "> " if kind == "quote" else ""
                out += [prefix + blk["text"].strip(), ""]
            elif kind == "bullets":
                out += [f"- {i.strip()}" for i in blk.get("items", []) if i.strip()] + [""]
            elif kind == "table" and blk.get("rows"):
                rows = blk["rows"]
                out.append("| " + " | ".join(rows[0]) + " |")
                out.append("|" + "---|" * len(rows[0]))
                out += ["| " + " | ".join(r) + " |" for r in rows[1:]]
                out.append("")
    if content.get("closing"):
        out += [content["closing"].strip(), ""]
    if content.get("faq"):
        out += ["## 자주 묻는 질문", ""]
        for f in content["faq"]:
            out += [f"**Q. {f['q'].strip()}**", "", f"A. {f['a'].strip()}", ""]
    if office and office_complete(office):
        out += ["---", ""] + [f"- {label}: {office[key].strip()}" for key, label in OFFICE_FIELDS] + [""]
    return "\n".join(out)
