"""Streamlit 화면을 AppTest 로 돌려 봅니다. Claude·네이버 호출은 가짜로 바꿉니다."""
from __future__ import annotations

from datetime import datetime

import pytest
import streamlit as st
from streamlit.testing.v1 import AppTest

from app.core import ai, db, hot_issues
from conftest import CONTENT, OFFICE, ROOT

SUGGEST = {
    "main_keyword": "신림1구역",
    "sub_keywords": ["관리처분인가", "이주비", "분담금", "재개발 일정"],
    "hashtags": ["신림1구역", "관리처분", "재개발", "이주비", "분담금", "관악구재개발", "신림재개발", "재개발일정", "조합원", "서울재개발"],
    "emphasis": [{"text": "이주 기간은 약 6~12개월", "kind": "일정", "needs_check": True}],
    "angle": "조합원이 날짜 순서로 확인할 일",
}


def _issue(title, ai_allowed):
    a = hot_issues.Article(title=title, link="https://x/a", press="x", published=datetime.now(hot_issues.KST),
                           source="naver" if not ai_allowed else "rss", ai_allowed=ai_allowed, summary="요약")
    it = hot_issues.Issue(title=title, articles=[a], score=1.0, topic_terms=hot_issues.topic_terms(title))
    return it


@pytest.fixture
def app(tmp_env, monkeypatch):
    st.cache_data.clear()
    db.set_setting("office", OFFICE)
    db.set_setting("blog_id", "testblog")
    db.set_setting("draft_enabled", True)
    calls = {}
    monkeypatch.setattr(hot_issues, "collect", lambda interest, n=20: (
        [_issue("[단독] 신림1구역 관리처분인가 확정", False), _issue("국토부, 정비사업 절차 간소화", True)], ["시험 안내"]))

    def fake_suggest(topic, post_type, source_text=""):
        calls["suggest"] = (topic, source_text)
        return SUGGEST, ai.Usage(model="claude-sonnet-5-5", input_tokens=1000, output_tokens=500)

    def fake_write(req, effort="high", on_progress=None):
        calls["write"] = req
        if on_progress:
            on_progress(100)
        return dict(CONTENT), ai.Usage(model="claude-opus-5-5", input_tokens=5000, output_tokens=12000)

    monkeypatch.setattr(ai, "suggest", fake_suggest)
    monkeypatch.setattr(ai, "write_post", fake_write)
    at = AppTest.from_file(str(ROOT / "app" / "main.py"), default_timeout=60)
    at.run()
    assert not at.exception, at.exception
    return at, calls


def _button(at, starts):
    return next(b for b in at.button if (b.label or "").startswith(starts))


def test_full_flow(app):
    at, calls = app
    # ① 네이버 뉴스 제목 클릭 → 사전 단어만 주제로
    _button(at, "1. [단독] 신림1구역").click().run()
    assert not at.exception, at.exception
    assert at.session_state["topic"] == "신림1구역 관리처분인가"
    assert at.session_state["source_text"] == ""
    # 보도자료 클릭 → 제목과 요약이 재료로
    _button(at, "2. 국토부").click().run()
    assert "요약" in at.session_state["source_text"]
    _button(at, "1. [단독] 신림1구역").click().run()

    # ② AI 추천
    _button(at, "AI 추천 받기").click().run()
    assert not at.exception, at.exception
    assert at.session_state["main_keyword"] == "신림1구역"
    assert calls["suggest"][1] == ""   # 네이버 이슈는 자료를 보내지 않음

    # ③ 원고 만들기
    _button(at, "원고 만들기").click().run()
    assert not at.exception, at.exception
    req = calls["write"]
    assert req.sub_keywords == SUGGEST["sub_keywords"]
    assert req.emphasis[0]["needs_check"] is True
    pid = at.session_state["post_id"]
    post = db.get_post(pid)
    assert post["content"]["title"] == CONTENT["title"]
    assert any("작성자 참고" in m.value for m in at.markdown)
    # 다른 제목 후보로 바꾸기
    _button(at, "이 제목으로 바꾸기").click().run()
    assert not at.exception, at.exception
    assert db.get_post(pid)["content"]["title"] == "대안 1"

    # ④ 임시저장 버튼이 보임 (실제 실행은 test_naver_draft 에서 시험)
    assert any(b.label == "네이버에 임시저장" for b in at.button)
    files = list((db.config.EXPORT_DIR / "posts").glob("*.md"))
    assert files and (db.config.EXPORT_DIR / "faq.jsonl").exists()


def test_settings_office_check(app):
    at, _ = app
    db.set_setting("office", {**OFFICE, "name": "시험부동산"})
    at.run()
    assert not at.exception
    assert any("공인중개사사무소" in (m.value or "") for m in at.markdown)
