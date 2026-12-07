"""제목을 단어로 나누는 간단한 도구 (AI 를 쓰지 않음).

kiwipiepy 가 설치돼 있으면 명사 추출을 쓰고, 없으면 조사를 떼는 규칙으로 처리합니다.
"""
from __future__ import annotations

import html
import re
from functools import lru_cache

PARTICLES = sorted(
    ["으로써", "에서는", "까지", "부터", "에서", "으로", "에게", "이다", "하는", "했다", "한다",
     "은", "는", "이", "가", "을", "를", "에", "의", "로", "와", "과", "도", "만", "서"],
    key=len,
    reverse=True,
)
STOPWORDS = {
    "속보", "단독", "종합", "포토", "영상", "기자", "오늘", "올해", "내년", "작년", "관련",
    "위해", "대한", "통해", "따라", "이후", "이번", "지난", "최근", "가능", "것으로", "예정",
}


def clean_title(title: str) -> str:
    t = html.unescape(re.sub(r"<[^>]+>", "", title))
    t = re.sub(r"\[[^\]]{1,12}\]|【[^】]{1,12}】|\([^)]{1,10}\)", " ", t)  # [단독] (종합) 등
    t = re.sub(r"[\"'“”‘’…·]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


@lru_cache(maxsize=1)
def _kiwi():
    try:
        from kiwipiepy import Kiwi  # type: ignore
        return Kiwi()
    except Exception:
        return None


def _strip_particle(word: str) -> str:
    for p in PARTICLES:
        if word.endswith(p) and len(word) - len(p) >= 2:
            return word[: -len(p)]
    return word


def tokenize(text: str) -> set[str]:
    text = clean_title(text)
    kiwi = _kiwi()
    if kiwi is not None:
        words = {t.form for t in kiwi.tokenize(text) if t.tag in ("NNG", "NNP", "SL", "SN") and len(t.form) >= 2}
    else:
        words = set()
        for w in re.findall(r"[가-힣A-Za-z0-9]+", text):
            w = _strip_particle(w)
            if len(w) >= 2:
                words.add(w)
    return {w for w in words if w not in STOPWORDS}


def jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)
