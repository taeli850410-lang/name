# 쌤태리부동산컨설팅 홈페이지 (리뉴얼 2.0)

서울 재개발·재건축 투자 분석 컨설팅 홈페이지. 정적 페이지 + Vercel 함수 1개(상담 신청 접수).

- 라이브: https://name-ssaemtari-company.vercel.app/ (Vercel `aiholickr/name-ssaemtari-company`, Root Directory `ssaemtari-company`)
- 디자인 기준: [`DESIGN.md`](DESIGN.md)
- 작업 기록: [`docs/CHANGELOG.md`](docs/CHANGELOG.md)

## 폴더

```
company-profile.md           회사 소개 원문
service-policy.md            서비스 · 가격 정책 원문 (2-1 가격표 → BUILD 구간)
faq.md                       FAQ 100문항 원문 (→ BUILD 구간)
validation-report.md         validate_docs.py 결과
public/                      ← Vercel 이 그대로 내보내는 사이트
  index.html                 홈 (BUILD 구간 6곳은 build_landing.py 가 다시 씀)
  guide/landing-vs-homepage/ 중개사 가이드
  404.html · robots.txt · sitemap.xml · favicon.* · site.webmanifest
  assets/css/  site.css(변수·공통) · home.css · guide.css
  assets/js/   icons.js(선 아이콘 정본) · site.js(아이콘·테마·메뉴) · home.js(계산기·FAQ·상담)
  assets/img/  Recraft 그림(webp) · og.png · og-guide.png
  assets/vendor/pretendard/  Pretendard Variable (SIL OFL 1.1)
api/consult.js               상담 신청 접수 (POST /api/consult)
vercel.json                  내보낼 폴더 · 서울 리전 · 캐시/보안 헤더
tools/build_landing.py       문서(가격표 · FAQ)로 public/index.html 의 BUILD 구간을 다시 씀
tools/validate_docs.py       문서 검증 → validation-report.md
tools/check.mjs              배포 전 점검(대비 · BUILD 구간 · 링크 · 아이콘)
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

아무것도 넣지 않으면 함수가 503 을 돌려주고, 화면은 **신청서를 글로 정리해 복사하게 하는 예전 방식**으로 자동 전환된다. 그때 안내 문구의 공식 상담 채널 `[확인 필요]` 를 실제 채널로 바꾼다(`public/index.html` 의 `fallback-msg`).

## 고칠 때

- 가격 · FAQ 는 `service-policy.md` · `faq.md` 를 고친 뒤 `python3 ssaemtari-company/tools/build_landing.py` 를 돌린다(`--check` 는 어긋남만 확인).
- **BUILD 구간**(`<!-- BUILD:이름:START/END -->`)은 `build_landing.py` 가 다시 쓴다. 이 안의 클래스 이름(`service-card`, `plan-card`, `faq-item`, `chip`, `ms` …)은 그대로 둔다. 모양은 CSS 가, 아이콘 · 서비스 그림은 `site.js` 가 입힌다.
  - 서비스 카드 그림은 아이콘 이름으로 연결된다: `map` → 구역, `domain` → 물건, `verified_user` → 입주권, `analytics` → 사업성 (`site.js` 의 `SERVICE_ART`).
- 새 아이콘은 `public/assets/js/icons.js` 에 16×16 선 경로로 더한다.
- 색 · 크기는 `site.css` 의 변수만 바꾼다. 어두운 화면 값은 두 곳(`[data-theme="dark"]` 와 `prefers-color-scheme` 블록)에 같이 있다.
- 사업자 정보 `확인 필요` 는 **홈과 가이드 바닥글 두 곳** 모두 바꾼다.
- 자체 도메인을 연결하면 `canonical` · `og:url` · `og:image`(두 페이지), `robots.txt`, `sitemap.xml` 의 주소를 바꾼다.

## 남은 일

1. 사업자 정보 4개(대표 · 사업자등록번호 · 소재지 · 연락처) 기입
2. 상담 받을 곳 환경 변수 설정 → 실제로 한 건 보내 보기
3. 가격 확정 후 "실습용 예시" 문구 정리 · 부가세 표기
4. 자체 도메인 연결
