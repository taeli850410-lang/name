'use strict';
// 2026-12-09 에 서울 열린데이터광장에서 실제로 받은 응답의 행 (그대로 옮김).

module.exports = {
  tbLnOpendataRtmsV: [
    {
      RCPT_YR: '2026', CGG_CD: '11560', CGG_NM: '영등포구', STDG_CD: '11700', STDG_NM: '당산동',
      LOTNO_SE: '1', LOTNO_SE_NM: '대지', MNO: '0121', SNO: '0261', BLDG_NM: '오피디움',
      CTRT_DAY: '20261207', THING_AMT: '30000', ARCH_AREA: 26.4, LAND_AREA: 34.26, FLR: 4,
      RGHT_SE: '', RTRCN_DAY: '', ARCH_YR: '2019', BLDG_USG: '오피스텔', DCLR_SE: '직거래',
      OPBIZ_RESTAGNT_SGG_NM: '',
    },
    {
      RCPT_YR: '2026', CGG_CD: '11320', CGG_NM: '도봉구', STDG_CD: '10500', STDG_NM: '쌍문동',
      LOTNO_SE: '1', LOTNO_SE_NM: '대지', MNO: '0460', SNO: '0010', BLDG_NM: '풍전빌라(460-10)',
      CTRT_DAY: '20261207', THING_AMT: '11000', ARCH_AREA: 53.62, LAND_AREA: 29, FLR: -1,
      RGHT_SE: '', RTRCN_DAY: '', ARCH_YR: '1997', BLDG_USG: '연립다세대', DCLR_SE: '중개거래',
      OPBIZ_RESTAGNT_SGG_NM: '서울 강북구',
    },
  ],
  tbLnOpendataRentV: [
    {
      RCPT_YR: '2026', CGG_CD: '11170', CGG_NM: '용산구', STDG_CD: '10900', STDG_NM: '청파동1가',
      LOTNO_SE: '1', LOTNO_SE_NM: '대지', MNO: '0001', SNO: '0157', FLR: 2, CTRT_DAY: '20261207',
      RENT_SE: '전세', RENT_AREA: 50.03, GRFE: '40000', RTFE: '0', BLDG_NM: '(1-157)', ARCH_YR: '2009',
      BLDG_USG: '연립다세대', CTRT_PRD: '26.12~30.12', NEW_UPDT_YN: '신규', CTRT_UPDT_USE_YN: '',
      BFR_GRFE: '', BFR_RTFE: '',
    },
  ],
  OpenAptInfo: [
    {
      SN: 1, APT_CD: 'A15679103', APT_NM: '우리유앤미', CMPX_CLSF: '아파트', APT_STDG_ADDR: '',
      APT_RDN_ADDR: '서울특별시 동작구 서달로 83', CTPV_ADDR: '서울', SGG_ADDR: '동작구', EMD_ADDR: '흑석동',
      DADDR: '우리유앤미아파트', RDN_ADDR: '서달로', ROAD_DADDR: '83', TELNO: '028127541', FXNO: '028127542',
      APT_CMPX: '', APT_ATCH_FILE: '', HH_TYPE: '분양', MNG_MTHD: '위탁관리', ROAD_TYPE: '혼합식',
      MN_MTHD: '개별난방', WHOL_DONG_CNT: 2, TNOHSH: 206, BLDR: '우리건설', DVLR: '경수재건축조합',
      USE_APRV_YMD: '2003-12-26 00:00:00.0', GFA: 27097, RSDT_XUAR: 15827, MNCO_LEVY_AREA: 20098,
      XUAR_HH_STTS60: '89.0', XUAR_HH_STTS85: '93.0', XUAR_HH_STTS135: '24.0', XUAR_HH_STTS136: '',
      HMPG: '', REG_YMD: '', MDFCN_YMD: '2026-12-03 05:44:29.0', EPIS_MNG_NO: '90800610361',
      EPS_MNG_FORM: '위탁', HH_ELCT_CTRT_MTHD: '단일계약', CLNG_MNG_FORM: '위탁', BDAR: 1773.56,
      PRK_CNTOM: 223, SE_CD: '의무', CMPX_APRV_DAY: '2018-04-10 15:59:42.0', USE_YN: 'Y', MNCO_ULD_YN: 'N',
      XCRD: '126.9596386', YCRD: '37.5006676', CMPX_APLD_DAY: '2013-03-07 09:46:59.0',
    },
  ],
};
