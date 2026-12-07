/* =====================================================================
   쌤태리 플랫폼 — 매물 유형 · 매물 입력칸 · 제작 상품 · AI 도구 · 유용한 사이트
   ※ 가격 · 숫자 · 무료/유료 기준은 화면 뼈대용 예시다. 실제 서비스 전에 여기서 바꾼다.
   ※ 여기 값만 고치면 홈 · 매물 등록 · 마케팅 · 상세 · 장바구니가 함께 바뀐다.
   ===================================================================== */
(function () {
  "use strict";
  var IMG = "/assets/img/p/";
  /* 그림 버전 표 — tools/platform/assetver.py 가 빌드 때 채운다(캐시 때문에 옛 그림이 보이지 않게) */
  var IMGV = /*IMGV*/{"ai-quiz":"d2c66028","ai-sites":"e0c79167","campus-ai":"8bb19974","case-auctionlab":"5a7cd58f","case-greenland":"3d0fb0f4","case-hanul":"1d117969","case-primetower":"a83079b5","case-riverview":"2d3494a6","case-seoulestate":"44dfa625","case-stayone":"0a11590e","case-urbanrenew":"e8925f2e","cat-apartment":"2c16ceaf","cat-auction":"7d567684","cat-building":"dfbb0618","cat-factory":"899562a7","cat-house":"79d52ada","cat-land":"3ca19228","cat-officetel":"f4fcb14d","cat-redevelop":"971e09ac","cat-store":"00db6925","cat-villa":"95552076","cta-city":"ebdb3321","hero-platform":"65b7c35b","mk-ads":"e3b646e0","mk-blog":"45e678d0","mk-cardnews":"f12616af","mk-shorts":"3aaacde9","pillar-ai":"6759a496","pillar-listing":"ebbb7bcc","pillar-marketing":"a62b638b","svc-ai":"7f69d3bc","svc-campus":"986ceb87","svc-listing":"6a151b79","svc-marketing":"912a2df4","tool-commercial":"2ee54a3a","tool-price":"2a91e2d0","tool-writer":"48b01e2f"}/*/IMGV*/;
  var v = function (n) { return IMGV[n] ? "?v=" + IMGV[n] : ""; };

  /* ---------- 1. 매물 유형 ---------- */
  var categories = [
    { id: "apt", name: "아파트", img: IMG + "cat-apartment.webp?v=2c16ceaf", desc: "매매 · 전세 · 월세 · 분양권", group: "home" },
    { id: "villa", name: "빌라 · 다세대", img: IMG + "cat-villa.webp?v=95552076", desc: "다세대 · 연립 · 도시형", group: "home" },
    { id: "officetel", name: "오피스텔", img: IMG + "cat-officetel.webp?v=f4fcb14d", desc: "주거용 · 업무용", group: "home" },
    { id: "house", name: "단독 · 다가구", img: IMG + "cat-house.webp?v=79d52ada", desc: "단독 · 다가구 · 상가주택", group: "home" },
    { id: "store", name: "상가", img: IMG + "cat-store.webp?v=00db6925", desc: "1층 상가 · 근린생활시설", group: "biz" },
    { id: "building", name: "빌딩 · 사옥", img: IMG + "cat-building.webp?v=dfbb0618", desc: "꼬마빌딩 · 사옥 · 통건물", group: "biz" },
    { id: "factory", name: "공장 · 창고", img: IMG + "cat-factory.webp?v=899562a7", desc: "공장 · 창고 · 물류", group: "biz" },
    { id: "land", name: "토지", img: IMG + "cat-land.webp?v=3ca19228", desc: "대지 · 전 · 답 · 임야", group: "land" },
    { id: "redev", name: "재개발 · 재건축", img: IMG + "cat-redevelop.webp?v=971e09ac", desc: "입주권 · 구역 내 주택", group: "land" },
    { id: "auction", name: "경매 · 공매", img: IMG + "cat-auction.webp?v=7d567684", desc: "법원 경매 · 온비드", group: "land" }
  ];

  /* ---------- 2. 매물 입력칸 (유형별) ----------
     조사 근거
     · 공인중개사법 시행령 제17조의2 · 「중개대상물의 표시 · 광고 명시사항 세부기준」(국토교통부 고시)
       — 소재지 · 면적 · 가격 · 중개대상물 종류 · 거래 형태 · 총 층수 · 사용승인일 · 방향 · 방 / 욕실 수 · 입주 가능일 · 주차 대수 · 관리비
     · 사장님 아파트 예시(물건 등록 창) — 명칭 · 주소 검색 · 주소 · 필지 / 건축물대장 조회 · 동 / 호 · 소재층 / 전체층 · 면적 ㎡ = 평 · 주차 · 계약 방식
     · 사장님 매물 정리 프롬프트 — 공급 / 전용 면적, 해당층(저 · 중 · 고 그대로), 방향, 토지 지목(답 · 전 · 대 · 임야), 공장 · 창고 대지 / 연면적
     · 1평 = 3.3058㎡ (프롬프트 기준)
     k: text · num · area(㎡ ↔ 평) · floor(해당층 / 전체층) · dongho · sel · seg · chips · memo · note · lookup · yield
     main: true 인 넓이는 접수 요약(area)으로 함께 보낸다. */
  var DIRS = ["남", "남동", "남서", "동", "서", "북", "북동", "북서"];
  var ZONES = ["모름", "제1종전용주거", "제2종전용주거", "제1종일반주거", "제2종일반주거", "제3종일반주거", "준주거", "중심상업", "일반상업", "근린상업", "유통상업", "전용공업", "일반공업", "준공업", "보전녹지", "생산녹지", "자연녹지", "보전관리", "생산관리", "계획관리", "농림", "자연환경보전"];
  var room = { k: "num2", id: "rooms", label: "방 / 욕실", a: ["방", "개"], b: ["욕실", "개"] };
  var dir = { k: "sel", id: "dir", label: "방향", opts: ["선택 안 함"].concat(DIRS.map(function (d) { return d + "향"; })), help: "거실(주된 출입구) 기준" };
  var park = { k: "num", id: "park", label: "주차", unit: "대", ph: "예: 1.2", sub: "세대당" };
  var fee = { k: "num", id: "fee", label: "관리비", unit: "만 원 / 월", ph: "예: 18" };
  var used = { k: "num", id: "used", label: "사용승인 연도", unit: "년", ph: "예: 2015", help: "건축물대장 조회로 채울 수 있습니다" };
  var zone = { k: "sel", id: "zone", label: "용도지역", opts: ZONES, help: "토지이음에서 확인 · 필지 조회로 채울 수 있습니다" };
  var forms = {
    apt: {
      lookup: ["parcel", "bldg"], name: { label: "단지명", ph: "예: 래미안 장위포레카운티" }, dongho: true,
      deals: ["매매", "전세", "월세", "분양권 · 입주권"],
      sections: [{ h: "면적 · 층", f: [
        { k: "area", id: "supply", label: "공급면적", sub: "계약서 · 광고의 '평형'" }, { k: "area", id: "excl", label: "전용면적", req: true, main: true },
        { k: "floor" }, dir, room, park, fee, used ] }]
    },
    villa: {
      lookup: ["parcel", "bldg"], name: { label: "건물명", ph: "예: 장위동 OO빌라" }, dongho: true,
      deals: ["매매", "전세", "월세"],
      sections: [{ h: "면적 · 층", f: [
        { k: "area", id: "excl", label: "전용면적", req: true, main: true }, { k: "area", id: "share", label: "대지지분", sub: "재개발 · 시세 판단에 중요" },
        { k: "floor" }, { k: "seg", id: "ev", label: "엘리베이터", opts: ["없음", "있음"] }, dir, room, park, fee, used ] }]
    },
    officetel: {
      lookup: ["parcel", "bldg"], name: { label: "건물명", ph: "예: 마곡 OO오피스텔" }, dongho: true,
      deals: ["매매", "전세", "월세"],
      sections: [{ h: "면적 · 구조", f: [
        { k: "area", id: "supply", label: "계약면적" }, { k: "area", id: "excl", label: "전용면적", req: true, main: true },
        { k: "floor" }, { k: "seg", id: "use", label: "용도", opts: ["주거용", "업무용"] }, { k: "seg", id: "layout", label: "구조", opts: ["원룸", "1.5룸", "투룸", "복층"] },
        dir, park, fee, { k: "chips", id: "opt", label: "옵션", opts: ["에어컨", "냉장고", "세탁기", "인덕션", "붙박이장", "침대", "책상"] }, used ] }]
    },
    house: {
      lookup: ["parcel", "bldg"], name: { label: "명칭", ph: "예: 장위동 단독주택", req: false },
      deals: ["매매", "전세", "월세"],
      sections: [{ h: "땅 · 건물", f: [
        { k: "seg", id: "kind", label: "종류", opts: ["단독", "다가구", "상가주택"] },
        { k: "area", id: "land", label: "대지면적", req: true, main: true }, { k: "area", id: "gfa", label: "연면적" },
        { k: "num2", id: "levels", label: "규모", a: ["지상", "층"], b: ["지하", "층"] }, room, park, zone, used ] }]
    },
    store: {
      lookup: ["parcel", "bldg"], name: { label: "건물명", ph: "예: 망원동 OO빌딩" }, dongho: true, dongOptional: true,
      deals: ["월세", "매매", "전세"], key: true,
      sections: [{ h: "면적 · 영업", f: [
        { k: "area", id: "supply", label: "계약면적" }, { k: "area", id: "excl", label: "전용면적", req: true, main: true },
        { k: "floor" }, { k: "sel", id: "bu", label: "건축물 용도", opts: ["선택 안 함", "제1종 근린생활시설", "제2종 근린생활시설", "판매시설", "업무시설", "기타"] },
        { k: "seg", id: "state", label: "현재", opts: ["공실", "영업 중", "임대 중"] },
        { k: "text", id: "biz", label: "현재 · 추천 업종", ph: "예: 카페(현재) / 베이커리 · 학원 추천" },
        { k: "seg", id: "wc", label: "화장실", opts: ["내부 전용", "외부 공용", "없음"] }, park, fee, used ] }]
    },
    building: {
      lookup: ["parcel", "bldg"], name: { label: "건물명", ph: "예: 성수동 OO빌딩" },
      deals: ["매매", "월세"],
      sections: [{ h: "땅 · 건물", f: [
        { k: "area", id: "land", label: "대지면적", req: true }, { k: "area", id: "gfa", label: "연면적", req: true, main: true },
        { k: "num2", id: "levels", label: "규모", a: ["지상", "층"], b: ["지하", "층"] }, { k: "num", id: "evn", label: "엘리베이터", unit: "대" },
        { k: "num", id: "park", label: "주차", unit: "대" }, zone, used ] },
        { h: "임대 현황 (매매 시)", f: [
        { k: "num", id: "rdep", label: "보증금 합계", unit: "만 원" }, { k: "num", id: "rmon", label: "월 임대료 합계", unit: "만 원" },
        { k: "seg", id: "vac", label: "공실", opts: ["없음", "일부", "통 공실"] }, { k: "yield" } ] }]
    },
    factory: {
      lookup: ["parcel", "bldg"], name: { label: "명칭", ph: "예: 김포 OO산업 공장", req: false },
      deals: ["매매", "월세"],
      sections: [{ h: "땅 · 건물 · 설비", f: [
        { k: "seg", id: "kind", label: "종류", opts: ["공장", "창고", "물류센터", "제조 + 창고"] },
        { k: "area", id: "land", label: "대지면적", req: true }, { k: "area", id: "gfa", label: "연면적", req: true, main: true },
        { k: "num", id: "levels", label: "층수", unit: "층" }, { k: "num", id: "height", label: "층고", unit: "m", ph: "예: 8" },
        { k: "num", id: "power", label: "전력", unit: "kW" }, { k: "seg", id: "hoist", label: "호이스트", opts: ["없음", "있음"] },
        { k: "seg", id: "truck", label: "대형차 진입", opts: ["가능", "어려움", "모름"] }, zone, used ] }]
    },
    land: {
      lookup: ["parcel"], name: { label: "명칭", ph: "예: 양평 계획관리 대지", req: false },
      deals: ["매매", "임대"],
      sections: [{ h: "땅", f: [
        { k: "sel", id: "jimok", label: "지목", req: true, opts: ["", "대", "전", "답", "과수원", "임야", "잡종지", "공장용지", "창고용지", "목장용지", "기타"] },
        { k: "area", id: "land", label: "면적", req: true, main: true }, zone,
        { k: "seg", id: "road", label: "도로", opts: ["접함", "맹지", "사도(개인 도로)", "모름"] }, { k: "num", id: "roadw", label: "도로 폭", unit: "m" },
        { k: "seg", id: "shape", label: "모양", opts: ["반듯함", "길쭉함", "삼각 · 부정형"] },
        { k: "seg", id: "now", label: "지금 쓰임", opts: ["빈 땅", "경작 중", "건물 있음", "주차장"] },
        { k: "note", id: "farm", when: { jimok: ["전", "답", "과수원"] }, text: "전 · 답 · 과수원은 사는 사람이 '농지취득자격증명'을 받아야 할 수 있습니다(농지법 제8조). 접수하시면 담당자가 함께 확인합니다." } ] }]
    },
    redev: {
      lookup: ["parcel", "bldg"], name: { label: "구역명", ph: "예: 장위14구역 · 신림1구역", req: true },
      deals: ["매매"],
      sections: [{ h: "구역 · 권리", f: [
        { k: "sel", id: "stage", label: "사업 단계", req: true, opts: ["", "정비구역 지정 전", "정비구역 지정", "추진위원회 승인", "조합설립인가", "사업시행인가", "관리처분인가", "이주 · 철거", "착공", "모름"] },
        { k: "seg", id: "kind", label: "물건", opts: ["단독", "다세대 · 빌라", "아파트", "상가", "토지", "무허가 건물"] },
        { k: "area", id: "share", label: "대지지분", req: true, main: true }, { k: "area", id: "bldg", label: "건물 면적" },
        { k: "num", id: "appr", label: "종전 감정평가액", unit: "만 원", help: "감정평가 전이면 비워 두세요" },
        { k: "num", id: "ratio", label: "추정 비례율", unit: "%" },
        { k: "seg", id: "ticket", label: "입주권", opts: ["나옴", "확인 필요", "현금청산 대상"] },
        { k: "text", id: "want", label: "분양 신청 평형", ph: "예: 84㎡ 신청" } ] }]
    },
    auction: {
      lookup: ["parcel"], name: { label: "사건번호", ph: "예: 2025타경12345", req: true },
      deals: ["입찰 대행 · 상담", "낙찰 물건 매도", "권리분석만"], noPrice: true,
      sections: [{ h: "물건 · 일정", f: [
        { k: "seg", id: "src", label: "구분", opts: ["법원 경매", "공매(온비드)"] }, { k: "text", id: "court", label: "관할 법원 · 기관", ph: "예: 서울북부지방법원" },
        { k: "sel", id: "item", label: "물건 종류", opts: ["아파트", "빌라 · 다세대", "오피스텔", "단독 · 다가구", "상가", "토지", "공장 · 창고", "기타"] },
        { k: "num", id: "appr", label: "감정가", unit: "만 원", req: true }, { k: "num", id: "min", label: "최저가", unit: "만 원", main2: true },
        { k: "num", id: "fails", label: "유찰 횟수", unit: "회" }, { k: "text", id: "date", label: "매각기일", ph: "예: 2027-01-15" },
        { k: "area", id: "excl", label: "전용 · 대지 면적", main: true },
        { k: "memo", id: "rights", label: "권리 메모", ph: "선순위 임차인, 유치권 신고, 법정지상권 등 아는 것만 적어 주세요." } ] }]
    }
  };
  /* 특징 고르기 — 사장님 블로그 프롬프트의 키워드 목록 */
  var keywords = {
    common: ["역세권", "학세권", "초품아", "신축", "리모델링", "올수리", "남향", "채광 좋은", "급매", "실입주 가능", "생활 인프라", "교통 편리", "전망 좋은"],
    home: ["대단지", "브랜드 아파트", "관리비 저렴", "층간소음 적음", "지하주차 완비", "커뮤니티 시설", "반려동물 가능", "대출 가능"],
    biz: ["유동인구 풍부", "핵심 상권", "1인 가구 밀집", "직장인 밀집", "코너", "대로변", "전용 출입구", "층고 높은", "배달 특화", "임대 중", "공실 없음"],
    land: ["개발 호재", "도로 접함", "건축허가 가능", "형질변경 가능", "산업단지 인근", "농막 가능", "주말농장 가능", "투자 유망"]
  };

  /* ---------- 3. 홈페이지 · 마케팅 제작 상품 (가격: 원) ----------
     free: 무료 제작 기준(없으면 null = 유료 전용) · paid: 유료 제작 기준 — 예시 기준, 확정 후 바꾼다.
     how: 상세 설명 카드 — 사장님 프롬프트(블로그 · 뉴스 쇼츠 · 카드뉴스)에서 가져온 제작 원칙 */
  var products = [
    {
      id: "homepage", name: "부동산 홈페이지 제작", short: "홈페이지 제작", sub: "중개사무소 · 분양 · 컨설팅 맞춤형", icon: "web",
      img: IMG + "pillar-marketing.webp?v=a62b638b", gallery: ["pillar-marketing", "mk-blog", "mk-ads"],
      price: 1500000, list: 2000000, badge: "오픈 할인", days: "14일", rating: 4.9, reviews: 128, best: true,
      options: [
        { id: "basic", name: "베이직 · 5페이지", add: 0 },
        { id: "standard", name: "스탠다드 · 10페이지 + 매물 게시판", add: 700000 },
        { id: "premium", name: "프리미엄 · 매물 DB + AI 상담봇", add: 1800000 }
      ],
      free: null,
      paid: ["모든 홈페이지는 유료로 제작합니다", "반응형(휴대폰 · PC) 디자인 · 매물 등록 관리자 화면", "네이버 · 구글 검색 등록", "1년 무료 호스팅 · 도메인 연결"],
      points: ["반응형(휴대폰 · PC) 디자인", "매물 등록 관리자 화면", "네이버 · 구글 검색 등록", "1년 무료 호스팅 · 도메인 연결"],
      how: [["web", "부동산 전용 구성", "매물 게시판 · 지역 정보 · 상담 신청까지 중개 업무 흐름에 맞춘 화면."], ["fact_check", "AI 초안 + 전문가 감수", "AI로 빠르게 초안을 만들고, 부동산 전문 에디터가 문구와 법적 표현을 다듬습니다."], ["query_stats", "성과가 보이는 리포트", "문의 · 방문 · 노출 숫자를 마이페이지에서 매달 확인합니다."]]
    },
    {
      /* 부동산 마케팅 — 영상 · 카드뉴스 · 블로그를 따로 팔지 않고 대행 하나로 묶음. 가격은 상담 후 견적(consult) */
      id: "marketing", name: "부동산 마케팅", short: "부동산 마케팅", sub: "영상 · 카드뉴스 · 블로그를 한 번에 맡기는 마케팅 대행", icon: "campaign",
      img: IMG + "mk-ads.webp?v=e3b646e0", gallery: ["mk-ads", "mk-shorts", "mk-cardnews", "mk-blog"],
      consult: true, price: 0, list: 0, days: "상담 후 결정", rating: 4.8, reviews: 201,
      options: [{ id: "consult", name: "상담 후 견적", add: 0 }],
      free: null, paid: [],
      services: [
        { id: "video", icon: "movie", img: "mk-shorts", name: "부동산 영상", sub: "매물 숏폼 · 뉴스 쇼츠 · 현장 촬영",
          items: ["사진 10장으로 만드는 매물 숏폼", "뉴스 기사로 만드는 2분 쇼츠 — 대본부터 편집까지", "현장 촬영 · 짐벌 · 드론(지역별)", "쇼츠 · 릴스 · 틱톡 규격 · 썸네일 2종"] },
        { id: "cardnews", icon: "view_carousel", img: "mk-cardnews", name: "카드뉴스", sub: "매물 소개 · 뉴스 요약 · 지역 정보",
          items: ["표지 → 핵심 5장 → 정보 → 연락처 8장 구성", "뉴스 요약은 핵심 5문장 · 문장마다 30자 이내", "사무소 색 · 로고를 넣은 맞춤 디자인", "인스타그램 · 블로그 · 카카오 채널 규격"] },
        { id: "blog", icon: "article", img: "mk-blog", name: "블로그", sub: "매물 소개 · 뉴스 활용 · 정보성 포스팅",
          items: ["네이버 '좋은 문서' 기준 구조 · 요약표", "지역 키워드 조사 · 사진 배치 · 지도 연결", "AI 초안 + 부동산 전문가 감수", "월간 노출 리포트"] }
      ],
      points: ["사무소에 맞춘 월간 콘텐츠 계획", "영상 · 카드뉴스 · 블로그를 같은 메시지로", "AI 초안 + 부동산 전문가 감수", "문의 · 노출 월간 리포트"],
      how: [["movie", "영상 — 뉴스로 만드는 2분 쇼츠", "기사 링크와 주제를 받아 대본(텍스트)을 먼저 만들고, 확인 후 편집 · 자막 · AI 음성을 입힙니다. 매물 숏폼은 사진 10장이면 1편."], ["view_carousel", "카드뉴스 — 핵심 5문장", "기사를 분석해 이해하기 쉬운 핵심 5문장으로 줄이고, 한 장에 한 가지만 담습니다. 뉴스는 출처를 밝힙니다."], ["article", "블로그 — 네이버 좋은 문서 기준", "제목은 '지역 + 매물 특징 + 수요층', 본문은 요약표 → 위치 ▶ 교통 ▶ 학군 ▶ 생활 편의 ▶ 전망. 확인된 정보만 씁니다."]]
    }
  ];

  /* ---------- 4. 편리한 AI 도구 ----------
     plan: free(누구나) · member(로그인 회원) / uses: 하루 사용 횟수 */
  var tools = [
    {
      id: "redev-feasibility", group: "analysis", name: "재개발 사업성 분석", img: "/assets/img/svc-feasibility.webp?v=14ba6c55",
      desc: "구역 · 감정평가액 · 비례율로 권리가액과 예상 분담금을 계산합니다.", plan: "free", uses: 3, badge: "인기",
      fields: [
        { id: "appraisal", label: "종전 감정평가액", unit: "만 원", value: 32000 },
        { id: "ratio", label: "추정 비례율", unit: "%", value: 100 },
        { id: "sale", label: "조합원 분양가(희망 평형)", unit: "만 원", value: 68000 }
      ],
      calc: "feasibility"
    },
    {
      id: "contribution", group: "analysis", name: "대지지분 · 분담금 계산기", img: "/assets/img/svc-zone.webp?v=9203798e",
      desc: "대지지분과 ㎡당 공시지가로 대략의 권리가액 범위를 봅니다.", plan: "free", uses: 5,
      fields: [
        { id: "share", label: "대지지분", unit: "㎡", value: 33 },
        { id: "price", label: "㎡당 공시지가", unit: "만 원", value: 620 },
        { id: "factor", label: "감정 반영률(가정)", unit: "%", value: 140 }
      ],
      calc: "contribution"
    },
    {
      id: "rights", group: "analysis", name: "권리분석 체크", img: "/assets/img/svc-rights.webp?v=e25bd2cb",
      desc: "등기부 항목을 넣으면 말소기준 · 인수 권리 확인 목록을 만들어 줍니다.", plan: "member", uses: 3, badge: "회원",
      fields: [
        { id: "mortgage", label: "근저당 설정액", unit: "만 원", value: 24000 },
        { id: "deposit", label: "선순위 임차보증금", unit: "만 원", value: 8000 },
        { id: "bid", label: "예상 낙찰가", unit: "만 원", value: 41000 }
      ],
      calc: "rights"
    },
    {
      id: "auction", group: "analysis", name: "경매 물건 분석", img: IMG + "cat-auction.webp?v=7d567684",
      desc: "감정가 · 최저가 · 유찰 횟수로 입찰가 구간과 확인할 점을 정리합니다.", plan: "member", uses: 3, badge: "회원",
      fields: [
        { id: "appraisal", label: "감정가", unit: "만 원", value: 52000 },
        { id: "fails", label: "유찰 횟수", unit: "회", value: 2 },
        { id: "rate", label: "회당 저감률", unit: "%", value: 20 }
      ],
      calc: "auction"
    },
    {
      id: "land-law", group: "analysis", name: "토지 · 농지 규제 체크", img: IMG + "cat-land.webp?v=3ca19228",
      desc: "지목 · 용도지역 · 하려는 일을 넣으면 확인할 법령과 질문 목록을 정리합니다.", plan: "member", uses: 3, badge: "NEW",
      fields: [
        { id: "jimok", label: "지목", unit: "", value: "답", type: "text" },
        { id: "zone", label: "용도지역", unit: "", value: "계획관리지역", type: "text" },
        { id: "plan", label: "하려는 일", unit: "", value: "농막 설치 후 주말농장", type: "text" }
      ],
      calc: "law"
    },
    {
      id: "price-ai", group: "data", name: "시세 · 실거래 AI", img: IMG + "tool-price.webp?v=2a91e2d0",
      desc: "국토부 실거래 · 호가 흐름을 모아 단지별 시세 범위를 보여 줍니다.", plan: "free", uses: 10, badge: "빅데이터",
      fields: [
        { id: "area", label: "전용면적", unit: "㎡", value: 84 },
        { id: "base", label: "최근 실거래가", unit: "만 원", value: 98000 },
        { id: "floor", label: "층", unit: "층", value: 12 }
      ],
      calc: "price"
    },
    {
      id: "commercial", group: "data", name: "상권 분석", img: IMG + "tool-commercial.webp?v=2ee54a3a",
      desc: "유동인구 · 업종 수 · 임대료로 상가 입지 점수를 냅니다.", plan: "member", uses: 3, badge: "회원",
      fields: [
        { id: "flow", label: "하루 유동인구", unit: "명", value: 18000 },
        { id: "same", label: "반경 300m 동종 업종", unit: "곳", value: 7 },
        { id: "rent", label: "월 임대료", unit: "만 원", value: 350 }
      ],
      calc: "commercial"
    },
    {
      id: "zone-map", group: "data", name: "정비구역 지도", img: "/assets/img/svc-zone.webp?v=9203798e",
      desc: "서울 재개발 · 재건축 구역의 단계와 경계를 지도에서 봅니다.", plan: "free", uses: 20,
      fields: [{ id: "gu", label: "자치구", unit: "", value: "성북구", type: "text" }],
      calc: "zone"
    },
    {
      id: "listing-table", group: "create", name: "매물 글 표 정리", img: IMG + "tool-price.webp?v=2a91e2d0",
      desc: "광고 문구를 붙여 넣으면 가격 · 면적(㎡ · 평) · 층 · 방향을 1매물 1줄 표로 정리합니다.", plan: "free", uses: 10, badge: "NEW",
      fields: [{ id: "text", label: "매물 글", unit: "", type: "textarea", value: "래미안 장위포레카운티 101동 매매 11억 2,000 112A/84m² 9/25층 남향 올수리 역 5분\n꿈의숲아이파크 204동 전세 6억 5,000 82B/59m² 고/20층 남동향 즉시 입주" }],
      calc: "table"
    },
    {
      id: "listing-writer", group: "create", name: "매물 소개 · 블로그 글 AI", img: IMG + "tool-writer.webp?v=48b01e2f",
      desc: "지역 · 매물 · 특징 · 수요층만 넣으면 블로그 제목과 본문 뼈대를 네이버 좋은 문서 기준으로 만듭니다.", plan: "free", uses: 5,
      fields: [
        { id: "region", label: "지역", unit: "", value: "성북구 장위동", type: "text" },
        { id: "title", label: "매물", unit: "", value: "래미안 84㎡ 매매", type: "text" },
        { id: "point", label: "특징(쉼표로)", unit: "", value: "남향, 역세권, 올수리", type: "text" },
        { id: "who", label: "추천 수요층", unit: "", value: "신혼부부", type: "text" }
      ],
      calc: "writer"
    },
    {
      id: "news-content", group: "create", name: "뉴스 → 쇼츠 · 카드뉴스 문구", img: IMG + "mk-shorts.webp?v=3aaacde9",
      desc: "기사 제목과 주요 내용으로 카드뉴스 핵심 5문장과 2분 쇼츠 대본 뼈대를 만듭니다.", plan: "member", uses: 5, badge: "회원",
      fields: [
        { id: "topic", label: "기사 제목", unit: "", value: "서울 정비사업 인허가 기간 단축", type: "text" },
        { id: "body", label: "주요 내용", unit: "", type: "textarea", value: "정비구역 지정부터 착공까지 걸리는 기간을 줄이기 위해 절차를 함께 진행한다." }
      ],
      calc: "news"
    },
    {
      id: "site-builder", group: "create", name: "AI 홈페이지 초안", img: IMG + "pillar-marketing.webp?v=a62b638b",
      desc: "사무소 이름과 지역만 넣으면 홈페이지 첫 화면 · 메뉴 초안을 바로 만듭니다.", plan: "member", uses: 1, badge: "베타",
      fields: [
        { id: "office", label: "사무소 이름", unit: "", value: "쌤태리공인중개사", type: "text" },
        { id: "region", label: "주력 지역", unit: "", value: "성북구 장위동", type: "text" }
      ],
      calc: "site"
    }
  ];
  var toolGroups = [
    { id: "all", name: "전체" }, { id: "analysis", name: "분석 · 계산" }, { id: "data", name: "빅데이터" }, { id: "create", name: "글 · 콘텐츠" }
  ];

  /* ---------- 5. 재개발 퀴즈 (2027년 1월 출시 · 맛보기 3문제) ---------- */
  var quiz = [
    { q: "조합원의 '권리가액'은 어떻게 계산할까요?", a: ["종전 감정평가액 × 비례율", "공시지가 × 대지지분", "분양가 − 프리미엄", "매매가 × 70%"], ok: 0,
      why: "권리가액 = 종전자산 감정평가액 × 비례율. 비례율은 (종후자산 총액 − 총사업비) ÷ 종전자산 총액입니다." },
    { q: "관리처분계획인가 바로 다음 단계는?", a: ["조합설립인가", "이주 · 철거", "정비구역 지정", "사업시행인가"], ok: 1,
      why: "정비구역 지정 → 조합설립인가 → 사업시행인가 → 관리처분인가 → 이주 · 철거 → 착공 → 준공 · 입주 순서입니다." },
    { q: "분담금은 보통 어떻게 정해질까요?", a: ["조합원 분양가 − 권리가액", "권리가액 + 프리미엄", "감정평가액 − 공시지가", "일반 분양가 × 비례율"], ok: 0,
      why: "분담금 = 조합원 분양가 − 권리가액. 값이 음수면 돌려받는(환급) 금액입니다." }
  ];

  /* ---------- 6. 유용한 사이트 ----------
     url 이 없는 곳은 주소를 아직 확인하지 못한 곳 — 네이버 검색으로 연결한다(사장님께 정확한 주소를 받아 채운다). */
  var sites = [
    { id: "gov", name: "공공 · 행정", sub: "등기 · 대장 · 실거래가 · 민원", icon: "account_balance", items: [
      ["인터넷등기소", "등기부등본 열람 · 발급", "https://www.iros.go.kr"],
      ["정부24", "민원 서류 발급", "https://www.gov.kr"],
      ["실거래가 조회", "국토교통부 실거래가", "https://rt.molit.go.kr"],
      ["부동산거래관리시스템", "거래 신고", "https://rtms.molit.go.kr"],
      ["일사편리", "부동산종합증명서", "https://www.kras.go.kr"],
      ["토지이음", "토지이용계획 확인", "https://www.eum.go.kr"],
      ["세움터", "건축물대장 · 평면도", "https://www.eais.go.kr"],
      ["부동산공시가격 알리미", "공시가격 조회", "https://www.realtyprice.kr"],
      ["주민등록증 진위확인", "신분증 확인 (정부24)", "https://www.gov.kr"],
      ["국토부 보도자료", "정책 동향", "https://www.molit.go.kr/USR/NEWS/m_71/lst.jsp"]
    ] },
    { id: "work", name: "업무 도구", sub: "매물 · 시세 · 문자", icon: "work", items: [
      ["네이버부동산", "매물 · 시세", "https://land.naver.com"],
      ["밸류맵", "토지 · 건물 실거래", "https://www.valueupmap.com"],
      ["모아톡", "카톡 자동 발송", ""],
      ["오토문자", "자동 문자 메시지", ""]
    ] },
    { id: "edu", name: "커뮤니티 · 교육", sub: "카페 · 강의 · 법률", icon: "groups", items: [
      ["나는중개사", "공인중개사 카페", ""],
      ["공인중개사 실전성장클럽", "교육 · 실무 · 커뮤니티", ""],
      ["중개실무교육 라이브클래스", "실무 무료 교육 영상", ""],
      ["법률자문", "중개사고 법률 상담", ""]
    ] }
  ];

  /* ---------- 7. VALUE AI CAMPUS 과정 (예정 — 메뉴는 막아 둠) ---------- */
  /* 홈페이지 제작 예시 — AI로 만든 샘플 디자인(가상 브랜드). 실제 고객 사이트가 아님. 그림: p/case-*.webp */
  var cases = [
    { id: "hanul", cat: "중개사무소", name: "HANUL REALTY", desc: "동네 중개사무소 — 매물 검색 · 매물 카드 · 상담 신청을 첫 화면에" },
    { id: "riverview", cat: "분양", name: "THE RIVERVIEW", desc: "아파트 분양 현장 — 야경 조감도 · 평면도 · 방문 예약" },
    { id: "urbanrenew", cat: "재개발", name: "URBAN RENEW", desc: "재개발 컨설팅 — 구역 지도 · 사업 단계 · 분석 데이터" },
    { id: "primetower", cat: "상가 · 빌딩", name: "PRIME TOWER", desc: "빌딩 · 상가 중개 — 수익률 배지가 붙은 매물 목록" },
    { id: "auctionlab", cat: "경매", name: "AUCTION LAB", desc: "경매 컨설팅 — 진행 사건 표 · 상태 표시 · 상담 버튼" },
    { id: "greenland", cat: "토지", name: "GREEN LAND", desc: "토지 중개 — 항공 사진 · 필지 경계 · 지도 핀" },
    { id: "stayone", cat: "임대", name: "STAY ONE", desc: "원룸 · 오피스텔 임대 — 밝은 방 사진 카드와 빠른 검색" },
    { id: "seoulestate", cat: "중개법인", name: "SEOUL ESTATE GROUP", desc: "중개법인 — 서비스 4가지 · 실적 숫자 · 제휴사 띠" }
  ];

  var courses = [
    { id: "c-intro", name: "부동산 AI 첫걸음", level: "입문", hours: "4시간 · 온라인", price: 99000, list: 150000, desc: "ChatGPT · 이미지 AI로 매물 설명과 광고를 만드는 법" },
    { id: "c-agent", name: "중개사 AI 실무 마스터", level: "실무", hours: "8주 · 온라인 + 실습", price: 390000, list: 520000, desc: "상담 · 계약서 검토 · 블로그 · 숏폼까지 AI로 자동화", best: true },
    { id: "c-redev", name: "재개발 분석 with AI", level: "심화", hours: "6주 · 오프라인(서울)", price: 590000, list: 790000, desc: "구역 고르기부터 분담금 계산까지 데이터로 판단하기" },
    { id: "c-shorts", name: "숏폼 매물 마케팅", level: "실무", hours: "3주 · 온라인", price: 190000, list: 250000, desc: "휴대폰 촬영 + AI 편집으로 주 3편 올리는 루틴" }
  ];

  window.ST_DATA = {
    categories: categories, forms: forms, keywords: keywords, products: products, tools: tools, toolGroups: toolGroups,
    quiz: quiz, sites: sites, courses: courses, cases: cases, IMG: IMG, v: v, PYEONG: 3.3058
  };
})();
