"""네이버 블로그 임시저장 자동화 (선택 기능, 기본 꺼짐).

하는 일
  글쓰기 화면 열기 → 제목 입력 → 본문 붙여넣기 → 편집기 '저장' 클릭 → 저장됐는지 확인

하지 않는 일
  - 네이버 아이디·비밀번호를 입력하거나 저장하지 않습니다. 첫 실행 때 열린 크롬 창에서 사람이 직접 로그인합니다.
  - 보안문자·보호조치 화면을 우회하지 않습니다. 보이면 즉시 멈춥니다.
  - '발행'을 누르지 않습니다. 모든 클릭은 safe_click() 하나로만 하고, safe_click 은 '발행'이 들어간 요소를 거부합니다.
  - 예약·연속 실행을 하지 않습니다. 사람이 버튼을 누를 때 한 편씩, 하루 횟수 제한 안에서만 실행합니다.
  - 자동화 사실을 숨기는 기법(stealth 플러그인, 사람 흉내 지연 등)을 쓰지 않습니다.

실행
  python -m app.core.naver_draft --post-id 3      # 3번 원고를 임시저장
  python -m app.core.naver_draft --check          # 화면 요소만 점검 (입력·저장 안 함)
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from dataclasses import asdict, dataclass
from datetime import datetime
from typing import Callable

from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import Frame, Locator, Page, sync_playwright

from app import config
from app.core import db, rules
from app.core.render import render_post

# 이 글자가 요소의 글자·이름·class 등에 들어 있으면 클릭을 거부합니다.
FORBIDDEN_MARKERS = ("발행", "publish", "예약")

LOGIN_WAIT_SEC = 300        # 첫 로그인 기다리는 시간
POPUP_WAIT_SEC = 180        # '작성 중인 글' 안내 창을 사람이 닫기를 기다리는 시간
KEEP_OPEN_SEC = 30 * 60     # 저장 뒤 검수용으로 창을 열어 두는 최대 시간

_SIGNATURE_JS = """el => [
  el.innerText || '', el.getAttribute('aria-label') || '', el.getAttribute('title') || '',
  el.getAttribute('value') || '', String(el.className || ''), el.getAttribute('data-click-area') || '',
  el.id || '', el.getAttribute('name') || ''
].join(' ')"""

_TEXT_JS = """el => {
  const c = el.cloneNode(true);
  c.querySelectorAll('.se-placeholder, .__se_placeholder, [class*="placeholder"]').forEach(n => n.remove());
  return c.textContent || '';
}"""

_CLIPBOARD_WRITE_JS = """async ({html, text}) => {
  const item = new ClipboardItem({
    'text/html': new Blob([html], {type: 'text/html'}),
    'text/plain': new Blob([text], {type: 'text/plain'}),
  });
  await navigator.clipboard.write([item]);
  return true;
}"""

_SYNTHETIC_PASTE_JS = """({html, text}) => {
  const dt = new DataTransfer();
  dt.setData('text/html', html);
  dt.setData('text/plain', text);
  const ev = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true});
  (document.activeElement || document.body).dispatchEvent(ev);
  return true;
}"""


class DraftStop(Exception):
    """사람이 확인해야 해서 멈춤."""


class PublishGuardError(DraftStop):
    """'발행' 관련 요소를 누르려다 막힘."""


@dataclass
class DraftResult:
    result: str      # saved / unverified / stopped / error / checked
    message: str
    post_id: int | None = None


def _log_default(msg: str) -> None:
    print(f"[{datetime.now():%H:%M:%S}] {msg}", flush=True)


# ---------- 클릭 안전장치 ----------

def element_signature(el: Locator) -> str:
    return el.evaluate(_SIGNATURE_JS)


def safe_click(locator: Locator, purpose: str, timeout_ms: int = 5000) -> None:
    """모든 클릭은 이 함수로만 합니다. '발행'·'publish'·'예약'이 들어간 요소는 누르지 않습니다."""
    el = locator.first
    el.wait_for(state="visible", timeout=timeout_ms)
    sig = element_signature(el).lower()
    for marker in FORBIDDEN_MARKERS:
        if marker.lower() in sig:
            raise PublishGuardError(f"'{purpose}' 클릭을 거부했습니다. 요소에 '{marker}' 글자가 있습니다.")
    el.click()


# ---------- 요소 찾기 ----------

Scope = Page | Frame


def find_first(scope: Scope, selectors: list[str], timeout_ms: int = 3000) -> Locator | None:
    """선택자 목록을 차례로 보며 화면에 보이는 첫 요소를 찾습니다."""
    deadline = time.monotonic() + timeout_ms / 1000
    while True:
        for sel in selectors:
            try:
                loc = scope.locator(sel)
                n = loc.count()
                for i in range(min(n, 5)):
                    if loc.nth(i).is_visible():
                        return loc.nth(i)
            except PlaywrightError:
                continue
        if time.monotonic() >= deadline:
            return None
        time.sleep(0.2)


class NaverDraft:
    def __init__(
        self,
        page: Page,
        *,
        blog_id: str = "",
        write_url: str | None = None,
        editor_cfg: dict | None = None,
        log: Callable[[str], None] = _log_default,
        login_wait_sec: int = LOGIN_WAIT_SEC,
        popup_wait_sec: int = POPUP_WAIT_SEC,
    ):
        self.page = page
        self.cfg = editor_cfg or rules.editor()
        self.write_url = write_url or self.cfg["write_url"].format(blog_id=blog_id)
        self.log = log
        self.login_wait_sec = login_wait_sec
        self.popup_wait_sec = popup_wait_sec

    # --- 화면 상태 ---

    def _is_blocked(self) -> bool:
        url = self.page.url
        if any(m in url for m in self.cfg.get("blocked_url_markers", [])):
            return True
        try:
            text = self.page.locator("body").inner_text(timeout=1000)
        except PlaywrightError:
            return False
        return any(m in text for m in self.cfg.get("blocked_text_markers", []))

    def _is_login(self) -> bool:
        return any(m in self.page.url for m in self.cfg.get("login_url_markers", []))

    def _scope(self) -> Scope:
        for sel in self.cfg.get("frames", []):
            try:
                loc = self.page.locator(sel)
                if loc.count():
                    frame = loc.first.element_handle(timeout=2000).content_frame()
                    if frame is not None:
                        return frame
            except PlaywrightError:
                continue
        return self.page

    def open_editor(self) -> Scope:
        self.log("네이버 블로그 글쓰기 화면을 엽니다.")
        self.page.goto(self.write_url, wait_until="domcontentloaded")
        deadline = time.monotonic() + self.login_wait_sec
        told_login = False
        while time.monotonic() < deadline:
            if self._is_login():
                if self._is_blocked():
                    raise DraftStop("네이버 보호조치 화면이 떴습니다. 자동화를 멈춥니다. 평소 쓰는 브라우저에서 해제한 뒤 다시 시도해 주세요.")
                if not told_login:
                    self.log("로그인이 필요합니다. 열린 크롬 창에서 직접 로그인해 주세요. "
                             "(프로그램은 아이디·비밀번호를 입력하지 않습니다. 최대 5분 기다립니다)")
                    told_login = True
                time.sleep(1)
                continue
            if told_login and "PostWriteForm" not in self.page.url and "Redirect=Write" not in self.page.url:
                self.log("로그인 확인. 글쓰기 화면으로 다시 이동합니다.")
                self.page.goto(self.write_url, wait_until="domcontentloaded")
                told_login = False
                continue
            scope = self._scope()
            if find_first(scope, self.cfg["editor_ready"], timeout_ms=1000):
                self.log("편집기가 열렸습니다.")
                return scope
            if self._is_blocked():
                raise DraftStop("네이버 보호조치 화면이 떴습니다. 자동화를 멈춥니다.")
        raise DraftStop("편집기를 열지 못했습니다. 로그인 상태와 블로그 아이디를 확인해 주세요.")

    def _text(self, scope: Scope, key: str) -> str:
        """안내 글자(placeholder)를 뺀 영역의 글자."""
        box = find_first(scope, self.cfg.get(key, []), timeout_ms=1000)
        return box.evaluate(_TEXT_JS) if box is not None else ""

    def text_len(self, scope: Scope) -> int:
        return len("".join(self._text(scope, "body_container").split()))

    def handle_popups(self, scope: Scope) -> None:
        popup = find_first(scope, self.cfg.get("resume_popup", []), timeout_ms=1500)
        if popup is not None:
            self.log("'작성 중인 글이 있습니다' 안내 창이 떴습니다. 크롬 창에서 직접 선택해 주세요. "
                     "(프로그램은 예전 글을 지우지 않도록 이 창을 누르지 않습니다)")
            deadline = time.monotonic() + self.popup_wait_sec
            while popup.is_visible():
                if time.monotonic() > deadline:
                    raise DraftStop("안내 창이 닫히지 않아 멈춥니다.")
                time.sleep(0.5)
        help_btn = find_first(scope, self.cfg.get("help_close", []), timeout_ms=1000)
        if help_btn is not None:
            safe_click(help_btn, "도움말 닫기")

    # --- 입력 ---

    def fill_title(self, scope: Scope, title: str) -> None:
        el = find_first(scope, self.cfg["title"], timeout_ms=5000)
        if el is None:
            raise DraftStop("제목 칸을 찾지 못했습니다. rules/naver_editor.yaml 의 title 항목을 확인해 주세요.")
        safe_click(el, "제목 칸")
        self.page.keyboard.insert_text(title)
        time.sleep(0.3)
        got = self._text(scope, "title_container") or el.inner_text()
        if title[:8] not in got:
            raise DraftStop("제목이 입력되지 않았습니다. 창을 열어 둘 테니 확인해 주세요.")
        self.log(f"제목 입력: {title}")

    def _wait_growth(self, scope: Scope, before: int, expect: int, wait_sec: float) -> int:
        deadline = time.monotonic() + wait_sec
        grown = 0
        while time.monotonic() < deadline:
            grown = self.text_len(scope) - before
            if grown >= expect * 0.3:
                return grown
            time.sleep(0.4)
        return grown

    def paste_body(self, scope: Scope, html: str, plain: str) -> str:
        el = find_first(scope, self.cfg["body"], timeout_ms=5000)
        if el is None:
            raise DraftStop("본문 칸을 찾지 못했습니다. rules/naver_editor.yaml 의 body 항목을 확인해 주세요.")
        safe_click(el, "본문 칸")
        before = self.text_len(scope)
        expect = len("".join(plain.split()))

        # 1) 시스템 클립보드에 HTML 을 넣고 Ctrl+V (서식 유지)
        try:
            scope.evaluate(_CLIPBOARD_WRITE_JS, {"html": html, "text": plain})
            self.page.keyboard.press("ControlOrMeta+v")
            grown = self._wait_growth(scope, before, expect, 8)
            if grown >= expect * 0.3:
                self.log("본문을 붙여넣었습니다 (서식 유지).")
                return "clipboard"
            if grown > 0:
                raise DraftStop("본문이 일부만 들어갔습니다. 창을 열어 둘 테니 확인해 주세요.")
        except PlaywrightError as e:
            self.log(f"클립보드 붙여넣기 실패, 다른 방법을 씁니다: {e.message[:80]}")

        if find_first(scope, [".se-popup", "[class*='popup']"], timeout_ms=500):
            raise DraftStop("붙여넣기 뒤 안내 창이 떴습니다. 창에서 확인해 주세요.")

        # 2) 붙여넣기 이벤트 직접 보내기
        scope.evaluate(_SYNTHETIC_PASTE_JS, {"html": html, "text": plain})
        grown = self._wait_growth(scope, before, expect, 5)
        if grown >= expect * 0.3:
            self.log("본문을 붙여넣었습니다 (붙여넣기 이벤트).")
            return "event"
        if grown > 0:
            raise DraftStop("본문이 일부만 들어갔습니다. 창을 열어 둘 테니 확인해 주세요.")

        # 3) 글자만 입력 (서식 없음)
        for line in plain.splitlines():
            if line.strip():
                self.page.keyboard.insert_text(line)
            self.page.keyboard.press("Enter")
        grown = self._wait_growth(scope, before, expect, 5)
        if grown >= expect * 0.3:
            self.log("본문을 글자만 입력했습니다 (서식·강조 없음). 발행 전에 강조를 직접 넣어 주세요.")
            return "plain"
        raise DraftStop("본문을 넣지 못했습니다.")

    # --- 저장 ---

    def _save_count(self, scope: Scope) -> int | None:
        el = find_first(scope, self.cfg.get("save_count", []), timeout_ms=500)
        if el is None:
            return None
        digits = "".join(ch for ch in el.inner_text() if ch.isdigit())
        return int(digits) if digits else None

    def _visible_texts(self, scope: Scope) -> set[str]:
        seen = set()
        for t in self.cfg.get("save_done_texts", []):
            try:
                loc = scope.get_by_text(t)
                if any(loc.nth(i).is_visible() for i in range(min(loc.count(), 5))):
                    seen.add(t)
            except PlaywrightError:
                pass
        return seen

    def click_save(self, scope: Scope) -> bool:
        btn = find_first(scope, self.cfg["save_button"], timeout_ms=5000)
        if btn is None:
            raise DraftStop("'저장' 버튼을 찾지 못했습니다. rules/naver_editor.yaml 의 save_button 항목을 확인해 주세요.")
        count_before = self._save_count(scope)
        texts_before = self._visible_texts(scope)
        safe_click(btn, "저장")
        self.log("'저장'을 눌렀습니다. 저장됐는지 확인합니다.")
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            count = self._save_count(scope)
            if count_before is not None and count is not None and count > count_before:
                self.log(f"임시저장 확인: 저장 글 {count_before} → {count}")
                return True
            new_texts = self._visible_texts(scope) - texts_before
            if new_texts:
                self.log(f"임시저장 확인: '{next(iter(new_texts))}' 안내가 보입니다.")
                return True
            time.sleep(0.5)
        return False

    # --- 전체 흐름 ---

    def save_draft(self, title: str, html: str, plain: str) -> DraftResult:
        scope = self.open_editor()
        self.handle_popups(scope)
        if self.text_len(scope) > 0:
            raise DraftStop("편집기에 이미 글이 있습니다. 덮어쓰지 않도록 멈춥니다. 빈 글쓰기 화면에서 다시 실행해 주세요.")
        self.fill_title(scope, title)
        how = self.paste_body(scope, html, plain)
        ok = self.click_save(scope)
        note = " (서식 없이 글자만 들어갔습니다)" if how == "plain" else ""
        if ok:
            return DraftResult("saved", "임시저장했습니다. 내용을 확인한 뒤 '발행'은 직접 눌러 주세요." + note)
        return DraftResult("unverified", "'저장'은 눌렀지만 저장 확인 표시를 찾지 못했습니다. 창 위쪽 '저장' 옆 숫자가 늘었는지 확인해 주세요." + note)

    def check(self) -> DraftResult:
        """입력·저장 없이 화면 요소가 찾아지는지만 봅니다."""
        scope = self.open_editor()
        lines = []
        for key in ("editor_ready", "title", "title_container", "body", "body_container", "save_button", "save_count", "help_close", "resume_popup"):
            el = find_first(scope, self.cfg.get(key, []), timeout_ms=1500)
            lines.append(f"{key}: {'찾음' if el else '못 찾음'}")
            self.log(lines[-1])
        return DraftResult("checked", " / ".join(lines))


# ---------- 실행 ----------

def _launch(p, channel: str, headless: bool, executable_path: str | None):
    kwargs = dict(
        user_data_dir=str(config.NAVER_PROFILE_DIR),
        headless=headless,
        no_viewport=True,
        locale="ko-KR",
        args=["--start-maximized"],
    )
    if executable_path:
        try:
            return p.chromium.launch_persistent_context(executable_path=executable_path, **kwargs)
        except PlaywrightError as e:
            raise DraftStop(f"브라우저를 열지 못했습니다: {str(e).splitlines()[0][:120]}") from e
    tried = []
    for ch in dict.fromkeys([channel, "chrome", "msedge"]):
        try:
            return p.chromium.launch_persistent_context(channel=ch, **kwargs)
        except PlaywrightError as e:
            msg = str(e)
            if "already in use" in msg or "ProcessSingleton" in msg or "SingletonLock" in msg:
                raise DraftStop("이전 임시저장 창이 아직 열려 있습니다. 그 창을 닫고 다시 실행해 주세요.") from e
            tried.append(ch)
    raise DraftStop(f"크롬 또는 엣지를 열지 못했습니다 (시도: {', '.join(tried)}). 크롬을 설치해 주세요.")


def run(
    *,
    post_id: int | None,
    check_only: bool = False,
    close_after: bool = False,
    headless: bool = False,
    executable_path: str | None = None,
    write_url: str | None = None,
    log: Callable[[str], None] = _log_default,
    keep_open_sec: int = KEEP_OPEN_SEC,
) -> DraftResult:
    def finish(res: DraftResult) -> DraftResult:
        """결과를 'RESULT {...}' 한 줄로 알립니다 (프로그램 화면이 이 줄을 읽습니다)."""
        res.post_id = post_id
        log(f"RESULT {json.dumps(asdict(res), ensure_ascii=False)}")
        return res

    settings = db.all_settings()
    blog_id = (settings.get("blog_id") or "").strip()
    if not blog_id and not write_url:
        return finish(DraftResult("stopped", "설정 화면에서 블로그 아이디를 넣어 주세요."))

    title = html = plain = ""
    if not check_only:
        if not settings.get("draft_enabled"):
            return finish(DraftResult("stopped", "설정에서 '네이버 임시저장 자동화'가 꺼져 있습니다."))
        limit = int(settings.get("daily_limit") or 3)
        if db.drafts_today() >= limit:
            return finish(DraftResult("stopped", f"오늘 임시저장 횟수({limit}편)를 다 썼습니다. 내일 다시 실행해 주세요."))
        post = db.get_post(post_id) if post_id else None
        if post is None:
            return finish(DraftResult("stopped", f"{post_id}번 원고가 없습니다."))
        rendered = render_post(
            post["content"], settings["office"],
            office_position=settings.get("office_box_position", "bottom"),
            ai_notice=bool(settings.get("ai_notice")),
        )
        title, html, plain = post["content"]["title"].strip(), rendered.html, rendered.plain

    with sync_playwright() as p:
        try:
            ctx = _launch(p, settings.get("browser_channel") or "chrome", headless, executable_path)
        except DraftStop as e:
            return finish(DraftResult("stopped", str(e)))
        try:
            origin = "https://blog.naver.com" if not write_url else "/".join(write_url.split("/")[:3])
            ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=origin)
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            page.bring_to_front()
            bot = NaverDraft(page, blog_id=blog_id, write_url=write_url, log=log)
            result = bot.check() if check_only else bot.save_draft(title, html, plain)
        except DraftStop as e:
            result = DraftResult("stopped", str(e))
        except PlaywrightError as e:
            result = DraftResult("error", f"브라우저 오류: {e.message[:200]}")
        except Exception as e:  # 예상하지 못한 오류도 화면에 알림
            result = DraftResult("error", f"예상하지 못한 오류: {type(e).__name__}: {str(e)[:200]}")

        if not check_only:
            db.log_draft(post_id, result.result, result.message)
            if result.result == "saved" and post_id:
                db.set_post_status(post_id, "saved_to_naver")
        finish(result)

        if not close_after:
            log("창은 열어 둡니다. 확인이 끝나면 크롬 창을 닫아 주세요.")
            try:
                ctx.wait_for_event("close", timeout=keep_open_sec * 1000)
            except PlaywrightError:
                pass
        try:
            ctx.close()
        except PlaywrightError:
            pass
    return result


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="네이버 블로그 임시저장 (발행은 하지 않음)")
    ap.add_argument("--post-id", type=int, help="임시저장할 원고 번호")
    ap.add_argument("--check", action="store_true", help="화면 요소만 점검 (입력·저장 안 함)")
    ap.add_argument("--close", action="store_true", help="끝나면 창을 바로 닫음")
    args = ap.parse_args(argv)
    if not args.check and args.post_id is None:
        ap.error("--post-id 또는 --check 가 필요합니다")
    res = run(post_id=args.post_id, check_only=args.check, close_after=args.close)
    return {"saved": 0, "checked": 0, "unverified": 1, "stopped": 2}.get(res.result, 3)


if __name__ == "__main__":
    sys.exit(main())
