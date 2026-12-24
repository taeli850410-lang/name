/* ==========================================================================
   중개 계약 묶음 · 양성화 3D 시뮬레이터 / 공동중개 / 매물보고서 스타일 샘플
   접두사: JS op · CSS .op- · id op-
   ========================================================================== */

/* 도구 화면을 떠나면(#app 내용이 바뀌면) 한 번 부른다 */
function opOnLeave(el,fn){const app=document.getElementById('app');if(!app||!window.MutationObserver)return;
  const mo=new MutationObserver(()=>{if(!el.isConnected){mo.disconnect();fn();}});mo.observe(app,{childList:true});}
const opSum=a=>a.reduce((x,y)=>x+(+y||0),0);
const opR1=v=>(Math.round((+v||0)*10)/10).toLocaleString('ko-KR');
/* CSS 변수 색 → [r,g,b] (캔버스에 그릴 때 씀) */
function opRgb(v){const c=opRgb.c||(opRgb.c=document.createElement('canvas').getContext('2d'));c.fillStyle='#808080';c.fillStyle=v;
  const m=/^#([0-9a-f]{6})$/i.exec(c.fillStyle);if(!m)return [128,128,128];const n=parseInt(m[1],16);return [n>>16,(n>>8)&255,n&255];}
const opVar=n=>opRgb(getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#808080');
const opMix=(a,b,t)=>a.map((x,i)=>Math.round(x+(b[i]-x)*t));
const opCss=(a,al)=>al==null?'rgb('+a.join(',')+')':'rgba('+a.join(',')+','+al+')';

/* ==========================================================================
   도구 · 양성화 3D 시뮬레이터
   ========================================================================== */
const opKinds=[['multi','다가구'],['house','단독'],['villa','다세대 한 세대']];
/* [키, 이름, 면적이 늘어나는가, 붙는 자리] */
const opVTypes=[['roof','옥탑 증축',true,'roof'],['piloti','필로티 막음',true,'piloti'],['balcony','베란다 · 발코니 확장',true,'floor'],['terrace','테라스 증축',true,'floor'],
  ['yard','마당 증축',true,'yard'],['use','근생을 주거로 사용',false,'floor'],['split','가구 수 늘림(방 쪼개기)',false,'floor']];
const opVT=k=>opVTypes.find(x=>x[0]===k)||opVTypes[0];
const opUses=[['home','주택'],['shop','근린생활시설'],['piloti','필로티 주차장'],['roofx','옥탑(면적 제외)'],['etc','그 밖']];
const opLimitTxt='다세대 한 세대 전용 85㎡ · 단독 165㎡(조례로 330㎡까지) · 다가구 연면적 660㎡';
function opYsSample(){return {src:'sample',addr:'',name:'예시 건물',kind:'multi',plat:198,zone:'제2종일반주거지역',houseLimit:165,tot:null,
  floors:[{id:'f1',lv:1,area:110,use:'piloti'},{id:'f2',lv:2,area:110,use:'home'},{id:'f3',lv:3,area:110,use:'home'},{id:'f4',lv:4,area:110,use:'home'}],
  viol:[{id:'v1',type:'roof',lv:4,area:24,on:true},{id:'v2',type:'piloti',lv:1,area:30,on:true}],unit:{lv:2,area:59},ans:{}};}
const opLvLabel=f=>f.use==='roofx'?'옥탑':f.lv<0?'지'+(-f.lv)+'층':f.lv+'층';
const opCore=f=>f.use==='piloti'?Math.max(0,+f.core||0):0;
const opSortFloors=S=>{S.floors.sort((a,b)=>(a.use==='roofx')-(b.use==='roofx')||a.lv-b.lv);};

/* 면적 판정: 대장 면적 + 늘어난 위반 면적을 한도와 견줌. 넘는 만큼은 목록 아래쪽 위반부터 철거로 잡는다(추정) */
function opYsJudge(S){
  const counted=S.floors.filter(f=>f.use!=='piloti'&&f.use!=='roofx');
  /* 필로티 층에 대장으로 올라 있는 계단실 등(core)은 연면적에 들어간다 */
  const sum=opSum(counted.map(f=>f.area))+opSum(S.floors.map(opCore));
  const legal=S.tot>0?S.tot:sum;
  const on=S.viol.filter(v=>v.on),add=on.filter(v=>opVT(v.type)[2]&&v.area>0),addSum=opSum(add.map(v=>v.area));
  const limit=S.kind==='multi'?660:S.kind==='house'?(S.houseLimit===330?330:165):85;
  const base=S.kind==='villa'?(+S.unit.area||0):legal;
  const total=base+addSum,over=Math.max(0,total-limit),baseOver=base>limit;
  const parts={};let rem=over;
  for(const v of [...add].reverse()){const d=Math.min(v.area,rem);parts[v.id]={keep:v.area-d,demo:d};rem-=d;}
  const demo=opSum(Object.values(parts).map(p=>p.demo)),keep=addSum-demo;
  /* 참고용 건폐율 · 용적률 */
  const ground=S.floors.filter(f=>f.lv>0&&f.use!=='roofx');
  const foot=Math.max(0,...ground.map(f=>f.area));
  const farArea=opSum(ground.filter(f=>f.use!=='piloti').map(f=>f.area))+opSum(ground.map(opCore));
  const footAdd=opSum(add.filter(v=>v.type==='yard').map(v=>v.area));
  const z=ZONE[S.zone]||null,plat=+S.plat||0;
  const bcr=plat?(foot+footAdd)/plat*100:null,far=plat?(farArea+addSum)/plat*100:null;
  /* 다가구: 주택으로 쓰는 지상 층수(필로티 주차장 층 제외). 옥탑을 주거로 늘리면 한 층이 더해진다 */
  const homeFloors=ground.filter(f=>f.use==='home'||(f.use==='shop'&&on.some(v=>v.type==='use'&&v.lv===f.lv))).length+(on.some(v=>v.type==='roof')?1:0)+(on.some(v=>v.type==='piloti')&&ground.some(f=>f.use==='piloti')?1:0);
  return {legal,sum,base,addSum,total,limit,over,baseOver,parts,demo,keep,on,add,foot,farArea,bcr,far,z,plat,homeFloors};
}
/* 7문항 점검 */
const opYsQ=[['built','2023년 12월 31일 전에 사실상 다 지었나요?',[['y','예 · 항공사진으로 확인'],['n','아니요 · 그 뒤 공사'],['?','모르겠어요']],'n','2023.12.31 뒤에 한 공사는 대상이 아니에요.'],
  ['live','위반 부분을 주거용으로 쓰나요?',[['y','예 · 사람이 사는 집'],['n','아니요 · 상가 · 창고 등'],['?','모르겠어요']],'n','주거용이 아닌 부분은 대상이 아닐 가능성이 커요.'],
  ['zone','도시계획시설 · 개발제한구역 · 접도구역 · 보전산지에 걸리나요?',[['n','걸리지 않음'],['y','걸림'],['?','토지이음에서 아직 확인 안 함']],'y','제외 구역에 걸리면 대상이 아니에요.'],
  ['before','예전 양성화 때 이미 정리한 건물인가요?',[['n','아니요'],['y','예']],'y','예전 양성화로 정리한 건물은 다시 받을 수 없어요.'],
  ['safe','구조 안전에 문제가 있어 보이나요?',[['n','문제 없어 보임'],['y','기울기 · 균열 등 문제'],['?','모르겠어요']],null,'구조 안전 문제는 건축사 현장조사에서 걸러져요.'],
  ['sun','일조 · 주차 대수 · 이웃 대지 경계 문제가 있나요?',[['n','없어 보임'],['y','있음'],['?','모르겠어요']],null,'일조 · 주차 · 경계 문제는 건축위원회 심의에서 따져요.'],
  ['own','소유자 동의와 대지 권리 서류가 있고, 밀린 과태료 · 이행강제금은 없나요?',[['y','모두 갖춤'],['n','빠진 것이 있음'],['?','모르겠어요']],null,'소유자 동의와 대지 권리 증명서류가 있어야 하고, 밀린 과태료 · 이행강제금이 없어야 사용승인을 받을 수 있어요.']];
function opYsVerdict(S,J){const a=S.ans||{},bad=[],unk=[];
  if(J.baseOver)bad.push((S.kind==='villa'?'세대 전용면적':'대장 연면적')+'만으로 한도 '+J.limit+'㎡를 넘어요.');
  opYsQ.forEach(([k,t,opts,badV,msg])=>{const v=a[k];
    if(badV&&v===badV)bad.push(msg);
    else if(!badV&&((k==='own'&&v==='n')||(k!=='own'&&v==='y')))unk.push(msg);
    else if(!v||v==='?')unk.push('확인 안 됨: '+t);});
  if(!J.baseOver&&J.over>0)unk.push('한도를 '+opR1(J.over)+'㎡ 넘어요. 넘는 만큼 철거해야 한도 안으로 들어와요(추정).');
  if(S.kind==='villa'&&!(+S.unit.area>0))unk.push('세대 전용면적을 적어 주세요. 다세대는 세대 전용면적으로 한도 85㎡를 따져요.');
  if(J.on.some(v=>v.type==='use'||v.type==='split'))unk.push('근생을 주거로 쓰거나 가구 수를 늘린 부분은 주차 · 피난 · 방화 기준을 채워야 대상이 돼요. 건축사와 확인해 주세요.');
  if(!J.on.length)unk.push('켜 둔 위반 요소가 없어요.');
  return bad.length?{k:'bad',t:'✕ 대상이 아닐 가능성이 커요',why:bad}:unk.length?{k:'warn',t:'! 확인이 더 필요해요',why:unk}:{k:'ok',t:'✓ 대상일 가능성이 높아요',why:['면적이 한도 안이고 걸리는 항목이 없어요. 건축사 현장조사로 넘길 수 있어요.']};}

/* ---------- 3D 장면 만들기 (단위 m) ---------- */
function opYsScene(S,J,mode){
  const R=1.3,dim=a=>{const w=Math.sqrt(Math.max(a,1)*R);return [w,Math.max(a,1)/w];};
  const boxes=[],tags=[];
  const B=(x0,x1,y0,y1,z0,z1,mat,o)=>{boxes.push(Object.assign({x0,x1,y0,y1,z0,z1,mat},o||{}));};
  const fl=[...S.floors].filter(f=>f.use!=='roofx').sort((a,b)=>a.lv-b.lv);
  const und=fl.filter(f=>f.lv<0).sort((a,b)=>b.lv-a.lv),gr=fl.filter(f=>f.lv>0);
  const HF=3,HB=2.6;let z=0;const pos={};
  und.forEach(f=>{const [w,d]=dim(f.area);B(-w/2,w/2,-d/2,d/2,z-HB,z,'under',{f});pos[f.lv]={w,d,z0:z-HB,z1:z};z-=HB;});
  z=0;const vOn=S.viol.filter(v=>v.on);
  const tagK=v=>{if(mode==='before')return 'viol';const p=J.parts[v.id];return !p||p.demo<=0?'keep':p.keep<=0?'demo':'part';};
  const matOf=v=>{if(mode==='before')return ['viol'];const p=J.parts[v.id];if(!p)return ['keep'];return p.demo<=0?['keep']:p.keep<=0?['demo']:['keep','demo',p.keep/(p.keep+p.demo)];};
  gr.forEach(f=>{const [w,d]=dim(f.area);const p={w,d,z0:z,z1:z+HF};pos[f.lv]=p;
    const mark=vOn.filter(v=>(v.type==='use'||v.type==='split')&&v.lv===f.lv);
    if(f.use==='piloti'){const c=0.55;[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy])=>{const cx=sx*(w/2-c/2),cy=sy*(d/2-c/2);B(cx-c/2,cx+c/2,cy-c/2,cy+c/2,z,z+HF,'legal');});
      const core=opCore(f);if(core>0){const cw=Math.min(Math.max(1.2,w-2),Math.sqrt(core*1.6)),cd=Math.min(Math.max(1,d-1.6),core/cw);p.core=cd+0.2;B(-cw/2,cw/2,-d/2+0.2,-d/2+0.2+cd,z,z+HF,'legal',{f});}}
    else B(-w/2,w/2,-d/2,d/2,z,z+HF,mark.length?'viol':'legal',{f,split:mark.some(v=>v.type==='split')});
    mark.forEach(v=>tags.push({x:-w/2,y:d/2,z:z+HF*0.55,t:opVT(v.type)[1],k:mode==='before'?'viol':'chk'}));
    z+=HF;});
  const top=z,topF=gr[gr.length-1],tp=topF?pos[topF.lv]:{w:8,d:6};
  /* 대장에 있는 옥탑(계단실 등) */
  let rx=-tp.w/2;S.floors.filter(f=>f.use==='roofx').forEach(f=>{const [w,d]=dim(f.area);B(rx,rx+w,-tp.d/2,-tp.d/2+d,top,top+2.4,'legal',{f});rx+=w+0.2;});
  /* 늘어난 위반 */
  const split=(v,mk)=>{const m=matOf(v);if(m.length===1)mk(1,0,m[0]);else{mk(m[2],0,m[0]);mk(1-m[2],m[2],m[1]);}};
  let roofX=tp.w/2,yardY=-((pos[1]||tp).d/2);
  vOn.filter(v=>opVT(v.type)[2]&&v.area>0).forEach(v=>{const T=v.type,name=opVT(T)[1]+' '+opR1(v.area)+'㎡';
    if(T==='roof'){const [w,d]=dim(v.area);const x1=roofX,x0=x1-w;roofX=x0-0.3;
      split(v,(fr,off,mat)=>B(x0+w*off,x0+w*(off+fr),tp.d/2-d,tp.d/2,top,top+2.5,mat,{v}));tags.push({x:(x0+x1)/2,y:tp.d/2,z:top+2.5,t:name,k:tagK(v)});}
    else if(T==='piloti'){const p=pos[v.lv]||pos[1]||tp,in0=0.6,w=Math.max(1,p.w-in0*2),d=Math.min(Math.max(1,p.d-in0*2-(p.core||0)),v.area/w),y1=p.d/2-in0;
      split(v,(fr,off,mat)=>B(-w/2+w*off,-w/2+w*(off+fr),y1-d,y1,p.z0||0,(p.z0||0)+HF-0.15,mat,{v}));tags.push({x:0,y:y1,z:(p.z0||0)+HF*0.6,t:name,k:tagK(v)});}
    else if(T==='balcony'){const p=pos[v.lv]||tp,w=Math.min(p.w,Math.max(1.5,v.area/1.5)),d=v.area/w,y0=p.d/2,zz=p.z0||0;
      split(v,(fr,off,mat)=>B(-w/2+w*off,-w/2+w*(off+fr),y0,y0+d,zz,zz+HF,mat,{v}));tags.push({x:0,y:y0+d,z:zz+HF,t:name,k:tagK(v)});}
    else if(T==='terrace'){const p=pos[v.lv]||tp,d=Math.min(p.d,Math.max(1.5,v.area/1.5)),w=v.area/d,x0=p.w/2,zz=p.z0||0;
      split(v,(fr,off,mat)=>B(x0,x0+w,-d/2+d*off,-d/2+d*(off+fr),zz,zz+HF,mat,{v}));tags.push({x:x0+w,y:d/2,z:zz+HF,t:name,k:tagK(v)});}
    else if(T==='yard'){const p=pos[1]||tp,[w,d]=dim(v.area),x0=-p.w/2-w-0.02,y0=p.d/2-d;
      split(v,(fr,off,mat)=>B(x0+w*off,x0+w*(off+fr),y0,y0+d,0,2.6,mat,{v}));tags.push({x:x0+w/2,y:y0+d,z:2.6,t:name,k:tagK(v)});}
  });
  /* 대지(모양은 가정) */
  let ext=[0,0,0,0];boxes.forEach(b=>{ext=[Math.min(ext[0],b.x0),Math.max(ext[1],b.x1),Math.min(ext[2],b.y0),Math.max(ext[3],b.y1)];});
  const [lw,ld]=dim(Math.max(+S.plat||0,(ext[1]-ext[0]+1.5)*(ext[3]-ext[2]+1.5)));
  const lcx=(ext[0]+ext[1])/2,lcy=(ext[2]+ext[3])/2;
  const lot={x0:lcx-lw/2,x1:lcx+lw/2,y0:lcy-ld/2,y1:lcy+ld/2};
  const rad=Math.max(Math.hypot(lw,ld)/2,Math.hypot(ext[1]-ext[0],ext[3]-ext[2])/2+2,(top+3)*0.9,6);
  return {boxes,tags,lot,rad,top,cx:lcx,cy:lcy,lotR:Math.hypot(lw,ld)*0.4};
}
/* 무늬(색만으로 구분하지 않도록) */
function opPattern(ctx,kind,color){const c=document.createElement('canvas');c.width=c.height=8;const g=c.getContext('2d');g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.3;g.beginPath();
  if(kind==='/'){g.moveTo(-2,6);g.lineTo(6,-2);g.moveTo(2,10);g.lineTo(10,2);}
  else if(kind==='='){g.moveTo(0,2.5);g.lineTo(8,2.5);g.moveTo(0,6.5);g.lineTo(8,6.5);}
  else if(kind==='x'){g.moveTo(0,0);g.lineTo(8,8);g.moveTo(8,0);g.lineTo(0,8);}
  g.stroke();return ctx.createPattern(c,'repeat');}
function opYsPal(){const panel=opVar('--panel'),raised=opVar('--raised'),fg=opVar('--fg'),soft=opVar('--soft'),line=opVar('--line-2'),acc=opVar('--accent'),ok=opVar('--c-ok'),bad=opVar('--c-bad'),bg=opVar('--bg'),faint=opVar('--faint');
  const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11,dark=lum(fg)>lum(bg);
  return {bg,lot:opMix(soft,raised,dark?.7:.45),lotLine:opMix(line,fg,.2),ink:fg,faint,edge:opMix(line,fg,dark?.45:.35),
    legal:dark?[opMix(raised,fg,.24),opMix(raised,fg,.13),opMix(raised,fg,.04)]:[panel,opMix(raised,fg,.03),opMix(raised,fg,.13)],
    under:dark?[opMix(raised,fg,.08),opMix(raised,fg,.04),raised]:[opMix(raised,fg,.14),opMix(raised,fg,.2),opMix(raised,fg,.28)],
    viol:[opMix(acc,bg,dark?.3:.5),opMix(acc,bg,dark?.42:.36),opMix(acc,bg,dark?.54:.22)],violInk:opMix(acc,fg,dark?.5:.45),
    keep:[opMix(ok,bg,dark?.34:.58),opMix(ok,bg,dark?.46:.44),opMix(ok,bg,dark?.58:.3)],keepInk:opMix(ok,fg,dark?.5:.4),
    demo:[opMix(bad,bg,.5),opMix(bad,bg,.56),opMix(bad,bg,.62)],demoInk:bad};}
/* 그리기. view={yaw,zoom}. 가까운 것이 나중에 그려지도록 상자를 분리축으로 정렬 */
function opYsPaint(ctx,W,H,sc,view,pal,opt){opt=opt||{};
  const cy=Math.cos(view.yaw),sy=Math.sin(view.yaw),P=0.52,cp=Math.cos(P),sp=Math.sin(P);
  const s=Math.min(W,H)/(2*sc.rad)*(view.zoom||1),ox=W/2,oy=H/2+((sc.top+2)*cp-sc.lotR*sp)*s*0.5;
  const pr=(x,y,z)=>{x-=sc.cx;y-=sc.cy;const xr=x*cy-y*sy,yr=x*sy+y*cy;return [ox+xr*s,oy+(yr*sp-z*cp)*s];};
  const tx=sy,ty=cy; /* 카메라 쪽을 향한 방향의 x · y 성분 부호 */
  ctx.save();ctx.fillStyle=opCss(pal.bg);ctx.fillRect(0,0,W,H);ctx.lineJoin='round';
  const poly=(pts,fill,stroke,dash)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.setLineDash(dash||[]);ctx.strokeStyle=stroke;ctx.stroke();ctx.setLineDash([]);}};
  const pats={viol:opPattern(ctx,'/',opCss(pal.violInk,.75)),keep:opPattern(ctx,'=',opCss(pal.keepInk,.7)),demo:opPattern(ctx,'x',opCss(pal.demoInk,.6))};
  const face=(b,pts,shade)=>{const m=b.mat;ctx.lineWidth=1;
    if(m==='demo'){ctx.globalAlpha=.32;poly(pts,opCss(pal.demo[shade]));ctx.globalAlpha=.55;poly(pts,pats.demo);ctx.globalAlpha=1;ctx.lineWidth=1.4;poly(pts,null,opCss(pal.demoInk),[5,4]);return;}
    const col=(pal[m]||pal.legal)[shade];poly(pts,opCss(col),opCss(m==='legal'||m==='under'?pal.edge:m==='viol'?pal.violInk:pal.keepInk,m==='legal'||m==='under'?.55:.9));
    if(pats[m])poly(pts,pats[m]);};
  const drawBox=b=>{const xs=tx>=0?b.x1:b.x0,ys=ty>=0?b.y1:b.y0;
    face(b,[pr(b.x0,b.y0,b.z1),pr(b.x1,b.y0,b.z1),pr(b.x1,b.y1,b.z1),pr(b.x0,b.y1,b.z1)],0);
    face(b,[pr(xs,b.y0,b.z0),pr(xs,b.y1,b.z0),pr(xs,b.y1,b.z1),pr(xs,b.y0,b.z1)],Math.abs(tx)>Math.abs(ty)?1:2);
    face(b,[pr(b.x0,ys,b.z0),pr(b.x1,ys,b.z0),pr(b.x1,ys,b.z1),pr(b.x0,ys,b.z1)],Math.abs(tx)>Math.abs(ty)?2:1);
    if(b.split){ctx.strokeStyle=opCss(pal.violInk,.9);ctx.lineWidth=1.2;for(let i=1;i<4;i++){const x=b.x0+(b.x1-b.x0)*i/4,a=pr(x,ys,b.z0),c=pr(x,ys,b.z1);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(c[0],c[1]);ctx.stroke();}}};
  /* 지하 → 대지 → 지상 */
  const order=list=>{const n=list.length,E=1e-6,before=(A,Bx)=>{ /* A를 먼저 그려야 하면 true */
      if(A.z1<=Bx.z0+E)return true;if(Bx.z1<=A.z0+E)return false;
      if(A.x1<=Bx.x0+E)return tx>=0;if(Bx.x1<=A.x0+E)return tx<0;
      if(A.y1<=Bx.y0+E)return ty>=0;if(Bx.y1<=A.y0+E)return ty<0;return null;};
    const dep=b=>((b.x0+b.x1)/2-sc.cx)*tx*cp+((b.y0+b.y1)/2-sc.cy)*ty*cp+(b.z0+b.z1)/2*sp;
    const rest=[...list].sort((a,b)=>dep(a)-dep(b)),out=[];
    while(rest.length){let i=rest.findIndex(a=>rest.every(b=>b===a||before(b,a)!==true));if(i<0)i=0;out.push(rest.splice(i,1)[0]);}
    return out;};
  order(sc.boxes.filter(b=>b.mat==='under')).forEach(drawBox);
  const L=sc.lot;ctx.globalAlpha=.86;ctx.lineWidth=1.2;poly([pr(L.x0,L.y0,0),pr(L.x1,L.y0,0),pr(L.x1,L.y1,0),pr(L.x0,L.y1,0)],opCss(pal.lot),opCss(pal.lotLine),[6,4]);ctx.globalAlpha=1;
  order(sc.boxes.filter(b=>b.mat!=='under')).forEach(drawBox);
  /* 이름표 */
  if(opt.labels!==false){ctx.font=cvFont(opt.font||12.5,600);ctx.textBaseline='middle';let used=[];
    [...sc.tags].map(t=>({t,p:pr(t.x,t.y,t.z)})).sort((a,b)=>a.p[1]-b.p[1]).forEach(({t,p})=>{const pre=t.k==='demo'?'철거 · ':t.k==='part'?'일부 철거 · ':t.k==='keep'?'남김 · ':t.k==='chk'?'심의 확인 · ':'',w=ctx.measureText(pre+t.t).width+14,h=(opt.font||12.5)+9;
      let x=Math.min(Math.max(p[0]-w/2,4),W-w-4),y=Math.max(p[1]-h-10,4);while(used.some(u=>Math.abs(u[1]-y)<h+2&&x<u[0]+u[2]&&u[0]<x+w))y+=h+3;used.push([x,y,w]);
      const ink=t.k==='viol'||t.k==='chk'?pal.violInk:t.k==='keep'?pal.keepInk:pal.demoInk;
      ctx.strokeStyle=opCss(ink,.8);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(Math.min(Math.max(p[0],x+6),x+w-6),y+h);ctx.stroke();
      cvRound(ctx,x,y,w,h,4);ctx.fillStyle=opCss(pal.bg,.94);ctx.fill();ctx.strokeStyle=opCss(ink);ctx.stroke();ctx.fillStyle=opCss(pal.ink);ctx.fillText(pre+t.t,x+7,y+h/2+.5);});}
  if(opt.caption){ctx.font=cvFont(opt.font?opt.font+2:14,650);ctx.fillStyle=opCss(pal.ink);ctx.textBaseline='top';ctx.fillText(opt.caption,12,10);}
  ctx.restore();
}
const opYsLegend=[['legal','대장에 있는 부분(적법)','무늬 없음'],['viol','위반 부분','빗금'],['keep','남길 수 있는 부분','가로줄'],['demo','철거 대상','엑스 무늬 · 점선 테두리']];
function opYsSwatch(k,pal){const c=$('canvas',{width:44,height:28,class:'op-sw','aria-hidden':'true'}),g=c.getContext('2d');
  const pts=[[1,1],[43,1],[43,27],[1,27]],p=a=>{g.beginPath();a.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();};
  if(k==='demo'){g.globalAlpha=.32;p(pts);g.fillStyle=opCss(pal.demo[0]);g.fill();g.globalAlpha=.6;p(pts);g.fillStyle=opPattern(g,'x',opCss(pal.demoInk,.7));g.fill();g.globalAlpha=1;g.setLineDash([4,3]);g.strokeStyle=opCss(pal.demoInk);p(pts);g.stroke();}
  else{p(pts);g.fillStyle=opCss((pal[k]||pal.legal)[0]);g.fill();if(k!=='legal'){p(pts);g.fillStyle=opPattern(g,k==='viol'?'/':'=',opCss(k==='viol'?pal.violInk:pal.keepInk,.8));g.fill();}g.strokeStyle=opCss(k==='legal'?pal.edge:k==='viol'?pal.violInk:pal.keepInk);p(pts);g.stroke();}
  return c;}
function opYsText(S,J,V){const L=[];
  L.push('[양성화 사전 검토] '+(S.addr||S.name||'직접 입력한 건물'));
  L.push('건물 종류: '+(opKinds.find(k=>k[0]===S.kind)||[])[1]+' · 한도 '+J.limit+'㎡');
  L.push((S.kind==='villa'?'세대 전용면적 ':'대장 연면적 ')+opR1(J.base)+'㎡ + 늘어난 위반 '+opR1(J.addSum)+'㎡ = '+opR1(J.total)+'㎡');
  if(J.on.length)L.push('위반 요소: '+J.on.map(v=>opVT(v.type)[1]+(opVT(v.type)[2]?' '+opR1(v.area)+'㎡':'')+(v.type==='roof'||v.type==='yard'?'':' ('+v.lv+'층)')).join(', '));
  L.push(J.over>0?'한도 초과 '+opR1(J.over)+'㎡ → 남길 수 있는 범위 '+opR1(J.keep)+'㎡ · 철거 대상(추정) '+opR1(J.demo)+'㎡':'한도 안 · 늘어난 '+opR1(J.addSum)+'㎡ 모두 남길 수 있는 범위(추정)');
  if(J.bcr!=null)L.push('참고: 건폐율 '+J.bcr.toFixed(1)+'%'+(J.z?' (법정 상한 '+J.z[0]+'%)':'')+' · 용적률 '+J.far.toFixed(1)+'%'+(J.z?' (법정 상한 '+J.z[1]+'%)':''));
  L.push('판정: '+V.t.replace(/^[✓!✕]\s*/,''));V.why.forEach(w=>L.push('· '+w));
  L.push('','※ 사전 검토용 시뮬레이션이에요. 최종 판단은 관할 구청 건축과 · 건축위원회 심의 · 건축사 현장조사에 따라요.');
  return L.join('\n');}

/* 건축물대장 층별 개요 → 시뮬레이터 층 목록.
   실제 응답 기준: 한 층이 여러 줄로 오고, 옥탑 줄의 floor 값이 1일 수도 있어서 층 이름(floorLabel)을 먼저 읽는다 */
function opYsFromRegister(bd){const ft=Array.isArray(bd.floorTable)?bd.floorTable:[],notes=[],warns=[];
  const main=/세대|가구|주택|근린|사무|점포|소매|음식|학원|의원/;
  const rows=ft.filter(f=>+f.area>0).map(f=>{const lab=String(f.floorLabel||''),et=String(f.etcPurpose||f.purpose||''),t=(f.purpose||'')+' '+(f.etcPurpose||'');
    const roof=/옥탑/.test(lab+' '+t)||/연면적\s*제외/.test(t),und=!roof&&(/^지/.test(lab.trim())||+f.floor<0),n=+(lab.match(/\d+/)||[])[0]||Math.abs(+f.floor)||1;
    const svc=!main.test(et)&&/계단|주차|필로티|승강|기계|전기|물탱크|현관|복도|홀/.test(et);
    return {lv:roof?0:und?-n:n,roof,area:+f.area,use:roof?'roofx':svc?'svc':/주택|가구|세대/.test(t)?'home':/근린생활|소매|사무|점포|음식/.test(t)?'shop':'etc',what:et};});
  const by=new Map();rows.filter(r=>!r.roof).forEach(r=>{if(!by.has(r.lv))by.set(r.lv,[]);by.get(r.lv).push(r);});
  const lvs=[...by.keys()].sort((a,b)=>a-b),area=lv=>opSum(by.get(lv).map(r=>r.area));
  const floors=lvs.map(lv=>{const rs=by.get(lv),mains=rs.filter(r=>r.use!=='svc'),a=Math.round(area(lv)*100)/100;
    if(mains.length){const u={};mains.forEach(r=>{u[r.use]=(u[r.use]||0)+r.area;});return {id:uid(),lv,area:a,use:Object.keys(u).sort((x,y)=>u[y]-u[x])[0]};}
    const up=lv>0?lvs.filter(x=>x>lv)[0]:null,upA=up!=null?area(up):0,what=[...new Set(rs.map(r=>r.what))].join(' · ');
    if(lv>0&&upA>a*1.6){notes.push(lv+'층은 대장에 '+what+' '+opR1(a)+'㎡만 올라 있어 필로티 주차장으로 넣었어요. 넓이는 윗층에 맞춰 그렸고, 연면적에는 '+opR1(a)+'㎡만 셌어요.');return {id:uid(),lv,area:Math.round(upA*100)/100,use:'piloti',core:a};}
    notes.push((lv<0?'지'+(-lv):lv)+'층은 '+what+'만 있어 쓰임을 「그 밖」으로 넣었어요.');return {id:uid(),lv,area:a,use:'etc'};});
  const mx=Math.max(1,...floors.filter(f=>f.lv>0).map(f=>f.lv)),roofA=Math.round(opSum(rows.filter(r=>r.roof).map(r=>r.area))*100)/100;
  if(roofA>0)floors.push({id:uid(),lv:mx+1,area:roofA,use:'roofx'});
  const sum=opSum(floors.filter(f=>f.use!=='piloti'&&f.use!=='roofx').map(f=>f.area))+opSum(floors.map(opCore)),tot=+bd.totArea||0;
  if(tot>0&&floors.length&&Math.abs(sum-tot)>Math.max(1,tot*0.02))warns.push('층별 면적을 더하면 '+opR1(sum)+'㎡인데 대장 연면적은 '+opR1(tot)+'㎡예요. 면적 판정은 대장 연면적으로 했어요. 층별 면적을 대장과 견줘 고쳐 주세요.');
  return {floors,notes,warns,sum};}

/* 저장해 둔 상태가 옛 모양이거나 깨져 있어도 화면이 서도록 값을 고른다 */
function opYsNorm(S){
  if(!S||typeof S!=='object'||!Array.isArray(S.floors)||!Array.isArray(S.viol))return opYsSample();
  const n=(v,max)=>Math.min(max||1e6,Math.max(0,+v||0));
  if(!opKinds.some(k=>k[0]===S.kind))S.kind='multi';
  if(!['sample','addr','manual'].includes(S.src))S.src='manual';
  S.addr=typeof S.addr==='string'?S.addr:'';S.name=typeof S.name==='string'?S.name:'';
  S.plat=n(S.plat);S.tot=+S.tot>0?n(S.tot):null;S.zone=typeof S.zone==='string'?S.zone:'';S.houseLimit=S.houseLimit===330?330:165;
  S.floors=S.floors.filter(f=>f&&typeof f==='object'&&isFinite(+f.lv)).map(f=>Object.assign({},f,{id:f.id||uid(),lv:Math.round(+f.lv),area:n(f.area),use:opUses.some(u=>u[0]===f.use)?f.use:'home'}));
  S.viol=S.viol.filter(v=>v&&typeof v==='object'&&opVTypes.some(t=>t[0]===v.type)).map(v=>Object.assign({},v,{id:v.id||uid(),lv:isFinite(+v.lv)?Math.round(+v.lv):1,area:n(v.area),on:v.on!==false}));
  const u=S.unit&&typeof S.unit==='object'?S.unit:{};S.unit={lv:isFinite(+u.lv)?Math.round(+u.lv):2,area:n(u.area),ho:typeof u.ho==='string'?u.ho:''};
  if(Array.isArray(S.units))S.units=S.units.filter(x=>x&&typeof x==='object'&&x.ho!=null).map(x=>({ho:String(x.ho),lv:isFinite(+x.lv)?Math.round(+x.lv):1,area:n(x.area)}));else delete S.units;
  S.ans=S.ans&&typeof S.ans==='object'?S.ans:{};
  return S;}

function toolYsSim({side,main,handoff}){
  let S=opYsNorm(store.get('ys-sim.s',null));
  const view={yaw:0.62,zoom:1},HOME={yaw:0.62,zoom:1};let mode=store.get('ys-sim.mode','both'),labels=true,gone=false;
  const save=()=>store.set('ys-sim.s',S);
  /* ----- 조건 칸 ----- */
  const addr=inputEl('op-ys-addr','예: 서울 마포구 망원동 414-22',S.addr,'text',{'data-demo':'addr'}),stat=$('div',{'aria-live':'polite'});
  const srcBox=$('div',{class:'stack',style:'gap:10px'}),edit=$('div',{class:'stack'});
  const src=chips('건물 정보 넣는 방법',[['sample','예시 건물'],['addr','주소로 조회'],['manual','직접 입력']],S.src,v=>{
    if(v==='sample'){const a=S.ans;S=opYsSample();S.ans=a;addr.value='';}
    else if(v==='manual'&&S.src==='sample'){S.name='';S.viol=[];S.addr='';}
    S.src=v;save();drawSrc();drawEdit();refresh();});
  function drawSrc(){stat.replaceChildren();
    srcBox.replaceChildren(S.src==='addr'?$('form',{class:'stack',style:'gap:10px',onsubmit(e){e.preventDefault();lookup();}},field('지번 주소',addr,'op-ys-addr'),$('button',{type:'submit',class:'btn btn-primary',text:'건축물대장 불러오기'}),S.name==='예시 건물'?$('p',{class:'hint',text:'지금은 예시 건물 숫자가 보여요. 주소를 불러오면 그 건물의 대장 값으로 바뀌어요.'}):null,stat)
      :S.src==='sample'?$('p',{class:'hint',text:'예시 건물은 실제 건물이 아니에요. 숫자를 바꿔 가며 구조를 익혀 보세요.'})
      :$('p',{class:'hint',text:'건축물대장을 보고 층별 면적과 대지면적을 적어 주세요.'}));}
  async function lookup(){const a=addr.value.trim();if(!a){stat.replaceChildren($('p',{class:'hint warn',text:'지번 주소를 먼저 적어 주세요.'}));addr.focus();return;}busy(stat,'건축물대장과 용도지역을 불러오는 중이에요');
    try{const [b,z]=await Promise.allSettled([analyzeBuilding({address:a}),analyzeAddress(a)]);if(gone)return;
      if(b.status!=='fulfilled'){const e=b.reason||{};
        if(e.code==='big_building'){stat.replaceChildren($('p',{class:'hint warn',text:'세대수가 많은 단지라 건축물대장을 불러오지 못했어요. 이 도구는 단독 · 다가구 · 다세대 한 동을 기준으로 해요. 「직접 입력」으로 층별 면적을 적어 주세요.'}));return;}
        throw e;}
      const B=b.value||{},bd=B.building||{},ft=Array.isArray(bd.floorTable)?bd.floorTable:[];
      if(!B.building){stat.replaceChildren($('p',{class:'hint warn',text:'이 주소의 건축물대장을 찾지 못했어요. 지번까지 적었는지 확인하거나 「직접 입력」으로 적어 주세요.'}));return;}
      if(+bd.titleCount>1||ft.length>60){stat.replaceChildren($('p',{class:'hint warn',text:'표제부가 여러 개인 단지'+(bd.name?'('+bd.name+')':'')+'라 한 동의 층별 면적을 가려낼 수 없어 불러오지 않았어요. 이 도구는 단독 · 다가구 · 다세대 한 동을 기준으로 해요. 「직접 입력」으로 그 동의 층별 면적을 적어 주세요.'}));return;}
      const all=(bd.mainPurpose||'')+' '+ft.map(f=>(f.purpose||'')+' '+(f.etcPurpose||'')).join(' ');
      const kind=/다가구/.test(all)?'multi':/다세대|연립/.test(all)?'villa':/단독/.test(all)?'house':null,R=opYsFromRegister(bd);
      const keepAns=S.ans;S={src:'addr',addr:(B.query&&B.query.resolved)||a,name:'',kind:kind||S.kind,plat:+bd.platArea||0,zone:'',houseLimit:S.houseLimit===330?330:165,tot:+bd.totArea||null,floors:R.floors,viol:[],unit:{lv:2,area:0,ho:''},ans:keepAns||{}};
      opSortFloors(S);
      const zs=z.status==='fulfilled'&&z.value?[].concat(z.value['용도지역']||[]):[];const zk=zs.find(x=>ZONE[x])||[].concat(bd.zoning||[]).map(x=>x&&x.name).find(x=>ZONE[x]);S.zone=zk||'';
      const notes=[],warns=R.warns.slice();
      notes.push(S.floors.length?'층 '+S.floors.length+'개를 불러왔어요.':'층별 면적이 대장에 없어요. 아래에 직접 적어 주세요.',...R.notes);
      if(kind==='villa'){const us=(Array.isArray(B.units)?B.units:[]).filter(u=>u&&+u.area>0&&u.ho!=null).slice(0,80).map(u=>({ho:String(u.ho).replace(/호$/,''),lv:+u.floor||1,area:+u.area}));
        if(us.length){S.units=us;S.unit=Object.assign({},us[0]);notes.push('세대는 '+us[0].ho+'호(전용 '+us[0].area+'㎡)로 넣어 뒀어요. 다른 세대면 아래 「세대 고르기」에서 바꿔 주세요.');}
        else warns.push('세대 전용면적을 대장에서 읽지 못했어요. 아래 칸에 직접 적어 주세요.');}
      if(!kind)warns.push('주용도가 '+(bd.mainPurpose||'확인되지 않는 용도')+'(으)로 나와 건물 종류를 고르지 못했어요. 아래에서 골라 주세요. 주거용이 아니면 대상이 아닐 수 있어요.');
      else if(/아파트/.test(all))warns.push('주용도에 아파트가 있어요. 이 도구의 면적 한도는 단독 · 다가구 · 다세대 기준이라 맞지 않을 수 있어요.');
      if(!S.plat)warns.push('대지면적이 대장에 없어요. 아래 칸에 적으면 건폐율 · 용적률을 참고로 보여 드려요.');
      notes.push(zk?'용도지역은 '+zk+'이에요.':'용도지역은 찾지 못했어요. 아래에서 골라 주세요.','위반 요소는 현장을 보고 아래에서 더해 주세요.');
      save();drawSrc();drawEdit();refresh();
      stat.replaceChildren($('div',{class:'hint op-notes'},notes.map(n=>$('p',{text:n}))),...warns.map(w=>$('p',{class:'hint warn',text:w})));}
    catch(e){if(!gone)fail(stat,e,lookup);}}
  const numIn=(id,val,lab,on,step)=>$('input',{class:'inp',id,type:'number',min:0,step:step||'any',inputmode:'decimal',value:val,'aria-label':lab,oninput(e){on(Math.min(1e6,Math.max(0,+e.target.value||0)));save();refresh();}});
  function drawEdit(){const a=document.activeElement,k=a&&edit.contains(a)?[a.tagName,a.id,a.getAttribute('aria-label'),a.tagName==='BUTTON'?a.textContent:'']:null;drawEdit0();
    if(k){const el=[...edit.querySelectorAll(k[0])].find(e=>e.id===k[1]&&e.getAttribute('aria-label')===k[2]&&(k[0]!=='BUTTON'||e.textContent===k[3]));if(el)el.focus({preventScroll:true});}}
  function drawEdit0(){
    const gl=S.floors.filter(f=>f.lv>0&&f.use!=='roofx').map(f=>f.lv);
    const lvOpts=gl.length?gl.map(l=>[l,l+'층']):[[1,'1층']];
    const fRows=S.floors.flatMap(f=>[$('div',{class:'op-row op-frow'},$('span',{class:'op-lv',text:opLvLabel(f)}),
      numIn('op-fa-'+f.id,f.area,opLvLabel(f)+' 면적(㎡)',v=>{f.area=v;S.tot=null;}),
      $('select',{class:'inp','aria-label':opLvLabel(f)+' 쓰임',onchange(e){f.use=e.target.value;if(f.use!=='piloti')delete f.core;S.tot=null;opSortFloors(S);save();drawEdit();refresh();}},opUses.filter(u=>f.lv<0?u[0]!=='piloti'&&u[0]!=='roofx':true).map(u=>$('option',{value:u[0],text:u[1],selected:u[0]===f.use}))),
      $('button',{type:'button',class:'btn op-x','aria-label':opLvLabel(f)+' 빼기',text:'빼기',onclick(){S.floors=S.floors.filter(x=>x!==f);S.viol=S.viol.filter(v=>v.type==='yard'||S.floors.some(x=>x.lv===v.lv));S.tot=null;save();drawEdit();refresh();}})),
      opCore(f)>0?$('p',{class:'t1 muted op-fnote',text:'대장에 오른 면적은 계단실 등 '+opR1(f.core)+'㎡예요. 위 숫자는 그림에 쓰는 층 넓이예요.'}):null]);
    const vRows=S.viol.map(v=>{const T=opVT(v.type),needLv=T[3]==='floor'||T[3]==='piloti';
      return $('div',{class:'op-vrow'},
        $('div',{class:'op-row op-v1'},$('label',{class:'op-ckw'},$('input',{type:'checkbox',class:'op-ck',checked:!!v.on,'aria-label':T[1]+' 켜기',onchange(e){v.on=e.target.checked;save();refresh();}})),
          $('select',{class:'inp','aria-label':'위반 종류',onchange(e){v.type=e.target.value;save();drawEdit();refresh();}},opVTypes.map(t=>$('option',{value:t[0],text:t[1],selected:t[0]===v.type}))),
          $('button',{type:'button',class:'btn op-x','aria-label':T[1]+' 빼기',text:'빼기',onclick(){S.viol=S.viol.filter(x=>x!==v);save();drawEdit();refresh();}})),
        $('div',{class:'op-row op-v2'},needLv?$('select',{class:'inp','aria-label':'위반이 있는 층',onchange(e){v.lv=+e.target.value;save();refresh();}},lvOpts.map(([l,t])=>$('option',{value:l,text:t,selected:+l===+v.lv}))):$('span',{class:'t1 muted',text:T[3]==='roof'?'맨 위층 옥상':'1층 옆 마당'}),
          T[2]?$('div',{class:'op-unit'},numIn('op-va-'+v.id,v.area,T[1]+' 면적(㎡)',x=>{v.area=x;}),$('span',{class:'t1 muted',text:'㎡'})):$('span',{class:'t1 muted',text:'면적은 늘지 않아요'})));});
    const addV=$('select',{class:'inp',id:'op-ys-addv','aria-label':'더할 위반 종류'},opVTypes.map(t=>$('option',{value:t[0],text:t[1]})));
    edit.replaceChildren(
      field('건물 종류',chips('건물 종류',opKinds,S.kind,v=>{S.kind=v;save();drawEdit();refresh();}).el),
      S.kind==='house'?field('단독주택 면적 한도',chips('단독주택 면적 한도',[[165,'165㎡'],[330,'330㎡(조례로 정한 곳)']],S.houseLimit===330?330:165,v=>{S.houseLimit=v;save();refresh();}).el):null,
      S.kind==='villa'&&Array.isArray(S.units)&&S.units.length?field('세대 고르기',$('select',{class:'inp',id:'op-ys-uh',onchange(e){const u=S.units.find(x=>x.ho===e.target.value);if(u)S.unit=Object.assign({},u);else S.unit.ho='';save();drawEdit();refresh();}},
        [['','직접 적기'],...S.units.map(u=>[u.ho,u.ho+'호 · '+u.lv+'층 · 전용 '+u.area+'㎡'])].map(([v,l])=>$('option',{value:v,text:l,selected:v===(S.unit.ho||'')}))),'op-ys-uh'):null,
      S.kind==='villa'?$('div',{class:'row2',style:'align-items:start'},field('세대 전용면적(㎡)',numIn('op-ys-ua',S.unit.area||'','세대 전용면적',v=>{S.unit.area=v;if(S.unit.ho){S.unit.ho='';const sel=document.getElementById('op-ys-uh');if(sel)sel.value='';}}),'op-ys-ua'),
        field('세대가 있는 층',$('select',{class:'inp',id:'op-ys-ul',onchange(e){S.unit.lv=+e.target.value;save();refresh();}},lvOpts.map(([l,t])=>$('option',{value:l,text:t,selected:+l===+S.unit.lv}))),'op-ys-ul')):null,
      field('대지면적(㎡)',numIn('op-ys-plat',S.plat||'','대지면적',v=>{S.plat=v;}),'op-ys-plat'),
      field('용도지역',$('select',{class:'inp',id:'op-ys-zone',onchange(e){S.zone=e.target.value;save();refresh();}},[['','모름'],...Object.keys(ZONE).map(k=>[k,k])].map(([v,l])=>$('option',{value:v,text:l,selected:v===(S.zone||'')}))),'op-ys-zone'),
      $('div',{class:'field'},$('span',{class:'lab',text:'층별 면적 · 쓰임'}),$('div',{class:'op-rows'},fRows.length?fRows:$('p',{class:'t1 muted',text:'층이 없어요. 아래에서 더해 주세요.'})),
        $('div',{class:'chips'},$('button',{type:'button',class:'btn',text:'지상층 더하기',onclick(){const g=S.floors.filter(f=>f.lv>0&&f.use!=='roofx'),t=g[g.length-1];S.floors.push({id:uid(),lv:(t?t.lv:0)+1,area:t?t.area:80,use:'home'});S.tot=null;opSortFloors(S);save();drawEdit();refresh();}}),
          $('button',{type:'button',class:'btn',text:'지하층 더하기',onclick(){const u=S.floors.filter(f=>f.lv<0).map(f=>f.lv),g=S.floors.find(f=>f.lv===1);S.floors.push({id:uid(),lv:Math.min(0,...u)-1,area:g?g.area:80,use:'home'});S.tot=null;opSortFloors(S);save();drawEdit();refresh();}}),
          $('button',{type:'button',class:'btn',text:'옥탑(면적 제외) 더하기',onclick(){const g=S.floors.filter(f=>f.lv>0&&f.use!=='roofx');S.floors.push({id:uid(),lv:(g.length?g[g.length-1].lv:0)+1,area:9,use:'roofx'});opSortFloors(S);save();drawEdit();refresh();}}))),
      $('div',{class:'field'},$('span',{class:'lab',text:'위반 요소 · 체크를 끄면 계산에서 빠져요'}),$('div',{class:'op-rows'},vRows.length?vRows:$('p',{class:'t1 muted',text:'위반 요소가 없어요. 아래에서 더해 주세요.'})),
        $('div',{class:'op-row op-add'},addV,$('button',{type:'button',class:'btn',text:'위반 더하기',onclick(){const T=opVT(addV.value),g=S.floors.filter(f=>f.lv>0&&f.use!=='roofx'),tl=g.length?g[g.length-1].lv:1,pl=(g.find(f=>f.use==='piloti')||g[0]||{lv:1}).lv;
          S.viol.push({id:uid(),type:T[0],lv:T[3]==='piloti'?pl:tl,area:T[2]?12:0,on:true});save();drawEdit();refresh();}}))));}
  side.append($('div',{class:'stack'},field('건물 정보',src.el),srcBox,edit,
    $('dl',{class:'kv'},$('dt',{text:'신고 기간'}),$('dd',{text:'2026.12.17 ~ 2028.6.16'}),$('dt',{text:'대상 건물'}),$('dd',{text:'2023.12.31까지 사실상 다 지은 주거용 건물'}),$('dt',{text:'면적 한도'}),$('dd',{text:opLimitTxt}),
      $('dt',{text:'신고 서류'}),$('dd',{text:'건축사가 만든 설계도서 · 현장조사서 · 대지 권리 증명서류'})),
    $('p',{class:'hint',text:'특정건축물 정리 특별조치법 시행령이 2026.12.17 시행됐어요. 신고는 2028.6.16까지 구청에 하고, 세부 기준은 구청 공고와 조례로 확인해 주세요. 사용승인을 받으려면 과태료를 내야 하고 밀린 과태료 · 이행강제금이 없어야 해요.'})));
  /* ----- 결과 칸 ----- */
  const tilesBox=$('div'),areaBox=$('div'),qBox=$('div'),recBox=$('div'),warnBox=$('div');
  const mk=(m,cap)=>{const cv=$('canvas',{class:'op-cv',tabindex:0,role:'img'});cv.dataset.m=m;
    let drag=null;
    cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:view.yaw,ok:false};});
    cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.ok){if(Math.abs(dx)<4||Math.abs(dx)<Math.abs(dy))return;drag.ok=true;try{cv.setPointerCapture(e.pointerId);}catch(_){}}
      view.yaw=drag.yaw+dx*0.012;paint();});
    const end=()=>{drag=null;};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('pointerleave',e=>{if(drag&&!drag.ok)drag=null;});
    cv.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowLeft'){view.yaw-=0.2;}else if(k==='ArrowRight'){view.yaw+=0.2;}else if(k==='+'||k==='='){view.zoom=Math.min(2.4,view.zoom*1.15);}else if(k==='-'){view.zoom=Math.max(0.5,view.zoom/1.15);}else if(k==='0'||k==='Home'){Object.assign(view,HOME);}else return;e.preventDefault();paint();});
    return {cv,m,cap,el:$('figure',{class:'op-fig'},$('figcaption',{class:'t1',text:cap}),cv)};};
  const cvB=mk('before','양성화 전 현황'),cvA=mk('after','양성화 후'),stage=$('div',{class:'op-stage'}),legend=$('div',{class:'op-legend','aria-label':'범례'});
  let J=opYsJudge(S),V=opYsVerdict(S,J);
  function aria(m){const g=S.floors.filter(f=>f.lv>0&&f.use!=='roofx').length,u=S.floors.filter(f=>f.lv<0).length;
    const base=(opKinds.find(k=>k[0]===S.kind)||[])[1]+', 지상 '+g+'층'+(u?' 지하 '+u+'층':'')+', '+(S.kind==='villa'?'세대 전용 ':'대장 연면적 ')+opR1(J.base)+'㎡. ';
    const vs=J.on.map(v=>opVT(v.type)[1]+(opVT(v.type)[2]?' '+opR1(v.area)+'㎡':'')).join(', ')||'없음';
    return m==='before'?'양성화 전 현황 3D 그림. '+base+'위반 요소: '+vs+'. 좌우 화살표로 돌리고 더하기 빼기로 크기를 바꿔요.'
      :'양성화 후 3D 그림. '+base+'남길 수 있는 범위 '+opR1(J.keep)+'㎡, 철거 대상 '+opR1(J.demo)+'㎡(추정). 좌우 화살표로 돌리고 더하기 빼기로 크기를 바꿔요.';}
  function paint(){if(gone)return;const pal=opYsPal();
    [cvB,cvA].forEach(o=>{if(!o.cv.isConnected)return;const w=o.cv.clientWidth,h=o.cv.clientHeight;if(!w||!h)return;const dpr=Math.min(2,window.devicePixelRatio||1);
      if(o.cv.width!==Math.round(w*dpr)||o.cv.height!==Math.round(h*dpr)){o.cv.width=Math.round(w*dpr);o.cv.height=Math.round(h*dpr);}
      const ctx=o.cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);opYsPaint(ctx,w,h,opYsScene(S,J,o.m),view,pal,{labels});o.cv.setAttribute('aria-label',aria(o.m));});
    legend.replaceChildren(...opYsLegend.map(([k,t,p])=>$('span',{class:'op-lg'},opYsSwatch(k,pal),$('span',null,t,$('span',{class:'faint',text:' · '+p})))));}
  function drawStage(){stage.className='op-stage'+(mode==='both'?' two':'');stage.replaceChildren(...(mode==='before'?[cvB.el]:mode==='after'?[cvA.el]:[cvB.el,cvA.el]));requestAnimationFrame(paint);}
  async function png(){await fontsReady();const pal=opYsPal(),two=mode==='both',W=two?2000:1400,H=1000,c=document.createElement('canvas');c.width=W;c.height=H+90;const g=c.getContext('2d');
    g.fillStyle=opCss(pal.bg);g.fillRect(0,0,c.width,c.height);
    const one=(m,x,w,cap)=>{g.save();g.translate(x,0);g.beginPath();g.rect(0,0,w,H);g.clip();opYsPaint(g,w,H,opYsScene(S,J,m),view,pal,{labels,font:20,caption:cap});g.restore();};
    if(two){one('before',0,W/2,'양성화 전 현황');one('after',W/2,W/2,'양성화 후(추정)');}else one(mode,0,W,mode==='before'?'양성화 전 현황':'양성화 후(추정)');
    g.fillStyle=opCss(pal.ink);g.font=cvFont(22,600);g.textBaseline='middle';g.fillText((S.addr||S.name||'직접 입력한 건물')+' · '+V.t.replace(/^[✓!✕]\s*/,''),24,H+30);
    g.fillStyle=opCss(pal.faint);g.font=cvFont(18,500);g.fillText('사전 검토용 시뮬레이션 · 대지와 건물 모양은 면적으로 가정한 그림이에요',24,H+64);
    return {name:'양성화-시뮬레이션.png',data:await canvasBlob(c)};}
  const rot=d=>{view.yaw+=d;paint();},zoom=f=>{view.zoom=Math.min(2.4,Math.max(0.5,view.zoom*f));paint();};
  const modeC=chips('보기',[['both','나란히'],['before','양성화 전'],['after','양성화 후']],mode,v=>{mode=v;store.set('ys-sim.mode',v);drawStage();});
  const viewPanel=panel('3D로 보기','끌어서 돌려 보세요 · 대지와 건물 모양은 면적으로 가정했어요',tools(modeC.el),
    $('div',{class:'chips op-ctl'},$('button',{type:'button',class:'btn',text:'왼쪽으로 돌리기',onclick:()=>rot(-0.35)}),$('button',{type:'button',class:'btn',text:'오른쪽으로 돌리기',onclick:()=>rot(0.35)}),
      $('button',{type:'button',class:'btn',text:'크게',onclick:()=>zoom(1.2)}),$('button',{type:'button',class:'btn',text:'작게',onclick:()=>zoom(1/1.2)}),$('button',{type:'button',class:'btn',text:'처음 보기',onclick(){Object.assign(view,HOME);paint();}}),
      checkRow('이름표',true,v=>{labels=v;paint();},'op-ys-lab')),
    stage,legend,
    $('div',{class:'chips',style:'margin-top:12px'},fileBtn('그림 저장(PNG)',png,{onNo:f=>showImage(f.data,'양성화 시뮬레이션')}),
      $('button',{type:'button',class:'btn',onclick:()=>copyText(opYsText(S,J,V),'검토 결과를 복사했어요')},icon('copy',15),'결과 글 복사'),
      $('a',{class:'btn',href:'#yangsunghwa',onclick(){const c=store.get('ys.cost',null);if(J.addSum>0)store.set('ys.cost',Object.assign({type:'nopermit',area:20,std:800000,paid:0,times:1,arch:6000000,fine:0,peryear:1},c||{},{area:Math.round(J.addSum*10)/10,small:J.base>0&&J.base<=60}));
        handoff2={tab:'cost'};}},'비용 비교로 가기')));
  function drawAreas(){
    const rows=J.on.map(v=>{const T=opVT(v.type),p=J.parts[v.id];return {n:T[1],lv:T[3]==='roof'?'옥상':T[3]==='yard'?'마당':v.lv+'층',a:T[2]?v.area:null,keep:p?p.keep:null,demo:p?p.demo:null,note:T[2]?'':'심의 · 현장조사 확인'};});
    const kv=[[S.kind==='villa'?'세대 전용면적':'대장 연면적',opR1(J.base)+'㎡'+(S.tot>0&&S.kind!=='villa'?' (대장 값)':'')],['늘어난 위반 면적','+ '+opR1(J.addSum)+'㎡'],['합계',opR1(J.total)+'㎡'],['면적 한도',J.limit+'㎡ ('+(opKinds.find(k=>k[0]===S.kind)||[])[1]+')'],
      ['남길 수 있는 범위(추정)',opR1(J.keep)+'㎡'],['철거 대상(추정)',opR1(J.demo)+'㎡'],
      J.bcr!=null?['건폐율(참고)',J.bcr.toFixed(1)+'%'+(J.z?' · 법정 상한 '+J.z[0]+'%'+(J.bcr>J.z[0]?' 넘음':''):'')]:null,
      J.far!=null?['용적률(참고)',J.far.toFixed(1)+'%'+(J.z?' · 법정 상한 '+J.z[1]+'%'+(J.far>J.z[1]?' 넘음':''):'')]:null];
    areaBox.replaceChildren(panel('면적 판정','대장 면적에 늘어난 위반 면적을 더해 한도와 견줘요',kvList(kv),
      rows.length?$('div',{style:'margin-top:14px'},table([{label:'위반 요소',get:r=>r.n},{label:'자리',get:r=>r.lv},{label:'면적',get:r=>r.a,num:1,fmt:v=>v==null?'–':opR1(v)+'㎡'},{label:'남김',get:r=>r.keep,num:1,fmt:(v,r)=>v==null?r.note:opR1(v)+'㎡'},{label:'철거',get:r=>r.demo,num:1,fmt:v=>v==null?'–':v>0?opR1(v)+'㎡':'없음'}],rows)):null,
      $('p',{class:'hint',style:'margin-top:12px',text:J.over>0?'한도를 넘는 '+opR1(J.over)+'㎡는 목록 아래쪽 위반부터 철거 대상으로 잡았어요. 어느 부분을 남길지는 줄 순서와 면적을 바꿔 가며 견줘 보세요.':'늘어난 면적이 모두 한도 안이에요. 그래도 일조 · 주차 · 구조는 따로 심의를 받아요.'}),
      $('p',{class:'hint',style:'margin-top:8px',text:'건폐율 · 용적률은 가장 넓은 지상층을 건축면적으로 본 참고값이에요. 법정 상한은 국토계획법 시행령 기준이고 실제 한도는 조례가 정해요.'})));
    const off=S.tot>0&&S.floors.length&&Math.abs(J.sum-S.tot)>Math.max(1,S.tot*0.02);
    warnBox.replaceChildren(off?$('p',{class:'hint warn',text:'층별 면적을 더하면 '+opR1(J.sum)+'㎡인데 대장 연면적은 '+opR1(S.tot)+'㎡예요. 면적 판정은 대장 연면적으로, 용적률은 층별 면적으로 계산했어요. 층별 면적을 고치면 그 합계로 다시 계산해요.'}):null,S.kind==='multi'&&J.homeFloors>3?$('p',{class:'hint warn',text:'위반 부분까지 치면 주택으로 쓰는 지상층이 '+J.homeFloors+'개 층으로 보일 수 있어요(추정). 다가구주택은 주택으로 쓰는 층이 3개 층 이하여야 해서(건축법 시행령 별표 1), 넘으면 세금에서 주택 수 · 양도세가 달라질 수 있어요. 세무사와 먼저 확인해 주세요.'}):null);}
  function drawQ(){const a=S.ans;
    const qs=opYsQ.map(([k,t,opts],i)=>$('div',{class:'cond'},$('div',{class:'ch'},$('b',{text:(i+1)+'. '+t})),chips(t,opts,a[k],v=>{a[k]=v;save();refresh(true);}).el));
    const done=opYsQ.every(q=>a[q[0]]);
    qBox.replaceChildren(panel('7문항 점검','면적은 위 계산으로 자동 판정해요 · 답은 이 브라우저에만 저장돼요',tools($('button',{type:'button',class:'btn btn-text',text:'처음부터',onclick(){S.ans={};save();refresh(true);}})),
      $('div',{class:'cond'},$('div',{class:'ch'},$('b',{text:'자동 · 면적이 한도 안인가요?'}),$('span',{class:'tag '+(J.baseOver?'bad':J.over>0?'warn':'ok'),text:J.baseOver?'✕ 대장 면적만으로 넘음':J.over>0?'! '+opR1(J.over)+'㎡ 넘음':'✓ 한도 안'}))),
      $('div',{class:'stack',style:'gap:12px;margin-top:12px'},qs)),
      panel('판정',done?null:'모든 질문에 답하면 더 정확해요',$('div',null,$('span',{class:'tag '+V.k,text:V.t})),$('div',{style:'margin-top:8px'},V.why.map(x=>$('p',{class:'t2 muted',text:'· '+x}))),
        $('p',{class:'hint warn',style:'margin-top:12px',text:'사전 검토용 시뮬레이션이에요. 최종 판단은 관할 구청 건축과 · 건축위원회 심의 · 건축사 현장조사에 따라요.'})));}
  function drawRec(){const R0=store.get('ys-sim.recs',[]),R=(Array.isArray(R0)?R0:[]).filter(r=>r&&r.id&&r.s);
    recBox.replaceChildren(panel('기록','지금 상태를 이 브라우저에 저장해 두고 다시 불러와요',tools($('button',{type:'button',class:'btn',text:'지금 상태 저장',onclick(){const R1=store.get('ys-sim.recs',[]),R2=Array.isArray(R1)?R1:[];R2.unshift({id:uid(),name:S.addr||S.name||'직접 입력한 건물',at:ymd(today()),v:V.t.replace(/^[✓!✕]\s*/,''),s:JSON.parse(JSON.stringify(S))});store.set('ys-sim.recs',R2.slice(0,20));toast('기록에 저장했어요');drawRec();}})),
      R.length?table([{label:'저장한 날',get:r=>r.at},{label:'건물',get:r=>r.name||'이름 없는 건물'},{label:'판정',get:r=>r.v||'–'},{label:'',get:r=>r.id,fmt:(v,r)=>$('span',{class:'chips'},$('button',{type:'button',class:'btn',text:'불러오기',onclick(){S=opYsNorm(JSON.parse(JSON.stringify(r.s)));save();addr.value=S.addr||'';src.set(S.src);drawSrc();drawEdit();refresh();toast('불러왔어요');}}),
        $('button',{type:'button',class:'btn btn-text',text:'지우기',onclick(){store.set('ys-sim.recs',store.get('ys-sim.recs',[]).filter(x=>x.id!==r.id));drawRec();}}))}],R,{limit:20}):$('p',{class:'t2 muted',text:'저장한 기록이 없어요.'})));}
  function refresh(keepView){J=opYsJudge(S);V=opYsVerdict(S,J);
    tilesBox.replaceChildren(tiles([['판정',V.t.replace(/^[✓!✕]\s*/,''),J.on.length+'개 위반 요소'],[S.kind==='villa'?'세대 전용면적':'대장 연면적',opR1(J.base)+'㎡'],['합계 / 한도',opR1(J.total)+' / '+J.limit+'㎡',J.over>0?opR1(J.over)+'㎡ 넘음':'한도 안'],['철거 대상(추정)',opR1(J.demo)+'㎡','남김 '+opR1(J.keep)+'㎡']]));
    drawAreas();drawQ();paint();}
  main.append(tilesBox,warnBox,viewPanel,areaBox,qBox,recBox);
  drawSrc();drawEdit();drawStage();refresh();drawRec();
  let ro=null;if(window.ResizeObserver){ro=new ResizeObserver(()=>paint());ro.observe(stage);}
  const mq=matchMedia('(prefers-color-scheme: dark)'),onMq=()=>paint();if(mq.addEventListener)mq.addEventListener('change',onMq);
  const tmo=window.MutationObserver?new MutationObserver(()=>paint()):null;if(tmo)tmo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class']});
  fontsReady().then(()=>paint());
  opOnLeave(main,()=>{gone=true;if(ro)ro.disconnect();if(tmo)tmo.disconnect();if(mq.removeEventListener)mq.removeEventListener('change',onMq);});
  if(handoff&&handoff.addr){S.src='addr';src.set('addr');addr.value=handoff.addr;drawSrc();lookup();}
}
defTool({id:'ys-sim',name:'양성화 3D 시뮬레이터',icon:'cube',desc:'층별 면적과 위반 요소로 양성화 전후를 3D로 보여 주고, 면적 한도와 철거 대상을 추정합니다.',src:'건축물대장 + 브이월드 + 특정건축물 정리 특별조치법',kw:'양성화 시뮬레이터 3D 위반건축물 옥탑 필로티 베란다 확장 철거 다가구 660 특조법 남길 수 있는 범위',render:toolYsSim});

/* ==========================================================================
   도구 · 공동중개
   공유 자료: cobroker/<사무소 문서 id> = {office:{name,office,phone}, items:[…], by, updatedAt}
   ========================================================================== */
const opSido=['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'];
/* 주소에서 구 · 동까지만 남김 (번지 · 단지 · 동 · 호는 버림) */
function opRegion(addr){const out=[];
  for(const w of String(addr||'').trim().split(/\s+/).filter(Boolean)){
    if(/^\d/.test(w))break;
    if(opSido.includes(w)||/(특별시|광역시|특별자치시|특별자치도|도|시|군|구)$/.test(w)){out.push(w);continue;}
    if(/(읍|면)$/.test(w)){out.push(w);continue;}
    if(/(동|가|리)$/.test(w)){out.push(w);break;}
    break;}
  return out.join(' ');}
const opStr=(v,n)=>(typeof v==='string'||typeof v==='number'?String(v):'').replace(/[\u0000-\u001f]+/g,' ').trim().slice(0,n||80);
const opCoKinds=['매매','전세','월세','단기임대'];
const opNum=v=>{v=+v;return isFinite(v)&&v>0?v:0;};
/* 남이 쓴 문서는 믿지 않고 모양을 맞춰 읽는다 */
function opCoClean(id,d){if(!d||typeof d!=='object')return null;const o=d.office&&typeof d.office==='object'?d.office:{};
  /* 지역이 없거나 거래 종류가 엉뚱한 줄은 버린다 */
  const items=(Array.isArray(d.items)?d.items:[]).slice(0,60).filter(x=>x&&typeof x==='object'&&opStr(x.id,40)&&opStr(x.region,40)&&opCoKinds.includes(x.kind)).map(x=>({id:opStr(x.id,40),kind:x.kind,type:opStr(x.type,16),region:opStr(x.region,40),
    area:opNum(x.area),floor:opStr(x.floor,20),price:opNum(x.price),rent:opNum(x.rent),feat:opStr(x.feat,300),at:/^\d{4}-\d{2}-\d{2}$/.test(x.at)?x.at:''}));
  return {id:String(id),office:{name:opStr(o.name,30),office:opStr(o.office,40),phone:opStr(o.phone,30)},items,by:opStr(d.by,80),updatedAt:opStr(d.updatedAt,40)};}
/* 월세는 보증금과 월세 가운데 적힌 것만 보여 준다 */
const opRentTxt=(dep,rent)=>dep&&rent?'보증금 '+eok(dep)+' / 월 '+eok(rent):dep?'보증금 '+eok(dep)+' · 월세 협의':rent?'월 '+eok(rent)+' · 보증금 협의':'가격 협의';
const opCoPrice=it=>it.kind==='월세'||it.kind==='단기임대'?opRentTxt(it.price,it.rent):(it.price?eok(it.price):'가격 협의');
const opCoLine=it=>[it.region,it.type,it.kind,opCoPrice(it),it.area?'전용 '+opR1(it.area)+'㎡':'',it.floor].filter(Boolean).join(' · ');
const opCoLeak=t=>/\d{2,4}[-.\s]\d{3,4}[-.\s]\d{4}/.test(t)||/\d+\s*동\s*\d+\s*호/.test(t)||/\d+\s*호(?![가-힣])/.test(t);
function opCoFromListing(l){const fl=String(l.floor||'').split('/').map(s=>s.trim()).filter(Boolean);
  return {id:uid(),kind:l.kind||'매매',type:l.type||'',region:opRegion(l.addr),area:opNum(l.area),floor:fl.length?fl[0].replace(/층$/,'')+'층'+(fl[1]?' / '+fl[1].replace(/층$/,'')+'층':''):'',
    price:opNum(l.price),rent:opNum(l.rent),feat:String(l.feat||'').split('\n').map(s=>s.trim()).filter(Boolean).join(', ').slice(0,300),at:ymd(today())};}

/* claude.ai 밖에서는 서버 보드가 없다. 같은 모양의 보드를 이 브라우저에 두고, 매물은 공유 링크로 주고받는다 */
function opLocalDb(){const K='co-broker.local',all=()=>store.get(K,{})||{},subs=new Set(),one=(id,d)=>({id,exists:!!d,data:()=>d,metadata:{fromCache:false}}),list=()=>{const o=all();return {docs:Object.keys(o).map(id=>one(id,o[id])),metadata:{fromCache:false}};};
  const put=(id,d)=>{const o=all();if(d)o[id]=d;else delete o[id];store.set(K,o);subs.forEach(f=>f(list()));};
  return {local:true,put,doc:p=>{const id=String(p).split('/').pop();return {get:async()=>one(id,all()[id]),set:async d=>put(id,d),delete:async()=>put(id,null)};},collection:()=>({onSnapshot(cb){subs.add(cb);cb(list());return ()=>subs.delete(cb);}})};}
const opTel=p=>String(p||'').replace(/[^\d+]/g,'').slice(0,15);
function toolCoBroker({side,main,handoff}){const LOCAL=!inClaude();
  let tab='board',gone=false,db=null,user=null,unsub=null,timer=null,canWrite=null,isAdmin=false,docId=null;
  const B={st:'wait',docs:[],stale:false,err:null},F=store.get('co-broker.filt',{kind:'전체',type:'전체',region:'',band:'all'});
  let sel=null,draft=null,busyW=false,wq=Promise.resolve(),ready=false,idOk=false,postSync=null,pickId='';
  /* 매물관리에서 넘어오면({id}) 그 매물을 올리기 탭에 바로 올려 둔다 */
  if(handoff&&handoff.id){const l=myListings().find(x=>x.id===handoff.id);if(l){tab='post';draft=opCoFromListing(l);pickId=l.id;}}
  /* 사무소 정보는 다른 도구와 같은 곳(store 'office')을 쓴다. 예전에 이 도구에만 적어 둔 값은 비어 있을 때만 쓴다 */
  const me=()=>{const o=office()||{},old=store.get('co-broker.office',null)||{},g=(k,n)=>opStr(o[k]||old[k]||'',n);return {name:g('name',30),office:g('office',40),phone:g('phone',30)};};
  function officeFold(after,open){const m=me(),save=k=>e=>{const o=office()||{};o[k]=e.target.value.trim();store.set('office',o);const old=store.get('co-broker.office',null);if(old&&k in old){delete old[k];store.set('co-broker.office',old);}if(after)after();};
    const d=fold('내 사무소 정보 · 쪽지와 올리는 매물에 들어가요',$('div',{class:'stack',style:'gap:10px'},field('사무소 이름',inputEl('op-co-oo','○○공인중개사사무소',m.office,'text',{maxlength:40,oninput:save('office')}),'op-co-oo'),
      field('이름',inputEl('op-co-on','대표 ○○○',m.name,'text',{maxlength:30,oninput:save('name')}),'op-co-on'),field('연락처',inputEl('op-co-op','사무소 전화',m.phone,'tel',{maxlength:30,oninput:save('phone')}),'op-co-op'),
      $('p',{class:'hint',text:'보고서 · 광고지에 쓰는 사무소 정보와 같은 값이에요.'})));if(open)d.open=true;return d;}
  const myItems=()=>{const d=B.docs.find(x=>x.id===docId);return d?d.items:[];};
  const sideBox=$('div',{class:'stack'}),tabs=segTabs([['board','보드'],['post',LOCAL?'내 매물 공유':'내 매물 올리기'],['book','중개사 수첩'],['fee','보수 나누기']],tab,k=>{tab=k;draw();});
  tabs.classList.add('op-tabs');
  side.append($('div',{class:'stack'},tabs,sideBox,$('p',{class:'hint warn',text:LOCAL?'매물은 공유 링크로 주고받고, 보드는 이 브라우저에만 저장돼요. 링크를 받은 사람은 누구나 내용을 볼 수 있으니 의뢰인 이름 · 연락처 · 동 · 호 · 지번은 넣지 마세요.':'보드에 올린 내용은 이 페이지 링크를 가진 로그인 사용자 모두가 볼 수 있어요. 의뢰인 이름 · 연락처 · 동 · 호 · 지번은 올리지 마세요.'})));
  const mineId=()=>docId,resub=()=>{B.st='ok';if(db&&db.local)db.collection('cobroker').onSnapshot(s=>{B.docs=s.docs.map(d=>{try{return opCoClean(d.id,d.data());}catch(e){return null;}}).filter(Boolean);})();};
  const allItems=()=>B.docs.flatMap(d=>d.items.map(it=>Object.assign({},it,{docId:d.id,office:d.office,mine:d.id===mineId()}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const bands=[['all','전체'],['a','3억 이하'],['b','3억~6억'],['c','6억~10억'],['d','10억 넘음']];
  const inBand=(p,b)=>b==='all'||(p>0&&(b==='a'?p<=30000:b==='b'?p>30000&&p<=60000:b==='c'?p>60000&&p<=100000:p>100000));
  const inRegion=(r,q)=>String(q||'').split(/[\s,·]+/).filter(Boolean).every(w=>r.includes(w));
  const wErr=e=>{const c=e&&e.code;if(c==='invalid_argument'||c==='transform_error'){canWrite=false;return '올릴 권한이 없어요. 이 보드는 페이지 주인과 쓰기 권한을 받은 사람만 올릴 수 있어요.';}
    return c==='op_unconfirmed'?'아직 보드 자료를 확인하지 못했어요. 연결된 뒤 다시 눌러 주세요.':c==='op_full'?'한 사무소가 올릴 수 있는 매물은 60건까지예요. 오래된 매물을 내린 뒤 다시 올려 주세요.'
      :c==='quota_exceeded'?'보드 저장 한도를 넘었어요. 오래된 매물을 내린 뒤 다시 올려 주세요.':c==='resource_exhausted'?'요청이 잠시 몰렸어요. 조금 뒤 다시 눌러 주세요.'
      :c==='revoked'||c==='not_granted'||c==='capability_disabled'||c==='capability_removed'?'보드 권한이 꺼져 있어요. 페이지를 새로 열어 주세요.':c?'지금은 보드에 연결할 수 없어요. 잠시 뒤 다시 눌러 주세요.':'보드에 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';};
  /* 한 문서에는 한 번에 한 쓰기만: 줄을 세워 차례로 */
  function writeDoc(id,mut,off){const job=async()=>{const ref=db.doc('cobroker/'+id),snap=await ref.get();
      if(!snap.exists&&snap.metadata&&snap.metadata.fromCache)throw {code:'op_unconfirmed'};
      const cur=snap.exists?opCoClean(snap.id,snap.data()):null,items=mut(cur?cur.items:[]);
      if(!items.length){if(snap.exists)await ref.delete();return;}
      await ref.set({office:off||(cur?cur.office:{name:'',office:'',phone:''}),items:items.slice(0,60),by:cur&&cur.by?cur.by:id,updatedAt:new Date().toISOString()});};
    const run=async()=>{try{return await job();}catch(e){if(e&&e.code==='unavailable'){await new Promise(r=>setTimeout(r,500+Math.random()*700));return job();}throw e;}};
    const p=wq.then(run);wq=p.catch(()=>{});return p;}
  /* ----- 보드 ----- */
  const statusBox=$('div',{'aria-live':'polite'}),listBox=$('div',{class:'op-list'}),detailBox=$('div'),countEl=$('span',{class:'t1 muted'}),barEl=$('div',{class:'op-bar'},$('h2',{class:'sec',style:'margin:0',text:'올라온 매물'}),countEl);
  function boardStatus(){const s=B.st;
    statusBox.replaceChildren(s==='wait'?$('div',{class:'card state',role:'status'},$('i',{class:'spin'}),$('span',{text:'보드를 불러오는 중이에요'}))
      :s==='slow'?$('div',{class:'card state'},$('span',{text:'보드를 불러오는 데 시간이 걸려요. 연결되면 바로 보여 드릴게요.'}))
      :s==='none'?$('div',{class:'card panel stack'},$('b',{text:'여기서는 다른 사무소와 매물을 나누는 보드가 꺼져 있어요'}),$('p',{class:'t2 muted',text:'공유 보드는 Claude 안에서 연 페이지에서만 움직여요. 쪽지 문구 · 중개사 수첩 · 보수 나누기는 지금도 쓸 수 있어요.'}),
        $('div',{class:'chips'},$('button',{type:'button',class:'btn',text:'공동중개 제안 문구 만들기',onclick(){sel={free:true};drawDetail();}}),
          typeof demoBoard==='function'?$('button',{type:'button',class:'btn demo-try',text:'예시 보드로 살펴보기',onclick(){B.docs=demoBoard();B.demo=true;B.st='ok';drawList();}}):null))
      :s==='gone'?$('div',{class:'card state err',role:'alert'},$('span',{text:'! 보드 권한이 꺼져 있어요. 페이지 주인에게 공유 자료 사용을 확인해 주세요.'}))
      :s==='err'?$('div',{class:'card state err',role:'alert'},$('span',{text:'! 보드를 불러오지 못했어요. '+errText(B.err)}))
      :B.demo?$('div',{class:'chips'},$('p',{class:'hint warn',style:'flex:1 1 260px;margin:0',text:'예시 보드예요. 꾸며 낸 매물 3건이고, 실제로 올라온 매물이 아니에요.'}),$('button',{type:'button',class:'btn',text:'예시 끄기',onclick(){B.demo=false;B.docs=[];sel=null;resub();drawList();drawDetail();}}))
      :LOCAL&&!allItems().length?$('div',{class:'card panel stack'},$('b',{text:'링크 하나로 매물을 주고받아요'}),LINK.steps([['「내 매물 공유」에서 매물을 골라 공유 링크를 만들어요.'],['문자 · 메신저로 다른 중개사에게 보내요. 가입이나 로그인은 필요 없어요.'],['받은 사람이 링크를 열면 매물 카드가 보이고, 자기 보드에 담아 둘 수 있어요.']]),
        $('div',{class:'chips'},$('button',{type:'button',class:'btn btn-primary',text:'내 매물 공유하기',onclick(){tabs.querySelectorAll('.tab')[1].click();}}),$('button',{type:'button',class:'btn',text:'공동중개 제안 문구 만들기',onclick(){sel={free:true};drawDetail();}}),
          typeof demoBoard==='function'?$('button',{type:'button',class:'btn demo-try',text:'예시 보드로 살펴보기',onclick(){B.docs=demoBoard();B.demo=true;B.st='ok';drawList();}}):null))
      :B.stale?$('p',{class:'hint',text:'저장해 둔 자료를 먼저 보여 드려요. 연결되면 새 자료로 바뀌어요.'}):null);}
  function drawList(){if(tab!=='board')return;boardStatus();const empty=LOCAL&&!B.demo&&!allItems().length;barEl.hidden=B.st==='none'||B.st==='gone'||empty;
    if(B.st!=='ok'||empty){listBox.replaceChildren();countEl.textContent='';return;}
    const all=allItems(),rs=all.filter(it=>(F.kind==='전체'||it.kind===F.kind)&&(F.type==='전체'||it.type===F.type)&&inRegion(it.region,F.region)&&inBand(it.price,F.band));
    countEl.textContent=all.length?(rs.length===all.length?'모두 '+all.length+'건':'모두 '+all.length+'건 중 '+rs.length+'건'):'';
    if(sel&&!sel.free&&!all.some(it=>it.id===sel.id&&it.docId===sel.docId)){sel=null;drawDetail();}
    listBox.replaceChildren(...(rs.length?rs.slice(0,120).map(card):[$('div',{class:'card state',style:'grid-column:1/-1'},$('span',{text:all.length?'조건에 맞는 매물이 없어요. 거르기를 풀어 보세요.':'아직 올라온 매물이 없어요. 「내 매물 올리기」에서 첫 매물을 올려 보세요.'}))]));}
  function card(it){const on=sel&&sel.id===it.id&&sel.docId===it.docId;
    return $('article',{class:'card op-item'+(on?' on':'')},
      $('div',{class:'op-ih'},$('span',{class:'tag gold',text:it.kind}),it.type?$('span',{class:'tag',text:it.type}):null,it.mine?$('span',{class:'tag ok',text:'내가 올림'}):null,$('span',{class:'t1 faint op-at',text:it.at})),
      $('div',{class:'op-ip num',text:opCoPrice(it)}),
      $('div',{class:'t2',text:[it.region||'지역 미기재',it.area?'전용 '+opR1(it.area)+'㎡':'',it.floor].filter(Boolean).join(' · ')}),
      it.feat?$('p',{class:'t2 muted op-feat',text:it.feat}):null,
      $('div',{class:'t1 muted',text:[it.office.office,it.office.name,it.office.phone].filter(Boolean).join(' · ')||'사무소 정보 없음'}),
      $('div',{class:'chips'},$('button',{type:'button',class:'btn','aria-pressed':String(!!on),text:'쪽지 문구 만들기',onclick(){sel=it;drawList();drawDetail();detailBox.scrollIntoView({block:'nearest'});}}),
        $('button',{type:'button',class:'btn',onclick:()=>copyText(briefing(it),'손님용 안내 글을 복사했어요')},icon('copy',15),'손님용 글 복사'),
        $('a',{class:'btn',href:'#onestop',onclick(){const rentK=it.kind==='월세'||it.kind==='단기임대',line=[it.region,it.kind,rentK?[it.price?'보증금 '+eok(it.price):'',it.rent?'월세 '+eok(it.rent):''].filter(Boolean).join(' '):it.price?eok(it.price):''].filter(Boolean).join(' ');handoff2={line,hint:'지번과 동 · 호를 더 적고 「내용 읽기」를 눌러 주세요'};}},'원스톱 계약으로'),
        !it.mine&&opTel(it.office.phone).length>6?$('a',{class:'btn',href:'tel:'+opTel(it.office.phone),text:'전화 걸기'}):null,
        LOCAL&&it.mine?$('button',{type:'button',class:'btn btn-primary',text:'공유 링크',onclick(){shareBox([it]);}}):null,
        it.mine&&db?$('button',{type:'button',class:'btn',text:'고치기',onclick(){editItem(it);}}):null,
        LOCAL&&db&&!it.mine&&!B.demo?$('button',{type:'button',class:'btn op-danger',text:'보드에서 빼기',onclick(e){askDown(it,e.currentTarget);}}):null,
        (it.mine||isAdmin)&&db?$('button',{type:'button',class:'btn op-danger',text:it.mine?'내리기':'관리자로 내리기',onclick(e){askDown(it,e.currentTarget);}}):null));}
  /* 내리기는 두 번 눌러야 움직인다 */
  function askDown(it,btn){if(btn.dataset.ask){delete btn.dataset.ask;takeDown(it,btn);return;}const t=btn.textContent;btn.dataset.ask='1';btn.textContent='한 번 더 누르면 내려요';
    setTimeout(()=>{if(btn.dataset.ask){delete btn.dataset.ask;btn.textContent=t;}},4000);}
  function editItem(it){draft={id:it.id,kind:it.kind,type:it.type,region:it.region,area:it.area,floor:it.floor,price:it.price,rent:it.rent,feat:it.feat,at:it.at};
    if(tab!=='post'){const b=tabs.querySelectorAll('.tab')[1];if(b){b.click();}else{tab='post';draw();}}else{sidePost();drawPost();}
    postBox.scrollIntoView({block:'start'});}
  const briefing=it=>{const m=me();return ['[매물 안내] '+[it.region,it.type,it.kind].filter(Boolean).join(' '),'가격: '+opCoPrice(it),[it.area?'전용 '+opR1(it.area)+'㎡':'',it.floor].filter(Boolean).join(' · '),it.feat?'특징: '+it.feat:'','',
    '정확한 동 · 호와 권리관계는 방문 전에 확인해 안내해 드릴게요.',[m.office,m.name,m.phone].filter(Boolean).join(' ')].filter((x,i,a)=>x!==''||a[i-1]!=='').join('\n').trim();};
  const noteText=it=>{const m=me(),who=[m.office,m.name].filter(Boolean).join(' ')||'(내 사무소 이름)';
    return it&&!it.free?['안녕하세요, '+who+'입니다.',LOCAL?'보내 주신 공동중개 매물 보고 연락드려요.':'공동중개 보드에 올리신 매물 보고 연락드려요.','· '+opCoLine(it),'','손님 조건: (입주 시기 · 자금 · 원하는 조건을 적어 주세요)','아직 거래할 수 있는지, 공동중개가 되는지 알려 주시면 감사하겠습니다.',m.phone?'연락처: '+m.phone:''].filter((x,i)=>x!==''||i===3).join('\n')
      :['안녕하세요, '+who+'입니다.','찾는 손님이 있어 공동중개를 여쭤봅니다.','· 지역: ','· 거래 · 종류: ','· 예산: ','· 입주 시기: ','','맞는 매물이 있으면 연락 부탁드립니다.',m.phone?'연락처: '+m.phone:''].filter((x,i)=>x!==''||i===6).join('\n');};
  function drawDetail(){if(!sel){detailBox.replaceChildren();return;}
    const ta=$('textarea',{class:'inp op-ta',id:'op-co-note','aria-label':'쪽지 문구'});ta.value=noteText(sel);
    detailBox.replaceChildren(panel(sel.free?'공동중개 제안 문구':'쪽지 문구',sel.free?'찾는 조건을 채워서 쓰세요':opCoLine(sel),tools($('button',{type:'button',class:'btn btn-text',text:'닫기',onclick(){sel=null;drawList();drawDetail();}})),
      ta,$('div',{class:'chips',style:'margin-top:10px'},$('button',{type:'button',class:'btn btn-primary',onclick:()=>copyText(ta.value,'쪽지 문구를 복사했어요')},icon('copy',15),'문구 복사'),
        !sel.free&&opTel(sel.office.phone).length>6?$('a',{class:'btn',href:'sms:'+opTel(sel.office.phone),text:'문자 보내기',onclick(e){e.currentTarget.href='sms:'+opTel(sel.office.phone)+'?body='+encodeURIComponent(ta.value);}}):null,
        !sel.free&&sel.office.phone?$('button',{type:'button',class:'btn',onclick:()=>copyText(sel.office.phone,'연락처를 복사했어요')},'상대 연락처 복사'):null,
        !sel.free?$('button',{type:'button',class:'btn',text:'수첩에 사무소 담기',onclick(){const bk=store.get('co-broker.book',[]);if(bk.some(x=>x.office===sel.office.office&&x.phone===sel.office.phone)){toast('이미 수첩에 있어요');return;}
          bk.unshift({id:uid(),office:sel.office.office,name:sel.office.name,phone:sel.office.phone,region:sel.region,memo:''});store.set('co-broker.book',bk.slice(0,300));toast('수첩에 담았어요');}}):null),
      $('p',{class:'hint',style:'margin-top:10px',text:'이 도구에는 쪽지를 보내는 기능이 없어요. 문구를 복사해서 문자나 메신저로 직접 보내 주세요.'})));}
  async function takeDown(it,btn){if(busyW||!db)return;busyW=true;if(btn)btn.disabled=true;
    try{await writeDoc(it.docId,items=>items.filter(x=>x.id!==it.id));toast('보드에서 내렸어요');if(draft&&draft.id===it.id&&postSync)postSync();}
    catch(e){toast(wErr(e));if(btn){btn.disabled=false;btn.textContent=it.mine?'내리기':LOCAL?'보드에서 빼기':'관리자로 내리기';}if(postSync)postSync();}finally{busyW=false;if(postSync)postSync();}}
  function sideBoard(){
    const type=selectEl('op-co-ft',['전체',...LT],F.type);type.onchange=()=>{F.type=type.value;store.set('co-broker.filt',F);drawList();};
    const reg=inputEl('op-co-fr','예: 마포구, 아현동',F.region);reg.oninput=()=>{F.region=reg.value;store.set('co-broker.filt',F);drawList();};
    sideBox.replaceChildren(field('거래',chips('거래',[['전체','전체'],...LK],F.kind,v=>{F.kind=v;store.set('co-broker.filt',F);drawList();}).el),field('매물 종류',type,'op-co-ft'),field('지역',reg,'op-co-fr'),
      field('가격(매매가 · 보증금)',chips('가격',bands,F.band,v=>{F.band=v;store.set('co-broker.filt',F);drawList();}).el),
      officeFold(()=>{if(sel)drawDetail();}));}
  /* ----- 공유 링크 (claude.ai 밖) ----- */
  const gotBox=$('div',{class:'op-gotbox'});
  async function shareBox(items){const m=me();if(!m.phone){toast('「내 사무소 정보」에 연락처를 먼저 적어 주세요');return;}
    const url=location.origin+location.pathname+'#co-broker/'+await LC.packShare({id:docId,office:m,items}),msg=()=>['['+(m.office||'공동중개')+'] 공동중개 매물 '+items.length+'건',...items.slice(0,5).map(x=>'· '+opCoLine(x)),items.length>5?'· 외 '+(items.length-5)+'건':'','자세히 보기: '+url,[m.office,m.name,m.phone].filter(Boolean).join(' ')].filter(Boolean).join('\n');
    const ta=$('textarea',{class:'inp op-ta','aria-label':'보낼 글',readonly:true});ta.value=msg();setTimeout(()=>{ta.scrollTop=0;},0);
    LINK.dialog('공유 링크',$('div',{class:'stack'},$('p',{class:'t2',text:'아래 글을 문자나 메신저로 보내면 받은 사람이 링크를 눌러 매물을 볼 수 있어요. 링크 안에 매물 내용이 들어 있어서 서버에는 남지 않아요.'}),ta,
      $('div',{class:'chips'},$('button',{type:'button',class:'btn btn-primary',onclick:()=>copyText(ta.value,'글과 링크를 복사했어요')},icon('copy',15),'글과 링크 복사'),$('button',{type:'button',class:'btn',onclick:()=>copyText(url,'링크를 복사했어요')},icon('copy',15),'링크만 복사'),
        navigator.share?$('button',{type:'button',class:'btn',text:'바로 보내기',onclick:()=>navigator.share({title:'공동중개 매물',text:ta.value}).catch(()=>{})}):null),
      $('p',{class:'hint warn',text:'이미 보낸 링크의 내용은 바꾸거나 지울 수 없어요. 가격이 바뀌면 고친 뒤 링크를 다시 보내 주세요. 같은 매물은 받은 사람 보드에서 새 내용으로 바뀌어요.'})));}
  async function gotLink(s){const d=await LC.unpackShare(s),c=d&&/^[\w.~:@+-]{1,120}$/.test(d.id)?opCoClean(d.id,d):null;try{history.replaceState(null,'','#co-broker');}catch(e){}
    const w=main.closest('.work');if(w)w.before(gotBox);
    if(!c||!c.items.length){gotBox.replaceChildren($('div',{class:'card state err',role:'alert'},$('span',{text:'! 링크가 잘렸거나 매물 내용을 읽을 수 없어요. 보낸 사람에게 링크를 다시 받아 주세요.'})));return;}
    if(c.id===docId){gotBox.replaceChildren($('p',{class:'hint',text:'내가 만든 공유 링크예요. 받은 사람에게는 이 매물 카드와 「내 보드에 담기」 단추가 보여요.'}),$('div',{class:'op-list'},c.items.map(it=>card(Object.assign({},it,{docId:c.id,office:c.office,mine:true})))));return;}
    const who=[c.office.office,c.office.name].filter(Boolean).join(' ')||'이름을 적지 않은 사무소';
    gotBox.replaceChildren($('section',{class:'card panel','aria-label':'받은 매물'},$('div',{class:'phead'},$('div',null,$('h2',{text:'받은 매물 '+c.items.length+'건'}),$('div',{class:'sub',text:who+(c.office.phone?' · '+c.office.phone:'')})),$('div',{class:'chips'},$('button',{type:'button',class:'btn btn-primary',text:'내 보드에 담기',async onclick(){
          await writeDoc(c.id,old=>[...c.items,...old.filter(x=>!c.items.some(y=>y.id===x.id))],c.office);gotBox.replaceChildren();toast('보드에 담았어요');if(tab==='board')drawList();}}),$('button',{type:'button',class:'btn btn-text',text:'담지 않기',onclick(){gotBox.replaceChildren();}}))),
      $('div',{class:'op-got'},c.items.map(it=>$('div',{class:'op-gi'},$('div',{class:'op-ih'},$('span',{class:'tag gold',text:it.kind}),it.type?$('span',{class:'tag',text:it.type}):null,$('b',{class:'num',text:opCoPrice(it)})),$('div',{class:'t2',text:[it.region,it.area?'전용 '+opR1(it.area)+'㎡':'',it.floor].filter(Boolean).join(' · ')}),it.feat?$('p',{class:'t2 muted op-feat',text:it.feat}):null))),
      $('p',{class:'hint',style:'margin-top:12px',text:'보낸 사람이 적은 내용 그대로예요. 거래할 수 있는지, 공동중개가 되는지 전화로 확인해 주세요.'})));}
  function mainBoard(){main.replaceChildren(statusBox,barEl,listBox,detailBox);drawList();drawDetail();}
  /* ----- 내 매물 올리기 ----- */
  const postBox=$('div'),mineBox=$('div');
  function sidePost(){const L=myListings();
    const pick=$('select',{class:'inp',id:'op-co-pick'},[$('option',{value:'',text:L.length?'매물을 골라 주세요':'저장한 매물이 없어요'}),...L.map(l=>$('option',{value:l.id,text:listingLabel(l),selected:l.id===pickId}))]);pickId='';
    pick.onchange=()=>{const l=L.find(x=>x.id===pick.value);draft=l?opCoFromListing(l):null;drawPost();};
    sideBox.replaceChildren(field('매물관리에서 고르기',pick,'op-co-pick'),$('div',{class:'chips'},$('button',{type:'button',class:'btn',text:'직접 적기',onclick(){pick.value='';draft={id:uid(),kind:'매매',type:'아파트',region:'',area:0,floor:'',price:0,rent:0,feat:'',at:ymd(today())};drawPost();}}),
      $('a',{class:'btn',href:'#listings'},'매물관리 열기')),
      $('p',{class:'hint',text:'고른 매물에서 구 · 동, 면적, 층, 가격, 특징만 가져와요. 의뢰인 이름 · 연락처 · 동 · 호 · 지번은 가져오지 않아요.'}),
      officeFold(()=>{if(postSync)postSync();},!me().phone));}
  /* 올릴 수 있는지: [가능, 못 올리는 까닭] */
  const postGate=()=>!ready?[false,'보드에 연결하는 중이에요. 연결되면 올릴 수 있어요.']:!db?[false,'이 화면에서는 공유 보드를 쓸 수 없어 올릴 수 없어요. 문구를 복사해서 직접 알려 주세요.']
    :B.st==='gone'?[false,'보드 권한이 꺼져 있어 올릴 수 없어요. 페이지 주인에게 공유 자료 사용을 확인해 주세요.']
    :LOCAL?[true,null]:canWrite===false?[false,'이 보드는 페이지 주인과 쓰기 권한을 받은 사람만 올릴 수 있어요. 보는 것은 링크로 들어온 로그인 사용자 누구나 할 수 있어요.']
    :!idOk&&!isAdmin?[false,'로그인 사용자를 확인하지 못해 올릴 수 없어요. 페이지를 새로 열어도 같으면 페이지 주인에게 알려 주세요.']:[true,null];
  function drawPost(){if(tab!=='post')return;postSync=null;
    if(!draft){const why=postGate()[1];postBox.replaceChildren(panel(LOCAL?'공유 전 미리 보기':'올리기 전 미리 보기',null,why?$('p',{class:'hint warn',text:why}):null,$('p',{class:'t2 muted',text:sideWord()+'에서 매물을 고르거나 「직접 적기」를 눌러 주세요.'})));drawMine();return;}
    const d=draft,ok1={v:false},ok2={v:false},prev=$('div',{class:'card op-prev'}),warn=$('div',{'aria-live':'polite'}),whyBox=$('div',{'aria-live':'polite'});
    const isEdit=()=>myItems().some(x=>x.id===d.id);
    const btn=$('button',{type:'button',class:'btn btn-primary',text:LOCAL?'공유 링크 만들기':'보드에 올리기',disabled:true,onclick:post});
    const sync=()=>{const m=me(),[can,why]=postGate(),leak=opCoLeak(d.feat)||opCoLeak(d.region)||opCoLeak(d.floor)||/\d/.test(d.region.replace(/[가-힣]\d+(동|가)/g,'')),full=myItems().length>=60&&!isEdit();
      whyBox.replaceChildren(why?$('p',{class:'hint warn',style:'margin-bottom:12px',text:why}):null);
      warn.replaceChildren(leak?$('p',{class:'hint warn',text:'지역이나 특징에 번지 · 동 · 호 · 전화번호로 보이는 글이 있어요. 지우고 올려 주세요.'}):!d.region?$('p',{class:'hint warn',text:'지역(구 · 동)을 적어 주세요.'})
        :!m.phone?$('p',{class:'hint warn',text:'연락처가 비어 있으면 다른 중개사가 연락할 수 없어요. 「내 사무소 정보」 칸에 연락처를 적어 주세요.'})
        :full?$('p',{class:'hint warn',text:'한 사무소가 올릴 수 있는 매물은 60건까지예요. 아래 「내가 올린 매물」에서 오래된 것을 내린 뒤 올려 주세요.'}):null);
      if(!busyW)btn.textContent=LOCAL?(isEdit()?'고쳐서 링크 다시 만들기':'공유 링크 만들기'):isEdit()?'고쳐서 다시 올리기':'보드에 올리기';
      btn.disabled=!(can&&ok1.v&&ok2.v&&!leak&&d.region&&m.phone&&!full&&!busyW);
      prev.replaceChildren($('div',{class:'t1 faint',text:LOCAL?'받은 사람에게 이렇게 보여요':'보드에 이렇게 보여요'}),$('div',{class:'op-ih'},$('span',{class:'tag gold',text:d.kind}),d.type?$('span',{class:'tag',text:d.type}):null),$('div',{class:'op-ip num',text:opCoPrice(d)}),
        $('div',{class:'t2',text:[d.region||'지역 미기재',d.area?'전용 '+opR1(d.area)+'㎡':'',d.floor].filter(Boolean).join(' · ')}),d.feat?$('p',{class:'t2 muted op-feat',text:d.feat}):null,
        $('div',{class:'t1 muted',text:[m.office,m.name,m.phone].filter(Boolean).join(' · ')||'사무소 정보가 비어 있어요 · 「내 사무소 정보」 칸에 적어 주세요'}));};
    const num=(id,k,lab)=>field(lab,$('input',{class:'inp',id,type:'number',min:0,step:'any',inputmode:'decimal',value:d[k]||'',oninput(e){d[k]=opNum(e.target.value);sync();}}),id);
    const txt=(id,k,lab,ph,n)=>field(lab,inputEl(id,ph,d[k],'text',{maxlength:n||40,oninput(e){d[k]=e.target.value.trim();sync();}}),id);
    const type=selectEl('op-co-pt',LT.includes(d.type)||!d.type?LT:[d.type,...LT],d.type||'아파트');type.onchange=()=>{d.type=type.value;sync();};d.type=type.value;
    async function post(){if(busyW||!db)return;busyW=true;btn.disabled=true;btn.textContent=LOCAL?'만드는 중이에요':'올리는 중이에요';
      const was=isEdit();
      try{const m2=me();await writeDoc(docId,items=>{const rest=items.filter(x=>x.id!==d.id);if(rest.length>=60)throw {code:'op_full'};return [Object.assign({},d,{at:ymd(today())}),...rest];},{name:m2.name,office:m2.office,phone:m2.phone});
        const done=Object.assign({},d,{at:ymd(today())});if(!LOCAL)toast(was?'고쳐서 다시 올렸어요':'보드에 올렸어요');draft=null;busyW=false;sidePost();drawPost();if(LOCAL)shareBox([done]);}
      catch(e){busyW=false;toast(wErr(e));sync();}}
    postSync=sync;
    postBox.replaceChildren(panel(isEdit()?'올린 매물 고치기':LOCAL?'공유 전 미리 보기':'올리기 전 미리 보기',isEdit()?(LOCAL?'고친 뒤 새 링크를 보내 주세요':'고친 뒤 다시 올리면 보드의 내용이 바뀌어요'):'고칠 것이 있으면 여기서 고쳐 주세요',whyBox,
      $('div',{class:'op-two'},$('div',{class:'stack',style:'gap:10px'},field('거래',chips('거래',LK,d.kind,v=>{d.kind=v;sync();}).el),field('매물 종류',type,'op-co-pt'),txt('op-co-pr','region','지역 · 구 · 동까지만','예: 서울 마포구 아현동'),
          $('div',{class:'row2',style:'align-items:start'},num('op-co-pa','area','전용면적(㎡)'),txt('op-co-pf','floor','층','예: 11층 / 22층',20)),
          $('div',{class:'row2',style:'align-items:start'},num('op-co-pp','price','매매가 · 보증금(만원)'),num('op-co-pm','rent','월세(만원)')),
          field('특징',$('textarea',{class:'inp',id:'op-co-pe',maxlength:300,style:'min-height:80px',placeholder:'예: 남향, 올수리, 주차 1대',oninput(e){d.feat=e.target.value.trim();sync();}},d.feat),'op-co-pe')),
        $('div',{class:'stack',style:'gap:10px'},prev,
          $('dl',{class:'kv'},$('dt',{text:'올라가는 것'}),$('dd',{text:'거래 · 종류 · 구 · 동 · 면적 · 층 · 가격 · 특징 · 내 사무소 이름과 연락처 · 올린 날'}),$('dt',{text:'올라가지 않는 것'}),$('dd',{text:'의뢰인 이름 · 연락처 · 동 · 호 · 지번 · 하자 메모'})),
          warn,checkRow('의뢰인에게 공동중개로 알려도 된다는 동의를 받았어요',false,v=>{ok1.v=v;sync();},'op-co-ok1'),checkRow(LOCAL?'링크를 받은 사람은 누구나 이 내용을 볼 수 있다는 것을 알고 있어요':'이 페이지 링크를 가진 로그인 사용자 모두가 본다는 것을 알고 있어요',false,v=>{ok2.v=v;sync();},'op-co-ok2'),
          $('div',{class:'chips'},btn,$('button',{type:'button',class:'btn btn-text',text:'그만두기',onclick(){draft=null;sidePost();drawPost();}}))))));
    sync();drawMine();}
  function drawMine(){if(tab!=='post')return;const my=B.st==='ok'?allItems().filter(x=>x.mine):[];
    const bad=B.st==='err'||B.st==='gone';
    mineBox.replaceChildren(panel(LOCAL?'내가 공유한 매물':'내가 올린 매물',!ready?'보드에 연결하는 중이에요':!db?'공유 보드를 쓸 수 없는 화면이에요':B.st==='ok'?my.length+'건'+(LOCAL?'':' · 한 사무소 60건까지'):bad?'보드를 불러오지 못했어요':'보드를 불러오는 중이에요',
      LOCAL&&my.length>1?tools($('button',{type:'button',class:'btn',text:'모두 한 링크로',onclick(){shareBox(my.slice(0,30));}})):null,
      my.length?table([{label:'올린 날',get:r=>r.at},{label:'매물',get:r=>opCoLine(r)},{label:'',get:r=>r.id,fmt:(v,r)=>$('span',{class:'chips op-nowrap'},LOCAL?$('button',{type:'button',class:'btn',text:'공유 링크',onclick(){shareBox([r]);}}):null,$('button',{type:'button',class:'btn',text:'고치기',onclick(){editItem(r);}}),
          $('button',{type:'button',class:'btn op-danger',text:'내리기',onclick(e){askDown(r,e.currentTarget);}}))}],my,{limit:60})
        :$('p',{class:'t2 muted',text:!ready?'잠시만 기다려 주세요.':!db?'Claude 안에서 이 페이지를 열면 올린 매물을 여기서 관리할 수 있어요.':bad?'보드 탭에서 연결 상태를 확인해 주세요.':B.st==='ok'?(LOCAL?'아직 공유한 매물이 없어요.':'올린 매물이 없어요.'):'잠시만 기다려 주세요.'})));}
  /* ----- 중개사 수첩 ----- */
  function sideBook(redraw){const f={};const add=()=>{const o={id:uid()};for(const k in f)o[k]=f[k].value.trim();if(!o.office&&!o.name){f.office.focus();toast('사무소나 이름을 적어 주세요');return;}
      const bk=store.get('co-broker.book',[]);bk.unshift(o);store.set('co-broker.book',bk.slice(0,300));for(const k in f)f[k].value='';toast('수첩에 담았어요');redraw();};
    const mk=(k,lab,ph,type)=>{f[k]=k==='memo'?$('textarea',{class:'inp',id:'op-bk-'+k,style:'min-height:72px',placeholder:ph,maxlength:300}):inputEl('op-bk-'+k,ph,'',type||'text',{maxlength:60});return field(lab,f[k],'op-bk-'+k);};
    sideBox.replaceChildren($('form',{class:'stack',onsubmit(e){e.preventDefault();add();}},mk('office','사무소','○○공인중개사사무소'),mk('name','이름','대표 ○○○'),mk('phone','연락처','사무소 전화','tel'),mk('region','주로 하는 지역','예: 마포구 아현동'),mk('memo','메모','예: 재개발 물건 잘 앎'),
      $('button',{type:'submit',class:'btn btn-primary',text:'수첩에 담기'})),$('p',{class:'hint',text:'수첩은 이 브라우저에만 저장돼요. 보드에는 올라가지 않아요.'}));}
  function mainBook(){let q='';const box=$('div');
    const draw2=()=>{const bk=store.get('co-broker.book',[]),rs=bk.filter(x=>!q||[x.office,x.name,x.phone,x.region,x.memo].join(' ').includes(q));
      box.replaceChildren(rs.length?table([{label:'사무소',get:r=>r.office||'–'},{label:'이름',get:r=>r.name||'–'},{label:'연락처',get:r=>r.phone||'–'},{label:'지역',get:r=>r.region||'–'},{label:'메모',get:r=>r.memo||'–'},
        {label:'',get:r=>r.id,fmt:(v,r)=>$('span',{class:'chips op-nowrap'},r.phone?$('button',{type:'button',class:'btn',text:'연락처 복사',onclick:()=>copyText(r.phone,'연락처를 복사했어요')}):null,
          $('button',{type:'button',class:'btn btn-text',text:'지우기',onclick(){store.set('co-broker.book',store.get('co-broker.book',[]).filter(x=>x.id!==r.id));draw2();}}))}],rs,{sort:0,dir:1,limit:100})
        :$('p',{class:'t2 muted',text:bk.length?'찾는 사람이 없어요.':'수첩이 비어 있어요. '+sideWord()+'에서 담거나, 보드의 쪽지 문구 창에서 「수첩에 사무소 담기」를 눌러 주세요.'}));};
    const find=inputEl('op-bk-q','사무소 · 이름 · 지역으로 찾기','','search',{'aria-label':'수첩에서 찾기',oninput(e){q=e.target.value.trim();draw2();}});
    main.replaceChildren(panel('중개사 수첩','같이 일한 사무소를 적어 두세요',find,$('div',{style:'margin-top:12px'},box)));draw2();return draw2;}
  /* ----- 보수 나누기 ----- */
  function tabFee(){const S=Object.assign({kind:'매매',cat:'주택',price:98000,rent:0,mode:'each',mine:50,my:'',other:''},store.get('co-broker.fee',{})),out=$('div',{class:'stack'});
    const save=()=>{store.set('co-broker.fee',S);calc();};
    const n=(id,k,lab,unit,ph)=>field(lab,$('div',{class:'op-unit'},$('input',{class:'inp',id,type:'number',min:0,step:'any',inputmode:'decimal',placeholder:ph||'',value:S[k]===''?'':S[k],oninput(e){S[k]=e.target.value===''?'':Math.min(k==='mine'?100:1e8,Math.max(0,+e.target.value||0));save();}}),$('span',{class:'t1 muted',text:unit})),id);
    sideBox.replaceChildren(field('거래',chips('거래',[['매매','매매'],['전세','전세'],['월세','월세']],S.kind,v=>{S.kind=v;save();}).el),field('종류',chips('종류',[['주택','주택'],['오피스텔','오피스텔'],['기타','그 밖(상가 · 토지 등)']],S.cat,v=>{S.cat=v;save();}).el),
      n('op-fe-p','price','거래금액 · 보증금','만원'),n('op-fe-r','rent','월세(월세 거래일 때)','만원'),
      field('보수 받는 방식',chips('보수 받는 방식',[['each','각자 자기 손님에게'],['pool','합쳐서 나눔'],['one','한쪽에서만 받음']],S.mode,v=>{S.mode=v;save();}).el),
      n('op-fe-m','mine','내 몫 비율','%'),n('op-fe-a','my','우리 손님에게 받기로 한 보수 · 비우면 상한','만원','상한'),n('op-fe-b','other','상대 손님 쪽 보수 · 비우면 상한','만원','상한'));
    function calc(){const amt=(+S.price||0)*1e4;
      if(!(amt>0)&&!(S.kind==='월세'&&+S.rent>0)){out.replaceChildren($('div',{class:'card state'},$('span',{text:'거래금액(월세는 보증금)을 적으면 상한과 몫을 계산해요.'})));return;}
      const r=brokerFee(S.kind,S.cat,amt,S.kind==='월세'?(+S.rent||0)*1e4:0),cap=r.fee;
      const a=S.my===''?cap:(+S.my||0)*1e4,b=S.other===''?cap:(+S.other||0)*1e4,p=Math.min(100,Math.max(0,+S.mine||0))/100;
      const pool=S.mode==='one'?a:a+b,mine=S.mode==='each'?a:pool*p,other=S.mode==='each'?b:pool-mine,overA=a>cap+0.5,overB=S.mode!=='one'&&b>cap+0.5;
      const txt=['[공동중개 보수 정리] '+S.kind+' · '+S.cat+' · '+eok(+S.price||0)+(S.kind==='월세'?' / 월 '+eok(+S.rent||0):''),'상한: 거래금액 기준 '+r.rate+'%'+(r.cap?' (한도 '+won(r.cap)+')':'')+' → 한쪽 의뢰인에게 '+wonFull(cap)+' (부가세 별도)',
        S.mode==='each'?'받는 방식: 각자 자기 의뢰인에게 받음 · 우리 '+wonFull(a)+' / 상대 '+wonFull(b):'받는 방식: '+(S.mode==='one'?'한쪽 의뢰인에게서만 받음':'양쪽에서 받아 합침')+' · 합계 '+wonFull(pool)+' · 배분 '+Math.round(p*100)+' : '+Math.round(100-p*100),
        '우리 몫 '+wonFull(mine)+' · 상대 몫 '+wonFull(other)+' (부가세 별도)'].join('\n');
      out.replaceChildren(tiles([['상한 요율',r.rate+'%',r.cap?'한도 '+won(r.cap):'거래금액 '+won(r.base)+' 기준'],['한쪽 의뢰인 상한',won(cap),'부가세 '+won(r.vat)+' 별도'],['우리 몫',won(mine),S.mode==='each'?'우리 손님에게 받음':Math.round(p*100)+'%'],['상대 몫',won(other),S.mode==='each'?'상대 손님에게 받음':Math.round(100-p*100)+'%']]),
        overA||overB?$('p',{class:'hint warn',text:'적은 보수가 상한을 넘어요. 한 의뢰인에게 받는 보수는 상한 '+wonFull(cap)+'(부가세 별도)을 넘을 수 없어요.'}):null,
        panel('정리',null,tools($('button',{type:'button',class:'btn',onclick:()=>copyText(txt,'보수 정리를 복사했어요')},icon('copy',15),'정리 글 복사')),
          kvList([['한쪽 의뢰인에게 받을 수 있는 상한',wonFull(cap)+' + 부가세 '+wonFull(r.vat)],['우리 손님 쪽 보수',wonFull(a)],S.mode==='one'?null:['상대 손님 쪽 보수',wonFull(b)],S.mode==='each'?null:['나눌 보수 합계',wonFull(pool)],['우리 몫',wonFull(mine)+' (부가세 '+wonFull(mine*0.1)+' 별도)'],['상대 몫',wonFull(other)+' (부가세 '+wonFull(other*0.1)+' 별도)']]),
          $('p',{class:'hint',style:'margin-top:12px',text:'공동중개에서는 중개사마다 자기 의뢰인에게서만, 상한 안에서 보수를 받는 것이 원칙이에요. 한쪽에서만 받거나 합쳐서 나누는 비율은 중개사끼리 미리 글로 정해 두세요.'}),
          $('p',{class:'hint',style:'margin-top:8px',text:'상한은 공인중개사법 시행규칙 제20조 기준이에요. 주택은 시 · 도 조례 요율표를, 간이과세 사무소는 부가세율을 따로 확인해 주세요.'})));}
    main.replaceChildren(out);calc();}
  function draw(){if(tab==='board'){sideBoard();mainBoard();}else if(tab==='post'){sidePost();main.replaceChildren(postBox,mineBox);drawPost();}else if(tab==='book'){const d2=mainBook();sideBook(d2);}else tabFee();}
  draw();
  /* 보드 구독: 도구를 열 때 한 번만 */
  (async()=>{try{db=inClaude()?await claude.use('db'):opLocalDb();}catch(e){db=null;}
    const soft=()=>{drawList();if(tab==='post'){if(postSync&&draft){postSync();drawMine();}else drawPost();}};
    if(gone)return;if(!db){B.st='none';ready=true;soft();return;}
    timer=setTimeout(()=>{if(B.st==='wait'){B.st='slow';drawList();drawMine();}},10000);
    try{unsub=db.collection('cobroker').onSnapshot(snap=>{if(gone||B.demo)return;const fresh=!(snap.metadata&&snap.metadata.fromCache);if(fresh){clearTimeout(timer);timer=null;}
        const docs=(snap.docs||[]).map(d=>{try{return opCoClean(d.id,d.data());}catch(e){return null;}}).filter(Boolean);
        if(fresh||docs.length){B.docs=docs;B.stale=!fresh;B.st='ok';}
        drawList();drawMine();if(postSync)postSync();},
      err=>{if(gone)return;clearTimeout(timer);timer=null;B.err=err;B.st=err&&(err.code==='revoked'||err.code==='not_granted')?'gone':'err';drawList();drawMine();if(postSync)postSync();});}
    catch(e){clearTimeout(timer);B.err=e;B.st='err';drawList();drawMine();}
    try{user=LOCAL?null:await claude.use('user');}catch(e){user=null;}
    if(gone)return;
    if(user){try{canWrite=await user.can('data.write');}catch(e){canWrite=null;}
      try{isAdmin=!!(await user.canEdit());}catch(e){isAdmin=false;}
      try{const id=await user.id();if(id&&/^[\w.~:@+-]{1,120}$/.test(String(id))){docId=String(id);idOk=true;}}catch(e){}}
    /* 사용자 id를 못 받으면 내 자리(cobroker/<내 id>)가 없다. 관리자만 따로 만든 문서에 쓸 수 있다 */
    if(!docId){docId=store.get('co-broker.docid',null);if(!docId){docId='x-'+uid();store.set('co-broker.docid',docId);}}
    if(gone)return;ready=true;if(LOCAL)idOk=true;soft();if(handoff&&handoff.link&&LOCAL)gotLink(handoff.link);
  })();
  opOnLeave(main,()=>{gone=true;clearTimeout(timer);if(unsub){try{unsub();}catch(e){}}});
}
defTool({id:'co-broker',name:'공동중개',icon:'people',desc:'매물을 구 · 동까지만 담아 다른 중개사와 나누고, 받은 매물 보드 · 쪽지 · 수첩 · 보수 나누기를 씁니다.',src:'이 페이지의 공유 자료 + 내 매물관리 + 공인중개사법 시행규칙',kw:'공동중개 공유 보드 매물 교환 쪽지 수첩 보수 배분 수수료 나누기 협업',render:toolCoBroker});

/* ==========================================================================
   도구 · 매물보고서 스타일 샘플
   출력물(캔버스) 색은 스타일마다 정해 둔 팔레트를 쓴다. 앱 화면은 CSS 변수만 쓴다.
   ========================================================================== */
const opRsSizes={a4:[794,1123,'A4 세로'],wide:[1280,720,'16:9 가로']};
const opRsTypes=[['apt','아파트'],['shop','상가'],['land','토지'],['plant','공장 · 창고']];
const opRsStyles=[
  {id:'navy',name:'클래식 네이비',desc:'남색 띠와 표 · 격식 있는 보고',c:{bg:'#ffffff',ink:'#16233f',mute:'#5a6377',line:'#d6dbe5',soft:'#f0f3f8',acc:'#16233f',on:'#ffffff',hi:'#b08d57',lab:'#8a6a35'},head:'band',hero:'below',price:'box',facts:'table',feats:'dot',r:2,m:52,ts:31},
  {id:'minimal',name:'모던 미니멀',desc:'넓은 여백과 큰 글자',c:{bg:'#ffffff',ink:'#111111',mute:'#666666',line:'#e3e3e3',soft:'#f4f4f4',acc:'#111111',on:'#ffffff',hi:'#111111',lab:'#111111'},head:'thin',hero:'above',price:'inline',facts:'list',feats:'dash',r:0,m:60,ts:36},
  {id:'magazine',name:'매거진',desc:'사진 위에 큰 제목',c:{bg:'#fbfaf7',ink:'#1b1b1b',mute:'#625c53',line:'#dedad2',soft:'#efece6',acc:'#c0412a',on:'#ffffff',hi:'#c0412a',lab:'#c0412a'},head:'none',hero:'overlay',price:'badge',facts:'tiles',feats:'num',r:0,m:52,ts:37},
  {id:'warm',name:'웜 베이지',desc:'따뜻한 바탕과 둥근 사진',c:{bg:'#f6efe4',ink:'#3a2e23',mute:'#6b5b4b',line:'#e0d2bd',soft:'#ede0cc',acc:'#8f5531',on:'#fffaf2',hi:'#8f5531',lab:'#8f5531'},head:'thin',hero:'below',price:'card',facts:'tiles',feats:'dot',r:16,m:54,ts:31},
  {id:'sky',name:'스카이 그리드',desc:'하늘색 바탕의 격자 카드',c:{bg:'#eef5fc',ink:'#10294a',mute:'#4d627b',line:'#c6daee',soft:'#ffffff',acc:'#1a6dbe',on:'#ffffff',hi:'#1a6dbe',lab:'#1a6dbe'},head:'band',light:true,hero:'above',price:'card',facts:'tiles',feats:'chip',r:10,m:44,ts:30},
  {id:'proposal',name:'제안서',desc:'번호를 붙인 제안 흐름',c:{bg:'#ffffff',ink:'#1d1d1b',mute:'#5f5f59',line:'#dcdcd4',soft:'#f3f4ef',acc:'#0f6a54',on:'#ffffff',hi:'#0f6a54',lab:'#0f6a54'},head:'strip',hero:'below',price:'box',facts:'table',feats:'num',r:4,m:56,ts:29,sections:true},
  {id:'onepage',name:'1장 요약',desc:'핵심 숫자만 한눈에',c:{bg:'#ffffff',ink:'#202020',mute:'#636363',line:'#e2e2e2',soft:'#f6f6f4',acc:'#202020',on:'#ffffff',hi:'#f0b400',lab:'#202020'},head:'thin',hero:'split',price:'badge',facts:'key',feats:'chip',r:8,m:48,ts:27},
  {id:'detail',name:'상세 보고서',desc:'사진 여러 장 · 확인 사항까지',c:{bg:'#ffffff',ink:'#22201f',mute:'#625c58',line:'#dad5d0',soft:'#f5f2ef',acc:'#7a2230',on:'#ffffff',hi:'#7a2230',lab:'#7a2230'},head:'band',hero:'below',price:'inline',facts:'table',feats:'dot',r:2,m:48,ts:28,checks:true,multi:true}];
const opRsSample={
  apt:{kindLabel:'아파트 · 매매',title:'채광 좋은 남향 84㎡ · 역 가까운 대단지',sub:'초등학교가 단지 옆에 있고 지하철역까지 걸어서 6분이에요.',price:'9억 8,000만',priceLabel:'매매가',addr:'○○시 ○○구 ○○동',
    facts:[['전용면적','84.9㎡'],['층','12층 / 25층'],['방 · 욕실','3 / 2'],['방향','남향'],['준공','2015년'],['관리비','월 22만'],['입주','협의'],['현재','소유자 거주']],
    feats:['올수리 · 시스템 에어컨 4대','초등학교까지 걸어서 3분','지하 주차장 세대당 1.3대','거실 앞이 트여 있어 채광이 좋음']},
  shop:{kindLabel:'상가 · 월세',title:'사거리 코너 1층 상가 · 전면 7m',sub:'버스 정류장 앞이라 지나는 사람이 많고 간판이 잘 보여요.',price:'보증금 5,000만 / 월 320만',priceLabel:'임대 조건',addr:'○○시 ○○구 ○○동',
    facts:[['전용면적','49.5㎡'],['층','1층 / 5층'],['권리금','협의'],['추천 업종','카페 · 판매'],['주차','건물 공용 6대'],['관리비','월 18만'],['전면 폭','7m'],['현재','공실']],
    feats:['코너 자리 · 두 면이 유리','상하수도 · 가스가 들어와 있음','화장실 실내 단독','바로 입점할 수 있음']},
  land:{kindLabel:'토지 · 매매',title:'2차선 도로에 붙은 계획관리지역 땅',sub:'네모반듯한 평지라 창고나 근린생활시설 자리로 검토하기 좋아요.',price:'4억 2,000만',priceLabel:'매매가',addr:'○○도 ○○시 ○○면 ○○리',
    facts:[['면적','1,320㎡'],['지목','전'],['용도지역','계획관리지역'],['도로','폭 8m 포장도로'],['모양 · 높낮이','네모 · 평지'],['㎡당 가격','약 32만'],['법정 건폐율 · 용적률','40% · 100%'],['현재','농사 짓는 중']],
    feats:['도로와 닿은 길이 약 30m','전기 · 상수도를 끌어오기 쉬움','나들목까지 차로 10분','인허가는 지자체에 확인이 필요함']},
  plant:{kindLabel:'공장 · 창고 · 매매',title:'큰 화물차가 드나드는 공장 · 창고',sub:'층고가 높고 마당이 넓어 물류와 제조 모두 쓰기 좋아요.',price:'18억',priceLabel:'매매가',addr:'○○도 ○○시 ○○읍',
    facts:[['대지면적','1,650㎡'],['건물 연면적','990㎡'],['층고','8m'],['전력','300kW'],['진입도로','폭 10m'],['용도지역','일반공업지역'],['호이스트','5t 1대'],['준공','2012년']],
    feats:['25t 화물차가 돌아 나갈 수 있음','사무동과 기숙사가 따로 있음','나들목까지 차로 5분','업종 제한은 지자체에 확인이 필요함']}};
function opRsFromListing(l,addrMode){const t=/토지/.test(l.type||'')?'land':/공장|창고/.test(l.type||'')?'plant':/상가|사무실|건물/.test(l.type||'')?'shop':'apt';
  const rent=l.kind==='월세'||l.kind==='단기임대',price=rent?opRentTxt(opNum(l.price),opNum(l.rent)):(opNum(l.price)?eok(+l.price):'가격 협의');
  const fl=String(l.floor||'').split('/').map(s=>s.trim()).filter(Boolean),reg=opRegion(l.addr),ar=opNum(l.area)?(+l.area).toLocaleString('ko-KR',{maximumFractionDigits:2})+'㎡':'';
  return {type:t,kindLabel:[l.type,l.kind].filter(Boolean).join(' · ')||'매물',title:[reg.split(' ').slice(-1)[0],l.type,ar?(t==='land'?'':'전용 ')+ar:''].filter(Boolean).join(' ')||'매물 안내',sub:'',price,
    priceLabel:l.kind==='매매'?'매매가':l.kind==='전세'?'전세 보증금':'임대 조건',addr:addrMode==='full'?opStr(l.addr,60):reg,
    facts:[[t==='land'?'면적':'전용면적',ar],['층',fl.map(x=>x.replace(/층$/,'')+'층').join(' / ')],['방 · 욕실',l.rooms],['방향',l.dir],['준공',l.year?String(l.year).replace(/년$/,'')+'년':''],['관리비',l.fee?'월 '+l.fee+'만':''],[t==='land'?'넘겨받는 때':'입주',l.move],['현재',t==='land'?'':l.state]].filter(x=>x[1]).map(x=>[x[0],opStr(x[1],40)]),
    feats:String(l.feat||'').split('\n').map(s=>s.trim()).filter(Boolean)};}

const opRsMix=(a,b,t)=>opCss(opMix(opRgb(a),opRgb(b),t));
const opRsScratch=()=>opRsScratch.c||(opRsScratch.c=document.createElement('canvas').getContext('2d'));
/* 낱말 단위로 줄을 나눔(한 낱말이 폭보다 길면 글자 단위). 줄 수를 넘으면 말줄임표 */
function opLines(g,text,maxW,maxLines){const out=[];
  for(const para of String(text==null?'':text).split('\n')){let line='';
    for(const word of para.split(/(\s+)/)){if(!word)continue;
      if(g.measureText(line+word).width<=maxW){line+=word;continue;}
      if(line.trim()){out.push(line.trimEnd());line='';}
      if(/^\s+$/.test(word))continue;let w=word;
      while(w.length>1&&g.measureText(w).width>maxW){let i=w.length-1;while(i>1&&g.measureText(w.slice(0,i)).width>maxW)i--;out.push(w.slice(0,i));w=w.slice(i);}
      line=w;}
    out.push(line.trimEnd());}
  if(maxLines&&out.length>maxLines){const l=out.slice(0,maxLines);let last=l[maxLines-1];while(last.length>1&&g.measureText(last+'…').width>maxW)last=last.slice(0,-1);l[maxLines-1]=last.trimEnd()+'…';return l;}
  return out;}
function opT(g,t,x,y,o){g.font=cvFont(o.s,o.w||500);g.fillStyle=o.c;g.textAlign=o.al||'left';g.textBaseline='top';const lh=o.lh||Math.round(o.s*1.42),L=opLines(g,t,o.max||99999,o.lines||1);L.forEach((l,i)=>g.fillText(l,x,y+i*lh));g.textAlign='left';return y+L.length*lh;}
/* 한 줄 글자를 폭에 맞게 줄여 그림 */
function opFitT(g,t,x,y,o){let s=o.s;t=String(t==null?'':t);g.font=cvFont(s,o.w||500);while(s>o.min&&g.measureText(t).width>o.max){s-=0.5;g.font=cvFont(s,o.w||500);}return opT(g,t,x,y+(o.s-s)*0.55,Object.assign({},o,{s,lines:1,max:o.max+2}));}
/* 사진이 없을 때 넣는 그림(사진 자리 표시) */
function opRsPlace(g,D,st,x,y,w,h,idx){const c=st.c,base=c.acc===c.ink&&st.id!=='navy'?'#7d848f':c.acc;
  const a=opRsMix(base,'#ffffff',.87),b=opRsMix(base,'#ffffff',.74),d=opRsMix(base,'#ffffff',.56),e=opRsMix(base,'#ffffff',.94);
  g.fillStyle=a;g.fillRect(x,y,w,h);const gy=y+h*0.8;g.fillStyle=b;g.fillRect(x,gy,w,y+h-gy);
  const u=Math.min(w/150,h/90),cx=x+w/2,R=(dx,dy,rw,rh,col)=>{g.fillStyle=col;g.fillRect(cx+dx*u,gy-dy*u,rw*u,rh*u);};
  if(!idx&&u>0.5){
    if(D.type==='apt'){[[-46,56,26,d],[-14,72,28,opRsMix(base,'#ffffff',.46)],[20,48,24,d]].forEach(([dx,bh,bw,col])=>{R(dx,bh,bw,bh,col);
        for(let r=0;r<Math.floor((bh-8)/9);r++)for(let k=0;k<3;k++)R(dx+3+k*(bw-6)/3+1,bh-6-r*9,(bw-6)/3-2.5,4.5,e);});}
    else if(D.type==='shop'){R(-44,46,88,46,d);R(-44,52,88,7,opRsMix(base,'#ffffff',.46));for(let i=0;i<8;i++)R(-44+i*11,34,11,8,i%2?e:b);R(-38,24,44,18,e);R(14,24,18,24,a);R(-20,44,40,7,e);}
    else if(D.type==='land'){g.fillStyle=d;g.beginPath();g.moveTo(x,gy);g.quadraticCurveTo(x+w*0.25,gy-h*0.3,x+w*0.52,gy-h*0.08);g.quadraticCurveTo(x+w*0.78,gy-h*0.36,x+w,gy-h*0.1);g.lineTo(x+w,gy);g.closePath();g.fill();
      g.strokeStyle=opRsMix(base,'#ffffff',.3);g.lineWidth=Math.max(1.2,u*0.9);g.setLineDash([6*u/2+3,4*u/2+2]);g.beginPath();g.moveTo(cx-30*u,gy+3*u);g.lineTo(cx+22*u,gy+3*u);g.lineTo(cx+34*u,gy+14*u);g.lineTo(cx-40*u,gy+14*u);g.closePath();g.stroke();g.setLineDash([]);
      g.fillStyle=e;g.beginPath();g.arc(x+w*0.8,y+h*0.24,7*u,0,7);g.fill();}
    else{g.fillStyle=d;g.beginPath();g.moveTo(cx-46*u,gy);g.lineTo(cx-46*u,gy-30*u);for(let i=0;i<4;i++){g.lineTo(cx+(-46+i*18+18)*u,gy-42*u);g.lineTo(cx+(-46+i*18+18)*u,gy-30*u);}g.lineTo(cx+26*u,gy);g.closePath();g.fill();
      R(-34,20,22,20,e);R(-6,22,10,8,e);R(8,22,10,8,e);R(30,58,9,58,opRsMix(base,'#ffffff',.46));R(42,34,12,34,b);}
  }
  if(w>150&&h>90){const t=idx?'사진 '+(idx+1):'사진 자리',s=Math.max(11,Math.min(13,w/40));g.font=cvFont(s,600);const tw=g.measureText(t).width+16;g.fillStyle='rgba(255,255,255,.88)';cvRound(g,x+12,y+h-12-s-10,tw,s+10,4);g.fill();opT(g,t,x+20,y+h-12-s-5,{s,w:600,c:'#4a4a4a'});}}
function opRsPhoto(g,D,st,x,y,w,h,idx,r){if(w<=0||h<=0)return;g.save();cvRound(g,x,y,w,h,r==null?st.r:r);g.clip();const im=D.photos[idx||0];if(im)cvCover(g,im,x,y,w,h);else opRsPlace(g,D,st,x,y,w,h,idx||0);g.restore();}
function opRsPhotos(g,D,st,x,y,w,h,multi){if(h<=0)return;if(!multi){opRsPhoto(g,D,st,x,y,w,h,0);return;}
  const gap=8,sw=Math.round(w*0.3),mw=w-sw-gap,sh=(h-gap)/2;opRsPhoto(g,D,st,x,y,mw,h,0);opRsPhoto(g,D,st,x+mw+gap,y,sw,sh,1);opRsPhoto(g,D,st,x+mw+gap,y+sh+gap,sw,sh,2);}
function opRsHead(g,D,st,W,x0,m,k){const c=st.c,CW=W-x0-m,doc=st.sections?'매물 제안서':'매물 보고서';
  if(st.head==='band'){const bh=Math.round(68*k),ink=st.light?c.ink:c.on;g.fillStyle=st.light?opRsMix(c.acc,'#ffffff',.8):c.acc;g.fillRect(0,0,W,bh);
    opFitT(g,D.office.office||doc,x0,bh/2-10*k,{s:17*k,w:700,c:ink,max:CW*0.6,min:11});opT(g,(D.office.office?doc+' · ':'')+D.date,W-m,bh/2-8*k,{s:13*k,w:500,c:ink,al:'right'});return bh;}
  if(st.head==='none')return 0;
  opT(g,doc,x0,40*k,{s:13*k,w:740,c:c.lab});opT(g,D.date,W-m,40*k,{s:13*k,w:500,c:c.mute,al:'right'});g.fillStyle=c.line;g.fillRect(x0,Math.round(66*k),CW,1);return Math.round(67*k);}
function opRsTitle(g,D,st,x,y,w,k,on){const c=st.c,mute=on?'rgba(255,255,255,.88)':c.mute;
  g.font=cvFont(13.5*k,720);const lw=g.measureText(D.kindLabel).width;
  if(on){g.fillStyle=c.acc;cvRound(g,x,y-4*k,lw+18*k,24*k,3);g.fill();opT(g,D.kindLabel,x+9*k,y+1*k,{s:13.5*k,w:720,c:c.on});}else opT(g,D.kindLabel,x,y,{s:13.5*k,w:720,c:c.lab});
  if(D.isSample){const tx=x+lw+(on?28:10)*k;g.font=cvFont(11.5*k,600);const tw=g.measureText('예시').width+12*k;g.strokeStyle=mute;g.lineWidth=1;cvRound(g,tx,y-2*k,tw,19*k,3);g.stroke();opT(g,'예시',tx+6*k,y+1.5*k,{s:11.5*k,w:600,c:mute});}
  y+=27*k;y=opT(g,D.title,x,y,{s:st.ts*k,w:760,c:on||c.ink,max:w,lh:Math.round(st.ts*k*1.28),lines:2});
  if(D.sub){y+=6*k;y=opT(g,D.sub,x,y,{s:16*k,w:450,c:mute,max:w,lh:Math.round(24*k),lines:2});}
  return y;}
function opRsPrice(g,D,st,x,y,w,k){const c=st.c,p=st.price,lab=D.priceLabel||'가격',ad=(col,ay)=>{if(D.addr){g.font=cvFont(14*k,500);opFitT(g,D.addr,x+w-(p==='box'||p==='card'?22*k:0),ay,{s:14*k,w:500,c:col,al:'right',max:w*0.33,min:9});}};
  if(p==='box'||p==='card'){const h=88*k,box=p==='box';g.fillStyle=box?c.acc:(st.id==='sky'?'#ffffff':c.soft);cvRound(g,x,y,w,h,st.r);g.fill();if(!box){g.strokeStyle=c.line;g.lineWidth=1;g.stroke();}
    opT(g,lab,x+22*k,y+16*k,{s:12.5*k,w:600,c:box?'rgba(255,255,255,.84)':c.mute});opFitT(g,D.price,x+22*k,y+36*k,{s:32*k,w:780,c:box?c.on:c.acc,max:w*0.6-22*k,min:16*k});ad(box?'rgba(255,255,255,.92)':c.mute,y+h/2-9*k);return y+h;}
  if(p==='inline'){opT(g,lab,x,y,{s:12.5*k,w:600,c:c.mute});opFitT(g,D.price,x,y+19*k,{s:42*k,w:780,c:c.ink,max:w*0.64,min:18*k});ad(c.mute,y+44*k);g.fillStyle=c.line;g.fillRect(x,Math.round(y+84*k),w,1);return y+85*k;}
  opT(g,lab,x,y,{s:12.5*k,w:600,c:c.mute});opFitT(g,D.price,x,y+18*k,{s:38*k,w:780,c:st.id==='onepage'?c.ink:c.acc,max:w*0.64,min:17*k});g.fillStyle=c.hi;g.fillRect(x,y+71*k,56*k,5*k);ad(c.mute,y+40*k);return y+78*k;}
function opRsRows(g,F,st,x,y,w,k,rh,strong){const c=st.c,gap=28*k,cw=(w-gap)/2,rows=Math.ceil(F.length/2);if(!rows)return y;
  if(strong){g.fillStyle=c.ink;g.fillRect(x,y,w,1.5);}
  F.forEach((r,i)=>{const cx=x+(i%2)*(cw+gap),cy=y+Math.floor(i/2)*rh;g.font=cvFont(13.5*k,550);const lw=Math.min(cw*0.56,Math.max(70*k,g.measureText(r[0]).width+14*k));
    opFitT(g,r[0],cx,cy+rh/2-9*k,{s:13.5*k,w:550,c:c.mute,max:lw-6*k,min:9.5*k});opFitT(g,r[1],cx+cw,cy+rh/2-10*k,{s:15*k,w:650,c:c.ink,max:cw-lw-4*k,min:9.5*k,al:'right'});
    g.fillStyle=c.line;g.fillRect(cx,Math.round(cy+rh)-1,cw,1);});
  return y+rows*rh;}
function opRsFacts(g,D,st,x,y,w,k){const c=st.c,F=D.facts.slice(0,8),n=F.length,f=st.facts;if(!n)return y;
  if(f==='tiles'){const cols=4,gap=10*k,tw=(w-gap*(cols-1))/cols,th=72*k,rows=Math.ceil(n/cols);
    F.forEach((r,i)=>{const tx=x+(i%cols)*(tw+gap),ty=y+Math.floor(i/cols)*(th+gap);g.fillStyle=st.id==='sky'?'#ffffff':c.soft;cvRound(g,tx,ty,tw,th,Math.min(st.r,10));g.fill();if(st.id==='sky'){g.strokeStyle=c.line;g.lineWidth=1;g.stroke();}
      opFitT(g,r[0],tx+13*k,ty+13*k,{s:12*k,w:550,c:c.mute,max:tw-24*k,min:8.5*k});opFitT(g,r[1],tx+13*k,ty+35*k,{s:16.5*k,w:700,c:c.ink,max:tw-24*k,min:9.5*k});});
    return y+rows*(th+gap)-gap;}
  if(f==='key'){const top=F.slice(0,3),cw=w/3,h=82*k;g.fillStyle=c.ink;g.fillRect(x,y,w,2);g.fillStyle=c.line;g.fillRect(x,Math.round(y+h),w,1);
    top.forEach((r,i)=>{const tx=x+i*cw+(i?18*k:0);if(i){g.fillStyle=c.line;g.fillRect(Math.round(x+i*cw),y+16*k,1,h-30*k);}
      opFitT(g,r[1],tx,y+17*k,{s:24*k,w:780,c:c.ink,max:cw-26*k,min:12*k});opFitT(g,r[0],tx,y+53*k,{s:12.5*k,w:550,c:c.mute,max:cw-26*k,min:9});});
    return opRsRows(g,F.slice(3),st,x,y+h+6*k,w,k,34*k,false);}
  return opRsRows(g,F,st,x,y,w,k,(f==='list'?44:40)*k,f==='table');}
function opRsFeats(g,D,st,x,y,w,k,max,title){const c=st.c,L=D.feats.slice(0,max),f=st.feats;if(!L.length)return y;
  opT(g,title||'특징',x,y,{s:14.5*k,w:740,c:st.sections?c.lab:c.ink});y+=28*k;
  if(f==='chip'){let cx=x,cy=y;const h=34*k;L.forEach(t=>{g.font=cvFont(14*k,600);const tw=Math.min(w,g.measureText(t).width+26*k);if(cx+tw>x+w+0.5){cx=x;cy+=h+8*k;}
      g.fillStyle=st.id==='sky'?'#ffffff':c.soft;cvRound(g,cx,cy,tw,h,h/2);g.fill();g.strokeStyle=c.line;g.lineWidth=1;g.stroke();opFitT(g,t,cx+13*k,cy+h/2-9.5*k,{s:14*k,w:600,c:c.ink,max:tw-25*k,min:9});cx+=tw+8*k;});return cy+h;}
  L.forEach((t,i)=>{const ind=(f==='num'?34:18)*k;
    if(f==='num')opT(g,String(i+1).padStart(2,'0'),x,y,{s:15*k,w:780,c:c.lab});else if(f==='dash'){g.fillStyle=c.mute;g.fillRect(x,y+10.5*k,9*k,1.5);}else{g.fillStyle=c.hi;g.fillRect(x,y+7.5*k,6*k,6*k);}
    y=opT(g,t,x+ind,y,{s:15.5*k,w:500,c:c.ink,max:w-ind,lh:Math.round(23*k),lines:2})+6*k;});
  return y-6*k;}
function opRsChecks(g,st,x,y,w,k){const c=st.c;opT(g,'계약 전에 확인할 것',x,y,{s:14.5*k,w:740,c:c.ink});y+=28*k;
  ['등기사항증명서 · 건축물대장 · 토지이용계획 확인','선순위 권리 · 세금 체납 · 밀린 관리비 확인','하자 · 수리 범위와 잔금 · 입주 날짜 협의'].forEach(t=>{g.strokeStyle=c.mute;g.lineWidth=1.2;g.strokeRect(x+0.6,y+4*k,11*k,11*k);y=opFitT(g,t,x+20*k,y,{s:14*k,w:500,c:c.mute,max:w-20*k,min:9,lh:Math.round(22*k)})+4*k;});return y-4*k;}
function opRsFoot(g,D,st,x0,xr,H,fh,k,compact){const c=st.c,o=D.office,y=H-fh,w=xr-x0,ty=y+(compact?13:16)*k;g.fillStyle=c.line;g.fillRect(x0,y,w,1);
  const l2=[o.name,o.phone,compact?o.addr:''].filter(Boolean).join(' · ')||(D.isSample?'대표 ○○○ · 02-000-0000':'');
  opFitT(g,o.office||(D.isSample?'○○공인중개사사무소':''),x0,ty,{s:15*k,w:720,c:c.ink,max:w*0.55,min:10});opFitT(g,l2,x0,ty+23*k,{s:13*k,w:500,c:c.mute,max:w*0.58,min:9});
  if(!compact&&o.addr)opFitT(g,o.addr,x0,ty+43*k,{s:12*k,w:450,c:c.mute,max:w*0.58,min:9});
  opT(g,'실제 조건은 계약 전에 공적 장부로 확인해 주세요.',xr,ty+2*k,{s:11.5*k,w:450,c:c.mute,al:'right'});
  if(D.isSample)opT(g,'예시 자료예요 · 실제 매물이 아니에요',xr,ty+22*k,{s:11.5*k,w:650,c:c.mute,al:'right'});}
function opRsPortrait(g,W,H,D,st){const c=st.c,m=st.m;let x0=m;g.fillStyle=c.bg;g.fillRect(0,0,W,H);
  if(st.head==='strip'){g.fillStyle=c.acc;g.fillRect(0,0,20,H);x0=m+8;}
  const CW=W-x0-m,fh=88,limit=H-fh-24,multi=!!st.multi||D.photos.length>=3;
  const sec=(g2,t,y)=>{if(!st.sections)return y;opT(g2,t,x0,y,{s:13.5,w:760,c:c.lab});return y+26;};
  const flow=(g2,ph,fm,real)=>{let y=opRsHead(g2,D,st,W,x0,m,1);
    if(st.hero==='overlay'){const sh=176;if(real){opRsPhoto(g2,D,st,0,0,W,ph,0,0);g2.fillStyle='rgba(16,16,16,.62)';g2.fillRect(0,ph-sh,W,sh);opRsTitle(g2,Object.assign({},D,{sub:''}),st,x0,ph-sh+26,CW,1,'#ffffff');}
      y=ph+26;if(D.sub)y=opT(g2,D.sub,x0,y,{s:16.5,w:450,c:c.mute,max:CW,lh:25,lines:2})+20;}
    else if(st.hero==='split'){y+=26;const pw=Math.round(CW*0.47);if(real)opRsPhoto(g2,D,st,x0,y,pw,ph,0);const ty=opRsTitle(g2,D,st,x0+pw+26,y+4,CW-pw-26,1);y=Math.max(y+ph,ty)+28;}
    else if(st.hero==='above'){y+=24;if(real)opRsPhotos(g2,D,st,x0,y,CW,ph,multi);y+=ph+28;y=sec(g2,'1. 매물 개요',y);y=opRsTitle(g2,D,st,x0,y,CW,1)+24;}
    else{y+=26;y=sec(g2,'1. 매물 개요',y);y=opRsTitle(g2,D,st,x0,y,CW,1)+20;if(real)opRsPhotos(g2,D,st,x0,y,CW,ph,multi);y+=ph+26;}
    y=sec(g2,'2. 가격과 조건',y);y=opRsPrice(g2,D,st,x0,y,CW,1)+22;y=opRsFacts(g2,D,st,x0,y,CW,1)+26;
    y=opRsFeats(g2,D,st,x0,y,CW,1,fm,st.sections?'3. 추천 이유':'특징');if(st.checks){y+=22;y=opRsChecks(g2,st,x0,y,CW,1);}return y;};
  const S0=opRsScratch(),ph0=st.hero==='split'?290:0,mn=st.hero==='overlay'?380:st.hero==='split'?240:220,mx=st.hero==='overlay'?620:st.hero==='split'?440:480;let fm=5,ph=mn;
  for(;fm>=1;fm--){ph=Math.min(mx,ph0+limit-flow(S0,ph0,fm,false));if(ph>=mn)break;ph=mn;}
  flow(g,Math.round(ph),Math.max(1,fm),true);opRsFoot(g,D,st,x0,W-m,H,fh,1,false);}
function opRsWide(g,W,H,D,st){const c=st.c,m=44,fh=62;let x0=m;g.fillStyle=c.bg;g.fillRect(0,0,W,H);
  if(st.head==='strip'){g.fillStyle=c.acc;g.fillRect(0,0,16,H);x0=m+6;}
  const top=opRsHead(g,D,st,W,x0,m,0.88),ov=st.hero==='overlay',bt=top+(ov?0:22),bh=H-fh-bt-(ov?0:20),LW=ov?Math.round(W*0.52):Math.round((W-x0-m)*0.5),lx=ov?0:x0;
  if(ov){const sh=170;opRsPhoto(g,D,st,0,0,LW,H-fh,0,0);g.fillStyle='rgba(16,16,16,.62)';g.fillRect(0,H-fh-sh,LW,sh);opRsTitle(g,Object.assign({},D,{sub:''}),st,m,H-fh-sh+26,LW-m*2,0.92,'#ffffff');}
  else opRsPhotos(g,D,st,lx,bt,LW,bh,!!st.multi||D.photos.length>=3);
  const rx=lx+LW+(ov?40:34),rw=W-m-rx;
  const flow=(g2,fm,k)=>{let y=ov?m:bt;if(ov){if(D.sub)y=opT(g2,D.sub,rx,y,{s:16*k,w:450,c:c.mute,max:rw,lh:Math.round(24*k),lines:2})+18*k;}else y=opRsTitle(g2,D,st,rx,y,rw,k)+18*k;
    y=opRsPrice(g2,D,st,rx,y,rw,k)+18*k;y=opRsFacts(g2,D,st,rx,y,rw,k)+20*k;return fm?opRsFeats(g2,D,st,rx,y,rw,k,fm,st.sections?'추천 이유':'특징'):y-20*k;};
  /* 글자 칸이 차도록 배율을 고르고, 그래도 넘치면 특징 줄 수를 줄임 */
  const lim=H-fh-16,S0=opRsScratch();let k=0.94,fm=4;for(const t of [1.18,1.12,1.06,1,0.94]){k=t;if(flow(S0,4,t)<=lim)break;}
  for(;fm>=1;fm--)if(flow(S0,fm,k)<=lim)break;
  flow(g,Math.max(0,fm),k);opRsFoot(g,D,st,x0,W-m,H,fh,0.94,true);}
function opRsDraw(cv,D,st,size,scale){const [W,H]=opRsSizes[size];cv.width=Math.round(W*scale);cv.height=Math.round(H*scale);const g=cv.getContext('2d');g.setTransform(scale,0,0,scale,0,0);
  (size==='a4'?opRsPortrait:opRsWide)(g,W,H,D,st);}
const opRsIntro=D=>[(D.isSample?'(예시) ':'')+'['+D.kindLabel+']'+(D.addr?' '+D.addr:''),D.title,D.sub,(D.priceLabel||'가격')+': '+D.price,...D.facts.map(r=>r[0]+': '+r[1]),D.feats.length?'특징\n'+D.feats.map(f=>'· '+f).join('\n'):'',[D.office.office,D.office.name,D.office.phone].filter(Boolean).join(' ')].filter(Boolean).join('\n');

function toolReportStyles({side,main,handoff}){
  const S=Object.assign({src:'sample',type:'apt',style:'navy',size:'a4',lid:'',addrMode:'dong',edits:{}},store.get('report-styles.s',{}));
  if(!opRsStyles.some(s=>s.id===S.style))S.style='navy';if(!opRsSizes[S.size])S.size='a4';if(!opRsSample[S.type])S.type='apt';if(!S.edits||typeof S.edits!=='object')S.edits={};
  if(handoff&&handoff.id&&myListings().some(l=>l.id===handoff.id)){S.src='mine';S.lid=handoff.id;}
  let photos=[],raf=0,gone=false;
  const save=()=>{const ks=Object.keys(S.edits);if(ks.length>12)ks.slice(0,ks.length-12).forEach(k=>delete S.edits[k]);store.set('report-styles.s',S);};
  const key=()=>S.src==='mine'&&myListings().some(l=>l.id===S.lid)?'l:'+S.lid:'s:'+S.type;
  function base(){if(S.src==='mine'){const l=myListings().find(x=>x.id===S.lid);if(l)return opRsFromListing(l,S.addrMode);}return Object.assign({type:S.type,isSample:true},opRsSample[S.type]);}
  function data(){const b=base(),e=S.edits[key()]||{},pick=(k)=>e[k]!=null?e[k]:b[k];
    return Object.assign({},b,{title:pick('title')||b.title,sub:pick('sub'),price:pick('price')||b.price,feats:e.feats!=null?String(e.feats).split('\n').map(s=>s.trim()).filter(Boolean):b.feats,photos,office:office(),date:ymd(today()).replace(/-/g,'.'),isSample:!!b.isSample});}
  const style=()=>opRsStyles.find(s=>s.id===S.style);
  /* 결과 */
  const big=$('canvas',{class:'op-big',role:'img'}),gal=$('div',{class:'op-gal',role:'group','aria-label':'스타일 8가지'}),th={},sub=$('div',{class:'sub'});
  opRsStyles.forEach(st=>{const cv=$('canvas',{'aria-hidden':'true'});const b=$('button',{type:'button',class:'op-thb','aria-pressed':String(S.style===st.id),onclick(){S.style=st.id;save();mark();drawBig();}},$('span',{class:'op-thc'},cv),$('b',{text:st.name}),$('span',{class:'t1 muted',text:st.desc}));th[st.id]={cv,b};gal.append(b);});
  const mark=()=>{for(const id in th)th[id].b.setAttribute('aria-pressed',String(id===S.style));};
  function drawBig(){if(gone)return;const D=data(),st=style();opRsDraw(big,D,st,S.size,2);big.setAttribute('aria-label','매물 보고서 미리 보기. 스타일 '+st.name+', '+opRsSizes[S.size][2]+'. '+D.kindLabel+', '+D.title+', '+D.price+(D.isSample?'. 예시 자료':''));
    big.classList.toggle('wide',S.size==='wide');sub.textContent=st.name+' · '+opRsSizes[S.size][2]+' · '+big.width+' × '+big.height+'px'+(D.isSample?' · 예시 자료':'');}
  function drawAll(){if(gone)return;const D=data(),sc=S.size==='a4'?0.44:0.3;gal.className='op-gal'+(S.size==='wide'?' wide':'');opRsStyles.forEach(st=>opRsDraw(th[st.id].cv,D,st,S.size,sc));drawBig();}
  const redraw=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(drawAll);};
  /* 조건 */
  const srcBox=$('div',{class:'stack',style:'gap:10px'}),txtBox=$('div',{class:'stack',style:'gap:10px'}),phStat=$('div',{class:'op-row',style:'justify-content:space-between'});
  const setEdit=(k,v)=>{const kk=key();S.edits[kk]=Object.assign({},S.edits[kk],{[k]:v});save();redraw();};
  function drawTxt(){const D=data();
    txtBox.replaceChildren(field('제목',inputEl('op-rs-t','예: 채광 좋은 남향 84㎡',D.title,'text',{maxlength:60,oninput(e){setEdit('title',e.target.value);}}),'op-rs-t'),
      field('한 줄 소개',inputEl('op-rs-s','예: 지하철역까지 걸어서 6분이에요',D.sub,'text',{maxlength:90,oninput(e){setEdit('sub',e.target.value);}}),'op-rs-s'),
      field('가격 표기',inputEl('op-rs-p','예: 9억 8,000만',D.price,'text',{maxlength:40,oninput(e){setEdit('price',e.target.value);}}),'op-rs-p'),
      field('특징 · 줄마다 하나',$('textarea',{class:'inp',id:'op-rs-f',style:'min-height:104px',maxlength:400,oninput(e){setEdit('feats',e.target.value);}},D.feats.join('\n')),'op-rs-f'),
      $('p',{class:'t1 muted',style:'margin-top:-4px',text:'보고서에는 위에서부터 A4는 5줄, 16:9는 4줄까지 들어가요. 자리가 모자라면 더 줄어요.'}),
      $('div',{class:'chips'},$('button',{type:'button',class:'btn',text:'처음 문구로',onclick(){delete S.edits[key()];save();drawTxt();redraw();}})));}
  function drawSrc(){const L=myListings();
    if(S.src==='sample'){srcBox.replaceChildren(field('유형',chips('유형',opRsTypes,S.type,v=>{S.type=v;save();drawTxt();redraw();}).el),$('p',{class:'hint',text:'예시 자료는 실제 매물이 아니에요. 보고서 안에도 「예시」라고 작게 표시돼요.'}));return;}
    const pick=$('select',{class:'inp',id:'op-rs-l'},[$('option',{value:'',text:L.length?'매물을 골라 주세요':'저장한 매물이 없어요'}),...L.map(l=>$('option',{value:l.id,text:listingLabel(l),selected:l.id===S.lid}))]);
    pick.onchange=()=>{S.lid=pick.value;save();drawSrc();drawTxt();redraw();};const has=L.some(l=>l.id===S.lid);
    srcBox.replaceChildren(field('매물관리에서 고르기',pick,'op-rs-l'),has?field('주소 표시',chips('주소 표시',[['dong','동까지만'],['full','지번까지']],S.addrMode,v=>{S.addrMode=v;save();redraw();}).el):null,
      has?null:$('p',{class:'hint warn',text:L.length?'매물을 고르기 전에는 예시 자료로 보여 드려요.':'저장한 매물이 없어 예시 자료로 보여 드려요.'}),L.length?null:$('div',{class:'chips'},$('a',{class:'btn',href:'#listings'},'매물관리에서 매물 적기')),
      $('p',{class:'hint',text:'의뢰인 이름 · 연락처 · 동 · 호 · 하자 메모는 보고서에 넣지 않아요.'}));}
  function drawPh(){phStat.replaceChildren($('span',{class:'t1 muted',text:photos.length?'사진 '+photos.length+'장을 넣었어요':'사진이 없으면 사진 자리 그림이 들어가요'}),photos.length?$('button',{type:'button',class:'btn',text:'사진 빼기',onclick(){photos=[];drawPh();redraw();}}):null);}
  async function addPhotos(files){let bad=0;for(const f of files){if(photos.length>=3)break;if(!/^image\//.test(f.type||'')){bad++;continue;}
      try{const im=await fileImage(f),s=Math.min(1,1800/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);photos.push(c);}catch(e){bad++;}}
    if(bad)toast('읽지 못한 파일이 '+bad+'개 있어요. 사진 파일만 넣어 주세요');if(gone)return;drawPh();redraw();}
  side.append($('div',{class:'stack'},field('자료',chips('자료',[['sample','예시'],['mine','내 매물']],S.src,v=>{S.src=v;save();drawSrc();drawTxt();redraw();}).el),srcBox,
    field('용지',chips('용지',[['a4','A4 세로'],['wide','16:9 가로']],S.size,v=>{S.size=v;save();redraw();}).el),
    $('div',{class:'field'},$('span',{class:'lab',text:'사진 · 3장까지'}),dropZone('사진 올리기 · 누르거나 끌어다 놓기','image/*',addPhotos,true),phStat),
    $('div',{class:'field'},$('span',{class:'lab',text:'문구 고치기'}),txtBox),
    officeBox(()=>{redraw();drawOf();},false,'op-rs-of'),
    $('p',{class:'hint',text:'사진과 문구는 이 브라우저 안에서만 쓰여요. 사무소 이름 · 연락처는 보고서 아래에 들어가요.'})));
  const ofHint=$('div'),drawOf=()=>{const o=office()||{};ofHint.replaceChildren(o.office||o.name||o.phone?null:$('p',{class:'hint',style:'margin-top:12px',text:'사무소 이름과 연락처가 비어 있어요. 「내 사무소 정보」 칸을 적으면 보고서 아래에 들어가요.'}));};
  main.append(panel('스타일 고르기','같은 자료를 8가지 모양으로 보여 드려요 · 눌러서 고르세요',gal),
    $('section',{class:'card panel'},$('div',{class:'phead'},$('div',null,$('h2',{text:'미리 보기'}),sub),$('div',{class:'chips'},
        fileBtn('PNG 저장',async()=>{await fontsReady();drawBig();return {name:'매물보고서-'+style().name.replace(/\s+/g,'')+'-'+(S.size==='a4'?'A4':'16x9')+'.png',data:await canvasBlob(big)};},{primary:true,onNo:f=>showImage(f.data,'매물 보고서')}),
        $('button',{type:'button',class:'btn',onclick:()=>copyText(opRsIntro(data()),'소개 글을 복사했어요')},icon('copy',15),'소개 글 복사'))),
      $('div',{class:'kx-sheet'},big),
      ofHint,
      $('p',{class:'hint',style:'margin-top:8px',text:'보고서 색은 스타일마다 정해져 있어 화면 밝기와 상관없이 같아요. 다른 사람이 찍은 사진은 써도 되는지 먼저 확인해 주세요.'})));
  drawSrc();drawTxt();drawPh();drawOf();drawAll();fontsReady().then(()=>{if(!gone)drawAll();});
  opOnLeave(main,()=>{gone=true;cancelAnimationFrame(raf);photos=[];});
}
defTool({id:'report-styles',name:'매물보고서 스타일 샘플',icon:'doc',desc:'같은 매물을 8가지 보고서 모양으로 견줘 보고, A4나 16:9 그림(PNG)으로 저장합니다.',src:'내 매물관리 + 직접 올린 사진',kw:'매물보고서 스타일 샘플 템플릿 디자인 제안서 1장 요약 A4 PNG 사진 보고서 꾸미기',render:toolReportStyles});
