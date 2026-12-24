/* ==========================================================================
   등기분석 (+경 · 공매): 기존 등기부 권리분석에 경 · 공매 배당 계산 탭을 더함
   ========================================================================== */
/* 소액임차인 최우선변제 (주택임대차보호법 시행령 제10조 · 제11조, 2023.2.21 시행 기준) [지역, 보증금 상한(만원), 최우선 한도(만원)] */
const AU_SMALL=[['서울','서울특별시',16500,5500],['과밀','수도권 과밀억제권역 · 세종 · 용인 · 화성 · 김포',14500,4800],['광역','광역시 · 안산 · 광주 · 파주 · 이천 · 평택',8500,2800],['기타','그 밖의 지역',7500,2500]];
const AU_KINDS=[['근저당','근저당권 · 저당권'],['가압류','가압류'],['압류','압류(세금 · 공과금)'],['당해세','당해세(이 부동산에 매긴 세금)'],['전세권','전세권'],['담보가등기','담보가등기'],['경매개시','경매개시결정 등기'],['임차인','임차인']];
const auDay=s=>{const d=toDate(s);return d?d.getTime():null;};
/* 순수 계산. 금액 단위는 만원 */
function auCalc(o){
  const rights=o.rights.filter(r=>r.kind&&(r.kind==='임차인'?r.move:r.date)).map((r,i)=>Object.assign({i},r,{amt:+r.amt||0}));
  const warn=[];
  // 말소기준권리: 근저당 · 가압류 · 압류 · 담보가등기 · 경매개시결정 가운데 가장 빠른 것
  const base=rights.filter(r=>['근저당','가압류','압류','담보가등기','경매개시'].includes(r.kind)).sort((a,b)=>auDay(a.date)-auDay(b.date))[0]||null;
  const baseT=base?auDay(base.date):null;
  const small=AU_SMALL.find(x=>x[0]===o.region)||AU_SMALL[0],sLimit=o.smallLimit!=null?o.smallLimit:small[2],sMax=o.smallMax!=null?o.smallMax:small[3];
  const pool0=Math.max(0,(+o.price||0)-(+o.cost||0));let pool=pool0;
  const rows=rights.map(r=>{const x={r,paid:0,note:[]};
    if(r.kind==='임차인'){const mv=auDay(r.move),fx=r.fixed?auDay(r.fixed):null;
      x.oppose=baseT==null||mv<baseT;              // 전입 다음 날 0시에 대항력: 전입일이 말소기준권리 등기일보다 앞서야 함
      x.prio=fx==null?null:Math.max(mv+DAY,fx);     // 우선변제 기준 시점
      x.small=r.amt<=sLimit&&r.claim!==false;       // 소액임차인(배당요구 한 경우)
      x.t=x.prio;x.secured=x.prio!=null&&r.claim!==false;
    }else{x.t=auDay(r.date);x.secured=['근저당','전세권','담보가등기','압류'].includes(r.kind);
      if(r.kind==='전세권'&&!r.claim&&(baseT==null||x.t<baseT)){x.secured=false;x.keep=true;}}   // 배당요구 없는 선순위 전세권: 배당받지 않고 낙찰자가 인수
    return x;});
  // 1) 소액임차인 최우선변제: 배당할 금액의 1/2 한도
  const smalls=rows.filter(x=>x.r.kind==='임차인'&&x.small);
  if(smalls.length){const want=smalls.map(x=>Math.min(x.r.amt,sMax)),sum=want.reduce((a,b)=>a+b,0),cap=pool0/2,k=sum>cap?cap/sum:1;
    smalls.forEach((x,i)=>{const v=Math.min(want[i]*k,pool);x.paid+=v;x.top=v;pool-=v;});
    if(k<1)warn.push('소액임차인 최우선변제 합계가 배당할 금액의 절반을 넘어, 절반 안에서 보증금 비율로 나눴어요.');}
  // 2) 당해세
  rows.filter(x=>x.r.kind==='당해세').forEach(x=>{const v=Math.min(x.r.amt,pool);x.paid+=v;pool-=v;});
  // 3) 날짜순. 가압류(일반채권)를 만나면 그 뒤 권리들과 채권액 비율로 나눈 뒤, 담보권이 뒤 순위 몫을 끌어옴(안분 후 흡수)
  const rest=rows.filter(x=>x.r.kind!=='당해세'&&x.r.kind!=='경매개시'&&(x.secured||x.r.kind==='가압류')).sort((a,b)=>a.t-b.t);
  const need=x=>Math.max(0,x.r.amt-x.paid);
  let i=0;
  while(i<rest.length&&pool>0.0001){const x=rest[i];
    if(x.r.kind!=='가압류'){const v=Math.min(need(x),pool);x.paid+=v;pool-=v;i++;continue;}
    const grp=rest.slice(i),tot=grp.reduce((a,y)=>a+need(y),0);
    if(tot<=pool){grp.forEach(y=>{const v=need(y);y.paid+=v;pool-=v;});i=rest.length;break;}
    const share=grp.map(y=>pool*need(y)/tot);
    if(grp.length>2)warn.push('가압류가 다른 권리보다 앞서 있어 「안분 후 흡수」로 계산했어요. 권리가 여러 개 섞이면 법원 배당표와 다를 수 있어요.');
    for(let a=0;a<grp.length;a++){const y=grp[a];if(y.r.kind==='가압류')continue;      // 담보권 · 확정일자 임차인: 뒤 순위 몫을 뒤에서부터 끌어옴
      let lack=need(y)-share[a];for(let b=grp.length-1;b>a&&lack>0.0001;b--){const take=Math.min(share[b],lack);share[b]-=take;share[a]+=take;lack-=take;}}
    grp.forEach((y,a)=>{y.paid+=share[a];});pool=0;i=rest.length;}
  // 소멸 · 인수
  let takeover=0;
  rows.forEach(x=>{const r=x.r;
    if(r.kind==='임차인'){x.lack=Math.max(0,r.amt-x.paid);
      if(x.oppose){x.fate=x.lack>0?'인수':'소멸';if(x.lack>0){takeover+=x.lack;x.note.push('대항력이 있어 못 받은 보증금 '+eok(x.lack)+'을 낙찰자가 떠안아요');}}
      else{x.fate='소멸';if(x.lack>0)x.note.push('대항력이 없어 못 받은 보증금은 낙찰자에게 청구할 수 없어요');}
      if(r.claim===false&&x.oppose)x.note.push('배당요구를 하지 않은 선순위 임차인: 보증금 전액 인수');
      if(!r.fixed)x.note.push('확정일자가 없어 우선변제를 받지 못해요(소액임차인 최우선변제만 가능)');
    }else if(r.kind==='전세권'){x.lack=Math.max(0,r.amt-x.paid);const senior=baseT==null||x.t<baseT;
      x.fate=senior&&!r.claim?'인수':'소멸';if(x.fate==='인수'){takeover+=r.amt-0;x.paid=0;x.lack=0;x.note.push('말소기준권리보다 앞선 전세권이고 배당요구를 하지 않아 낙찰자가 인수해요');}}
    else{x.lack=Math.max(0,r.amt-x.paid);x.fate='소멸';}
    if(base&&x.r.i===base.i)x.note.unshift('말소기준권리');});
  const skipped=o.rights.length-rights.length;if(skipped>0)warn.push('날짜가 비어 있는 권리 '+skipped+'건은 계산에서 빠졌어요. 접수일(임차인은 전입일)을 넣어 주세요.');
  if(rows.some(x=>x.r.kind==='전세권'&&x.r.claim&&(baseT==null||x.t<baseT)))warn.push('배당요구를 한 선순위 전세권이 건물 전부에 설정된 것이라면 그 전세권이 말소기준권리가 돼요. 그러면 그 뒤에 전입한 임차인은 대항력이 없으니, 임차인 판단을 다시 확인해 주세요.');
  if(rows.some(x=>x.r.kind==='임차인'&&x.small))warn.push('소액임차인 기준은 가장 앞선 담보권을 설정한 날의 시행령 금액을 따라요. 담보권이 2023.2.21 전에 설정됐다면 기준 금액을 그때 값으로 고쳐 주세요.');
  if(rows.some(x=>x.r.kind==='당해세'))warn.push('2023.4.1 뒤 매각 결정분부터는 임차인의 확정일자보다 법정기일이 늦은 당해세가 그 보증금보다 먼저 받지 못해요. 이 계산은 당해세를 먼저 배당했어요.');
  return {rows,base,pool0,left:pool,takeover,warn:[...new Set(warn)],small:[sLimit,sMax]};}

function auPanel({side,main}){
  const S=store.get('auction.s',{price:50000,cost:300,region:'서울',rights:[{id:uid(),kind:'근저당',date:'2021-03-15',amt:24000},{id:uid(),kind:'임차인',move:'2022-05-02',fixed:'2022-05-02',amt:20000,claim:true}]});
  const save=()=>{store.set('auction.s',S);calc();};
  const list=$('div',{class:'stack',style:'gap:10px'});
  function row(r){const isT=r.kind==='임차인';const id=r.id;
    const kind=selectEl('au-k-'+id,AU_KINDS,r.kind);kind.setAttribute('aria-label','권리 종류');kind.addEventListener('change',()=>{r.kind=kind.value;if(r.kind==='임차인'&&!r.move){r.move=r.date||'';r.claim=true;}save();drawList();});
    const date=(k,l)=>{const el=inputEl('au-'+k+'-'+id,'',r[k]||'','date');el.setAttribute('aria-label',l);el.addEventListener('change',()=>{r[k]=el.value;save();});return field(l,el,'au-'+k+'-'+id);};
    const amt=inputEl('au-a-'+id,'만원',r.amt||'','number',{inputmode:'numeric',min:0});amt.addEventListener('input',()=>{r.amt=+amt.value||0;save();});
    return $('div',{class:'au-row'},$('div',{class:'row2'},kind,$('button',{type:'button',class:'btn','aria-label':'이 권리 지우기',text:'지우기',onclick(){S.rights=S.rights.filter(x=>x.id!==id);save();drawList();}})),
      isT?$('div',{class:'stack',style:'gap:10px'},date('move','전입일'),date('fixed','확정일자 (없으면 비워 두세요)')):date('date',r.kind==='당해세'||r.kind==='압류'?'법정기일 · 압류일':'접수일'),
      field(isT?'보증금 (만원)':'채권액 (만원)',amt,'au-a-'+id),
      isT||r.kind==='전세권'?checkRow('배당요구를 함',r.claim!==false&&(isT||!!r.claim),v=>{r.claim=v;save();},'au-c-'+id):null);}
  function drawList(){list.replaceChildren(...S.rights.map(row));}
  const reg=chips('지역',AU_SMALL.map(x=>[x[0],x[0]==='과밀'?'과밀억제권역 등':x[0]==='광역'?'광역시 등':x[0]==='기타'?'그 밖':x[0]]),S.region,v=>{S.region=v;save();});
  side.append($('div',{class:'stack'},numField('au-price','예상 낙찰가',S.price,'만원',v=>{S.price=v;save();}),numField('au-cost','경매 비용(집행비용)',S.cost,'만원',v=>{S.cost=v;save();}),
    field('지역 (소액임차인 기준)',reg.el),$('div',{class:'phead',style:'align-items:center;margin:0'},$('b',{class:'t2',text:'등기부 권리와 임차인'}),$('button',{type:'button',class:'btn',text:'+ 권리 추가',onclick(){S.rights.push({id:uid(),kind:'근저당',date:'',amt:0});save();drawList();}})),
    list,$('p',{class:'hint',text:'등기부 갑구 · 을구의 접수일과 채권최고액, 매각물건명세서의 임차인 전입일 · 확정일자 · 배당요구 여부를 옮겨 적어 주세요. 이 브라우저에만 저장돼요.'})));
  drawList();
  function calc(){const r=auCalc(S);const sm=AU_SMALL.find(x=>x[0]===S.region);
    const kindL=k=>(AU_KINDS.find(x=>x[0]===k)||[,k])[1];
    const rowsT=[...r.rows].sort((a,b)=>(a.t||0)-(b.t||0));
    const tbl=table([{label:'권리',get:x=>kindL(x.r.kind),nw:1},{label:'기준일',get:x=>x.r.kind==='임차인'?(x.prio?ymd(new Date(x.prio)):'확정일자 없음'):x.r.date,nw:1},
      {label:'채권 · 보증금',get:x=>x.r.amt,num:true,fmt:v=>eok(v)},{label:'배당',get:x=>x.paid,num:true,fmt:v=>eok(Math.round(v))},{label:'못 받는 돈',get:x=>x.lack,num:true,fmt:v=>v>0.5?eok(Math.round(v)):'–'},
      {label:'낙찰 뒤',get:x=>x.fate,fmt:(v,x)=>$('span',{class:'tag '+(v==='인수'?'bad':'na'),text:(v==='인수'?'! ':'')+v})},{label:'메모',get:x=>x.note.join(' · ')||'–'}],rowsT,{minW:720});
    const tenants=r.rows.filter(x=>x.r.kind==='임차인');
    const memo=()=>['[경 · 공매 배당 간이 계산]','예상 낙찰가 '+eok(S.price)+' · 경매 비용 '+eok(S.cost)+' · 배당할 금액 '+eok(r.pool0),'말소기준권리: '+(r.base?kindL(r.base.kind)+' '+r.base.date:'없음'),
      ...rowsT.map(x=>'- '+kindL(x.r.kind)+' '+eok(x.r.amt)+' → 배당 '+eok(Math.round(x.paid))+' / '+x.fate+(x.note.length?' ('+x.note.join(', ')+')':'')),'낙찰자가 떠안는 금액 '+eok(Math.round(r.takeover))+' → 실제 부담 '+eok(Math.round(S.price+r.takeover)),'※ 간이 계산이며 법원 배당표와 다를 수 있음'].join('\n');
    main.replaceChildren(
      tiles([['말소기준권리',r.base?kindL(r.base.kind).split(' ')[0]:'없음',r.base?r.base.date:'소멸시킬 기준 등기가 없어요'],['배당할 금액',eok(r.pool0),'낙찰가 − 경매 비용'],['낙찰자가 떠안는 돈',r.takeover>0?eok(Math.round(r.takeover)):'없음',r.takeover>0?'대항력 있는 임차인 · 선순위 전세권':''],['실제 부담',eok(Math.round(S.price+r.takeover)),'낙찰가 + 인수 금액']]),
      panel('배당 예상표','날짜가 빠른 순서 · 소액임차인 최우선변제와 당해세를 먼저 뺀 뒤 순서대로 배당',tools(copyBtn(tbl),$('button',{type:'button',class:'btn',onclick:()=>copyText(memo(),'입찰 메모를 복사했어요')},icon('copy',15),'입찰 메모 복사'),saveBtn('경 · 공매 배당 계산',()=>'낙찰가 '+eok(S.price),memo)),tbl,
        r.left>0.5?$('p',{class:'hint',style:'margin-top:12px',text:'모두 배당하고 '+eok(Math.round(r.left))+'이 남아요. 남는 돈은 소유자(채무자)에게 돌아가요.'}):null),
      tenants.length?panel('임차인 판단','대항력은 전입 다음 날 0시에 생겨요. 전입일이 말소기준권리 등기일보다 앞서야 대항력이 있어요',
        $('div',null,tenants.map(x=>$('div',{style:'padding:10px 0;border-top:1px solid var(--tbl-line)'},$('b',{text:'보증금 '+eok(x.r.amt)+' · 전입 '+x.r.move}),' ',
          $('span',{class:'tag '+(x.oppose?'warn':'na'),text:x.oppose?'! 대항력 있음':'대항력 없음'}),' ',x.small?$('span',{class:'tag ok',text:'소액임차인 · 최우선 '+eok(Math.round(x.top||0))}):null,
          $('div',{class:'t1 muted',text:(x.prio?'우선변제 기준일 '+ymd(new Date(x.prio)):'확정일자 없음')+' · 배당 '+eok(Math.round(x.paid))+(x.lack>0.5?' · 못 받는 돈 '+eok(Math.round(x.lack)):'')})))),
        $('p',{class:'hint',style:'margin-top:12px',text:'소액임차인 기준: 보증금 '+eok(r.small[0])+' 이하, 최우선변제 '+eok(r.small[1])+'까지 ('+sm[1]+'). 경매개시결정 등기 전에 전입 · 점유해야 하고 배당요구 종기까지 배당요구를 해야 해요.'})):null,
      r.warn.length?panel('이 계산에서 주의할 점',null,$('ul',{style:'margin:0;padding-left:1.2em'},r.warn.map(w=>$('li',{class:'t2',text:w})))):null,
      panel('등기부에 안 보이는 위험','입찰 전에 매각물건명세서 · 현황조사서 · 현장에서 확인해요',checklist('auction',[['a','유치권 신고','공사대금 등으로 점유하는 사람이 있는지'],['b','법정지상권','토지와 건물 소유자가 달랐던 적이 있는지'],['c','대지권 미등기 · 토지 별도등기','집합건물은 대지 지분이 함께 넘어오는지'],['d','선순위 임차인의 실제 보증금','신고한 금액과 실제 계약서가 같은지'],['e','체납 관리비','공용 부분 관리비는 낙찰자가 낼 수 있어요'],['f','위반건축물 · 농지취득자격증명','건축물대장 표시와 토지 지목'],['g','점유자와 명도','인도명령 대상인지, 이사 협의가 필요한지']])),
      $('p',{class:'hint warn',text:'간이 계산이에요. 임금채권(최종 3개월분 임금 · 3년분 퇴직금), 조세의 법정기일, 가등기의 종류, 공동저당 · 대위변제 등은 다루지 않아요. 실제 입찰 전에는 매각물건명세서와 법원 배당 실무를 확인하고 전문가와 상의해 주세요.'}));}
  calc();
}
function toolRegistry2(ctx){
  let tab=(ctx.handoff&&ctx.handoff.tab)||store.get('registration.tab','deed');
  const sideBox=$('div'),tabs=segTabs([['deed','등기부 분석'],['auction','경 · 공매 배당 계산']],tab,k=>{tab=k;store.set('registration.tab',k);draw();});
  ctx.side.append(tabs,sideBox);
  function draw(){sideBox.replaceChildren();ctx.main.replaceChildren();(tab==='deed'?toolRegistry:auPanel)({side:sideBox,main:ctx.main,handoff:ctx.handoff});}
  draw();
}
defTool({id:'registration',name:'등기분석 (+경 · 공매)',icon:'stack',core:true,desc:'등기부등본으로 위험 등기와 갑구 · 을구를 요약하고, 경 · 공매는 배당과 인수 금액까지 계산합니다.',src:'내 등기부 + Claude · 민사집행법 · 주택임대차보호법',kw:'등기부 등기분석 권리분석 경매 공매 근저당 압류 말소기준권리 배당 대항력 낙찰 인수 특약 팁 보고서 임차인 조정',render:toolRegistry2});
