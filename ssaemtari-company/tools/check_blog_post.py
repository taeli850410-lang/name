#!/usr/bin/env python3
"""쌤태리 블로그 원고(docx) 게시 전 점검.

blog/01_기획서 12번 '게시 전 체크리스트' 중 기계로 볼 수 있는 항목과
blog/02_작성기준_및_샘플의 13블록 표시가 원고에 다 들어갔는지를 본다.
숫자 대조 · 광고 가능 여부처럼 사람이 봐야 하는 항목은 마지막에 따로 출력한다.

글감1(매물분석형, blog/06_글감1_매물분석형) 원고는 '최종확인' 줄로 알아보고 그 기준으로 본다:
최종확인 줄 · 한눈에 보기 · ■ 1~5 · ※ 확인해 주세요 · 형광 5~6곳 · 해시태그 · 파란 글씨/노란 형광 안 씀 · 본문 글자 수.

사용법:
    python3 ssaemtari-company/tools/check_blog_post.py 원고.docx [원고2.docx ...]
    python3 ssaemtari-company/tools/check_blog_post.py 원고.docx --date 2026.10.24
    python3 ssaemtari-company/tools/check_blog_post.py 원고.docx --format 글감1

오류가 하나라도 있으면 종료 코드 1을 반환한다.
"""
import argparse
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
AUTHOR_MARK = "작성자 참고용"
LEGEND_MARK = "= 형광펜"  # 표시 기준 박스의 형광펜 견본은 세지 않는다
DATE_LINE = re.compile(r"N부동산 매물현황 (\d{4}\.\d{2}\.\d{2})")
LABELS = ("", "본문", "제목")  # 예전 형식 원고의 '제목' · '본문' 머리표
PLACEHOLDER = re.compile(r"\[\[|\]\]")
HASHTAG = re.compile(r"#[^\s#]+")

# 01_기획서 11번 · 03_프롬프트/1 의 쓰지 않는 말
BANNED = ["무조건 오", "무조건 사", "지금 안 사면", "마지막 기회", "확정 수익", "안녕하세요",
          "알아보겠습니다", "많은 분들이 궁금", "끝까지 읽어"]
# 02_작성기준 13블록 중 원고에 글자로 남는 표시
BLOCKS = [
    ("썸네일 카드 문구", "[썸네일 카드 문구]"),
    ("중개사 한 줄", "중개사 한 줄"),
    ("인포그래픽 문구", "[인포그래픽"),
    ("이전 글 링크 카드", "[이전 글 링크 카드]"),
    ("영상 자리", "[영상]"),
    ("마치며", "마치며"),
    ("상담 안내 카드 문구", "[상담 안내 카드 문구]"),
    ("상담 카드 필수 표기", "필수 표기"),
    ("해시태그", "해시태그"),
]
# 글감1: 대표님 네이버 게시본(양재동 미영아파트 급매물)을 표본으로 한 구성
CHECKED_LINE = re.compile(r"최종확인 (\d{4}\.\d{2}\.\d{2})")
G1_BLOCKS = [("한눈에 보기 목록", "한눈에 보기"), ("■ 1 집", "■ 1."), ("■ 2 입지", "■ 2."),
             ("■ 3 사업 단계", "■ 3."), ("■ 4 정리", "■ 4."), ("문의 한 줄", "문의")]
G1_SECTIONS = 4
G1_CHARS = (1800, 4500)  # 본문 글자 수(공백 포함, 제목 · 캡션 · 해시태그 제외). 표본 v7 게시본 기준
G1_HIGHLIGHTS = (3, 5)   # 형광 ① ■1 뜻 ② ■2 뜻 ③ ■3 설렘 · 현실 ④ 마지막 문장 — 표본 4곳
SECTION_NO = re.compile(r"^■ (\d+)\.")
PRICE_MIXUP = re.compile(r"분담금|총투자금|조합원 분양가")
OLD_KEYWORD = "1E40AF"   # 13블록 형식의 파란 키워드 색
HIGHLIGHTS = (5, 6)     # 형광펜 5~6곳
HASHTAGS = (8, 12)      # 해시태그 10개 안팎
TITLE_LEN = (30, 40)    # 제목 30~40자 (공백 제외)

MANUAL_G1 = [
    "매매가 · 대지지분 · 면적 · 추정감정평가액 · 추정 프리미엄을 원자료와 다시 맞췄다 (분담금 · 총투자금과 섞지 않았다)",
    "예시(연출) 이미지 캡션에 '실제 ○○ 사진이 아닙니다'가 붙어 있다",
    "사업 단계 표현(설문 · 신청 · 선정 · 승인)이 공식 자료와 같다",
    "급매물 표지 · 이미지 카드 속 가격과 본문 가격이 같다",
    "광고할 수 있는 매물이고, 상담 카드나 글 끝에 중개사무소 필수 표기가 들어간다",
]

MANUAL = [
    "매물 숫자(매매가 · 대지 · 감정가 · 분양가와 평형)를 원자료와 다시 맞췄다",
    "실거래 지번이 가려진 경우, 구역 안인지 확인 못 했다는 각주가 있다",
    "사업 단계 표현(신청 / 인가)이 정확하다",
    "광고할 수 있는 매물이고, 필수 표기가 들어갔다",
    "조감도 · 지도 등 이미지 출처를 적었다",
]


def paragraphs(path):
    """문서 순서대로 (글자, 형광펜 덩어리 수)를 낸다. 표 · 박스 안 문단도 포함한다."""
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    out = []
    for para in root.iter(W + "p"):
        texts, marks, prev = [], 0, False
        for r in para.iter(W + "r"):
            t = "".join(x.text or "" for x in r.iter(W + "t"))
            if not t:
                continue
            hl = r.find(f"{W}rPr/{W}highlight")
            shd = r.find(f"{W}rPr/{W}shd")  # 형광 대신 글자 배경색(예: 옅은 하늘색)을 쓴 원고
            on = ((hl is not None and hl.get(W + "val", "none") != "none")
                  or (shd is not None and shd.get(W + "fill", "auto").upper() not in ("AUTO", "FFFFFF"))) and bool(t.strip())
            marks += on and not prev
            prev = on
            texts.append(t)
        out.append(("".join(texts), marks))
    return out


def runs_scan(path):
    """글감1 점검용: 파란 키워드 · 노란 형광 덩어리 수와 본문 글자 수(제목 · 10pt 이하 캡션 · 해시태그 제외)."""
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    blue = yellow = chars = 0
    seen_title = False
    for para in root.iter(W + "p"):
        text = "".join(x.text or "" for x in para.iter(W + "t"))
        if not text.strip():
            continue
        if not seen_title:           # 첫 글 문단은 제목
            seen_title = True
            continue
        if text.lstrip().startswith("#") or text.strip() == "해시태그":
            continue
        for r in para.iter(W + "r"):
            t = "".join(x.text or "" for x in r.iter(W + "t"))
            if not t:
                continue
            col = r.find(f"{W}rPr/{W}color")
            hl = r.find(f"{W}rPr/{W}highlight")
            sz = r.find(f"{W}rPr/{W}sz")
            blue += col is not None and col.get(W + "val", "").upper() == OLD_KEYWORD
            yellow += hl is not None and hl.get(W + "val") == "yellow"
            if sz is None or int(sz.get(W + "val", "21")) > 18:
                chars += len(t)
    return blue, yellow, chars


def check_g1(path, today):
    """글감1(매물분석형) 원고 점검."""
    errors, warnings, info = [], [], []
    paras = paragraphs(path)
    body_text = "\n".join(t for t, _ in paras)

    left = [(t, m.start()) for t, _ in paras for m in PLACEHOLDER.finditer(t)]
    if left:
        errors.append(f"[[ ]] 자리가 {len(left)}곳 남아 있습니다. 첫 곳: \"{snippet(*left[0])}\"")

    idx = next((i for i, (t, _) in enumerate(paras) if CHECKED_LINE.search(t)), None)
    if idx is None:
        errors.append("'최종확인 YYYY.MM.DD · 매물은 실시간 확인이 필요합니다.' 줄이 없습니다")
    else:
        title = next((t.strip() for t, _ in reversed(paras[:idx]) if t.strip()), "")
        n = len(re.sub(r"\s", "", title))
        info.append(f"제목: {title} ({n}자, 공백 제외)")
        if not TITLE_LEN[0] <= n <= TITLE_LEN[1]:
            warnings.append(f"제목이 {n}자입니다 (기준 {TITLE_LEN[0]}~{TITLE_LEN[1]}자, 공백 제외)")
        info.append(f"최종확인 {CHECKED_LINE.search(paras[idx][0]).group(1)} (게시일 {today})")

    for word in BANNED:
        for t, _ in paras:
            at = t.find(word)
            if at >= 0:
                errors.append(f"쓰지 않는 말 '{word}': \"{snippet(t, at)}\"")

    marks = sum(m for _, m in paras)
    info.append(f"형광 {marks}곳")
    if not G1_HIGHLIGHTS[0] <= marks <= G1_HIGHLIGHTS[1]:
        warnings.append(f"형광이 {marks}곳입니다 (기준 {G1_HIGHLIGHTS[0]}~{G1_HIGHLIGHTS[1]}곳)")
    tags = HASHTAG.findall(body_text)
    info.append(f"해시태그 {len(tags)}개")
    if not HASHTAGS[0] <= len(tags) <= HASHTAGS[1]:
        warnings.append(f"해시태그가 {len(tags)}개입니다 (기준 10개)")

    numbers = [int(m.group(1)) for t, _ in paras if (m := SECTION_NO.match(t.strip()))]
    if numbers != list(range(1, G1_SECTIONS + 1)):
        errors.append(f"소제목 번호가 {numbers} 입니다. ■ 1 ~ ■ {G1_SECTIONS} 차례로 써야 합니다 (단락을 빼면 번호를 다시 매김)")

    for t, _ in paras:
        m = PRICE_MIXUP.search(t)
        if m:
            warnings.append(f"'{m.group()}' 문장이 있습니다. 조합원 분양가 · 비례율 공식 자료가 있는지, 매매가 · 추정 "
                            f"프리미엄과 섞이지 않았는지, 더하기가 맞는지 확인하세요: \"{snippet(t, m.start())}\"")

    awkward = [(t, m.start()) for t, _ in paras for m in re.finditer("숫자", t)]
    if awkward:
        warnings.append(f"본문에 '숫자'라는 말이 {len(awkward)}곳 있습니다. 가격 · 금액 · 면적처럼 "
                        f"무엇인지 바꿔 쓰세요. 첫 곳: \"{snippet(*awkward[0])}\"")

    missing = [name for name, mark in G1_BLOCKS if mark not in body_text]
    if missing:
        warnings.append("글감1 구성 중 빠진 것: " + ", ".join(missing))

    blue, yellow, chars = runs_scan(path)
    if blue:
        warnings.append(f"파란 키워드 글씨가 {blue}곳 있습니다 (글감1은 검은 굵은 글씨)")
    if yellow:
        warnings.append(f"노란 형광이 {yellow}곳 있습니다 (글감1은 옅은 하늘색 배경)")
    info.append(f"본문 {chars:,}자 (공백 포함, 제목 · 캡션 · 해시태그 제외)")
    if not G1_CHARS[0] <= chars <= G1_CHARS[1]:
        warnings.append(f"본문이 {chars:,}자입니다 (기준 {G1_CHARS[0]:,}~{G1_CHARS[1]:,}자)")
    return errors, warnings, info


def snippet(text, at, width=24):
    s = max(0, at - width)
    return ("…" if s else "") + text[s:at + width].strip() + ("…" if at + width < len(text) else "")


def check(path, today):
    errors, warnings, info = [], [], []
    paras = paragraphs(path)
    cut = next((i for i, (t, _) in enumerate(paras) if t.startswith(AUTHOR_MARK)), len(paras))
    body = paras[:cut]
    body_text = "\n".join(t for t, _ in body)
    if cut == len(paras):
        warnings.append("작성자 참고용 페이지가 없습니다 (확인할 것 · 출처를 남기는 마지막 페이지)")

    # 1. 템플릿 자리표시
    left = [(t, m.start()) for t, _ in paras for m in PLACEHOLDER.finditer(t)]
    if left:
        errors.append(f"[[ ]] 자리가 {len(left)}곳 남아 있습니다. 첫 곳: \"{snippet(*left[0])}\"")

    # 2. 날짜 줄과 제목
    idx = next((i for i, (t, _) in enumerate(body) if DATE_LINE.search(t)), None)
    if idx is None:
        errors.append("날짜 줄('N부동산 매물현황 YYYY.MM.DD …')이 없습니다")
    else:
        d = DATE_LINE.search(body[idx][0]).group(1)
        if d != today:
            warnings.append(f"날짜 줄이 {d} 입니다. 게시하는 날({today})로 바꿨는지 확인하세요")
        title = next((t.strip() for t, _ in reversed(body[:idx]) if t.strip() not in LABELS), "")
        n = len(re.sub(r"\s", "", title))
        info.append(f"제목: {title} ({n}자, 공백 제외)")
        if not TITLE_LEN[0] <= n <= TITLE_LEN[1]:
            warnings.append(f"제목이 {n}자입니다 (기준 {TITLE_LEN[0]}~{TITLE_LEN[1]}자, 공백 제외)")

    # 3. 쓰지 않는 말 (본문만)
    for word in BANNED:
        for t, _ in body:
            at = t.find(word)
            if at >= 0:
                errors.append(f"쓰지 않는 말 '{word}': \"{snippet(t, at)}\"")

    # 4. 형광펜 · 해시태그 개수
    marks = sum(m for t, m in body if LEGEND_MARK not in t)
    info.append(f"형광펜 {marks}곳")
    if not HIGHLIGHTS[0] <= marks <= HIGHLIGHTS[1]:
        warnings.append(f"형광펜이 {marks}곳입니다 (기준 {HIGHLIGHTS[0]}~{HIGHLIGHTS[1]}곳)")
    tags = HASHTAG.findall(body_text)
    info.append(f"해시태그 {len(tags)}개")
    if not HASHTAGS[0] <= len(tags) <= HASHTAGS[1]:
        warnings.append(f"해시태그가 {len(tags)}개입니다 (기준 10개 안팎)")

    # 5. 13블록 표시
    missing = [name for name, mark in BLOCKS if mark not in body_text]
    if missing:
        warnings.append("13블록 중 빠진 표시: " + ", ".join(missing))

    # 6. 직접 경험 자리
    exp = body_text.count("[직접 경험")
    if exp:
        warnings.append(f"[직접 경험] 박스 {exp}곳: 네이버에 옮길 때 실제 경험으로 채우거나 지우세요")
    return errors, warnings, info


def main():
    ap = argparse.ArgumentParser(description="쌤태리 블로그 원고(docx) 게시 전 점검")
    ap.add_argument("files", nargs="+", type=Path, help="점검할 원고 docx")
    ap.add_argument("--date", help="게시일 YYYY.MM.DD (기본: 오늘, 한국 시간)")
    ap.add_argument("--format", choices=["auto", "13블록", "글감1"], default="auto",
                    help="원고 형식 (기본 auto: '최종확인' 줄이 있고 'N부동산 매물현황' 줄이 없으면 글감1)")
    args = ap.parse_args()
    today = args.date or datetime.now(timezone(timedelta(hours=9))).strftime("%Y.%m.%d")

    total_errors, g1_seen = 0, False
    for f in args.files:
        if not f.exists():
            sys.exit(f"원고를 찾을 수 없습니다: {f}")
        fmt = args.format
        if fmt == "auto":
            text = "\n".join(t for t, _ in paragraphs(f))
            fmt = "글감1" if "최종확인" in text and not DATE_LINE.search(text) else "13블록"
        errors, warnings, info = (check_g1 if fmt == "글감1" else check)(f, today)
        g1_seen |= fmt == "글감1"
        total_errors += len(errors)
        print(f"== {f.name}  [{fmt} 형식]")
        for x in info:
            print(f"    {x}")
        for x in errors:
            print(f"    오류: {x}")
        for x in warnings:
            print(f"    경고: {x}")
        print(f"    결과: {'통과' if not errors else '실패'} — 오류 {len(errors)}건, 경고 {len(warnings)}건\n")

    print("직접 확인할 것 (스크립트로 볼 수 없는 항목)")
    for i, x in enumerate(MANUAL_G1 if g1_seen else MANUAL, 1):
        print(f"    {i}. {x}")
    return 1 if total_errors else 0


if __name__ == "__main__":
    sys.exit(main())
