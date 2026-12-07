"""경로, 모델 이름, 환경변수 읽기."""
from __future__ import annotations

import os
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:  # python-dotenv 가 없어도 동작
    load_dotenv = None

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
EXPORT_DIR = BASE_DIR / "export"
RULES_DIR = BASE_DIR / "rules"
PROMPTS_DIR = BASE_DIR / "app" / "prompts"
DB_PATH = DATA_DIR / "app.db"
NAVER_PROFILE_DIR = DATA_DIR / "naver_profile"

if load_dotenv is not None:
    load_dotenv(BASE_DIR / ".env")

# Claude 모델. 추천(키워드·강조)은 Sonnet, 본문은 Opus.
SUGGEST_MODEL = os.getenv("SUGGEST_MODEL", "claude-sonnet-5-5")
WRITE_MODEL = os.getenv("WRITE_MODEL", "claude-opus-5-5")

# 1M 토큰당 달러 가격 (입력, 출력). 캐시 읽기는 입력가의 0.1배, 캐시 쓰기는 1.25배.
PRICES_USD_PER_MTOK = {
    "claude-opus-5-5": (4.0, 20.0),
    "claude-sonnet-5-5": (2.0, 10.0),
}
KRW_PER_USD = float(os.getenv("KRW_PER_USD", "1400"))

NAVER_CLIENT_ID = os.getenv("NAVER_CLIENT_ID", "")
NAVER_CLIENT_SECRET = os.getenv("NAVER_CLIENT_SECRET", "")


def ensure_dirs() -> None:
    for d in (DATA_DIR, EXPORT_DIR, EXPORT_DIR / "posts"):
        d.mkdir(parents=True, exist_ok=True)
