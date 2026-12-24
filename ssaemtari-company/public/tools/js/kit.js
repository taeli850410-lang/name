/* ==========================================================================
   새 도구 공통 부품 (index.html의 기본 부품 $ · store · panel · table 등을 이어서 씀)
   - defTool(meta): 도구 등록. index.html의 도구 표가 id로 찾아 묶음에 배치한다.
   - saveFile(): 파일 저장. claude.ai 안에서는 downloads 기능, 단독 배포에서는 브라우저 내려받기.
   ========================================================================== */
const EXT={};
function defTool(meta){EXT[meta.id]=meta;}

/* ---------- 파일 저장 ---------- */
const inClaude=()=>!!(window.claude&&claude.use);
let _dl;function getDownloads(){if(!_dl){try{_dl=inClaude()?claude.use('downloads').catch(()=>null):Promise.resolve(null);}catch(e){_dl=Promise.resolve(null);}}return _dl;}
/* 저장을 쓸 수 있는지. 단독 배포(window.claude 없음)는 브라우저 내려받기를 쓴다 */
async function canSave(){return inClaude()?!!(await getDownloads()):true;}
/* data: Blob 또는 글자. 확장자는 png jpg webp txt csv json md html svg pdf zip docx xlsx 가운데 하나 */
async function saveFile(filename,data,mime){
  const blob=data instanceof Blob?data:new Blob([data],{type:mime||'text/plain;charset=utf-8'});
  if(inClaude()){const dl=await getDownloads();
    if(!dl){toast('이 화면에서는 파일 저장을 쓸 수 없어요');return false;}
    try{await dl.save({filename,data:blob});toast('저장했어요');return true;}
    catch(e){const c=e&&e.code;toast(c==='declined'?'저장을 취소했어요':c==='rate_limited'?'저장 창이 이미 열려 있어요. 잠시 뒤 다시 눌러 주세요':c==='host_unavailable'?'이 앱에서는 저장할 수 없어요. 브라우저나 컴퓨터에서 열어 주세요':'저장하지 못했어요');return false;}}
  try{const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast('내려받았어요');return true;}
  catch(e){toast('저장하지 못했어요');return false;}
}
const canvasBlob=(cv,type,q)=>new Promise(r=>cv.toBlob(r,type||'image/png',q||0.92));
/* 저장 버튼. getFile() → {name, data, mime} 또는 Promise. 저장을 못 쓰는 화면이면 onNo(파일)을 대신 부른다(예: 그림 크게 보기) */
function fileBtn(label,getFile,opt){opt=opt||{};
  const b=$('button',{type:'button',class:'btn'+(opt.primary?' btn-primary':''),async onclick(){b.disabled=true;
    try{const f=await getFile();if(!f)return;
      if(await canSave())await saveFile(f.name,f.data,f.mime);
      else if(opt.onNo)opt.onNo(f);else toast('이 화면에서는 파일 저장을 쓸 수 없어요. 복사 버튼을 써 주세요');}
    catch(e){console.error(e);toast('파일을 만들지 못했어요');}finally{b.disabled=false;}}},icon('save',15),label);
  return b;}
ICONS.save='M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6';
ICONS.img='M4 5h16v14H4zM4 16l4.5-4.5l3.5 3.5l3-3l5 5M9 9.5h.01';
ICONS.shield='M12 3l8 3v6c0 4.5-3.4 8-8 9c-4.6-1-8-4.5-8-9V6zM9 12l2.2 2.2L15 10.5';
ICONS.clock='M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM12 8v4.5l3 2';
ICONS.form='M6 3h12v18H6zM9 7h6M9 11h6M9 15h3';
ICONS.cube='M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12L4 7.5M12 12v9';
ICONS.people='M9 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3 3 0 0 1 0 5.6M17 14.3c2.3.7 4 2.8 4 5.7';
ICONS.shop='M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9c0 1.7 1.2 3 2.7 3S9.3 10.7 9.3 9c0 1.7 1.2 3 2.7 3s2.7-1.3 2.7-3c0 1.7 1.2 3 2.7 3S20 10.7 20 9M9 20v-5h6v5';
ICONS.ticket='M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3zM14 7v10';
ICONS.city='M3 20h18M5 20V9l5-3v14M10 20V4l9 4v12M13 9h3M13 13h3M13 17h3';
ICONS.ruler='M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2';
ICONS.megaphone='M4 10v4h3l8 4V6l-8 4zM18 9a4 4 0 0 1 0 6M7 14v5h3';
ICONS.photo='M4 7h3.5l1.5-2h6l1.5 2H20v12H4zM12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7z';
ICONS.gavel='M13 4l6 6M10.5 6.5l6 6M9 8l-5 5l3 3l5-5M12 20h8M14 20v-2h4v2';

/* 그림을 화면에 크게 띄움(저장을 못 쓰는 화면에서 길게 눌러 저장하도록) */
function showImage(blob,title){const u=URL.createObjectURL(blob);
  const bg=$('div',{class:'kx-bg',role:'dialog','aria-modal':'true','aria-label':title||'그림 보기',onclick(e){if(e.target===bg)close();}},
    $('div',{class:'kx-box card'},$('div',{class:'phead',style:'align-items:center'},$('b',{text:title||'그림'}),$('button',{type:'button',class:'btn',text:'닫기',onclick(){close();}})),
      $('img',{src:u,alt:title||'만든 그림'}),$('p',{class:'hint',text:'그림을 길게 누르거나 마우스 오른쪽 버튼을 눌러 저장할 수 있어요.'})));
  function close(){bg.remove();URL.revokeObjectURL(u);document.removeEventListener('keydown',key,true);}
  function key(e){if(e.key==='Escape'){e.preventDefault();close();}}
  document.addEventListener('keydown',key,true);document.body.append(bg);bg.querySelector('button').focus();}

/* ---------- 파일 고르기 · 끌어다 놓기 ---------- */
/* onFiles(File[]). accept 예: 'image/*' */
function dropZone(label,accept,onFiles,multiple,ic){
  const inp=$('input',{type:'file',accept:accept||'',multiple:!!multiple,hidden:true,onchange(){if(inp.files.length)onFiles([...inp.files]);inp.value='';}});
  const z=$('div',{class:'kx-drop',tabindex:0,role:'button','aria-label':label,
    onclick(){inp.click();},onkeydown(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();inp.click();}},
    ondragover(e){e.preventDefault();z.classList.add('on');},ondragleave(){z.classList.remove('on');},
    ondrop(e){e.preventDefault();z.classList.remove('on');const fs=[...e.dataTransfer.files];if(fs.length)onFiles(multiple?fs:fs.slice(0,1));}},
    icon(ic||'img',22),$('span',{text:label}),inp);
  return z;}
const loadImage=src=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=src;});
async function fileImage(file){const u=URL.createObjectURL(file);try{return await loadImage(u);}finally{setTimeout(()=>URL.revokeObjectURL(u),8000);}}

/* ---------- 캔버스 글자 ---------- */
const CV_FONT='"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const cvFont=(px,w)=>(w||500)+' '+px+'px '+CV_FONT;
/* 폭에 맞춰 줄바꿈해 그리고 마지막 y를 돌려준다 */
function cvText(ctx,text,x,y,maxW,lh,maxLines){const out=[];
  for(const para of String(text==null?'':text).split('\n')){let line='';
    for(const ch of para){if(ctx.measureText(line+ch).width>maxW&&line){out.push(line);line=ch.trim()?ch:'';}else line+=ch;}
    out.push(line);}
  const lines=maxLines&&out.length>maxLines?[...out.slice(0,maxLines-1),out[maxLines-1].replace(/.{0,2}$/,'…')]:out;
  lines.forEach((l,i)=>ctx.fillText(l,x,y+i*lh));return y+lines.length*lh;}
function cvRound(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
/* 그림을 칸에 가득 채워(잘라서) 그림 */
function cvCover(ctx,im,x,y,w,h){const s=Math.max(w/im.width,h/im.height),sw=w/s,sh=h/s;ctx.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x,y,w,h);}
const fontsReady=()=>(document.fonts&&document.fonts.ready?document.fonts.ready.catch(()=>{}):Promise.resolve());

/* ---------- 그 밖 ---------- */
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 만원 → "金 일억이천만 원정" 식 한글 금액 */
/* 만원 → 한글 금액. 원 단위까지 읽는다(12.5 → 일십이만오천, 100000000 → 일조). 읽을 수 없는 값은 '' */
function hanAmount(man){let w=Math.round((+man||0)*1e4);if(!(w>0)||w>9e15)return '';const D=['','일','이','삼','사','오','육','칠','팔','구'],U=['','십','백','천'],G=['','만','억','조'];let s='';
  for(let g=0;g<G.length&&w>0;g++){const n=w%10000;w=Math.floor(w/10000);if(n){let q='';String(n).padStart(4,'0').split('').forEach((c,k)=>{if(+c)q+=D[+c]+U[3-k];});s=q+G[g]+s;}}
  return w>0?'':s;}
const wonComma=man=>(Math.round((+man||0)*1e4)).toLocaleString('ko-KR');
/* 저장해 둔 매물(매물관리) */
const myListings=()=>store.get('listings',[]);
const listingLabel=l=>[l.kind,l.type,l.addr,l.unit].filter(Boolean).join(' · ');
/* 체크칸 한 줄 */
function checkRow(label,checked,onChange,id){return $('label',{class:'kx-check',for:id||null},$('input',{type:'checkbox',id:id||null,checked:!!checked,onchange(e){onChange(e.target.checked);}}),$('span',{text:label}));}
/* 접었다 펴는 설명 */
function fold(title,...body){return $('details',{class:'kx-fold'},$('summary',null,title),$('div',{class:'kx-fold-b'},body));}

/* ---------- 내 사무소 정보 (보고서 · 광고지 · 서식 · 의뢰서가 같이 쓴다) ---------- */
/* 접어 둔 입력 칸. 값은 store 'office' 에 바로 저장하고 onChange(값)을 부른다. open이 참이면 펼친 채 */
function officeBox(onChange,open,pfx){pfx=pfx||'of';const O=office();
  const rows=[['office','사무소 이름','○○공인중개사사무소','text'],['name','대표 · 담당자','이름','text'],['phone','전화','010-0000-0000','tel'],['addr','사무소 주소','','text'],['regno','등록번호','중개사무소 등록번호','text']];
  const d=fold('내 사무소 정보',...rows.map(([key,l,ph,ty])=>field(l,inputEl(pfx+'-'+key,ph,O[key]||'',ty,{autocomplete:'off',oninput(e){O[key]=e.target.value;store.set('office',O);if(onChange)onChange(O);}}),pfx+'-'+key)),
    $('p',{class:'hint',text:'보고서 · 광고지 · 계약 서식 · 의뢰서에 같이 쓰여요. 이 브라우저에만 저장돼요. 공동중개 게시판에 매물을 올릴 때만 사무소 이름 · 담당자 · 전화가 그 글에 함께 실려요.'}));
  if(open)d.open=true;return d;}

/* ---------- 글 결과를 파일로 저장 ---------- */
/* saveBtn(종류, 제목 함수, 글 함수) → 「파일로 저장」 버튼. 종류-제목.txt 로 저장한다 */
const kxFileName=s=>String(s||'').replace(/[\\/:*?"<>|\n\r]+/g,' ').replace(/\s+/g,' ').trim().slice(0,60)||'문서';
function saveBtn(kind,getTitle,getText){return fileBtn('파일로 저장',()=>{const t=getText();if(!t){toast('저장할 내용이 아직 없어요');return null;}
  const title=typeof getTitle==='function'?getTitle():getTitle;return {name:kxFileName(kind+(title?' '+title:''))+'.txt',data:String(t),mime:'text/plain;charset=utf-8'};});}
