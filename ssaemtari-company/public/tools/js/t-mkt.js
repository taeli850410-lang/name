/* ==========================================================================
   마케팅 서비스 · 매물광고지 만들기(flyer) / K-image notebook(k-image)
   - 최상위 이름은 mk 접두사, CSS는 .mk- (css/t-mkt.css)
   - 그림은 모두 이 브라우저의 캔버스에서만 만든다. 어디로도 보내지 않는다.
   ========================================================================== */

/* ---------- 광고지: 고를 것들 ---------- */
/* 색: p 주색, d 짙은 색, t 옅은 바탕, on 주색 위 글자, a 흰 바탕 위 강조 글자 */
const mkPAL=[
  ['gold','금색',{p:'#8F6B24',d:'#5A4212',t:'#F6F0E2',on:'#FFFFFF',a:'#8F6B24'}],
  ['navy','네이비',{p:'#1F3A5F',d:'#12243D',t:'#E9EEF5',on:'#FFFFFF',a:'#1F3A5F'}],
  ['green','그린',{p:'#1F6B4F',d:'#124331',t:'#E6F2EC',on:'#FFFFFF',a:'#1F6B4F'}],
  ['burgundy','버건디',{p:'#7A2335',d:'#4E1421',t:'#F6E8EB',on:'#FFFFFF',a:'#7A2335'}],
  ['charcoal','차콜',{p:'#2B2B2B',d:'#111111',t:'#EEEEEC',on:'#FFFFFF',a:'#2B2B2B'}],
  ['sky','스카이',{p:'#1F6FA8',d:'#144B73',t:'#E6F1F9',on:'#FFFFFF',a:'#1F6FA8'}],
  ['beige','베이지',{p:'#DCC8A6',d:'#6F5632',t:'#FAF5EC',on:'#2B2118',a:'#6F5632'}],
  ['orange','오렌지',{p:'#C4551A',d:'#863A10',t:'#FCEDE3',on:'#FFFFFF',a:'#B84D15'}],
  ['plum','플럼',{p:'#5B3E8C',d:'#3A2660',t:'#EFEAF7',on:'#FFFFFF',a:'#5B3E8C'}],
  ['teal','청록',{p:'#17717A',d:'#0D4A50',t:'#E3F2F3',on:'#FFFFFF',a:'#17717A'}]];
const mkDESIGN=[['classic','클래식'],['modern','모던'],['bold','볼드'],['minimal','미니멀'],['magazine','매거진'],['card','카드']];
const mkSIZE=[['45','4:5',1080,1350],['11','1:1',1080,1080],['916','9:16',1080,1920],['long','세로 길게',1080,2400]];
const mkTPL=[['table','평형별 매물 표'],['new','새로 나온 매물'],['complex','단지 매물 현황'],['desc','평형별 설명글'],['single','매물 한 건']];
const mkKIND=['매매','전세','월세','단기임대'];
const mkTYPE=['아파트','오피스텔','빌라 · 연립','단독 · 다가구','상가','사무실','공장 · 창고','토지','건물'];
const mkINK='#1B1A18',mkSUB='#5B564E',mkHAIR='#E2DDD3';
/* 줄 하나 = 매물 한 건. 값은 모두 글자 */
const mkFIELDS=[['name','단지 · 건물 이름 또는 소재지','예) ○○동 ○○아파트'],['area','전용면적 ㎡','84.6'],['floor','층 / 전체 층','12 / 20'],['dir','방향','남향'],['rooms','방 / 욕실','3 / 2'],
  ['price','가격 · 보증금 (만원)','98000'],['rent','월세 (만원)',''],['fee','관리비 (만원)','18'],['move','입주 가능일','협의'],['park','주차 대수','세대당 1.2대'],['year','사용승인 연도','2015'],['feat','특징 한 줄','역 걸어서 5분 · 초등학교 앞']];
const mkNewRow=o=>Object.assign({id:uid(),kind:'매매',type:'아파트',name:'',area:'',floor:'',dir:'',rooms:'',price:'',rent:'',fee:'',move:'',park:'',year:'',feat:'',desc:''},o||{});
/* 예시 줄: 꾸며 낸 것. 실제 단지 · 주소가 아니다 */
const mkSample=()=>[
  {kind:'매매',area:'59.9',floor:'7 / 20',dir:'남동향',rooms:'3 / 1',price:'78000',feat:'역 걸어서 5분 · 올수리',desc:'방 3개에 거실이 넓게 빠진 구조예요. 지난해 욕실과 주방을 새로 고쳤어요.'},
  {kind:'매매',area:'84.6',floor:'12 / 20',dir:'남향',rooms:'3 / 2',price:'98000',feat:'초등학교 앞 · 앞이 트인 동',desc:'거실과 방 2개가 남쪽을 보는 판상형이에요. 낮 내내 해가 들고 맞바람이 잘 통해요.'},
  {kind:'전세',area:'84.6',floor:'5 / 20',dir:'남향',rooms:'3 / 2',price:'55000',feat:'바로 입주 · 도배 새로 함',desc:''},
  {kind:'월세',area:'59.9',floor:'15 / 20',dir:'동향',rooms:'3 / 1',price:'10000',rent:'180',feat:'높은 층 · 시스템 에어컨',desc:''},
  {kind:'매매',area:'114.2',floor:'18 / 20',dir:'남향',rooms:'4 / 2',price:'135000',feat:'단지 가운데 동 · 창고 있음',desc:'방 4개라 서재나 드레스룸을 따로 둘 수 있어요. 주방 옆에 다용도실이 있어요.'}
].map(o=>mkNewRow(Object.assign({type:'아파트',name:'예시아파트',fee:'18',move:'협의',park:'세대당 1.2대',year:'2015'},o)));
const mkFromListing=l=>mkNewRow({kind:l.kind||'매매',type:l.type||'아파트',name:l.addr||'',area:l.area||'',floor:l.floor||'',dir:l.dir||'',rooms:l.rooms||'',price:l.price||'',rent:l.rent||'',fee:l.fee||'',move:l.move||'',park:l.park||'',year:l.year||'',
  feat:String(l.feat||'').split('\n').map(s=>s.trim()).filter(Boolean).slice(0,3).join(' · ')});

/* ---------- 광고지: 글자 만들기 ---------- */
const mkNum=v=>{const n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:0;};
function mkPrice(r){const p=mkNum(r.price),m=mkNum(r.rent);
  if(r.kind==='월세'||r.kind==='단기임대')return (p?eok(p):'보증금 없음')+' / 월 '+(m?cnt(m)+'만':'협의');
  return p?eok(p):'가격 협의';}
const mkArea=r=>{const a=mkNum(r.area);return a?(r.type==='토지'?'면적 ':'전용 ')+(Math.round(a*10)/10)+'㎡':'';};
const mkAreaNum=r=>mkArea(r).replace(/^(전용|면적) /,'');
const mkAreaKey=r=>Math.round(mkNum(r.area));
const mkFloor=r=>r.floor?String(r.floor).replace(/\s+/g,'')+'층':'';
const mkRooms=r=>{if(!r.rooms)return '';const m=String(r.rooms).split('/').map(s=>s.trim());return m.length>1?'방 '+m[0]+' · 욕실 '+m[1]:'방 '+m[0];};
const mkSpec=r=>[mkArea(r),mkFloor(r),r.dir,mkRooms(r)].filter(Boolean).join(' · ');
/* 줄들의 이름이 하나면 그 이름, 여럿이면 앞에서부터 같은 낱말(동네 이름)만. 없으면 빈 글자 */
function mkBase(rows){const ns=[...new Set(rows.map(r=>String(r.name||'').trim()).filter(Boolean))];if(ns.length<2)return ns[0]||'';
  const tk=ns.map(n=>n.split(/\s+/));let i=0;while(i<tk[0].length&&tk.every(t=>t[i]===tk[0][i]))i++;return tk[0].slice(Math.max(0,i-2),i).join(' ');}
const mkMulti=rows=>new Set(rows.map(r=>String(r.name||'').trim())).size>1;
function mkAuto(S,rows){const n=(rows[0]&&rows[0].name)||'',base=mkBase(rows)||'우리 동네',r=rows[0]||{};
  return {title:{table:base+' 매물 안내',new:'새로 나온 매물',complex:base+' 매물 현황',desc:base+' 평형 안내',single:n||'매물 안내'}[S.tpl],
    sub:{table:'평형별로 한눈에 정리했어요',new:rows.length?rows.length+'건이 새로 나왔어요':'새 매물을 알려 드려요',complex:'지금 나와 있는 매물이에요',desc:'평형마다 특징을 적었어요',single:[r.type,mkArea(r)].filter(Boolean).join(' · ')}[S.tpl],
    cta:'편하게 문의해 주세요'};}
/* 광고 글에 적는 가격: 거래 형태를 붙여 적는다 */
function mkPriceText(r){const p=mkNum(r.price),m=mkNum(r.rent);
  if(r.kind==='월세'||r.kind==='단기임대')return '보증금 '+(p?eok(p):'없음')+' / 월세 '+(m?cnt(m)+'만':'협의');
  return p?(r.kind==='전세'?'전세 보증금 ':'매매가 ')+eok(p):'가격 협의';}
function mkAdText(S,rows,O){const A=mkAuto(S,rows),out=[S.title||A.title,S.sub||A.sub,''];
  rows.forEach((r,i)=>{out.push((i+1)+'. ['+r.kind+'] '+[r.type,r.name,mkSpec(r)].filter(Boolean).join(' · '));
    out.push('   '+[mkPriceText(r),r.move?'입주 '+r.move:'',r.fee?'관리비 '+r.fee+'만':'',r.park?'주차 '+r.park:'',r.year?'사용승인 '+r.year+'년':''].filter(Boolean).join(' · '));
    if(r.feat)out.push('   '+r.feat);if(r.desc)out.push('   '+r.desc);});
  out.push('',[O.office,O.name?'대표 '+O.name:'',S.regno?'등록번호 '+S.regno:''].filter(Boolean).join(' · '),[O.addr,O.phone].filter(Boolean).join(' · '),S.cta||A.cta);
  return out.filter((l,i,a)=>l!==''||a[i-1]!=='').join('\n').trim();}
/* 표시 · 광고에 꼭 적을 것 가운데 빠진 것 */
function mkMissing(S,rows,O){const office=[];
  if(!O.office)office.push('중개사무소 명칭');if(!O.addr)office.push('중개사무소 소재지');if(!O.phone)office.push('연락처');if(!S.regno)office.push('등록번호');if(!O.name)office.push('개업공인중개사 성명');
  const items=[];
  if(S.online)rows.forEach((r,i)=>{const m=[];
    if(!r.name)m.push('소재지');if(!mkNum(r.area))m.push('면적');if(!mkNum(r.price)&&!mkNum(r.rent))m.push('가격');if(!r.type)m.push('종류');if(!r.kind)m.push('거래 형태');
    if(r.type!=='토지'){if(!/\//.test(r.floor||''))m.push('총 층수');if(!r.year)m.push('사용승인일');if(!r.dir)m.push('방향');if(!/\//.test(r.rooms||''))m.push('방 · 욕실 수');if(!r.move)m.push('입주 가능일');if(!r.park)m.push('주차 대수');if(!r.fee)m.push('관리비');}
    if(m.length)items.push([i+1,r,m]);});
  return {office,items};}

/* ---------- 광고지: 캔버스 글자 부품 ---------- */
function mkClip(g,text,maxW){text=String(text==null?'':text);if(g.measureText(text).width<=maxW)return text;let t=text;while(t.length>1&&g.measureText(t+'…').width>maxW)t=t.slice(0,-1);return t+'…';}
/* 한 줄 글자. 폭에 안 맞으면 minPx까지 줄이고, 그래도 넘치면 말줄임. align: left | right | center (x는 기준점) */
function mkOne(g,text,x,y,maxW,px,w,color,align,minPx){text=String(text==null?'':text);let s=px;const lo=minPx||Math.max(16,Math.round(px*.7));
  for(;;){g.font=cvFont(s,w);if(g.measureText(text).width<=maxW||s<=lo)break;s-=1;}
  g.fillStyle=color;g.textAlign=align||'left';g.fillText(mkClip(g,text,maxW),x,y+(px-s)*.5);g.textAlign='left';return s;}
/* 낱말 단위 줄바꿈(낱말이 폭보다 길면 글자 단위) */
function mkWrap(g,text,maxW,maxLines){const out=[];
  for(const para of String(text==null?'':text).split('\n')){let line='';
    for(const w of para.split(/(\s+)/)){if(!w)continue;
      if(g.measureText(line+w).width<=maxW){line+=w;continue;}
      if(line.trim()){out.push(line.replace(/\s+$/,''));line='';}
      if(/^\s+$/.test(w))continue;
      if(g.measureText(w).width<=maxW){line=w;continue;}
      for(const ch of w){if(g.measureText(line+ch).width>maxW&&line){out.push(line);line=ch;}else line+=ch;}}
    out.push(line.replace(/\s+$/,''));}
  while(out.length>1&&!out[out.length-1])out.pop();
  if(maxLines&&out.length>maxLines){const cut=out.slice(0,Math.max(1,maxLines));let last=cut[cut.length-1];last=last.replace(/[\s.,·]+$/,'');while(last.length>1&&g.measureText(last+'…').width>maxW)last=last.slice(0,-1);cut[cut.length-1]=last+'…';return cut;}
  return out;}
function mkPara(g,text,x,y,maxW,px,w,color,lh,maxLines,align){g.font=cvFont(px,w);g.fillStyle=color;const ls=mkWrap(g,text,maxW,maxLines);g.textAlign=align||'left';ls.forEach((l,i)=>g.fillText(l,x,y+i*lh));g.textAlign='left';return y+ls.length*lh;}
/* 제목: 줄 수 안에 들어올 때까지 글자를 줄인다 */
function mkTitleFit(g,text,maxW,px,minPx,w,maxLines){let s=px,ls;for(;;){g.font=cvFont(s,w);ls=mkWrap(g,text,maxW);if(ls.length<=maxLines||s<=minPx)break;s-=4;}
  s=Math.max(s,minPx);g.font=cvFont(s,w);ls=mkWrap(g,text,maxW,maxLines);const lh=Math.round(s*1.2);return {s,w,ls,lh,h:ls.length*lh};}
function mkTitleDraw(g,T,x,y,color,align){g.font=cvFont(T.s,T.w);g.fillStyle=color;g.textAlign=align||'left';T.ls.forEach((l,i)=>g.fillText(l,x,y+i*T.lh));g.textAlign='left';return y+T.h;}
/* 한 줄에 맞게 줄이고, 그래도 넘치면 줄을 나눈다(사무소 이름 · 주소처럼 잘리면 안 되는 글) */
function mkFitLines(g,text,maxW,px,w,minPx,maxLines){let p=px,ls=[text];for(;p>minPx;p--){g.font=cvFont(p,w);if(g.measureText(text).width<=maxW)break;}
  g.font=cvFont(p,w);if(g.measureText(text).width>maxW){for(p=Math.max(minPx,px-4);;p--){g.font=cvFont(p,w);if(mkWrap(g,text,maxW).length<=maxLines||p<=minPx)break;}ls=mkWrap(g,text,maxW,maxLines);}
  const lh=Math.round(p*1.3);return {px:p,w,ls,lh,h:ls.length*lh-(lh-p)};}
const mkRect=(g,x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
const mkBox=(g,x,y,w,h,r,color)=>{g.fillStyle=color;cvRound(g,x,y,w,h,r);g.fill();};
function mkTag(g,text,x,y,px,bg,fg){g.font=cvFont(px,700);const w=g.measureText(text).width+px*1.1,h=Math.round(px*1.7);mkBox(g,x,y,w,h,6,bg);g.fillStyle=fg;g.fillText(text,x+px*.55,y+(h-px)/2-1);return w;}

/* ---------- 광고지: 본문 틀 5종 ---------- */
/* z = {x,y,w,h} 본문 칸, C = {P 색, card 카드형, head 표 머리 채움, title 머리 제목}. 그린 내용의 아래 끝 y를 돌려준다.
   여기서는 기준 크기로만 그리고, 칸이 남으면 mkBodyPlan이 통째로 키워서(배율 u) 채운다 */
function mkBodyEmpty(g,z,color){g.font=cvFont(30,500);g.fillStyle=color||mkSUB;g.textAlign='center';g.fillText('매물 항목을 넣어 주세요',z.x+z.w/2,z.y+z.h/2-15);g.textAlign='left';}
function mkMore(g,z,y,n,C){if(n>0)mkOne(g,'이 밖에 '+n+'건이 더 있어요. 전화로 물어봐 주세요',z.x+z.w/2,y,z.w,24,600,C.more||C.P.a,'center',18);}
function mkBodyTable(g,z,rows,C){const multi=mkMulti(rows);
  const cols=multi?[['이름',.27,r=>r.name||r.type],['면적',.17,r=>mkAreaNum(r)],['거래',.14,r=>r.kind],['층',.14,r=>mkFloor(r)],['가격',.28,mkPrice]]
    :[[rows.some(r=>r.type==='토지')?'면적':'전용면적',.22,r=>mkAreaNum(r)],['거래',.13,r=>r.kind],['층',.17,r=>mkFloor(r)],['방향',.16,r=>r.dir],['가격',.32,mkPrice]];
  const list=[...rows].sort((a,b)=>mkNum(a.area)-mkNum(b.area)||mkKIND.indexOf(a.kind)-mkKIND.indexOf(b.kind));
  const hh=62,avail=z.h-hh,minH=58;let n=list.length,more=0;
  if(n*minH>avail){n=Math.max(1,Math.floor((avail-48)/minH));more=list.length-n;}
  const rh=Math.min(92,Math.floor((avail-(more?48:0))/n)),px=rh>=74?30:rh>=64?27:24,cp=z.w<700?12:18;
  if(C.head)mkBox(g,z.x,z.y,z.w,hh,8,C.P.p);else mkRect(g,z.x,z.y+hh-3,z.w,3,C.P.a);
  let x=z.x;cols.forEach(([l,f],i)=>{const cw=z.w*f,last=i===cols.length-1;mkOne(g,l,last?x+cw-cp:x+cp,z.y+(hh-24)/2,cw-cp*1.6,24,700,C.head?C.P.on:C.P.a,last?'right':'left',18);x+=cw;});
  list.slice(0,n).forEach((r,ri)=>{const y=z.y+hh+ri*rh;if(ri%2===1)mkRect(g,z.x,y,z.w,rh,C.P.t);mkRect(g,z.x,y+rh-1,z.w,1,mkHAIR);
    let cx=z.x;cols.forEach(([l,f,get],i)=>{const cw=z.w*f,last=i===cols.length-1,v=get(r)||'–',fw=last?800:i===0?700:500,lo=Math.max(19,px-8);
      if(!(multi&&i===0)){g.font=cvFont(lo,fw);if(g.measureText(v).width>cw-cp*1.6)C.tight=true;}
      mkOne(g,v,last?cx+cw-cp:cx+cp,y+(rh-px)/2,cw-cp*1.6,last?px+4:px,fw,last?C.P.a:mkINK,last?'right':'left',last?Math.max(15,px-13):lo);cx+=cw;});});
  if(more){C.cut=true;mkMore(g,z,z.y+hh+n*rh+12,more,C);}if(rh<66)C.tight=true;
  return z.y+hh+n*rh+(more?48:0);}
/* 「전용 · 층 · 방향 · 방」을 마디 단위로 줄에 담는다. 줄 수를 넘는 마디는 뺀다. 26→22px로 줄여 보며 다 들어가는 크기를 고른다 */
function mkSpecLines(g,r,maxW,maxLines){const parts=[mkArea(r),mkFloor(r),r.dir,mkRooms(r)].filter(Boolean);let best=null;
  for(const px of [26,24,22]){g.font=cvFont(px,500);const out=[];let line='',used=0;
    for(const p of parts){const t=line?line+' · '+p:p;if(!line||g.measureText(t).width<=maxW){line=t;}else{out.push(line);line=p;if(out.length>=maxLines){line='';break;}}used++;}
    if(line&&out.length<maxLines)out.push(line);best={px,ls:out};if(used===parts.length&&out.length<=maxLines)break;}
  return best||{px:26,ls:[]};}
function mkBodyNew(g,z,rows,C){const gap=C.card?18:0,minH=112,maxH=rows.some(r=>r.feat)?236:202;let n=rows.length,more=0;
  if(n*(minH+gap)-gap>z.h){n=Math.max(1,Math.floor((z.h-48+gap)/(minH+gap)));more=rows.length-n;}
  const ih=Math.min(maxH,Math.floor((z.h-(more?48:0)+gap)/n)-gap),inner=C.card?28:6,compact=ih<152;
  rows.slice(0,n).forEach((r,i)=>{const y=z.y+i*(ih+gap);
    if(C.card)mkBox(g,z.x,y,z.w,ih,18,'#FFFFFF');else mkRect(g,z.x,y+ih-1,z.w,1,mkHAIR);
    const x=z.x+inner,w=z.w-inner*2,price=mkPrice(r),move=r.move?'입주 '+r.move:'',ppx=compact?42:50;
    g.font=cvFont(ppx,800);let pw=g.measureText(price).width;if(move){g.font=cvFont(24,500);pw=Math.max(pw,g.measureText(move).width);}
    pw=Math.min(pw+6,w*.46);const tw=w-pw-24;
    if(compact){let ty=y+Math.max(8,(ih-76)/2);
      const tgw=mkTag(g,r.kind,x,ty+1,21,C.P.p,C.P.on);mkOne(g,r.name||r.type||'매물',x+tgw+12,ty,tw-tgw-12,34,800,mkINK,'left',24);ty+=48;
      const s1=mkSpecLines(g,r,tw,1);if(s1.ls[0])mkOne(g,s1.ls[0],x,ty+(26-s1.px)/2,tw,s1.px,500,mkSUB,'left',18);
      mkOne(g,price,x+w,y+ih/2-(move?36:22),pw,ppx,800,C.P.a,'right',26);if(move)mkOne(g,move,x+w,y+ih/2+14,pw,22,500,mkSUB,'right',18);return;}
    const nm=r.name||r.type||'매물',maxL0=Math.max(1,Math.floor((ih-110)/34));g.font=cvFont(38,800);let nl=null;
    if(maxL0>=2&&g.measureText(nm).width>tw*1.2){g.font=cvFont(32,800);nl=mkWrap(g,nm,tw,2);if(nl.length<2)nl=null;}
    const maxL=nl?maxL0-1:maxL0,sp=mkSpecLines(g,r,tw,Math.min(2,maxL)),ls=maxL>sp.ls.length&&r.feat?[...sp.ls,r.feat]:sp.ls,nh=nl?88:50;
    let ty=y+Math.max(12,(ih-(44+nh+ls.length*34-8))/2);
    const tgw=mkTag(g,r.kind,x,ty,21,C.P.p,C.P.on);mkOne(g,r.type||'',x+tgw+12,ty+6,tw-tgw-12,24,600,mkSUB);ty+=44;
    if(nl){g.font=cvFont(32,800);g.fillStyle=mkINK;nl.forEach((l,j)=>g.fillText(l,x,ty+j*40));}else mkOne(g,nm,x,ty,tw,38,800,mkINK,'left',30);ty+=nh;
    ls.forEach((l,j)=>mkOne(g,l,x,ty+j*34,tw,j<sp.ls.length?sp.px:26,500,mkSUB,'left',18));
    mkOne(g,price,x+w,y+ih/2-(move?40:26),pw,ppx,800,C.P.a,'right',28);if(move)mkOne(g,move,x+w,y+ih/2+22,pw,24,500,mkSUB,'right',18);});
  const end=z.y+n*(ih+gap)-gap;if(more){C.cut=true;mkMore(g,z,end+14,more,C);}if(ih<164)C.tight=true;
  return end+(more?48:0);}
function mkBodyComplex(g,z,rows,C){let kinds=mkKIND.filter(k=>rows.some(r=>r.kind===k));const all=!kinds.length,multi=mkMulti(rows);if(all)kinds=['매물'];
  const of=k=>all?rows:rows.filter(r=>r.kind===k),rich=z.h>=620,th=rich?146:108,gap=14,tw=(z.w-gap*(kinds.length-1))/kinds.length;
  kinds.forEach((k,i)=>{const rs=of(k),ps=rs.map(r=>mkNum(r.price)).filter(Boolean),x=z.x+i*(tw+gap);
    mkBox(g,x,z.y,tw,th,14,C.P.t);mkOne(g,k,x+20,z.y+16,tw-40,24,700,C.P.a,'left',18);
    mkOne(g,rs.length+'건',x+20,z.y+46,tw-40,44,800,mkINK,'left',28);
    if(rich&&ps.length)mkOne(g,Math.min(...ps)!==Math.max(...ps)?eok(Math.min(...ps))+' ~ '+eok(Math.max(...ps)):eok(ps[0]),x+20,z.y+104,tw-40,22,500,mkSUB,'left',15);});
  let y=z.y+th+24;const avail=z.y+z.h-y,lines=rows.length+kinds.length,minH=46;let lh=Math.min(68,Math.floor(avail/lines)),cap=Infinity,more=0;
  if(lh<minH){lh=minH;const room=Math.floor((avail-48)/lh)-kinds.length;cap=Math.max(1,Math.ceil(room/Math.max(1,kinds.length)));}
  const px=lh>=60?28:24;
  kinds.forEach(k=>{const rs=of(k).sort((a,b)=>mkNum(a.area)-mkNum(b.area));if(y+lh*2>z.y+z.h-(cap<Infinity?44:0)+2){more+=rs.length;return;}
    mkOne(g,k,z.x,y+(lh-px)/2,z.w,px,800,C.P.a);mkRect(g,z.x,y+lh-2,z.w,2,C.P.a);y+=lh;
    rs.forEach((r,i)=>{if(i>=cap||y+lh>z.y+z.h-(cap<Infinity?44:0)+2){more++;return;}
      const mid=(multi?[mkArea(r),mkFloor(r),r.dir]:[mkFloor(r),r.dir,r.feat]).filter(Boolean).join(' · ');
      mkOne(g,multi?(r.name||r.type):(mkArea(r)||r.name||r.type),z.x+6,y+(lh-px)/2,z.w*(mid?(multi?.33:.27):.4),px,700,mkINK,'left',18);
      if(mid)mkOne(g,mid,z.x+z.w*(multi?.36:.3),y+(lh-px+2)/2,z.w*(multi?.36:.42),px-2,500,mkSUB,'left',px-6);
      mkOne(g,mkPrice(r),z.x+z.w-6,y+(lh-px)/2,z.w*(mid?.26:.55),px+2,800,mkINK,'right',17);mkRect(g,z.x,y+lh-1,z.w,1,mkHAIR);y+=lh;});});
  if(more){C.cut=true;mkMore(g,z,Math.min(y+12,z.y+z.h-34),more,C);y+=48;}if(lh<54)C.tight=true;
  return Math.min(y,z.y+z.h);}
function mkBodyDesc(g,z,rows,C){const groups=[],multi=mkMulti(rows);(multi?rows:[...rows].sort((a,b)=>mkNum(a.area)-mkNum(b.area))).forEach(r=>{const k=mkAreaKey(r),key=(multi?String(r.name||'').trim()+'|':'')+k,gk=groups.find(x=>x.key===key);if(gk)gk.rs.push(r);else groups.push({k,key,rs:[r]});});
  const pad=C.card?26:24,gap=C.card?18:0,inner=C.card?28:4,w=z.w-inner*2,LH=40;g.font=cvFont(28,500);
  const info=groups.map(gr=>{const r0=gr.rs.find(r=>r.desc)||gr.rs[0],spec=[mkFloor(r0),r0.dir,mkRooms(r0)].filter(Boolean).join(' · '),
    text=[r0.desc,gr.rs.map(r=>r.feat).filter(Boolean).filter((v,j,a)=>a.indexOf(v)===j).join(' · ')].filter(Boolean).join('\n');return {gr,spec,text,L:text?mkWrap(g,text,w).length:0};});
  let n=info.length,cap=8,more=0;const hOf=it=>{const L=Math.min(it.L,cap);return pad+58+(it.spec?40:0)+(L?L*LH+4:0)+pad-8;},total=()=>info.slice(0,n).reduce((s,it)=>s+hOf(it)+gap,0)-gap+(more?48:0);
  while(total()>z.h&&cap>1)cap--;
  while(total()>z.h&&n>1){n--;more=groups.slice(n).reduce((s,x)=>s+x.rs.length,0);}
  while(cap<8&&info.slice(0,n).some(it=>it.L>cap)){cap++;if(total()>z.h){cap--;break;}}
  let y=z.y;info.slice(0,n).forEach((it,i)=>{const gr=it.gr,bh=hOf(it),x=z.x+inner;
    if(C.card)mkBox(g,z.x,y,z.w,bh,18,'#FFFFFF');else if(i)mkRect(g,z.x,y,z.w,1,mkHAIR);
    let ty=y+pad;mkRect(g,x,ty+4,8,36,C.P.a);
    const r1=gr.rs[0],at=gr.k?(r1.type==='토지'?'면적 ':'전용 ')+gr.k+'㎡':'';
    const head=multi?[r1.name||r1.type,at].filter(Boolean).join(' · '):(at||r1.name||r1.type),hmax=w*(multi?.64:.42)-24;g.font=cvFont(42,800);const hw=Math.min(g.measureText(head).width,hmax);
    mkOne(g,head,x+24,ty,hmax,42,800,mkINK,'left',multi?24:26);
    const sum=mkKIND.map(k=>{const ps=gr.rs.filter(r=>r.kind===k);return ps.length?k+' '+mkPrice(ps[0])+(ps.length>1?' 외':''):'';}).filter(Boolean).join('  ·  ');
    mkOne(g,sum,x+w,ty+6,w-24-hw-28,30,800,C.P.a,'right',18);ty+=58;
    if(it.spec){mkOne(g,it.spec,x,ty,w,26,600,mkSUB,'left',20);ty+=40;}
    if(it.text)mkPara(g,it.text,x,ty,w,28,500,mkINK,LH,Math.min(it.L,cap));
    y+=bh+gap;});
  y-=gap;if(more){C.cut=true;mkMore(g,z,y+14,more,C);y+=48;}if(info.slice(0,n).some(it=>it.L>cap))C.cut=true;
  return y;}
function mkBodySingle(g,z,rows,C){const r=rows[0],bot=z.y+z.h;let y=z.y+(C.card?8:0);const x=z.x,w=z.w,tight=z.h<560;if(tight)C.tight=true;
  const tw=mkTag(g,r.kind,x,y,24,C.P.p,C.P.on);mkOne(g,r.type||'',x+tw+14,y+8,w-tw-14,26,600,mkSUB);y+=tight?52:60;
  if(r.name&&r.name!==C.title){const T=mkTitleFit(g,r.name,w,tight?44:52,32,800,2);y=mkTitleDraw(g,T,x,y,mkINK)+(tight?10:18);}
  mkOne(g,mkPrice(r),x,y,w,tight?76:96,800,C.P.a,'left',44);y+=(tight?76:96)+(tight?16:28);
  const cells=[[r.type==='토지'?'면적':'전용면적',mkAreaNum(r)],['층',mkFloor(r)],['방향',r.dir],['방 · 욕실',mkRooms(r).replace('방 ','').replace(' · 욕실 ',' / ')],['입주',r.move],['관리비',r.fee?r.fee+'만':''],['주차',r.park],['사용승인',r.year?r.year+'년':'']].filter(c=>c[1]);
  if(cells.length){const ch=tight?84:98,per=w>=900?4:2,rowsN=Math.ceil(cells.length/per),maxRows=Math.max(1,Math.floor((bot-y)/ch)),cw=w/per,show=Math.min(rowsN,maxRows);
    if(show<rowsN)C.cut=true;mkRect(g,x,y,w,2,mkINK);cells.slice(0,show*per).forEach((c,i)=>{const cx=x+(i%per)*cw,cy=y+Math.floor(i/per)*ch;
      mkOne(g,c[0],cx+4,cy+14,cw-16,24,500,mkSUB);mkOne(g,c[1],cx+4,cy+45,cw-16,tight?30:36,700,mkINK,'left',20);if(i%per===0)mkRect(g,x,cy+ch-1,w,1,mkHAIR);});
    y+=show*ch;}
  const feats=String(r.feat||'').split(/\n|·/).map(s=>s.trim()).filter(Boolean);let first=true;
  for(const f of feats){if(y+(first?24:0)+44>bot){C.cut=true;break;}if(first){y+=tight?14:24;first=false;}mkRect(g,x+4,y+13,10,10,C.P.a);mkOne(g,f,x+30,y,w-30,30,600,mkINK,'left',22);y+=46;}
  if(r.desc){g.font=cvFont(28,500);const room=Math.floor((bot-y-20)/42);if(room<mkWrap(g,r.desc,w).length)C.cut=true;if(room>=1)y=mkPara(g,r.desc,x,y+20,w,28,500,mkSUB,42,room);}
  return Math.min(y,bot);}
const mkBODY={table:mkBodyTable,new:mkBodyNew,complex:mkBodyComplex,desc:mkBodyDesc,single:mkBodySingle},mkMAXU={table:1.5,new:1.4,complex:1.5,desc:1.4,single:1.6};
/* 칸 높이에 맞는 배율을 고른다: 잘리지도(C.cut) 빽빽하지도(C.tight) 않게 다 들어가는 가장 큰 u */
function mkBodyPlan(z,rows,C,tpl){const fn=mkBODY[tpl],d=document.createElement('canvas').getContext('2d');d.textBaseline='top';let u=1;
  for(let t=mkMAXU[tpl];t>1.001;t-=.05){C.cut=C.tight=false;fn(d,{x:0,y:0,w:z.w/t,h:z.h/t},rows,C);if(!C.cut&&!C.tight){u=t;break;}}
  const zh=z.h/u,used=Math.min(zh,fn(d,{x:0,y:0,w:z.w/u,h:zh},rows,C));return {u,zh,used,spare:(zh-used)*u};}
function mkBodyDraw(g,z,rows,C,tpl,pl){const off=Math.max(0,(pl.zh-pl.used)*.36);g.save();g.translate(z.x,z.y);g.scale(pl.u,pl.u);mkBODY[tpl](g,{x:0,y:off,w:z.w/pl.u,h:pl.zh-off},rows,C);g.restore();}

/* ---------- 광고지: 한 장 그리기 ---------- */
/* photo: 배경 사진(캔버스) 또는 null. sample: 예시 자료면 「예시」 표시. 본문 아래 남은 높이(px)를 cv.mkSpare에, 칸이 모자라 빠진 내용이 있으면 cv.mkCut에 적어 둔다 */
function mkDrawFlyer(cv,S,rows,O,photo,sample){
  const size=mkSIZE.find(x=>x[0]===S.size)||mkSIZE[0],W=size[2],H=size[3];if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
  const g=cv.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,W,H);g.textBaseline='top';g.textAlign='left';g.shadowColor='transparent';
  const P=(mkPAL.find(x=>x[0]===S.color)||mkPAL[0])[2],dz=mkDESIGN.some(d=>d[0]===S.design)?S.design:'classic',tpl=S.tpl in mkBODY?S.tpl:'table',A=mkAuto(S,rows);
  const pad=64,k=Math.max(.85,Math.min(1.15,H/1350)),small=H<=1080,hs=small?.84:H>=2400?1.2:H>=1900?1.1:1,usePhoto=!!(photo&&S.bg==='photo'),dim=Math.max(0,Math.min(85,+S.dim||0))/100;
  const title=S.title||A.title,subT=S.sub||A.sub,cta=S.cta||A.cta,kick=[...new Set((tpl==='single'?rows.slice(0,1):rows).map(r=>r.kind))].filter(Boolean).join(' · ')||'매물 안내';
  const center=dz==='minimal',bandHero=usePhoto||dz==='classic'||dz==='magazine'||dz==='bold',maxW=W-pad*2;
  /* 머리 크기 */
  const tpx=({classic:76,modern:84,bold:96,minimal:66,magazine:92,card:72}[dz])*hs,kpx=Math.round(26*hs),spx=Math.round(33*hs),slh=Math.round(spx*1.32);
  const T=mkTitleFit(g,title,maxW,Math.round(tpx),44,dz==='minimal'?700:800,H>=1900?3:2);
  g.font=cvFont(spx,500);const subL=subT?mkWrap(g,subT,maxW,2):[];
  const top=Math.round((dz==='modern'?86:dz==='minimal'?70:60)*(small?.8:1)),inner=kpx+16+T.h+(subL.length?16+subL.length*slh:0),botPad=Math.round(46*(small?.8:1));
  let heroH=top+inner+botPad;if(dz==='magazine')heroH=Math.max(heroH,Math.round(H*(H>=1900?.27:.33)));
  /* 아래 사무소 칸 크기 */
  const has=!!(O.office||O.name||S.regno||O.addr||O.phone),meta=[O.name?'대표 '+O.name:'',S.regno?'등록번호 '+S.regno:''].filter(Boolean).join(' · ');
  let fH=120,FL=null;
  if(center)fH=has?66+(O.phone?62:0)+(O.office?44:0)+(meta?34:0)+(O.addr?34:0)+36:124;
  else if(has){let rw=430;if(O.phone){g.font=cvFont(40,800);rw=Math.max(rw,Math.min(Math.ceil(g.measureText(O.phone).width)+8,Math.round(maxW*.6)));}
    const lw=maxW-rw-28,bl=[O.office?mkFitLines(g,O.office,lw,34,800,26,2):null,meta?mkFitLines(g,meta,lw,24,500,20,2):null,O.addr?mkFitLines(g,O.addr,lw,24,500,20,2):null].filter(Boolean);
    if(O.office&&bl[0])bl[0].main=true;const lh=bl.reduce((a,b)=>a+b.h,0)+Math.max(0,bl.length-1)*12;FL={rw,bl,lh};fH=Math.max(220,lh+84);}
  const fy=H-fH;
  /* 본문 칸. 많이 남으면 머리를 키워 균형을 맞춘다 */
  const cardItems=(dz==='bold'||dz==='card')&&(tpl==='new'||tpl==='desc'),sheet=(dz==='bold'||dz==='card')&&!cardItems,C={P,card:cardItems,head:!(dz==='modern'||dz==='minimal'),title,more:cardItems&&dz==='bold'?(usePhoto?'#FFFFFF':P.on):P.a};
  const zone=()=>{const z={x:pad,y:heroH+Math.round(34*k),w:W-pad*2,h:0};z.h=fy-Math.round(26*k)-z.y;if(sheet){z.y+=22;z.h-=44;}return z;};
  let z=zone(),plan=rows.length&&z.h>80?mkBodyPlan(z,rows,C,tpl):null,grow=0;
  if(plan&&plan.spare>140){grow=Math.round(Math.min(plan.spare*.4,H*.12));heroH+=grow;z=zone();plan=mkBodyPlan(z,rows,C,tpl);}
  cv.mkSpare=plan?Math.round(plan.spare):0;
  /* 바탕 */
  mkRect(g,0,0,W,H,dz==='bold'?P.p:dz==='card'?P.t:dz==='minimal'?'#FBFAF7':'#FFFFFF');
  if(usePhoto&&dz==='bold'){cvCover(g,photo,0,0,W,H);mkRect(g,0,0,W,H,'rgba(0,0,0,'+Math.max(dim,.3)+')');}
  /* 머리 */
  const onHero=bandHero?(usePhoto?'#FFFFFF':dz==='magazine'?'#FFFFFF':P.on):mkINK,subHero=bandHero?onHero:mkSUB,kickHero=bandHero?onHero:P.a;
  if(dz!=='bold'){if(usePhoto){g.save();g.beginPath();g.rect(0,0,W,heroH);g.clip();cvCover(g,photo,0,0,W,heroH);g.restore();mkRect(g,0,0,W,heroH,'rgba(0,0,0,'+Math.max(dim,.25)+')');}
    else if(dz==='classic')mkRect(g,0,0,W,heroH,P.p);
    else if(dz==='magazine'){mkRect(g,0,0,W,heroH,P.d);mkRect(g,0,heroH-12,W,12,P.p);}}
  let y=dz==='magazine'?heroH-inner-Math.round(52*(small?.8:1)):top+Math.round(grow/2);const hx=center?W/2:pad,al=center?'center':'left';
  if(dz==='modern'&&!usePhoto)mkRect(g,pad,y-34,96,10,P.a);
  if(usePhoto){g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=14;}
  g.globalAlpha=bandHero?.88:1;mkOne(g,kick,hx,y,maxW,kpx,700,kickHero,al);g.globalAlpha=1;y+=kpx+16;
  y=mkTitleDraw(g,T,hx,y,onHero,al);
  if(subL.length){y+=16;g.font=cvFont(spx,500);g.fillStyle=subHero;g.globalAlpha=bandHero?.92:1;g.textAlign=al;subL.forEach((l,i)=>g.fillText(l,hx,y+i*slh));g.textAlign='left';g.globalAlpha=1;y+=subL.length*slh;}
  g.shadowColor='transparent';g.shadowBlur=0;
  if(center&&!usePhoto)mkRect(g,W/2-40,heroH-18,80,3,P.a);
  if(sample){g.font=cvFont(22,700);const sw=g.measureText('예시').width+28;mkBox(g,W-pad-sw,22,sw,38,6,'rgba(0,0,0,.62)');g.fillStyle='#FFFFFF';g.fillText('예시',W-pad-sw+14,30);}
  /* 아래 사무소 칸 */
  const fBand=dz==='classic'||dz==='magazine',bOn=usePhoto?'#FFFFFF':P.on,fText=fBand?'#FFFFFF':dz==='bold'?bOn:mkINK,fSub=fBand?'rgba(255,255,255,.84)':dz==='bold'?bOn:mkSUB,fPhone=fBand?'#FFFFFF':dz==='bold'?bOn:P.a;
  if(fBand)mkRect(g,0,fy,W,fH,P.d);else if(dz==='card')mkBox(g,pad-24,fy+6,W-pad*2+48,fH-30,18,'#FFFFFF');else if(dz!=='bold')mkRect(g,pad,fy+8,W-pad*2,dz==='modern'?3:1,dz==='modern'?mkINK:mkHAIR);
  if(center){let cy=fy+34;mkOne(g,cta,W/2,cy,maxW,26,600,fSub,'center');cy+=42;
    if(O.phone){mkOne(g,O.phone,W/2,cy,maxW,50,800,fPhone,'center',30);cy+=62;}
    if(O.office){mkOne(g,O.office,W/2,cy,maxW,30,700,fText,'center',20);cy+=44;}
    if(meta){mkOne(g,meta,W/2,cy,maxW,23,500,fSub,'center',16);cy+=34;}
    if(O.addr)mkOne(g,O.addr,W/2,cy,maxW,23,500,fSub,'center',16);}
  else{const sh=(fBand?0:6)-(dz==='card'?10:0);
    if(!FL)mkOne(g,cta,pad,fy+(fH-30)/2+sh,maxW,30,700,fText,'left',20);
    else{let ly=fy+(fH-FL.lh)/2+sh;FL.bl.forEach(b=>{g.font=cvFont(b.px,b.w);g.fillStyle=b.main?fText:fSub;b.ls.forEach((l,j)=>g.fillText(l,pad,ly+j*b.lh));ly+=b.h+12;});
      const ry=fy+(fH-(O.phone?100:28))/2+sh;mkOne(g,cta,W-pad,ry,FL.rw,26,600,fSub,'right',18);if(O.phone)mkOne(g,O.phone,W-pad,ry+42,FL.rw,56,800,fPhone,'right',24);}}
  /* 본문 */
  if(sheet)mkBox(g,pad-24,z.y-28,W-pad*2+48,z.h+56,22,'#FFFFFF');
  C.cut=false;if(plan)mkBodyDraw(g,z,rows,C,tpl,plan);else if(z.h>80&&!rows.length)mkBodyEmpty(g,z,cardItems&&dz==='bold'?(usePhoto?'#FFFFFF':P.on):null);
  cv.mkCut=!!(plan&&C.cut);
  return cv;}

/* 올린 그림을 캔버스로 옮겨 둔다(긴 변 max까지) */
async function mkToCanvas(file,max){const im=await fileImage(file),s=Math.min(1,(max||2400)/Math.max(im.width,im.height));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.shrunk=s<1;return c;}
const mkIsImg=f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name||'');
function mkRange(id,label,min,max,val,onIn,unit){const out=$('span',{class:'mk-rv num',text:val+(unit||'')});
  const inp=$('input',{type:'range',class:'mk-range',id,min,max,step:1,value:val,oninput(e){out.textContent=e.target.value+(unit||'');onIn(+e.target.value);}});
  const el=$('div',{class:'field'},$('div',{class:'mk-rl'},$('label',{for:id,text:label}),out),inp);el.set=v=>{inp.value=v;out.textContent=v+(unit||'');};return el;}

/* ==========================================================================
   도구 · 매물광고지 만들기
   ========================================================================== */
function toolFlyer({side,main,handoff}){
  const S=Object.assign({src:'sample',tpl:'table',size:'45',design:'classic',color:'gold',bg:'solid',dim:45,title:'',sub:'',cta:'',regno:'',online:false,sample:true},store.get('flyer.s',{}));
  let rows=store.get('flyer.rows',null),photo=null,backup=null,raf=0;const pick=new Set(),O=office();
  if(!Array.isArray(rows)){rows=mkSample();S.sample=true;S.src='sample';}
  let hello='';
  if(handoff&&Array.isArray(handoff.ids)){const got=myListings().filter(l=>handoff.ids.includes(l.id));
    if(got.length){backup={rows,sample:S.sample};rows=got.map(mkFromListing);S.sample=false;S.src='mine';got.forEach(l=>pick.add(l.id));hello='매물 '+got.length+'건을 담았어요. 의뢰인 정보와 동 · 호는 넣지 않았어요';}
    else hello='넘겨받은 매물을 찾지 못했어요. 「내 매물」에서 다시 골라 주세요';}
  if(handoff&&handoff.photo&&handoff.photo.width){photo=handoff.photo;S.bg='photo';hello='고친 사진을 배경으로 깔았어요';}
  if(O.regno)S.regno=O.regno;
  const save=()=>{store.set('flyer.s',S);store.set('flyer.rows',rows);};
  const cv=$('canvas',{class:'mk-cv',width:1080,height:1350,role:'img','aria-label':'광고지 미리보기'});
  const info=$('div',{class:'sub'}),cutNote=$('p',{class:'hint warn',style:'margin-top:10px',hidden:true,role:'status'}),checkBox=$('div'),rowBox=$('div',{class:'mk-rows'}),srcBox=$('div',{class:'stack',style:'gap:10px'}),bgBox=$('div',{class:'stack',style:'gap:10px'}),swName=$('span',{class:'t1 muted'});
  /* 휴대폰: 설정 칸을 만지는 동안 구석에 떠 있는 작은 미리보기. 누르면 큰 미리보기로 간다 */
  const mini=$('canvas',{width:8,height:8,'aria-hidden':'true'}),miniBtn=$('button',{type:'button',class:'mk-mini',hidden:true,'aria-label':'미리보기로 가기',
    onclick(){main.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}},mini,$('span',{text:'미리보기'}));
  let seen=true,typing=false;const miniShow=()=>{miniBtn.hidden=seen||typing;};
  function drawMini(){const k=Math.min(92/cv.width,132/cv.height),w=Math.round(cv.width*k),h=Math.round(cv.height*k);if(mini.width!==w*2||mini.height!==h*2){mini.width=w*2;mini.height=h*2;mini.style.width=w+'px';mini.style.height=h+'px';}
    const mg=mini.getContext('2d');mg.imageSmoothingQuality='high';mg.drawImage(cv,0,0,mini.width,mini.height);}
  function redraw(){save();if(raf)return;raf=requestAnimationFrame(()=>{raf=0;mkDrawFlyer(cv,S,rows,O,photo,S.sample);drawMini();
    const z=mkSIZE.find(x=>x[0]===S.size)||mkSIZE[0];info.textContent=z[2]+' × '+z[3]+'px · '+(mkTPL.find(x=>x[0]===S.tpl)||[])[1]+(S.sample?' · 예시 자료':' · 매물 '+rows.length+'건')+(cv.mkSpare>320&&!cv.mkCut?' · 아래가 많이 비면 크기를 줄이거나 매물을 더 넣어 보세요':'');
    cutNote.hidden=!cv.mkCut;if(cv.mkCut)cutNote.textContent=S.tpl==='single'?'칸이 모자라 항목이나 설명글 일부가 빠졌어요. 크기를 「9:16」이나 「세로 길게」로 바꾸거나 글을 줄여 보세요.':'칸이 모자라 매물이나 설명글 일부가 빠졌어요. 크기를 「세로 길게」로 바꾸거나 줄을 줄여 보세요. 빠진 매물은 「광고 글 복사」에는 모두 들어가요.';
    const A=mkAuto(S,rows);['title','sub','cta'].forEach(k=>{const el=side.querySelector('#mk-f-'+k);if(el)el.placeholder=A[k]||'';});drawCheck();});}
  const setRows=(next,sample)=>{backup={rows,sample:S.sample};rows=next;S.sample=!!sample;drawRows();drawSrc();redraw();};
  const edited=()=>{if(S.sample){S.sample=false;drawSrc();}};

  /* --- 조건 칸 --- */
  function drawSrc(){const undo=backup?$('button',{type:'button',class:'btn btn-text',text:'방금 바꾸기 전으로',onclick(){const b=backup;backup=null;rows=b.rows;S.sample=b.sample;drawRows();drawSrc();redraw();}}):null;
    if(S.src==='sample')srcBox.replaceChildren($('p',{class:'hint',text:'꾸며 낸 예시 5건이에요. 예시를 그대로 쓰는 동안에는 광고지 오른쪽 위에 「예시」가 찍혀요.'}),
      $('div',{class:'chips'},$('button',{type:'button',class:'btn',text:'예시로 채우기',onclick(){setRows(mkSample(),true);toast('예시 5건으로 채웠어요');}}),undo));
    else if(S.src==='mine'){const L=myListings();
      if(!L.length)srcBox.replaceChildren($('p',{class:'hint',text:'매물관리에 저장한 매물이 없어요. 매물을 먼저 저장하거나 「직접 입력」을 골라 주세요.'}),$('div',{class:'chips'},$('a',{class:'btn',href:'#listings',text:'매물관리 열기'}),undo));
      else{const btn=$('button',{type:'button',class:'btn btn-primary',disabled:!pick.size,text:'고른 '+pick.size+'건으로 만들기',onclick(){const got=L.filter(l=>pick.has(l.id)).map(mkFromListing);if(!got.length)return;setRows(got,false);toast(got.length+'건을 담았어요. 의뢰인 정보와 동 · 호는 넣지 않았어요');}});
        srcBox.replaceChildren($('div',{class:'mk-pick',role:'group','aria-label':'내 매물 고르기'},L.slice(0,40).map(l=>checkRow(listingLabel(l)||'(소재지 없음)',pick.has(l.id),on=>{on?pick.add(l.id):pick.delete(l.id);btn.disabled=!pick.size;btn.textContent='고른 '+pick.size+'건으로 만들기';},'mk-pk-'+l.id))),
          $('div',{class:'chips'},btn,undo),$('p',{class:'hint',text:'의뢰인 이름 · 연락처 · 동 · 호 · 하자 메모는 광고지에 넣지 않아요.'}));}}
    else srcBox.replaceChildren($('p',{class:'hint',text:'아래 「매물 항목」에서 줄을 더하고 고쳐요.'}),
      $('div',{class:'chips'},$('button',{type:'button',class:'btn',text:'빈 줄 하나로 시작',onclick(){setRows([mkNewRow()],false);openRow(rows[0].id);}}),$('button',{type:'button',class:'btn',text:'줄 추가',onclick(){addRow();}}),undo));}
  function drawBg(){if(S.bg!=='photo'){bgBox.replaceChildren();return;}
    bgBox.replaceChildren(dropZone(photo?'다른 사진으로 바꾸기':'배경 사진 올리기','image/*',async fs=>{const f=fs.find(mkIsImg);if(!f){toast('사진 파일을 골라 주세요');return;}
        try{photo=await mkToCanvas(f,2400);drawBg();redraw();}catch(e){toast('이 사진은 열 수 없어요. JPG · PNG · WebP로 올려 주세요');}}),
      mkRange('mk-f-dim','사진 어둡게',0,85,S.dim,v=>{S.dim=v;redraw();},'%'),
      $('div',{class:'chips'},photo?$('button',{type:'button',class:'btn btn-text',text:'사진 빼기',onclick(){photo=null;drawBg();redraw();}}):null,$('a',{class:'btn btn-text',href:'#k-image',text:'사진 먼저 고치기'})),
      $('p',{class:'hint',text:photo?'사진은 이 브라우저 안에서만 쓰고 저장해 두지 않아요. 페이지를 새로 열면 다시 올려 주세요.':'사진을 올리면 광고지 머리 부분에 깔려요. 볼드 디자인은 전체에 깔려요.'}));}
  const sw=$('div',{class:'mk-sws',role:'group','aria-label':'색'});
  function drawSw(){sw.replaceChildren(...mkPAL.map(([k,l,p])=>$('button',{type:'button',class:'mk-sw','aria-pressed':String(S.color===k),'aria-label':l,title:l,onclick(){S.color=k;drawSw();redraw();}},$('i',{style:'background:'+p.p}),$('i',{style:'background:'+p.t}))));
    swName.textContent=(mkPAL.find(x=>x[0]===S.color)||mkPAL[0])[1];}
  const txt=(k,label,ph)=>field(label,inputEl('mk-f-'+k,ph,S[k],'text',{maxlength:60,oninput(e){S[k]=e.target.value;redraw();}}),'mk-f-'+k);
  const A0=()=>mkAuto(S,rows);
  const off=(k,label,ph)=>field(label,inputEl('mk-o-'+k,ph,O[k],'text',{maxlength:80,oninput(e){O[k]=e.target.value;store.set('office',O);redraw();}}),'mk-o-'+k);
  side.append($('div',{class:'stack mk-ui'},
    field('자료',chips('자료',[['sample','예시'],['mine','내 매물'],['manual','직접 입력']],S.src,v=>{S.src=v;drawSrc();save();}).el),srcBox,
    field('틀',chips('틀',mkTPL.map(t=>[t[0],t[1]]),S.tpl,v=>{S.tpl=v;redraw();}).el),
    field('크기',chips('크기',mkSIZE.map(t=>[t[0],t[1]]),S.size,v=>{S.size=v;redraw();}).el),
    field('디자인',chips('디자인',mkDESIGN,S.design,v=>{S.design=v;redraw();}).el),
    $('div',{class:'field'},$('div',{class:'mk-rl'},$('span',{class:'lab',text:'색'}),swName),sw),
    field('배경',chips('배경',[['solid','단색'],['photo','사진']],S.bg,v=>{S.bg=v;drawBg();redraw();}).el),bgBox,
    txt('title','제목',A0().title),txt('sub','부제',A0().sub),txt('cta','연락 문구',A0().cta),
    fold('사무소 정보',$('div',{class:'stack',style:'gap:12px;padding-top:4px'},off('office','중개사무소 명칭','○○공인중개사사무소'),off('name','개업공인중개사 성명',''),
      field('등록번호',inputEl('mk-f-regno','',S.regno,'text',{maxlength:40,oninput(e){S.regno=e.target.value;O.regno=S.regno;store.set('office',O);redraw();}}),'mk-f-regno'),off('addr','중개사무소 소재지',''),off('phone','연락처','02-000-0000'),
      $('p',{class:'hint',text:'명칭 · 성명 · 소재지 · 연락처는 보고서 · 계약 서식과 같이 써요. 등록번호는 등록증에 적힌 대로 적어 주세요. 이 브라우저에만 저장돼요.'}))),
    checkRow('인터넷(블로그 · SNS · 포털)에 올릴 광고예요',S.online,v=>{S.online=v;redraw();},'mk-f-online')));

  /* --- 매물 항목 고치기 --- */
  const sumText=r=>'['+r.kind+'] '+[r.name||r.type,mkAreaNum(r),mkPrice(r)].filter(Boolean).join(' · ');
  function openRow(id){const d=rowBox.querySelector('[data-id="'+id+'"]');if(d){d.open=true;const i=d.querySelector('input');if(i)i.focus();}}
  function addRow(){const base=rows[rows.length-1];rows=[...rows,mkNewRow(base?{kind:base.kind,type:base.type,name:base.name}:null)];edited();drawRows();redraw();openRow(rows[rows.length-1].id);}
  function drawRows(){const opened=new Set([...rowBox.querySelectorAll('details[open]')].map(d=>d.dataset.id));
    rowBox.replaceChildren(...rows.map((r,i)=>{const sum=$('span',{class:'mk-rs',text:sumText(r)}),pre='mk-r'+r.id+'-';
      const upd=()=>{sum.textContent=sumText(r);edited();redraw();};
      const sel=(k,opts,label)=>{const el=selectEl(pre+k,opts,r[k]);el.addEventListener('change',()=>{r[k]=el.value;upd();});return field(label,el,pre+k);};
      const move=d=>{const j=i+d;if(j<0||j>=rows.length)return;const a=[...rows];[a[i],a[j]]=[a[j],a[i]];rows=a;edited();drawRows();redraw();};
      return $('details',{class:'kx-fold mk-row','data-id':r.id,open:opened.has(r.id)},$('summary',null,$('span',{class:'mk-rn num',text:String(i+1)}),sum),
        $('div',{class:'kx-fold-b'},$('div',{class:'mk-rg'},sel('kind',mkKIND,'거래'),sel('type',mkTYPE,'종류'),
          ...mkFIELDS.map(([k,l,ph])=>{const num=['area','price','rent','fee','year'].includes(k);
            return $('div',{class:k==='name'||k==='feat'?'mk-wide':null},field(l,inputEl(pre+k,ph,r[k],'text',{inputmode:num?'decimal':null,maxlength:k==='name'||k==='feat'?60:24,oninput(e){r[k]=e.target.value;upd();}}),pre+k));}),
          $('div',{class:'mk-wide'},field('설명글 (평형별 설명글 · 매물 한 건 틀에 나와요)',$('textarea',{class:'inp',id:pre+'desc',style:'min-height:84px',maxlength:400,oninput(e){r.desc=e.target.value;upd();}},r.desc||''),pre+'desc'))),
          $('div',{class:'chips',style:'margin-top:12px'},$('button',{type:'button',class:'btn',disabled:i===0,text:'위로',onclick(){move(-1);}}),$('button',{type:'button',class:'btn',disabled:i===rows.length-1,text:'아래로',onclick(){move(1);}}),
            $('button',{type:'button',class:'btn',text:'이 줄 지우기',onclick(){backup={rows,sample:S.sample};rows=rows.filter(x=>x!==r);edited();drawRows();drawSrc();redraw();toast('지웠어요. 자료 칸의 「방금 바꾸기 전으로」로 되돌릴 수 있어요');}}))));}),
      rows.length?null:$('p',{class:'t2 muted',style:'padding:8px 0',text:'줄이 없어요. 「줄 추가」를 눌러 매물을 넣어 주세요.'}));}

  /* --- 표시 · 광고 점검 --- */
  function drawCheck(){const m=mkMissing(S,rows,O),ok=!m.office.length&&!m.items.length;
    checkBox.replaceChildren(ok?$('p',{class:'t2',text:S.online?'꼭 적을 것이 모두 들어 있어요.':'사무소 정보가 모두 들어 있어요. 인터넷에 올릴 광고라면 「인터넷에 올릴 광고예요」 칸을 켜서 매물 항목도 점검해 보세요.'}):null,
      m.office.length?$('div',{class:'mk-miss'},$('span',{class:'tag warn',text:'사무소'}),$('span',{text:m.office.join(' · ')+' 빠짐'})):null,
      ...m.items.slice(0,12).map(([n,r,miss])=>$('div',{class:'mk-miss'},$('span',{class:'tag warn',text:n+'번 줄'}),$('span',{text:miss.join(' · ')+' 빠짐'}),$('button',{type:'button',class:'btn btn-text',text:'고치기',onclick(){openRow(r.id);}}))),
      m.items.length>12?$('p',{class:'t1 muted',text:'이 밖에 '+(m.items.length-12)+'줄이 더 있어요.'}):null,
      $('p',{class:'hint'+(ok?'':' warn'),style:'margin-top:12px',text:'중개대상물을 광고할 때는 중개사무소의 명칭 · 소재지 · 연락처 · 등록번호와 개업공인중개사의 성명을 적어야 해요(공인중개사법 제18조의2). 인터넷 광고는 소재지 · 면적 · 가격 · 종류 · 거래 형태를 더 적고, 건축물은 총 층수 · 사용승인일 · 방향 · 방과 욕실 수 · 입주 가능일 · 주차 대수 · 관리비도 적어요. 광고지 그림에 다 담기 어려우면 「광고 글 복사」로 본문에 함께 올려 주세요. 적는 방법의 세부 기준은 국토교통부 고시(중개대상물의 표시 · 광고 명시사항 세부기준)를 확인해 주세요.'}));}

  const shot=async jpg=>{if(!rows.length){toast('매물 항목에 줄을 하나 이상 넣어 주세요');return null;}
    await fontsReady();mkDrawFlyer(cv,S,rows,O,photo,S.sample);const data=await canvasBlob(cv,jpg?'image/jpeg':'image/png',.92);if(!data){toast('그림을 만들지 못했어요. 크기를 줄여 다시 해 보세요');return null;}
    return {name:'매물광고지-'+S.tpl+'-'+S.size+(jpg?'.jpg':'.png'),data};};
  const png=()=>shot(false);
  main.append(
    panel('미리보기',null,tools(fileBtn('PNG 저장',png,{primary:true,onNo:f=>showImage(f.data,'매물광고지')}),fileBtn('JPG 저장',()=>shot(true),{onNo:f=>showImage(f.data,'매물광고지')}),
        $('button',{type:'button',class:'btn',async onclick(){const f=await png();if(f)showImage(f.data,'매물광고지');}},icon('img',15),'크게 보기'),
        $('button',{type:'button',class:'btn',onclick(){copyText(mkAdText(S,rows,O),'광고 글을 복사했어요');}},icon('copy',15),'광고 글 복사')),
      info,cutNote,$('div',{class:'kx-sheet mk-prev',style:'margin-top:12px'},cv),
      $('p',{class:'hint',style:'margin-top:10px',text:'PNG는 글자가 또렷하고, JPG는 용량이 작아 사진 배경을 깔았을 때 알맞아요.'})),
    panel('매물 항목','줄을 눌러 펼치면 고칠 수 있어요. 고치면 미리보기가 바로 바뀌어요',tools($('button',{type:'button',class:'btn',onclick(){addRow();}},'줄 추가')),rowBox),
    panel('표시 · 광고 점검','광고에 꼭 적어야 하는 것 가운데 빠진 것을 알려 드려요',checkBox));
  main.append(miniBtn);
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(!cv.isConnected){io.disconnect();return;}seen=es[es.length-1].isIntersecting;miniShow();},{threshold:.2});io.observe(cv);}
  const isText=e=>e.target&&e.target.matches&&e.target.matches('input:not([type=checkbox]):not([type=range]),textarea');
  [side,main].forEach(el=>{el.addEventListener('focusin',e=>{if(isText(e)){typing=true;miniShow();}});el.addEventListener('focusout',e=>{if(isText(e)){typing=false;miniShow();}});});
  drawSrc();drawBg();drawSw();drawRows();redraw();if(hello)setTimeout(()=>toast(hello),60);
  const again=()=>{if(cv.isConnected)redraw();};fontsReady().then(again);
  try{if(document.fonts&&document.fonts.load)document.fonts.load(cvFont(40,800),'매물').then(again,()=>{});}catch(e){}
}
defTool({id:'flyer',name:'매물광고지 만들기',icon:'megaphone',desc:'매물을 고르면 블로그 · SNS용 광고지 그림을 만들고, 표시 · 광고에 빠진 항목을 점검합니다.',src:'내가 적는 매물 + 사무소 정보',kw:'광고지 전단 매물 광고 포스터 인스타 블로그 카드뉴스 표시광고 이미지 틀 크기 디자인 색',render:toolFlyer});

/* ==========================================================================
   K-image notebook: 그림 처리 부품 (모두 캔버스 안에서만)
   ========================================================================== */
const mkMODES=[['crop','자르기'],['adjust','밝기 고치기'],['mask','가리기'],['text','글 · 로고 넣기'],['pip','사진 안에 사진'],['bg','배경 지우기'],['batch','여러 장 한꺼번에']];
const mkRATIO=[[0,'자유'],[1,'1:1'],[.8,'4:5'],[16/9,'16:9'],[9/16,'9:16'],[4/3,'4:3']];
const mkPOS=['왼쪽 위','위 가운데','오른쪽 위','왼쪽 가운데','한가운데','오른쪽 가운데','왼쪽 아래','아래 가운데','오른쪽 아래'];
const mkCopy=c=>{const n=document.createElement('canvas');n.width=c.width;n.height=c.height;n.getContext('2d').drawImage(c,0,0);return n;};
function mkScaled(c,long){const s=Math.min(1,long/Math.max(c.width,c.height)),n=document.createElement('canvas');n.width=Math.max(1,Math.round(c.width*s));n.height=Math.max(1,Math.round(c.height*s));
  const g=n.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,n.width,n.height);return n;}
/* 밝기 b · 대비 c · 채도 s · 따뜻함 w (각 -100~100) */
function mkAdjust(d,A){const p=d.data,cc=A.c*1.2,cf=(259*(cc+255))/(255*(259-cc)),bo=A.b*1.1,sf=1+A.s/100,w=A.w*.45;
  for(let i=0;i<p.length;i+=4){let r=(p[i]-128)*cf+128+bo+w,g=(p[i+1]-128)*cf+128+bo,b=(p[i+2]-128)*cf+128+bo-w;
    if(sf!==1){const y=.299*r+.587*g+.114*b;r=y+(r-y)*sf;g=y+(g-y)*sf;b=y+(b-y)*sf;}
    p[i]=r;p[i+1]=g;p[i+2]=b;}
  return d;}
/* 자동 보정: 밝은 끝을 펴고, 어두운 끝은 절반만 당기고, 전체 밝기를 가운데 쪽으로 옮긴다(어두운 실내 사진이 더 어두워지지 않게). 고칠 것이 없으면 null */
function mkAutoLevels(c){const n=mkCopy(c),g=n.getContext('2d'),d=g.getImageData(0,0,n.width,n.height),p=d.data,hist=new Uint32Array(256);let tot=0;
  for(let i=0;i<p.length;i+=16){if(p[i+3]<8)continue;hist[Math.round(.299*p[i]+.587*p[i+1]+.114*p[i+2])]++;tot++;}
  if(!tot)return null;let lo=0,hi=255,acc=0;
  for(let v=0;v<256;v++){acc+=hist[v];if(acc>=tot*.01){lo=v;break;}}acc=0;for(let v=255;v>=0;v--){acc+=hist[v];if(acc>=tot*.01){hi=v;break;}}
  lo=Math.round(lo*.5);if(hi-lo<24)return null;let sum=0;for(let v=0;v<256;v++)sum+=hist[v]*Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
  const mean=sum/tot,gm=mean>.03&&mean<.97?Math.max(.62,Math.min(1.12,Math.log(.5)/Math.log(mean))):1;
  if(lo<3&&hi>252&&Math.abs(gm-1)<.04)return null;
  const lut=new Uint8ClampedArray(256);for(let v=0;v<256;v++)lut[v]=255*Math.pow(Math.max(0,Math.min(1,(v-lo)/(hi-lo))),gm);
  for(let i=0;i<p.length;i+=4){p[i]=lut[p[i]];p[i+1]=lut[p[i+1]];p[i+2]=lut[p[i+2]];}
  g.putImageData(d,0,0);return n;}
function mkMosaic(c,r,block){const g=c.getContext('2d'),sw=Math.max(1,Math.round(r.w/block)),sh=Math.max(1,Math.round(r.h/block)),t=document.createElement('canvas');t.width=sw;t.height=sh;
  const tg=t.getContext('2d');tg.imageSmoothingQuality='high';tg.drawImage(c,r.x,r.y,r.w,r.h,0,0,sw,sh);
  g.save();g.imageSmoothingEnabled=false;g.drawImage(t,0,0,sw,sh,r.x,r.y,r.w,r.h);g.restore();}
function mkBlurRect(c,r,block){const g=c.getContext('2d'),sw=Math.max(2,Math.round(r.w/block)),sh=Math.max(2,Math.round(r.h/block)),t=document.createElement('canvas'),u=document.createElement('canvas');
  t.width=sw;t.height=sh;const tg=t.getContext('2d');tg.imageSmoothingQuality='high';tg.drawImage(c,r.x,r.y,r.w,r.h,0,0,sw,sh);
  u.width=sw*3;u.height=sh*3;const ug=u.getContext('2d');ug.imageSmoothingQuality='high';ug.drawImage(t,0,0,u.width,u.height);
  g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(u,0,0,u.width,u.height,r.x,r.y,r.w,r.h);g.restore();}
/* 글 · 로고. pos 0~8 = 3×3 칸 */
function mkWatermark(g,W,H,Wm,logo){const m=Math.round(Math.min(W,H)*.035);
  const at=(i,w,h)=>{const cx=i%3,cy=Math.floor(i/3);return [cx===0?m:cx===1?(W-w)/2:W-w-m,cy===0?m:cy===1?(H-h)/2:H-h-m];};
  g.save();g.globalAlpha=Math.max(.05,Math.min(1,Wm.op/100));g.textBaseline='top';g.textAlign='left';
  if(logo){const lw=W*Wm.lsize/100,lh=lw*logo.height/logo.width,xy=at(Wm.lpos,lw,lh);g.drawImage(logo,xy[0],xy[1],lw,lh);}
  const lines=String(Wm.text||'').split('\n').map(s=>s.trim()).filter(Boolean).slice(0,3);
  if(lines.length){let px=Math.max(12,Math.round(W*Wm.size/100));const widest=()=>Math.max(...lines.map(l=>g.measureText(l).width));
    g.font=cvFont(px,700);while(px>12&&widest()>W-m*2-px){px-=2;g.font=cvFont(px,700);}
    const lh=px*1.28,padX=Wm.band?px*.55:0,padY=Wm.band?px*.32:0,bw=widest()+padX*2,bh=lines.length*lh-px*.28+padY*2,xy=at(Wm.pos,bw,bh);
    if(Wm.band){g.fillStyle=Wm.color==='black'?'rgba(255,255,255,.8)':'rgba(0,0,0,.58)';cvRound(g,xy[0],xy[1],bw,bh,px*.22);g.fill();}
    else{g.shadowColor=Wm.color==='black'?'rgba(255,255,255,.7)':'rgba(0,0,0,.6)';g.shadowBlur=px*.28;}
    g.fillStyle={white:'#FFFFFF',black:'#111111',gold:'#D3AC52'}[Wm.color]||'#FFFFFF';
    lines.forEach((l,i)=>g.fillText(l,xy[0]+padX,xy[1]+padY+i*lh));}
  g.restore();}
function mkPipDraw(g,W,H,pip,Pp){const w=W*Pp.size/100,h=w*pip.height/pip.width,m=Math.round(Math.min(W,H)*.03),x=Pp.corner[1]==='l'?m:W-w-m,y=Pp.corner[0]==='t'?m:H-h-m,b=Pp.border?Math.max(3,Math.round(W*.006)):0;
  g.save();if(b){g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=b*3;g.fillStyle='#FFFFFF';g.fillRect(x-b,y-b,w+b*2,h+b*2);g.shadowColor='transparent';}
  g.imageSmoothingQuality='high';g.drawImage(pip,x,y,w,h);g.restore();}
/* 누른 곳과 비슷한 색을 투명하게. 지운 점 수를 돌려준다 */
function mkErase(c,px,py,tol,contig){const g=c.getContext('2d'),W=c.width,H=c.height,d=g.getImageData(0,0,W,H),p=d.data;
  px=Math.max(0,Math.min(W-1,Math.round(px)));py=Math.max(0,Math.min(H-1,Math.round(py)));const i0=(py*W+px)*4;if(p[i0+3]===0)return 0;
  const r0=p[i0],g0=p[i0+1],b0=p[i0+2],lim=Math.pow(tol*2.2,2);let n=0;
  const near=i=>{if(p[i+3]===0)return false;const dr=p[i]-r0,dg=p[i+1]-g0,db=p[i+2]-b0;return dr*dr+dg*dg+db*db<=lim;};
  if(!contig){for(let i=0;i<p.length;i+=4)if(near(i)){p[i+3]=0;n++;}}
  else{const st=new Int32Array(W*H),seen=new Uint8Array(W*H);let sp=0;st[sp++]=py*W+px;seen[py*W+px]=1;
    while(sp){const q=st[--sp],i=q*4;if(!near(i))continue;p[i+3]=0;n++;const x=q%W,y=(q-x)/W;
      if(x>0&&!seen[q-1]){seen[q-1]=1;st[sp++]=q-1;}if(x<W-1&&!seen[q+1]){seen[q+1]=1;st[sp++]=q+1;}
      if(y>0&&!seen[q-W]){seen[q-W]=1;st[sp++]=q-W;}if(y<H-1&&!seen[q+W]){seen[q+W]=1;st[sp++]=q+W;}}}
  if(n)g.putImageData(d,0,0);return n;}
/* 연습용 그림: 직접 그린 방 그림. 실제 사진이 아니다 */
function mkPractice(){const c=document.createElement('canvas');c.width=1600;c.height=1200;const g=c.getContext('2d');
  g.fillStyle='#8E8A80';g.fillRect(0,0,1600,820);g.fillStyle='#6F5B43';g.fillRect(0,820,1600,380);
  g.strokeStyle='rgba(0,0,0,.16)';g.lineWidth=3;for(let x=-200;x<1900;x+=170){g.beginPath();g.moveTo(x,820);g.lineTo(x-120,1200);g.stroke();}
  g.fillStyle='#55504A';g.fillRect(0,800,1600,22);
  g.fillStyle='#E9E4D8';g.fillRect(170,150,520,470);g.fillStyle='#9DB7C6';g.fillRect(194,174,472,422);g.fillStyle='#E9E4D8';g.fillRect(422,174,16,422);g.fillRect(194,376,472,16);
  g.fillStyle='#4E5B52';cvRound(g,820,560,600,250,36);g.fill();g.fillStyle='#5E6C62';cvRound(g,850,470,540,170,30);g.fill();g.fillStyle='#3F4A43';cvRound(g,790,620,90,200,24);g.fill();cvRound(g,1360,620,90,200,24);g.fill();
  g.fillStyle='#B8A27A';cvRound(g,930,600,150,110,20);g.fill();g.fillStyle='#A9B8A0';cvRound(g,1120,600,150,110,20);g.fill();
  g.fillStyle='#5B4A38';g.fillRect(1030,170,300,220);g.fillStyle='#C9C1B0';g.fillRect(1050,190,260,180);g.fillStyle='#7F8B7A';g.beginPath();g.moveTo(1060,360);g.lineTo(1150,250);g.lineTo(1210,320);g.lineTo(1250,280);g.lineTo(1300,360);g.closePath();g.fill();
  g.fillStyle='#5A4634';g.fillRect(560,700,110,120);g.fillStyle='#3F6B4C';[[615,610,70],[570,650,50],[662,655,52]].forEach(a=>{g.beginPath();g.arc(a[0],a[1],a[2],0,Math.PI*2);g.fill();});
  g.fillStyle='rgba(255,255,255,.82)';g.font=cvFont(44,700);g.textBaseline='top';g.fillText('연습용 그림',60,1110);return c;}
let _mkZip;function mkLoadZip(){if(!_mkZip){_mkZip=new Promise((ok,no)=>{if(window.JSZip)return ok(window.JSZip);const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  s.onload=()=>window.JSZip?ok(window.JSZip):no(new Error('zip'));s.onerror=()=>no(new Error('zip'));document.head.append(s);});_mkZip.catch(()=>{_mkZip=null;});}return _mkZip;}
function mkPosGrid(label,val,onPick){const box=$('div',{class:'mk-pos',role:'group','aria-label':label});let cur=val;
  const draw=()=>box.replaceChildren(...mkPOS.map((n,i)=>$('button',{type:'button','aria-pressed':String(i===cur),'aria-label':n,title:n,onclick(){cur=i;draw();onPick(i);}},$('i'))));draw();return box;}

/* ==========================================================================
   도구 · K-image notebook (매물 사진 고치기)
   ========================================================================== */
function toolKImage({side,main}){
  const MAX=2400,UNDO=6;
  let imgs=[],cur=-1,mode=store.get('k-image.mode','crop'),fmt=store.get('k-image.fmt','jpg'),sel=null,ratio=0,drag=null,showOrig=false,logo=null,pip=null,busyNow=false;
  if(!mkMODES.some(m=>m[0]===mode))mode='crop';
  const A={b:0,c:0,s:0,w:0},M={kind:'mosaic',str:5},Bg={tol:12,contig:true},Pp={corner:'br',size:28,border:true},B={long:0,wm:true};
  const Wm=Object.assign({text:'',pos:8,size:4,op:85,color:'white',band:false,lpos:0,lsize:16},store.get('k-image.wm',{}));
  const saveWm=()=>store.set('k-image.wm',Wm);
  const cv=$('canvas',{class:'mk-stage-cv',tabindex:0,width:16,height:12,'aria-label':'사진 작업대. 자르기와 가리기에서는 화살표 키로 영역을 옮기고 Shift와 화살표 키로 크기를 바꿔요'}),g=cv.getContext('2d');
  const stage=$('div',{class:'mk-stage'},cv),empty=$('div'),work=$('div',{class:'stack mk-ui',hidden:true}),ctl=$('div',{class:'stack mk-ctl'}),thumbs=$('div',{class:'mk-ths',role:'group','aria-label':'올린 사진'}),
    thumbTools=$('div',{class:'chips'}),stat=$('div',{class:'sub'}),bar=$('div',{class:'chips'}),selBox=$('div',{class:'mk-sel'});
  const im=()=>imgs[cur]||null,rnd=Math.round;

  /* --- 그리기 --- */
  function render(){const m=im();if(!m)return;const c=m.cur;if(cv.width!==c.width||cv.height!==c.height){cv.width=c.width;cv.height=c.height;}
    const W=cv.width,H=cv.height;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.shadowColor='transparent';g.clearRect(0,0,W,H);
    if(showOrig){const o=m.orig,s=Math.min(W/o.width,H/o.height),w=o.width*s,h=o.height*s;g.drawImage(o,(W-w)/2,(H-h)/2,w,h);return;}
    if(mode==='adjust'&&(A.b||A.c||A.s||A.w)){const p=mkScaled(c,760),pg=p.getContext('2d');pg.putImageData(mkAdjust(pg.getImageData(0,0,p.width,p.height),A),0,0);g.imageSmoothingQuality='high';g.drawImage(p,0,0,W,H);}
    else g.drawImage(c,0,0);
    if(mode==='text')mkWatermark(g,W,H,Wm,logo);
    if(mode==='pip'&&pip)mkPipDraw(g,W,H,pip,Pp);
    if((mode==='crop'||mode==='mask')&&sel&&sel.w>0&&sel.h>0){const sc=W/(cv.getBoundingClientRect().width||W),lw=Math.max(1,2*sc),hs=Math.max(6,11*sc);
      if(mode==='crop'){g.fillStyle='rgba(0,0,0,.52)';g.fillRect(0,0,W,sel.y);g.fillRect(0,sel.y+sel.h,W,H-sel.y-sel.h);g.fillRect(0,sel.y,sel.x,sel.h);g.fillRect(sel.x+sel.w,sel.y,W-sel.x-sel.w,sel.h);}
      else{g.fillStyle='rgba(255,255,255,.16)';g.fillRect(sel.x,sel.y,sel.w,sel.h);}
      g.lineWidth=lw*2;g.strokeStyle='rgba(0,0,0,.65)';g.strokeRect(sel.x,sel.y,sel.w,sel.h);g.lineWidth=lw;g.strokeStyle='#FFFFFF';g.strokeRect(sel.x,sel.y,sel.w,sel.h);
      [[sel.x,sel.y],[sel.x+sel.w,sel.y],[sel.x,sel.y+sel.h],[sel.x+sel.w,sel.y+sel.h]].forEach(p=>{g.fillStyle='#FFFFFF';g.fillRect(p[0]-hs/2,p[1]-hs/2,hs,hs);g.lineWidth=lw;g.strokeStyle='rgba(0,0,0,.7)';g.strokeRect(p[0]-hs/2,p[1]-hs/2,hs,hs);});}}
  function drawStat(){const m=im();stat.textContent=m?m.name+' · '+m.cur.width+' × '+m.cur.height+'px'+(m.shrunk?' · 긴 변 '+MAX+'px로 줄여서 작업 중':''):'';}
  function drawThumbs(){thumbs.replaceChildren(...imgs.map((m,i)=>{const t=$('canvas',{width:112,height:112}),tg=t.getContext('2d');tg.fillStyle='#fff';tg.fillRect(0,0,112,112);cvCover(tg,m.cur,0,0,112,112);
      return $('button',{type:'button',class:'mk-th','aria-pressed':String(i===cur),'aria-label':(i+1)+'번 사진 '+m.name,title:m.name,onclick(){pick(i);}},t);}));
    thumbTools.replaceChildren(...(imgs.length?[$('button',{type:'button',class:'btn btn-text',text:'이 사진 빼기',onclick(){imgs.splice(cur,1);pick(Math.min(cur,imgs.length-1));}}),
      imgs.length>1?$('button',{type:'button',class:'btn btn-text',text:'모두 빼기',onclick(){imgs=[];pick(-1);}}):null]:[]));}
  function drawBar(){const m=im();bar.replaceChildren(
    $('button',{type:'button',class:'btn',disabled:!m||!m.undo.length,text:'되돌리기',onclick(){m.redo.push(m.cur);m.cur=m.undo.pop();after();}}),
    $('button',{type:'button',class:'btn',disabled:!m||!m.redo.length,text:'다시 하기',onclick(){m.undo.push(m.cur);m.cur=m.redo.pop();after();}}),origBtn,
    $('button',{type:'button',class:'btn btn-text',disabled:!m||!m.undo.length,text:'처음 사진으로',onclick(){commit(mkCopy(m.orig),'처음 사진으로 돌렸어요');}}));}
  const origBtn=$('button',{type:'button',class:'btn mk-hold','aria-pressed':'false',text:'원본 보기 (누르는 동안)'});origBtn.addEventListener('contextmenu',e=>e.preventDefault());
  const hold=on=>{if(showOrig===on)return;showOrig=on;origBtn.setAttribute('aria-pressed',String(on));render();};
  origBtn.addEventListener('pointerdown',e=>{e.preventDefault();hold(true);});['pointerup','pointerleave','pointercancel','blur'].forEach(t=>origBtn.addEventListener(t,()=>hold(false)));
  origBtn.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();hold(true);}});origBtn.addEventListener('keyup',()=>hold(false));
  function commit(next,msg){const m=im();if(!m)return;m.undo.push(m.cur);if(m.undo.length>UNDO)m.undo.shift();m.redo=[];m.cur=next;after(msg);}
  function after(msg){sel=null;drawThumbs();drawBar();drawStat();render();syncSel();if(msg)toast(msg);}
  function pick(i){cur=i;sel=null;const has=!!im();work.hidden=!has;empty.hidden=has;drawThumbs();drawBar();drawStat();drawCtl();if(has)render();}

  /* --- 사진 올리기 --- */
  async function addFiles(files){const ok=files.filter(mkIsImg);if(!ok.length){toast('사진 파일을 골라 주세요');return;}
    const take=ok.slice(0,Math.max(0,20-imgs.length)),over=ok.length-take.length;if(!take.length){toast('한 번에 20장까지 다룰 수 있어요. 사진을 빼고 다시 올려 주세요');return;}
    let bad=0,shr=0,added=0;for(const f of take){try{const c=await mkToCanvas(f,MAX);imgs.push({id:uid(),name:f.name||'사진',orig:c,cur:c,undo:[],redo:[],shrunk:c.shrunk});added++;if(c.shrunk)shr++;}catch(e){bad++;}}
    if(added)pick(cur<0?0:imgs.length-1);
    toast(over?('20장까지만 다룰 수 있어 '+over+'장은 올리지 않았어요'):bad?(bad+'장은 열 수 없었어요. JPG · PNG · WebP로 올려 주세요'):shr?('큰 사진 '+shr+'장은 긴 변 '+MAX+'px로 줄여서 작업해요'):added+'장을 올렸어요');}
  function addPractice(){const c=mkPractice();imgs.push({id:uid(),name:'연습용 그림.png',orig:c,cur:c,undo:[],redo:[],shrunk:false});pick(imgs.length-1);}

  /* --- 영역(자르기 · 가리기) --- */
  const fix=()=>{if(!sel)return;const W=cv.width,H=cv.height;sel.w=Math.max(4,Math.min(W,sel.w));sel.h=Math.max(4,Math.min(H,sel.h));sel.x=Math.max(0,Math.min(W-sel.w,sel.x));sel.y=Math.max(0,Math.min(H-sel.h,sel.y));};
  function rectFrom(ax,ay,x,y){const W=cv.width,H=cv.height;x=Math.max(0,Math.min(W,x));y=Math.max(0,Math.min(H,y));let w=Math.abs(x-ax),h=Math.abs(y-ay);
    if(mode==='crop'&&ratio){if(w/ratio>h)h=w/ratio;else w=h*ratio;const mw=x>=ax?W-ax:ax,mh=y>=ay?H-ay:ay,s=Math.min(1,w?mw/w:1,h?mh/h:1);w*=s;h*=s;}
    return {x:x>=ax?ax:ax-w,y:y>=ay?ay:ay-h,w,h};}
  function defaultSel(){const W=cv.width,H=cv.height;let w,h;
    if(mode==='crop'&&ratio){w=W*.9;h=w/ratio;if(h>H*.9){h=H*.9;w=h*ratio;}}else{const f=mode==='mask'?.3:.8;w=W*f;h=H*f;}
    sel={x:rnd((W-w)/2),y:rnd((H-h)/2),w:rnd(w),h:rnd(h)};}
  const selIn={};
  function syncSel(){['x','y','w','h'].forEach(k=>{if(selIn[k]&&document.activeElement!==selIn[k])selIn[k].value=sel?rnd(sel[k]):'';});}
  function selFields(){selBox.replaceChildren(...[['x','왼쪽'],['y','위'],['w','너비'],['h','높이']].map(([k,l])=>{const id='mk-k-sel-'+k;
      selIn[k]=inputEl(id,'',sel?rnd(sel[k]):'','number',{min:0,inputmode:'numeric',oninput(e){const v=Math.max(0,+e.target.value||0);if(!sel)defaultSel();sel[k]=v;
        if(mode==='crop'&&ratio){if(k==='w')sel.h=v/ratio;if(k==='h')sel.w=v*ratio;}fix();render();syncSel();}});
      return field(l+' (px)',selIn[k],id);}));return selBox;}
  const toImg=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height,sc:cv.width/r.width};};
  cv.addEventListener('pointerdown',e=>{const m=im();if(!m||showOrig||busyNow)return;const p=toImg(e);
    if(mode==='bg'){e.preventDefault();erase(p);return;}
    if(mode!=='crop'&&mode!=='mask')return;
    e.preventDefault();try{cv.setPointerCapture(e.pointerId);}catch(x){}const hs=20*p.sc;
    if(sel){const cs=[[sel.x,sel.y],[sel.x+sel.w,sel.y],[sel.x,sel.y+sel.h],[sel.x+sel.w,sel.y+sel.h]],ci=cs.findIndex(c=>Math.abs(c[0]-p.x)<=hs&&Math.abs(c[1]-p.y)<=hs);
      if(ci>=0){drag={t:'new',ax:cs[3-ci][0],ay:cs[3-ci][1]};return;}
      if(p.x>=sel.x&&p.x<=sel.x+sel.w&&p.y>=sel.y&&p.y<=sel.y+sel.h){drag={t:'move',dx:p.x-sel.x,dy:p.y-sel.y};return;}}
    drag={t:'new',ax:p.x,ay:p.y};sel={x:p.x,y:p.y,w:0,h:0};render();});
  cv.addEventListener('pointermove',e=>{if(!drag||!sel)return;const p=toImg(e);
    if(drag.t==='move'){sel.x=Math.max(0,Math.min(cv.width-sel.w,p.x-drag.dx));sel.y=Math.max(0,Math.min(cv.height-sel.h,p.y-drag.dy));}else sel=rectFrom(drag.ax,drag.ay,p.x,p.y);
    render();syncSel();});
  const endDrag=()=>{if(!drag)return;drag=null;if(sel&&(sel.w<6||sel.h<6))sel=null;if(sel){sel={x:rnd(sel.x),y:rnd(sel.y),w:rnd(sel.w),h:rnd(sel.h)};fix();}render();syncSel();};
  cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
  cv.addEventListener('keydown',e=>{if(mode!=='crop'&&mode!=='mask'||!im())return;const k=e.key;if(!/^Arrow/.test(k)&&k!=='Enter')return;e.preventDefault();
    if(!sel){defaultSel();render();syncSel();return;}if(k==='Enter')return;
    const st=e.altKey?1:Math.max(1,rnd(cv.width/100)),dx=k==='ArrowLeft'?-st:k==='ArrowRight'?st:0,dy=k==='ArrowUp'?-st:k==='ArrowDown'?st:0;
    if(e.shiftKey){if(dx){sel.w=Math.max(8,sel.w+dx);if(mode==='crop'&&ratio)sel.h=sel.w/ratio;}if(dy){sel.h=Math.max(8,sel.h+dy);if(mode==='crop'&&ratio)sel.w=sel.h*ratio;}}else{sel.x+=dx;sel.y+=dy;}
    fix();render();syncSel();});

  /* --- 작업 실행 --- */
  const needSel=()=>{if(sel&&sel.w>=6&&sel.h>=6)return true;toast('사진 위를 끌어서 영역을 먼저 잡아 주세요');return false;};
  const selRect=()=>({x:rnd(sel.x),y:rnd(sel.y),w:Math.max(1,rnd(sel.w)),h:Math.max(1,rnd(sel.h))});
  function doCrop(){const m=im();if(!m||!needSel())return;const r=selRect(),n=document.createElement('canvas');n.width=r.w;n.height=r.h;n.getContext('2d').drawImage(m.cur,r.x,r.y,r.w,r.h,0,0,r.w,r.h);commit(n,'잘랐어요');}
  function doMask(){const m=im();if(!m||!needSel())return;const r=selRect(),n=mkCopy(m.cur),block=Math.max(4,rnd((6+M.str*4)*Math.max(n.width,n.height)/1000));
    if(M.kind==='mosaic')mkMosaic(n,r,block);else mkBlurRect(n,r,block);commit(n,'가렸어요. 더 가릴 곳이 있으면 다시 영역을 잡아 주세요');}
  function doAdjust(){const m=im();if(!m)return;if(!(A.b||A.c||A.s||A.w)){toast('슬라이더를 먼저 움직여 주세요');return;}
    const n=mkCopy(m.cur),ng=n.getContext('2d');ng.putImageData(mkAdjust(ng.getImageData(0,0,n.width,n.height),A),0,0);A.b=A.c=A.s=A.w=0;commit(n,'적용했어요');drawCtl();}
  function doAuto(){const m=im();if(!m)return;const n=mkAutoLevels(m.cur);if(!n){toast('이미 밝기가 고른 사진이라 고칠 것이 없어요');return;}A.b=A.c=A.s=A.w=0;commit(n,'자동으로 밝기를 고쳤어요');drawCtl();}
  function doText(){const m=im();if(!m)return;if(!String(Wm.text||'').trim()&&!logo){toast('넣을 글자를 적거나 로고를 올려 주세요');return;}const n=mkCopy(m.cur);mkWatermark(n.getContext('2d'),n.width,n.height,Wm,logo);commit(n,'넣었어요');}
  function doPip(){const m=im();if(!m)return;if(!pip){toast('작은 사진을 먼저 올려 주세요');return;}const n=mkCopy(m.cur);mkPipDraw(n.getContext('2d'),n.width,n.height,pip,Pp);commit(n,'넣었어요');}
  function erase(p){const m=im();if(!m)return;const n=mkCopy(m.cur),cnt2=mkErase(n,p.x,p.y,Bg.tol,Bg.contig);
    if(!cnt2){toast('이미 지운 곳이에요. 다른 곳을 눌러 주세요');return;}commit(n,'비슷한 색 '+rnd(cnt2/(n.width*n.height)*100)+'%를 지웠어요');}
  function eraseCorners(){const m=im();if(!m)return;const n=mkCopy(m.cur),W=n.width,H=n.height;let t=0;[[0,0],[W-1,0],[0,H-1],[W-1,H-1]].forEach(c=>{t+=mkErase(n,c[0],c[1],Bg.tol,Bg.contig);});
    if(!t){toast('네 귀퉁이는 이미 투명해요');return;}commit(n,'네 귀퉁이와 비슷한 색 '+rnd(t/(W*H)*100)+'%를 지웠어요');}
  async function toBlob(c){if(fmt==='png')return canvasBlob(c,'image/png');const t=document.createElement('canvas');t.width=c.width;t.height=c.height;const tg=t.getContext('2d');tg.fillStyle='#FFFFFF';tg.fillRect(0,0,t.width,t.height);tg.drawImage(c,0,0);return canvasBlob(t,'image/jpeg',.9);}
  const outName=(m,i)=>String(m.name||'사진').replace(/\.[a-z0-9]+$/i,'').replace(/[\\/:*?"<>|]/g,' ').slice(0,60)+'-고침'+(i!=null?'-'+(i+1):'')+'.'+fmt;
  const one=async()=>{const m=im();if(!m){toast('사진을 먼저 올려 주세요');return null;}return {name:outName(m),data:await toBlob(m.cur)};};
  async function batchFiles(){const out=[];for(let i=0;i<imgs.length;i++){let c=imgs[i].cur;if(B.long&&Math.max(c.width,c.height)>B.long)c=mkScaled(c,B.long);
      if(B.wm&&(String(Wm.text||'').trim()||logo)){if(c===imgs[i].cur)c=mkCopy(c);mkWatermark(c.getContext('2d'),c.width,c.height,Wm,logo);}
      out.push({name:outName(imgs[i],i),data:await toBlob(c)});}return out;}
  async function doBatch(zip,btn){if(!imgs.length||busyNow)return;if(!(await canSave())){toast('이 화면에서는 한꺼번에 저장할 수 없어요. 사진을 하나씩 골라 「크게 보기」로 저장해 주세요');return;}
    busyNow=true;btn.disabled=true;try{const files=await batchFiles();
      if(zip){let Z=null;try{Z=await mkLoadZip();}catch(e){}
        if(Z){const z=new Z();files.forEach(f=>z.file(f.name,f.data));await saveFile('k-image-사진-'+files.length+'장.zip',await z.generateAsync({type:'blob'}));return;}
        toast('묶음 파일을 만드는 부품을 불러오지 못해 한 장씩 저장해요');}
      for(const f of files){if(!(await saveFile(f.name,f.data)))break;}}
    catch(e){console.error(e);toast('저장할 파일을 만들지 못했어요');}finally{busyNow=false;btn.disabled=false;}}

  /* --- 작업별 조작 칸 --- */
  function drawCtl(){const m=im();cv.style.touchAction=(mode==='crop'||mode==='mask'||mode==='bg')?'none':'';cv.style.cursor=mode==='bg'?'crosshair':(mode==='crop'||mode==='mask')?'crosshair':'';
    if(!m){ctl.replaceChildren();return;}const act=(label,fn,primary)=>$('button',{type:'button',class:'btn'+(primary?' btn-primary':''),text:label,onclick:fn});
    const selBtn=act('가운데에 영역 잡기',()=>{defaultSel();render();syncSel();});let kids=[];
    if(mode==='crop')kids=[field('비율',chips('비율',mkRATIO,ratio,v=>{ratio=v;if(sel||v){defaultSel();}render();syncSel();}).el),selFields(),$('div',{class:'chips'},act('자르기',doCrop,true),selBtn),
      $('p',{class:'hint',text:'사진 위를 끌어 남길 곳을 잡아요. 모서리를 끌면 크기가, 안쪽을 끌면 자리가 바뀌어요. 작업대를 누른 뒤 화살표 키로 옮기고 Shift + 화살표 키로 크기를 바꿀 수도 있어요.'})];
    else if(mode==='adjust'){const rs=[['b','밝기'],['c','대비'],['s','채도'],['w','따뜻함']].map(([k,l])=>mkRange('mk-k-a'+k,l,-100,100,A[k],v=>{A[k]=v;render();}));
      kids=[$('div',{class:'mk-g2'},rs),$('div',{class:'chips'},act('적용',doAdjust,true),act('자동 보정',doAuto),act('처음 값으로',()=>{A.b=A.c=A.s=A.w=0;rs.forEach(r=>r.set(0));render();})),
        $('p',{class:'hint',text:'어두운 실내 사진은 「자동 보정」을 먼저 눌러 보세요. 실제보다 지나치게 밝거나 선명하게 고치면 현장과 달라 보일 수 있어요.'})];}
    else if(mode==='mask')kids=[field('방식',chips('가리는 방식',[['mosaic','모자이크'],['blur','흐림']],M.kind,v=>{M.kind=v;}).el),mkRange('mk-k-mstr','세기',1,10,M.str,v=>{M.str=v;}),selFields(),
      $('div',{class:'chips'},act('가리기',doMask,true),selBtn),$('p',{class:'hint',text:'사람 얼굴, 차량 번호판, 문패, 우편물, 서류처럼 누구인지 알 수 있는 곳을 끌어서 가려요. 자동 얼굴 인식은 없어서 가릴 곳을 직접 잡아야 해요.'})];
    else if(mode==='text')kids=[field('글자 (세 줄까지)',$('textarea',{class:'inp',id:'mk-k-wt',style:'min-height:72px',maxlength:90,placeholder:'예) ○○공인중개사사무소 02-000-0000',oninput(e){Wm.text=e.target.value;saveWm();render();}},Wm.text||''),'mk-k-wt'),
      $('div',{class:'mk-g2'},$('div',{class:'field'},$('span',{class:'lab',text:'글자 위치'}),mkPosGrid('글자 위치',Wm.pos,v=>{Wm.pos=v;saveWm();render();})),
        $('div',{class:'stack',style:'gap:12px'},mkRange('mk-k-wsz','글자 크기',2,12,Wm.size,v=>{Wm.size=v;saveWm();render();}),mkRange('mk-k-wop','진하기',20,100,Wm.op,v=>{Wm.op=v;saveWm();render();},'%'))),
      field('글자 색',chips('글자 색',[['white','흰색'],['black','검정'],['gold','금색']],Wm.color,v=>{Wm.color=v;saveWm();render();}).el),checkRow('글자 뒤에 띠 깔기',Wm.band,v=>{Wm.band=v;saveWm();render();},'mk-k-wband'),
      dropZone(logo?'다른 로고로 바꾸기':'로고 그림 올리기 (배경이 투명한 PNG가 좋아요)','image/*',async fs=>{const f=fs.find(mkIsImg);if(!f)return;try{logo=await mkToCanvas(f,1200);drawCtl();render();}catch(e){toast('이 그림은 열 수 없어요');}}),
      logo?$('div',{class:'mk-g2'},$('div',{class:'field'},$('span',{class:'lab',text:'로고 위치'}),mkPosGrid('로고 위치',Wm.lpos,v=>{Wm.lpos=v;saveWm();render();})),
        $('div',{class:'stack',style:'gap:12px'},mkRange('mk-k-lsz','로고 크기',5,40,Wm.lsize,v=>{Wm.lsize=v;saveWm();render();},'%'),act('로고 빼기',()=>{logo=null;drawCtl();render();}))):null,
      $('div',{class:'chips'},act('넣기',doText,true)),$('p',{class:'hint',text:'미리보기대로 사진에 넣어요. 글자와 위치는 이 브라우저에 저장돼 다음 사진에도 그대로 써요. 로고 그림은 저장하지 않아요.'})];
    else if(mode==='pip')kids=[dropZone(pip?'다른 사진으로 바꾸기':'작은 사진 올리기','image/*',async fs=>{const f=fs.find(mkIsImg);if(!f)return;try{pip=await mkToCanvas(f,1600);drawCtl();render();}catch(e){toast('이 사진은 열 수 없어요');}}),
      imgs.length>1?$('div',{class:'chips'},imgs.map((x,i)=>i===cur?null:act((i+1)+'번 사진 쓰기',()=>{pip=x.cur;drawCtl();render();}))):null,
      field('자리',chips('자리',[['tl','왼쪽 위'],['tr','오른쪽 위'],['bl','왼쪽 아래'],['br','오른쪽 아래']],Pp.corner,v=>{Pp.corner=v;render();}).el),mkRange('mk-k-psz','크기',15,45,Pp.size,v=>{Pp.size=v;render();},'%'),
      checkRow('흰 테두리 두르기',Pp.border,v=>{Pp.border=v;render();},'mk-k-pbd'),$('div',{class:'chips'},act('넣기',doPip,true),pip?act('작은 사진 빼기',()=>{pip=null;drawCtl();render();}):null),
      $('p',{class:'hint',text:'거실 사진 구석에 평면도나 다른 방 사진을 작게 넣을 때 써요.'})];
    else if(mode==='bg')kids=[mkRange('mk-k-tol','비슷한 색으로 볼 범위',1,60,Bg.tol,v=>{Bg.tol=v;}),checkRow('누른 곳과 이어진 부분만 지우기',Bg.contig,v=>{Bg.contig=v;},'mk-k-contig'),$('div',{class:'chips'},act('네 귀퉁이 색 지우기',eraseCorners)),
      $('p',{class:'hint warn',text:'사진에서 지울 색을 눌러요. 누르기 어려우면 「네 귀퉁이 색 지우기」를 써도 돼요. 누른 곳과 비슷한 색을 투명하게 만드는 간단한 방식이라 로고나 평면도처럼 배경이 단색인 그림에 맞아요. 배경이 복잡한 사진은 깔끔하게 지워지지 않아요. 투명한 곳을 살리려면 PNG로 저장해 주세요.'})];
    else{const zipBtn=act('zip 한 파일로 저장',()=>doBatch(true,zipBtn),true),eachBtn=act('한 장씩 저장',()=>doBatch(false,eachBtn));const has=String(Wm.text||'').trim()||logo;
      kids=[$('p',{class:'t2',text:'올린 사진 '+imgs.length+'장을 지금 고친 모습대로 한꺼번에 저장해요.'}),
        field('긴 변 크기',(()=>{const el=selectEl('mk-k-blong',[[0,'지금 크기 그대로'],[1080,'1080px'],[1600,'1600px'],[2000,'2000px']],B.long);el.addEventListener('change',()=>{B.long=+el.value;});return el;})(),'mk-k-blong'),
        checkRow(has?'「글 · 로고 넣기」에 적어 둔 글과 로고를 모든 사진에 넣기':'글 · 로고 넣기 (먼저 「글 · 로고 넣기」에서 글자를 적어 주세요)',B.wm,v=>{B.wm=v;},'mk-k-bwm'),
        field('저장 형식',chips('저장 형식',[['jpg','JPG'],['png','PNG']],fmt,v=>{fmt=v;store.set('k-image.fmt',v);fmtChips.set(v);}).el),$('div',{class:'chips'},zipBtn,eachBtn),
        $('p',{class:'hint',text:'이미 글자를 넣어 저장한 사진에는 한 번 더 겹쳐 들어가니, 글자를 넣지 않은 사진에만 써 주세요. 한 장씩 저장하면 저장 창이 사진 수만큼 떠요.'})];}
    ctl.replaceChildren(...kids.filter(Boolean));}

  /* --- 화면 --- */
  const fmtChips=chips('저장 형식',[['jpg','JPG (사진)'],['png','PNG (투명 유지)']],fmt,v=>{fmt=v;store.set('k-image.fmt',v);if(mode==='batch')drawCtl();});
  side.append($('div',{class:'stack mk-ui'},dropZone('사진 올리기 (여러 장을 끌어다 놓아도 돼요)','image/*',addFiles,true),thumbs,thumbTools,
    $('p',{class:'hint',text:'사진은 이 브라우저 안에서만 고치고 어디로도 보내지 않아요. 페이지를 닫으면 사라지니 고친 사진은 꼭 저장해 주세요. 저장한 사진에는 찍은 위치 같은 사진 정보(EXIF)가 남지 않아요.'}),
    $('p',{class:'hint warn',text:'매물 사진은 구조 · 면적 · 시설 · 전망이 실제와 달라 보이게 고치면 표시 · 광고 위반(부당한 표시 · 광고)이 될 수 있어요. 밝기 보정과 개인정보 가리기 정도로만 써 주세요. 사람 얼굴과 차량 번호판은 꼭 가려 주세요.'})));
  empty.append(panel('사진을 올리면 작업대가 열려요','자르기 · 밝기 고치기 · 가리기 · 글과 로고 넣기 · 사진 안에 사진 · 배경 지우기 · 여러 장 한꺼번에',
    $('p',{class:'t2 muted',text:'왼쪽(휴대폰은 위쪽) 칸에 사진을 올려 주세요. JPG · PNG · WebP를 열 수 있고, 한 번에 20장까지 다룰 수 있어요. 휴대폰에서는 10장 안팎이 알맞아요.'}),
    $('div',{class:'chips',style:'margin-top:12px'},$('button',{type:'button',class:'btn',text:'연습용 그림으로 해 보기',onclick:addPractice}))));
  work.append(panel('작업대',null,tools(bar),stat,stage,
      $('div',{class:'mk-modes'},chips('작업 고르기',mkMODES,mode,v=>{mode=v;store.set('k-image.mode',v);sel=null;A.b=A.c=A.s=A.w=0;drawCtl();render();}).el),ctl),
    panel('저장','지금 보이는 사진 한 장을 저장해요',field('저장 형식',fmtChips.el),
      $('div',{class:'chips',style:'margin-top:12px'},fileBtn('저장',one,{primary:true,onNo:f=>showImage(f.data,'고친 사진')}),
        $('button',{type:'button',class:'btn',async onclick(){const f=await one();if(f)showImage(f.data,'고친 사진');}},icon('img',15),'크게 보기'),
        $('a',{class:'btn',href:'#flyer',onclick(){const m=im();if(m)handoff2={photo:mkCopy(m.cur)};}},'이 사진으로 광고지 만들기')),
      $('p',{class:'hint',style:'margin-top:10px',text:'「이 사진으로 광고지 만들기」를 누르면 지금 보이는 사진이 매물광고지의 배경으로 깔려요. 저장은 따로 해 주세요.'})));
  main.append(empty,work);pick(-1);
  const ro=()=>{if(!cv.isConnected){window.removeEventListener('resize',ro);return;}if(im())render();};window.addEventListener('resize',ro,{passive:true});
}
defTool({id:'k-image',name:'K-image notebook',icon:'photo',desc:'매물 사진을 자르고 고치고, 얼굴 · 번호판을 가려 저장합니다. 사진은 이 브라우저 안에서만 처리합니다.',src:'내가 올리는 사진',kw:'사진 이미지 편집 모자이크 밝기 보정 자르기 로고 워터마크 배경 지우기 매물 사진 일괄 글',render:toolKImage});
