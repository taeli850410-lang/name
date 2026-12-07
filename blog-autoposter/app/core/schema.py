"""Claude 구조화 출력(JSON) 스키마.

구조화 출력은 모든 object 에 additionalProperties: false 가 필요합니다.
minItems / maxLength 같은 제약은 지원되지 않아서, 개수·길이 확인은 checks.py 에서 코드로 합니다.
"""
from __future__ import annotations

EMPHASIS_KINDS = ["수치", "일정", "비용", "절차", "주의", "기타"]

EMPHASIS_ITEM = {
    "type": "object",
    "properties": {
        "text": {"type": "string", "description": "강조할 내용 한 문장"},
        "kind": {"type": "string", "enum": EMPHASIS_KINDS},
        "needs_check": {
            "type": "boolean",
            "description": "입력 자료에 없는 수치·날짜·금액이 들어 있으면 true",
        },
    },
    "required": ["text", "kind", "needs_check"],
    "additionalProperties": False,
}

SUGGEST_SCHEMA = {
    "type": "object",
    "properties": {
        "main_keyword": {"type": "string"},
        "sub_keywords": {"type": "array", "items": {"type": "string"}},
        "hashtags": {"type": "array", "items": {"type": "string"}},
        "emphasis": {"type": "array", "items": EMPHASIS_ITEM},
        "angle": {"type": "string", "description": "이 글이 다른 글과 다르게 다룰 관점 한 문장"},
    },
    "required": ["main_keyword", "sub_keywords", "hashtags", "emphasis", "angle"],
    "additionalProperties": False,
}

BLOCK = {
    "type": "object",
    "properties": {
        "kind": {"type": "string", "enum": ["paragraph", "bullets", "table", "photo", "quote"]},
        "text": {"type": "string", "description": "paragraph·quote 본문, photo 설명. 그 밖에는 빈 문자열"},
        "items": {"type": "array", "items": {"type": "string"}, "description": "bullets 항목. 그 밖에는 빈 배열"},
        "rows": {
            "type": "array",
            "items": {"type": "array", "items": {"type": "string"}},
            "description": "table 행. 첫 행은 머리글. 그 밖에는 빈 배열",
        },
    },
    "required": ["kind", "text", "items", "rows"],
    "additionalProperties": False,
}

SECTION = {
    "type": "object",
    "properties": {
        "heading": {"type": "string"},
        "blocks": {"type": "array", "items": BLOCK},
    },
    "required": ["heading", "blocks"],
    "additionalProperties": False,
}

FAQ_ITEM = {
    "type": "object",
    "properties": {"q": {"type": "string"}, "a": {"type": "string"}},
    "required": ["q", "a"],
    "additionalProperties": False,
}

FACT_ITEM = {
    "type": "object",
    "properties": {
        "claim": {"type": "string", "description": "글에 쓴 사실(수치·날짜·금액·절차)"},
        "basis": {"type": "string", "description": "근거: 입력 자료의 어느 부분인지, 없으면 '입력 자료에 없음'"},
        "needs_check": {"type": "boolean"},
    },
    "required": ["claim", "basis", "needs_check"],
    "additionalProperties": False,
}

POST_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "title_alternatives": {"type": "array", "items": {"type": "string"}},
        "intro": {"type": "string"},
        "sections": {"type": "array", "items": SECTION},
        "closing": {"type": "string"},
        "faq": {"type": "array", "items": FAQ_ITEM},
        "highlights": {
            "type": "array",
            "items": {"type": "string"},
            "description": "본문에 그대로 들어 있는 구절. 노란 형광펜으로 칠합니다",
        },
        "hashtags": {"type": "array", "items": {"type": "string"}},
        "facts": {"type": "array", "items": FACT_ITEM},
        "writer_notes": {
            "type": "array",
            "items": {"type": "string"},
            "description": "작성자 참고: 발행 전에 대표가 확인·보완할 것",
        },
    },
    "required": [
        "title", "title_alternatives", "intro", "sections", "closing", "faq",
        "highlights", "hashtags", "facts", "writer_notes",
    ],
    "additionalProperties": False,
}
