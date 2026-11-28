# 사실 확인 순서와 도구

매도 자료(브리핑 PDF·PPTX)의 숫자는 그대로 믿지 않고 공공데이터로 다시 확인합니다. 확인이 안 되는 것은 지어내지 말고 '확인 필요'로 남겨 대표님께 따로 알립니다. 실제로 이촌 글에서 매도 자료의 '강변·강서 조합설립인가 단계'는 2026.6 정비계획 변경 수정가결·시공자 선정 단계로 고쳐졌고, 확인 못 한 '보유세 55%'는 뺐습니다.

## 1. 주소 → 필지 → 건물
| 확인할 것 | 도구 | 메모 |
|---|---|---|
| 좌표·PNU·행정동 | `mcp__vworld__geocode_address` (지번) / `search_place` (단지명) | 도로명만 있으면 `get_land_parcel(address=…)` |
| 공시지가 | `mcp__vworld__get_land_parcel` | ㎡당 값 × 대지지분 = 지분 공시지가 환산 |
| 건축물대장 | `mcp__building-register__summarize_building` → 필요하면 `get_building_title`, `get_building_expos_area`(호별 전유면적), `get_building_house_price`(공동주택가격) | 사용승인일, 층수, 세대수, 대지·연면적, 건폐율·용적률, 주차, 승강기, 지구단위계획구역 여부 |
| 대지지분 | 대지면적 ÷ 세대수(균등일 때) 또는 `mcp__hofinder__*` 추정 | 매도 자료 값과 맞춰 봅니다 |

## 2. 거래·시세
| 확인할 것 | 도구 | 메모 |
|---|---|---|
| 빌라 매매·전월세 | `mcp__real-estate__get_villa_trades` / `get_villa_rent` (region_code, year_month, name) | 지역 코드는 `get_region_code` (예: 용산구 11170, 송파구 11710) |
| 아파트 비교 | `get_apartment_trades` (name 으로 단지 좁히기) | 전용 3.3㎡당 = 거래가 ÷ (전용㎡ ÷ 3.3058) |
| 흐름 요약 | `summarize_market` | 신고 기한(30일) 때문에 이번 달·지난달은 적게 잡힘 |
| 해제 거래 | 결과의 canceled 표시 | 집계에서 뺍니다 |

## 3. 한국부동산원 통계 (R-ONE)
`mcp__reb__search_stat_table` → `get_stat_items`(분류 ID는 cls_id) → `get_stat_data`.
| 표 | ID | 자주 쓰는 분류 |
|---|---|---|
| (월) 매매가격지수_연립/다세대 | A_2024_00080 | 서울 500008 · 강북 510009 · 도심권 520010 · 동남권 520015 · 서남권 520014 |
| (월) 매매가격지수_아파트 | A_2024_00045 | 시군구 단위(예: 용산구 530013, 종로구 530011, 중구 530012) — 항목 목록이 커서 파일로 저장되면 jq로 찾기 |
| (월) 지역별 지가변동률 | A_2024_00903 | 시군구 |
| (주) 매매가격지수 | T244183132827305 | 주간 흐름 |
- 지수 기준은 2026.6 = 100. 다른 표의 지수끼리 수준을 비교하지 말고, 같은 기간의 **변동률**을 각각 적습니다(지역 범위가 다르면 그것도 적기: '도심권 = 종로·중구·용산').

## 4. 걷는 시간·위치
- `mcp__PlayMCP__KakaoMap-GetWalkDirections` (origin=매물 도로명 주소, destination=역·학교·쇼핑몰) → 초 ÷ 60 반올림 '걸어서 약 N분'.
- 공원·한강처럼 입구가 넓은 곳은 좌표 직선거리로 '직선 약 N m'라고 씁니다(걷는 시간과 구분).
- PlayMCP 서버가 연결 중이면 `ToolSearch`로 불러온 뒤 씁니다.

## 5. 정비사업·규제
- 결정고시: `mcp__seoul-redevelopment__search_redevelopment_zones` (단계 정보는 없음).
- 단계·최신 소식: `WebSearch`(standard). 많은 언론사·서울시 페이지는 이 환경에서 직접 열리지 않아(WebFetch 차단) **검색 결과 요약 + 링크**로 확인하고, 숫자가 기사마다 다르면(예: 775 vs 806가구) 숫자를 빼거나 둘 다 밝힙니다.
- 토지거래허가: 10·15 대책(2025.10.20~2026.12.31)은 아파트와 '아파트 동이 있는 단지의 연립·다세대'가 대상. 지역별 별도 허가구역(예: 용산 정비창 일대)이 겹칠 수 있어 **토지이음에서 지번 확인**을 항상 확인 목록에 넣습니다.
- 지구단위계획·결정도 같은 도면 내용은 대표님 확인을 받으면 '결정도상'으로 적습니다.

## 6. 3D 지도 데이터 (VWorld)
- 건물: `mcp__vworld__get_features` layer=`LT_C_SPBD`, geom_filter=`BOX(경도1,위도1,경도2,위도2)`, size=1000, columns=`gro_flo_co,buld_nm,buld_nm_dc,bd_mgt_sn`, page=1,2… (약 1.5km 사방이면 1,500동 안팎)
- 도로: layer=`LT_L_MOCTLINK`, columns=`road_name,rd_rank_h`
- 하천: layer=`LT_C_WKMSTRM` (한강은 결과가 커서 파일로 저장됨)
- 결과가 크면 도구가 `tool-results/…txt` 파일로 저장하고 경로를 알려 줍니다. 그 경로를 `scripts/map3d/conv_geo.py --buildings … --roads … --river … --clip …`에 넘겨 geo 폴더를 만듭니다.

## 7. 이 환경의 한계
- 네이버(blog.naver.com, pstatic) 접속 불가 → 게시글 복사·발행은 대표님 PC에서(references/naver-draft.md).
- npm 레지스트리는 열려 있어 글꼴·three.js는 `scripts/get_assets.sh`로 받습니다.
