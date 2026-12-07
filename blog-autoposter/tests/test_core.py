from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from app.core import ai, checks, db, hot_issues, render
from conftest import CONTENT, OFFICE


def test_count_chars_ignores_spaces():
    assert render.count_chars("가 나\n다\t라") == 4


def test_render_highlight_office_hashtags():
    r = render.render_post(CONTENT, OFFICE, office_position="bottom")
    assert '<span style="background-color:#fff59d">이주 기간은 보통 약 6~12개월입니다</span>' in r.html
    assert r.highlights_missing == ["없는 구절"]
    assert "중개사무소 정보" in r.html and "11620-2026-00000" in r.html
    assert "#신림1구역 #관리처분 #재개발이주" in r.html
    assert r.photo_count == 1
    # 글자수는 사무소 정보·해시태그를 빼고 셉니다
    assert "11620" not in r.body_plain and "#" not in r.body_plain
    assert r.body_chars < r.total_chars


def test_render_office_top_and_missing_office():
    top = render.render_post(CONTENT, OFFICE, office_position="top")
    assert top.html.startswith("<table")
    none = render.render_post(CONTENT, {**OFFICE, "reg_no": ""}, office_position="both")
    assert "중개사무소 정보" not in none.html


def test_render_escapes_html():
    c = {**CONTENT, "intro": "<script>alert(1)</script> 신림", "highlights": []}
    r = render.render_post(c, OFFICE)
    assert "<script>" not in r.html


def test_checks_banned_and_exaggeration_and_office():
    c = {**CONTENT, "closing": "이 숫자는 무조건 오릅니다."}
    r = render.render_post(c, OFFICE)
    res = checks.check_post(c, r, post_type="정보성", main_keyword="신림1구역", sub_keywords=["이주비"],
                            office={**OFFICE, "name": "시험부동산"})
    items = {(x.level, x.item) for x in res}
    assert ("error", "금지어") in items
    assert ("error", "과장 표현") in items
    assert ("error", "상호") in items
    assert ("warn", "글자수") in items
    assert checks.has_errors(res)


def test_check_office_ok():
    assert checks.check_office(OFFICE)[0].level == "ok"


def test_title_similarity_warning():
    r = render.render_post(CONTENT, OFFICE)
    res = checks.check_post(CONTENT, r, post_type="정보성", main_keyword="신림1구역", sub_keywords=[],
                            office=OFFICE, past_titles=["신림1구역 관리처분 이후 일정 조합원이 확인할 세 가지"])
    assert any(x.item == "제목 유사도" for x in res)


def _art(title, press, ai=False, hours_ago=1):
    return hot_issues.Article(title=title, link=f"https://{press}/a", press=press,
                              published=datetime.now(hot_issues.KST) - timedelta(hours=hours_ago),
                              source="naver" if not ai else "rss", ai_allowed=ai)


def test_cluster_and_rank():
    arts = [
        _art("신림1구역 관리처분인가 통과…이주 시작", "a.com"),
        _art("[단독] 신림1구역 관리처분인가 확정", "b.com"),
        _art("신림1구역, 관리처분인가 받아 이주 준비", "c.com", hours_ago=5),
        _art("전세 시장 불안 계속", "d.com"),
    ]
    top = hot_issues.top_issues(arts, interest=["관리처분"])
    assert len(top) == 2
    assert top[0].press_count == 3
    assert "신림1구역" in top[0].topic_terms and "관리처분인가" in top[0].topic_terms
    assert top[0].source_label.startswith("네이버")


def test_naver_and_rss_not_mixed_and_ai_guard():
    arts = [_art("신림1구역 관리처분인가", "a.com"), _art("신림1구역 관리처분인가", "molit", ai=True)]
    issues = hot_issues.cluster(arts)
    assert len(issues) == 2
    naver = next(i for i in issues if not i.ai_allowed)
    with pytest.raises(PermissionError):
        hot_issues.ai_source_text(naver)
    gov = next(i for i in issues if i.ai_allowed)
    assert "신림1구역" in hot_issues.ai_source_text(gov)


def test_topic_terms_only_dictionary_words():
    t = hot_issues.topic_terms("[속보] 한남2구역 재개발 시공사 선정 총회 앞두고 잡음")
    assert t == "한남2구역 재개발 시공사 선정"
    assert hot_issues.topic_terms("서울 아파트 전세 불안") == "서울 아파트 전세"
    assert hot_issues.topic_terms("오늘 날씨 맑음") == ""


def _req(**kw):
    base = dict(topic="신림1구역 관리처분", post_type="정보성", honorific="합니다체", main_keyword="신림1구역",
                sub_keywords=["이주비"], hashtags=["신림1구역"], emphasis=[{"text": "이주 기간", "kind": "일정", "needs_check": True}])
    base.update(kw)
    return ai.WriteRequest(**base)


def test_prompts_have_rules_and_no_office_info(tmp_env):
    db.set_setting("office", OFFICE)
    req = _req()
    system, user = ai._write_system(req), ai._write_user(req)
    assert "4,000~5,500" in system and "숫자" in system and "무조건" in system
    assert "합니다" in system
    assert "(확인 필요)" in user
    for v in OFFICE.values():
        assert v not in system and v not in user


def test_review_post_requires_memo():
    with pytest.raises(ai.AIError):
        ai.write_post(_req(post_type="후기형", memo=""))


def test_usage_cost():
    u = ai.Usage(model="claude-opus-5-5", input_tokens=10_000, output_tokens=10_000, cache_read=10_000)
    assert abs(u.cost_usd - (0.04 + 0.2 + 0.004)) < 1e-9


def test_db_roundtrip(tmp_env):
    pid = db.save_post(topic="t", post_type="정보성", honorific="합니다체", keywords={"main": "a"},
                       emphasis=[], content=CONTENT, char_count=10, cost_usd=0.1)
    assert db.get_post(pid)["content"]["title"] == CONTENT["title"]
    assert db.recent_titles() == [CONTENT["title"]]
    assert db.get_setting("daily_limit") == 3
