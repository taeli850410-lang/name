/* ==========================================================================
   자료 연결 · 셈만 하는 부분 (화면 없음)
   - 주소 → 시군구 코드, 엑셀(xlsx) 읽기 · 쓰기, 국토부 실거래 파일 읽기, 파일로 조회에 답하기, 등기부 글자 읽기
   - 화면은 js/link.js · js/registry.js. 이 파일은 Node 에서도 불러 시험한다(tests/link.test.js)
   ========================================================================== */
(function(root){
"use strict";
const LC={};
const pad2=n=>String(n).padStart(2,'0');
const toNum=v=>{if(v==null)return null;const s=String(v).replace(/[,\s원㎡]/g,'');if(!s||!/^-?\d+(\.\d+)?$/.test(s))return null;return +s;};
const blank=v=>{const s=String(v==null?'':v).trim();return !s||s==='-'?null:s;};
LC.toNum=toNum;

/* ---------- 주소 ---------- */
const SIDO=[['서울',/^서울(특별시|시)?$/],['부산',/^부산(광역시|시)?$/],['대구',/^대구(광역시|시)?$/],['인천',/^인천(광역시|시)?$/],['대전',/^대전(광역시|시)?$/],['울산',/^울산(광역시|시)?$/],
  ['세종',/^세종(특별자치시|시)?$/],['경기',/^경기(도)?$/],['강원',/^강원(특별자치도|도)?$/],['충북',/^(충북|충청북도)$/],['충남',/^(충남|충청남도)$/],['전북',/^(전북|전북특별자치도|전라북도)$/],
  ['전남광주',/^(전남광주|전남광주통합특별시|전남|전라남도|광주|광주광역시)$/],['경북',/^(경북|경상북도)$/],['경남',/^(경남|경상남도)$/],['제주',/^제주(특별자치도|도)?$/]];
const fullGu=n=>n.replace(/^(\S+) (\S+구)$/,(m,a,b)=>/시$/.test(a)?m:a+'시 '+b);
/* 2026-07 인천 개편 전 이름으로 적힌 자료 · 주소: 동을 보고 새 구로 옮긴다 */
const YJ=/^(운서|운남|운북|중산|을왕|남북|덕교|무의)동/,GD=/^(마전|금곡|오류|왕길|당하|원당|대곡|불로)동/;
/* 「서울특별시 마포구 망원동 460-3」 → {code,sido,gu,rest}. REG 는 {시도:[[이름,코드],…]} */
LC.regionOf=(REG,text)=>{const run=useSido=>{const t=String(text||'').replace(/\(.*?\)/g,' ').replace(/,/g,' ').trim().split(/\s+/);if(!t[0])return null;
    const hit=useSido?SIDO.find(x=>x[1].test(t[0])):null,sido=hit?hit[0]:null,r=t.slice(hit?1:0);
    if(sido==='인천'&&/^(중구|동구|서구)$/.test(r[0])){const d=r[1]||'';const nm=r[0]==='동구'?'제물포구':r[0]==='중구'?(YJ.test(d)?'영종구':'제물포구'):(GD.test(d)?'검단구':'서해구');r[0]=nm;}
    if(sido==='전남광주'&&/^광주(시|광역시)?$/.test(r[0]||''))r.shift();
    for(const n of [2,1]){const w=r.slice(0,n).join(' ');if(r.length<n)continue;
      for(const s in REG){if(sido&&s!==sido)continue;const g=REG[s].find(x=>x[0]===w||fullGu(x[0])===w);if(g)return {code:g[1],sido:s,gu:g[0],rest:r.slice(n).join(' ')};}}
    if(sido==='세종'&&REG['세종'])return {code:REG['세종'][0][1],sido:'세종',gu:REG['세종'][0][0],rest:r.join(' ')};
    return null;};
  return run(true)||(/^\s*광주시?\s/.test(String(text||''))?run(false):null);};
/* 주소 한 줄에서 필지를 가리키는 열쇠. 읽지 못하면 글자 그대로(빈칸 정리)를 열쇠로 쓴다 */
LC.parcelOf=(REG,text)=>{const raw=String(text||'').replace(/\(.*?\)/g,' ').replace(/번지/g,' ').replace(/\s+/g,' ').trim(),r=LC.regionOf(REG,raw);
  const m=(r?r.rest:raw).match(/^(.*?[가-힣0-9·]+)\s*(?:(산)\s*)?(?<![\d-])(\d+)(?:\s*-\s*(\d+))?(?=\s|$|[가-힣])/);
  if(!r||!m||!m[1].trim())return {key:raw,text:raw,code:r?r.code:'',dong:'',jibun:''};
  const dong=m[1].trim(),jibun=(m[2]?'산':'')+(+m[3])+(m[4]&&+m[4]?'-'+(+m[4]):'');
  return {key:r.code+'|'+dong.replace(/\s/g,'')+'|'+jibun,text:r.sido+' '+r.gu+' '+dong+' '+jibun,code:r.code,dong,jibun};};

/* ---------- 엑셀(xlsx) 읽기: 브라우저의 압축 풀기만 쓴다 ---------- */
const U8=b=>b instanceof Uint8Array?b:new Uint8Array(b);
LC.isZip=buf=>{const b=U8(buf);return b.length>4&&b[0]===0x50&&b[1]===0x4b&&(b[2]===3||b[2]===5);};
LC.isOldXls=buf=>{const b=U8(buf);return b.length>8&&b[0]===0xd0&&b[1]===0xcf&&b[2]===0x11&&b[3]===0xe0;};
const MAX_PART=120*1024*1024;
async function inflate(bytes){const rd=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const parts=[];let n=0;
  for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>MAX_PART){rd.cancel();throw new Error('too_big');}parts.push(value);}
  const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;}
async function unzip(buf,want){const b=U8(buf),v=new DataView(b.buffer,b.byteOffset,b.byteLength);let e=b.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('zip');
  const n=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const out={},td=new TextDecoder();
  for(let i=0;i<n&&p+46<=b.length;i++){if(v.getUint32(p,true)!==0x02014b50)break;const how=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true),name=td.decode(b.subarray(p+46,p+46+nl));
    if(want(name)){const s=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true),raw=b.subarray(s,s+cs);out[name]=td.decode(how===8?await inflate(raw):raw);}
    p+=46+nl+xl+cl;}
  return out;}
const unxml=s=>s.replace(/&#x([0-9a-f]+);/gi,(m,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(m,d)=>String.fromCodePoint(+d)).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/_x000D_/g,'');
const siText=x=>{let o='';for(const m of x.replace(/<rPh[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g))o+=unxml(m[1]);return o;};
const colNo=r=>{let n=0;for(const c of r){if(c<'A'||c>'Z')break;n=n*26+c.charCodeAt(0)-64;}return n-1;};
/* 엑셀 날짜(1900 기준 날수) → YYYY-MM-DD */
LC.xlDate=n=>{const d=new Date(Math.round((n-25569)*864e5));return d.getUTCFullYear()+'-'+pad2(d.getUTCMonth()+1)+'-'+pad2(d.getUTCDate());};
/* → [{name, rows:[[글자…]…]}] */
LC.readXlsx=async buf=>{const f=await unzip(buf,n=>/^xl\/(workbook\.xml|sharedStrings\.xml|styles\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(n));
  const wb=f['xl/workbook.xml'];if(!wb)throw new Error('xlsx');
  const rel={};for(const m of (f['xl/_rels/workbook.xml.rels']||'').matchAll(/<Relationship\b[^>]*>/g)){const id=(m[0].match(/\bId="([^"]+)"/)||[])[1],t=(m[0].match(/\bTarget="([^"]+)"/)||[])[1];if(id&&t)rel[id]=t.replace(/^\/?xl\//,'').replace(/^\.\//,'');}
  const ss=[];for(const m of (f['xl/sharedStrings.xml']||'').matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g))ss.push(m[1]?siText(m[1]):'');
  /* 날짜 서식인 칸만 날짜로 바꾼다 */
  const st=f['xl/styles.xml']||'',fmt={};for(const m of st.matchAll(/<numFmt\b[^>]*>/g)){const id=(m[0].match(/numFmtId="(\d+)"/)||[])[1],c=(m[0].match(/formatCode="([^"]*)"/)||[])[1]||'';fmt[id]=/[yd]/i.test(unxml(c).replace(/"[^"]*"|\[[^\]]*\]/g,''));}
  const xfs=[...((st.match(/<cellXfs[\s\S]*?<\/cellXfs>/)||[''])[0]).matchAll(/<xf\b[^>]*>/g)].map(m=>{const id=(m[0].match(/numFmtId="(\d+)"/)||[])[1];return id in fmt?fmt[id]:(+id>=14&&+id<=17)||+id===22;});
  const out=[];let k=0;
  for(const m of wb.matchAll(/<sheet\b[^>]*>/g)){k++;const name=unxml((m[0].match(/\bname="([^"]*)"/)||[])[1]||'시트'+k),rid=(m[0].match(/\br:id="([^"]+)"/)||[])[1],xml=f['xl/'+(rel[rid]||'worksheets/sheet'+k+'.xml')];if(!xml)continue;
    const rows=[];for(const r of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)){const cells=[];let next=0;
      for(const c of r[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const at=c[1],ref=(at.match(/\br="([A-Z]+)\d+"/)||[])[1],i=ref?colNo(ref):next;next=i+1;if(i>400)continue;
        const t=(at.match(/\bt="(\w+)"/)||[])[1],raw=(( c[2]||'').match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)||[])[1];let v='';
        if(t==='s')v=ss[+raw]||'';else if(t==='inlineStr')v=siText(c[2]||'');else if(raw!=null){v=unxml(raw);const s=+((at.match(/\bs="(\d+)"/)||[])[1]);if(!t&&xfs[s]&&/^\d+(\.\d+)?$/.test(v)&&+v>1000)v=LC.xlDate(+v);else if(!t&&/^-?\d+\.\d{9,}$/.test(v))v=String(+(+v).toFixed(8));}
        while(cells.length<i)cells.push('');cells[i]=v;}
      if(cells.some(x=>String(x).trim()))rows.push(cells);}
    out.push({name,rows});}
  return out;};
/* ---------- 엑셀 쓰기 (압축 없이 묶는다). sheets=[{name, rows, widths?}] ---------- */
let CRC;const crc32=b=>{if(!CRC){CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;CRC[n]=c>>>0;}}let c=~0;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (~c)>>>0;};
const xesc=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName=i=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
LC.makeZip=files=>{const te=new TextEncoder(),parts=[],cd=[];let off=0;
  for(const [name,text] of files){const nb=te.encode(name),data=typeof text==='string'?te.encode(text):text,crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nb.length,true);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nb.length,true);c.setUint32(42,off,true);
    parts.push(new Uint8Array(h.buffer),nb,data);cd.push(new Uint8Array(c.buffer),nb);off+=30+nb.length+data.length;}
  const size=cd.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});};
LC.makeXlsx=sheets=>{const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',M='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const sx=s=>H+'<worksheet xmlns="'+M+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    +'<cols>'+(s.rows[0]||['']).map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+((s.widths&&s.widths[i])||Math.min(40,Math.max(9,...s.rows.slice(0,60).map(r=>[...String(r[i]==null?'':r[i])].reduce((a,c)=>a+(c>'\u00ff'?2:1),2)))))+'" customWidth="1"/>').join('')+'</cols><sheetData>'
    +s.rows.map((r,y)=>'<row r="'+(y+1)+'">'+r.map((v,x)=>{if(v==null||v==='')return '';const ref=colName(x)+(y+1),st=y===0?' s="1"':'';return typeof v==='number'&&isFinite(v)?'<c r="'+ref+'"'+st+'><v>'+v+'</v></c>':'<c r="'+ref+'"'+st+' t="inlineStr"><is><t xml:space="preserve">'+xesc(v)+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData></worksheet>';
  return LC.makeZip([['[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
    ['_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml',H+'<workbook xmlns="'+M+'" xmlns:r="'+R+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xesc(String(s.name||'시트'+(i+1)).replace(/[\\/?*[\]:]/g,' ').slice(0,31))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+R+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rIdS" Type="'+R+'/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml',H+'<styleSheet xmlns="'+M+'"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs></styleSheet>'],
    ...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sx(s)])]);};

/* ---------- 국토부 실거래가 공개시스템에서 내려받은 파일 ---------- */
const hd=s=>String(s==null?'':s).replace(/\(.*?\)|[\s"㎡]/g,'').toLowerCase();
const RT_COL={sgg:['시군구'],jibun:['번지','지번'],bon:['본번'],bu:['부번'],name:['단지명','건물명','아파트','연립다세대','단지'],rk:['전월세구분'],area:['전용면적'],land:['대지권면적'],tot:['연면적'],plot:['대지면적'],carea:['계약면적','거래면적'],ym:['계약년월'],day:['계약일'],
  price:['거래금액'],dep:['보증금','보증금액'],rent:['월세금','월세금액','월세'],dongNo:['동'],floor:['층'],year:['건축년도'],road:['도로명'],cancel:['해제사유발생일'],how:['거래유형'],reg:['등기일자'],term:['계약기간'],ckind:['계약구분'],right:['갱신요구권사용'],pdep:['종전계약보증금'],prent:['종전계약월세'],house:['주택유형'],jimok:['지목'],use:['용도지역'],share:['지분구분','지분거래구분']};
const RT_TYPES=['아파트','연립다세대','단독다가구','오피스텔','토지'];
const typeOf=t=>{const s=String(t||'').replace(/[\s·_/]/g,'');for(const [k,re] of [['연립다세대',/연립다세대|연립|다세대/],['단독다가구',/단독다가구|단독|다가구/],['오피스텔',/오피스텔/],['아파트',/아파트/],['토지',/토지/]])if(re.test(s))return k;return '';};
/* rows: 표 줄, name: 파일 이름, hint:{type}. → {ok,type,trade,deals,skipped,noRegion,codes,from,to} 또는 {ok:false,why} */
LC.parseRtms=(REG,rows,name,hint)=>{hint=hint||{};let hi=-1,col=null;
  for(let i=0;i<Math.min(rows.length,60);i++){const h=rows[i].map(hd);if(h.includes('시군구')&&h.includes('계약년월')){hi=i;col={};for(const k in RT_COL){let at=-1;for(const n of RT_COL[k]){at=h.indexOf(n);if(at>=0)break;}col[k]=at;}break;}}
  if(hi<0)return {ok:false,why:'head'};
  const has=k=>col[k]>=0,trade=has('price')&&!has('dep')?'매매':has('dep')?'전월세':'';if(!trade)return {ok:false,why:'price'};
  /* 종류: 고른 값 → 파일 위쪽 「실거래 구분 : 아파트(매매)」 → 열 모양 → 파일 이름 */
  let type=hint.type||'';
  if(!type)for(const r of rows.slice(0,hi)){const s=r.join(' ');if(/실거래\s*구분/.test(s)){type=typeOf(s.replace(/.*실거래\s*구분/,''));break;}}
  if(!type){if(has('jimok'))type='토지';else if(has('tot')||(!has('name')&&has('house')))type='단독다가구';else if(has('land'))type='연립다세대';else type=typeOf(String(name||'').normalize('NFC'));}
  if(!type)return {ok:false,why:'type',trade};
  const deals=[],codes={};let skipped=0,noRegion=0,from='',to='';const seen=new Map();
  for(let i=hi+1;i<rows.length;i++){const r=rows[i],g=k=>has(k)?blank(r[col[k]]):null,ym=String(g('ym')||'').replace(/\D/g,''),dd=toNum(g('day'));
    if(ym.length!==6||!dd||dd>31){skipped++;continue;}
    const sgg=g('sgg')||'';if(!seen.has(sgg))seen.set(sgg,LC.regionOf(REG,sgg));const R=seen.get(sgg);if(!R){noRegion++;continue;}
    const price=toNum(g('price')),dep=toNum(g('dep')),rent=toNum(g('rent'));if(trade==='매매'?!(price>0):dep==null){skipped++;continue;}
    let jibun=g('jibun');if(!jibun&&has('bon')){const b=toNum(g('bon')),u=toNum(g('bu'));if(b)jibun=b+(u?'-'+u:'');}
    if(jibun){const jm=jibun.match(/^(\d{4})-(\d\d)-(\d\d)$/);if(jm)jibun=null;}       /* 엑셀이 번지를 날짜로 바꿔 놓은 칸은 본번 · 부번으로 */
    if(!jibun&&has('bon')){const b=toNum(g('bon')),u=toNum(g('bu'));if(b)jibun=b+(u?'-'+u:'');}
    const date=ym.slice(0,4)+'-'+ym.slice(4)+'-'+pad2(dd),masked=!!jibun&&/\*/.test(jibun);
    const o={type,tradeType:trade,buildingName:type==='단독다가구'||type==='토지'?null:g('name'),contractDate:date,floor:toNum(g('floor')),exclusiveArea:toNum(g('area')),landShareArea:toNum(g('land')),aptDong:g('dongNo'),registryDate:g('reg'),dealType:g('how'),
      buildYear:g('year'),canceled:!!g('cancel'),estimatedHo:null,jibun,jibunMasked:masked,umdNm:R.rest||'',priceMan:null,_c:R.code};
    if(trade==='매매')o.priceMan=price;else{o.depositMan=dep;o.monthlyRentMan=rent>0?rent:null;o.rentKind=rent>0?'월세':'전세';o.contractTerm=(g('term')||'').replace(/(20)?(\d\d)\.?(\d\d)(\.\d\d)?/g,'$2.$3')||null;o.contractKind=g('ckind');o.renewalRightUsed=g('right');o.preDepositMan=toNum(g('pdep'))||null;o.preMonthlyRentMan=toNum(g('prent'))||null;}
    if(type==='단독다가구'){o.houseType=g('house');o.totalFloorArea=toNum(g('tot'));o.plotArea=toNum(g('plot'));if(trade==='전월세')o.contractArea=toNum(g('carea'));}
    if(type==='토지'){o.dealArea=toNum(g('carea'));o.jimok=g('jimok');o.landUse=g('use');o.shareDealing=g('share');o.buildYear=null;}
    deals.push(o);const c=codes[R.code]||(codes[R.code]={n:0,from:date,to:date});c.n++;if(date<c.from)c.from=date;if(date>c.to)c.to=date;if(!from||date<from)from=date;if(date>to)to=date;}
  /* 파일 위쪽에 적힌 조회 기간(「계약일자 : 20260601 ~ 20261223」)이 있으면 그것을 자료 범위로 */
  for(const r of rows.slice(0,hi)){const m=r.join(' ').match(/(20\d\d)[.\-]?(\d\d)[.\-]?(\d\d)\s*~\s*(20\d\d)[.\-]?(\d\d)[.\-]?(\d\d)/);if(m){from=[m[1],m[2],m[3]].join('-');to=[m[4],m[5],m[6]].join('-');break;}}
  return {ok:true,type,trade,deals,skipped,noRegion,codes,from,to};};

/* ---------- 파일로 답하기: 서버(api/tool)와 같은 모양 ---------- */
const sinceOf=(months,now)=>{const d=new Date(now.getFullYear(),now.getMonth()-(months-1),1);return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-01';};
const rowKey=d=>[d.contractDate,d.umdNm,d.jibun,d.buildingName,d.exclusiveArea,d.totalFloorArea,d.dealArea,d.floor,d.priceMan,d.depositMan,d.monthlyRentMan].join('|');
/* 기간이 겹치는 파일을 여러 개 넣어도 두 번 세지 않는다. 한 파일 안의 똑같은 두 줄은 서로 다른 거래로 본다 */
function gather(files,keep){const n=new Map(),out=[];for(const f of files){const here=new Map();for(const d of f.deals){if(!keep(d,f))continue;const k=f.type+f.trade+rowKey(d),c=(here.get(k)||0)+1;here.set(k,c);if(c>(n.get(k)||0)){n.set(k,c);out.push(d);}
      else if(d.canceled||d.registryDate){const old=out.find(x=>!x.canceled&&f.type+f.trade===x.type+x.tradeType&&rowKey(x)===rowKey(d));if(old&&d.canceled)out[out.indexOf(old)]=d;}}}
  return out;}
const strip=d=>{const o=Object.assign({},d);delete o._c;return o;};
LC.coverage=(files,code,types,trades)=>files.filter(f=>f.codes[code]&&types.includes(f.type)&&trades.includes(f.trade));
LC.answerCode=(files,input,now)=>{now=now||new Date();const code=String(input.lawd_cd||''),types=(input.property_types&&input.property_types.length?input.property_types:['아파트']),tt=input.trade_type||'매매',trades=tt==='전체'?['매매','전월세']:[tt],months=Math.min(24,Math.max(1,+input.months||3)),since=sinceOf(months,now);
  const use=LC.coverage(files,code,types,trades);if(!use.length)return null;
  const dong=input.dong?String(input.dong).replace(/\s/g,''):'',deals=gather(use,d=>d._c===code&&d.contractDate>=since&&(!dong||String(d.umdNm||'').replace(/\s/g,'').includes(dong))).sort((a,b)=>a.contractDate<b.contractDate?1:a.contractDate>b.contractDate?-1:0);
  return {query:{lawdCd:code,resolved:null,regionCd:code+'00000'},months,dealCount:deals.length,deals:deals.map(strip),truncated:false,maskedExcluded:0,note:'내 파일',_file:fileInfo(use,code,since,types,trades)};};
LC.answerAddress=(REG,files,input,now)=>{now=now||new Date();const p=LC.parcelOf(REG,input.address);if(!p.code||!p.jibun)return null;
  const types=input.property_types&&input.property_types.length?input.property_types:RT_TYPES,tt=input.trade_type||'전체',trades=tt==='전체'?['매매','전월세']:[tt],months=Math.min(24,Math.max(1,+input.months||12)),since=sinceOf(months,now);
  const use=LC.coverage(files,p.code,types,trades);if(!use.length)return null;const dong=p.dong.replace(/\s/g,'').replace(/(제)?\d+동$/,'동');let masked=0;
  const deals=gather(use,d=>{if(d._c!==p.code||d.contractDate<since||String(d.umdNm||'').replace(/\s/g,'')!==dong)return false;if(d.jibunMasked){masked++;return false;}return d.jibun===p.jibun;}).sort((a,b)=>a.contractDate<b.contractDate?1:-1);
  return {query:{input:input.address,resolved:p.text,regionCd:p.code+'00000',appliedCondition:null},months,dealCount:deals.length,deals:deals.map(strip),truncated:false,maskedExcluded:masked,note:'내 파일',building:{name:(deals.find(d=>d.buildingName)||{}).buildingName||null,registerKind:null,platArea:null},_file:fileInfo(use,p.code,since,types,trades)};};
function fileInfo(use,code,since,types,trades){const from=use.map(f=>f.from).sort()[0],to=use.map(f=>f.to).sort().slice(-1)[0],lack=[];
  for(const t of types)for(const r of trades)if(!(t==='토지'&&r==='전월세')&&!use.some(f=>f.type===t&&f.trade===r))lack.push(t+' '+r);
  return {files:use.length,from,to,short:from>since,since,lack};}

/* ---------- 직접 적은 장부 ---------- */
const PY=3.3058,r2=n=>Math.round(n*100)/100;
/* 「2 201 29.51 1.8억」 처럼 붙여 넣은 줄도 읽게 낱칸을 나눈다 */
LC.cells=line=>String(line).split(/\t|,(?!\d{3}(?:\D|$))|\s*\|\s*|\s{2,}/).map(x=>x.trim());
/* 호별 줄: 호, 층, 전용㎡, 공시가격(원), 대지지분㎡ (뒤 칸은 비워도 된다). 앞에 동이 있으면 「101동 1102」 */
LC.parseUnits=text=>String(text||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{let c=LC.cells(l);if(c.length<2)c=l.split(/\s+/);const m=c[0].match(/^(?:(\S+?)동?\s+)?([가-힣A-Za-z]*\d+)\s*호?$/)||[];if(!m[2])return null;const area=toNum(c[2]);
    return {dong:m[1]||null,ho:m[2],floor:toNum(String(c[1]||'').replace(/층/,'')),floorLabel:c[1]?String(c[1]).replace(/층?$/,'층'):null,area:area||0,officialPrice:toNum(c[3]),share:toNum(c[4])};}).filter(u=>u&&u.area>0);
LC.parseFloors=text=>String(text||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{let c=LC.cells(l);if(c.length<3){const m=l.match(/^(\S+)\s+(.+?)\s+([\d.,]+)\s*㎡?$/);if(m)c=[m[1],m[2],m[3]];}const n=toNum(String(c[0]).replace(/층|지상|지하|지|B/gi,''));if(n==null)return null;const under=/지하|^지|^B/i.test(c[0]);
    return {floor:under?-n:n,floorLabel:(under?'지'+n:n)+'층',purpose:c[1]||null,etcPurpose:c[1]||null,area:toNum(c[2]),structure:null};}).filter(Boolean);
LC.bookBuilding=(e,input)=>{const b=e.b||{},units=LC.parseUnits(b.units).map(u=>({dong:u.dong,ho:u.ho,floor:u.floor,floorLabel:u.floorLabel,area:u.area,purpose:b.purpose||null,_s:u.share,officialPrice:u.officialPrice||null,officialPriceLabel:u.officialPrice?r2(u.officialPrice/1e8)+'억':null,officialPriceYear:u.officialPrice?(+b.priceYear||null):null}));
  const plat=toNum(b.plat),sum=r2(units.reduce((a,u)=>a+u.area,0)),hh=toNum(b.households),whole=units.length&&(!hh||units.length>=hh);
  units.forEach(u=>{const s=u._s||(whole&&plat&&sum?r2(plat*u.area/sum):null);u.estLandShare=s;u.estLandSharePyeong=s!=null?r2(s/PY):null;delete u._s;});
  const ho=String(input.ho||input.unit||'').replace(/\s|호$/g,''),dong=String(input.dong||'').replace(/\s|동$/g,'');let match=null;
  if(ho||input.floor||input.area){const c=units.filter(u=>(!ho||String(u.ho)===ho)&&(!dong||!u.dong||String(u.dong)===dong)&&(!input.floor||u.floor===+input.floor)&&(!input.area||Math.abs(u.area-input.area)<0.6));
    match=c.length?{status:c.length===1?(ho?'exact':'matched'):'candidates',confidence:'직접 적은 장부',candidates:c}:{status:'none',message:'적어 둔 호가 없어요.',candidates:[]};}
  return {query:{input:input.address,resolved:e.addr,regionCd:(e.code||'')+'00000',appliedCondition:ho?{ho}:null},
    building:{name:b.name||null,address:e.addr,roadAddress:b.road||null,registerKind:b.kind||'집합건물',mainPurpose:b.purpose||null,platArea:plat,totArea:toNum(b.tot),households:hh,families:toNum(b.families),floors:{ground:toNum(b.up),underground:toNum(b.under)},approvalDate:String(b.approved||'').replace(/\D/g,'').slice(0,8)||null,structure:b.structure||null,titleCount:1,
      floorTable:LC.parseFloors(b.floors),zoning:b.zone?[{category:'용도지역',name:b.zone,representative:true,etc:null}]:[],primaryZone:b.zone||null,mixedUse:null,violation:b.viol==='Y'?true:b.viol==='N'?false:null},
    unitCount:units.length,sumExclusiveArea:sum,match,units,notes:['장부를 보고 직접 적은 값이에요 ('+e.at+').'],_book:e.at};};
const listOf=s=>String(s||'').split(/[,\n·/]/).map(x=>x.trim()).filter(x=>x&&!/^(해당\s*)?없음$|^[-–]$/.test(x));
/* 비워 둔 칸은 「없음」이 아니라 「모름」이다. _blank 에 담아 화면이 「확인 필요」로 보이게 한다 */
LC.bookParcel=(e,input)=>{const p=e.p||{};return {'성공':true,'주소':input.address,'정제주소':e.addr,'위도':toNum(p.lat),'경도':toNum(p.lng),'용도지역':listOf(p.zone),'용도지구':listOf(p.district),'도시개발':listOf(p.dev),'토지거래허가구역':p.permit||null,'지구단위계획':p.unit||null,'정비구역':listOf(p.redev),'그밖의규제':listOf(p.etc),_book:e.at,_blank:[['용도지구',p.district],['도시개발',p.dev],['정비구역',p.redev]].filter(x=>!String(x[1]||'').trim()).map(x=>x[0])};};

/* ---------- 등기사항증명서 글자 읽기 (AI 없이 규칙으로) ----------
   인터넷등기소에서 내려받은 PDF 의 글자를 순위번호 · 등기목적 · 접수일로 나눈다.
   줄이 그어진(말소된) 표시는 글자에 남지 않으므로 「○번…말소」 등기와 「주요 등기사항 요약」으로 살아 있는 등기를 가린다. */
const RG_RE=/(?:^|\s)(\d{1,3}(?:-\d{1,3})*)\s*(?:\(전\s*[\d\-,\s]+\)\s*)?((?:\d{1,3}(?:-\d{1,3})?(?:\([^)]{0,14}\))?(?:\s*,\s*\d{1,3}(?:-\d{1,3})?(?:\([^)]{0,14}\))?)*\s*번\s*)?[가-힣][가-힣()·,\s]{1,70}?)\s*((?:19|20)\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*제\s*(\d[\d\-]*)\s*호/g;
const RG_KNOWN=/보존|이전|설정|변경|말소|압류|가처분|가등기|경매|신탁|임차권|전세권|지상권|지역권|저당권|회복|경정|파산|회생|금지|환매|질권|귀속/;
const rgKind=(p,b)=>/말소$|말소등기$|말소\(|번.*말소/.test(p)?'말소':/가등기/.test(p)?(/담보\s*가\s*등\s*기|대물\s*(반환|변제)/.test(b)?'담보가등기':'가등기'):/경매개시/.test(p)?'경매개시':/가압류/.test(p)?'가압류':/압류/.test(p)?'압류':/가처분/.test(p)?'가처분':/금지사항/.test(p)?'금지사항':/환매/.test(p)?'환매특약':
  /번.*(변경|경정|이전|질권)|등기명의인표시/.test(p)&&!/소유권(일부)?이전|지분.*이전/.test(p)?'변경':/근저당권|저당권/.test(p)?'근저당':/전세권/.test(p)?'전세권':/임차권/.test(p)?'임차권':/지상권/.test(p)?'지상권':/지역권/.test(p)?'지역권':/소유권보존/.test(p)?'보존':/소유권|지분|합유|귀속/.test(p)?'이전':/신탁/.test(p)?'신탁':/회생|파산/.test(p)?'회생 · 파산':'기타';
const rgNum=s=>+String(s).replace(/[,\s]/g,'');
function rgEntries(sec,gu){const s=' '+sec,hits=[...s.matchAll(RG_RE)].filter(m=>RG_KNOWN.test(m[2].replace(/\s/g,'')));
  return hits.map((m,i)=>{const body=s.slice(m.index+m[0].length,i+1<hits.length?hits[i+1].index:s.length).trim(),purpose=m[2].replace(/\s+/g,'');const kind=rgKind(purpose,body);
    const am=body.match(/(채\s*권\s*최\s*고\s*액|청\s*구\s*금\s*액|전\s*세\s*금|임\s*차\s*보\s*증\s*금|채\s*권\s*액)\s*금?\s*([\d,]{4,})\s*원/),who=body.match(/(근저당권자|저당권자|전세권자|임차권자|가등기권자|지상권자|수탁자|채권자|권리자)\s+(.{2,60}?)(?=\s+(?:\d{6}|\d{3,}|처분청|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|전라|전북|전남|경상|제주|\()|$)/),office=body.match(/처분청\s+(\S+)/);
    const head=purpose.match(/^(.*)번/),targets=head?(head[1].replace(/\([^)]*\)/g,'').match(/\d+(?:-\d+)?/g)||[]):[];
    return {gu,rank:m[1],purpose,kind,date:m[3]+'-'+pad2(m[4])+'-'+pad2(m[5]),no:m[6],body,amount:am?rgNum(am[2]):null,amountLabel:am?am[1].replace(/\s/g,''):'',holder:who?(who[2].replace(/\s*처분청.*$/,'').trim()+(office?' ('+office[1]+')':'')):office?office[1]:'',targets,dead:false,why:''};});}
LC.readRegistry=text=>{let t=String(text||'').replace(/\u00a0/g,' ').replace(/열\s*람\s*일\s*시\s*:?\s*\d{4}\s*년\s*\d+\s*월\s*\d+\s*일\s*\d+\s*시\s*\d+\s*분(\s*\d+\s*초)?/g,m=>' ⟦'+m.replace(/\s+/g,'')+'⟧ ').replace(/\s+/g,' ').trim();
  const issued=(t.match(/(?:열람일시|발급일|발행일|발급확인일)[^\d⟧]{0,8}(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/)||[]).slice(1,4);t=t.replace(/⟦[^⟧]*⟧/g,' ').replace(/순\s*위\s*번\s*호\s*등\s*기\s*목\s*적\s*접\s*수(\s*정\s*보)?/g,' ').replace(/\s+/g,' ');
  const at=re=>{const m=t.match(re);return m?m.index:-1;},gi=at(/【\s*갑\s*구\s*】|\[\s*갑\s*구\s*\]/),ei=at(/【\s*을\s*구\s*】|\[\s*을\s*구\s*\]/),si=at(/주\s*요\s*등\s*기\s*사\s*항\s*요\s*약/);
  if(gi<0&&ei<0)return null;
  const cut=s=>s.split(/-{1,3}\s*이\s*하\s*여\s*백|관\s*할\s*등\s*기\s*소/)[0],end=si>Math.max(gi,ei)?si:t.length;
  const gs=gi<0?'':cut(t.slice(gi,ei>gi?ei:end)),es=ei<0?'':cut(t.slice(ei,gi>ei?gi:end)),sum=si>0?t.slice(si):'';
  const kindM=t.match(/\[\s*(집합건물|건물|토지)\s*\]\s*(.{4,90}?)(?=\s*【|\s*고유번호|\s*표\s*시\s*번|\s*\[|\s*관할|$)/),onlyLive=/현재\s*유효사항/.test(t.slice(0,400)),all=[...rgEntries(gs,'갑'),...rgEntries(es,'을')];
  /* 말소 등기가 가리키는 순위를 지운다 */
  for(const k of all.filter(x=>x.kind==='말소')){const trust=/신탁/.test(k.purpose)&&!/근저당|압류/.test(k.purpose);for(const r of k.targets){for(const x of all){if(x.gu!==k.gu||x===k||x.kind==='말소')continue;if(x.rank!==r&&x.rank.indexOf(r+'-')!==0)continue;if(trust){x.trustDead=true;continue;}if(/^(보존|이전)$/.test(x.kind)&&!/소유권|지분/.test(k.purpose))continue;x.dead=true;x.why=k.rank+'번 등기로 말소 ('+k.date+')';}}}
  /* 요약이 붙어 있으면 요약에 있는 등기만 살아 있는 것으로 본다 */
  let bySummary=false;const live=new Set();
  if(sum){const a=sum.search(/\(\s*을\s*구\s*\)/),sg=a>0?sum.slice(0,a):sum,se=a>0?sum.slice(a):'';for(const [x,g] of [[sg,'갑'],[se,'을']])for(const e of rgEntries(x,g))live.add(g+e.rank);
    const none=/기록사항\s*없음/.test(sum);if(live.size||none){bySummary=true;for(const x of all){if(['말소','변경','보존','이전','신탁','기타'].includes(x.kind))continue;const on=live.has(x.gu+x.rank);if(!on&&!x.dead){x.dead=true;x.why='등기사항 요약에 없음';}else if(on&&x.dead){x.dead=false;x.why='';}}}}
  /* 금액 · 권리자가 바뀐 등기를 원래 등기에 반영 */
  for(const c of all.filter(x=>x.kind==='변경')){const r=c.targets[0]||c.rank.split('-')[0],o=all.find(x=>x.gu===c.gu&&x.rank===r&&x!==c);if(!o)continue;if(c.amount&&/변경|경정/.test(c.purpose)){o.amount=c.amount;o.changed=c.date;}if(/이전/.test(c.purpose)&&c.holder)o.holder=c.holder;}
  const own=all.filter(x=>x.gu==='갑'&&/^(보존|이전)$/.test(x.kind)&&!x.dead);let base=0;own.forEach((x,i)=>{if(/^소유권(보존|이전)$|합유/.test(x.purpose))base=i;});
  const owners=[];for(const x of own.slice(base)){const one=x.body.match(/(?:소\s*유\s*자|수\s*탁\s*자)\s+(.{2,40}?)(?=\s+(?:\d{6}|\d{3,}|\*{3,}|거래가액|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|전라|전북|전남|경상|제주)|$)/);
    if(one)owners.push({name:one[1].trim(),share:'단독',rank:x.rank});for(const m of x.body.matchAll(/지분\s*([\d.]+\s*분의\s*[\d.]+)\s+(.{2,30}?)(?=\s+(?:\d{6}|\d{3,}|지분)|$)/g))owners.push({name:m[2].trim(),share:m[1].replace(/\s+/g,' '),rank:x.rank});}
  const last=own[own.length-1]||null,deal=[...own].reverse().map(x=>x.body.match(/거래가액\s*금?\s*([\d,]+)\s*원/)).find(Boolean);
  const trust=own.length?all.some(x=>x.gu==='갑'&&!x.trustDead&&!x.dead&&own.indexOf(x)>=base&&(x.kind==='신탁'||/신탁원부|수\s*탁\s*자/.test(x.body)||/신탁/.test(x.purpose))):false;
  const burdens=all.filter(x=>!x.dead&&!['말소','변경','보존','이전','신탁','기타'].includes(x.kind)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:rgNum(a.no.split('-')[0])-rgNum(b.no.split('-')[0]));
  /* 말소기준권리: 근저당 · 가압류 · 압류 · 담보가등기 · 경매개시결정 가운데 가장 빠른 것 */
  const baseRight=burdens.find(x=>['근저당','가압류','압류','담보가등기','경매개시'].includes(x.kind))||null;const bi=baseRight?burdens.indexOf(baseRight):-1;
  burdens.forEach((x,i)=>{const keeps=['전세권','임차권','지상권','지역권','가처분','가등기','환매특약'].includes(x.kind);x.fate=x===baseRight?'기준':x.kind==='가처분'&&/철거|토지\s*인도/.test(x.body)?'인수 가능':keeps&&(bi<0||i<bi)?'인수 가능':['금지사항','회생 · 파산','기타'].includes(x.kind)?'확인':'소멸';});
  return {docKind:kindM?kindM[1]:'',addr:kindM?kindM[2].trim():'',issued:issued.length===3?issued[0]+'-'+pad2(issued[1])+'-'+pad2(issued[2]):'',onlyLive,bySummary,entries:all,owners,last,dealPrice:deal?rgNum(deal[1]):null,trust,burdens,baseRight,
    sumMax:burdens.filter(x=>x.kind==='근저당').reduce((a,x)=>a+(x.amount||0),0),sumClaim:burdens.filter(x=>x.kind==='가압류').reduce((a,x)=>a+(x.amount||0),0),noAmount:burdens.filter(x=>x.kind==='근저당'&&!x.amount).length};};

/* ---------- 매물 엑셀 ---------- */
/* 사람이 적은 금액을 만원으로: 9억 8천 · 9.8억 · 98,000 · 980,000,000(원) */
LC.manOf=(v,unit)=>{if(v==null)return null;let s=String(v).replace(/[,\s]/g,'').replace(/^(매매|전세|월세|보증금|보|월)/,'');if(!s)return null;
  const m=s.match(/^(\d+(?:\.\d+)?)억(?:(\d+(?:\.\d+)?)(천|백)?만?원?)?$/);if(m)return Math.round(+m[1]*1e4+(m[2]?+m[2]*(m[3]==='천'?1000:m[3]==='백'?100:1):0));
  const t=s.match(/^(\d+(?:\.\d+)?)(천|백)만?원?$/);if(t)return Math.round(+t[1]*(t[2]==='천'?1000:100));
  const n=s.match(/^(\d+(?:\.\d+)?)(만원?|원)?$/);if(!n)return null;const x=+n[1];return n[2]==='원'||unit==='원'||(!n[2]&&x>=1e7)?Math.round(x/1e4):x;};
const LS_COL=[['kind','거래',['거래','거래종류','거래구분','거래유형','거래형태','매매구분','구분']],['type','종류',['종류','매물종류','매물유형','물건종류','물건유형','유형','용도']],['addr','소재지',['소재지','소재지(지번)','주소','지번주소','지번','위치','물건지','물건소재지']],['name','건물 이름',['건물명','단지명','아파트명','건물','단지','매물명']],['unit','동 · 호',['동·호','동호','동호수','호수','호실','동/호']],['dong_','동',['동','동명']],['ho_','호',['호']],
  ['area','전용면적',['전용면적','전용','전용㎡','면적','실면적','전용면적㎡']],['floor','층',['층','해당층','층/전체층','층수','층/총층']],['rooms','방 · 욕실',['방·욕실','방','방/욕실','방수','룸']],['dir','방향',['방향','향']],['year','준공년도',['준공년도','준공','준공일','건축년도','사용승인','사용승인일','연식']],
  ['price','희망가 · 보증금',['희망가·보증금','희망가','가격','금액','매매가','매가','보증금','전세가','전세금','매매금액','매물가격','보증금/매매가']],['rent','월세',['월세','월차임','차임','임대료','월임대료']],['fee','관리비',['관리비','월관리비']],['move','입주 가능일',['입주가능일','입주','입주일','입주시기']],['park','주차',['주차','주차대수']],
  ['feat','특징',['특징','특징·옵션','옵션','비고','메모','특이사항','설명','장점']],['defect','하자',['하자','하자·수리필요','수리']],['state','현재 점유',['현재점유','점유','현재상태','거주','임차현황']],['status','상태',['상태','진행','진행상태']],['at','접수일',['접수','접수일','등록일','접수일자','날짜','일자']],['who','의뢰인 이름',['의뢰인이름','의뢰인','고객명','성함','성명','이름','소유자','임대인','매도인']],['phone','의뢰인 연락처',['의뢰인연락처','연락처','전화','전화번호','휴대폰','핸드폰','고객연락처','소유자연락처']]];
const lh=s=>String(s==null?'':s).replace(/\s/g,'');
const lsKind=(s,rent)=>/단기/.test(s)?'단기임대':/월|임대(?!차)|렌트/.test(s)&&!/전세/.test(s)?'월세':/전세/.test(s)?(rent?'월세':'전세'):/매/.test(s)?'매매':rent?'월세':'매매';
const lsType=s=>{s=lh(s);for(const [t,re] of [['아파트',/아파트|주상복합|APT/i],['오피스텔',/오피스텔/],['빌라 · 연립',/빌라|연립|다세대|도시형/],['단독 · 다가구',/단독|다가구|상가주택|원룸|주택/],['사무실',/사무/],['상가',/상가|점포|근린|매장/],['공장 · 창고',/공장|창고|지식산업/],['토지',/토지|대지|임야|전답|농지|땅/],['건물',/건물|빌딩|통/]])if(re.test(s))return t;return '';};
/* 표(첫 몇 줄 안에 열 이름) → 매물관리의 매물. {items,cols:[[열 이름, 쓰는 칸]],rest:[안 쓴 열],skipped} · 소재지 열이 없으면 null */
LC.listingRows=rows=>{let hi=-1,col={};for(let i=0;i<Math.min(rows.length,12);i++){const c={},used=new Set();for(const [k,,names] of LS_COL){let j=-1;for(const n of names){j=rows[i].findIndex((h,x)=>!used.has(x)&&(lh(h)===n||lh(h).replace(/[(\[].*$/,'')===n));if(j>=0)break;}if(j>=0){c[k]=j;used.add(j);}}
    if(c.addr!=null&&Object.keys(c).length>=2){hi=i;col=c;break;}}
  if(hi<0)return null;const head=rows[hi].map(h=>String(h==null?'':h).trim()),items=[];let skipped=0;
  const unitOf=k=>/\(\s*원\s*\)|\[원\]/.test(head[col[k]]||'')?'원':'';
  for(const r of rows.slice(hi+1)){const g=k=>col[k]==null?'':String(r[col[k]]==null?'':r[col[k]]).trim(),addr=g('addr');if(!addr){if(r.some(x=>String(x==null?'':x).trim()))skipped++;continue;}
    let priceS=g('price'),rentS=g('rent');const sl=priceS.replace(/\s/g,'').match(/^([^/]+)\/([^/]+)$/);if(sl&&!rentS){priceS=sl[1];rentS=sl[2];}
    const price=LC.manOf(priceS,unitOf('price')),rent=LC.manOf(rentS,unitOf('rent')),fee=LC.manOf(g('fee'),unitOf('fee')),date=v=>{const m=String(v).match(/(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);return m?m[1]+'-'+pad2(m[2])+'-'+pad2(m[3]):/^\d{5}(\.\d+)?$/.test(v)?LC.xlDate(+v):'';};
    const area=(g('area').replace(/,/g,'').match(/\d+(?:\.\d+)?/)||[''])[0],py=/평/.test(g('area'))||/평/.test(head[col.area]||'')&&!/㎡/.test(head[col.area]||''),year=(g('year').match(/(19|20)\d{2}/)||[''])[0],un=g('unit')||[g('dong_')&&g('dong_').replace(/동$/,'')+'동',g('ho_')&&g('ho_').replace(/호$/,'')+'호'].filter(Boolean).join(' ');
    const feat=[g('name')&&!addr.includes(g('name'))?g('name'):'',...g('feat').split(/\r?\n|\s*[;|]\s*/)].map(x=>x.trim()).filter(Boolean),odd=[priceS&&price==null?'가격 메모: '+priceS:'',rentS&&rent==null?'월세 메모: '+rentS:''].filter(Boolean);
    items.push({kind:lsKind(g('kind'),rent),type:lsType(g('type'))||'아파트',typeGuess:!lsType(g('type')),state:/공실|비어/.test(g('state'))?'공실':/임차|세입|세 ?안고/.test(g('state'))?'임차중':'소유자 거주',status:/완료|계약|종료/.test(g('status'))?'완료':/보류|중지/.test(g('status'))?'보류':'진행',at:date(g('at')),addr,unit:un,
      area:area?String(py?Math.round(+area*3.3058*100)/100:+area):'',floor:g('floor'),rooms:g('rooms'),dir:g('dir'),year,price:price!=null?String(price):'',rent:rent?String(rent):'',fee:fee!=null?String(fee):'',move:date(g('move'))||g('move'),park:g('park'),feat:[...feat,...odd].join('\n'),defect:g('defect'),who:g('who'),phone:g('phone')});}
  const used=new Set(Object.values(col));return {items,skipped,cols:LS_COL.filter(c=>col[c[0]]!=null).map(c=>[head[col[c[0]]],c[1]]),rest:head.filter((h,i)=>h&&!used.has(i))};};
/* 매물 목록 → 엑셀 표. safe 이면 의뢰인 이름 · 연락처와 동 · 호, 하자 메모를 뺀다 */
LC.listingSheet=(L,safe)=>{const C=[['접수일','at'],['상태','status'],['거래','kind'],['종류','type'],['소재지','addr'],['동 · 호','unit',1],['전용면적(㎡)','area',0,1],['층 / 전체 층','floor'],['방 · 욕실','rooms'],['방향','dir'],['준공년도','year',0,1],['희망가 · 보증금(만원)','price',0,1],['월세(만원)','rent',0,1],['관리비(만원)','fee',0,1],['입주 가능일','move'],['주차','park'],['현재 점유','state'],['특징','feat'],['하자','defect',1],['의뢰인 이름','who',1],['의뢰인 연락처','phone',1]].filter(c=>!safe||!c[2]);
  return [C.map(c=>c[0]),...L.map(l=>C.map(c=>{const v=l[c[1]];return v==null||v===''?null:c[3]&&isFinite(+v)?+v:String(v);}))];};

/* ---------- 공동중개 공유 링크 ----------
   매물 내용을 주소의 # 뒤에 담는다. # 뒤는 서버로 가지 않으므로 받은 사람의 브라우저에서만 열린다. 앞 글자 1 = 압축, 0 = 그대로 */
const b64u=u8=>{let s='';for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const through=async(u8,stream,max)=>{const rd=new Blob([u8]).stream().pipeThrough(stream).getReader(),out=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;n+=value.length;if(max&&n>max){rd.cancel().catch(()=>{});throw new Error('too_big');}out.push(value);}const r=new Uint8Array(n);let o=0;for(const x of out){r.set(x,o);o+=x.length;}return r;};
const SH=['id','kind','type','region','area','floor','price','rent','feat','at'];
LC.packShare=async d=>{const raw=new TextEncoder().encode(JSON.stringify([1,d.id,[d.office.office,d.office.name,d.office.phone],d.items.map(x=>SH.map(k=>x[k]==null?'':x[k]))]));
  if(typeof CompressionStream==='function')try{return '1'+b64u(await through(raw,new CompressionStream('deflate-raw')));}catch(e){}return '0'+b64u(raw);};
LC.unpackShare=async s=>{try{s=String(s||'');if(!/^[01][\w-]{8,60000}$/.test(s))return null;let u=unb64u(s.slice(1));if(s[0]==='1')u=await through(u,new DecompressionStream('deflate-raw'),400000);
    const j=JSON.parse(new TextDecoder().decode(u));if(!Array.isArray(j)||j[0]!==1||!Array.isArray(j[2])||!Array.isArray(j[3]))return null;
    return {id:String(j[1]||''),office:{office:j[2][0],name:j[2][1],phone:j[2][2]},items:j[3].slice(0,60).filter(Array.isArray).map(r=>Object.fromEntries(SH.map((k,i)=>[k,r[i]])))};}catch(e){return null;}};

root.LC=LC;if(typeof module!=='undefined'&&module.exports)module.exports=LC;
})(typeof window!=='undefined'?window:globalThis);
