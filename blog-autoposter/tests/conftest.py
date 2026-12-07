from __future__ import annotations

import glob
import http.server
import os
import sys
import threading
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app import config  # noqa: E402
from app.core import db  # noqa: E402

MOCK_DIR = Path(__file__).resolve().parent / "mock_editor"


@pytest.fixture
def tmp_env(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path / "data")
    monkeypatch.setattr(config, "EXPORT_DIR", tmp_path / "export")
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "data" / "app.db")
    monkeypatch.setattr(config, "NAVER_PROFILE_DIR", tmp_path / "data" / "naver_profile")
    config.ensure_dirs()
    return tmp_path


OFFICE = {
    "name": "시험공인중개사사무소",
    "owner": "홍길동",
    "address": "서울특별시 관악구 시험로 1",
    "phone": "02-000-0000",
    "reg_no": "11620-2026-00000",
}

CONTENT = {
    "title": "신림1구역 관리처분 이후 일정, 조합원이 확인할 세 가지",
    "title_alternatives": ["대안 1", "대안 2"],
    "intro": "신림1구역 관리처분 이후 무엇을 확인해야 하는지 정리했습니다. 이주 일정과 분담금 순서로 봅니다.",
    "sections": [
        {
            "heading": "관리처분인가 뒤 이주까지",
            "blocks": [
                {"kind": "paragraph", "text": "관리처분인가 뒤에는 이주 공고가 나옵니다. 이주 기간은 보통 약 6~12개월입니다.", "items": [], "rows": []},
                {"kind": "photo", "text": "구역 위치도", "items": [], "rows": []},
                {"kind": "bullets", "text": "", "items": ["이주비 대출 신청", "이주 확인서 제출"], "rows": []},
                {"kind": "table", "text": "", "items": [], "rows": [["단계", "기간"], ["이주", "약 6~12개월"]]},
            ],
        }
    ],
    "closing": "다음 단계 일정이 나오면 다시 정리하겠습니다.",
    "faq": [{"q": "이주비는 언제 받나요?", "a": "이주 공고 뒤 조합이 정한 기간에 신청합니다."}],
    "highlights": ["이주 기간은 보통 약 6~12개월입니다", "없는 구절"],
    "hashtags": ["신림1구역", "#관리처분", "재개발 이주"],
    "facts": [{"claim": "이주 기간 약 6~12개월", "basis": "입력 자료에 없음", "needs_check": True}],
    "writer_notes": ["이주 공고 날짜 확인"],
}


def chrome_path() -> str | None:
    if os.environ.get("CHROME_PATH"):
        return os.environ["CHROME_PATH"]
    found = sorted(glob.glob("/opt/pw-browsers/chromium-*/chrome-linux64/chrome"))
    return found[-1] if found else None


class _Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        query = self.path.split("?", 1)[1] if "?" in self.path else ""
        logged_in = "loggedin=1" in (self.headers.get("Cookie") or "")
        if path == "/PostWriteForm.naver" and "needlogin=1" in query and not logged_in:
            body = "<html><script>location.href='/nid.naver.com/login'</script></html>".encode()
        elif path == "/PostWriteForm.naver":
            body = (MOCK_DIR / "editor.html").read_bytes()
        elif path == "/nid.naver.com/login":
            # 사람이 로그인했다고 치고 1.5초 뒤 블로그 홈으로 이동 (네이버도 로그인 뒤 다른 곳으로 보낼 수 있음)
            body = ("<html><body>로그인 <script>setTimeout(()=>{document.cookie='loggedin=1; path=/';"
                    "location.href='/blog-home'},1500)</script></body></html>").encode()
        elif path == "/nid.naver.com/protect":
            body = "<html><body>회원님의 아이디를 보호조치 하였습니다.</body></html>".encode()
        elif path == "/blog-home":
            body = "<html><body>블로그 홈</body></html>".encode()
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


@pytest.fixture(scope="session")
def mock_server():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()


@pytest.fixture
def saved_post(tmp_env):
    db.set_setting("office", OFFICE)
    db.set_setting("blog_id", "testblog")
    db.set_setting("draft_enabled", True)
    pid = db.save_post(
        topic="신림1구역 관리처분", post_type="정보성", honorific="합니다체",
        keywords={"main": "신림1구역", "subs": [], "hashtags": []}, emphasis=[],
        content=CONTENT, char_count=100, cost_usd=0.0,
    )
    return pid
