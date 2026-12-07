"""원고를 웹사이트·챗봇에서 다시 쓰도록 파일로 내보냅니다.

- export/posts/날짜_번호.md   : 글 전체 (웹사이트 문구 재료)
- export/posts/날짜_번호.html : 네이버에 직접 붙여넣을 때 쓰는 파일
- export/faq.jsonl            : 자주 묻는 질문 (챗봇 지식). 같은 글을 다시 내보내면 그 글의 줄만 바뀝니다.
"""
from __future__ import annotations

import html as _html
import json
from datetime import date
from pathlib import Path

from app import config
from app.core.render import Rendered, to_markdown


def _stem(post_id: int) -> str:
    return f"{date.today():%Y%m%d}_{post_id:04d}"


def export_post(post_id: int, content: dict, office: dict, rendered: Rendered) -> dict[str, Path]:
    config.ensure_dirs()
    folder = config.EXPORT_DIR / "posts"
    stem = _stem(post_id)
    md = folder / f"{stem}.md"
    md.write_text(to_markdown(content, office), encoding="utf-8")
    html = folder / f"{stem}.html"
    title = _html.escape(content.get("title", ""))
    html.write_text(
        "<!doctype html><html lang='ko'><head><meta charset='utf-8'>"
        f"<title>{title}</title></head><body>"
        f"<h1>{title}</h1>\n{rendered.html}\n</body></html>",
        encoding="utf-8",
    )
    _write_faq(post_id, content)
    return {"md": md, "html": html}


def _write_faq(post_id: int, content: dict) -> None:
    path = config.EXPORT_DIR / "faq.jsonl"
    lines: list[str] = []
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            try:
                if json.loads(line).get("post_id") != post_id:
                    lines.append(line)
            except json.JSONDecodeError:
                continue
    for f in content.get("faq", []):
        if f.get("q") and f.get("a"):
            lines.append(json.dumps({
                "q": f["q"].strip(),
                "a": f["a"].strip(),
                "post_id": post_id,
                "title": content.get("title", ""),
                "exported": date.today().isoformat(),
            }, ensure_ascii=False))
    path.write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")
