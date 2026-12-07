"""SQLite 저장소: 설정, 원고, 임시저장 기록."""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, date
from pathlib import Path
from typing import Any, Iterator

from app import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS posts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    topic       TEXT NOT NULL,
    post_type   TEXT NOT NULL,
    honorific   TEXT NOT NULL,
    keywords    TEXT NOT NULL,   -- JSON
    emphasis    TEXT NOT NULL,   -- JSON
    content     TEXT NOT NULL,   -- JSON (Claude 가 쓴 원고 구조)
    char_count  INTEGER NOT NULL DEFAULT 0,
    cost_usd    REAL NOT NULL DEFAULT 0,
    status      TEXT NOT NULL DEFAULT 'draft'   -- draft / saved_to_naver / published
);
CREATE TABLE IF NOT EXISTS draft_log (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id  INTEGER,
    ts       TEXT NOT NULL,
    result   TEXT NOT NULL,   -- saved / unverified / stopped / error
    message  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS performance (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id   INTEGER NOT NULL,
    ts        TEXT NOT NULL,
    views     INTEGER,
    rank_note TEXT,
    rules_version TEXT
);
"""

DEFAULT_SETTINGS: dict[str, Any] = {
    "office": {
        "name": "",        # 상호 (공인중개사사무소 또는 부동산중개 포함)
        "owner": "",       # 대표자 성명
        "address": "",     # 소재지
        "phone": "",       # 연락처
        "reg_no": "",      # 중개사무소 등록번호
    },
    "office_box_position": "bottom",   # top / bottom / both
    "blog_id": "",
    "draft_enabled": False,            # 네이버 임시저장 자동화 (기본 꺼짐)
    "daily_limit": 3,
    "browser_channel": "chrome",       # chrome / msedge
    "ai_mode": "chat",                 # chat: Claude 채팅 복사·붙여넣기(무료) / api: Claude API 자동(유료)
    "write_effort": "high",            # 본문 작성 effort (api 방식)
    "interest_keywords": None,         # None 이면 rules/sources.yaml 값 사용
    "ai_notice": False,                # 글 끝에 AI 활용 안내 문구
}


def _connect(path: Path | None = None) -> sqlite3.Connection:
    config.ensure_dirs()
    conn = sqlite3.connect(str(path or config.DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    return conn


@contextmanager
def connect(path: Path | None = None) -> Iterator[sqlite3.Connection]:
    conn = _connect(path)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def now() -> str:
    return datetime.now().isoformat(timespec="seconds")


# ---------- 설정 ----------

def get_setting(key: str, path: Path | None = None) -> Any:
    with connect(path) as c:
        row = c.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
    if row is None:
        default = DEFAULT_SETTINGS.get(key)
        return json.loads(json.dumps(default))  # 기본값 복사본
    return json.loads(row["value"])


def set_setting(key: str, value: Any, path: Path | None = None) -> None:
    with connect(path) as c:
        c.execute(
            "INSERT INTO settings(key, value) VALUES(?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, json.dumps(value, ensure_ascii=False)),
        )


def all_settings(path: Path | None = None) -> dict[str, Any]:
    return {k: get_setting(k, path) for k in DEFAULT_SETTINGS}


# ---------- 원고 ----------

def save_post(
    *,
    topic: str,
    post_type: str,
    honorific: str,
    keywords: dict,
    emphasis: list,
    content: dict,
    char_count: int,
    cost_usd: float,
    post_id: int | None = None,
    path: Path | None = None,
) -> int:
    args = (
        topic, post_type, honorific,
        json.dumps(keywords, ensure_ascii=False),
        json.dumps(emphasis, ensure_ascii=False),
        json.dumps(content, ensure_ascii=False),
        char_count, cost_usd,
    )
    with connect(path) as c:
        if post_id is None:
            cur = c.execute(
                "INSERT INTO posts(created_at, updated_at, topic, post_type, honorific, "
                "keywords, emphasis, content, char_count, cost_usd) "
                "VALUES(?,?,?,?,?,?,?,?,?,?)",
                (now(), now(), *args),
            )
            return int(cur.lastrowid)
        c.execute(
            "UPDATE posts SET updated_at=?, topic=?, post_type=?, honorific=?, keywords=?, "
            "emphasis=?, content=?, char_count=?, cost_usd=cost_usd+? WHERE id=?",
            (now(), *args, post_id),
        )
        return post_id


def get_post(post_id: int, path: Path | None = None) -> dict | None:
    with connect(path) as c:
        row = c.execute("SELECT * FROM posts WHERE id=?", (post_id,)).fetchone()
    if row is None:
        return None
    d = dict(row)
    for k in ("keywords", "emphasis", "content"):
        d[k] = json.loads(d[k])
    return d


def list_posts(limit: int = 50, path: Path | None = None) -> list[dict]:
    with connect(path) as c:
        rows = c.execute(
            "SELECT id, created_at, topic, post_type, char_count, status, "
            "json_extract(content, '$.title') AS title FROM posts ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def recent_titles(limit: int = 100, path: Path | None = None) -> list[str]:
    return [p["title"] for p in list_posts(limit, path) if p.get("title")]


def set_post_status(post_id: int, status: str, path: Path | None = None) -> None:
    with connect(path) as c:
        c.execute("UPDATE posts SET status=?, updated_at=? WHERE id=?", (status, now(), post_id))


# ---------- 임시저장 기록 ----------

def log_draft(post_id: int | None, result: str, message: str, path: Path | None = None) -> None:
    with connect(path) as c:
        c.execute(
            "INSERT INTO draft_log(post_id, ts, result, message) VALUES(?,?,?,?)",
            (post_id, now(), result, message),
        )


def drafts_today(path: Path | None = None) -> int:
    """오늘 실제로 '저장'을 누른 횟수 (saved, unverified)."""
    today = date.today().isoformat()
    with connect(path) as c:
        row = c.execute(
            "SELECT COUNT(*) AS n FROM draft_log WHERE ts >= ? AND result IN ('saved','unverified')",
            (today,),
        ).fetchone()
    return int(row["n"])


def recent_draft_logs(limit: int = 20, path: Path | None = None) -> list[dict]:
    with connect(path) as c:
        rows = c.execute("SELECT * FROM draft_log ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    return [dict(r) for r in rows]
