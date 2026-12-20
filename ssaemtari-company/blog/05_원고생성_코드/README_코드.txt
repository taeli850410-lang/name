[Claude용 안내] 쌤태리 블로그 원고 Word 생성 코드

- 실행 환경: Node.js + npm 패키지 docx (docx-js). A4, 여백 2cm, 맑은 고딕.
  이 폴더에서 처음 한 번 npm install (package.json에 docx 9.7.1 고정).
- blog_kit.js: 공통 블록 모음. require("./blog_kit.js") 후 children 배열만 작성하고 buildDoc(children, 제목, 출력경로)로 저장한다.
  · 문장 마크업: **굵게**, ==노란 형광==, ^^파란 굵은 키워드^^
  · 블록: legend() 표시 기준 / thumb() 썸네일 카드 문구 / title() 제목 / date("YYYY.MM.DD") 날짜 줄 /
          p() 문단 / quote([두 줄], 설명) 가운데 인용구 / h2() 소제목 / table(열너비[], 행[], {emphasizeLast, alignLeft, keep}) — keep: true 면 짧은 표가 페이지 사이에서 갈리지 않음 /
          tip() 중개사 한 줄 / box() 요약 박스 / info(n, 제목, [내용], 하단배너, 캡션) 인포그래픽 문구 /
          photo(n, 무엇, 캡션) 사진 자리 / video() 영상 / linkcard() 이전 글 링크 / exp() 직접 경험 자리 /
          contact(구역, 서비스, 문구) 상담 안내 카드 / hashtags([태그]) 해시태그 / authorPage() 작성자 참고용 페이지 시작 /
          num(문장, "checks", instance) 번호 목록 (두 번째 목록부터 instance 2, 3 …을 주면 1번부터 다시 셈) / bullet() / link(제목, URL) / note() 작은 회색 글
  · 표 열 너비 합계는 9638(DXA)이어야 한다. 셀 안 줄바꿈은 "\n".
- 원고_템플릿.js: 새 원고의 13블록 뼈대. 원고_<구역명>_<유형>.js 로 복사해 [[ ]] 자리를 채운다.
- 글감1(급매물, ../06_글감1_매물분석형/): 13블록과 다른 두 번째 원고 형식. 대표님 네이버 게시본 구조.
  · 글감1_틀.js: 공용 빌더. build({ title, checked, imgDir, cover, intro, announce, quote, sections[4], contact, disclaimer(선택), hashtags }, 출력경로)
    섹션 body 항목은 "문장" / { list: [...] } / { box: "한눈에 보기", lines: [...] } / { img, cap, w }. 섹션 제목은 "1. "~"4. "로 시작해야 한다. 없는 이미지는 [이미지 카드 자리] 상자로 나온다.
    강조 모양을 setMarks() 로 바꿔 ^^키워드^^ = 검은 굵은 글씨, ==형광== = 옅은 하늘색 배경(E0F2FE).
  · 원고_글감1_템플릿.js: 빈 틀. 원고_<지역>_<단지>.js 로 복사해 [[ ]] 를 채운다. 이미지 파일 이름 01~08 은 기획서 6번.
  · 원고_양재동_미영아파트.js: 표본(데이터만 있음). 04_완성원고/양재동_미영아파트_블로그원고_v7_게시본.docx 와 같은 결과. 이전 구조의 v6 데이터는 git d76925e.
  · make_글감1_기획서.js: ../06_글감1_매물분석형/글감1_기획서.docx 생성 (npm run docs 에 포함)
- make_SEO_프롬프트.js: ../03_프롬프트/4_블로그_SEO_프롬프트.docx 생성 (npm run docs 에 포함)
- blog_kit.js 의 setMarks({ keyword, mark }) 로 원고마다 ^^ ^^ · == == 모양을 바꿀 수 있다 (기본은 파란 굵은 글씨 · 노란 형광).
  quote(줄[], 설명, { color, italics }) 로 인용구 색 · 기울임을 바꿀 수 있다.
- make_guide.js: 02_작성기준_및_샘플.docx 생성 (실행: node make_guide.js 출력.docx)
- make_plan.js: 01_기획서.docx 생성 / make_readme.js: 00_먼저_읽어주세요.docx 생성
  · 세 문서를 한 번에 다시 만들기: npm run docs
- 예시_신용산북측1구역_v2.js: 실제 원고 전체 예시(작성자 참고용 페이지 포함). 이 파일은 blog_kit 이전 방식이라 블록 함수가 파일 안에 들어 있다.
- 만든 뒤에는 LibreOffice로 PDF 변환 → 이미지로 렌더링해 표 · 박스가 페이지 사이에서 깨지지 않는지 확인한다.
- 게시 전 점검: python3 ../../tools/check_blog_post.py 원고.docx (자리표시 · 날짜 줄 · 쓰지 않는 말 · 형광펜 · 해시태그 · 13블록)
  · 글감1 원고는 '최종확인' 줄로 자동 인식해 글감1 기준(■ 1~4 차례 · 한눈에 보기 · 문의 한 줄 · 분담금/총투자금 문장 · 색 · 본문 글자 수)으로 본다. --format 글감1 로 지정할 수도 있다.
