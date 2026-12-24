/* ==========================================================================
   토지 · 상권 분석 도구
   - trade-area     상권분석 (업종 분포 · 배후 수요 · 손익분기 · 입지 점검 · AI 브리핑)
   - presale        청약정보 · 시세비교 (시세 비교 · 가점 계산 · 청약 일정 · 경쟁률 순위)
   - land-proposal  AI 토지이용계획 확인서 · 브리핑 (예전 「필지 규제 확인」을 이어받음)
   최상위 이름은 ld 로 시작한다.
   ========================================================================== */
const LD_PY=3.3058;
const ldN=v=>{const n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:0;};
const ldFix=(v,d)=>isFinite(v)?(+v).toFixed(d==null?1:d).replace(/\.0+$/,''):'–';
const ldCol=(head,...keys)=>{for(const k of keys){let i=head.findIndex(h=>h.includes(k)&&!h.includes('코드'));if(i>=0)return i;}
  for(const k of keys){const i=head.findIndex(h=>h.includes(k));if(i>=0)return i;}return -1;};
/* 칸이 많은 표: 좁은 화면에서는 칸을 찌그러뜨리지 않고 표 안에서 옆으로 민다 */
const ldWide=(t,w)=>{t.classList.add('ld-wide');if(w)t.style.setProperty('--ld-w',w+'px');return t;};
function ldHav(aLat,aLng,bLat,bLng){const R=6371000,r=Math.PI/180,dLa=(bLat-aLat)*r,dLo=(bLng-aLng)*r;
  const h=Math.sin(dLa/2)**2+Math.cos(aLat*r)*Math.cos(bLat*r)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h));}
/* 1024px 아래에서는 입력 칸이 결과 위에 놓여요 → 「왼쪽」이라고 부르면 틀려요 */
const ldSide=()=>window.matchMedia&&!matchMedia('(min-width:1024px)').matches?'위':'왼쪽';
const ldPeriod=m=>{m=+m||0;return m>=12&&m%12===0?(m/12)+'년':m+'개월';};
/* 실거래 커넥터의 동 거르개는 법정동 이름이 꼭 같아야 걸린다 (「염리」 → 0건) */
const LD_DONG_TIP='동 이름은 법정동 이름 그대로 끝까지 적어 주세요. 예: 염리동 · 양서면 대심리';
const ldAiNote=()=>$('p',{class:'hint warn',text:'AI가 쓴 글이에요. 위에 모은 숫자만 근거로 쓰게 했지만, 손님에게 전하기 전에 사실과 맞는지 꼭 읽어 보세요.'});
const ldInp=(id,ph,val,onIn,extra)=>$('input',Object.assign({class:'inp',id,type:'text',placeholder:ph||'',value:val==null?'':val,autocomplete:'off',oninput(e){onIn&&onIn(e.target.value);}},extra||{}));
const ldNumIn=(id,label,val,unit,onIn,ph)=>field(label,$('div',{class:'ld-unit'},$('input',{class:'inp',id,type:'number',min:0,step:'any',inputmode:'decimal',placeholder:ph||'',value:val===0||val?val:'',oninput(e){onIn(e.target.value===''?'':Math.max(0,+e.target.value||0));}}),$('span',{class:'t1 muted',text:unit})),id);

/* ---------- 큰 CSV를 조각으로 읽기 (따옴표 안 쉼표 · 줄바꿈 처리, 조각마다 화면에 차례를 넘김) ---------- */
async function ldStreamCsv(file,onRow,onProg){
  const CH=4<<20;let enc='utf-8';
  try{new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(await file.slice(0,Math.min(file.size,1<<16)).arrayBuffer()),{stream:true});}catch(e){enc='euc-kr';}
  const dec=new TextDecoder(enc);let re=null,q=false,cell='',row=[],n=0,stop=false;
  const emit=()=>{if(row.length>1||row[0]!==''){if(onRow(row,n++)===false)stop=true;}row=[];};
  for(let off=0;off<file.size&&!stop;off+=CH){
    const text=dec.decode(new Uint8Array(await file.slice(off,off+CH).arrayBuffer()),{stream:true});
    if(!re){const nl=text.indexOf('\n'),first=nl<0?text:text.slice(0,nl),c=d=>first.split(d).length;
      const delim=c('|')>c(',')&&c('|')>c('\t')?'\\|':c('\t')>c(',')?'\\t':',';re=new RegExp('["\\n'+delim+']','g');}
    let i=0;
    while(i<text.length&&!stop){
      if(q){const j=text.indexOf('"',i);
        if(j<0){cell+=text.slice(i);i=text.length;}
        else{cell+=text.slice(i,j);if(text[j+1]==='"'){cell+='"';i=j+2;}else{q=false;i=j+1;}}}
      else{re.lastIndex=i;const m=re.exec(text);
        if(!m){cell+=text.slice(i);i=text.length;}
        else{const j=m.index,ch=text[j];cell+=text.slice(i,j);i=j+1;
          if(ch==='"')q=true;
          else if(ch==='\n'){if(cell.charCodeAt(cell.length-1)===13)cell=cell.slice(0,-1);row.push(cell);cell='';emit();}
          else{row.push(cell);cell='';}}}
    }
    if(onProg)onProg(Math.min(1,(off+CH)/file.size),n);
    await wait(0);
  }
  if(!stop&&(cell||row.length)){row.push(cell);emit();}
  return n;}

/* ==========================================================================
   도구 · 상권분석
   ========================================================================== */
const LD_SHOP_CAP=150000;
function ldShopCols(head){const c={name:ldCol(head,'상호명','상호','업소명','점포명','가게','업체명','이름'),branch:ldCol(head,'지점명','지점'),
  c1:ldCol(head,'상권업종대분류명','대분류명','대분류'),c2:ldCol(head,'상권업종중분류명','중분류명','중분류'),c3:ldCol(head,'상권업종소분류명','소분류명','소분류'),
  gu:ldCol(head,'시군구명','시군구','자치구','구군'),dong:ldCol(head,'행정동명','법정동명','행정동','법정동','읍면동','동'),addr:ldCol(head,'도로명주소','지번주소','주소'),lng:ldCol(head,'경도','lng','lon'),lat:ldCol(head,'위도','lat')};
  if(c.c1<0&&c.c2<0&&c.c3<0)c.c2=ldCol(head,'업종','업태','분류');   /* 「업종」 한 칸만 있는 표 */
  return c;}
/* 줄을 받아 필요한 칸만 담는다. guFilter 가 있으면 그 시군구만, 없으면 한도까지 */
function ldShopReader(guFilter){let head=null,col=null,total=0,over=false;const rows=[],guCnt=new Map(),pool=new Map();
  const I=s=>{s=String(s==null?'':s).trim();const v=pool.get(s);if(v!==undefined)return v;pool.set(s,s);return s;};
  return {onRow(r){
      if(!head){head=r.map(h=>String(h).replace(/^\ufeff/,'').trim());col=ldShopCols(head);return col.c1>=0||col.c2>=0||col.c3>=0;}
      total++;const gu=col.gu>=0?I(r[col.gu]):'';guCnt.set(gu,(guCnt.get(gu)||0)+1);
      if(guFilter!=null&&gu!==guFilter)return;
      if(rows.length>=LD_SHOP_CAP){over=true;return;}
      const g=k=>col[k]>=0?I(r[col[k]]):'';
      rows.push({n:col.name>=0?String(r[col.name]||'').trim():'',b:col.branch>=0?String(r[col.branch]||'').trim():'',c1:g('c1'),c2:g('c2'),c3:g('c3'),gu,dong:g('dong'),
        addr:col.addr>=0?String(r[col.addr]||'').trim():'',lat:col.lat>=0?+r[col.lat]||0:0,lng:col.lng>=0?+r[col.lng]||0:0});},
    result:()=>({head,col,rows,guCnt,total,over})};}
const LD_SITE=[
  ['see','길에서 간판과 입구가 잘 보여요','모퉁이 자리인지, 앞면 폭이 넓은지, 가로수나 전봇대가 가리지 않는지 봐요'],
  ['walk','걸어서 오기 쉬워요','횡단보도 · 정류장 · 역 출구에서 바로 닿고, 계단이나 턱이 없는지 봐요'],
  ['flow','사람이 다니는 길 쪽에 있어요','출퇴근 · 통학 · 장보기 동선이 가게 앞을 지나는지, 요일과 시간대를 바꿔 직접 세어 봐요'],
  ['park','차를 댈 곳이 있어요','건물 주차장이나 걸어서 닿는 공영주차장이 있는지 봐요'],
  ['rival','같은 업종 점포 수와 거리를 확인했어요','「업종 분포」 탭의 경쟁 점포 수와 반경 안 점포 수를 봐요'],
  ['mate','손님을 함께 끌어 줄 업종이 옆에 있어요','병원 옆 약국, 학원가 분식집처럼 서로 돕는 업종이 있는지 봐요'],
  ['home','배후 세대 · 직장 · 학교 수요를 확인했어요','「배후 수요」 탭의 거래 자료와 현장을 함께 봐요'],
  ['use','건축물대장의 용도가 하려는 업종에 맞아요','근린생활시설 1종 · 2종 구분과 면적 기준을 봐요. 맞지 않으면 용도변경이 필요해요','건축법 시행령 별표 1'],
  ['edu','학교 근처 금지 업종이 아니에요','학교 경계에서 200m 안은 교육환경보호구역이라 업종에 따라 영업할 수 없어요','교육환경 보호에 관한 법률 제8조 · 제9조'],
  ['permit','영업 신고 · 허가 요건을 확인했어요','정화조 용량, 소방 · 다중이용업 시설, 위생교육 같은 업종별 요건을 구청에 확인해요'],
  ['viol','건축물대장에 위반건축물 표시가 없어요','위반건축물이면 영업 신고가 막힐 수 있어요'],
  ['lease','임대차 조건과 보호 범위를 확인했어요','보증금 · 월세 · 관리비 · 권리금 · 계약 기간과, 환산보증금이 보호 범위 안인지 봐요','상가건물 임대차보호법 제2조'],
  ['fit','전기 용량 · 급배수 · 환기 · 간판 자리를 확인했어요','업종에 필요한 설비를 넣을 수 있는지 봐요']];
const LD_BE0={dep:3000,rent:200,mng:20,prem:3000,setup:5000,labor:300,etc:100,cogs:40,ticket:8000,days:26,goal:300,sales:''};
/* 원가율 100%면 공헌이익이 0이라 손익분기가 없고, 객단가 · 영업일이 0이면 하루 손님 수를 낼 수 없다 → null 로 돌려 화면이 「–」와 이유를 보이게 */
function ldBep(b){const p=k=>Math.max(0,+b[k]||0),fixed=p('rent')+p('mng')+p('labor')+p('etc'),m=1-Math.min(100,p('cogs'))/100,ok=m>0;
  const bep=ok?fixed/m:null,goalSales=ok?(fixed+p('goal'))/m:null,days=Math.min(31,p('days')),ticket=p('ticket');
  const invest=p('dep')+p('prem')+p('setup'),sunk=p('prem')+p('setup'),rentAll=p('rent')+p('mng');
  const guests=v=>v!=null&&days>0&&ticket>0?v*1e4/days/ticket:null;
  const at=sales=>{const profit=sales*m-fixed;return {sales,profit,rentShare:sales>0?rentAll/sales:null,payback:profit>0?sunk/profit:null};};
  return {fixed,m,ok,bep,goalSales,days,ticket,daySales:bep!=null&&days>0?bep/days:null,dayGuests:guests(bep),goalGuests:guests(goalSales),invest,sunk,rentAll,rentShareBep:bep>0?rentAll/bep:null,at};}

function toolTradeArea({side,main}){
  let tab=store.get('trade-area.tab','shops');
  const F={};                                   /* AI 브리핑에 넘길 숫자 */
  const box=$('div',{class:'stack'}),ui={};
  side.append(segTabs([['shops','업종 분포'],['demand','배후 수요'],['bep','손익분기'],['site','입지 점검'],['ai','AI 브리핑']],tab,k=>{tab=k;store.set('trade-area.tab',k);draw();}),box);
  function draw(){({shops:tabShops,demand:tabDemand,bep:tabBep,site:tabSite,ai:tabAi})[tab]();}

  /* ---------- 업종 분포 ---------- */
  let D=null,srcFile=null,gu='',dong='',mine=store.get('trade-area.mine',''),center=null,cErr=null;
  function tabShops(){
    if(!ui.shops){
      const file=$('input',{type:'file',id:'ld-ta-file',accept:'.csv,.tsv,.txt,.xlsx',hidden:true,onchange(e){const f=e.target.files[0];e.target.value='';if(f)loadFile(f,null);}});
      const ta=$('textarea',{class:'inp',id:'ld-ta-paste',spellcheck:'false',placeholder:'상가 목록 표를 붙여 넣으세요. 첫 줄은 열 이름(상호명, 상권업종대분류명, 행정동명 …)이어야 해요.'});
      ui.sel=$('div',{class:'stack',hidden:true});ui.src=$('p',{class:'t1 muted',style:'margin:0',role:'status',hidden:true});
      ui.shops=$('div',{class:'stack'},
        $('button',{type:'button',class:'btn btn-primary',text:'상가정보 CSV 고르기',onclick:()=>file.click()}),file,
        field('또는 표를 붙여 넣기',ta,'ld-ta-paste'),$('button',{type:'button',class:'btn',text:'붙여 넣은 표 집계하기',onclick(){if(ta.value.trim())loadText(ta.value);else ta.focus();}}),
        demoTry(()=>loadDemo(),'예시 상가 자료로 해 보기'),
        ui.src,ui.sel,
        $('p',{class:'hint',text:'자료는 공공데이터포털(www.data.go.kr)의 「소상공인시장진흥공단_상가(상권)정보」를 시 · 도별 CSV로 받아 쓰면 돼요. 파일은 이 브라우저 안에서만 읽고 어디에도 보내지 않아요.'}),
        $('a',{class:'btn',href:'https://www.data.go.kr',target:'_blank',rel:'noopener',text:'공공데이터포털 열기'}));
    }
    box.replaceChildren(ui.shops);
    if(D)drawShops();else{note(main,'상가정보 파일을 넣으면 동마다 어떤 업종이 몇 곳인지 세어 드려요. 내 업종을 적으면 경쟁 점포 수와, 기준 주소에서 반경 250 · 500 · 1,000m 안 점포 수도 볼 수 있어요. 이 페이지에는 상가 업소 자료가 연결돼 있지 않아서 파일을 직접 넣어야 해요.');
      const st=main.querySelector('.state');if(st)st.append(demoTry(()=>loadDemo(),'예시 상가 자료로 해 보기'));}
  }
  /* 예시 상가 자료: 꾸며 낸 점포 목록(js/demo.js)을 붙여 넣은 표처럼 집계하고, 내 업종 · 기준 주소도 예시 값으로 채운다 */
  function loadDemo(){if(typeof demoShopsTable!=='function')return;mine='커피';store.set('trade-area.mine',mine);loadText(demoShopsTable());
    if(D){ui.src.textContent='지금 보는 자료: 예시 상가 자료(꾸며 낸 점포) · '+cnt(D.total)+'곳';setCenter(DEMO_ADDR);}}
  async function loadFile(f,guFilter){
    /* 압축 파일: 엑셀이면 표로 읽고, 공공데이터포털 묶음(.zip)이면 풀어서 넣으라고 알린다 */
    if(LC.isZip(await f.slice(0,8).arrayBuffer())){let t='';try{busy(main,f.name+'을 읽는 중이에요');t=await readFileText(f);}catch(e){}
      if(!t){note(main,/\.zip$/i.test(f.name)?'압축 파일이에요. 압축을 풀면 시 · 도별 CSV가 나와요. 우리 지역 CSV 하나를 골라 넣어 주세요.':'엑셀 파일을 읽지 못했어요. CSV로 저장해 넣어 주세요.');return;}loadText(t);return;}
    srcFile=f;busy(main,f.name+'을 읽는 중이에요');const st=main.querySelector('.state span');
    try{const rd=ldShopReader(guFilter);await ldStreamCsv(f,rd.onRow,(p,n)=>{if(st)st.textContent=f.name+'을 읽는 중이에요 · '+Math.round(p*100)+'% · '+cnt(n)+'줄';});done(rd.result(),guFilter);}
    catch(e){console.error(e);note(main,'파일을 읽지 못했어요. CSV로 저장한 파일인지 확인해 주세요.');}}
  function loadText(text){srcFile=null;const t=parseTable(text);if(t.length<2){note(main,'줄이 너무 적어요. 열 이름 줄과 점포 줄이 함께 있어야 해요.');return;}
    const rd=ldShopReader(null);for(const r of t){if(rd.onRow(r)===false)break;}done(rd.result(),null);}
  function done(r,guFilter){
    ui.src.hidden=true;
    if(!r.head||!(r.col.c1>=0||r.col.c2>=0||r.col.c3>=0)){D=null;ui.sel.hidden=true;note(main,'업종 열을 찾지 못했어요. 「상권업종대분류명」 「상권업종중분류명」이나 「업종」 같은 열 이름이 있어야 해요. 찾은 열: '+((r.head||[]).slice(0,8).join(', ')||'없음'));return;}
    if(!r.total){D=null;ui.sel.hidden=true;note(main,'점포 줄이 없어요. 열 이름 아래에 자료가 있는지 확인해 주세요.');return;}
    D=r;gu=guFilter||'';dong='';center=null;cErr=null;D.filtered=guFilter!=null;
    ui.src.hidden=false;ui.src.textContent='지금 보는 자료: '+(srcFile?srcFile.name:'붙여 넣은 표')+' · '+cnt(r.total)+'곳';
    if(guFilter==null&&r.over&&r.col.gu>=0&&srcFile){gu='';D.pick=true;}
    drawSel();drawShops();}
  function drawSel(){const gus=[...D.guCnt].filter(x=>x[0]).sort((a,b)=>b[1]-a[1]);
    const inGu=D.rows.filter(r=>!gu||r.gu===gu),dongs=[...groupBy(inGu.filter(r=>r.dong),r=>r.dong)].map(([k,v])=>[k,v.length]).sort((a,b)=>a[0].localeCompare(b[0],'ko'));
    const reload=D.pick||D.filtered;   /* 큰 파일은 시군구를 바꿀 때마다 그곳만 다시 읽는다 */
    const guSel=gus.length>1?$('select',{class:'inp',id:'ld-ta-gu',onchange(e){const v=e.target.value;if(reload){if(v&&srcFile)loadFile(srcFile,v);}else{gu=v;dong='';drawSel();drawShops();}}},
      reload?(D.pick?$('option',{value:'',text:'시군구를 골라 주세요'}):null):$('option',{value:'',text:'전체 '+cnt(D.total)+'곳'}),gus.map(([k,n])=>$('option',{value:k,text:k+' '+cnt(n)+'곳',selected:k===gu}))):null;
    const dongSel=$('select',{class:'inp',id:'ld-ta-dong',onchange(e){dong=e.target.value;drawShops();}},$('option',{value:'',text:'모든 동'}),dongs.map(([k,n])=>$('option',{value:k,text:k+' '+cnt(n)+'곳',selected:k===dong})));
    const my=ldInp('ld-ta-mine','예: 커피, 치킨, 미용실',mine,v=>{mine=v.trim();store.set('trade-area.mine',mine);clearTimeout(my._t);my._t=setTimeout(drawShops,250);});
    const ca=ldInp('ld-ta-center','예: 서울 마포구 염리동 45',center?center.addr:store.get('trade-area.center',''),null,{'data-demo':'addr'});
    ui.sel.hidden=false;
    ui.sel.replaceChildren(guSel?field('시군구',guSel,'ld-ta-gu'):null,D.pick?null:field('동',dongSel,'ld-ta-dong'),D.pick?null:field('내 업종 (쉼표로 여러 개)',my,'ld-ta-mine'),
      D.pick?null:$('form',{class:'stack',style:'gap:8px',onsubmit(e){e.preventDefault();setCenter(ca.value.trim());}},field('기준 주소 (반경 안 점포 세기)',ca,'ld-ta-center'),$('button',{type:'submit',class:'btn',text:'반경 안 점포 세기'})));}
  async function setCenter(addr){if(!addr)return;if(!D.rows.some(r=>r.lat&&r.lng)){toast('이 자료에는 경도 · 위도 열이 없어서 반경을 셀 수 없어요');return;}
    store.set('trade-area.center',addr);cErr=null;center={addr,loading:true};drawShops();
    try{const p=await analyzeAddress(addr);if(p&&p._book&&!p['위도']){center=null;cErr={book:p['정제주소']||addr,msg:'적어 둔 장부에 위도 · 경도가 없어요. 지도에서 좌표를 확인해 적으면 반경을 셀 수 있어요.'};}
      else if(!p||!p['위도']){center=null;cErr={msg:'이 주소의 좌표를 찾지 못했어요. 시 · 구 · 동과 번지를 모두 넣어 주세요.'};}
      else center={addr:p['정제주소']||addr,lat:+p['위도'],lng:+p['경도']};}
    catch(e){center=null;cErr=e;}
    drawShops();}
  const kws=()=>mine.split(/[,，]/).map(s=>s.trim().toLowerCase()).filter(Boolean);
  function drawShops(){
    if(D.pick){const gus=[...D.guCnt].filter(x=>x[0]).sort((a,b)=>b[1]-a[1]);
      main.replaceChildren(tiles([['파일의 점포 수',cnt(D.total)+'곳'],['시군구',cnt(gus.length)+'곳']]),
        panel('시군구를 골라 주세요','파일이 커서 한 번에 '+cnt(LD_SHOP_CAP)+'곳까지만 담아요. 시군구를 고르면 그곳만 다시 읽어요.',
          $('div',{class:'chips'},gus.slice(0,60).map(([k,n])=>$('button',{type:'button',class:'chip',text:k+' '+cnt(n),onclick(){if(srcFile)loadFile(srcFile,k);}})))));return;}
    const K=kws(),isMine=r=>K.length&&K.some(k=>(r.c2+' '+r.c3+' '+r.n).toLowerCase().includes(k));
    const base=D.rows.filter(r=>(!gu||r.gu===gu)&&(!dong||r.dong===dong));
    if(!base.length){main.replaceChildren($('div',{class:'card state'},$('span',{text:'고른 범위에 점포가 없어요. 시군구나 동을 바꿔 주세요.'})));return;}
    const by=k=>[...groupBy(base,r=>r[k]||'분류 없음')].map(([n,v])=>[n,v.length]).sort((a,b)=>b[1]-a[1]);
    const c1=by('c1'),c2rows=[...groupBy(base,r=>(r.c1||'분류 없음')+'|'+(r.c2||'분류 없음'))].map(([k,v])=>({c1:k.split('|')[0],c2:k.split('|')[1],n:v.length,share:v.length/base.length})).sort((a,b)=>b.n-a.n);
    const fr=base.filter(r=>r.b).length,my=K.length?base.filter(isMine):[];
    const where=[gu,dong].filter(Boolean).join(' ')||'전체';
    F.shops={where,total:base.length,kinds:c2rows.length,top:c2rows.slice(0,8).map(x=>x.c2+' '+x.n+'곳'),c1:c1.slice(0,6).map(x=>x[0]+' '+x[1]+'곳'),branchShare:D.col.branch>=0?fr/base.length:null,
      mine:K.length?{kw:K.join(', '),n:my.length,share:my.length/base.length}:null};
    const t=ldWide(table([{label:'대분류',get:x=>x.c1},{label:'중분류',get:x=>x.c2},{label:'점포 수',get:x=>x.n,num:1,fmt:cnt},{label:'비중',get:x=>x.share,num:1,fmt:pct}],c2rows,{sort:2,limit:30}),380);
    const out=[tiles([['점포 수',cnt(base.length)+'곳',where],['업종 수(중분류)',cnt(c2rows.length)+'개'],['가장 많은 업종',c2rows[0].c2,cnt(c2rows[0].n)+'곳 · '+pct(c2rows[0].share)],
        D.col.branch>=0?['지점명이 있는 점포',pct(fr/base.length),'프랜차이즈 추정']:null,K.length?['내 업종 점포',cnt(my.length)+'곳',pct(my.length/base.length)]:null]),
      D.over?$('p',{class:'hint warn',text:'파일이 커서 앞에서부터 '+cnt(LD_SHOP_CAP)+'곳만 담았어요. 시군구를 고르면 그곳만 다시 읽어 빠짐없이 볼 수 있어요.'}):null];
    if(D.col.c1>=0)out.push(panel('대분류별 점포 수',where+' · 막대가 길수록 점포가 많아요',barlist(c1.slice(0,12),v=>cnt(v)+'곳')));
    out.push(panel('업종별 점포 수','중분류 기준',tools(copyBtn(t)),barlist(c2rows.slice(0,15).map(x=>[x.c2,x.n]),v=>cnt(v)+'곳'),$('div',{style:'height:14px'}),t));
    if(K.length){const md=[...groupBy(my,r=>r.dong||'동 표기 없음')].map(([k,v])=>[k,v.length]).sort((a,b)=>b[1]-a[1]);
      const mt=ldWide(table([{label:'상호',get:x=>x.n+(x.b?' '+x.b:'')},{label:'업종',get:x=>x.c3||x.c2},{label:'동',get:x=>x.dong},{label:'주소',get:x=>x.addr}],my,{limit:10}),620);
      out.push(panel('내 업종 경쟁 점포','「'+K.join(', ')+'」가 업종 이름이나 상호에 들어간 점포 '+cnt(my.length)+'곳',tools(copyBtn(mt)),
        my.length?[!dong&&md.length>1?barlist(md.slice(0,10),v=>cnt(v)+'곳'):null,!dong&&md.length>1?$('div',{style:'height:14px'}):null,mt]:$('p',{class:'muted',text:'맞는 점포가 없어요. 업종 이름을 더 짧게 적어 보세요. 예: 「커피」 「치킨」'})));}
    out.push(radiusPanel(isMine,K));
    out.push($('p',{class:'hint',text:'점포 수는 넣은 파일의 기준일 그대로예요. 폐업 · 개업이 늦게 반영될 수 있어요. 지점명이 있는 점포는 프랜차이즈일 가능성이 높다는 뜻이고, 가맹 여부를 확인한 것은 아니에요.'}));
    main.replaceChildren(...out);}
  function radiusPanel(isMine,K){
    if(cErr)return panel('반경 안 점포',null,$('p',{class:'muted',text:cErr.msg||errText(cErr)}),cErr.book?$('div',{class:'chips',style:'margin-top:10px'},$('button',{type:'button',class:'btn btn-primary',text:'좌표 적어 넣기',onclick(){LINK.openBook({addr:cErr.book,tab:'p'},()=>setCenter(store.get('trade-area.center','')));}})):cErr.msg?null:demoOffer(cErr,()=>setCenter(store.get('trade-area.center','')),true));
    if(!center)return panel('반경 안 점포',null,$('p',{class:'muted',text:D.rows.some(r=>r.lat&&r.lng)?ldSide()+'에 기준 주소를 넣으면 반경 250 · 500 · 1,000m 안 점포 수를 세어 드려요.':'이 자료에는 경도 · 위도 열이 없어서 반경을 셀 수 없어요.'}));
    if(center.loading)return panel('반경 안 점포',null,$('div',{class:'state',role:'status'},$('i',{class:'spin'}),$('span',{text:'기준 주소의 좌표를 찾는 중이에요'})));
    const pts=[];for(const r of D.rows){if(!r.lat||!r.lng)continue;if(Math.abs(r.lat-center.lat)>0.012||Math.abs(r.lng-center.lng)>0.016)continue;const d=ldHav(center.lat,center.lng,r.lat,r.lng);if(d<=1000)pts.push({r,d,m:isMine(r)});}
    const cntIn=(R,m)=>pts.filter(p=>p.d<=R&&(!m||p.m)).length;
    F.radius={addr:center.addr,all:[250,500,1000].map(R=>R+'m '+cntIn(R)+'곳'),mine:K.length?[250,500,1000].map(R=>R+'m '+cntIn(R,1)+'곳'):null};
    const W=400,C=200,SC=180/1000,kx=Math.cos(center.lat*Math.PI/180)*111320,ky=110540;
    const svg=S('svg',{class:'ld-plot',viewBox:'0 0 '+W+' '+W,role:'img','aria-label':'기준 주소에서 반경 1,000m 안 점포 분포. 전체 '+cntIn(1000)+'곳'+(K.length?', 내 업종 '+cntIn(1000,1)+'곳':'')});
    [[1000,'1,000m'],[500,'500m'],[250,'250m']].forEach(([R,l])=>svg.append(S('circle',{cx:C,cy:C,r:R*SC,style:'fill:none;stroke:var(--line-2);stroke-width:1;stroke-dasharray:3 4'}),S('text',{x:C,y:C-R*SC+13,'text-anchor':'middle'},l)));
    const draw=pts.length>4000?pts.filter((p,i)=>p.m||i%Math.ceil(pts.length/4000)===0):pts;
    const xy=p=>[C+(p.r.lng-center.lng)*kx*SC,C-(p.r.lat-center.lat)*ky*SC];
    draw.filter(p=>!p.m).forEach(p=>{const [x,y]=xy(p);svg.append(S('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:1.7,style:'fill:var(--faint);opacity:.55'}));});
    draw.filter(p=>p.m).forEach(p=>{const [x,y]=xy(p);svg.append(S('rect',{x:(x-3.5).toFixed(1),y:(y-3.5).toFixed(1),width:7,height:7,style:'fill:var(--accent);stroke:var(--panel);stroke-width:1.2'}));});
    svg.append(S('path',{d:'M'+(C-8)+' '+C+'H'+(C+8)+'M'+C+' '+(C-8)+'V'+(C+8),style:'stroke:var(--fg);stroke-width:2.2;stroke-linecap:round'}));
    const rows=[250,500,1000].map(R=>({R,all:cntIn(R),mine:cntIn(R,1)}));
    return panel('반경 안 점포',center.addr+' 기준 · 직선거리',
      $('div',{class:'ld-fig'},$('div',null,svg,$('div',{class:'ld-legend'},$('span',{text:'십자 = 기준 주소'}),$('span',{text:'작은 점 = 모든 점포'}),K.length?$('span',{text:'네모 = 내 업종'}):null)),
        table([{label:'반경',get:x=>x.R,num:1,fmt:v=>cnt(v)+'m'},{label:'모든 점포',get:x=>x.all,num:1,fmt:v=>cnt(v)+'곳'},K.length?{label:'내 업종',get:x=>x.mine,num:1,fmt:v=>cnt(v)+'곳'}:null].filter(Boolean),rows)),
      $('p',{class:'hint',style:'margin-top:12px',text:'지도 없이 좌표만으로 그린 분포예요. 위가 북쪽이고, 길 · 건물 · 하천은 나타나지 않아요. 반경은 고른 동과 상관없이 읽어 들인 점포 전체에서 세요'+(D.filtered?'(큰 파일은 고른 시군구 안에서만).':'.')+(pts.length>draw.length?' 점이 많아 일부만 그렸어요(수는 전부 셌어요).':'')}));}

  /* ---------- 배후 수요 ---------- */
  let demand=null;
  function tabDemand(){
    if(!ui.demand){const rp=regionPicker('ld-td'),dg=ldInp('ld-td-dong','선택 · 예: 염리동',store.get('trade-area.ddong',''),v=>store.set('trade-area.ddong',v.trim())),mo=chips('기간',[[3,'3개월'],[6,'6개월'],[12,'1년']],6);
      ui.rp=rp;ui.dg=dg;ui.mo=mo;
      ui.demand=$('form',{class:'stack',onsubmit(e){e.preventDefault();runDemand();}},field('지역',rp.el),field('동 (비우면 구 전체)',dg,'ld-td-dong'),$('p',{class:'t1 muted ld-sub',text:LD_DONG_TIP}),field('기간',mo.el),
        $('button',{type:'submit',class:'btn btn-primary',text:'배후 수요 보기'}),
        $('p',{class:'hint',text:'주택 실거래로 본 간접 지표예요. 인구 · 세대수 · 유동인구 자료는 이 페이지에 연결돼 있지 않아요.'}));}
    box.replaceChildren(ui.demand);
    if(demand)drawDemand();else note(main,'상가 둘레에 어떤 집이 얼마나 거래되는지 봐요. 아파트 · 오피스텔 · 연립다세대의 거래 건수, 단지 수, 중위 매매가와 전세가, 연식, 면적대를 모아요.');
  }
  async function runDemand(){const reg=ui.rp.get(),dg=ui.dg.value.trim(),months=ui.mo.get();busy(main,reg.name+(dg?' '+dg:'')+' 실거래를 모으는 중이에요');
    try{const types=[['아파트','아파트'],['오피스텔','오피스텔'],['연립다세대','연립 · 다세대']],res=[];let shrunk=false,firstErr=null,fileErr=null;
      await pool(types,2,async([ty,label])=>{try{const r=await getDealsFit({code:reg.code,months,trade:'전체',type:ty,dong:dg||undefined});if(r.months<months)shrunk=true;
          const s=summarize(r.deals),names=new Set(r.deals.map(d=>d.name));res.push({ty,label,s,deals:r.deals,names:names.size,months:r.months});}
        catch(e){if(!firstErr)firstErr=e;if(e&&e.code==='no_file')fileErr=e;}});
      if(!res.length)throw firstErr||{code:'unknown'};
      res.sort((a,b)=>types.findIndex(t=>t[0]===a.ty)-types.findIndex(t=>t[0]===b.ty));
      demand={where:reg.name+(dg?' '+dg:''),gu:reg.name,dong:dg,months,res,shrunk,fileErr,partial:res.length<types.length,missing:types.filter(t=>!res.some(r=>r.ty===t[0])).map(t=>t[1])};drawDemand();}
    catch(e){fail(main,e,runDemand);}}
  function drawDemand(){const {where,res}=demand,all=res.flatMap(r=>r.deals),sale=all.filter(d=>d.kind==='매매'),rent=all.filter(d=>d.kind!=='매매');
    const per0='최근 '+ldPeriod(demand.months),gotM=[...new Set(res.map(r=>r.months))],per=gotM.length===1?'최근 '+ldPeriod(gotM[0]):'유형마다 받은 기간이 달라요';
    const miss=demand.partial?$('div',{class:'stack',style:'gap:8px'},$('p',{class:'hint warn',text:(demand.missing||[]).join(' · ')+(demand.fileErr?' 거래는 넣어 둔 파일에 없어서 뺐어요. 그 종류의 파일을 더 넣으면 함께 세어 드려요.':' 거래는 불러오지 못해서 뺐어요. 잠시 뒤 「배후 수요 보기」를 다시 눌러 주세요.')}),demand.fileErr?demoOffer(demand.fileErr,runDemand,true):null):null;
    if(!all.length){F.demand=null;main.replaceChildren($('div',{class:'card state ld-empty'},$('span',{text:demand.dong?where+'에서 '+per0+' 동안 신고된 주택 거래를 찾지 못했어요. 동 이름은 실거래 신고의 법정동 이름과 꼭 같아야 해요(예: 「염리」가 아니라 「염리동」, 읍 · 면 지역은 「양서면 대심리」). 이름을 고치거나 동을 비워 '+demand.gu+' 전체로 보세요.':where+'에서 '+per0+' 동안 신고된 주택 거래가 없어요. 기간을 늘려 보세요.'}),
        demand.dong?$('button',{type:'button',class:'btn',text:demand.gu+' 전체로 보기',onclick(){ui.dg.value='';store.set('trade-area.ddong','');runDemand();}}):null),
      miss);return;}
    const apt=res.find(r=>r.ty==='아파트'),bands=[...groupBy(sale,d=>band(d.area))].map(([k,v])=>[k,v.length]).sort((a,b)=>b[1]-a[1]);
    const names=res.reduce((a,r)=>a+r.names,0);
    F.demand={where,per:gotM.length>1?res.map(r=>r.label+' 최근 '+ldPeriod(r.months)).join(' · '):per,sale:sale.length,rent:rent.length,names,rows:res.map(r=>r.label+': 매매 '+r.s.n+'건, 전월세 '+(r.s.jsN+r.s.wsN)+'건, 단지 '+r.names+'곳, 중위 매매가 '+eok(r.s.med)+', 중위 전세가 '+eok(r.s.jsMed)+', 평균 연식 '+(r.s.age!=null?r.s.age.toFixed(0)+'년':'–')),bands:bands.map(b=>b[0]+' '+b[1]+'건')};
    const t=ldWide(table([{label:'유형',get:x=>x.label},{label:'매매',get:x=>x.s.n,num:1,fmt:v=>cnt(v)+'건'},{label:'전월세',get:x=>x.s.jsN+x.s.wsN,num:1,fmt:v=>cnt(v)+'건'},{label:'거래된 단지',get:x=>x.names,num:1,fmt:v=>cnt(v)+'곳'},
      {label:'중위 매매가',get:x=>x.s.med,num:1,fmt:eok},{label:'중위 전세가',get:x=>x.s.jsMed,num:1,fmt:eok},{label:'평균 연식',get:x=>x.s.age,num:1,fmt:v=>v==null?'–':v.toFixed(0)+'년'},
      demand.shrunk?{label:'받은 기간',get:x=>x.months,num:1,fmt:v=>'최근 '+ldPeriod(v)}:null].filter(Boolean),res),demand.shrunk?780:680);
    main.replaceChildren(
      tiles([['거래 건수',cnt(all.length)+'건',where+' · '+per],['거래된 단지',cnt(names)+'곳'],['아파트 중위 매매가',apt?eok(apt.s.med):'–',apt?cnt(apt.s.n)+'건':''],['아파트 중위 전세가',apt?eok(apt.s.jsMed):'–',apt?cnt(apt.s.jsN)+'건':'']]),
      panel('주택 유형별 거래','국토교통부 실거래 신고',tools(copyBtn(t)),t),
      bands.length?panel('면적대 구성','매매 거래 기준 · 작은 집이 많으면 1 · 2인 가구 비중이 높을 수 있어요',barlist(bands,v=>cnt(v)+'건')):null,
      demand.shrunk?$('p',{class:'hint warn',text:'자료가 많아 고른 기간('+per0+')보다 짧게 받은 유형이 있어요. 표의 「받은 기간」을 보세요.'+(gotM.length>1?' 기간이 다른 유형끼리는 건수를 그대로 견줄 수 없어요.':'')+' 동 이름을 넣으면 고른 기간 그대로 볼 수 있어요.'}):null,
      miss,
      $('p',{class:'hint',text:'거래 자료로 본 간접 지표이며 인구 · 유동인구 자료가 아니에요. 거래가 적은 동네라고 사는 사람이 적은 것은 아니에요. 세대수와 유동인구는 통계청 · 지자체 자료와 현장에서 확인해 주세요.'}));}

  /* ---------- 손익분기 ---------- */
  const B=Object.assign({},LD_BE0,store.get('trade-area.be',{})),beTouched=()=>!!store.get('trade-area.be',null);
  function tabBep(){
    if(!ui.bep){const n=(k,l,u)=>ldNumIn('ld-tb-'+k,l,B[k],u,v=>{B[k]=v;store.set('trade-area.be',B);calcBep();});
      ui.bep=$('div',{class:'ld-two'},n('dep','보증금','만원'),n('rent','월세','만원'),n('mng','관리비','만원'),n('prem','권리금','만원'),n('setup','시설비 (인테리어 · 집기)','만원'),n('labor','월 인건비','만원'),n('etc','그 밖의 월 고정비 (공과금 · 통신 등)','만원'),
        n('cogs','원가율 (재료비 · 수수료)','%'),n('ticket','객단가','원'),n('days','월 영업일','일'),n('goal','목표 월 순이익','만원'),n('sales','예상 월 매출 (선택)','만원'));}
    box.replaceChildren(ui.bep);calcBep();
  }
  function calcBep(){const r=ldBep(B),sales=Math.max(0,+B.sales||0),cur=sales?r.at(sales):null,mo=v=>v==null?'–':v>=12?(v/12).toFixed(1)+'년':v.toFixed(1)+'개월';
    const live=r.bep>0,ppl=v=>v==null?'–':cnt(Math.ceil(v))+'명',won=v=>(v<0?'−':'')+eok(Math.abs(v));
    const why=!r.ticket?'객단가를 넣으면 나와요':!r.days?'월 영업일을 넣으면 나와요':'';   /* 손님 수를 못 내는 까닭 */
    F.bep=beTouched()&&live?{fixed:r.fixed,bep:r.bep,dayGuests:r.dayGuests,goalSales:r.goalSales,rentShareAtBep:r.rentShareBep,invest:r.invest,sunk:r.sunk,sales:sales||null,profit:cur?cur.profit:null,payback:cur?cur.payback:null}:null;
    const sc=live?[0.8,1,1.2,1.5,2].map(k=>Object.assign({k},r.at(r.bep*k))):[];
    main.replaceChildren(
      beTouched()?null:$('p',{class:'hint warn',text:'지금은 예시 값이 들어 있어요. '+ldSide()+' 숫자를 내 조건으로 바꿔 주세요.'}),
      !r.ok?$('p',{class:'hint warn',text:'원가율이 100%'+(+B.cogs>100?'를 넘어요(100%로 봤어요)':'예요')+'. 팔아도 남는 돈이 없어서 손익분기를 계산할 수 없어요. 원가율을 낮춰 주세요.'})
        :!r.fixed?$('p',{class:'hint warn',text:'월세 · 관리비 · 인건비 같은 월 고정비가 모두 0이에요. 고정비를 넣어야 손익분기가 나와요.'}):null,
      +B.days>31?$('p',{class:'hint warn',text:'월 영업일은 31일까지만 계산해요.'}):null,
      tiles([['손익분기 월 매출',r.ok?eok(r.bep):'–',r.ok?'이만큼 팔아야 본전':'원가율 100%'],['하루 필요 손님',live?ppl(r.dayGuests):'–',live?(r.dayGuests==null?why:'하루 매출 '+eok(r.daySales)):''],
        ['목표 이익까지 월 매출',r.ok?eok(r.goalSales):'–',r.goalGuests!=null&&r.goalSales>0?'하루 '+ppl(r.goalGuests):''],
        ['임대료 비중',pct(r.rentShareBep),'손익분기 매출일 때'],cur?['예상 월 이익',won(cur.profit),'매출 '+eok(sales)]:null,cur?['투자 회수 기간',cur.payback==null?'회수 못 함':mo(cur.payback),'권리금 + 시설비 기준']:null]),
      panel('계산 내역',null,tools($('button',{type:'button',class:'btn',onclick:()=>copyText(['월 고정비 '+eok(r.fixed),'공헌이익률 '+pct(r.m),'손익분기 월 매출 '+(r.ok?eok(r.bep):'–'),'하루 필요 손님 '+(live?ppl(r.dayGuests):'–'),'초기 자금 '+eok(r.invest),'회수할 돈(보증금 제외) '+eok(r.sunk)].join('\n'))},icon('copy',15),'복사')),
        kvList([['월 고정비',eok(r.fixed)+' (월세 + 관리비 + 인건비 + 그 밖)'],['공헌이익률',pct(r.m)+' (1 − 원가율)'],['손익분기 월 매출',r.ok?eok(r.bep)+' (고정비 ÷ 공헌이익률)':'– (원가율 100%)'],['하루 필요 매출',live&&r.daySales!=null?eok(r.daySales)+' (월 영업일 '+cnt(r.days)+'일)':'–'],
          ['하루 필요 손님',live&&r.dayGuests!=null?ppl(r.dayGuests)+' (객단가 '+cnt(r.ticket)+'원)':'–'+(live&&why?' ('+why+')':'')],
          ['초기 자금',eok(r.invest)+' (보증금 + 권리금 + 시설비)'],['회수할 돈',eok(r.sunk)+' (보증금은 돌려받는 돈이라 뺌)']])),
      live?panel('매출에 따라 달라지는 것','손익분기 매출의 80%부터 200%까지',ldWide(table([{label:'월 매출',get:x=>x.sales,num:1,fmt:eok},{label:'손익분기 대비',get:x=>x.k,num:1,fmt:v=>Math.round(v*100)+'%'},{label:'월 이익',get:x=>x.profit,num:1,fmt:won},{label:'임대료 비중',get:x=>x.rentShare,num:1,fmt:pct},{label:'회수 기간',get:x=>x.payback,num:1,fmt:v=>v==null?'–':mo(v)}],sc),520)):null,
      $('p',{class:'hint',text:'세금(부가세 · 소득세), 대출 이자, 감가상각, 사장 본인 인건비는 넣지 않은 어림 계산이에요. 임대료 비중이 높을수록 매출이 조금만 줄어도 적자가 돼요. 업종마다 적정 비중이 달라요.'}));}

  /* ---------- 입지 점검 ---------- */
  function tabSite(){
    box.replaceChildren($('p',{class:'hint',text:'현장에서 하나씩 확인하며 표시해요. 표시한 내용은 이 브라우저에만 저장돼요.'}));
    const score=$('div');const upd=()=>{const d=store.get('chk.trade-area.site',{}),n=LD_SITE.filter(x=>d[x[0]]).length,left=LD_SITE.filter(x=>!d[x[0]]);
      F.site={n,total:LD_SITE.length,left:left.map(x=>x[1])};
      score.replaceChildren(tiles([['입지 점수',Math.round(n/LD_SITE.length*100)+'점',n+' / '+LD_SITE.length+' 확인'],['남은 확인',left.length+'개',left.length?left[0][1]:'모두 확인했어요']]));};
    const list=checklist('trade-area.site',LD_SITE);list.addEventListener('change',()=>setTimeout(upd,0));list.addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(upd,0);});upd();
    main.replaceChildren(score,panel('입지 점검 목록','가게 자리를 볼 때 놓치기 쉬운 것',list),
      $('p',{class:'hint',text:'점수는 확인한 항목의 비율일 뿐, 장사가 잘될지를 뜻하지 않아요. 업종 제한과 인허가는 계약 전에 구청 담당 부서에 꼭 확인해 주세요.'}));}

  /* ---------- AI 브리핑 ---------- */
  let aiText='';
  function facts(){const L=[];
    if(F.shops){const s=F.shops;L.push('[업종 분포: '+s.where+'] 점포 '+s.total+'곳, 중분류 '+s.kinds+'개. 대분류: '+s.c1.join(', ')+'. 많은 업종: '+s.top.join(', ')+'.'+(s.branchShare!=null?' 지점명이 있는 점포 비중 '+pct(s.branchShare)+'(프랜차이즈 추정).':'')+(s.mine?' 내 업종('+s.mine.kw+') 점포 '+s.mine.n+'곳, 비중 '+pct(s.mine.share)+'.':''));}
    if(F.radius)L.push('[반경: '+F.radius.addr+' 기준] 모든 점포 '+F.radius.all.join(', ')+(F.radius.mine?'. 내 업종 '+F.radius.mine.join(', '):'')+'.');
    if(F.demand){const d=F.demand;L.push('[배후 주택 거래: '+d.where+', '+d.per+'] 매매 '+d.sale+'건, 전월세 '+d.rent+'건, 거래된 단지 '+d.names+'곳. '+d.rows.join(' / ')+'. 면적대: '+d.bands.join(', ')+'.');}
    if(F.bep){const b=F.bep;L.push('[손익분기] 월 고정비 '+eok(b.fixed)+', 손익분기 월 매출 '+eok(b.bep)+(b.dayGuests!=null?', 하루 필요 손님 '+Math.ceil(b.dayGuests)+'명':'')+', 목표 이익까지 월 매출 '+eok(b.goalSales)+', 손익분기 때 임대료 비중 '+pct(b.rentShareAtBep)+', 초기 자금 '+eok(b.invest)+'(보증금 제외 '+eok(b.sunk)+')'+(b.sales?', 예상 월 매출 '+eok(b.sales)+', 예상 월 이익 '+eok(b.profit)+', 회수 기간 '+(b.payback==null?'회수 못 함':b.payback.toFixed(1)+'개월'):'')+'.');}
    const sd=store.get('chk.trade-area.site',null);if(sd){const n=LD_SITE.filter(x=>sd[x[0]]).length;if(n)L.push('[입지 점검] '+LD_SITE.length+'개 가운데 '+n+'개 확인. 아직 확인 못 한 것: '+(LD_SITE.filter(x=>!sd[x[0]]).map(x=>x[1]).join(' / ')||'없음')+'.');}
    return L;}
  function tabAi(){
    if(!ui.ai){ui.goal=ldInp('ld-tx-goal','예: 20평 카페 창업 상담',store.get('trade-area.goal',''),v=>store.set('trade-area.goal',v.trim()));
      ui.ai=$('form',{class:'stack',onsubmit(e){e.preventDefault();runAi();}},field('무엇을 하려는 자리인가요',ui.goal,'ld-tx-goal'),$('button',{type:'submit',class:'btn btn-primary',text:'브리핑 만들기'}),
        $('p',{class:'hint',text:'다른 탭에서 나온 숫자만으로 AI가 써요. 숫자가 없는 탭은 다루지 않아요. 쓰기는 Claude 사용량을 씁니다.'}));}
    box.replaceChildren(ui.ai);drawAi();}
  function drawAi(running){const L=facts();
    if(!L.length){main.replaceChildren($('div',{class:'card state'},$('span',{text:'브리핑에 쓸 숫자가 아직 없어요. 「업종 분포」에 파일을 넣거나, 「배후 수요」를 조회하거나, 「손익분기」 숫자를 내 조건으로 바꾼 뒤 다시 와 주세요.'})));return null;}
    const out=$('div',{class:'ai'});if(aiText&&!running)renderMd(out,aiText);
    main.replaceChildren(panel('브리핑에 쓰는 숫자','이 숫자 말고는 쓰지 않게 해요',$('ul',{class:'ld-facts'},L.map(l=>$('li',{text:l})))),
      aiText||running?panel('상권 브리핑','AI가 쓴 글',tools($('button',{type:'button',class:'btn',onclick:()=>copyText(aiText)},icon('copy',15),'복사'),saveBtn('상권',()=>'상권 브리핑 · '+((F.shops&&F.shops.where)||(F.demand&&F.demand.where)||ui.goal.value||'상권'),()=>aiText)),out,ldAiNote()):null);
    return out;}
  async function runAi(){const L=facts();const out=drawAi(true);if(!out)return;
    const text=await askClaude('당신은 한국의 상가 중개 실무를 돕는 조수입니다. 아래 [자료]의 숫자만 근거로 상권 브리핑을 한국어로 쓰세요.\n'+
      '규칙: 자료에 없는 숫자 · 유동인구 · 매출 · 임대 시세를 지어내지 않는다. 자료가 없는 항목은 "자료 없음, 현장 확인 필요"라고 적는다. 장사가 된다 · 안 된다고 단정하지 않는다. 배후 주택 거래는 간접 지표라는 점을 밝힌다.\n'+
      '형식: "## 한 줄 요약", "## 업종과 경쟁", "## 배후 수요", "## 돈 계산", "## 계약 전 확인할 것" 순서로, 항목마다 2~4줄. 전체 700자 안팎. 해요체.\n'+
      (ui.goal.value.trim()?'상담 목적: '+ui.goal.value.trim()+'\n':'')+'[자료]\n'+L.join('\n'),out,{demo:DEMO_AI.tradeArea});
    if(text){aiText=text;drawAi();}}
  draw();
}
defTool({id:'trade-area',name:'상권분석',icon:'shop',desc:'상가정보 파일로 동별 업종 분포와 경쟁 점포를 세고, 손익분기와 입지를 점검합니다.',
  src:'내가 넣는 상가(상권)정보 파일 + 실거래 신고 + Claude',kw:'상권 상가 업종 분포 경쟁 점포 반경 배후 수요 손익분기 권리금 임대료 창업 입지 주택 거래',render:toolTradeArea});

/* ==========================================================================
   도구 · 청약정보 · 시세비교
   ========================================================================== */
/* 청약 가점 (주택공급에 관한 규칙 별표 1 기준 표준 점수표). years 는 햇수 */
function ldScoreHome(years,zero){if(zero)return 0;return years<1?2:Math.min(32,2+2*Math.floor(years));}
function ldScoreDeps(n){return Math.min(35,5+5*Math.max(0,Math.floor(n)));}
function ldScoreAcct(years){return years<0.5?1:years<1?2:Math.min(17,2+Math.floor(years));}
function ldScoreSpouse(k){return ({none:0,y0:1,y1:2,y2:3})[k]||0;}
function ldGajeom(o){const h=ldScoreHome(+o.home||0,!!o.zero),d=ldScoreDeps(+o.deps||0),a0=ldScoreAcct(+o.acct||0),sp=ldScoreSpouse(o.spouse),a=Math.min(17,a0+sp);return {h,d,a0,sp,a,total:h+d+a};}
const ldYears=(from,to)=>{const a=toDate(from),b=to?toDate(to):today();if(!a||!b||b<a)return null;let y=b.getFullYear()-a.getFullYear();const m=b.getMonth()-a.getMonth();if(m<0||(m===0&&b.getDate()<a.getDate()))y--;
  const anniv=new Date(a.getFullYear()+y,a.getMonth(),a.getDate());return y+(b-anniv)/(365.25*DAY);};
const LD_CAL=[['sp','특별공급'],['r1','1순위'],['r2','2순위'],['win','당첨자 발표'],['ct','계약 시작']];
/* 청약홈 표는 주택형 · 공급세대수 칸이 여러 줄에 걸쳐 합쳐져 있어, 복사하면 이어지는 줄은 앞 칸이 빠진 채 붙어요.
   열 이름 줄과 칸 수가 다른 줄은 숫자 칸(접수 · 경쟁률)이 숫자가 되는 자리를 찾아 맞춰요. */
function ldRankFit(r,h,col){const n=r.length;if(n===h)return {cells:r,moved:false};
  const numish=v=>/^[\d,]+(\.\d+)?$/.test(v),rateish=v=>/^\(?\s*[△▲]?\s*[\d,]+(\.\d+)?\s*\)?$|미달|^-$/.test(v);
  const score=c=>{const g=k=>col[k]>=0?String(c[col[k]]==null?'':c[col[k]]).trim():'';let s=0;
    const rt=g('rate'),ap=g('app'),sp=g('sup'),rk=g('rk'),zn=g('zone'),ty=g('type');
    if(col.rate>=0)s+=rt===''?-1:rateish(rt)?2:-2;if(col.app>=0)s+=ap===''?-1:numish(ap)?2:-2;if(col.sup>=0)s+=sp===''?0:numish(sp)?1:-2;
    if(col.rk>=0)s+=/순위/.test(rk)?2:numish(rk)?-1:0;if(col.zone>=0)s+=/지역|[가-힣]/.test(zn)&&!/순위/.test(zn)?1:numish(zn)?-1:0;if(col.type>=0&&ty)s+=/\d/.test(ty)&&!numish(ty.replace(/\./g,''))?1:numish(ty)?-1:0;return s;};
  const cands=[];
  if(n<h)for(let o=0;o<=h-n;o++){const c=Array(h).fill('');r.forEach((v,i)=>c[o+i]=v);cands.push(c);}
  else for(let j=h-1;j>=0;j--){const c=[];for(let p=0;p<h;p++)c.push(r[p<=j?p:p+(n-h)]);cands.push(c);}   /* 열 이름이 두 칸에 걸친 표: 남는 칸을 j 번째 뒤에서 건너뜀 */
  let best=cands[0],bs=score(best);for(const c of cands.slice(1)){const sc=score(c);if(sc>bs){best=c;bs=sc;}}
  return {cells:best,moved:true};}
function ldRate(s){const t=String(s==null?'':s).replace(/,/g,'');if(/△|미달/.test(t))return {under:true,v:null};const m=t.match(/\d+(?:\.\d+)?/);return {under:false,v:m?+m[0]:null};}

function toolPresale({side,main}){
  let tab=store.get('presale.tab','cmp');
  const box=$('div',{class:'stack'}),ui={};
  side.append(segTabs([['cmp','시세 비교'],['score','가점 계산'],['cal','청약 일정'],['rank','경쟁률 순위']],tab,k=>{tab=k;store.set('presale.tab',k);draw();}),box);
  function draw(){({cmp:tabCmp,score:tabScore,cal:tabCal,rank:tabRank})[tab]();}

  /* ---------- 시세 비교 ---------- */
  const C=Object.assign({name:'',dong:'',area:84,price:'',opt:'',age:'10',months:12,type:'아파트'},store.get('presale.cmp',{})),saveC=()=>store.set('presale.cmp',C);
  /* 옛 저장값(36개월 등)이 남아 있으면 칩이 하나도 안 켜지고 커넥터에도 그대로 나가요 → 고를 수 있는 값으로 */
  C.months=[6,12,24].includes(+C.months)?+C.months:12;C.age=['5','10','all'].includes(String(C.age))?String(C.age):'10';C.type=['아파트','오피스텔'].includes(C.type)?C.type:'아파트';
  let cmp=null,cmpT=null;const qKey=()=>[ui.rp.get().code,C.dong,C.type,C.months].join('|'),later=()=>{if(!cmp)return;clearTimeout(cmpT);cmpT=setTimeout(()=>{if(cmp&&tab==='cmp')drawCmp();},250);};
  function tabCmp(){
    if(!ui.cmp){const rp=regionPicker('ld-pc',later);ui.rp=rp;
      const age=chips('준공',[['5','5년 이내'],['10','10년 이내'],['all','전체']],C.age,v=>{C.age=v;saveC();if(cmp)drawCmp();});
      const mo=chips('기간',[[6,'6개월'],[12,'1년'],[24,'2년']],C.months,v=>{C.months=v;saveC();if(cmp)runCmp();});
      const ty=chips('종류',[['아파트','아파트'],['오피스텔','오피스텔']],C.type,v=>{C.type=v;saveC();if(cmp)runCmp();});
      ui.cmp=$('form',{class:'stack',onsubmit(e){e.preventDefault();runCmp();}},
        field('분양 단지 이름',ldInp('ld-pc-name','예: ○○ 1단지',C.name,v=>{C.name=v.trim();saveC();}),'ld-pc-name'),
        field('지역',rp.el),field('동 (비우면 구 전체)',ldInp('ld-pc-dong','선택 · 예: 염리동',C.dong,v=>{C.dong=v.trim();saveC();later();},{'data-demo':'dong'}),'ld-pc-dong'),$('p',{class:'t1 muted ld-sub',text:LD_DONG_TIP}),field('종류',ty.el),
        ldNumIn('ld-pc-area','전용면적',C.area,'㎡',v=>{C.area=v;saveC();later();}),ldNumIn('ld-pc-price','분양가',C.price,'만원',v=>{C.price=v;saveC();later();},'예: 98000'),ldNumIn('ld-pc-opt','확장비 · 옵션',C.opt,'만원',v=>{C.opt=v;saveC();later();},'없으면 비움'),
        field('비교할 주변 단지의 준공',age.el),field('실거래 기간',mo.el),
        $('button',{type:'submit',class:'btn btn-primary',text:'주변 시세와 비교'}),
        $('p',{class:'hint',text:'청약홈과 연결돼 있지 않아요. 분양가는 입주자모집공고를 보고 직접 넣어 주세요.'}));}
    box.replaceChildren(ui.cmp);
    if(cmp)drawCmp();else{note(main,'분양가를 넣으면 같은 지역에서 비슷한 면적으로 실제 거래된 값과 비교해요. 전용 ±5㎡ 거래의 평당가 중위값으로 같은 면적 시세를 어림합니다.');
      /* 처음 온 사람이 한 번에 결과를 보게: 예시 분양가를 넣고 바로 비교(자료가 연결돼 있으면 고른 지역의 실제 거래와, 아니면 예시 자료를 권한다) */
      const st=main.querySelector('.state');if(st)st.append($('button',{type:'button',class:'btn demo-try',text:'예시 값 넣고 비교해 보기',onclick(){Object.assign(C,{name:C.name||'예시 분양 단지',area:C.area||84,price:C.price||98000});saveC();ui.cmp=null;tabCmp();runCmp();}}));}
  }
  async function runCmp(){const area=+C.area||0,price=+C.price||0;
    if(!area){toast('전용면적을 넣어 주세요');document.getElementById('ld-pc-area').focus();return;}
    if(!price){toast('분양가를 넣어 주세요');document.getElementById('ld-pc-price').focus();return;}
    const reg=ui.rp.get(),q={key:qKey(),gu:reg.name,dong:C.dong,type:C.type,asked:C.months};clearTimeout(cmpT);busy(main,reg.name+(C.dong?' '+C.dong:'')+' 실거래를 불러오는 중이에요');
    try{const r=await getDealsFit({code:reg.code,months:C.months,trade:'매매',type:C.type,dong:C.dong||undefined});
      cmp=Object.assign(q,{where:reg.name+(C.dong?' '+C.dong:''),deals:r.deals.filter(d=>d.kind==='매매'),months:r.months,shrunk:r.months<q.asked});drawCmp();}
    catch(e){cmp=null;fail(main,e,runCmp);}}
  /* 지역 · 동 · 종류 · 기간은 불러온 때의 값(cmp)으로 적고, 분양가 · 면적 · 준공 조건은 지금 값으로 바로 다시 계산해요 */
  function drawCmp(){const area=+C.area||0,total=(+C.price||0)+(+C.opt||0),py=area/LD_PY,myPy=py>0?total/py:null;
    const stale=cmp.key!==qKey()?$('p',{class:'hint warn',text:'지역이나 동을 바꿨어요. 아래는 '+cmp.where+' 기준 그대로예요. 「주변 시세와 비교」를 다시 눌러 주세요.'}):null;
    if(!(area>0)||!(+C.price>0)){main.replaceChildren($('div',{class:'card state'},$('span',{text:'전용면적과 분양가를 넣으면 '+cmp.where+' 실거래와 바로 다시 비교해요.'})));return;}
    const near=cmp.deals.filter(d=>d.area>=area-5&&d.area<=area+5&&(C.age==='all'||(d.year&&THIS_YEAR-d.year<=+C.age)));
    const ageLabel=C.age==='all'?'준공 연도 전체':'준공 '+C.age+'년 이내',sub=cmp.where+' · '+cmp.type+' · 전용 '+ldFix(Math.max(0,area-5),0)+'~'+ldFix(area+5,0)+'㎡ · '+ageLabel+' · 최근 '+ldPeriod(cmp.months);
    const shr=cmp.shrunk?$('p',{class:'hint warn',text:'자료가 많아 고른 기간(최근 '+ldPeriod(cmp.asked)+')이 아니라 최근 '+ldPeriod(cmp.months)+'만 받았어요. 동 이름을 넣으면 고른 기간 그대로 볼 수 있어요.'}):null;
    if(near.length<3){const none=!cmp.deals.length,inArea=cmp.deals.filter(d=>d.area>=area-5&&d.area<=area+5).length;
      const why=none?(cmp.dong?cmp.where+'에서 최근 '+ldPeriod(cmp.months)+' 동안 신고된 '+cmp.type+' 매매를 찾지 못했어요. 동 이름은 실거래 신고의 법정동 이름과 꼭 같아야 해요(예: 「염리」가 아니라 「염리동」). 이름을 고치거나 동을 비워 '+cmp.gu+' 전체로 보세요.':cmp.where+'에서 최근 '+ldPeriod(cmp.months)+' 동안 신고된 '+cmp.type+' 매매가 없어요. 기간을 늘려 보세요.')
        :'비교할 거래가 3건이 안 돼서 시세를 어림하지 않았어요. '+(inArea>=3&&C.age!=='all'?'전용 '+ldFix(Math.max(0,area-5),0)+'~'+ldFix(area+5,0)+'㎡ 거래는 '+cnt(inArea)+'건 있어요. 준공 조건을 「전체」로 바꿔 보세요.':'받은 '+cmp.type+' 매매 '+cnt(cmp.deals.length)+'건 가운데 전용면적이 비슷한 거래가 '+cnt(inArea)+'건뿐이에요. '+(cmp.dong?'동을 비우거나 ':'')+'기간을 늘려 보세요.');
      main.replaceChildren(stale,tiles([['분양 총액',eok(total),'분양가 + 확장비 · 옵션'],['분양 평당가',eok(myPy),'전용면적 기준'],['비교할 거래',cnt(near.length)+'건',sub]]),
        $('div',{class:'card state ld-empty'},$('span',{text:why}),none&&cmp.dong&&!stale?$('button',{type:'button',class:'btn',text:cmp.gu+' 전체로 비교',onclick(){C.dong='';saveC();const el=document.getElementById('ld-pc-dong');if(el)el.value='';runCmp();}}):null),shr);return;}
    const pyMed=med(near.map(perPy).filter(Boolean)),conv=pyMed*py,diff=conv-total,ratio=total/conv;
    const byC=[...groupBy(near,d=>d.name)].map(([name,v])=>{const p=med(v.map(perPy).filter(Boolean));return {name,dong:v[0].dong,year:v[0].year,n:v.length,med:med(v.map(d=>d.price)),py:p,diff:p*py-total};}).sort((a,b)=>b.n-a.n);
    const t1=ldWide(table([{label:'단지',get:x=>x.name},{label:'동',get:x=>x.dong},{label:'준공',get:x=>x.year,num:1},{label:'거래',get:x=>x.n,num:1,fmt:v=>cnt(v)+'건'},{label:'중위 매매가',get:x=>x.med,num:1,fmt:eok},{label:'전용 평당가',get:x=>x.py,num:1,fmt:eok},
      {label:'분양가와 차이',get:x=>x.diff,num:1,fmt:v=>(v>=0?'+':'−')+eok(Math.abs(v))}],byC,{limit:20}),760);
    const t2=ldWide(table([{label:'계약일',get:x=>x.date},{label:'단지',get:x=>x.name},{label:'동',get:x=>x.dong},{label:'전용 ㎡',get:x=>x.area,num:1,fmt:v=>v.toFixed(1)},{label:'층',get:x=>x.floor,num:1},{label:'준공',get:x=>x.year,num:1},{label:'매매가',get:x=>x.price,num:1,fmt:eok},{label:'전용 평당가',get:x=>perPy(x),num:1,fmt:eok}],near,{sort:0,limit:15}),760);
    const txt=()=>[(C.name||'분양 단지')+' 시세 비교 ('+sub+')','분양 총액 '+eok(total)+' (전용 평당 '+eok(myPy)+')','주변 같은 면적 시세(어림) '+eok(conv)+' (전용 평당 중위 '+eok(pyMed)+', '+near.length+'건)','차이 '+(diff>=0?'+':'−')+eok(Math.abs(diff))+' · 분양가 ÷ 시세 '+pct(ratio)].join('\n');
    main.replaceChildren(stale,
      tiles([['분양 총액',eok(total),'전용 평당 '+eok(myPy)],['주변 같은 면적 시세',eok(conv),'전용 평당 중위 '+eok(pyMed)],[diff>=0?'분양가가 낮은 정도':'분양가가 높은 정도',eok(Math.abs(diff)),diff>=0?'주변 시세보다 낮아요':'주변 시세보다 높아요'],['분양가 ÷ 시세',pct(ratio),cnt(near.length)+'건과 비교']]),
      panel('단지별 비교',sub,tools($('button',{type:'button',class:'btn',onclick:()=>copyText(txt())},icon('copy',15),'요약 복사'),copyBtn(t1)),t1),
      panel('비교한 거래','분양 단지와 전용면적이 5㎡ 안쪽으로 비슷한 거래',tools(copyBtn(t2)),t2),
      shr,
      $('p',{class:'hint warn',text:'분양가가 주변보다 낮다고 차익이 보장되지는 않아요. 입주 때 시세는 달라질 수 있고, 전매 제한 · 거주 의무 · 재당첨 제한과 중도금 대출 조건을 입주자모집공고에서 확인해 주세요.'}),
      $('p',{class:'hint',text:'평당가는 공급면적이 아니라 전용면적 기준이에요. 광고에 나오는 평당 분양가(공급면적 기준)보다 높게 보여요. 주변 시세는 층 · 향 · 단지 규모를 보정하지 않은 중위값입니다.'}));}

  /* ---------- 가점 계산 ---------- */
  const G=Object.assign({home:'0',deps:'0',acct:'0.25',spouse:'none',birth:'',marry:'',lost:'',join:''},store.get('presale.g',{})),saveG=()=>store.set('presale.g',G);
  function tabScore(){
    if(!ui.score){
      const homeSel=selectEl('ld-pg-home',[['zero','해당 없음 (집이 있거나 만 30세 미만 미혼)'],['0','1년 미만'],...Array.from({length:14},(_,i)=>[String(i+1),(i+1)+'년 이상 '+(i+2)+'년 미만']),['15','15년 이상']],G.home);
      const depSel=selectEl('ld-pg-deps',[['0','0명'],['1','1명'],['2','2명'],['3','3명'],['4','4명'],['5','5명'],['6','6명 이상']],G.deps);
      const acctSel=selectEl('ld-pg-acct',[['0.25','6개월 미만'],['0.75','6개월 이상 1년 미만'],...Array.from({length:14},(_,i)=>[String(i+1),(i+1)+'년 이상 '+(i+2)+'년 미만']),['15','15년 이상']],G.acct);
      const spSel=selectEl('ld-pg-sp',[['none','배우자 통장 없음 · 배우자 없음'],['y0','1년 미만'],['y1','1년 이상 2년 미만'],['y2','2년 이상']],G.spouse);
      homeSel.onchange=()=>{G.home=homeSel.value;saveG();calcScore();};depSel.onchange=()=>{G.deps=depSel.value;saveG();calcScore();};acctSel.onchange=()=>{G.acct=acctSel.value;saveG();calcScore();};spSel.onchange=()=>{G.spouse=spSel.value;saveG();calcScore();};
      const dt=(k,id)=>$('input',{class:'inp',id,type:'date',value:G[k]||'',max:ymd(today()),onchange(e){G[k]=e.target.value;saveG();}});
      const msg=$('p',{class:'t1 muted',style:'margin:0',role:'status'});
      const fill=()=>{const out=[];
        if(G.birth){const b=toDate(G.birth),t30=new Date(b.getFullYear()+30,b.getMonth(),b.getDate());let st=t30;const mr=toDate(G.marry);if(mr&&mr<st)st=mr;const lost=toDate(G.lost);if(lost&&lost>st)st=lost;
          if(st>today()){G.home='zero';out.push('무주택기간: 만 30세 전이고 혼인신고일이 없어 「해당 없음」');}
          else{const y=ldYears(ymd(st));G.home=String(Math.min(15,Math.floor(y)));out.push('무주택기간: '+ymd(st)+'부터 '+y.toFixed(1)+'년');}
          homeSel.value=G.home;}
        if(G.join){const y=ldYears(G.join);if(y!=null){G.acct=y<0.5?'0.25':y<1?'0.75':String(Math.min(15,Math.floor(y)));acctSel.value=G.acct;out.push('통장 가입기간: '+y.toFixed(1)+'년');}}
        if(!out.length){msg.textContent='생년월일이나 통장 가입일을 넣어 주세요.';return;}
        saveG();msg.textContent=out.join(' · ');calcScore();};
      ui.score=$('div',{class:'stack'},field('무주택기간',homeSel,'ld-pg-home'),field('부양가족 수 (본인 제외)',depSel,'ld-pg-deps'),field('청약통장 가입기간',acctSel,'ld-pg-acct'),field('배우자 청약통장 가입기간',spSel,'ld-pg-sp'),
        fold('날짜로 기간 계산하기',$('div',{class:'stack',style:'gap:12px;padding-top:4px'},field('생년월일',dt('birth','ld-pg-birth'),'ld-pg-birth'),field('혼인신고일 (미혼이면 비움)',dt('marry','ld-pg-marry'),'ld-pg-marry'),field('마지막으로 집을 처분한 날 (가진 적 없으면 비움)',dt('lost','ld-pg-lost'),'ld-pg-lost'),field('청약통장 가입일',dt('join','ld-pg-join'),'ld-pg-join'),
          $('button',{type:'button',class:'btn',text:'기간 계산해 넣기',onclick:fill}),msg)),
        $('p',{class:'hint',text:'날짜는 이 브라우저에만 저장돼요. 지우려면 날짜 칸을 비우면 돼요.'}));}
    box.replaceChildren(ui.score);calcScore();
  }
  function calcScore(){const o={zero:G.home==='zero',home:+G.home||0,deps:+G.deps||0,acct:+G.acct||0,spouse:G.spouse},r=ldGajeom(o);
    const lab=id=>{const s=document.getElementById(id);return s&&s.selectedIndex>=0?s.options[s.selectedIndex].text:'';};
    const txt=()=>['청약 가점 '+r.total+'점 / 84점','무주택기간 '+r.h+'점 / 32점 ('+lab('ld-pg-home')+')','부양가족 '+r.d+'점 / 35점 ('+lab('ld-pg-deps')+')','청약통장 '+r.a+'점 / 17점 (본인 '+r.a0+'점 + 배우자 '+r.sp+'점'+(r.a0+r.sp>17?', 17점 한도':'')+')'].join('\n');
    const rowsT=(rows,cols)=>table(cols.map((c,i)=>({label:c,get:x=>x[i],num:i>0})),rows,{limit:20});
    main.replaceChildren(
      tiles([['청약 가점',r.total+'점','84점 만점'],['무주택기간',r.h+'점','32점 만점'],['부양가족',r.d+'점','35점 만점'],['청약통장',r.a+'점','17점 만점'+(r.sp?' · 배우자 '+r.sp+'점 포함':'')]]),
      panel('항목별 내역',null,tools($('button',{type:'button',class:'btn',onclick:()=>copyText(txt())},icon('copy',15),'복사')),
        kvList([['무주택기간',r.h+'점 · '+lab('ld-pg-home')],['부양가족 수',r.d+'점 · '+lab('ld-pg-deps')],['통장 (본인)',r.a0+'점 · '+lab('ld-pg-acct')],['통장 (배우자)',r.sp+'점 · '+lab('ld-pg-sp')],['통장 합계',r.a+'점'+(r.a0+r.sp>17?' (17점 한도)':'')],['합계',r.total+'점 / 84점']])),
      panel('점수표','주택공급에 관한 규칙 별표 1 기준',
        fold('무주택기간 (32점)',rowsT([['해당 없음 (유주택 · 만 30세 미만 미혼)',0],['1년 미만',2],...Array.from({length:14},(_,i)=>[(i+1)+'년 이상 '+(i+2)+'년 미만',4+2*i]),['15년 이상',32]],['기간','점수'])),
        fold('부양가족 수 (35점)',rowsT([0,1,2,3,4,5,6].map(n=>[n===6?'6명 이상':n+'명',5+5*n]),['부양가족','점수'])),
        fold('청약통장 가입기간 (17점)',rowsT([['6개월 미만',1],['6개월 이상 1년 미만',2],...Array.from({length:14},(_,i)=>[(i+1)+'년 이상 '+(i+2)+'년 미만',3+i]),['15년 이상',17]],['기간','점수']),
          $('p',{class:'t1 muted',style:'margin:10px 0 0',text:'배우자 통장 가입기간은 1년 미만 1점, 1년 이상 2년 미만 2점, 2년 이상 3점을 더하고, 본인 점수와 합쳐 17점까지만 인정해요.'}))),
      $('p',{class:'hint',text:'무주택기간은 만 30세가 된 날(그 전에 혼인했으면 혼인신고일)과 무주택자가 된 날 가운데 늦은 날부터 세요. 본인과 세대원 모두 집이 없어야 해요. 부양가족은 배우자, 같은 주민등록표에 3년 넘게 올라 있는 직계존속, 미혼 자녀 등이며 요건이 까다로워요.'}),
      $('p',{class:'hint warn',text:'주택공급에 관한 규칙 별표 기준의 표준 점수표로 계산했어요. 실제 인정 여부는 입주자모집공고일 기준 서류로 정해지니, 청약홈 가점 계산기로 마지막에 꼭 확인해 주세요. 가점을 잘못 넣어 당첨되면 부적격으로 취소될 수 있어요.'}));}

  /* ---------- 청약 일정 ---------- */
  let cal=store.get('presale.cal',[]),calEdit=null;
  function tabCal(){
    const f={name:ldInp('ld-pk-name','예: ○○ 1단지',''),where:ldInp('ld-pk-where','선택 · 예: 마포구 염리동',''),memo:ldInp('ld-pk-memo','선택 · 예: 84A 타입, 분양가 9.8억','')};
    const d={};LD_CAL.forEach(([k])=>d[k]=$('input',{class:'inp',id:'ld-pk-'+k,type:'date'}));
    const btn=$('button',{type:'submit',class:'btn btn-primary',text:'일정 저장'});
    const form=$('form',{class:'stack',onsubmit(e){e.preventDefault();
        const o={id:calEdit||uid(),name:f.name.value.trim(),where:f.where.value.trim(),memo:f.memo.value.trim(),d:{}};LD_CAL.forEach(([k])=>{if(d[k].value)o.d[k]=d[k].value;});
        if(!o.name){f.name.focus();toast('단지 이름을 적어 주세요');return;}if(!Object.keys(o.d).length){d.sp.focus();toast('날짜를 하나 이상 넣어 주세요');return;}
        cal=calEdit?cal.map(x=>x.id===calEdit?o:x):[o,...cal];store.set('presale.cal',cal);toast(calEdit?'고쳤어요':'저장했어요');calEdit=null;tabCal();}},
      field('단지 이름',f.name,'ld-pk-name'),field('위치',f.where,'ld-pk-where'),...LD_CAL.map(([k,l])=>field(l,d[k],'ld-pk-'+k)),field('메모',f.memo,'ld-pk-memo'),
      $('div',{class:'chips'},btn,$('button',{type:'button',class:'btn btn-text',text:'비우기',onclick(){calEdit=null;tabCal();}})),
      $('p',{class:'hint',text:'청약홈 일정을 자동으로 가져오지 않아요. 입주자모집공고의 날짜를 직접 적어 두면 D-day로 챙겨 드려요. 일정은 이 브라우저에만 저장돼요.'}));
    if(calEdit){const o=cal.find(x=>x.id===calEdit);if(o){f.name.value=o.name;f.where.value=o.where||'';f.memo.value=o.memo||'';LD_CAL.forEach(([k])=>d[k].value=o.d[k]||'');btn.textContent='고친 내용 저장';}}
    box.replaceChildren(form);drawCal();
  }
  function drawCal(){
    if(!cal.length){note(main,'단지 이름과 특별공급 · 1순위 · 2순위 · 당첨자 발표 · 계약 날짜를 적어 두면 날짜순으로 모아 D-day를 보여 드려요.');return;}
    const ev=cal.flatMap(o=>LD_CAL.filter(([k])=>o.d[k]).map(([k,l])=>({o,kind:l,date:o.d[k],dd:dday(o.d[k])})));
    const up=ev.filter(e=>e.dd>=0).sort((a,b)=>a.dd-b.dd),past=ev.filter(e=>e.dd<0).sort((a,b)=>b.dd-a.dd);
    const cols=[{label:'날짜',get:x=>x.date},{label:'D-day',get:x=>x.dd,num:1,fmt:v=>ddayTag(v)},{label:'단지',get:x=>x.o.name},{label:'구분',get:x=>x.kind},{label:'위치 · 메모',get:x=>[x.o.where,x.o.memo].filter(Boolean).join(' · ')||'–'}];
    const tUp=ldWide(table(cols,up,{limit:40}),600);
    main.replaceChildren(
      tiles([['다가오는 일정',cnt(up.length)+'건'],['가장 가까운 일정',up[0]?up[0].o.name:'–',up[0]?up[0].kind+' · '+up[0].date:''],['적어 둔 단지',cnt(cal.length)+'곳']]),
      panel('다가오는 일정','날짜가 가까운 순서',tools(copyBtn(tUp)),up.length?tUp:$('p',{class:'muted',text:'다가오는 일정이 없어요.'})),
      panel('적어 둔 단지',null,$('div',{class:'stack',style:'gap:0'},cal.map(o=>$('div',{class:'ld-row'},$('div',null,$('b',{text:o.name}),$('span',{class:'t1 muted',style:'display:block',text:[o.where,LD_CAL.filter(([k])=>o.d[k]).map(([k,l])=>l+' '+o.d[k].slice(5).replace('-','.')).join(' · ')].filter(Boolean).join(' · ')})),
        $('div',{class:'chips'},$('button',{type:'button',class:'btn','aria-label':o.name+' 고치기',text:'고치기',onclick(){calEdit=o.id;tabCal();document.getElementById('ld-pk-name').focus();}}),
          $('button',{type:'button',class:'btn','aria-label':o.name+' 지우기',text:'지우기',onclick(){cal=cal.filter(x=>x.id!==o.id);store.set('presale.cal',cal);if(calEdit===o.id)calEdit=null;toast('지웠어요');tabCal();}})))))),
      past.length?panel('지난 일정',null,ldWide(table(cols,past,{limit:20}),600)):null);}

  /* ---------- 경쟁률 순위 ---------- */
  let rank=null;
  function tabRank(){
    if(!ui.rank){const ta=$('textarea',{class:'inp',id:'ld-pr-ta',spellcheck:'false',placeholder:'청약홈의 경쟁률 표를 그대로 붙여 넣으세요. 첫 줄은 열 이름(주택형, 공급세대수, 접수건수, 경쟁률 …)이어야 해요.'});
      const file=$('input',{type:'file',id:'ld-pr-file',accept:'.csv,.tsv,.txt,.xlsx',hidden:true,async onchange(e){const f=e.target.files[0];e.target.value='';if(!f)return;try{loadRank(await readFileText(f));}catch(er){note(main,'파일을 읽지 못했어요. CSV로 저장한 파일인지 확인해 주세요.');}}});
      ui.rank=$('div',{class:'stack'},field('경쟁률 표 붙여 넣기',ta,'ld-pr-ta'),$('button',{type:'button',class:'btn btn-primary',text:'순위 매기기',onclick(){if(ta.value.trim())loadRank(ta.value);else ta.focus();}}),
        $('button',{type:'button',class:'btn',text:'CSV 파일 고르기',onclick:()=>file.click()}),file,
        $('p',{class:'hint',text:'청약홈(www.applyhome.co.kr)의 「청약 경쟁률」 표를 마우스로 끌어 복사해 붙이면 돼요. 이 페이지가 청약홈에서 직접 가져오지는 않아요.'}),
        $('a',{class:'btn',href:'https://www.applyhome.co.kr',target:'_blank',rel:'noopener',text:'청약홈 열기'}));}
    box.replaceChildren(ui.rank);
    if(rank)drawRank();else note(main,'청약홈에서 복사한 경쟁률 표를 붙여 넣으면 경쟁률이 높은 순서로 줄을 세우고 막대로 보여 드려요. 자료를 넣기 전에는 보여 드릴 것이 없어요.');
  }
  function loadRank(text){const t=parseTable(text);if(t.length<2){note(main,'줄이 너무 적어요. 열 이름 줄과 자료 줄이 함께 있어야 해요.');return;}
    const head=t[0].map(h=>String(h).replace(/^\ufeff/,'').replace(/\s+/g,'').trim());
    const col={name:ldCol(head,'주택명','단지명','단지','아파트','사업장'),type:ldCol(head,'주택형','타입','평형','형별'),sup:ldCol(head,'공급세대','일반공급','공급'),app:ldCol(head,'접수건수','접수','신청'),rate:ldCol(head,'경쟁률'),rk:ldCol(head,'순위'),zone:ldCol(head,'지역','거주')};
    if(col.rate<0&&(col.sup<0||col.app<0)){rank=null;note(main,'경쟁률 열을 찾지 못했어요. 「경쟁률」 열이 있거나 「공급세대수」와 「접수건수」 열이 함께 있어야 해요. 찾은 열: '+head.slice(0,8).join(', '));return;}
    const g=(r,k)=>col[k]>=0?String(r[col[k]]||'').trim():'';let last={},moved=0;const body=t.slice(1).filter(r=>r.some(c=>String(c||'').trim()!==''));
    const rows=body.map(r0=>{const fit=ldRankFit(r0,head.length,col),r=fit.cells;if(fit.moved)moved++;
      const sameType=!g(r,'type')&&!g(r,'name');   /* 주택형 칸이 빈 줄 = 위 줄에서 이어지는 줄 */
      const o={name:g(r,'name')||last.name||'',type:g(r,'type')||last.type||'',rk:g(r,'rk')||(sameType?last.rk:'')||'',zone:g(r,'zone'),sup:col.sup>=0&&g(r,'sup')!==''?ldN(g(r,'sup')):(last.sup||0),app:ldN(g(r,'app'))};last=o;
      const rt=col.rate>=0?ldRate(g(r,'rate')):{under:false,v:null};const hasApp=col.app>=0&&g(r,'app')!=='';   /* 접수 칸이 빈 줄을 0건으로 읽지 않음 */
      o.under=rt.under;o.rate=rt.v!=null?rt.v:(o.sup>0&&hasApp?o.app/o.sup:null);
      o.label=[o.name,o.type,o.rk,o.zone].filter(Boolean).join(' · ')||'(이름 없음)';return o;}).filter(o=>o.rate!=null||o.under);
    if(!rows.length){rank=null;note(main,'읽을 수 있는 경쟁률이 없어요. 숫자가 들어 있는 줄이 있는지 확인해 주세요.');return;}
    rank={rows,col,moved,skipped:body.length-rows.length};drawRank();}
  function drawRank(){const rows=[...rank.rows].sort((a,b)=>(b.rate||0)-(a.rate||0)),has=k=>rank.col[k]>=0,top=rows[0];
    /* 같은 주택형이 순위 · 지역별로 여러 줄이면 공급세대수는 한 번만 더해요 */
    const supBy=new Map();if(has('sup'))rows.forEach(x=>{const k=x.name+'|'+x.type;supBy.set(k,Math.max(supBy.get(k)||0,x.sup));});
    const sup=[...supBy.values()].reduce((a,v)=>a+v,0),app=has('app')?rows.reduce((a,x)=>a+x.app,0):0,f1=v=>v==null?'–':v.toFixed(2)+' 대 1',dup=has('sup')&&supBy.size<rows.length;
    const t=ldWide(table([{label:'순위',get:x=>rows.indexOf(x)+1,num:1},has('name')?{label:'단지',get:x=>x.name}:null,has('type')?{label:'주택형',get:x=>x.type}:null,has('rk')?{label:'구분',get:x=>x.rk}:null,has('zone')?{label:'지역',get:x=>x.zone}:null,
      has('sup')?{label:'공급',get:x=>x.sup,num:1,fmt:cnt}:null,has('app')?{label:'접수',get:x=>x.app,num:1,fmt:cnt}:null,{label:'경쟁률',get:x=>x.rate,num:1,fmt:(v,x)=>x.under?'미달'+(v!=null?' ('+v.toFixed(2)+')':''):f1(v)}].filter(Boolean),rows,{limit:40}),640);
    main.replaceChildren(
      tiles([['읽은 줄',cnt(rows.length)+'줄'],['가장 높은 경쟁률',f1(top.rate),top.label],sup&&app?['전체 평균',f1(app/sup),'접수 '+cnt(app)+' ÷ 공급 '+cnt(sup)+(dup?' · 같은 주택형의 공급은 한 번만':'')]:null,['미달',cnt(rows.filter(x=>x.under||(x.rate!=null&&x.rate<1)).length)+'줄']]),
      panel('경쟁률 높은 순서','상위 15줄',barlist(rows.filter(x=>x.rate!=null).slice(0,15).map(x=>[x.label,x.rate]),v=>v.toFixed(1))),
      panel('순위표','붙여 넣은 표 기준',tools(copyBtn(t)),t),
      rank.moved||rank.skipped?$('p',{class:'hint warn',text:[rank.moved?cnt(rank.moved)+'줄은 열 이름 줄과 칸 수가 달라서(합쳐진 칸) 숫자 자리를 맞춰 읽었어요':'',rank.skipped?cnt(rank.skipped)+'줄은 경쟁률을 읽지 못해 뺐어요':''].filter(Boolean).join('. ')+'. 청약홈 표와 견줘 확인해 주세요.'}):null,
      $('p',{class:'hint',text:'붙여 넣은 표를 그대로 정렬한 것이에요. 같은 주택형이 순위(1순위 · 2순위)와 지역(해당 · 기타)으로 나뉘어 있으면 줄마다 따로 셉니다. 경쟁률이 높다고 당첨 가점이 반드시 높은 것은 아니에요.'}));}
  draw();
}
defTool({id:'presale',name:'청약정보 · 시세비교',icon:'ticket',desc:'분양가를 주변 실거래와 비교하고, 청약 가점(84점)과 일정 · 경쟁률을 정리합니다.',
  src:'실거래 신고 + 내가 넣는 분양가 · 청약홈 표',kw:'청약 분양 분양가 시세 비교 가점 계산 무주택 부양가족 청약통장 경쟁률 캘린더 일정 청약홈 D-day 순위',render:toolPresale});

/* ==========================================================================
   도구 · AI 토지이용계획 확인서 · 브리핑
   ========================================================================== */
/* 건폐율 · 용적률 법정 상한(국토의 계획 및 이용에 관한 법률 시행령 제84조 · 제85조). 도시지역(ZONE)에 비도시지역을 더함 */
const LD_ZONE=Object.assign({},ZONE,{'보전관리지역':[20,80],'생산관리지역':[20,80],'계획관리지역':[40,100],'농림지역':[20,80],'자연환경보전지역':[20,80]});
/* 별표에서 4층 이하로 묶인 용도지역 */
const LD_FL4=['제1종일반주거지역','보전녹지지역','생산녹지지역','자연녹지지역','보전관리지역','생산관리지역','계획관리지역'];
/* 용도지역별 대표 용도(시행령 별표 2~22 요약). neg: 금지 용도만 정해 둔 지역 */
const LD_USE={
'제1종전용주거지역':{t:'별표 2',ok:['단독주택(다가구주택 제외)','제1종 근린생활시설(바닥면적 합계 1천㎡ 미만, 일부 제외)'],cond:['다가구주택','연립주택 · 다세대주택','종교시설(1천㎡ 미만)','유치원 · 초 · 중 · 고등학교','노유자시설','주차장'],no:['아파트','일반음식점 등 제2종 근린생활시설(종교집회장 제외)','숙박시설','공장']},
'제2종전용주거지역':{t:'별표 3',ok:['단독주택','공동주택(아파트 포함)','제1종 근린생활시설(바닥면적 합계 1천㎡ 미만)'],cond:['종교집회장','종교시설(1천㎡ 미만)','유치원 · 초 · 중 · 고등학교','노유자시설','주차장'],no:['일반음식점 등 제2종 근린생활시설(종교집회장 제외)','숙박시설','공장']},
'제1종일반주거지역':{t:'별표 4',note:'4층 이하 건축물만 지을 수 있어요(단지형 연립주택 · 단지형 다세대주택은 5층 이하).',ok:['단독주택','공동주택(아파트 제외)','제1종 근린생활시설','유치원 · 초 · 중 · 고등학교','노유자시설'],cond:['제2종 근린생활시설(단란주점 · 안마시술소 제외)','종교시설','의료시설(격리병원 제외)','오피스텔(바닥면적 합계 3천㎡ 미만)','주차장 · 세차장'],no:['아파트','단란주점','숙박시설','위락시설']},
'제2종일반주거지역':{t:'별표 5',note:'조례가 층수를 따로 제한하면 그 층수까지만 지을 수 있어요.',ok:['단독주택','공동주택(아파트 포함)','제1종 근린생활시설','종교시설','유치원 · 초 · 중 · 고등학교','노유자시설'],cond:['제2종 근린생활시설(단란주점 · 안마시술소 제외)','의료시설(격리병원 제외)','오피스텔 · 사무소 등 업무시설(3천㎡ 미만)','일부 판매시설','주차장 · 세차장'],no:['단란주점','숙박시설','위락시설']},
'제3종일반주거지역':{t:'별표 6',ok:['단독주택','공동주택(아파트 포함)','제1종 근린생활시설','종교시설','유치원 · 초 · 중 · 고등학교','노유자시설'],cond:['제2종 근린생활시설(단란주점 · 안마시술소 제외)','의료시설(격리병원 제외)','업무시설(3천㎡ 이하)','일부 판매시설','주차장 · 세차장'],no:['단란주점','숙박시설','위락시설']},
'준주거지역':{t:'별표 7',neg:1,no:['단란주점','위락시설','숙박시설(주택 밀집지역과 떨어진 생활숙박시설은 예외)','격리병원','폐차장','축사 · 도축장','묘지 관련 시설'],cond:['안마시술소','판매시설','창고시설']},
'중심상업지역':{t:'별표 8',neg:1,no:['단독주택(다른 용도와 복합된 것은 예외)','공동주택(주거 비율 90% 미만 주상복합은 예외)','주거지역과 가까운 일반 · 생활숙박시설과 위락시설','공장(인쇄업 등 일부는 예외)','폐차장','묘지 관련 시설'],cond:[]},
'일반상업지역':{t:'별표 9',neg:1,no:['주거지역과 가까운 일반 · 생활숙박시설과 위락시설','일부 공장(배출시설 등)','폐차장','묘지 관련 시설'],cond:['단독주택','공동주택(주거 비율 90% 미만 주상복합은 예외)']},
'근린상업지역':{t:'별표 10',neg:1,no:['격리병원','주거지역과 가까운 일반 · 생활숙박시설과 위락시설','일부 공장','폐차장','묘지 관련 시설'],cond:['공동주택(주거 비율 90% 미만 주상복합은 예외)']},
'유통상업지역':{t:'별표 11',neg:1,no:['단독주택','공동주택','의료시설','주거지역과 가까운 일반 · 생활숙박시설과 위락시설','공장','묘지 관련 시설'],cond:[]},
'전용공업지역':{t:'별표 12',ok:['제1종 근린생활시설','공장','창고시설','위험물 저장 · 처리 시설','자동차 관련 시설','자원순환 관련 시설','발전시설'],cond:['기숙사','그 지역에서 만든 제품을 파는 판매시설','의료시설','노유자시설'],no:['단독주택 · 아파트 등 일반 주택','숙박시설','위락시설']},
'일반공업지역':{t:'별표 13',ok:['제1종 근린생활시설','제2종 근린생활시설(단란주점 · 안마시술소 제외)','공장','창고시설','운수시설','위험물 저장 · 처리 시설','자동차 관련 시설','자원순환 관련 시설'],cond:['단독주택','기숙사','종교시설','의료시설','노유자시설'],no:['아파트 등 공동주택(기숙사 제외)','숙박시설','위락시설']},
'준공업지역':{t:'별표 14',neg:1,no:['위락시설','묘지 관련 시설'],cond:['단독주택','공동주택(기숙사 제외)','단란주점 · 안마시술소','숙박시설','일부 공장']},
'보전녹지지역':{t:'별표 15',note:'4층 이하 건축물만 지을 수 있어요(조례가 더 낮게 정할 수 있어요).',ok:['초등학교','농업 · 임업 · 축산업 · 수산업용 창고','교정 · 국방 · 군사 시설'],cond:['단독주택(다가구주택 제외)','제1종 근린생활시설(500㎡ 미만)','종교시설','의료시설','노유자시설'],no:['공동주택','일반음식점','숙박시설','공장']},
'생산녹지지역':{t:'별표 16',note:'4층 이하 건축물만 지을 수 있어요(조례가 더 낮게 정할 수 있어요).',ok:['단독주택','제1종 근린생활시설','초등학교','노유자시설','수련시설','농업 · 임업 · 축산업 · 수산업용 창고'],cond:['공동주택(아파트 제외)','제2종 근린생활시설(1천㎡ 미만, 단란주점 제외)','의료시설','도정공장 · 식품공장 등 일부 공장'],no:['아파트','단란주점','숙박시설','위락시설']},
'자연녹지지역':{t:'별표 17',note:'4층 이하 건축물만 지을 수 있어요(조례가 더 낮게 정할 수 있어요).',ok:['단독주택','제1종 근린생활시설','제2종 근린생활시설(일반음식점 · 단란주점 · 안마시술소 등 제외)','의료시설(종합병원 · 병원 등 제외)','교육연구시설(직업훈련소 · 학원 제외)','노유자시설','수련시설','운동시설'],cond:['공동주택(아파트 제외)','일반음식점','종교시설','문화 및 집회시설','종합병원 · 병원','일부 공장 · 창고','관광지 · 관광단지 안의 숙박시설'],no:['아파트','단란주점','위락시설','관광지 · 관광단지 밖의 숙박시설']},
'보전관리지역':{t:'별표 18',note:'4층 이하 건축물만 지을 수 있어요(조례가 더 낮게 정할 수 있어요).',ok:['단독주택','초등학교','교정 · 국방 · 군사 시설'],cond:['제1종 근린생활시설(휴게음식점 제외)','일부 제2종 근린생활시설','종교시설','의료시설','노유자시설','농업 · 임업 · 축산업 · 수산업용 창고'],no:['공동주택','일반음식점 · 단란주점','숙박시설','공장']},
'생산관리지역':{t:'별표 19',note:'4층 이하 건축물만 지을 수 있어요(조례가 더 낮게 정할 수 있어요).',ok:['단독주택','소매점 등 일부 제1종 근린생활시설','초등학교','농업 · 임업 · 축산업 · 수산업용 창고'],cond:['공동주택(아파트 제외)','일부 제2종 근린생활시설','의료시설','노유자시설','도정공장 · 식품공장 등 일부 공장'],no:['아파트','일반음식점 · 단란주점','숙박시설','위락시설']},
'계획관리지역':{t:'별표 20',neg:1,note:'4층 이하 건축물만 지을 수 있어요(조례가 더 낮게 정할 수 있어요). 음식점과 숙박시설은 상수원 주변 등 정해진 지역에서는 지을 수 없어요.',no:['아파트','단란주점','업무시설','위락시설','판매시설(성장관리계획구역 안 3천㎡ 미만은 예외)','배출시설이 있는 일부 공장'],cond:['공동주택(아파트 제외)','숙박시설','일부 공장 · 창고']},
'농림지역':{t:'별표 21',note:'농업진흥지역 · 보전산지 · 초지는 농지법 · 산지관리법 · 초지법이 따로 정해요(국토의 계획 및 이용에 관한 법률 제76조 제5항).',ok:['농업인 · 어업인 주택','초등학교','농업 · 임업 · 축산업 · 수산업용 창고','작물 재배사 등 일부 동물 · 식물 관련 시설'],cond:['일부 제1종 · 제2종 근린생활시설','종교시설','의료시설','축사'],no:['아파트 등 공동주택','숙박시설','위락시설']},
'자연환경보전지역':{t:'별표 22',ok:['농업인 · 어업인 주택','초등학교'],cond:['일부 제1종 근린생활시설','종교용지에 짓는 종교집회장 · 종교시설','일부 동물 · 식물 관련 시설'],no:['공동주택','일반음식점','숙박시설','공장']}
};
const LD_STEPS=['지번 확인','가치','규제 정리','용도 · 규모','추천 3안','배치 예상도','수익률','보고서','브리핑 · 글'];
const LD_HEAD=[['지번 확인','주소로 용도지역과 규제 구역을 찾아요.'],['가치','면적 · 공시지가와 주변 토지 실거래로 값을 어림해요.'],['규제 정리','네 갈래로 나눠 걸리는 것이 있는지 봐요.'],
  ['건축 가능 용도와 규모','용도지역에 따라 지을 수 있는 건물과 크기를 봐요.'],['추천 3안','앞에서 확인한 사실만으로 AI가 활용안을 제안해요.'],['배치 예상도','면적과 건폐율만으로 그린 개념도예요.'],
  ['수익률','사업비와 수입을 넣어 수익률과 회수 기간을 계산해요.'],['보고서','지금까지의 내용을 「토지이용계획 확인 요약서」로 묶어요.'],['브리핑 · 블로그 글','손님에게 설명할 말과 블로그 글 초안을 AI가 써요.']];
const ldStrs=v=>arr(v).map(x=>typeof x==='string'?x:JSON.stringify(x));
const ldZoneKey=z=>{z=String(z||'').replace(/\s+/g,'');return LD_ZONE[z]?z:(Object.keys(LD_ZONE).find(k=>z.includes(k))||'');};
const ldZoneOf=p=>{if(!p)return '';for(const z of ldStrs(p['용도지역'])){const k=ldZoneKey(z);if(k)return k;}return '';};
const ldM2=v=>cnt(Math.round(v*10)/10)+'㎡';
const ldPyTxt=v=>cnt(Math.round(v/LD_PY*10)/10)+'평';

/* 규제 네 갈래. p: 조회한 필지(없으면 null), zone: 쓰는 용도지역 */
function ldAxes(p,zone){const src=p&&p._book?'적어 둔 장부에는 ':'브이월드 자료에는 ';const T={ok:['ok','문제없음'],warn:['warn','확인 필요'],bad:['bad','제한']},out=[];
  const add=(t,v,g,why,law)=>out.push({t,v,g,tag:T[g],why,law});
  if(!zone)add('용도지역','확인하지 못함','warn','용도지역을 찾지 못했어요. 토지이음에서 확인한 용도지역을 '+ldSide()+'에서 골라 주세요.','국토의 계획 및 이용에 관한 법률 제36조');
  else if(/전용주거/.test(zone))add('용도지역',zone,'warn','주택 위주로만 지을 수 있어요. 가게 · 사무실은 대부분 제한돼요.','국토의 계획 및 이용에 관한 법률 제76조');
  else if(/주거|상업|공업/.test(zone))add('용도지역',zone,'ok','용도지역만 보면 건축이 일반적으로 가능한 곳이에요. 용도별 허용 여부는 다음 단계에서 확인해요.','국토의 계획 및 이용에 관한 법률 제76조');
  else add('용도지역',zone,'bad','개발보다 보전에 무게를 둔 지역이에요. 건폐율 · 용적률이 낮고 지을 수 있는 용도가 좁아요.','국토의 계획 및 이용에 관한 법률 제76조 · 제77조 · 제78조');
  if(!p)add('용도지구 · 구역','조회하지 못함','warn','지번을 조회하지 못해 알 수 없어요. 토지이용계획확인서에서 확인해 주세요.','토지이용규제 기본법 제10조');
  else{const L=[...ldStrs(p['용도지구']),...ldStrs(p['도시개발'])].filter(x=>!/토지거래/.test(x));
    if(!L.length&&(unkP(p,'용도지구')||unkP(p,'도시개발')))add('용도지구 · 구역','확인하지 못함','warn','적어 둔 장부에 이 칸이 비어 있어요. 토지이용계획확인서에서 확인해 주세요.','토지이용규제 기본법 제10조');
    else if(!L.length)add('용도지구 · 구역','조회된 것 없음','ok',src+'지정된 용도지구 · 구역이 없어요. 다른 법령의 지역 · 지구는 토지이용계획확인서에서 한 번 더 확인해 주세요.','토지이용규제 기본법 제10조');
    else if(L.some(x=>/개발제한|문화재|국가유산|역사문화|군사|상수원|비행안전|절대보호|농업진흥|보전산지/.test(x)))add('용도지구 · 구역',L.join(', '),'bad','건축이나 형질 변경이 크게 묶이는 구역이 있어요. 담당 부서에 가능 여부부터 확인해 주세요.','토지이용규제 기본법 제10조 · 해당 구역의 개별 법령');
    else add('용도지구 · 구역',L.join(', '),'warn','구역마다 높이 · 용도 · 업종 제한이 따로 있어요. 구역 이름으로 조례와 개별 법령을 확인해 주세요.','토지이용규제 기본법 제10조 · 해당 구역의 개별 법령');}
  if(!p)add('지구단위계획 · 정비구역','조회하지 못함','warn','지번을 조회하지 못해 알 수 없어요.','국토의 계획 및 이용에 관한 법률 제54조');
  else{const jb=ldStrs(p['정비구역']),jd=p['지구단위계획'];
    if(jb.length)add('지구단위계획 · 정비구역','정비구역: '+jb.join(', '),'bad','정비구역 안에서는 건축 · 용도변경 · 토지 분할에 시장 · 군수 등의 허가가 필요해요.','도시 및 주거환경정비법 제19조');
    else if(jd==='Y')add('지구단위계획 · 정비구역','지구단위계획구역 해당','warn','지구단위계획이 건폐율 · 용적률 · 높이 · 용도를 따로 정해요. 결정도와 시행지침을 확인해 주세요.','국토의 계획 및 이용에 관한 법률 제54조');
    else if(jd==='N'&&unkP(p,'정비구역'))add('지구단위계획 · 정비구역','정비구역 확인 필요','warn','지구단위계획구역은 아니라고 적었지만 정비구역 칸이 비어 있어요. 토지이용계획확인서에서 확인해 주세요.','도시 및 주거환경정비법 제19조');
    else if(jd==='N')add('지구단위계획 · 정비구역','해당 없음','ok',src+'지구단위계획구역 · 정비구역이 아니라고 나와요.','국토의 계획 및 이용에 관한 법률 제54조');
    else add('지구단위계획 · 정비구역','확인하지 못함','warn','자료에 해당 여부가 없어요. 토지이용계획확인서에서 확인해 주세요.','국토의 계획 및 이용에 관한 법률 제54조');}
  const th=p&&p['토지거래허가구역'];
  if(th==='Y')add('토지거래허가','허가구역 해당','bad','기준 면적을 넘는 토지는 계약 전에 시장 · 군수 · 구청장의 허가를 받아야 하고, 허가 없이 맺은 계약은 효력이 없어요. 허가받은 목적대로 써야 하는 기간도 있어요.','부동산 거래신고 등에 관한 법률 제11조 · 제17조');
  else if(th==='N')add('토지거래허가','해당 없음','ok',src+'허가구역이 아니라고 나와요. 지정은 수시로 바뀌니 계약 전에 다시 확인해 주세요.','부동산 거래신고 등에 관한 법률 제10조 · 제11조');
  else add('토지거래허가','확인하지 못함','warn',(p?'자료에 해당 여부가 없어요.':'지번을 조회하지 못해 알 수 없어요.')+' 시 · 군 · 구 고시를 확인해 주세요.','부동산 거래신고 등에 관한 법률 제10조 · 제11조');
  return out;}

/* 건축 규모. o: {area, zone, bcr, far, fl} (bcr · far 가 비면 법정 상한) */
function ldScale(o){const lim=LD_ZONE[o.zone]||null,area=+o.area||0,bcr=+o.bcr||(lim?lim[0]:0),far=+o.far||(lim?lim[1]:0);
  if(!(area>0)||!(bcr>0)||!(far>0))return null;
  const cap=LD_FL4.includes(o.zone)?4:null,foot=area*bcr/100;let gfa=area*far/100,fl=Math.max(1,Math.ceil(far/bcr)),capped=false;
  if(cap&&fl>cap){fl=cap;capped=true;}if(cap)gfa=Math.min(gfa,foot*cap);
  let n=Math.round(+o.fl||0)||fl;if(cap&&n>cap)n=cap;n=Math.max(1,Math.min(120,n));
  const plate=Math.min(foot,gfa/n);
  return {area,bcr,far,law:lim,own:!!(+o.bcr||+o.far),over:!!lim&&(bcr>lim[0]||far>lim[1]),foot,gfa,fl,cap,capped,n,plate,built:plate*n};}
/* 수익 계산. 금액은 만원 */
function ldYield(o,gfa){const land=+o.land||0,build=(gfa||0)*(+o.cost||0),soft=build*(+o.soft||0)/100,total=land+build+soft;
  if(!total||!(+o.cost))return null;
  if(o.mode==='sale'){const rev=+o.saleAmt||0;if(!rev)return null;const profit=rev-total;return {mode:'sale',land,build,soft,total,rev,profit,rate:profit/total};}
  const gross=(+o.rentM||0)*12;if(!gross)return null;const dep=+o.dep||0,net=gross*(1-(+o.vac||0)/100),own=total-dep;
  return {mode:'rent',land,build,soft,total,dep,gross,net,own,rate:own>0?net/own:null,cap:net/total,payback:net>0&&own>0?own/net:null};}

/* 배치 예상도(위에서 본 그림). ratio = 가로 ÷ 세로 */
function ldPlanSvg(area,plate,ratio,paper){const W=Math.sqrt(area*ratio),D=area/W,k=Math.sqrt(plate/area),bw=W*k,bd=D*k;
  const VW=360,VH=300,pad=44,s=Math.min((VW-pad*2)/W,(VH-pad*2)/D),lw=W*s,ld=D*s,x0=(VW-lw)/2,y0=(VH-ld)/2,bx=x0+(lw-bw*s)/2,by=y0+(ld-bd*s)/2;
  const c=paper?{lot:'#faf7f1',ln:'#8a8377',b:'#e6d3a3',bs:'#8f6b24'}:{lot:'var(--panel)',ln:'var(--line-2)',b:'var(--accent-weak)',bs:'var(--accent)'};
  const svg=S('svg',{class:paper?null:'ld-plot',viewBox:'0 0 '+VW+' '+VH,role:'img','aria-label':'배치 예상도. 대지 가로 '+W.toFixed(1)+'m, 세로 '+D.toFixed(1)+'m 안에 건물 바닥 가로 '+bw.toFixed(1)+'m, 세로 '+bd.toFixed(1)+'m'});
  svg.append(S('rect',{x:x0,y:y0,width:lw,height:ld,style:'fill:'+c.lot+';stroke:'+c.ln,'stroke-width':1.5,'stroke-dasharray':'6 4'}),
    S('rect',{x:bx,y:by,width:bw*s,height:bd*s,style:'fill:'+c.b+';stroke:'+c.bs,'stroke-width':2}),
    S('text',{x:VW/2,y:y0-10,'text-anchor':'middle'},'대지 가로 '+W.toFixed(1)+'m'),
    S('text',{x:x0-10,y:VH/2,'text-anchor':'middle',transform:'rotate(-90 '+(x0-10)+' '+(VH/2)+')'},'세로 '+D.toFixed(1)+'m'),
    S('text',{x:VW/2,y:y0+ld+18,'text-anchor':'middle'},'점선 = 대지 '+cnt(Math.round(area))+'㎡'));
  if(bd*s>34&&bw*s>96)svg.append(S('text',{x:VW/2,y:VH/2-3,'text-anchor':'middle',class:'b'},'건물 바닥'),S('text',{x:VW/2,y:VH/2+13,'text-anchor':'middle'},cnt(Math.round(plate))+'㎡'));
  return svg;}
/* 건물 덩어리(비스듬히 본 그림). 한 층 높이 3.3m로 가정 */
function ldMassSvg(area,plate,ratio,floors,paper){const W=Math.sqrt(area*ratio),D=area/W,k=Math.sqrt(plate/area),bw=W*k,bd=D*k,H=floors*3.3,ox=(W-bw)/2,oy=(D-bd)/2;
  const cs=Math.cos(Math.PI/6),pr=(x,y,z)=>[(x-y)*cs,(x+y)*.5-z];
  const lot=[[0,0,0],[W,0,0],[W,D,0],[0,D,0]].map(q=>pr(...q)),box=[];for(const z of [0,H])for(const [x,y] of [[ox,oy],[ox+bw,oy],[ox+bw,oy+bd],[ox,oy+bd]])box.push(pr(x,y,z));
  const all=[...lot,...box],minX=Math.min(...all.map(q=>q[0])),maxX=Math.max(...all.map(q=>q[0])),minY=Math.min(...all.map(q=>q[1])),maxY=Math.max(...all.map(q=>q[1]));
  const VW=360,VH=300,pad=22,s=Math.min((VW-pad*2)/(maxX-minX),(VH-pad*2-16)/(maxY-minY)),tx=(VW-(maxX-minX)*s)/2-minX*s,ty=(VH-16-(maxY-minY)*s)/2-minY*s;
  const P=(x,y,z)=>{const q=pr(x,y,z);return (q[0]*s+tx).toFixed(1)+','+(q[1]*s+ty).toFixed(1);},poly=(pts,style,extra)=>S('polygon',Object.assign({points:pts.map(q=>P(...q)).join(' '),style},extra||{}));
  const c=paper?{lot:'#faf7f1',ln:'#8a8377',top:'#f1e4c1',l:'#e0c98f',r:'#cdb06a',bs:'#8f6b24'}:{lot:'var(--panel)',ln:'var(--line-2)',top:'color-mix(in srgb,var(--accent) 16%,var(--panel))',l:'color-mix(in srgb,var(--accent) 30%,var(--panel))',r:'color-mix(in srgb,var(--accent) 46%,var(--panel))',bs:'var(--accent)'};
  const svg=S('svg',{class:paper?null:'ld-plot',viewBox:'0 0 '+VW+' '+VH,role:'img','aria-label':'건물 덩어리 그림. '+floors+'층, 높이 약 '+H.toFixed(1)+'m'});
  svg.append(poly([[0,0,0],[W,0,0],[W,D,0],[0,D,0]],'fill:'+c.lot+';stroke:'+c.ln,{'stroke-width':1.5,'stroke-dasharray':'6 4'}),
    poly([[ox,oy+bd,0],[ox+bw,oy+bd,0],[ox+bw,oy+bd,H],[ox,oy+bd,H]],'fill:'+c.l+';stroke:'+c.bs,{'stroke-width':1.5,'stroke-linejoin':'round'}),
    poly([[ox+bw,oy,0],[ox+bw,oy+bd,0],[ox+bw,oy+bd,H],[ox+bw,oy,H]],'fill:'+c.r+';stroke:'+c.bs,{'stroke-width':1.5,'stroke-linejoin':'round'}),
    poly([[ox,oy,H],[ox+bw,oy,H],[ox+bw,oy+bd,H],[ox,oy+bd,H]],'fill:'+c.top+';stroke:'+c.bs,{'stroke-width':1.5,'stroke-linejoin':'round'}));
  const stepN=Math.max(1,Math.ceil(floors/24));
  for(let i=stepN;i<floors;i+=stepN){const z=i*3.3;svg.append(S('polyline',{points:[P(ox,oy+bd,z),P(ox+bw,oy+bd,z),P(ox+bw,oy,z)].join(' '),style:'fill:none;stroke:'+c.bs,'stroke-width':.7,'stroke-opacity':.55}));}
  svg.append(S('text',{x:VW/2,y:VH-8,'text-anchor':'middle'},floors+'층 · 높이 약 '+H.toFixed(1)+'m (한 층 3.3m 가정)'));
  return svg;}

/* 지번 주소 → {gu:'양평군', umd:'양서면 대심리'}. 실거래(by_code)의 dong 은 umdNm 과 글자가 같아야 해요: 동 지역 「망원동」, 읍 · 면 지역 「양서면 대심리」 */
function ldUmd(addr){const t=String(addr||'').trim().split(/\s+/).filter(Boolean);
  while(t.length&&/^(산)?\d[\d\-]*(번지)?$|^산$|^번지$/.test(t[t.length-1]))t.pop();
  let i=-1;for(let k=0;k<Math.min(3,t.length);k++)if(/[시군구]$/.test(t[k])&&(k<2||/시$/.test(t[1])))i=k;
  const u=i>=0?t.slice(i+1):[],ok=u.length>0&&u.length<=2&&/(동|가|리)$/.test(u[u.length-1]);
  return {gu:i<0?'':t.slice(i===2?1:i,i+1).join(' '),umd:ok?u.join(' '):''};}
const ldLandRow=d=>{const sh=String(d.shareDealing==null?'':d.shareDealing).trim();
  return {date:d.contractDate||'',dong:d.umdNm||'',jimok:d.jimok||'',use:d.landUse||'',area:+d.dealArea||+d.exclusiveArea||0,price:+d.priceMan||0,canceled:!!d.canceled,share:!!sh&&!/^(n|no|false|0|아니오|없음|해당없음)$/i.test(sh)};};
/* 주변 토지 실거래. 토지는 지번이 가려져 신고돼서(예: 6*) 주소로 물으면 한 건도 안 나와요.
   그래서 주소로는 법정동 코드만 얻고, 시군구 코드 + 법정동 이름으로 다시 물어요. scope 'umd' = 같은 동 · 리, 'gu' = 시 · 군 · 구 전체(자료가 많아 최근 3개월까지) */
async function ldLandDeals(address,months,scope){months=Math.min(24,Math.max(1,+months||12));
  const r0=await cached('ld0'+address,()=>callSrv(HO,'get_recent_deals',{address,months:1,trade_type:'매매',property_types:['토지']}));
  const q=(r0&&r0.query)||{},code=String(q.regionCd||'').slice(0,5),loc=ldUmd(q.resolved||address);
  if(!/^\d{5}$/.test(code))throw {code:'ld_noregion'};
  const ask=inp=>cached('ldc'+JSON.stringify(inp),()=>callSrv(HO,'get_recent_deals_by_code',inp));
  const pack=(p,meta)=>Object.assign({all:((p&&p.deals)||[]).map(ldLandRow).filter(d=>!d.canceled&&d.price>0&&d.area>0).map(d=>{d.py=d.price/(d.area/LD_PY);return d;}),truncated:!!(p&&p.truncated)},meta);
  if(scope!=='gu'&&loc.umd)return pack(await ask({lawd_cd:code,dong:loc.umd,months,trade_type:'매매',property_types:['토지']}),{scope:'umd',where:[loc.gu,loc.umd].filter(Boolean).join(' '),gu:loc.gu,months});
  let m=Math.min(months,3),p;
  try{p=await ask({lawd_cd:code,months:m,trade_type:'매매',property_types:['토지']});}
  catch(e){if(e&&e.code==='response_too_large'&&m>1){m=1;p=await ask({lawd_cd:code,months:1,trade_type:'매매',property_types:['토지']});}else throw e;}
  return pack(p,{scope:'gu',where:(loc.gu||'시 · 군 · 구')+' 전체',gu:loc.gu,months:m,noUmd:!loc.umd,asked:months});}

function toolLandProposal({side,main,handoff:hand}){
  const P=Object.assign({addrs:'',zone:'',area:'',gongsi:'',ask:'',bcr:'',far:'',shape:'1',fl:'',mode:'rent',land:'',cost:'',soft:10,rentM:'',dep:'',vac:10,saleAmt:'',months:24,same:'all',scope:'umd'},store.get('land-proposal.s',{}));
  P.months=[6,12,24].includes(+P.months)?+P.months:24;if(P.scope!=='gu')P.scope='umd';
  const save=()=>store.set('land-proposal.s',P);
  let step=1,parcels=[],sel=0,looked=false,deals=null,dealsErr=null,dealsAt='',saw6=false,saved8=false,srcErr=null;const ai={plans:null,raw:'',brief:'',blog:''};
  if(hand&&hand.addr){P.addrs=String(hand.addr);save();}

  const ta=$('textarea',{class:'inp',id:'ld-lp-addr',rows:3,spellcheck:'false','data-demo':'addr',style:'min-height:92px',placeholder:'예: 경기 파주시 문산읍 문산리 100\n여러 필지는 한 줄에 하나씩'});ta.value=P.addrs;
  const sug=$('div',{class:'stack',style:'gap:6px'});
  const zoneSel=selectEl('ld-lp-zone',[['','조회한 용도지역 따르기'],...Object.keys(LD_ZONE)],P.zone);zoneSel.onchange=()=>{P.zone=zoneSel.value;save();draw();};
  side.append($('form',{class:'stack',onsubmit(e){e.preventDefault();lookup();}},field('지번 주소 (한 줄에 하나)',ta,'ld-lp-addr'),
    $('button',{type:'submit',class:'btn btn-primary',text:'지번 확인하기'}),sug,field('용도지역 직접 고르기',zoneSel,'ld-lp-zone'),
    $('p',{class:'hint',text:'조회가 안 되거나 결과가 다르면 토지이음에서 확인한 용도지역을 직접 골라 주세요. 고르면 조회 결과보다 먼저 써요.'}),
    $('button',{type:'button',class:'btn btn-text',text:'넣은 값 모두 비우기',onclick(){Object.assign(P,{addrs:'',zone:'',area:'',gongsi:'',ask:'',bcr:'',far:'',fl:'',land:'',cost:'',rentM:'',dep:'',saleAmt:''});save();ta.value='';zoneSel.value='';parcels=[];looked=false;deals=null;ai.plans=null;ai.raw=ai.brief=ai.blog='';sug.replaceChildren();toast('비웠어요');go(1);}})));

  const bar=$('ol',{class:'ld-steps'}),body=$('div',{class:'stack'}),nav=$('div',{class:'ld-nav'});
  main.replaceChildren($('nav',{'aria-label':'진행 단계'},bar),body,nav);

  const okP=()=>parcels.filter(x=>x.p),cur=()=>{const o=okP();return (parcels[sel]&&parcels[sel].p)||(o[0]&&o[0].p)||null;};
  const zone=()=>P.zone||ldZoneOf(cur()),scale=()=>ldScale({area:P.area,zone:zone(),bcr:P.bcr,far:P.far,fl:P.fl});
  const addrTxt=()=>okP().map(x=>x.p['정제주소']||x.p['주소']||x.addr).join(' / ')||P.addrs.split('\n').filter(Boolean).join(' / ');
  /* 실거래: 고른 비교 범위(전체 · 같은 용도지역)의 줄, 그 가운데 평당가 계산에 쓰는 줄(지분 거래 뺌) */
  const zShort=()=>{const z=zone();return z?z.replace(/지역$/,''):'';};
  const dealRows=()=>{if(!deals)return [];const zk=zShort();return P.same==='zone'&&zk&&deals.all.some(d=>d.use)?deals.all.filter(d=>d.use&&d.use.replace(/\s+/g,'').includes(zk)):deals.all;};
  const dealUse=()=>dealRows().filter(d=>!d.share);
  const dealLine=()=>{const u=dealUse();if(!u.length)return '';return '평당가 중위 '+eok(med(u.map(d=>d.py)))+' ('+deals.where+(u.length<deals.all.filter(d=>!d.share).length?' · 같은 용도지역만':'')+', '+u.length+'건, 최근 '+ldPeriod(deals.months)+')';};
  const yieldNow=()=>{const sc=scale();return sc?ldYield(Object.assign({},P,{land:P.land===''?P.ask:P.land}),sc.built):null;};
  const done=n=>n===1?okP().length>0||!!P.zone:n===2?+P.area>0:n===3?okP().length>0:n===4?!!scale():n===5?!!(ai.plans||ai.raw):n===6?saw6&&!!scale():n===7?!!yieldNow():n===8?saved8:!!(ai.brief||ai.blog);
  function go(n,focus){step=Math.max(1,Math.min(9,n));draw();
    if(focus){const h=body.querySelector('.ld-stepttl');if(h)h.focus({preventScroll:true});main.scrollIntoView({behavior:smooth(),block:'start'});}}
  function drawBar(){bar.replaceChildren(...LD_STEPS.map((l,i)=>{const n=i+1,c=n===step,dn=done(n);
      return $('li',null,$('button',{type:'button',class:'ld-step'+(dn?' done':''),'aria-current':c?'step':null,onclick(){go(n);}},$('span',{class:'n',text:n}),$('span',{class:'l',text:l}),$('span',{class:'st',text:c?'지금':dn?'완료':''})));}));
    const b=bar.querySelector('[aria-current]');if(b){const r=b.getBoundingClientRect(),br=bar.getBoundingClientRect();bar.scrollLeft+=r.left-br.left-(br.width-r.width)/2;}}
  function draw(){drawBar();const h=LD_HEAD[step-1];
    body.replaceChildren($('div',null,$('h2',{class:'ld-stepttl',tabindex:-1,text:step+'. '+h[0]}),$('p',{class:'ld-stepsub',text:h[1]})),...[].concat(STEP[step-1]()).filter(Boolean));
    nav.replaceChildren($('button',{type:'button',class:'btn',disabled:step===1,text:'이전',onclick(){go(step-1,true);}}),$('span',{class:'pos',text:step+' / 9 단계'}),
      step<9?$('button',{type:'button',class:'btn btn-primary',text:'다음: '+LD_STEPS[step],onclick(){go(step+1,true);}}):$('button',{type:'button',class:'btn',text:'처음으로',onclick(){go(1,true);}}));}
  const card=t=>$('div',{class:'card state'},$('span',{text:t}));
  const need=(t,n,label)=>$('div',{class:'card state'},$('span',{text:t}),$('button',{type:'button',class:'btn',text:label,onclick(){go(n,true);}}));
  const grid=(...k)=>$('div',{class:'ld-grid'},k);

  /* ---------- 1. 지번 확인 ---------- */
  async function lookup(){const list=[...new Set(ta.value.split('\n').map(s=>s.trim()).filter(Boolean))].slice(0,10);
    if(!list.length){ta.focus();toast('주소를 넣어 주세요');return;}
    P.addrs=list.join('\n');ta.value=P.addrs;save();sug.replaceChildren();step=1;parcels=[];sel=0;deals=null;dealsErr=null;looked=true;srcErr=null;drawBar();nav.replaceChildren();
    busy(body,list.length>1?list.length+'필지의 토지이용 규제를 확인하는 중이에요':'토지이용 규제를 확인하는 중이에요');
    const res=list.map(addr=>({addr}));let stop=null;
    await pool(res,2,async r=>{if(stop){r.err=stop;return;}
      try{const p=await analyzeAddress(r.addr);if(p&&p['성공']!==false&&(p['위도']||p._book))r.p=p;else r.err='이 주소를 찾지 못했어요.';}
      catch(e){if(e&&e.code&&e.code!=='tool_error'){r.err=errText(e);if(demoCan(e)||e.need)srcErr=e;if(['no_mcp','not_granted','capability_disabled','server_not_connected','needs_reauth'].includes(e.code))stop=r.err;}else r.err='이 주소를 찾지 못했어요.';}});
    parcels=res;sel=Math.max(0,res.findIndex(x=>x.p));
    if(DEMO.on&&!+P.area){Object.assign(P,{area:330,gongsi:1250000,ask:85000});save();}
    if(list.length===1&&!res[0].p&&!stop){try{const s=await searchPlace(list[0]),seen=new Set(),pl=arr(s&&s['결과']).filter(x=>x&&x['주소']&&!seen.has(x['주소'])&&seen.add(x['주소']));
        if(pl.length)sug.replaceChildren($('span',{class:'t1 faint',text:'주소 대신 이름으로 찾은 곳이에요. 맞는 곳을 고르세요'}),...pl.slice(0,6).map(x=>$('button',{type:'button',class:'btn ld-sug',onclick(){ta.value=x['주소'];lookup();}},
          $('b',{text:x['이름']||x['주소']}),$('span',{text:[String(x['분류']||'').split('>').pop().trim(),x['주소']].filter(Boolean).join(' · ')}))));}catch(e){}}
    draw();}
  function step1(){const ok=okP(),bad=parcels.filter(x=>!x.p),p=cur();
    if(!looked&&!ok.length)return [card(P.zone?'용도지역을 「'+P.zone+'」(으)로 직접 골랐어요. 지번을 조회하지 않아도 4단계부터 규모를 계산할 수 있어요. 규제 구역까지 보려면 '+ldSide()+'에 주소를 넣고 「지번 확인하기」를 눌러 주세요.':ldSide()+'에 지번 주소를 넣고 「지번 확인하기」를 누르면 용도지역, 토지거래허가구역, 지구단위계획, 정비구역 해당 여부를 찾아요. 여러 필지는 한 줄에 하나씩 넣으면 돼요.'),
      $('div',{class:'chips'},demoTry(()=>lookup(),'예시 지번으로 해 보기')),
      $('p',{class:'hint',text:'공식 「토지이용계획확인서」는 토지이음(eum.go.kr)이나 정부24에서 발급받아요. 이 도구는 그 서류를 읽기 쉽게 정리하고 설명 자료를 만드는 데 써요.'})];
    const out=[];
    if(ok.length>1){const t=ldWide(table([{label:'주소',get:x=>x.p['정제주소']||x.addr},{label:'용도지역',get:x=>ldStrs(x.p['용도지역']).join(', ')||'–'},{label:'토지거래허가',get:x=>x.p['토지거래허가구역']==='Y'?'해당':x.p['토지거래허가구역']==='N'?'해당 없음':'–'},{label:'지구단위',get:x=>x.p['지구단위계획']==='Y'?'해당':x.p['지구단위계획']==='N'?'해당 없음':'–'}],ok,{onRow(x){sel=parcels.indexOf(x);draw();},isSel:x=>parcels.indexOf(x)===sel,limit:10}),640);
      out.push(panel('확인한 필지 '+ok.length+'곳','줄을 누르면 그 필지를 기준으로 계산해요',tools(copyBtn(t)),t));
      if(new Set(ok.map(x=>ldZoneOf(x.p))).size>1)out.push($('p',{class:'hint warn',text:'필지마다 용도지역이 달라요. 둘 이상의 용도지역에 걸친 대지는 건폐율 · 용적률을 따로 따져야 해요(국토의 계획 및 이용에 관한 법률 제84조). 이 도구는 고른 필지 하나를 기준으로 계산해요.'}));}
    if(p){const tsv=()=>[['주소',p['정제주소']||p['주소']],['용도지역',ldStrs(p['용도지역']).join(', ')],['용도지구',ldStrs(p['용도지구']).join(', ')],['토지거래허가구역',p['토지거래허가구역']],['지구단위계획',p['지구단위계획']],['정비구역',ldStrs(p['정비구역']).join(', ')]].map(x=>x.join('\t')).join('\n');
      out.push(panel(ok.length>1?'기준 필지':'필지 규제',p._book?'장부를 보고 직접 적은 값이에요 ('+p._book+')':'브이월드 도시계획 자료 기준',tools($('button',{type:'button',class:'btn',onclick:()=>copyText(tsv())},icon('copy',15),'복사'),
        $('a',{class:'btn',href:'#ledger',onclick(){handoff={addr:p['정제주소']||p['주소']};}},icon('doc',15),'건축물대장 보기')),parcelView(p)));}
    if(bad.length)out.push(panel(srcErr?'불러오지 못한 주소':'찾지 못한 주소',null,$('ul',{class:'ld-facts'},bad.map(x=>$('li',{text:x.addr+' — '+x.err}))),
      srcErr?demoOffer(srcErr,()=>lookup()):null,
      sug.childElementCount?$('p',{class:'hint warn',style:'margin-top:10px',text:'주소 대신 이름으로 찾은 곳을 '+ldSide()+' 「지번 확인하기」 아래에 띄웠어요. 맞는 곳을 누르면 그 주소로 다시 확인해요.'}):null,
      $('p',{class:'t1 muted',style:'margin:10px 0 0',text:'시 · 구 · 동과 번지를 모두 넣었는지 확인해 주세요. 조회가 안 돼도 '+ldSide()+'에서 용도지역을 직접 고르면 4단계부터 쓸 수 있어요.'})));
    out.push($('p',{class:'hint warn',text:'공식 「토지이용계획확인서」는 토지이음(eum.go.kr)이나 정부24에서 발급받아요. 계약 전에는 그 서류와 시 · 군 · 구청 확인이 꼭 필요하고, 이 화면은 그 서류를 대신하지 않아요.'}));
    return out;}

  /* ---------- 2. 가치 ---------- */
  function step2(){const out=$('div',{class:'stack'}),box=$('div',{class:'stack'});
    const mo=chips('기간',[[6,'6개월'],[12,'1년'],[24,'2년']],P.months,v=>{P.months=v;save();if(deals)load();});
    const sc=chips('범위',[['umd','같은 동 · 리'],['gu','시 · 군 · 구 전체']],P.scope,v=>{P.scope=v;save();if(deals)load();});
    function calc(){const a=+P.area||0,g=+P.gongsi||0,ask=+P.ask||0,py=a/LD_PY;
      out.replaceChildren(a?tiles([['토지 면적',ldM2(a),ldPyTxt(a)],g?['공시지가 합계',eok(a*g/1e4),'㎡당 '+cnt(g)+'원 · 평당 '+eok(g*LD_PY/1e4)]:['공시지가 합계','–','㎡당 값을 넣어 주세요'],ask?['희망가 평당',eok(ask/py),'합계 '+eok(ask)]:['희망가 평당','–','희망가를 넣어 주세요'],g&&ask?['희망가 ÷ 공시지가',(ask/(a*g/1e4)).toFixed(2)+'배','공시지가는 시세보다 낮은 것이 보통이에요']:null]):$('div',{class:'card state'},$('span',{text:'토지 면적을 넣으면 평수와 평당가를 계산해요. 면적은 토지대장이나 토지이용계획확인서에 나와요.'}),$('button',{type:'button',class:'btn',text:'예시 값 넣기',onclick(){Object.assign(P,{area:330,gongsi:1250000,ask:85000});save();toast('예시 값을 넣었어요. 내 땅 값으로 바꿔 주세요');draw();}})));}
    const widen=()=>$('button',{type:'button',class:'btn',text:((deals&&deals.gu)||'시 · 군 · 구')+' 전체로 넓혀 보기 (최근 3개월)',onclick(){P.scope='gu';save();sc.set('gu');load();}});
    function drawDeals(){const a=+P.area||0,ask=+P.ask||0;
      if(dealsErr){if(dealsErr.code==='ld_noregion')box.replaceChildren($('div',{class:'card state err',role:'alert'},$('span',{text:'! 이 주소가 어느 시 · 군 · 구인지 찾지 못했어요. 시 · 구 · 동과 번지까지 적은 지번 주소로 다시 확인해 주세요.'})));else fail(box,dealsErr,load);return;}
      if(!deals){box.replaceChildren();return;}
      const at=deals.where+' · 최근 '+ldPeriod(deals.months)+' · 국토교통부 실거래 신고',zk=zShort(),hasUse=deals.all.some(d=>d.use),list=dealRows(),use=dealUse(),shareN=list.length-use.length;
      const sameChips=hasUse&&zk?chips('비교',[['all','전체'],['zone','같은 용도지역만']],P.same,v=>{P.same=v;save();drawDeals();drawBar();}):null;
      const notes=[deals.noUmd?$('p',{class:'hint warn',text:'주소에서 동 · 리 이름을 읽지 못해 '+deals.where+'를 가져왔어요. 「시 · 구 · 동 번지」 꼴의 지번 주소로 확인하면 같은 동 · 리만 볼 수 있어요.'}):null,
        deals.scope==='gu'&&deals.asked>deals.months?$('p',{class:'hint',text:'시 · 군 · 구 전체는 자료가 많아 최근 '+ldPeriod(deals.months)+'만 받았어요. 동네가 달라 값 차이가 클 수 있으니 「같은 용도지역만」으로 좁혀 보세요.'}):null,
        deals.truncated?$('p',{class:'hint warn',text:'자료가 많아 일부만 받았어요. 기간을 줄이면 빠짐없이 볼 수 있어요.'}):null];
      if(!list.length){box.replaceChildren(panel('주변 토지 실거래',at,sameChips?sameChips.el:null,$('p',{class:'muted',text:deals.all.length?'같은 용도지역 거래가 없어요. 「전체」로 바꿔 보세요.':'이 범위에서는 최근 '+ldPeriod(deals.months)+' 동안 신고된 토지 매매가 없어요.'+(deals.scope==='umd'?' 기간을 늘리거나 범위를 넓혀 보세요.':' 토지 거래가 드문 곳이에요.')}),
          !deals.all.length&&deals.scope==='umd'?$('div',{class:'chips',style:'margin-top:12px'},widen()):null),...notes);return;}
      const pm=use.length?med(use.map(d=>d.py)):null,conv=pm!=null&&a?pm*a/LD_PY:null;
      const t=ldWide(table([{label:'계약일',get:x=>x.date},{label:'동 · 리',get:x=>x.dong},{label:'지목',get:x=>x.jimok||'–'},{label:'용도지역',get:x=>x.use||'–'},{label:'면적 ㎡',get:x=>x.area,num:1,fmt:v=>cnt(Math.round(v))},{label:'거래가',get:x=>x.price,num:1,fmt:eok},{label:'평당가',get:x=>x.share?null:x.py,num:1,fmt:eok},shareN?{label:'비고',get:x=>x.share?'지분 거래':''}:null].filter(Boolean),list,{sort:0,limit:10}),shareN?780:700);
      box.replaceChildren(pm!=null?tiles([['주변 토지 평당가 중위',eok(pm),cnt(use.length)+'건 · 최저 '+eok(Math.min(...use.map(d=>d.py)))+' ~ 최고 '+eok(Math.max(...use.map(d=>d.py)))],conv!=null?['이 면적에 대입하면',eok(conv),ldPyTxt(a)+' × 중위 평당가']:null,conv!=null&&ask?['희망가와 차이',(ask-conv>=0?'+':'−')+eok(Math.abs(ask-conv)),ask>=conv?'희망가가 중위값보다 높아요':'희망가가 중위값보다 낮아요']:null]):null,
        panel('주변 토지 실거래',at,tools(copyBtn(t)),sameChips?$('div',{style:'margin-bottom:12px'},sameChips.el):null,t,
          deals.scope==='umd'&&use.length<3?$('div',{class:'chips',style:'margin-top:12px'},widen()):null),
        ...notes,
        use.length&&use.length<3?$('p',{class:'hint warn',text:'거래가 '+use.length+'건뿐이라 중위값이 한두 건에 좌우돼요. 참고로만 봐 주세요.'}):null,
        $('p',{class:'hint warn',text:'토지는 모양 · 도로에 닿는 길이 · 경사 · 지목에 따라 바로 옆 땅과도 값이 크게 달라요. 중위 평당가는 흐름을 보는 참고 값이고 감정평가를 대신하지 않아요. 토지 실거래는 지번 끝자리가 가려져 공개돼서 어느 필지인지는 알 수 없어요.'+(shareN?' 지분만 거래된 '+shareN+'건은 평당가 계산에서 뺐어요.':'')}));}
    async function load(){const p=cur(),addr=(p&&(p['정제주소']||p['주소']))||P.addrs.split('\n')[0];
      if(!addr){toast('먼저 '+ldSide()+'에 주소를 넣어 주세요');ta.focus();return;}
      dealsErr=null;busy(box,'주변 토지 실거래를 불러오는 중이에요');
      try{deals=await ldLandDeals(addr,P.months,P.scope);if(deals.scope!==P.scope)sc.set(deals.scope);}catch(e){deals=null;dealsErr=e||{};}
      if(step===2)drawDeals();drawBar();}
    calc();drawDeals();
    return [panel('토지 기본 값','서류에서 확인한 값을 넣어 주세요',grid(
        ldNumIn('ld-lp-area','토지 면적 (여러 필지는 합계)',P.area,'㎡',v=>{P.area=v;save();calc();drawDeals();drawBar();},'예: 330'),
        ldNumIn('ld-lp-gongsi','개별공시지가',P.gongsi,'원/㎡',v=>{P.gongsi=v;save();calc();},'예: 1250000'),
        ldNumIn('ld-lp-ask','매도 희망가 · 매입 예정가',P.ask,'만원',v=>{P.ask=v;save();calc();drawDeals();},'예: 85000')),
        $('p',{class:'t1 muted',style:'margin:12px 0 0',text:'면적과 공시지가를 자동으로 가져오는 자료가 없어 직접 넣어야 해요. 개별공시지가는 부동산공시가격알리미(realtyprice.kr)나 토지이음에서 볼 수 있어요.'})),
      out,
      panel('주변 토지 실거래 불러오기','같은 동 · 리에서 신고된 토지 매매를 가져와요',$('div',{class:'ld-grid'},field('범위',sc.el),field('기간',mo.el)),
        $('div',{class:'chips',style:'margin-top:14px'},$('button',{type:'button',class:'btn btn-primary',text:'실거래 불러오기',onclick:load})),
        $('p',{class:'t1 muted',style:'margin:12px 0 0',text:'시 · 군 · 구 전체는 자료가 많아 최근 3개월까지만 받아요.'})),
      box];}

  /* ---------- 3. 규제 정리 ---------- */
  const axisCard=a=>$('div',{class:'ld-axis'},$('h3',null,$('span',{text:a.t}),$('span',{class:'tag '+a.tag[0],text:a.tag[1]})),$('div',{class:'v',text:a.v}),$('div',{class:'w',text:a.why}),$('div',{class:'law',text:'근거: '+a.law}));
  function step3(){const p=cur(),ax=ldAxes(p,zone()),ok=okP(),n=g=>ax.filter(a=>a.g===g).length,out=[];
    if(!p)out.push($('p',{class:'hint warn',text:'지번을 조회하지 못해 용도지역만 볼 수 있어요. 나머지 세 갈래는 토지이용계획확인서를 보고 확인해 주세요.'}));
    out.push(tiles([['문제없음',n('ok')+'갈래'],['확인 필요',n('warn')+'갈래'],['제한',n('bad')+'갈래']]),
      panel('네 갈래로 본 규제',p?(p['정제주소']||p['주소'])+' · 브이월드 자료 기준':'직접 고른 용도지역 기준',tools($('button',{type:'button',class:'btn',onclick:()=>copyText(ax.map(a=>a.t+'\t'+a.v+'\t'+a.tag[1]+'\t'+a.why).join('\n'))},icon('copy',15),'복사')),$('div',{class:'ld-axes'},ax.map(axisCard))));
    if(ok.length>1){const rows=ok.map(x=>({x,ax:ldAxes(x.p,ldZoneOf(x.p))}));
      out.push(panel('필지별 판단',null,ldWide(table([{label:'주소',get:r=>r.x.p['정제주소']||r.x.addr},...[0,1,2,3].map(i=>({label:['용도지역','지구 · 구역','지구단위 · 정비','토지거래허가'][i],get:r=>r.ax[i].tag[1]}))],rows,{limit:10}),680)));}
    out.push($('p',{class:'hint',text:'「문제없음」은 브이월드 자료에서 걸리는 것이 보이지 않는다는 뜻이에요. 도로 접면(건축법 제44조), 농지 · 산지 전용, 문화유산 보호 범위처럼 이 자료에 없는 규제는 담당 부서에 따로 확인해 주세요.'}));
    return out;}

  /* ---------- 4. 건축 가능 용도와 규모 ---------- */
  const useList=(title,tag,items)=>items&&items.length?$('div',null,$('h3',null,$('span',{class:'tag '+tag[0],text:tag[1]}),$('span',{text:title})),$('ul',null,items.map(x=>$('li',{text:x})))):null;
  function usePanel(z){const u=LD_USE[z];if(!u)return null;
    return panel('지을 수 있는 대표 용도',z+' · 국토의 계획 및 이용에 관한 법률 시행령 '+u.t+' 요약',
      u.neg?$('p',{class:'t2',style:'margin:0 0 12px',text:'이 지역은 「지을 수 없는 건축물」만 정해 두었어요. 아래 금지 용도가 아니면 원칙적으로 지을 수 있어요.'}):null,
      $('div',{class:'ld-use'},u.neg?null:useList('법령상 가능',['ok','가능'],u.ok),useList(u.neg?'조례가 막을 수 있음':'조례가 허용하면 가능',['warn','조례 확인'],u.cond),useList('지을 수 없음',['bad','불가'],u.no)),
      u.note?$('p',{class:'t1 muted',style:'margin:12px 0 0',text:u.note}):null,
      $('p',{class:'t1 faint',style:'margin:8px 0 0',text:'대표 예시만 추린 요약이에요. 면적 · 도로 너비 같은 세부 조건은 뺐고, 실제 허용 여부는 시 · 군 도시계획조례와 지구단위계획이 정해요.'}));}
  function step4(){const z=zone(),lim=LD_ZONE[z],out=$('div',{class:'stack'});
    if(!z)return [need('용도지역을 알아야 지을 수 있는 용도와 규모를 볼 수 있어요. 지번을 조회하거나 '+ldSide()+'에서 용도지역을 직접 골라 주세요.',1,'1단계로 가기')];
    if(!lim)return [card('「'+z+'」의 건폐율 · 용적률 기준을 이 도구가 갖고 있지 않아요. '+ldSide()+'에서 용도지역을 직접 골라 주세요.')];
    function calc(){const sc=scale();
      if(!sc){out.replaceChildren(need('토지 면적을 넣으면 지을 수 있는 크기를 계산해요.',2,'2단계에서 면적 넣기'));return;}
      out.replaceChildren(tiles([['최대 건축면적',ldM2(sc.foot),'대지 '+ldM2(sc.area)+' × 건폐율 '+sc.bcr+'%'],['최대 연면적',ldM2(sc.gfa),sc.cap&&sc.gfa<sc.area*sc.far/100-.5?'4층 제한 때문에 용적률을 다 쓰지 못해요':'대지 × 용적률 '+sc.far+'% · '+ldPyTxt(sc.gfa)],['어림 층수',sc.fl+'층'+(sc.capped?' (제한)':''),sc.capped?'이 용도지역은 4층 이하':'용적률 ÷ 건폐율을 올림']]),
        sc.over?$('p',{class:'hint warn',text:'넣은 값이 법정 상한(건폐율 '+sc.law[0]+'% · 용적률 '+sc.law[1]+'%)보다 높아요. 지구단위계획 완화처럼 근거가 있을 때만 써 주세요.'}):null,
        !sc.own?$('p',{class:'hint warn',text:'조례 값을 넣지 않아 법정 상한으로 계산했어요. 실제 한도는 조례가 이보다 낮게 정하는 경우가 많으니, 자치법규정보시스템(elis.go.kr)에서 도시계획조례를 확인해 넣어 주세요.'}):null);drawBar();}
    calc();
    return [usePanel(z),
      panel('건폐율 · 용적률',z+'의 법정 상한은 건폐율 '+lim[0]+'% · 용적률 '+lim[1]+'%',grid(
        ldNumIn('ld-lp-bcr','조례 건폐율',P.bcr,'%',v=>{P.bcr=v;save();calc();},'비우면 법정 상한 '+lim[0]),
        ldNumIn('ld-lp-far','조례 용적률',P.far,'%',v=>{P.far=v;save();calc();},'비우면 법정 상한 '+lim[1])),
        $('p',{class:'t1 muted',style:'margin:12px 0 0',text:'법정 상한의 근거는 국토의 계획 및 이용에 관한 법률 시행령 제84조(건폐율) · 제85조(용적률)예요.'})),
      out,
      $('p',{class:'hint',text:'연면적은 용적률에 들어가는 면적이에요. 지하층과 건물에 딸린 주차장 면적은 용적률 계산에서 빠져요(건축법 시행령 제119조). 일조권 높이 제한(건축법 제61조), 주차 대수, 대지 안의 공지, 도로 접면에 따라 실제로 지을 수 있는 크기는 이보다 작아지는 것이 보통이에요.'})];}

  /* ---------- 5. 추천 3안 ---------- */
  function facts(){const p=cur(),z=zone(),sc=scale(),L=[],u=LD_USE[z];
    const a=addrTxt();if(a)L.push('주소: '+a);
    if(z)L.push('용도지역: '+z+(P.zone?' (직접 고름)':''));
    ldAxes(p,z).slice(1).forEach(x=>L.push(x.t+': '+x.v+' → 판단 「'+x.tag[1]+'」'));
    if(+P.area)L.push('토지 면적: '+ldM2(+P.area)+' ('+ldPyTxt(+P.area)+')');
    if(+P.gongsi)L.push('개별공시지가: ㎡당 '+cnt(+P.gongsi)+'원');
    if(+P.ask)L.push('매도 희망가 · 매입 예정가: '+eok(+P.ask)+(+P.area?' (평당 '+eok(+P.ask/(+P.area/LD_PY))+')':''));
    if(dealLine())L.push('주변 토지 실거래 '+dealLine());
    if(sc){L.push('건폐율 '+sc.bcr+'% · 용적률 '+sc.far+'% ('+(sc.own?'직접 넣은 조례 값':'법정 상한, 조례 값은 확인 전')+')');
      L.push('최대 건축면적 '+ldM2(sc.foot)+' · 최대 연면적 '+ldM2(sc.gfa)+' · 어림 층수 '+sc.fl+'층'+(sc.cap?' (이 용도지역은 4층 이하)':''));}
    if(u){if(u.ok)L.push('법령상 가능한 대표 용도: '+u.ok.join(', '));if(u.cond&&u.cond.length)L.push((u.neg?'조례가 막을 수 있는 용도: ':'조례가 허용하면 가능한 용도: ')+u.cond.join(', '));L.push('지을 수 없는 대표 용도: '+u.no.join(', '));if(u.note)L.push('참고: '+u.note);}
    const y=yieldNow();if(y){L.push('총사업비(어림): '+eok(y.total)+' (토지비 '+eok(y.land)+', 건축비 '+eok(y.build)+', 부대비 '+eok(y.soft)+')');
      if(y.mode==='rent')L.push('임대 가정: 연 순수입 '+eok(y.net)+', 수익률 '+(y.rate==null?'계산 불가':pct(y.rate))+(y.payback?', 회수 기간 약 '+y.payback.toFixed(1)+'년':''));
      else L.push('분양 · 매각 가정: 수입 '+eok(y.rev)+', 이익 '+eok(y.profit)+', 사업 수익률 '+pct(y.rate));}
    return L;}
  const factsPanel=L=>panel('AI에게 주는 사실','이 내용 말고는 쓰지 않게 해요',$('ul',{class:'ld-facts'},L.map(l=>$('li',{text:l}))));
  function plansView(){if(ai.plans)return [$('div',{class:'ld-plans'},ai.plans.map((x,i)=>$('div',{class:'ld-plan'},$('h3',{text:(i+1)+'안 · '+x.name}),
      [['용도',x.use],['규모',x.scale],['이 땅에 맞는 이유',x.why],['먼저 확인할 것',x.check]].filter(r=>r[1]).map(r=>$('p',null,$('span',{class:'k',text:r[0]}),r[1]))))),ldAiNote()];
    if(ai.raw){const o=$('div',{class:'ai'});renderMd(o,ai.raw);return [o,ldAiNote()];}return [];}
  const plansText=()=>ai.plans?ai.plans.map((x,i)=>(i+1)+'안 · '+x.name+'\n- 용도: '+x.use+'\n- 규모: '+x.scale+'\n- 이유: '+x.why+'\n- 먼저 확인할 것: '+x.check).join('\n\n'):ai.raw;
  function step5(){const z=zone();
    if(!z||!+P.area)return [need('용도지역과 토지 면적이 있어야 추천할 수 있어요. 숫자 없이 AI가 지어내지 않게 하려는 거예요.',!z?1:2,!z?'1단계로 가기':'2단계에서 면적 넣기')];
    const L=facts(),out=$('div',{class:'ai'}),res=$('div',{class:'stack'}),btnBox=$('div',{class:'chips'});
    const show=()=>{res.replaceChildren(...plansView(),(ai.plans||ai.raw)?$('div',{class:'chips'},$('button',{type:'button',class:'btn',onclick:()=>copyText(plansText())},icon('copy',15),'복사'),saveBtn('토지',()=>'추천 3안 · '+(addrTxt()||z),()=>plansText()+'\n\n(AI가 쓴 내용이에요. 조례와 인허가는 따로 확인해야 해요.)')):null);};
    const run=async()=>{b.disabled=true;res.replaceChildren(out);
      const t=await askClaude(['너는 한국 개업공인중개사를 돕는 토지 활용 검토 보조야. 아래 「확인된 사실」만 써서 이 땅에 맞는 활용안 3가지를 제안해.',
        '규칙: 사실에 없는 숫자 · 시설 · 개발 호재 · 시세를 지어내지 마. 수익이나 가격 전망을 단정하지 마. 「지을 수 없는 대표 용도」에 있는 것은 제안하지 마. 규모는 사실에 있는 건축면적 · 연면적 · 층수 범위 안에서만 말해. 조례나 인허가 확인이 필요한 점을 안마다 적어. 해요체, 쉬운 말.',
        '출력은 JSON 하나만. 다른 글은 쓰지 마: {"plans":[{"name":"안 이름(15자 안쪽)","use":"건물 용도","scale":"규모","why":"이 땅에 맞는 이유 1~2문장","check":"먼저 확인할 것 1~2가지"}]}','','확인된 사실:',...L.map(l=>'- '+l)].join('\n'),out,{quiet:true,demo:DEMO_AI.landPlans});
      b.disabled=false;if(t==null)return;
      const j=parseJsonLoose(t),pl=j&&Array.isArray(j.plans)?j.plans.filter(x=>x&&x.name).slice(0,3).map(x=>({name:String(x.name),use:String(x.use||''),scale:String(x.scale||''),why:String(x.why||''),check:String(x.check||'')})):null;
      if(pl&&pl.length){ai.plans=pl;ai.raw='';}else{ai.plans=null;ai.raw=t;}b.lastChild.textContent='다시 받기';show();drawBar();};
    const b=$('button',{type:'button',class:'btn btn-primary',onclick:run},icon('spark',15),$('span',{text:(ai.plans||ai.raw)?'다시 받기':'AI에게 추천 3안 받기'}));btnBox.append(b);show();
    return [factsPanel(L),panel('추천 3안','AI가 위 사실만으로 써요',btnBox,res),
      $('p',{class:'hint warn',text:'AI가 쓴 제안이에요. 실제로 지을 수 있는지는 조례 · 지구단위계획 · 인허가 협의로 정해지고, 수익은 보장되지 않아요. 건축사 검토를 거쳐 주세요.'})];}

  /* ---------- 6. 배치 예상도 ---------- */
  function step6(){const sc0=scale();
    if(!sc0)return [need('용도지역과 토지 면적이 있어야 그림을 그릴 수 있어요.',!zone()?1:2,!zone()?'1단계로 가기':'2단계에서 면적 넣기')];
    saw6=true;const fig=$('div',{class:'stack'});
    const shape=chips('대지 모양',[['1','정사각형'],['1.5','가로로 긴 3:2'],['0.667','세로로 긴 2:3']],P.shape,v=>{P.shape=v;save();calc();});
    function calc(){const sc=scale(),r=+P.shape||1;
      fig.replaceChildren($('div',{class:'ld-fig'},$('div',null,$('p',{class:'ld-figh',text:'위에서 본 배치'}),ldPlanSvg(sc.area,sc.plate,r),$('p',{class:'ld-cap',text:'점선이 대지, 색을 칠한 네모가 건물 바닥이에요.'})),
          $('div',null,$('p',{class:'ld-figh',text:'건물 덩어리'}),ldMassSvg(sc.area,sc.plate,r,sc.n),$('p',{class:'ld-cap',text:'가로줄 하나가 한 층이에요.'}))),
        tiles([['층수',sc.n+'층',sc.cap?'이 용도지역은 4층 이하':'어림 층수는 '+sc.fl+'층'],['한 층 바닥',ldM2(sc.plate),'건폐율 한도 '+ldM2(sc.foot)],['이때 연면적',ldM2(sc.built),'용적률 한도 '+ldM2(sc.gfa)]]));}
    calc();
    return [panel('그림 조건','층수를 바꾸면 한 층 바닥 크기가 달라져요',grid(field('대지 모양',shape.el),ldNumIn('ld-lp-fl','층수',P.fl,'층',v=>{P.fl=v;save();calc();},'비우면 어림 층수 '+sc0.fl))),fig,
      $('p',{class:'hint warn',text:'면적과 건폐율만으로 그린 개념도예요. 실제 필지 모양, 도로, 이웃 대지, 건물 방향을 반영하지 않았고 건물은 대지 가운데에 놓았어요. 설계 도면이 아니니 손님에게도 그렇게 설명해 주세요.'})];}

  /* ---------- 7. 수익률 ---------- */
  function step7(){const sc=scale(),out=$('div',{class:'stack'}),inBox=$('div');
    if(!sc)return [need('연면적이 있어야 건축비를 계산할 수 있어요. 용도지역과 토지 면적을 먼저 채워 주세요.',!zone()?1:2,!zone()?'1단계로 가기':'2단계에서 면적 넣기')];
    const mode=chips('방식',[['rent','지어서 임대'],['sale','지어서 분양 · 매각']],P.mode,v=>{P.mode=v;save();drawIn();calc();});
    function drawIn(){inBox.replaceChildren(grid(
        ldNumIn('ld-lp-land','토지비',P.land===''?P.ask:P.land,'만원',v=>{P.land=v;save();calc();},'예: 85000'),
        ldNumIn('ld-lp-cost','㎡당 건축비',P.cost,'만원/㎡',v=>{P.cost=v;save();calc();},'견적 값을 넣어 주세요'),
        ldNumIn('ld-lp-soft','부대비 (건축비 대비)',P.soft,'%',v=>{P.soft=v;save();calc();}),
        ...(P.mode==='rent'?[ldNumIn('ld-lp-rent','월 임대수입 합계',P.rentM,'만원',v=>{P.rentM=v;save();calc();},'예: 900'),ldNumIn('ld-lp-dep','보증금 합계',P.dep,'만원',v=>{P.dep=v;save();calc();},'없으면 비움'),ldNumIn('ld-lp-vac','공실 · 운영비',P.vac,'%',v=>{P.vac=v;save();calc();})]
          :[ldNumIn('ld-lp-sale','분양 · 매각 수입 합계',P.saleAmt,'만원',v=>{P.saleAmt=v;save();calc();},'예: 250000')])));}
    function calc(){const y=yieldNow();
      if(!y){out.replaceChildren(card(!+P.cost?'㎡당 건축비를 넣어 주세요. 건축비는 구조 · 마감 · 시기에 따라 크게 달라서 기본값을 두지 않았어요. 시공사 견적이나 건축사의 어림 값을 써 주세요.':P.mode==='rent'?'월 임대수입 합계를 넣으면 수익률과 회수 기간을 계산해요.':'분양 · 매각 수입 합계를 넣으면 이익과 수익률을 계산해요.'));drawBar();return;}
      const base=[['토지비',eok(y.land)],['건축비',eok(y.build)+' (연면적 '+ldM2(sc.built)+' × ㎡당 '+cnt(+P.cost)+'만원)'],['부대비',eok(y.soft)+' (건축비의 '+(+P.soft||0)+'%)'],['총사업비',eok(y.total)]];
      const txt=()=>['수익 검토 ('+(addrTxt()||zone())+')',...base.map(r=>r[0]+' '+r[1]),...(y.mode==='rent'?['연 임대수입 '+eok(y.gross),'연 순수입 '+eok(y.net)+' (공실 · 운영비 '+(+P.vac||0)+'% 뺌)','실투자금 '+eok(y.own)+' (보증금 '+eok(y.dep)+' 뺌)','수익률 '+(y.rate==null?'–':pct(y.rate)),'회수 기간 '+(y.payback?y.payback.toFixed(1)+'년':'–')]:['분양 · 매각 수입 '+eok(y.rev),'이익 '+eok(y.profit),'사업 수익률 '+pct(y.rate)])].join('\n');
      out.replaceChildren(y.mode==='rent'?tiles([['총사업비',eok(y.total),'토지 + 건축 + 부대비'],['연 순수입',eok(y.net),'월 '+eok(y.net/12)],['수익률',y.rate==null?'–':pct(y.rate),y.rate==null?'보증금이 총사업비보다 커요':'연 순수입 ÷ 실투자금'],['회수 기간',y.payback?y.payback.toFixed(1)+'년':'–','실투자금 ÷ 연 순수입']])
          :tiles([['총사업비',eok(y.total),'토지 + 건축 + 부대비'],['분양 · 매각 수입',eok(y.rev)],[y.profit>=0?'이익':'손실',eok(Math.abs(y.profit)),'수입 − 총사업비'],['사업 수익률',pct(y.rate),'이익 ÷ 총사업비']]),
        panel('계산 내역',null,tools($('button',{type:'button',class:'btn',onclick:()=>copyText(txt())},icon('copy',15),'복사')),kvList([...base,...(y.mode==='rent'?[['연 임대수입',eok(y.gross)],['연 순수입',eok(y.net)+' (공실 · 운영비 '+(+P.vac||0)+'% 뺌)'],['실투자금',eok(y.own)+' (총사업비 − 보증금 '+eok(y.dep)+')'],['총사업비 대비 수익률',pct(y.cap)]]:[['분양 · 매각 수입',eok(y.rev)],[y.profit>=0?'이익':'손실',eok(Math.abs(y.profit))]])])));drawBar();}
    drawIn();calc();
    return [panel('사업 조건','연면적 '+ldM2(sc.built)+' ('+sc.n+'층) 기준',$('div',{style:'margin-bottom:14px'},field('방식',mode.el)),inBox),out,
      $('p',{class:'hint warn',text:'세금(취득세 · 부가가치세 · 양도소득세 · 법인세), 대출 이자, 공사 기간의 물가 변동은 넣지 않은 어림 계산이에요. 넣은 수입이 실제로 나온다는 보장이 없으니, 임대료와 분양가는 주변 실거래로 따로 확인해 주세요.'})];}

  /* ---------- 8. 보고서 ---------- */
  function model(){const p=cur(),z=zone(),sc=scale(),ax=ldAxes(p,z),y=yieldNow(),u=LD_USE[z],o=office(),secs=[],a=+P.area||0;
    secs.push({h:'1. 필지',kv:[['주소',addrTxt()||'–'],['용도지역',z||'확인하지 못함'],a?['토지 면적',ldM2(a)+' ('+ldPyTxt(a)+')']:null,+P.gongsi?['개별공시지가','㎡당 '+cnt(+P.gongsi)+'원'+(a?' · 합계 '+eok(a*P.gongsi/1e4):'')]:null,+P.ask?['매도 희망가 · 매입 예정가',eok(+P.ask)+(a?' (평당 '+eok(P.ask/(a/LD_PY))+')':'')]:null,
      dealLine()?['주변 토지 실거래',dealLine()]:null].filter(Boolean)});
    secs.push({h:'2. 규제 정리',tbl:{head:['항목','내용','판단'],rows:ax.map(x=>[x.t,x.v,x.tag[1]])},list:ax.map(x=>x.t+': '+x.why+' ('+x.law+')')});
    if(sc)secs.push({h:'3. 건축 가능 규모',kv:[['건폐율 · 용적률',sc.bcr+'% · '+sc.far+'% ('+(sc.own?'직접 넣은 조례 값':'법정 상한, 조례 확인 전')+')'],['최대 건축면적',ldM2(sc.foot)],['최대 연면적',ldM2(sc.gfa)+' ('+ldPyTxt(sc.gfa)+')'],['어림 층수',sc.fl+'층'+(sc.cap?' (이 용도지역은 4층 이하)':'')]],fig:saw6?{area:sc.area,plate:sc.plate,r:+P.shape||1,cap:'배치 개념도 · '+sc.n+'층일 때 한 층 바닥 '+ldM2(sc.plate)+'. 실제 필지 모양과 달라요.'}:null,
      p:['일조권 높이 제한, 주차 대수, 대지 안의 공지, 도로 접면에 따라 실제 규모는 줄어들 수 있어요.']});
    if(u)secs.push({h:(sc?'4':'3')+'. 대표 용도 ('+z+')',kv:[u.neg?null:['법령상 가능',u.ok.join(', ')],u.cond&&u.cond.length?[u.neg?'조례가 막을 수 있음':'조례가 허용하면 가능',u.cond.join(', ')]:null,['지을 수 없음',u.no.join(', ')]].filter(Boolean),p:[u.note,'국토의 계획 및 이용에 관한 법률 시행령 '+u.t+'의 대표 예시예요. 실제 허용 여부는 도시계획조례와 지구단위계획이 정해요.'].filter(Boolean)});
    let n=secs.length;
    if(ai.plans||ai.raw)secs.push({h:(++n)+'. 추천 활용안',ai:1,list:ai.plans?ai.plans.map((x,i)=>(i+1)+'안 '+x.name+' — '+[x.use,x.scale,x.why].filter(Boolean).join(' / ')+(x.check?' (먼저 확인: '+x.check+')':'')):ai.raw.split('\n').map(s=>s.replace(/^[#\-•*\s]+/,'').replace(/\*\*/g,'').trim()).filter(Boolean)});
    if(y)secs.push({h:(++n)+'. 수익 검토 (어림)',kv:[['총사업비',eok(y.total)+' (토지 '+eok(y.land)+' · 건축 '+eok(y.build)+' · 부대 '+eok(y.soft)+')'],...(y.mode==='rent'?[['연 순수입',eok(y.net)],['수익률',y.rate==null?'–':pct(y.rate)],['회수 기간',y.payback?y.payback.toFixed(1)+'년':'–']]:[['분양 · 매각 수입',eok(y.rev)],['이익',eok(y.profit)],['사업 수익률',pct(y.rate)]])],p:['세금 · 금융비용을 넣지 않은 어림 값이며 수익을 보장하지 않아요.']});
    secs.push({h:(++n)+'. 유의 사항',list:['이 요약서는 공식 「토지이용계획확인서」가 아니에요. 공식 서류는 토지이음(eum.go.kr)이나 정부24에서 발급받아요.','규제 내용은 브이월드 도시계획 자료와 직접 넣은 값을 정리한 것이고, 고시가 바뀌면 달라질 수 있어요.','계약 전에는 토지이용계획확인서 · 토지대장 · 등기사항증명서와 시 · 군 · 구청 담당 부서 확인이 필요해요.']});
    return {title:'토지이용계획 확인 요약서',meta:['작성일 '+ymd(today()),o.office||o.name?[o.office,o.name,o.phone].filter(Boolean).join(' · '):null].filter(Boolean).join(' · '),secs};}
  function reportText(m){const L=[m.title,m.meta,''];m.secs.forEach(s=>{L.push('■ '+s.h+(s.ai?' (AI가 쓴 내용)':''));(s.kv||[]).forEach(r=>L.push('- '+r[0]+': '+r[1]));if(s.tbl)s.tbl.rows.forEach(r=>L.push('- '+r.join(' | ')));(s.list||[]).forEach(x=>L.push('· '+x));(s.p||[]).forEach(x=>L.push(x));L.push('');});return L.join('\n').trim();}
  function reportDom(m){return $('div',{class:'ld-paper'},$('h2',{text:m.title}),$('p',{class:'meta',text:m.meta}),m.secs.map(s=>[$('h3',null,s.h,s.ai?$('span',{class:'aimark',text:'AI가 쓴 내용'}):null),
      s.kv&&s.kv.length?$('table',null,$('tbody',null,s.kv.map(r=>$('tr',null,$('th',{scope:'row',text:r[0]}),$('td',{text:r[1]}))))):null,
      s.tbl?$('table',null,$('thead',null,$('tr',null,s.tbl.head.map(h=>$('th',{scope:'col',text:h})))),$('tbody',null,s.tbl.rows.map(r=>$('tr',null,r.map(c=>$('td',{text:c})))))):null,
      s.fig?[ldPlanSvg(s.fig.area,s.fig.plate,s.fig.r,true),$('p',{class:'fine',style:'text-align:center',text:s.fig.cap})]:null,
      s.list?$('ul',{style:s.kv||s.tbl?'margin-top:8px':null},s.list.map(x=>$('li',{text:x}))):null,(s.p||[]).map(x=>$('p',{class:'fine',style:'margin-top:8px',text:x}))]));}
  function reportHtml(m){const h=[];
    m.secs.forEach(s=>{h.push('<h2>'+esc(s.h)+(s.ai?' <span class="ai">AI가 쓴 내용</span>':'')+'</h2>');
      if(s.kv&&s.kv.length)h.push('<table>'+s.kv.map(r=>'<tr><th scope="row">'+esc(r[0])+'</th><td>'+esc(r[1])+'</td></tr>').join('')+'</table>');
      if(s.tbl)h.push('<table class="g"><thead><tr>'+s.tbl.head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+s.tbl.rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>');
      if(s.fig)h.push('<div class="fig">'+new XMLSerializer().serializeToString(ldPlanSvg(s.fig.area,s.fig.plate,s.fig.r,true))+'<p class="fine">'+esc(s.fig.cap)+'</p></div>');
      if(s.list)h.push('<ul>'+s.list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>');(s.p||[]).forEach(x=>h.push('<p class="fine">'+esc(x)+'</p>'));});
    return '<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(m.title)+'</title><style>'+
      'body{margin:0;background:#f2eee7;color:#1a1714;font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;font-size:15px;line-height:1.6}'+
      'main{max-width:760px;margin:24px auto;background:#fff;padding:40px 36px;box-sizing:border-box}h1{font-size:24px;text-align:center;margin:0 0 4px}.meta{text-align:center;color:#5a544b;font-size:13.5px;margin:0 0 22px}'+
      'h2{font-size:16px;margin:24px 0 8px;padding-bottom:5px;border-bottom:2px solid #1a1714}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #cfc7b8;padding:7px 9px;text-align:left;vertical-align:top;font-size:14px;overflow-wrap:anywhere}'+
      'th{background:#f4efe6;font-weight:600}tr>th[scope=row]{width:30%}ul{margin:8px 0 0;padding-left:1.15em}.fine{font-size:13px;color:#5a544b;margin:8px 0 0}.ai{font-size:12px;font-weight:600;padding:0 6px;border:1px solid #8f6b24;border-radius:4px;color:#7a5a1c;margin-left:6px}'+
      '.fig{text-align:center}.fig svg{width:100%;max-width:340px;height:auto}.fig text{font-size:12px;fill:#5a544b;font-family:inherit}@media print{body{background:#fff}main{margin:0;padding:0;max-width:none}}@media(max-width:640px){main{margin:0;padding:22px 16px}}'+
      '</style></head><body><main><h1>'+esc(m.title)+'</h1><p class="meta">'+esc(m.meta)+'</p>'+h.join('')+'</main></body></html>';}
  function step8(){const z=zone();
    if(!z&&!okP().length)return [need('지번을 조회하거나 용도지역을 골라야 보고서를 만들 수 있어요.',1,'1단계로 가기')];
    const m=model(),name=(addrTxt()||z).split(' / ')[0].replace(/[\\/:*?"<>|]+/g,' ').trim().slice(0,40);
    return [panel('토지이용계획 확인 요약서','미리보기 · 저장하면 인쇄할 수 있는 HTML 파일이 돼요',tools($('button',{type:'button',class:'btn',onclick:()=>copyText(reportText(model()))},icon('copy',15),'글로 복사'),
        fileBtn('HTML 저장',()=>{saved8=true;drawBar();return {name:'토지이용계획-요약서'+(name?'-'+name.replace(/\s+/g,'-'):'')+'.html',data:reportHtml(model()),mime:'text/html;charset=utf-8'};},{primary:true})),$('div',{class:'ld-sheet'},reportDom(m))),
      $('p',{class:'hint warn',text:'이 요약서는 공식 「토지이용계획확인서」가 아니에요. 공식 서류는 토지이음(eum.go.kr)이나 정부24에서 발급받고, 손님에게 줄 때도 요약 자료라고 알려 주세요.'}),
      $('p',{class:'hint',text:'빈 단계가 있으면 그 항목은 보고서에서 빠져요. 사무소 이름과 연락처는 아래 「내 사무소 정보」를 펼쳐 적으면 작성일 옆에 들어가요.'}),
      $('div',{class:'card ld-office'},officeBox(()=>{const sh=body.querySelector('.ld-sheet');if(sh)sh.replaceChildren(...[].concat(reportDom(model())));},false,'ld-of'))];}

  /* ---------- 9. 브리핑 · 블로그 글 ---------- */
  function step9(){const z=zone();
    if(!z||!+P.area)return [need('용도지역과 토지 면적이 있어야 글을 쓸 수 있어요. 숫자 없이 AI가 지어내지 않게 하려는 거예요.',!z?1:2,!z?'1단계로 가기':'2단계에서 면적 넣기')];
    const L=facts(),out=$('div',{class:'ai'}),act=$('div',{class:'chips'}),res=$('div',{class:'stack'});let kind=ai.blog&&!ai.brief?'blog':'brief';
    const T={brief:['손님 브리핑','손님에게 3분 안에 읽어 줄 브리핑을 써 줘. 구성: ## 한 줄 요약 / ## 이 땅의 조건 / ## 지을 수 있는 규모 / ## 확인이 필요한 것 / ## 다음에 할 일. 전체 600자 안쪽.'],
      blog:['블로그 글 초안','블로그에 올릴 토지 소개 글 초안을 써 줘. 첫 줄은 "# 제목", 소제목(##) 3~4개, 전체 900자 안쪽. 지번은 쓰지 말고 동 이름까지만 써. 사무소 이름과 연락처가 들어갈 자리는 "[사무소 정보]"라고만 적어.']};
    const show=()=>{const t=ai[kind];if(!t){res.replaceChildren();return;}renderMd(out,t);res.replaceChildren(out,ldAiNote(),$('div',{class:'chips'},$('button',{type:'button',class:'btn',onclick:()=>copyText(ai[kind])},icon('copy',15),'복사'),saveBtn('토지',()=>T[kind][0]+' · '+(addrTxt()||z),()=>ai[kind]+'\n\n(AI가 쓴 글이에요. 사실 관계를 확인한 뒤 써 주세요.)')));};
    const run=async()=>{btn.disabled=true;out.className='ai';res.replaceChildren(out);
      const t=await askClaude(['너는 한국 개업공인중개사를 돕는 글쓰기 보조야. 아래 「확인된 사실」만 써서 '+T[kind][1],
        '규칙: 사실에 없는 숫자 · 시설 · 교통 · 개발 호재 · 시세 전망을 지어내지 마. "무조건", "보장", "확정", "최고" 같은 단정하거나 부풀리는 말을 쓰지 마. 판단이 「확인 필요」나 「제한」인 항목은 빼지 말고 그대로 알려. 조례 값이 확인 전이면 그렇게 적어. 마지막에 토지이용계획확인서와 시 · 군 · 구 조례 확인이 필요하다고 한 줄로 알려. 해요체, 짧고 쉬운 말. 마크다운은 #, ##, - 만 써.',
        '','확인된 사실:',...L.map(l=>'- '+l)].join('\n'),out,{demo:DEMO_AI.landBrief});
      btn.disabled=false;if(t==null)return;ai[kind]=t;show();drawBar();};
    const btn=$('button',{type:'button',class:'btn btn-primary',onclick:run},icon('spark',15),$('span',{text:'AI에게 쓰게 하기'}));
    const tabs=segTabs([['brief','손님 브리핑'],['blog','블로그 글 초안']],kind,k=>{kind=k;btn.lastChild.textContent=ai[k]?'다시 쓰게 하기':'AI에게 쓰게 하기';show();});
    act.append(btn);btn.lastChild.textContent=ai[kind]?'다시 쓰게 하기':'AI에게 쓰게 하기';show();
    return [factsPanel(L),panel('AI가 쓰는 글','위 사실만으로 써요',tabs,$('div',{style:'margin:12px 0'},act),res),
      $('p',{class:'hint warn',text:'AI가 쓴 글이에요. 숫자와 규제 내용을 서류와 맞춰 본 뒤 써 주세요. 매물 광고로 올릴 때는 중개사무소 이름 · 소재지 · 연락처 · 등록번호와 대표자 이름을 함께 적어야 해요(공인중개사법 제18조의2).'})];}

  const STEP=[step1,step2,step3,step4,step5,step6,step7,step8,step9];
  draw();if(hand&&hand.addr)lookup();
}
defTool({id:'land-proposal',name:'AI 토지이용계획 확인서 · 브리핑',icon:'layers',desc:'지번 하나로 규제와 지을 수 있는 규모 · 수익률을 정리해 요약서와 브리핑 글을 만듭니다.',
  src:'브이월드 도시계획 + 실거래 신고 + Claude',kw:'토지 토지이용계획 확인서 필지 지번 용도지역 건폐율 용적률 규제 토지거래허가 지구단위계획 정비구역 건축 규모 배치도 수익률 보고서 브리핑 블로그 네 갈래 예상도 아홉 단계',render:toolLandProposal});
