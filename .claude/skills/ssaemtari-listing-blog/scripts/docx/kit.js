// 쌤태리 블로그 원고 DOCX 부품 (docx-js 9.x) — 네이버 블로그 화면처럼 가운데 정렬·여백·색을 맞춘 문단/표/그림/기사 카드
// 글꼴: 본문 나눔스퀘어(이름만 지정, 문서에 넣지 않음) · 소제목 나눔손글씨 다시시작해(부분 글꼴을 문서에 넣음)
// 표기: **굵게**  ==형광펜(결론)==  ^^파란 키워드(색인)^^  {{빨간 근거 숫자}}  @@빨간+형광펜@@
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, CharacterSet,
  WidthType, ShadingType, AlignmentType, BorderStyle, ExternalHyperlink,
} = require("docx");
let IMGDIR = ".", REFDIR = ".";
function setDirs(img, ref) { IMGDIR = img; REFDIR = ref || img; }

const BODYF = "NanumSquare", HAND = "Nanum DaSiSiJagHae";
const FONT = { ascii: BODYF, eastAsia: BODYF, hAnsi: BODYF, cs: BODYF };
const HFONT = { ascii: HAND, eastAsia: HAND, hAnsi: HAND, cs: HAND };
const W = 9638, LINE = 400, C = AlignmentType.CENTER, L = AlignmentType.LEFT;
const BODY = "333333", GRAY = "8A8A8A", ACC = "C23E1A", KW = "2F6FA8", RED = "D6332B", TAG = "2F6FA8", HL = "FFF176";

// **굵게**  ==형광펜==  ^^파란 글씨^^  {{빨간 글씨}}  @@빨간 글씨+형광펜@@
function runs(text, base = {}) {
  return String(text).split(/(\*\*.+?\*\*|==.+?==|\^\^.+?\^\^|\{\{.+?\}\}|@@.+?@@)/g).filter(Boolean).map((part) => {
    const t = part.slice(2, -2);
    if (part.startsWith("^^")) return new TextRun({ ...base, text: t, bold: true, color: KW });
    if (part.startsWith("**")) return new TextRun({ ...base, text: t, bold: true, color: base.color || "111111" });
    if (part.startsWith("==")) return new TextRun({ ...base, text: t, bold: true, color: "111111", shading: { type: ShadingType.CLEAR, fill: HL, color: "auto" } });
    if (part.startsWith("{{")) return new TextRun({ ...base, text: t, bold: true, color: RED });
    if (part.startsWith("@@")) return new TextRun({ ...base, text: t, bold: true, color: RED, shading: { type: ShadingType.CLEAR, fill: HL, color: "auto" } });
    return new TextRun({ ...base, text: part });
  });
}
// 여러 줄(블로그의 줄바꿈)을 한 문단으로
function P(lines, { size = 22, after = 300, align = C, color, keepNext = false } = {}) {
  const arr = Array.isArray(lines) ? lines : [lines];
  const children = [];
  arr.forEach((l, i) => { if (i) children.push(new TextRun({ break: 1 })); children.push(...runs(l, { size, color })); });
  return new Paragraph({ alignment: align, keepNext, spacing: { after, line: LINE }, children });
}
const spacer = (after = 160) => new Paragraph({ spacing: { after }, children: [] });
// 소제목(주홍 · 다시시작해). 동그라미 숫자는 다시시작해에 없어 나눔스퀘어로
function H(text, { size = 34, before = 560, after = 280 } = {}) {
  const kids = [];
  const m = text.match(/^([①-⑳])\s*/);
  if (m) { kids.push(new TextRun({ text: m[1] + " ", font: FONT, size: size - 6, bold: true, color: ACC })); text = text.slice(m[0].length); }
  kids.push(new TextRun({ text, font: HFONT, size, bold: true, color: ACC }));
  return new Paragraph({ alignment: C, keepNext: true, spacing: { before, after, line: 460 }, children: kids });
}
const small = (text, { color = "666666", bold = true, size = 19, before = 120, after = 200 } = {}) =>
  new Paragraph({ alignment: C, spacing: { before, after }, children: [new TextRun({ text, bold, size, color })] });
const divider = () => new Paragraph({ spacing: { before: 240, after: 420 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "DDDDDD", space: 1 } }, children: [] });

// 그림
function imgSize(buf, type) {
  if (type === "png") return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  for (let i = 2; i < buf.length;) {
    if (buf[i] !== 0xff) { i++; continue; }
    const mk = buf[i + 1];
    if (mk >= 0xc0 && mk <= 0xc3) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return [1, 1];
}
function imageRun(file, alt, width) {
  const type = file.endsWith(".png") ? "png" : "jpg";
  const buf = fs.readFileSync(file);
  const [w, h] = imgSize(buf, type);
  return new ImageRun({ type, data: buf, transformation: { width, height: Math.round((width * h) / w) }, altText: { title: alt, description: alt, name: path.basename(file) } });
}
let imgCount = 0;
function fig(file, alt, { width = 640, after = 320 } = {}) {
  imgCount += 1;
  return new Paragraph({ alignment: C, spacing: { before: 120, after }, children: [imageRun(path.join(IMGDIR, file), alt, width)] });
}
// 대표님이 올린 원본 그림 자리 (참고용 저화질 캡처 + 설명)
const dashed = { style: BorderStyle.DASHED, size: 8, color: "B5B5B5" };
let slotCount = 0;
function slot(ref, label, desc, { dark = false } = {}) {
  slotCount += 1;
  const kids = [
    new Paragraph({ alignment: C, spacing: { before: 40, after: 120 }, children: [imageRun(path.join(REFDIR, ref), label + " (참고용 저화질 캡처)", 230)] }),
    new Paragraph({ alignment: C, spacing: { after: 60 }, children: [new TextRun({ text: `[그림 자리] ${label}`, bold: true, size: 21, color: dark ? "FFFFFF" : "444444" })] }),
    new Paragraph({ alignment: C, spacing: { after: 40, line: 300 }, children: [new TextRun({ text: desc, size: 17, color: dark ? "DDDDDD" : GRAY })] }),
    new Paragraph({ alignment: C, spacing: { line: 280 }, children: [new TextRun({ text: "블로그에 올린 원본 그림 파일로 바꿔 넣을 자리입니다 · 위 작은 그림은 블로그 캡처(참고용)", size: 15, color: dark ? "BBBBBB" : "A0A0A0" })] }),
  ];
  return [new Table({
    alignment: C, width: { size: W, type: WidthType.DXA }, columnWidths: [W],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: W, type: WidthType.DXA }, borders: { top: dashed, bottom: dashed, left: dashed, right: dashed },
      shading: { type: ShadingType.CLEAR, fill: dark ? "2B2B2B" : "F6F6F6", color: "auto" },
      margins: { top: 220, bottom: 220, left: 240, right: 240 }, children: kids,
    })] })],
  }), spacer(260)];
}
// 표
const thin = { style: BorderStyle.SINGLE, size: 4, color: "CFCFCF" };
function tbl(widths, rows, { head = { fill: "F2F2F2", color: "111111" }, size = 19, cell = () => ({}) } = {}) {
  const tw = widths.reduce((a, b) => a + b, 0);
  return [new Table({
    alignment: C, width: { size: tw, type: WidthType.DXA }, columnWidths: widths,
    rows: rows.map((cells, r) => new TableRow({
      cantSplit: true, tableHeader: r === 0,
      children: cells.map((c, i) => {
        const isH = r === 0, st = isH ? {} : cell(r, i) || {};
        return new TableCell({
          width: { size: widths[i], type: WidthType.DXA }, borders: { top: thin, bottom: thin, left: thin, right: thin },
          shading: { type: ShadingType.CLEAR, fill: isH ? head.fill : st.fill || "FFFFFF", color: "auto" },
          margins: { top: 80, bottom: 80, left: 90, right: 90 }, verticalAlign: "center",
          children: String(c).split("\n").map((t) => new Paragraph({
            alignment: st.align || C, keepNext: r < rows.length - 1, spacing: { line: 300 },
            children: runs(t, { size, bold: isH || st.bold, color: isH ? head.color : st.color }),
          })),
        });
      }),
    })),
  }), spacer(300)];
}
// 기사 링크 카드
function linkCard(title, source, url) {
  const box = { style: BorderStyle.SINGLE, size: 4, color: "DADADA" };
  const host = url.replace(/^https?:\/\//, "").split("/")[0];
  return [new Table({
    alignment: C, width: { size: 7800, type: WidthType.DXA }, columnWidths: [7800],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: 7800, type: WidthType.DXA }, borders: { top: box, bottom: box, left: box, right: box },
      shading: { type: ShadingType.CLEAR, fill: "FAFAFA", color: "auto" }, margins: { top: 160, bottom: 160, left: 220, right: 220 },
      children: [
        new Paragraph({ alignment: L, spacing: { after: 70, line: 320 }, children: [new ExternalHyperlink({ link: url, children: [new TextRun({ text: title, bold: true, size: 21, color: "222222" })] })] }),
        new Paragraph({ alignment: L, children: [new ExternalHyperlink({ link: url, children: [new TextRun({ text: `${source} · ${host}`, size: 17, color: GRAY })] })] }),
      ],
    })] })],
  }), spacer(300)];
}


// 문서 만들기: 그림 수를 확인하고, 다시시작해 부분 글꼴을 넣어 저장합니다. 저장 뒤 tools/fix_docx.py 로 글꼴 표시를 보정하세요.
function build({ title, children, out, fontFile, expectImages = null }) {
  if (expectImages != null && imgCount !== expectImages) throw new Error(`그림 ${imgCount}장 (예상 ${expectImages}장)`);
  const fonts = fontFile && fs.existsSync(fontFile) ? [{ name: HAND, data: fs.readFileSync(fontFile), characterSet: CharacterSet.HANGUL }] : [];
  const doc = new Document({
    creator: "쌤태리 부동산 컨설팅", title, fonts,
    styles: { default: { document: { run: { font: FONT, size: 22, color: BODY } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }],
  });
  return Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(out, buf); console.log("wrote", out, (buf.length / 1048576).toFixed(2) + "MB", "| 그림", imgCount, "| 그림 자리", slotCount, "| fonts", fonts.length); });
}
const docx = require("docx");
module.exports = { docx, setDirs, runs, P, H, small, spacer, divider, fig, slot, tbl, linkCard, build, counts: () => ({ imgCount, slotCount }),
  BODYF, HAND, FONT, HFONT, W, LINE, C, L, BODY, GRAY, ACC, KW, RED, TAG, HL };
