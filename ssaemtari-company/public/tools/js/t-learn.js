/* ==========================================================================
   공법 학습 도구 · 도시의 탄생과 부활(도시개발법 · 도시정비법) / 건축부터 건설까지(건축법 · 주택법)
   - 영상 · 음성 없이 눌러 보며 익히는 입문용. 그림은 모두 직접 그린 SVG.
   - 공통 부품: lxShell(목차 · 진도) · lxStepper(단계 그림) · lxCover(가림막 표) · lxCards(뒤집는 카드) · lxQuiz(OX)
   - 접두사: JS lx / CSS .lx- / id lx- / 저장 키 '<도구 id>.'
   ========================================================================== */
const lxSmooth=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const lxNum=(v,d)=>(+v||0).toLocaleString('ko-KR',{maximumFractionDigits:d==null?1:d});

/* ---------- 그림 부품 (색은 CSS 변수만) ---------- */
const LXC={fg:'var(--fg)',mu:'var(--muted)',fa:'var(--faint)',pa:'var(--panel)',so:'var(--soft)',ra:'var(--raised)',li:'var(--line)',l2:'var(--line-2)',ac:'var(--accent)',ok:'var(--c-ok)',wa:'var(--c-warn)',ba:'var(--c-bad)'};
const lxR=(x,y,w,h,fill,o)=>S('rect',Object.assign({x,y,width:w,height:h,fill:fill||'none'},o||{}));
const lxL=(x1,y1,x2,y2,stroke,o)=>S('line',Object.assign({x1,y1,x2,y2,stroke:stroke||LXC.l2,'stroke-width':1.5,'stroke-linecap':'round'},o||{}));
const lxPg=(points,fill,o)=>S('polygon',Object.assign({points,fill:fill||'none'},o||{}));
const lxPa=(d,stroke,o)=>S('path',Object.assign({d,fill:'none',stroke:stroke||LXC.l2,'stroke-width':1.5,'stroke-linecap':'round','stroke-linejoin':'round'},o||{}));
const lxC=(cx,cy,r,fill,o)=>S('circle',Object.assign({cx,cy,r,fill:fill||'none'},o||{}));
/* 글자 색 · 굵기는 CSS 규칙(svg text)이 속성보다 우선하므로 style로 넣는다 */
const lxT=(x,y,t,o)=>{o=Object.assign({},o||{});const st=[];['fill','font-weight','font-size'].forEach(k=>{if(o[k]!=null){st.push(k+':'+o[k]+(k==='font-size'?'px':''));delete o[k];}});
  return S('text',Object.assign({x,y,'text-anchor':'middle'},st.length?{style:st.join(';')}:{},o),t);};
const lxTree=(x,y,r)=>[lxL(x,y,x,y-r*1.6,LXC.fa,{'stroke-width':2}),lxC(x,y-r*2.1,r,LXC.ok,{opacity:.7})];
function lxBldg(x,y,w,h,fill,cols,rows,o){o=o||{};const g=[lxR(x,y,w,h,fill||LXC.pa,{stroke:o.stroke||LXC.l2,'stroke-width':1.5})];
  const gx=w/(cols*2+1),gy=h/(rows*2+1);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)g.push(lxR(x+gx*(c*2+1),y+gy*(r*2+1),gx,gy,o.win||LXC.ra));
  return g;}
const lxHouse=(x,y,w,h,fill)=>[lxR(x,y,w,h,fill||LXC.pa,{stroke:LXC.l2,'stroke-width':1.2}),lxPg(`${x-3},${y} ${x+w/2},${y-h*.55} ${x+w+3},${y}`,LXC.ra,{stroke:LXC.l2,'stroke-width':1.2})];
const lxGround=()=>lxL(12,170,468,170,LXC.l2,{'stroke-width':2});
const LX_FIELDS=[['40,30 170,36 150,95 60,110 36,70','ra'],['180,34 300,28 320,90 250,120 160,100','so'],['310,30 440,40 436,110 330,96','ra'],['44,118 150,104 240,128 220,170 60,172','so'],['250,128 330,104 440,118 436,172 232,172','ra']];
function lxScene(kind){
  const svg=(label,...kids)=>S('svg',{viewBox:'0 0 480 200',width:'100%',role:'img','aria-label':label,class:'lx-svg'},kids);
  const fields=op=>LX_FIELDS.map(([p,c])=>lxPg(p,LXC[c],{stroke:LXC.l2,'stroke-width':1.2,'stroke-dasharray':'5 4',opacity:op||1}));
  const bound=(t)=>[lxR(22,26,436,158,'none',{stroke:LXC.ac,'stroke-width':2,'stroke-dasharray':'8 5',rx:6}),t?lxT(96,19,t,{fill:LXC.ac,'font-weight':650}):null];
  switch(kind){
  case 'field':return svg('위에서 본 그림. 울퉁불퉁한 논밭과 구불구불한 길 둘레에 도시개발구역 경계선을 그었다.',
    fields(),lxPa('M30 100 C120 80,180 140,260 118 S400 90,450 112',LXC.fa,{'stroke-width':3}),
    lxC(96,62,7,LXC.ok,{opacity:.7}),lxC(382,66,7,LXC.ok,{opacity:.7}),lxC(128,146,7,LXC.ok,{opacity:.7}),lxC(420,150,7,LXC.ok,{opacity:.7}),bound('도시개발구역'),
    lxT(240,70,'논 · 밭'),lxT(330,150,'구불구불한 필지'));
  case 'plan':return svg('위에서 본 그림. 옛 필지 위에 반듯한 도로와 새 필지 계획선을 겹쳐 그렸다.',
    fields(.6),[135,240,345].map(x=>lxL(x,28,x,182,LXC.ac,{'stroke-dasharray':'6 5','stroke-width':2})),[72,126].map(y=>lxL(28,y,452,y,LXC.ac,{'stroke-dasharray':'6 5','stroke-width':2})),
    [135,240,345].flatMap(x=>[72,126].map(y=>lxPg(`${x-5},${y+5} ${x+5},${y+5} ${x},${y-6}`,LXC.fg))),bound('실시계획'),
    lxT(186,52,'계획 도로'),lxT(292,156,'새 필지'));
  case 'newtown':{const k=[];const xs=[30,137,244,351],ys=[24,78,132],w=99,h=44;
    ys.forEach((y,r)=>xs.forEach((x,c)=>{const park=r===1&&c===1,che=r===2&&c===3;
      k.push(lxR(x,y,w,h,park?LXC.ok:che?LXC.ac:LXC.ra,{opacity:park?.3:che?.32:1,stroke:che?LXC.ac:LXC.l2,'stroke-width':che?2:1,rx:3}));
      if(park)k.push(lxC(x+14,y+22,8,LXC.ok,{opacity:.8}),lxC(x+85,y+22,8,LXC.ok,{opacity:.8}));
      else if(!che)for(let i=0;i<3;i++)k.push(lxR(x+10+i*29,y+12,20,20,LXC.pa,{stroke:LXC.l2,'stroke-width':1}));}));
    return svg('위에서 본 그림. 반듯한 도로 사이에 네모난 필지와 집, 가운데 공원, 한쪽에 체비지가 생겼다.',k,lxT(186,105,'공원',{fill:LXC.fg}),lxT(400,160,'체비지',{fill:LXC.fg,'font-weight':650}),lxT(79,196,'환지(돌려받은 땅)'));}
  case 'aged':{const k=[lxGround()];[[36,96],[142,84],[256,100],[362,90]].forEach(([x,y],i)=>{k.push(lxBldg(x,y,84,170-y,LXC.ra,4,4,{win:LXC.so}));
      k.push(lxPa(`M${x+18} ${y+4} l6 14 l-5 10 l7 16`,LXC.fa),lxPa(`M${x+62} ${y+30} l-5 12 l6 9`,LXC.fa));});
    k.push(lxTree(131,170,7),lxTree(242,170,7),lxR(22,60,436,124,'none',{stroke:LXC.ac,'stroke-width':2,'stroke-dasharray':'8 5',rx:6}),lxT(78,54,'정비구역',{fill:LXC.ac,'font-weight':650}),lxT(380,54,'세월이 흘러 낡은 건물'));
    return svg('옆에서 본 그림. 금이 간 낡은 저층 아파트가 늘어선 동네에 정비구역 경계선을 그었다.',k);}
  case 'works':{const k=[lxGround()];
    for(let x=24;x<=456;x+=18)k.push(lxL(x,150,x,170,LXC.fa));k.push(lxL(24,150,456,150,LXC.fa,{'stroke-width':2}));
    k.push(lxPg('60,148 60,96 84,104 96,88 118,100 132,92 132,148',LXC.ra,{stroke:LXC.l2,'stroke-width':1.5}),lxPg('138,148 146,136 160,140 172,130 186,148',LXC.so,{stroke:LXC.l2}));
    k.push(lxL(250,148,250,30,LXC.fg,{'stroke-width':3}),lxL(214,40,380,40,LXC.fg,{'stroke-width':3}),lxL(250,30,330,40,LXC.fg),lxL(250,30,222,40,LXC.fg),lxL(352,40,352,84,LXC.fg),lxR(342,84,20,12,LXC.ac));
    for(let i=0;i<4;i++)k.push(lxL(310+i*26,148,310+i*26,104,LXC.ac,{'stroke-width':2}));for(let j=0;j<3;j++)k.push(lxL(310,148-j*22,388,148-j*22,LXC.ac,{'stroke-width':2}));
    k.push(lxT(96,190,'이주 · 철거'),lxT(349,190,'착공'));
    return svg('옆에서 본 그림. 공사 울타리 안에서 헌 건물을 헐고 크레인으로 새 건물 뼈대를 올린다.',k);}
  case 'towers':{const k=[lxGround()];[[52,70,5],[146,36,7],[252,54,6],[356,28,8]].forEach(([x,y,r])=>{k.push(lxBldg(x,y,72,170-y,LXC.pa,3,r),lxR(x,y,72,6,LXC.ac));});
    k.push(lxTree(134,170,7),lxTree(236,170,8),lxTree(340,170,7),lxTree(444,170,7),lxT(240,192,'준공인가 → 이전고시 → 입주'));
    return svg('옆에서 본 그림. 높은 새 아파트 네 동이 들어서고 나무를 심었다.',k);}
  case 'lot':return svg('위에서 본 그림. 대지가 아래쪽 도로에 2미터 이상 닿아 있다.',
    lxR(22,140,436,36,LXC.ra,{rx:3}),lxL(22,158,458,158,LXC.pa,{'stroke-dasharray':'14 10','stroke-width':2}),
    lxR(40,40,100,100,LXC.so,{stroke:LXC.l2,'stroke-dasharray':'5 4'}),lxR(340,40,100,100,LXC.so,{stroke:LXC.l2,'stroke-dasharray':'5 4'}),
    lxR(150,30,180,110,LXC.pa,{stroke:LXC.fg,'stroke-width':2}),lxR(180,50,120,62,LXC.ra,{stroke:LXC.l2,'stroke-dasharray':'5 4'}),
    lxL(170,140,310,140,LXC.ac,{'stroke-width':5}),lxT(240,86,'건축물',{fill:LXC.fg}),lxT(240,24,'대지',{fill:LXC.fg,'font-weight':650}),lxT(240,132,'2m 이상 접함',{fill:LXC.ac,'font-weight':650}),lxT(240,194,'도로 · 너비 4m 이상'));
  case 'setback':return svg('위에서 본 그림. 너비 3미터 도로의 중심선에서 2미터 물러난 선이 건축선이고, 물러난 띠는 대지면적에서 빠진다.',
    lxR(22,92,436,44,LXC.ra,{rx:3}),lxL(22,114,128,114,LXC.fa,{'stroke-dasharray':'10 8','stroke-width':2}),lxL(352,114,458,114,LXC.fa,{'stroke-dasharray':'10 8','stroke-width':2}),
    lxR(70,14,340,78,LXC.pa,{stroke:LXC.fg,'stroke-width':2}),lxR(70,78,340,14,LXC.ac,{opacity:.3}),lxL(70,78,410,78,LXC.ac,{'stroke-width':3}),
    lxR(70,136,340,52,LXC.so,{stroke:LXC.l2,'stroke-dasharray':'5 4'}),lxR(70,136,340,14,LXC.ac,{opacity:.3}),lxL(70,150,410,150,LXC.ac,{'stroke-width':3}),
    lxT(240,38,'대지',{fill:LXC.fg,'font-weight':650}),lxT(240,68,'건축선(중심선에서 2m)',{fill:LXC.ac,'font-weight':650}),lxT(240,119,'도로 너비 3m · 점선이 중심선'),lxT(240,176,'맞은편 대지도 2m 물러남'));
  case 'permit':return svg('건축 설계 도면에 허가 도장이 찍혀 있고, 옆에 작은 신고서가 있다.',
    lxR(70,28,190,148,LXC.pa,{stroke:LXC.l2,'stroke-width':1.5,rx:4}),lxR(92,52,90,70,'none',{stroke:LXC.fa,'stroke-dasharray':'5 4'}),lxPg('86,52 137,24 188,52','none',{stroke:LXC.fa,'stroke-dasharray':'5 4'}),
    [136,148,160].map(y=>lxL(92,y,238,y,LXC.li,{'stroke-width':3})),lxR(176,92,70,34,'none',{stroke:LXC.ac,'stroke-width':3,rx:5,transform:'rotate(-10 211 109)'}),lxT(211,115,'허가',{fill:LXC.ac,'font-weight':700,transform:'rotate(-10 211 109)','font-size':18}),
    lxR(300,70,120,106,LXC.pa,{stroke:LXC.l2,'stroke-width':1.5,rx:4}),[96,112,128,144].map(y=>lxL(316,y,404,y,LXC.li,{'stroke-width':3})),lxT(360,62,'작은 규모는 신고'),lxT(165,194,'건축허가가 원칙'));
  case 'house':{const k=[lxGround()];
    k.push(lxR(60,84,110,86,LXC.so,{stroke:LXC.l2,'stroke-dasharray':'5 4'}));for(let i=0;i<=4;i++)k.push(lxL(52+i*32,170,52+i*32,70,LXC.fa));for(let j=0;j<4;j++)k.push(lxL(52,150-j*24,180,150-j*24,LXC.fa));
    k.push(lxPa('M204 120 h44 m-12 -10 l12 10 l-12 10',LXC.ac,{'stroke-width':3}));
    k.push(lxBldg(280,78,130,92,LXC.pa,3,3),lxPg('274,78 345,44 416,78',LXC.ra,{stroke:LXC.l2,'stroke-width':1.5}),lxR(334,138,22,32,LXC.ra,{stroke:LXC.l2}),lxPa('M388 50 l9 9 l17 -19',LXC.ok,{'stroke-width':4}));
    k.push(lxT(115,192,'공사 중'),lxT(345,192,'사용승인'));
    return svg('옆에서 본 그림. 비계를 두른 공사 중 건물이 완성된 3층 건물로 바뀌고 확인 표시가 붙었다.',k);}
  case 'plan30':{const k=[lxR(22,16,436,160,'none',{stroke:LXC.ac,'stroke-width':2,'stroke-dasharray':'8 5',rx:6})];
    for(let r=0;r<3;r++)for(let c=0;c<10;c++)k.push(lxR(40+c*41,32+r*46,26,26,r===2&&c>5?LXC.ac:LXC.ra,{stroke:LXC.l2,'stroke-width':1,opacity:r===2&&c>5?.45:1,rx:2}));
    k.push(lxL(34,68,446,68,LXC.li,{'stroke-width':5}),lxL(34,114,446,114,LXC.li,{'stroke-width':5}),lxT(240,194,'단독 30호 · 공동 30세대 이상이면 사업계획승인'));
    return svg('위에서 본 그림. 한 단지 안에 집 서른 채가 줄지어 있다.',k);}
  case 'sale':{const k=[lxGround()];
    k.push(lxR(70,96,80,74,LXC.ra,{stroke:LXC.l2}),lxR(70,52,80,44,LXC.so,{stroke:LXC.l2}),lxL(46,52,214,52,LXC.ac,{'stroke-width':3,'stroke-dasharray':'8 5'}),
      lxT(110,138,'택지비',{fill:LXC.fg}),lxT(110,79,'건축비',{fill:LXC.fg}),lxT(130,42,'분양가 상한',{fill:LXC.ac,'font-weight':650}));
    k.push(lxBldg(280,58,64,112,LXC.pa,3,6),lxBldg(356,82,64,88,LXC.pa,3,5),lxTree(436,170,7),lxT(350,192,'입주자 모집 · 전매 제한'));
    return svg('택지비와 건축비를 쌓은 막대 위에 분양가 상한선이 그어져 있고, 옆에 분양하는 아파트가 있다.',k);}
  case 'complex':{const k=[lxGround()];[[40,60,6],[130,40,7],[220,60,6]].forEach(([x,y,r])=>k.push(lxBldg(x,y,70,170-y,LXC.pa,3,r),lxR(x,y,70,6,LXC.ac)));
    k.push(lxHouse(330,134,60,36,LXC.so),lxT(360,124,'복리시설'),lxTree(312,170,7),lxTree(416,170,8),lxT(160,192,'사용검사 → 입주'));
    return svg('옆에서 본 그림. 아파트 세 동과 단지 안 복리시설, 나무가 있다.',k);}
  }
  return svg('그림');
}

/* ---------- 목차 · 진도 틀 ---------- */
/* o: {id, side, main, sections:[[key,이름,한 줄,render(box,ctx)]], steps, quiz, glossary:[[용어,풀이]], laws:[법령명], intro} */
function lxShell(o){
  const K=o.id+'.p';let P=store.get(K,null);if(!P||typeof P!=='object')P={};P.sec=P.sec||{};P.step=+P.step||0;P.quiz=P.quiz||{};
  let cur=store.get(o.id+'.tab',o.sections[0][0]);if(!o.sections.some(s=>s[0]===cur))cur=o.sections[0][0];
  const save=()=>store.set(K,P);
  const bar=$('i',{style:'transform:scaleX(0)'}),lab=$('span',{class:'t1 muted',role:'status'});
  const nav=$('div',{class:'lx-nav',role:'tablist','aria-label':'목차'}),body=$('div',{class:'stack lx-body',role:'tabpanel',id:'lx-panel-'+o.id});
  const total=o.sections.length+o.steps+o.quiz;
  function progress(){const d=o.sections.filter(s=>P.sec[s[0]]).length+Math.min(P.step,o.steps)+Math.min(Object.keys(P.quiz).length,o.quiz);
    bar.style.transform='scaleX('+(d/total)+')';lab.textContent='진도 '+Math.round(d/total*100)+'% · '+d+' / '+total;}
  function drawNav(){nav.replaceChildren(...o.sections.map(([k,l,sub],i)=>$('button',{type:'button',class:'lx-navb',role:'tab',id:'lx-tab-'+o.id+'-'+k,'aria-selected':String(k===cur),'aria-controls':'lx-panel-'+o.id,
    onclick(){go(k,true);}},$('span',{class:'mono lx-no',text:String(i+1)}),$('span',{class:'lx-nl'},$('b',{text:l}),$('span',{text:sub})),$('span',{class:'tag '+(P.sec[k]?'ok':'na'),text:P.sec[k]?'봄':'아직'}))));}
  const ctx={P,save,progress,go,name:o.name||''};
  function draw(){const s=o.sections.find(x=>x[0]===cur);body.setAttribute('aria-labelledby','lx-tab-'+o.id+'-'+cur);body.replaceChildren();s[3](body,ctx);}
  function go(k,scroll){const had=document.activeElement&&nav.contains(document.activeElement);cur=k;store.set(o.id+'.tab',k);P.sec[k]=1;save();drawNav();draw();progress();
    if(had){const b=nav.querySelector('[aria-selected="true"]');if(b)b.focus({preventScroll:true});}
    if(scroll&&innerWidth<1024)setTimeout(()=>o.main.scrollIntoView({behavior:lxSmooth(),block:'start'}),60);}
  /* 용어 사전 */
  const gq=$('input',{class:'inp',id:'lx-gq-'+o.id,type:'search',placeholder:'예) '+o.glossary[0][0],'aria-label':'용어 찾기',autocomplete:'off',oninput(){drawG();}}),gl=$('dl',{class:'lx-dl lx-gl'});
  function drawG(){const q=gq.value.trim().toLowerCase(),hit=o.glossary.filter(([t,d])=>!q||(t+' '+d).toLowerCase().includes(q));
    gl.replaceChildren(...(hit.length?hit.flatMap(([t,d])=>[$('dt',{text:t}),$('dd',{text:d})]):[$('dd',{class:'faint',text:'맞는 용어가 없어요. 다른 말로 찾아보세요.'})]));}
  drawG();
  const gbox=$('details',{class:'kx-fold lx-gfold',open:innerWidth>=1024},$('summary',null,'용어 사전 · '+o.glossary.length+'개'),$('div',{class:'kx-fold-b stack',style:'gap:10px'},gq,gl));
  o.side.append($('div',{class:'stack'},
    $('div',null,$('div',{class:'prog'},bar),$('div',{class:'lx-prow'},lab,$('button',{type:'button',class:'btn btn-text',text:'처음부터 다시',onclick(){P.sec={};P.step=0;P.quiz={};save();store.set(o.id+'.at',0);go(o.sections[0][0],false);toast('진도를 지웠어요');}}))),
    nav,gbox));
  o.main.append(body,$('section',{class:'card panel lx-foot'},
    $('p',{class:'hint',text:'입문 학습용 요약이에요. 조문 번호와 숫자는 개정될 수 있으니 시험과 실무 전에는 국가법령정보센터에서 현행 법령을 확인해 주세요.'}),
    $('p',{class:'t1 muted'},'다루는 법령: '+o.laws.join(' · ')+' · ',$('a',{href:'https://www.law.go.kr',target:'_blank',rel:'noopener',text:'국가법령정보센터(law.go.kr)'}))));
  P.sec[cur]=1;save();drawNav();draw();progress();
}

/* ---------- 단계 그림 ---------- */
/* steps: [{act, short, title, scene, view, story, flow:[], terms:[[용어,풀이]], point}] */
function lxStepper(id,steps,ctx){
  let i=Math.max(0,Math.min(steps.length-1,+store.get(id+'.at',0)||0));
  const box=$('section',{class:'card panel lx-step',tabindex:0,'aria-roledescription':'단계 보기','aria-label':'단계별 흐름. 좌우 화살표 키로 넘길 수 있어요',
    onkeydown(e){if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(e.key==='ArrowRight'){e.preventDefault();move(1);}else if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}}});
  function move(d){const n=Math.max(0,Math.min(steps.length-1,i+d));if(n!==i){i=n;draw();}}
  function draw(){const act=document.activeElement,r=act&&box.contains(act)?(act.dataset.r||'box'):null;
    store.set(id+'.at',i);if(i+1>ctx.P.step){ctx.P.step=i+1;ctx.save();ctx.progress();}
    const s=steps[i];
    box.replaceChildren(
      $('div',{class:'lx-dots',role:'group','aria-label':'단계 고르기'},steps.map((x,j)=>$('button',{type:'button',class:'lx-dot','data-r':'d'+j,'aria-current':j===i?'step':null,'aria-label':(j+1)+'단계 '+x.short,
        onclick(){i=j;draw();}},$('span',{class:'mono',text:String(j+1)}),$('span',{class:'lx-ds',text:x.short})))),
      $('div',{class:'lx-act'},$('span',{class:'tag gold',text:s.act}),$('span',{class:'t1 faint',text:(i+1)+' / '+steps.length+' 단계'})),
      $('h2',{'aria-live':'polite',text:s.title}),
      $('figure',{class:'lx-scene'},lxScene(s.scene),$('figcaption',{class:'t1 faint',text:s.view})),
      $('p',{class:'lx-story',text:s.story}),
      $('div',{class:'lx-two'},
        $('div',null,$('h3',{text:'이 단계의 절차'}),$('ol',{class:'lx-ol'},s.flow.map(f=>$('li',{text:f})))),
        $('div',null,$('h3',{text:'용어 풀이'}),$('dl',{class:'lx-dl'},s.terms.flatMap(([t,d])=>[$('dt',{text:t}),$('dd',{text:d})])))),
      $('p',{class:'hint warn',text:s.point}),
      $('div',{class:'lx-share'},$('span',{class:'t1 muted',text:'손님에게 이 단계를 설명할 때 그대로 보내 보세요.'}),
        $('button',{type:'button',class:'btn','data-r':'copy',onclick(){copyText(lxStepText(ctx.name,steps[i],i,steps.length),(i+1)+'단계 설명을 복사했어요');}},'이 단계 설명 복사')),
      $('div',{class:'lx-pn'},$('button',{type:'button',class:'btn','data-r':'prev',disabled:i===0,onclick(){move(-1);}},'이전 단계'),
        $('button',{type:'button',class:'btn btn-primary','data-r':'next',disabled:i===steps.length-1,onclick(){move(1);}},'다음 단계')));
    if(r){const b=r==='box'?box:box.querySelector('[data-r="'+r+'"]');(b&&!b.disabled?b:box).focus({preventScroll:true});}}
  draw();return box;}

/* ---------- 가림막 표 ---------- */
/* head: [기준, A, B] / rows: [[기준, A, B]] — 가림막을 켜면 A · B 칸이 가려지고 눌러서 확인한다 */
function lxCover(title,sub,head,rows){
  let mask=false;const stat=$('span',{class:'t1 muted',role:'status'}),wrap=$('div',{class:'tbl lx-tbl'});
  const tgl=$('button',{type:'button',class:'btn','aria-pressed':'false',onclick(){mask=!mask;draw();}},'가림막 켜기');
  function count(){const all=wrap.querySelectorAll('.lx-mask').length;stat.textContent=mask?(all?'가려진 칸 '+all+'개 · 눌러서 확인':'모든 칸을 확인했어요'):'';}
  function draw(){tgl.setAttribute('aria-pressed',String(mask));tgl.textContent=mask?'가림막 끄기':'가림막 켜기';
    wrap.replaceChildren($('table',{role:'table'},$('thead',{role:'rowgroup'},$('tr',{role:'row'},head.map(h=>$('th',{scope:'col',role:'columnheader',text:h})))),
      $('tbody',{role:'rowgroup'},rows.map(r=>$('tr',{role:'row'},$('th',{scope:'row',role:'rowheader',text:r[0]}),[1,2].map(c=>{const td=$('td',{role:'cell','data-h':head[c]});
        if(mask){const b=$('button',{type:'button',class:'lx-mask','aria-label':r[0]+' · '+head[c]+' 칸. 눌러서 확인',onclick(){const a=$('span',{class:'lx-open',tabindex:-1,text:r[c]});b.replaceWith(a);a.focus({preventScroll:true});count();}},'눌러서 확인');td.append(b);}
        else td.textContent=r[c];return td;}))))));
    count();}
  draw();
  return panel(title,sub,tools(tgl),stat,wrap);}

/* ---------- 뒤집는 암기 카드 ---------- */
/* cards: [[앞(질문 · 암기말), 뒤(풀이)]] */
function lxCards(title,sub,cards){
  return panel(title,sub,$('div',{class:'lx-cards'},cards.map(([f,b],i)=>{let on=false;
    const tag=$('span',{class:'tag',text:'앞면'}),txt=$('span',{class:'lx-ct',text:f}),tip=$('span',{class:'t1 faint',text:'눌러서 뒤집기'});
    const btn=$('button',{type:'button',class:'lx-card','aria-pressed':'false','aria-label':'암기 카드 '+(i+1)+'. 누르면 뒤집혀요',
      onclick(){on=!on;btn.setAttribute('aria-pressed',String(on));tag.textContent=on?'뒷면':'앞면';tag.className='tag'+(on?' gold':'');txt.textContent=on?b:f;tip.textContent=on?'다시 누르면 앞면':'눌러서 뒤집기';
        btn.classList.remove('lx-flip');void btn.offsetWidth;btn.classList.add('lx-flip');}},tag,txt,tip);
    return btn;})));}

/* ---------- OX 퀴즈 ---------- */
/* items: [{q, a:'O'|'X', why, law}] — 답은 ctx.P.quiz[번호]에 저장 */
function lxQuiz(title,items,ctx){
  let onlyWrong=false;const score=$('b'),left=$('span',{class:'t1 muted'}),list=$('div',{class:'stack',style:'gap:10px'});
  const wrongBtn=$('button',{type:'button',class:'chip','aria-pressed':'false',onclick(){onlyWrong=!onlyWrong;wrongBtn.setAttribute('aria-pressed',String(onlyWrong));drawList();}},'틀린 문제만');
  function head(){const A=ctx.P.quiz,n=Object.keys(A).length,ok=items.filter((it,i)=>A[i]===it.a).length;score.textContent='점수 '+ok+' / '+n;left.textContent=n<items.length?' · 남은 문제 '+(items.length-n)+'개':' · 다 풀었어요';}
  function card(i){const it=items[i],el=$('div',{class:'lx-q'});
    function draw(focus){const A=ctx.P.quiz,my=A[i],done=!!my,ok=my===it.a;
      const res=done?$('div',{class:'lx-res',tabindex:-1},$('p',null,$('span',{class:'tag '+(ok?'ok':'bad'),text:ok?'맞았어요':'틀렸어요'}),' 정답은 '+it.a+(it.a==='O'?'(맞는 말)':'(틀린 말)')+'예요.'),
        $('p',{text:it.why}),$('p',{class:'t1 faint',text:'근거: '+it.law}),$('button',{type:'button',class:'btn btn-text',text:'이 문제 다시 풀기',onclick(){delete ctx.P.quiz[i];ctx.save();ctx.progress();head();draw('q');}})):null;
      el.replaceChildren($('p',{class:'lx-qt'},$('span',{class:'mono lx-no',text:'Q'+(i+1)}),$('span',{text:it.q})),
        $('div',{class:'lx-ox',role:'group','aria-label':'문제 '+(i+1)+' 답 고르기'},['O','X'].map(v=>$('button',{type:'button',class:'btn lx-oxb','aria-pressed':String(my===v),disabled:done,'aria-label':v==='O'?'O · 맞는 말':'X · 틀린 말',
          onclick(){ctx.P.quiz[i]=v;ctx.save();ctx.progress();head();draw('res');}},$('b',{text:v}),$('span',{text:v==='O'?'맞다':'틀리다'})))),res);
      if(focus==='res'&&res)res.focus({preventScroll:true});else if(focus==='q'){const b=el.querySelector('.lx-oxb');if(b)b.focus({preventScroll:true});}}
    draw();return el;}
  function drawList(){const A=ctx.P.quiz,idx=items.map((_,i)=>i).filter(i=>!onlyWrong||(A[i]&&A[i]!==items[i].a));
    list.replaceChildren(...(idx.length?idx.map(card):[$('div',{class:'state',style:'padding:14px 0'},$('span',{text:onlyWrong?'틀린 문제가 없어요. 「틀린 문제만」을 끄면 전체가 보여요.':'문제가 없어요.'}))]));}
  head();drawList();
  return panel(title,'O · X를 누르면 바로 해설과 조문 근거가 나와요',
    tools(wrongBtn,$('button',{type:'button',class:'btn btn-text',text:'전체 다시 풀기',onclick(){ctx.P.quiz={};ctx.save();ctx.progress();head();drawList();toast('퀴즈를 처음으로 돌렸어요');}})),
    $('div',{class:'lx-score',role:'status'},score,left),list);}

/* ---------- 복사 · 실무 도구 연결 ---------- */
const LX_NOTE='※ 입문용 요약이에요. 조문 번호와 숫자는 개정될 수 있으니 현행 법령(law.go.kr)으로 확인해 주세요.';
const lxStepText=(name,s,i,n)=>[(name?'['+name+'] ':'')+(i+1)+' / '+n+'단계 · '+s.title,'',s.story,'','이 단계의 절차',...s.flow.map((f,j)=>(j+1)+'. '+f),'','용어 풀이',...s.terms.map(([t,d])=>'· '+t+': '+d),'','꼭 기억할 점',s.point,'',LX_NOTE].join('\n');
/* 계산기 · 판독기 결과를 글로 복사하는 줄. get(): 복사할 줄 배열 */
const lxCopyRow=(label,get,ok)=>$('div',{class:'lx-copy'},$('button',{type:'button',class:'btn',onclick(){copyText(get().filter(x=>x!=null).concat('',LX_NOTE).join('\n'),ok||'결과를 복사했어요');}},label||'결과 복사'));
/* links: [[도구 id, 그 도구에서 할 일]] — 등록되지 않은 도구는 건너뛴다 */
function lxNext(sub,links){const L=links.map(([id,d])=>{const t=typeof byId==='function'?byId(id):null;return t?$('a',{class:'lx-nx',href:'#'+t.id},$('b',{text:t.name}),$('span',{class:'t1 muted',text:d})):null;}).filter(Boolean);
  return L.length?panel('실무 도구로 이어 가기',sub,$('div',{class:'lx-next'},L)):'';}

/* ---------- 작은 부품 ---------- */
/* 번호 붙은 절차(누르면 설명이 펴짐). items: [[이름, 조문, 설명]] */
function lxTimeline(items){return $('ol',{class:'lx-tl'},items.map(([n,law,d],i)=>$('li',null,$('details',{class:'lx-tld',open:i===0},
  $('summary',null,$('span',{class:'mono lx-no',text:String(i+1)}),$('span',{class:'lx-tn'},$('b',{text:n}),$('span',{class:'t1 faint',text:law}))),$('p',{text:d})))));}
/* 누가 → 효과 → 위반 시 3단 카드 */
function lxTriple(name,one,rows){return $('section',{class:'card lx-tri'},$('h3',{text:name}),$('p',{class:'t2 muted',text:one}),
  $('ol',{class:'lx-tri3'},rows.map(([h,items])=>$('li',null,$('b',{text:h}),$('ul',null,items.map(t=>$('li',{text:t})))))));}
const lxList=items=>$('ul',{class:'lx-ul'},items.map(t=>$('li',{text:t})));
const lxKv=rows=>$('dl',{class:'kv lx-kv'},rows.flatMap(([k,v])=>[$('dt',{text:k}),$('dd',{text:v})]));

/* ==========================================================================
   도구 · 도시의 탄생과 부활 (도시개발법 · 도시 및 주거환경정비법)
   ========================================================================== */
const LX_CITY_STEPS=[
 {act:'제1막 · 도시개발법',short:'구역 지정',title:'빈 땅에 선을 긋다 — 도시개발구역 지정',scene:'field',view:'위에서 본 그림 · 구불구불한 논밭 둘레에 구역 경계(금색 점선)를 그어요',
  story:'논밭뿐인 곳에 새 시가지를 만들기로 했어요. 먼저 어디까지 개발할지 구역을 정하고, 무엇을 어떻게 만들지 개발계획을 세워요. 도화지에 테두리부터 그리는 단계예요.',
  flow:['기초조사, 주민 의견 듣기(공람 · 면적 100만㎡ 이상이면 공청회)','도시계획위원회 심의','도시개발구역 지정 · 개발계획 고시(제3조 · 제4조 · 제9조)'],
  terms:[['도시개발구역','도시개발사업을 하려고 지정 · 고시한 구역이에요(제2조).'],['지정권자','원칙은 시 · 도지사와 대도시 시장이에요. 국가가 직접 할 필요가 있을 때 등은 국토교통부장관이 지정해요(제3조).'],['개발계획','구역의 이름 · 위치 · 면적, 시행 방식, 토지이용계획 같은 큰 그림을 담은 계획이에요(제4조 · 제5조).']],
  point:'환지 방식으로 개발계획을 세우려면 그 지역 토지면적의 3분의 2 이상에 해당하는 토지 소유자와, 토지 소유자 총수의 2분의 1 이상의 동의가 필요해요(제4조 제4항).'},
 {act:'제1막 · 도시개발법',short:'시행자 · 방식',title:'누가, 어떤 방식으로 — 시행자와 실시계획',scene:'plan',view:'위에서 본 그림 · 옛 필지 위에 계획 도로와 새 필지 선을 겹쳐 그려요',
  story:'사업을 맡을 시행자를 정하고 땅을 어떻게 확보할지 골라요. 땅 주인에게 새 땅으로 돌려주는 환지 방식, 보상하고 사들이는 수용 · 사용 방식, 둘을 섞는 혼용 방식이 있어요.',
  flow:['시행자 지정(제11조)','실시계획 작성 · 인가 · 고시(제17조 · 제18조)','환지 방식이면 환지계획 인가, 수용 방식이면 보상 · 수용(제22조 · 제29조)'],
  terms:[['시행자','도시개발사업을 맡아 하는 자예요. 국가 · 지방자치단체, 공공기관, 지방공사, 토지 소유자, 조합 등이 될 수 있어요(제11조).'],['실시계획','공사에 필요한 설계도서 · 자금계획 · 시행 기간을 담은 세부 계획이에요. 지구단위계획이 들어가요(제17조).'],['시행 방식','환지 방식, 수용 또는 사용 방식, 이 둘을 섞는 혼용 방식이 있어요(제21조).']],
  point:'사업 전부를 환지 방식으로 하면 토지 소유자나 그들이 세운 조합을 시행자로 지정해요(제11조 제1항 단서).'},
 {act:'제1막 · 도시개발법',short:'환지처분',title:'새 시가지가 생기다 — 환지처분과 조성토지 공급',scene:'newtown',view:'위에서 본 그림 · 반듯한 도로와 필지, 공원, 체비지(금색)가 생겼어요',
  story:'도로와 공원이 깔리고 반듯한 필지가 생겼어요. 환지 방식이면 환지처분으로 새 땅의 주인이 정해지고, 수용 방식이면 조성한 땅을 공급해요. 내 땅은 좁아졌지만 쓸모 있는 땅이 되어 돌아와요.',
  flow:['공사 완료 → 준공검사 · 공사 완료 공고(제50조 · 제51조)','환지처분 공고(제40조) 또는 조성토지 공급(제26조)','환지 등기 · 청산금 정리(제43조 · 제46조)'],
  terms:[['환지처분','환지계획대로 종전 토지를 새 토지로 바꾸는 마지막 처분이에요. 공고된 날의 다음 날부터 환지를 종전 토지로 봐요(제42조 제1항).'],['체비지','사업비에 충당하려고 환지로 정하지 않고 떼어 둔 땅이에요. 시행자가 팔아서 공사비로 써요(제34조).'],['청산금','받은 땅이 원래 몫보다 많거나 적을 때 돈으로 정산하는 금액이에요. 5년간 행사하지 않으면 시효로 없어져요(제47조).']],
  point:'환지예정지 단계에서는 사용 · 수익만 할 수 있어요. 환지는 환지처분이 공고된 날의 다음 날부터 종전 토지로 봐요(제36조 · 제42조).'},
 {act:'제2막 · 도시정비법',short:'정비구역',title:'세월이 흘러 낡은 동네 — 기본계획과 정비구역',scene:'aged',view:'옆에서 본 그림 · 금이 간 낡은 건물이 늘어선 동네에 정비구역 경계를 그어요',
  story:'새 시가지도 수십 년이 지나면 낡아요. 이제는 빈 땅이 아니라 사람이 사는 동네를 고쳐야 해서, 도시 및 주거환경정비법이 나서요. 헌 옷을 고쳐 입을지 새로 지을지 정하는 단계예요.',
  flow:['정비기본계획 수립(10년 단위, 5년마다 타당성 검토 · 제4조)','정비계획 입안 · 정비구역 지정(제8조 · 제16조)','추진위원회 승인(제31조) → 조합설립인가(제35조)'],
  terms:[['노후 · 불량건축물','준공 후 20년 이상 30년 이하 범위에서 조례로 정한 기간이 지난 건축물 등을 말해요(제2조 제3호, 시행령 제2조).'],['토지등소유자','재개발 · 주거환경개선은 토지 또는 건축물의 소유자와 지상권자, 재건축은 건축물과 그 부속토지의 소유자예요(제2조 제9호).'],['추진위원회','조합을 만들기 위한 준비 조직이에요. 위원장 포함 5명 이상의 위원과 토지등소유자 과반수의 동의로 시장 · 군수 등의 승인을 받아요(제31조).']],
  point:'재건축은 건물 상태를 살피는 재건축진단을 거쳐요(제12조). 예전 이름은 안전진단이고 실시 시기가 최근 바뀌었으니 현행 조문을 확인해 주세요.'},
 {act:'제2막 · 도시정비법',short:'관리처분',title:'새 집의 몫을 정하다 — 사업시행계획과 관리처분계획',scene:'works',view:'옆에서 본 그림 · 울타리 안에서 헌 건물을 헐고 새 건물 뼈대를 올려요',
  story:'무엇을 지을지 확정하는 사업시행계획인가를 받고 조합원이 분양을 신청해요. 그다음 누가 어떤 집을 얼마에 받고 얼마를 더 낼지 정하는 관리처분계획을 인가받으면 이주와 철거가 시작돼요.',
  flow:['사업시행계획인가(제50조)','분양신청(통지한 날부터 30일 이상 60일 이내 · 제72조)','관리처분계획인가(제74조 · 제78조)','이주 · 철거(제81조)'],
  terms:[['관리처분계획','종전 자산을 평가하고 새 대지 · 건축물을 누구에게 어떻게 나눌지 정하는 계획이에요(제74조).'],['비례율','(총수입 − 총사업비) ÷ 종전자산 총평가액. 법에 나오는 말은 아니고 실무에서 쓰는 사업성 지표예요.'],['권리가액','종전자산 평가액 × 비례율. 조합원 분양가에서 권리가액을 뺀 것이 분담금이에요.']],
  point:'관리처분계획인가가 고시되면 이전고시가 있는 날까지 종전 토지 · 건축물을 사용 · 수익할 수 없어요(제81조 제1항).'},
 {act:'제2막 · 도시정비법',short:'이전고시',title:'새 아파트에 입주하다 — 준공인가 · 이전고시 · 청산',scene:'towers',view:'옆에서 본 그림 · 높은 새 아파트가 들어섰어요',
  story:'공사가 끝나면 준공인가를 받고, 분양받을 사람에게 소유권을 넘기는 이전고시를 해요. 마지막으로 종전 자산과 새 자산의 차액을 청산금으로 정리하면 긴 여정이 끝나요.',
  flow:['착공 · 일반분양','준공인가(제83조)','이전고시(제86조) → 등기(제88조)','청산금 징수 · 지급(제89조)'],
  terms:[['준공인가','공사가 사업시행계획대로 끝났는지 시장 · 군수 등이 확인하는 절차예요(제83조).'],['이전고시','분양받을 사람에게 대지 · 건축물의 소유권을 넘기는 고시예요. 고시가 있은 날의 다음 날 소유권을 취득해요(제86조 제2항).'],['청산금','종전 자산 가격과 분양받은 자산 가격의 차액이에요. 이전고시일의 다음 날부터 5년간 행사하지 않으면 없어져요(제89조 · 제90조).']],
  point:'소유권이 바뀌는 때는 두 법 모두 「다음 날」이에요. 환지처분 공고일의 다음 날, 이전고시일의 다음 날.'}
];
const LX_CITY_GLOSS=[
 ['도시개발구역','도시개발사업을 하려고 지정 · 고시한 구역(도시개발법 제2조).'],['지정권자','도시개발구역을 지정하는 자. 시 · 도지사, 대도시 시장, 일정한 경우 국토교통부장관(제3조).'],
 ['시행자','도시개발사업을 맡아 하는 자(제11조).'],['실시계획','설계도서 · 자금계획 · 시행 기간 등을 담은 세부 계획. 지구단위계획 포함(제17조).'],
 ['환지','개발 뒤 종전 토지 대신 돌려받는 새 토지.'],['환지계획','누구에게 어느 땅을 환지로 줄지, 체비지 · 보류지는 어디인지 정한 계획(제28조).'],
 ['환지예정지','환지처분 전에 미리 지정해 주는 땅. 종전 토지와 같은 내용으로 사용 · 수익할 수 있고, 종전 토지는 쓸 수 없어요(제35조 · 제36조).'],
 ['환지처분','환지계획대로 권리를 확정하는 처분. 공고일의 다음 날부터 환지를 종전 토지로 봐요(제40조 · 제42조).'],
 ['보류지','환지로 정하지 않고 남겨 두는 땅. 공공시설 용지나 체비지로 쓰여요(제34조).'],['체비지','보류지 가운데 사업비에 충당하려고 파는 땅(제34조).'],
 ['감보율(토지부담률)','개발 뒤 돌려받는 땅이 줄어드는 비율. 줄어든 만큼이 도로 · 공원 · 체비지가 돼요.'],['입체환지','토지 대신 건축물의 일부와 그 토지의 공유지분을 주는 환지(제32조).'],
 ['토지상환채권','토지 매수 대금의 일부를 조성된 토지 · 건축물로 갚기로 하고 발행하는 채권(제23조).'],['원형지','조성하지 않은 상태로 공급하는 토지. 구역 전체 면적의 3분의 1 이내로만 공급해요(제25조의2).'],
 ['정비구역','정비사업을 계획적으로 하려고 지정 · 고시한 구역(도시정비법 제2조 제1호).'],['정비기반시설','도로 · 상하수도 · 공원 · 공용주차장 · 공동구 등(제2조 제4호).'],
 ['노후 · 불량건축물','준공 후 20~30년 범위에서 조례로 정한 기간이 지난 건축물 등(제2조 제3호).'],['토지등소유자','재개발은 토지 · 건축물 소유자와 지상권자, 재건축은 건축물과 부속토지의 소유자(제2조 제9호).'],
 ['추진위원회','조합 설립을 준비하는 조직. 위원장 포함 5명 이상, 토지등소유자 과반수 동의(제31조).'],['재건축진단','재건축을 해도 되는지 건물 상태를 살피는 진단. 예전 이름은 안전진단(제12조).'],
 ['사업시행계획','무엇을 어떻게 지을지 확정하는 계획. 시장 · 군수 등의 인가를 받아요(제50조 · 제52조).'],['관리처분계획','종전 자산 평가와 새 자산의 배분 · 분담금을 정하는 계획(제74조).'],
 ['비례율','(총수입 − 총사업비) ÷ 종전자산 총평가액. 실무 지표.'],['권리가액','종전자산 평가액 × 비례율.'],['분담금','조합원 분양가 − 권리가액. 0보다 작으면 돌려받아요.'],
 ['매도청구','재건축에서 조합 설립에 동의하지 않은 사람의 땅 · 건물을 사업시행자가 팔라고 청구하는 것(제64조).'],['이전고시','분양받을 사람에게 소유권을 넘기는 고시. 다음 날 소유권 취득(제86조).']
];
const LX_UDEV_MODE={
 hwanji:{name:'환지 방식',one:'땅 주인에게 돈 대신 새 땅으로 돌려줘요. 땅은 줄지만 반듯해지고 값이 올라요.',when:'땅값이 비싼 곳, 필지 정리와 구획 변경이 필요한 곳에 어울려요(시행령 제43조).',
  steps:[['구역 지정 · 개발계획','제3조 · 제4조','환지 방식이면 개발계획 수립 때 토지면적 3분의 2 이상 소유자 + 소유자 총수 2분의 1 이상의 동의가 필요해요.'],['시행자 지정 · 조합 설립','제11조 · 제13조','조합은 토지 소유자 7명 이상이 정관을 만들어 인가를 받아요. 인가 신청에는 토지면적 3분의 2 이상 소유자 + 소유자 총수 2분의 1 이상의 동의가 필요해요.'],
   ['실시계획 인가','제17조','지정권자의 인가를 받아요. 지구단위계획이 포함돼요.'],['환지계획 작성 · 인가','제28조 · 제29조','환지 설계, 필지별 환지 명세, 청산 대상 토지, 체비지 · 보류지 명세를 정해요.'],
   ['환지예정지 지정','제35조 · 제36조','지정 효력이 생긴 날부터 환지처분 공고일까지 환지예정지를 사용 · 수익하고, 종전 토지는 쓸 수 없어요.'],['공사 → 준공검사','제50조 · 제51조','공사를 마치면 준공검사를 받고 공사 완료를 공고해요.'],
   ['환지처분 공고','제40조 · 제42조','공고일의 다음 날부터 환지를 종전 토지로 봐요. 체비지는 시행자가, 보류지는 환지계획에서 정한 자가 그날 소유권을 취득해요.'],['환지 등기 · 청산','제43조 · 제46조 · 제47조','청산금은 환지처분 때 결정되고 공고일의 다음 날 확정돼요. 시효는 5년이에요.']]},
 suyong:{name:'수용 · 사용 방식',one:'시행자가 보상하고 땅을 사들여 조성한 뒤, 만든 땅을 공급해요.',when:'계획적이고 체계적인 도시개발 등 집단적인 택지 조성과 공급이 필요한 곳에 어울려요(시행령 제43조).',
  steps:[['구역 지정 · 개발계획','제3조 · 제4조','어디를 어떻게 개발할지 정해요.'],['시행자 지정','제11조','공공이든 민간이든 시행자가 될 수 있어요.'],['실시계획 인가','제17조','인가 · 고시가 되면 본격적으로 땅을 확보해요.'],
   ['보상 협의 → 수용','제22조','협의가 안 되면 수용할 수 있어요. 민간 시행자는 사업 대상 토지면적의 3분의 2 이상을 소유하고 토지 소유자 총수의 2분의 1 이상의 동의를 받아야 해요.'],
   ['토지상환채권 · 선수금(선택)','제23조 · 제25조','땅 주인이 원하면 대금 일부를 조성된 땅 · 건물로 갚는 토지상환채권을 발행할 수 있어요.'],['조성 공사 · 원형지 공급(선택)','제25조의2','원형지는 구역 전체 토지면적의 3분의 1 이내로만 공급할 수 있어요.'],
   ['조성토지 공급','제26조','공급계획을 세워 공급해요. 경쟁입찰이 원칙이고, 경우에 따라 추첨이나 수의계약으로 해요(시행령 제57조).'],['준공검사 · 공사 완료 공고','제50조 · 제51조','공사를 마치면 준공검사를 받아요.']]},
 mix:{name:'혼용 방식',one:'구역 안에서 환지 방식과 수용 · 사용 방식을 함께 써요.',when:'구역 일부는 환지로, 일부는 수용으로 하는 것이 맞을 때 써요(제21조).',
  steps:[['구역 지정 · 개발계획','제3조 · 제4조','어느 부분에 어떤 방식을 쓸지 개발계획에 담아요.'],['방식 나누기','시행령 제43조','지구를 나누어 방식별로 따로 하는 분할 혼용과, 나누지 않고 섞어 하는 미분할 혼용이 있어요.'],
   ['시행자 지정 · 실시계획 인가','제11조 · 제17조','이후 절차는 각 부분에 적용한 방식의 절차를 따라요.'],['환지 부분','제28조~제42조','환지계획 → 환지예정지 → 환지처분 순서로 가요.'],['수용 부분','제22조~제26조','보상 → 조성 → 조성토지 공급 순서로 가요.']]}
};
function lxHwanji(id){
  const st=Object.assign({a:1000,r:40,c:35,k:3},store.get(id+'.hw',{}));const out=$('div',{class:'stack'});
  const set=(k,v)=>{st[k]=v;store.set(id+'.hw',st);calc();};
  let txt=[];
  function calc(){const a=Math.max(0,+st.a||0),r=Math.min(100,Math.max(0,+st.r||0))/100,c=Math.min(100,Math.max(0,+st.c||0))/100,k=Math.max(0,+st.k||0);
    const back=a*(1-r),hold=a*r,che=hold*c,pub=hold-che,ratio=(1-r)*k,be=r<1?1/(1-r):null;
    txt=['[환지 계산]','종전 토지 '+lxNum(a)+'㎡ · 감보율 '+lxNum(r*100)+'% · 보류지 중 체비지 '+lxNum(c*100)+'% · 조성 뒤 ㎡당 가치 '+lxNum(k,2)+'배','· 돌려받는 환지: '+lxNum(back)+'㎡ (종전 면적의 '+lxNum((1-r)*100)+'%)','· 공공시설 용지: '+lxNum(pub)+'㎡','· 체비지: '+lxNum(che)+'㎡',
      a?'· 내 땅의 전체 가치: 개발 전의 '+lxNum(ratio*100,0)+'%':null,be?'· 본전이 되는 ㎡당 가치 상승: '+lxNum(be,2)+'배':null,'이해를 돕는 단순 계산이에요. 실제 환지는 위치 · 지목 · 이용 상황을 종합해 정해요.'];
    const seg=(cls,v,l)=>v>0?$('i',{class:cls,style:'width:'+(v/a*100)+'%',title:l}):null;
    out.replaceChildren(
      tiles([['돌려받는 환지',lxNum(back)+'㎡','종전 면적의 '+lxNum((1-r)*100)+'%'],['공공시설 용지',lxNum(pub)+'㎡','도로 · 공원 · 학교 등'],['체비지',lxNum(che)+'㎡','팔아서 공사비로 써요'],['내 땅의 전체 가치',a?lxNum(ratio*100,0)+'%':'–','개발 전을 100%로 볼 때']]),
      a?$('div',null,$('div',{class:'lx-bar',role:'img','aria-label':'종전 토지 '+lxNum(a)+'㎡의 배분. 환지 '+lxNum(back)+'㎡, 공공시설 용지 '+lxNum(pub)+'㎡, 체비지 '+lxNum(che)+'㎡'},seg('lx-b1',back,'환지'),seg('lx-b2',pub,'공공시설 용지'),seg('lx-b3',che,'체비지')),
        $('div',{class:'lx-leg'},$('span',null,$('i',{class:'lx-b1'}),'환지 '+lxNum(back)+'㎡'),$('span',null,$('i',{class:'lx-b2'}),'공공시설 용지 '+lxNum(pub)+'㎡'),$('span',null,$('i',{class:'lx-b3'}),'체비지 '+lxNum(che)+'㎡'))):null,
      $('p',{class:'t2 muted',text:'면적은 '+lxNum((1-r)*100)+'%로 줄지만 ㎡당 가치가 '+lxNum(k,2)+'배가 되면 전체 가치는 '+lxNum(ratio,2)+'배예요.'+(be?' 본전이 되려면 ㎡당 가치가 '+lxNum(be,2)+'배 이상 올라야 해요.':'')}),
      r>.5?$('p',{class:'hint warn',text:'평균 토지부담률은 원칙적으로 50%를 넘을 수 없어요. 지정권자가 인정하면 60%까지, 토지 소유자 총수의 3분의 2 이상이 동의하면 60%를 넘겨 정할 수 있어요(도시개발법 시행규칙 제27조).'}):null);}
  const box=panel('환지 계산기','내 땅은 줄었는데 왜 손해가 아닐까요? 값을 바꿔 가며 확인해 보세요',
    $('div',{class:'lx-form'},numField('lx-hw-a','종전 토지 면적',st.a,'㎡',v=>set('a',v)),numField('lx-hw-r','감보율(토지부담률)',st.r,'%',v=>set('r',v)),
      numField('lx-hw-c','보류지 중 체비지 비중',st.c,'%',v=>set('c',v)),numField('lx-hw-k','조성 뒤 ㎡당 가치',st.k,'배',v=>set('k',v))),out,lxCopyRow('계산 결과 복사',()=>txt,'환지 계산 결과를 복사했어요'),
    $('p',{class:'hint',text:'이해를 돕는 단순 계산이에요. 실제 환지는 위치 · 지목 · 이용 상황 등을 종합해 정하고(제28조), 과부족은 청산금으로 정리해요.'}));
  calc();return box;}
function lxBundam(id){
  const st=Object.assign({own:60000,rate:105,price:85000,inc:5200,cost:4150,tot:1000},store.get(id+'.bd',{}));const out=$('div',{class:'stack'}),out2=$('div');
  const set=(k,v)=>{st[k]=v;store.set(id+'.bd',st);calc();};
  let txt=[];
  function calc(){const own=+st.own||0,rate=(+st.rate||0)/100,price=+st.price||0,right=own*rate,pay=price-right;
    txt=['[권리가액 · 분담금 계산]','종전자산 평가액 '+eok(own)+' · 비례율 '+lxNum(rate*100,1)+'% · 조합원 분양가 '+eok(price),'· 권리가액: '+eok(right)+' (종전자산 평가액 × 비례율)','· '+(pay>=0?'더 낼 분담금: ':'돌려받는 돈: ')+eok(Math.abs(pay)),'· 비례율이 1%p 오르면 권리가액이 '+eok(own*.01)+' 늘어요.','비례율과 평가액은 관리처분계획에서 확정돼요. 조합 자료의 숫자로 다시 확인해 주세요.'];
    out.replaceChildren(tiles([['권리가액',eok(right),'종전자산 평가액 × 비례율'],['조합원 분양가',eok(price),'신청한 새 집 값'],[pay>=0?'더 낼 분담금':'돌려받는 돈',eok(Math.abs(pay)),pay>=0?'분양가 − 권리가액':'권리가액 − 분양가']]),
      $('p',{class:'t2 muted',text:'비례율이 1%p 오르면 권리가액이 '+eok(own*.01)+' 늘고, 분담금은 그만큼 줄어요.'}));
    const tot=+st.tot||0,pr=tot?(st.inc-st.cost)/tot*100:null;
    out2.replaceChildren($('p',{class:'t2',text:pr==null?'종전자산 총평가액을 넣어 주세요.':'비례율 = ('+lxNum(st.inc,0)+'억 − '+lxNum(st.cost,0)+'억) ÷ '+lxNum(tot,0)+'억 = '+lxNum(pr,1)+'%'}),
      pr!=null?$('button',{type:'button',class:'btn',style:'margin-top:8px',text:'이 비례율로 계산하기',onclick(){const v=Math.round(pr*10)/10;const el=document.getElementById('lx-bd-rate');if(el)el.value=v;set('rate',v);toast('비례율 '+lxNum(v,1)+'%를 넣었어요');}}):null);}
  const box=panel('권리가액 · 분담금 계산기','헌 집을 내고 새 집을 받을 때 얼마를 더 내는지 계산해요',
    $('div',{class:'lx-form'},numField('lx-bd-own','내 종전자산 평가액',st.own,'만원',v=>set('own',v)),numField('lx-bd-rate','비례율',st.rate,'%',v=>set('rate',v)),numField('lx-bd-price','조합원 분양가',st.price,'만원',v=>set('price',v))),out,lxCopyRow('계산 결과 복사',()=>txt,'분담금 계산 결과를 복사했어요'),
    fold('비례율은 어떻게 나오나요?',$('div',{class:'lx-form',style:'margin-bottom:10px'},numField('lx-bd-inc','총수입(분양 수입 등)',st.inc,'억원',v=>set('inc',v)),numField('lx-bd-cost','총사업비',st.cost,'억원',v=>set('cost',v)),numField('lx-bd-tot','종전자산 총평가액',st.tot,'억원',v=>set('tot',v))),out2),
    $('p',{class:'hint',text:'비례율 · 권리가액은 법 조문의 용어가 아니라 관리처분계획(제74조)을 설명할 때 쓰는 실무 용어예요. 종전자산은 사업시행계획인가 고시일을 기준으로 평가해요.'}));
  calc();return box;}
const LX_RENEW={
 imp:{name:'주거환경개선사업',one:'기반시설이 극히 열악한 저소득 주민 밀집 지역을 공공이 나서서 고치는 사업이에요.',rows:[['어떤 곳','도시저소득 주민이 모여 살고 정비기반시설이 극히 열악하며 노후 · 불량건축물이 지나치게 밀집한 지역, 또는 단독 · 다세대주택 밀집 지역을 보전 · 정비 · 개량(제2조 제2호 가목)'],['누가 하나','시장 · 군수 등이 직접 하거나 토지주택공사 등을 시행자로 지정(제24조)'],['어떻게','스스로 고치기, 수용해서 주택을 지어 공급, 환지, 관리처분 방식 가운데 하나 또는 섞어서(제23조 제1항)'],['조합','조합을 만들지 않아요']]},
 dev:{name:'재개발사업',one:'도로 같은 기반시설부터 열악한 낡은 동네를 통째로 바꾸는 사업이에요.',rows:[['어떤 곳','정비기반시설이 열악하고 노후 · 불량건축물이 밀집한 지역, 또는 상업 · 공업지역 등에서 도시 기능 회복이 필요한 지역(제2조 제2호 나목)'],['누가 하나','조합이 하거나, 조합원 과반수의 동의로 시장 · 군수 등 · 토지주택공사 등 · 건설업자 등과 함께. 토지등소유자가 20명 미만이면 토지등소유자가 직접 할 수도 있어요(제25조 제1항)'],['조합 설립 동의','토지등소유자의 4분의 3 이상 + 토지면적의 2분의 1 이상의 토지 소유자(제35조 제2항)'],['조합원','토지등소유자 전원(동의하지 않아도 조합원 · 제39조)'],['반대하는 사람의 땅','수용할 수 있어요(제63조)'],['어떻게','관리처분계획에 따라 건축물을 지어 공급하거나 환지로 공급(제23조 제2항)']]},
 re:{name:'재건축사업',one:'기반시설은 괜찮은데 아파트가 낡아서 다시 짓는 사업이에요.',rows:[['어떤 곳','정비기반시설은 양호하나 노후 · 불량건축물에 해당하는 공동주택이 밀집한 지역(제2조 제2호 다목)'],['누가 하나','조합이 하거나, 조합원 과반수의 동의로 시장 · 군수 등 · 토지주택공사 등 · 건설업자 · 등록사업자와 함께(제25조 제2항)'],['조합 설립 동의','각 동별 구분소유자의 과반수(복리시설은 3분의 1 이상) + 주택단지 전체 구분소유자의 70% 이상 + 토지면적의 70% 이상(제35조 제3항). 2025년 개정으로 4분의 3에서 낮아졌어요. 현행 조문을 확인해 주세요'],['조합원','조합 설립에 동의한 토지등소유자만(제39조 제1항)'],['반대하는 사람의 땅','매도청구(제64조)'],['어떻게','관리처분계획에 따라 주택 · 부대복리시설 · 오피스텔을 지어 공급(제23조 제3항)']]}
};
const LX_RENEW_TL=[['기본계획 수립','제4조','특별시장 · 광역시장 · 시장 등이 10년 단위로 세우고 5년마다 타당성을 검토해요.'],['정비계획 · 정비구역 지정','제8조 · 제16조','어디를 어떻게 정비할지 정하고 구역을 지정 · 고시해요.'],
 ['추진위원회 승인','제31조','위원장을 포함한 5명 이상의 추진위원과 토지등소유자 과반수의 동의를 받아 시장 · 군수 등의 승인을 받아요.'],['조합설립인가','제35조 · 제38조','재개발은 토지등소유자 4분의 3 + 토지면적 2분의 1, 재건축은 동별 과반수 + 전체 70% + 면적 70%(2025년 개정, 현행 조문 확인). 인가일부터 30일 이내에 등기하면 조합이 성립해요.'],
 ['사업시행계획인가','제50조','무엇을 어떻게 지을지 확정해요. 시장 · 군수 등은 계획서를 받은 날부터 60일 이내에 인가 여부를 알려요.'],['분양신청','제72조','분양신청 기간은 통지한 날부터 30일 이상 60일 이내이고, 20일 범위에서 한 차례 연장할 수 있어요.'],
 ['관리처분계획인가','제74조 · 제78조','종전 자산(사업시행계획인가 고시일 기준 가격)과 새 자산의 배분, 분담금을 정해요.'],['이주 · 철거 · 착공','제81조','관리처분계획인가 고시 뒤에는 종전 토지 · 건축물을 사용 · 수익할 수 없고, 철거도 이때부터 해요.'],
 ['준공인가','제83조','공사가 끝나면 시장 · 군수 등의 준공인가를 받아요.'],['이전고시','제86조','분양받을 사람에게 소유권을 넘기는 고시예요. 고시가 있은 날의 다음 날 소유권을 취득해요.'],['청산','제89조 · 제90조','종전 자산과 분양받은 자산의 차액을 청산금으로 정리해요. 이전고시일의 다음 날부터 5년이 시효예요.']];
const LX_CITY_CMP=[['한 줄 성격','새 시가지를 만드는 법','낡은 시가지를 고치는 법'],['구역 이름','도시개발구역(제3조)','정비구역(제8조 · 제16조)'],
 ['조합을 만들려면','토지 소유자 7명 이상이 정관을 작성(제13조)','추진위원회: 위원장 포함 5명 이상 + 토지등소유자 과반수 동의(제31조)'],
 ['조합 설립 동의','토지면적 3분의 2 이상 소유자 + 소유자 총수 2분의 1 이상(제13조)','재개발: 토지등소유자 4분의 3 + 토지면적 2분의 1 / 재건축: 동별 과반수 + 전체 70% + 면적 70%(제35조, 2025년 개정이라 현행 조문 확인)'],
 ['조합원','구역 안 토지 소유자(제14조)','토지등소유자. 재건축은 동의한 사람만(제39조)'],['대의원회','의결권을 가진 조합원이 50명 이상이면 둘 수 있다(시행령 제36조)','조합원이 100명 이상이면 두어야 한다(제46조)'],
 ['권리를 나누는 계획','환지계획(제28조)','관리처분계획(제74조)'],['종전 재산을 못 쓰는 기간','환지예정지 지정 효력 발생일 ~ 환지처분 공고일(제36조)','관리처분계획인가 고시 ~ 이전고시(제81조)'],
 ['새 재산의 소유권','환지처분 공고일의 다음 날(제42조)','이전고시일의 다음 날(제86조)'],['청산금 시효','5년(제47조)','이전고시일의 다음 날부터 5년(제90조)'],
 ['반대자의 땅을 얻는 방법','수용 · 사용. 민간 시행자는 면적 3분의 2 소유 + 총수 2분의 1 동의(제22조)','재개발은 수용(제63조), 재건축은 매도청구(제64조)'],['팔아서 사업비로 쓰는 것','체비지(제34조)','일반분양분(조합원에게 주고 남은 주택 등 · 제79조)']];
const LX_CITY_CARDS=[['새 재산의 주인이 되는 날은?','둘 다 「다음 날」. 환지처분 공고일의 다음 날(도시개발법 제42조), 이전고시일의 다음 날(도시정비법 제86조).'],
 ['7과 5','도시개발조합은 토지 소유자 7명 이상이 정관을 만들고(제13조), 정비사업 추진위원회는 위원장 포함 5명 이상(제31조).'],
 ['50은 「둘 수 있다」, 100은 「두어야 한다」','대의원회. 도시개발조합은 조합원 50명 이상이면 둘 수 있고, 정비사업조합은 100명 이상이면 반드시 둬요.'],
 ['「개」는 열악, 「건」은 양호','재개발은 정비기반시설이 열악한 곳, 재건축은 기반시설은 양호하나 공동주택이 낡은 곳(도시정비법 제2조 제2호).'],
 ['재개발 동의율','토지등소유자 4분의 3 이상 + 토지면적 2분의 1 이상(제35조 제2항). 조합원은 동의하지 않아도 전원.'],
 ['환지예정지는 내 땅일까?','아직 아니에요. 사용 · 수익만 할 수 있고, 환지처분 공고일의 다음 날에야 환지를 종전 토지로 봐요(제36조 · 제42조).'],
 ['민간이 수용하려면','사업 대상 토지면적의 3분의 2 이상을 소유 + 토지 소유자 총수의 2분의 1 이상 동의(도시개발법 제22조).'],
 ['청산금은 몇 년?','두 법 모두 5년. 도시개발법 제47조, 도시정비법 제90조.']];
const LX_CITY_QUIZ=[
 {q:'도시개발조합은 토지 소유자 5명 이상이 정관을 작성해 지정권자의 인가를 받아 설립한다.',a:'X',why:'7명 이상이에요. 5명은 정비사업 추진위원회의 최소 위원 수(위원장 포함)와 헷갈리기 쉬워요.',law:'도시개발법 제13조 제1항'},
 {q:'도시개발조합의 설립인가를 신청하려면 구역 토지면적의 3분의 2 이상에 해당하는 토지 소유자와 토지 소유자 총수의 2분의 1 이상의 동의를 받아야 한다.',a:'O',why:'면적 3분의 2와 사람 수 2분의 1, 두 가지를 모두 채워야 해요.',law:'도시개발법 제13조 제3항'},
 {q:'환지예정지가 지정되면 종전 토지의 소유자는 곧바로 환지예정지의 소유권을 취득한다.',a:'X',why:'환지예정지는 사용 · 수익만 할 수 있어요. 환지는 환지처분이 공고된 날의 다음 날부터 종전 토지로 봐요.',law:'도시개발법 제36조 제1항 · 제42조 제1항'},
 {q:'환지계획에서 정한 환지는 환지처분이 공고된 날부터 종전의 토지로 본다.',a:'X',why:'공고된 날이 아니라 공고된 날의 「다음 날」부터예요.',law:'도시개발법 제42조 제1항'},
 {q:'체비지는 환지처분이 공고된 날의 다음 날 시행자가 소유권을 취득하지만, 이미 처분된 체비지는 매입한 자가 소유권이전등기를 마친 때 소유권을 취득한다.',a:'O',why:'체비지는 시행자, 보류지는 환지계획에서 정한 자가 공고일 다음 날 취득해요. 이미 판 체비지만 매입자의 이전등기 때로 달라요.',law:'도시개발법 제42조 제5항'},
 {q:'재건축사업은 정비기반시설이 열악하고 노후 · 불량건축물이 밀집한 지역에서 시행한다.',a:'X',why:'그것은 재개발사업이에요. 재건축사업은 정비기반시설은 양호하나 노후 · 불량건축물에 해당하는 공동주택이 밀집한 지역에서 해요.',law:'도시정비법 제2조 제2호'},
 {q:'재개발사업의 조합설립인가를 받으려면 토지등소유자의 4분의 3 이상과 토지면적의 2분의 1 이상의 토지 소유자의 동의가 필요하다.',a:'O',why:'재개발은 사람 수 4분의 3, 면적 2분의 1이에요.',law:'도시정비법 제35조 제2항'},
 {q:'재건축사업에서는 조합 설립에 동의하지 않은 토지등소유자도 조합원이 된다.',a:'X',why:'재건축은 동의한 사람만 조합원이에요. 동의하지 않은 사람에게는 매도청구를 해요. 재개발은 동의 여부와 상관없이 조합원이 돼요.',law:'도시정비법 제39조 제1항 · 제64조'},
 {q:'관리처분계획인가의 고시가 있으면 종전 토지 · 건축물의 소유자는 원칙적으로 이전고시가 있는 날까지 종전 토지 · 건축물을 사용하거나 수익할 수 없다.',a:'O',why:'그래서 이 고시가 나면 이주가 시작돼요. 사업시행자의 동의를 받은 경우 등은 예외예요.',law:'도시정비법 제81조 제1항'},
 {q:'정비사업으로 대지 · 건축물을 분양받은 자는 이전고시가 있은 날에 그 소유권을 취득한다.',a:'X',why:'이전고시가 있은 날의 「다음 날」에 취득해요. 환지처분도 공고일의 다음 날이라 함께 외우면 좋아요.',law:'도시정비법 제86조 제2항'}
];
function toolCityRebirth({side,main}){
  const id='city-rebirth';
  lxShell({id,name:'도시의 탄생과 부활',side,main,steps:LX_CITY_STEPS.length,quiz:LX_CITY_QUIZ.length,glossary:LX_CITY_GLOSS,laws:['도시개발법','도시 및 주거환경정비법'],sections:[
   ['flow','한눈에 보기','빈 땅에서 새 아파트까지 6단계',(box,ctx)=>{box.append(
     $('section',{class:'card panel'},$('h2',{text:'10초 요약'}),$('p',{class:'lx-lead',text:'빈 땅에 새 시가지를 만들 때는 도시개발법, 세월이 흘러 낡은 동네를 고쳐 다시 지을 때는 도시 및 주거환경정비법이에요.'}),
       $('div',{class:'lx-acts'},$('div',null,$('span',{class:'tag gold',text:'제1막'}),$('b',{text:'도시개발법'}),$('span',{class:'t1 muted',text:'구역 지정 → 시행자 · 실시계획 → 환지처분'})),
         $('div',null,$('span',{class:'tag gold',text:'제2막'}),$('b',{text:'도시정비법'}),$('span',{class:'t1 muted',text:'정비구역 → 관리처분 → 이전고시'})))),
     lxStepper(id,LX_CITY_STEPS,ctx));}],
   ['udev','도시개발법','환지 · 수용 · 혼용, 환지 계산기',(box)=>{let mode=store.get(id+'.mode','hwanji');if(!LX_UDEV_MODE[mode])mode='hwanji';const out=$('div',{class:'stack'});
     function draw(){const m=LX_UDEV_MODE[mode];out.replaceChildren($('p',{class:'lx-lead',text:m.one}),$('p',{class:'t2 muted',text:m.when}),lxTimeline(m.steps));}
     const ch=chips('시행 방식',[['hwanji','환지'],['suyong','수용 · 사용'],['mix','혼용']],mode,v=>{mode=v;store.set(id+'.mode',v);draw();});draw();
     box.append(panel('시행 방식에 따라 달라지는 절차','방식을 누르면 절차가 바뀌어요. 단계를 누르면 설명이 펴져요',ch.el,out),lxHwanji(id),
       panel('꼭 기억할 시점','시험에도 실무에도 자주 나오는 「언제」',lxKv([['환지예정지 지정','지정 효력이 생긴 날부터 환지처분 공고일까지 환지예정지를 사용 · 수익(제36조)'],['환지처분 공고 다음 날','환지를 종전 토지로 봄. 환지를 정하지 않은 종전 토지의 권리는 공고일이 끝나는 때 소멸(제42조 제1항)'],
         ['체비지 · 보류지','체비지는 시행자, 보류지는 환지계획에서 정한 자가 공고일 다음 날 취득. 이미 처분된 체비지는 매입자가 이전등기를 마친 때(제42조 제5항)'],['청산금','환지처분 때 결정, 공고일 다음 날 확정, 시효 5년(제41조 · 제42조 · 제47조)'],['실시계획 인가 신청 기한','구역 지정 · 고시일부터 3년 안에 신청하지 않으면 3년이 되는 날의 다음 날 구역 지정이 해제된 것으로 봄(제10조)']])),
       lxNext('땅이 어느 구역 · 지구에 들어 있는지 직접 확인해 보세요',[['land-proposal','지번 하나로 도시개발구역 · 용도지역 같은 규제를 정리해요'],['ledger','토지이용계획과 공시가격을 주소로 읽어요']]));}],
   ['renew','도시정비법','3대 사업 · 절차 · 분담금 계산기',(box)=>{let kind=store.get(id+'.kind','re');if(!LX_RENEW[kind])kind='re';const out=$('div',{class:'stack'});
     function draw(){const m=LX_RENEW[kind];out.replaceChildren($('p',{class:'lx-lead',text:m.one}),lxKv(m.rows));}
     const ch=chips('정비사업 종류',[['imp','주거환경개선'],['dev','재개발'],['re','재건축']],kind,v=>{kind=v;store.set(id+'.kind',v);draw();});draw();
     box.append(panel('정비사업 3종','기반시설 상태와 건물 종류로 갈려요',ch.el,out),
       panel('정비사업 절차 11단계','조합 방식 재개발 · 재건축 기준. 단계를 누르면 설명이 펴져요',lxTimeline(LX_RENEW_TL)),lxBundam(id),
       $('p',{class:'hint warn',text:'재건축진단(제12조), 재건축 조합 설립 동의율(제35조), 전자적 방법의 동의와 총회 등은 2024~2025년에 개정이 이어진 부분이에요. 숫자는 꼭 현행 조문으로 확인해 주세요.'}),
       lxNext('배운 내용을 실제 동네와 매물에 바로 써 보세요',[['rebuild','오래된 단지와 동네별 노후도를 실거래로 찾아봐요'],['land-proposal','지번 하나로 정비구역 · 용도지역 같은 규제를 확인해요'],['tax','취득세 · 양도소득세를 계산해요']]));}],
   ['memo','비교 · 암기','가림막 표 · 카드 · OX 퀴즈',(box,ctx)=>{box.append(
     lxCover('두 법 비교표','가림막을 켜고 칸을 눌러 가며 스스로 확인해 보세요',['비교 기준','도시개발법','도시정비법'],LX_CITY_CMP),
     lxCards('암기 카드','앞면을 보고 답을 떠올린 뒤 눌러서 확인해요',LX_CITY_CARDS),lxQuiz('OX 퀴즈 10문항',LX_CITY_QUIZ,ctx));}]
  ]});
}
defTool({id:'city-rebirth',name:'도시의 탄생과 부활',icon:'city',desc:'도시개발법 · 도시정비법을 그림 · 계산기 · 퀴즈로 익힙니다.',
  src:'도시개발법 · 도시 및 주거환경정비법(입문 요약)',kw:'공법 도시개발법 도시정비법 도정법 환지 체비지 감보율 재개발 재건축 관리처분 비례율 분담금 이전고시 공인중개사 시험 학습 퀴즈 빈 땅 새 시가지',render:toolCityRebirth});

/* ==========================================================================
   도구 · 건축부터 건설까지 (건축법 · 주택법)
   ========================================================================== */
const LX_BLD_STEPS=[
 {act:'1부 · 건축법',short:'대지와 도로',title:'땅부터 살피다 — 대지와 도로',scene:'lot',view:'위에서 본 그림 · 대지가 도로에 2m 이상 닿아 있어요(금색 선)',
  story:'집 한 채를 지으려면 먼저 땅이 길에 닿아 있어야 해요. 사람과 차가 드나들고, 불이 나면 소방차가 들어와야 하니까요. 그래서 건축법은 땅과 길의 관계부터 따져요.',
  flow:['용도지역 확인: 건폐율 · 용적률 상한이 여기서 정해져요','도로 확인: 보행과 자동차 통행이 가능한 너비 4m 이상(제2조 제1항 제11호)','접도 확인: 대지가 도로에 2m 이상 접해야 해요(제44조)'],
  terms:[['대지','각 필지로 나눈 토지예요. 건축물을 지을 수 있는 땅의 단위예요(제2조 제1항 제1호).'],['도로','보행과 자동차 통행이 가능한 너비 4m 이상의 도로로서, 법령에 따라 고시되었거나 허가권자가 위치를 지정 · 공고한 도로예요(제2조 제1항 제11호).'],['건축선','도로와 접한 부분에서 건축물을 지을 수 있는 한계선이에요. 원칙은 대지와 도로의 경계선이에요(제46조).']],
  point:'연면적 합계가 2천㎡(공장은 3천㎡) 이상인 건축물의 대지는 너비 6m 이상의 도로에 4m 이상 접해야 해요(시행령 제28조 제2항).'},
 {act:'1부 · 건축법',short:'허가 · 신고',title:'지어도 되는지 묻다 — 건축허가와 건축신고',scene:'permit',view:'설계 도면에 허가 도장이 찍혔어요 · 작은 규모는 신고로 끝나요',
  story:'건축주가 설계도를 들고 시청 · 군청 · 구청에 가요. 원칙은 허가이고, 규모가 작은 건축이나 대수선은 신고만 해도 허가를 받은 것으로 봐요.',
  flow:['(선택) 사전결정 신청(제10조)','건축허가(제11조) 또는 건축신고(제14조)','착공신고(제21조)'],
  terms:[['건축주','건축물의 건축 · 대수선 · 용도변경 등에 관한 공사를 발주하거나 현장 관리인을 두어 스스로 공사하는 사람이에요(제2조 제1항 제12호).'],['건축','신축 · 증축 · 개축 · 재축 · 이전, 이 다섯 가지를 말해요(제2조 제1항 제8호).'],['대수선','기둥 · 보 · 내력벽 · 주계단 등의 구조나 외부 형태를 수선 · 변경 · 증설하는 것으로, 시행령이 정한 범위예요(제2조 제1항 제9호).']],
  point:'허가를 받고 2년(공장은 3년) 안에 공사를 시작하지 않으면 허가를 취소해야 해요(제11조 제7항). 신고는 1년 안에 시작하지 않으면 효력이 없어져요(제14조 제5항).'},
 {act:'1부 · 건축법',short:'사용승인',title:'다 짓고 쓰기 시작하다 — 사용승인과 건축물대장',scene:'house',view:'옆에서 본 그림 · 공사 중인 건물이 완성되어 확인 표시를 받았어요',
  story:'공사가 끝났다고 바로 들어가 살 수는 없어요. 허가받은 대로 지었는지 확인받는 사용승인을 거쳐야 건축물대장이 만들어지고, 그 뒤에 등기를 해요.',
  flow:['공사 · 공사감리(제25조)','사용승인 신청과 검사(제22조)','건축물대장 작성(제38조) → 소유권보존등기'],
  terms:[['사용승인','공사를 마친 건축물을 써도 좋다는 허가권자의 승인이에요(제22조).'],['건축물대장','건축물의 소유 · 이용 · 유지관리 상태를 적어 두는 공적 장부예요(제38조).'],['이행강제금','위반 건축물의 시정명령을 따르지 않으면 고칠 때까지 반복해서 물리는 돈이에요(제80조).']],
  point:'사용승인을 받기 전에는 건축물을 쓰거나 쓰게 할 수 없어요. 임시사용승인을 받은 경우는 예외예요(제22조 제3항).'},
 {act:'2부 · 주택법',short:'사업계획승인',title:'여러 채를 한꺼번에 — 사업계획승인',scene:'plan30',view:'위에서 본 그림 · 한 단지에 집 서른 채가 들어서요',
  story:'집을 수십 채씩 지어 파는 일은 한 채 짓기와 달라요. 길 · 주차장 · 놀이터까지 함께 계획해야 하고 사는 사람도 많아요. 그래서 주택법이 따로 나서요.',
  flow:['주택건설사업 등록: 연간 단독 20호 · 공동 20세대 이상(제4조)','대지 확보(제21조)','사업계획승인: 단독 30호 · 공동 30세대 · 대지 1만㎡ 이상(제15조, 시행령 제27조)','착공: 승인받은 날부터 5년 안(제16조)'],
  terms:[['사업주체','사업계획승인을 받아 주택건설사업이나 대지조성사업을 하는 자예요. 국가 · 지방자치단체, 한국토지주택공사 · 지방공사, 등록사업자 등이 있어요(제2조 제10호).'],['사업계획승인','일정 규모 이상의 주택건설 · 대지조성 사업계획을 승인받는 절차예요. 건축법의 건축허가 자리에 놓여요(제15조).'],['주택단지','사업계획승인을 받아 주택과 부대시설 · 복리시설을 짓거나 대지를 조성하는 데 쓰는 한 덩어리의 토지예요(제2조 제12호).']],
  point:'승인권자는 대지면적으로 갈려요. 10만㎡ 이상이면 시 · 도지사 또는 대도시 시장, 10만㎡ 미만이면 특별시장 · 광역시장 · 특별자치시장 · 특별자치도지사 또는 시장 · 군수예요(제15조 제1항).'},
 {act:'2부 · 주택법',short:'분양',title:'집을 나누어 팔다 — 입주자 모집과 분양 규칙',scene:'sale',view:'택지비와 건축비를 쌓은 막대 위에 분양가 상한선(금색 점선)이 있어요',
  story:'아직 다 짓지도 않은 집을 미리 파니까 사는 사람을 지키는 규칙이 필요해요. 값의 상한, 되팔기 제한, 사업주체의 저당 금지 같은 것들이에요.',
  flow:['입주자 모집 승인(제54조)','분양가상한제 적용 여부 확인(제57조)','공급계약 → 전매 제한(제64조)','입주 전 저당권 설정 제한(제61조)'],
  terms:[['분양가상한제','분양가격을 택지비와 건축비를 더한 금액 이하로 묶는 제도예요(제57조).'],['전매','분양받은 지위나 주택을 파는 것이에요. 매매 · 증여 등 권리가 바뀌는 모든 행위를 포함하고 상속은 빼요(제64조 제1항).'],['투기과열지구','주택 가격 상승률이 물가 상승률보다 현저히 높은 지역 가운데 투기 우려가 큰 곳을 지정한 지구예요(제63조).']],
  point:'전매 제한을 어기면 3년 이하의 징역 또는 3천만원 이하의 벌금이에요. 얻은 이익의 3배가 3천만원을 넘으면 벌금 상한이 그 3배로 올라가요(제101조).'},
 {act:'2부 · 주택법',short:'사용검사',title:'입주하고 오래 쓰다 — 사용검사와 리모델링',scene:'complex',view:'옆에서 본 그림 · 아파트 세 동과 단지 안 복리시설이 완성됐어요',
  story:'단지가 완성되면 사용검사를 받고 입주해요. 그리고 세월이 흐르면 고쳐 쓰는 리모델링이나 다시 짓는 재건축을 고민하게 돼요.',
  flow:['사용검사(제49조)','입주 · 소유권 이전','세월이 흐르면 리모델링(제66조) 또는 재건축(도시 및 주거환경정비법)'],
  terms:[['사용검사','주택건설사업을 마쳤을 때 시장 · 군수 · 구청장에게 받는 검사예요. 받기 전에는 주택을 쓸 수 없어요(제49조).'],['리모델링','건축물의 노후화 억제나 기능 향상을 위해 대수선하거나 증축하는 것이에요(제2조 제25호).'],['복리시설','어린이놀이터, 근린생활시설, 유치원, 주민운동시설, 경로당 같은 입주자 공동시설이에요(제2조 제14호).']],
  point:'건축법의 사용승인과 주택법의 사용검사는 짝이에요. 사용검사를 받으면 사업계획승인으로 의제된 인 · 허가의 사용승인 · 준공검사 등도 받은 것으로 봐요(제49조 제2항).'}
];
const LX_BLD_GLOSS=[
 ['건축','신축 · 증축 · 개축 · 재축 · 이전(건축법 제2조 제1항 제8호).'],['신축','건축물이 없는 대지에 새로 짓는 것. 부속건축물만 있는 대지에 주된 건축물을 짓는 것도 포함(시행령 제2조 제1호).'],
 ['증축','기존 건축물이 있는 대지에서 건축면적 · 연면적 · 층수 · 높이를 늘리는 것(시행령 제2조 제2호).'],['개축','기존 건축물의 전부 또는 일부를 해체하고 그 대지에 종전과 같은 규모의 범위에서 다시 짓는 것(시행령 제2조 제3호).'],
 ['재축','천재지변 등 재해로 없어진 건축물을 그 대지에 종전 규모 이하로 다시 짓는 것(시행령 제2조 제4호).'],['이전','주요구조부를 해체하지 않고 같은 대지의 다른 위치로 옮기는 것(시행령 제2조 제5호).'],
 ['대수선','내력벽 · 기둥 · 보 · 지붕틀 · 방화벽 · 주계단 · 경계벽 · 외벽 마감재료를 증설 · 해체하거나 일정 규모 이상 수선 · 변경하는 것(시행령 제3조의2).'],
 ['주요구조부','내력벽, 기둥, 바닥, 보, 지붕틀, 주계단. 사이 기둥 · 최하층 바닥 · 작은 보 · 차양 · 옥외 계단 등은 빼요(제2조 제1항 제7호).'],
 ['건축주','공사를 발주하거나 현장 관리인을 두어 스스로 공사하는 자(제2조 제1항 제12호).'],['대지','각 필지로 나눈 토지(제2조 제1항 제1호).'],
 ['도로','보행과 자동차 통행이 가능한 너비 4m 이상의 도로(제2조 제1항 제11호).'],['건축선','도로와 접한 부분에서 건축물을 지을 수 있는 선(제46조).'],
 ['건폐율','대지면적에 대한 건축면적의 비율(제55조).'],['용적률','대지면적에 대한 연면적의 비율. 지하층과 지상층의 부속 주차장 면적 등은 빼고 셈해요(제56조, 시행령 제119조).'],
 ['건축면적','건축물 외벽(없으면 외곽 기둥)의 중심선으로 둘러싸인 부분의 수평투영면적(시행령 제119조 제1항 제2호).'],['연면적','하나의 건축물 각 층 바닥면적의 합계(시행령 제119조 제1항 제4호).'],
 ['지하층','바닥이 지표면 아래에 있고, 바닥에서 지표면까지의 평균 높이가 그 층 높이의 2분의 1 이상인 층(제2조 제1항 제5호).'],['고층건축물','층수가 30층 이상이거나 높이가 120m 이상인 건축물(제2조 제1항 제19호).'],
 ['시설군','용도변경의 허가 · 신고를 가르는 9개 묶음(제19조 제4항).'],['사용승인','공사를 마친 건축물의 사용을 승인하는 절차(제22조).'],
 ['사업주체','사업계획승인을 받아 주택건설 · 대지조성 사업을 하는 자(주택법 제2조 제10호).'],['국민주택규모','주거전용면적 1호 또는 1세대당 85㎡ 이하. 수도권을 제외한 도시지역이 아닌 읍 · 면 지역은 100㎡ 이하(제2조 제6호).'],
 ['준주택','주택 외의 건축물과 부속토지로서 주거시설로 쓸 수 있는 것. 기숙사 · 다중생활시설 · 노인복지주택 · 오피스텔(제2조 제4호, 시행령 제4조).'],
 ['도시형 생활주택','300세대 미만의 국민주택규모 주택으로 도시지역에 짓는 주택(제2조 제20호). 세부 유형은 현행 시행령을 확인해 주세요.'],
 ['부대시설','주차장, 관리사무소, 담장, 주택단지 안의 도로 등(제2조 제13호).'],['복리시설','어린이놀이터, 근린생활시설, 유치원, 주민운동시설, 경로당 등(제2조 제14호).'],
 ['주택조합','많은 구성원이 주택을 마련하거나 리모델링하려고 만드는 조합. 지역 · 직장 · 리모델링 세 가지(제2조 제11호).'],['사용검사','주택건설사업을 마쳤을 때 받는 검사(제49조).'],
 ['전매','분양받은 지위나 주택을 파는 것. 매매 · 증여 등 권리 변동을 포함하고 상속은 제외(제64조).'],['투기과열지구','국토교통부장관 또는 시 · 도지사가 지정(제63조).'],['조정대상지역','국토교통부장관이 지정. 과열지역과 위축지역으로 나뉘어요(제63조의2).'],
 ['분양가상한제','분양가격을 택지비 + 건축비 이하로 제한(제57조).']
];
const LX_NB='건축허가가 원칙이에요(제11조). 바닥면적 합계 85㎡ 이내의 증축 · 개축 · 재축 같은 작은 건축은 신고로 갈음해요(제14조).';
const LX_NR='대수선도 허가가 원칙이에요(제11조). 연면적 200㎡ 미만이고 3층 미만인 건축물의 대수선과, 주요구조부를 해체하지 않는 일정한 수선은 신고로 갈음해요(제14조).';
const LX_NN='건축법의 건축 · 대수선 허가나 신고 대상이 아니에요. 공동주택이라면 공동주택관리법에 따른 허가 · 신고 대상인지 따로 확인해 주세요.';
const LX_PART={wall:['내력벽','㎡',30,'내력벽을','내력벽의'],frame:['기둥 · 보 · 지붕틀','개',3,'기둥 · 보 · 지붕틀을','기둥 · 보 · 지붕틀의'],fire:['방화벽 · 방화구획의 바닥과 벽',0,0,'방화벽이나 방화구획을 위한 바닥 · 벽을','방화벽과 방화구획의 바닥 · 벽은'],stair:['주계단 · 피난계단 · 특별피난계단',0,0,'주계단 · 피난계단 · 특별피난계단을','주계단 · 피난계단 · 특별피난계단은'],
  unit:['다가구 가구 사이 · 다세대 세대 사이 경계벽',0,0,'가구 사이 · 세대 사이 경계벽을','가구 사이 · 세대 사이 경계벽은'],skin:['외벽 마감재료','㎡',30,'외벽 마감재료를','외벽 마감재료의'],etc:['도배 · 장판 · 설비 교체 등 그 밖의 부분']};
function lxActVerdict(st){
  const B=(t,why,law)=>({kind:'건축',cls:'gold',title:t,why,law,next:LX_NB});
  if(st.what==='new')return B('신축','건축물이 없는 대지에 새로 짓는 것은 신축이에요. 부속건축물만 있는 대지에 주된 건축물을 새로 짓는 것도 신축이에요.','건축법 시행령 제2조 제1호');
  if(st.what==='add')return B('증축','기존 건축물이 있는 대지에서 건축면적 · 연면적 · 층수 · 높이 가운데 하나라도 늘리면 증축이에요.','건축법 시행령 제2조 제2호');
  if(st.what==='rebuild')return st.size==='same'?B('개축','기존 건축물의 전부 또는 일부(내력벽 · 기둥 · 보 · 지붕틀 가운데 셋 이상이 포함되는 경우)를 해체하고 그 대지에 종전과 같은 규모의 범위에서 다시 지으면 개축이에요.','건축법 시행령 제2조 제3호')
    :B('신축','헐고 다시 짓더라도 종전 규모를 넘으면 개축이 아니라 신축이에요.','건축법 시행령 제2조 제1호 · 제3호');
  if(st.what==='disaster')return st.size==='same'?B('재축','천재지변이나 그 밖의 재해로 없어진 건축물을 그 대지에 종전 규모 이하로 다시 지으면 재축이에요. 연면적 합계가 종전 규모 이하여야 해요.','건축법 시행령 제2조 제4호')
    :B('신축','재해로 없어진 건축물이라도 연면적을 종전보다 늘려 지으면 재축이 아니라 신축이에요.','건축법 시행령 제2조 제1호 · 제4호');
  if(st.what==='move')return st.move==='in'?B('이전','주요구조부를 해체하지 않고 같은 대지의 다른 위치로 옮기는 것이 이전이에요.','건축법 시행령 제2조 제5호')
    :{kind:'이전 아님',cls:'na',title:'이전에 해당하지 않아요',why:'건축법의 이전은 주요구조부를 해체하지 않고 같은 대지 안에서 옮기는 것만 말해요. 다른 대지로 옮기거나 해체해서 다시 세우면 새로 짓는 것(신축 등)으로 다뤄요.',law:'건축법 시행령 제2조 제1호 · 제5호',next:LX_NB};
  const p=LX_PART[st.part]||LX_PART.wall,R=(why)=>({kind:'대수선',cls:'warn',title:'대수선',why:why+' 다만 증축 · 개축 · 재축에 해당하면 그쪽으로 봐요.',law:'건축법 제2조 제1항 제9호, 시행령 제3조의2',next:LX_NR});
  if(st.part==='etc')return {kind:'해당 없음',cls:'na',title:'건축도 대수선도 아니에요',why:'대수선은 내력벽 · 기둥 · 보 · 지붕틀 · 방화벽 · 주계단 · 경계벽 · 외벽 마감재료를 건드릴 때만 문제가 돼요.',law:'건축법 시행령 제3조의2',next:LX_NN};
  if(st.how==='add')return R(p[3]+' 증설하거나 해체하면 규모와 상관없이 대수선이에요.');
  if(!p[1])return R(p[4]+' 수선 · 변경만 해도 규모와 상관없이 대수선이에요.');
  const n=+st.n||0;
  return n>=p[2]?R(p[3]+' '+p[2]+p[1]+' 이상 수선 · 변경하면 대수선이에요. 입력한 값은 '+lxNum(n)+p[1]+'예요.')
    :{kind:'해당 없음',cls:'na',title:'대수선이 아니에요',why:p[4]+' 수선 · 변경은 '+p[2]+p[1]+' 이상일 때 대수선이에요. 입력한 값은 '+lxNum(n)+p[1]+'라서 기준에 못 미쳐요.',law:'건축법 시행령 제3조의2',next:LX_NN};
}
function lxVerdictBox(v,head,ask){return [$('div',{class:'lx-vh'},$('span',{class:'tag '+v.cls,text:v.kind}),$('b',{text:v.title})),$('p',{text:v.why}),lxKv([['근거',v.law],['다음 절차',v.next]]),
  head?lxCopyRow('판독 결과 복사',()=>['['+head+']','상황: '+ask,'결과: '+v.title,'이유: '+v.why,'근거: '+v.law,'다음 절차: '+v.next],'판독 결과를 복사했어요'):null];}
const LX_ACT_L={new:'새로 지어요',add:'늘려요',rebuild:'헐고 다시 지어요',disaster:'재해로 없어져 다시 지어요',move:'옮겨요',fix:'고쳐요'};
function lxActAsk(st){const a=[LX_ACT_L[st.what]||''];
  if(st.what==='rebuild'||st.what==='disaster')a.push(st.size==='same'?'종전 규모 이하로':'종전보다 크게');
  if(st.what==='move')a.push(st.move==='in'?'같은 대지 안에서, 주요구조부는 그대로':'다른 대지로, 또는 해체해서');
  if(st.what==='fix'){const p=LX_PART[st.part]||LX_PART.wall;a.push(p[0]);if(st.part!=='etc'){a.push(st.how==='add'?'증설 · 해체':'수선 · 변경');if(st.how!=='add'&&p[1])a.push(lxNum(st.n)+p[1]);}}
  return a.join(' · ');}
function lxActJudge(id){
  const st=Object.assign({what:'new',size:'same',move:'in',part:'wall',how:'fix',n:30},store.get(id+'.act',{}));
  const sub=$('div',{class:'stack lx-sub'}),out=$('div',{class:'lx-verdict',role:'status'});
  const res=()=>{store.set(id+'.act',st);out.replaceChildren(...lxVerdictBox(lxActVerdict(st),'건축 · 대수선 판독',lxActAsk(st)).filter(Boolean));};
  function draw(){const k=[];
    if(st.what==='rebuild'||st.what==='disaster')k.push(field('얼마나 크게 다시 짓나요',chips('다시 짓는 규모',[['same','종전 규모 이하로'],['big','종전보다 크게']],st.size,v=>{st.size=v;res();}).el));
    if(st.what==='move')k.push(field('어떻게 옮기나요',chips('옮기는 방법',[['in','같은 대지 안에서, 주요구조부는 그대로'],['out','다른 대지로, 또는 해체해서']],st.move,v=>{st.move=v;res();}).el));
    if(st.what==='fix'){const p=LX_PART[st.part]||LX_PART.wall;
      k.push(field('어디를 고치나요',chips('고치는 부위',Object.keys(LX_PART).map(x=>[x,LX_PART[x][0]]),st.part,v=>{st.part=v;draw();}).el));
      if(st.part!=='etc')k.push(field('어떻게 고치나요',chips('고치는 방법',[['fix','수선 · 변경'],['add','증설 · 해체']],st.how,v=>{st.how=v;draw();}).el));
      if(st.part!=='etc'&&st.how==='fix'&&p[1])k.push(numField('lx-act-n',st.part==='frame'?'몇 개를 고치나요':'고치는 벽면적',st.n,p[1],v=>{st.n=v;res();}));}
    sub.replaceChildren(...k);res();}
  const top=chips('하려는 일',[['new','새로 지어요'],['add','늘려요'],['rebuild','헐고 다시 지어요'],['disaster','재해로 없어져 다시 지어요'],['move','옮겨요'],['fix','고쳐요']],st.what,v=>{st.what=v;draw();});
  draw();return $('div',{class:'stack'},field('무엇을 하려고 하나요',top.el),sub,out);
}
const LX_GROUPS=['자동차 관련 시설군','산업 등 시설군','전기통신시설군','문화집회시설군','영업시설군','교육 및 복지시설군','근린생활시설군','주거업무시설군','그 밖의 시설군'];
const LX_USE=[['자동차 관련 시설',1],['운수시설',2],['창고시설',2],['공장',2],['위험물 저장 및 처리 시설',2],['자원순환 관련 시설',2],['묘지 관련 시설',2],['장례시설',2],['방송통신시설',3],['발전시설',3],
 ['문화 및 집회시설',4],['종교시설',4],['위락시설',4],['관광 휴게시설',4],['판매시설',5],['운동시설',5],['숙박시설',5],['제2종 근린생활시설 중 다중생활시설',5],
 ['의료시설',6],['교육연구시설',6],['노유자시설',6],['수련시설',6],['야영장 시설',6],['제1종 근린생활시설',7],['제2종 근린생활시설(다중생활시설 제외)',7],
 ['단독주택',8],['공동주택',8],['업무시설',8],['교정시설',8],['국방 · 군사시설',8],['동물 및 식물 관련 시설',9]];
function lxUseVerdict(from,to){
  const gf=(LX_USE.find(u=>u[0]===from)||[])[1],gt=(LX_USE.find(u=>u[0]===to)||[])[1],more=' 허가 · 신고 대상이고 바꾸는 부분의 바닥면적 합계가 100㎡ 이상이면 사용승인 절차를 준용해요(500㎡ 미만이고 대수선 공사가 따르지 않으면 제외 · 제19조 제5항).';
  if(from===to)return {kind:'변경 아님',cls:'na',title:'같은 용도예요',why:'지금 용도와 바꿀 용도가 같아서 용도변경이 아니에요.',law:'건축법 제19조',next:'절차가 필요 없어요.'};
  if(gt<gf)return {kind:'허가',cls:'warn',title:'용도변경 허가',why:gf+'번 '+LX_GROUPS[gf-1]+'에서 '+gt+'번 '+LX_GROUPS[gt-1]+'으로, 번호가 작은 상위 시설군으로 올라가요.',law:'건축법 제19조 제2항 제1호',next:'허가권자의 허가를 받아요.'+more};
  if(gt>gf)return {kind:'신고',cls:'gold',title:'용도변경 신고',why:gf+'번 '+LX_GROUPS[gf-1]+'에서 '+gt+'번 '+LX_GROUPS[gt-1]+'으로, 번호가 큰 하위 시설군으로 내려가요.',law:'건축법 제19조 제2항 제2호',next:'허가권자에게 신고해요.'+more};
  if(gf===7)return {kind:'신청 불필요(원칙)',cls:'ok',title:'원칙적으로 신청도 필요 없어요',why:'제1종 근린생활시설과 제2종 근린생활시설 사이의 변경은 용도 제한에 맞는 범위에서 건축물대장 기재내용 변경 신청 대상에서 빠져요. 다만 시행령이 따로 정한 일부 업종으로 바꾸는 경우는 신청해야 해요.',law:'건축법 제19조 제3항 단서, 시행령 제14조 제4항',next:'바꾸려는 업종이 예외에 해당하는지 시행령 제14조 제4항을 확인해 주세요.'};
  return {kind:'기재내용 변경',cls:'ok',title:'건축물대장 기재내용 변경 신청',why:'둘 다 '+gf+'번 '+LX_GROUPS[gf-1]+'에 속해요. 같은 시설군 안에서 용도를 바꾸면 허가나 신고가 아니라 건축물대장 기재내용의 변경을 신청해요.',law:'건축법 제19조 제3항',next:'허가권자에게 건축물대장 기재내용 변경을 신청해요.'};
}
function lxUseJudge(id){
  const st=Object.assign({from:'제2종 근린생활시설(다중생활시설 제외)',to:'숙박시설'},store.get(id+'.use',{}));
  const names=LX_USE.map(u=>u[0]);if(!names.includes(st.from))st.from=names[24];if(!names.includes(st.to))st.to=names[16];
  const out=$('div',{class:'lx-verdict',role:'status'}),lad=$('ol',{class:'lx-ladder','aria-label':'용도변경 시설군 9개. 위쪽이 상위군'});
  const sf=selectEl('lx-use-from',names,st.from),stt=selectEl('lx-use-to',names,st.to);
  function draw(){store.set(id+'.use',st);const gf=LX_USE.find(u=>u[0]===st.from)[1],gt=LX_USE.find(u=>u[0]===st.to)[1];
    lad.replaceChildren(...LX_GROUPS.map((g,i)=>$('li',{class:(i+1===gf||i+1===gt)?'on':null},$('span',{class:'mono lx-no',text:String(i+1)}),
      $('span',{class:'lx-ln'},$('b',{text:g}),$('span',{class:'t1 faint',text:LX_USE.filter(u=>u[1]===i+1).map(u=>u[0]).join(', ')})),
      $('span',{class:'lx-lt'},i+1===gf?$('span',{class:'tag',text:'지금'}):null,i+1===gt?$('span',{class:'tag gold',text:'바꿀 용도'}):null))));
    out.replaceChildren(...lxVerdictBox(lxUseVerdict(st.from,st.to),'용도변경 판독',st.from+' → '+st.to).filter(Boolean));}
  sf.addEventListener('change',()=>{st.from=sf.value;draw();});stt.addEventListener('change',()=>{st.to=stt.value;draw();});draw();
  return $('div',{class:'stack'},$('div',{class:'lx-form'},field('지금 용도',sf,'lx-use-from'),field('바꿀 용도',stt,'lx-use-to')),out,
    $('p',{class:'t1 muted',text:'번호가 작은 쪽이 상위군이에요. 위로 올라가면 허가, 아래로 내려가면 신고, 같은 군이면 건축물대장 기재내용 변경이에요.'}),lad);
}
function lxSetback(id){
  const st=Object.assign({w:3,len:15,opp:false},store.get(id+'.sb',{}));const out=$('div',{class:'stack'});
  const set=(k,v)=>{st[k]=v;store.set(id+'.sb',st);calc();};
  let txt=[];
  function calc(){const w=Math.max(0,+st.w||0),len=Math.max(0,+st.len||0),need=4,d=w>=need?0:(st.opp?need-w:(need-w)/2);
    txt=['[건축선 후퇴 계산]','도로 너비 '+lxNum(w,2)+'m · 도로에 접한 길이 '+lxNum(len,2)+'m'+(st.opp?' · 맞은편이 하천 · 철도 · 경사지':''),'· 건축선 후퇴: '+(d?lxNum(d,2)+'m':'없음'),'· 대지면적에서 빠지는 넓이: '+lxNum(d*len,1)+'㎡','· 접도 요건(2m 이상): '+(len>=2?'충족':'미달'),'근거: 건축법 제44조 · 제46조, 시행령 제119조 제1항 제1호. 막다른 도로와 지자체가 따로 정한 건축선은 다를 수 있어요.'];
    out.replaceChildren(tiles([['건축선 후퇴',d?lxNum(d,2)+'m':'없음',d?(st.opp?'맞은편 도로 경계선에서 4m':'도로 중심선에서 2m'):'건축선 = 대지와 도로의 경계선'],['대지면적에서 빠지는 넓이',lxNum(d*len,1)+'㎡','후퇴 거리 × 접한 길이'],['접도 요건',len>=2?'충족':'미달','대지는 도로에 2m 이상 접해야 해요']]),
      $('p',{class:'t2 muted',text:w>=need?'도로 너비가 4m 이상이면 대지와 도로의 경계선이 그대로 건축선이에요.':st.opp?'맞은편이 하천 · 철도 · 경사지 등이면 그쪽 도로 경계선에서 소요 너비(4m)만큼 떨어진 선이 건축선이에요. 그래서 내 대지 쪽으로 '+lxNum(d,2)+'m 물러나요.'
        :'소요 너비(4m)에 못 미치는 도로는 중심선에서 2m 물러난 선이 건축선이에요. 도로 너비가 '+lxNum(w,2)+'m이니 경계선에서 '+lxNum(d,2)+'m 물러나요.'}));}
  const box=$('div',{class:'stack'},$('div',{class:'lx-form'},numField('lx-sb-w','도로 너비',st.w,'m',v=>set('w',v)),numField('lx-sb-len','대지가 도로에 접한 길이',st.len,'m',v=>set('len',v))),
    checkRow('도로 맞은편이 하천 · 철도 · 경사지예요',st.opp,v=>set('opp',v),'lx-sb-opp'),out,lxCopyRow('계산 결과 복사',()=>txt,'건축선 계산 결과를 복사했어요'));
  calc();return box;}
const LX_FLK=[['g','지상층'],['u','지하층'],['k','지상층 부속 주차장'],['p','필로티 주차 · 통행 부분']];
function lxMeter(label,v,limit,unit){const over=v>limit,r=limit?v/limit:0;
  return $('div',{class:'lx-meter'},$('div',{class:'lx-mh'},$('b',{text:label}),$('span',{class:'tag '+(over?'bad':'ok'),text:over?'상한 초과':'상한 이내'})),
    $('div',{class:'lx-mb'+(over?' over':''),role:'img','aria-label':label+' '+lxNum(v,1)+unit+', 법정 상한 '+limit+unit},$('i',{style:'width:'+Math.min(100,r*100)+'%'})),
    $('div',{class:'t1 muted',text:lxNum(v,1)+unit+' / 법정 상한 '+limit+unit+' · 상한의 '+lxNum(r*100,0)+'%'}));}
function lxAreaCalc(id){
  const st=Object.assign({zone:'제2종일반주거지역',site:330,cut:0,bldg:190,fl:[['u',180],['g',60],['p',120],['g',190],['g',190],['g',190]]},store.get(id+'.area',{}));
  if(!ZONE[st.zone])st.zone='제2종일반주거지역';if(!Array.isArray(st.fl)||!st.fl.length)st.fl=[['g',0]];
  const rows=$('div',{class:'lx-fl'}),out=$('div',{class:'stack'});let txt=null;
  const copyRow=lxCopyRow('계산 결과 복사',()=>txt||[],'면적 계산 결과를 복사했어요');
  const keep=()=>store.set(id+'.area',st);
  const addBtn=$('button',{type:'button',class:'btn',text:'층 추가',onclick(){st.fl.push(['g',0]);keep();drawRows();calc();const el=rows.querySelector('.lx-flr:last-child input');if(el)el.focus();}});
  function drawRows(){rows.replaceChildren(...st.fl.map((f,i)=>{const sel=selectEl('lx-fl-k'+i,LX_FLK,f[0]);sel.setAttribute('aria-label',(i+1)+'번째 칸 종류');sel.addEventListener('change',()=>{f[0]=sel.value;keep();calc();});
    return $('div',{class:'lx-flr'},$('span',{class:'mono lx-no',text:String(i+1)}),sel,
      $('div',{class:'row2'},$('input',{class:'inp',id:'lx-fl-a'+i,type:'number',min:0,step:'any',inputmode:'decimal',value:f[1],'aria-label':(i+1)+'번째 칸 바닥면적(㎡)',oninput(e){f[1]=+e.target.value||0;keep();calc();}}),$('span',{class:'t1 muted',text:'㎡'})),
      $('button',{type:'button',class:'btn btn-text',text:'지우기','aria-label':(i+1)+'번째 칸 지우기',disabled:st.fl.length<2,onclick(){st.fl.splice(i,1);keep();drawRows();calc();addBtn.focus();}}));}));}
  function calc(){const site=Math.max(0,(+st.site||0)-(+st.cut||0)),b=+st.bldg||0,tot=st.fl.reduce((a,f)=>a+(f[0]!=='p'?+f[1]||0:0),0),far=st.fl.reduce((a,f)=>a+(f[0]==='g'?+f[1]||0:0),0),[mb,mf]=ZONE[st.zone];
    if(!site){txt=null;copyRow.hidden=true;out.replaceChildren($('p',{class:'hint warn',text:(+st.site||0)?'빠지는 면적이 대지면적보다 커요. 숫자를 다시 확인해 주세요.':'대지면적을 넣어 주세요.'}));return;}
    const bcr=b/site*100,fr=far/site*100,rb=site*mb/100-b,rf=site*mf/100-far;copyRow.hidden=false;
    txt=['[면적 · 건폐율 · 용적률 계산]',st.zone+' · 산정 대지면적 '+lxNum(site,1)+'㎡ · 건축면적 '+lxNum(b,1)+'㎡','· 건폐율: '+lxNum(bcr,1)+'% (법정 상한 '+mb+'%'+(bcr>mb?' 초과':' 이내')+')','· 용적률: '+lxNum(fr,1)+'% (법정 상한 '+mf+'%'+(fr>mf?' 초과':' 이내')+')','· 연면적: '+lxNum(tot,1)+'㎡ · 용적률 산정용 연면적: '+lxNum(far,1)+'㎡',
      '· '+(rb>=0?'건축면적 여유 '+lxNum(rb,1)+'㎡':'건축면적 초과 '+lxNum(-rb,1)+'㎡')+' · '+(rf>=0?'지상층 연면적 여유 '+lxNum(rf,1)+'㎡':'지상층 연면적 초과 '+lxNum(-rf,1)+'㎡'),'법정 상한은 국토계획법 시행령의 최대치예요. 실제 한도는 시 · 군 조례로 확인해 주세요.'];
    out.replaceChildren(tiles([['건폐율',lxNum(bcr,1)+'%','건축면적 ÷ 대지면적'],['용적률',lxNum(fr,1)+'%','용적률 산정용 연면적 ÷ 대지면적'],['연면적',lxNum(tot,1)+'㎡','각 층 바닥면적의 합계'],['용적률 산정용 연면적',lxNum(far,1)+'㎡','지하층 · 부속 주차장 제외']]),
      lxMeter('건폐율',bcr,mb,'%'),lxMeter('용적률',fr,mf,'%'),
      $('p',{class:'t2 muted',text:(rb>=0?'건축면적은 '+lxNum(rb,1)+'㎡ 더 넓힐 수 있고, ':'건축면적을 '+lxNum(-rb,1)+'㎡ 줄여야 하고, ')+(rf>=0?'지상층 연면적은 '+lxNum(rf,1)+'㎡ 더 지을 수 있어요.':'지상층 연면적을 '+lxNum(-rf,1)+'㎡ 줄여야 해요.')+' 산정 대지면적은 '+lxNum(site,1)+'㎡예요.'}));}
  const zs=selectEl('lx-ar-zone',Object.keys(ZONE).map(z=>[z,z+' · '+ZONE[z][0]+'% / '+ZONE[z][1]+'%']),st.zone);zs.addEventListener('change',()=>{st.zone=zs.value;keep();calc();});
  const set=(k,v)=>{st[k]=v;keep();calc();};
  const box=panel('면적 · 건폐율 · 용적률 계산기','층마다 종류와 면적을 넣으면 법정 상한과 견줘 드려요',
    $('div',{class:'lx-form'},field('용도지역 · 건폐율 / 용적률 법정 상한',zs,'lx-ar-zone'),numField('lx-ar-site','대지면적',st.site,'㎡',v=>set('site',v)),
      numField('lx-ar-cut','건축선 후퇴 등으로 빠지는 면적',st.cut,'㎡',v=>set('cut',v)),numField('lx-ar-bldg','건축면적(1층 등 가장 넓게 덮는 넓이)',st.bldg,'㎡',v=>set('bldg',v))),
    $('div',null,$('div',{class:'lx-flh'},$('b',{text:'층별 바닥면적'}),addBtn),rows),out,copyRow,
    fold('어떤 면적이 빠지나요?',lxList(['지하층: 연면적에는 들어가지만 용적률을 셈할 때는 빼요(시행령 제119조 제1항 제4호 가목).','지상층의 주차장: 그 건축물의 부속 용도인 경우 용적률을 셈할 때 빼요(같은 호 나목).','필로티: 공중이나 차량의 통행 · 주차에만 쓰는 부분과 공동주택의 필로티는 바닥면적에 아예 넣지 않아요(같은 항 제3호 다목).','초고층 · 준초고층 건축물의 피난안전구역, 경사지붕 아래 대피공간도 용적률을 셈할 때 빼요(같은 항 제4호 다목 · 라목).'])),
    $('p',{class:'hint',text:'법정 상한은 국토의 계획 및 이용에 관한 법률 시행령 제84조 · 제85조의 최대치예요. 실제 한도는 그 범위에서 시 · 군 조례가 정하니 조례를 함께 확인해 주세요.'}));
  drawRows();calc();return box;}
function lxResale(id){
  const st=Object.assign({gain:5000},store.get(id+'.rs',{}));const out=$('div',{class:'stack'});
  let txt=[];
  function calc(){const g=Math.max(0,+st.gain||0),t=g*3,cap=Math.max(3000,t);
    txt=['[전매 제한 위반 벌금 상한]','전매로 얻은 이익 '+eok(g)+' → 이익의 3배 '+eok(t),'· 벌금 상한: '+eok(cap)+' ('+(t>3000?'이익의 3배 기준':'기본 3천만원 기준')+')','· 3년 이하의 징역이 선택될 수도 있어요.','근거: 주택법 제64조 · 제101조. 실제 형은 법원이 정해요.'];
    out.replaceChildren(tiles([['얻은 이익',eok(g),'전매로 남긴 차익'],['이익의 3배',eok(t),t>3000?'3천만원을 넘어요':'3천만원 이하예요'],['벌금 상한',eok(cap),t>3000?'이익의 3배 기준':'기본 3천만원 기준']]),
      $('div',{class:'lx-bl'},barlist([['기본 상한',3000],['이익의 3배',t]],v=>eok(v))),
      $('p',{class:'t2 muted',text:t>3000?'이익의 3배('+eok(t)+')가 3천만원을 넘어서, 벌금은 '+eok(t)+' 이하에서 정해져요.':'이익의 3배가 3천만원을 넘지 않아서, 벌금은 3천만원 이하에서 정해져요.'}));}
  const box=panel('전매 제한 위반 벌금 계산기','웃돈을 받고 몰래 팔면 벌금 상한이 얼마까지 올라가는지 보여 드려요',
    $('div',{class:'lx-form'},numField('lx-rs-gain','전매로 얻은 이익',st.gain,'만원',v=>{st.gain=v;store.set(id+'.rs',st);calc();})),out,lxCopyRow('계산 결과 복사',()=>txt,'벌금 계산 결과를 복사했어요'),
    $('p',{class:'hint',text:'주택법 제101조의 벌금 상한만 보여 줘요. 실제 형은 법원이 정하고 3년 이하의 징역이 선택될 수도 있어요. 이와 별도로 사업주체가 이미 낸 입주금과 이자만 돌려주고 분양받은 지위를 가져갈 수 있고(제64조 제3항), 10년 범위에서 입주자 자격이 제한될 수 있어요(제64조).'}));
  calc();return box;}
const LX_UNION={
 local:{name:'지역 · 직장주택조합',one:'집 없는 사람들이 돈을 모아 땅을 사고 집을 지어 나누어 갖는 조합이에요.',rows:[['누가 만드나','지역주택조합은 같은 지역에 사는 주민이, 직장주택조합은 같은 직장의 근로자가 주택을 마련하려고 만들어요(제2조 제11호).'],
   ['조합원 모집','주택건설대지의 50% 이상에 해당하는 토지의 사용권원을 확보해 시장 · 군수 · 구청장에게 신고하고 공개 모집해요(제11조의3).'],
   ['설립인가 요건','주택건설대지의 80% 이상에 해당하는 토지의 사용권원 + 15% 이상에 해당하는 토지의 소유권을 확보해 시장 · 군수 · 구청장의 인가를 받아요(제11조 제2항).'],
   ['조합원 수','주택건설 예정 세대수(임대주택 제외)의 50% 이상이면서 20명 이상(시행령 제20조).'],['지역조합원 자격','무주택이거나 주거전용 85㎡ 이하 주택 1채만 가진 세대의 세대주로서, 조합설립인가 신청일 현재 같은 지역에 6개월 이상 살고 있어야 해요(시행령 제21조).'],
   ['가입 철회','가입비 등을 예치한 날부터 30일 안에는 청약을 철회할 수 있어요(제11조의6).'],['그다음','설립인가를 받은 날부터 2년 안에 사업계획승인을 신청해요(시행령 제23조). 3년 안에 사업계획승인을 받지 못하면 총회에서 해산 여부를 정해요(제14조의2).']]},
 remodel:{name:'리모델링주택조합',one:'낡은 공동주택의 소유자들이 그 주택을 고쳐 쓰려고 만드는 조합이에요.',rows:[['누가 만드나','공동주택의 소유자가 그 주택을 리모델링하려고 만들어요(제2조 제11호 다목).'],
   ['설립인가 요건 · 단지 전체','주택단지 전체 구분소유자와 의결권의 각 3분의 2 이상 결의 + 각 동의 구분소유자와 의결권의 각 과반수 결의(제11조 제3항).'],['설립인가 요건 · 한 동','그 동의 구분소유자와 의결권의 각 3분의 2 이상 결의(제11조 제3항).'],
   ['조합원 수 기준','20명 이상 기준은 리모델링주택조합에 적용하지 않아요(시행령 제20조).'],['리모델링 허가','시장 · 군수 · 구청장의 허가를 받아요(제66조). 허가에 필요한 동의율은 개정 논의가 있었으니 현행 조문을 확인해 주세요.']]}
};
const LX_BLD_CMP=[['한 줄 성격','건축물 하나하나의 대지 · 구조 · 설비 · 용도 기준을 정한 법(제1조)','주택의 건설 · 공급 · 관리와 주택시장 관리를 정한 법(제1조)'],
 ['주인공','건축주(제2조 제1항 제12호)','사업주체(제2조 제10호)'],['짓기 전 관문','건축허가(제11조) 또는 건축신고(제14조)','사업계획승인: 단독 30호 · 공동 30세대 · 대지 1만㎡ 이상(제15조, 시행령 제27조)'],
 ['공사를 시작해야 하는 기한','허가일부터 2년(공장 3년) 안에 착수하지 않으면 허가 취소(제11조 제7항)','승인받은 날부터 5년 안에 착공(제16조 제1항)'],['다 지은 뒤','사용승인(제22조)','사용검사(제49조)'],
 ['공동주택의 범위','아파트 · 연립주택 · 다세대주택 · 기숙사(시행령 별표 1)','아파트 · 연립주택 · 다세대주택(시행령 제3조). 기숙사는 준주택'],['오피스텔','업무시설(시행령 별표 1)','준주택(시행령 제4조)'],
 ['파는 규칙','이 법에는 없어요. 일반 건축물의 분양은 건축물의 분양에 관한 법률이 다뤄요','입주자 모집 승인(제54조), 분양가상한제(제57조), 전매 제한(제64조)'],
 ['리모델링','노후화 억제나 기능 향상을 위해 대수선하거나 일부를 증축 · 개축(제2조 제1항 제10호)','대수선하거나, 사용검사 후 15년이 지난 공동주택을 세대 주거전용면적의 30%(85㎡ 미만은 40%) 이내로 증축(제2조 제25호)'],
 ['사업자 등록','없음. 누구나 건축주가 될 수 있어요','연간 단독 20호 · 공동 20세대 이상 또는 대지 1만㎡ 이상이면 국토교통부장관에게 등록(제4조, 시행령 제14조)']];
const LX_BLD_CARDS=[['건축 다섯 가지는?','신축 · 증축 · 개축 · 재축 · 이전. 대수선은 건축에 들어가지 않아요(건축법 제2조 제1항 제8호 · 제9호).'],
 ['대수선의 숫자 30과 3','내력벽과 외벽 마감재료는 30㎡ 이상, 기둥 · 보 · 지붕틀은 3개 이상 수선 · 변경할 때(시행령 제3조의2).'],
 ['2m와 4m','대지는 도로에 2m 이상 접해야 하고(제44조), 도로는 너비 4m 이상이어야 해요(제2조 제1항 제11호).'],
 ['올라가면 허가, 내려가면 신고','용도변경 9개 시설군. 자동차 → 산업 → 전기통신 → 문화집회 → 영업 → 교육복지 → 근린생활 → 주거업무 → 그 밖의. 같은 군이면 건축물대장 기재내용 변경(제19조).'],
 ['허가 2년, 신고 1년','허가는 2년(공장 3년) 안에 착수하지 않으면 취소, 신고는 1년 안에 착수하지 않으면 효력 상실(제11조 제7항 · 제14조 제5항).'],
 ['20과 30','연간 20호 · 20세대 이상 지으려면 등록(주택법 제4조), 30호 · 30세대 이상이면 사업계획승인(제15조).'],
 ['80 · 15 · 50','지역 · 직장주택조합 설립인가는 사용권원 80% + 소유권 15%, 조합원 모집 신고는 사용권원 50%(제11조 · 제11조의3).'],
 ['누가 지정하나','투기과열지구는 국토교통부장관 또는 시 · 도지사(제63조). 조정대상지역과 분양가상한제 적용 지역은 국토교통부장관(제63조의2 · 제58조).']];
const LX_BLD_QUIZ=[
 {q:'건축법에서 「건축」이란 건축물을 신축 · 증축 · 개축 · 재축 · 이전하거나 대수선하는 것을 말한다.',a:'X',why:'건축은 신축 · 증축 · 개축 · 재축 · 이전 다섯 가지예요. 대수선은 건축과 따로 정의돼 있어요.',law:'건축법 제2조 제1항 제8호 · 제9호'},
 {q:'증축 · 개축 · 재축에 해당하지 않는 한, 기둥을 세 개 이상 수선 또는 변경하는 것은 대수선이다.',a:'O',why:'기둥 · 보 · 지붕틀은 증설 · 해체하거나 세 개 이상 수선 · 변경하면 대수선이에요.',law:'건축법 시행령 제3조의2 제2호'},
 {q:'건축물의 대지는 원칙적으로 도로에 4m 이상 접해야 한다.',a:'X',why:'원칙은 2m 이상이에요. 4m 이상 접해야 하는 것은 연면적 합계 2천㎡(공장 3천㎡) 이상인 건축물이고, 이때 도로 너비는 6m 이상이어야 해요.',law:'건축법 제44조 제1항, 시행령 제28조 제2항'},
 {q:'근린생활시설군에 속하는 건축물을 영업시설군에 속하는 용도로 바꾸려면 허가를 받아야 한다.',a:'O',why:'영업시설군(5번)이 근린생활시설군(7번)보다 상위군이에요. 상위군으로 바꾸면 허가, 하위군으로 바꾸면 신고예요.',law:'건축법 제19조 제2항 · 제4항'},
 {q:'용적률을 산정할 때 지하층의 면적은 연면적에서 제외한다.',a:'O',why:'지하층, 지상층의 부속 주차장, 피난안전구역, 경사지붕 아래 대피공간 면적은 용적률을 셈할 때 빼요.',law:'건축법 시행령 제119조 제1항 제4호'},
 {q:'건축허가를 받은 날부터 1년 이내에 공사에 착수하지 않으면 허가권자는 그 허가를 취소해야 한다.',a:'X',why:'허가는 2년(공장은 3년)이에요. 1년은 건축신고의 효력이 없어지는 기간이에요.',law:'건축법 제11조 제7항 · 제14조 제5항'},
 {q:'오피스텔은 주택법상 주택이 아니라 준주택이다.',a:'O',why:'준주택은 기숙사, 다중생활시설, 노인복지주택, 오피스텔이에요.',law:'주택법 제2조 제4호, 시행령 제4조'},
 {q:'공동주택을 20세대 이상 건설하려면 사업계획승인을 받아야 한다.',a:'X',why:'사업계획승인은 원칙적으로 30세대 이상이에요. 20세대는 주택건설사업자 등록 기준(연간)이에요.',law:'주택법 제15조 · 시행령 제27조, 제4조 · 시행령 제14조'},
 {q:'조정대상지역은 국토교통부장관 또는 시 · 도지사가 지정한다.',a:'X',why:'조정대상지역은 국토교통부장관만 지정해요. 장관 또는 시 · 도지사가 지정하는 것은 투기과열지구예요.',law:'주택법 제63조의2 · 제63조'},
 {q:'전매 제한을 위반해 얻은 이익의 3배에 해당하는 금액이 3천만원을 넘으면, 벌금은 그 이익의 3배에 해당하는 금액 이하로 한다.',a:'O',why:'기본은 3년 이하의 징역 또는 3천만원 이하의 벌금이고, 이익의 3배가 3천만원을 넘으면 벌금 상한이 이익의 3배로 올라가요.',law:'주택법 제101조'}
];
function toolBuildingHousing({side,main}){
  const id='building-housing';
  lxShell({id,name:'건축부터 건설까지',side,main,steps:LX_BLD_STEPS.length,quiz:LX_BLD_QUIZ.length,glossary:LX_BLD_GLOSS,laws:['건축법','주택법','국토의 계획 및 이용에 관한 법률(용도지역별 상한)'],sections:[
   ['flow','한눈에 보기','한 채 짓기에서 여러 채 짓기까지',(box,ctx)=>{box.append(
     $('section',{class:'card panel'},$('h2',{text:'10초 요약'}),$('p',{class:'lx-lead',text:'집 한 채를 안전하게 짓는 규칙은 건축법, 수십 채를 지어 공급하는 규칙은 주택법이에요.'}),
       $('div',{class:'lx-acts'},$('div',null,$('span',{class:'tag gold',text:'1부'}),$('b',{text:'건축법 · 건축주'}),$('span',{class:'t1 muted',text:'대지와 도로 → 허가 · 신고 → 사용승인'})),
         $('div',null,$('span',{class:'tag gold',text:'2부'}),$('b',{text:'주택법 · 사업주체'}),$('span',{class:'t1 muted',text:'사업계획승인(30호 · 30세대) → 분양 → 사용검사'})))),
     lxStepper(id,LX_BLD_STEPS,ctx));}],
   ['build','건축법','판독기 · 대지와 도로 · 면적 계산기',(box)=>{let jt=store.get(id+'.jt','act');if(jt!=='use')jt='act';const jo=$('div'),jb=$('div',{class:'stack'});
     function drawJ(){jo.replaceChildren(jt==='use'?lxUseJudge(id):lxActJudge(id));}
     jb.append(segTabs([['act','공사 판독'],['use','용도변경 판독']],jt,k=>{jt=k;store.set(id+'.jt',k);drawJ();}),jo);drawJ();
     box.append(panel('건축 · 대수선 · 용도변경 판독기','상황을 고르면 무엇에 해당하는지와 근거 조문을 알려 드려요',jb),
       panel('허가와 신고','원칙은 허가, 작은 것은 신고',lxKv([['허가권자','특별자치시장 · 특별자치도지사 또는 시장 · 군수 · 구청장. 층수 21층 이상이거나 연면적 합계 10만㎡ 이상인 건축물을 특별시 · 광역시에 지으면 특별시장 · 광역시장. 공장 · 창고 등은 제외(제11조 제1항, 시행령 제8조)'],
         ['신고로 갈음','바닥면적 합계 85㎡ 이내의 증축 · 개축 · 재축 / 관리 · 농림 · 자연환경보전지역에서 연면적 200㎡ 미만이고 3층 미만인 건축 / 연면적 200㎡ 미만이고 3층 미만인 건축물의 대수선 / 주요구조부를 해체하지 않는 일정한 대수선 / 연면적 합계 100㎡ 이하 등 소규모 건축(제14조 제1항, 시행령 제11조)'],
         ['착수 기한','허가는 2년(공장 3년) 안에 착수하지 않으면 취소. 정당한 사유가 있으면 1년 범위에서 연장(제11조 제7항). 신고는 1년 안에 착수하지 않으면 효력 상실(제14조 제5항)'],
         ['사전결정','허가 신청 전에 그 대지에 지을 수 있는지 미리 물어볼 수 있어요. 통지받은 날부터 2년 안에 허가를 신청하지 않으면 효력이 없어져요(제10조)'],
         ['허가 제한','국토교통부장관이나 특별시장 · 광역시장 · 도지사가 2년 이내로 제한할 수 있고, 한 번만 1년 이내로 연장할 수 있어요(제18조)']])),
       panel('대지와 도로 · 건축선','길이 좁으면 내 땅이 물러나요',$('figure',{class:'lx-scene'},lxScene('setback'),$('figcaption',{text:'위에서 본 그림 · 너비 3m 도로의 중심선에서 2m 물러난 금색 선이 건축선이에요'})),
         lxList(['대지는 도로에 2m 이상 접해야 해요. 자동차만 다니는 도로는 빼요(제44조 제1항).','도로는 보행과 자동차 통행이 가능한 너비 4m 이상이어야 해요. 막다른 도로는 길이 10m 미만이면 2m, 10m 이상 35m 미만이면 3m, 35m 이상이면 6m(도시지역이 아닌 읍 · 면은 4m) 이상이에요(제2조 제1항 제11호, 시행령 제3조의3).',
           '건축선은 원칙적으로 대지와 도로의 경계선이에요. 소요 너비에 못 미치는 도로는 중심선에서 소요 너비의 2분의 1만큼 물러난 선이 건축선이에요(제46조 제1항).','물러난 부분은 대지면적을 셈할 때 빼요(시행령 제119조 제1항 제1호).','건축물과 담장은 건축선의 수직면을 넘을 수 없어요. 지표 아래 부분은 예외예요(제47조).']),
         lxSetback(id)),
       lxAreaCalc(id),
       panel('층수와 높이 세는 법','헷갈리기 쉬운 기본만 모았어요',lxList(['지하층은 층수에 넣지 않아요(시행령 제119조 제1항 제9호).','승강기탑 · 계단탑 · 옥탑 등 옥상 부분은 수평투영면적 합계가 건축면적의 8분의 1 이하이면 층수에 넣지 않아요. 사업계획승인 대상 공동주택 가운데 세대별 전용면적이 85㎡ 이하인 경우는 6분의 1 이하예요(같은 호).',
         '층 구분이 분명하지 않으면 높이 4m마다 한 층으로 봐요(같은 호).','부분마다 층수가 다르면 가장 많은 층수가 그 건축물의 층수예요(같은 호).','높이는 지표면에서 건축물 상단까지예요. 위 기준 이하인 옥상 부분은 그 높이가 12m를 넘는 부분만 높이에 넣어요(같은 항 제5호).',
         '지하층은 바닥이 지표면 아래에 있고, 바닥에서 지표면까지의 평균 높이가 그 층 높이의 2분의 1 이상인 층이에요(법 제2조 제1항 제5호).'])),
       lxNext('실제 지번과 건물로 확인해 보세요',[['land-proposal','지번 하나로 용도지역과 지을 수 있는 규모를 정리해요'],['ledger','건축물대장으로 용도 · 면적 · 위반 여부를 읽어요'],['yangsunghwa','위반건축물 대상 판정과 이행강제금을 견줘요'],['ys-sim','층별 면적을 넣어 양성화 전후를 3D로 봐요']]));}],
   ['house','주택법','주택 종류 · 조합 · 지정 제도 · 전매 벌금',(box)=>{let un=store.get(id+'.un','local');if(!LX_UNION[un])un='local';const uo=$('div',{class:'stack'});
     function drawU(){const m=LX_UNION[un];uo.replaceChildren($('p',{class:'lx-lead',text:m.one}),lxKv(m.rows));}
     const uc=chips('주택조합 종류',[['local','지역 · 직장'],['remodel','리모델링']],un,v=>{un=v;store.set(id+'.un',v);drawU();});drawU();
     box.append(panel('주택의 종류','이름은 같아도 법마다 묶는 방법이 달라요',lxKv([['단독주택','단독주택 · 다중주택 · 다가구주택(주택법 시행령 제2조). 다가구주택은 주택으로 쓰는 층이 3개 층 이하, 바닥면적 합계 660㎡ 이하, 19세대 이하예요(건축법 시행령 별표 1)'],
         ['공동주택','아파트(주택으로 쓰는 층 5개 층 이상) · 연립주택(4개 층 이하, 1개 동 바닥면적 합계 660㎡ 초과) · 다세대주택(4개 층 이하, 660㎡ 이하)(주택법 시행령 제3조, 건축법 시행령 별표 1)'],
         ['다가구와 다세대','다가구주택은 단독주택이라 건물 전체가 하나의 소유 단위이고, 다세대주택은 공동주택이라 세대마다 따로 소유해요'],['준주택','기숙사 · 다중생활시설 · 노인복지주택 · 오피스텔(주택법 제2조 제4호, 시행령 제4조)'],
         ['국민주택규모','주거전용면적 85㎡ 이하. 수도권을 제외한 도시지역이 아닌 읍 · 면 지역은 100㎡ 이하(제2조 제6호)'],['도시형 생활주택','300세대 미만의 국민주택규모 주택으로 도시지역에 짓는 주택(제2조 제20호). 세부 유형과 면적 기준은 최근 개정이 있었으니 현행 시행령 제10조를 확인해 주세요']])),
       panel('등록과 사업계획승인','20은 등록, 30은 승인',lxKv([['주택건설사업 등록','연간 단독주택 20호, 공동주택 20세대(도시형 생활주택은 30세대) 이상을 짓거나 연간 1만㎡ 이상 대지를 조성하려면 국토교통부장관에게 등록(제4조, 시행령 제14조)'],
         ['사업계획승인 대상','단독주택 30호 이상, 공동주택 30세대 이상, 대지조성 1만㎡ 이상. 일부 단독주택 · 한옥 · 단지형 연립 · 다세대 등은 50호 · 50세대가 기준이에요(제15조, 시행령 제27조)'],
         ['승인권자','대지면적 10만㎡ 이상: 시 · 도지사 또는 대도시 시장 / 10만㎡ 미만: 특별시장 · 광역시장 · 특별자치시장 · 특별자치도지사 또는 시장 · 군수(제15조 제1항)'],
         ['착공 기한','승인받은 날부터 5년 안에 공사를 시작해야 해요. 정당한 사유가 있으면 1년 범위에서 연장할 수 있어요(제16조)'],['다 지으면','시장 · 군수 · 구청장의 사용검사를 받아요. 받기 전에는 주택을 쓸 수 없어요(제49조)']])),
       panel('주택조합','종류를 누르면 요건이 바뀌어요',uc.el,uo),
       panel('리모델링','다시 짓지 않고 고쳐서 늘려요',lxKv([['뜻','건축물의 노후화 억제나 기능 향상을 위해 대수선하거나 증축하는 것(제2조 제25호)'],['증축할 수 있는 때','사용검사일 또는 사용승인일부터 15년이 지난 공동주택. 15년 이상 20년 미만에서 시 · 도 조례가 따로 정하면 그 연수(제2조 제25호 나목)'],
         ['늘릴 수 있는 면적','각 세대 주거전용면적의 30% 이내. 주거전용면적이 85㎡ 미만인 세대는 40% 이내(제2조 제25호 나목)'],['세대수 증가','늘린 면적 범위에서 기존 세대수의 15% 이내로 세대수를 늘릴 수 있어요(제2조 제25호 다목)'],
         ['수직증축','기존 층수가 15층 이상이면 3개 층, 14층 이하이면 2개 층까지(시행령 제13조)']])),
       $('h2',{class:'lx-h',text:'누가 지정하고, 어떤 효과가 생기고, 어기면 어떻게 되나'}),
       lxTriple('투기과열지구','집값이 물가보다 훨씬 빨리 오르고 투기가 걱정되는 곳이에요.',[['누가 지정',['국토교통부장관 또는 시 · 도지사가 주거정책심의위원회 심의를 거쳐 지정 · 해제해요(제63조 제1항).','장관이 지정하면 시 · 도지사의 의견을 듣고, 시 · 도지사가 지정하면 장관과 협의해요(제63조).']],
         ['효과',['그 지구에서 건설 · 공급되는 주택과 입주자로 선정된 지위의 전매가 제한돼요(제64조 제1항).','재건축은 조합설립인가 뒤, 재개발은 관리처분계획인가 뒤에 산 사람은 원칙적으로 조합원이 될 수 없어요(도시 및 주거환경정비법 제39조 제2항).']],
         ['어기면',['전매 제한 위반: 3년 이하의 징역 또는 3천만원 이하의 벌금. 이익의 3배가 3천만원을 넘으면 그 3배 이하의 벌금(제101조).']]]),
       lxTriple('조정대상지역','분양이 과열됐거나, 거꾸로 거래가 얼어붙은 곳이에요. 과열지역과 위축지역으로 나뉘어요.',[['누가 지정',['국토교통부장관이 주거정책심의위원회 심의를 거쳐 지정해요. 미리 시 · 도지사의 의견을 들어요(제63조의2).','시 · 도지사나 시장 · 군수 · 구청장이 해제를 요청하면 장관은 40일 안에 해제 여부를 정해 알려요(제63조의2).']],
         ['효과',['그 지역에서 건설 · 공급되는 주택의 전매가 제한돼요(제64조 제1항).','세금과 대출에 관한 규제는 세법과 금융 규정이 따로 정해요.']],['어기면',['전매 제한 위반 벌칙은 투기과열지구와 같아요(제101조).']]]),
       lxTriple('분양가상한제','분양가격을 택지비와 건축비를 더한 금액 이하로 묶는 제도예요.',[['누가 지정',['공공택지에서 공급하는 공동주택은 그대로 적용돼요(제57조 제1항).','공공택지가 아닌 택지는 국토교통부장관이 주거정책심의위원회 심의를 거쳐 지정한 지역에 적용돼요(제57조 제1항 · 제58조).','도시형 생활주택 등 일부는 적용하지 않아요(제57조).']],
         ['효과',['분양가격 = 택지비 + 건축비 이하(제57조).','시장 · 군수 · 구청장이 분양가심사위원회를 두어 심사해요(제59조).','전매가 제한되고(제64조 제1항), 거주의무가 붙을 수 있어요(제57조의2). 기간은 현행 조문을 확인해 주세요.']],
         ['어기면',['상한을 넘겨 공급하면 2년 이하의 징역 또는 2천만원 이하의 벌금(제102조).','전매 제한 위반 벌칙은 위와 같아요(제101조).']]]),
       lxResale(id),
       $('p',{class:'hint warn',text:'전매 제한 기간(시행령 별표 3), 거주의무 기간, 청약 재당첨 제한, 리모델링 동의율은 자주 바뀌는 숫자라 여기에 적지 않았어요. 현행 조문으로 확인해 주세요.'}),
       lxNext('분양 단지를 실제 숫자로 따져 보세요',[['presale','분양가를 주변 실거래와 견주고 청약 가점을 계산해요'],['tax','취득세 · 양도소득세를 계산해요']]));}],
   ['memo','비교 · 암기','가림막 표 · 카드 · OX 퀴즈',(box,ctx)=>{box.append(
     lxCover('건축법 대 주택법','가림막을 켜고 칸을 눌러 가며 스스로 확인해 보세요',['비교 기준','건축법','주택법'],LX_BLD_CMP),
     lxCards('암기 카드','앞면을 보고 답을 떠올린 뒤 눌러서 확인해요',LX_BLD_CARDS),lxQuiz('OX 퀴즈 10문항',LX_BLD_QUIZ,ctx));}]
  ]});
}
defTool({id:'building-housing',name:'건축부터 건설까지',icon:'ruler',desc:'건축법 · 주택법을 판독기 · 면적 계산기 · 퀴즈로 익힙니다.',
  src:'건축법 · 주택법(입문 요약)',kw:'공법 건축법 주택법 건축허가 건축신고 대수선 용도변경 시설군 건폐율 용적률 건축선 사업계획승인 주택조합 리모델링 투기과열지구 조정대상지역 분양가상한제 전매 공인중개사 시험 학습 퀴즈 집 채 공급',render:toolBuildingHousing});
