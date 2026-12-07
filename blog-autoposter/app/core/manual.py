"""무료 방식: Claude 채팅(구독)에 붙여넣을 요청문을 만들고, 받은 답변을 원고로 읽어 들입니다.

API 를 부르지 않으므로 API 요금이 들지 않습니다.
요청문에는 네이버 검색 API 데이터와 중개사무소 정보를 넣지 않습니다 (ai.py 와 같은 재료만 씀).
"""
from __future__ import annotations

import re

from app.core import ai, rules
from app.core.schema import EMPHASIS_KINDS


# ---------------------------------------------------------------- 요청문

def suggest_prompt(topic: str, post_type: str, source_text: str = "") -> str:
    rules_text = ai.render_prompt("suggest_system.md", banned=ai.banned_words())
    return ai.render_prompt(
        "chat_suggest.md",
        suggest_rules=rules_text,
        topic=topic.strip(),
        post_type=post_type,
        source_text=source_text.strip() or "없음",
    ).strip()


def write_prompt(req: ai.WriteRequest) -> str:
    system = ai.render_prompt(
        "chat_write.md",
        common_rules=ai.common_rules(req),
        highlights=rules.ranking().get("highlights", 7),
    )
    return (system.strip() + "\n\n---\n" + ai.write_user(req).strip()).strip()


def revise_prompt(instruction: str) -> str:
    return (
        "방금 쓴 원고를 아래처럼 고쳐 주세요. 고친 원고 전체를 처음과 같은 형식으로 다시 주세요. "
        "요청에 없는 부분은 바꾸지 않고, 규칙(과장 금지, 지어내기 금지, (확인 필요) 표시, ==강조==)은 그대로 지킵니다.\n\n"
        f"고칠 내용:\n{instruction.strip()}"
    )


# ---------------------------------------------------------------- 답변 읽기

class ParseError(ValueError):
    pass


_HL = re.compile(r"==(.+?)==")
_TAG = re.compile(r"#([^\s#,]+)")


def _strip_fences(text: str) -> list[str]:
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    return [ln for ln in lines if not ln.strip().startswith("```")]


def _clean_inline(s: str, highlights: list[str]) -> str:
    """==강조== 를 모으고 표시를 지웁니다. **굵게** 표시도 지웁니다."""
    for m in _HL.finditer(s):
        phrase = m.group(1).strip()
        if phrase and phrase not in highlights:
            highlights.append(phrase)
    s = _HL.sub(lambda m: m.group(1), s)
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    return s.strip()


def _is_tag_line(s: str) -> bool:
    s = s.strip()
    return bool(s) and s.startswith("#") and not s.startswith("# ") and all(w.startswith("#") for w in s.split())


def _section_kind(heading: str) -> str:
    h = heading.replace(" ", "")
    if "자주묻는질문" in h or h.upper().startswith("FAQ"):
        return "faq"
    if h.startswith("해시태그") or h.startswith("태그"):
        return "tags"
    if h.startswith("작성자참고"):
        return "notes"
    if h in ("마무리", "마치며", "정리", "맺음말"):
        return "closing"
    return "body"


def parse_post(text: str) -> dict:
    """채팅 답변(정해진 Markdown 형식)을 원고 구조로 바꿉니다."""
    lines = _strip_fences(text)
    title_idx = next((i for i, ln in enumerate(lines) if re.match(r"^#\s+\S", ln.strip())), None)
    if title_idx is None:
        raise ParseError("제목 줄('# 제목')을 찾지 못했습니다. 채팅 답변 전체를 그대로 붙여넣어 주세요.")
    highlights: list[str] = []
    title = re.sub(r"^#\s+", "", lines[title_idx].strip())
    title = _clean_inline(re.sub(r"^제목\s*[:：]\s*", "", title), [])

    content: dict = {
        "title": title, "title_alternatives": [], "intro": "", "sections": [], "closing": "",
        "faq": [], "highlights": highlights, "hashtags": [], "facts": [], "writer_notes": [],
    }
    intro: list[str] = []
    closing: list[str] = []
    kind = "intro"
    section: dict | None = None
    para: list[str] = []
    bullets: list[str] = []
    table: list[list[str]] = []

    def block(k: str, text: str = "", items=None, rows=None) -> None:
        if section is not None:
            section["blocks"].append({"kind": k, "text": text, "items": items or [], "rows": rows or []})

    def flush() -> None:
        nonlocal para, bullets, table
        if para:
            block("paragraph", "\n".join(para))
        if bullets:
            block("bullets", items=bullets)
        if table:
            block("table", rows=table)
        para, bullets, table = [], [], []

    for raw in lines[title_idx + 1:]:
        line = raw.strip()
        m = re.match(r"^##+\s+(.+)$", line)
        if m:
            flush()
            heading = _clean_inline(m.group(1), [])
            kind = _section_kind(heading)
            section = None
            if kind == "body":
                section = {"heading": heading, "blocks": []}
                content["sections"].append(section)
            continue
        if not line:
            if kind == "body":
                flush()
            continue
        alt = re.match(r"^다른\s*제목\s*[:：]\s*(.+)$", line)
        if alt and kind == "intro":
            content["title_alternatives"] = [t.strip() for t in re.split(r"\s+/\s+|\s*\|\s*", alt.group(1)) if t.strip()]
            continue
        if _is_tag_line(line) or kind == "tags":
            content["hashtags"] += [t for t in _TAG.findall(line) if t not in content["hashtags"]]
            continue
        if kind == "notes":
            content["writer_notes"].append(re.sub(r"^[-*·]\s*", "", line))
            continue
        if kind == "faq":
            q = re.match(r"^\**Q[.:．]?\s*\**\s*(.+)$", line)
            a = re.match(r"^\**A[.:．]?\s*\**\s*(.+)$", line)
            if q:
                content["faq"].append({"q": _clean_inline(q.group(1), highlights), "a": ""})
            elif a and content["faq"]:
                content["faq"][-1]["a"] = _clean_inline(a.group(1), highlights)
            elif content["faq"]:
                content["faq"][-1]["a"] = (content["faq"][-1]["a"] + " " + _clean_inline(line, highlights)).strip()
            continue
        if kind == "closing":
            closing.append(_clean_inline(line, highlights))
            continue
        if kind == "intro":
            if not re.match(r"^\[?도입\]?$", line):
                intro.append(_clean_inline(line, highlights))
            continue
        # 본문 소제목 아래
        photo = re.match(r"^\[\s*사진\s*[:：]?\s*(.*?)\s*\]$", line)
        if photo:
            flush()
            block("photo", photo.group(1) or "사진")
        elif line.startswith("|"):
            if para or bullets:
                flush()
            cells = [_clean_inline(c, highlights) for c in line.strip("|").split("|")]
            if not all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) for c in cells if c):
                table.append(cells)
        elif re.match(r"^[-*·]\s+", line):
            if para or table:
                flush()
            bullets.append(_clean_inline(re.sub(r"^[-*·]\s+", "", line), highlights))
        elif line.startswith(">"):
            flush()
            block("quote", _clean_inline(line.lstrip("> "), highlights))
        else:
            if bullets or table:
                flush()
            para.append(_clean_inline(line, highlights))
    flush()

    content["intro"] = "\n".join(intro)
    content["closing"] = "\n".join(closing)
    content["faq"] = [f for f in content["faq"] if f["q"] and f["a"]]
    content["sections"] = [s for s in content["sections"] if s["blocks"]]
    if not content["sections"]:
        raise ParseError("소제목('## 소제목')과 본문을 찾지 못했습니다. 채팅 답변 전체를 그대로 붙여넣어 주세요.")

    # '(확인 필요)' 가 붙은 문장은 근거 확인 목록으로
    body_texts = [content["intro"], content["closing"]] + [
        t for s in content["sections"] for b in s["blocks"] for t in [b["text"], *b["items"], *sum(b["rows"], [])]
    ] + [f["a"] for f in content["faq"]]
    for t in body_texts:
        for sent in re.split(r"(?<=[.!?다요])\s+|\n", t or ""):
            if "확인 필요" in sent:
                content["facts"].append({"claim": sent.strip(), "basis": "채팅 원고에 '(확인 필요)' 표시", "needs_check": True})
    return content


def parse_suggest(text: str) -> dict:
    """채팅의 키워드 추천 답변을 읽습니다."""
    out = {"main_keyword": "", "sub_keywords": [], "hashtags": [], "emphasis": [], "angle": ""}
    in_emph = False
    for raw in _strip_fences(text):
        line = raw.strip()
        if not line:
            continue
        m = re.match(r"^\**([가-힣 ]+?)\**\s*[:：]\s*(.*)$", line)
        key = m.group(1).replace(" ", "") if m else ""
        if key == "대표키워드":
            out["main_keyword"] = m.group(2).strip()
            in_emph = False
        elif key == "보조키워드":
            out["sub_keywords"] = [s.strip() for s in re.split(r"[,，、]", m.group(2)) if s.strip()]
            in_emph = False
        elif key == "해시태그":
            out["hashtags"] = _TAG.findall(m.group(2)) or [t for t in re.split(r"[\s,]+", m.group(2)) if t]
            in_emph = False
        elif key == "관점":
            out["angle"] = m.group(2).strip()
            in_emph = False
        elif key == "강조":
            in_emph = True
        elif in_emph and re.match(r"^[-*·]\s*", line):
            item = re.sub(r"^[-*·]\s*", "", line)
            k = re.match(r"^\[([^\]]+)\]\s*(.+)$", item)
            kind, body = (k.group(1).strip(), k.group(2)) if k else ("기타", item)
            out["emphasis"].append({
                "text": body.strip(),
                "kind": kind if kind in EMPHASIS_KINDS else "기타",
                "needs_check": "확인 필요" in body,
            })
    if not out["main_keyword"]:
        raise ParseError("'대표 키워드:' 줄을 찾지 못했습니다. 채팅 답변 전체를 그대로 붙여넣어 주세요.")
    return out
