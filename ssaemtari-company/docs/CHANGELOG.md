# 작업 기록

## 2026-12-17 — "챗봇 상담" 안에 AI 도우미 상담사
- 매수자 · 임차인(매도자 · 임대인) 카드 창의 **챗봇 상담** 을 누르면 자유 질문 대화(`data-view="ask"`)가 열린다. 전에는 정해진 질문 6개 매칭 화면으로 바로 갔다 — 그 화면은 대화 아래 "조건 정리하고 중개사 매칭" 버튼으로 간다
- 자주 묻는 질문 6개(실거래 시세 보는 법 · 전세 계약 전 확인 · 재개발 순서 · 입주권/분양권 · 분담금 · 상담 신청)는 미리 쓴 답이라 AI 를 부르지 않는다
- 직접 적은 질문은 새 함수 `api/chat.js`(POST `/api/chat`, Anthropic Claude `claude-opus-5-5`, effort low, 규칙 + FAQ 캐시)가 답한다
  - 응답 규칙: "재개발·재건축 질문 응답 규칙"(2026-12-17 정리본) — 계산 · 금액 · 특정 매물 · 개인 자격 · 세금/대출 금액은 고정 문구(전문가 문의 · ☎ 010-4286-0252)로 넘긴다
  - 시세 질문은 숫자를 말하지 않고 실거래 시세 사이트로 안내한다
  - 참고 자료 `lib/chat-kb.js` 는 `faq.md` 1~10장(90문항)에서 `npm run kb` 로 만든다(.vercelignore 가 *.md 를 빼서 함수가 원문을 못 읽는다). 11장(가격 · 계약 · 환불)은 넣지 않았다
  - 환경 변수 `ANTHROPIC_API_KEY` 가 없으면 503 — 화면은 "AI 답변이 연결되어 있지 않다"고 말하고 전화 · 전문가 상담을 안내한다(지어낸 답을 내지 않는다)
  - 같은 출처 검사 · 숨은 칸 · 인스턴스별 IP 제한(1분 8회 · 하루 80회). 비용 상한은 Anthropic 콘솔에서 건다
- "전문가 상담 신청"을 누르면 직접 물어본 질문(최근 5개)이 신청서 메시지 칸에 옮겨진다
- 검증(모의 API): 정상 · 거절(→고정 문구) · 500(→502) · 키 없음(503) · 잘못된 요청 · 다른 출처 · 제한(9번째 429), 화면 1280px · 390px 가로 넘침 0. **실제 키로 답이 나오는 것은 확인하지 못했다**

## 2026-12-07 — 플랫폼 리뉴얼(뼈대) 적용
- 받은 배포본 `ssaemtari-vercel-7392775.zip` 을 `public/` · `api/` · `vercel.json` 에 반영
  - 홈(`/`)이 종합 부동산 AI 플랫폼으로 바뀜. 새 쪽: `/listing` · `/marketing`(+`/marketing/product`) · `/ai`(+`/ai/tool`) · `/cart` · `/my` · `/login`
  - 예전 컨설팅 홈은 `/consulting/` 으로 옮겨짐. 가이드는 그대로
  - 색: 블랙 · 골드(기본) + 아이보리 밝은 화면. 본문 글자 15→18px
  - 새 함수 `api/inquiry.js`(매물 등록 · 견적 · 제휴 · 도구 요청 · 알림) — `/api/consult` 와 같은 환경 변수
  - `vercel.json`: `/pricing` → `/marketing`, `/campus` → `/` 넘김 추가
- 지운 파일 없음(더한 것 56개, 바뀐 것 나머지)
- `tools/build_landing.py` 대상 → `public/consulting/index.html`. `--check`: 문서와 같음
- `tools/check.mjs` 를 새 구조에 맞춤: 3가지 화면(기본 · 어두운 · 밝은) × site.css · platform.css 대비, 컨설팅 BUILD 구간, 12쪽 링크(폴더 주소 · 넘김 주소 인식), 아이콘 → 모두 통과
- 데모 상태 확인: 로그인은 이름만 기기에 저장(비밀번호 저장 · 전송 없음), 결제는 PG 연결 전 데모(카드 번호 받지 않음), 후기 · 평점 · 숫자 · 제작 사례는 화면에 "뼈대용 예시 · 가상 브랜드" 로 표시됨
- zip 에 없던 것: 플랫폼 원본(`tools/platform/`), `tools/motion-check.cjs`, `.claude/skills/`, 블랙 · 골드 판 `DESIGN.md`

## 2026-12-06 — 리뉴얼 2.0 운영 배포
- Vercel `aiholickr/name-ssaemtari-company` 운영(production)에 CLI로 배포 → https://name-ssaemtari-company.vercel.app
  - 배포 ID `dpl_65fDMBYqus5QewK15uHJYyr95tu3`
  - 프로젝트 Root Directory 가 `ssaemtari-company` 라서 그 이름의 폴더 안에 `public/` · `api/` · `vercel.json` · `package.json` 을 넣어 올렸다
- 확인: 홈 · 가이드 · CSS · 그림 · 글꼴 · robots · sitemap 200, 없는 주소 404, `/api/consult` 빈 요청 422 · GET 405(함수 동작)
- 주의: 이 프로젝트는 GitHub `taeli850410-lang/name` 의 main 과 연결돼 있다. main 에 push 하면 저장소의 `ssaemtari-company/` 폴더(예전 버전)로 다시 배포되어 이번 리뉴얼을 덮어쓴다 → 저장소에도 반영해야 한다
- 이전 운영 배포(되돌릴 곳): `dpl_65MrCGQ124Hd6miVkW19orhgYGYe`

## 2026-12-06 — 저장소 반영
- `taeli850410-lang/name` 의 `ssaemtari-company/` 에 리뉴얼 구조를 넣었다: `landing/` 을 지우고 `public/` · `api/` · `vercel.json` · `package.json` · `docs/` · `tools/`(점검 · 미리 보기)를 더했다
- 문서(`company-profile.md` · `service-policy.md` · `faq.md`)와 `tools/build_landing.py` · `validate_docs.py` 는 그대로 두고, `build_landing.py` 의 대상만 `landing/index.html` → `public/index.html` 로 바꿨다
- 확인: `build_landing.py --check` 문서와 같음 · `validate_docs.py` 통과(경고 1, 예전과 같음) · `npm run check` 모두 통과

## 2026-12-06 — 리뉴얼 2.0 (DESIGN.md 적용 · Vercel 배포 구조)
- 디자인: 받은 DESIGN.md 기준으로 전면 교체 — 남보라 강조 하나 + 해바라기 노랑 포인트, Pretendard Variable(파일 포함), 선 아이콘, 히어로 유리 카드, 어두운 화면
- 그림: Higgsfield Recraft V4.1로 아이소메트릭 그림 12장(히어로 · 서비스 4 · 원칙 4 · 교육 · 상담 · 가이드) + 공유 그림 2장
- 구조: `public/`(정적) + `api/consult.js`(상담 접수 함수) + `vercel.json`
- 분석 보고서의 고칠 점 반영
  1. 상담 신청서 실제 전송: `/api/consult` → 메일(Resend) 또는 웹훅. 설정 전·실패 시 예전처럼 신청서 복사로 자동 전환
  4. 980px 이하 햄버거 메뉴
  5. og:image · 파비콘 · canonical · JSON-LD · robots.txt · sitemap.xml · 404 추가
  7. 페이지 소스의 내부 메모 정리
- 그대로 둔 것: BUILD 구간 6곳(마크업 그대로 — build_landing.py 호환), 모든 문구·FAQ 100·계산식
- Google Fonts · Material Symbols 외부 요청 없앰
- 아직: 사업자 정보 [확인 필요] 4곳, 상담 받을 곳(환경 변수), 가격 확정, 자체 도메인

## 2026-12-06 — 작업 정리
- 지금까지 작업을 보고서(DOCX)와 ZIP 패키지로 정리
- 라이브 사이트 재확인: ETag `a3777a4e24a5714ad576171a5697c917` 그대로(2026-11-24 버전), `/guide/landing-vs-homepage/` 는 404 → 아직 배포 안 됨
- 작업 폴더에 `.vercelignore` 추가: `_작업정리` 폴더(보고서·ZIP)가 사이트와 함께 배포되지 않도록 제외

## 2026-11-30 — 중개사 가이드 페이지 추가
- 새 파일 `guide/landing-vs-homepage/index.html`
  - 받은 자료 `랜딩vs홈페이지_중개사가이드_20261130.zip` 의 01~05를 5개 파트로 구성
  - 06_INTERNAL(실명·등록번호 포함)은 제외, 제작사 안내 이미지 2장은 항목만 비교표로 옮김, QS 점수 제외
  - 첫 연락 문자·업체 질문 11개에 복사 버튼
  - 홈페이지 `<style>` 의 공통 스타일을 복사해 같은 디자인 사용
- `index.html` 변경 3군데 (자동 생성 BUILD 구간 밖)
  - `.edu-guide-link` 스타일 추가
  - 실무교육 영역 "교육 일정 문의" 버튼 아래 가이드 링크
  - 푸터 바로가기에 가이드 링크
- 검증: 데스크톱 1440px·모바일 375px 화면, 페이지 안 링크, 홈 링크 6개, 아이콘, 복사 버튼 문구 원본 일치, JS 문법, 내부 정보 미포함

## 2026-11-30 — 배포 사이트 분석
- 배포본(`index.html`, 267,050바이트, Last-Modified 2026-11-24)을 내려받아 작업 폴더에 복사
- 분석 결과는 `04_report/site-analysis_20261130.md` 참고
