# 문서에 쓰인 글자만 남긴 부분 글꼴 만들기 (다시시작해 소제목용)
# 사용: python3 -I subset_font.py <원고 스크립트 또는 텍스트 파일> <원본 ttf> <출력 ttf>
import sys, os
from fontTools.ttLib import TTFont
from fontTools import subset
src_txt, font, out = sys.argv[1], sys.argv[2], sys.argv[3]
text = open(src_txt, encoding="utf-8").read()
chars = set(ch for ch in text if ord(ch) >= 32)
chars |= set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:;()[]%~+-=→?!'\"“”‘’ ♪♥★")
f = TTFont(font)
opts = subset.Options(); opts.name_IDs = ["*"]; opts.name_languages = ["*"]; opts.name_legacy = True
opts.notdef_outline = True; opts.layout_features = ["*"]; opts.hinting = False
s = subset.Subsetter(opts); s.populate(text="".join(chars)); s.subset(f); f.save(out)
print("subset glyphs:", len(TTFont(out).getBestCmap()), "| size KB:", os.path.getsize(out) // 1024)
