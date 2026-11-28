# docx-js 글꼴 넣기 보정: odttf 형식 등록 + fontKey 대문자(리브레오피스 호환) + embedTrueTypeFonts. 사용: python3 -I fix_docx.py <문서.docx> [embed|subset|none]
import sys, zipfile, shutil, re
src = sys.argv[1]; flags = sys.argv[2] if len(sys.argv) > 2 else "embed"
tmp = src + ".tmp"
ODTTF = '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>'
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(tmp, "w") as zo:
    for it in zi.infolist():
        d = zi.read(it.filename)
        if it.filename == "[Content_Types].xml":
            s = d.decode("utf-8")
            if 'Extension="odttf"' not in s:
                s = s.replace("<Default ", ODTTF + "<Default ", 1)
            d = s.encode("utf-8")
        if it.filename == "word/fontTable.xml":
            # LibreOffice는 fontKey GUID를 대문자 16진수로만 읽음 (docx-js는 소문자로 씀)
            d = re.sub(r'w:fontKey="(\{[0-9a-fA-F-]+\})"', lambda m: 'w:fontKey="' + m.group(1).upper() + '"', d.decode("utf-8")).encode("utf-8")
        if it.filename == "word/settings.xml" and flags != "none":
            s = d.decode("utf-8")
            add = "<w:embedTrueTypeFonts/>" + ("<w:saveSubsetFonts/>" if flags == "subset" else "")
            if "embedTrueTypeFonts" not in s:
                s = s.replace("<w:displayBackgroundShape/>", "<w:displayBackgroundShape/>" + add, 1)
            d = s.encode("utf-8")
        zo.writestr(it, d, compress_type=zipfile.ZIP_DEFLATED)
shutil.move(tmp, src)
print("patched", src, flags)
