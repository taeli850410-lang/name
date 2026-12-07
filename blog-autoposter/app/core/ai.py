"""Claude API 호출: 키워드·강조 추천(Sonnet), 원고 작성·수정(Opus).

- 중개사무소 정보는 보내지 않습니다 (render.py 가 따로 넣습니다).
- 네이버 검색 API 데이터는 보내지 않습니다 (hot_issues.ai_source_text 가 거부).
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import date
from string import Template
from typing import Callable

import anthropic

from app import config
from app.core import rules
from app.core.schema import POST_SCHEMA, SUGGEST_SCHEMA

HONORIFIC_RULES = {
    "합니다체": "격식 있는 존댓말 '~합니다/~입니다'로 씁니다. 소제목은 명사형으로 끝냅니다.",
    "해요체": "부드러운 존댓말 '~해요/~이에요'로 씁니다. 가볍게 들리지 않도록 정확한 용어를 씁니다. 소제목은 명사형으로 끝냅니다.",
}
POST_TYPES = ["정보성", "후기형", "짧은소식"]


class AIError(Exception):
    pass


@dataclass
class Usage:
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read: int = 0
    cache_write: int = 0

    @property
    def cost_usd(self) -> float:
        inp, out = config.PRICES_USD_PER_MTOK.get(self.model, (4.0, 20.0))
        return (
            self.input_tokens * inp
            + self.cache_read * inp * 0.1
            + self.cache_write * inp * 1.25
            + self.output_tokens * out
        ) / 1_000_000

    @property
    def cost_krw(self) -> int:
        return round(self.cost_usd * config.KRW_PER_USD)


@dataclass
class WriteRequest:
    topic: str
    post_type: str
    honorific: str
    main_keyword: str
    sub_keywords: list[str]
    hashtags: list[str]
    emphasis: list[dict]
    angle: str = ""
    memo: str = ""                 # 후기형: 실제 경험 메모
    source_text: str = ""          # 공공 보도자료 또는 대표가 직접 넣은 자료
    past_titles: list[str] = field(default_factory=list)


def render_prompt(name: str, **values) -> str:
    text = (config.PROMPTS_DIR / name).read_text(encoding="utf-8")
    return Template(text).safe_substitute(**values)


def _client() -> anthropic.Anthropic:
    # 자격 증명: `ant auth login` 프로필 또는 .env 의 ANTHROPIC_API_KEY
    return anthropic.Anthropic(max_retries=3)


def _usage(model: str, u) -> Usage:
    return Usage(
        model=model,
        input_tokens=getattr(u, "input_tokens", 0) or 0,
        output_tokens=getattr(u, "output_tokens", 0) or 0,
        cache_read=getattr(u, "cache_read_input_tokens", 0) or 0,
        cache_write=getattr(u, "cache_creation_input_tokens", 0) or 0,
    )


def _json_from(message) -> dict:
    if message.stop_reason == "refusal":
        raise AIError("Claude 가 이 요청을 거절했습니다. 주제나 자료를 바꿔 다시 시도해 주세요.")
    if message.stop_reason == "max_tokens":
        raise AIError("답변이 길이 제한에 걸려 잘렸습니다. 다시 시도해 주세요.")
    text = next((b.text for b in message.content if b.type == "text"), "")
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise AIError(f"답변을 읽지 못했습니다: {e}") from e


def banned_words() -> str:
    return ", ".join(rules.ranking().get("banned_words", []))


def suggest(topic: str, post_type: str, source_text: str = "") -> tuple[dict, Usage]:
    """주제 → 대표·보조 키워드, 해시태그, 강조 내용 추천."""
    system = render_prompt("suggest_system.md", banned=banned_words())
    user = f"주제: {topic}\n글 유형: {post_type}\n참고 자료:\n{source_text or '없음'}"
    try:
        msg = _client().messages.create(
            model=config.SUGGEST_MODEL,
            max_tokens=8000,
            system=system,
            messages=[{"role": "user", "content": user}],
            output_config={"effort": "medium", "format": {"type": "json_schema", "schema": SUGGEST_SCHEMA}},
        )
    except anthropic.AuthenticationError as e:
        raise AIError("Claude API 인증에 실패했습니다. 'ant auth login' 을 하거나 .env 에 ANTHROPIC_API_KEY 를 넣어 주세요.") from e
    except anthropic.APIError as e:
        raise AIError(f"Claude API 오류: {e}") from e
    return _json_from(msg), _usage(config.SUGGEST_MODEL, msg.usage)


def common_rules(req: WriteRequest) -> str:
    """API·채팅 두 방식이 함께 쓰는 원고 규칙."""
    r = rules.ranking()
    lo, hi = rules.length_range(req.post_type)
    return render_prompt(
        "common_rules.md",
        honorific_rule=HONORIFIC_RULES[req.honorific],
        banned=banned_words(),
        exaggeration=", ".join(r.get("exaggeration_words", [])),
        photos_min=r.get("photos_min", 3),
        highlights=r.get("highlights", 7),
        length_min=f"{lo:,}",
        length_max=f"{hi:,}",
        post_type=req.post_type,
        today=date.today().isoformat(),
    )


def _write_system(req: WriteRequest) -> str:
    return render_prompt("write_system.md", common_rules=common_rules(req))


def write_user(req: WriteRequest) -> str:
    emphasis = "\n".join(
        f"- [{e.get('kind', '기타')}] {e.get('text', '').strip()}" + (" (확인 필요)" if e.get("needs_check") else "")
        for e in req.emphasis if e.get("text", "").strip()
    ) or "- 없음"
    return render_prompt(
        "write_user.md",
        topic=req.topic,
        post_type=req.post_type,
        main_keyword=req.main_keyword or "정해지지 않음 (주제에 맞게 직접 정해 주세요)",
        sub_keywords=", ".join(req.sub_keywords) or "정해지지 않음 (4~6개 직접 정해 주세요)",
        hashtags=", ".join(req.hashtags) or "정해지지 않음 (8~10개 직접 정해 주세요)",
        angle=req.angle or "없음",
        emphasis=emphasis,
        memo=req.memo.strip() or "없음",
        source_text=req.source_text.strip() or "없음",
        past_titles="\n".join(f"- {t}" for t in req.past_titles[:30]) or "- 없음",
    )


def _stream_json(system: str, user: str, effort: str, on_progress: Callable[[int], None] | None) -> tuple[dict, Usage]:
    model = config.WRITE_MODEL
    try:
        with _client().messages.stream(
            model=model,
            max_tokens=32000,
            # Opus 5.5 는 생각(thinking)이 항상 켜져 있어 thinking 값을 보내지 않습니다.
            system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
            messages=[{"role": "user", "content": user}],
            output_config={"effort": effort, "format": {"type": "json_schema", "schema": POST_SCHEMA}},
        ) as stream:
            n = 0
            for chunk in stream.text_stream:
                n += len(chunk)
                if on_progress:
                    on_progress(n)
            msg = stream.get_final_message()
    except anthropic.AuthenticationError as e:
        raise AIError("Claude API 인증에 실패했습니다. 'ant auth login' 을 하거나 .env 에 ANTHROPIC_API_KEY 를 넣어 주세요.") from e
    except anthropic.APIError as e:
        raise AIError(f"Claude API 오류: {e}") from e
    return _json_from(msg), _usage(model, msg.usage)


def write_post(req: WriteRequest, effort: str = "high", on_progress: Callable[[int], None] | None = None) -> tuple[dict, Usage]:
    if req.honorific not in HONORIFIC_RULES:
        raise AIError(f"문체를 확인해 주세요: {req.honorific}")
    if req.post_type == "후기형" and not req.memo.strip():
        raise AIError("후기형 글은 실제 경험 메모가 있어야 씁니다. 경험을 지어내지 않기 위해서입니다.")
    return _stream_json(_write_system(req), write_user(req), effort, on_progress)


def revise_post(req: WriteRequest, current: dict, instruction: str, effort: str = "high",
                on_progress: Callable[[int], None] | None = None) -> tuple[dict, Usage]:
    user = write_user(req) + "\n\n" + render_prompt(
        "revise_user.md",
        instruction=instruction.strip(),
        current=json.dumps(current, ensure_ascii=False, indent=1),
    )
    return _stream_json(_write_system(req), user, effort, on_progress)
