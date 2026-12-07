"""rules/*.yaml 읽기."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from app import config


@lru_cache(maxsize=None)
def _load(name: str, mtime: float) -> dict[str, Any]:
    with open(config.RULES_DIR / name, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def load(name: str) -> dict[str, Any]:
    """파일이 바뀌면 다시 읽습니다 (수정 시각을 캐시 키로 사용)."""
    path: Path = config.RULES_DIR / name
    return _load(name, path.stat().st_mtime)


def ranking() -> dict[str, Any]:
    return load("ranking_rules.yaml")


def editor() -> dict[str, Any]:
    return load("naver_editor.yaml")


def sources() -> dict[str, Any]:
    return load("sources.yaml")


def terms() -> dict[str, Any]:
    return load("terms.yaml")


def length_range(post_type: str) -> tuple[int, int]:
    rng = ranking()["length"][post_type]
    return int(rng["min"]), int(rng["max"])
