#!/usr/bin/env python3
"""리뉴얼 1회용: 가이드 페이지 본문은 그대로 두고 머리·스타일·바닥만 새 디자인으로 바꾼다.
리뉴얼 뒤에는 public/guide/landing-vs-homepage/index.html 이 정본이다."""
import re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE_URL = (sys.argv[1] if len(sys.argv) > 1 else "https://name-ssaemtari-company.vercel.app").rstrip("/")
src = (ROOT / "docs/reference/guide_before_renewal.html").read_text(encoding="utf-8")

def cut(a, b):
    i = src.index(a); j = src.index(b, i)
    return src[i:j]

body = cut("<!-- 01. ANALYSIS -->", "</main>")
hero = cut("<!-- HERO -->", "<!-- 01. ANALYSIS -->")
script = src[src.index("<script>", src.index("</footer>")):src.index("</script>", src.index("</footer>")) + 9]
footer_old = cut('<footer class="site-footer">', "</footer>") + "</footer>"

# 링크: 상대 경로 → 절대 경로
def fix(s):
    return s.replace('href="../../#', 'href="/#').replace('href="../../"', 'href="/"')
body, hero, footer_old = fix(body), fix(hero), fix(footer_old)

# 히어로: 그림 + 유리 목차
hero = hero.replace('<section class="hero guide-hero" aria-labelledby="guide-title">\n  <div class="container">',
  '<section class="hero guide-hero" aria-labelledby="guide-title">\n  <div class="hero-bg" aria-hidden="true"></div>\n  <div class="container">')
hero = hero.replace('<div><p class="micro-notice"><span class="ms" aria-hidden="true">description</span>',
  '<div><p class="micro-notice"><span class="sdot ok" aria-hidden="true">✓</span>')
hero = hero.replace('<nav class="card toc" aria-label="이 가이드에 담긴 것">',
  '<div class="guide-side">\n        <img class="guide-art art" src="/assets/img/guide-pages.webp" width="1380" height="1319" alt="한 장짜리 랜딩페이지와 여러 장짜리 홈페이지, 휴대폰 문자 창을 나란히 놓은 그림" fetchpriority="high" decoding="async">\n      <nav class="glass toc" aria-label="이 가이드에 담긴 것">')
hero = hero.replace('</ol>\n      </nav>', '</ol>\n      </nav>\n      </div>')
assert 'guide-side' in hero and hero.count('</div>\n    <p class="boundary">') == 1, "hero 변환 실패"

# 교육 띠
body = body.replace('<div class="edu-band guide-cta">',
  '<div class="card edu-band guide-cta">\n      <img class="edu-art art" src="/assets/img/edu-lecture.webp" width="420" height="647" alt="" loading="lazy" decoding="async">')
body = body.replace('class="btn btn-on-navy btn-sm"', 'class="btn ghost btn-sm"')
body = body.replace('<span class="tbd">[확인 필요]</span>', '<span class="tbd">확인 필요</span>')

# 바닥: 로고 빼고 패널로 감싸기
footer = re.sub(r'\s*<svg class="brand-mark".*?</svg>', '', footer_old, flags=re.S)
footer = footer.replace('<span class="brand-text"><span class="brand-name">쌤태리부동산컨설팅</span><span class="brand-en">SSAEMTAERI REAL ESTATE CONSULTING</span></span>',
  '<span class="brand-name">쌤태리부동산컨설팅</span><span class="brand-en">Seoul Redevelopment Due Diligence</span>')
footer = footer.replace('<span class="tbd">[확인 필요]</span>', '<span class="tbd">확인 필요</span>')
footer = footer.replace('<footer class="site-footer">\n  <div class="container">', '<footer class="site-footer">\n  <div class="container">\n    <div class="card footer-panel">', 1)
footer = footer.replace('</div>\n</footer>', '</div>\n  </div>\n</footer>')

head = f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>랜딩페이지 vs 홈페이지 — 공인중개사 가이드 | 쌤태리부동산컨설팅</title>
<meta name="description" content="공인중개사 기준으로 다시 본 랜딩페이지와 홈페이지. 고객이 연락을 망설이는 이유, 재개발 매수 검토자용 랜딩 문안, 첫 연락 문자, 웹 제작 패키지 읽는 법, 제작 업체 견적 질문 11개.">
<meta name="theme-color" content="#F3F3F8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0C0A22" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="{SITE_URL}/guide/landing-vs-homepage/">
<meta property="og:type" content="article">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="쌤태리부동산컨설팅">
<meta property="og:url" content="{SITE_URL}/guide/landing-vs-homepage/">
<meta property="og:title" content="랜딩페이지 vs 홈페이지 — 공인중개사 가이드">
<meta property="og:description" content="고객의 질문은 하나입니다. 이 사람한테 연락해도 괜찮을까? 연락하면 무슨 일이 생기지?">
<meta property="og:image" content="{SITE_URL}/assets/img/og-guide.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<script>
  (function () {{ try {{ var t = localStorage.getItem("st-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); }} catch (e) {{}} }})();
</script>
<link rel="stylesheet" href="/assets/vendor/pretendard/pretendard.css">
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/home.css">
<link rel="stylesheet" href="/assets/css/guide.css">
<!--
  출처: 랜딩vs홈페이지_중개사가이드_20261130.zip 의 01~05 (06 내부용 문서는 넣지 않음)
  ref/ 이미지 2장은 제작사 자료라 싣지 않고 항목만 표로 옮겼다.
  디자인: DESIGN.md — 공통 스타일은 /assets/css/site.css · home.css 를 같이 쓴다.
-->
</head>
<body>
<a class="skip-link" href="#top">본문 바로가기</a>

<header class="site-header">
  <div class="container">
    <a class="brand" href="/" aria-label="쌤태리부동산컨설팅 홈으로">
      <span class="brand-name">쌤태리부동산컨설팅</span>
      <span class="brand-en">Agent Guide</span>
    </a>
    <nav class="nav" aria-label="가이드 목차">
      <a href="#analysis">분석</a>
      <a href="#landing-copy">랜딩 문안</a>
      <a href="#first-sms">첫 연락 문자</a>
      <a href="#web-package">제작 패키지</a>
      <a href="#agency-questions">업체 질문</a>
    </nav>
    <div class="header-tools">
      <button class="ibtn theme-btn" type="button" aria-label="어두운 화면으로 바꾸기" data-theme-toggle><span class="ms" aria-hidden="true">dark_mode</span></button>
      <a class="btn btn-primary btn-sm header-cta" href="/#contact">교육 일정 문의</a>
      <button class="ibtn menu-btn" type="button" aria-label="메뉴 열기" aria-expanded="false" aria-controls="mobile-nav" data-menu-toggle><span class="ms" aria-hidden="true">menu</span></button>
    </div>
  </div>
  <nav class="mobile-nav" id="mobile-nav" aria-label="모바일 메뉴" hidden>
    <a href="#analysis">01 랜딩 vs 홈페이지 분석<span class="ms" aria-hidden="true">chevron_right</span></a>
    <a href="#landing-copy">02 랜딩페이지 문안<span class="ms" aria-hidden="true">chevron_right</span></a>
    <a href="#first-sms">03 첫 연락 문자<span class="ms" aria-hidden="true">chevron_right</span></a>
    <a href="#web-package">04 웹 제작 패키지<span class="ms" aria-hidden="true">chevron_right</span></a>
    <a href="#agency-questions">05 업체 견적 질문<span class="ms" aria-hidden="true">chevron_right</span></a>
    <a href="/">쌤태리부동산컨설팅 홈<span class="ms" aria-hidden="true">chevron_right</span></a>
    <a href="/#contact">교육 일정 문의<span class="ms" aria-hidden="true">chevron_right</span></a>
  </nav>
</header>

<main id="top">

'''
out = head + hero + body + "</main>\n\n" + footer + "\n\n" + script + '\n<script src="/assets/js/icons.js"></script>\n<script src="/assets/js/site.js"></script>\n</body>\n</html>\n'
p = ROOT / "public/guide/landing-vs-homepage/index.html"
p.write_text(out, encoding="utf-8")
print(p, len(out.encode()), "bytes")
