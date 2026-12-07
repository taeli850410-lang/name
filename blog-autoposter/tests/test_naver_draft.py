"""임시저장 흐름을 시험용 글쓰기 화면(tests/mock_editor/editor.html)으로 확인합니다.

실제 네이버에는 접속하지 않습니다. 실제 화면의 요소는 사용자 PC 에서
`python -m app.core.naver_draft --check` 로 확인합니다.
"""
from __future__ import annotations

import pytest
from playwright.sync_api import sync_playwright

from app.core import db, naver_draft
from conftest import chrome_path

EXE = chrome_path()
pytestmark = pytest.mark.skipif(EXE is None, reason="Chromium 이 없어 브라우저 시험을 건너뜁니다")

EDITOR = "/PostWriteForm.naver?blogId=testblog&Redirect=Write"


def _run(mock_server, post_id, query="", logs=None, write_path=EDITOR):
    url = mock_server + write_path + query
    return naver_draft.run(
        post_id=post_id, close_after=True, headless=True, executable_path=EXE,
        write_url=url, log=(logs.append if logs is not None else (lambda m: None)),
    )


def test_safe_click_refuses_publish(mock_server):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=EXE)
        page = b.new_page()
        page.goto(mock_server + EDITOR)
        with pytest.raises(naver_draft.PublishGuardError):
            naver_draft.safe_click(page.locator("button[data-click-area='tpb.publish']"), "시험")
        assert page.evaluate("window.__published") is False
        # 저장 버튼은 누를 수 있음
        naver_draft.safe_click(page.locator("button[data-click-area='tpb.save']"), "저장")
        assert page.evaluate("window.__saved") == 1
        b.close()


def test_save_draft_end_to_end(mock_server, saved_post):
    logs: list[str] = []
    res = _run(mock_server, saved_post, logs=logs)
    assert res.result == "saved", logs
    assert any("25 → 26" in m or "임시저장" in m for m in logs)
    assert any("서식 유지" in m for m in logs), logs  # 클립보드 + Ctrl+V 경로
    assert db.drafts_today() == 1
    assert db.get_post(saved_post)["status"] == "saved_to_naver"


def test_editor_content_and_no_publish(mock_server, saved_post, monkeypatch):
    """저장 직전 화면을 들여다봐서 제목·본문·강조가 들어갔고 발행은 안 눌렸는지 확인."""
    seen = {}
    orig = naver_draft.NaverDraft.click_save

    def spy(self, scope):
        seen["title"] = scope.locator("#title").inner_text()
        seen["body_html"] = scope.locator("#body").inner_html()
        ok = orig(self, scope)
        seen["published"] = scope.evaluate("window.__published")
        return ok

    monkeypatch.setattr(naver_draft.NaverDraft, "click_save", spy)
    res = _run(mock_server, saved_post)
    assert res.result == "saved"
    assert seen["title"].startswith("신림1구역 관리처분 이후 일정")
    assert "background-color:#fff59d" in seen["body_html"].replace(" ", "")
    assert "중개사무소 정보" in seen["body_html"]
    assert "#신림1구역" in seen["body_html"]
    assert seen["published"] is False


def test_plain_text_fallback(mock_server, saved_post):
    logs: list[str] = []
    res = _run(mock_server, saved_post, query="&nopaste=1", logs=logs)
    assert res.result == "saved", logs
    assert "서식 없이" in res.message


def test_resume_popup_waits_for_person(mock_server, saved_post):
    logs: list[str] = []
    res = _run(mock_server, saved_post, query="&resume=autoclose", logs=logs)
    assert res.result == "saved", logs
    assert any("작성 중인 글" in m for m in logs)


def test_prefilled_editor_is_not_overwritten(mock_server, saved_post):
    res = _run(mock_server, saved_post, query="&prefilled=1")
    assert res.result == "stopped"
    assert "이미 글이 있습니다" in res.message
    assert db.drafts_today() == 0


def test_daily_limit(mock_server, saved_post):
    db.set_setting("daily_limit", 2)
    db.log_draft(saved_post, "saved", "x")
    db.log_draft(saved_post, "unverified", "x")
    res = _run(mock_server, saved_post)
    assert res.result == "stopped"
    assert "횟수" in res.message


def test_disabled_setting(mock_server, saved_post):
    db.set_setting("draft_enabled", False)
    res = _run(mock_server, saved_post)
    assert res.result == "stopped"
    assert "꺼져" in res.message


def test_login_wait_then_continue(mock_server, saved_post):
    """로그인 화면이면 사람이 로그인할 때까지 기다렸다가 글쓰기 화면으로 다시 갑니다."""
    logs: list[str] = []
    res = _run(mock_server, saved_post, query="&needlogin=1", logs=logs)
    assert res.result == "saved", logs
    assert any("직접 로그인" in m for m in logs)
    assert any("글쓰기 화면으로 다시 이동" in m for m in logs)


def test_protection_page_stops(mock_server, saved_post):
    res = _run(mock_server, saved_post, write_path="/nid.naver.com/protect")
    assert res.result == "stopped"
    assert "보호조치" in res.message


def test_check_mode(mock_server, tmp_env):
    db.set_setting("blog_id", "testblog")
    logs: list[str] = []
    res = naver_draft.run(post_id=None, check_only=True, close_after=True, headless=True,
                          executable_path=EXE, write_url=mock_server + EDITOR, log=logs.append)
    assert res.result == "checked"
    assert "save_button: 찾음" in res.message
    assert "title: 찾음" in res.message


def test_launch_failure_still_reports_result(saved_post):
    logs: list[str] = []
    res = naver_draft.run(post_id=saved_post, close_after=True, headless=True,
                          executable_path="/nonexistent/chrome", write_url="http://127.0.0.1:9/x", log=logs.append)
    assert res.result == "stopped"
    assert logs and logs[-1].startswith("RESULT ")


def test_early_stop_reports_result(saved_post):
    logs: list[str] = []
    db.set_setting("draft_enabled", False)
    naver_draft.run(post_id=saved_post, close_after=True, log=logs.append)
    assert logs[-1].startswith("RESULT ") and "꺼져" in logs[-1]
