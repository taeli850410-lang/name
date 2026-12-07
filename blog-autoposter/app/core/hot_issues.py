"""오늘의 핫이슈 Top 20.

- 네이버 뉴스: 화면 표시·순위 계산 전용. ai_allowed=False 로 표시해 Claude 에 보내지 못하게 합니다.
- 정부·서울시 보도자료 RSS: ai_allowed=True. 요약·원고 재료로 쓸 수 있습니다.

묶기(클러스터링)와 순위는 모두 코드로 계산합니다.
"""
from __future__ import annotations

import email.utils
import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

import requests

from app import config
from app.core import rules
from app.core.tokens import clean_title, jaccard, tokenize

KST = timezone(timedelta(hours=9))
JACCARD_THRESHOLD = 0.4


@dataclass
class Article:
    title: str
    link: str
    press: str
    published: datetime
    source: str                 # "naver" / RSS 이름
    ai_allowed: bool
    summary: str = ""           # RSS 요약 (ai_allowed=True 일 때만 채움)


@dataclass
class Issue:
    title: str                  # 대표 제목 (묶음 안에서 가장 가운데 있는 제목)
    articles: list[Article] = field(default_factory=list)
    score: float = 0.0
    topic_terms: str = ""       # 클릭하면 주제 칸에 들어갈 단어

    @property
    def ai_allowed(self) -> bool:
        return all(a.ai_allowed for a in self.articles)

    @property
    def press_count(self) -> int:
        return len({a.press for a in self.articles})

    @property
    def source_label(self) -> str:
        return "보도자료" if self.ai_allowed else "네이버 뉴스(표시 전용)"


# ---------- 수집 ----------

def _short(e: Exception) -> str:
    if isinstance(e, requests.HTTPError) and e.response is not None:
        return f"HTTP {e.response.status_code}"
    if isinstance(e, requests.Timeout):
        return "응답 시간 초과"
    if isinstance(e, requests.ConnectionError):
        return "접속 실패"
    return type(e).__name__


def fetch_naver_news(session: requests.Session | None = None) -> tuple[list[Article], list[str]]:
    """네이버 뉴스 검색 API. 키가 없으면 빈 목록."""
    errors: list[str] = []
    if not (config.NAVER_CLIENT_ID and config.NAVER_CLIENT_SECRET):
        return [], ["네이버 검색 API 키(.env 의 NAVER_CLIENT_ID, NAVER_CLIENT_SECRET)가 없어 네이버 뉴스는 건너뜁니다"]
    cfg = rules.sources()["naver_news"]
    s = session or requests.Session()
    headers = {
        "X-Naver-Client-Id": config.NAVER_CLIENT_ID,
        "X-Naver-Client-Secret": config.NAVER_CLIENT_SECRET,
    }
    since = datetime.now(KST) - timedelta(hours=int(cfg.get("hours", 24)))
    out: list[Article] = []
    seen: set[str] = set()
    for q in cfg["queries"]:
        try:
            resp = s.get(
                cfg["endpoint"],
                params={"query": q, "display": int(cfg.get("display", 100)), "start": 1, "sort": cfg.get("sort", "date")},
                headers=headers,
                timeout=10,
            )
            resp.raise_for_status()
        except requests.RequestException as e:
            errors.append(f"네이버 뉴스 '{q}' 수집 실패: {_short(e)}")
            continue
        for it in resp.json().get("items", []):
            link = it.get("originallink") or it.get("link") or ""
            if not link or link in seen:
                continue
            seen.add(link)
            try:
                pub = email.utils.parsedate_to_datetime(it.get("pubDate", ""))
            except (TypeError, ValueError):
                continue
            if pub < since:
                continue
            out.append(Article(
                title=clean_title(it.get("title", "")),
                link=link,
                press=urlparse(link).netloc.removeprefix("www."),
                published=pub,
                source="naver",
                ai_allowed=False,
            ))
    return out, errors


def fetch_rss(session: requests.Session | None = None) -> tuple[list[Article], list[str]]:
    import feedparser

    errors: list[str] = []
    out: list[Article] = []
    s = session or requests.Session()
    since = datetime.now(KST) - timedelta(days=3)
    for feed in rules.sources().get("rss", []):
        try:
            resp = s.get(feed["url"], timeout=10, headers={"User-Agent": "Mozilla/5.0 (blog-autoposter)"})
            resp.raise_for_status()
        except requests.RequestException as e:
            errors.append(f"{feed['name']} RSS 수집 실패: {_short(e)} (rules/sources.yaml 주소 확인)")
            continue
        parsed = feedparser.parse(resp.content)
        for e in parsed.entries:
            t = e.get("published_parsed") or e.get("updated_parsed")
            pub = datetime(*t[:6], tzinfo=timezone.utc).astimezone(KST) if t else datetime.now(KST)
            if pub < since:
                continue
            summary = re.sub(r"<[^>]+>", " ", e.get("summary", "") or "")
            out.append(Article(
                title=clean_title(e.get("title", "")),
                link=e.get("link", ""),
                press=feed["name"],
                published=pub,
                source=feed["name"],
                ai_allowed=True,
                summary=re.sub(r"\s+", " ", summary).strip()[:2000],
            ))
    return out, errors


# ---------- 주제어 ----------

def topic_terms(title: str) -> str:
    """제목에서 사전에 있는 지역·사업 이름만 뽑습니다 (네이버 기사 제목 원문은 AI 에 보내지 않음)."""
    t = rules.terms()
    text = clean_title(title)
    found: list[str] = []
    zones = re.findall(r"[가-힣]{1,6}\d{1,3}(?:-\d{1,2})?구역", text)  # 예: 신림1구역, 한남2구역
    found += zones
    for r in sorted(t.get("regions", []), key=len, reverse=True):
        if r in text and not any(r in z for z in found):
            found.append(r)
    for p in sorted(t.get("projects", []), key=len, reverse=True):
        if p in text and not any(p in f for f in found):
            found.append(p)
    found = list(dict.fromkeys(found))
    found.sort(key=text.find)  # 제목에 나온 순서대로
    return " ".join(found)


def _region_project_key(title: str) -> str | None:
    terms = topic_terms(title).split()
    regions = [w for w in terms if w.endswith("구역") or w in rules.terms().get("regions", [])]
    projects = [w for w in terms if w in rules.terms().get("projects", [])]
    if regions and projects:
        return f"{regions[0]}|{projects[0]}"
    return None


# ---------- 묶기·순위 ----------

def cluster(articles: list[Article]) -> list[Issue]:
    """제목 단어가 40% 이상 겹치거나, 같은 지역명+사업명이면 같은 이슈로 묶습니다."""
    toks = [tokenize(a.title) for a in articles]
    keys = [_region_project_key(a.title) for a in articles]
    parent = list(range(len(articles)))

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(articles)):
        for j in range(i + 1, len(articles)):
            if articles[i].ai_allowed != articles[j].ai_allowed:
                continue  # 네이버 기사와 보도자료는 섞지 않음 (AI 사용 가능 여부가 다름)
            if jaccard(toks[i], toks[j]) >= JACCARD_THRESHOLD or (keys[i] and keys[i] == keys[j]):
                parent[find(i)] = find(j)

    groups: dict[int, list[int]] = {}
    for i in range(len(articles)):
        groups.setdefault(find(i), []).append(i)

    issues: list[Issue] = []
    for idx in groups.values():
        # 대표 제목: 다른 제목들과 가장 많이 겹치는 제목 (medoid)
        best = max(idx, key=lambda i: sum(jaccard(toks[i], toks[j]) for j in idx))
        issues.append(Issue(title=articles[best].title, articles=[articles[i] for i in idx]))
    return issues


def score(issue: Issue, interest: list[str], now: datetime | None = None) -> float:
    now = now or datetime.now(KST)
    recent = sum(1 for a in issue.articles if now - a.published <= timedelta(hours=3))
    weight = 1.5 if any(k in issue.title for k in interest) else 1.0
    return issue.press_count * weight + recent * 0.5


def top_issues(articles: list[Article], interest: list[str], n: int = 20) -> list[Issue]:
    issues = cluster(articles)
    now = datetime.now(KST)
    for it in issues:
        it.score = score(it, interest, now)
        it.topic_terms = topic_terms(it.title)
    issues.sort(key=lambda x: (x.score, len(x.articles)), reverse=True)
    return issues[:n]


def collect(interest: list[str] | None = None, n: int = 20) -> tuple[list[Issue], list[str]]:
    interest = interest or rules.sources().get("interest_keywords", [])
    with requests.Session() as s:
        news, e1 = fetch_naver_news(s)
        rss, e2 = fetch_rss(s)
    return top_issues(news + rss, interest, n), e1 + e2


def ai_source_text(issue: Issue) -> str:
    """Claude 에 보낼 수 있는 자료만 돌려줍니다. 네이버 뉴스 묶음이면 거부합니다."""
    if not issue.ai_allowed:
        raise PermissionError("네이버 검색 API 데이터는 AI 에 보낼 수 없습니다 (네이버 검색 API 이용약관).")
    parts = []
    for a in issue.articles[:3]:
        parts.append(f"[{a.press}] {a.title}\n{a.summary}\n출처: {a.link}")
    return "\n\n".join(parts)
