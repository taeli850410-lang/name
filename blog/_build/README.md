# 티스토리 원고 만들기

원고 한 편은 `content_<구역>.js` 파일 하나입니다. 같은 원고로 검토용 docx와 티스토리 HTML(붙여넣기 코드 + 미리보기)을 만듭니다.

```bash
cd blog/_build
node render_html.js content_macheon2.js ../macheon2-tistory /tmp
node render_docx.js content_macheon2.js ../macheon2-tistory
python3 -I strip_hlcs.py ../macheon2-tistory/macheon2_tistory_draft.docx
NODE_PATH=$(npm root -g) node shot.js "$PWD/../macheon2-tistory/macheon2_tistory_post.html" /tmp   # 화면 확인(선택)
```

- 본문 표기: `**굵게**`, `==형광펜==`, `{{채울 칸}}`, `!!빨간 굵은 글씨!!`
- 사진 박스에 `image: { file: 'assets/...jpg', w, h, label, dw }`를 주면 docx에는 실제 이미지가 들어가고, HTML 박스에는 어떤 이미지를 넣을지 적힙니다.
- 연락처가 들어간 이미지(상담 배너 등)는 `assets/`에 넣지 않습니다.
- 인포그래픽 만들기(이촌 글 예): Pretendard 폰트를 받은 뒤 `FONT_DIR=<woff2 폴더> NODE_PATH=$(npm root -g) node make_images_ichon.js ../ichon-beron-tistory/images` — 가로 1080px PNG가 나옵니다. 원고에서는 `image: { ..., made: true }`로 넣습니다.
  폰트 받기: `npm pack pretendard@1.3.9 && tar xzf pretendard-1.3.9.tgz` → `package/dist/web/static/woff2`
- 재개발 vs 도심복합 글 이미지(기본 긴 변 7,680px, `WIDTH=1080`이면 가로 1080px): `FONT_DIR=<woff2 폴더> COVER_PHOTO=<표지 사진> NODE_PATH=$(npm root -g) node make_images_vs_8k.js ../redev-vs-dosim-tistory/images` — 표지 사진 원본은 `../redev-vs-dosim-tistory/images/src/`(AI 생성, 2,048px)에 있고, 8K로 키워서 넘깁니다.
- 마천2 '멈췄던 시계' 글 인포그래픽(초록 톤, 가로 1080px): `FONT_DIR=<woff2 폴더> NODE_PATH=$(npm root -g) node make_images_macheon2_clock.js ../macheon2-clock-tistory/images`
- 마천2 '멈췄던 시계' 12월판 이미지(8K): `FONT_DIR=<woff2> COVER_PHOTO=... CONCEPT_PHOTO=... NEW_PHOTO=... NODE_PATH=$(npm root -g) node make_images_macheon2_v3.js ../macheon2-clock-tistory/images8k` — 실사 원본(AI 4K)은 `../macheon2-clock-tistory/images/src/`, 8K로 키운 뒤 넘깁니다. `WIDTH=1080`이면 docx용 1080px 판. 8K판 docx는 `M2_IMGDIR=images8k node render_docx.js content_macheon2_clock.js ../macheon2-clock-tistory`.
