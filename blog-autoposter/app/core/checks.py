"""원고 점검 (모두 코드로 계산, AI 를 쓰지 않음)."""
from __future__ import annotations

import re
from dataclasses import dataclass

from app.core import rules
from app.core.render import OFFICE_FIELDS, Rendered
from app.core.tokens import jaccard, tokenize

OK, WARN, ERROR = "ok", "warn", "error"


@dataclass
class Check:
    level: str     # ok / warn / error
    item: str
    message: str


def check_office(office: dict) -> list[Check]:
    out: list[Check] = []
    missing = [label for key, label in OFFICE_FIELDS if not (office.get(key) or "").strip()]
    if missing:
        out.append(Check(ERROR, "사무소 정보", f"비어 있는 항목: {', '.join(missing)} (공인중개사법 제18조의2 표시 의무)"))
    name = (office.get("name") or "").strip()
    if name and not ("공인중개사사무소" in name or "부동산중개" in name):
        out.append(Check(ERROR, "상호", "상호에 '공인중개사사무소' 또는 '부동산중개'가 들어가야 합니다 (공인중개사법 제18조)"))
    phone = (office.get("phone") or "").strip()
    if phone and not re.fullmatch(r"[0-9\-\s()]{8,20}", phone):
        out.append(Check(WARN, "연락처", "전화번호 형식을 확인해 주세요"))
    if not out:
        out.append(Check(OK, "사무소 정보", "상호·대표·소재지·연락처·등록번호가 모두 들어 있습니다"))
    return out


def _count(text: str, word: str) -> int:
    return text.count(word) if word else 0


def check_post(
    content: dict,
    rendered: Rendered,
    *,
    post_type: str,
    main_keyword: str,
    sub_keywords: list[str],
    office: dict,
    past_titles: list[str] | None = None,
    issue_titles: list[str] | None = None,
) -> list[Check]:
    r = rules.ranking()
    out: list[Check] = []
    title = (content.get("title") or "").strip()
    body = rendered.body_plain
    full = title + "\n" + rendered.plain

    # 글자수
    lo, hi = rules.length_range(post_type)
    n = rendered.body_chars
    if n < lo:
        out.append(Check(WARN, "글자수", f"본문 {n:,}자 (공백 제외). {post_type} 기준 {lo:,}~{hi:,}자보다 {lo - n:,}자 짧습니다"))
    elif n > hi:
        out.append(Check(WARN, "글자수", f"본문 {n:,}자 (공백 제외). {post_type} 기준 {lo:,}~{hi:,}자보다 {n - hi:,}자 깁니다"))
    else:
        out.append(Check(OK, "글자수", f"본문 {n:,}자 (공백 제외), 기준 {lo:,}~{hi:,}자 안입니다"))

    # 제목
    if not title:
        out.append(Check(ERROR, "제목", "제목이 비어 있습니다"))
    else:
        if len(title) > int(r.get("title_max_chars", 40)):
            out.append(Check(WARN, "제목", f"제목이 {len(title)}자입니다. {r.get('title_max_chars')}자 이하를 권장합니다"))
        kw = r.get("keyword", {})
        if kw.get("title_must_include_main") and main_keyword and main_keyword not in title:
            out.append(Check(WARN, "제목", f"제목에 대표 키워드 '{main_keyword}'가 없습니다"))
        thr = float(r.get("title_similarity_warn", 0.5))
        tt = tokenize(title)
        for label, titles in (("내 예전 글", past_titles or []), ("오늘 기사", issue_titles or [])):
            best = max(((jaccard(tt, tokenize(t)), t) for t in titles if t and t != title), default=(0.0, ""))
            if best[0] >= thr:
                out.append(Check(WARN, "제목 유사도", f"{label} 제목과 {best[0]:.0%} 겹칩니다: {best[1]}"))

    # 키워드 횟수
    kw = r.get("keyword", {})
    if main_keyword:
        c = _count(body, main_keyword)
        lo_k, hi_k = int(kw.get("body_main_min", 3)), int(kw.get("body_main_max", 8))
        if c < lo_k:
            out.append(Check(WARN, "대표 키워드", f"본문에 '{main_keyword}' {c}번. {lo_k}번 이상 권장"))
        elif c > hi_k:
            out.append(Check(WARN, "대표 키워드", f"본문에 '{main_keyword}' {c}번. {hi_k}번을 넘으면 반복 남용으로 보일 수 있습니다"))
        else:
            out.append(Check(OK, "대표 키워드", f"본문에 '{main_keyword}' {c}번"))
    missing_sub = [s for s in sub_keywords if s and _count(body, s) < int(kw.get("sub_each_min", 1))]
    if missing_sub:
        out.append(Check(WARN, "보조 키워드", f"본문에 없는 보조 키워드: {', '.join(missing_sub)}"))

    # 금지어·과장 표현
    for w in r.get("banned_words", []):
        if w in full:
            out.append(Check(ERROR, "금지어", f"'{w}'라는 말이 들어 있습니다. 다른 말로 바꿔 주세요"))
    exag = [w for w in r.get("exaggeration_words", []) if w in full]
    if exag:
        out.append(Check(ERROR, "과장 표현", f"과장 표현: {', '.join(exag)} (공인중개사법 제18조의2 부당 표시·광고 주의)"))

    # 강조·사진·해시태그
    want_hl = int(r.get("highlights", 7))
    got_hl = len(content.get("highlights", [])) - len(rendered.highlights_missing)
    if rendered.highlights_missing:
        out.append(Check(WARN, "강조", f"본문에서 못 찾은 강조 구절 {len(rendered.highlights_missing)}개: {' / '.join(rendered.highlights_missing)}"))
    if got_hl != want_hl:
        out.append(Check(WARN, "강조", f"노란 강조 {got_hl}개 (기준 {want_hl}개)"))
    if rendered.photo_count < int(r.get("photos_min", 3)):
        out.append(Check(WARN, "사진", f"사진 자리 {rendered.photo_count}개 (기준 {r.get('photos_min')}개 이상)"))
    tags = [t for t in content.get("hashtags", []) if t.strip()]
    hmin, hmax = int(r["hashtags"]["min"]), int(r["hashtags"]["max"])
    if not hmin <= len(tags) <= hmax:
        out.append(Check(WARN, "해시태그", f"해시태그 {len(tags)}개 (기준 {hmin}~{hmax}개)"))

    # 확인이 필요한 사실
    unchecked = [f for f in content.get("facts", []) if f.get("needs_check")]
    if unchecked:
        out.append(Check(WARN, "사실 확인", f"근거 확인이 필요한 내용 {len(unchecked)}건. 아래 '작성자 참고'를 보고 고쳐 주세요"))

    out += [c for c in check_office(office) if c.level != OK]
    return out


def has_errors(checks: list[Check]) -> bool:
    return any(c.level == ERROR for c in checks)
