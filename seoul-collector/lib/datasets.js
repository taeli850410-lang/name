'use strict';
// 서울 열린데이터광장 데이터셋 정의 — 원본 열 → 저장할 열.
//
// 열 이름은 2026-12-09 에 실제 응답에서 확인한 것이다.

const { GU_CODES, toIsoDate, stripZeros } = require('./util');

const num = (v) => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return '';
  const n = Number(s);
  return Number.isFinite(n) ? n : s;
};

const lotCommon = (r) => ({
  자치구코드: r.CGG_CD,
  자치구: r.CGG_NM,
  // 법정동코드 10자리 = 시군구 5자리 + 읍면동 5자리 (건축물대장·VWorld 조회에 그대로 쓰인다)
  법정동코드: r.CGG_CD && r.STDG_CD ? `${r.CGG_CD}${r.STDG_CD}` : '',
  법정동: r.STDG_NM,
  지번구분: r.LOTNO_SE_NM,
  본번: stripZeros(r.MNO),
  부번: stripZeros(r.SNO),
});

const DATASETS = {
  trades: {
    id: 'OA-21275',
    service: 'tbLnOpendataRtmsV',
    title: '서울시 부동산 실거래가 정보',
    dateField: 'CTRT_DAY',
    folder: 'trades',
    defaultDays: 60,
    defaultKeepMonths: 25, // 12개월 시세 + 1년 전 비교까지
    defaultTypes: null, // 아파트·연립다세대·단독다가구·오피스텔 모두
    maxPages: 400,
    columns: [
      '계약일', '자치구코드', '자치구', '법정동코드', '법정동', '지번구분', '본번', '부번', '건물명', '건물용도',
      '거래금액_만원', '건물면적', '토지면적', '층', '건축년도', '신고구분', '해제일', '권리구분', '중개사소재지', '신고연도',
    ],
    sortKeys: ['계약일', '자치구코드', '법정동코드', '본번', '부번', '건물명', '층', '거래금액_만원', '건물면적'],
    map: (r) => ({
      계약일: toIsoDate(r.CTRT_DAY),
      ...lotCommon(r),
      건물명: r.BLDG_NM,
      건물용도: r.BLDG_USG,
      거래금액_만원: num(r.THING_AMT),
      건물면적: num(r.ARCH_AREA),
      토지면적: num(r.LAND_AREA),
      층: num(r.FLR),
      건축년도: r.ARCH_YR,
      신고구분: r.DCLR_SE,
      해제일: toIsoDate(r.RTRCN_DAY), // 값이 있으면 취소된 거래 — 시세 계산에서 뺀다
      권리구분: r.RGHT_SE,
      중개사소재지: r.OPBIZ_RESTAGNT_SGG_NM,
      신고연도: r.RCPT_YR,
    }),
  },

  rents: {
    id: 'OA-21276',
    service: 'tbLnOpendataRentV',
    title: '서울시 부동산 전월세가 정보',
    dateField: 'CTRT_DAY',
    folder: 'rents',
    defaultDays: 60,
    defaultKeepMonths: 13,
    // 전월세는 연 90만 건 가까이 돼서 저장소가 금방 커진다. 처음에는 아파트만 남긴다.
    defaultTypes: ['아파트'],
    maxPages: 1200,
    columns: [
      '계약일', '자치구코드', '자치구', '법정동코드', '법정동', '지번구분', '본번', '부번', '층', '건물명', '건물용도',
      '전월세구분', '임대면적', '보증금_만원', '월세_만원', '계약기간', '신규갱신', '갱신청구권사용',
      '종전보증금_만원', '종전월세_만원', '건축년도', '신고연도',
    ],
    sortKeys: ['계약일', '자치구코드', '법정동코드', '본번', '부번', '건물명', '층', '보증금_만원', '월세_만원', '임대면적'],
    map: (r) => ({
      계약일: toIsoDate(r.CTRT_DAY),
      ...lotCommon(r),
      층: num(r.FLR),
      건물명: r.BLDG_NM,
      건물용도: r.BLDG_USG,
      전월세구분: r.RENT_SE,
      임대면적: num(r.RENT_AREA),
      보증금_만원: num(r.GRFE),
      월세_만원: num(r.RTFE),
      계약기간: r.CTRT_PRD,
      신규갱신: r.NEW_UPDT_YN,
      갱신청구권사용: r.CTRT_UPDT_USE_YN,
      종전보증금_만원: num(r.BFR_GRFE),
      종전월세_만원: num(r.BFR_RTFE),
      건축년도: r.ARCH_YR,
      신고연도: r.RCPT_YR,
    }),
  },

  apts: {
    id: 'OA-15818',
    service: 'OpenAptInfo',
    title: '서울시 공동주택 아파트 정보',
    snapshot: true,
    file: 'apts.csv',
    columns: [
      '단지코드', '단지명', '단지분류', '자치구코드', '자치구', '법정동', '도로명주소', '상세주소', '세대수', '동수',
      '사용승인일', '시공사', '시행사', '분양구분', '관리방식', '난방방식', '복도유형',
      '전용60이하', '전용60_85', '전용85_135', '전용135초과', '주차대수', '연면적', '경도', '위도', '관리구분', '사용여부', '수정일',
    ],
    sortKeys: ['자치구코드', '법정동', '단지명', '단지코드'],
    map: (r) => ({
      단지코드: r.APT_CD,
      단지명: r.APT_NM,
      단지분류: r.CMPX_CLSF,
      자치구코드: GU_CODES[r.SGG_ADDR] || '',
      자치구: r.SGG_ADDR,
      법정동: r.EMD_ADDR,
      도로명주소: r.APT_RDN_ADDR,
      상세주소: r.DADDR, // 지번 주소 칸(APT_STDG_ADDR)은 2020년부터 비어 있다 — 실거래와 이으려면 도로명→지번 변환이 필요
      세대수: num(r.TNOHSH),
      동수: num(r.WHOL_DONG_CNT),
      사용승인일: toIsoDate(r.USE_APRV_YMD),
      시공사: r.BLDR,
      시행사: r.DVLR,
      분양구분: r.HH_TYPE,
      관리방식: r.MNG_MTHD,
      난방방식: r.MN_MTHD,
      복도유형: r.ROAD_TYPE,
      전용60이하: num(r.XUAR_HH_STTS60),
      전용60_85: num(r.XUAR_HH_STTS85),
      전용85_135: num(r.XUAR_HH_STTS135),
      전용135초과: num(r.XUAR_HH_STTS136),
      주차대수: num(r.PRK_CNTOM),
      연면적: num(r.GFA),
      경도: num(r.XCRD),
      위도: num(r.YCRD),
      관리구분: r.SE_CD,
      사용여부: r.USE_YN,
      수정일: toIsoDate(r.MDFCN_YMD),
    }),
  },
};

// 변환에 쓰는 원본 열 이름 목록 — 서울시가 열 이름을 바꾸면 여기서 걸린다.
const LOT_FIELDS = ['CGG_CD', 'CGG_NM', 'STDG_CD', 'STDG_NM', 'LOTNO_SE_NM', 'MNO', 'SNO'];
function sourceFields(ds) {
  const src = ds.map.toString();
  const fields = new Set([...src.matchAll(/\br\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]));
  if (src.includes('lotCommon')) LOT_FIELDS.forEach((f) => fields.add(f));
  return [...fields];
}

module.exports = { DATASETS, sourceFields };
