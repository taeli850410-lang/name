/* ==========================================================================
   투자 · 세금 분석 묶음의 새 도구
   보유세 개편 계산 · 전세 안전 진단 · 전월세 만기 레이더 · 레이더 · 재건축 레이더
   (index.html 기본 부품과 js/kit.js를 이어서 씀. 이 파일의 이름은 iv 로 시작)
   ========================================================================== */

/* ---------- 보유세 계산 (화면 없이 숫자만. node에서 따로 검증함) ---------- */
/* 종합부동산세 주택분 세율표: [과세표준 상한, 세율] */
const IV_RATES={
  cur2:[[3e8,.005],[6e8,.007],[12e8,.01],[25e8,.013],[50e8,.015],[94e8,.02],[Infinity,.027]],   /* 현행 2주택 이하 */
  cur3:[[3e8,.005],[6e8,.007],[12e8,.01],[25e8,.02],[50e8,.03],[94e8,.04],[Infinity,.05]],       /* 현행 3주택 이상 */
  mid:[[3e8,.005],[6e8,.007],[12e8,.013],[25e8,.015],[50e8,.02],[94e8,.027],[Infinity,.035]],    /* 개편 2027 중간세율(2주택 이하) */
  uni:[[3e8,.005],[6e8,.007],[12e8,.013],[25e8,.02],[50e8,.03],[94e8,.04],[Infinity,.05]]};      /* 개편 2028~ 가액 기준 단일 */
const IV_RATE_NAME={cur2:'현행 일반(0.5~2.7%)',cur3:'현행 3주택 이상(0.5~5.0%)',mid:'2027년 중간세율(0.5~3.5%)',uni:'가액 기준 단일(0.5~5.0%)'};
function ivProg(base,tbl){let tax=0,lo=0;for(const [hi,r] of tbl){if(base<=lo)break;tax+=(Math.min(base,hi)-lo)*r;lo=hi;}return tax;}
/* 재산세 공정시장가액비율: 1세대 1주택 특례 43~45%, 그 외 60% */
function ivPropFmv(price,one){return one?(price<=3e8?.43:price<=6e8?.44:.45):.6;}
/* 재산세(주택 한 채): 본세 · 도시지역분 · 지방교육세 */
function ivPropTax(price,one){const fmv=ivPropFmv(price,one),base=price*fmv,special=one&&price<=9e8;
  const main=special?ivProg(base,[[6e7,.0005],[15e7,.001],[3e8,.002],[Infinity,.0035]]):ivProg(base,[[6e7,.001],[15e7,.0015],[3e8,.0025],[Infinity,.004]]);
  const city=base*.0014,edu=main*.2;return {fmv,base,special,main,city,edu,total:main+city+edu};}
/* 연도 · 기준안별 규칙. plan: cur 현행 유지 | gov 최초 정부안(2026.8.3) | bill 국회 통과안(2026.12.2) */
function ivRegime(year,plan){
  if(plan==='cur'||year<=2026)return {reform:false,interim:false,creditCap:null,burdenCap:1.5};
  return {reform:true,interim:year===2027,creditCap:year===2027?8e6:6e6,burdenCap:plan==='gov'?2:1.5};}
const ivTerm=y=>y>=15?.5:y>=10?.4:y>=5?.2:0;
const ivAge=a=>a>=70?.4:a>=65?.3:a>=60?.2:0;
/* 납세의무자 한 사람의 종부세(농특세 전).
   o: total 그 사람 몫 공시가격 합계, homes 세대 주택 수, one 1세대 1주택, solo 단독명의이거나 1주택 특례,
      live 거주, resShare 거주주택 가액 비중, adjusted 조정대상지역 주택 보유, age · hold · liveY */
function ivJongbu(rg,plan,o){
  let ded,thr=0;
  if(!rg.reform)ded=o.one&&o.solo?12e8:9e8;
  else if(o.one&&o.solo){ded=o.live?14e8:(plan==='gov'?9e8:12e8);thr=14e8;}
  else if(o.one){ded=o.live?9e8:(plan==='gov'?4e8:6e8);thr=9e8;}
  else{ded=4e8+5e8*Math.min(1,Math.max(0,o.resShare||0));thr=9e8;}
  const fmv=!rg.reform?.6:(!o.one&&(o.homes>=3||o.adjusted)&&!rg.interim?.8:.7);
  const taxed=!rg.reform||o.total>thr;
  const base=taxed?Math.max(0,o.total-ded)*fmv:0;
  const tbl=!rg.reform?(o.homes>=3?'cur3':'cur2'):rg.interim?(o.homes>=3?'uni':'mid'):'uni';
  const raw=ivProg(base,IV_RATES[tbl]);
  const propCredit=Math.min(raw,base*ivPropFmv(o.total,o.one)*.004);   /* 재산세 중복분(간이 산식) */
  const after=Math.max(0,raw-propCredit);
  const ageRate=o.one&&o.solo?ivAge(o.age||0):0;
  const termRate=!(o.one&&o.solo)?0:!rg.reform?ivTerm(o.hold||0):rg.interim?Math.max(ivTerm(o.liveY||0),ivTerm(o.hold||0)/2):ivTerm(o.liveY||0);
  const creditRate=Math.min(.8,ageRate+termRate);
  let credit=after*creditRate,capped=false;if(rg.creditCap!=null&&credit>rg.creditCap){credit=rg.creditCap;capped=true;}
  return {total:o.total,ded,thr,taxed,fmv,base,tbl,raw,propCredit,after,ageRate,termRate,creditRate,credit,capped,main:Math.max(0,after-credit)};}
/* 한 해의 세대 보유세.
   h: kind(one-live|one-away|multi|joint), resIdx(0 이 주택 · n 다른 주택 n · -1 없음), adjusted, share(0~1), special, jointLive, age, hold, liveY
   prevBurden: 전년도 재산세 본세 + 종부세(세부담 상한 계산용, 없으면 상한을 적용하지 않음) */
function ivYear(rg,plan,h,price,others,prevBurden){
  const multi=h.kind==='multi'&&others.length>0,one=!multi,homes=multi?1+others.length:1;
  const pts=[ivPropTax(price,one),...(multi?others.map(p=>ivPropTax(p,false)):[])];
  const prop={main:0,city:0,edu:0,total:0,fmv:pts[0].fmv,special:pts[0].special};pts.forEach(p=>{prop.main+=p.main;prop.city+=p.city;prop.edu+=p.edu;prop.total+=p.total;});
  const total=price+(multi?others.reduce((a,b)=>a+b,0):0);
  const who={age:h.age,hold:h.hold,liveY:h.liveY};let owners;
  if(h.kind==='joint'&&!h.special){const s=Math.min(.99,Math.max(.01,h.share||.5));
    owners=[s,1-s].map(sh=>ivJongbu(rg,plan,Object.assign({total:total*sh,homes:1,one:true,solo:false,live:!!h.jointLive},who)));}
  else{const live=h.kind==='one-live'||(h.kind==='joint'&&!!h.jointLive)||(h.kind==='multi'&&!multi&&h.resIdx===0);
    const res=!multi?0:h.resIdx===0?price:h.resIdx>0?(others[h.resIdx-1]||0):0;
    owners=[ivJongbu(rg,plan,Object.assign({total,homes,one,solo:true,live,resShare:total>0?res/total:0,adjusted:multi&&!!h.adjusted},who))];}
  let jb=owners.reduce((a,o)=>a+o.main,0),burdenCapped=false;const jbRaw=jb;
  if(prevBurden!=null){const lim=prevBurden*rg.burdenCap;if(prop.main+jb>lim){jb=Math.max(0,lim-prop.main);burdenCapped=true;}}
  const rural=jb*.2;
  return {rg,one,homes,totalOfficial:total,prop,owners,jbRaw,jb,burdenCapped,rural,jbTotal:jb+rural,total:prop.total+jb+rural};}
/* 연도별 보유세: 고른 기준안(ref)과 현행 유지 가정(cur)을 나란히.
   inp: plan, price(2026년 공시가격, 원), others[], growth(연 상승률, 0이면 동결), endYear, 그리고 ivYear의 h 값 */
function ivHdCalc(inp){const rows=[];let prevR=null,prevC=null;
  for(let y=2026;y<=inp.endYear;y++){const k=Math.pow(1+(inp.growth||0),y-2026),price=Math.round(inp.price*k),others=(inp.others||[]).map(p=>Math.round(p*k));
    const ref=ivYear(ivRegime(y,inp.plan),inp.plan,inp,price,others,prevR),cur=ivYear(ivRegime(y,'cur'),'cur',inp,price,others,prevC);
    prevR=ref.prop.main+ref.jb;prevC=cur.prop.main+cur.jb;rows.push({year:y,price,others,ref,cur});}
  return rows;}

/* ---------- 화면: 공통 ---------- */
const ivMan=v=>Math.round((+v||0)/1e4).toLocaleString('ko-KR')+'만';
const ivSign=v=>{const m=Math.round((+v||0)/1e4);return (m>0?'+':m<0?'−':'')+Math.abs(m).toLocaleString('ko-KR')+'만';};
const ivEok=v=>(Math.round(v/1e6)/100).toLocaleString('ko-KR',{maximumFractionDigits:2})+'억';
const ivP=(v,d)=>(v*100).toFixed(d==null?0:d).replace(/\.0+$/,'')+'%';
const ivLink=(href,text)=>$('a',{class:'btn iv-out',href,target:'_blank',rel:'noopener noreferrer'},text,$('span',{'aria-hidden':'true',text:'↗'}));
/* 선 그래프: series [{name, vals, dash}] */
function ivLines(labels,series,aria){const W=640,H=220,L=62,R=16,T=16,B=28,iw=W-L-R,ih=H-T-B;
  const mx=Math.max(1,...series.flatMap(s=>s.vals)),hi=mx*1.12,x=i=>L+(labels.length>1?iw*i/(labels.length-1):iw/2),y=v=>T+ih-v/hi*ih;
  const svg=S('svg',{viewBox:'0 0 '+W+' '+H,width:'100%',role:'img','aria-label':aria||'연도별 추이'});
  [0,.5,1].forEach(f=>{const v=mx*f;svg.append(S('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'var(--line)','stroke-width':1}),S('text',{x:L-8,y:y(v)+4,'text-anchor':'end'},ivMan(v)));});
  const step=Math.ceil(labels.length/8);labels.forEach((l,i)=>{if(i%step===0||i===labels.length-1)svg.append(S('text',{x:x(i),y:H-8,'text-anchor':'middle'},l));});
  series.forEach((s,k)=>{const pts=s.vals.map((v,i)=>[x(i),y(v)]),col=s.dash?'var(--faint)':'var(--accent)';
    svg.append(S('polyline',{points:pts.map(p=>p.join(',')).join(' '),fill:'none',stroke:col,'stroke-width':s.dash?1.6:2.2,'stroke-dasharray':s.dash?'5 4':null,'stroke-linejoin':'round'}));
    pts.forEach(p=>svg.append(S('circle',{cx:p[0],cy:p[1],r:s.dash?2.2:3.2,fill:s.dash?'var(--panel)':col,stroke:col,'stroke-width':1.4})));});
  return $('div',null,$('div',{class:'iv-chart'},svg),$('div',{class:'iv-legend'},series.map(s=>$('span',null,$('i',{class:s.dash?'dash':''}),s.name))));}
/* 자료 표는 줄바꿈 없이 옆으로 밀어 보고, 항목 · 값 목록은 낱말 단위로 줄을 바꾼다 */
function ivTable(cols,rows,opt){const t=table(cols,rows,opt);t.classList.add('iv-nw');return t;}
const ivKv=rows=>$('div',{class:'iv-kv'},kvList(rows));
/* 응답이 너무 크면 기간을 줄여 다시(고른 기간 → 3개월 → 1개월). 받아 둔 응답은 여러 화면이 같이 쓰므로 복사본에 표시해요 */
async function ivFit(q){const m=Math.min(24,Math.max(1,+q.months||3)),steps=[m].concat([3,1].filter(x=>x<m));
  for(let i=0;i<steps.length;i++){try{const r=await getDeals(Object.assign({},q,{months:steps[i]}));return Object.assign({},r,{months:steps[i],shrunk:i>0});}
    catch(e){if(!(e&&e.code==='response_too_large')||i===steps.length-1)throw e;}}}
/* 같은 건물로 묶는 열쇠. 연립 · 다세대는 같은 동에 이름이 같거나 없는 건물이 많아 지번까지 봄 */
const ivBKey=d=>d.name+'|'+d.dong+(d.type==='연립다세대'&&d.jibun&&!d.masked?'|'+d.jibun:'');
const ivBName=d=>d.name+(d.type==='연립다세대'&&d.jibun&&!d.masked?' ('+d.jibun+')':'');
const ivFloor=f=>f==null||f===''?'':(f<0?'지하 '+(-f):f)+'층';
/* 동 이름을 넣었는데 0건일 때 덧붙이는 말 */
const ivDongTip=dong=>dong?' 「'+dong+'」처럼 동 이름을 넣었다면 법정동 이름 그대로(예: 아현동, 읍 · 면은 「양서면 대심리」) 적었는지 봐 주세요.':'';
/* 숫자 칸 여러 개를 한 줄에 */
/* 자료가 많아 줄여 받았을 때 알림. 받은 자료에 있는 동네를 누르면 그 동만 고른 기간으로 다시 불러와요 */
function ivCut(text,deals,q,pick){const ds=q.dong?[]:[...groupBy(deals,d=>d.dong)].map(([n,v])=>[n,v.length]).filter(x=>x[0]).sort((x,y)=>y[1]-x[1]).slice(0,24);
  return $('section',{class:'card panel iv-ctl'},$('p',{class:'hint warn',text}),ds.length?field('동네를 골라 '+q.months+'개월 치 다시 불러오기',$('div',{class:'chips'},ds.map(([n])=>$('button',{type:'button',class:'chip',text:n,onclick(){pick(n);}})))):null);}
function ivNums(list){return $('div',{class:'iv-row3'},list.map(([id,label,val,unit,onIn,step])=>field(label+(unit?' ('+unit+')':''),$('input',{class:'inp',id,type:'number',min:0,step:step||1,inputmode:'decimal',value:val,oninput(e){onIn(+e.target.value||0);}}),id)));}

/* ==========================================================================
   도구 · 보유세 개편 계산
   ========================================================================== */
const IV_PLAN={bill:'국회 통과안',gov:'최초 정부안'};
function toolHolding({side,main}){
  const D={plan:'bill',price:15,kind:'one-live',others:[10],resIdx:0,adjusted:false,share:50,special:false,jointLive:true,age:60,hold:10,live:10,end:2030,grow:'flat',rate:3,yr:2028};
  const st=Object.assign({},D,store.get('tax-holding.s',{}));if(!Array.isArray(st.others))st.others=[10];
  const save=()=>store.set('tax-holding.s',st);
  const box=$('div',{class:'stack'});side.append(box);
  const set=(k,redraw)=>v=>{st[k]=v;save();if(redraw)drawSide();calc();};
  const noOther=$('p',{class:'hint warn',text:'다른 주택 공시가격이 없어 1주택으로 계산했어요. 「+ 주택 추가」로 가진 집을 모두 적어 주세요.'});
  function othersBox(){const wrap=$('div',{class:'stack',style:'gap:8px'});
    st.others.forEach((v,i)=>wrap.append($('div',{class:'iv-orow'},$('label',{class:'t1 faint',for:'iv-hd-o'+i,text:'다른 주택 '+(i+1)}),
      $('input',{class:'inp',id:'iv-hd-o'+i,type:'number',min:0,step:.1,inputmode:'decimal',value:v,'aria-label':'다른 주택 '+(i+1)+' 공시가격(억)',oninput(e){st.others[i]=Math.max(0,+e.target.value||0);save();noOther.hidden=st.others.some(x=>x>0);calc();}}),
      $('span',{class:'t1 muted',text:'억'}),
      $('button',{type:'button',class:'btn','aria-label':'다른 주택 '+(i+1)+' 빼기',text:'빼기',onclick(){st.others.splice(i,1);if(st.resIdx>st.others.length||!st.others.length)st.resIdx=0;save();drawSide();calc();}}))));
    wrap.append($('button',{type:'button',class:'btn',text:'+ 주택 추가',onclick(){st.others.push(5);save();drawSide();calc();}}));return wrap;}
  function drawSide(){noOther.hidden=st.others.some(x=>x>0);
    const kindBlock=st.kind==='multi'?[field('다른 주택 공시가격',othersBox()),
        field('거주하는 집',selectEl('iv-hd-res',[[0,'위에 적은 이 주택'],...st.others.map((_,i)=>[i+1,'다른 주택 '+(i+1)]),[-1,'거주하는 집 없음']],st.resIdx),'iv-hd-res'),
        checkRow('조정대상지역 주택이 있어요',st.adjusted,set('adjusted'),'iv-hd-adj'),
        noOther]
      :st.kind==='joint'?[ivNums([['iv-hd-share','내 지분',st.share,'%',set('share')]]),$('p',{class:'hint',text:'1~99 사이로 넣어 주세요. 비우면 50%로 계산해요.'}),
        field('이 집에 거주',chips('거주 여부',[[true,'거주'],[false,'비거주']],st.jointLive,set('jointLive')).el),
        field('납부 방식',chips('납부 방식',[[false,'각자 납부'],[true,'1주택 특례 신청']],st.special,set('special')).el)]:[];
    box.replaceChildren(
      field('기준안',chips('기준안',[['bill','국회 통과안'],['gov','최초 정부안']],st.plan,set('plan')).el),
      numField('iv-hd-price','공시가격 (2026년)',st.price,'억 원',set('price'),.1),
      $('p',{class:'hint',text:'공시가격은 부동산공시가격알리미에서 확인해 넣어 주세요. 시세가 아니에요.'}),ivLink('https://www.realtyprice.kr','부동산공시가격알리미 열기'),
      field('세대 상황',chips('세대 상황',[['one-live','1주택 · 거주'],['one-away','1주택 · 비거주'],['multi','다주택 합산'],['joint','공동명의']],st.kind,set('kind',true)).el),
      ...kindBlock,
      ivNums([['iv-hd-age','만 나이',st.age,'세',set('age')],['iv-hd-hold','보유',st.hold,'년',set('hold')],['iv-hd-live','거주',st.live,'년',set('live')]]),
      $('p',{class:'hint',text:'1세대 1주택 세액공제는 연령(60 · 65 · 70세)과 기간(5 · 10 · 15년)으로 정해져요. 개편 뒤에는 보유기간 대신 거주기간을 봐요.'}),
      field('계산 기간',chips('계산 기간',[[2028,'~2028'],[2030,'~2030'],[2032,'~2032'],[2035,'~2035']],st.end,set('end')).el),
      field('공시가격 흐름',chips('공시가격 흐름',[['flat','동결'],['up','해마다 상승']],st.grow,set('grow',true)).el),
      st.grow==='up'?numField('iv-hd-rate','연 상승률',st.rate,'%',set('rate'),.5):null);
    const rs=box.querySelector('#iv-hd-res');if(rs)rs.addEventListener('change',e=>{st.resIdx=+e.target.value;save();calc();});
  }
  const input=()=>({plan:st.plan,price:Math.round(st.price*1e8),others:st.kind==='multi'?st.others.map(x=>Math.round(x*1e8)).filter(x=>x>0):[],growth:st.grow==='up'?st.rate/100:0,endYear:st.end,
    kind:st.kind,resIdx:st.kind==='multi'?resFix():0,adjusted:st.adjusted,share:st.share/100,special:st.special,jointLive:st.jointLive,age:st.age,hold:st.hold,liveY:st.live});
  /* 0억으로 비워 둔 칸을 뺀 뒤의 거주 주택 번호 */
  function resFix(){if(st.resIdx<=0)return st.resIdx;let n=0;for(let i=0;i<st.others.length;i++){if(st.others[i]>0){n++;if(i===st.resIdx-1)return n;}}return -1;}
  const kindLabel=()=>({'one-live':'1주택 · 거주','one-away':'1주택 · 비거주',multi:st.others.some(x=>x>0)?'다주택 '+(1+st.others.filter(x=>x>0).length)+'채 합산':'1주택 (다른 주택 없음)',joint:'공동명의('+(st.special?'1주택 특례':'각자 납부')+' · '+(st.jointLive?'거주':'비거주')+')'}[st.kind]);
  function detail(r,label){const o=r.owners[0],two=r.owners.length>1;
    return ivKv([['공시가격 합계',ivEok(r.totalOfficial)+(two?' (내 지분 몫 '+ivEok(o.total)+')':'')],
      ['재산세 과세표준',ivEok(r.prop.main>0?r.totalOfficial*r.prop.fmv:0)+' · 공정시장가액비율 '+ivP(r.prop.fmv)+(r.homes>1?'(대표 주택 기준, 주택별로 따로 계산)':'')],
      ['재산세 합계',ivMan(r.prop.total)+' 원 = 본세 '+ivMan(r.prop.main)+' + 도시지역분 '+ivMan(r.prop.city)+' + 지방교육세 '+ivMan(r.prop.edu)+(r.prop.special?' · 1주택 특례세율':'')],
      ['종부세 기본공제',ivEok(o.ded)+(o.thr?' · 과세 문턱 '+ivEok(o.thr)+(o.taxed?' 초과':' 이하라 과세 없음'):'')],
      ['공정시장가액비율',ivP(o.fmv)],['종부세 과세표준',ivEok(o.base)],
      ['세율표 · 산출세액',IV_RATE_NAME[o.tbl]+' → '+ivMan(o.raw)+' 원'],
      ['재산세 중복분 공제','− '+ivMan(o.propCredit)+' 원'],
      ['세액공제',o.creditRate?'연령 '+ivP(o.ageRate)+' + 기간 '+ivP(o.termRate)+' = '+ivP(o.creditRate)+' → − '+ivMan(o.credit)+' 원'+(o.capped?' (한도 '+ivMan(r.rg.creditCap)+' 원 적용)':''):'해당 없음'],
      two?['상대 지분 몫 종부세',ivMan(r.owners[1].main)+' 원 (같은 방식으로 계산)']:null,
      ['세부담 상한',r.burdenCapped?'전년 대비 '+ivP(r.rg.burdenCap)+' 상한 적용: '+ivMan(r.jbRaw)+' → '+ivMan(r.jb)+' 원':'적용 안 됨 (상한 '+ivP(r.rg.burdenCap)+')'],
      ['종부세',ivMan(r.jb)+' 원'],['농어촌특별세',ivMan(r.rural)+' 원 (종부세의 20%)'],[label+' 보유세 합계',ivMan(r.total)+' 원']]);}
  function changes(){const g=st.plan==='gov';const rows=[
    ['1주택 · 거주 기본공제','12억','14억','14억'],
    ['1주택 · 비거주 기본공제','12억',g?'9억':'12억 유지',g?'9억':'12억 유지'],
    ['다주택 기본공제','9억','4억 + 5억 × 거주주택 가액 비중','같음'],
    ['공동명의 각자 납부','각 9억','거주 각 9억 · 비거주 각 '+(g?'4억':'6억'),'같음'],
    ['과세 제외 문턱','공제 초과분 과세','1세대 1주택 14억 · 그 외 합계 9억','같음'],
    ['공정시장가액비율','60%','70%','70% · 3주택 이상과 조정대상지역 80%'],
    ['세율 체계','주택 수 기준(3주택 이상 중과)','2주택 이하 중간세율 0.5~3.5%','가액 기준 단일 0.5~5.0%'],
    ['과표 6~12억 세율','1.0%','1.3%','1.3%'],
    ['1주택 세액공제 기간','보유기간','거주기간과 보유기간 절반 중 큰 쪽','거주기간'],
    ['세액공제 한도','없음(공제율 80%까지)','800만 원','600만 원'],
    ['세부담 상한','150%',g?'200%':'150% 유지',g?'200%':'150% 유지']];
    const hs=['항목','현행(2026)','2027','2028~'];
    return $('div',{class:'iv-diff',role:'table','aria-label':'현행과 개편 뒤 달라지는 점'},$('div',{class:'iv-diff-r iv-diff-h',role:'row'},hs.map(h=>$('div',{role:'columnheader',text:h}))),
      rows.map(r=>$('div',{class:'iv-diff-r',role:'row'},$('div',{class:'k',role:'rowheader',text:r[0]}),[1,2,3].map(i=>$('div',{role:'cell','data-h':hs[i],text:r[i]})))));}
  function calc(){
    if(!(st.price>0)){note(main,'공시가격을 넣으면 올해와 개편 뒤 보유세를 나란히 계산해 드려요.');return;}
    const inp=input(),rows=ivHdCalc(inp),by=y=>rows.find(r=>r.year===y)||rows[rows.length-1],r26=by(2026),r27=by(2027),r28=by(2028);
    if(!rows.some(r=>r.year===st.yr))st.yr=2028;
    const title='보유세 개편 계산 · 공시 '+ivEok(inp.price)+' · '+kindLabel();
    const text=()=>[title,'기준안: '+IV_PLAN[st.plan]+(st.plan==='bill'?'(2026.12.2 국회 본회의 가결, 공포 대기)':'(2026.8.3 발표)'),
      '공시가격 흐름: '+(inp.growth?'연 '+st.rate+'% 상승':'동결')+' · 만 '+st.age+'세 · 보유 '+st.hold+'년 · 거주 '+st.live+'년','',
      '연도 | 공시가격 | 재산세 계 | 종부세 | 농특세 | 합계 | 현행 유지 | 차이',
      ...rows.map(r=>[r.year,ivEok(r.ref.totalOfficial),ivMan(r.ref.prop.total),ivMan(r.ref.jb),ivMan(r.ref.rural),ivMan(r.ref.total),ivMan(r.cur.total),ivSign(r.ref.total-r.cur.total)].join(' | ')),'',
      '참고용 추정이에요. 실제 세액은 고지서와 세무사 확인이 필요해요.'].join('\n');
    const tbl=ivTable([{label:'연도',get:r=>r.year},{label:'공시가격',get:r=>r.ref.totalOfficial,num:1,fmt:ivEok},{label:'재산세 계',get:r=>r.ref.prop.total,num:1,fmt:ivMan},{label:'종부세',get:r=>r.ref.jb,num:1,fmt:ivMan},
      {label:'농특세',get:r=>r.ref.rural,num:1,fmt:ivMan},{label:'합계',get:r=>r.ref.total,num:1,fmt:(v,r)=>$('b',{text:ivMan(v)})},{label:'현행 유지',get:r=>r.cur.total,num:1,fmt:ivMan},{label:'차이',get:r=>r.ref.total-r.cur.total,num:1,fmt:ivSign}],rows,{limit:20});
    const yrChips=chips('계산 내역을 볼 해',rows.filter(r=>r.year<=2028||r.year===st.end).map(r=>[r.year,r.year+'년']),st.yr,v=>{st.yr=v;save();dBox.replaceChildren(detail(by(v).ref,v+'년'));});
    const dBox=$('div',null,detail(by(st.yr).ref,st.yr+'년'));
    let joint=null;
    if(st.kind==='joint'){const alt=ivHdCalc(Object.assign({},inp,{special:!st.special})),a=y=>alt.find(r=>r.year===y)||alt[alt.length-1];
      const sep=y=>st.special?a(y).ref.total:by(y).ref.total,spc=y=>st.special?by(y).ref.total:a(y).ref.total;
      joint=panel('각자 납부와 1주택 특례 비교','세대가 내는 보유세 합계 · 특례는 지분이 큰 사람 한 명이 전체를 1주택으로 신고하는 방식',
        ivTable([{label:'연도',get:y=>y},{label:'각자 납부',get:y=>sep(y),num:1,fmt:ivMan},{label:'1주택 특례',get:y=>spc(y),num:1,fmt:ivMan},{label:'유리한 쪽',get:y=>sep(y)-spc(y),fmt:v=>Math.abs(v)<5000?'같음':v>0?'특례 ('+ivMan(v)+' 적음)':'각자 ('+ivMan(-v)+' 적음)'}],[2026,2027,2028].filter(y=>y<=st.end),{limit:5}),
        $('p',{class:'hint',style:'margin-top:12px',text:'특례의 연령 · 보유 · 거주 공제는 납세의무자가 되는 사람 기준이에요. 통과안 보도에 따르면 2027년 납세의무 성립분부터는 부부가 신청하면 국세청이 두 방식을 비교해 적은 쪽으로 고지해요.'}));}
    const aiOut=$('div',{class:'ai'});let aiText='';
    const aiBtn=$('button',{type:'button',class:'btn btn-primary',text:'AI 대응 방안 받기',async onclick(){aiBtn.disabled=true;
      const t=await askClaude('너는 한국의 부동산 세무 · 중개 실무를 돕는 보조다. 아래는 한 세대의 보유세(재산세+종합부동산세) 계산 결과다.\n\n'+text()+'\n\n이 세대가 세금 면에서 검토할 만한 선택지를 정리해라.\n규칙:\n- 위 표에 있는 숫자만 근거로 쓴다. 표에 없는 세액 · 요율 · 기한을 지어내지 않는다.\n- 사라 · 팔아라 같은 투자 권유를 하지 않는다. 선택지 비교와 조건 제시까지만 한다.\n- 이 계산은 '+IV_PLAN[st.plan]+' 기준 추정이고 공포된 법령 · 시행령과 다를 수 있다는 점, 세무사 확인이 필요하다는 점을 결론에 적는다.\n- 형식은 "## 제목"과 "- 목록"만 쓴다. 순서: ## 한 줄 결론 / ## 지금 상황 / ## 검토할 선택지(2~4개, 각 항목에 조건과 주의점) / ## 놓치면 안 되는 날짜(과세기준일 6월 1일 등 일반 일정만) / ## 세무사에게 확인할 것\n- 전체 700자 안팎, 쉬운 말로.',aiOut,{demo:DEMO_AI.taxHolding});
      aiBtn.disabled=false;if(t){aiText=t;renderMd(aiOut,t);}}});
    main.replaceChildren(
      $('p',{class:'hint warn',text:st.plan==='bill'
        ?'2026.12.2 국회 본회의에서 종합부동산세법 개정안이 가결됐고 공포를 기다리는 중이에요(언론 보도 기준). 1주택 기본공제(거주 14억 · 비거주 12억, 과세 문턱 14억)는 통과 내용이고, 세율 · 공정시장가액비율 · 세액공제 · 공동명의 공제 · 세부담 상한 세부는 9.1 수정 정부안 보도를 따랐어요. 공포된 법령과 시행령, 국세청 안내로 꼭 확인해 주세요.'
        :'2026.8.3 정부가 발표한 최초 정부안이에요. 그 뒤 비거주 공제와 세부담 상한 등이 고쳐졌으니 비교용으로만 보세요.'}),
      tiles([['2026년 · 현행',ivMan(r26.ref.total)+' 원','재산세 '+ivMan(r26.ref.prop.total)+' · 종부세 '+ivMan(r26.ref.jbTotal)],
        rows.length>1?['2027년',ivMan(r27.ref.total)+' 원','올해보다 '+ivSign(r27.ref.total-r26.ref.total)]:null,
        rows.length>2?['2028년',ivMan(r28.ref.total)+' 원','올해보다 '+ivSign(r28.ref.total-r26.ref.total)]:null,
        ['개편 영향 · '+r28.year+'년',ivSign(r28.ref.total-r28.cur.total)+' 원','현행 규칙이 이어질 때와 비교']]),
      panel('연도별 보유세',kindLabel()+' · '+IV_PLAN[st.plan]+' · 공시가격 '+(inp.growth?'연 '+st.rate+'% 상승':'동결'),
        tools(copyBtn(tbl),$('button',{type:'button',class:'btn',onclick:()=>copyText(text(),'계산 결과를 복사했어요')},icon('copy',15),'글로 복사'),saveBtn('보유세 계산',()=>'공시 '+ivEok(inp.price)+' '+kindLabel(),text)),tbl,
        $('div',{style:'margin-top:16px'},ivLines(rows.map(r=>String(r.year)),[{name:'현행 규칙이 이어질 때',vals:rows.map(r=>r.cur.total),dash:true},{name:IV_PLAN[st.plan],vals:rows.map(r=>r.ref.total)}],'연도별 보유세 합계. 현행 유지와 개편안 비교'))),
      panel('계산 내역','해를 고르면 그 해의 계산 과정을 보여 드려요',yrChips.el,$('div',{style:'margin-top:10px'},dBox)),
      joint,
      panel('현행과 개편 뒤 달라지는 점',IV_PLAN[st.plan]+' 기준',changes()),
      panel('AI 대응 방안','위 표의 숫자만 넘겨서 이 세대가 검토할 선택지를 정리해요',tools(saveBtn('보유세 대응 방안',()=>'공시 '+ivEok(inp.price)+' '+kindLabel(),()=>aiText)),aiBtn,$('div',{style:'margin-top:12px'},aiOut)),
      $('p',{class:'hint',text:'재산세 과세표준 상한제, 지역자원시설세, 분납 · 납부유예, 임대주택 합산배제, 법인 · 토지분은 계산에 없어요. 재산세 중복분 공제는 간이 산식이고, 2026년 세액에는 전년 대비 세부담 상한을 넣지 않았어요. 2029년부터는 2028년 규칙이 이어진다고 가정했어요.'}),
      $('p',{class:'hint',text:'최초 정부안으로 계산하면 정부 발표 문답자료(2026.8.3)의 1주택 사례 8건과 같은 값이 나와요. 다주택 공제는 발표된 산식(4억 + 5억 × 거주주택 가액 비중)을 그대로 써서, 문답자료의 3주택 사례보다 1% 안쪽으로 높게 나올 수 있어요.'}));
  }
  drawSide();calc();
}
defTool({id:'tax-holding',name:'보유세 개편 계산',icon:'receipt',desc:'올해와 2027 · 2028년 이후 보유세(재산세 · 종합부동산세)를 현행 규칙과 나란히 계산합니다.',src:'종합부동산세법 개정안(2026.12.2 국회 통과안 · 8.3 정부안) · 지방세법',kw:'보유세 종부세 종합부동산세 재산세 세제개편 공시가격 공정시장가액비율 세액공제 다주택 공동명의 세대 상황',render:toolHolding});

/* ==========================================================================
   도구 · 전세 안전 진단
   ========================================================================== */
/* HUG 전세보증금반환보증 보증료율(연 %, 2025.3.31 개편): 보증금 구간 × [부채비율 70% 이하, 80% 이하, 80% 초과] */
const IV_HUG=[{max:1e8,label:'1억 이하',apt:[.097,.117,.137],other:[.111,.142,.172]},{max:2e8,label:'1억 초과~2억 이하',apt:[.102,.124,.146],other:[.117,.151,.184]},
  {max:5e8,label:'2억 초과~5억 이하',apt:[.107,.131,.154],other:[.124,.161,.197]},{max:Infinity,label:'5억 초과',apt:[.113,.138,.164],other:[.132,.172,.211]}];
const IV_TIER=['70% 이하','70% 초과~80% 이하','80% 초과'];
function ivHugFee(deposit,houseType,tier,days,disc){const row=IV_HUG.find(r=>deposit<=r.max),rate=row[houseType==='apt'?'apt':'other'][tier];
  return {row,rate,fee:deposit*rate/100*days/365*(1-Math.min(1,Math.max(0,disc||0)))};}
function ivGrade(r){return r==null?null:r>=1?['bad','깡통 위험','보증금과 선순위 채권이 집값을 넘어요']:r>=.8?['bad','위험','집값이 조금만 내려도 보증금을 다 돌려받기 어려워요']:r>=.7?['warn','주의','보증보험 가입과 선순위 확인이 꼭 필요해요']:r>=.6?['na','보통','일반적인 수준이에요. 등기부는 그대로 확인하세요']:['ok','양호','집값 대비 여유가 있는 편이에요'];}
const IV_SAFE_CHECK=[
  ['l1','임대인이 이 집의 확정일자 부여일 · 차임 · 보증금 정보를 보여 줬다','계약 전에 임차인의 정보제공 요청에 동의하는 것으로 대신할 수 있어요','주택임대차보호법 제3조의7'],
  ['l2','임대인이 국세 · 지방세 납세증명서를 보여 줬다','미납 국세 · 지방세 열람에 동의하는 것으로 대신할 수 있어요','주택임대차보호법 제3조의7'],
  ['b1','중개사에게서 확정일자 부여기관에 임대차 정보를 요청할 수 있다는 설명을 들었다',null,'공인중개사법 제25조의3'],
  ['b2','중개사에게서 임대인의 미납 국세 · 지방세 열람을 신청할 수 있다는 설명을 들었다',null,'공인중개사법 제25조의3'],
  ['e1','등기부의 소유자와 계약하러 나온 사람의 신분증이 같다'],
  ['e2','대리인이 나왔다면 위임장과 인감증명서를 받았다'],
  ['e3','등기부에서 근저당 · 압류 · 가압류 · 경매 · 신탁 기록을 확인했다'],
  ['e4','잔금을 치르기 직전에 등기부를 다시 떼어 봤다'],
  ['e5','다가구주택이면 먼저 들어온 세입자들의 보증금 합계를 확인했다'],
  ['e6','보증금을 보내는 계좌 명의가 소유자와 같다'],
  ['e7','전입신고와 확정일자(또는 주택 임대차 신고)를 바로 챙겼다']];
function toolSafety({side,main}){
  const st=Object.assign({dep:30000,senior:0,manual:0,bid:80,days:730,htype:'auto',tier:'auto',disc:0,find:''},store.get('safety.s',{}));
  const save=()=>store.set('safety.s',st);
  const rp=regionPicker('iv-sf'),dong=inputEl('iv-sf-dong','예) 아현동 · 비우면 구 전체','','text',{'data-demo':'dong'}),type=chips('주택 종류',TYPES,'아파트');
  let data=null,cx=null,cxN='',ak=null,loading=false,err=null,seq=0;const ck=ivBKey,cxName=()=>cxN;
  const house=()=>!!data&&data.type==='단독다가구';
  const pick=$('div',{class:'stack',hidden:true});
  const set=k=>v=>{st[k]=v;save();draw();};
  side.append($('div',{class:'stack'},
      numField('iv-sf-dep','전세 보증금',st.dep,'만원',set('dep'),100),
      numField('iv-sf-senior','선순위 채권 (근저당 채권최고액 등)',st.senior,'만원',set('senior'),100),
      $('p',{class:'hint',text:'만원 단위로 적어요(3억 = 30000). 다가구주택은 먼저 들어온 세입자 보증금도 선순위에 더해 주세요.'})),
    $('form',{class:'stack iv-sep',onsubmit(e){e.preventDefault();load();}},$('div',{class:'iv-septtl',text:'집값 기준 · 실거래로 찾기'}),field('지역',rp.el),field('동 이름 (선택)',dong,'iv-sf-dong'),field('주택 종류',type.el),
      $('button',{type:'submit',class:'btn btn-primary',text:'실거래 불러오기'})),
    $('div',{class:'stack',style:'margin-top:16px'},pick,
      numField('iv-sf-manual','매매 시세 직접 입력 (선택)',st.manual||'','만원',set('manual'),100),
      $('p',{class:'hint',text:'직접 넣은 시세가 있으면 실거래보다 먼저 써요. 실거래를 불러오지 않아도 이것만으로 진단돼요.'})));
  async function load(){const g=rp.get(),q={code:g.code,type:type.get(),dong:dong.value.trim()||undefined},my=++seq;loading=true;err=null;draw();
    /* 단독 · 다가구 전월세는 실거래 자료에 없어서(늘 0건) 묻지 않아요 */
    try{const [sale,rent]=await Promise.all([ivFit(Object.assign({months:12,trade:'매매'},q)),q.type==='단독다가구'?{deals:[],months:0}:ivFit(Object.assign({months:6,trade:'전월세'},q))]);if(my!==seq)return;
      data={g,type:q.type,dong:q.dong,sale:sale.deals,rent:rent.deals.filter(d=>d.kind==='전세'),sm:sale.months,rm:rent.months,shrunk:sale.shrunk||rent.shrunk,cut:sale.truncated||rent.truncated};cx=null;ak=null;}
    catch(e){if(my!==seq)return;err=e;data=null;}
    loading=false;drawPick();draw();}
  function complexes(){const m=new Map();const add=(d,k)=>{const key=ck(d);if(!m.has(key))m.set(key,{key,name:ivBName(d),dong:d.dong,sale:0,rent:0});m.get(key)[k]++;};
    data.sale.forEach(d=>add(d,'sale'));data.rent.forEach(d=>add(d,'rent'));return [...m.values()].sort((a,b)=>b.sale+b.rent-a.sale-a.rent);}
  function areas(){const m=new Map();const add=(d,k)=>{if(ck(d)!==cx)return;const a=Math.round(d.area);if(!m.has(a))m.set(a,{a,sale:0,rent:0});m.get(a)[k]++;};
    data.sale.forEach(d=>add(d,'sale'));data.rent.forEach(d=>add(d,'rent'));return [...m.values()].sort((x,y)=>x.a-y.a);}
  function drawPick(){const all=data&&!house()?complexes():[];if(!all.length){pick.hidden=true;pick.replaceChildren();cx=null;cxN='';ak=null;return;}pick.hidden=false;
    const q=st.find.trim().toLowerCase(),list=all.filter(c=>!q||c.name.toLowerCase().includes(q)).slice(0,200);
    if(!cx||!list.some(c=>c.key===cx))cx=list.length?list[0].key:null;cxN=(list.find(c=>c.key===cx)||{name:''}).name;
    const sel=$('select',{class:'inp',id:'iv-sf-cx',onchange(e){cx=e.target.value;ak=null;drawPick();draw();}},list.map(c=>$('option',{value:c.key,selected:c.key===cx,text:c.name+' · '+c.dong+' (매매 '+c.sale+' · 전세 '+c.rent+')'})));
    const find=inputEl('iv-sf-find','단지 이름으로 좁히기',st.find,'search',{oninput(e){st.find=e.target.value;save();const pos=e.target.selectionStart;drawPick();draw();const f=document.getElementById('iv-sf-find');if(f){f.focus();try{f.setSelectionRange(pos,pos);}catch(x){}}}});
    const as=cx?areas():[];if(ak==null||!as.some(x=>x.a===ak)){const best=[...as].sort((x,y)=>y.sale-x.sale)[0];ak=best?best.a:null;}
    pick.replaceChildren(field('단지 · 건물 찾기',find,'iv-sf-find'),field('단지 · 건물 ('+cnt(all.length)+'곳)',list.length?sel:$('span',{class:'t1 muted',text:'맞는 이름이 없어요'}),'iv-sf-cx'),
      as.length?field('전용면적',chips('전용면적',as.map(x=>[x.a,x.a+'㎡ ('+x.sale+'·'+x.rent+')']),ak,v=>{ak=v;draw();}).el):null,
      $('p',{class:'hint',text:'괄호 안은 매매 · 전세 실거래 건수예요.'+(all.length>list.length&&!q?' 거래가 많은 200곳만 보여요. 이름으로 좁혀 보세요.':'')}));}
  /* 단독 · 다가구: 집마다 땅과 건물이 달라 중위가를 이 집 시세로 쓰지 않고 참고 숫자만 보여 줌 */
  function refPanel(){const s=data.sale,pp=med(s.filter(d=>d.plot>0).map(d=>d.price/(d.plot/3.3058))),where=data.g.name+(data.dong?' '+data.dong:'');
    const t=ivTable([{label:'계약일',get:d=>d.date,fmt:ivD},{label:'동',get:d=>d.dong},{label:'종류',get:d=>d.name},{label:'대지㎡',get:d=>d.plot||null,num:1,fmt:v=>v?cnt(Math.round(v)):'–'},{label:areaLabel('단독다가구'),get:d=>d.area||null,num:1,fmt:v=>v?cnt(Math.round(v)):'–'},{label:'준공',get:d=>d.year,num:1},
      {label:'거래가',get:d=>d.price,num:1,fmt:eok},{label:'대지 3.3㎡당',get:d=>d.plot>0?d.price/(d.plot/3.3058):null,num:1,fmt:v=>v==null?'–':eok(v)}],s,{sort:0,dir:-1,limit:10});
    return panel('단독 · 다가구 참고 시세',where+' · 최근 '+data.sm+'개월 매매 '+cnt(s.length)+'건',tools(s.length?copyBtn(t):null),
      s.length?tiles([['매매 중위가',eok(med(s.map(d=>d.price))),cnt(s.length)+'건'],pp!=null?['대지 3.3㎡당 중위',eok(pp),'거래가 ÷ 대지면적']:null,['전세 시세','자료 없음','단독 · 다가구 전월세는 실거래에 없어요']]):null,
      s.length?$('div',{style:'margin-top:14px'},t):$('p',{class:'muted',text:'이 조건으로 신고된 매매가 없어요.'+ivDongTip(data.dong)}),
      $('p',{class:'hint',style:'margin-top:12px',text:'단독 · 다가구는 지번이 가려져 신고돼서 같은 집의 거래를 가려낼 수 없어요. 대지면적을 알면 「대지 3.3㎡당 중위 × 대지 평수」로 어림한 값을 매매 시세 칸에 넣어 보세요. 단독 · 다가구 전월세는 실거래 자료에 들어 있지 않아서 주변 전세 시세와는 견주지 못해요. 진단은 직접 넣은 보증금 · 선순위 · 매매 시세로만 해요.'}));}
  function basis(){if(!data||house()||!cx||ak==null)return null;const f=d=>ck(d)===cx&&Math.round(d.area)===ak;
    const sale=data.sale.filter(f).sort((a,b)=>a.date.localeCompare(b.date)),rent=data.rent.filter(f);if(!sale.length&&!rent.length)return null;
    const cut=addMonths(ymd(today()),-3),rec=sale.filter(d=>d.date>=cut).map(d=>d.price),old=sale.filter(d=>d.date<cut).map(d=>d.price);
    return {sale,rent,med:med(sale.map(d=>d.price)),lo:sale.length?Math.min(...sale.map(d=>d.price)):null,hi:sale.length?Math.max(...sale.map(d=>d.price)):null,
      recMed:med(rec),oldMed:med(old),recN:rec.length,rentMed:med(rent.map(d=>d.price)),last:sale[sale.length-1]};}
  function gauge(r){const p=Math.max(0,Math.min(1.1,r))/1.1*100;
    return $('div',{class:'iv-gauge',role:'img','aria-label':'전세가율 '+ivP(r,1)+'. 60% 미만 양호, 70% 이상 주의, 80% 이상 위험'},
      $('div',{class:'iv-gbar'},$('i',{class:'ok',style:'width:'+(60/110*100)+'%'}),$('i',{class:'na',style:'width:'+(10/110*100)+'%'}),$('i',{class:'warn',style:'width:'+(10/110*100)+'%'}),$('i',{class:'bad',style:'width:'+(30/110*100)+'%'}),
        $('b',{style:'left:'+p+'%'})),
      $('div',{class:'iv-gax'},[['0',0],['60%',60],['70%',70],['80%',80],['100%',100]].map(([t,v])=>$('span',{style:'left:'+(v/110*100)+'%',text:t}))));}
  /* 결과 칸은 틀을 한 번만 만들고 안쪽만 다시 그린다(입력 중 초점 유지) */
  const stateBox=$('div',{class:'iv-stack'}),diagBox=$('div',{class:'iv-stack'}),hugRes=$('div');
  const curType=()=>st.htype==='auto'?((data?data.type:type.get())==='아파트'?'apt':'other'):st.htype;
  const hug=panel('HUG 전세보증금반환보증 보증료','보증금 × 요율 × 보증 기간 ÷ 365 · 2025.3.31 개편 요율 기준',
    $('div',{class:'iv-hug'},
      field('주택 유형',chips('주택 유형',[['auto','자동'],['apt','아파트'],['other','그 외']],st.htype,set('htype')).el),
      field('부채비율 구간',chips('부채비율 구간',[['auto','자동'],['0','70% 이하'],['1','80% 이하'],['2','80% 초과']],String(st.tier),set('tier')).el),
      ivNums([['iv-sf-days','보증 기간',st.days,'일',set('days')],['iv-sf-disc','할인율',st.disc,'%',set('disc'),.5]])),
    hugRes,
    $('p',{class:'hint',style:'margin:12px 0',text:'부채비율은 (선순위 채권 + 보증금) ÷ 주택 가격이에요. 실제 보증료와 가입 요건(보증금 한도, 주택 가격 산정 방식, 할인 대상)은 주택도시보증공사(HUG)에서 확인해 주세요.'}),ivLink('https://www.khug.or.kr','주택도시보증공사(HUG) 열기'));
  function drawHug(price){const dep=st.dep*1e4,debt=price?(st.senior+st.dep)/price:null,ht=curType(),days=Math.max(1,Math.round(st.days||0));
    const autoTier=debt==null?null:debt<=.7?0:debt<=.8?1:2,tier=st.tier==='auto'?autoTier:+st.tier;
    const rows=[0,1,2].map(t=>{const r=ivHugFee(dep,ht,t,days,st.disc/100);return {t,rate:r.rate,fee:r.fee,band:r.row.label};}),cur=tier==null?null:rows[tier];
    hugRes.replaceChildren(
      !(dep>0)?$('p',{class:'muted',style:'margin:10px 0',text:'보증금을 넣으면 보증료를 계산해요.'})
      :cur?tiles([['예상 보증료',(cur.fee/1e4).toFixed(1)+'만 원',wonFull(cur.fee)+' · 보증금 '+eok(st.dep)+' · '+days+'일'+(st.disc?' · 할인 '+st.disc+'%':'')],['적용 요율','연 '+cur.rate.toFixed(3)+'%',(ht==='apt'?'아파트':'그 외')+' · '+cur.band],['부채비율',debt==null?'직접 고름':ivP(debt,1),IV_TIER[tier]]])
        :$('p',{class:'muted',style:'margin:10px 0',text:'주택 가격이 없어 부채비율 구간을 정하지 못했어요. 구간을 직접 고르거나 매매 시세를 넣어 주세요.'}),
      dep>0?$('div',{style:'margin-top:12px'},ivTable([{label:'부채비율 구간',get:r=>IV_TIER[r.t]},{label:'요율(연)',get:r=>r.rate,num:1,fmt:v=>v.toFixed(3)+'%'},{label:'보증료',get:r=>r.fee,num:1,fmt:wonFull},{label:'내 구간',get:r=>tier===r.t?'해당':'',fmt:v=>v?$('span',{class:'tag gold',text:'해당'}):''}],rows,{limit:5})):null,
      debt!=null&&debt>.9?$('p',{class:'hint warn',style:'margin-top:12px',text:'부채비율이 90%를 넘어요. 알려진 HUG 기준으로는 가입이 어려운 구간이에요.'}):null);}
  const now=()=>{const b=basis(),price=st.manual>0?st.manual:(b&&b.med)||null,ratio=price?(st.senior+st.dep)/price:null;return {b,price,ratio,g:ivGrade(ratio)};};
  function draw(){const {b,price,ratio,g}=now(),top=[],out=[];
    if(loading)top.push($('div',{class:'card'},$('div',{class:'state',role:'status'},$('i',{class:'spin'}),$('span',{text:rp.get().name+' 실거래를 불러오는 중이에요'}))));
    else if(err)top.push($('div',{class:'card state err',role:'alert'},$('span',{text:'! '+errText(err)+' 매매 시세를 직접 넣으면 진단은 계속할 수 있어요.'}),$('button',{type:'button',class:'btn',text:'다시 불러오기',onclick:load}),demoOffer(err,load)));
    if(data&&data.shrunk)top.push($('p',{class:'hint warn',text:'자료가 많아 매매 최근 '+data.sm+'개월'+(house()?'':' · 전세 최근 '+data.rm+'개월')+'만 받았어요. 동 이름을 넣으면 더 긴 기간을 볼 수 있어요.'}));
    if(data&&data.cut)top.push($('p',{class:'hint warn',text:'응답이 잘려 일부 거래가 빠졌을 수 있어요. 동 이름을 넣어 좁혀 보세요.'}));
    if(!price){if(!loading&&!err)top.push($('div',{class:'card state'},$('span',{text:!data?'보증금을 적고, 지역을 골라 실거래를 불러오거나 매매 시세를 직접 넣으면 보증금이 집값의 몇 %인지와 위험 등급을 보여 드려요.'
        :house()?(data.sale.length?'단독 · 다가구는 집마다 땅과 건물이 달라 실거래로 이 집 시세를 정하지 않아요. 아래 참고 시세를 보고 매매 시세를 직접 넣어 주세요. 전월세 실거래는 자료에 들어 있지 않아요.':'불러온 실거래가 없어요. 조건을 바꾸거나 매매 시세를 직접 넣어 주세요.'+ivDongTip(data.dong))
        :cx?'이 단지 · 면적의 매매 실거래가 없어요. 다른 면적을 고르거나 매매 시세를 직접 넣어 주세요.'
        :'불러온 실거래가 없어요. 조건을 바꾸거나 매매 시세를 직접 넣어 주세요.'+ivDongTip(data.dong)})));}
    else{const src=st.manual>0?'직접 넣은 시세':cxName()+' '+ak+'㎡ 매매 중위가 · '+b.sale.length+'건';const bidP=price*st.bid/100,back=Math.max(0,Math.min(st.dep,bidP-st.senior));
      const bidLab=$('label',{for:'iv-sf-bid',text:'낙찰가율 가정 · '+st.bid+'%'}),aucRes=$('div');
      const drawAuc=()=>{const bp=price*st.bid/100,bk=Math.max(0,Math.min(st.dep,bp-st.senior));bidLab.textContent='낙찰가율 가정 · '+st.bid+'%';
        aucRes.replaceChildren(tiles([['예상 낙찰가',eok(bp),'집값 × '+st.bid+'%'],['돌려받는 보증금',eok(bk),st.dep?'보증금의 '+ivP(bk/st.dep,0):''],['못 받는 돈',st.dep-bk>0?eok(st.dep-bk):'0',st.dep-bk>0?'보증보험이 없으면 손실':'전액 회수']]));};
      drawAuc();
      out.push(tiles([['전세가율',ivP(ratio,1),'(선순위 + 보증금) ÷ 집값'],['위험 등급',g[1],g[2]],['집값 기준',eok(price),src],
          b&&b.rentMed?['전세 실거래 중위',eok(b.rentMed),'내 보증금이 '+(st.dep>=b.rentMed?'+':'−')+ivP(Math.abs(st.dep-b.rentMed)/b.rentMed,1)+' · '+b.rent.length+'건']:null]),
        panel('진단 근거',src,$('div',{class:'iv-grade'},$('span',{class:'tag '+g[0],text:g[1]}),$('span',{class:'t2',text:g[2]})),gauge(ratio),
          ivKv([['내 보증금',eok(st.dep)],['선순위 채권',st.senior?eok(st.senior):'없음으로 계산'],['집값',eok(price)],
            b&&!(st.manual>0)?['매매 실거래','최근 '+data.sm+'개월 '+b.sale.length+'건 · '+eok(b.lo)+' ~ '+eok(b.hi)]:null,
            b&&!(st.manual>0)&&b.recMed&&b.oldMed?['최근 3개월 흐름','중위 '+eok(b.recMed)+' ('+b.recN+'건) · 그 전 '+eok(b.oldMed)+' 대비 '+(b.recMed>=b.oldMed?'+':'−')+ivP(Math.abs(b.recMed-b.oldMed)/b.oldMed,1)]:null,
            b&&!(st.manual>0)&&b.last?['가장 최근 매매',[b.last.date,eok(b.last.price),ivFloor(b.last.floor)].filter(Boolean).join(' · ')]:null,
            b&&!(st.manual>0)&&b.sale.length<3?['주의','매매 실거래가 '+b.sale.length+'건뿐이라 시세로 보기 어려워요']:null,
            ['집값 하락 여유',ratio<1?'집값이 '+ivP(1-ratio,1)+' 넘게 내리면 보증금과 선순위 채권이 집값을 넘어요':'이미 보증금과 선순위 채권이 집값을 넘어요']]),
          $('p',{class:'hint',style:'margin-top:12px',text:'등급은 실무에서 흔히 쓰는 기준(60% · 70% · 80%)으로 나눈 참고값이고 법정 기준이 아니에요. 빌라 · 다가구는 거래가 드물어 실거래 중위가가 시세와 다를 수 있어요.'})),
        panel('경매로 넘어가면','낙찰가에서 선순위 채권을 먼저 뺀 뒤 돌려받는 단순 계산',
          $('div',{class:'field'},bidLab,$('input',{type:'range',class:'iv-range',id:'iv-sf-bid',min:50,max:100,step:1,value:st.bid,oninput(e){st.bid=+e.target.value;save();drawAuc();}})),
          $('div',{style:'margin-top:12px'},aucRes),
          $('p',{class:'hint',style:'margin-top:12px',text:'경매 비용, 당해세, 소액임차인 최우선변제, 다른 임차인과의 순위는 넣지 않았어요. 실제 배당은 등기부와 전입 · 확정일자 순서로 달라져요.'})));}
    if(house()&&!loading)out.push(refPanel());
    stateBox.replaceChildren(...top);stateBox.hidden=!top.length;diagBox.replaceChildren(...out);diagBox.hidden=!out.length;drawHug(price);}
  main.replaceChildren(stateBox,diagBox,hug,
    panel('계약 전에 확인할 것','임대인이 보여 줘야 하는 것 2 · 중개사가 설명해야 하는 것 2 · 그 밖 7',checklist('safety',IV_SAFE_CHECK)),
    $('div',{class:'chips'},$('a',{class:'btn iv-out',href:'#registration'},icon('stack',15),'등기분석으로 권리 확인'),$('a',{class:'btn iv-out',href:'#contract-terms'},icon('check',15),'전세 특약 챙기기'),
      $('button',{type:'button',class:'btn',onclick(){const {price,ratio,g}=now();copyText(['전세 안전 진단',price?'집값 기준 '+eok(price)+(st.manual>0?' (직접 입력)':' ('+cxName()+' '+ak+'㎡ 매매 중위가)'):'집값 기준 없음','보증금 '+eok(st.dep)+' · 선순위 '+(st.senior?eok(st.senior):'없음'),ratio?'전세가율 '+ivP(ratio,1)+' · '+g[1]:'','참고용 추정이에요. 계약 전 등기부와 선순위를 확인하세요.'].filter(Boolean).join('\n'));}},icon('copy',15),'진단 결과 복사')),
    $('p',{class:'hint',text:'실거래는 신고된 계약만 담겨 있고 최근 30일 계약은 아직 덜 들어왔을 수 있어요. 이 진단은 참고용이며, 계약 전에는 등기부 · 전입세대 확인서 · 납세증명서를 직접 확인해 주세요.'}));
  draw();
}
defTool({id:'safety',name:'전세 안전 진단',icon:'shield',desc:'단지 · 면적 · 보증금으로 전세가율과 위험 등급을 보고, 경매 회수액과 HUG 보증료를 계산합니다.',src:'국토교통부 실거래 신고 · HUG 보증료율 · 주택임대차보호법',kw:'전세 안전 깡통전세 전세가율 전세사기 보증보험 HUG 보증료 선순위 임대인 체크리스트 실거래',render:toolSafety});

/* ---------- 화면: 전월세 만기 레이더 ---------- */
/* 계약 기간 "27.02~29.02" · "202702~202902"의 끝 달. 없으면 계약일 + 2년(추정) */
function ivTermEnd(d){const t=String(d.term||'').split('~')[1];
  if(t){const n=t.replace(/\D/g,'');let y=null,m=null;if(n.length===4){y='20'+n.slice(0,2);m=n.slice(2);}else if(n.length>=6){y=n.slice(0,4);m=n.slice(4,6);}
    if(y&&+m>=1&&+m<=12)return {ym:y+'-'+m,est:false};}
  const e=d.date?addMonths(d.date,24):null;return e?{ym:e.slice(0,7),est:true}:null;}
const ivMdiff=(a,b)=>(+a.slice(0,4)-+b.slice(0,4))*12+(+a.slice(5,7)-+b.slice(5,7));
const ivYmAdd=(ym,n)=>{const t=+ym.slice(0,4)*12+(+ym.slice(5,7)-1)+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0');};
const ivYmS=ym=>ym.slice(2).replace('-','.');
const ivUsed=v=>v===true||['사용','Y','O'].includes(String(v||'').trim());
const ivMd=s=>+s.slice(5,7)+'.'+(+s.slice(8,10));
const ivD=s=>s?s.slice(2).replace(/-/g,'.'):'–';
/* 막대 그래프. items: {label, n, on} */
function ivBars(items,aria){const few=items.length<=9,W=few?400:640,H=few?170:190,L=8,R=8,T=22,B=26,iw=W-L-R,ih=H-T-B,mx=Math.max(...items.map(x=>x.n),1),bw=iw/items.length,step=items.length>16?3:items.length>9?2:1;
  const svg=S('svg',{viewBox:'0 0 '+W+' '+H,width:'100%',role:'img','aria-label':aria+'. '+items.filter(x=>x.n).map(x=>x.label+' '+x.n+'건').join(', ')});
  svg.append(S('line',{x1:L,x2:W-R,y1:T+ih+.5,y2:T+ih+.5,stroke:'var(--line-2)','stroke-width':1}));
  items.forEach((it,i)=>{const h=it.n?Math.max(3,it.n/mx*ih):0,x=L+bw*i;
    if(h)svg.append(S('rect',{x:x+bw*.18,y:T+ih-h,width:bw*.64,height:h,rx:2,fill:it.on?'var(--accent)':'var(--line-2)'}));
    if(it.n&&(items.length<=14||it.on||it.n===mx))svg.append(S('text',{x:x+bw/2,y:T+ih-h-5,'text-anchor':'middle'},String(it.n)));
    if(i%step===0)svg.append(S('text',{x:x+bw/2,y:H-8,'text-anchor':'middle'},it.label));});
  return $('div',{class:'iv-chart'+(few?' fit':'')},svg);}

function toolLease({side,main}){
  const st=Object.assign({months:24,win:6},store.get('lease-expiry.s',{}));const save=()=>store.set('lease-expiry.s',st);
  if(![6,12,24].includes(st.months))st.months=24;if(![3,6,12].includes(st.win))st.win=6;
  const rp=regionPicker('iv-le'),type=chips('주택 종류',TYPES.filter(t=>t[0]!=='단독다가구'),'아파트'),months=chips('조회 기간',[[6,'6개월'],[12,'1년'],[24,'2년']],st.months,v=>{st.months=v;save();}),dong=inputEl('iv-le-dong','예) 아현동 · 비우면 구 전체','','text',{'data-demo':'dong'});
  let data=null,dsel='',kind='all',csel=null,seq=0;const res=$('div',{class:'iv-stack'});
  side.append($('form',{class:'stack',onsubmit(e){e.preventDefault();run();}},field('지역',rp.el),field('주택 종류',type.el),field('계약을 얼마나 거슬러 볼까요',months.el),field('동 이름 (선택)',dong,'iv-le-dong'),
    $('button',{type:'submit',class:'btn btn-primary',text:'만기 불러오기'}),
    $('p',{class:'hint',text:'전월세는 2년 계약이 많아요. 곧 끝나는 계약을 보려면 2년 치를 불러와야 하고, 구 전체가 너무 크면 동 이름으로 좁혀 주세요. 단독 · 다가구 전월세는 실거래 자료에 들어 있지 않아 뺐어요.'})));
  note(main,'지역을 고르면 신고된 전월세 계약의 끝 달을 모아, 언제 · 어느 단지에 만기가 몰리는지 보여 드려요.');
  async function run(){const g=rp.get(),q={code:g.code,months:months.get(),trade:'전월세',type:type.get(),dong:dong.value.trim()||undefined},my=++seq;busy(main,g.name+(q.dong?' '+q.dong:'')+' 전월세 계약을 불러오는 중이에요');let r;
    try{r=await ivFit(q);}catch(e){if(my===seq)fail(main,e,run);return;}
    if(my!==seq)return;
    const now=ymd(today()).slice(0,7);
    const rows=r.deals.map(d=>{const e=ivTermEnd(d);return e?Object.assign({},d,{end:e.ym,est:e.est,left:ivMdiff(e.ym,now)}):null;}).filter(Boolean);
    data={g,q,now,rows,months:r.months||q.months,shrunk:!!r.shrunk};dsel='';kind='all';csel=null;
    if(!rows.length){note(main,'이 조건으로 신고된 전월세 계약이 없어요. 기간이나 주택 종류, 동 이름을 바꿔 보세요.'+ivDongTip(q.dong));return;}
    const dongs=[...groupBy(rows,x=>x.dong)].map(([n,v])=>[n,v.length]).filter(x=>x[0]).sort((a,b)=>b[1]-a[1]);
    let dpick=null;
    if(dongs.length>14){const s=selectEl('iv-le-dsel',[['','전체 '+cnt(rows.length)]].concat(dongs.map(([n,c])=>[n,n+' '+cnt(c)])),dsel);s.onchange=()=>{dsel=s.value;csel=null;draw();};dpick=field('동네',s,'iv-le-dsel');}
    else if(dongs.length>1)dpick=field('동네',chips('동네',[['','전체']].concat(dongs.map(([n,c])=>[n,n+' '+c])),dsel,v=>{dsel=v;csel=null;draw();}).el);
    const m=data.months,hints=[];
    if(!r.shrunk&&m<24)hints.push($('p',{class:'hint',text:'최근 '+m+'개월 계약만 봤어요. 2년 계약이라면 만기가 '+(24-m)+'개월 뒤부터 보여요. 가까운 만기를 보려면 조회 기간을 2년으로 바꿔 주세요.'}));
    if(r.truncated)hints.push($('p',{class:'hint warn',text:'응답이 잘려 일부 계약이 빠졌을 수 있어요. 동 이름으로 좁혀 보세요.'}));
    const ctl=$('section',{class:'card panel iv-ctl'},
      field('만기를 볼 기간',chips('만기를 볼 기간',[[3,'3개월 안'],[6,'6개월 안'],[12,'12개월 안']],st.win,v=>{st.win=v;save();draw();}).el),
      field('계약 종류',chips('계약 종류',[['all','전체'],['전세','전세'],['월세','월세']],kind,v=>{kind=v;csel=null;draw();}).el),dpick,...hints);
    const cut=r.shrunk?ivCut('자료가 많아 최근 '+m+'개월 계약만 받았어요. 2년 계약이라면 만기가 '+(24-m)+'개월 뒤부터라서 가까운 만기는 빠져 있어요. 동네 하나로 좁히면 '+q.months+'개월 치를 볼 수 있어요.',r.deals,q,n=>{dong.value=n;run();}):null;
    main.replaceChildren(...[cut,ctl,res].filter(Boolean));draw();}
  function draw(keep){const {now,rows,g}=data,list=rows.filter(r=>(!dsel||r.dong===dsel)&&(kind==='all'||r.kind===kind));
    const up=list.filter(r=>r.left>=0),win=up.filter(r=>r.left<=st.win),est=win.filter(r=>r.est).length;
    const span=Math.max(24,Math.min(36,1+Math.max(0,...up.map(r=>r.left))));
    const bars=Array.from({length:span},(_,i)=>{const ym=ivYmAdd(now,i);return {ym,label:ivYmS(ym),n:up.filter(r=>r.end===ym).length,on:i<=st.win};});
    const peak=bars.filter(b=>b.on&&b.n).sort((a,b)=>b.n-a.n)[0],late=up.length-bars.reduce((s,b)=>s+b.n,0);
    const cx=[...groupBy(win,ivBKey)].map(([key,v])=>({key,name:ivBName(v[0]),plain:v[0].name,dong:v[0].dong,n:v.length,j:v.filter(r=>r.kind==='전세').length,w:v.filter(r=>r.kind==='월세').length,ren:v.filter(r=>r.ckind==='갱신').length,
      first:v.map(r=>r.end).sort()[0],dep:med(v.filter(r=>r.kind==='전세').map(r=>r.price))})).sort((a,b)=>b.n-a.n);
    if(csel!=null&&!cx.some(c=>c.key===csel))csel=null;const sel=csel!=null?cx.find(c=>c.key===csel):null,cname=sel?sel.name:'';
    const kinded=list.filter(r=>r.ckind),ren=kinded.filter(r=>r.ckind==='갱신'),used=ren.filter(r=>ivUsed(r.renewUsed));
    const incs=ren.filter(r=>r.kind==='전세'&&r.preDep>0&&!r.preRent).map(r=>(r.price-r.preDep)/r.preDep),mi=med(incs);
    const where=g.name+(dsel?' '+dsel:data.q.dong?' '+data.q.dong:'')+' · '+(TYPES.find(t=>t[0]===data.q.type)||[0,data.q.type])[1]+(kind==='all'?'':' '+kind);
    const cT=ivTable([{label:'단지 · 건물',get:c=>c.name},{label:'동',get:c=>c.dong},{label:'만기',get:c=>c.n,num:1,fmt:v=>v+'건'},{label:'전세',get:c=>c.j,num:1},{label:'월세',get:c=>c.w,num:1},{label:'갱신 계약',get:c=>c.ren,num:1},
      {label:'가장 가까운 만기',get:c=>c.first,fmt:ivYmS},{label:'전세 보증금 중위',get:c=>c.dep,num:1,fmt:v=>v==null?'–':eok(v)}],cx,{limit:15,onRow(c){csel=csel===c.key?null:c.key;draw(true);},isSel:c=>c.key===csel});
    const dl=(sel?win.filter(r=>ivBKey(r)===csel):win).slice().sort((a,b)=>a.end.localeCompare(b.end)||b.price-a.price);
    const dT=ivTable([{label:'만기',get:r=>r.end,fmt:(v,r)=>ivYmS(v)+(r.est?' (추정)':'')},{label:'남은 기간',get:r=>r.left,num:1,fmt:v=>v===0?'이번 달':v+'개월'},
      sel?null:{label:'단지 · 건물',get:r=>ivBName(r)},sel?null:{label:'동',get:r=>r.dong},
      {label:areaLabel(data.q.type),get:r=>r.area,num:1,fmt:v=>v?v.toFixed(1):'–'},{label:'층',get:r=>r.floor,num:1,fmt:v=>v==null||v===''?'–':v<0?'지하 '+(-v):v},{label:'종류',get:r=>r.kind},{label:'보증금',get:r=>r.price,num:1,fmt:eok},{label:'월세',get:r=>r.rent,num:1,fmt:v=>v?cnt(v)+'만':'–'},
      {label:'계약',get:r=>(r.ckind||'–')+(ivUsed(r.renewUsed)?' · 요구권 사용':'')},{label:'계약일',get:r=>r.date}].filter(Boolean),dl,{limit:20});
    /* 문자에는 고른 단지 이름만 넣어요. 고르지 않았으면 이름 없이 */
    const sms=$('button',{type:'button',class:'btn',onclick(){const c=sel?sel.plain:'',o=office();
      const sign=[o.office,o.name].filter(Boolean).join(' '),tail=[o.office,o.phone].filter(Boolean).join(' ');
      copyText('안녕하세요'+(sign?', '+sign+'입니다':'')+'. '+(c?c+' ':'')+'임대차 계약 만기가 다가와 연락드립니다. 연장 · 새 임차인 구하기 · 매도 가운데 어느 쪽이든 요즘 시세와 절차를 정리해 드릴게요. 편하실 때 연락 주세요.'+(tail?'\n'+tail:''),
        !sign?'만기 안내 문자를 복사했어요 · 사무소 이름은 「매물관리」의 내 사무소 정보에 적어 두면 들어가요':c?'「'+c+'」 만기 안내 문자를 복사했어요':'만기 안내 문자를 복사했어요 · 단지 줄을 먼저 누르면 단지 이름이 들어가요');}},icon('msg',15),'만기 안내 문자 복사');
    res.replaceChildren(
      tiles([['앞으로 '+st.win+'개월 안 만기',cnt(win.length)+'건',ivYmS(now)+' ~ '+ivYmS(ivYmAdd(now,st.win))],
        peak?['만기가 가장 몰린 달',ivYmS(peak.ym),peak.n+'건']:null,
        cx.length?['만기가 가장 많은 단지',cx[0].n+'건',cx[0].name]:null,
        kinded.length?['갱신 계약 비중',pct(ren.length/kinded.length),'갱신 '+cnt(ren.length)+' / '+cnt(kinded.length)+'건']:null]),
      panel('월별 만기',where+' · 이번 달부터 '+span+'개월 · 금색이 고른 기간',ivBars(bars,'월별 전월세 만기 건수'),
        $('p',{class:'hint',style:'margin-top:12px',text:'만기는 신고된 계약 기간의 끝 달이에요. 불러온 계약 '+cnt(list.length)+'건 가운데 이미 끝난 계약은 '+cnt(list.length-up.length)+'건'+(late>0?', 그래프보다 뒤에 끝나는 계약은 '+cnt(late)+'건':'')+'이에요.'})),
      panel('만기가 몰린 단지','앞으로 '+st.win+'개월 안에 끝나는 계약 수 · 줄을 누르면 그 단지 계약만 보여요',cx.length?tools(copyBtn(cT)):null,cx.length?cT:$('p',{class:'muted',text:'이 기간에 끝나는 계약이 없어요. '+(data.shrunk?'동네 하나로 좁혀 '+data.q.months+'개월 치를 다시 불러와 보세요.':data.months<24?'만기를 볼 기간을 늘리거나 조회 기간을 2년으로 바꿔 보세요.':'만기를 볼 기간을 늘려 보세요.')})),
      win.length?panel(sel?cname+' 만기 계약':'만기 계약 목록',cnt(dl.length)+'건 · 만기 빠른 순'+(est?' · 계약 기간이 신고되지 않은 '+est+'건은 계약일에서 2년 뒤로 봤어요':''),
        tools(sel?$('button',{type:'button',class:'btn',text:'전체 보기',onclick(){csel=null;draw();}}):null,copyBtn(dT,'목록 복사'),sms),dT):null,
      kinded.length?panel('갱신 계약 살펴보기','불러온 계약 '+cnt(list.length)+'건 가운데 신규 · 갱신 구분이 신고된 '+cnt(kinded.length)+'건',
        ivKv([['갱신 계약 비중',pct(ren.length/kinded.length)+' ('+cnt(ren.length)+'건)'],
          ren.length?['갱신요구권을 쓴 비중',pct(used.length/ren.length)+' (갱신 '+cnt(ren.length)+'건 중 '+cnt(used.length)+'건)']:null,
          incs.length?['전세 갱신 보증금 인상률',(mi>=0?'+':'−')+ivP(Math.abs(mi),1)+' (중위 · '+cnt(incs.length)+'건)']:null,
          incs.length?['5% 넘게 올린 갱신',pct(incs.filter(v=>v>.0501).length/incs.length)]:null,
          incs.length?['그대로이거나 내린 갱신',pct(incs.filter(v=>v<=0).length/incs.length)]:null]),
        $('p',{class:'hint',style:'margin-top:12px',text:'갱신요구권을 써서 갱신하면 보증금과 월세를 5% 넘게 올릴 수 없어요(주택임대차보호법 제6조의3 · 제7조). 갱신요구권을 쓰지 않고 합의로 다시 계약한 경우는 5%를 넘을 수 있어요. 인상률은 종전 보증금이 신고된 전세 갱신만 계산했어요.'})):null,
      $('p',{class:'hint',text:'신고된 계약만 담겨 있고, 조회할 수 있는 기간(최대 24개월)보다 먼저 맺은 계약과 중도 해지 · 묵시적 갱신은 알 수 없어요. 만기 달은 추정 · 참고용이니 실제 일정은 계약서로 확인해 주세요. 임대인의 갱신 거절 · 조건 변경 통지는 만기 6개월 전부터 2개월 전까지예요(주택임대차보호법 제6조).'}));
    /* 좁은 화면에서 막대가 오른쪽에만 있으면 첫 막대가 보이게 밀어 둬요 */
    const ch=res.querySelector('.iv-chart'),fi=bars.findIndex(b=>b.n);if(ch&&fi>2&&ch.scrollWidth>ch.clientWidth+4)ch.scrollLeft=Math.max(0,ch.scrollWidth*(fi/span)-24);
    if(keep){const r=res.querySelector('tr.pick[aria-selected="true"]')||res.querySelector('tr.pick');if(r)r.focus({preventScroll:true});}}
}
defTool({id:'lease-expiry',name:'전월세 만기 레이더',icon:'clock',desc:'전월세 만기가 언제 · 어느 단지에 몰리는지, 갱신 비중 · 인상률과 함께 봅니다.',src:'국토교통부 전월세 실거래 신고 · 주택임대차보호법',kw:'전월세 만기 임대차 갱신 계약갱신요구권 임대인 영업 만기 도래 전세 월세 인상률 신고 끝 달',render:toolLease});

/* ---------- 화면: 레이더 (신고가 · 거래 급증 · 관심 단지 · 주간 리포트) ---------- */
function toolRadar2({side,main}){
  const st=Object.assign({months:6,win:30,tab:'radar'},store.get('radar.s',{}));const save=()=>store.set('radar.s',st);
  if(![6,12].includes(st.months))st.months=6;if(![30,60,90].includes(st.win))st.win=30;if(st.tab!=='week')st.tab='radar';
  const rp=regionPicker('iv-rd'),type=chips('주택 종류',TYPES.filter(t=>t[0]!=='단독다가구'),'아파트'),months=chips('살펴볼 기간',[[6,'6개월'],[12,'1년']],st.months,v=>{st.months=v;save();}),dong=inputEl('iv-rd-dong','예) 아현동 · 비우면 구 전체','','text',{'data-demo':'dong'});
  let watch=store.get('radar.watch',store.get('watch',[])),data=null,seq=0; /* 예전 열쇠 'watch'에 모아 둔 관심 단지를 이어받는다 */
  if(!Array.isArray(watch))watch=[];
  const wbox=$('div',{class:'chips'}),res=$('div',{class:'iv-stack'});
  function drawW(){wbox.replaceChildren(...(watch.length?watch.map(n=>$('button',{type:'button',class:'chip','aria-pressed':'true','aria-label':n+' 관심 단지에서 빼기',text:n+' ×',onclick(){toggle(n);}})):[$('span',{class:'t1 faint',text:'결과 표에서 별을 누르면 관심 단지가 돼요'})]));}
  function toggle(n){watch=watch.includes(n)?watch.filter(x=>x!==n):[...watch,n];store.set('radar.watch',watch);drawW();if(data&&data.deals.length)draw(n);}
  const star=n=>$('button',{type:'button',class:'iv-star','data-n':n,'aria-pressed':String(watch.includes(n)),'aria-label':n+(watch.includes(n)?' 관심 단지에서 빼기':' 관심 단지에 넣기'),onclick(e){e.stopPropagation();toggle(n);}},icon('star',16));
  drawW();
  side.append($('form',{class:'stack',onsubmit(e){e.preventDefault();run();}},field('지역',rp.el),field('주택 종류',type.el),field('살펴볼 기간',months.el),field('동 이름 (선택)',dong,'iv-rd-dong'),$('button',{type:'submit',class:'btn btn-primary',text:'레이더 돌리기'}),field('관심 단지',wbox),
    $('p',{class:'hint',text:'신고가는 같은 단지 · 같은 면적 타입에서 앞선 거래의 최고가를 넘은 거래예요. 살펴볼 기간 안에서만 비교하므로 그보다 앞선 최고가는 반영되지 않아요. 거래가 많은 구는 동 이름으로 좁혀야 기간을 다 볼 수 있어요. 단독 · 다가구는 건물을 가려낼 수 없어 뺐어요.'})));
  note(main,'구를 고르면 최근 신고가, 거래가 몰린 단지, 관심 단지의 새 거래와 주간 리포트를 한 번에 보여 드려요.');
  const winCtl=$('section',{class:'card panel iv-ctl'},field('최근 며칠을 볼까요',chips('최근 며칠을 볼까요',[[30,'30일'],[60,'60일'],[90,'90일']],st.win,v=>{st.win=v;save();if(data)draw();}).el));
  async function run(){const g=rp.get(),q={code:g.code,months:months.get(),trade:'매매',type:type.get(),dong:dong.value.trim()||undefined},my=++seq,where=g.name+(q.dong?' '+q.dong:'');busy(main,where+' 실거래를 불러오는 중이에요');let r;
    try{r=await ivFit(q);}catch(e){if(my===seq){data=null;fail(main,e,run);}return;}
    if(my!==seq)return;
    /* 신고가: 같은 건물(연립 · 다세대는 지번까지) · 같은 면적 타입에서 앞선 최고가를 넘은 거래 */
    const highs=[];for(const [,v] of groupBy(r.deals,d=>ivBKey(d)+'|'+Math.round(d.area))){const s=[...v].sort((a,b)=>a.date.localeCompare(b.date));let mx=0;s.forEach((d,i)=>{if(i>0&&d.price>mx)highs.push({d,prev:mx});mx=Math.max(mx,d.price);});}
    data={g,q,where,deals:r.deals,highs,months:r.months||q.months,tl:(TYPES.find(t=>t[0]===q.type)||[0,q.type])[1],ai:'',aiOut:null,aiBtn:null};
    if(!r.deals.length){note(main,'이 조건으로 신고된 매매가 없어요. '+(q.dong?'기간이나 주택 종류, 동 이름을 바꿔 보세요.':'기간이나 주택 종류를 바꿔 보세요.')+ivDongTip(q.dong));return;}
    main.replaceChildren(r.shrunk?ivCut('자료가 많아 최근 '+data.months+'개월만 받았어요. 비교할 앞선 거래가 적어 신고가와 거래 급증이 실제와 다를 수 있어요.'+(q.dong?'':' 동네 하나로 좁히면 '+q.months+'개월 치를 볼 수 있어요.'),r.deals,q,n=>{dong.value=n;run();}):null,
      r.truncated?$('p',{class:'hint warn',text:'응답이 잘려 일부 거래가 빠졌을 수 있어요. 동 이름으로 좁혀 보세요.'}):null,
      segTabs([['radar','레이더'],['week','주간 리포트']],st.tab,k=>{st.tab=k;save();draw();}),winCtl,res);draw();}
  function draw(focusName){winCtl.hidden=st.tab!=='radar';(st.tab==='week'?drawWeek:drawRadar)();
    if(focusName){const b=[...res.querySelectorAll('.iv-star')].find(x=>x.getAttribute('data-n')===focusName);if(b)b.focus({preventScroll:true});}}
  function drawRadar(){const {deals,months:m,where}=data,t=ymd(today()),cut=addDays(t,-st.win),recent=deals.filter(d=>d.date>=cut);
    const highs=data.highs.filter(x=>x.d.date>=cut).sort((a,b)=>b.d.date.localeCompare(a.d.date));
    const base=(m*30.4-st.win)/st.win;
    const surge=base>=1?[...groupBy(deals,ivBKey)].map(([,v])=>{const rc=v.filter(d=>d.date>=cut).length,before=(v.length-rc)/base;return {name:v[0].name,label:ivBName(v[0]),dong:v[0].dong,rc,before,ratio:before?rc/before:null};}).filter(x=>x.rc>=3&&(x.ratio==null||x.ratio>=2)).sort((a,b)=>(b.ratio==null?1e9:b.ratio)-(a.ratio==null?1e9:a.ratio)):[];
    const wd=deals.filter(d=>watch.includes(d.name)).sort((a,b)=>b.date.localeCompare(a.date));
    const fl={label:'층',get:x=>(x.d||x).floor,num:1,fmt:v=>v==null||v===''?'–':v<0?'지하 '+(-v):v};
    const hT=ivTable([{label:'관심',get:x=>x.d.name,fmt:v=>star(v)},{label:'계약일',get:x=>x.d.date,fmt:ivD},{label:'단지 · 건물',get:x=>ivBName(x.d)},{label:'동',get:x=>x.d.dong},{label:'전용㎡',get:x=>x.d.area,num:1,fmt:v=>v.toFixed(1)},fl,
      {label:'거래가',get:x=>x.d.price,num:1,fmt:eok},{label:'앞선 최고가',get:x=>x.prev,num:1,fmt:eok},{label:'오른 폭',get:x=>(x.d.price-x.prev)/x.prev,num:1,fmt:v=>'+'+(v*100).toFixed(1)+'%'}],highs,{limit:30});
    const sT=ivTable([{label:'관심',get:x=>x.name,fmt:v=>star(v)},{label:'단지 · 건물',get:x=>x.label},{label:'동',get:x=>x.dong},{label:'최근 '+st.win+'일',get:x=>x.rc,num:1,fmt:v=>v+'건'},{label:'앞선 평균',get:x=>x.before,num:1,fmt:v=>v.toFixed(1)+'건'},
      {label:'배율',get:x=>x.ratio==null?1e9:x.ratio,num:1,fmt:v=>v>=1e9?'새로 붙음':v.toFixed(1)+'배'}],surge,{limit:15});
    const wT=ivTable([{label:'계약일',get:d=>d.date,fmt:(v,d)=>d.date>=cut?$('span',null,ivD(v)+' ',$('span',{class:'tag gold',text:'새 거래'})):ivD(v)},{label:'단지 · 건물',get:d=>ivBName(d)},{label:'동',get:d=>d.dong},{label:'전용㎡',get:d=>d.area,num:1,fmt:v=>v.toFixed(1)},fl,{label:'가격',get:d=>d.price,num:1,fmt:eok}],wd,{limit:20});
    res.replaceChildren(
      tiles([['최근 '+st.win+'일 신고가',cnt(highs.length)+'건',where+' · '+data.tl],['거래가 몰린 단지',cnt(surge.length)+'곳',base<1?'비교할 앞선 기간이 모자라요':'앞선 평균의 2배 이상'],['관심 단지 새 거래',cnt(wd.filter(d=>d.date>=cut).length)+'건','관심 단지 '+watch.length+'곳'],
        ['최근 '+st.win+'일 거래',cnt(recent.length)+'건',recent.length?'중위 '+eok(med(recent.map(d=>d.price))):'']]),
      panel('신고가','최근 '+st.win+'일 계약 · 같은 타입의 앞선 최고가(최근 '+m+'개월 안)를 넘은 거래',highs.length?tools(copyBtn(hT)):null,highs.length?hT:$('p',{class:'muted',text:'최근 '+st.win+'일 신고가가 없어요.'})),
      panel('거래가 몰린 단지','최근 '+st.win+'일 건수 ÷ 그 앞 같은 길이 기간의 평균 건수 · 3건 이상',surge.length?tools(copyBtn(sT)):null,
        surge.length?sT:$('p',{class:'muted',text:base<1?'비교할 앞선 기간이 모자라요. 살펴볼 기간을 늘리거나 며칠 볼지를 줄여 주세요.':'거래가 눈에 띄게 몰린 단지가 없어요.'})),
      panel('관심 단지 거래',watch.length?watch.join(', '):'관심 단지가 없어요',wd.length?wT:$('p',{class:'muted',text:watch.length?'이 지역 · 기간에 관심 단지 거래가 없어요.':'신고가 표에서 별을 눌러 관심 단지를 정해 보세요.'})),
      $('p',{class:'hint',text:'최근 30일 계약은 아직 다 신고되지 않았을 수 있어요(계약 후 30일 안 신고). 해제된 거래는 뺐어요. 신고가는 층 · 향 · 수리 상태 차이를 반영하지 않은 단순 비교예요. 관심 단지는 이름으로 찾으므로 이름이 같은 다른 단지 거래가 섞일 수 있어요.'}));}
  function drawWeek(){const {deals,where}=data,t=ymd(today()),a0=addDays(t,-6),b0=addDays(t,-13),b1=addDays(t,-7),inr=(s,e)=>d=>d.date>=s&&d.date<=e;
    const A=deals.filter(inr(a0,t)).sort((x,y)=>y.date.localeCompare(x.date)),B=deals.filter(inr(b0,b1)),hA=data.highs.filter(x=>inr(a0,t)(x.d)),hB=data.highs.filter(x=>inr(b0,b1)(x.d));
    const mA=med(A.map(d=>d.price)),mB=med(B.map(d=>d.price)),pA=med(A.map(perPy).filter(Boolean)),pB=med(B.map(perPy).filter(Boolean));
    const dn=(a,b)=>(a>b?'+':a<b?'−':'±')+Math.abs(a-b)+'건',dp=(a,b)=>a==null||b==null||!b?'':(a>=b?'+':'−')+ivP(Math.abs(a-b)/b,1);
    const nW=Math.max(2,Math.min(8,Math.floor(data.months*30/7)));
    const weeks=Array.from({length:nW},(_,k)=>{const s=addDays(t,-7*k-6),e=addDays(t,-7*k);return {label:ivMd(s),n:deals.filter(inr(s,e)).length,on:k===0};}).reverse();
    const top=[...groupBy(A,ivBKey)].map(([,v])=>[v[0].name,v.length]).sort((x,y)=>y[1]-x[1]).slice(0,5);const hset=new Set(hA.map(x=>x.d));
    const text=[ '['+where+' '+data.tl+' 매매 주간 리포트] '+ivMd(a0)+'~'+ivMd(t)+' 계약분',
      '· 거래 '+A.length+'건 (그 앞 7일 '+B.length+'건, '+dn(A.length,B.length)+')',
      mA!=null?'· 중위 거래가 '+eok(mA)+(mB!=null?' (그 앞 7일 '+eok(mB)+', '+dp(mA,mB)+')':''):null,
      pA!=null?'· 전용 평당가 중위 '+eok(pA)+(pB!=null?' (그 앞 7일 '+eok(pB)+', '+dp(pA,pB)+')':''):null,
      '· 신고가 '+hA.length+'건 (그 앞 7일 '+hB.length+'건)',
      top.length?'· 거래 많은 단지: '+top.map(([n,c])=>n+' '+c+'건').join(', '):null,
      hA.length?'· 신고가: '+hA.slice(0,3).map(x=>x.d.name+' '+Math.round(x.d.area)+'㎡ '+eok(x.d.price)+' (앞선 최고 '+eok(x.prev)+')').join(' / '):null,
      '※ 국토교통부 실거래 신고 기준 · 계약 후 30일 안에 신고하므로 최근 주 건수는 뒤에 더 늘 수 있어요.'].filter(Boolean).join('\n');
    /* AI 답 칸은 한 번 만들어 두고 다시 그릴 때도 그대로 써요(쓰는 중에 별을 눌러도 답이 사라지지 않게) */
    if(!data.aiOut){const d=data,out=d.aiOut=$('div',{class:'ai'}),btn=d.aiBtn=$('button',{type:'button',class:'btn btn-primary',text:'AI로 요약하기',async onclick(){btn.disabled=true;
      const r=await askClaude('너는 한국 공인중개사의 주간 시장 브리핑을 돕는 보조다. 아래는 한 지역의 최근 7일과 그 앞 7일 매매 실거래 요약과 최근 7일 거래 목록이다.\n\n'+text+'\n\n[최근 7일 거래]\n'+(A.slice(0,40).map(x=>[x.date,x.name,Math.round(x.area)+'㎡',ivFloor(x.floor),eok(x.price)].filter(Boolean).join(' ')).join('\n')||'없음')+'\n\n손님에게 보낼 수 있는 주간 브리핑을 써라.\n규칙:\n- 위에 있는 숫자와 단지만 쓴다. 없는 수치 · 호재 · 전망을 지어내지 않는다.\n- 오른다 · 내린다 같은 단정과 매수 · 매도 권유를 하지 않는다. 건수가 적으면 적다고 말한다.\n- 최근 주는 신고가 덜 들어왔을 수 있다는 점을 한 번 적는다.\n- 형식은 "## 제목"과 "- 목록"만. 순서: ## 한 줄 요약 / ## 이번 주 숫자 / ## 눈에 띄는 거래 / ## 다음 주에 볼 것\n- 전체 500자 안팎, 해요체.',out,{demo:DEMO_AI.radarWeek});
      btn.disabled=false;if(r){d.ai=r;renderMd(out,r);btn.textContent='AI로 다시 요약하기';}}});}
    const wT=ivTable([{label:'관심',get:d=>d.name,fmt:v=>star(v)},{label:'계약일',get:d=>d.date,fmt:ivD},{label:'단지 · 건물',get:d=>ivBName(d),fmt:(v,d)=>hset.has(d)?$('span',null,v+' ',$('span',{class:'tag gold',text:'신고가'})):v},{label:'동',get:d=>d.dong},{label:'전용㎡',get:d=>d.area,num:1,fmt:v=>v.toFixed(1)},{label:'층',get:d=>d.floor,num:1,fmt:v=>v==null||v===''?'–':v<0?'지하 '+(-v):v},{label:'가격',get:d=>d.price,num:1,fmt:eok}],A,{limit:30});
    res.replaceChildren(
      tiles([['최근 7일 거래',cnt(A.length)+'건','그 앞 7일 '+B.length+'건 · '+dn(A.length,B.length)],['중위 거래가',mA==null?'–':eok(mA),mB==null?'그 앞 7일 거래 없음':'그 앞 7일 '+eok(mB)+' · '+dp(mA,mB)],
        ['신고가',cnt(hA.length)+'건','그 앞 7일 '+hB.length+'건'],['전용 평당가 중위',pA==null?'–':eok(pA),pB==null?'':'그 앞 7일 '+eok(pB)]]),
      panel('주별 거래 건수',where+' · '+data.tl+' · 계약일 기준 7일씩 · 금색이 최근 7일 ('+ivMd(a0)+'~'+ivMd(t)+')',ivBars(weeks,'주별 매매 거래 건수')),
      panel('복사해서 쓰는 주간 리포트','블로그 · 단체 문자 · 손님 안내에 붙여 넣으세요',tools($('button',{type:'button',class:'btn',onclick:()=>copyText(text+(data.ai?'\n\n'+data.ai:''),data.ai?'주간 리포트와 AI 요약을 복사했어요':'주간 리포트를 복사했어요')},icon('copy',15),'글 복사'),saveBtn('주간 리포트',()=>where+' '+data.tl+' '+ivMd(a0)+'~'+ivMd(t),()=>text+(data.ai?'\n\n'+data.ai:''))),
        $('pre',{class:'iv-pre',text}),$('div',{class:'chips',style:'margin:14px 0 10px'},data.aiBtn),data.aiOut),
      panel('최근 7일 거래',cnt(A.length)+'건',A.length?tools(copyBtn(wT)):null,A.length?wT:$('p',{class:'muted',text:'최근 7일 계약으로 신고된 거래가 아직 없어요.'})),
      $('p',{class:'hint',text:'주 단위 중위가는 그 주에 거래된 집의 면적 · 단지 구성에 따라 크게 달라져요. 건수가 적을 때는 시세가 움직였다고 단정하지 마세요. 계약 후 30일 안에 신고하므로 최근 1~2주는 건수가 적게 보여요.'}));}
}
defTool({id:'radar',name:'레이더',icon:'radar',desc:'신고가 · 거래가 몰린 단지 · 관심 단지의 새 거래를 보고, 주간 리포트를 만듭니다.',src:'국토교통부 실거래 신고',kw:'레이더 마켓 신고가 거래 급증 관심 단지 주간 리포트 시장 동향 브리핑 구 복사',render:toolRadar2});

/* ---------- 화면: 재건축 레이더 (노후 단지 · 동네 노후도 · 재개발 노후도) ---------- */
function toolRebuild2({side,main}){
  const st=Object.assign({tab:'old',sort:'old',age:30},store.get('rebuild.s',{}));const save=()=>store.set('rebuild.s',st);
  if(![20,30].includes(st.age))st.age=30;if(!['old','dong','redev'].includes(st.tab))st.tab='old';if(!['old','n','py','med'].includes(st.sort))st.sort='old';
  const rp=regionPicker('iv-rb'),dong=inputEl('iv-rb-dong','예) 아현동 · 비우면 구 전체','','text',{'data-demo':'dong'});let data=null,rd=null,rdBusy=false,rdErr=null,seq=0;const res=$('div',{class:'iv-stack'}),tabBox=$('div');
  const age=chips('노후 기준',[[20,'20년'],[30,'30년']],st.age,v=>{st.age=v;save();if(data){drawTabs();draw();}});
  const sort=chips('정렬',[['old','오래된 순'],['n','거래 많은 순'],['py','전용 평당가'],['med','시세']],st.sort,v=>{st.sort=v;save();if(data&&st.tab==='old')draw();});
  const isOld=y=>y&&THIS_YEAR-y>=st.age;
  side.append($('form',{class:'stack',onsubmit(e){e.preventDefault();run();}},field('지역',rp.el),field('동 이름 (선택)',dong,'iv-rb-dong'),field('노후 기준 (준공 후)',age.el),field('단지 정렬',sort.el),$('button',{type:'submit',class:'btn btn-primary',text:'노후 단지 찾기'}),
    $('p',{class:'hint',text:'최근 1년 매매 실거래의 준공연도로 찾아요. 재건축 연한과 노후 · 불량건축물 기준은 구조와 시 · 도 조례에 따라 20~30년 사이에서 달라져요. 거래가 많은 구는 동 이름으로 좁혀야 1년 치를 다 볼 수 있어요.'})));
  note(main,'구를 고르면 거래가 살아 있는 오래된 아파트 단지, 동네별 노후 단지 비율, 연립 · 다세대와 단독 · 다가구의 동별 노후 비율을 보여 드려요.');
  const about=panel('재건축과 재개발, 무엇이 다른가요','도시 및 주거환경정비법 제2조 · 제39조',
    $('div',{class:'iv-cmp'},[['대상 지역','정비기반시설(도로 · 상하수도 · 공원 등)이 열악하고 노후 · 불량건축물이 밀집한 지역','정비기반시설은 양호하지만 노후 · 불량건축물에 해당하는 공동주택이 밀집한 지역'],
      ['흔한 모습','단독 · 다가구 · 연립 · 다세대가 섞인 저층 주거지','아파트 단지'],
      ['조합원','구역 안 토지 또는 건축물의 소유자, 지상권자','건축물과 그 부속 토지를 함께 가진 소유자 가운데 사업에 동의한 사람'],
      ['출발 요건','구역 전체의 노후 · 불량건축물 비율 등 (시행령 별표 1과 시 · 도 조례)','준공 후 연한(시 · 도 조례) + 재건축진단'],
      ['이 화면에서','「재개발 노후도」 탭','「○년 넘은 단지」 · 「동네 노후도」 탭']].map(([k,a,b])=>$('div',{class:'iv-cmp-r'},$('div',{class:'k',text:k}),$('div',null,$('span',{class:'tag',text:'재개발'}),$('p',{text:a})),$('div',null,$('span',{class:'tag',text:'재건축'}),$('p',{text:b}))))),
    $('p',{class:'hint',style:'margin-top:12px',text:'노후 · 불량건축물의 연한과 구역 지정 요건은 시행령과 시 · 도 조례로 정해지고 지역마다 달라요. 구역 지정 여부와 진행 단계는 시 · 군 · 구청 고시와 정비사업 정보 사이트(서울은 정비사업 정보몽땅)에서 확인해 주세요.'}));
  function drawTabs(){tabBox.replaceChildren(segTabs([['old',st.age+'년 넘은 단지'],['dong','동네 노후도'],['redev','재개발 노후도']],st.tab,k=>{st.tab=k;save();draw();}));}
  const redo=n=>{dong.value=n;run();};
  async function run(){const g=rp.get(),q={code:g.code,months:12,trade:'매매',type:'아파트',dong:dong.value.trim()||undefined},my=++seq,where=g.name+(q.dong?' '+q.dong:'');busy(main,where+' 최근 1년 아파트 매매를 불러오는 중이에요');let r;
    try{r=await ivFit(q);}catch(e){if(my===seq){data=null;fail(main,e,run);}return;}
    if(my!==seq)return;
    const cx=[...groupBy(r.deals,d=>d.name+'|'+d.dong)].map(([,v])=>({name:v[0].name,dong:v[0].dong,year:(v.find(d=>d.year)||v[0]).year,n:v.length,med:med(v.map(d=>d.price)),py:med(v.map(perPy).filter(Boolean)),last:v.map(d=>d.date).sort().pop()}));
    data={g,q,my,where,cx,months:r.months||12};rd=null;rdErr=null;rdBusy=false;drawTabs();
    main.replaceChildren(r.shrunk?ivCut('자료가 많아 최근 '+data.months+'개월만 받았어요. 거래가 드문 단지는 빠져 있을 수 있어요.'+(q.dong?'':' 동네 하나로 좁히면 12개월 치를 볼 수 있어요.'),r.deals,q,redo):null,
      r.truncated?$('p',{class:'hint warn',text:'응답이 잘려 일부 거래가 빠졌을 수 있어요. 동 이름으로 좁혀 보세요.'}):null,tabBox,res,about);draw();}
  async function loadRd(){const d0=data,q=d0.q;rdBusy=true;rdErr=null;draw();
    try{const [v,h]=await Promise.all([ivFit(Object.assign({},q,{type:'연립다세대'})),ivFit(Object.assign({},q,{type:'단독다가구'}))]);
      if(data!==d0)return;rd={v:v.deals,h:h.deals,vm:v.months||12,hm:h.months||12,shrunk:v.shrunk||h.shrunk,cut:v.truncated||h.truncated};}
    catch(e){if(data!==d0)return;rdErr=e;}
    rdBusy=false;draw();}
  function draw(){const {cx,months:m,where,q}=data;
    if(st.tab==='old'){const old=cx.filter(c=>isOld(c.year)&&c.n>=2),k=st.sort,known=cx.filter(c=>c.year);old.sort((a,b)=>k==='old'?a.year-b.year:k==='n'?b.n-a.n:k==='py'?(b.py||0)-(a.py||0):b.med-a.med);
      const t=ivTable([{label:'단지',get:c=>c.name},{label:'동',get:c=>c.dong},{label:'준공',get:c=>c.year,num:1,fmt:v=>v+' ('+(THIS_YEAR-v)+'년)'},{label:'거래',get:c=>c.n,num:1},{label:'중위가',get:c=>c.med,num:1,fmt:eok},{label:'전용 평당가',get:c=>c.py,num:1,fmt:v=>v==null?'–':eok(v)},{label:'최근 계약',get:c=>c.last}],old,{limit:50});
      res.replaceChildren(tiles([[st.age+'년 넘은 거래 단지',cnt(old.length)+'곳',where+' · 최근 '+m+'개월 · 2건 이상'],['거래된 단지 전체',cnt(cx.length)+'곳'],known.length?['노후 단지 비율',pct(known.filter(c=>isOld(c.year)).length/known.length),'거래된 단지 '+cnt(known.length)+'곳 기준 · 1건 거래 포함']:null,
          old.length?['가장 오래된 단지',Math.min(...old.map(c=>c.year))+'년',[...old].sort((a,b)=>a.year-b.year)[0].name]:null]),
        panel('거래가 살아 있는 노후 단지',(THIS_YEAR-st.age)+'년 이전 준공 · 최근 '+m+'개월 매매 2건 이상',old.length?tools(copyBtn(t)):null,old.length?t:$('p',{class:'muted',text:!cx.length?'이 조건으로 신고된 아파트 매매가 없어요. 연립 · 단독은 「재개발 노후도」 탭에서 볼 수 있어요.'+ivDongTip(q.dong):st.age>20?'조건에 맞는 단지가 없어요. 노후 기준을 20년으로 낮춰 보세요.':'조건에 맞는 단지가 없어요. 준공 20년이 넘고 최근 '+m+'개월에 2건 이상 거래된 단지가 없다는 뜻이에요.'})),
        $('p',{class:'hint',text:'연한을 채웠다고 재건축이 되는 것은 아니에요. 재건축진단(도시정비법 제12조), 용적률 여유, 대지지분, 주민 동의가 함께 맞아야 해요. 평당가는 전용면적 기준이에요.'}));return;}
    if(st.tab==='dong'){const ds=[...groupBy(cx.filter(c=>c.year),c=>c.dong)].map(([dong,v])=>{const o=v.filter(c=>isOld(c.year));return {dong,all:v.length,old:o.length,share:o.length/v.length,n:o.reduce((s,c)=>s+c.n,0),py:med(o.map(c=>c.py).filter(Boolean))};}).sort((a,b)=>b.share-a.share||b.old-a.old);
      const t=ivTable([{label:'동',get:x=>x.dong},{label:'거래된 단지',get:x=>x.all,num:1},{label:st.age+'년 넘은 단지',get:x=>x.old,num:1},{label:'노후 비율',get:x=>x.share,num:1,fmt:pct},{label:'노후 단지 거래',get:x=>x.n,num:1,fmt:v=>v+'건'},{label:'노후 단지 평당가',get:x=>x.py,num:1,fmt:v=>v==null?'–':eok(v)}],ds,{limit:40});
      res.replaceChildren(panel('동네별 노후 단지 비율','거래된 아파트 단지 가운데 '+st.age+'년 넘은 단지 비율 · 단지 수 기준',ds.length?barlist(ds.slice(0,15).map(x=>[x.dong+' · '+x.old+'/'+x.all,x.share]),pct):$('p',{class:'muted',text:'준공연도가 있는 아파트 매매가 없어요.'+ivDongTip(q.dong)})),
        ds.length?panel('동네별 표',where+' · 최근 '+m+'개월 매매',tools(copyBtn(t)),t):null,
        $('p',{class:'hint',text:'최근 '+m+'개월에 매매가 있었던 단지만 센 비율이라 동네 전체 건물의 노후도와는 달라요. 단지 수가 적은 동은 비율이 크게 흔들려요.'}));return;}
    if(!rd&&!rdBusy&&!rdErr){loadRd();return;}
    if(rdBusy){res.replaceChildren($('div',{class:'card'},$('div',{class:'state',role:'status'},$('i',{class:'spin'}),$('span',{text:where+' 연립 · 다세대와 단독 · 다가구 매매를 불러오는 중이에요'}))));return;}
    if(rdErr){const again=()=>{rdErr=null;draw();};res.replaceChildren($('div',{class:'card state err',role:'alert'},$('span',{text:'! '+errText(rdErr)}),$('button',{type:'button',class:'btn',text:'다시 불러오기',onclick:again}),demoOffer(rdErr,again)));return;}
    const bm=new Map();rd.v.forEach(d=>{const k=d.dong+'|'+d.name+'|'+d.jibun+'|'+d.year;if(!bm.has(k))bm.set(k,{dong:d.dong,year:d.year,kind:'v'});});
    const bs=[...bm.values()].concat(rd.h.map(d=>({dong:d.dong,year:d.year,kind:'h'}))),withY=bs.filter(b=>b.year&&b.dong),noY=bs.length-withY.length;
    /* 땅값 어림: 연립 · 다세대는 거래가 ÷ 대지지분, 단독 · 다가구는 거래가 ÷ 대지면적 */
    const lp=d=>d.share>0?d.price/(d.share/3.3058):null,lpd=groupBy(rd.v.filter(d=>d.share>0),d=>d.dong),hp=d=>d.plot>0?d.price/(d.plot/3.3058):null,hpd=groupBy(rd.h.filter(d=>d.plot>0),d=>d.dong);
    const ds=[...groupBy(withY,b=>b.dong)].map(([dong,v])=>{const o=v.filter(b=>isOld(b.year));return {dong,all:v.length,old:o.length,share:o.length/v.length,nv:v.filter(b=>b.kind==='v').length,nh:v.filter(b=>b.kind==='h').length,lp:med((lpd.get(dong)||[]).map(lp).filter(Boolean)),hp:med((hpd.get(dong)||[]).map(hp).filter(Boolean))};}).sort((a,b)=>b.share-a.share||b.all-a.all);
    const big=ds.filter(x=>x.all>=5),allOld=withY.filter(b=>isOld(b.year)).length,lpAll=med(rd.v.map(lp).filter(Boolean)),hpAll=med(rd.h.map(hp).filter(Boolean)),span=rd.vm===rd.hm?'최근 '+rd.vm+'개월 매매':'연립 · 다세대 최근 '+rd.vm+'개월 · 단독 · 다가구 최근 '+rd.hm+'개월 매매';
    const t=ivTable([{label:'동',get:x=>x.dong},{label:'건물',get:x=>x.all,num:1},{label:st.age+'년 넘음',get:x=>x.old,num:1},{label:'노후 비율',get:x=>x.share,num:1,fmt:pct},{label:'연립',get:x=>x.nv,num:1,fmt:v=>v+'곳'},{label:'단독',get:x=>x.nh,num:1,fmt:v=>v+'건'},
      {label:'지분 평당가',get:x=>x.lp,num:1,fmt:v=>v==null?'–':eok(v)},{label:'대지 평당가',get:x=>x.hp,num:1,fmt:v=>v==null?'–':eok(v)}],ds,{limit:40});
    res.replaceChildren(rd.shrunk?ivCut('자료가 많아 연립 · 다세대 최근 '+rd.vm+'개월 · 단독 · 다가구 최근 '+rd.hm+'개월만 받았어요.'+(q.dong?'':' 동네 하나로 좁히면 12개월 치를 볼 수 있어요.'),rd.v.concat(rd.h),q,redo):null,
      rd.cut?$('p',{class:'hint warn',text:'응답이 잘려 일부 거래가 빠졌을 수 있어요. 동 이름으로 좁혀 보세요.'}):null,
      withY.length?tiles([['거래된 건물',cnt(withY.length)+'곳','연립 · 다세대 '+cnt(withY.filter(b=>b.kind==='v').length)+'곳 · 단독 · 다가구 '+cnt(withY.filter(b=>b.kind==='h').length)+'건'],[st.age+'년 넘은 비율',pct(allOld/withY.length),where+' 전체 · '+cnt(allOld)+'곳'],
        big.length?['노후 비율이 가장 높은 동',pct(big[0].share),big[0].dong+' · '+big[0].old+'/'+big[0].all]:null,lpAll!=null?['대지지분 평당가 중위',eok(lpAll),'연립 · 다세대 매매'+(hpAll!=null?' · 단독 대지 '+eok(hpAll):'')]:hpAll!=null?['단독 대지 평당가 중위',eok(hpAll),'단독 · 다가구 매매']:null]):null,
      panel('동별 노후 건물 비율','연립 · 다세대와 단독 · 다가구 매매의 준공연도 · '+st.age+'년 넘은 건물 비율 · 거래된 건물 5곳 이상인 동',big.length?barlist(big.slice(0,15).map(x=>[x.dong+' · '+x.old+'/'+x.all,x.share]),pct):$('p',{class:'muted',text:withY.length?'거래된 건물이 5곳 이상인 동이 없어요. 아래 표에서 전체를 볼 수 있어요.':'준공연도가 있는 연립 · 다세대, 단독 · 다가구 매매가 없어요.'+ivDongTip(q.dong)})),
      ds.length?panel('동별 표',where+' · '+span+(noY?' · 준공연도가 없는 '+cnt(noY)+'건은 뺐어요':''),tools(copyBtn(t)),t):null,
      $('p',{class:'hint',text:'최근 매매된 건물만 본 추정이에요. 정비구역 지정 때 보는 노후도는 구역 안 모든 건축물을 조사해 계산하고, 연한도 구조와 시 · 도 조례에 따라 달라서 이 비율과 다를 수 있어요. 단독 · 다가구는 지번 일부가 가려져 거래 1건을 건물 1채로 셌어요. 표의 「연립」은 연립 · 다세대 건물 수, 「단독」은 단독 · 다가구 거래 건수예요. 지분 평당가는 연립 · 다세대 거래가 ÷ 대지지분, 대지 평당가는 단독 · 다가구 거래가 ÷ 대지면적이에요(3.3㎡당).'}));}
}
defTool({id:'rebuild',name:'재건축 레이더',icon:'crane',desc:'거래가 살아 있는 오래된 아파트 단지와 동네별 노후도(재건축 · 재개발)를 찾습니다.',src:'국토교통부 실거래 신고 · 도시 및 주거환경정비법',kw:'재건축 재개발 노후도 30년 20년 노후 단지 정비사업 대지지분 빌라 다세대 단독 비율 연립 다가구',render:toolRebuild2});
