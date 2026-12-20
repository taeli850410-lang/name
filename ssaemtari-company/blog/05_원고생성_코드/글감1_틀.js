// 글감1(급매물) 원고 틀 — 대표님이 네이버에 올린 「양재동 모아타운 급매물｜미영아파트 15억」
// 게시본의 구조를 그대로 옮긴 공용 빌더. 이전 구조(한눈에 보기 상자 맨 위 · 결론 한 줄 · 목차 · 가격 단락 ·
// 섹션 5개 · 확인해 주세요 상자)는 git 기록(d76925e, 양재동 v6)에 남아 있다.
// 기획서: ../06_글감1_매물분석형/글감1_기획서.docx · 빈 틀: 원고_글감1_템플릿.js · 표본: 원고_양재동_미영아파트.js
//
// 글 순서 (고정)
//   제목 → 최종확인 줄 → 대표 이미지(급매물 표지) → 도입 2문단 → 안내 한 줄("오늘은 … 알려드릴게요.")
//   → 가운데 인용구 2줄
//   → ■ 1 집(한눈에 보기 카드 + [한눈에 보기] 목록) · ■ 2 입지 · ■ 3 사업 단계(+가격 한 줄 · 확인 문단) · ■ 4 정리
//   → 문의 한 줄 → 상담 카드 이미지 → 해시태그 10개
//   ([※ 확인해 주세요] 상자는 disclaimer 칸을 채울 때만 들어간다. 게시본에는 없음)
//
// 강조 모양 (대표님 확정): ^^키워드^^ = 검은 굵은 글씨 · ==형광== = 옅은 하늘색 배경(4곳) · **항목명** = 굵게
//
// 섹션 body 항목
//   "문장"                                  → 본문 문단
//   { list: ["**항목:** 내용", …] }         → 글머리 목록
//   { box: "한눈에 보기", lines: [ … ] }    → 옅은 상자 목록
//   { img: "파일", cap: "캡션", w: 600 }     → 이미지 + 회색 캡션(cap 을 비우면 캡션 없음).
//                                             파일이 없으면 [이미지 카드 자리] 상자
const fs = require("fs");
const path = require("path");
const { ImageRun } = require("docx");
const K = require("./blog_kit.js");
const { Paragraph, TextRun, AlignmentType, ShadingType, GRAY, p, note, h2, bullet, box, quote, photo, hashtags, title, buildDoc } = K;

const MARK_FILL = "E0F2FE"; // 옅은 하늘색
K.setMarks({
  keyword: { bold: true, color: "000000" },
  mark: { shading: { type: ShadingType.CLEAR, fill: MARK_FILL, color: "auto" } },
});

const SECTIONS = ["집", "입지", "사업 단계", "정리"];

// PNG · JPEG 가로세로 픽셀 읽기
function size(buf, file) {
  if (/\.png$/i.test(file)) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  for (let i = 2; i < buf.length;) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error(`JPEG 크기를 못 읽음: ${file}`);
}

function build(d, out) {
  let slot = 0;
  // 그림 + 아래 회색 캡션 (본문 폭 약 16cm 안에 맞춤). 파일이 아직 없으면 자리 상자를 넣는다
  function image({ img, cap = "", w = 600 }) {
    slot += 1;
    const file = path.join(d.imgDir, img);
    if (!fs.existsSync(file)) return photo(slot, `이미지 카드 자리 · ${img}`, cap);
    const buf = fs.readFileSync(file);
    const [pw, ph] = size(buf, img);
    const width = Math.min(w, pw), height = Math.round(ph * width / pw);
    return [
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 160, after: cap ? 60 : 240 }, keepNext: !!cap,
        children: [new ImageRun({ type: /\.png$/i.test(img) ? "png" : "jpg", data: buf, transformation: { width, height } })] }),
      ...(cap ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 },
        children: [new TextRun({ text: cap, size: 18, color: GRAY })] })] : []),
    ];
  }
  const item = (x) => typeof x === "string" ? [p(x)]
    : x.list ? x.list.map(bullet)
    : x.box ? box(x.box, x.lines, { fill: "F8FAFC" })
    : image(x);

  if (d.sections.length !== SECTIONS.length) throw new Error(`글감1은 섹션 ${SECTIONS.length}개(${SECTIONS.join(" · ")})입니다`);
  d.sections.forEach((s, i) => {
    if (!s.title.startsWith(`${i + 1}. `)) throw new Error(`섹션 ${i + 1}의 제목은 '${i + 1}. '으로 시작합니다: ${s.title}`);
  });
  const children = [
    title(d.title),
    note(`최종확인 ${d.checked} · 매물은 실시간 확인이 필요합니다.`),
    ...image(d.cover),
    ...d.intro.map((t) => p(t)),
    p(d.announce),
    ...quote(d.quote, null, { color: "000000", italics: false }),
    ...d.sections.flatMap((s) => [h2(`■ ${s.title}`), ...s.body.flatMap(item)]),
    p(d.contact.line),
    ...image(d.contact),
    ...(d.disclaimer ? box("※ 확인해 주세요", [d.disclaimer], { fill: "F3F4F6", color: "374151" }) : []),
    ...hashtags(d.hashtags),
  ];
  return buildDoc(children, d.docTitle || d.title, out);
}

// 확인 문구 상자를 다시 넣고 싶을 때 disclaimer 칸에 쓴다 (게시본에는 없음)
const DISCLAIMER = "매물 정보는 수시로 바뀔 수 있습니다. 계약하시기 전에 실제로 거래가 가능한지, 가격과 권리관계, 사업 진행 상황이 지금도 그대로인지 꼭 다시 확인해 주세요.";

module.exports = { build, DISCLAIMER, MARK_FILL, SECTIONS };
