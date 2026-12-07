"""부동산 블로그 원고 도우미 (Streamlit 화면).

실행: streamlit run app/main.py
"""
from __future__ import annotations

import json
import os
import queue
import subprocess
import sys
import threading
import time
from pathlib import Path

import pandas as pd
import streamlit as st

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app import config  # noqa: E402
from app.core import ai, checks, db, export, hot_issues, manual, render, rules  # noqa: E402
from app.core.schema import EMPHASIS_KINDS  # noqa: E402

st.set_page_config(page_title="부동산 블로그 원고 도우미", page_icon="📝", layout="wide")
config.ensure_dirs()

ss = st.session_state
for k, v in {
    "topic": "", "source_text": "", "post_type": "정보성", "honorific": "합니다체", "memo": "",
    "main_keyword": "", "angle": "", "hashtags_text": "",
    "sub_rows": [], "emphasis_rows": [], "kw_ver": 0,
    "post_id": None, "content": None, "last_cost": None, "pick_msg": "", "title_ver": 0,
    "chat_suggest_answer": "", "chat_answer": "",
}.items():
    ss.setdefault(k, v)

settings = db.all_settings()
office = settings["office"]
CHAT = settings.get("ai_mode", "chat") == "chat"   # 무료 방식 (Claude 채팅에 복사·붙여넣기)

ICON = {"ok": "✅", "warn": "⚠️", "error": "⛔"}
POSITION_LABEL = {"bottom": "글 아래", "top": "글 위", "both": "위·아래 모두"}


# ---------------------------------------------------------------- 공통 도우미

def office_line(o: dict) -> str:
    return " · ".join(f"{label} {o.get(key, '').strip()}" for key, label in render.OFFICE_FIELDS if o.get(key, "").strip())


def split_tags(text: str) -> list[str]:
    raw = text.replace(",", " ").replace("\n", " ").split()
    return list(dict.fromkeys(t.lstrip("#") for t in raw if t.lstrip("#")))


def rows_from_editor(df: pd.DataFrame | list) -> list[dict]:
    if isinstance(df, pd.DataFrame):
        df = df.to_dict("records")
    out = []
    for r in df:
        r = {k: (None if (isinstance(v, float) and pd.isna(v)) else v) for k, v in r.items()}
        if (r.get("text") or r.get("keyword") or "").strip():
            out.append(r)
    return out


def current_request(sub_rows: list[dict], emphasis_rows: list[dict]) -> ai.WriteRequest:
    return ai.WriteRequest(
        topic=ss.topic.strip(),
        post_type=ss.post_type,
        honorific=ss.honorific,
        main_keyword=ss.main_keyword.strip(),
        sub_keywords=[r["keyword"].strip() for r in sub_rows],
        hashtags=split_tags(ss.hashtags_text),
        emphasis=[{"text": r["text"].strip(), "kind": r.get("kind") or "기타", "needs_check": bool(r.get("needs_check"))}
                  for r in emphasis_rows],
        angle=ss.angle.strip(),
        memo=ss.memo,
        source_text=ss.source_text,
        past_titles=db.recent_titles(30),
    )


def render_current(content: dict) -> render.Rendered:
    return render.render_post(
        content, office,
        office_position=settings.get("office_box_position", "bottom"),
        ai_notice=bool(settings.get("ai_notice")),
    )


def save_current(content: dict, cost_usd: float, sub_rows, emphasis_rows) -> int:
    rendered = render_current(content)
    pid = db.save_post(
        topic=ss.topic, post_type=ss.post_type, honorific=ss.honorific,
        keywords={"main": ss.main_keyword, "subs": [r["keyword"] for r in sub_rows], "hashtags": split_tags(ss.hashtags_text)},
        emphasis=emphasis_rows, content=content, char_count=rendered.body_chars, cost_usd=cost_usd,
        post_id=ss.post_id,
    )
    export.export_post(pid, content, office, rendered)
    return pid


def load_post(pid: int) -> None:
    p = db.get_post(pid)
    if not p:
        return
    ss.post_id, ss.content = pid, p["content"]
    ss.topic, ss.post_type, ss.honorific = p["topic"], p["post_type"], p["honorific"]
    kw = p["keywords"]
    ss.main_keyword = kw.get("main", "")
    ss.sub_rows = [{"keyword": s} for s in kw.get("subs", [])]
    ss.hashtags_text = " ".join(kw.get("hashtags", []))
    ss.emphasis_rows = p["emphasis"]
    ss.kw_ver += 1
    ss.title_ver += 1


def apply_suggestion(data: dict) -> None:
    ss.main_keyword = data["main_keyword"]
    ss.sub_rows = [{"keyword": s} for s in data["sub_keywords"]]
    ss.hashtags_text = " ".join(t.lstrip("#").replace(" ", "") for t in data["hashtags"])
    ss.emphasis_rows = data["emphasis"]
    ss.angle = data["angle"]
    ss.kw_ver += 1


def pick_issue(issue: hot_issues.Issue) -> None:
    """핫이슈 제목 클릭. 네이버 뉴스는 사전 단어만, 보도자료는 제목·요약까지 넣습니다."""
    if issue.ai_allowed:
        ss.topic = issue.title
        ss.source_text = hot_issues.ai_source_text(issue)
        ss.pick_msg = "보도자료라 제목과 요약을 원고 재료로 넣었습니다."
    else:
        ss.topic = issue.topic_terms
        ss.source_text = ""
        ss.pick_msg = (
            "네이버 뉴스는 약관상 AI 에 보낼 수 없어, 제목에서 지역·사업 이름만 뽑아 넣었습니다. 주제를 다듬어 주세요."
            if issue.topic_terms else
            "이 제목에는 사전(rules/terms.yaml)에 있는 지역·사업 이름이 없습니다. 주제를 직접 적어 주세요."
        )


@st.cache_data(ttl=1800, show_spinner="오늘의 핫이슈를 모으는 중...")
def load_issues(interest: tuple[str, ...]) -> tuple[list[hot_issues.Issue], list[str]]:
    return hot_issues.collect(list(interest), 20)


def run_draft_process(args: list[str], log_box, timeout_sec: int) -> dict | None:
    """임시저장은 별도 프로세스로 실행합니다 (브라우저 창이 화면과 따로 살아 있도록)."""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"}
    proc = subprocess.Popen(
        [sys.executable, "-m", "app.core.naver_draft", *args],
        cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding="utf-8", errors="replace", bufsize=1, env=env,
    )
    q: queue.Queue[str | None] = queue.Queue()

    def reader():
        for line in proc.stdout:  # type: ignore[union-attr]
            q.put(line.rstrip())
        q.put(None)

    threading.Thread(target=reader, daemon=True).start()
    lines: list[str] = []
    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        try:
            line = q.get(timeout=1)
        except queue.Empty:
            continue
        if line is None:
            break
        if "RESULT " in line:
            return json.loads(line.split("RESULT ", 1)[1])
        lines.append(line)
        log_box.code("\n".join(lines[-15:]), language=None)
    return None


# ---------------------------------------------------------------- 상단

st.title("부동산 블로그 원고 도우미")
if render.office_complete(office):
    st.caption(office_line(office))
else:
    st.warning("⑤ 설정에서 중개사무소 정보(상호·대표·소재지·연락처·등록번호)를 먼저 넣어 주세요. 공인중개사법 제18조의2 표시 의무 항목입니다.")

with st.sidebar:
    st.subheader("최근 원고")
    for p in db.list_posts(15):
        label = f"{p['id']}. {(p.get('title') or p['topic'])[:22]}"
        status = {"saved_to_naver": " (임시저장됨)", "published": " (발행)"}.get(p["status"], "")
        st.button(label + status, key=f"load_{p['id']}", on_click=load_post, args=(p["id"],), width="stretch")
    if ss.post_id:
        if st.button("새 글 시작", width="stretch"):
            ss.post_id, ss.content, ss.last_cost = None, None, None
            st.rerun()
    st.divider()
    rr = rules.ranking()
    st.caption(f"글자수·키워드 기준 v{rr.get('version')} {('· ' + rr['approved']) if rr.get('approved') else '· 승인 기록 없음'}")

tab1, tab2, tab3, tab4, tab5 = st.tabs(["① 주제", "② 키워드·강조", "③ 원고", "④ 임시저장·내보내기", "⑤ 설정"])

# ---------------------------------------------------------------- ① 주제
with tab1:
    left, right = st.columns([3, 2])
    with left:
        st.subheader("오늘의 핫이슈 Top 20")
        st.caption("네이버 뉴스는 제목 표시·순위 계산에만 씁니다 (검색 API 약관상 AI 에 보내지 않음). 보도자료는 원고 재료로 쓸 수 있습니다.")
        if st.button("새로고침"):
            load_issues.clear()
        interest = tuple(settings.get("interest_keywords") or rules.sources().get("interest_keywords", []))
        issues, errors = load_issues(interest)
        for e in errors:
            st.info(e)
        if not issues:
            st.write("모은 이슈가 없습니다. 네이버 검색 API 키와 RSS 주소(rules/sources.yaml)를 확인해 주세요.")
        for i, it in enumerate(issues, 1):
            c1, c2 = st.columns([8, 2])
            c1.button(f"{i}. {it.title}", key=f"issue_{i}", on_click=pick_issue, args=(it,), width="stretch")
            c2.caption(f"{it.source_label}\n언론 {it.press_count}곳 · 기사 {len(it.articles)}건")
    with right:
        st.subheader("이번 글 주제")
        if ss.pick_msg:
            st.info(ss.pick_msg)
        st.text_input("주제", key="topic", placeholder="예: 신림1구역 관리처분인가 이후 이주 일정")
        st.radio("글 유형", ai.POST_TYPES, key="post_type", horizontal=True)
        lo, hi = rules.length_range(ss.post_type)
        st.caption(f"{ss.post_type} 기준 본문 {lo:,}~{hi:,}자 (공백 제외)")
        st.text_area(
            "참고 자료 (선택)", key="source_text", height=200,
            help="보도자료, 고시문, 설명회 자료처럼 대표가 확인한 내용. 원고의 수치·날짜는 여기 있는 것만 씁니다. "
                 "언론 기사 본문은 저작권 때문에 붙여넣지 마세요.",
        )
        if ss.post_type == "후기형":
            st.text_area("실제 경험 메모 (후기형 필수)", key="memo", height=150,
                         help="직접 보고 들은 것만 적어 주세요. 이 메모에 없는 경험은 쓰지 않습니다.")

# ---------------------------------------------------------------- ② 키워드·강조
with tab2:
    st.subheader("키워드와 강조할 내용")
    can_suggest = bool(ss.topic.strip())
    if CHAT:
        with st.expander("Claude 채팅으로 추천 받기 (무료)", expanded=not ss.main_keyword):
            if not can_suggest:
                st.info("① 주제에서 주제를 먼저 정해 주세요. 키워드는 아래 칸에 직접 써도 됩니다.")
            else:
                st.caption("요청문 오른쪽 위 복사 버튼 → claude.ai 채팅에 붙여넣기 → 답변 전체를 복사해 아래 칸에 붙여넣기")
                st.code(manual.suggest_prompt(ss.topic, ss.post_type, ss.source_text), language=None, wrap_lines=True, height=220)
                st.text_area("채팅 답변 붙여넣기", key="chat_suggest_answer", height=150)
                if st.button("표에 넣기", disabled=not ss.chat_suggest_answer.strip()):
                    try:
                        apply_suggestion(manual.parse_suggest(ss.chat_suggest_answer))
                        st.success("넣었습니다. 아래 표에서 고치거나 줄을 더하고 지울 수 있습니다.")
                    except manual.ParseError as e:
                        st.error(str(e))
    elif st.button("AI 추천 받기", disabled=not can_suggest, help="주제를 먼저 정해 주세요" if not can_suggest else "Claude Sonnet 으로 추천 (약 10~50원)"):
        try:
            with st.spinner("추천을 받는 중..."):
                data, usage = ai.suggest(ss.topic, ss.post_type, ss.source_text)
            apply_suggestion(data)
            st.success(f"추천 완료 (비용 약 {usage.cost_krw:,}원). 아래 표에서 고치거나 줄을 더하고 지울 수 있습니다.")
        except ai.AIError as e:
            st.error(str(e))

    st.text_input("대표 키워드 (1개)", key="main_keyword")
    st.text_input("이 글의 관점", key="angle", help="같은 주제의 다른 글과 다르게 다룰 점")
    c1, c2 = st.columns(2)
    with c1:
        st.caption("보조 키워드 (4~6개) · 줄 추가는 표 아래 +, 삭제는 줄 선택 후 휴지통")
        sub_df = st.data_editor(
            pd.DataFrame(ss.sub_rows or [], columns=["keyword"]),
            key=f"sub_editor_{ss.kw_ver}", num_rows="dynamic", width="stretch",
            column_config={"keyword": st.column_config.TextColumn("보조 키워드")},
        )
    with c2:
        st.text_area("해시태그 (띄어쓰기나 쉼표로 구분, 8~10개)", key="hashtags_text", height=120)
        n_tags = len(split_tags(ss.hashtags_text))
        st.caption(f"현재 {n_tags}개")
    st.caption("강조할 내용 (3~7개) · '확인 필요'에 체크된 줄은 원고에 '(확인 필요)'로 표시됩니다")
    emph_df = st.data_editor(
        pd.DataFrame(ss.emphasis_rows or [], columns=["text", "kind", "needs_check"]),
        key=f"emph_editor_{ss.kw_ver}", num_rows="dynamic", width="stretch",
        column_config={
            "text": st.column_config.TextColumn("강조할 내용", width="large"),
            "kind": st.column_config.SelectboxColumn("종류", options=EMPHASIS_KINDS, default="기타"),
            "needs_check": st.column_config.CheckboxColumn("확인 필요", default=False),
        },
    )
    sub_rows = rows_from_editor(sub_df)
    emphasis_rows = rows_from_editor(emph_df)

# ---------------------------------------------------------------- ③ 원고
with tab3:
    st.subheader("원고")
    c1, c2, c3 = st.columns(3)
    c1.radio("문체 (존댓말)", list(ai.HONORIFIC_RULES), key="honorific", horizontal=True)
    c2.write(f"사무소 정보 위치: **{POSITION_LABEL[settings.get('office_box_position', 'bottom')]}** (설정에서 변경)")
    if CHAT:
        c3.write("작성 방식: **Claude 채팅 복사·붙여넣기 (무료)**")
    else:
        c3.write(f"작성 방식: **API 자동 (유료)** · 수준 {settings.get('write_effort', 'high')}")

    missing = [n for n, ok in (("주제", ss.topic.strip()),) if not ok]
    if not CHAT and not ss.main_keyword.strip():
        missing.append("대표 키워드")
    if ss.post_type == "후기형" and not ss.memo.strip():
        missing.append("실제 경험 메모")

    if CHAT:
        if missing:
            st.info("먼저 채울 것: " + ", ".join(missing))
        else:
            req = current_request(sub_rows, emphasis_rows)
            with st.expander("원고 요청문 (복사해서 Claude 채팅에 붙여넣기)", expanded=not ss.content):
                st.caption("오른쪽 위 복사 버튼 → claude.ai 새 채팅에 붙여넣기 → 답변 전체를 복사해 아래 칸에 붙여넣기. "
                           "Claude 구독 안에서 쓰므로 API 요금이 들지 않습니다.")
                st.code(manual.write_prompt(req), language=None, wrap_lines=True, height=300)
            st.text_area("채팅 답변 붙여넣기 (원고 전체)", key="chat_answer", height=200)
            overwrite = bool(ss.post_id) and st.checkbox(
                f"지금 원고({ss.post_id}번)를 고친 것으로 저장 (새 번호를 만들지 않음)", value=True, key="chat_overwrite")
            if st.button("원고로 가져오기", type="primary", disabled=not ss.chat_answer.strip()):
                try:
                    content = manual.parse_post(ss.chat_answer)
                    if not overwrite:
                        ss.post_id = None
                    ss.post_id = save_current(content, 0.0, sub_rows, emphasis_rows)
                    ss.content = content
                    ss.title_ver += 1
                    st.success(f"{ss.post_id}번 원고로 가져왔습니다. 아래에서 점검 결과를 확인해 주세요.")
                except manual.ParseError as e:
                    st.error(str(e))
    else:
        label = "다시 쓰기 (새 원고)" if ss.content else "원고 만들기"
        if st.button(label, type="primary", disabled=bool(missing),
                     help=("먼저 채울 것: " + ", ".join(missing)) if missing else "Claude Opus 로 작성 (약 400~700원)"):
            prog = st.empty()
            try:
                req = current_request(sub_rows, emphasis_rows)
                content, usage = ai.write_post(req, effort=settings.get("write_effort", "high"),
                                               on_progress=lambda n: prog.caption(f"작성 중... {n:,}자 받음"))
                ss.post_id = None  # 새 원고로 저장
                ss.post_id = save_current(content, usage.cost_usd, sub_rows, emphasis_rows)
                ss.content, ss.last_cost = content, usage
                ss.title_ver += 1
                prog.success(f"{ss.post_id}번 원고를 만들었습니다. 비용 약 {usage.cost_krw:,}원 (${usage.cost_usd:.3f})")
            except ai.AIError as e:
                prog.error(str(e))

    content = ss.content
    if content:
        # 제목 고치기 / 다른 후보로 바꾸기
        new_title = st.text_input("제목 (직접 고칠 수 있습니다)", value=content["title"],
                                  key=f"title_{ss.post_id}_{ss.title_ver}")
        if new_title.strip() and new_title.strip() != content["title"]:
            content["title"] = new_title.strip()
            save_current(content, 0.0, sub_rows, emphasis_rows)
        alts = [t for t in content.get("title_alternatives", []) if t != content["title"]]
        for i, alt in enumerate(alts):
            if st.button(f"이 제목으로 바꾸기: {alt}", key=f"alt_{ss.post_id}_{ss.title_ver}_{i}"):
                content["title_alternatives"] = [t for t in content["title_alternatives"] if t != alt] + [content["title"]]
                content["title"] = alt
                save_current(content, 0.0, sub_rows, emphasis_rows)
                ss.title_ver += 1
                st.rerun()

        rendered = render_current(content)
        lo, hi = rules.length_range(ss.post_type)
        m1, m2, m3, m4 = st.columns(4)
        m1.metric("본문 글자수 (공백 제외)", f"{rendered.body_chars:,}", help=f"기준 {lo:,}~{hi:,}자. 제목·사무소 정보·해시태그 제외")
        m2.metric("전체 글자수 (공백 제외)", f"{rendered.total_chars:,}", help="편집기에 들어가는 전체")
        m3.metric("사진 자리", rendered.photo_count)
        m4.metric("노란 강조", len(content.get("highlights", [])) - len(rendered.highlights_missing))

        result = checks.check_post(
            content, rendered, post_type=ss.post_type, main_keyword=ss.main_keyword,
            sub_keywords=[r["keyword"] for r in sub_rows], office=office,
            past_titles=[t for t in db.recent_titles(100) if t != content["title"]],
            issue_titles=[i.title for i in (load_issues(tuple(settings.get("interest_keywords") or rules.sources().get("interest_keywords", [])))[0])],
        )
        with st.expander("점검 결과", expanded=checks.has_errors(result)):
            for c in result:
                st.write(f"{ICON[c.level]} **{c.item}** · {c.message}")

        left, right = st.columns([3, 2])
        with left:
            st.markdown(f"### {content['title']}")
            st.html(rendered.html)
        with right:
            st.markdown("#### 작성자 참고 (붙여넣지 않음)")
            for n in content.get("writer_notes", []):
                st.write(f"- {n}")
            need = [f for f in content.get("facts", []) if f.get("needs_check")]
            if need:
                st.markdown("**근거 확인이 필요한 내용**")
                for f in need:
                    st.write(f"- {f['claim']} — {f['basis']}")
            st.markdown("#### 고쳐 쓰기")
            instr = st.text_area("어떻게 고칠까요?", key="revise_instr",
                                 placeholder="예: 둘째 소제목을 더 짧게, 분담금 표에 '확인 필요' 표시 추가")
            if CHAT:
                if instr.strip():
                    st.caption("아래 문장을 원고를 받은 같은 채팅에 붙여넣고, 고친 답변을 왼쪽 위 '채팅 답변 붙여넣기'에 다시 넣어 주세요.")
                    st.code(manual.revise_prompt(instr), language=None, wrap_lines=True)
            elif st.button("이대로 고쳐 쓰기", disabled=not instr.strip()):
                prog2 = st.empty()
                try:
                    req = current_request(sub_rows, emphasis_rows)
                    new, usage = ai.revise_post(req, content, instr, effort=settings.get("write_effort", "high"),
                                                on_progress=lambda n: prog2.caption(f"고치는 중... {n:,}자 받음"))
                    ss.content = new
                    save_current(new, usage.cost_usd, sub_rows, emphasis_rows)
                    ss.title_ver += 1
                    st.rerun()
                except ai.AIError as e:
                    prog2.error(str(e))

# ---------------------------------------------------------------- ④ 임시저장·내보내기
with tab4:
    content = ss.content
    if not content or not ss.post_id:
        st.write("③ 원고에서 원고를 먼저 만들어 주세요.")
    else:
        rendered = render_current(content)
        result = checks.check_post(content, rendered, post_type=ss.post_type, main_keyword=ss.main_keyword,
                                   sub_keywords=[r["keyword"] for r in sub_rows], office=office)
        errors = [c for c in result if c.level == "error"]
        st.subheader(f"{ss.post_id}번 원고: {content['title']}")
        if errors:
            st.error("고쳐야 할 항목이 있어 임시저장을 막았습니다:\n\n" + "\n".join(f"- {c.item}: {c.message}" for c in errors))

        c1, c2 = st.columns(2)
        with c1:
            st.markdown("#### 네이버 임시저장 (발행은 직접)")
            if not settings.get("draft_enabled"):
                st.info("임시저장 자동화가 꺼져 있습니다. ⑤ 설정에서 켤 수 있습니다. 꺼져 있을 때는 오른쪽 파일을 열어 복사해 붙여넣어 주세요.")
            elif not settings.get("blog_id"):
                st.info("⑤ 설정에서 블로그 아이디를 넣어 주세요.")
            else:
                limit = int(settings.get("daily_limit") or 3)
                used = db.drafts_today()
                st.caption(f"오늘 {used}/{limit}편 사용 · 크롬 창이 열리면 그 창에서 진행 상황을 볼 수 있습니다. "
                           "처음 한 번은 그 창에서 직접 로그인해 주세요.")
                if st.button("네이버에 임시저장", type="primary", disabled=bool(errors) or used >= limit):
                    with st.status("임시저장 진행 중...", expanded=True) as status:
                        box = st.empty()
                        res = run_draft_process(["--post-id", str(ss.post_id)], box, timeout_sec=600)
                        if res is None:
                            status.update(label="결과를 받지 못했습니다. 크롬 창을 확인해 주세요.", state="error")
                        elif res["result"] == "saved":
                            status.update(label=res["message"], state="complete")
                        else:
                            status.update(label=res["message"], state="error")
                if st.button("화면 점검만 하기 (입력·저장 안 함)"):
                    with st.status("화면 요소를 점검하는 중...", expanded=True) as status:
                        box = st.empty()
                        res = run_draft_process(["--check"], box, timeout_sec=420)
                        status.update(label=(res or {}).get("message", "결과 없음"), state="complete" if res else "error")
            logs = db.recent_draft_logs(10)
            if logs:
                st.caption("최근 임시저장 기록")
                st.dataframe(pd.DataFrame(logs)[["ts", "post_id", "result", "message"]], hide_index=True, width="stretch")
        with c2:
            st.markdown("#### 직접 붙여넣기용 파일")
            st.caption("HTML 파일을 크롬으로 열고 Ctrl+A, Ctrl+C 한 뒤 네이버 편집기 본문에 Ctrl+V 하면 서식·강조가 함께 들어갑니다.")
            st.download_button("붙여넣기용 HTML", rendered.html.encode("utf-8"), file_name=f"post_{ss.post_id}.html", mime="text/html")
            st.download_button("글자만 (TXT)", rendered.plain.encode("utf-8"), file_name=f"post_{ss.post_id}.txt", mime="text/plain")
            st.download_button("웹사이트용 Markdown", render.to_markdown(content, office).encode("utf-8"),
                               file_name=f"post_{ss.post_id}.md", mime="text/markdown")
            st.caption(f"자동 보관 위치: {config.EXPORT_DIR / 'posts'} · 챗봇용 FAQ: {config.EXPORT_DIR / 'faq.jsonl'}")
            if st.button("발행했다고 표시"):
                db.set_post_status(ss.post_id, "published")
                st.success("발행으로 표시했습니다.")

# ---------------------------------------------------------------- ⑤ 설정
with tab5:
    st.subheader("중개사무소 정보")
    st.caption("공인중개사법 제18조의2: 중개대상물 표시·광고에는 사무소 명칭·소재지·연락처·등록번호와 개업공인중개사 성명을 밝혀야 합니다. "
               "이 정보는 Claude 에 보내지 않고 프로그램이 글에 직접 넣습니다.")
    with st.form("settings"):
        o = dict(office)
        c1, c2 = st.columns(2)
        o["name"] = c1.text_input("상호", value=o.get("name", ""), help="'공인중개사사무소' 또는 '부동산중개'가 들어가야 합니다 (법 제18조)")
        o["owner"] = c2.text_input("대표 공인중개사 성명", value=o.get("owner", ""))
        o["address"] = st.text_input("소재지", value=o.get("address", ""))
        c1, c2 = st.columns(2)
        o["phone"] = c1.text_input("연락처", value=o.get("phone", ""))
        o["reg_no"] = c2.text_input("중개사무소 등록번호", value=o.get("reg_no", ""))
        pos_keys = list(POSITION_LABEL)
        position = st.radio("사무소 정보 위치", pos_keys, format_func=POSITION_LABEL.get, horizontal=True,
                            index=pos_keys.index(settings.get("office_box_position", "bottom")))

        st.divider()
        st.markdown("**네이버 블로그 임시저장 자동화 (선택)**")
        st.caption(
            "켜면 '네이버에 임시저장' 버튼으로 크롬 창을 열어 제목·본문을 넣고 '저장'까지 누릅니다. 발행은 하지 않습니다. "
            "네이버 운영정책은 자동화 프로그램 사용을 제한하므로, 임시저장만 하더라도 계정 제한 가능성이 남아 있습니다. "
            "아이디·비밀번호는 프로그램에 넣지 않고, 처음 열리는 크롬 창에서 직접 로그인합니다."
        )
        blog_id = st.text_input("블로그 아이디", value=settings.get("blog_id", ""),
                                help="블로그 주소 blog.naver.com/아이디 에서 '아이디' 부분")
        draft_enabled = st.checkbox("임시저장 자동화 켜기", value=bool(settings.get("draft_enabled")))
        c1, c2 = st.columns(2)
        daily_limit = c1.number_input("하루 최대 횟수", min_value=1, max_value=3, value=int(settings.get("daily_limit") or 3))
        channels = ["chrome", "msedge"]
        channel = c2.selectbox("브라우저", channels, index=channels.index(settings.get("browser_channel", "chrome")),
                               format_func={"chrome": "크롬", "msedge": "엣지"}.get)

        st.divider()
        st.markdown("**원고 작성**")
        modes = {"chat": "Claude 채팅에 복사·붙여넣기 (무료, Claude 구독 사용)",
                 "api": "Claude API 자동 (유료, 원고 한 편 약 400~700원)"}
        ai_mode = st.radio("작성 방식", list(modes), format_func=modes.get,
                           index=list(modes).index(settings.get("ai_mode", "chat")))
        efforts = ["medium", "high", "xhigh"]
        effort = st.selectbox("API 작성 수준 (높을수록 꼼꼼하지만 느리고 비쌈)", efforts,
                              index=efforts.index(settings.get("write_effort", "high")))
        interest_default = settings.get("interest_keywords") or rules.sources().get("interest_keywords", [])
        interest_text = st.text_area("관심 키워드 (핫이슈 점수 1.5배)", value=" ".join(interest_default))
        ai_notice = st.checkbox("글 끝에 'AI 도움을 받아 작성 후 직접 확인했다'는 안내 넣기", value=bool(settings.get("ai_notice")),
                                help="인공지능기본법의 표시 의무가 블로그 게시자에게 적용되는지는 확인이 필요합니다. 넣어 두면 안전합니다.")

        if st.form_submit_button("저장", type="primary"):
            db.set_setting("office", {k: v.strip() for k, v in o.items()})
            db.set_setting("office_box_position", position)
            db.set_setting("blog_id", blog_id.strip())
            db.set_setting("draft_enabled", bool(draft_enabled))
            db.set_setting("daily_limit", int(daily_limit))
            db.set_setting("browser_channel", channel)
            db.set_setting("ai_mode", ai_mode)
            db.set_setting("write_effort", effort)
            db.set_setting("interest_keywords", split_tags(interest_text))
            db.set_setting("ai_notice", bool(ai_notice))
            st.success("저장했습니다.")
            st.rerun()

    for c in checks.check_office(office):
        st.write(f"{ICON[c.level]} {c.message}")

    st.divider()
    st.markdown("**네이버 연결 점검**")
    st.caption("크롬 창을 열어 글쓰기 화면의 제목 칸·본문 칸·저장 버튼을 찾을 수 있는지만 봅니다. 글을 넣거나 저장하지 않습니다. "
               "처음에는 열린 크롬 창에서 직접 네이버에 로그인해 주세요 (한 번 하면 기억됩니다).")
    if not settings.get("blog_id"):
        st.caption("블로그 아이디를 저장하면 점검할 수 있습니다.")
    elif st.button("네이버 화면 점검 (첫 로그인도 여기서)", key="check_in_settings"):
        with st.status("화면 요소를 점검하는 중... 크롬 창을 확인해 주세요", expanded=True) as status:
            box = st.empty()
            res = run_draft_process(["--check"], box, timeout_sec=420)
            if res and res["result"] == "checked" and "못 찾음" not in res["message"]:
                status.update(label="준비 완료: 제목 칸·본문 칸·저장 버튼을 모두 찾았습니다.", state="complete")
            else:
                status.update(label=(res or {}).get("message", "결과를 받지 못했습니다. 크롬 창을 확인해 주세요."), state="error")
    st.caption(f"규칙 파일: {config.RULES_DIR} (글자수·금지어: ranking_rules.yaml, 네이버 화면 요소: naver_editor.yaml, 핫이슈: sources.yaml, 주제어 사전: terms.yaml)")
