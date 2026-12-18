# 쌤태리 — 종합 부동산 AI 플랫폼 (플랫폼 리뉴얼 뼈대)

매물 등록 · 접수, 부동산 홈페이지 제작 · 마케팅, 부동산 AI 도구 · 빅데이터를 사고 · 구독하는 플랫폼.
정적 페이지 + Vercel 함수(`/api/consult` 컨설팅 상담, `/api/inquiry` 플랫폼 신청서, `/api/chat` AI 도우미 상담 챗봇, `/api/admin` 관리자 페이지).
예전 컨설팅 홈은 `/consulting/` 에 그대로 있다.

- 라이브: https://name-ssaemtari-company.vercel.app/ (Vercel `aiholickr/name-ssaemtari-company`, Root Directory `ssaemtari-company`)
- 디자인 기준: [`DESIGN.md`](DESIGN.md) — ※ 저장소의 DESIGN.md 는 아직 리뉴얼 2.0(남보라) 판이다. 블랙 · 골드 판은 받은 배포본 zip 에 없었다
- 작업 기록: [`docs/CHANGELOG.md`](docs/CHANGELOG.md)

> **저장소에 아직 없는 것**: 플랫폼 페이지를 만드는 원본(`tools/platform/` — build.py · pages/ · brand.py · assetver.py), `tools/motion-check.cjs`, `.claude/skills/`, 블랙 · 골드 판 `DESIGN.md`.
> 2026-12-07 에 받은 zip(`ssaemtari-vercel-7392775`)은 배포용 결과물만 담고 있어서, 지금 저장소의 `public/` 플랫폼 페이지는 **만들어진 결과**다. 원본을 찾으면 이 폴더에 넣고, 그 전까지는 `public/` 을 직접 고친다.

## 폴더

```
company-profile.md           회사 소개 원문
service-policy.md            서비스 · 가격 정책 원문 (2-1 가격표 → 컨설팅 홈 BUILD 구간)
faq.md                       FAQ 100문항 원문 (→ 컨설팅 홈 BUILD 구간)
validation-report.md         validate_docs.py 결과
public/                      ← Vercel 이 그대로 내보내는 사이트
  index.html                 플랫폼 홈            ┐
  listing/ marketing/ ai/    매물 · 마케팅 · AI     │ tools/platform/build.py 가 만든다
  cart/                      장바구니              │ (직접 고치지 말고 pages/ 를 고친 뒤 다시 만든다)
  my/ login/                 마이페이지 · 로그인     ┘
  consulting/index.html      예전 컨설팅 홈 (BUILD 구간 6곳은 build_landing.py 가 다시 씀)
  guide/landing-vs-homepage/ 중개사 가이드
  404.html · robots.txt · sitemap.xml · favicon.* · site.webmanifest
  assets/css/  platform.css(플랫폼 전체 · 움직임) · site.css(변수·공통) · home.css · guide.css
  assets/js/   data.js(플랫폼 화면 데이터 — 매물 유형 · 유형별 입력칸 · 제작 상품 · 도구 · 퀴즈 · 유용한 사이트)
               platform.js(렌더 · 장바구니 · 마법사 · 도구 계산 · 움직임)
               icons.js(선 아이콘 정본) · site.js · home.js(컨설팅 홈)
  assets/img/  Recraft 그림(webp) · p/(플랫폼 그림 24장) · brand/(VALUE AI CAMPUS 로고) · og.png
  assets/vendor/pretendard/  Pretendard Variable (SIL OFL 1.1)
api/consult.js               상담 신청 접수 (POST /api/consult)
api/inquiry.js               플랫폼 신청서 접수 (POST /api/inquiry) — 매물 등록 · 제작 견적 · 제휴 문의 · 도구 요청 · 퀴즈 출시 알림
api/chat.js                  AI 도우미 상담 챗봇 (POST /api/chat) — buyer.js 의 "챗봇 상담". 키 ANTHROPIC_API_KEY
lib/chat-kb.js               챗봇 참고 FAQ (자동 생성: npm run kb ← faq.md)
api/admin.js                 관리자 페이지 `/admin` — 로그인한 뒤에만 lib/admin-page.js 를 내려보낸다(로그인: lib/admin-auth.js)
tools/platform/build.py      플랫폼 페이지 만들기: python3 tools/platform/build.py
tools/platform/pages/*.html  페이지별 본문(머리 · 메뉴 · 바닥은 build.py 안에 있음)
vercel.json                  내보낼 폴더 · 서울 리전 · 캐시/보안 헤더 · /pricing · /campus 넘김
tools/build_landing.py       문서(가격표 · FAQ)로 consulting/index.html 의 BUILD 구간을 다시 씀
tools/validate_docs.py       문서 검증 → validation-report.md
tools/check.mjs              배포 전 점검(3가지 화면 대비 · 컨설팅 BUILD 구간 · 12쪽 링크 · 아이콘)
tools/serve.mjs              로컬 미리 보기(정적 + /api)
tools/og/og.html             공유 그림 틀
tools/renewal_render*.py     리뉴얼 1회용 변환 스크립트(다시 돌리지 않음)
docs/                        받은 DESIGN.md · 리뉴얼 전 원본 · 그림 문장 기록
```

## 로컬에서 보기

```bash
npm run serve
```

http://localhost:4173 을 연다. 배포 전에는 점검을 돌린다.

```bash
npm run check
```

## Vercel 배포

### A. Git 으로 (기본)

Vercel 프로젝트 `name-ssaemtari-company` 는 이 저장소(`taeli850410-lang/name`)와 연결돼 있고 Root Directory 가 `ssaemtari-company` 다.

- **main 에 push 하면 운영에 배포**된다. 다른 가지(branch)는 미리 보기 배포.
- Framework Preset: Other, 빌드 명령 없음. `vercel.json` 이 `outputDirectory: public` 을 정해 둔다.

### B. CLI 로 바로

Root Directory 설정 때문에 **저장소 맨 위 폴더에서** 실행한다(이 폴더 안에서 하면 `ssaemtari-company` 를 찾지 못한다).

```bash
npx vercel link --project name-ssaemtari-company --scope aiholickr
```

```bash
npx vercel deploy --prod
```

CLI 로 올린 배포는 다음 main push 때 저장소 내용으로 다시 덮인다. 고친 것은 저장소에도 넣는다.

### 상담 신청 받을 곳 정하기 (환경 변수)

Vercel → Project → Settings → Environment Variables. 하나 이상 넣고 다시 배포한다. (`.env.example` 참고)

| 변수 | 뜻 |
|---|---|
| `RESEND_API_KEY` · `CONSULT_TO_EMAIL` | 메일로 받기(Resend). 받는 주소는 쉼표로 여러 개 |
| `CONSULT_FROM_EMAIL` | 보내는 주소(도메인 인증 뒤). 비우면 `onboarding@resend.dev` |
| `CONSULT_WEBHOOK_URL` · `CONSULT_WEBHOOK_FORMAT` | 웹훅으로 받기. 형식 `slack` · `discord` · `json` |

`/api/inquiry`(플랫폼 신청서)도 같은 변수를 쓴다. 설정 전이면 화면은 "기기에 저장(데모)" 으로 넘어간다.

아무것도 넣지 않으면 상담 함수가 503 을 돌려주고, 화면은 **신청서를 글로 정리해 복사하게 하는 예전 방식**으로 자동 전환된다. 그때 안내 문구의 공식 상담 채널 `[확인 필요]` 를 실제 채널로 바꾼다(`public/consulting/index.html` 의 `fallback-msg`).

### 함께 쓰는 곳 (메인 맨 아래 · `/checklist`)

사는 분 · 파는 분 · 세 얻는 분 · 세 놓는 분 · 중개사가 같이 쓰는 계약 체크리스트다(사장님 요청 2026-12-14).

- 할 일 목록과 동작은 `public/assets/js/together.js` 한 곳에 있고 메인과 `/checklist` 가 같이 쓴다. 모양은 `together.css`.
- **카카오톡 오픈채팅방 주소**: `together.js` 맨 위 `CHAT_URL` 에 넣으면 "준비 중"이 "이야기방 들어가기" 버튼으로 바뀐다.
- 체크는 이 기기에만 저장한다. 보내는 링크는 `/checklist#rent=a1-a2` 모양이고 체크한 번호만 들어간다. **이미 보낸 링크가 깨지니 번호(a1 …)는 바꾸거나 다시 쓰지 않는다.**
- 기한과 서류는 법령 원문과 공공기관 안내로 2026-12-14 에 확인했다. 법이 바뀌면 목록과 `/checklist` 아래의 기준일을 함께 고친다. 지켜볼 것: 전입신고 효력을 '즉시'로 바꾸는 주택임대차보호법 개정 논의, 서울 토지거래허가구역 지정 기한(2026-12-31).

### 매수자 · 임차인 화면 (메인 · 상담 페이지의 카드를 누르면 뜬다)

"내게 맞는 매물조건"과 "상담" 두 장이 먼저 뜬다(사장님 요청 2026-12-14). **지금은 시제품이다.**

- **내게 맞는 매물조건** → 서울 실거래 시세 지도(다른 Vercel 프로젝트). 가입 전이면 `/login?next=…` 을 거쳐 간다. 주소는 `buyer.js` 의 `PRICE` 와 `platform.js` 의 `PRICE_SITE` 두 곳에 있다.
- **챗봇 상담** → 매칭 화면(요청 → 챗봇 → 지역 → 중개사).
- 로그인은 아직 데모라 이 기기에만 저장된다. 그래서 가입 확인은 안내일 뿐 잠금이 아니다(시세 지도 주소를 알면 바로 열린다).

- 동작은 `public/assets/js/buyer.js`, 모양은 `buyer.css`. 카드 링크에 `data-buyer` 가 붙어 있으면 이 화면을 띄우고, 안 되는 브라우저는 원래 링크(`/consulting/?topic=buy#contact`)로 간다.
- **담당 중개사**: `buyer.js` 맨 위 `BROKERS` 에 지역별로 이름 · 사무소를 적는다(본인 허락을 받은 뒤). 비어 있으면 "중개사 1 … 5 · 준비 중"으로 보인다. 이름을 지어내지 않는다.
- 챗봇은 정해진 질문 6개만 묻는다(생성형 AI 아님). 매물을 보여 주는 지도는 아직 없다.
- 고른 조건은 상담 신청서에 옮겨 적을 뿐 중개사에게 자동으로 보내지 않는다. 이름 · 연락처는 이 화면에서 받지 않고, 조건을 주소(URL)에 넣지 않는다.

### 관리자 페이지 (`/admin`)

재개발 분석 계산은 **관리자 전용**이다(사장님 지시 2026-12-14). 계산과 화면은 `lib/admin-page.js` 에만 두고 `public/` 에 옮기지 않는다 — `public/` 은 누구나 받아 볼 수 있다. `npm run check` 가 이것을 확인한다.

- 비밀번호: Vercel 환경 변수 `ADMIN_PASSWORD`(10자 이상, Sensitive). 넣거나 바꾼 뒤 다시 배포한다. 없으면 `/admin` 은 잠긴 채 안내만 나온다.
- 로그인은 8시간 유지되고, 비밀번호를 바꾸면 모두 로그아웃된다. 10분에 5번 틀리면 잠시 막힌다.
- 검색에 나오지 않고(noindex), 사이트 안 어디에도 링크하지 않는다.
- 저장소가 공개 상태면 코드로 계산이 보인다. 저장소를 비공개로 둔다.

## 고칠 때

### 플랫폼
- 페이지 본문은 `tools/platform/pages/*.html`, 공통 머리 · 메가 메뉴 · 바닥 · 모바일 탭은 `tools/platform/build.py`. 고친 뒤 `python3 tools/platform/build.py`.
- 매물 유형 · 입력칸(`forms`) · 제작 상품(무료 · 유료 기준 `free` · `paid`) · 도구 · 퀴즈 · 사이트는 `public/assets/js/data.js` 만 고치면 화면 전체에 반영된다.
- 움직임 표시: `data-reveal`(="left|right|zoom"), `style="--d:1"`(순서), `data-split`(제목 단어), `data-count`(숫자). `prefers-reduced-motion` 이면 꺼진다.
- 기기 저장 키: `st-cart` `st-user` `st-orders` `st-my-listings` `st-saved` `st-inquiries` `st-usage` `st-coupon` `st-theme`.
- 로고를 바꾸면: `python3 tools/platform/brand.py` → `node tools/platform/brand_png.cjs` → `python3 tools/platform/build.py`.
- 데모 쿠폰: `WELCOME10`(10%).
- 색: 기본 화면은 블랙 · 골드(어두운 화면). 변수는 `site.css` · `platform.css` 1절 두 곳에 같이 있다(`:root` = 블랙 · 골드, `:root[data-theme="light"]` = 아이보리). 팔레트와 규칙은 `DESIGN.md` 2절.
- 캐시: `build.py` 가 끝에 `tools/platform/assetver.py` 를 돌려 그림 · CSS · JS 주소에 내용 버전(`?v=`)을 붙인다. 컨설팅 · 가이드처럼 빌드하지 않는 HTML 이나 JS 를 손으로 고친 뒤에도 `python3 tools/platform/assetver.py` 를 한 번 돌린다. 주소를 JS 에서 이어 붙일 때는 `ST_DATA.IMG + 이름 + ".webp" + ST_DATA.v(이름)`.
- 움직임: 규칙은 `DESIGN.md` 10절. 미리보기 서버를 켠 뒤 `node tools/motion-check.cjs` 로 "보이지 않게 남은 요소 · 끝없는 애니메이션" 점검. 애니메이션 검토용 스킬(`.claude/skills/` — review-animations · improve-animations · choreograph · remove-animations 등, emilkowalski/skills MIT)이 들어 있다.
- 요금제 · AI 캠퍼스 페이지는 없다(`/pricing` → `/marketing`, `/campus` → `/` 로 넘김, `vercel.json`). 캠퍼스를 열 때는 `build.py` 의 PAGES · NAV 주석을 풀고 `pages/campus.html` 을 고친다.
- 필지 · 건축물대장 실제 조회는 아직 없다(예시 응답). 브이월드 · 건축HUB API 키를 서버 함수에 넣어 연결한다.

### 컨설팅 홈

- 가격 · FAQ 는 `service-policy.md` · `faq.md` 를 고친 뒤 `python3 ssaemtari-company/tools/build_landing.py` 를 돌린다(`--check` 는 어긋남만 확인).
- **BUILD 구간**(`<!-- BUILD:이름:START/END -->`)은 `build_landing.py` 가 다시 쓴다. 이 안의 클래스 이름(`service-card`, `plan-card`, `faq-item`, `chip`, `ms` …)은 그대로 둔다. 모양은 CSS 가, 아이콘 · 서비스 그림은 `site.js` 가 입힌다.
  - 서비스 카드 그림은 아이콘 이름으로 연결된다: `map` → 구역, `domain` → 물건, `verified_user` → 입주권, `analytics` → 사업성 (`site.js` 의 `SERVICE_ART`).
- 새 아이콘은 `public/assets/js/icons.js` 에 16×16 선 경로로 더한다.
- 색 · 크기는 `site.css` 의 변수만 바꾼다. 어두운 화면 값은 두 곳(`[data-theme="dark"]` 와 `prefers-color-scheme` 블록)에 같이 있다.
- 사업자 정보 `확인 필요` 는 **홈과 가이드 바닥글 두 곳** 모두 바꾼다.
- 자체 도메인을 연결하면 `canonical` · `og:url` · `og:image`(두 페이지), `robots.txt`, `sitemap.xml` 의 주소를 바꾼다.

## 남은 일

플랫폼(뼈대 → 실서비스)
1. 결제: PG(토스페이먼츠 · 포트원 등) 연결 — 지금 `/cart` 결제는 데모(주문을 기기에만 저장)
2. 회원: 카카오 · 네이버 로그인 연결과 회원 DB — 지금은 이름만 기기에 저장
3. AI 도구: 화면용 계산식 → 실제 데이터(국토부 실거래 · 정비사업 정보 · 법원경매) 와 모델 연결
4. 매물 · 후기 · 숫자 예시를 실제 자료로, 가격 확정
5. 사진 업로드 저장소(매물 접수 사진은 지금 화면에만 보임)

컨설팅 홈

1. 사업자 정보 4개(대표 · 사업자등록번호 · 소재지 · 연락처) 기입
2. 상담 받을 곳 환경 변수 설정 → 실제로 한 건 보내 보기
3. 가격 확정 후 "실습용 예시" 문구 정리 · 부가세 표기
4. 자체 도메인 연결
