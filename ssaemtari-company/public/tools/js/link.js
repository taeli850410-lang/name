/* ==========================================================================
   자료 연결 — 사이트에 키가 없어도 실제 자료로 쓰게 하는 세 갈래 (셈은 js/link-core.js)
   ① 실거래 파일: 국토교통부 실거래가 공개시스템에서 받은 CSV · 엑셀을 넣는다 → 이 브라우저(IndexedDB)
   ② 장부 적어 두기: 건축물대장 · 토지이용계획을 보고 적는다 → 이 브라우저(retools.book)
   ③ 내 키: 공공데이터포털 · 브이월드 · Claude 키를 이 브라우저에만 두고, 조회할 때 이 사이트의 서버로만 보낸다(retools.keys)
   callSrv(index.html)는 서버가 답하지 못하면 LINK.answer() 에 묻는다. 여기 자료는 모두 쓰는 사람의 것이고 밖으로 나가지 않는다.
   ========================================================================== */
const LINK=(()=>{
const NEED={get_recent_deals_by_code:'deals',get_recent_deals:'deals',analyze_building:'building',analyze_building_by_code:'building',analyze_address:'parcel',get_land_use:'parcel',search_place:'place',geocode_address:'place'};
const RT_URL='https://rt.molit.go.kr/',T=['아파트','연립다세대','단독다가구','오피스텔','토지'];
const guName=code=>{for(const s in REG){const g=REG[s].find(x=>x[1]===code);if(g)return s+' '+g[0];}return code;};
const dot=s=>String(s||'').replace(/-/g,'.');

/* ---------- 실거래 파일 저장소 ---------- */
let files=[],dbOk=true;
const idb=()=>new Promise((ok,no)=>{let r;try{r=indexedDB.open('retools',1);}catch(e){return no(e);}r.onupgradeneeded=()=>r.result.createObjectStore('deals',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('blocked'));});
async function tx(mode,fn){const db=await idb();try{return await new Promise((ok,no)=>{const t=db.transaction('deals',mode),q=fn(t.objectStore('deals'));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error);});}finally{db.close();}}
const ready=tx('readonly',s=>s.getAll()).then(a=>{files=(a||[]).sort((x,y)=>x.added<y.added?1:-1);if(files.length)connIdle();}).catch(()=>{dbOk=false;});
async function addFile(f){files=[f,...files.filter(x=>x.id!==f.id)];if(dbOk)await tx('readwrite',s=>s.put(f)).catch(()=>{dbOk=false;});memo.clear();connIdle();}
async function dropFile(id){files=files.filter(x=>x.id!==id);if(dbOk)await tx('readwrite',s=>s.delete(id)).catch(()=>{});memo.clear();connIdle();}

/* ---------- 표 파일 읽기(엑셀 · CSV) ---------- */
async function readTable(file){const buf=await file.arrayBuffer();
  if(LC.isOldXls(buf))throw {code:'xls',message:'예전 엑셀(.xls) 파일은 읽지 못해요. 엑셀에서 「다른 이름으로 저장 → .xlsx 또는 CSV」로 바꿔 넣어 주세요.'};
  if(LC.isZip(buf)){let s;try{s=await LC.readXlsx(buf);}catch(e){throw {code:'xlsx',message:e&&e.message==='too_big'?'파일이 너무 커요. 기간을 나눠 받아 주세요.':'엑셀 파일을 읽지 못했어요. 암호가 걸려 있지 않은지 확인하거나 CSV 로 저장해 넣어 주세요.'};}
    const best=s.sort((a,b)=>b.rows.length-a.rows.length)[0];return best?best.rows:[];}
  let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){text=new TextDecoder('euc-kr').decode(buf);}
  text=text.replace(/^\ufeff/,'');
  if(/^\s*<(html|table|!doctype)/i.test(text)){const d=new DOMParser().parseFromString(text,'text/html');return [...d.querySelectorAll('tr')].map(r=>[...r.children].map(c=>c.textContent.trim())).filter(r=>r.length);}
  return parseTable(text);}

/* ---------- 창 ---------- */
function dialog(title,body,onClose){const back=document.activeElement;
  const bg=$('div',{class:'kx-bg',role:'dialog','aria-modal':'true','aria-label':title},$('div',{class:'kx-box card lk-box'},$('div',{class:'phead',style:'align-items:center;margin:0'},$('h2',{text:title}),$('button',{type:'button',class:'btn',text:'닫기',onclick(){close();}})),body));
  const key=e=>{if(document.querySelector('.kx-bg:last-of-type')!==bg)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
    else if(e.key==='Tab'){const f=[...bg.querySelectorAll('button,a[href],input:not([hidden]),select,textarea,summary,[tabindex="0"]')].filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}};
  let shut=false;function close(done){if(shut)return;shut=true;bg.remove();document.removeEventListener('keydown',key,true);window.removeEventListener('hashchange',away);if(back&&back.isConnected&&back.focus)back.focus();if(onClose)onClose(!!done);}
  const away=()=>close();window.addEventListener('hashchange',away);document.addEventListener('keydown',key,true);document.body.append(bg);const f=bg.querySelector('.kx-box input:not([hidden]),.kx-box select,.kx-box textarea,.kx-drop')||bg.querySelector('button');if(f)f.focus();
  return {close,bg};}
const out=(href,text)=>$('a',{class:'btn',href,target:'_blank',rel:'noopener noreferrer',text:text+' ↗'});
const steps=list=>$('ol',{class:'lk-steps'},list.map(x=>$('li',null,...[].concat(x))));

/* ---------- ① 실거래 파일 ---------- */
function filePanel(want,onAdd){const log=$('div',{class:'lk-log','aria-live':'polite'}),kinds=want&&want.types?want.types:null;
  const line=(ok,...x)=>log.prepend($('div',{class:'lk-line'},$('span',{class:'tag '+(ok?'ok':'bad'),text:ok?'넣음':'! 못 넣음'}),$('span',null,...x)));
  async function take(file,hint){let rows;try{rows=await readTable(file);}catch(e){line(false,file.name+' — '+((e&&e.message)||'파일을 읽지 못했어요.'));return 0;}
    const r=LC.parseRtms(REG,rows,file.name,hint);
    if(!r.ok){if(r.why==='type'){const pick=$('div',{class:'chips'},T.slice(0,4).map(t=>$('button',{type:'button',class:'chip',text:t,async onclick(){box.remove();if(await take(file,{type:t}))onAdd();}}))),box=$('div',{class:'lk-line'},$('span',{class:'tag warn',text:'고르기'}),$('span',null,file.name+' — 어떤 종류의 파일인가요?',pick));log.prepend(box);return 0;}
      line(false,file.name+' — '+(r.why==='price'?'거래금액이나 보증금 열이 없어요.':'「시군구 · 계약년월」 열을 찾지 못했어요. 실거래가 공개시스템에서 받은 파일인지 확인해 주세요.'));return 0;}
    if(!r.deals.length){line(false,file.name+' — 읽을 수 있는 거래가 없어요.'+(r.noRegion?' 시군구를 알 수 없는 줄이 '+cnt(r.noRegion)+'줄이에요.':''));return 0;}
    const id=[r.type,r.trade,r.from,r.to,Object.keys(r.codes).sort().join(','),r.deals.length].join('|');
    await addFile({id,name:file.name,added:new Date().toISOString(),type:r.type,trade:r.trade,from:r.from,to:r.to,codes:r.codes,deals:r.deals});
    const cs=Object.keys(r.codes);line(true,$('b',{text:(cs.length===1?guName(cs[0]):guName(cs[0])+' 외 '+(cs.length-1)+'곳')+' · '+r.type+' '+r.trade}),' '+cnt(r.deals.length)+'건 · '+dot(r.from)+' ~ '+dot(r.to)+(r.noRegion?' · 시군구를 알 수 없어 뺀 줄 '+cnt(r.noRegion):''));return 1;}
  async function takeAll(list){let n=0;for(const f of list){if(f.size>60*1024*1024){line(false,f.name+' — 60MB를 넘어요. 기간을 나눠 받아 주세요.');continue;}n+=await take(f);}if(n)onAdd();}
  return $('div',{class:'stack'},
    want&&want.text?$('p',{class:'hint warn',text:want.text}):null,
    steps([['국토교통부 ',$('b',{text:'실거래가 공개시스템'}),'을 열고 「조건별 자료제공」으로 가요.'],
      ['계약일자 · 실거래 구분'+(kinds?'('+kinds.join(', ')+')':'(아파트 매매 등)')+' · 시군구'+(want&&want.region?'('+want.region+')':'')+'를 고르고 CSV 또는 엑셀로 내려받아요.'],'받은 파일을 아래에 그대로 넣어요. 여러 개를 한꺼번에 넣어도 되고, 기간이 겹쳐도 두 번 세지 않아요.']),
    $('div',{class:'chips'},out(RT_URL,'실거래가 공개시스템 열기')),
    dropZone('받은 파일을 여기에 놓거나 눌러서 고르기 (CSV · XLSX)','.csv,.xlsx,.xls,.txt,.tsv',takeAll,true,'folder'),log,
    dbOk?null:$('p',{class:'hint warn',text:'이 브라우저에서는 파일을 저장해 둘 수 없어요(사생활 보호 창 등). 이 창을 닫으면 다시 넣어야 해요.'}));}
function openFiles(want,done){let n=0;const go=$('button',{type:'button',class:'btn btn-primary',text:'이 자료로 보기',disabled:true,onclick(){d.close(true);}});
  const d=dialog('실거래 파일 넣기',$('div',{class:'stack'},filePanel(want,()=>{n++;go.disabled=false;go.focus();}),$('div',{class:'chips',style:'justify-content:flex-end'},go)),ok=>{if((ok||n)&&done)done();});return d;}

/* ---------- ② 장부 적어 두기 ---------- */
const book=()=>store.get('book',[]),setBook=v=>{store.set('book',v);memo.clear();connIdle();};
const bookOf=addr=>{const k=LC.parcelOf(REG,addr).key;return book().find(x=>x.key===k)||null;};
const ZN=Object.keys(ZONE).concat(['보전관리지역','생산관리지역','계획관리지역','농림지역','자연환경보전지역']);
const B_SPEC=[['name','건물 이름','예: 금와주택'],['purpose','주용도','예: 다세대주택'],['structure','구조','예: 철근콘크리트구조'],['plat','대지면적 (㎡)','','n'],['tot','연면적 (㎡)','','n'],['households','세대수','','n'],['families','가구수','','n'],['up','지상 층수','','n'],['under','지하 층수','','n'],['approved','사용승인일','예: 2016.08.05'],['priceYear','공시가격 연도','예: '+THIS_YEAR,'n']];
const P_SPEC=[['district','용도지구 · 구역','예: 고도지구 · 없으면 「없음」'],['redev','정비구역','예: 재개발구역 · 없으면 「없음」'],['dev','도시개발 · 택지','없으면 「없음」'],['etc','그 밖의 규제','예: 가축사육제한구역, 과밀억제권역']];
const AI_BOOK='아래는 한국의 건축물대장 또는 토지이용계획확인서다. 적힌 값만 읽어 JSON 하나로만 답한다. 없거나 읽을 수 없는 값은 빈 문자열로 둔다. 지어내지 않는다.\n{"addr":"지번 주소(시 · 구 · 동 · 번지)","b":{"name":"건물명","kind":"집합건물 또는 일반건축물","purpose":"주용도","structure":"주구조","plat":"대지면적 숫자","tot":"연면적 숫자","households":"세대수","families":"가구수","up":"지상 층수","under":"지하 층수","approved":"YYYY.MM.DD","viol":"위반건축물 표시가 있으면 Y, 없으면 N","floors":"층별 한 줄: 1층, 용도, 면적","units":"전유부가 있으면 호별 한 줄: 501호, 5, 전용면적"},"p":{"zone":"용도지역","district":"","redev":"","dev":"","etc":"","permit":"토지거래허가구역이면 Y","unit":"지구단위계획구역이면 Y"}}';
function openBook(pre,done){pre=pre||{};const old=pre.addr?bookOf(pre.addr):null,V=old?JSON.parse(JSON.stringify(old)):{addr:pre.addr||'',b:{},p:{}};V.b=V.b||{};V.p=V.p||{};let tab=pre.tab||'b';
  const addr=inputEl('lk-addr','예: 서울 마포구 망원동 460-3',V.addr),read=$('p',{class:'hint'}),box=$('div',{class:'stack'}),F={b:{},p:{}};
  const hint=()=>{const p=LC.parcelOf(REG,addr.value);read.textContent=!addr.value.trim()?'도구에서 이 주소를 넣으면 적어 둔 값이 나와요. 동 · 호는 빼고 번지까지만 적어 주세요.':p.code&&p.jibun?'「'+p.text+'」 필지로 적어 둘게요.':'시 · 군 · 구 이름과 번지를 함께 적으면 다른 도구에서도 찾기 쉬워요.';};addr.addEventListener('input',hint);
  const put=(g,k,el)=>{F[g][k]=el;el.addEventListener('input',()=>{V[g][k]=el.value;});el.addEventListener('change',()=>{V[g][k]=el.value;});return el;};
  const inp=(g,[k,l,ph,n])=>field(l,put(g,k,inputEl('lk-'+g+'-'+k,ph||'',V[g][k]||'','text',{inputmode:n?'decimal':null})),'lk-'+g+'-'+k);
  const sel=(g,k,l,opts)=>field(l,put(g,k,selectEl('lk-'+g+'-'+k,opts,V[g][k]||'')),'lk-'+g+'-'+k);
  const area=(g,k,l,ph)=>{const el=$('textarea',{class:'inp',id:'lk-'+g+'-'+k,style:'min-height:92px',placeholder:ph});el.value=V[g][k]||'';return field(l,put(g,k,el),'lk-'+g+'-'+k);};
  const yn=[['','모르겠어요'],['N','아니에요'],['Y','맞아요']];
  function draw(){if(tab==='b')box.replaceChildren($('div',{class:'chips'},out('https://www.gov.kr/','정부24에서 건축물대장 열람')),
      $('div',{class:'lk-grid'},sel('b','kind','대장 종류',[['집합건물','집합건물(호별 등기)'],['일반건축물','일반건축물(통건물)']]),sel('b','zone','용도지역',[['','고르기'],...ZN]),...B_SPEC.map(s=>inp('b',s)),sel('b','viol','위반건축물 표시',yn)),
      area('b','floors','층별 (한 줄에 한 층: 층, 용도, 면적㎡)','지1층, 주차장, 120.5\n1층, 근린생활시설, 80.2'),
      area('b','units','호별 (한 줄에 한 호: 호, 층, 전용㎡, 공시가격 원, 대지지분㎡)','501호, 5, 29.51, 212000000, 19.3\n502호, 5, 30.49'),$('p',{class:'hint',text:'공시가격과 대지지분은 비워도 돼요. 모든 호를 적고 대지면적을 넣으면 대지지분을 면적 비율로 어림해 드려요.'}));
    else box.replaceChildren($('div',{class:'chips'},out('https://www.eum.go.kr/','토지이음에서 토지이용계획 열람')),
      $('div',{class:'lk-grid'},sel('p','zone','용도지역',[['','고르기'],...ZN]),...P_SPEC.map(s=>inp('p',s)),sel('p','permit','토지거래허가구역',yn),sel('p','unit','지구단위계획구역',yn),inp('p',['lat','위도 (상권분석 중심점)','예: 37.55602','n']),inp('p',['lng','경도','예: 126.90113','n'])),
      $('p',{class:'hint',text:'비워 둔 칸은 「확인 필요」로 보여요. 위도 · 경도는 지도 앱에서 그 지점을 길게 누르면 볼 수 있고, 상권분석에서만 써요.'}));}
  const aiOut=$('div',{class:'ai','aria-live':'polite',hidden:true}),aiDrop=dropZone('대장 PDF · 사진을 넣어 칸 채우기 (AI가 읽어요)','application/pdf,image/*',async([f])=>{let t='',imgs=[];aiOut.hidden=false;aiOut.textContent='파일을 읽는 중이에요…';
    try{if(f.type==='application/pdf'){const r=await readPdf(f);t=r.text;imgs=r.imgs;}else imgs=[f];}catch(e){aiOut.textContent='파일을 읽지 못했어요. 다른 PDF 나 사진으로 다시 해 주세요.';return;}
    const a=await askClaude(AI_BOOK+(t.replace(/\s/g,'').length>200?'\n\n원문:\n'+redact(t).slice(0,30000):''),aiOut,{images:imgs.length?imgs:undefined,quiet:true}),j=parseJsonLoose(a);if(!a)return;
    if(!j||typeof j!=='object'){aiOut.textContent='답에서 값을 찾지 못했어요. 직접 적거나 다시 해 주세요.';return;}
    let n=0;for(const g of ['b','p'])for(const k in (j[g]||{})){const v=j[g][k];if(v!=null&&String(v).trim()&&typeof v!=='object'){V[g][k]=String(v).trim();n++;}}if(j.addr&&!addr.value.trim()){addr.value=String(j.addr);hint();}draw();aiOut.textContent=n+'칸을 채웠어요. 대장과 맞는지 눈으로 확인한 뒤 저장해 주세요.';},false,'doc');
  const tabs=segTabs([['b','건축물대장'],['p','토지이용계획']],tab,k=>{tab=k;draw();});let saved=false;
  const form=$('form',{class:'stack',onsubmit(e){e.preventDefault();const a=addr.value.trim();if(!a){needVal(addr,'주소를 적어 주세요');return;}
      const filled=g=>Object.keys(V[g]).some(k=>k!=='kind'&&String(V[g][k]||'').trim());if(!filled('b')&&!filled('p')){toast('장부에서 본 값을 한 칸 이상 적어 주세요');return;}
      const p=LC.parcelOf(REG,a),o={key:p.key,addr:p.code&&p.jibun?p.text:a,code:p.code,at:ymd(today()),b:filled('b')?V.b:null,p:filled('p')||V.b.zone?Object.assign({},V.p,V.p.zone?null:{zone:V.b.zone||''}):null};
      setBook([o,...book().filter(x=>x.key!==o.key&&(!old||x.key!==old.key))]);saved=true;toast('장부를 적어 두었어요');d.close(true);}},
    field('지번 주소',addr,'lk-addr'),read,aiDrop,aiOut,tabs,box,$('div',{class:'chips',style:'justify-content:flex-end'},$('button',{type:'submit',class:'btn btn-primary',text:'적어 두고 쓰기'})));
  hint();draw();const d=dialog('장부 보고 적어 두기',form,()=>{if(saved&&done)done();});return d;}

/* ---------- ③ 내 키 ---------- */
const K_SPEC=[['data','공공데이터포털 인증키','실거래 · 건축물대장','https://www.data.go.kr/','공공데이터포털 열기'],['vworld','브이월드 인증키','주소 · 토지이용계획 · 장소','https://www.vworld.kr/dev/v4dv_2ddataguide2_s001.do','브이월드 열기'],['ai','Claude API 키','AI 요약 · 특약 · 브리핑','https://platform.claude.com/','Claude 콘솔 열기']];
const setKeys=k=>{const o={};for(const n in k)if(k[n])o[n]=k[n];try{if(Object.keys(o).length)localStorage.setItem('retools.keys',JSON.stringify(o));else localStorage.removeItem('retools.keys');}catch(e){}_health=null;_mcp=null;memo.clear();};
function keyPanel(onSave){const K=API.keys(),res=$('div',{class:'lk-log','aria-live':'polite'}),I={};
  const row=([k,l,sub,href,ht])=>{const el=inputEl('lk-k-'+k,K[k]?'넣어 둔 키가 있어요 (바꾸려면 새로 적기)':'발급받은 키 붙여 넣기','','password',{autocomplete:'off',spellcheck:'false'});I[k]=el;return $('div',{class:'lk-key'},$('div',{class:'field'},$('label',{for:'lk-k-'+k,text:l+' — '+sub}),el),$('div',{class:'chips'},out(href,ht),K[k]?$('button',{type:'button',class:'btn btn-text',text:'이 키 지우기',onclick(){const n=API.keys();delete n[k];if(k==='vworld')delete n.vwdomain;setKeys(n);toast('키를 지웠어요');onSave&&onSave();}}):null));};
  const dom=inputEl('lk-k-dom',location.host,K.vwdomain||'');
  async function check(){res.replaceChildren($('div',{class:'state',role:'status'},$('i',{class:'spin'}),$('span',{text:'한 번씩 불러 보는 중이에요. 10초쯤 걸려요'})));let j=null,e0=null;
    try{const r=await apiSend(signal=>fetch('/api/health?probe=1',{headers:API.headers(),signal}),60000);j=await r.json();}catch(e){e0=e;}
    if(!j||!j.checks){res.replaceChildren($('p',{class:'hint warn',text:e0&&e0.code==='rate_limited'?'확인을 너무 자주 눌렀어요. 1분쯤 뒤에 다시 눌러 주세요.':'이 사이트의 서버가 답하지 않아 확인하지 못했어요. 키는 저장해 두었어요.'}));return;}
    const own=j.own||{},mine=c=>/^(실거래|건축물)/.test(c.name)?own.data:/^AI/.test(c.name)?own.ai:own.vworld;const list=j.checks.filter(mine);
    res.replaceChildren(...(list.length?list.map(c=>$('div',{class:'lk-line'},$('span',{class:'tag '+(c.ok?'ok':'bad'),text:c.ok?'됨':'! 안 됨'}),$('span',null,$('b',{text:c.name}),c.detail?' — '+c.detail:''))):[$('p',{class:'hint',text:'확인할 키가 없어요.'})]),j.region&&j.region!=='icn1'&&own.vworld?$('p',{class:'hint warn',text:'이 사이트의 서버가 서울이 아닌 곳('+j.region+')에서 돌고 있어요. 브이월드는 해외 요청을 막기 때문에, 사이트 주인이 서버 지역을 서울로 바꿔야 해요.'}):null);}
  return $('form',{class:'stack',autocomplete:'off',onsubmit(e){e.preventDefault();const n=API.keys();let ch=0;for(const k in I){const v=I[k].value.trim();if(v){n[k]=v;ch++;}}const dv=dom.value.trim();if((n.vwdomain||'')!==dv){if(dv)n.vwdomain=dv;else delete n.vwdomain;ch++;}
      if(!ch&&!Object.keys(n).length){needVal(I.data,'키를 하나 이상 붙여 넣어 주세요');return;}setKeys(n);for(const k in I)I[k].value='';toast('이 브라우저에 저장했어요');getMcp().then(m=>setConn(m?(m.noKeys?'nokey':'idle'):'none'));onSave&&onSave(true);check();}},
    K_SPEC.map(row),field('브이월드에 등록한 서비스 주소 (다를 때만)',dom,'lk-k-dom'),
    $('p',{class:'hint',text:'키는 이 브라우저에만 저장하고, 조회할 때 이 사이트의 서버를 거쳐 해당 기관으로만 보내요. 서버에는 남기지 않아요. 여럿이 쓰는 컴퓨터에서는 다 쓴 뒤 지워 주세요. Claude 키는 쓴 만큼 요금이 나가니 콘솔에서 월 한도를 정해 두는 게 좋아요.'}),
    $('div',{class:'chips'},$('button',{type:'submit',class:'btn btn-primary',text:'저장하고 확인'}),Object.keys(K).length?$('button',{type:'button',class:'btn',text:'지금 연결 확인',onclick:check}):null),res);}
function openKeys(done){let ch=false;return dialog('내 키 연결',keyPanel(()=>{ch=true;}),()=>{if(ch&&done)done();});}

/* ---------- 조회에 답하기 ---------- */
const why=(tool,input)=>{const n=NEED[tool];if(n!=='deals')return '';const tt=input.trade_type||'매매',types=input.property_types||[];const code=input.lawd_cd||LC.parcelOf(REG,input.address||'').code;return (code?guName(code)+' · ':'')+types.join(' · ')+' '+(tt==='전체'?'매매 · 전월세':tt);};
async function answer(tool,input){await ready;const n=NEED[tool];let r=null;
  if(n==='deals'&&files.length)r=tool==='get_recent_deals_by_code'?LC.answerCode(files,input):LC.answerAddress(REG,files,input);
  else if(n==='building'||n==='parcel'){const e=bookOf(input.address||'');if(e&&n==='building'&&e.b)r=LC.bookBuilding(e,input);if(e&&n==='parcel'&&e.p)r=LC.bookParcel(e,input);}
  if(r)show(r,tool,input);return r;}
/* 내 자료로 답했다는 띠. 도구를 옮기면 지운다 */
let bar=null,bits=new Map();
function show(r,tool,input){const k=r._file?'f':'b';
  if(r._file){const f=r._file;bits.set(k,{t:'내가 넣은 실거래 파일 '+f.files+'개로 보는 중 · '+dot(f.from)+' ~ '+dot(f.to)+(f.short?' · 고른 기간의 앞부분('+dot(f.since)+'부터)은 파일에 없어요':'')+(f.lack.length?' · '+f.lack.join(', ')+' 파일은 없어요':''),act:['파일 더 넣기',()=>openFiles({region:r.query&&input.lawd_cd?guName(input.lawd_cd):'',types:input.property_types},()=>route())]});}
  else bits.set(k,{t:'내가 적어 둔 장부로 보는 중 · '+dot(r._book)+'에 적은 값',act:['장부 고치기',()=>openBook({addr:input.address,tab:NEED[tool]==='parcel'?'p':'b'},()=>route())]});
  if(!bar||!bar.isConnected){bar=$('div',{class:'demo-bar local-bar',id:'local-bar',role:'status'});document.querySelector('header.bar').after(bar);}
  bar.replaceChildren($('span',{class:'demo-tag',text:'내 자료'}),$('span',{class:'demo-txt',text:[...bits.values()].map(x=>x.t).join(' / ')}),...[...bits.values()].map(x=>$('button',{type:'button',class:'btn btn-text',text:x.act[0],onclick:x.act[1]})));}
function clearBar(){bits.clear();if(bar){bar.remove();bar=null;}}

/* 오류 칸에 붙는 단추: 무엇이 없어서 못 불렀는지에 맞춰 넣는 길을 바로 연다 */
const SKIP=['code_cancel','code_required','code_wrong','bad_request','cancelled','needs_reauth','consent_required','approval_required','response_too_large'];
function offer(e,retry){if(DEMO.on||!e||!e.need||SKIP.includes(e.code))return [];const again=()=>{memo.clear();if(typeof retry==='function')retry();},inp=e.input||{},b=[],btn=(t,f,p)=>$('button',{type:'button',class:'btn'+(p?' btn-primary':''),text:t,onclick:f});
  if(e.need==='deals')b.push(btn('실거래 파일 넣기',()=>openFiles({text:files.length?'지금 필요한 자료: '+why(e.tool,inp):'',region:inp.lawd_cd?guName(inp.lawd_cd):'',types:(inp.property_types||[]).map(t=>t+' '+((inp.trade_type||'매매')==='전체'?'매매 · 전월세':inp.trade_type||'매매'))},again),true));
  if(e.need==='building'||e.need==='parcel')b.push(btn('장부 보고 적어 넣기',()=>openBook({addr:inp.address,tab:e.need==='parcel'?'p':'b'},again),true));
  if(!HAS_CLAUDE&&/^https?:$/.test(location.protocol)&&['no_key','upstream_key','no_file','no_book'].includes(e.code))b.push(btn('내 키 연결',()=>openKeys(again)));
  return b;}

/* ---------- 백업 ---------- */
const SECRET=['retools.access','retools.keys'];
function dump(){const data={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('retools.')===0&&!SECRET.includes(k)){try{data[k.slice(8)]=JSON.parse(localStorage.getItem(k));}catch(e){}}}return {app:'부동산 실무도구',kind:'backup',version:1,at:new Date().toISOString(),data};}
const LABEL={listings:'매물',book:'적어 둔 장부',office:'사무소 정보',fav:'즐겨찾기','cb.partners':'협력 사무소'};
function mergeInto(d,replace){let n=0;for(const k in d){if(SECRET.includes('retools.'+k)||!/^[\w.가-힣:-]{1,80}$/.test(k))continue;const now=store.get(k,null),v=d[k];
    if(!replace&&Array.isArray(now)&&Array.isArray(v)&&v.every(x=>x&&typeof x==='object'&&(x.id||x.key))){const has=new Set(now.map(x=>x.id||x.key));store.set(k,[...now,...v.filter(x=>!has.has(x.id||x.key))]);n++;}
    else if(replace||now==null){store.set(k,v);n++;}}
  return n;}
function backupPanel(redraw){const box=$('div',{class:'stack',style:'gap:10px'}),d=dump(),keys=Object.keys(d.data);
  return $('div',{class:'stack'},$('p',{class:'t2 muted',text:'매물 · 장부 · 사무소 정보 · 작성 중인 서식처럼 이 브라우저에 저장된 내용을 파일 하나로 내려받아요. 접속 암호와 키, 실거래 파일은 백업에 넣지 않아요.'}),
    $('div',{class:'chips'},fileBtn('백업 파일 받기',()=>keys.length?{name:'실무도구-백업-'+ymd(today())+'.json',data:JSON.stringify(dump(),null,1),mime:'application/json'}:(toast('아직 저장된 내용이 없어요'),null),{primary:true})),
    dropZone('백업 파일(.json)을 놓거나 눌러서 불러오기','.json,application/json',async([f])=>{let j=null;try{j=JSON.parse(await f.text());}catch(e){}
      if(!j||j.kind!=='backup'||!j.data||typeof j.data!=='object'){box.replaceChildren($('p',{class:'hint warn',text:'실무도구 백업 파일이 아니에요.'}));return;}
      const L=(j.data.listings||[]).length,B=(j.data.book||[]).length;const act=(t,rep,p)=>$('button',{type:'button',class:'btn'+(p?' btn-primary':''),text:t,onclick(){mergeInto(j.data,rep);favs=store.get('fav',[]).filter(x=>byId(x));memo.clear();toast('백업을 불러왔어요');redraw();}});
      box.replaceChildren($('p',{class:'t2',text:dot(String(j.at||'').slice(0,10))+' 백업 · 매물 '+cnt(L)+'건 · 장부 '+cnt(B)+'곳 · 저장 항목 '+cnt(Object.keys(j.data).length)+'개'}),$('div',{class:'chips'},act('지금 내용에 합치기',false,true),act('지금 내용을 백업으로 바꾸기',true)),$('p',{class:'hint',text:'「합치기」는 지금 있는 내용을 그대로 두고 없는 것만 더해요. 「바꾸기」는 같은 항목을 백업 내용으로 덮어써요.'}));},false,'folder'),box);}

/* ---------- 자료 연결 화면 (#connect) ---------- */
function render(app){const redraw=()=>render(app),armed=(label,fn)=>{let at=0;const b=$('button',{type:'button',class:'btn btn-text',text:label,onclick(){if(Date.now()-at<4000)return fn();at=Date.now();b.textContent='한 번 더 누르면 지워져요';setTimeout(()=>{if(b.isConnected)b.textContent=label;},4000);}});return b;};
  const st=$('div'),fl=$('div'),bk=$('div');
  const canKey=!HAS_CLAUDE&&/^https?:$/.test(location.protocol);
  app.replaceChildren($('div',{class:'thead'},$('div',{class:'crumb'},$('a',{class:'back',href:'#home'},icon('back',14),'전체 도구')),$('div',{class:'ttl'},$('h1',{text:'자료 연결'})),$('p',{text:'실거래 · 장부 · AI를 쓰는 길을 고르세요. 하나만 연결해도 그 자료를 쓰는 도구가 모두 켜져요.'})),
    st,$('div',{class:'lk-cols'},panel('실거래 파일 넣기','키 없이 바로 · 레이더 · 만기 · 전세 진단 · 상권 · 청약 비교에 써요',filePanel(null,()=>{list();status();}),fl),
      panel('장부 보고 적어 두기','키 없이 바로 · 공적장부 · 확인설명서 · 원스톱 · 토지 브리핑 · 양성화에 써요',$('p',{class:'t2 muted',text:'열람한 건축물대장과 토지이용계획을 주소별로 한 번 적어 두면, 그 주소를 쓰는 모든 도구에서 불러와요.'}),$('div',{class:'chips',style:'margin:12px 0'},$('button',{type:'button',class:'btn btn-primary',text:'장부 적기',onclick(){openBook({},()=>{books();status();});}})),bk)),
    canKey?panel('내 키 연결','한 번 넣으면 주소만 적어도 자동으로 조회돼요 · 인증키 발급은 무료(Claude 키는 사용량만큼 유료)',keyPanel(()=>{status();})):null,
    panel('백업 · 다른 기기로 옮기기','이 브라우저에 저장된 매물 · 장부 · 서식',backupPanel(redraw)));
  function list(){fl.replaceChildren(files.length?table([{label:'지역',get:f=>{const c=Object.keys(f.codes);return guName(c[0])+(c.length>1?' 외 '+(c.length-1):'');}},{label:'종류',get:f=>f.type+' '+f.trade,nw:1},{label:'기간',get:f=>dot(f.from)+' ~ '+dot(f.to),nw:1},{label:'거래',get:f=>f.deals.length,num:1,fmt:v=>cnt(v)+'건'},{label:'',get:f=>f.id,fmt:(v,f)=>armed('지우기',async()=>{await dropFile(f.id);list();status();})}],files,{minW:560}):$('p',{class:'hint',style:'margin-top:12px',text:'아직 넣은 파일이 없어요.'}));}
  function books(){const B=book();bk.replaceChildren(B.length?table([{label:'주소',get:e=>e.addr},{label:'적은 장부',get:e=>[e.b?'건축물대장':'',e.p?'토지이용계획':''].filter(Boolean).join(' · ')},{label:'적은 날',get:e=>e.at,nw:1},{label:'',get:e=>e.key,fmt:(v,e)=>$('div',{class:'chips',style:'flex-wrap:nowrap'},$('button',{type:'button',class:'btn btn-text',text:'고치기',onclick(){openBook({addr:e.addr},()=>{books();status();});}}),armed('지우기',()=>{setBook(book().filter(x=>x.key!==e.key));books();status();}))}],B,{minW:520}):$('p',{class:'hint',text:'아직 적어 둔 장부가 없어요.'}));}
  async function status(){const h=await apiHealth(),k=(h&&h.keys)||{},own=(h&&h.own)||{},B=book();const s=(on,mine,local,none)=>on?(mine?'내 키로 연결됨':'사이트에 연결됨'):local||none;
    st.replaceChildren(tiles([['실거래',s(k.deals,own.data,files.length?'내 파일 '+files.length+'개':'','아직 없음'),k.deals?'주소 · 지역으로 바로 조회':files.length?cnt(files.reduce((a,f)=>a+f.deals.length,0))+'건':'파일을 넣거나 키를 연결'],['건축물대장',s(k.building,own.data,B.some(x=>x.b)?'적어 둔 곳 '+B.filter(x=>x.b).length:'','아직 없음'),k.building?'주소로 바로 조회':'장부를 적거나 키를 연결'],
      ['토지이용계획',s(k.land,own.vworld,B.some(x=>x.p)?'적어 둔 곳 '+B.filter(x=>x.p).length:'','아직 없음'),k.land?'주소로 바로 조회':'장부를 적거나 키를 연결'],['AI',HAS_CLAUDE?'claude.ai로 사용':k.ai&&h.aiOpen?(own.ai?'내 키로 연결됨':'사이트에 연결됨'):'쓰던 AI로 이어서',HAS_CLAUDE||(k.ai&&h.aiOpen)?'도구 안에서 바로 답이 나와요':'질문을 복사해 붙여 넣는 방식']]));}
  ready.then(()=>{list();status();});books();status();
  document.querySelectorAll('#nav a').forEach(a=>a.removeAttribute('aria-current'));}
return {NEED,ready,answer,offer,openFiles,openBook,openKeys,render,clearBar,readTable,dialog,out,steps,why,bookOf,guName,get files(){return files;},get has(){return !!(files.length||book().length);}};
})();
