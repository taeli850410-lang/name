# DOCX → PDF (리브레오피스). docx 스킬의 soffice 도우미가 있으면 그것을, 없으면 soffice 를 바로 씁니다.
# 사용: python3 -I render_pdf.py <문서.docx> <출력폴더>
import sys, subprocess, shutil
src, outdir = sys.argv[1], sys.argv[2]
args = ["--headless", "--convert-to", "pdf", "--outdir", outdir, src]
try:
    sys.path.insert(0, "/mnt/skills/public/docx/scripts")
    from office.soffice import run_soffice
    r = run_soffice(args, capture_output=True, text=True, timeout=300)
except ImportError:
    exe = shutil.which("soffice") or shutil.which("libreoffice")
    if not exe: sys.exit("soffice(리브레오피스)가 없습니다")
    r = subprocess.run([exe] + args, capture_output=True, text=True, timeout=300)
print(r.stdout[-400:], r.stderr[-400:])
