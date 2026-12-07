from __future__ import annotations

import pytest

from app.core import ai, manual, render
from conftest import OFFICE

ANSWER = """네, 작성했습니다.

```markdown
# 신림1구역 관리처분 이후, 조합원이 확인할 일정
다른 제목: 신림1구역 이주 일정 정리 / 관리처분 뒤 무엇이 달라지나

신림1구역은 ==관리처분인가 뒤 이주 단계==로 넘어갑니다.
이 글에서는 이주와 분담금 순서로 정리합니다.

## 이주는 언제 시작하나
관리처분인가 뒤 이주 공고가 나옵니다.
이주 기간은 약 6~12개월(확인 필요)입니다.

- 이주비 대출 신청
- ==이주 확인서 제출==

| 단계 | 기간 |
|---|---|
| 이주 | 약 6~12개월 |

[사진: 구역 위치도]

> 정비계획 결정고시 문구

## 분담금은 어떻게 정해지나
**종전자산** 평가액과 분양가 차이로 정해집니다.

## 마무리
다음 단계가 나오면 다시 정리하겠습니다.

## 자주 묻는 질문
Q. 이주비는 언제 받나요?
A. 이주 공고 뒤 조합이 정한 기간에 신청합니다.
Q. 분담금은 언제 확정되나요?
A. 관리처분계획에서 정해집니다.

## 해시태그
#신림1구역 #관리처분 #재개발

## 작성자 참고
- 이주 공고 날짜 확인
```
"""


def test_parse_post():
    c = manual.parse_post(ANSWER)
    assert c["title"] == "신림1구역 관리처분 이후, 조합원이 확인할 일정"
    assert c["title_alternatives"] == ["신림1구역 이주 일정 정리", "관리처분 뒤 무엇이 달라지나"]
    assert c["intro"].startswith("신림1구역은 관리처분인가 뒤 이주 단계로")
    assert c["highlights"] == ["관리처분인가 뒤 이주 단계", "이주 확인서 제출"]
    sec = c["sections"][0]
    assert [b["kind"] for b in sec["blocks"]] == ["paragraph", "bullets", "table", "photo", "quote"]
    assert sec["blocks"][2]["rows"] == [["단계", "기간"], ["이주", "약 6~12개월"]]
    assert sec["blocks"][3]["text"] == "구역 위치도"
    assert c["sections"][1]["blocks"][0]["text"].startswith("종전자산 평가액")
    assert c["closing"] == "다음 단계가 나오면 다시 정리하겠습니다."
    assert len(c["faq"]) == 2 and c["faq"][1]["a"] == "관리처분계획에서 정해집니다."
    assert c["hashtags"] == ["신림1구역", "관리처분", "재개발"]
    assert c["writer_notes"] == ["이주 공고 날짜 확인"]
    assert c["facts"] and "확인 필요" in c["facts"][0]["claim"]
    # 렌더링까지 문제없이
    r = render.render_post(c, OFFICE)
    assert r.highlights_missing == []
    assert "==" not in r.html and "**" not in r.html


def test_parse_post_errors():
    with pytest.raises(manual.ParseError):
        manual.parse_post("제목 없는 글")
    with pytest.raises(manual.ParseError):
        manual.parse_post("# 제목만 있음\n도입")


def test_parse_suggest():
    s = manual.parse_suggest("""대표 키워드: 신림1구역 관리처분
보조 키워드: 이주비, 분담금, 관리처분인가, 재개발 일정
해시태그: #신림1구역 #관리처분 #재개발
관점: 날짜 순서로 확인할 일
강조:
- [일정] 이주 기간은 약 6~12개월 (확인 필요)
- [비용] 분담금은 관리처분계획에서 확정
- 기타 내용
""")
    assert s["main_keyword"] == "신림1구역 관리처분"
    assert s["sub_keywords"] == ["이주비", "분담금", "관리처분인가", "재개발 일정"]
    assert s["hashtags"] == ["신림1구역", "관리처분", "재개발"]
    assert s["emphasis"][0] == {"text": "이주 기간은 약 6~12개월 (확인 필요)", "kind": "일정", "needs_check": True}
    assert s["emphasis"][2]["kind"] == "기타"
    with pytest.raises(manual.ParseError):
        manual.parse_suggest("아무 말")


def test_chat_prompts_have_rules_no_office(tmp_env):
    from app.core import db
    db.set_setting("office", OFFICE)
    req = ai.WriteRequest(topic="신림1구역 관리처분", post_type="정보성", honorific="해요체", main_keyword="",
                          sub_keywords=[], hashtags=[], emphasis=[])
    p = manual.write_prompt(req)
    assert "==이렇게==" in p and "4,000~5,500" in p and "숫자" in p and "해요" in p
    assert "직접 정해 주세요" in p
    assert "$" not in p
    for v in OFFICE.values():
        assert v not in p
    sp = manual.suggest_prompt("신림1구역", "정보성")
    assert "대표 키워드:" in sp and "$" not in sp and "숫자" in sp
