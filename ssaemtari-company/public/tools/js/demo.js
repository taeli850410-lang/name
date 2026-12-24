/* ==========================================================================
   예시 자료 — 자료 서버(키)가 없는 화면에서 「예시 자료로 살펴보기」를 눌렀을 때만 쓴다.
   · 실제 단지 · 지번 · 거래 · 장부가 아니다. 모두 여기서 꾸며 낸 값이고 이름에 「예시」가 들어간다.
   · 화면에는 예시 띠(body.demo)가 붙고, 주소 · 건물 이름에도 「예시」가 붙어 복사 · 저장한 글에도 남는다.
   · 응답 모양은 커넥터(ho_finder · vworld)와 같다. index.html 의 callSrv 가 DEMO.on 일 때 demoPayload() 를 부른다.
   · AI 가 꺼져 있을 때 보여 주는 「예시 답변」(DEMO_AI)도 여기에 둔다. AI 가 쓴 글이 아니라고 밝히고 보여 준다.
   ========================================================================== */
const demoHash=s=>{let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
function demoRng(seed){let a=demoHash(seed)||1;return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const demoPad=n=>String(n).padStart(2,'0');
const demoYmd=d=>d.getFullYear()+'-'+demoPad(d.getMonth()+1)+'-'+demoPad(d.getDate());
const demoRound=(v,u)=>Math.round(v/u)*u;
const DEMO_DONGS=['예시1동','예시2동','예시3동'];
/* 단지 12곳: 오래된 곳 · 중간 · 새 아파트를 섞어 재건축 레이더 · 신고가 · 청약 비교가 모두 그려지게 한다 */
const DEMO_APT=[['예시마을 1단지',1986,3300],['예시마을 2단지',1988,3500],['예시한솔',1991,3100],['예시푸른',1994,2900],['예시강변',1997,3400],
  ['예시센트럴',2004,3700],['예시파크뷰',2008,3900],['예시더힐',2012,4200],['예시리버포레',2019,4800],['예시스카이',2021,5100],['예시그린시티',2023,5300],['예시퍼스트',2025,5600]];
const DEMO_AREAS=[59.96,84.93,114.72];

/* 한 달에 몇 건씩, 최근 months 개월의 거래를 만든다 */
function demoDealsByCode(input){
  const months=Math.min(24,Math.max(1,+input.months||3)),type=(input.property_types&&input.property_types[0])||'아파트',tt=input.trade_type||'매매';
  const rnd=demoRng('code|'+type+'|'+(input.dong?'d':'')),dongs=input.dong?[/^예시/.test(String(input.dong))?String(input.dong):'예시동']:DEMO_DONGS,now=new Date(),out=[];
  const want=k=>tt==='전체'||tt===k;
  const day=(mAgo)=>{const d=new Date(now.getFullYear(),now.getMonth()-mAgo,1+Math.floor(rnd()*27));return d>now?new Date(now.getFullYear(),now.getMonth(),Math.max(1,now.getDate()-Math.floor(rnd()*3))):d;};
  const term=(d,yrs)=>{const s=new Date(d.getFullYear(),d.getMonth()+1,1),e=new Date(s.getFullYear(),s.getMonth()+12*yrs,1);const f=x=>String(x.getFullYear()).slice(2)+'.'+demoPad(x.getMonth()+1);return f(s)+'~'+f(e);};
  const base=(o)=>Object.assign({type,landShareArea:null,aptDong:null,registryDate:null,dealType:null,canceled:false,estimatedHo:null,jibunMasked:false,priceMan:null,depositMan:null,monthlyRentMan:null,rentKind:null,contractTerm:null,contractKind:null,renewalRightUsed:null,preDepositMan:null,preMonthlyRentMan:null},o);
  const rentRows=(o,sale,d,k)=>{const jeonse=rnd()<.55,renew=rnd()<.3,yrs=rnd()<.85?2:1;
    if(jeonse){const dep=demoRound(sale*(.5+rnd()*.14),500);return base(Object.assign({},o,{tradeType:'전월세',rentKind:'전세',depositMan:dep,monthlyRentMan:0,contractTerm:term(d,yrs),contractKind:renew?'갱신':'신규',renewalRightUsed:renew&&rnd()<.6?'사용':null,preDepositMan:renew?demoRound(dep*.95,500):null,preMonthlyRentMan:renew?0:null}));}
    const dep=demoRound(sale*(.1+rnd()*.15),500),rent=demoRound(Math.max(20,(sale*.55-dep)*.045/12),5);
    return base(Object.assign({},o,{tradeType:'전월세',rentKind:'월세',depositMan:dep,monthlyRentMan:rent,contractTerm:term(d,yrs),contractKind:renew?'갱신':'신규',renewalRightUsed:null,preDepositMan:renew?dep:null,preMonthlyRentMan:renew?demoRound(rent*.95,5):null}));};
  if(type==='아파트'||type==='오피스텔'||type==='연립다세대'){
    const list=type==='아파트'?DEMO_APT.map(([n,y,py],i)=>({n,y,py,areas:DEMO_AREAS.filter((a,k)=>(i+k)%3!==2||k===1),dong:dongs[i%dongs.length],jibun:String(100+i*7)}))
      :type==='오피스텔'?['A','B','C','D','E','F'].map((c,i)=>({n:'예시오피스텔 '+c,y:2006+i*3,py:2500+i*180,areas:[24.8,33.6,49.2].slice(0,2+(i%2)),dong:dongs[i%dongs.length],jibun:String(300+i*5)}))
      :Array.from({length:10},(x,i)=>({n:'예시빌 '+(i+1)+'차',y:1992+i*3,py:1700+i*90,areas:[29.7,44.5,58.9].slice(i%2,i%2+2),dong:dongs[i%dongs.length],jibun:String(400+i*3)+'-'+(1+i%4)}));
    for(let m=months-1;m>=0;m--)for(const c of list){
      const n=1+Math.floor(rnd()*(type==='아파트'?3:2));
      for(let k=0;k<n;k++){const area=c.areas[Math.floor(rnd()*c.areas.length)],d=day(m),up=1+(months-1-m)*.004,noise=.94+rnd()*.12;
        const sale=demoRound(area/3.3058*c.py*up*noise,100),floor=1+Math.floor(rnd()*(type==='연립다세대'?4:18));
        const o={buildingName:c.n,contractDate:demoYmd(d),floor,exclusiveArea:area,buildYear:String(c.y),jibun:c.jibun,umdNm:c.dong};
        if(want('매매')&&rnd()<(tt==='전체'?.5:1))out.push(base(Object.assign({},o,{tradeType:'매매',priceMan:sale,dealType:rnd()<.85?'중개거래':'직거래'})));
        if(want('전월세')&&(tt==='전월세'||rnd()<.6))out.push(rentRows(o,sale,d,k));}}
  }else if(type==='단독다가구'){
    for(let m=months-1;m>=0;m--)for(let i=0;i<3;i++){const d=day(m),tot=demoRound(120+rnd()*220,1),plot=demoRound(110+rnd()*120,1),y=1980+Math.floor(rnd()*30),sale=demoRound(plot/3.3058*(2400+rnd()*900),500);
      const o={buildingName:'',houseType:rnd()<.6?'다가구':'단독',contractDate:demoYmd(d),floor:null,totalFloorArea:tot,plotArea:plot,buildYear:String(y),jibun:(1+Math.floor(rnd()*8))+'**',jibunMasked:true,umdNm:dongs[i%dongs.length]};
      if(want('매매'))out.push(base(Object.assign({},o,{tradeType:'매매',priceMan:sale,dealType:'중개거래'})));
      if(want('전월세')&&rnd()<.5)out.push(rentRows(Object.assign({},o,{contractArea:demoRound(30+rnd()*40,1)}),sale*.25,d,i));}
  }else{ /* 토지 */
    for(let m=months-1;m>=0;m--)for(let i=0;i<2;i++){if(!want('매매'))break;const d=day(m),ar=demoRound(120+rnd()*380,1);
      out.push(base({type:'토지',tradeType:'매매',buildingName:'',contractDate:demoYmd(d),floor:null,dealArea:ar,jimok:rnd()<.7?'대':'전',landUse:rnd()<.7?'제2종일반주거지역':'자연녹지지역',jibun:(1+Math.floor(rnd()*9))+'**',jibunMasked:true,umdNm:dongs[i%dongs.length],priceMan:demoRound(ar/3.3058*(900+rnd()*1500),500),dealType:'중개거래'}));}
  }
  out.sort((a,b)=>a.contractDate<b.contractDate?1:-1);
  return {deals:out,dealCount:out.length,truncated:false,months,maskedExcluded:0,query:{input:DEMO_REGION.code,resolved:DEMO_REGION.name,regionCd:DEMO_REGION.code+'00000',appliedCondition:null},note:'예시 자료'};
}
/* 예시 주소. 적어 넣은 실제 주소는 쓰지 않는다 — 실제 주소에 꾸며 낸 장부 · 거래가 붙어 보이지 않게, 응답에는 늘 이 주소만 돌려준다 */
const DEMO_ADDR='예시시 예시구 예시동 1-1',DEMO_LINE=DEMO_ADDR+' 301호 매매 5억 2천',DEMO_REGION={sido:'예시시',code:'00000',name:'예시시 예시구'};
/* 매물관리 예시 한 건. 사람 이름 · 연락처 · 주소 모두 꾸며 낸 값이에요. */
const DEMO_LISTING={kind:'매매',type:'빌라 · 연립',state:'소유자 거주',who:'예시 의뢰인',phone:'',addr:DEMO_ADDR,unit:'301호',area:'49.8',floor:'3 / 5',rooms:'2 / 1',dir:'남향',year:'2016',price:'52000',rent:'',fee:'5',move:'협의',park:'세대당 1대',feat:'예시로 넣은 매물이에요\n역까지 걸어서 8분\n지난해 도배 · 장판 새로 함',defect:''};
function demoAddr(){return {a:DEMO_ADDR,dong:'예시동',jibun:'1-1',code:DEMO_REGION.code};}
function demoDealsByAddress(input){const {a,dong,jibun,code}=demoAddr(),types=input.property_types||['연립다세대'],tt=input.trade_type||'전체',months=Math.min(24,Math.max(1,+input.months||12));
  const land=types.length===1&&types[0]==='토지',type=land?'토지':types.includes('연립다세대')?'연립다세대':types[0]||'아파트';
  const r=demoDealsByCode({lawd_cd:code,months,trade_type:tt,property_types:[type],dong});
  const name=land?'':'예시빌라';let k=0;
  const deals=(land?r.deals.slice(0,2):r.deals.filter((d,i)=>i%7===0).slice(0,9)).map(d=>Object.assign({},d,land?{}:{buildingName:name,jibun,exclusiveArea:[29.69,44.52,58.9][k%3],buildYear:'2016',floor:2+(k%4),estimatedHo:name+' '+(2+(k%4))+'0'+(1+(k++%2))+'호 (추정)'}));
  return {deals,dealCount:deals.length,truncated:false,months,maskedExcluded:0,query:{input:a,resolved:a,regionCd:code+'00000',appliedCondition:null},building:land?null:{name,registerKind:'집합건물',platArea:264.5},note:'예시 자료'};}
function demoBuilding(input){const {a,dong,jibun,code}=demoAddr(),wantHo=String(input.ho||input.unit||'').replace(/[^0-9]/g,''),wantDong=input.dong||'';
  const name='예시빌라',floors=[2,3,4,5],areas=[29.69,44.52,58.9];let units=[];
  for(const f of floors)for(let n=1;n<=3;n++){const area=areas[n-1];units.push({dong:name,ho:f+'0'+n,floor:f,floorLabel:f+'층',area,purpose:'다세대주택',estLandShare:+(264.5*area/((29.69+44.52+58.9)*4)).toFixed(2),estLandSharePyeong:+(264.5*area/((29.69+44.52+58.9)*4)/3.3058).toFixed(2),officialPrice:Math.round(area*6200000/1e6)*1e6,officialPriceLabel:'',officialPriceYear:new Date().getFullYear()});}
  units.forEach(u=>{u.officialPriceLabel=(u.officialPrice/1e8).toFixed(2)+'억';});
  let match=null;
  if(wantHo){let u=units.find(x=>x.ho===wantHo);if(!u){const f=Math.max(1,Math.floor(+wantHo/100))||2;u=Object.assign({},units[0],{ho:wantHo,floor:f,floorLabel:f+'층'});units=[u,...units];}
    match=Object.assign({status:'exact',confidence:'high',candidates:[u]},{});}
  const sum=+units.reduce((s,u)=>s+u.area,0).toFixed(2);
  return {query:{input:a,resolved:a,regionCd:code+'00000',appliedCondition:wantHo?{ho:wantHo,dong:wantDong||null}:null},
    building:{name,address:a,roadAddress:'예시시 예시구 예시로 12 ('+dong+')',registerKind:'집합건물',mainPurpose:'공동주택',platArea:264.5,totArea:+(98.4+sum).toFixed(2),households:units.length,families:null,floors:{ground:5,underground:null},approvalDate:'20160805',structure:'철근콘크리트구조',titleCount:1,
      floorTable:[{floor:1,floorLabel:'1층',purpose:'주차장',etcPurpose:'필로티 주차장',area:98.4,structure:'철근콘크리트구조'},...floors.map(f=>({floor:f,floorLabel:f+'층',purpose:'다세대주택',etcPurpose:'다세대주택(3세대)',area:+(29.69+44.52+58.9).toFixed(2),structure:'철근콘크리트구조'}))],
      zoning:[{category:'용도지역코드',name:'제2종일반주거지역',representative:true,etc:'제2종일반주거지역'}],primaryZone:'제2종일반주거지역',mixedUse:null,violation:false},
    unitCount:units.length,sumExclusiveArea:sum,match,units,notes:['예시 자료예요. 실제 건축물대장이 아니에요.']};}
function demoParcel(input){const {a}=demoAddr(),r=demoRng('p|'+a);
  return {'성공':true,'주소':a,'정제주소':a,'위도':37.5,'경도':127.0,'용도지역':['제2종일반주거지역'],'용도지구':[],'도시개발':[],'토지거래허가구역':'N','지구단위계획':'N','정비구역':[],'그밖의규제':['가축사육제한구역 (예시)']};}
function demoPlace(input){const q=String(input.query||'').trim()||'예시 장소';
  return {'검색어':q,'결과수':3,'결과':[0,1,2].map(i=>({'이름':q+' (예시 '+(i+1)+')','분류':'예시 장소','주소':'예시시 예시구 예시동 '+(1+i)+'-1','위도':37.5+i*.0012,'경도':127.0+i*.0015}))};}
/* 상권분석의 예시 상가 자료: 「소상공인 상가(상권)정보」와 같은 열 이름의 표(탭 구분). 점포 · 주소 · 좌표는 꾸며 낸 값 */
function demoShopsTable(){const r=demoRng('shops'),K=[['음식','한식','한식/백반/한정식',40],['음식','커피점/카페','커피전문점/카페/다방',34],['음식','분식','라면김밥분식',16],['음식','닭/오리요리','후라이드/양념치킨',14],['음식','제과제빵떡케익','제과점',10],
    ['소매','종합소매점','편의점',18],['소매','의복의류','일반의류',12],['소매','음/식료품소매','반찬가게',8],['생활서비스','이/미용/건강','여성미용실',22],['생활서비스','세탁/가사서비스','세탁소/빨래방',8],
    ['학문/교육','학원-보습교습입시','학원-입시',14],['의료','병원','치과의원',8],['의료','약국/한약방','약국',7],['부동산','부동산중개','부동산중개',12],['관광/여가/오락','PC/오락/당구/볼링등','당구장',5]];
  const rows=[['상호명','지점명','상권업종대분류명','상권업종중분류명','상권업종소분류명','시군구명','행정동명','도로명주소','경도','위도']];let n=0;
  for(const [c1,c2,c3,cnt] of K)for(let i=0;i<cnt;i++){n++;const d=DEMO_DONGS[Math.floor(r()*DEMO_DONGS.length)],ang=r()*Math.PI*2,dist=Math.sqrt(r())*1400;
    rows.push(['예시'+c3.split('/')[0].replace(/[^가-힣A-Za-z]/g,'')+' '+n+'호점','',c1,c2,c3,'예시구',d,'예시시 예시구 예시로 '+(1+Math.floor(r()*180)),(127.0+Math.cos(ang)*dist/88800).toFixed(6),(37.5+Math.sin(ang)*dist/111000).toFixed(6)]);}
  return rows.map(x=>x.join('\t')).join('\n');}
function demoPayload(tool,input){input=input||{};
  if(tool==='get_recent_deals_by_code')return demoDealsByCode(input);
  if(tool==='get_recent_deals')return demoDealsByAddress(input);
  if(tool==='analyze_building'||tool==='analyze_building_by_code')return demoBuilding(input);
  if(tool==='analyze_address'||tool==='get_land_use')return demoParcel(input);
  if(tool==='search_place')return demoPlace(input);
  throw {code:'tool_error',message:'예시 자료가 준비되지 않은 조회예요.'};}

/* ---------- AI 가 꺼져 있을 때의 「예시 답변」: 어떤 모양의 답이 나오는지만 보여 준다 ---------- */
/* 공동중개 예시 보드. 사무소 이름 · 매물 모두 꾸며 낸 값이고 연락처는 넣지 않아요. */
function demoBoard(){const at=new Date().toISOString().slice(0,10),o=n=>({name:'',office:'예시공인중개사사무소 '+n,phone:''});
  return [{id:'demo1',office:o(1),by:'demo1',updatedAt:'',items:[{id:'d1',kind:'매매',type:'아파트',region:'예시구 예시1동',area:84.9,floor:'12층 / 20층',price:98000,rent:0,feat:'예시 매물 · 남향, 올수리',at},{id:'d2',kind:'전세',type:'빌라 · 연립',region:'예시구 예시2동',area:49.8,floor:'3층 / 5층',price:23000,rent:0,feat:'예시 매물 · 주차 1대',at}]},
    {id:'demo2',office:o(2),by:'demo2',updatedAt:'',items:[{id:'d3',kind:'월세',type:'오피스텔',region:'예시구 예시3동',area:29.7,floor:'7층 / 15층',price:1000,rent:65,feat:'예시 매물 · 풀옵션',at}]}];}
/* 등기부 권리분석 예시 원문. 사람 · 회사 · 주소 · 접수번호 모두 꾸며 낸 값이에요. */
const DEMO_REGISTRY=['[예시 문서 · 실제 등기사항증명서가 아니에요]','등기사항전부증명서(말소사항 포함) - 집합건물','[집합건물] '+DEMO_ADDR+' 예시빌라 제3층 제301호','【 표 제 부 】 (전유부분의 건물의 표시) 철근콘크리트구조 44.52㎡','【 갑 구 】 (소유권에 관한 사항)','1 소유권보존 2016년5월20일 제1000호 소유자 예시건설주식회사','2 소유권이전 2019년3월15일 제2000호 2019년2월10일 매매 소유자 김예시 거래가액 금310,000,000원','3 가압류 2025년9월1일 제3000호 2025년8월28일 예시지방법원의 가압류결정 청구금액 금30,000,000원 채권자 예시캐피탈주식회사','【 을 구 】 (소유권 이외의 권리에 관한 사항)','1 근저당권설정 2019년3월15일 제2001호 채권최고액 금240,000,000원 채무자 김예시 근저당권자 주식회사예시은행'].join('\n');
const DEMO_AI={
  registry:'## 위험도\n- 주의 — 근저당권 1건과 가압류 1건이 남아 있어요. 잔금 때 말소되는지 확인이 필요해요.\n## 표제부 요약\n- 예시구 예시동 1-1 예시빌라 제3층 제301호, 철근콘크리트구조, 전용 44.52㎡\n## 갑구(소유권)\n- 소유자 김예시(단독 소유), 2019년 매매로 취득\n- 가압류 1건(청구금액 3,000만 원) — 말소되지 않음\n## 을구(소유권 외)\n- 근저당권 1건(채권최고액 2억 4,000만 원, 예시은행)\n## 중개사 유의사항\n- 가압류는 잔금 전에 말소하는 조건을 특약에 넣어요.\n- 채권최고액과 보증금 합계가 시세의 몇 %인지 손님에게 숫자로 보여 줘요.\n## 추천 특약\n- 매도인은 잔금일까지 가압류와 근저당권을 말소하고, 말소하지 못하면 매수인은 계약을 해제할 수 있다.\n## 금액 조정 팁\n- 말소 비용과 중도상환수수료를 누가 낼지 미리 정해요.',
  taxHolding:'## 먼저 볼 것\n- 위 표에서 세금이 가장 크게 달라지는 해와 그 이유(공시가격 · 공제 · 세율)를 확인해요.\n## 검토할 선택지\n- 공동명의와 단독명의 가운데 어느 쪽이 유리한지 같은 조건으로 한 번 더 계산해 봐요.\n- 고령자 · 장기보유 세액공제 요건(나이 · 보유 기간)에 해당하는지 확인해요.\n- 세부담 상한이 적용되는 해에는 실제 고지액이 표보다 낮을 수 있어요.\n## 확인이 필요한 것\n- 개정 법령의 시행일과 시행령은 공포된 내용으로 다시 확인해요.\n- 최종 판단은 세무사와 상의해요.',
  radarWeek:'## 이번 주 한 줄\n- 최근 7일 거래가 그 앞 7일보다 늘었고, 중위 가격은 비슷한 수준이에요.\n## 눈에 띄는 거래\n- 예시마을 1단지 84㎡가 직전 최고가를 넘겨 거래됐어요.\n- 예시리버포레는 같은 면적 거래가 2건 이어졌어요.\n## 손님에게 전할 말\n- 거래가 몰린 단지와 조용한 단지의 차이를 표와 함께 보여 주세요.\n- 신고 자료는 계약일 기준으로 30일 안에 올라와 최근 일주일은 더 늘 수 있어요.',
  termsWrite:'1. 임대인은 잔금일까지 보일러와 수도 배관의 누수를 수리하고, 수리 내역을 사진과 영수증으로 임차인에게 보여 준다. 잔금일까지 수리하지 못하면 임차인은 수리비 견적액만큼 잔금 지급을 미룰 수 있다.\n2. 임대인은 계약일부터 잔금일 다음 날까지 이 주택에 새 근저당권 · 전세권을 설정하지 않는다. 이를 어기면 임차인은 계약을 해제할 수 있고 임대인은 받은 돈을 모두 돌려준다.\n3. 임차인은 계약이 끝나면 못 자국 등 통상의 사용으로 생긴 것을 뺀 나머지를 원래대로 돌려 놓는다. 원상회복 범위는 입주 때 함께 찍은 사진을 기준으로 한다.',
  termsReview:'## 총평\n- 누가 · 언제까지 · 무엇을 하는지는 대체로 적혀 있지만, 지켰는지 확인하는 방법과 어겼을 때의 효과가 빠진 문장이 있어요.\n## 문장별 의견\n- 1번: 「조속히」 대신 날짜를 적어요. 확인 방법(등기사항증명서 제출)을 더하면 좋아요.\n- 2번: 한쪽에만 불리한 내용으로 볼 수 있어요. 상대방의 의무도 함께 적어요.\n## 고쳐 쓴 문안\n- 매도인은 잔금일까지 근저당권을 말소하고 말소된 등기사항증명서를 매수인에게 건넨다. 말소하지 못하면 매수인은 계약을 해제할 수 있다.',
  tradeArea:'## 상권 한 줄\n- 음식 · 소매 비중이 높은 생활형 상권이에요(예시).\n## 경쟁\n- 같은 업종 점포가 반경 500m 안에 여러 곳 있어요. 차별점(메뉴 · 가격 · 영업시간)을 정해야 해요.\n## 배후 수요\n- 배후 주택 거래는 간접 지표예요. 유동인구 · 매출 자료는 없으니 현장에서 시간대별로 확인해요.\n## 현장에서 확인할 것\n- 점심 · 저녁 통행량, 주차, 간판이 보이는 방향, 권리금과 임대 조건',
  landPlans:'## 1안 — 근린생활시설 + 주택\n- 1~2층 근린생활시설, 위층 다세대주택. 건폐율 · 용적률 한도 안에서 계획해요.\n- 확인할 것: 주차대수, 일조 사선, 도로 폭\n## 2안 — 다세대주택\n- 전 층 주택. 세대 수는 주차대수에 맞춰 정해요.\n- 확인할 것: 조례 용적률, 대지 안의 공지\n## 3안 — 근린생활시설\n- 임대 수요가 확인되는 업종 위주로 계획해요.\n- 확인할 것: 용도 제한, 건축선, 지구단위계획 지침',
  landBrief:'안녕하세요. 문의하신 토지를 확인한 내용으로 정리해 드려요(예시).\n\n- 용도지역과 규제: 위 표에 정리한 그대로예요. 토지거래허가구역 · 지구단위계획 해당 여부를 함께 봤어요.\n- 지을 수 있는 규모: 법정 상한 기준 어림값이고, 실제 한도는 조례가 정해요.\n- 확인이 더 필요한 것: 도로 접면, 조례 건폐율 · 용적률, 인허가 가능 여부\n\n자세한 내용은 토지이용계획확인서 원본과 함께 설명드리겠습니다.'
};
