/* ==========================================================================
   매물관리: 엑셀로 넣기 · 내보내기 · 백업 (열 맞추기와 금액 읽기는 js/link-core.js 의 LC.listingRows)
   ========================================================================== */
const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/* getL() 지금 매물, setL(새 목록, 알림), close() 닫기 */
function lsIo(getL,setL,close){const prev=$('div',{'aria-live':'polite'});
  const same=(a,b)=>a.addr.replace(/\s/g,'')===b.addr.replace(/\s/g,'')&&(a.unit||'').replace(/\s/g,'')===(b.unit||'').replace(/\s/g,'')&&a.kind===b.kind;
  function preview(rows,name){const r=LC.listingRows(rows);
    if(!r){prev.replaceChildren($('p',{class:'hint warn',text:name+' — 「소재지」나 「주소」 열을 찾지 못했어요. 첫 줄에 열 이름이 있는지 확인하거나 「빈 양식 받기」의 열 이름에 맞춰 주세요.'}));return;}
    const L=getL(),fresh=r.items.filter(x=>!L.some(l=>same(l,x))),dup=r.items.length-fresh.length,guess=fresh.filter(x=>x.typeGuess).length;
    prev.replaceChildren($('p',{class:'t2'},$('b',{text:name+' · 매물 '+cnt(r.items.length)+'건'}),dup?' · 이미 있는 매물 '+cnt(dup)+'건은 빼요':'',r.skipped?' · 소재지가 없어 뺀 줄 '+cnt(r.skipped):''),
      $('p',{class:'t1 muted',text:'읽은 열: '+r.cols.map(c=>c[0]===c[1]||c[0].replace(/\s|\(.*\)/g,'')===c[1].replace(/\s/g,'')?c[1]:c[0]+' → '+c[1]).join(', ')+(r.rest.length?' / 쓰지 않는 열: '+r.rest.join(', '):'')}),
      fresh.length?table([{label:'거래',get:x=>x.kind},{label:'종류',get:x=>x.type},{label:'소재지',get:x=>x.addr+(x.unit?' '+x.unit:'')},{label:'면적',get:x=>+x.area||null,num:1,fmt:v=>v?v+'㎡':'–'},{label:'가격',get:x=>+x.price||null,num:1,fmt:(v,x)=>x.kind==='월세'?manToTxt(x.price)+' / 월 '+(x.rent||'–')+'만':manToTxt(x.price)},{label:'상태',get:x=>x.status}],fresh,{limit:5,minW:520}):null,
      guess?$('p',{class:'hint',style:'margin-top:8px',text:'매물 종류를 알 수 없는 '+cnt(guess)+'건은 「아파트」로 넣어요. 넣은 뒤 고쳐 주세요.'}):null,
      $('div',{class:'chips',style:'margin-top:12px'},$('button',{type:'button',class:'btn btn-primary',disabled:!fresh.length,text:fresh.length?cnt(fresh.length)+'건 넣기':'새로 넣을 매물이 없어요',onclick(){const day=ymd(today());setL([...fresh.map(x=>{const o=Object.assign({},x,{id:uid(),at:x.at||day});delete o.typeGuess;return o;}),...getL()],cnt(fresh.length)+'건을 넣었어요');}}),$('button',{type:'button',class:'btn btn-text',text:'그만두기',onclick(){prev.replaceChildren();}})));}
  const ta=$('textarea',{class:'inp',style:'min-height:96px','aria-label':'표 또는 백업 붙여 넣기',placeholder:'엑셀에서 열 이름까지 함께 복사해 붙여 넣거나, 「백업 복사」한 글을 붙여 넣어 주세요.'});
  const readPaste=()=>{const v=ta.value.trim();if(!v){toast('표나 백업을 먼저 붙여 넣어 주세요');ta.focus();return;}
    if(v[0]==='['){let a=null;try{a=JSON.parse(v);}catch(e){}if(!Array.isArray(a)){toast('백업 형식이 아니에요');return;}const L=getL(),ids=new Set(L.map(x=>x.id)),n=a.filter(x=>x&&typeof x==='object'&&x.id&&x.addr&&!ids.has(x.id));setL([...L,...n],cnt(n.length)+'건을 불러왔어요');return;}
    preview(parseTable(v),'붙여 넣은 표');};
  const xl=(label,safe,name)=>fileBtn(label,()=>{const L=getL();if(!L.length&&name!=='양식'){toast('저장할 매물이 없어요');return null;}
    const rows=name==='양식'?LC.listingSheet([{at:ymd(today()),status:'진행',kind:'매매',type:'아파트',addr:'서울 ○○구 ○○동 123-4',unit:'101동 1001호',area:'84.9',floor:'10 / 20',rooms:'3 / 2',dir:'남향',year:'2015',price:'90000',move:'협의',park:'세대당 1대',state:'소유자 거주',feat:'이 줄은 보기예요. 지우고 써 주세요'}]):LC.listingSheet(L,safe);
    return {name:'매물-'+name+'-'+ymd(today())+'.xlsx',data:LC.makeXlsx([{name:'매물',rows}]),mime:XLSX_MIME};});
  return panel('엑셀 · 백업','파일은 이 브라우저 안에서만 읽어요',tools($('button',{type:'button',class:'btn btn-text',text:'닫기',onclick:close})),$('div',{class:'stack'},
    dropZone('매물 엑셀(XLSX · CSV)을 놓거나 눌러서 고르기','.xlsx,.xls,.csv,.txt,.tsv',async([f])=>{try{preview(await LINK.readTable(f),f.name);}catch(e){prev.replaceChildren($('p',{class:'hint warn',text:(e&&e.message)||'파일을 읽지 못했어요.'}));}},false,'folder'),
    fold('표나 백업을 붙여 넣기',$('div',{class:'stack',style:'gap:10px'},ta,$('div',null,$('button',{type:'button',class:'btn',text:'붙여 넣은 내용 읽기',onclick:readPaste})))),prev,
    $('div',{class:'chips'},xl('엑셀 저장 · 내 작업용',false,'작업용'),xl('엑셀 저장 · 손님용',true,'손님용'),xl('빈 양식 받기',false,'양식'),$('button',{type:'button',class:'btn',onclick:()=>getL().length?copyText(JSON.stringify(getL()),'백업을 복사했어요. 메모장 등에 붙여 보관하세요'):toast('복사할 매물이 없어요')},icon('copy',15),'백업 복사')),
    $('p',{class:'hint',text:'손님용에는 의뢰인 이름 · 연락처와 동 · 호, 하자 메모를 넣지 않아요. 내 작업용에는 모두 들어가니 밖으로 보내지 마세요.'})));}
