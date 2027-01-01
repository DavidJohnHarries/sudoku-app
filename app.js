'use strict';
// ===== Sudoku (killer) solving tool — plain JS, localStorage, no build step =====
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const LS=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},SV=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const RC=i=>`r${Math.floor(i/9)+1}c${i%9+1}`;
const COLOURS=['#fca5a5','#fdba74','#fde047','#86efac','#5eead4','#93c5fd','#c4b5fd','#f9a8d4','#cbd5e1'];
const MAXCOL=4,MAXLET=4;
const LETTERS=['a','b','c','d','e','f','g','★','◆']; // pre-v88 colour-style letters (kept only to migrate old saves)
// v88: letters A–I are first-class marks: big letters (P.bl), and inside corner/centre mark strings, sorted letters first.
const ABC='ABCDEFGHI',MARKS='ABCDEFGHI123456789';
const LK_DIRS={ul:[-1,-1],ur:[-1,1],dl:[1,-1],dr:[1,1]}; // v88 little-killer arrow directions [dRow,dCol]
function normMarks(s){const seen=new Set();for(const ch of String(s||'').toUpperCase())if(MARKS.includes(ch))seen.add(ch);return [...seen].sort((a,b)=>MARKS.indexOf(a)-MARKS.indexOf(b)).join('')}
const isLet=ch=>typeof ch==='string'&&ch.length===1&&ABC.includes(ch);
function oldLetToMarks(s){return normLetters(s).split('').map(ch=>ABC[LETTERS.indexOf(ch)]).join('')}
// v88: normalise big letters / marks and fold old colour-style letters (p.lt: a–g ★ ◆ → A–I, same key) into corner marks.
function migrateLetters(p){const z=()=>Array(81).fill('');
 p.bl=Array.isArray(p.bl)&&p.bl.length===81?p.bl.map(x=>isLet(x)?x:''):z();
 p.cn=Array.isArray(p.cn)&&p.cn.length===81?p.cn.map(normMarks):z();p.mn=Array.isArray(p.mn)&&p.mn.length===81?p.mn.map(normMarks):z();
 if(Array.isArray(p.lt))for(let i=0;i<81;i++)if(p.lt[i]){const m=oldLetToMarks(p.lt[i]);if(m)p.cn[i]=normMarks(p.cn[i]+m)}
 p.lt=z();for(let i=0;i<81;i++)if(p.bl[i]&&((p.givens&&+p.givens[i])||(p.v&&+p.v[i])))p.bl[i]='';return p}
// Feature flags / hooks for later variants (thermometers, arrows, kropki...): add a parser section + a draw layer.
let thSlowDraft=false; // v78 editor: slow flag for the next new thermo
let rbOooDraft=false; // v75 editor: out-of-order flag for the next new renban
const FEATURES={calculator:true,thermo:true,kropki:true,arrows:true,whispers:true,renban:true,rsl:true,zipper:true,palindrome:true,entropic:true,quad:true,xv:true,parity:true,letters:true};
// Colours: up to 4 per cell, drawn in palette order as pie wedges. At most one may be boosted
// (2/3 of the pie; the others share the remaining 1/3 equally). No boost = equal shares.
function normCol(x){
 let ids=[],boost=0;
 if(Array.isArray(x))ids=x;
 else if(x&&typeof x==='object'){ids=x.c||[];boost=x.b||0}
 const seen=new Set(),c=[];
 for(const x of ids){const d=+x;if(d>=1&&d<=9&&!seen.has(d)){seen.add(d);c.push(d)}}
 c.sort((a,b)=>a-b);if(c.length>MAXCOL)c.length=MAXCOL;
 if(!c.includes(boost))boost=0;
 return {c,b:boost}
}
function parseColourToks(toks){
 const s=toks.join('');let boost=0,ids=[];
 for(let i=0;i<s.length;i++){
  if(/[1-9]/.test(s[i])){const d=+s[i];ids.push(d);if(s[i+1]==='*'){boost=d;i++}}
 }
 return normCol({c:ids,b:boost})
}
function fmtColour(o){o=normCol(o);return o.c.map(d=>o.b===d?d+'*':String(d)).join(' ')}
function normLetters(s){const seen=new Set(),out=[];for(const ch of String(s||'')){if(LETTERS.includes(ch)&&!seen.has(ch)){seen.add(ch);out.push(ch)}}
 out.sort((a,b)=>LETTERS.indexOf(a)-LETTERS.indexOf(b));if(out.length>MAXLET)out.length=MAXLET;return out.join('')}
function fmtLetters(s){return normLetters(s).split('').join(' ')}
const SAMPLE=`SUDOKU v1
name Sample killer
givens .................................................................................
cage 19 r1c1 r2c1 r3c1
cage 15 r1c2 r1c3 r2c2 r3c2
cage 20 r1c4 r2c3 r2c4
cage 12 r1c5 r1c6 r2c6
cage 8 r1c7 r2c7
cage 12 r1c8 r1c9 r2c8
cage 5 r2c5
cage 8 r2c9
cage 11 r3c3 r3c4 r4c3
cage 10 r3c5 r4c5
cage 6 r3c6
cage 23 r3c7 r4c7 r5c7 r6c6 r6c7
cage 12 r3c8 r4c8
cage 20 r3c9 r4c9 r5c8 r5c9
cage 17 r4c1 r4c2
cage 2 r4c4
cage 14 r4c6 r5c5 r5c6
cage 15 r5c1 r6c1 r6c2
cage 4 r5c2
cage 8 r5c3 r6c3
cage 15 r5c4 r6c4
cage 4 r6c5
cage 9 r6c8 r7c8
cage 10 r6c9 r7c9
cage 20 r7c1 r7c2 r8c2
cage 23 r7c3 r7c4 r8c3 r8c4
cage 18 r7c5 r8c5 r9c4 r9c5
cage 10 r7c6 r7c7
cage 6 r8c1 r9c1 r9c2
cage 7 r8c6
cage 30 r8c7 r8c8 r9c6 r9c7 r9c8
cage 8 r8c9 r9c9
cage 4 r9c3`;

// ---------- Puzzle format (see README) ----------
// v98: canonical interior edge keys ('h-r-c' for r in 0..7, c in 0..8; 'v-r-c' for r in 0..8, c in 0..7) for Chaos Construction given borders & Pen marks.
function parseEdgeKey(t){const m=/^([hv])-([0-8])-([0-8])$/i.exec(String(t||'').trim());if(!m)return '';const k=m[1].toLowerCase(),r=+m[2],c=+m[3];return (k==='h'&&r<=7)||(k==='v'&&c<=7)?(k+'-'+r+'-'+c):''}
function edgeKeyFromCells(a,b){if(a<0||b<0||a>80||b>80)return '';const r1=Math.floor(a/9),c1=a%9,r2=Math.floor(b/9),c2=b%9;if(r1===r2&&Math.abs(c1-c2)===1)return 'v-'+r1+'-'+Math.min(c1,c2);if(c1===c2&&Math.abs(r1-r2)===1)return 'h-'+Math.min(r1,r2)+'-'+c1;return ''}
function edgeCellsFromKey(k){const m=/^([hv])-(\d)-(\d)$/.exec(k||'');if(!m)return null;const r=+m[2],c=+m[3];return m[1]==='h'?[r*9+c,(r+1)*9+c]:[r*9+c,r*9+c+1]}
function normBorders(arr){const s=new Set();for(const x of arr||[]){const k=parseEdgeKey(x);if(k)s.add(k)}return [...s].sort()}
function normPen(x){const b=new Set(),cx=new Set(),g=new Set(),dd=new Set();if(x&&typeof x==='object'){for(const e of x.b||[]){const k=parseEdgeKey(e);if(k)b.add(k)}for(const e of x.x||[]){const k=parseEdgeKey(e);if(k&&!b.has(k))cx.add(k)}for(const e of x.g||[]){const k=parseEdgeKey(e);if(k&&!b.has(k)&&!cx.has(k))g.add(k)}for(const e of x.d||[]){const k=parseEdgeKey(e);if(k&&!b.has(k)&&!cx.has(k)&&!g.has(k))dd.add(k)}}return {b:[...b].sort(),x:[...cx].sort(),g:[...g].sort(),d:[...dd].sort()}} // v112: d = dotted (tentative) loop lines // v99: g = green same-region links
function normRegions(t){t=String(t||'').replace(/[\s|]/g,'');return t.length===81&&/^[1-9]+$/.test(t)?t:''}
function blankPuzzle(name){return {id:uid(),name:name||'Untitled',author:'',rules:'',givens:Array(81).fill(0),sol:null,cages:[],thermos:[],arrows:[],circles:[],whispers:[],betweens:[],renbans:[],rsls:[],zippers:[],palindromes:[],lockouts:[],entropics:[],modulars:[],nabners:[],quads:[],xsums:[],sandwich:[],lk:[],kropki:[],kropkiNeg:false,antiknight:false,diagonal:'',chaos:false,borders:[],regions:'',whisperloop:false,loop:[],xv:[],xvNegX:false,xvNegV:false,mod3Edges:false,parity:Array(81).fill(''),tips:[],tipReveal:1,v:Array(81).fill(0),cn:Array(81).fill(''),mn:Array(81).fill(''),col:Array.from({length:81},()=>({c:[],b:0})),lt:Array(81).fill(''),bl:Array(81).fill(''),pen:{b:[],x:[],g:[],d:[]},time:0,solved:false,extra:[],groups:{},lineSums:{},updated:Date.now(),added:Date.now()}}
function parseCell(t){const m=/^r([1-9])c([1-9])$/i.exec(t);return m?(m[1]-1)*9+(m[2]-1):-1}
function parseGrid81(s){s=s.replace(/[\s|]/g,'');if(s.length!==81||/[^.0-9]/.test(s))return null;return [...s].map(ch=>ch==='.'?0:+ch)}
function parsePuzzle(text){
 const lines=text.replace(/\r/g,'').split('\n');const errs=[],p=blankPuzzle();let i=0;
 while(i<lines.length&&!lines[i].trim())i++;
 const hdr=(lines[i]||'').trim().split(/\s+/);
 if(hdr[0].toUpperCase()!=='SUDOKU'||!/^v\d+$/i.test(hdr[1]||''))return {errs:['First line must be "SUDOKU v1"']};
 const ver=+hdr[1].slice(1);if(ver>1)errs.push(`Note: format v${ver} is newer than this app (v1); unknown lines are kept but ignored.`);
 const cageByAnchor={},pend=[];
 for(i++;i<lines.length;i++){
  let raw=lines[i];const ln=i+1;const au=/^#\s*Author:\s*(.+)$/i.exec(raw.trim());if(au&&au[1].trim()&&!p._au)p.author=au[1].trim();if(/^author\s/i.test(raw.trim()))p._au=1;
  const line=raw.replace(/#.*$/,'').trim();if(!line)continue;
  const sp=line.indexOf(' ');const kw=(sp<0?line:line.slice(0,sp)).toLowerCase(),rest=sp<0?'':line.slice(sp+1).trim();
  const toks=rest.split(/\s+/).filter(Boolean);
  const grabGrid=()=>{let s=rest;while(s.replace(/[\s|]/g,'').length<81&&i+1<lines.length&&/^[\s.0-9|]+$/.test(lines[i+1])&&lines[i+1].trim()){i++;s+=lines[i]}return parseGrid81(s)};
  if(kw==='tip'){const t=raw.trim().slice(3).trim();if(t)p.tips.push(t);continue}
  if(kw==='difficulty'||kw==='rating'){const d=parseFloat(toks[0]);if(d>=0.5&&d<=5)p.difficulty=Math.round(d*2)/2;else errs.push(`Line ${ln}: difficulty must be a number from 0.5 to 5, e.g. "difficulty 2" or "difficulty 1.5"`);continue} // v87
  if(kw==='author'){const a=raw.trim().slice(6).trim();if(a)p.author=a;continue} // v79: byline for the rules card (keeps '#')
  if(kw==='rules'){const t=raw.trim().slice(5).trim();if(t)p.rules=p.rules?p.rules+' '+t:t;continue} // v79: author's own rules wording (overrides the generated paragraph); several lines join with a space // v28: tips keep the full raw text, '#' included
  if(kw==='name'){const nm=raw.trim().slice(4).trim();p.name=nm||rest||p.name} // v64: names keep '#' (e.g. 'Generated #57960 · Killer')
  else if(kw==='givens'||kw==='values'||kw==='solution'){const g=grabGrid();if(!g){errs.push(`Line ${ln}: ${kw} needs 81 characters of 1-9 or . (0 also = empty)`);continue}if(kw==='givens')p.givens=g;else if(kw==='values')p.v=g;else p.sol=g}
  else if(kw==='cage'){let sum=null,cells;
   if(!toks.length){errs.push(`Line ${ln}: expected "cage SUM r1c1 r1c2 ..." or "cage r1c1 r1c2 ..." (no total)`);continue}
   if(/^[rR]\d/.test(toks[0])||toks[0]==='-'||toks[0]==='.')cells=toks.filter(t=>t!=='-'&&t!=='.').map(parseCell);
   else{sum=+toks[0];cells=toks.slice(1).map(parseCell);if(!Number.isInteger(sum)||sum<1||sum>45){errs.push(`Line ${ln}: expected "cage SUM r1c1 r1c2 ..." or "cage r1c1 r1c2 ..." (no total)`);continue}}
   if(!cells.length||cells.some(c=>c<0)){errs.push(`Line ${ln}: expected "cage SUM r1c1 r1c2 ..." or "cage r1c1 r1c2 ..." (no total)`);continue}
   const cg={sum,cells:[...new Set(cells)].sort((a,b)=>a-b),elim:[]};p.cages.push(cg);cageByAnchor[cg.cells[0]]=cg}
  else if(kw==='thermo'||kw==='slow-thermo'||kw==='slowthermo'){const slow=kw!=='thermo'||/^slow$/i.test(toks[0]||'');const cs=(kw==='thermo'&&slow?toks.slice(1):toks).map(parseCell);
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "thermo BULB r1c2 r1c3 ..." (2+ cells, bulb first)`);continue}
   const why=thermoProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.thermos.push(slow?{cells:cs,slow:true}:{cells:cs})}
  else if(kw==='whisper'||kw==='whispers'||kw==='gw'){const cs=toks.map(parseCell);
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "whisper r1c1 r1c2 r2c3 ..." (2+ cells in order along the line)`);continue}
   const why=whisperProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.whispers.push({cells:cs})}
  else if(kw==='between'||kw==='betweens'||kw==='btw'){const cs=toks.map(parseCell);
   if(cs.length<3||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "between r1c1 r1c2 ... r3c3" (3+ cells along the line; the first and last are the circles)`);continue}
   const why=betweenProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.betweens.push({cells:cs})}
  else if(kw==='renban'){const ooo=/^(ooo|out-of-order)$/i.test(toks[0]||''),xx=!ooo&&/^(x|cross)$/i.test(toks[0]||'');const cs=(ooo||xx?toks.slice(1):toks).map(parseCell); // v112: 'renban x' = a renban X (two crossing diagonals; all its cells together are consecutive)
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "renban r1c1 r1c2 r2c3 ..." (2+ cells in order along the line)`);continue}
   const why=xx?renbanXProblem(cs):renbanProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.renbans.push(ooo?{cells:cs,elim:[],ooo:true}:xx?{cells:cs,elim:[],x:true}:{cells:cs,elim:[]})}
  else if(kw==='zipper'||kw==='zippers'||kw==='zip'){const cs=toks.map(parseCell);
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "zipper r1c1 r1c2 ..."`);continue}
   const why=zipperProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.zippers.push({cells:cs})}
  else if(kw==='sandwich'||kw==='sandwiches'){ // v87: sandwich left|right|top|bottom N SUM (N = row for left/right, column for top/bottom)
   const side=(toks[0]||'').toLowerCase(),n=parseInt(toks[1]),sum=parseInt(toks[2]);
   const sd={l:'left',r:'right',t:'top',b:'bottom'}[side[0]];
   const sd2=['left','right','top','bottom'].includes(side)?side:(side.length===1?sd:null);
   if(!sd2||!(n>=1&&n<=9)||!(sum>=0&&sum<=35)||toks.length<3){errs.push(`Line ${ln}: expected "sandwich left|right|top|bottom N SUM" (N 1–9, sum 0–35)`);continue}
   p.sandwich=p.sandwich||[];p.sandwich.push({side:sd2,n,sum})}
  else if(kw==='littlekiller'||kw==='little-killer'||kw==='lk'){ // v88: littlekiller rRcC DIR SUM — rRcC is the clue's spot outside the grid (row or column 0 or 10), DIR ul|ur|dl|dr
   const m=/^r(\d{1,2})c(\d{1,2})$/i.exec(toks[0]||''),dir=(toks[1]||'').toLowerCase(),sum=+toks[2];
   const r=m?+m[1]:-1,c=m?+m[2]:-1,D=LK_DIRS[dir];
   const out=r>=0&&r<=10&&c>=0&&c<=10&&(r===0||r===10||c===0||c===10);
   if(!m||!D||!out||!(r+D[0]>=1&&r+D[0]<=9&&c+D[1]>=1&&c+D[1]<=9)||!Number.isInteger(sum)||sum<1||sum>81){errs.push(`Line ${ln}: expected "littlekiller r10c0 ur SUM" (a spot just outside the grid, a direction ul/ur/dl/dr pointing into it, and the sum)`);continue}
   p.lk=p.lk||[];p.lk.push({r,c,d:dir,sum})}
  else if(kw==='xsum'||kw==='xsums'||kw==='x-sum'||kw==='x-sums'){ // v85: xsum left|right|top|bottom N SUM (N = row for left/right, column for top/bottom)
   const side=(toks[0]||'').toLowerCase(),n=parseInt(toks[1]),sum=parseInt(toks[2]),sd={l:'left',r:'right',t:'top',b:'bottom'}[side[0]];
   if(!['left','right','top','bottom'].includes(side)&&!(side.length===1&&sd)){errs.push(`Line ${ln}: expected "xsum left|right|top|bottom N SUM"`);continue}
   const sd2=['left','right','top','bottom'].includes(side)?side:sd;
   if(!(n>=1&&n<=9)||!(sum>=1&&sum<=45)||toks.length<3){errs.push(`Line ${ln}: expected "xsum left|right|top|bottom N SUM" (N 1–9, sum 1–45)`);continue}
   p.xsums=p.xsums||[];p.xsums.push({side:sd2,n,sum})}
  else if(kw==='quad'||kw==='quadruple'||kw==='quads'){const c=parseCell(toks[0]||''),ds=toks.slice(1).map(Number);
   if(c<0||c%9>7||c>=72||!ds.length||ds.length>4||ds.some(d=>!(d>=1&&d<=9))){errs.push(`Line ${ln}: expected "quad r1c1 4 5" (the circle's top-left cell, then 1–4 digits)`);continue}
   p.quads.push({tl:c,ds:ds.sort((a,b)=>a-b)})}
  else if(kw==='entropic'||kw==='entropy'||kw==='ent'){const cs=toks.map(parseCell);
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "entropic r1c1 r1c2 r1c3 ..." (cells in order along the line)`);continue}
   const why=entropicProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.entropics.push({cells:cs})}
  else if(kw==='modular'||kw==='modulars'||kw==='modular-line'){const cs=toks.map(parseCell); // v112 modular line
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "modular r1c1 r1c2 r1c3 ..." (cells in order along the line)`);continue}
   const why=modularProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.modulars=p.modulars||[];p.modulars.push({cells:cs})}
  else if(kw==='nabner'||kw==='nabners'||kw==='nabner-line'){const cs=toks.map(parseCell); // v103 Nabner line: nabner r1c1 r1c2 ... (cells in order along the line)
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "nabner r1c1 r1c2 ..." (cells in order along the line)`);continue}
   const why=nabnerProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.nabners=p.nabners||[];p.nabners.push({cells:cs})}
  else if(kw==='palindrome'||kw==='palindromes'||kw==='pal'){const cs=toks.map(parseCell);
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "palindrome r1c1 r1c2 ..."`);continue}
   const why=palindromeProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.palindromes.push({cells:cs})}
  else if(kw==='lockout'||kw==='lockouts'||kw==='lockout-line'){const cs=toks.map(parseCell); // v90 lockout line: lockout r1c1 r1c2 ... (diamond endpoints first and last)
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "lockout r1c1 r1c2 ..."`);continue}
   const why=zipperProblem(cs);if(why)errs.push(`Line ${ln}: ${why.replace('zipper','lockout')} (kept anyway)`);p.lockouts=p.lockouts||[];p.lockouts.push({cells:cs})}
  else if(kw==='rsl'||kw==='regionsum' ||kw==='region-sum'||kw==='region_sum'){const cs=toks.map(parseCell);
   if(cs.length<2||cs.some(c=>c<0)){errs.push(`Line ${ln}: expected "rsl r1c1 r1c2 r2c3 ..." (2+ cells in order along the line)`);continue}
   const why=rslProblem(cs);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.rsls.push({cells:cs})}
  else if(kw==='arrow'){const parts=[],cur=[];for(const t of toks){if(t==='|'){parts.push(cur.splice(0,cur.length))}else cur.push(t)}parts.push(cur);
   const first=parts[0]||[],gt=first.indexOf('>'),circ=(gt>=0?first.slice(0,gt):first.slice(0,1)).map(parseCell),sh=(gt>=0?first.slice(gt+1):first.slice(1)).map(parseCell);
   const forks=parts.slice(1).map(p=>p.filter(t=>t!=='>').map(parseCell));
   if(!circ.length||circ.length>3||!sh.length||circ.some(c=>c<0)||sh.some(c=>c<0)||forks.some(f=>!f.length||f.some(c=>c<0))){errs.push(`Line ${ln}: expected "arrow CIRCLE r1c2 r1c3 ..." (circle first, then the shaft to the arrowhead; a 2–3 cell circle: "arrow r1c1 r1c2 > r2c3 ..."; extra shafts: " ... | r2c6 r3c6")`);continue}
   const a={cells:[...circ,...sh],b:circ.length,forks,elim:[]},why=arrowProblem(a);if(why)errs.push(`Line ${ln}: ${why} (kept anyway)`);p.arrows.push(a)}
  else if(kw==='circle'||kw==='circles'){const cs=toks.map(parseCell); // v101: standalone circle clues (sight circles), drawn like an arrow bulb
   if(!cs.length||cs.some(c=>c<0)){errs.push('Line '+ln+': expected "circle r1c1 [r2c3 ...]"');continue}
   p.circles=p.circles||[];for(const c of cs)if(!p.circles.includes(c))p.circles.push(c)}
  else if(kw==='kropki'){const t=(toks[0]||'').toLowerCase(),a=parseCell(toks[1]||''),b=parseCell(toks[2]||'');
   if(!(t==='w'||t==='b')||a<0||b<0||toks.length!==3){errs.push(`Line ${ln}: expected "kropki w r1c1 r1c2" (w = white, b = black)`);continue}
   if(!orthAdj(a,b)){errs.push(`Line ${ln}: kropki cells ${RC(a)} and ${RC(b)} must share an edge`);continue}
   setDot(p,a,b,t)}
  else if(kw==='kropki-negative'||kw==='kropkinegative')p.kropkiNeg=true;
  else if(kw==='mod3-edges'||kw==='mod3edges')p.mod3Edges=true;
  else if(kw==='diagonal'||kw==='diagonals'||kw==='x-sudoku'){const d=normDiag(toks[0]||'both');if(!d){errs.push(`Line ${ln}: expected "diagonal" (both), "diagonal down" (r1c1–r9c9) or "diagonal up" (r9c1–r1c9)`);continue}p.diagonal=d} // v77: global rule, digits on the marked diagonal(s) do not repeat
  else if(kw==='antiknight'||kw==='anti-knight')p.antiknight=true; // v70: global rule, identical digits may not be a chess knight's move apart
  else if(kw==='chaos'||kw==='chaos-construction'||kw==='chaos_construction')p.chaos=true; // v98: Chaos Construction (regionless 9x9 grid, row/col rules only)
  else if(kw==='border'||kw==='borders'){ // v98: given region borders ('border r5c2 r5c3' or 'border v-4-1 h-6-4 ...')
   if(toks.length===2&&/^r[1-9]c[1-9]$/i.test(toks[0])&&/^r[1-9]c[1-9]$/i.test(toks[1])){
    const k=edgeKeyFromCells(parseCell(toks[0]),parseCell(toks[1]));if(!k){errs.push('Line '+ln+': border cells must share an edge');continue}p.borders.push(k)
   }else{let ok=true;for(const t of toks){const k=parseEdgeKey(t);if(!k){ok=false;break}p.borders.push(k)}if(!ok||!toks.length){errs.push('Line '+ln+': expected "border r1c1 r1c2" or "border h-0-0 ..."');continue}}
   p.borders=normBorders(p.borders)}
  else if(kw==='regions'){const t=normRegions(rest);if(t)p.regions=t;else errs.push('Line '+ln+': regions must be 81 digits 1–9')}
  else if(kw==='cagerepeat')p.cagerepeat=true; // v108: digits may repeat within a cage if normal sudoku rules allow it
  else if(kw==='whisperloop'||kw==='whisper-loop'||kw==='whisper_loop')p.whisperloop=true; // v106: Whisper Loop (a single non-orthogonally-touching loop with German whisper steps; circles count their box segment)
  else if(kw==='loopedges'||kw==='loop-edges'||kw==='loop'){ // v106: the verified loop's edges ('loopedges r1c1 r1c2 r1c1 r2c1 ...' or 'loopedges v-0-0 h-0-0 ...'), used by ✓ Test on drawn Pen green links
   const ks=[];let ok=true;
   if(toks.length&&toks.every(t=>/^r[1-9]c[1-9]$/i.test(t))){if(toks.length%2)ok=false;for(let q=0;ok&&q<toks.length;q+=2){const k=edgeKeyFromCells(parseCell(toks[q]),parseCell(toks[q+1]));if(!k)ok=false;else ks.push(k)}}
   else{for(const t of toks){const k=parseEdgeKey(t);if(!k){ok=false;break}ks.push(k)}}
   if(!ok||!toks.length){errs.push('Line '+ln+': expected "loopedges r1c1 r1c2 ..." (pairs of cells sharing an edge) or "loopedges v-0-0 h-0-0 ..."');continue}
   p.loop=[...new Set([...(p.loop||[]),...ks])].sort()} // v107: loopedges alone no longer implies the Whisper Loop rules (e.g. Polarity Loop)
  else if(kw==='pen-b'||kw==='penb'||kw==='pen-x'||kw==='penx'||kw==='pen-g'||kw==='peng'||kw==='pen-d'||kw==='pend'){const dst=(kw==='pen-b'||kw==='penb')?'b':(kw==='pen-x'||kw==='penx')?'x':(kw==='pen-d'||kw==='pend')?'d':'g';for(const t of toks){const k=parseEdgeKey(t);if(k)p.pen[dst].push(k)}p.pen=normPen(p.pen)}
  else if(kw==='xv'){const t=(toks[0]||'').toLowerCase(),a=parseCell(toks[1]||''),b=parseCell(toks[2]||'');
   if(!(t==='x'||t==='v')||a<0||b<0||toks.length!==3){errs.push(`Line ${ln}: expected "xv x r1c1 r1c2" or "xv v r1c1 r1c2"`);continue}
   if(!orthAdj(a,b)){errs.push(`Line ${ln}: XV cells ${RC(a)} and ${RC(b)} must share an edge`);continue}
   setXV(p,a,b,t)}
  else if(kw==='xv-negative'||kw==='xvnegative'){const t=(toks[0]||'').toLowerCase();
   if(!t||t==='xv'||t==='both'){p.xvNegX=true;p.xvNegV=true}
   else if(t==='x')p.xvNegX=true;
   else if(t==='v')p.xvNegV=true;
   else{errs.push(`Line ${ln}: expected "xv-negative", "xv-negative x" or "xv-negative v"`);continue}}
  else if(kw==='odd'||kw==='even'){const mark=kw==='odd'?'o':'e';
   if(!toks.length){errs.push(`Line ${ln}: expected "${kw} r1c1 r1c2 ..."`);continue}
   p.parity=p.parity||Array(81).fill('');
   for(const t of toks){const c=parseCell(t);if(c<0){errs.push(`Line ${ln}: expected "${kw} r1c1 r1c2 ..."`);continue}p.parity[c]=mark}}
  else if(kw==='colour'||kw==='color'){const c=parseCell(toks[0]||'');
   if(c<0){errs.push(`Line ${ln}: expected "${kw} r1c1 COLOURS"`);continue}
   p.col[c]=parseColourToks(toks.slice(1))}
  else if(kw==='letter'||kw==='letters'){const c=parseCell(toks[0]||'');
   if(c<0){errs.push(`Line ${ln}: expected "letter r1c1 A" (a big letter A–I)`);continue}
   const t=toks.slice(1).join('');
   if(t.length===1&&isLet(t)){p.bl=p.bl||Array(81).fill('');p.bl[c]=t} // v88 big letter
   else{const m=oldLetToMarks(t);if(m)p.cn[c]=normMarks((p.cn[c]||'')+m)}} // pre-v88 colour letters → corner letters
  else if(kw==='corner'||kw==='centre'||kw==='center'){const c=parseCell(toks[0]||''),d=normMarks(toks.slice(1).join(''));
   if(c<0){errs.push(`Line ${ln}: expected "${kw} r1c1 DIGITS"`);continue}
   if(kw==='corner')p.cn[c]=normMarks((p.cn[c]||'')+d);else p.mn[c]=normMarks((p.mn[c]||'')+d)}
  else if(kw==='elim'||kw==='groupsum'||kw==='linesum')pend.push([ln,toks,kw]);
  else if(kw==='time'){p.time=Math.max(0,parseInt(toks[0])||0)}
  else if(kw==='tipreveal'){p.tipReveal=Math.max(1,parseInt(toks[0])||1)}
  else if(kw==='zipsum'){const c=parseCell(toks[0]||''),z=p.zippers.find(x=>x.cells[0]===c),tot=parseInt(toks[1]);if(!z){errs.push(`Line ${ln}: "zipsum" must name a zipper line's first cell`);continue}if(!(tot>=1&&tot<=18)){errs.push(`Line ${ln}: expected "zipsum r1c1 TOTAL"`);continue}z.total=tot}
  else if(kw==='rslsum'){const c=parseCell(toks[0]||''),r=p.rsls.find(x=>x.cells[0]===c),t=parseInt(toks[1]);if(!r){errs.push(`Line ${ln}: "rslsum" must name a region-sum line's first cell`);continue}if(!(t>=1&&t<=45)){errs.push(`Line ${ln}: expected "rslsum r1c1 SUM"`);continue}r.total=t}
  else if(kw==='solved')p.solved=true;
  else {p.extra.push(raw.trim());if(!errs.some(e=>e.includes(`"${kw}"`)))errs.push(`Note: "${kw}" lines aren't supported yet; kept and ignored.`)}
 }
 for(const [ln,toks,kw] of pend){const bm=/^box([1-9])$/i.exec(toks[0]||'');
  if(bm){const G=groupOf(p,bm[1]-1);if(!G){errs.push(`Line ${ln}: box${bm[1]} has no uncaged cells`);continue}const g=ensureGroup(p,G);
   if(kw==='groupsum'){const n=parseInt(toks[1]);if(n>=1&&n<=45&&!G.derived){if(g.bySum&&g.bySum[n]){g.elim=g.bySum[n];delete g.bySum[n]}g.sum=n}}else sumMemParse(g,toks.slice(1));continue}
  if(kw==='elim'&&/^xv$/i.test(toks[0]||'')){const a=parseCell(toks[1]||''),b=parseCell(toks[2]||''),k=a>=0&&b>=0?xvAt(p,a,b):-1;if(k<0){errs.push(`Line ${ln}: "elim xv" must name the two cells of an X or V`);continue}
   p.xv[k].elim=toks.slice(3).filter(t=>/^[1-9]{2}$/.test(t));continue}
  if(kw==='elim'&&/^kropki$/i.test(toks[0]||'')){const a=parseCell(toks[1]||''),b=parseCell(toks[2]||''),k=a>=0&&b>=0?dotAt(p,a,b):-1;if(k<0){errs.push(`Line ${ln}: "elim kropki" must name the two cells of a dot`);continue}
   p.kropki[k].elim=toks.slice(3).filter(t=>/^[1-9]{2}$/.test(t));continue}
  if(kw==='elim'&&/^renban$/i.test(toks[0]||'')){const c=parseCell(toks[1]||''),r=p.renbans.find(x=>x.cells[0]===c);if(!r){errs.push(`Line ${ln}: "elim renban" must name a renban's first cell`);continue}
   r.elim=toks.slice(2).filter(t=>/^[1-9]+$/.test(t));continue}
  if(kw==='elim'&&/^arrow$/i.test(toks[0]||'')){const c=parseCell(toks[1]||''),a=p.arrows.find(x=>x.cells[0]===c);if(!a){errs.push(`Line ${ln}: "elim arrow" must name an arrow's circle cell`);continue}
   a.elim=toks.slice(2).filter(t=>/^\d+(:[1-9](\+[1-9])*)?$/.test(t));continue}
  if(kw==='elim'&&/^rsl$/i.test(toks[0]||'')){const c=parseCell(toks[1]||''),r=p.rsls.find(x=>x.cells[0]===c);if(!r){errs.push(`Line ${ln}: "elim rsl" must name a region-sum line's first cell`);continue}
   r.elim=r.elim||{};for(const t of toks.slice(2)){const neu=/^(\d+):(\d+):([1-9]+)$/.exec(t);if(neu){const sm=neu[1],si=+neu[2]-1;if(si<0)continue;const slot=r.elim[sm]=r.elim[sm]&&!Array.isArray(r.elim[sm])?r.elim[sm]:{};(slot[si]=slot[si]||[]).push(neu[3])}}continue}
  if(kw==='elim'&&/^zipper$/i.test(toks[0]||'')){const c=parseCell(toks[1]||''),z=p.zippers.find(x=>x.cells[0]===c);if(!z){errs.push(`Line ${ln}: "elim zipper" must name a zipper line's first cell`);continue}
   z.elim=z.elim||{};for(const t of toks.slice(2)){const neu=/^(\d+):(\d+):([1-9]+)$/.exec(t);if(neu){const sm=neu[1],pi=+neu[2]-1;if(pi<0)continue;const slot=z.elim[sm]=z.elim[sm]&&!Array.isArray(z.elim[sm])?z.elim[sm]:{};(slot[pi]=slot[pi]||[]).push(neu[3])}}continue}
  if(kw==='linesum'||(kw==='elim'&&/^line$/i.test(toks[0]||''))){
   const src=kw==='elim'?toks.slice(1):toks,cells=[],rest=[];
   for(const t of src){const c=parseCell(t);if(c>=0)cells.push(c);else rest.push(t)}
   const uniq=[...new Set(cells)].sort((a,b)=>a-b);
   const onLine=uniq.length>=2&&(uniq.every(i=>Math.floor(i/9)===Math.floor(uniq[0]/9))||uniq.every(i=>i%9===uniq[0]%9));
   const inCage=uniq.length>=2&&p.cages.some(c=>uniq.every(i=>c.cells.includes(i)));
   const bx=i=>Math.floor(i/27)*3+Math.floor(i%9/3),inBox=uniq.length>=2&&uniq.every(i=>bx(i)===bx(uniq[0]));
   if(!onLine&&!inCage&&!inBox){errs.push(`Line ${ln}: expected "${kw==='linesum'?'linesum SUM r1c1 r1c2 ...':'elim line r1c1 r1c2 ... COMBOS'}" (cells must share a row, a column, a box, or a cage)`);continue}
   if(kw==='linesum'){const n=parseInt(rest[0]);if(!(n>=1&&n<=45)||rest.length!==1){errs.push(`Line ${ln}: expected "linesum SUM r1c1 r1c2 ..."`);continue}
    if(uniq.length<9){p.lineSums=p.lineSums||{};const L=p.lineSums[uniq.join(',')]=p.lineSums[uniq.join(',')]||{sum:null,elim:[]};if(L.bySum&&L.bySum[n]){L.elim=L.bySum[n];delete L.bySum[n]}L.sum=n}}
   else{p.lineSums=p.lineSums||{};const L=p.lineSums[uniq.join(',')]=p.lineSums[uniq.join(',')]||{sum:null,elim:[]};sumMemParse(L,rest)}
   continue}
  if(kw==='groupsum'){errs.push(`Line ${ln}: expected "groupsum boxN SUM"`);continue}
  const c=parseCell(toks[0]||'');const cg=cageByAnchor[c];if(!cg){errs.push(`Line ${ln}: elim must name a cage's top-left cell`);continue}cg.elim=toks.slice(1).filter(t=>/^[1-9]+$/.test(t))}
 for(let k=0;k<81;k++)if(p.givens[k])p.v[k]=0;delete p._au;
 return {p,errs};
}
// Kropki dots: {t:'w'|'b',a,b} with a<b orthogonal neighbours (b=a+1 or a+9). One dot per edge.
// White = consecutive, black = one digit is double the other (1–2 satisfies either).
// kropkiNeg: all dots are given, so neighbours without a dot are neither consecutive nor double.
const orthAdj=(a,b)=>{const d=Math.abs(a-b);return d===9||(d===1&&Math.floor(a/9)===Math.floor(b/9))};
const dotOK=(t,x,y)=>t==='w'?Math.abs(x-y)===1:(x===2*y||y===2*x);
const dotAny=(x,y)=>dotOK('w',x,y)||dotOK('b',x,y);
function dotAt(p,a,b){const lo=Math.min(a,b),hi=Math.max(a,b);return (p.kropki||[]).findIndex(d=>d.a===lo&&d.b===hi)}
function setDot(p,a,b,t){p.kropki=p.kropki||[];const lo=Math.min(a,b),hi=Math.max(a,b),k=dotAt(p,lo,hi);
 if(k>=0){if(t){if(p.kropki[k].t!==t)p.kropki[k].elim=[];p.kropki[k].t=t}else p.kropki.splice(k,1)}else if(t)p.kropki.push({t,a:lo,b:hi,elim:[]});
 p.kropki.sort((x,y)=>x.a-y.a||x.b-y.b)}
function xvAt(p,a,b){const lo=Math.min(a,b),hi=Math.max(a,b);return (p.xv||[]).findIndex(d=>d.a===lo&&d.b===hi)}
function setXV(p,a,b,t){p.xv=p.xv||[];const lo=Math.min(a,b),hi=Math.max(a,b),k=xvAt(p,lo,hi);
 if(k>=0){if(t){if(p.xv[k].t!==t)p.xv[k].elim=[];p.xv[k].t=t}else p.xv.splice(k,1)}else if(t)p.xv.push({t,a:lo,b:hi,elim:[]});
 p.xv.sort((x,y)=>x.a-y.a||x.b-y.b)}
function xvOK(t,x,y){return t==='x'?x+y===10:x+y===5}
function xvPairsOf(t){return t==='x'?['19','28','37','46']:['14','23']}
// Thermometer cells are kept in order, bulb first. Each step must be to a king-move neighbour.
const kingAdj=(a,b)=>a!==b&&Math.abs(Math.floor(a/9)-Math.floor(b/9))<=1&&Math.abs(a%9-b%9)<=1;
function thermoProblem(cs){if(cs.length<2)return 'a thermo needs at least 2 cells';if(cs.length>9)return `thermo at ${RC(cs[0])} has ${cs.length} cells (max 9)`;
 if(new Set(cs).size<cs.length)return `thermo at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `thermo at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
// Arrows (v16/v49): {cells:[circle…, first shaft…], b, forks:[[shaft2…],…]}. The first b cells
// (1, or a 2–3 cell "pill" read as a number left-to-right / top-to-bottom) are the circle; each
// shaft is a path from a neighbour of the circle to its arrowhead. Each shaft sums to the circle
// on its own (a fork is not a combined total). Digits may repeat on an arrow if sudoku rules
// allow. Forks: extra shafts from the same circle (`arrow r1c6 r1c5 r1c4 | r2c6 r3c6`).
function arrowShafts(a){const b=a.b||1;return [a.cells.slice(b),...(a.forks||[])].filter(s=>s&&s.length)}
function arrowAllCells(a){const b=a.b||1,out=a.cells.slice(0,b);for(const sh of arrowShafts(a))for(const i of sh)if(!out.includes(i))out.push(i);return out}
function arrowShaftProblem(circ,sh,at){if(!sh.length)return `arrow at ${at} has an empty shaft`;
 if(!circ.some(c=>kingAdj(c,sh[0])))return `arrow at ${at}: a shaft must start next to the circle`;
 for(let k=1;k<sh.length;k++)if(!kingAdj(sh[k-1],sh[k]))return `arrow at ${at}: ${RC(sh[k-1])} → ${RC(sh[k])} aren't neighbours`;return ''}
function arrowProblem(a,b){
 // Accept an arrow object, or the old (cells, b) form used by the editor when creating a single shaft.
 if(Array.isArray(a))a={cells:a,b:b||1,forks:[]};
 b=a.b||1;const cs=a.cells||[],at=cs.length?RC(cs[0]):'';
 if(cs.length<b+1)return 'an arrow needs a circle and at least 1 shaft cell';
 const circ=cs.slice(0,b),r0=Math.floor(circ[0]/9),c0=circ[0]%9;
 for(let k=1;k<b;k++)if(!orthAdj(circ[k-1],circ[k])||!(circ.every(i=>Math.floor(i/9)===r0)||circ.every(i=>i%9===c0)))return `arrow circle at ${at} must be cells side by side in a straight line`;
 const shafts=arrowShafts(a),all=[...circ,...shafts.flat()];
 if(new Set(all).size<all.length)return `arrow at ${at} visits a cell twice`;
 for(const sh of shafts){const why=arrowShaftProblem(circ,sh,at);if(why)return why}
 return ''}
// German whispers (v20): {cells} in order along the line; neighbours on the line differ by at least 5.
// Digits may repeat (unless sudoku rules forbid); 5 can never be on a whisper.
const WGAP=5;
// v75 between lines: {cells} along the line; cells[0] and the last cell are the circles. Every cell
// strictly between them on the line holds a digit strictly between the two circle digits (either order).
function betweenProblem(cs){if(cs.length<3)return 'a between line needs 2 circles and at least 1 cell between them';
 for(let k=1;k<cs.length;k++){if(cs.slice(0,k).includes(cs[k]))return `between line at ${RC(cs[0])} repeats ${RC(cs[k])}`;if(!kingAdj(cs[k-1],cs[k]))return `between line at ${RC(cs[0])} jumps from ${RC(cs[k-1])} to ${RC(cs[k])}`}return null}
function whisperProblem(cs){if(cs.length<2)return 'a whisper needs at least 2 cells';
 for(let k=1;k<cs.length;k++){if(cs[k]===cs[k-1])return `whisper at ${RC(cs[0])} repeats ${RC(cs[k])}`;if(!kingAdj(cs[k-1],cs[k]))return `whisper at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`}return ''}
// Renban (v26): {cells (path order), elim:[run strings like "345"]}. The digits form a set of consecutive,
// non-repeating digits in any order, so a renban acts like a small house (no repeats) and spans exactly n−1.
function renbanProblem(cs){if(cs.length<2)return 'a renban needs at least 2 cells';if(new Set(cs).size!==cs.length)return `renban at ${RC(cs[0])} visits a cell twice`;if(cs.length>9)return `renban at ${RC(cs[0])} has ${cs.length} cells (max 9)`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `renban at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
// Region-sum lines (v46): {cells} in path order. Box borders split a line into segments; the digits
// on each segment of a line have the same sum. Different lines may have different sums. If a line
// re-enters a box, that visit is a new segment. Digits may repeat if sudoku rules allow.
function rslProblem(cs){if(cs.length<2)return 'a region-sum line needs at least 2 cells';if(new Set(cs).size!==cs.length)return `region-sum line at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `region-sum line at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
// Zipper lines (v56): {cells} in path order. Pairs of cells the same distance from the
// centre sum to the same total. For an odd-length line that total is the centre digit.
// Digits may repeat if sudoku rules allow (e.g. 2+2). Even-length lines have no centre cell.
function zipperProblem(cs){if(cs.length<2)return 'a zipper line needs at least 2 cells';if(new Set(cs).size!==cs.length)return `zipper line at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `zipper line at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
function zipperMid(cs){return cs.length%2===1?cs[(cs.length-1)/2]:null}
function zipperPairs(cs){const n=cs.length,out=[];if(n%2===1){const m=(n-1)/2;for(let d=1;d<=m;d++)out.push([cs[m-d],cs[m+d]])}else{for(let d=0;d<n/2;d++)out.push([cs[d],cs[n-1-d]])}return out}
// Size-only total range: odd lines are capped by the centre digit (2–9); even lines 2–18.
function zipperSizeRange(cs){if(!cs||cs.length<2)return {lo:0,hi:0,ok:false};return cs.length%2===1?{lo:2,hi:9,ok:true}:{lo:2,hi:18,ok:true}}
// Palindrome lines (v59): {cells} in path order. Digits the same distance from the ends are equal.
function palindromeProblem(cs){if(cs.length<2)return 'a palindrome line needs at least 2 cells';if(new Set(cs).size!==cs.length)return `palindrome at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `palindrome at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
function palindromePairs(cs){const n=cs.length,out=[];for(let i=0;i<Math.floor(n/2);i++)out.push([cs[i],cs[n-1-i]]);return out}
function samePath(a,b){if(!a||!b||a.length!==b.length)return false;if(a.every((x,i)=>x===b[i]))return true;return a.every((x,i)=>x===b[b.length-1-i])}
function rslHiddenByPal(cs){return (P.palindromes||[]).some(pl=>samePath(pl.cells,cs))}
function rslTwinOfPal(cs){return (P.rsls||[]).findIndex(r=>samePath(r.cells,cs))}
// v90 lockout lines: {cells} in path order, diamonds on the first and last cell. The diamond digits differ by
// at least 4, and every digit between them on the line is below both diamonds or above both (never equal to either).
function lockoutConflicts(lo,out){const cs=lo.cells,a=cs[0],b=cs[cs.length-1],va=valAt(a),vb=valAt(b);let broke=false;
 if(va&&vb){if(Math.abs(va-vb)<4){out.add(a);out.add(b);broke=true}
  const lo_=Math.min(va,vb),hi_=Math.max(va,vb);
  for(const c of cs.slice(1,-1)){const v=valAt(c);if(v&&v>=lo_&&v<=hi_){out.add(c);out.add(a);out.add(b);broke=true}}}
 return broke}
// v81 entropic lines: every three consecutive cells along the line hold one low (1-3), one middle (4-6)
// and one high (7-9) digit. So cells three apart are in the same band, and the line repeats a band pattern.
const BAND=v=>v?Math.floor((v-1)/3):-1,BAND_NAME=['low 1–3','middle 4–6','high 7–9'];
function entropicProblem(cs){if(cs.length<2)return 'an entropic line needs at least 2 cells';if(new Set(cs).size!==cs.length)return `entropic line at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `entropic line at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
function entropicConflicts(el,out){const cs=el.cells;let broke=false;
 for(let k=0;k+1<cs.length;k++)for(let d=1;d<=2&&k+d<cs.length;d++){const a=cs[k],b=cs[k+d],va=valAt(a),vb=valAt(b);if(va&&vb&&BAND(va)===BAND(vb)){out.add(a);out.add(b);broke=true}}
 return broke}
// v82 quadruples: a white circle on the corner where four cells meet; each digit in it appears at least
// once in those four cells (a digit shown twice appears twice). {tl, ds}: tl = the top-left cell of the 2×2.
const quadCells=q=>[q.tl,q.tl+1,q.tl+9,q.tl+10];
function quadAt(p,tl){return (p.quads||[]).findIndex(q=>q.tl===tl)}
function quadNeed(q){const cs=quadCells(q),vals=cs.map(valAt);let need=0;for(const d of new Set(q.ds)){const m=q.ds.filter(x=>x===d).length,have=vals.filter(v=>v===d).length;need+=Math.max(0,m-have)}return {need,empty:vals.filter(v=>!v).length}}
function quadBroken(q){const {need,empty}=quadNeed(q);return need>empty}
// v103 Nabner lines: no two digits anywhere on the line (neighbours or not) may be equal or consecutive.
function nabnerProblem(cs){if(cs.length<2)return 'a Nabner line needs at least 2 cells';if(new Set(cs).size!==cs.length)return `Nabner line at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `Nabner line at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
function nabnerConflicts(nb,out){const cs=nb.cells;let broke=false;
 for(let a=0;a<cs.length;a++)for(let b=a+1;b<cs.length;b++){const va=valAt(cs[a]),vb=valAt(cs[b]);if(va&&vb&&Math.abs(va-vb)<=1){out.add(cs[a]);out.add(cs[b]);broke=true}}
 return broke}
function entropicGroups(cs){return [0,1,2].map(r=>cs.filter((_,k)=>k%3===r))}
// v112 modular lines: every three consecutive cells along the line hold one digit from each of {1,4,7}, {2,5,8}, {3,6,9}
// (all different remainders mod 3). So cells three apart on the line have the same remainder.
const MOD3=v=>v?v%3:-1;
function modularProblem(cs){if(cs.length<2)return 'a modular line needs at least 2 cells';if(new Set(cs).size!==cs.length)return `modular line at ${RC(cs[0])} visits a cell twice`;
 for(let k=1;k<cs.length;k++)if(!kingAdj(cs[k-1],cs[k]))return `modular line at ${RC(cs[0])}: ${RC(cs[k-1])} → ${RC(cs[k])} aren't neighbours`;return ''}
function modularConflicts(ml,out){const cs=ml.cells;let broke=false;
 for(let k=0;k+1<cs.length;k++)for(let d=1;d<=2&&k+d<cs.length;d++){const a=cs[k],b=cs[k+d],va=valAt(a),vb=valAt(b);if(va&&vb&&MOD3(va)===MOD3(vb)){out.add(a);out.add(b);broke=true}}
 return broke}
// v112 renban X: two crossing diagonals; all cells of the X together form a non-repeating set of consecutive digits.
function renbanXProblem(cs){if(cs.length<3)return 'a renban X needs at least 3 cells';if(new Set(cs).size!==cs.length)return `renban X at ${RC(cs[0])} lists a cell twice`;return ''}
function renbanXSegs(cs){ // the two diagonals of an X: [corner, centre, opposite corner]
 const cnt=new Map();for(const c of cs)cnt.set(c,(cnt.get(c)||0)+1);
 let ctr=cs.find(c=>cnt.get(c)>1);
 if(ctr==null){const mr=cs.reduce((a,c)=>a+ROW(c),0)/cs.length,mc=cs.reduce((a,c)=>a+COL(c),0)/cs.length;ctr=cs.find(c=>Math.abs(ROW(c)-mr)<.01&&Math.abs(COL(c)-mc)<.01)}
 if(ctr==null)return [cs];
 const cor=[...new Set(cs)].filter(c=>c!==ctr),segs=[],used=new Set();
 for(const a of cor){if(used.has(a))continue;const o=cor.find(b=>b!==a&&!used.has(b)&&ROW(a)+ROW(b)===2*ROW(ctr)&&COL(a)+COL(b)===2*COL(ctr));
  used.add(a);if(o!=null){used.add(o);segs.push([a,ctr,o])}else segs.push([a,ctr])}
 return segs}
function palindromeConflicts(pl,out){const pairs=palindromePairs(pl.cells);let broke=false;
 for(const [a,b] of pairs){const va=valAt(a),vb=valAt(b);if(va&&vb&&va!==vb){out.add(a);out.add(b);broke=true}}
 return broke}
// v72: joined region-sum lines. Stored rsl entries are paths; paths that share at least one cell (a loop, a branch, or one line
// drawn as several strokes) are ONE region-sum line. Its segments are the connected pieces of the drawn line inside each box
// (edges = consecutive cells along any path), so a single plain path gives exactly the old path-order segments.
let rslLines=[]; // [{paths:[k…],rep:k,cells:[union],segs:[[…]]}]
let rslLineOfPath=[],rslLinesOf=[];
// v74: number of joined region-sum lines for any puzzle's stored paths (paths sharing a cell are one line) → one entry per line.
function rslGroupsOf(R){R=R||[];const par=R.map((_,k)=>k),find=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x},own=new Map();
 R.forEach((r,k)=>{for(const c of r.cells){if(own.has(c)){const a=find(k),b=find(own.get(c));if(a!==b)par[Math.max(a,b)]=Math.min(a,b)}else own.set(c,k)}});
 return [...new Set(R.map((_,k)=>find(k)))]}
function rslLineOf(k){return rslLines[rslLineOfPath[k]]}
function rebuildRslLines(){const R=P.rsls||[],n=R.length,par=R.map((_,k)=>k);
 const find=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
 const owner=new Map();R.forEach((r,k)=>{for(const c of new Set(r.cells)){if(owner.has(c)){const a=find(k),b=find(owner.get(c));if(a!==b)par[Math.max(a,b)]=Math.min(a,b)}else owner.set(c,k)}});
 const byRoot=new Map();rslLineOfPath=Array(n);
 R.forEach((r,k)=>{const g=find(k);if(!byRoot.has(g))byRoot.set(g,{paths:[],cells:[],seen:new Set(),edges:new Set()});const o=byRoot.get(g);o.paths.push(k);
  for(const c of r.cells)if(!o.seen.has(c)){o.seen.add(c);o.cells.push(c)}
  for(let j=1;j<r.cells.length;j++){const a=r.cells[j-1],b=r.cells[j];if(a!==b)o.edges.add(a<b?a+','+b:b+','+a)}});
 rslLines=[...byRoot.values()].map(o=>{const comp=new Map();
  for(const c of o.cells){if(comp.has(c))continue;const mem=[c];comp.set(c,mem);const q=[c];
   while(q.length){const x=q.pop();for(const e of o.edges){const [a,b]=e.split(',').map(Number);const y=a===x?b:b===x?a:-1;if(y<0||comp.has(y)||!sameSeg(y,x))continue;comp.set(y,mem);mem.push(y);q.push(y)}}}
  const segs=[];for(const c of o.cells){const m=comp.get(c);if(!segs.includes(m))segs.push(m)}
  return {paths:o.paths,rep:o.paths[0],cells:o.cells,segs}});
 rslLines.forEach((L,g)=>L.paths.forEach(k=>rslLineOfPath[k]=g));
 rslLinesOf=Array.from({length:81},()=>[]);rslLines.forEach((L,g)=>L.cells.forEach(c=>rslLinesOf[c].push(g)))}
// v102: Chaos Construction has no 3×3 boxes. Region-sum segments there follow the regions the player has marked so far:
// cells are in different segments only when given borders, drawn pen borders or red edge crosses separate them.
function chaosCut(a,b){const k=edgeKeyFromCells(a,b);if(!k)return false;const pn=normPen(P.pen);return normBorders(P.borders).includes(k)||pn.b.includes(k)||pn.x.includes(k)}
let chaosIds=null,chaosIdsFor=null;
function chaosRegionOf(i){ // flood-fill component ids over the grid, stopped by given/drawn borders and red crosses
 const pn=normPen(P.pen),key=[normBorders(P.borders).join(' '),pn.b.join(' '),pn.x.join(' ')].join('|');
 if(chaosIds&&chaosIdsFor===key)return chaosIds[i];
 const walls=new Set([...normBorders(P.borders),...pn.b,...pn.x]),id=Array(81).fill(-1);let n=0;
 for(let s=0;s<81;s++){if(id[s]>=0)continue;const comp=[s];id[s]=n;
  for(let q=0;q<comp.length;q++){const j=comp[q],r=ROW(j),c=COL(j);
   const go=(k,e)=>{if(!walls.has(e)&&id[k]<0){id[k]=n;comp.push(k)}};
   if(r>0)go(j-9,'h-'+(r-1)+'-'+c);if(r<8)go(j+9,'h-'+r+'-'+c);if(c>0)go(j-1,'v-'+r+'-'+(c-1));if(c<8)go(j+1,'v-'+r+'-'+c)}
  n++}
 chaosIds=id;chaosIdsFor=key;return id[i]}
const sameSeg=(a,b)=>P&&P.chaos?chaosRegionOf(a)===chaosRegionOf(b):BOX(a)===BOX(b);
const stepSeg=(a,b)=>P&&P.chaos?!chaosCut(a,b):BOX(a)===BOX(b);
function rslSegments(cs){if(!cs.length)return [];const out=[[cs[0]]];
 for(let k=1;k<cs.length;k++){if(stepSeg(cs[k],cs[k-1]))out[out.length-1].push(cs[k]);else out.push([cs[k]])}return out}
function rslRange(seg){let s=0,used=new Set(),e=0;for(const i of seg){const v=valAt(i);if(v){s+=v;used.add(v)}else e++}
 if(!e)return {lo:s,hi:s,full:true,sum:s,empty:0};
 const left=[];for(let d=1;d<=9;d++)if(!used.has(d))left.push(d);
 const lo=s+left.slice(0,e).reduce((a,b)=>a+b,0),hi=s+left.slice(-e).reduce((a,b)=>a+b,0);
 return {lo,hi,full:false,sum:s,empty:e}}
function rslConflicts(r,out){const k=P.rsls.indexOf(r),LN=k>=0?rslLineOf(k):null;if(LN&&LN.paths.length>1&&LN.rep!==k){const t=new Set(),c=rslConflicts(P.rsls[LN.rep],t);if(c)r.cells.forEach(i=>{if(valAt(i))out.add(i)});return c}const segs=LN?LN.segs:rslSegments(r.cells);if(segs.length<2)return false;
 const rs=segs.map(rslRange),lo=Math.max(...rs.map(x=>x.lo)),hi=Math.min(...rs.map(x=>x.hi));
 if(lo>hi){r.cells.forEach(i=>{if(valAt(i))out.add(i)});return true}return false}
function zipperConflicts(z,out){const cs=z.cells,pairs=zipperPairs(cs),mid=zipperMid(cs),mv=mid==null?null:valAt(mid);
 const sums=[];for(const [a,b] of pairs){const va=valAt(a),vb=valAt(b);if(va&&vb)sums.push({s:va+vb,a,b})}
 if(!sums.length&&mv==null)return false;
 const ts=sums.map(x=>x.s);
 if(mv!=null)ts.push(mv);
 const lo=Math.min(...ts),hi=Math.max(...ts);
 if(lo!==hi){if(mv!=null&&valAt(mid))out.add(mid);for(const x of sums){out.add(x.a);out.add(x.b)}return true}
 return false}
function fmtArrow(a){const b=a.b||1,c=a.cells.map(RC),head='arrow '+(b>1?c.slice(0,b).join(' ')+' > ':c[0]+' ')+c.slice(b).join(' ');
 const extra=(a.forks||[]).filter(s=>s&&s.length).map(s=>' | '+s.map(RC).join(' ')).join('');return head+extra}
function gridStr(a){let s='';for(let r=0;r<9;r++)s+=(r?' ':'')+a.slice(r*9,r*9+9).map(x=>x||'.').join('');return s}
function exportPuzzle(p,state){
 const L=['SUDOKU v1','name '+p.name];if(p.author)L.push('author '+p.author);if(p.difficulty!=null)L.push('difficulty '+p.difficulty);if(p.rules)L.push('rules '+p.rules);L.push('givens '+gridStr(p.givens));
 if(p.sol&&p.sol.some(x=>x))L.push('solution '+gridStr(p.sol));
 for(const c of p.cages)L.push((c.sum!=null?`cage ${c.sum} `:'cage ')+c.cells.map(RC).join(' '));
 for(const t of p.thermos||[])L.push('thermo '+(t.slow?'slow ':'')+t.cells.map(RC).join(' '));
 for(const a of p.arrows||[])L.push(fmtArrow(a));
 if((p.circles||[]).length)L.push('circle '+p.circles.map(RC).join(' '));
 for(const w of p.whispers||[])L.push('whisper '+w.cells.map(RC).join(' '));
 for(const b of p.betweens||[])L.push('between '+b.cells.map(RC).join(' '));
 for(const r of p.renbans||[])L.push('renban '+(r.ooo?'ooo ':r.x?'x ':'')+r.cells.map(RC).join(' '));
 for(const r of p.rsls||[])L.push('rsl '+r.cells.map(RC).join(' '));
 for(const z of p.zippers||[])L.push('zipper '+z.cells.map(RC).join(' '));
 for(const pl of p.palindromes||[])L.push('palindrome '+pl.cells.map(RC).join(' '));
 for(const lo of p.lockouts||[])L.push('lockout '+lo.cells.map(RC).join(' '));
 for(const el of p.entropics||[])L.push('entropic '+el.cells.map(RC).join(' '));
 for(const ml of p.modulars||[])L.push('modular '+ml.cells.map(RC).join(' '));
 for(const nb of p.nabners||[])L.push('nabner '+nb.cells.map(RC).join(' '));
 for(const q of p.quads||[])L.push('quad '+RC(q.tl)+' '+q.ds.join(' '));
 for(const x of p.xsums||[])L.push(`xsum ${x.side} ${x.n} ${x.sum}`);
 for(const x of p.sandwich||[])L.push(`sandwich ${x.side} ${x.n} ${x.sum}`);
 for(const x of p.lk||[])L.push(`littlekiller r${x.r}c${x.c} ${x.d} ${x.sum}`);
 for(const d of p.kropki||[])L.push(`kropki ${d.t} ${RC(d.a)} ${RC(d.b)}`);
 if(p.kropkiNeg)L.push('kropki-negative');
 if(p.mod3Edges)L.push('mod3-edges');
 if(p.antiknight)L.push('antiknight');
 if(p.chaos)L.push('chaos');
 for(const k of normBorders(p.borders)){const cs=edgeCellsFromKey(k);if(cs)L.push('border '+RC(cs[0])+' '+RC(cs[1]))}
 if(normRegions(p.regions))L.push('regions '+normRegions(p.regions));
 if(p.cagerepeat)L.push('cagerepeat');
 if(p.whisperloop)L.push('whisperloop');
 if((p.loop||[]).length)L.push('loopedges '+normBorders(p.loop).map(k=>{const cs=edgeCellsFromKey(k);return RC(cs[0])+' '+RC(cs[1])}).join(' '));
 if(p.diagonal)L.push(p.diagonal==='both'?'diagonal':'diagonal '+p.diagonal);
 const odd=[],even=[];for(let i=0;i<81;i++){if((p.parity||[])[i]==='o')odd.push(RC(i));if((p.parity||[])[i]==='e')even.push(RC(i))}
 if(odd.length)L.push('odd '+odd.join(' '));if(even.length)L.push('even '+even.join(' '));
 for(const d of p.xv||[])L.push(`xv ${d.t} ${RC(d.a)} ${RC(d.b)}`);
 if(p.xvNegX&&p.xvNegV)L.push('xv-negative');else if(p.xvNegX)L.push('xv-negative x');else if(p.xvNegV)L.push('xv-negative v');
 for(const t of p.tips||[])L.push('tip '+t);
 L.push(...p.extra);
 if(state){
  if(p.v.some(x=>x))L.push('values '+gridStr(p.v));
  for(let i=0;i<81;i++){if(p.cn[i])L.push(`corner ${RC(i)} ${p.cn[i]}`);if(p.mn[i])L.push(`centre ${RC(i)} ${p.mn[i]}`);const co=normCol(p.col[i]);if(co.c.length)L.push(`colour ${RC(i)} ${fmtColour(co)}`);if((p.bl||[])[i])L.push(`letter ${RC(i)} ${p.bl[i]}`)}
  for(const c of p.cages)if(c.elim&&c.elim.length)L.push(`elim ${RC(c.cells[0])} ${c.elim.join(' ')}`);
  for(const a of p.arrows||[])if(a.elim&&a.elim.length)L.push(`elim arrow ${RC(a.cells[0])} ${a.elim.join(' ')}`);
  for(const d of p.kropki||[])if(d.elim&&d.elim.length)L.push(`elim kropki ${RC(d.a)} ${RC(d.b)} ${d.elim.join(' ')}`);
  for(const d of p.xv||[])if(d.elim&&d.elim.length)L.push(`elim xv ${RC(d.a)} ${RC(d.b)} ${d.elim.join(' ')}`);
  for(const r of p.renbans||[])if(r.elim&&r.elim.length)L.push(`elim renban ${RC(r.cells[0])} ${r.elim.join(' ')}`);
  for(const r of p.rsls||[]){if(r.total)L.push(`rslsum ${RC(r.cells[0])} ${r.total}`);const e=r.elim||{},keys=[];for(const sm of Object.keys(e).sort((a,b)=>+a-+b)){const slot=e[sm];if(!slot||Array.isArray(slot))continue;for(const si of Object.keys(slot).sort((a,b)=>+a-+b))for(const c of slot[si]||[])keys.push(sm+':'+(+si+1)+':'+c)}if(keys.length)L.push(`elim rsl ${RC(r.cells[0])} ${keys.join(' ')}`)}
  for(const z of p.zippers||[]){if(z.total)L.push(`zipsum ${RC(z.cells[0])} ${z.total}`);const e=z.elim||{},keys=[];for(const sm of Object.keys(e).sort((a,b)=>+a-+b)){const slot=e[sm];if(!slot||Array.isArray(slot))continue;for(const pi of Object.keys(slot).sort((a,b)=>+a-+b))for(const c of slot[pi]||[])keys.push(sm+':'+(+pi+1)+':'+c)}if(keys.length)L.push(`elim zipper ${RC(z.cells[0])} ${keys.join(' ')}`)}
  if((p.tipReveal||1)>1)L.push('tipreveal '+p.tipReveal);
  for(let b=0;b<9;b++){const G=groupOf(p,b);if(!G||!G.stored)continue;if(!G.derived&&G.sum)L.push(`groupsum ${G.key} ${G.sum}`);const gt=sumMemToks(G);if(gt.length)L.push(`elim ${G.key} ${gt.join(' ')}`)}
  const ls=p.lineSums||{};for(const ck of Object.keys(ls).sort()){const g=ls[ck],cells=ck.split(',').map(Number);
   if(g.sum)L.push(`linesum ${g.sum} `+cells.map(RC).join(' '));const lt=sumMemToks(g);if(lt.length)L.push(`elim line `+cells.map(RC).join(' ')+' '+lt.join(' '))}
  const pn=normPen(p.pen);if(pn.b.length)L.push('pen-b '+pn.b.join(' '));if(pn.x.length)L.push('pen-x '+pn.x.join(' '));if(pn.g.length)L.push('pen-g '+pn.g.join(' '));if(pn.d.length)L.push('pen-d '+pn.d.join(' '));
  L.push('time '+Math.floor(p.time));if(p.solved)L.push('solved');
 }
 return L.join('\n')+'\n';
}

// ---------- Uncaged groups (uncaged cells of a 3x3 box) ----------
// Sum is 45 minus the box's cages when every cage touching the box lies inside it; otherwise typed by the user.
// Memory (typed sum, ruled-out combos) is kept per box in p.groups[boxN] and reset if the group's cells or derived sum change.
function boxCellsOf(b){const r0=Math.floor(b/3)*3,c0=(b%3)*3,o=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)o.push((r0+r)*9+c0+c);return o}
function groupOf(p,b){const bc=boxCellsOf(b),cnt=Array(81).fill(0),touch=new Set();
 p.cages.forEach((c,k)=>c.cells.forEach(i=>{cnt[i]++;if(bc.includes(i))touch.add(k)}));
 const cells=bc.filter(i=>!cnt[i]);if(!cells.length)return null;
 let derived=!bc.some(i=>cnt[i]>1),s=0;for(const k of touch){const c=p.cages[k];if(c.sum==null){derived=false;continue}s+=c.sum;if(!c.cells.every(i=>bc.includes(i)))derived=false}
 const key='box'+(b+1),ck=cells.join(','),dsum=derived?45-s:null,g=p.groups&&p.groups[key];
 const stored=!!g&&g.cells===ck&&g.dsum===dsum;
 return {key,b,cells,ck,dsum,derived,stored,sum:derived?dsum:(stored?g.sum:null),elim:stored?g.elim:[],bySum:stored?(g.bySum||{}):{}}}
function ensureGroup(p,G){p.groups=p.groups||{};let g=p.groups[G.key];if(!g||g.cells!==G.ck||g.dsum!==G.dsum)g=p.groups[G.key]={cells:G.ck,dsum:G.dsum,sum:null,elim:[]};return g}
// v73: Σ crossings remembered per total. g.elim is the crossed-out list for the CURRENT total (g.sum); crossings for other
// totals typed earlier for the same cell set are parked in g.bySum[total], so changing the total and coming back restores them.
function sumMemSwitch(g,nv){if(g.sum===nv)return;const m=g.bySum||{};
 if(g.sum!=null){if(g.elim&&g.elim.length)m[g.sum]=g.elim;else delete m[g.sum]}
 g.sum=nv;g.elim=(nv!=null&&m[nv])?m[nv]:[];if(nv!=null)delete m[nv];
 if(Object.keys(m).length)g.bySum=m;else delete g.bySum}
// Export / import tokens: current combos, then "@TOTAL" followed by that total's remembered combos.
function sumMemToks(g){const out=[...(g.elim||[])],m=g.bySum||{};for(const t of Object.keys(m).sort((a,b)=>a-b))if(m[t]&&m[t].length)out.push('@'+t,...m[t]);return out}
function sumMemParse(g,toks){g.elim=[];let slot=g.elim;for(const t of toks){const at=/^@(\d+)$/.exec(t);
  if(at){const n=+at[1];if(n===g.sum)slot=g.elim;else{g.bySum=g.bySum||{};slot=g.bySum[n]=g.bySum[n]||[]}continue}
  if(/^[1-9]+$/.test(t))slot.push(t)}
 if(g.bySum){for(const k of Object.keys(g.bySum))if(!g.bySum[k].length)delete g.bySum[k];if(!Object.keys(g.bySum).length)delete g.bySum}}

// ---------- Typed set sums (a line, or a 2+ cell subset of a cage) ----------
// Stored in p.lineSums under the exact cell set (same key as v11 line sums) and only
// used when that same set is selected again. A full row, column or box is 45 (v19: boxes count like lines).
function cellsOnLine(cells){return cells.length>=2&&(cells.every(i=>ROW(i)===ROW(cells[0]))||cells.every(i=>COL(i)===COL(cells[0])))}
// A "house" set: 2+ cells sharing a row, column or 3×3 box — digits can't repeat, so Σ works like a line.
// v77: a marked diagonal counts as a house for Σ (all 9 cells → 45; part of it → a set of different digits).
function cellsInHouse(cells){return cellsOnLine(cells)||(!(P&&P.chaos)&&cells.length>=2&&cells.every(i=>BOX(i)===BOX(cells[0])))||(cells.length>=2&&typeof diagLines==='function'&&diagLines().some(L=>cells.every(i=>L.includes(i))))}
function cageOfCells(cells){if(!cells.length)return -1;const ks=cagesOf[cells[0]]||[];for(const k of ks)if(cells.every(i=>cagesOf[i].includes(k)))return k;return -1}
function exactCageOfSel(){if(!sel.size)return -1;const k=cageOfCells([...sel]);return k>=0&&P.cages[k].cells.length===sel.size?k:-1}
// v110: no-sum cages that allow repeats use the normal typed Total pane when the cells share a house.
function typedRepeatCage(c){return !!(P&&P.cagerepeat&&c&&c.sum==null)}
// v111: every no-sum cage uses the typed Total pane; no-repeat cages are distinct even across boxes.
function typedNoSumCage(c){return !!(P&&c&&c.sum==null)}
function setOfSel(wholeCage){
 const src=wholeCage||[...sel];
 if(src.length<2)return null;
 const cells=[...src].sort((a,b)=>a-b);
 const k=cageOfCells(cells);
 if((k<0||typedRepeatCage(P.cages[k]))&&!cellsInHouse(cells))return null;
 const ck=cells.join(','),derived=cellsInHouse(cells)&&cells.length===9?45:null,g=P.lineSums&&P.lineSums[ck];
 return {ck,cells,cageK:k,cage:k>=0?P.cages[k]:null,derived:derived!=null,sum:derived!=null?derived:(g&&g.sum!=null?g.sum:null),elim:(g&&g.elim)||[]}}
function ensureLine(L){P.lineSums=P.lineSums||{};let g=P.lineSums[L.ck];if(!g)g=P.lineSums[L.ck]={sum:null,elim:[]};return g}
// Σ target: one caged cell → the whole cage; an exact uncaged group (double-tap) or an
// exact whole cage → that group/cage; 2+ cells all in one cage, line or box (v19) → just
// those cells (typed sum). Anything else → disabled.
// Thermos: an exact thermo selection (or one uncaged cell on a thermo) → the thermo's range sheet.
// Checked after exact cages/groups and before line/cage-subset sets.
function exactThermoOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const k of thermosOf[i0]||[]){const t=P.thermos[k];if(t.cells.length===sel.size&&t.cells.every(i=>sel.has(i)))return k}return -1}
// Arrows: an exact arrow (circle + shaft) or exact shaft selection, or one uncaged, non-thermo arrow cell → the ARROW sheet.
function exactArrowOfSel(){if(sel.size<1)return -1;const i0=[...sel][0];for(const k of arrowsOf[i0]||[]){const a=P.arrows[k],all=arrowAllCells(a),sh=all.slice(a.b||1);
 for(const cs of [all,sh])if(cs.length===sel.size&&cs.every(i=>sel.has(i))&&(sel.size>1||cs===sh))return k}return -1}
// Whispers: an exact whisper selection, or one cell on a whisper that's not in a cage/thermo/arrow → WHISPER sheet.
function exactBetweenOfSel(){if(sel.size<3)return -1;const i0=[...sel][0];for(const k of betweensOf[i0]||[]){const cs=P.betweens[k].cells;if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return k}return -1}
function exactWhisperOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const k of whispersOf[i0]||[]){const cs=[...new Set(P.whispers[k].cells)];if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return k}return -1}
function exactRenbanOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const k of renbansOf[i0]||[]){const cs=P.renbans[k].cells;if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return k}return -1}
function exactRslOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const g of rslLinesOf[i0]||[]){const cs=rslLines[g].cells;if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return rslLines[g].rep}return -1}
function exactZipperOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const k of zippersOf[i0]||[]){const cs=P.zippers[k].cells;if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return k}return -1}
function exactQuadOfSel(){if(sel.size!==4)return -1;return (P.quads||[]).findIndex(q=>quadCells(q).every(i=>sel.has(i)))}
function exactEntropicOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const k of entropicsOf[i0]||[]){const cs=P.entropics[k].cells;if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return k}return -1}
function exactPalindromeOfSel(){if(sel.size<2)return -1;const i0=[...sel][0];for(const k of palindromesOf[i0]||[]){const cs=P.palindromes[k].cells;if(cs.length===sel.size&&cs.every(i=>sel.has(i)))return k}return -1}
function exactMechanicMatches(){
 // Mechanics whose cells are exactly the current selection, in the current Σ priority order.
 const out=[];
 const G=selGroup();if(G)out.push({type:'group',G});
 const k=exactCageOfSel();if(k>=0)out.push({type:'cage',k});
 const th=exactThermoOfSel();if(th>=0)out.push({type:'thermo',k:th});
 const ar=exactArrowOfSel();if(ar>=0)out.push({type:'arrow',k:ar});
 const wh=exactWhisperOfSel();if(wh>=0)out.push({type:'whisper',k:wh});
 const rb=exactRenbanOfSel();if(rb>=0)out.push({type:'renban',k:rb});
 const pl=exactPalindromeOfSel();if(pl>=0)out.push({type:'palindrome',k:pl});
 const en=exactEntropicOfSel();if(en>=0)out.push({type:'entropic',k:en});
 const qd=exactQuadOfSel();if(qd>=0)out.push({type:'quad',k:qd});
 const rs=exactRslOfSel();if(rs>=0)out.push({type:'rsl',k:rs});
 const zp=exactZipperOfSel();if(zp>=0)out.push({type:'zipper',k:zp});
 const bt=exactBetweenOfSel();if(bt>=0)out.push({type:'between',k:bt});
 if(sel.size===2){const [a,b]=[...sel],kd=dotAt(P,a,b);if(kd>=0)out.push({type:'kropki',k:kd});const xv=xvAt(P,a,b);if(xv>=0)out.push({type:'xv',k:xv})}
 if(sel.size===1){const i=[...sel][0],par=(P.parity||[])[i];if(par==='o')out.push({type:'odd',i});else if(par==='e')out.push({type:'even',i})}
 return out}
function calcTargetFallback(){
 if(!sel.size)return null;
 if(sel.size===1){const i=[...sel][0],k=cageOfCells([i]);if(k>=0)return {type:'cage',k};const th=(thermosOf[i]||[])[0];if(th!=null)return {type:'thermo',k:th};const ar=(arrowsOf[i]||[])[0];if(ar!=null)return {type:'arrow',k:ar};const wh=(whispersOf[i]||[])[0];if(wh!=null)return {type:'whisper',k:wh};const rb=(renbansOf[i]||[])[0];if(rb!=null)return {type:'renban',k:rb};const pl=(palindromesOf[i]||[])[0];if(pl!=null)return {type:'palindrome',k:pl};const rs=(rslLinesOf[i]||[])[0];if(rs!=null)return {type:'rsl',k:rslLines[rs].rep};const zp=(zippersOf[i]||[])[0];if(zp!=null)return {type:'zipper',k:zp};const bt=(betweensOf[i]||[])[0];if(bt!=null)return {type:'between',k:bt};const en=(entropicsOf[i]||[])[0];if(en!=null)return {type:'entropic',k:en};const par=(P.parity||[])[i];return par==='o'?{type:'odd',i}:par==='e'?{type:'even',i}:null}
 const G=selGroup();if(G)return {type:'group',G};
 const k=exactCageOfSel();if(k>=0)return {type:'cage',k};
 const th=exactThermoOfSel();if(th>=0)return {type:'thermo',k:th};
 const ar=exactArrowOfSel();if(ar>=0)return {type:'arrow',k:ar};
 const wh=exactWhisperOfSel();if(wh>=0)return {type:'whisper',k:wh};
 const rb=exactRenbanOfSel();if(rb>=0)return {type:'renban',k:rb};
 const rs=exactRslOfSel();if(rs>=0)return {type:'rsl',k:rs};
 const zp=exactZipperOfSel();if(zp>=0)return {type:'zipper',k:zp};
 const en=exactEntropicOfSel();if(en>=0)return {type:'entropic',k:en};
 const qd=exactQuadOfSel();if(qd>=0)return {type:'quad',k:qd};
 const bt=exactBetweenOfSel();if(bt>=0)return {type:'between',k:bt};
 if(sel.size===2){const [a,b]=[...sel],kd=dotAt(P,a,b);if(kd>=0)return {type:'kropki',k:kd};const xv=xvAt(P,a,b);if(xv>=0)return {type:'xv',k:xv}}
 const L=setOfSel();return L?{type:'set',L}:null}
function calcTarget(){
 if(!sel.size)return null;
 let T=null;
 // v49: in non-multi, an exact match (one odd/even cell, both cells of an X/V, a whole cage or line) wins.
 if(!multi){const exact=exactMechanicMatches();if(exact.length)T=exact[0]}
 if(!T)T=calcTargetFallback();
 if(T&&T.type==='cage'&&typedNoSumCage(P.cages[T.k])){
  const L=setOfSel(sel.size===1?P.cages[T.k].cells:undefined);
  return L?{type:'set',L}:null}
 return T}

// ---------- Storage ----------
let DB=LS('sdk_puzzles')||{};let curId=LS('sdk_cur');
if(!Object.keys(DB).length){const {p}=parsePuzzle(SAMPLE);DB[p.id]=p;curId=p.id}
for(const p of Object.values(DB)){if(!p.added){const ms=/^[0-9a-z]{9,}$/.test(p.id||'')?parseInt(String(p.id).slice(0,-4),36):0;p.added=(ms>1.5e12&&ms<Date.now()+864e5)?ms:(p.updated||Date.now())}p.author=p.author||'';p.rules=p.rules||'';p.extra=p.extra||[];p.tips=p.tips||[];{const keep=[];for(const x of p.extra){if(/^tip\s/i.test(x))p.tips.push(x.slice(3).trim());else keep.push(x)}p.extra=keep}p.thermos=(p.thermos||[]).map(t=>t.slow?{cells:t.cells,slow:true}:{cells:t.cells});p.whispers=p.whispers||[];p.betweens=(p.betweens||[]).map(b=>({cells:b.cells}));p.renbans=(p.renbans||[]).map(r=>r.ooo?{cells:r.cells,elim:r.elim||[],ooo:true}:r.x?{cells:r.cells,elim:r.elim||[],x:true}:{cells:r.cells,elim:r.elim||[]});p.rsls=(p.rsls||[]).map(r=>{const e=r.elim&&typeof r.elim==='object'&&!Array.isArray(r.elim)?r.elim:{};const neo={};for(const sm of Object.keys(e)){if(e[sm]&&typeof e[sm]==='object'&&!Array.isArray(e[sm]))neo[sm]=e[sm]}return {cells:r.cells,elim:neo,total:r.total||null}});p.zippers=(p.zippers||[]).map(z=>({cells:z.cells,elim:z.elim&&typeof z.elim==='object'&&!Array.isArray(z.elim)?z.elim:{},total:z.total||null}));p.palindromes=p.palindromes||[];p.entropics=(p.entropics||[]).map(e=>({cells:e.cells}));p.modulars=(p.modulars||[]).map(e=>({cells:e.cells}));p.nabners=(p.nabners||[]).map(e=>({cells:e.cells}));p.quads=(p.quads||[]).map(q=>({tl:q.tl,ds:(q.ds||[]).slice()}));p.xsums=(p.xsums||[]).filter(x=>x&&['left','right','top','bottom'].includes(x.side)).map(x=>({side:x.side,n:+x.n,sum:+x.sum}));p.lk=(p.lk||[]).filter(x=>x&&LK_DIRS[x.d]&&x.r>=0&&x.r<=10&&x.c>=0&&x.c<=10).map(x=>({r:+x.r,c:+x.c,d:x.d,sum:+x.sum}));p.sandwich=(p.sandwich||[]).filter(x=>x&&['left','right','top','bottom'].includes(x.side)).map(x=>({side:x.side,n:+x.n,sum:+x.sum}));if(p.difficulty!=null){const d=+p.difficulty;p.difficulty=(d>=0.5&&d<=5)?Math.round(d*2)/2:null}else p.difficulty=null;p.tipReveal=Math.max(1,p.tipReveal||1);p.arrows=(p.arrows||[]).map(a=>({cells:a.cells,b:a.b||1,forks:(a.forks||[]).map(s=>s.slice()),elim:a.elim||[]}));p.kropki=(p.kropki||[]).map(d=>({...d,elim:d.elim||[]}));p.kropkiNeg=!!p.kropkiNeg;p.diagonal=normDiag(p.diagonal)||'';p.chaos=!!p.chaos;p.borders=normBorders(p.borders);p.pen=normPen(p.pen);p.xv=(p.xv||[]).map(d=>({...d,elim:d.elim||[]}));p.xvNegX=!!p.xvNegX;p.xvNegV=!!p.xvNegV;p.parity=p.parity&&p.parity.length===81?p.parity:Array(81).fill('');p.groups=p.groups||{};p.lineSums=p.lineSums||{};p.sol=p.sol||null;p.cages.forEach(c=>c.elim=c.elim||[]);if(p.col)for(let i=0;i<81;i++)p.col[i]=normCol(p.col[i]);migrateLetters(p)}
if(!DB[curId])curId=Object.values(DB).sort((a,b)=>b.updated-a.updated)[0].id;
let P=DB[curId];
let saveT=null;const saveNow=()=>{clearTimeout(saveT);saveT=null;SV('sdk_puzzles',DB);SV('sdk_cur',curId)};
const save=()=>{P.updated=P.played=Date.now();saveNow()};

// ---------- Geometry / peers ----------
const ROW=i=>Math.floor(i/9),COL=i=>i%9,BOX=i=>Math.floor(ROW(i)/3)*3+Math.floor(COL(i)/3);
const HOUSES=[];for(let k=0;k<9;k++){HOUSES.push([...Array(9)].map((_,j)=>k*9+j));HOUSES.push([...Array(9)].map((_,j)=>j*9+k));HOUSES.push([...Array(9)].map((_,j)=>(Math.floor(k/3)*3+Math.floor(j/3))*9+(k%3)*3+j%3))}
let modularsOf=[];let nabnersOf=[];let cagesOf=[],thermosOf=[],arrowsOf=[],whispersOf=[],renbansOf=[],rslsOf=[],zippersOf=[],palindromesOf=[],betweensOf=[],entropicsOf=[];function indexCages(){modularsOf=Array.from({length:81},()=>[]);(P.modulars||[]).forEach((e,k)=>e.cells.forEach(i=>{if(!modularsOf[i].includes(k))modularsOf[i].push(k)}));nabnersOf=Array.from({length:81},()=>[]);(P.nabners||[]).forEach((e,k)=>e.cells.forEach(i=>{if(!nabnersOf[i].includes(k))nabnersOf[i].push(k)}));entropicsOf=Array.from({length:81},()=>[]);(P.entropics||[]).forEach((e,k)=>e.cells.forEach(i=>{if(!entropicsOf[i].includes(k))entropicsOf[i].push(k)}));betweensOf=Array.from({length:81},()=>[]);(P.betweens||[]).forEach((b,k)=>b.cells.forEach(i=>{if(!betweensOf[i].includes(k))betweensOf[i].push(k)}));renbansOf=Array.from({length:81},()=>[]);(P.renbans||[]).forEach((r,k)=>r.cells.forEach(i=>{if(!renbansOf[i].includes(k))renbansOf[i].push(k)}));rslsOf=Array.from({length:81},()=>[]);(P.rsls||[]).forEach((r,k)=>r.cells.forEach(i=>{if(!rslsOf[i].includes(k))rslsOf[i].push(k)}));rebuildRslLines();zippersOf=Array.from({length:81},()=>[]);(P.zippers||[]).forEach((z,k)=>z.cells.forEach(i=>{if(!zippersOf[i].includes(k))zippersOf[i].push(k)}));palindromesOf=Array.from({length:81},()=>[]);(P.palindromes||[]).forEach((pl,k)=>pl.cells.forEach(i=>{if(!palindromesOf[i].includes(k))palindromesOf[i].push(k)}));whispersOf=Array.from({length:81},()=>[]);(P.whispers||[]).forEach((w,k)=>w.cells.forEach(i=>{if(!whispersOf[i].includes(k))whispersOf[i].push(k)}));cagesOf=Array.from({length:81},()=>[]);thermosOf=Array.from({length:81},()=>[]);arrowsOf=Array.from({length:81},()=>[]);(P.arrows||[]).forEach((a,k)=>arrowAllCells(a).forEach(i=>{if(!arrowsOf[i].includes(k))arrowsOf[i].push(k)}));P.cages.forEach((c,k)=>c.cells.forEach(i=>cagesOf[i].push(k)));(P.thermos||[]).forEach((t,k)=>t.cells.forEach(i=>{if(!thermosOf[i].includes(k))thermosOf[i].push(k)}))}
const activeHouses=()=>P&&P.chaos?HOUSES.filter((_,idx)=>idx%3!==2):HOUSES;
function peers(i){const s=new Set();for(let j=0;j<81;j++)if(j!==i&&(ROW(j)===ROW(i)||COL(j)===COL(i)||(!(P&&P.chaos)&&BOX(j)===BOX(i))))s.add(j);if(!P.cagerepeat)for(const k of cagesOf[i])for(const j of P.cages[k].cells)if(j!==i)s.add(j);for(const k of thermosOf[i]||[])for(const j of P.thermos[k].cells)if(j!==i)s.add(j);for(const k of renbansOf[i]||[])for(const j of P.renbans[k].cells)if(j!==i)s.add(j);for(const j of diagPeers(i))s.add(j);return s}
const valAt=i=>P.givens[i]||P.v[i];

// ---------- UI state ----------
let colHl=0; // v23: Colour-mode highlight — cells containing any of this colour
let sel=new Set(),mode='v',editing=false,etab='cage',sumBuf='',editCage=-1,editLine=-1,arrowB=1,paused=false,numSel=0;let lastDotEdge=null;
// v114 CR: Options (persisted) + post-placement single-cell tap-to-unselect state.
let optCheck='solution',optAutoUnsel=true,postPlaceCell=-1;
try{const c=localStorage.getItem('sdk_opt_check');if(c==='off'||c==='rules'||c==='solution')optCheck=c;const a=localStorage.getItem('sdk_opt_autounsel');if(a==='0'||a==='1')optAutoUnsel=a==='1'}catch(e){}
function setOptCheck(v){if(v!=='off'&&v!=='rules'&&v!=='solution')return;optCheck=v;try{localStorage.setItem('sdk_opt_check',v)}catch(e){}syncOptionsUI();render()}
function setOptAutoUnsel(on){optAutoUnsel=!!on;try{localStorage.setItem('sdk_opt_autounsel',optAutoUnsel?'1':'0')}catch(e){}syncOptionsUI()}
function effectiveCheckMode(){if(optCheck==='off')return 'off';if(optCheck==='rules')return 'rules';return hasSolution()?'solution':'rules'}
let undoS=[],redoS=[];
// v23 UI contrast (☰ menu slider, saved per device): one factor k scales how strongly
// non-highlighted cells darken and how strong the selection border / brightening is.
try{localStorage.removeItem('sdk_hlstyle')}catch(e){} // v22 setting retired
const K_DEF=1; // v94: David's 90% is re-centred to the new 100%
let uiK=(()=>{const v=+LS('sdk_contrast');return v>=.3&&v<=2?v:K_DEF})();
// v25: slider S% now gives the strength the v24 slider gave at 0.7*S% (David's 70% became the new 100%). Stored values are not migrated.
// v94: slider S% gives the strength v25 gave at 0.63*S% (David's v92 90% became the new 100%). Stored values are not migrated.
const K_SCALE=.63;
function applyContrast(){const k=uiK*K_SCALE,st=document.documentElement.style,a=(x,m)=>Math.min(m,x).toFixed(3);
 st.setProperty('--dim',`rgba(17,24,39,${a(.2*k,.55)})`);       // darkening of non-highlighted cells
 st.setProperty('--blk',`rgba(17,24,39,${a(.12*k,.35)})`);      // extra darkening where the number can't go
 st.setProperty('--selw',`rgba(255,255,255,${a(.24*k,.6)})`);   // selected: brighter
 st.setProperty('--selbw',(1+k).toFixed(2)+'px');               // selected: navy outline (preview swatch)
 st.setProperty('--selsw',(3.2+1.8*k).toFixed(2));              // v99 CR3: selected outline, inset inside the cells and thinner than region borders (7); was 4.5+2.5k on the grid lines
 st.setProperty('--sdim',`rgba(17,24,39,${a(.17*k,.5)})`)}     // a selection darkens every unselected cell

// v42 Visuals pane: sliders 0–200 (100 = v40 default); mark outline opacity 0–100 (60 = v40). Darkness scales both ends of a colour
// toward #d1d5db (0) or black (200). Centre-mark --mn-light/#374151 and --mn-dark/#222 keep
// the size-based ramp; only the endpoints move. Outline vars multiply halo width (alpha stays 60%).
const VIS_KEYS=['cnDark','cnOut','mnDark','mnOut','cageDark','line','valOut'];
// v93: David's v92 Visuals settings are the defaults (fresh install and Reset).
// v94: sliders re-centred so David's v92 settings sit at 100 (markOutA stays a real 80% alpha, koMargin 0).
const VIS_DEF={cnDark:100,cnOut:100,mnDark:100,mnOut:100,cageDark:100,line:100,valOut:100,markOutA:80,letSize:100,koMargin:0};
// Piecewise-linear re-centring: 0 -> 0, 100 -> mid (the v92 effective value), 200 -> 200.
function remap100(val,mid){return val<=100?val*mid/100:mid+(val-100)*(200-mid)/100}
function loadVis(){
 const o=LS('sdk_visuals')||{},out={};
 for(const k of VIS_KEYS){const v=+o[k];out[k]=(o[k]!=null&&v>=0&&v<=200)?v:VIS_DEF[k]}
 const a=+o.markOutA;out.markOutA=(o.markOutA!=null&&a>=0&&a<=100)?a:VIS_DEF.markOutA;
 const ls=+o.letSize;out.letSize=(ls>=50&&ls<=150)?ls:VIS_DEF.letSize;
 const km=+o.koMargin;out.koMargin=(o.koMargin!=null&&km>=-40&&km<=40)?km:VIS_DEF.koMargin;
 return out}
let vis=loadVis();
function hexRgb(h){h=String(h).replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');const n=parseInt(h,16);return [n>>16&255,n>>8&255,n&255]}
function rgbCss(r,g,b){return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`}
function shadeRgb(rgb,pct){const t=pct/100;if(Math.abs(t-1)<1e-9)return rgb;if(t<=1){const f=[209,213,219];return rgb.map((x,i)=>x*t+f[i]*(1-t))}const u=t-1;return rgb.map(x=>x*(1-u))}
function shadeHex(hex,pct){return rgbCss(...shadeRgb(hexRgb(hex),pct))}
function hexToHsl(hex){
 const [r,g,b]=hexRgb(hex).map(x=>x/255);
 const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2;
 let h=0,s=0;
 if(max!==min){const d=max-min;s=l>0.5?d/(2-max-min):d/(max+min);
  h=(max===r?((g-b)/d+(g<b?6:0)):max===g?((b-r)/d+2):((r-g)/d+4))/6}
 return [h*360,s*100,l*100]}
function hslToRgb(h,s,l){
 h/=360;s/=100;l/=100;
 if(s<1e-9){const v=l*255;return [v,v,v]}
 const hue2rgb=(p,q,t)=>{if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p};
 const q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;
 return [hue2rgb(p,q,h+1/3)*255,hue2rgb(p,q,h)*255,hue2rgb(p,q,h-1/3)*255]}
// t=0 keeps the colour; t=1 pushes HSL saturation to 100% at the same lightness (no shift toward black).
function saturateHex(hex,t){const [h,s,l]=hexToHsl(hex);return rgbCss(...hslToRgb(h,s+(100-s)*t,l))}
// Near-grey / very dark strokes (arrows, thermos, kropki, …): low chroma or very dark.
function isNeutralLine(hex){const [h,s,l]=hexToHsl(hex),[r,g,b]=hexRgb(hex);return s<35||l<20||Math.max(r,g,b)-Math.min(r,g,b)<40}
// t=0 keeps the colour; t=1 is black, with saturation and lightness both falling so there is no hue shift (no blue cast).
function darkenNeutralHex(hex,t){const [h,s,l]=hexToHsl(hex);return rgbCss(...hslToRgb(h,0,l*(1-t)))}
// Outline sliders: 0 = none, 100 = v40 width (var unset), 200 = maxAt200 × the v40 width.
function outlineMult(pct,maxAt200){if(pct===100)return null;if(pct<=100)return pct/100;return 1+(pct-100)/100*(maxAt200-1)}
function setOutlineVar(st,name,pct,maxAt200){const m=outlineMult(pct,maxAt200);if(m===null)st.removeProperty(name);else st.setProperty(name,String(m))}
// Idle constraint-line colour/opacity. At 100, returns the v40 values unchanged (pixel-identical).
// Below 100, fade opacity. Above 100, opacity rises toward 1; coloured lines saturate, near-grey/dark lines darken toward black with no hue shift.
function lineStyle(col,op){const vl=remap100(vis.line,70);if(vl===100)return {col,op};const s=vl/100;if(s<=1)return {col,op:op*s};const t=s-1;return {col:(isNeutralLine(col)?darkenNeutralHex:saturateHex)(col,t),op:op+(1-op)*t}}
// v101 CR: pencil marks on a coloured cell background get +30% darkness and border (David's 100 -> 130),
// for both corner and centre marks. The boost applies to the slider values, clamped to the 0–200 range.
const COL_MARK_BOOST=1.3;
function applyColMarkBoost(){
 const st=document.documentElement.style,cl=v=>Math.min(200,Math.max(0,v*COL_MARK_BOOST));
 const mnD=remap100(cl(vis.mnDark),115),cnD=remap100(cl(vis.cnDark),70);
 st.setProperty('--mn-light-col',shadeHex('#374151',mnD));st.setProperty('--mn-dark-col',shadeHex('#222222',mnD));
 st.setProperty('--cn-color-col',rgbCss(...shadeRgb([44.5,49.5,57.5],cnD)));
 const mo=outlineMult(remap100(cl(vis.mnOut),120),5),co=outlineMult(remap100(cl(vis.cnOut),110),5);
 st.setProperty('--mn-outline-col',String(mo===null?1:mo));st.setProperty('--cn-outline-col',String(co===null?1:co))}
function applyVisuals(paint){
 const st=document.documentElement.style;
 applyColMarkBoost();
 // At default, leave the vars unset so the stylesheet is the v40 path (pixel-identical on uncoloured cells).
 setOutlineVar(st,'--mn-outline',remap100(vis.mnOut,120),5);
 setOutlineVar(st,'--cn-outline',remap100(vis.cnOut,110),5);
 setOutlineVar(st,'--val-outline',remap100(vis.valOut,105),4);
 if(vis.markOutA===60)st.removeProperty('--outline-a');else st.setProperty('--outline-a',vis.markOutA+'%');
 const mnD=remap100(vis.mnDark,115),cnD=remap100(vis.cnDark,70);
 if(mnD===100){st.removeProperty('--mn-light');st.removeProperty('--mn-dark')}
 else{st.setProperty('--mn-light',shadeHex('#374151',mnD));st.setProperty('--mn-dark',shadeHex('#222222',mnD))}
 if(cnD===100)st.removeProperty('--cn-color');
 else st.setProperty('--cn-color',rgbCss(...shadeRgb([44.5,49.5,57.5],cnD)));
 if(vis.letSize===100)st.removeProperty('--let-scale');else st.setProperty('--let-scale',String(vis.letSize/100));
 applyContrast();
 if(paint&&typeof renderLines==='function'&&typeof P!=='undefined'&&P){
  renderLines();renderThermos();renderWhispers();renderRenbans();renderRsl();renderZippers();renderPalindromes();renderLockouts();renderEntropics();renderModulars();renderNabners();renderBetweens();renderDiag();renderArrows();renderParity();renderDots();if(typeof renderPen==='function')renderPen();if(typeof renderKnockout==='function')renderKnockout()}
}
function saveVis(){SV('sdk_visuals',vis);SV('sdk_contrast',uiK)}

applyContrast();
applyVisuals(false);
const snap=()=>JSON.stringify({bt:P.betweens,rb:P.renbans,rs:P.rsls,zp:P.zippers,pl:P.palindromes,lo:P.lockouts,en:P.entropics,md:P.modulars,nb:P.nabners,qd:P.quads,wh:P.whispers,ar:P.arrows,kd:P.kropki,kn:P.kropkiNeg,ak:!!P.antiknight,dg:P.diagonal||'',ch:!!P.chaos,bd:P.borders||[],pen:normPen(P.pen),xv:P.xv,xnX:P.xvNegX,xnV:P.xvNegV,par:P.parity,th:P.thermos,gr:P.groups,ls:P.lineSums,g:P.givens,c:P.cages,v:P.v,cn:P.cn,mn:P.mn,col:P.col,bl:P.bl,s:P.solved});
function restore(s){const o=JSON.parse(s);Object.assign(P,{renbans:o.rb||[],rsls:o.rs||[],zippers:'zp' in o?o.zp||[]:(P.zippers||[]),palindromes:'pl' in o?o.pl||[]:(P.palindromes||[]),lockouts:'lo' in o?o.lo||[]:(P.lockouts||[]),entropics:'en' in o?o.en||[]:(P.entropics||[]),modulars:'md' in o?o.md||[]:(P.modulars||[]),nabners:'nb' in o?o.nb||[]:(P.nabners||[]),quads:'qd' in o?o.qd||[]:(P.quads||[]),whispers:o.wh||[],betweens:'bt' in o?o.bt||[]:(P.betweens||[]),arrows:o.ar||[],kropki:o.kd||[],kropkiNeg:!!o.kn,antiknight:'ak' in o?!!o.ak:!!P.antiknight,diagonal:'dg' in o?o.dg||'':(P.diagonal||''),chaos:'ch' in o?!!o.ch:!!P.chaos,borders:'bd' in o?normBorders(o.bd):normBorders(P.borders),pen:'pen' in o?normPen(o.pen):normPen(P.pen),xv:o.xv||[],xvNegX:!!o.xnX,xvNegV:!!o.xnV,parity:o.par&&o.par.length===81?o.par:Array(81).fill(''),thermos:o.th||[],groups:o.gr||{},lineSums:o.ls||{},givens:o.g,cages:o.c,v:o.v,cn:o.cn,mn:o.mn,col:o.col,bl:o.bl,lt:o.lt,solved:o.s});migrateLetters(P)}
function act(fn){const before=snap();fn();const after=snap();if(after!==before){undoS.push(before);if(undoS.length>500)undoS.shift();redoS=[];save()}render()}
function undo(){if(!undoS.length)return;clearPlaceFade();postPlaceCell=-1;redoS.push(snap());restore(undoS.pop());save();editCage=-1;editLine=-1;render()}
function redo(){if(!redoS.length)return;clearPlaceFade();postPlaceCell=-1;undoS.push(snap());restore(redoS.pop());save();editCage=-1;editLine=-1;render()}

// ---------- Build static DOM (never rebuilt mid-tap) ----------
const grid=$('#grid'),ink=$('#ink'),sumLayer=$('#sums'),cellcol=$('#cellcol'),cells=[],inkCells=[],sumCells=[],colCells=[];
for(let i=0;i<81;i++){const d=document.createElement('div');d.className='cell';cells.push(d);grid.appendChild(d);const e=document.createElement('div');e.className='cell';inkCells.push(e);ink.appendChild(e);const s=document.createElement('div');s.className='cell';sumCells.push(s);sumLayer.appendChild(s);const bg=document.createElement('div');bg.className='bg';colCells.push(bg);cellcol.appendChild(bg)}
const pad=$('#pad');const padBtns=[];
for(let d=1;d<=9;d++){const b=document.createElement('button');b.dataset.d=d;b.innerHTML=`<span class="sw"></span><span class="n">${d}</span><span class="cpm minus" data-op="-">−</span><span class="cpm plus" data-op="+">+</span>`;pad.appendChild(b);padBtns.push(b)}
const sumPad=$('#sumPad');[1,2,3,4,5,6,7,8,9,0].forEach(d=>{const b=document.createElement('button');b.dataset.s=d;b.textContent=d;sumPad.appendChild(b)});
const sb=document.createElement('button');sb.dataset.s='bk';sb.textContent='⌫';sumPad.appendChild(sb);sumPad.style.gridTemplateColumns='repeat(6,1fr)';
const givPad=$('#givPad');for(let d=1;d<=9;d++){const b=document.createElement('button');b.dataset.g=d;b.textContent=d;givPad.appendChild(b)}
{const b=document.createElement('button');b.dataset.g=0;b.className='act';b.textContent='⌫ Clear';givPad.appendChild(b)}

// ---------- Rendering ----------
function pie(o){o=normCol(o);const cs=o.c;if(!cs.length)return'transparent';if(cs.length===1)return COLOURS[cs[0]-1];
 const n=cs.length,boost=o.b&&cs.includes(o.b)?o.b:0;
 const share=id=>boost?(id===boost?2/3:(1/3)/(n-1)):1/n;
 let acc=0;const stops=cs.map((id,k)=>{const a=acc;acc+=share(id);return `${COLOURS[id-1]} ${a*100}% ${k===cs.length-1?100:acc*100}%`});
 // Start 30° clockwise from 12 o'clock so a 50-50 split has its dividing line 30° from vertical; all pies use this start.
 return 'conic-gradient(from 30deg,'+stops.join(',')+')'}
// v85 X-sums: clues sit outside the grid, so a puzzle with X-sums insets the grid inside #gridWrap
// (only on the sides that carry clues) and draws the clues in the freed margin.
function xsInset(){const X=[...((P&&P.xsums)||[]),...((P&&P.sandwich)||[])],has=sd=>X.some(x=>x.side===sd);
 // v86: reserve the margin on all four sides whenever the puzzle has X-sums, so the grid stays square and centred
 // v88: little killer clues use the same margin
 const on=has('top')||has('bottom')||has('left')||has('right')||!!((P&&P.lk)||[]).length;
 $('#gridWrap').classList.toggle('xsw',on);
 for(const k of ['t','b','l','r'])$('#gridWrap').style.setProperty('--xs'+k,on?'var(--xsm)':'0px');
 if(on){const wr=$('#gridWrap').clientWidth;if(wr)$('#gridWrap').style.setProperty('--xsc',(wr/10)+'px')}}
function renderXsums(){xsInset();let el=$('#xsums');if(!el){el=document.createElement('div');el.id='xsums';el.setAttribute('aria-hidden','true');$('#gridWrap').appendChild(el)}
 const X=[...((P&&P.xsums)||[]).map(x=>({x,st:xsState(x)})),...((P&&P.sandwich)||[]).map(x=>({x,st:swState(x)}))];el.innerHTML=X.map(({x,st},k)=>{return `<span class="xs xs-${x.side}${st==='bad'?' xbad':st==='ok'?' xok':''}" data-k="${k}" style="--n:${x.n-1}">${x.sum}</span>`}).join('')+((P&&P.lk)||[]).map((x,k)=>lkHTML(x,k)).join('')}
// v88 little killers: a clue sits in the margin spot (row/column 0 or 10) and its arrow points along a diagonal into the grid.
function lkCells(x){const D=LK_DIRS[x.d],out=[];if(!D)return out;let r=x.r+D[0],c=x.c+D[1];while(r>=1&&r<=9&&c>=1&&c<=9){out.push((r-1)*9+c-1);r+=D[0];c+=D[1]}return out}
function lkState(x){const v=lkCells(x).map(valAt),s=v.reduce((a,b)=>a+(b||0),0),u=v.filter(d=>!d).length;
 if(s+u>x.sum||s+9*u<x.sum)return 'bad';if(!u)return s===x.sum?'ok':'bad';return ''}
function lkHTML(x,k){const st=lkState(x),D=LK_DIRS[x.d],side=x.c===0||x.c===10,tb=x.r===0||x.r===10,corner=side&&tb;
 const W='(100% - var(--xsl,0px) - var(--xsr,0px))/9',H='(100% - var(--xst,0px) - var(--xsb,0px))/9';
 const left=x.c===0?'0px':x.c===10?'calc(100% - var(--xsr,0px))':`calc(var(--xsl,0px) + ${x.c-1}*${W})`,width=x.c===0||x.c===10?'var(--xsm)':`calc(${W})`;
 const top=x.r===0?'0px':x.r===10?'calc(100% - var(--xsb,0px))':`calc(var(--xst,0px) + ${x.r-1}*${H})`,height=x.r===0||x.r===10?'var(--xsm)':`calc(${H})`;
 // arrow in the corner of the spot that touches the target diagonal; the number sits away from it
 const ax=D[1]>0?'right':'left',ay=D[0]>0?'bottom':'top',rot={ur:0,dr:90,dl:180,ul:270}[x.d];
 const arrow=`<svg class="lka" style="${ax}:0;${ay}:0" viewBox="0 0 10 10" aria-hidden="true"><g transform="rotate(${rot} 5 5)"><path d="M1.5 8.5L8.5 1.5M3.6 1.5H8.5V6.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
 const cls=`xs lk${corner?' lkc':side?' lks':' lkt'} lk-${x.d}${st==='bad'?' xbad':st==='ok'?' xok':''}`;
 return `<span class="${cls}" data-lk="${k}" style="left:${left};top:${top};width:${width};height:${height}"><b class="lkn">${x.sum}</b>${arrow}</span>`}
// v87 sandwich clues: the clue is the sum of the digits between the 1 and the 9 in its row/column.
function swLine(x){const k=x.n-1,R=[...Array(9)].map((_,i)=>i);
 if(x.side==='left'||x.side==='right')return R.map(i=>k*9+i);return R.map(i=>i*9+k)}
function swState(x){const v=swLine(x).map(valAt);
 const h1=v.indexOf(1),h9=v.indexOf(9),p1=[],p9=[];for(let i=0;i<9;i++){if(h1>=0?i===h1:!v[i])p1.push(i);if(h9>=0?i===h9:!v[i])p9.push(i)}
 let any=false,all=true;
 for(const a of p1)for(const b of p9){if(a===b)continue;
  const lo=Math.min(a,b),hi=Math.max(a,b),bet=v.slice(lo+1,hi);
  if(bet.includes(1)||bet.includes(9))continue;
  const known=bet.filter(Boolean),unk=bet.length-known.length,sum=known.reduce((s,d)=>s+d,0);
  if(known.length!==new Set(known).size)continue;
  const pool=[2,3,4,5,6,7,8].filter(d=>!known.includes(d));
  const mn=sum+(unk?pool.slice(0,unk).reduce((s,d)=>s+d,0):0),mx=sum+(unk?pool.slice(-unk).reduce((s,d)=>s+d,0):0);
  if(x.sum<mn||x.sum>mx)continue;
  any=true;if(unk||!v[a]||!v[b])all=false}
 if(!any)return 'bad';
 if(v.every(Boolean))return sandOk(v,x.sum)?'ok':'bad';
 return (all&&v.includes(1)&&v.includes(9))?'ok':''}
function sandOk(v,s){const a=v.indexOf(1),b=v.indexOf(9);if(a<0||b<0)return false;const lo=Math.min(a,b),hi=Math.max(a,b);return v.slice(lo+1,hi).reduce((x,d)=>x+d,0)===s}
// v85 X-sums. xsLine returns the 9 cells of the clue's row/column, starting from the side nearest the clue.
function xsLine(x){const k=x.n-1,R=[...Array(9)].map((_,i)=>i),out=[];
 if(x.side==='left')return R.map(i=>k*9+i);if(x.side==='right')return R.map(i=>k*9+8-i);
 if(x.side==='top')return R.map(i=>i*9+k);return R.map(i=>(8-i)*9+k)}
// state: 'bad' when the clue can't hold any more, 'ok' when it's satisfied, '' otherwise
function xsState(x){const cs=xsLine(x),v=cs.map(valAt),X=v[0];
 if(X){const seg=v.slice(0,X),known=seg.filter(Boolean),s=known.reduce((a,b)=>a+b,0),unk=seg.length-known.length;
  if(s>x.sum||known.length!==new Set(known).size)return 'bad';
  if(!unk)return s===x.sum?'ok':'bad';
  // bounds: unknown cells in the segment are distinct from each other and from known ones
  const pool=[1,2,3,4,5,6,7,8,9].filter(d=>!known.includes(d));
  const lo=s+pool.slice(0,unk).reduce((a,b)=>a+b,0),hi=s+pool.slice(-unk).reduce((a,b)=>a+b,0);
  return (x.sum<lo||x.sum>hi)?'bad':''}
 // first cell unknown: try each candidate X
 for(let c=1;c<=9;c++){if(!v.slice(1).length)break;
  const seg=[c,...v.slice(1,c)];const known=seg.filter(Boolean),unk=seg.length-known.length,s=known.reduce((a,b)=>a+b,0);
  if(s>x.sum||known.length!==new Set(known).size)continue;
  const pool=[1,2,3,4,5,6,7,8,9].filter(d=>!known.includes(d));
  const lo=s+pool.slice(0,unk).reduce((a,b)=>a+b,0),hi=s+pool.slice(-unk).reduce((a,b)=>a+b,0);
  if(x.sum>=lo&&x.sum<=hi)return ''}
 return 'bad'}
let xsumBad=new Set(),swBad=new Set();
let bad=new Set(),cageBad=new Set(),thermoBad=new Set(),arrowBad=new Set(),whisperBad=new Set(),betweenBad=new Set(),renbanBad=new Set(),rslBad=new Set(),zipperBad=new Set(),palindromeBad=new Set(),lockoutBad=new Set(),entropicBad=new Set(),modularBad=new Set(),nabnerBad=new Set(),quadBad=new Set(),dotBad=new Set(),negBad=[],xvBad=new Set(),xvNegBad=[],parityBad=new Set();
// Thermo: digits at positions a<b need v[b]-v[a] >= b-a, and position k (of n) can only hold k+1 .. 9-(n-1-k).
function thermoConflicts(t,out){const cs=t.cells,n=cs.length;let broke=false;
 if(t.slow){ // v78 slow thermo: digits never decrease from the bulb (equal digits are fine unless the two cells share a row, column or box, which the normal clash check already flags)
  for(let a=0;a<n;a++){const va=valAt(cs[a]);if(!va)continue;for(let b=a+1;b<n;b++){const vb=valAt(cs[b]);if(vb&&vb<va){out.add(cs[a]);out.add(cs[b]);broke=true}}}
  return broke}
 for(let a=0;a<n;a++){const va=valAt(cs[a]);if(!va)continue;
  if(va<a+1||va>9-(n-1-a)){out.add(cs[a]);broke=true}
  for(let b=a+1;b<n;b++){const vb=valAt(cs[b]);if(vb&&vb-va<b-a){out.add(cs[a]);out.add(cs[b]);broke=true}}}
 return broke}
// Arrow: unknown circle digits count as 1..9, empty shaft cells as 1..9. Broken when the shaft's
// smallest possible total is above the circle's largest, or its largest is below the circle's smallest
// (so a full arrow with the wrong sum, or a shaft that already adds up to the circle or more with cells left).
function arrowConflicts(a,out){const b=a.b||1,circ=a.cells.slice(0,b);let lo=0,hi=0;
 for(const i of circ){const v=valAt(i);lo=lo*10+(v||1);hi=hi*10+(v||9)}
 // Each shaft sums to the circle independently; a conflict is when no circle value in [lo,hi] can be a sum of every shaft.
 let slo=lo,shi=hi;
 for(const sh of arrowShafts(a)){let s=0,e=0;for(const i of sh){const v=valAt(i);if(v)s+=v;else e++}slo=Math.max(slo,s+e);shi=Math.min(shi,s+9*e)}
 if(slo<=shi)return false;
 for(const i of arrowAllCells(a))if(valAt(i))out.add(i);return true}
// Whisper: two neighbours on the line with placed digits less than 5 apart, or a 5 anywhere on the line.
// v75 between line: with both circles placed, a line digit outside the open range (or equal circles).
// Cheaper early checks: a line digit equal to a placed circle, or line digits on both sides of one placed circle.
function betweenConflicts(b,out){const cs=b.cells,n=cs.length,A=valAt(cs[0]),B=valAt(cs[n-1]),mid=cs.slice(1,-1);let broke=false;
 const flag=(...xs)=>{xs.forEach(i=>out.add(i));broke=true};
 if(A&&B){const lo=Math.min(A,B),hi=Math.max(A,B);if(hi-lo<2&&mid.length)flag(cs[0],cs[n-1]);for(const i of mid){const v=valAt(i);if(v&&(v<=lo||v>=hi))flag(i,cs[0],cs[n-1])}return broke}
 const E=A||B,ei=A?cs[0]:cs[n-1];if(!E)return false;
 let up=null,dn=null;for(const i of mid){const v=valAt(i);if(!v)continue;if(v===E)flag(i,ei);else if(v>E)up=up??i;else dn=dn??i}
 if(up!=null&&dn!=null)flag(up,dn,ei);
 if(E===1||E===9){for(const i of mid){const v=valAt(i);if(v&&((E===1&&v>=9)||(E===9&&v<=1)))flag(i,ei)}}
 return broke}
function whisperConflicts(w,out){const cs=w.cells;let broke=false;
 for(let k=0;k<cs.length;k++){const v=valAt(cs[k]);if(v===5){out.add(cs[k]);broke=true}
  if(k&&v){const u=valAt(cs[k-1]);if(u&&Math.abs(u-v)<WGAP){out.add(cs[k]);out.add(cs[k-1]);broke=true}}}
 return broke}
// Renban: a repeated digit on the line, or placed digits spread wider than the line allows (max − min > n − 1).
// v74: an out-of-order renban (r.ooo) also may not read straight up or straight down once every cell is filled.
function renbanConflicts(r,out){const c0=renbanConflicts0(r,out);if(c0||!r.ooo)return c0;const vs=r.cells.map(valAt);if(vs.some(v=>!v))return false;
 const up=vs.every((v,k)=>!k||v>vs[k-1]),dn=vs.every((v,k)=>!k||v<vs[k-1]);if(up||dn){r.cells.forEach(i=>out.add(i));return true}return false}
function renbanConflicts0(r,out){const cs=r.cells,vs=cs.map(valAt),pl=vs.filter(Boolean);if(!pl.length)return false;
 const rep=new Set(pl).size<pl.length,wide=Math.max(...pl)-Math.min(...pl)>cs.length-1;if(!rep&&!wide)return false;
 if(rep){const m={};cs.forEach((i,k)=>{if(vs[k])(m[vs[k]]=m[vs[k]]||[]).push(i)});for(const d in m)if(m[d].length>1)m[d].forEach(i=>out.add(i))}
 if(wide)cs.forEach((i,k)=>{if(vs[k])out.add(i)});return true}
// v71: global-rule badges. One registry drives the badges beside Σ and the single rules panel they all open.
// To add a global rule: push {id,icon,name,desc,on:p=>…} here (and a Help entry); its badge and panel row appear when on(P) is true.
const GLOBAL_RULES=[
 {id:'antiknight',icon:'♞',name:'Anti-knight',desc:"Identical digits can't be a chess knight's move apart.",on:p=>!!p.antiknight},
 {id:'diagonal',icon:p=>p.diagonal==='up'?'⤢':p.diagonal==='down'?'⤡':'✕',name:p=>p.diagonal==='both'?'Diagonals':'Diagonal',desc:p=>p.diagonal==='both'?'Both marked diagonals (r1c1–r9c9 and r9c1–r1c9) contain 1–9 once each; digits on a diagonal never repeat.':`The marked diagonal (${p.diagonal==='up'?'r9c1 to r1c9':'r1c1 to r9c9'}) contains 1–9 once each; digits on it never repeat.`,on:p=>!!p.diagonal}
];
// v87 difficulty: optional `difficulty N` (0.5–5, halves allowed) on our own indicative scale. Shown as small stars.
function diffStars(d){let h='';for(let i=1;i<=5;i++){const f=d>=i?1:d>=i-0.5?0.5:0;h+=`<span class="ds${f===1?' on':f===0.5?' half':''}">★</span>`}return h}
function diffWord(d){return d<=1.5?'Easy':d<=2.5?'Medium':d<=3.5?'Hard':'Expert'}
function diffHTML(p,where){const d=p&&p.difficulty;if(d==null)return '';return `<span class="dif dif-${where}" role="img" aria-label="Difficulty ${d} of 5, ${diffWord(d)}" title="Difficulty ${d} of 5">${diffStars(d)}</span>`}
// v77: rule fields may be functions of the puzzle (the diagonal rule names its direction).
const ruleF=(r,k)=>typeof r[k]==='function'?r[k](P):r[k];
let badgeSig='';
function activeRules(){return GLOBAL_RULES.filter(r=>P&&r.on(P))}
// v79: one rules button on every puzzle (beside Σ). It shows the global-rule icon(s) when the puzzle has any, else ℹ;
// tapping it opens the rules card: name, byline, the rules paragraph, then the whole-grid rules (the old v71 panel).
function renderBadges(){const el=$('#gBadges');if(!el)return;const act=activeRules(),sig='R|'+act.map(r=>r.id+':'+ruleF(r,'desc')).join(',');if(sig===badgeSig)return;badgeSig=sig;
 const ic='<span class="rbi rinfo">i</span>'+act.map(r=>`<span class="rbi">${ruleF(r,'icon')}</span>`).join('');
 el.innerHTML=`<button type="button" class="akb rulesb${act.length?' wide':''}" id="bRules" aria-label="Puzzle rules: tap to read" title="Rules${act.length?': '+esc(act.map(r=>ruleF(r,'name')).join(', ')):''}">${ic}</button>`}
function bylineOf(p){if(!p)return '';if(p.author)return 'by '+p.author;if(p.generated)return 'Generated';return ''}
// v79: plain-English rules, one sentence per mechanic present, in the order used by the Help.
function rulesSentences(p){p=p||P;const S=[p.chaos?'Chaos Construction rules apply. Divide the grid into nine orthogonally connected 9-cell regions, and place the digits 1–9 once in every row, column and region.':'Normal sudoku rules apply. (Place the digits 1–9, once each, in every row, column and 3×3 box.)'];
 const cg=p.cages||[];if(cg.length&&p.cagerepeat)S.push('Digits may repeat within a cage if the other rules allow it.');else if(cg.length){const withSum=cg.filter(c=>c.sum!=null).length;S.push(withSum===0?'Digits in a cage do not repeat.':withSum===cg.length?"Digits in a cage do not repeat and sum to the number in the cage's top-left corner.":"Digits in a cage do not repeat and sum to the number in the cage's top-left corner (if given).")}
 const th=p.thermos||[];if(th.some(t=>!t.slow))S.push('Digits along a thermometer strictly increase from the bulb end.');
 if(th.some(t=>t.slow))S.push("Digits along a slow thermometer (drawn with a dashed stripe) never decrease from the bulb end; a digit may repeat only in cells that don't share a row, column or box.");
 const ar=p.arrows||[];if(ar.length){let t="Digits along an arrow sum to the digit in that arrow's circle.";const mb=Math.max(...ar.map(a=>a.b||1));if(mb>1)t+=` A circle that covers ${mb===2?'two cells':'two or three cells'} is read as a ${mb===2?'two':'multi'}-digit number, left to right or top to bottom.`;if(ar.some(a=>(a.forks||[]).length))t+=' Each shaft of a forked arrow sums to the circle on its own.';S.push(t)}
 if((p.whispers||[]).length)S.push('Adjacent digits along a green German whisper line differ by at least 5.');
 if((p.betweens||[]).length)S.push('Digits on a between line lie strictly between the digits in the two circles at its ends.');
 const rb=p.renbans||[];if(rb.length){S.push('Digits on a purple renban line are a set of consecutive digits, in any order, with no repeats.');if(rb.some(r=>r.ooo))S.push('On an out-of-order renban (drawn with a dashed stripe), the digits must not run straight up or straight down along the line.')}
 if((p.rsls||[]).length)S.push('Box borders divide each cyan region-sum line into segments; the digits on every segment of a line have the same sum. Different lines may have different sums.');
 if((p.zippers||[]).length)S.push("On a zipper line, digits the same distance from the line's centre sum to the same total; on an odd-length line that total is the centre digit.");
 if((p.palindromes||[]).length)S.push('A grey palindrome line reads the same forwards and backwards.');
 if((p.lockouts||[]).length)S.push('Lockout line: the digits in the two diamonds at the ends of a blue line differ by at least 4, and no digit on the line between them lies between (or equals) the two diamond digits.');
 if((p.quads||[]).length)S.push('Every digit in a white circle appears at least once in the four cells around that circle'+((p.quads||[]).some(q=>new Set(q.ds).size<q.ds.length)?'; a digit shown twice appears twice':'')+'.');
 if((p.lk||[]).length)S.push('Little killer: a number outside the grid is the sum of the digits along the diagonal its arrow points to. Digits may repeat along a diagonal if the other rules allow it.');
 if((p.sandwich||[]).length)S.push('Sandwich: a number outside the grid is the sum of the digits between the 1 and the 9 in that row or column.');
 if((p.xsums||[]).length)S.push('X-sums: a number outside the grid is the sum of the first X digits in that row or column, counted from the side nearest the clue, where X is the first digit seen from that side.');
 if(p.whisperloop)S.push('Whisper Loop: draw a single loop of orthogonally connected cells that never touches itself orthogonally (diagonal touching is allowed); neighbouring digits along the loop differ by at least 5. Box borders divide the loop into segments, and the digit in each circle (all circles are on the loop) counts the cells in its segment.');
 if((p.nabners||[]).length)S.push('Nabner line: no two digits anywhere on a golden Nabner line may be equal or consecutive in value, even when they are not neighbours on the line.');
 if((p.modulars||[]).length)S.push('On a teal modular line, every three cells in a row along the line contain one digit from each of the groups 1-4-7, 2-5-8 and 3-6-9.');
 if((p.entropics||[]).length)S.push('Any three consecutive cells along an orange entropic line contain one low digit (1–3), one middle digit (4–6) and one high digit (7–9).');
 const kd=p.kropki||[],hw=kd.some(d=>d.t==='w'),hb=kd.some(d=>d.t==='b');
 if(hw)S.push('Digits separated by a white dot are consecutive.');if(hb)S.push('Digits separated by a black dot are in a 1:2 ratio (one is double the other).');
 if(p.kropkiNeg)S.push(hw||hb?'All possible dots are given: neighbours without a dot are neither consecutive nor in a 1:2 ratio.':'No two orthogonal neighbours are consecutive or in a 1:2 ratio.');
 const xv=p.xv||[],hx=xv.some(d=>d.t==='x'),hv=xv.some(d=>d.t==='v');
 if(hx)S.push('Digits separated by an X sum to 10.');if(hv)S.push('Digits separated by a V sum to 5.');
 if(p.xvNegX&&p.xvNegV)S.push('All X and V are given: neighbours without one sum to neither 10 nor 5.');else if(p.xvNegX)S.push("All X are given: neighbours without an X don't sum to 10.");else if(p.xvNegV)S.push("All V are given: neighbours without a V don't sum to 5.");
 const par=p.parity||[];if(par.includes('o'))S.push('A digit in a grey circle is odd.');if(par.includes('e'))S.push('A digit in a grey square is even.');
 for(const r of GLOBAL_RULES)if(r.on(p))S.push(typeof r.desc==='function'?r.desc(p):r.desc);
 return S}
function rulesText(p){p=p||P;return (p.rules&&p.rules.trim())?p.rules.trim():rulesSentences(p).join(' ')}
function showRules(){if(!P)return;const act=activeRules(),by=bylineOf(P);
 $('#mbox').innerHTML=`<div class="rcard"><h2 class="rcname">${esc(P.name||'Untitled')}</h2>${by?`<div class="rcby">${esc(by)}</div>`:''}${P.difficulty!=null?`<div class="rcdif">${diffHTML(P,'rules')}<span>Difficulty ${P.difficulty} of 5 · ${diffWord(P.difficulty)}</span></div>`:''}<p class="rctext" id="rcText">${esc(rulesText(P))}</p></div><div class="r"><button class="btn" id="gClose">Close</button></div>`;
 showModal();$('#gClose').onclick=closeModal}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#gBadges .rulesb');if(b)showRules()});
// v70: cells a chess knight's move away (for the anti-knight rule).
const KNIGHT=Array.from({length:81},(_,i)=>{const r=i/9|0,c=i%9,o=[];for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){const R=r+dr,C=c+dc;if(R>=0&&R<9&&C>=0&&C<9)o.push(R*9+C)}return o});
function knightCells(i){return KNIGHT[i]}
// v77 diagonal (X) rule. P.diagonal is '' | 'down' (r1c1–r9c9) | 'up' (r9c1–r1c9) | 'both'.
function normDiag(d){d=String(d==null?'':d).toLowerCase();return d===''||d==='false'||d==='none'||d==='off'?'':({both:'both',x:'both',all:'both','true':'both',down:'down',main:'down','\\':'down',neg:'down','-':'down',up:'up',anti:'up','/':'up',pos:'up','+':'up'}[d]||null)}
const DIAG_DOWN=Array.from({length:9},(_,k)=>k*10),DIAG_UP=Array.from({length:9},(_,k)=>k*8+8);
function diagLines(p){const d=(p||P)&&(p||P).diagonal;return d==='both'?[DIAG_DOWN,DIAG_UP]:d==='down'?[DIAG_DOWN]:d==='up'?[DIAG_UP]:[]}
function diagPeers(i){const o=[];for(const L of diagLines())if(L.includes(i))for(const j of L)if(j!==i&&!o.includes(j))o.push(j);return o}
let dgBad=[];
let akBad=[];
function computeConflicts(force){bad=new Set();cageBad=new Set();thermoBad=new Set();arrowBad=new Set();
 if(!force&&!editing&&optCheck==='off'){whisperBad=new Set();betweenBad=new Set();renbanBad=new Set();modularBad=new Set();rslBad=new Set();zipperBad=new Set();palindromeBad=new Set();lockoutBad=new Set();entropicBad=new Set();nabnerBad=new Set();quadBad=new Set();xsumBad=new Set();swBad=new Set();dotBad=new Set();negBad=[];xvBad=new Set();xvNegBad=[];dgBad=[];akBad=[];parityBad=new Set();return}
 (P.arrows||[]).forEach((a,k)=>{if(arrowConflicts(a,bad))arrowBad.add(k)});
 whisperBad=new Set();(P.whispers||[]).forEach((w,k)=>{if(whisperConflicts(w,bad))whisperBad.add(k)});
 betweenBad=new Set();(P.betweens||[]).forEach((b,k)=>{if(betweenConflicts(b,bad))betweenBad.add(k)});
 renbanBad=new Set();(P.renbans||[]).forEach((r,k)=>{if(renbanConflicts(r,bad))renbanBad.add(k)});modularBad=new Set();(P.modulars||[]).forEach((ml,k)=>{if(modularConflicts(ml,bad))modularBad.add(k)});rslBad=new Set();(P.rsls||[]).forEach((r,k)=>{if(rslConflicts(r,bad))rslBad.add(k)});zipperBad=new Set();(P.zippers||[]).forEach((z,k)=>{if(zipperConflicts(z,bad))zipperBad.add(k)});palindromeBad=new Set();(P.palindromes||[]).forEach((pl,k)=>{if(palindromeConflicts(pl,bad))palindromeBad.add(k)});lockoutBad=new Set();(P.lockouts||[]).forEach((lo,k)=>{if(lockoutConflicts(lo,bad))lockoutBad.add(k)});entropicBad=new Set();(P.entropics||[]).forEach((el,k)=>{if(entropicConflicts(el,bad))entropicBad.add(k)});nabnerBad=new Set();(P.nabners||[]).forEach((nb,k)=>{if(nabnerConflicts(nb,bad))nabnerBad.add(k)});quadBad=new Set();(P.quads||[]).forEach((q,k)=>{if(quadBroken(q))quadBad.add(k)});xsumBad=new Set();(P.xsums||[]).forEach((x,k)=>{if(xsState(x)==='bad'){xsumBad.add(k);const cs=xsLine(x),X=valAt(cs[0]);if(X)cs.slice(0,X).forEach(i=>{if(valAt(i))bad.add(i)});else if(cs.every(i=>valAt(i)))cs.forEach(i=>bad.add(i))}});swBad=new Set();(P.sandwich||[]).forEach((x,k)=>{if(swState(x)==='bad'){swBad.add(k);const cs=swLine(x);if(cs.every(i=>valAt(i)))cs.forEach(i=>bad.add(i))}});dotBad=new Set();negBad=[];
 (P.kropki||[]).forEach((d,k)=>{const x=valAt(d.a),y=valAt(d.b);if(x&&y&&(!dotOK(d.t,x,y)||(P.mod3Edges&&x%3===y%3))){dotBad.add(k);bad.add(d.a);bad.add(d.b)}});
 if(P.kropkiNeg)for(let i=0;i<81;i++)for(const j of [COL(i)<8?i+1:-1,i<72?i+9:-1]){if(j<0||dotAt(P,i,j)>=0)continue;const x=valAt(i),y=valAt(j);if(x&&y&&dotAny(x,y)){bad.add(i);bad.add(j);negBad.push([i,j])}}
 (P.thermos||[]).forEach((t,k)=>{if(thermoConflicts(t,bad))thermoBad.add(k)});
 const units=activeHouses().concat(P.cagerepeat?[]:P.cages.map(c=>c.cells));
 for(const u of units){const m={};for(const i of u){const v=valAt(i);if(v)(m[v]=m[v]||[]).push(i)}for(const k in m)if(m[k].length>1)m[k].forEach(i=>bad.add(i))}
 P.cages.forEach((c,k)=>{let s=0,f=0;for(const i of c.cells){const v=valAt(i);if(v){s+=v;f++}}if(c.sum!=null&&(s>c.sum||(f===c.cells.length&&s!==c.sum)))cageBad.add(k)})
 xvBad=new Set();xvNegBad=[];
 (P.xv||[]).forEach((d,k)=>{const x=valAt(d.a),y=valAt(d.b);if(x&&y&&(!xvOK(d.t,x,y)||(P.mod3Edges&&x%3===y%3))){xvBad.add(k);bad.add(d.a);bad.add(d.b)}});
 if(P.xvNegX||P.xvNegV)for(let i=0;i<81;i++)for(const j of [COL(i)<8?i+1:-1,i<72?i+9:-1]){
  if(j<0||xvAt(P,i,j)>=0)continue;const x=valAt(i),y=valAt(j);if(!x||!y)continue;
  if((P.xvNegX&&x+y===10)||(P.xvNegV&&x+y===5)){bad.add(i);bad.add(j);xvNegBad.push([i,j])}}
 // v70 anti-knight: identical digits a knight's move apart clash.
 // v77 diagonal: equal digits on a marked diagonal clash.
 dgBad=[];for(const L of diagLines())for(let a=0;a<9;a++){const v=valAt(L[a]);if(!v)continue;for(let b=a+1;b<9;b++)if(valAt(L[b])===v){bad.add(L[a]);bad.add(L[b]);dgBad.push([L[a],L[b]])}}
 akBad=[];if(P.antiknight)for(let i=0;i<81;i++){const v=valAt(i);if(!v)continue;for(const j of knightCells(i))if(j>i&&valAt(j)===v){bad.add(i);bad.add(j);akBad.push([i,j])}}
 parityBad=new Set();
 // v88: the same big letter twice in a row, column or box clashes (letters stand for one digit each)
 {const B=P.bl||[];for(let i=0;i<81;i++){if(!B[i])continue;for(let j=i+1;j<81;j++)if(B[j]===B[i]&&(ROW(i)===ROW(j)||COL(i)===COL(j)||(!P.chaos&&BOX(i)===BOX(j)))){bad.add(i);bad.add(j)}}}
 (P.parity||[]).forEach((m,i)=>{const v=valAt(i);if(!m||!v)return;if((m==='o'&&v%2===0)||(m==='e'&&v%2===1)){parityBad.add(i);bad.add(i)}})}
// v89: the highlight key is a digit 1–9 or a big letter 'A'–'I' (letters highlight like digits).
const bigAt=i=>valAt(i)||((P.bl||[])[i]||'');
function noteMark(d,weak){return numSel&&String(d)===String(numSel)?(weak===true?`<span class="nh2">${d}</span>`:`<span class="nh">${d}</span>`):`<span>${d}</span>`}
// v83: a quadruple circle sits on a cell corner, next to the digits of its circle, so corner pencil marks (and
// corner letters) near that corner move inward, clear of the circle. Returns which corners of cell i touch one.
function quadCorners(i){const r=Math.floor(i/9),c=i%9,Q=P.quads||[],has=(R,C)=>R>=1&&R<=8&&C>=1&&C<=8&&Q.some(q=>q.tl===(R-1)*9+C-1);
 return {tl:has(r,c),tr:has(r,c+1),bl:has(r+1,c),br:has(r+1,c+1)}}
// v88 CR: corner marks are packed by count into perimeter slots, in sorted order (letters A–I, then 1–9):
// 1 TL · 2 TL TR · 3 TL TM TR · 4 +BL · 5 +BR · 6 +BM · 7 +ML · 8 +MR (all eight; the centre stays clear for centre marks).
// 9+ marks: a compact layout (two side marks, the rest split over the top and bottom rows, shrunk to fit).
const CN_LAYOUT=[[],['tl'],['tl','tr'],['tl','tm','tr'],['tl','tm','tr','bl'],['tl','tm','tr','bl','br'],['tl','tm','tr','bl','bm','br'],['tl','tm','tr','ml','bl','bm','br'],['tl','tm','tr','ml','mr','bl','bm','br']];
const CN_X={l:17,m:50,r:83},CN_Y={t:18,m:50,b:82};
function cornerSlots(n,anc,qc){const out=[];let fs=23;
 const row=(k,y,x0,x1)=>{const xs=[];for(let j=0;j<k;j++)xs.push(k===1?x0:x0+(x1-x0)*j/(k-1));return xs.map(x=>({x,y}))};
 if(n<=8){const L=CN_LAYOUT[n],top=L.filter(s=>s[0]==='t');
  for(const s of L){let x=CN_X[s[1]],y=CN_Y[s[0]];
   // cage anchor: the cage total sits top-left, so the top row packs to the right of it
   if(anc&&s[0]==='t')x=[[60],[54,82],[50,68,86]][top.length-1][top.indexOf(s)];
   // quadruple circle on that corner: move the corner mark inward, clear of the circle
   let k8=false;
   if(qc&&(s==='tl'||s==='tr'||s==='bl'||s==='br')&&qc[s]&&!(anc&&s==='tl')){
    // slide along the cell edge toward the middle of that edge; if that edge is full, move inward (below the side
    // slot when there are 7), or for 8 marks into the gap between the side slot and the bottom/top row, shrunk
    if(L.filter(q=>q[0]===s[0]).length<3)x=s[1]==='l'?36:64;
    else if(n===7){k8=true;x=s[1]==='l'?16:84;y=s[0]==='t'?30:70}
    else if(n>=8){k8=true;if(s[0]==='t'){x=s[1]==='l'?16:84;y=30}else{x=s[1]==='l'?28:72;y=71}}
    else {x=s[1]==='l'?15:85;y=s[0]==='t'?36:64;k8=true}}
   out.push({x,y,k:k8})}}
 else{const q=qc||{},r=n-2,kt=Math.ceil(r/2),kb=r-kt,t0=anc?52:q.tl?34:13,t1=q.tr?66:87,b0=q.bl?34:13,b1=q.br?66:87;
  fs=Math.max(6,Math.min(21,(t1-t0)/(Math.max(kt,2)-1)/0.8,(b1-b0)/(Math.max(kb,2)-1)/0.8));
  out.push(...row(kt,15,t0,t1),{x:12,y:50},{x:88,y:50},...row(kb,85,b0,b1))}
 return {pos:out,fs}}
function marksHTML(i){
 if(valAt(i)||(P.bl||[])[i])return '';
 let h='';const cn=P.cn[i]||'',mn=P.mn[i]||'';
 const anc=(cagesOf[i]||[]).find(k=>P.cages[k]&&P.cages[k].cells[0]===i);
 if(cn){const w=!!(mn&&numSel&&mn.includes(String(numSel))),ms=[...cn],qc=(P.quads||[]).length?quadCorners(i):null;
  const {pos,fs}=cornerSlots(ms.length,anc!==undefined&&P.cages[anc].sum!=null,qc);
  h+='<div class="cn n'+Math.min(ms.length,9)+(anc!==undefined?' a':'')+'"'+(fs!==23?' style="--cfs:'+fs.toFixed(1)+'"':'')+'>'+ms.map((d,k)=>{const sp=noteMark(d,w);return sp.replace('<span','<span'+(pos[k].k?' class="qk"':'')+' style="left:'+pos[k].x.toFixed(1)+'%;top:'+pos[k].y+'%"')}).join('')+'</div>'}
 if(mn){const qc2=(P.quads||[]).length?quadCorners(i):null,qcorner=!!(qc2&&cn&&(qc2.tl||qc2.tr||qc2.bl||qc2.br)),side=cn.length>=7||(qcorner&&cn.length>=3); // v88: centre marks narrow beside side slots, and beside a corner mark moved down past a quadruple circle
 h+=`<span class="mn m${Math.min(mn.length,12)}${mn.length>9?' mx':''}${side?' side':''}">${[...mn].map(x=>noteMark(x)).join('')}</span>`}
 return h}
function bigHTML(i){const v=valAt(i),b=(P.bl||[])[i];return v?`<span class="val">${v}</span>`:b?`<span class="val blt">${b}</span>`:marksHTML(i)}
function inkHTML(i){return bigHTML(i)}
function sumHTML(i){
 const anc=(cagesOf[i]||[]).find(k=>P.cages[k]&&P.cages[k].cells[0]===i);
 return anc===undefined||P.cages[anc].sum==null?'':`<span class="sum${cageBad.has(anc)?' bad':''}">${P.cages[anc].sum}</span>`}
function cellHTML(i){return bigHTML(i)}
let cellCache=Array(81).fill(null),sumCache=Array(81).fill(null),colCache=Array(81).fill(null);
const solWrong=i=>!!(P.sol&&P.v[i]&&P.sol[i]&&P.v[i]!==P.sol[i]);
function renderColors(){
 for(let i=0;i<81;i++){const bg=normCol(P.col[i]).c.length?pie(P.col[i]):'';if(colCache[i]===bg)continue;colCache[i]=bg;colCells[i].style.background=bg||''}
}
function renderCells(){computeConflicts();renderBadges();renderColors();for(let i=0;i<81;i++){const h=cellHTML(i);if(cellCache[i]!==h){cells[i].innerHTML=h;cellCache[i]=h}cells[i].classList.toggle('given',!!P.givens[i]);cells[i].classList.toggle('bad',(!editing&&optCheck==='off')?false:(bad.has(i)||(effectiveCheckMode()==='solution'&&solWrong(i))));const sh=sumHTML(i);if(sumCache[i]!==sh){sumCells[i].innerHTML=sh;sumCache[i]=sh}}}
function renderLines(){
 const S=100,d=7;let g='';
 P.cages.forEach((c,k)=>{const set=new Set(c.cells);const IN=(r,cc)=>r>=0&&r<9&&cc>=0&&cc<9&&set.has(r*9+cc);let p='';
  for(const i of c.cells){const r=ROW(i),cc=COL(i),x0=cc*S,y0=r*S;
   if(!IN(r-1,cc)){const xs=IN(r,cc-1)?(IN(r-1,cc-1)?x0-d:x0):x0+d,xe=IN(r,cc+1)?(IN(r-1,cc+1)?x0+S+d:x0+S):x0+S-d;p+=`M${xs} ${y0+d}H${xe}`}
   if(!IN(r+1,cc)){const xs=IN(r,cc-1)?(IN(r+1,cc-1)?x0-d:x0):x0+d,xe=IN(r,cc+1)?(IN(r+1,cc+1)?x0+S+d:x0+S):x0+S-d;p+=`M${xs} ${y0+S-d}H${xe}`}
   if(!IN(r,cc-1)){const ys=IN(r-1,cc)?(IN(r-1,cc-1)?y0-d:y0):y0+d,ye=IN(r+1,cc)?(IN(r+1,cc-1)?y0+S+d:y0+S):y0+S-d;p+=`M${x0+d} ${ys}V${ye}`}
   if(!IN(r,cc+1)){const ys=IN(r-1,cc)?(IN(r-1,cc+1)?y0-d:y0):y0+d,ye=IN(r+1,cc)?(IN(r+1,cc+1)?y0+S+d:y0+S):y0+S-d;p+=`M${x0+S-d} ${ys}V${ye}`}}
  const hot=editing&&k===editCage,badc=cageBad.has(k);
  const cgD=remap100(vis.cageDark,70),cageCol=cgD===100?'#374151':shadeHex('#374151',cgD);
  g+=`<path d="${p}" fill="none" stroke="${hot?'#2563eb':badc?'#dc2626':cageCol}" stroke-width="${hot?5:2.6}" stroke-dasharray="${hot?'':'7 6'}"/>`});
 $('#lines').innerHTML=g;
 // v92/v98: grid lines + box borders in #gridlines (omit 3x3 box borders for Chaos Construction)
 let q='';for(let k=1;k<9;k++){const thick=!P.chaos&&k%3===0,w=thick?5:1.5,c=thick?'#111827':'#9ca3af';q+='<path d="M'+(k*S)+' 0V900M0 '+(k*S)+'H900" stroke="'+c+'" stroke-width="'+w+'"/>'}
 q+='<rect x="2.5" y="2.5" width="895" height="895" fill="none" stroke="#111827" stroke-width="5"/>';
 const gl=$('#gridlines');if(gl)gl.innerHTML=q}
// v107: loop puzzles (Whisper Loop, Polarity Loop, any puzzle with verified loop edges) draw Pen green links centre to centre.
const isLoopPuzzle=p=>{p=p||P;return !!(p&&(p.whisperloop||(p.loop||[]).length))};
function loopSegD(k){const cs=edgeCellsFromKey(k);if(!cs)return '';const [a,b]=cs;return 'M'+(COL(a)*100+50)+' '+(ROW(a)*100+50)+'L'+(COL(b)*100+50)+' '+(ROW(b)*100+50)}
// v98: user-drawn Pen borders + given Chaos Construction borders + red edge crosses in #pen (above #gridlines, below #ink and #dots)
function renderPen(){const el=$('#pen');if(!el)return;const pn=normPen(P.pen),bd=normBorders(P.borders);let g='';
 const drawBorder=k=>{const m=/^([hv])-(\d)-(\d)$/.exec(k);if(!m)return;const r=+m[2],c=+m[3];
  const d=m[1]==='h'?('M'+(c*100)+' '+((r+1)*100)+'H'+((c+1)*100)):('M'+((c+1)*100)+' '+(r*100)+'V'+((r+1)*100));
  g+='<path d="'+d+'" fill="none" stroke="#111827" stroke-width="7" stroke-linecap="round"/>'};
 for(const k of bd)drawBorder(k);
 for(const k of pn.b)if(!bd.includes(k))drawBorder(k);
 const loopP=isLoopPuzzle(); // v107: loop puzzles draw green links as a continuous centre-to-centre loop line
 if(loopP)for(const k of pn.d){const d=loopSegD(k);if(d)g+='<path class="penD penLoopDot" d="'+d+'" fill="none" stroke="#15803d" stroke-opacity="0.95" stroke-width="12" stroke-linecap="round" stroke-dasharray="0.1 17"/>'} // v112: dotted tentative loop line
 for(const k of pn.g){const m=/^([hv])-(\d)-(\d)$/.exec(k);if(!m)continue;const r=+m[2],c=+m[3]; // v99 CR4: short green link across the edge (same region)
  if(loopP){const d=loopSegD(k);g+='<path class="penG penLoop" d="'+d+'" fill="none" stroke="#16a34a" stroke-opacity="0.8" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>';continue}
  const mx=m[1]==='h'?c*100+50:(c+1)*100,my=m[1]==='h'?(r+1)*100:r*100+50,L=14;
  const d=m[1]==='h'?('M'+mx+' '+(my-L)+'V'+(my+L)):('M'+(mx-L)+' '+my+'H'+(mx+L));
  g+='<path d="'+d+'" fill="none" stroke="#fff" stroke-opacity="0.9" stroke-width="9" stroke-linecap="round"/><path class="penG" d="'+d+'" fill="none" stroke="#16a34a" stroke-width="5" stroke-linecap="round"/>'}
 for(const k of pn.x){const m=/^([hv])-(\d)-(\d)$/.exec(k);if(!m)continue;const r=+m[2],c=+m[3];
  const mx=m[1]==='h'?c*100+50:(c+1)*100,my=m[1]==='h'?(r+1)*100:r*100+50,s=7.5;
  g+='<circle cx="'+mx+'" cy="'+my+'" r="10.5" fill="#fff" opacity="0.92"/><path d="M'+(mx-s)+' '+(my-s)+'L'+(mx+s)+' '+(my+s)+'M'+(mx+s)+' '+(my-s)+'L'+(mx-s)+' '+(my+s)+'" fill="none" stroke="#dc2626" stroke-width="4" stroke-linecap="round"/>'}
 el.innerHTML=g;
 const clr=$('#bPenClear');if(clr)clr.disabled=!(pn.b.length||pn.x.length||pn.g.length||pn.d.length);renderPenFx()}
// Kropki: small circles centred on the shared edge, in their own SVG above the cage lines.
// r=10 of a 100-unit cell, so they stay clear of the central digit and most notes.
function dotXY(d){return d.b-d.a===1?[COL(d.b)*100,ROW(d.a)*100+50]:[COL(d.a)*100+50,ROW(d.b)*100]}
function renderDots(){const el=$('#dots');if(!el)return;let g='';
 const L=lineStyle('#111827',1),sw=remap100(vis.line,70)===100?2.6:2.6*Math.max(remap100(vis.line,70)/100,0.15);
 (P.kropki||[]).forEach((d,k)=>{const [x,y]=dotXY(d),bd=dotBad.has(k),hot=editing&&etab==='kropki'&&lastDotEdge&&lastDotEdge[0]===d.a&&lastDotEdge[1]===d.b;
  const fill=d.t==='b'?(bd?'#dc2626':L.col):'#fff',stroke=bd?'#dc2626':L.col,wd=bd?4:sw;
  if(hot)g+=`<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#2563eb" stroke-width="4"/>`;
  g+=`<circle cx="${x}" cy="${y}" r="10" fill="${fill}" stroke="${stroke}" stroke-width="${wd}"${bd||hot||remap100(vis.line,70)===100?'':` opacity="${L.op}"`}/>`});
 (P.xv||[]).forEach((d,k)=>{const [x,y]=dotXY(d),bd=xvBad.has(k),hot=editing&&etab==='kropki'&&lastDotEdge&&lastDotEdge[0]===d.a&&lastDotEdge[1]===d.b;
  const col=bd?'#dc2626':L.col,op=bd||hot||remap100(vis.line,70)===100?1:L.op;
  if(hot)g+=`<circle cx="${x}" cy="${y}" r="18" fill="none" stroke="#2563eb" stroke-width="4"/>`;
  // v92: opaque white backing, no border; grid/box lines now sit under #dots, so the backing cleanly breaks them (and lockout lines) even with Lines turned down
  g+=`<rect x="${x-13}" y="${y-13}" width="26" height="26" rx="4" fill="#fff" opacity="1"/>`;
  g+=`<text x="${x}" y="${y+1}" text-anchor="middle" dominant-baseline="middle" font-size="26" font-weight="800" font-family="system-ui,sans-serif" fill="${bd?'#dc2626':'#111827'}" opacity="1">${d.t==='x'?'X':'V'}</text>`});
 (P.quads||[]).forEach((q,k)=>{const x=(q.tl%9+1)*100,y=(Math.floor(q.tl/9)+1)*100,bd=quadBad.has(k),hot=editing&&etab==='quad'&&k===editLine,col=bd?'#dc2626':'#111827',n=q.ds.length;
  const pos=n===1?[[0,0]]:n===2?[[-11,0],[11,0]]:n===3?[[-11,-10],[11,-10],[0,11]]:[[-11,-10],[11,-10],[-11,11],[11,11]],fs=n===1?30:n===2?25:20;
  if(hot)g+=`<circle cx="${x}" cy="${y}" r="38" fill="none" stroke="#2563eb" stroke-width="4"/>`;
  g+=`<circle class="quad" cx="${x}" cy="${y}" r="26" fill="#fff" stroke="${col}" stroke-width="${bd?4:2.6}"/>`;
  q.ds.forEach((d,j)=>{g+=`<text class="qd" x="${x+pos[j][0]}" y="${y+pos[j][1]+1}" text-anchor="middle" dominant-baseline="middle" font-size="${fs}" font-weight="600" font-family="system-ui,sans-serif" fill="${col}">${d}</text>`})});
 for(const [a,b] of negBad){const [x,y]=dotXY({a,b});g+=`<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#dc2626" stroke-width="3" stroke-dasharray="4 3"/>`}
 for(const [a,b] of (typeof xvNegBad!=='undefined'?xvNegBad:[])){const [x,y]=dotXY({a,b});g+=`<text x="${x}" y="${y+1}" text-anchor="middle" dominant-baseline="middle" font-size="18" font-weight="700" fill="#dc2626">?</text>`}
 if(editing&&etab==='kropki'&&lastDotEdge&&dotAt(P,lastDotEdge[0],lastDotEdge[1])<0&&xvAt(P,lastDotEdge[0],lastDotEdge[1])<0){const [x,y]=dotXY({a:lastDotEdge[0],b:lastDotEdge[1]});g+=`<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#2563eb" stroke-width="4" stroke-dasharray="6 5"/>`}
 el.innerHTML=g}
function renderParity(){const el=$('#parity');if(!el)return;let g='';
 const fill='#b8bcc2',hotF='#93c5fd',badF='#fca5a5';
 (P.parity||[]).forEach((m,i)=>{if(!m)return;
  const x=COL(i)*100+50,y=ROW(i)*100+50,hot=editing&&etab==='parity'&&sel.has(i),col=parityBad.has(i)?badF:hot?hotF:fill;
  if(m==='o')g+=`<circle cx="${x}" cy="${y}" r="34" fill="${col}"/>`;
  else g+=`<rect x="${x-30}" y="${y-30}" width="60" height="60" rx="6" fill="${col}"/>`});
 el.innerHTML=g}
// Thermometers: a grey bulb + rounded line through cell centres, in their own SVG layer above the
// cells with mix-blend-mode:multiply (so digits, notes and colours show through) and below the cage outlines.
function thermoPath(cs){return cs.map((i,k)=>`${k?'L':'M'}${COL(i)*100+50} ${ROW(i)*100+50}`).join('')}
// v78: a slow thermo is the same grey thermo with a dashed white stripe down its centre (the app's mark for "a twist on this line", as on out-of-order renbans); ink sits above, so digits are never covered.
// v78: a thermo that runs exactly along a region-sum line (Region Thermo puzzles) is drawn as a wider grey tube, so the blue line on top of it leaves a grey rim and both rules stay visible.
function thermoWide(cs){if(!cs||cs.length<2)return false;const k=cs.slice().sort((a,b)=>a-b).join(',');return (P.rsls||[]).some(r=>r.cells.length===cs.length&&r.cells.slice().sort((a,b)=>a-b).join(',')===k)}
function thermoSVG(cs,col,op,slow){if(!cs.length)return '';const b=cs[0],TW=thermoWide(cs)?38:24;
 return `<g opacity="${op}"><circle cx="${COL(b)*100+50}" cy="${ROW(b)*100+50}" r="33" fill="${col}"/>`+(cs.length>1?`<path d="${thermoPath(cs)}" fill="none" stroke="${col}" stroke-width="${TW}" stroke-linecap="round" stroke-linejoin="round"/>`+(slow?`<path class="slowstripe" d="${thermoPath(cs)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="4" stroke-dasharray="13 11" stroke-linecap="butt" stroke-linejoin="round"/>`:''):'')+'</g>'}
// Arrows: SudokuPad-style grey ring (or pill) around the circle and a thin line with an open
// arrowhead through the shaft cell centres, under the cage outlines, multiplied so digits show through.
const AR_R=37;
const ARROW_COL='#4b5563'; // v103 CR: darker arrows/circles so they stay visible on coloured cells
function arrowSVG(cs,b,col,op,forks,noRing){if(!cs.length)return '';const wrap=op!=null&&op<1?o=>`<g opacity="${op}">`+o+'</g>':o=>o;b=Math.min(b||1,cs.length);const X=i=>COL(i)*100+50,Y=i=>ROW(i)*100+50;
 const circ=cs.slice(0,b),shafts=[cs.slice(b),...(forks||[])].filter(sh=>sh&&sh.length);let g='';
 const xs=circ.map(X),ys=circ.map(Y),x0=Math.min(...xs)-AR_R,y0=Math.min(...ys)-AR_R,w=Math.max(...xs)-Math.min(...xs)+2*AR_R,h=Math.max(...ys)-Math.min(...ys)+2*AR_R;
 if(!noRing)g+=`<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${AR_R}" ry="${AR_R}" fill="none" stroke="${col}" stroke-width="5"/>`;
 for(const sh of shafts){let best=circ[0],bd=1e9;for(const c of circ){const d=Math.hypot(X(c)-X(sh[0]),Y(c)-Y(sh[0]));if(d<bd){bd=d;best=c}}
  const dx=X(sh[0])-X(best),dy=Y(sh[0])-Y(best),L=Math.hypot(dx,dy)||1,sx=X(best)+dx/L*AR_R,sy=Y(best)+dy/L*AR_R;
  const pts=[[sx,sy],...sh.map(i=>[X(i),Y(i)])];
  g+=`<path d="${pts.map((p,k)=>(k?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('')}" fill="none" stroke="${col}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
  const [ex,ey]=pts[pts.length-1],[px,py]=pts[pts.length-2],ang=Math.atan2(ey-py,ex-px),hl=24,sp=0.62;
  const hp=s=>[ex-hl*Math.cos(ang+s*sp),ey-hl*Math.sin(ang+s*sp)];const [ax,ay]=hp(1),[bx,by]=hp(-1);
  g+=`<path d="M${ax.toFixed(1)} ${ay.toFixed(1)}L${ex} ${ey}L${bx.toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="${col}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`}
 return wrap(g)}
// Whispers: SudokuPad-style thick translucent green line through cell centres.
function whisperSVG(cs,col,op){if(cs.length<1)return '';if(cs.length===1)return `<circle cx="${COL(cs[0])*100+50}" cy="${ROW(cs[0])*100+50}" r="12" fill="${col}" opacity="${op}"/>`;
 return `<path d="${thermoPath(cs)}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>`}
// v75 between lines: SudokuPad-style thin grey line with a hollow grey circle at each end. Drawn in
// #betweens under #ink, so placed digits and pencil marks sit on top with their halo; the circles
// have no fill, and the line stops at each circle's rim.
// v77 CR: where a circle is also a 1-cell arrow bulb, the two share ONE ring. The between line stops at
// the arrow ring's rim (AR_R) and draws no circle of its own (the arrow's ring is the circle). When the
// line is being edited or is in conflict, its circle is drawn at exactly the arrow ring's radius, so it
// recolours that one ring rather than adding a second.
function betweenSVG(cs,col,op,end,shared,loud){if(!cs.length)return '';const P0=cs.map(i=>[COL(i)*100+50,ROW(i)*100+50]),R0=38,sh=k=>!!(shared&&shared.has(cs[k])),rad=k=>sh(k)?AR_R:R0;
 const circ=k=>sh(k)&&!loud?'':`<circle cx="${P0[k][0]}" cy="${P0[k][1]}" r="${rad(k)}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="5"${sh(k)?' data-merged="1"':''}/>`;
 if(cs.length===1)return circ(0);
 const pts=P0.map(p=>p.slice()),cut=(a,b,r)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return [a[0]+dx/L*r,a[1]+dy/L*r]};
 pts[0]=cut(P0[0],P0[1],rad(0));if(end!==false)pts[pts.length-1]=cut(P0[P0.length-1],P0[P0.length-2],rad(P0.length-1));
 const d=pts.map((p,k)=>(k?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');
 return `<path d="${d}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`+circ(0)+(end!==false?circ(P0.length-1):'')}
function arrowBulbCells(){const s=new Set();for(const a of P.arrows||[])if((a.b||1)===1&&a.cells.length)s.add(a.cells[0]);return s}
// v77 diagonal rule: a thin blue line corner to corner, in #diag under #ink (digits and pencil marks sit on top with their halo).
function diagSVG(col,op){return diagLines().map(L=>{const a=L[0],b=L[8],x1=COL(a)<COL(b)?0:900,x2=900-x1;return `<line x1="${x1}" y1="0" x2="${x2}" y2="900" stroke="${col}" stroke-opacity="${op}" stroke-width="6" stroke-linecap="butt"/>`}).join('')}
function renderDiag(){const el=$('#diag');if(!el)return;const L=lineStyle('#7cc0e8',.9);el.innerHTML=diagSVG(L.col,L.op)}
function renderBetweens(){const el=$('#betweens');if(!el)return;let g='';
 const shared=arrowBulbCells();
 (P.betweens||[]).forEach((b,k)=>{const hot=editing&&etab==='between'&&k===editLine,L=lineStyle('#a3a3a3',.95);g+=betweenSVG(b.cells,hot?'#60a5fa':betweenBad.has(k)?'#f87171':L.col,hot?.95:L.op,undefined,shared,hot||betweenBad.has(k))});
 if(editing&&etab==='between'&&sel.size&&editLine<0)g+=betweenSVG([...sel],'#60a5fa',.95,sel.size>=3);
 el.innerHTML=g}
function renderWhispers(){const el=$('#whispers');if(!el)return;let g='';
 (P.whispers||[]).forEach((w,k)=>{const hot=editing&&etab==='whisper'&&k===editLine,L=lineStyle('#5fd35f',.75);g+=whisperSVG(w.cells,hot?'#60a5fa':whisperBad.has(k)?'#f87171':L.col,hot?.9:L.op)});
 if(editing&&etab==='whisper'&&sel.size&&editLine<0)g+=whisperSVG([...sel],'#60a5fa',.9);
 el.innerHTML=g}
// Renban: SudokuPad-style thick translucent pink-violet line through cell centres (own layer, multiplied).
// v38: stroke is #dd9ff3 (was #d68af0); opacity still 0.8. Editor/conflict colours unchanged.
// v75: an out-of-order renban keeps the pink line but carries a dashed white stripe down its
// centre, so it reads as "renban, with a twist" without covering digits (ink sits above it).
function oooStripeSVG(cs){return `<path class="ooo" d="${thermoPath(cs)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="6" stroke-dasharray="10 14" stroke-linecap="round" stroke-linejoin="round"/>`}
function renderRenbans(){const el=$('#renbans');if(!el)return;let g='';
 (P.renbans||[]).forEach((r,k)=>{const hot=editing&&etab==='renban'&&k===editLine,L=lineStyle('#dd9ff3',.8);if(r.x){for(const sg of renbanXSegs(r.cells))g+=whisperSVG(sg,hot?'#60a5fa':renbanBad.has(k)?'#f87171':L.col,hot?.9:L.op);return}g+=whisperSVG(r.cells,hot?'#60a5fa':renbanBad.has(k)?'#f87171':L.col,hot?.9:L.op);if(r.ooo&&r.cells.length>1)g+=oooStripeSVG(r.cells)});
 if(editing&&etab==='renban'&&sel.size&&editLine<0)g+=whisperSVG([...sel],'#60a5fa',.9);
 el.innerHTML=g}
function renderRsl(){const el=$('#rsl');if(!el)return;let g='';
 (P.rsls||[]).forEach((r,k)=>{if(!editing&&rslHiddenByPal(r.cells))return;if(editing&&etab!=='rsl'&&rslHiddenByPal(r.cells))return;const hot=editing&&etab==='rsl'&&k===editLine,L=lineStyle('#2ecbff',.8);g+=whisperSVG(r.cells,hot?'#60a5fa':rslBad.has(k)?'#f87171':L.col,hot?.9:L.op)});
 if(editing&&etab==='rsl'&&sel.size&&editLine<0)g+=whisperSVG([...sel],'#60a5fa',.9);
 el.innerHTML=g}
// v56: zipper lines — a thinner lavender stroke than whispers/renban/RSL, with a centre spot
// (the middle cell on an odd-length line, or the midpoint of the two central cells on an even one).
function zipperSVG(cs,col,op){if(!cs||cs.length<1)return '';
 let g='';
 if(cs.length===1)g+=`<circle cx="${COL(cs[0])*100+50}" cy="${ROW(cs[0])*100+50}" r="10" fill="${col}" opacity="${op}"/>`;
 else g+=`<path d="${thermoPath(cs)}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`;
 if(cs.length>=2){let cx,cy;if(cs.length%2){const i=cs[(cs.length-1)/2];cx=COL(i)*100+50;cy=ROW(i)*100+50}else{const a=cs[cs.length/2-1],b=cs[cs.length/2];cx=(COL(a)+COL(b))*50+50;cy=(ROW(a)+ROW(b))*50+50}
  g+=`<circle cx="${cx}" cy="${cy}" r="15" fill="${col}" fill-opacity="${op}"/>`}
 return g}
function palindromeSVG(cs,col,op){return whisperSVG(cs,col,op)}
// v112 modular lines: a thick teal line, drawn like a whisper, in its own layer under #ink.
const MODULAR_COL='#2bb5a8';
function renderModulars(){const el=$('#modulars');if(!el)return;let g='';
 (P.modulars||[]).forEach((ml,k)=>{const L=lineStyle(MODULAR_COL,.8);g+=whisperSVG(ml.cells,modularBad.has(k)?'#f87171':L.col,L.op)});
 el.innerHTML=g}
// v81 entropic lines: a thick orange line (SudokuPad / f-puzzles orange), drawn like a whisper.
const ENTROPIC_COL='#fb9a3c';
function renderEntropics(){const el=$('#entropics');if(!el)return;let g='';
 (P.entropics||[]).forEach((en,k)=>{const hot=editing&&etab==='entropic'&&k===editLine,L=lineStyle(ENTROPIC_COL,.72);g+=whisperSVG(en.cells,hot?'#60a5fa':entropicBad.has(k)?'#f87171':L.col,hot?.9:L.op)});
 if(editing&&etab==='entropic'&&sel.size&&editLine<0)g+=whisperSVG([...sel],'#60a5fa',.9);
 el.innerHTML=g}
// v103 Nabner lines: a golden line (SudokuPad gold #ccc710, slightly deepened), drawn like a whisper, under #ink.
const NABNER_COL='#d4b106';
function renderNabners(){const el=$('#nabners');if(!el)return;let g='';
 (P.nabners||[]).forEach((nb,k)=>{const L=lineStyle(NABNER_COL,.85);g+=whisperSVG(nb.cells,nabnerBad.has(k)?'#f87171':L.col,L.op)});
 el.innerHTML=g}
function renderPalindromes(){const el=$('#palindromes');if(!el)return;let g='';
 (P.palindromes||[]).forEach((pl,k)=>{const hot=editing&&etab==='palindrome'&&k===editLine,L=lineStyle('#b4b4b4',.85);const twin=rslTwinOfPal(pl.cells),broke=palindromeBad.has(k)||(twin>=0&&rslBad.has(twin));g+=palindromeSVG(pl.cells,hot?'#60a5fa':broke?'#f87171':L.col,hot?.9:L.op)});
 if(editing&&etab==='palindrome'&&sel.size&&editLine<0)g+=palindromeSVG([...sel],'#60a5fa',.9);
 el.innerHTML=g}
// v90 lockout lines: a light blue line (SudokuPad pale blue) with a diamond outline on each end cell, drawn under #ink.
const LOCKOUT_COL='#8fb0f5',LOCKOUT_DIA=36; // hollow diamond, similar visual weight to between-line/arrow circles (r≈37); drawn under #ink so digits and marks (with their halo) sit on top
function lockoutDiamond(i,col,op,bad){const x=COL(i)*100+50,y=ROW(i)*100+50,R=LOCKOUT_DIA;
 return `<polygon points="${x},${y-R} ${x+R},${y} ${x},${y+R} ${x-R},${y}" fill="none" stroke="${col}" stroke-opacity="${Math.min(1,op+.15)}" stroke-width="4" stroke-linejoin="round"/>`}
function renderLockouts(){const el=$('#lockouts');if(!el)return;let g='';
 (P.lockouts||[]).forEach((lo,k)=>{const bad=lockoutBad.has(k),L=lineStyle(LOCKOUT_COL,.8),col=bad?'#f87171':L.col;
  g+=`<path d="${thermoPath(lo.cells)}" fill="none" stroke="${col}" stroke-opacity="${bad?.9:L.op}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`;
  g+=lockoutDiamond(lo.cells[0],col,L.op,bad)+lockoutDiamond(lo.cells[lo.cells.length-1],col,L.op,bad)});
 el.innerHTML=g}
function renderZippers(){const el=$('#zippers');if(!el)return;let g='';
 (P.zippers||[]).forEach((z,k)=>{const hot=editing&&etab==='zipper'&&k===editLine,L=lineStyle('#ceb6e3',.9);g+=zipperSVG(z.cells,hot?'#60a5fa':zipperBad.has(k)?'#f87171':L.col,hot?.95:L.op)});
 if(editing&&etab==='zipper'&&sel.size&&editLine<0)g+=zipperSVG([...sel],'#60a5fa',.95);
 el.innerHTML=g}
// v32/v33: no SVG text mask. Placed digits and pencil marks are painted in #ink as the real
// HTML, with a background-coloured text-stroke so the gap cannot drift on iOS Safari the way
// the old SVG <text> mask did. v47: ink sits above arrows, renbans, region-sum lines, thermos
// and whispers, so the white halo cuts every constraint line.
// v101: each arrow circle is drawn ONCE even when several arrows share it (two identical rings would
// multiply darker in #arrows), and standalone `circle` clues use the same hollow ring as an arrow bulb.
function circleRingSVG(i,col,op,cls){const x=COL(i)*100+50,y=ROW(i)*100+50;return `<circle class="${cls||'arcircle'}" data-cell="${i}" cx="${x}" cy="${y}" r="${AR_R}" fill="none" stroke="${col}"${op!=null&&op<1?` opacity="${op}"`:''} stroke-width="5"/>`}
function sharedCircleCells(){const cnt=new Map();for(const a of P.arrows||[])if((a.b||1)===1&&a.cells.length)cnt.set(a.cells[0],(cnt.get(a.cells[0])||0)+1);const s=new Set(P.circles||[]);for(const [c,n] of cnt)if(n>1)s.add(c);return s}
function renderArrows(){const el=$('#arrows');if(!el)return;let g='',rings='';
 const shared=sharedCircleCells(),drawn=new Set(),alone=new Set(P.circles||[]);
 (P.arrows||[]).forEach((a,k)=>{const hot=editing&&etab==='arrow'&&k===editLine,L=lineStyle(ARROW_COL,1),col=hot?'#3b82f6':arrowBad.has(k)?'#ef4444':L.col,op=hot||arrowBad.has(k)?1:L.op;
  const c0=a.cells[0],once=(a.b||1)===1&&shared.has(c0);
  g+=arrowSVG(a.cells,a.b,col,op,a.forks,once);
  if(once&&!drawn.has(c0)){drawn.add(c0);rings+=circleRingSVG(c0,col,op,alone.has(c0)?'sightcircle':'arcircle')}});
 for(const c of alone)if(!drawn.has(c)){drawn.add(c);const L=lineStyle(ARROW_COL,1);rings+=circleRingSVG(c,L.col,L.op,'sightcircle')}
 if(editing&&etab==='arrow'&&sel.size&&editLine<0)g+=arrowSVG([...sel],arrowB,'#3b82f6');
 el.innerHTML=g+rings}
function renderThermos(){const el=$('#thermo');if(!el)return;let g='';
 (P.thermos||[]).forEach((t,k)=>{const hot=editing&&etab==='thermo'&&k===editLine,L=lineStyle('#c8ccd2',1);g+=thermoSVG(t.cells,hot?'#93c5fd':thermoBad.has(k)?'#fca5a5':L.col,hot||thermoBad.has(k)?1:L.op,t.slow)});
 if(editing&&etab==='thermo'&&sel.size&&editLine<0)g+=thermoSVG([...sel],'#93c5fd',1,thSlowDraft);
 el.innerHTML=g}
// v54: white under-stroke of every constraint-line (same paths, caps, joins and widths as the
// painted lines), in #lineko on top of #cellcol and under the cells' dimming. The line then
// multiplies with the white cell, identical to the no-colour case. vis.koMargin is a percent of
// that line's width (−40…+40, default 0 = exact cut). Negative shrinks the hole (a fine blended
// outline of colour along the edges); positive widens it.
function knockoutShapes(col,halo){
 const m=(+vis.koMargin||0)/100,W=w=>+(w*(1+m)).toFixed(3),C=col||'#fff';
 const bits=[];
 const stroke=(d,w)=>{if(d)bits.push(`<path d="${d}" fill="none" stroke="${C}" stroke-width="${W(w)}" stroke-linecap="round" stroke-linejoin="round"/>`)};
 const koWhisper=cs=>{if(!cs||!cs.length)return;
  if(cs.length===1){bits.push(`<circle cx="${COL(cs[0])*100+50}" cy="${ROW(cs[0])*100+50}" r="${W(12)}" fill="${C}"/>`);return}
  stroke(thermoPath(cs),24)};
 const koZipper=cs=>{if(!cs||!cs.length)return;
  if(cs.length===1){bits.push(`<circle cx="${COL(cs[0])*100+50}" cy="${ROW(cs[0])*100+50}" r="${W(10)}" fill="${C}"/>`);return}
  stroke(thermoPath(cs),16);
  if(cs.length>=2){let cx,cy;if(cs.length%2){const i=cs[(cs.length-1)/2];cx=COL(i)*100+50;cy=ROW(i)*100+50}else{const a=cs[cs.length/2-1],b=cs[cs.length/2];cx=(COL(a)+COL(b))*50+50;cy=(ROW(a)+ROW(b))*50+50}
   bits.push(`<circle cx="${cx}" cy="${cy}" r="${W(15)}" fill="${C}"/>`)}};
 const koThermo=cs=>{if(!cs||!cs.length)return;
  bits.push(`<circle cx="${COL(cs[0])*100+50}" cy="${ROW(cs[0])*100+50}" r="${(33+24*m/2).toFixed(3)}" fill="${C}"/>`);
  if(cs.length>1)stroke(thermoPath(cs),thermoWide(cs)?38:24)};
 const koArrow=(cs,b,forks)=>{if(!cs||!cs.length)return;
  b=Math.min(b||1,cs.length);const X=i=>COL(i)*100+50,Y=i=>ROW(i)*100+50;
  const circ=cs.slice(0,b),shafts=[cs.slice(b),...(forks||[])].filter(sh=>sh&&sh.length);
  const xs=circ.map(X),ys=circ.map(Y),x0=Math.min(...xs)-AR_R,y0=Math.min(...ys)-AR_R,w=Math.max(...xs)-Math.min(...xs)+2*AR_R,h=Math.max(...ys)-Math.min(...ys)+2*AR_R;
  bits.push(`<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="${AR_R}" ry="${AR_R}" fill="none" stroke="${C}" stroke-width="${halo?W(5)+ARROW_HALO:W(5)}"/>`);
  for(const sh of shafts){let best=circ[0],bd=1e9;for(const c of circ){const d=Math.hypot(X(c)-X(sh[0]),Y(c)-Y(sh[0]));if(d<bd){bd=d;best=c}}
   const dx=X(sh[0])-X(best),dy=Y(sh[0])-Y(best),L=Math.hypot(dx,dy)||1,sx=X(best)+dx/L*AR_R,sy=Y(best)+dy/L*AR_R;
   const pts=[[sx,sy],...sh.map(i=>[X(i),Y(i)])];
   stroke(pts.map((p,k)=>(k?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''),halo?5+ARROW_HALO:5);
   const [ex,ey]=pts[pts.length-1],[px,py]=pts[pts.length-2],ang=Math.atan2(ey-py,ex-px),hl=24,sp=0.62;
   const hp=s=>[ex-hl*Math.cos(ang+s*sp),ey-hl*Math.sin(ang+s*sp)];const [ax,ay]=hp(1),[bx,by]=hp(-1);
   stroke(`M${ax.toFixed(1)} ${ay.toFixed(1)}L${ex} ${ey}L${bx.toFixed(1)} ${by.toFixed(1)}`,halo?5+ARROW_HALO:5)}};
 (P.whispers||[]).forEach(w=>koWhisper(w.cells));
 (P.renbans||[]).forEach(r=>{if(r.x){for(const sg of renbanXSegs(r.cells))koWhisper(sg)}else koWhisper(r.cells)});
 (P.rsls||[]).forEach(r=>{if(!rslHiddenByPal(r.cells))koWhisper(r.cells)});
 (P.zippers||[]).forEach(z=>koZipper(z.cells));
 (P.palindromes||[]).forEach(pl=>koWhisper(pl.cells));
 (P.lockouts||[]).forEach(lo=>{stroke(thermoPath(lo.cells),22);for(const i of [lo.cells[0],lo.cells[lo.cells.length-1]]){const x=COL(i)*100+50,y=ROW(i)*100+50,R=W(LOCKOUT_DIA+3);bits.push(`<polygon points="${x},${y-R} ${x+R},${y} ${x},${y+R} ${x-R},${y}" fill="${C}"/>`)}});
 (P.entropics||[]).forEach(en=>koWhisper(en.cells));
 (P.modulars||[]).forEach(ml=>koWhisper(ml.cells));
 (P.nabners||[]).forEach(nb=>koWhisper(nb.cells));
 (P.thermos||[]).forEach(t=>koThermo(t.cells));
 (P.arrows||[]).forEach(a=>koArrow(a.cells,a.b,a.forks));
 (P.circles||[]).forEach(c=>{if(!(P.arrows||[]).some(a=>(a.b||1)===1&&a.cells[0]===c))bits.push(`<circle cx="${COL(c)*100+50}" cy="${ROW(c)*100+50}" r="${AR_R}" fill="none" stroke="${C}" stroke-width="${halo?W(5)+ARROW_HALO:W(5)}"/>`)}); // v101 standalone circles
 // v77: between lines (line + rings, merged with arrow bulbs) and the diagonal rule line.
 {const shared=arrowBulbCells();(P.betweens||[]).forEach(b=>{const cs=b.cells;if(!cs.length)return;const P0=cs.map(i=>[COL(i)*100+50,ROW(i)*100+50]),rad=k=>shared.has(cs[k])?AR_R:38;
  for(const k of [0,cs.length-1])if(!shared.has(cs[k]))bits.push(`<circle cx="${P0[k][0]}" cy="${P0[k][1]}" r="${rad(k)}" fill="none" stroke="${C}" stroke-width="${W(5)}"/>`);
  if(cs.length>1){const pts=P0.map(p=>p.slice()),cut=(a,b,r)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return [a[0]+dx/L*r,a[1]+dy/L*r]};pts[0]=cut(P0[0],P0[1],rad(0));pts[pts.length-1]=cut(P0[P0.length-1],P0[P0.length-2],rad(cs.length-1));stroke(pts.map((p,k)=>(k?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''),9)}})}
 for(const L of diagLines()){const x1=COL(L[0])<COL(L[8])?0:900;bits.push(`<line x1="${x1}" y1="0" x2="${900-x1}" y2="900" stroke="${C}" stroke-width="${W(6)}"/>`)}
 if(typeof editing!=='undefined'&&editing){
  if(etab==='whisper'&&sel.size&&editLine<0)koWhisper([...sel]);
  if(etab==='renban'&&sel.size&&editLine<0)koWhisper([...sel]);
  if(etab==='rsl'&&sel.size&&editLine<0)koWhisper([...sel]);
  if(etab==='zipper'&&sel.size&&editLine<0)koZipper([...sel]);
  if(etab==='palindrome'&&sel.size&&editLine<0)koWhisper([...sel]);
  if(etab==='entropic'&&sel.size&&editLine<0)koWhisper([...sel]);
  if(etab==='thermo'&&sel.size&&editLine<0)koThermo([...sel]);
  if(etab==='arrow'&&sel.size&&editLine<0)koArrow([...sel],arrowB)}
 return bits.join('')}
const ARROW_HALO=6; // v103 CR: white halo, 3 units each side of the 5-wide arrow/circle stroke
function renderKnockout(){const el=$('#lineko');if(!el)return;el.innerHTML=(colCache&&colCache.some(Boolean))?knockoutShapes('#fff',true)+knockoutShapes('#fff',false):''}
function selGroup(){if(!sel.size||(P&&P.chaos))return null;const b=BOX([...sel][0]);const G=groupOf(P,b);if(!G||G.cells.length!==sel.size||!G.cells.every(i=>sel.has(i)))return null;return G}
// Total follows the Σ target when there is one, so a single caged cell uses the cage
// sum (and the cage's size) rather than that one cell's digit. An exact typed set-sum
// (line or cage subset) is used alone, never added to cage or group totals. Otherwise:
//  • each fully-selected cage contributes its cage sum
//  • each fully-selected uncaged group with a known sum (derived or typed) contributes that sum
//  • any leftover selected cell (partial cage, or uncaged without a group total) contributes its placed digit
function selTotal(){
 const n=sel.size;if(!n)return {n:0,sum:null,known:false};
 const T=calcTarget();
 if(T&&T.type==='cage'){const c=P.cages[T.k];return {n:c.cells.length,sum:c.sum,known:c.sum!=null}}
 if(T&&T.type==='group'&&T.G.sum!=null)return {n,sum:T.G.sum,known:true};
 if(T&&T.type==='set'&&T.L.sum!=null)return {n,sum:T.L.sum,known:true};
 const covered=new Set();let sum=0;
 for(const c of P.cages)if(c.cells.every(i=>sel.has(i))){if(c.sum!=null)sum+=c.sum;c.cells.forEach(i=>covered.add(i))}
 for(let b=0;P.chaos?false:b<9;b++){const G=groupOf(P,b);if(!G||G.sum==null||!G.cells.every(i=>sel.has(i)))continue; // v102: no box groups in Chaos Construction
  if(G.cells.some(i=>covered.has(i)))continue;sum+=G.sum;G.cells.forEach(i=>covered.add(i))}
 for(const i of sel){if(covered.has(i))continue;const v=valAt(i);if(!v)return {n,sum:null,known:false};sum+=v}
 return {n,sum,known:true}}
function near45(sum){
 if(sum%45===0)return sum===45?'= 45':`= ${sum/45}×45`;
 if(sum<45)return `45−${45-sum}`;
 const lo=Math.floor(sum/45)*45,hi=lo+45;
 return `${lo}+${sum-lo} · ${hi}−${hi-sum}`}
// v27: Σ button says what the sheet will show.
const SIGMA_LABEL={cage:'Σ Combos',group:'Σ Combos',set:'Σ Combos',thermo:'Σ Ranges',arrow:'Σ Sums',whisper:'Σ Digits',between:'Σ Range',renban:'Σ Runs',rsl:'Σ Sums',palindrome:'Σ Pairs',entropic:'Σ Bands',quad:'Σ Digits',kropki:'Σ Pairs',xv:'Σ Pairs',odd:'Σ Odd',even:'Σ Even'};
function selInfoText(){
 if(!sel.size)return numSel?(multi?`${typeof numSel==='string'?'Letter':'Number'} ${numSel}${multi?' locked (Multi)':''} · tap to clear`:`${typeof numSel==='string'?'Letter':'Number'} ${numSel} · tap to clear`):(P.kropkiNeg||P.xvNegX||P.xvNegV||P.antiknight||P.diagonal?'Tap a cell · '+[P.diagonal==='both'?'diagonals':P.diagonal?'diagonal':'',P.antiknight?'anti-knight':'',P.kropkiNeg?'all dots given':'', (P.xvNegX&&P.xvNegV)?'all X/V given':P.xvNegX?'all X given':P.xvNegV?'all V given':''].filter(Boolean).join(' · '):'Tap a cell');
 const t=selTotal(),T0=calcTarget();
 {const pr=(T0&&(T0.type==='thermo'||T0.type==='rsl')&&!(t.known&&sel.size>1))?thermoRslPair(T0):null;if(pr){const th=P.thermos[pr.tk];return `${th.slow?'Slow thermo':'Thermo'} + region-sum · ${th.cells.length} cells`}}
 if(T0&&T0.type==='thermo'&&!(t.known&&sel.size>1))return `${P.thermos[T0.k].slow?'Slow thermo':'Thermo'} · ${P.thermos[T0.k].cells.length} cells`;
 if(T0&&T0.type==='kropki'){const d=P.kropki[T0.k];return `${d.t==='w'?'White':'Black'} dot`}
 if(T0&&T0.type==='renban'&&!(t.known&&sel.size>1))return `Renban${P.renbans[T0.k].ooo?' (out of order)':''} · ${P.renbans[T0.k].cells.length} cells`;
 if(T0&&T0.type==='quad'&&!(t.known&&sel.size>1))return `Quadruple ${P.quads[T0.k].ds.join('')}`;
 if(T0&&T0.type==='entropic'&&!(t.known&&sel.size>1))return `Entropic · ${P.entropics[T0.k].cells.length} cells`;
 if(T0&&T0.type==='palindrome'&&!(t.known&&sel.size>1))return `Palindrome · ${P.palindromes[T0.k].cells.length} cells`;
 if(T0&&T0.type==='rsl'&&!(t.known&&sel.size>1))return `Region-sum · ${(rslLineOf(T0.k)||P.rsls[T0.k]).cells.length} cells`;
 if(T0&&T0.type==='zipper'&&!(t.known&&sel.size>1))return `Zipper · ${P.zippers[T0.k].cells.length} cells`;
 if(T0&&T0.type==='between'&&!(t.known&&sel.size>1))return `Between · ${P.betweens[T0.k].cells.length-2} inner`;
 if(T0&&T0.type==='whisper'&&!(t.known&&sel.size>1))return `Whisper · ${P.whispers[T0.k].cells.length} cells`;
 if(T0&&T0.type==='arrow'&&!(t.known&&sel.size>1)){const a=P.arrows[T0.k],shs=arrowShafts(a),shN=shs.reduce((n,s)=>n+s.length,0);return shs.length>1?`Arrow · ${shs.length} shafts`:`Arrow · ${shN}-cell shaft`}
 if(t.known)return `Total ${t.sum} (${t.n} cell${t.n>1?'s':''})  ${near45(t.sum)}`;
 if(T0)return `${sel.size} cell${sel.size>1?'s':''}`;
 return `${sel.size} cell${sel.size>1?'s':''}`}
function fitInfo(){const el=$('#infoTxt');el.style.fontSize='';let fs=15;while(el.scrollWidth>el.clientWidth&&fs>11){fs--;el.style.fontSize=fs+'px'}}
// Number selection (digit highlight): numSel is 1–9 or 0.
// It turns on when you tap a cell that already has a given or placed digit, when you
// tap the already-selected cell after placing a digit, or when you tap a pad key with
// no cell selected. Placing a digit into a selected cell does not turn it on.
// Multi-select or a single empty cell clears it. An empty selection from the status
// line or the pad leaves numSel alone.
// Multi on (v16) = highlight lock: selecting cells never changes numSel; only the pad (with no
// cells selected) sets or clears it, and placing digits keeps it.
function syncNumSel(){
 if(editing){numSel=0;return}
 if(multi)return;
 if(sel.size>1)numSel=0;
 else if(sel.size===1&&!bigAt([...sel][0]))numSel=0}
function blockedCells(){const s=new Set();if(!numSel)return s;
 for(let i=0;i<81;i++)if(bigAt(i)===numSel){
  for(let j=0;j<81;j++)if(j!==i&&(ROW(j)===ROW(i)||COL(j)===COL(i)||(!P.chaos&&BOX(j)===BOX(i))))s.add(j);
  if(!P.cagerepeat)for(const k of cagesOf[i])for(const j of P.cages[k].cells)if(j!==i)s.add(j);
  for(const k of thermosOf[i])for(const j of P.thermos[k].cells)if(j!==i)s.add(j);
  for(const k of renbansOf[i])for(const j of P.renbans[k].cells)if(j!==i)s.add(j);
  for(const j of diagPeers(i))s.add(j)}
 for(let i=0;i<81;i++)if(bigAt(i)===numSel)s.delete(i);return s}
function hasPencil(i,n){if(!n||valAt(i))return false;const d=String(n);return P.cn[i].includes(d)||P.mn[i].includes(d)}
function parseRgba(s){if(!s)return null;s=String(s).trim();
 let m=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
 if(m)return [+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]];
 m=/^#([0-9a-f]{6})$/i.exec(s);if(m){const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255,1]}
 return null}
function blendOver(base,ov){const a=ov[3];return [base[0]*(1-a)+ov[0]*a,base[1]*(1-a)+ov[1]*a,base[2]*(1-a)+ov[2]*a]}
function haloColor(i){
 const o=normCol(P.col[i]);
 // A single stroke cannot match a split-colour cell; a white ring was visible on the pie.
 if(o.c.length>1)return 'transparent';
 let rgb=[255,255,255];
 if(o.c.length===1){const p=parseRgba(COLOURS[o.c[0]-1]);if(p)rgb=p.slice(0,3)}
 const cl=cells[i].classList,varc=n=>parseRgba(getComputedStyle(document.documentElement).getPropertyValue(n));
 if(grid.classList.contains('sdim')&&!cl.contains('sel')){const ov=varc('--sdim');if(ov)rgb=blendOver(rgb,ov)}
 if(grid.classList.contains('hlon')&&cl.contains('blocked')&&!cl.contains('sel')){const ov=varc('--blk');if(ov)rgb=blendOver(rgb,ov)}
 if(grid.classList.contains('hlon')&&!cl.contains('hl')&&!cl.contains('sel')){const ov=varc('--dim');if(ov)rgb=blendOver(rgb,ov)}
 if(cl.contains('sel')){const ov=varc('--selw');if(ov)rgb=blendOver(rgb,ov)}
 return `rgb(${rgb[0].toFixed(1)},${rgb[1].toFixed(1)},${rgb[2].toFixed(1)})`}
let inkCache=Array(81).fill(null);
function renderInk(){
 for(let i=0;i<81;i++){const h=inkHTML(i);if(inkCache[i]!==h){inkCells[i].innerHTML=h;inkCache[i]=h}
  const cl=cells[i].classList;
  inkCells[i].style.setProperty('--halo',haloColor(i));
  inkCells[i].classList.toggle('given',cl.contains('given'));
  inkCells[i].classList.toggle('bad',cl.contains('bad'));
  inkCells[i].classList.toggle('same',cl.contains('same'));
  inkCells[i].classList.toggle('colbg',normCol(P.col[i]).c.length>0);} // v101 CR: coloured background -> boosted marks
}
let paintedNum=-1;
function renderSel(){
 syncNumSel();
 if(paintedNum!==numSel){renderCells();paintedNum=numSel}
 const blocked=blockedCells();
 // v23 one system. Selection = thin navy border + slightly brighter. Highlight = no border, every
 // other cell darkens a little. Tints (blue selection, amber/yellow highlight) only when the grid
 // has no coloured cells at all — one rule for the whole grid.
 if(editing||mode!=='k'||!sel.size)colHl=0;
 const hlOn=!editing&&(!!numSel||colHl>0);
 for(let i=0;i<81;i++){const same=!!numSel&&bigAt(i)===numSel,nm=hasPencil(i,numSel),inCol=colHl>0&&normCol(P.col[i]).c.includes(colHl);
  const c=cells[i].classList;c.toggle('sel',sel.has(i));c.toggle('same',same);c.toggle('nmark',nm);c.toggle('hl',hlOn&&(colHl?inCol:same||nm));c.toggle('blocked',!colHl&&blocked.has(i))}
 padBtns.forEach((b,k)=>{const L=abc&&mode!=='k';b.classList.toggle('nsel',mode!=='k'&&!editing&&numSel===(L?ABC[k]:k+1));b.classList.toggle('done',!editing&&mode!=='k'&&!L&&digitComplete(k+1))});
 grid.classList.toggle('hlon',hlOn);
 // v24/v25: a selection darkens every unselected cell (every grid since v25: the tint mode is gone); this stacks with the highlight darkening.
 grid.classList.toggle('sdim',!editing&&sel.size>0);
 renderInk();
 drawSelOutline();
 pad.classList.toggle('hlmode',!editing&&mode!=='k'&&!sel.size);
 if(editing){if(etab==='thermo')renderThermos();if(etab==='arrow')renderArrows();if(etab==='whisper')renderWhispers();if(etab==='between')renderBetweens();if(etab==='renban')renderRenbans();if(etab==='rsl')renderRsl();if(etab==='zipper')renderZippers();if(etab==='palindrome')renderPalindromes();renderLockouts();if(etab==='entropic')renderEntropics();renderModulars();renderNabners();$('#infoTxt').textContent=etab==='info'?'Author and rules text for the rules card':etab==='kropki'?`${(P.kropki||[]).length} dot${(P.kropki||[]).length===1?'':'s'} · ${(P.xv||[]).length} X/V — tap an edge to cycle`:etab==='parity'?'Tap a cell to cycle: none → odd (circle) → even (square)':etab==='thermo'?(sel.size?(editLine>=0?`Editing thermo: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} · bulb ${RC([...sel][0])}`):'Drag from the bulb to the tip'):etab==='renban'?(sel.size?(editLine>=0?`Editing renban: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} on the line`):'Drag along the renban line'):etab==='between'?(sel.size?(editLine>=0?`Editing between line: ${sel.size} cells — tap cells to extend`:sel.size<3?`Circle ${RC([...sel][0])} — now the line, ending on the other circle`:`Circles ${RC([...sel][0])} and ${RC([...sel].pop())} · ${sel.size-2} between`):'Drag from one circle along the line to the other'):etab==='whisper'?(sel.size?(editLine>=0?`Editing whisper: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} on the line`):'Drag along the whisper line'):etab==='arrow'?(sel.size?(editLine>=0?`Editing arrow: ${sel.size} cells — tap cells to extend`:sel.size<=arrowB?`Circle ${[...sel].map(RC).join(' ')} — now the shaft`:`Circle ${RC([...sel][0])} · shaft ${sel.size-arrowB}`):'Tap the circle, then the shaft'):etab==='rsl'?(sel.size?(editLine>=0?`Editing region-sum line: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} on the line`):'Drag along the region-sum line'):etab==='zipper'?(sel.size?(editLine>=0?`Editing zipper line: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} on the line`):'Drag along the zipper line'):etab==='quad'?(sel.size===4?(editLine>=0?`Editing quadruple at ${RC([...sel][0])}`:`New quadruple at ${RC([...sel][0])} — type 1–4 digits`):'Tap the top-left cell of the four around the circle'):etab==='entropic'?(sel.size?(editLine>=0?`Editing entropic line: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} on the line`):'Drag along the entropic line'):etab==='palindrome'?(sel.size?(editLine>=0?`Editing palindrome: ${sel.size} cells — tap cells to extend`:`${sel.size} cell${sel.size>1?'s':''} on the line`):'Drag along the palindrome line'):sel.size?`${sel.size} cell${sel.size>1?'s':''} selected`:'Drag across cells to make a cage';$('#bCalc').classList.add('hidden');$('#bTest').disabled=true;return}
 $('#bCalc').classList.toggle('hidden',!FEATURES.calculator);
 $('#infoTxt').textContent=mode==='p'?(isLoopPuzzle()?'Pen mode · draw borders, crosses or loop':'Pen mode · draw borders, crosses or links'):selInfoText(); // v99 CR7, v108 loop wording // v99 CR7
 {const T=calcTarget();$('#bCalc').disabled=!T;$('#bCalc').textContent=SIGMA_LABEL[T?(thermoRslPair(T)?'rsl':T.type):'']||'Σ'}
 $('#bTest').disabled=!canTest();
 fitInfo();
}
// v24: the selection outline is drawn only around the outside of each connected selected region — edges shared by two selected cells are left as normal grid lines.
// v99 CR3: the outline is inset SEL_IN grid units into the selected cells (just inside the cell edge, hugging a dark region border rather than hidden under it),
// thinner than region borders and a brighter blue, painted above #pen. Joins: convex/outer corners meet at the inset corner; collinear runs join at the grid line;
// concave corners extend both segments to the concave inset point.
const SEL_IN=4;
function selOutlinePath(S){let d='';const I=SEL_IN,f=v=>+v.toFixed(2);
 for(const i of S){const r=ROW(i),c=COL(i),x0=c*100,y0=r*100;
  const up=r>0&&S.has(i-9),dn=r<8&&S.has(i+9),lf=c>0&&S.has(i-1),rt=c<8&&S.has(i+1);
  const UL=r>0&&c>0&&S.has(i-10),UR=r>0&&c<8&&S.has(i-8),DL=r<8&&c>0&&S.has(i+8),DR=r<8&&c<8&&S.has(i+10);
  const endL=above=>!lf?x0+I:(above?UL:DL)?x0-I:x0;
  const endR=above=>!rt?x0+100-I:(above?UR:DR)?x0+100+I:x0+100;
  const endT=left=>!up?y0+I:(left?UL:UR)?y0-I:y0;
  const endB=left=>!dn?y0+100-I:(left?DL:DR)?y0+100+I:y0+100;
  if(!up){const y=r===0?Math.max(2.5,I):y0+I;d+='M'+f(endL(true))+' '+f(y)+'H'+f(endR(true))}
  if(!dn){const y=r===8?Math.min(897.5,900-I):y0+100-I;d+='M'+f(endL(false))+' '+f(y)+'H'+f(endR(false))}
  if(!lf){const x=c===0?Math.max(2.5,I):x0+I;d+='M'+f(x)+' '+f(endT(true))+'V'+f(endB(true))}
  if(!rt){const x=c===8?Math.min(897.5,900-I):x0+100-I;d+='M'+f(x)+' '+f(endT(false))+'V'+f(endB(false))}
 }
 return d}
// v113 CR: fading border visual effect after placing valid digit(s) and auto-unselecting.
let placeFadeCells=new Set(),placeFadeT=0;
function clearPlaceFade(){clearTimeout(placeFadeT);placeFadeT=0;placeFadeCells.clear();const fp=$('#fadePath');if(fp){fp.classList.remove('fade','multi');fp.setAttribute('d','')}}
function triggerPlaceFade(cs){clearPlaceFade();if(!cs||!cs.length)return;const fp=$('#fadePath');if(!fp)return;placeFadeCells=new Set(cs);fp.setAttribute('d',selOutlinePath(placeFadeCells));fp.classList.toggle('multi',!!multi&&!editing);void fp.getBoundingClientRect();fp.classList.add('fade');placeFadeT=setTimeout(clearPlaceFade,2100)}
function cellRuleInvalid(i){if(bad.has(i))return true;for(const k of cageBad)if(P.cages[k]&&P.cages[k].cells.includes(i))return true;for(const k of quadBad){const q=P.quads[k];if(q&&quadCells(q).includes(i))return true}return false}
function drawSelOutline(){const d=selOutlinePath(sel);const p=$('#selPath');if(p.getAttribute('d')!==d)p.setAttribute('d',d);const sv=$('#selsvg');if(sv)sv.classList.toggle('multi',!!multi&&!editing);if(placeFadeCells.size&&(editing||[...sel].some(i=>placeFadeCells.has(i))))clearPlaceFade()}

// v59: a digit button is slightly greyed once all 9 are placed correctly (solution if known; otherwise 9 placed with no house clashes). Visual only.
function digitComplete(d){const placed=[];for(let i=0;i<81;i++)if(valAt(i)===d)placed.push(i);if(placed.length!==9)return false;
 if(P.sol&&P.sol.some(x=>x))return placed.every(i=>P.sol[i]===d);
 const rows=new Set(),cols=new Set(),boxes=new Set();
 for(const i of placed){const r=ROW(i),c=COL(i),b=BOX(i);if(rows.has(r)||cols.has(c)||(!P.chaos&&boxes.has(b)))return false;rows.add(r);cols.add(c);boxes.add(b)}
 return true}
// v88: Colour is a plain mode button; ABC is a separate toggle that flips the pad (and the Digit/Corner/Centre icons) between 1–9 and A–I.
// An old saved Letter submode (v67–v87 'sdk_ksub'='l') starts the app with ABC on.
let abc=false,lastEntry='v';try{abc=localStorage.getItem('sdk_abc')==='1'||localStorage.getItem('sdk_ksub')==='l';if(localStorage.getItem('sdk_ksub')!=null){localStorage.setItem('sdk_abc',abc?'1':'0');localStorage.removeItem('sdk_ksub')}}catch(e){}
function setAbc(on){abc=!!on;try{localStorage.setItem('sdk_abc',abc?'1':'0')}catch(e){}}
let penTool='b'; // v98/v99: 'b' = region border, 'x' = red edge cross, 'g' = green same-region link; v112: 'd' = dotted loop line
const PEN_TOOLS=['b','x','g','d'],isLoopTool=t=>t==='g'||t==='d';
function renderControls(){
 const inPen=mode==='p';
 if(mode!=='k'&&!inPen)lastEntry=mode;
 const L=abc&&mode!=='k'&&!inPen;
 $$('.modes button[data-m]').forEach(b=>{b.classList.toggle('on',b.dataset.m===mode);b.setAttribute('aria-checked',b.dataset.m===mode?'true':'false')});
 {const I=abc?{v:'A',c:'A B<br>C',m:'AB'}:{v:'1',c:'1 2<br>3',m:'12'};for(const k of ['v','c','m']){const e=$('.modes button[data-m="'+k+'"] .mi');if(e&&e.innerHTML!==I[k])e.innerHTML=I[k]}
  const b=$('#bAbc');if(b){b.classList.toggle('on',abc&&!inPen&&mode!=='k');b.disabled=false;b.setAttribute('aria-pressed',(abc&&!inPen&&mode!=='k')?'true':'false')}} // v99 CR2: ABC is never disabled
 pad.classList.toggle('hidden',inPen);
 const pp=$('#penPad');if(pp)pp.classList.toggle('hidden',!inPen);
 if($('#bPenBorder')){$('#bPenBorder').classList.toggle('on',penTool==='b');$('#bPenBorder').setAttribute('aria-pressed',penTool==='b'?'true':'false')}
 if($('#bPenCross')){$('#bPenCross').classList.toggle('on',penTool==='x');$('#bPenCross').setAttribute('aria-pressed',penTool==='x'?'true':'false')}
 if($('#bPenLink')){$('#bPenLink').classList.toggle('on',penTool==='g');$('#bPenLink').setAttribute('aria-pressed',penTool==='g'?'true':'false')}
 // v112: dotted loop tool only on loop puzzles; compact 3-column layout there
 {const lp=isLoopPuzzle(P),db=$('#bPenDot'),pp2=$('#penPad');if(db)db.classList.toggle('hidden',!lp);if(pp2)pp2.classList.toggle('looppad',lp);
  if(!lp&&penTool==='d')penTool='g';
  if(db){db.classList.toggle('on',penTool==='d');db.setAttribute('aria-pressed',penTool==='d'?'true':'false')}}
 // v107: on loop puzzles the green-link tool draws the loop line
 {const lb=$('#bPenLink');if(lb){const lp=isLoopPuzzle(P),t=lp?'Loop line':'Green same-region link';if(lb.getAttribute('aria-label')!==t){lb.setAttribute('aria-label',t);lb.setAttribute('title',t);const pl=lb.querySelector('.plab');if(pl)pl.innerHTML=lp?'Loop <span class="pgl">━</span>':'Link <span class="pgl">━</span>'}}}
 const pn=normPen(P&&P.pen);if($('#bPenClear'))$('#bPenClear').disabled=!(pn.b.length||pn.x.length||pn.g.length||pn.d.length);
 // v99 CR7: Pen mode gets a distinct editing frame around the grid and a status-line cue
 {const gw=$('#gridWrap');if(gw)gw.classList.toggle('pen-on',inPen&&!editing);const inf=$('#info');if(inf)inf.classList.toggle('pen-on',inPen&&!editing)}
 if($('#bMulti'))$('#bMulti').disabled=inPen;
 $('#bErase').disabled=inPen;
 pad.classList.toggle('cmode',mode==='k');pad.classList.toggle('abcmode',L);pad.classList.toggle('nmode',mode==='c'||mode==='m');pad.classList.toggle('hlmode',!editing&&mode!=='k'&&!inPen&&!sel.size);
 padBtns.forEach((b,k)=>{b.classList.toggle('done',!editing&&mode!=='k'&&!inPen&&!L&&digitComplete(k+1));b.querySelector('.sw').style.background=mode==='k'?COLOURS[k]:'transparent';
  const n=b.querySelector('.n'),t=L?ABC[k]:String(k+1);if(n.textContent!==t)n.textContent=t});
 $('#bErase').textContent=mode==='k'?'⌫ Colours':'⌫ Erase';
 $('#play').classList.toggle('hidden',editing);$('#edit').classList.toggle('hidden',!editing);
 if($('#mEdit'))$('#mEdit').textContent=editing?'✓ Done editing':'✎ Edit puzzle';
 $$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===etab));
 $('#eCage').classList.toggle('hidden',etab!=='cage');$('#eKropki').classList.toggle('hidden',etab!=='kropki');$('#eParity').classList.toggle('hidden',etab!=='parity');$('#bKNeg').classList.toggle('on',!!P.kropkiNeg);{const b=$('#bAK');if(b){b.classList.toggle('on',!!P.antiknight);b.setAttribute('aria-pressed',P.antiknight?'true':'false')}};{const b=$('#bDiag');if(b){b.classList.toggle('on',!!P.diagonal);b.setAttribute('aria-pressed',P.diagonal?'true':'false');b.lastChild.textContent=DIAG_TXT[P.diagonal||'']}};$('#bKNeg').setAttribute('aria-pressed',P.kropkiNeg?'true':'false');$('#bXVNeg').classList.toggle('on',!!(P.xvNegX&&P.xvNegV));$('#bXVNeg').setAttribute('aria-pressed',(P.xvNegX&&P.xvNegV)?'true':'false');$('#eThermo').classList.toggle('hidden',etab!=='thermo');$('#eArrow').classList.toggle('hidden',etab!=='arrow');$('#eWhisper').classList.toggle('hidden',etab!=='whisper');if($('#eBetween'))$('#eBetween').classList.toggle('hidden',etab!=='between');if($('#bBtCreate'))$('#bBtCreate').textContent=editLine>=0?'Update between line':'Create between line';if($('#bBtDel'))$('#bBtDel').classList.toggle('hidden',editLine<0||etab!=='between');{const b=$('#bRbOoo');if(b){const on=editLine>=0&&P.renbans[editLine]?!!P.renbans[editLine].ooo:rbOooDraft;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')}}$('#eRenban').classList.toggle('hidden',etab!=='renban');$('#eRsl').classList.toggle('hidden',etab!=='rsl');if($('#eZipper'))$('#eZipper').classList.toggle('hidden',etab!=='zipper');if($('#ePalindrome'))$('#ePalindrome').classList.toggle('hidden',etab!=='palindrome');if($('#eEntropic'))$('#eEntropic').classList.toggle('hidden',etab!=='entropic');if($('#eQuad'))$('#eQuad').classList.toggle('hidden',etab!=='quad');if($('#bQdCreate'))$('#bQdCreate').textContent=editLine>=0&&etab==='quad'?'Update quadruple':'Create quadruple';if($('#bQdDel'))$('#bQdDel').classList.toggle('hidden',editLine<0||etab!=='quad');if($('#bEnCreate'))$('#bEnCreate').textContent=editLine>=0?'Update entropic line':'Create entropic line';if($('#bEnDel'))$('#bEnDel').classList.toggle('hidden',editLine<0||etab!=='entropic');$('#bRbCreate').textContent=editLine>=0?'Update renban':'Create renban';$('#bRbDel').classList.toggle('hidden',editLine<0||etab!=='renban');$('#bRslCreate').textContent=editLine>=0?'Update region-sum line':'Create region-sum line';$('#bRslDel').classList.toggle('hidden',editLine<0||etab!=='rsl');if($('#bZpCreate'))$('#bZpCreate').textContent=editLine>=0?'Update zipper line':'Create zipper line';if($('#bZpDel'))$('#bZpDel').classList.toggle('hidden',editLine<0||etab!=='zipper');if($('#bPalCreate'))$('#bPalCreate').textContent=editLine>=0?'Update palindrome':'Create palindrome';if($('#bPalDel'))$('#bPalDel').classList.toggle('hidden',editLine<0||etab!=='palindrome');$('#bWhCreate').textContent=editLine>=0?'Update whisper':'Create whisper';$('#bWhDel').classList.toggle('hidden',editLine<0||etab!=='whisper');$('#bArCreate').textContent=editLine>=0?'Update arrow':'Create arrow';$('#bArDel').classList.toggle('hidden',editLine<0||etab!=='arrow');if($('#bArFork'))$('#bArFork').classList.toggle('hidden',editLine<0||etab!=='arrow');$('#bArB').textContent='Circle: '+arrowB;
 $('#bThCreate').textContent=editLine>=0?'Update thermo':'Create thermo';{const b=$('#bThSlow');if(b){const on=editLine>=0&&P.thermos[editLine]?!!P.thermos[editLine].slow:thSlowDraft;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')}}$('#bThDel').classList.toggle('hidden',editLine<0);$('#eGiv').classList.toggle('hidden',etab!=='giv');{const ei=$('#eInfo');if(ei){ei.classList.toggle('hidden',etab!=='info');if(etab==='info'){const a=$('#eAuthor'),r=$('#eRules');if(document.activeElement!==a)a.value=P.author||'';if(document.activeElement!==r)r.value=P.rules||''}}}
 $('#sumBuf').textContent=sumBuf||'–';
 $('#bCreate').textContent=editCage>=0?'Update cage':'Create cage';$('#bDelCage').classList.toggle('hidden',editCage<0);
 $('#bUndo').disabled=$('#eUndo').disabled=!undoS.length;$('#bRedo').disabled=$('#eRedo').disabled=!redoS.length;
 $('#pname').textContent=displayName(P);fitTitle();
}
function render(){indexCages();syncNumSel();renderCells();paintedNum=numSel;renderLines();renderThermos();renderWhispers();renderRenbans();renderRsl();renderZippers();renderPalindromes();renderLockouts();renderEntropics();renderModulars();renderNabners();renderBetweens();renderDiag();renderArrows();renderParity();renderDots();renderPen();renderXsums();renderKnockout();renderSel();renderControls();if(editing)renderWarn();checkSolved()}

// ---------- Cage validation ----------
const minSum=n=>n*(n+1)/2,maxSum=n=>n*(19-n)/2;
function contiguous(cs){const s=new Set(cs),seen=new Set([cs[0]]),q=[cs[0]];while(q.length){const i=q.pop();for(const j of [i-9,i+9,COL(i)?i-1:-1,COL(i)<8?i+1:-1])if(s.has(j)&&!seen.has(j)){seen.add(j);q.push(j)}}return seen.size===s.size}
function cageWarnings(){const w=[];let caged=0,total=0;
 const over=[];for(let i=0;i<81;i++){if(cagesOf[i].length)caged++;if(cagesOf[i].length>1)over.push(RC(i))}
 if(over.length)w.push(`Cells in two cages: ${over.join(' ')}`);
 P.cages.forEach(c=>{if(c.sum!=null)total+=c.sum;const n=c.cells.length,a=RC(c.cells[0]);
  if(!contiguous(c.cells))w.push(`Cage${c.sum!=null?' '+c.sum:''} at ${a} isn't joined up`);
  if(n>9)w.push(`Cage at ${a} has ${n} cells (max 9)`);else if(c.sum!=null&&(c.sum<minSum(n)||c.sum>maxSum(n)))w.push(`Cage at ${a}: ${n} cells can't make ${c.sum} (range ${minSum(n)}–${maxSum(n)})`);
  const gv=c.cells.map(i=>P.givens[i]).filter(Boolean);if(!P.cagerepeat&&new Set(gv).size<gv.length)w.push(`Cage${c.sum!=null?' '+c.sum:''} at ${a} repeats a given`)});
 if(caged===81&&!over.length&&total!==405)w.push(`Cage sums total ${total}, should be 405`);
 (P.kropki||[]).forEach(d=>{const x=P.givens[d.a],y=P.givens[d.b];if(x&&y&&!dotOK(d.t,x,y))w.push(`${d.t==='w'?'White':'Black'} dot ${RC(d.a)}–${RC(d.b)} doesn't fit the givens`)});
 (P.thermos||[]).forEach(t=>{const why=thermoProblem(t.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.betweens||[]).forEach(x=>{const why=betweenProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.whispers||[]).forEach(x=>{const why=whisperProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.renbans||[]).forEach(x=>{const why=renbanProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.rsls||[]).forEach(x=>{const why=rslProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.zippers||[]).forEach(x=>{const why=zipperProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.palindromes||[]).forEach(x=>{const why=palindromeProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.modulars||[]).forEach(x=>{const why=modularProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.entropics||[]).forEach(x=>{const why=entropicProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.nabners||[]).forEach(x=>{const why=nabnerProblem(x.cells);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 (P.arrows||[]).forEach(a=>{const why=arrowProblem(a);if(why)w.push(why[0].toUpperCase()+why.slice(1))});
 return {w,caged,total}}
function renderWarn(){const {w,caged,total}=cageWarnings();
 $('#warn').innerHTML=w.map(x=>`<div>⚠️ ${esc(x)}</div>`).join('')+`<div class="${caged===81&&!w.length?'ok':'muted'}">${P.cages.length} cages${P.thermos.length?` · ${P.thermos.length} thermo${P.thermos.length>1?'s':''}`:''}${(P.arrows||[]).length?` · ${P.arrows.length} arrow${P.arrows.length>1?'s':''}`:''}${(P.whispers||[]).length?` · ${P.whispers.length} whisper${P.whispers.length>1?'s':''}`:''}${(P.betweens||[]).length?` · ${P.betweens.length} between line${P.betweens.length>1?'s':''}`:''}${(P.renbans||[]).length?` · ${P.renbans.length} renban${P.renbans.length>1?'s':''}`:''}${(P.rsls||[]).length?` · ${rslGroupsOf(P.rsls).length} region-sum line${rslGroupsOf(P.rsls).length>1?'s':''}`:''}${(P.zippers||[]).length?` · ${P.zippers.length} zipper line${P.zippers.length>1?'s':''}`:''}${(P.palindromes||[]).length?` · ${P.palindromes.length} palindrome${P.palindromes.length>1?'s':''}`:''}${(P.entropics||[]).length?` · ${P.entropics.length} entropic line${P.entropics.length>1?'s':''}`:''}${(P.quads||[]).length?` · ${P.quads.length} quadruple${P.quads.length>1?'s':''}`:''}${(P.kropki||[]).length?` · ${P.kropki.length} dot${P.kropki.length>1?'s':''}${P.kropkiNeg?' (all given)':''}`:''}${((P.xv||[]).length||P.xvNegX||P.xvNegV)?` · ${(P.xv||[]).length} X/V${P.xvNegX&&P.xvNegV?' (all given)':P.xvNegX?' (all X given)':P.xvNegV?' (all V given)':''}`:''}${(P.parity||[]).some(x=>x)?` · odd/even`:''}${P.diagonal?` · ${P.diagonal==='both'?'both diagonals':'diagonal '+(P.diagonal==='up'?'↗':'↘')}`:''} · ${caged}/81 cells caged · sums total ${total}${caged===81&&!w.length?' ✓':''}</div>`}

// ---------- Actions ----------
const editable=()=>[...sel].filter(i=>!P.givens[i]);
function nudge(el){el.classList.remove('nudge');void el.offsetWidth;el.classList.add('nudge')}
// v65: long names (e.g. 'Generated #36477 · Nightmare · Thermo+Kropki+XV') step the header font down until two lines fit.
function fitTitle(){const el=$('#pname');if(!el)return;el.style.fontSize='';el.style.webkitLineClamp='';el.style.lineClamp='';requestAnimationFrame(()=>{const max=Math.ceil(16*1.15*2)+1;el.style.fontSize='';el.style.webkitLineClamp='unset';el.style.lineClamp='unset';let f=16;while(f>11&&el.scrollHeight>max){f-=0.5;el.style.fontSize=f+'px'}if(f<16){el.style.webkitLineClamp='3';el.style.lineClamp='3'}else{el.style.webkitLineClamp='';el.style.lineClamp=''}})}
function toast(m){$$('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.textContent=m;document.body.appendChild(d);setTimeout(()=>d.remove(),1600)}
// Test: for each selected empty cell with centre marks, flash whether the solution digit is among them.
// Enabled only when the puzzle has a solution line and at least one such cell is selected. Does not change state.
function hasSolution(){return !!(P.sol&&P.sol.some(x=>x))}
const mnDigits=i=>String(P.mn[i]||'').replace(/[^1-9]/g,''); // v88: centre letters are not candidates for Test
function canTest(){return !editing&&hasSolution()&&([...sel].some(i=>!valAt(i)&&!(P.bl||[])[i]&&mnDigits(i))||testEdges().length>0)}
// v99 CR6: user-drawn pen borders / green same-region links touching any selected cell, checked against the puzzle's solved region map.
function testEdges(){
 // v106: Whisper Loop — drawn Pen green links touching a selected cell, checked against the verified loop edges.
 const LP=P&&(P.loop||[]).length?normBorders(P.loop):null;
 if(LP){if(!sel.size)return [];const out=[];for(const k of normPen(P.pen).g){const cs=edgeCellsFromKey(k);if(!cs)continue;if(!sel.has(cs[0])&&!sel.has(cs[1]))continue;out.push({k,t:'g',ok:LP.includes(k)})}return out}
 const R=normRegions(P&&P.regions);if(!R||!sel.size)return [];
 const pn=normPen(P.pen),out=[];
 for(const [t,arr] of [['b',pn.b],['g',pn.g]])for(const k of arr){const cs=edgeCellsFromKey(k);if(!cs)continue;if(!sel.has(cs[0])&&!sel.has(cs[1]))continue;
  const same=R[cs[0]]===R[cs[1]];out.push({k,t,ok:t==='b'?!same:same})}
 return out}
let penFx=[];
function edgePathD(k){const m=/^([hv])-(\d)-(\d)$/.exec(k);if(!m)return '';const r=+m[2],c=+m[3];return m[1]==='h'?('M'+(c*100)+' '+((r+1)*100)+'H'+((c+1)*100)):('M'+((c+1)*100)+' '+(r*100)+'V'+((r+1)*100))}
function renderPenFx(){const el=$('#pen');if(!el||!penFx.length)return;let g='';
 for(const e of penFx){const col=e.ok?'#16a34a':'#dc2626';
  if(e.t==='b')g+='<path class="penFx" d="'+edgePathD(e.k)+'" fill="none" stroke="'+col+'" stroke-width="20" stroke-linecap="round"/>';
  else if(isLoopPuzzle()){g+='<path class="penFx penLoopFx" d="'+loopSegD(e.k)+'" fill="none" stroke="'+col+'" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>'} // v107: centre-to-centre feedback covering the drawn loop line
  else{const m=/^([hv])-(\d)-(\d)$/.exec(e.k),r=+m[2],c=+m[3],mx=m[1]==='h'?c*100+50:(c+1)*100,my=m[1]==='h'?(r+1)*100:r*100+50,L=15;
   const d=m[1]==='h'?('M'+mx+' '+(my-L)+'V'+(my+L)):('M'+(mx-L)+' '+my+'H'+(mx+L));
   g+='<path class="penFx" d="'+d+'" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round"/><path class="penFx" d="'+d+'" fill="none" stroke="'+col+'" stroke-width="18" stroke-linecap="round"/>'}}
 el.insertAdjacentHTML('beforeend',g)}
let testT=0;
function clearTestFx(){if(testT){clearTimeout(testT);testT=0}$$('.testFx').forEach(x=>x.remove());if(penFx.length){penFx=[];if(typeof renderPen==='function')renderPen()}}
function runTest(){
 if(!canTest()){nudge($('#bTest'));return}
 clearTestFx();
 const cs=[...sel].filter(i=>!valAt(i)&&!(P.bl||[])[i]&&mnDigits(i)&&P.sol&&P.sol[i]);
 let ok=0,miss=0;
 for(const i of cs){
  const good=mnDigits(i).includes(String(P.sol[i]));
  if(good)ok++;else miss++;
  const m=document.createElement('div');m.className='testFx '+(good?'ok':'bad');m.textContent=good?'✓':'✕';
  cells[i].appendChild(m);
 }
 let msg=cs.length?(miss?`Test: ${ok} ok, ${miss} missing`:`Test: ${ok} ok`):'Test: nothing to check';
 // v99 CR6, v103 CR: show checked borders/links as a thick green (right) or red (wrong) line that holds, then fades
 const E=testEdges();
 if(E.length){penFx=E;renderPen();
  const nb=E.filter(e=>e.t==='b'),ng=E.filter(e=>e.t==='g'),wb=nb.filter(e=>!e.ok).length,wg=ng.filter(e=>!e.ok).length;
  const part=(n,w,one,many)=>n?(w?`${w} of ${n} ${n===1?one:many} wrong`:`All ${n} ${n===1?one:many} right`):'';
  const bm=[part(nb.length,wb,'border','borders'),part(ng.length,wg,isLoopPuzzle()?'loop segment':'link',isLoopPuzzle()?'loop segments':'links')].filter(Boolean).join(', ');
  if(cs.length)msg+=' · '+bm;else{msg=bm;toast(bm)}}
 $('#infoTxt').textContent=msg;fitInfo();
 testT=setTimeout(()=>{const keep=$('#infoTxt').textContent===msg;clearTestFx();if(keep)renderSel()},1500);
}
function pressDigit(d,el){
 const L=abc&&mode!=='k'&&!editing; // v88: the ABC toggle turns keys 1–9 into letters A–I in Digit, Corner and Centre modes
 // No cell selected (and not in Colour mode): the pad selects / toggles that number's highlight.
 // v89: with ABC on, a letter key with no cell selected toggles that letter's highlight, like a digit key.
 if(!editing&&!sel.size&&mode!=='k'){const key=L?ABC[d-1]:d;numSel=numSel===key?0:key;render();return}
 if(mode==='k'){pressColour(d,true,el);return}
 const cs=editable();if(!cs.length){if(el)nudge(el);return}
 if(!P.bl||P.bl.length!==81)P.bl=Array(81).fill('');
 const key=L?ABC[d-1]:String(d);
 let placedValid=null;
 act(()=>{
  if(mode==='v'&&L){const all=cs.every(i=>P.bl[i]===key);
   if(!all)lastPlace=cs[cs.length-1];
   for(const i of cs){if(all)P.bl[i]='';else{P.bl[i]=key;P.v[i]=0;P.cn[i]='';P.mn[i]='';for(const j of peers(i)){P.cn[j]=P.cn[j].replace(key,'');P.mn[j]=P.mn[j].replace(key,'')}}}
   postPlaceCell=-1;if(!multi)numSel=0;tapSeq.cell=-1;dtCycle.cell=-1}
  else if(mode==='v'){const all=cs.every(i=>P.v[i]===d);
   if(!all)lastPlace=cs[cs.length-1];
   for(const i of cs){if(all)P.v[i]=0;else{P.v[i]=d;P.bl[i]='';P.cn[i]='';P.mn[i]='';for(const j of peers(i)){P.cn[j]=P.cn[j].replace(String(d),'');P.mn[j]=P.mn[j].replace(String(d),'')}}}
   postPlaceCell=-1;if(!multi)numSel=0;tapSeq.cell=-1;dtCycle.cell=-1;
   // v114 CR: placement validity under Check placed numbers (Off | Rules | Solution) + Auto-unselect toggle + Multi exit + post-placement single-tap unselect.
   if(!editing&&!all){
    const eff=effectiveCheckMode();
    if(eff!=='off')computeConflicts();
    const allValid=eff==='off'?true:eff==='solution'?cs.every(i=>!solWrong(i)):cs.every(i=>!cellRuleInvalid(i));
    if(optAutoUnsel&&allValid){
     sel.clear();if(multi)setMulti(false);numSel=0;placedValid=cs.slice();
    }else{
     clearPlaceFade();
     if(!multi&&sel.size===1){numSel=0;postPlaceCell=[...sel][0]}
    }
   }}
  else if(mode==='c'||mode==='m'){const A=mode==='c'?P.cn:P.mn,t=cs.filter(i=>!P.v[i]&&!P.bl[i]);if(!t.length)return;const all=t.every(i=>A[i].includes(key));
   for(const i of t){const s=new Set(A[i]);all?s.delete(key):s.add(key);A[i]=normMarks([...s].join(''))}
   postPlaceCell=-1;tapSeq.cell=-1;dtCycle.cell=-1}
 });
 if(placedValid)triggerPlaceFade(placedValid)}
// Colour pad: '+' adds a new colour (unboosted) or boosts one already in the cell (moving any existing boost).
// '+' on an already-boosted colour does nothing. '−' un-boosts a boosted colour, or removes an unboosted one.
function pressColour(d,add,el){
 postPlaceCell=-1;
 if(!sel.size){if(el)nudge(el);return}
 act(()=>{
  let full=0;
  for(const i of sel){
   const o=normCol(P.col[i]);
   if(add){
    if(!o.c.includes(d)){if(o.c.length>=MAXCOL){full++;continue}o.c.push(d);o.c.sort((a,b)=>a-b)}
    else if(o.b!==d)o.b=d;
   }else{
    if(!o.c.includes(d))continue;
    if(o.b===d)o.b=0;
    else{o.c=o.c.filter(x=>x!==d);if(!o.c.includes(o.b))o.b=0}
   }
   P.col[i]=o;
  }
  if(full)toast(`Max ${MAXCOL} colours per cell`);
 })
}
function erase(){postPlaceCell=-1;if(mode==='p')return;const cs=editable();if(mode==='k'){clearColours();return}
 if(!P.bl||P.bl.length!==81)P.bl=Array(81).fill('');
 // v88: a big digit or big letter goes first, then corner/centre marks (digits and letters), then colours
 act(()=>{if(cs.some(i=>P.v[i]||P.bl[i]))cs.forEach(i=>{P.v[i]=0;P.bl[i]=''});else if(cs.some(i=>P.cn[i]||P.mn[i]))cs.forEach(i=>{P.cn[i]='';P.mn[i]=''});else [...sel].forEach(i=>P.col[i]={c:[],b:0})})}
function clearColours(){act(()=>[...sel].forEach(i=>P.col[i]={c:[],b:0}))}
let lastPlace=40,celebT=0,celebRAF=0;
function reducedMotion(){return window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches}
function checkSolved(){if(P.solved||editing)return;for(let i=0;i<81;i++)if(!valAt(i)||solWrong(i))return;if(optCheck==='off'){computeConflicts(true);const ok=!bad.size&&!cageBad.size;computeConflicts();if(!ok)return}else if(bad.size||cageBad.size)return;P.solved=true;save();celebrate()}
function endCeleb(){
 clearTimeout(celebT);if(celebRAF)cancelAnimationFrame(celebRAF);celebRAF=0;
 grid.classList.remove('celeb-wave');ink.classList.remove('celeb-wave');cells.forEach(c=>c.style.removeProperty('--wave'));inkCells.forEach(c=>c.style.removeProperty('--wave'));
 const fx=$('#celebFx');if(fx){const c=fx.getContext('2d');c&&c.clearRect(0,0,fx.width,fx.height)}
 const el=$('#celeb');if(!el)return;el.classList.add('hidden');el.classList.remove('shown','card-on');el.setAttribute('aria-hidden','true')}
const CELEB_WAVE_STEP=110,CELEB_CARD_PAD=2000,CELEB_FX_MS=7000;
function startConfetti(){
 const canvas=$('#celebFx');if(!canvas)return;const ctx=canvas.getContext('2d');
 const rec=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.max(1,rec.width*dpr);canvas.height=Math.max(1,rec.height*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const w=rec.width,h=rec.height;
 const g=grid.getBoundingClientRect();
 const cellXY=i=>({x:g.left-rec.left+(COL(i)+.5)*g.width/9,y:g.top-rec.top+(ROW(i)+.5)*g.height/9});
 const origin=cellXY(lastPlace);
 const cols=['#1e3a8a','#f59e0b','#fde68a','#2563eb','#ffffff','#b91c1c','#93c5fd'];
 const parts=[];
 const fountain=(ox,oy,n,born)=>{
  for(let i=0;i<n;i++){
   const a=-Math.PI/2+(Math.random()-.5)*Math.PI,sp=7+Math.random()*11;
   parts.push({x:ox+(Math.random()-.5)*36,y:oy+(Math.random()-.5)*18,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-2,w:4+Math.random()*4,h:6+Math.random()*7,rot:Math.random()*Math.PI,vr:(Math.random()-.5)*.28,col:cols[i%cols.length],born,life:2400});
  }
 };
 const firework=(ox,oy,n,born)=>{
  for(let i=0;i<n;i++){
   const a=Math.random()*Math.PI*2,sp=3+Math.random()*10;
   parts.push({x:ox,y:oy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-1.2,w:3+Math.random()*4,h:5+Math.random()*7,rot:Math.random()*Math.PI,vr:(Math.random()-.5)*.35,col:cols[(i+3)%cols.length],born,life:2600});
  }
 };
 fountain(origin.x,origin.y,110,0);
 const t0=performance.now();let b2=false,b3=false;
 const tick=t=>{
  const age=t-t0;
  if(!b2&&age>1500){b2=true;firework(origin.x,origin.y-24,90,age);firework(w*0.28,h*0.32,55,age)}
  if(!b3&&age>2900){b3=true;firework(w*0.5,h*0.26,80,age);firework(w*0.72,h*0.36,55,age)}
  ctx.clearRect(0,0,w,h);
  for(const p of parts){
   if(age<p.born)continue;
   const local=age-p.born;
   p.vy+=0.18;p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;p.vx*=0.995;
   const fade=p.life*0.68,a=local<fade?1:Math.max(0,1-(local-fade)/(p.life-fade));if(a<=0)continue;
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=a;ctx.fillStyle=p.col;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.restore();
  }
  if(age<CELEB_FX_MS)celebRAF=requestAnimationFrame(tick);else{ctx.clearRect(0,0,w,h);celebRAF=0}
 };
 celebRAF=requestAnimationFrame(tick)}
function celebrate(){
 sel.clear();numSel=0;renderSel();
 const el=$('#celeb');if(!el)return;
 const showCard=()=>{
  $('#celebName').textContent=displayName(P);
  const msgs=['Nice.','Beautifully done.','A clean finish.','Well spotted.','That was a good one.'];
  $('#celebMsg').textContent=msgs[Math.abs((P.time|0)+lastPlace)%msgs.length];
  $('#celebTime').textContent=fmtT(P.time);
  el.classList.add('shown','card-on');
 };
 el.classList.remove('hidden');el.setAttribute('aria-hidden','false');
 if(reducedMotion()){el.classList.add('shown');showCard();return}
 const or=ROW(lastPlace),oc=COL(lastPlace);let max=0;
 for(let i=0;i<81;i++){const d=Math.max(Math.abs(ROW(i)-or),Math.abs(COL(i)-oc));const w=(d*CELEB_WAVE_STEP)+'ms';cells[i].style.setProperty('--wave',w);inkCells[i].style.setProperty('--wave',w);if(d>max)max=d}
 grid.classList.add('celeb-wave');ink.classList.add('celeb-wave');startConfetti();
 celebT=setTimeout(showCard,max*CELEB_WAVE_STEP+CELEB_CARD_PAD)}
$('#celebClose').onclick=()=>endCeleb();
$('#celebList').onclick=()=>{endCeleb();go('home')};

// A cell is "fully" one colour when it has exactly one colour (no other slices). Boost does not matter.
function fullColour(i){const o=normCol(P.col[i]);return o.c.length===1?o.c[0]:0}
function cellsOfFullColour(d){const h=[];if(!d)return h;for(let i=0;i<81;i++)if(fullColour(i)===d)h.push(i);return h}

// ---------- Grid pointer: tap / drag select, double/triple tap, multi-select ----------
// Single tap acts instantly; a 2nd tap on the same cell within TAP_MS of the previous tap
// (gap from the previous pointerup to this pointerdown) upgrades to the cage (or box if no cage),
// a 3rd upgrades to the 3x3 box. In Colour mode, a double-tap on a cell that is fully one colour
// selects every cell fully shaded that same colour instead. In Multi mode taps toggle cells; double/triple taps add the group — unless
// the double-tapped cell was already selected *before* the first tap, in which case the group is removed.
const TAP_MS=250;
// Groups reached by repeated taps on one cell, in order: its cage, then any thermo(s) through it,
// then (for an uncaged cell) the box's uncaged group, then the whole box. Double-tap = first,
// triple = second, and so on; extra taps stay on the last. Without thermos this is the old cage/group → box.
// v99 CR5: the cleanly enclosed region around a cell — flood-fill stopping at the outer grid edge, given borders and user pen borders.
// Valid only if it is not the whole board and no border edge lies inside it (both sides in the component = a floating/dangling line). Any size is allowed.
function enclosedRegionOf(i){
 const pn=normPen(P.pen),walls=new Set([...normBorders(P.borders),...pn.b]);
 const comp=[i],seen=new Set([i]);
 for(let q=0;q<comp.length;q++){const j=comp[q],r=ROW(j),c=COL(j);
  const go=(k,key)=>{if(!walls.has(key)&&!seen.has(k)){seen.add(k);comp.push(k)}};
  if(r>0)go(j-9,'h-'+(r-1)+'-'+c);
  if(r<8)go(j+9,'h-'+r+'-'+c);
  if(c>0)go(j-1,'v-'+r+'-'+(c-1));
  if(c<8)go(j+1,'v-'+r+'-'+c);}
 if(comp.length>=81)return null;
 for(const k of walls){const cs=edgeCellsFromKey(k);if(cs&&seen.has(cs[0])&&seen.has(cs[1]))return null}
 return comp.sort((a,b)=>a-b)}
function tapGroups(i){const L=[];
 // v93: a cell with a big letter selects every cell holding that letter first, then cycles cage/mechanics/box as before
 // (except a fully solid-coloured cell in Colour mode, which keeps its colour double-tap).
 const bl=(P.bl||[])[i];if(isLet(bl)&&!(mode==='k'&&fullColour(i)))L.push(cellsOfLetter(bl));
 if(P&&P.chaos){const E=enclosedRegionOf(i);if(E)L.push(E)} // v99 CR5: Chaos Construction — a cleanly enclosed region comes first, before any thermo/arrow through the cell
 for(const k of cagesOf[i])L.push(P.cages[k].cells);
 for(const k of thermosOf[i])L.push(P.thermos[k].cells);
 for(const k of arrowsOf[i])L.push(arrowAllCells(P.arrows[k]));
 for(const k of whispersOf[i])L.push([...new Set(P.whispers[k].cells)]);
 for(const k of betweensOf[i]||[])L.push([...P.betweens[k].cells]);
 for(const k of renbansOf[i])L.push(P.renbans[k].cells);
 for(const k of palindromesOf[i])L.push(P.palindromes[k].cells);
 for(const k of entropicsOf[i]||[])L.push(P.entropics[k].cells);
 for(const k of nabnersOf[i]||[])L.push(P.nabners[k].cells);
 for(const q of P.quads||[])if(quadCells(q).includes(i))L.push(quadCells(q));
 for(const g of rslLinesOf[i]||[])L.push(rslLines[g].cells);
 for(const k of zippersOf[i])L.push(P.zippers[k].cells);
 // v78/v98: for a cell outside every cage the whole box comes first, then the box's uncaged cells (skipped in Chaos Construction).
 if(!(P&&P.chaos)){L.push(BOXCELLS(i));if(!cagesOf[i].length)L.push(BOXCELLS(i).filter(j=>!cagesOf[j].length))}
 if(!(P&&P.chaos)){const E=enclosedRegionOf(i);if(E)L.push(E)} // v99 CR5: standard puzzles — an enclosed drawn region comes after the usual cage/mechanic/box groups
 const seen=new Set();return L.filter(g=>{const key=[...g].sort((a,b)=>a-b).join(',');if(seen.has(key))return false;seen.add(key);return true})}
let gp=null,multi=false,tapSeq={cell:-1,t:0,n:0,base:null},dtCycle={cell:-1,idx:0,len:0}; // dtCycle: which group the last double-tap picked on a cell
const BOXCELLS=i=>HOUSES[BOX(i)*3+2];
function cellAt(x,y){const r=grid.getBoundingClientRect();const c=Math.floor((x-r.left)/r.width*9),w=Math.floor((y-r.top)/r.height*9);return c<0||c>8||w<0||w>8?-1:w*9+c}
// Kropki editor: the nearest interior edge to the tap point (outer border ignored).
function edgeAt(x,y){const r=grid.getBoundingClientRect(),fx=(x-r.left)/r.width*9,fy=(y-r.top)/r.height*9;
 if(fx<0||fx>9||fy<0||fy>9)return null;const vx=Math.round(fx),hy=Math.round(fy),dv=Math.abs(fx-vx),dh=Math.abs(fy-hy);
 const okV=vx>=1&&vx<=8,okH=hy>=1&&hy<=8;
 if(okV&&(!okH||dv<=dh)){const row=Math.min(8,Math.floor(fy));return [row*9+vx-1,row*9+vx]}
 if(okH){const col=Math.min(8,Math.floor(fx));return [(hy-1)*9+col,hy*9+col]}return null}
function cycleDot(a,b){const dk=dotAt(P,a,b),xk=xvAt(P,a,b);
 const cur=dk>=0?P.kropki[dk].t:xk>=0?P.xv[xk].t:'';
 const nxt=cur===''?'w':cur==='w'?'b':cur==='b'?'x':cur==='x'?'v':'';
 lastDotEdge=[a,b];
 act(()=>{setDot(P,a,b,'');setXV(P,a,b,'');if(nxt==='w'||nxt==='b')setDot(P,a,b,nxt);else if(nxt==='x'||nxt==='v')setXV(P,a,b,nxt);P.solved=false})}
function cycleParity(i){const cur=(P.parity||[])[i]||'',nxt=cur===''?'o':cur==='o'?'e':'';
 act(()=>{P.parity=P.parity||Array(81).fill('');P.parity[i]=nxt;P.solved=false})}
// v98: Pen mode interior edge hit-testing & smart drag-to-draw
const PEN_TOL=0.32,LP_MS=380,LP_PX=8;
let penStroke=null;
function penEdgeAt(x,y,st){const r=grid.getBoundingClientRect(),fx=(x-r.left)/r.width*9,fy=(y-r.top)/r.height*9;
 if(fx<0||fx>9||fy<0||fy>9)return '';
 const vx=Math.round(fx),hy=Math.round(fy),dv=Math.abs(fx-vx),dh=Math.abs(fy-hy);
 const okV=vx>=1&&vx<=8&&dv<=PEN_TOL,okH=hy>=1&&hy<=8&&dh<=PEN_TOL;
 if(!okV&&!okH)return '';
 let useV;
 if(okV&&okH){ // v98: near a grid corner both edges qualify; follow the stroke direction (straight along an edge stays on that edge), else the nearer edge
  const mx=st&&st.lx!=null?fx-st.lx:0,my=st&&st.ly!=null?fy-st.ly:0;
  useV=Math.abs(my)>Math.abs(mx)+0.02?true:Math.abs(mx)>Math.abs(my)+0.02?false:dv<=dh;
 }else useV=okV;
 if(st){st.lx=fx;st.ly=fy}
 if(useV){const row=Math.max(0,Math.min(8,Math.floor(fy)));return 'v-'+row+'-'+(vx-1)}
 const col=Math.max(0,Math.min(8,Math.floor(fx)));return 'h-'+(hy-1)+'-'+col}
function applyPenEdge(key,tool,action){
 if(!key||(P.borders||[]).includes(key))return false;
 P.pen=normPen(P.pen);
 const T=PEN_TOOLS.includes(tool)?tool:'b';
 const dst=P.pen[T],has=dst.includes(key);
 if(action==='draw'){
  let ch=false;
  if(T==='d'&&P.pen.g.includes(key))return false; // v112: a dotted line never overwrites a confirmed solid loop line
  if(!has){dst.push(key);dst.sort();ch=true}
  for(const o of PEN_TOOLS)if(o!==T){const oi=P.pen[o].indexOf(key);if(oi>=0){P.pen[o].splice(oi,1);ch=true}} // v112: a solid loop line replaces a dotted one on the same edge
  return ch;
 }else{
  if(!has)return false;
  dst.splice(dst.indexOf(key),1);
  return true;
 }}
function touchPenEdge(st,key){
 if(!key||st.seen.has(key)||(P.borders||[]).includes(key))return;
 st.seen.add(key);
 P.pen=normPen(P.pen);
 if(!st.action){const cur=P.pen[PEN_TOOLS.includes(penTool)?penTool:'b'];st.action=cur.includes(key)?'erase':'draw'}
 if(applyPenEdge(key,penTool,st.action))renderPen()}


// v109: Pen sliding refined from David's iPhone feedback.
//  • Every edge (border b, cross x, loop/link g) registers at ONE place: the middle of its border.
//    A touch or a drag registers an edge only within PEN_HIT_R cells of that border midpoint. The segment between
//    consecutive pointer positions is swept, so a fast swipe straight through a midpoint still catches it, while a
//    right-angle loop turn through a cell centre (≈0.5 cells from the far midpoint) never marks the edge ahead.
//  • Pressing on a border midpoint toggles that edge immediately (not on lift); lifting never toggles it again.
//  • The drag axis is locked/switched only after moving ≥ PEN_AXIS_CELLS cells (and ≥ PEN_AXIS_MIN_PX px) from a trail
//    anchor with one axis ≥ PEN_AXIS_RATIO× the other, so small jitter never flips it. Until an axis is locked, a drag
//    adds no further edges.
//  • borders / crosses are drawn ALONG a cell edge: axis 'v' → vertical borders v-*, axis 'h' → horizontal borders h-*.
//  • loop lines / green links run CENTRE TO CENTRE across an edge: axis 'h' → v-* edges, axis 'v' → h-* edges.
const PEN_HIT_R=0.28,PEN_AXIS_CELLS=0.6,PEN_AXIS_MIN_PX=22,PEN_AXIS_RATIO=1.5;
function penGridPt(x,y){const r=grid.getBoundingClientRect();return [(x-r.left)/r.width*9,(y-r.top)/r.height*9,r.width/9]}
function penMidOf(key){const m=/^([hv])-(\d)-(\d)$/.exec(key);if(!m)return null;const r=+m[2],c=+m[3];return m[1]==='v'?[c+1,r+.5]:[c+.5,r+1]}
const PEN_EDGES=(()=>{const a=[];for(let r=0;r<9;r++)for(let c=0;c<8;c++)a.push('v-'+r+'-'+c);for(let r=0;r<8;r++)for(let c=0;c<9;c++)a.push('h-'+r+'-'+c);return a})();
function penMidHit(x,y){ // edge whose border midpoint is within PEN_HIT_R cells of the point (hit zones never overlap)
 const [fx,fy]=penGridPt(x,y);let best='',bd=PEN_HIT_R;
 for(const k of PEN_EDGES){const [mx,my]=penMidOf(k),d=Math.hypot(fx-mx,fy-my);if(d<=bd){bd=d;best=k}}
 return best}
function penEdgeAllowed(tool,dir,key){const loop=isLoopTool(tool),vert=key[0]==='v';
 return loop?(dir==='h'?vert:!vert):(dir==='v'?vert:!vert)}
function penSegHits(st,x0,y0,x1,y1,dir){ // aligned edges whose border midpoint lies within PEN_HIT_R of the segment, in travel order
 const [ax,ay]=penGridPt(x0,y0),[bx,by]=penGridPt(x1,y1),dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy,hits=[];
 for(const k of PEN_EDGES){if(!penEdgeAllowed(st.tool,dir,k))continue;
  const [mx,my]=penMidOf(k);let t=L2?((mx-ax)*dx+(my-ay)*dy)/L2:0;t=Math.max(0,Math.min(1,t));
  if(Math.hypot(mx-(ax+t*dx),my-(ay+t*dy))<=PEN_HIT_R)hits.push([t,k])}
 hits.sort((p,q)=>p[0]-q[0]);return hits.map(h=>h[1])}
function penUpdateAxis(st,x,y){ // lock/switch the axis only on a clear move of ≥ threshold from the most recent far-enough trail point
 const t=st.trail,thr=Math.max(PEN_AXIS_MIN_PX,PEN_AXIS_CELLS*st.cw);let ref=null;
 for(let k=t.length-1;k>=0;k--){if(Math.hypot(x-t[k][0],y-t[k][1])>=thr){ref=t[k];break}}
 if(!ref)return st.dir;
 const dx=x-ref[0],dy=y-ref[1];
 if(Math.abs(dx)>=Math.abs(dy)*PEN_AXIS_RATIO)return 'h';
 if(Math.abs(dy)>=Math.abs(dx)*PEN_AXIS_RATIO)return 'v';
 return st.dir}
const PEN_TURN_CELLS=0.34,PEN_TURN_MIN_PX=12;
function penTurnCorner(st,x,y){ // index of the corner (farthest point along the locked axis, in the leg's travel direction) if the finger has since moved clearly perpendicular to it, else -1
 const t=st.trail,a=Math.min(st.leg||0,t.length-1);
 let sign=st.legSign||0;
 if(!sign){let fd=0;for(let k=a;k<t.length;k++){const d=st.dir==='h'?t[k][0]-t[a][0]:t[k][1]-t[a][1];if(Math.abs(d)>fd){fd=Math.abs(d);sign=Math.sign(d)}}}
 if(!sign)return -1;
 let ci=a,cv=-Infinity;
 for(let k=a;k<t.length;k++){const v=(st.dir==='h'?t[k][0]:t[k][1])*sign;if(v>=cv){cv=v;ci=k}}
 const dx=x-t[ci][0],dy=y-t[ci][1],thr=Math.max(PEN_TURN_MIN_PX,PEN_TURN_CELLS*st.cw);
 if(Math.hypot(dx,dy)<thr)return -1;
 const along=st.dir==='h'?Math.abs(dx):Math.abs(dy),perp=st.dir==='h'?Math.abs(dy):Math.abs(dx);
 return perp>=along*PEN_AXIS_RATIO?ci:-1}
function penStrokeEnd(st){ // on lift: a short slide from a cell centre to the first border midpoint may end before the axis locks — settle the axis from the whole stroke and replay
 if(st.dir||st.trail.length<2)return;
 const [x,y]=st.trail[st.trail.length-1],dx=x-st.sx,dy=y-st.sy;
 if(Math.hypot(dx,dy)<Math.max(PEN_TURN_MIN_PX,PEN_TURN_CELLS*st.cw))return;
 let dir=null;
 if(Math.abs(dx)>=Math.abs(dy)*PEN_AXIS_RATIO)dir='h';else if(Math.abs(dy)>=Math.abs(dx)*PEN_AXIS_RATIO)dir='v';
 if(!dir)return;
 st.dir=dir;let qx=st.sx,qy=st.sy;
 for(const [tx,ty] of st.trail.slice(1)){for(const k of penSegHits(st,qx,qy,tx,ty,dir))penApplySlideEdge(st,k);qx=tx;qy=ty}}
function penApplySlideEdge(st,key){
 if(!key||(P.borders||[]).includes(key))return;
 P.pen=normPen(P.pen);
 if(!st.action){st.action=(P.pen[st.tool].includes(key)||(st.tool==='d'&&P.pen.g.includes(key)))?'erase':'draw'} // v112: pressing on a solid line with the dotted tool never starts a dotted draw
 if(st.seen.has(key))return;
 st.seen.add(key);
 if(applyPenEdge(key,st.tool,st.action))renderPen()}
function penStrokeMove(st,x,y){
 const px=st.lx,py=st.ly;
 st.trail.push([x,y]);/* keep every point so the replay from the press point stays exact */
 const was=st.dir;st.dir=penUpdateAxis(st,x,y);
 let corner=-1;
 if(was&&st.dir===was){corner=penTurnCorner(st,x,y);if(corner>=0)st.dir=was==='h'?'v':'h'} // v109: a turn is recognised from the corner point, sooner than the lookback threshold
 if(st.dir){
  if(!was){ // axis just locked: replay from the press point so earlier aligned midpoints (which set draw vs erase) are included
   let qx=st.sx,qy=st.sy;
   for(const [tx,ty] of st.trail.slice(1)){for(const k of penSegHits(st,qx,qy,tx,ty,st.dir))penApplySlideEdge(st,k);qx=tx;qy=ty}
  }else if(was!==st.dir){ // v109: genuine turn — re-sweep back to the trail anchor with the new axis, so a midpoint passed just before the axis switched is not missed
   let a=corner;
   if(a<0){const thr=Math.max(PEN_AXIS_MIN_PX,PEN_AXIS_CELLS*st.cw);a=0;
   for(let k=st.trail.length-2;k>=0;k--){a=k;if(Math.hypot(x-st.trail[k][0],y-st.trail[k][1])>=thr)break}}
   for(let k=a;k<st.trail.length-1;k++){const [x0,y0]=st.trail[k],[x1,y1]=st.trail[k+1];for(const key of penSegHits(st,x0,y0,x1,y1,st.dir))penApplySlideEdge(st,key)}
  }else for(const k of penSegHits(st,px,py,x,y,st.dir))penApplySlideEdge(st,k)}
 if(was&&st.dir&&was!==st.dir){st.leg=corner>=0?corner:Math.max(0,st.trail.length-2);st.legSign=0} // new leg starts at the corner
 st.lx=x;st.ly=y}
// v111: a quick tap in a cell centre on a loop puzzle clears that cell's loop lines,
// or, if the cell is empty, connects it to every orthogonally adjacent open end (degree 1).
const LOOP_TAP_MS=350,LOOP_TAP_PX=10;
function loopCentreTap(c){
 const pn=normPen(P.pen);
 const degree=i=>pn.g.filter(k=>{const cs=edgeCellsFromKey(k);return cs&&(cs[0]===i||cs[1]===i)});
 const own=degree(c);
 if(own.length){P.pen={b:pn.b,x:pn.x,g:pn.g.filter(k=>!own.includes(k)),d:pn.d};return} // v112: keep dotted lines
 const r=ROW(c),col=COL(c),ns=[];
 if(r>0)ns.push([c-9,'h-'+(r-1)+'-'+col]);
 if(r<8)ns.push([c+9,'h-'+r+'-'+col]);
 if(col>0)ns.push([c-1,'v-'+r+'-'+(col-1)]);
 if(col<8)ns.push([c+1,'v-'+r+'-'+col]);
 for(const [n,k] of ns)if(degree(n).length===1)applyPenEdge(k,'g','draw');
}
// v112: dotted-loop cell-centre tap. If the cell has dotted lines entering it, remove those (solid lines stay);
// otherwise connect it with dotted lines to every orthogonally adjacent open end (combined solid+dotted degree 1).
function dotCentreTap(c){
 const pn=normPen(P.pen),touch=(arr,i)=>arr.filter(k=>{const cs=edgeCellsFromKey(k);return cs&&(cs[0]===i||cs[1]===i)});
 const own=touch(pn.d,c);
 if(own.length){P.pen={b:pn.b,x:pn.x,g:pn.g,d:pn.d.filter(k=>!own.includes(k))};return}
 const deg=i=>touch(pn.g,i).length+touch(pn.d,i).length;
 const r=ROW(c),col=COL(c),ns=[];
 if(r>0)ns.push([c-9,'h-'+(r-1)+'-'+col]);
 if(r<8)ns.push([c+9,'h-'+r+'-'+col]);
 if(col>0)ns.push([c-1,'v-'+r+'-'+(col-1)]);
 if(col<8)ns.push([c+1,'v-'+r+'-'+col]);
 for(const [n,k] of ns)if(deg(n)===1)applyPenEdge(k,'d','draw');
}
function trackLoopTap(st,x,y){if(st.centreTap&&Math.hypot(x-st.sx,y-st.sy)>=LOOP_TAP_PX)st.centreTap.moved=true}
grid.addEventListener('pointerdown',e=>{if(editing&&etab==='kropki'){e.preventDefault();const ed=edgeAt(e.clientX,e.clientY);if(ed)cycleDot(ed[0],ed[1]);return}
 if(!editing&&mode==='p'){e.preventDefault();penStroke={id:e.pointerId,before:snap(),action:null,seen:new Set(),tool:PEN_TOOLS.includes(penTool)?penTool:'b',sx:e.clientX,sy:e.clientY,lx:e.clientX,ly:e.clientY,trail:[[e.clientX,e.clientY]],dir:null,leg:0,legSign:0,cw:penGridPt(e.clientX,e.clientY)[2]}; // v109: a press on a border midpoint toggles that edge immediately
   {const k0=penMidHit(e.clientX,e.clientY);if(k0)penApplySlideEdge(penStroke,k0);else if(isLoopTool(penStroke.tool)&&isLoopPuzzle(P)&&e.isPrimary!==false&&(e.pointerType!=='mouse'||e.button===0))penStroke.centreTap={c:cellAt(e.clientX,e.clientY),t:Date.now(),moved:false,p:P}}
  try{grid.setPointerCapture(e.pointerId)}catch(_){}
  return}
 const i=cellAt(e.clientX,e.clientY);if(i<0)return;e.preventDefault();
 if(editing&&etab==='parity'){sel=new Set([i]);cycleParity(i);render();return}
 if(editing&&etab==='quad'){const tl=Math.min(Math.floor(i/9),7)*9+Math.min(i%9,7);sel=new Set([tl,tl+1,tl+9,tl+10]);editLine=quadAt(P,tl);$('#qDigits').value=editLine>=0?P.quads[editLine].ds.join(''):'';render();return}
 if(editing&&(etab==='thermo'||etab==='arrow'||etab==='whisper'||etab==='between'||etab==='renban'||etab==='rsl'||etab==='zipper'||etab==='palindrome'||etab==='entropic')){gp={id:e.pointerId,start:i,last:i,moved:false,thermo:true,fresh:!sel.size,added:false};try{grid.setPointerCapture(e.pointerId)}catch(_){}
  if(!sel.size){editLine=-1;sel=new Set([i])}else if(!sel.has(i)){sel.add(i);gp.added=true}
  renderSel();renderControls();return}
 if(i!==dtCycle.cell)dtCycle.cell=-1; // pressing another cell restarts the double-tap cycle
 const add=multi||e.shiftKey||e.metaKey||e.ctrlKey;const now=Date.now();
 const rep=!editing&&tapSeq.cell===i&&now-tapSeq.t<TAP_MS;
 // Tap an already-selected single cell (not Multi, not editing):
 //  • if it has a digit and number-highlight is off → turn highlight on, stay selected
 //  • otherwise deselect and clear highlight (grid back to normal)
 // A second tap within TAP_MS of the previous one is still a double-tap (cage/box).
 const already=!editing&&!add&&sel.size===1&&sel.has(i);
 if(!rep)tapSeq={cell:i,t:now,n:0,base:new Set(sel)};
 // v100 CR: outside Multi mode a press does not change the selection until release, so press-and-hold can turn Multi on while keeping a group selected.
 const defer=!editing&&!add&&mode!=='p';
 gp={id:e.pointerId,start:i,last:i,moved:false,wasOnly:sel.size===1&&sel.has(i),wasSel:sel.has(i),add,rep,already,postPlace:already&&postPlaceCell===i,sx:e.clientX,sy:e.clientY,lpTimer:0,longPressed:false,defer,preSel:new Set(sel),preNum:numSel,preCol:colHl};
 if(!editing&&mode!=='p'){const curGp=gp;curGp.lpTimer=setTimeout(()=>{if(gp!==curGp||curGp.moved)return;curGp.lpTimer=0;curGp.longPressed=true;tapSeq.cell=-1;dtCycle.cell=-1;const wasMulti=multi;setMulti(!multi);
   if(curGp.defer&&!wasMulti){sel=new Set(curGp.preSel);sel.add(curGp.start)} // v100: Multi ON keeps every previously selected cell (plus the pressed cell)
   else if(wasMulti)sel=new Set([curGp.start]); // v104 CR: leaving Multi by press-and-hold keeps only the held cell
   else sel.add(curGp.start);
   renderSel()},LP_MS)}
 try{grid.setPointerCapture(e.pointerId)}catch(_){}
 if(rep)return; // upgrade happens on pointerup
 if(defer)return; // v100: applied on release (or turned into a drag-select on pointermove)
 if(already){const v=bigAt(i);if(postPlaceCell===i){postPlaceCell=-1;sel.clear();numSel=0;renderSel();return}if(v&&numSel!==v){numSel=v;renderSel();return}sel.clear();numSel=0;renderSel();return}
 postPlaceCell=-1;if(!add){sel=new Set();colHl=0}sel.add(i);
 if(!editing&&!add)numSel=bigAt(i)||0; // selecting a cell that already has a digit (or big letter, v89) turns highlight on
 renderSel()});
// Thermo drawing only takes a cell when the finger is near its centre, so a diagonal drag doesn't clip the corner cells.
function nearCentre(x,y){const r=grid.getBoundingClientRect(),fx=(x-r.left)/r.width*9,fy=(y-r.top)/r.height*9;return Math.hypot(fx-Math.floor(fx)-.5,fy-Math.floor(fy)-.5)<.36}
grid.addEventListener('pointermove',e=>{
 if(penStroke&&e.pointerId===penStroke.id){trackLoopTap(penStroke,e.clientX,e.clientY);penStrokeMove(penStroke,e.clientX,e.clientY);return}
 if(!gp||e.pointerId!==gp.id)return;
 if(gp.lpTimer&&Math.hypot(e.clientX-gp.sx,e.clientY-gp.sy)>=LP_PX){clearTimeout(gp.lpTimer);gp.lpTimer=0}
 const i=cellAt(e.clientX,e.clientY);
 if(gp.thermo){if(i<0||i===gp.last||!nearCentre(e.clientX,e.clientY))return;gp.last=i;gp.moved=true;if(!sel.has(i)){sel.add(i);renderSel()}return}if(i<0||i===gp.last)return;gp.last=i;if(i!==gp.start){gp.moved=true;if(gp.lpTimer){clearTimeout(gp.lpTimer);gp.lpTimer=0}tapSeq.cell=-1;dtCycle.cell=-1;
   if(gp.defer&&!gp.deferredDrag&&!gp.longPressed){gp.deferredDrag=true; // v105: after a press-and-hold switched Multi, dragging on keeps the held selection instead of starting a fresh drag-select
    const st=gp.start; // v100: dragging out of the pressed cell starts a normal drag-select
    if(gp.already){const v=bigAt(st);if(gp.postPlace){postPlaceCell=-1;sel.clear();numSel=0}else if(v&&gp.preNum!==v){numSel=v}else{sel.clear();numSel=0}}
    else{postPlaceCell=-1;if(!gp.add){sel=new Set();colHl=0}sel.add(st);if(!editing&&!gp.add)numSel=bigAt(st)||0}}}
  if(!sel.has(i)){sel.add(i);renderSel()}});
function endGP(e){
 if(penStroke&&(!e||e.pointerId==null||e.pointerId===penStroke.id)){const st=penStroke;penStroke=null;
  // v109: the edge was already toggled on press (or while sliding); lifting never toggles again
  penStrokeEnd(st);
  if(st.centreTap&&e&&e.type==='pointerup'){const q=st.centreTap;trackLoopTap(st,e.clientX,e.clientY);
   if(q.c>=0&&!q.moved&&!st.dir&&!st.seen.size&&Date.now()-q.t<=LOOP_TAP_MS&&q.p===P&&!editing&&mode==='p'&&isLoopTool(penTool)&&isLoopPuzzle(P)){if(penTool==='d')dotCentreTap(q.c);else loopCentreTap(q.c)}}
  const after=snap();if(after!==st.before){undoS.push(st.before);if(undoS.length>500)undoS.shift();redoS=[];save()}render();return}
 if(!gp||(e&&e.pointerId!=null&&e.pointerId!==gp.id))return;const g=gp;gp=null;
 if(g.lpTimer){clearTimeout(g.lpTimer);g.lpTimer=0}
 if(g.longPressed){renderSel();return}
 if(g.defer&&!g.thermo&&!g.rep&&!g.moved){const i=g.start; // v100: quick tap — apply the selection the press used to apply immediately
  if(g.already){const v=bigAt(i);if(g.postPlace){postPlaceCell=-1;sel.clear();numSel=0}else if(v&&numSel!==v){numSel=v}else{sel.clear();numSel=0}}
  else{postPlaceCell=-1;if(!g.add){sel=new Set();colHl=0}sel.add(i);if(!editing&&!g.add)numSel=bigAt(i)||0}}
 if(g.thermo){const i=g.start;
  if(!g.moved){
   const OF=etab==='arrow'?arrowsOf:etab==='whisper'?whispersOf:etab==='between'?betweensOf:etab==='renban'?renbansOf:etab==='rsl'?rslsOf:etab==='zipper'?zippersOf:etab==='palindrome'?palindromesOf:etab==='entropic'?entropicsOf:thermosOf,LST=etab==='arrow'?P.arrows:etab==='whisper'?P.whispers:etab==='between'?P.betweens:etab==='renban'?P.renbans:etab==='rsl'?P.rsls:etab==='zipper'?P.zippers:etab==='palindrome'?P.palindromes:etab==='entropic'?P.entropics:P.thermos;
   if(g.fresh&&OF[i].length){const k=OF[i][0];editLine=k;sel=new Set(LST[k].cells);if(etab==='arrow')arrowB=LST[k].b||1}
   else if(!g.added&&!g.fresh&&[...sel].pop()===i){sel.delete(i);if(!sel.size)editLine=-1}}
  renderThermos();renderWhispers();renderBetweens();renderRenbans();renderRsl();renderZippers();renderPalindromes();renderLockouts();renderEntropics();renderNabners();renderArrows();renderSel();renderControls();return}
 if(g.moved){if(editing&&editCage>=0){editCage=-1;sumBuf='';renderLines();renderControls()}renderSel();return}
 if(g.rep){tapSeq.n++;tapSeq.t=Date.now();const i=g.start,ks=cagesOf[i];let grp;
  const full=(mode==='k'&&tapSeq.n===1)?fullColour(i):0
  if(full){grp=cellsOfFullColour(full);colHl=full}
  else{colHl=0;const L=tapGroups(i); // v93: a big letter's first group is every cell with that letter
   // Non-multi: the cycle position survives the pause between separate double-taps on the same cell
   // (the first tap of each new double-tap resets the selection to that one cell, so it can't be read from sel).
   if(!multi&&L.length){if(tapSeq.n===1)tapSeq.i0=(dtCycle.cell===i&&dtCycle.len===L.length)?(dtCycle.idx+1)%L.length:0;
    const ix=((tapSeq.i0||0)+tapSeq.n-1)%L.length;dtCycle={cell:i,idx:ix,len:L.length};grp=L[ix]}
   else grp=L[Math.min(tapSeq.n-1,Math.max(0,L.length-1))]}
  // Use tapSeq.base (selection before the first tap): the first tap of a double-tap may already have toggled/deselected the cell.
  if(multi&&tapSeq.n===1&&tapSeq.base.has(i)){sel=new Set(tapSeq.base);for(const j of grp||[i])sel.delete(j)}
  else sel=new Set([...(multi?tapSeq.base:[]),...(grp||[i])]); // v99: no group (e.g. Chaos Construction cell with no enclosed region or line) → keep the cell
  renderSel();return}
 tapSeq.t=Date.now();
 if(g.already){renderSel();return}
 if(editing&&etab==='cage'&&!g.add){const ks=cagesOf[g.start];if(ks.length){const k=ks[0];editCage=k;sel=new Set(P.cages[k].cells);sumBuf=P.cages[k].sum==null?'':String(P.cages[k].sum);renderLines();renderSel();renderControls();return}}
 if(g.add){if(g.wasSel)sel.delete(g.start)}else if(g.wasOnly)sel.clear();
 if(editing&&editCage>=0){editCage=-1;sumBuf='';renderLines();renderControls()}
 renderSel()}
['pointerup','pointercancel','lostpointercapture'].forEach(t=>grid.addEventListener(t,endGP));
// iOS: block pinch/double-tap zoom everywhere (Safari ignores user-scalable=no)
grid.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener('dblclick',e=>e.preventDefault(),{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
let lastTE=0;document.addEventListener('touchend',e=>{const now=Date.now();
 if(now-lastTE<400&&!e.target.closest('textarea,input')){e.preventDefault();const b=e.target.closest('button,.combo,.arow,#infoTxt');if(b&&!b.disabled&&!b.dataset.lp){const inner=e.target.closest('.cpm');(inner||b).click()}}
 lastTE=now},{passive:false});

// ---------- Multi-select + select-by-colour ----------
function setMulti(on){postPlaceCell=-1;multi=!!on;const b=$('#bMulti');if(b){b.classList.toggle('on',multi);b.setAttribute('aria-pressed',multi?'true':'false')}const sv=$('#selsvg');if(sv)sv.classList.toggle('multi',multi&&!editing)}
$('#bMulti').onclick=()=>setMulti(!multi);
// v79: editor Info tab — author byline and optional rules wording (saved as you type; not part of undo).
$('#eAuthor').addEventListener('input',()=>{P.author=$('#eAuthor').value.trim();save()});
$('#eRules').addEventListener('input',()=>{P.rules=$('#eRules').value.replace(/\s*\n\s*/g,' ').trim();save()});
// Tap the status line to drop the cell selection (number highlight stays). A quick second tap on a cell is a double-tap (cage/box), so this is the reliable way to get to 'no cell selected' without waiting for the double-tap window.
$('#infoTxt').addEventListener('click',()=>{if(editing||!sel.size)return;sel.clear();renderSel()});
const CNAMES=['red','orange','yellow','green','teal','blue','purple','pink','grey'];
function cellsOfLetter(ch){const h=[];if(!ch)return h;for(let i=0;i<81;i++)if((P.bl||[])[i]===ch)h.push(i);return h}

// ---------- Controls ----------
let lastMTap=0,lastMAlready=false;
function mergeCornersToCentre(){const t=[...sel].filter(i=>!valAt(i)&&!(P.bl||[])[i]&&P.cn[i]);if(!t.length)return;
 act(()=>{for(const i of t){P.mn[i]=normMarks((P.mn[i]||'')+P.cn[i]);P.cn[i]=''}})}
$$('.modes button[data-m]').forEach(b=>b.onclick=()=>{
 if(b.dataset.m==='m'){const now=Date.now(),already=mode==='m';
  if(already&&lastMAlready&&now-lastMTap<TAP_MS&&sel.size&&!editing){mergeCornersToCentre();lastMTap=now;lastMAlready=true;return}
  mode='m';renderControls();renderSel();lastMTap=now;lastMAlready=already;return}
 lastMAlready=false;const m=b.dataset.m;
 // v99 CR1: tapping the active Colour or Pen button toggles it off, back to Digit
 if((m==='k'||m==='p')&&mode===m)mode='v';
 else{if(m==='k'||m==='p')setAbc(false);mode=m} // v99 CR2: Colour/Pen from ABC turns ABC off
 postPlaceCell=-1;if(mode==='p'){sel.clear();colHl=0}renderControls();renderSel()});
if($('#bPenBorder'))$('#bPenBorder').onclick=()=>{penTool='b';renderControls()};
if($('#bPenCross'))$('#bPenCross').onclick=()=>{penTool='x';renderControls()};
if($('#bPenLink'))$('#bPenLink').onclick=()=>{penTool='g';renderControls()};
if($('#bPenDot'))$('#bPenDot').onclick=()=>{penTool='d';renderControls()};
if($('#bPenClear'))$('#bPenClear').onclick=()=>{const pn=normPen(P.pen);if(!(pn.b.length||pn.x.length||pn.g.length||pn.d.length))return;act(()=>{P.pen={b:[],x:[],g:[],d:[]}})};
// v88 ABC toggle: flips 1–9 ⇄ A–I. From Colour mode it goes back to the last entry mode with A–I on.
function tapAbc(){if(mode==='p'){mode='v';setAbc(true)}else if(mode==='k'){mode=lastEntry||'v';setAbc(true)}else setAbc(!abc); // v99: ABC toggles off when on; from Pen it goes straight to Digit with A–I
 lastMAlready=false;renderControls();renderSel()}
if($('#bAbc'))$('#bAbc').onclick=tapAbc;
padBtns.forEach(b=>b.onclick=e=>{
 if(mode==='k'){pressColour(+b.dataset.d,!e.target.closest('.cpm.minus'),b);return}
 pressDigit(+b.dataset.d,b)});
$('#bErase').onclick=erase;$('#bTest').onclick=runTest;$('#bUndo').onclick=$('#eUndo').onclick=undo;$('#bRedo').onclick=$('#eRedo').onclick=redo;
if($('#bEdit'))$('#bEdit').onclick=()=>setEditing(!editing);$('#bDone').onclick=()=>setEditing(false);
function setEditing(on){postPlaceCell=-1;editing=on;lastDotEdge=null;editCage=-1;editLine=-1;sumBuf='';if(on)sel.clear();render()}
$('#bKNeg').onclick=()=>act(()=>{P.kropkiNeg=!P.kropkiNeg;P.solved=false});
if($('#bAK'))$('#bAK').onclick=()=>act(()=>{P.antiknight=!P.antiknight;P.solved=false});
// v77: the Diagonal button cycles off → ↘ r1c1–r9c9 → ↗ r9c1–r1c9 → both → off.
const DIAG_TXT={'':'Diagonal: off',down:'Diagonal: ↘',up:'Diagonal: ↗',both:'Diagonals: both'};
if($('#bDiag'))$('#bDiag').onclick=()=>act(()=>{P.diagonal={'':'down',down:'up',up:'both',both:''}[P.diagonal||''];P.solved=false});
$('#bXVNeg').onclick=()=>act(()=>{const on=!(P.xvNegX&&P.xvNegV);P.xvNegX=on;P.xvNegV=on;P.solved=false});
$$('.tabs button').forEach(b=>b.onclick=()=>{etab=b.dataset.t;lastDotEdge=null;editCage=-1;editLine=-1;sumBuf='';sel.clear();render()});
$('#bThCreate').onclick=()=>{const cs=[...sel],why=thermoProblem(cs);if(why){nudge($('#bThCreate'));toast(cs.length<2?'Drag from the bulb to the tip first':why);return}
 const k=editLine;act(()=>{if(k>=0)P.thermos[k].cells=cs;else P.thermos.push(thSlowDraft?{cells:cs,slow:true}:{cells:cs})});sel.clear();editLine=-1;render()};
$('#bThSlow').onclick=()=>{if(editLine>=0&&P.thermos[editLine]){const k=editLine;act(()=>{const t=P.thermos[k];if(t.slow)delete t.slow;else t.slow=true;P.solved=false});toast(P.thermos[k].slow?'Slow thermo: digits never decrease':'Normal thermo: strictly increasing');render()}else{thSlowDraft=!thSlowDraft;renderControls()}};
$('#bThDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.thermos.splice(k,1));editLine=-1;sel.clear();render()};
$('#bThClear').onclick=()=>{sel.clear();editLine=-1;render()};
$('#bArCreate').onclick=()=>{const cs=[...sel],why=arrowProblem(cs,arrowB);if(why){nudge($('#bArCreate'));toast(cs.length<=arrowB?'Tap the circle, then the shaft cells':why);return}
 const k=editLine,b=arrowB;act(()=>{if(k>=0){const old=P.arrows[k],same=old.b===b&&old.cells.slice(0,b).every((c,i)=>c===cs[i]);P.arrows[k]={cells:cs,b,forks:same?(old.forks||[]):[],elim:old.elim||[]} }else P.arrows.push({cells:cs,b,forks:[],elim:[]});P.solved=false});sel.clear();editLine=-1;render()};
$('#bArFork').onclick=()=>{if(editLine<0){nudge($('#bArFork'));toast('Select an arrow first, then tap the new shaft');return}
 const a=P.arrows[editLine],b=a.b||1,circ=a.cells.slice(0,b);let sh=[...sel].filter(i=>!circ.includes(i));
 if(!sh.length){nudge($('#bArFork'));toast('Tap the new shaft cells (the circle is already set)');return}
 const why=arrowProblem({cells:[...circ,...sh],b,forks:a.forks||[]});if(why){nudge($('#bArFork'));toast(why);return}
 act(()=>{a.forks=a.forks||[];a.forks.push(sh);P.solved=false});sel.clear();render()};
$('#bWhCreate').onclick=()=>{const cs=[...sel],why=whisperProblem(cs);if(why){nudge($('#bWhCreate'));toast(cs.length<2?'Drag along the line first':why);return}
 const k=editLine;act(()=>{if(k>=0)P.whispers[k].cells=cs;else P.whispers.push({cells:cs});P.solved=false});sel.clear();editLine=-1;render()};
$('#bWhDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.whispers.splice(k,1));editLine=-1;sel.clear();render()};
$('#bRbCreate').onclick=()=>{const cs=[...sel],why=renbanProblem(cs);if(why){nudge($('#bRbCreate'));toast(cs.length<2?'Drag along the line first':why);return}
 const k=editLine;act(()=>{if(k>=0){P.renbans[k].cells=cs;P.renbans[k].elim=[]}else P.renbans.push(rbOooDraft?{cells:cs,elim:[],ooo:true}:{cells:cs,elim:[]});P.solved=false});rbOooDraft=false;sel.clear();editLine=-1;render()};
$('#bRbDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.renbans.splice(k,1));editLine=-1;sel.clear();render()};
$('#bRbClear').onclick=()=>{sel.clear();editLine=-1;render()};
$('#bRslCreate').onclick=()=>{const cs=[...sel],why=rslProblem(cs);if(why){nudge($('#bRslCreate'));toast(cs.length<2?'Drag along the line first':why);return}
 const k=editLine;act(()=>{if(k>=0)P.rsls[k].cells=cs;else P.rsls.push({cells:cs,elim:{},total:null});P.solved=false});sel.clear();editLine=-1;render()};
$('#bRslDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.rsls.splice(k,1));editLine=-1;sel.clear();render()};
$('#bRslClear').onclick=()=>{sel.clear();editLine=-1;render()};
$('#bZpCreate').onclick=()=>{const cs=[...sel],why=zipperProblem(cs);if(why){nudge($('#bZpCreate'));toast(cs.length<2?'Drag along the line first':why);return}
 const k=editLine;act(()=>{if(k>=0)P.zippers[k].cells=cs;else P.zippers.push({cells:cs,elim:{},total:null});P.solved=false});sel.clear();editLine=-1;render()};
$('#bZpDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.zippers.splice(k,1));editLine=-1;sel.clear();render()};
$('#bZpClear').onclick=()=>{sel.clear();editLine=-1;render()};
$('#bPalCreate').onclick=()=>{const cs=[...sel],why=palindromeProblem(cs);if(why){nudge($('#bPalCreate'));toast(cs.length<2?'Drag along the line first':why);return}
 const k=editLine;act(()=>{if(k>=0)P.palindromes[k].cells=cs;else P.palindromes.push({cells:cs});P.solved=false});sel.clear();editLine=-1;render()};
if($('#bPalDel'))$('#bPalDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.palindromes.splice(k,1));editLine=-1;sel.clear();render()};
if($('#bPalClear'))$('#bPalClear').onclick=()=>{sel.clear();editLine=-1;render()};
if($('#bEnCreate'))$('#bEnCreate').onclick=()=>{const cs=[...sel],why=entropicProblem(cs);if(why){nudge($('#bEnCreate'));toast(cs.length<2?'Drag along the line first':why);return}
 const k=editLine;act(()=>{if(k>=0)P.entropics[k].cells=cs;else P.entropics.push({cells:cs});P.solved=false});sel.clear();editLine=-1;render()};
if($('#bEnDel'))$('#bEnDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.entropics.splice(k,1));editLine=-1;sel.clear();render()};
if($('#bEnClear'))$('#bEnClear').onclick=()=>{sel.clear();editLine=-1;render()};
if($('#bQdCreate'))$('#bQdCreate').onclick=()=>{const cs=[...sel].sort((a,b)=>a-b),tl=cs[0],ds=($('#qDigits').value||'').replace(/[^1-9]/g,'').split('').map(Number);
 if(cs.length!==4||tl%9>7||cs.join()!==[tl,tl+1,tl+9,tl+10].join()){nudge($('#bQdCreate'));toast('Tap a cell to pick the four cells first');return}
 if(!ds.length||ds.length>4){nudge($('#bQdCreate'));toast('Type 1–4 digits for the circle');return}
 const k=quadAt(P,tl);act(()=>{if(k>=0)P.quads[k].ds=ds.sort((a,b)=>a-b);else P.quads.push({tl,ds:ds.sort((a,b)=>a-b)});P.solved=false});sel.clear();editLine=-1;$('#qDigits').value='';render()};
if($('#bQdDel'))$('#bQdDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.quads.splice(k,1));editLine=-1;sel.clear();$('#qDigits').value='';render()};
if($('#bQdClear'))$('#bQdClear').onclick=()=>{sel.clear();editLine=-1;$('#qDigits').value='';render()};

$('#bWhClear').onclick=()=>{sel.clear();editLine=-1;render()};
$('#bBtClear').onclick=()=>{sel.clear();editLine=-1;render()};
$('#bBtCreate').onclick=()=>{const cs=[...sel],why=betweenProblem(cs);if(why){nudge($('#bBtCreate'));toast(cs.length<3?'Drag from one circle, along the line, to the other circle':why);return}
 const k=editLine;act(()=>{if(k>=0)P.betweens[k].cells=cs;else P.betweens.push({cells:cs});P.solved=false});sel.clear();editLine=-1;render()};
$('#bBtDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.betweens.splice(k,1));editLine=-1;sel.clear();render()};
// v75: renban out-of-order toggle. Editing an existing renban flips it straight away (undoable);
// with a new line selected it sets the flag the next Create uses.
$('#bRbOoo').onclick=()=>{if(editLine>=0&&P.renbans[editLine]){const k=editLine;act(()=>{const r=P.renbans[k];if(r.ooo)delete r.ooo;else r.ooo=true;P.solved=false});toast(P.renbans[k].ooo?'Out of order: digits can\'t read straight up or down':'Normal renban');render()}else{rbOooDraft=!rbOooDraft;renderControls()}};
$('#bArDel').onclick=()=>{if(editLine<0)return;const k=editLine;act(()=>P.arrows.splice(k,1));editLine=-1;sel.clear();render()};
$('#bArClear').onclick=()=>{sel.clear();editLine=-1;arrowB=1;render()};
$('#bArB').onclick=()=>{arrowB=arrowB%3+1;renderArrows();renderSel();renderControls()};
sumPad.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const s=b.dataset.s;
 if(s==='bk')sumBuf=sumBuf.slice(0,-1);else if(sumBuf.length<2&&!(sumBuf===''&&s==='0'))sumBuf+=s;else nudge(b);renderControls()});
$('#bCreate').onclick=()=>{const n=+sumBuf;if(!sel.size||!n||n>45){nudge($('#bCreate'));toast(!sel.size?'Select cells first':'Enter a sum (1–45)');return}
 const cellsSel=[...sel].sort((a,b)=>a-b);
 act(()=>{if(editCage>=0){const c=P.cages[editCage];c.sum=n;if(c.cells.join()!==cellsSel.join()){c.cells=cellsSel;c.elim=[]}}else P.cages.push({sum:n,cells:cellsSel,elim:[]});P.cages.sort((a,b)=>a.cells[0]-b.cells[0])});
 sel.clear();sumBuf='';editCage=-1;render()};
$('#bDelCage').onclick=()=>{if(editCage<0)return;const k=editCage;act(()=>P.cages.splice(k,1));editCage=-1;sel.clear();sumBuf='';render()};
givPad.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=+b.dataset.g;if(!sel.size){nudge(b);return}
 act(()=>{const all=d&&[...sel].every(i=>P.givens[i]===d);for(const i of sel){P.givens[i]=all?0:d;P.v[i]=0}P.solved=false})});

// ---------- Cage-sum calculator ----------
// Σ panes: one brief line, with deeper explanation behind a "More…" toggle (collapsed every time a pane opens).
function mechHTML(brief,more){return `<p class="mech">${brief}${more?' <button type="button" class="moreb" aria-expanded="false">More…</button>':''}</p>${more?`<div class="mechmore hidden">${more}</div>`:''}`}
$('#mbox').addEventListener('click',e=>{const b=e.target.closest('.moreb');if(!b)return;const m=$('#mbox').querySelector('.mechmore');if(!m)return;
 const open=m.classList.toggle('hidden')===false;b.textContent=open?'Less':'More…';b.setAttribute('aria-expanded',open?'true':'false')});
// v102: Σ never crosses anything out automatically (arrows included); the panes are a scratch pad and the player crosses out.
function combos(n,sum){const out=[];(function rec(start,left,acc,s){if(left===0){if(s===sum)out.push(acc.join(''));return}for(let d=start;d<=9;d++){if(s+d>sum)break;rec(d+1,left-1,[...acc,d],s+d)}})(1,n,[],0);return out}
// spec: {cells, sum (null = unknown), editable, elim(), toggle(x), setSum(n), allow?(combo)}
function openCalc(spec){
 const n=spec.cells.length;
 const ok=()=>true; // sum sets are never crossed out automatically; the player crosses them out
 const step=!!spec.step&&spec.editable;
 const title=step?`<h2 class="ch rsltot"><span class="rslttl">SUM</span><div class="rslstep"><div class="rslrow"><button type="button" class="step hidden" id="cSumDn" aria-label="Lower total">◀</button><input id="cSum" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${spec.sum||''}" placeholder="?"><button type="button" class="step hidden" id="cSumUp" aria-label="Higher total">▶</button></div></div></h2>`:`<h2 class="ch">SUM: ${spec.editable?`<input id="cSum" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${spec.sum||''}" placeholder="?">`:spec.sum}</h2>`;
 $('#mbox').innerHTML=`${title}${mechHTML(spec.blurb||'',spec.more||'')}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Tap a combination to cross it out; tap again to restore.</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 const syncStep=()=>{if(!step)return;const on=spec.sum!=null;const dn=$('#cSumDn'),up=$('#cSumUp');if(dn)dn.classList.toggle('hidden',!on);if(up)up.classList.toggle('hidden',!on)};
 const draw=()=>{const sum=spec.sum,list=sum?combos(n,sum):[],el=spec.elim(),inp=$('#cSum');
  if(inp&&inp.value!==(sum==null?'':String(sum)))inp.value=sum==null?'':String(sum);
  const live=list.filter(x=>!el.includes(x)&&ok(x)).length;
  $('#cMeta').textContent=`${n} cell${n>1?'s':''}`+(n>=1&&n<=9?` · ${minSum(n)}–${maxSum(n)}`:'')+(sum?` · ${list.length} combination${list.length===1?'':'s'}${list.length?` · ${live} still possible`:''}`:'');
  const cols=list.length<=5||n>=7?1:list.length<=10||n>=6?2:3;
  $('#cList').className='clist c'+cols;
  $('#cList').innerHTML=!sum?'<p class="muted">Enter the sum to see combinations.</p>':list.length?list.map(x=>`<button class="combo${el.includes(x)?' off':''}${ok(x)?'':' imp'}" data-x="${x}">${[...x].map(d=>`<span>${d}</span>`).join('')}</button>`).join(''):'<p class="err">No combination of different digits makes this sum.</p>';
  syncStep()};
 const change=fn=>{const before=snap();fn();undoS.push(before);redoS=[];save();draw();renderSel();renderControls()};
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 const inp=$('#cSum');if(inp)inp.addEventListener('input',()=>{const v=parseInt(inp.value);const nv=v>=1&&v<=45?v:null;if(nv===spec.sum)return;change(()=>spec.setSum(nv))});
 if(step){$('#cSumDn').onclick=()=>{if(spec.sum==null||spec.sum<=1)return;change(()=>spec.setSum(spec.sum-1))};$('#cSumUp').onclick=()=>{if(spec.sum==null||spec.sum>=45)return;change(()=>spec.setSum(spec.sum+1))}}
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b)return;change(()=>spec.toggle(b.dataset.x))}}
function openCalculator(k){const c=P.cages[k];if(!c)return;
 if(typedNoSumCage(c)){const L=setOfSel(c.cells);if(L)openLineCalc(L);return}
 openCalc({cells:c.cells,sum:c.sum,editable:false,elim:()=>c.elim,toggle:x=>{c.elim.includes(x)?c.elim.splice(c.elim.indexOf(x),1):c.elim.push(x)},blurb:'Digits in a cage <b>don\'t repeat</b> and sum to the total.',more:'Every set of different digits that makes the total is listed. Tap a set to cross it out (tap again to restore); crossings are saved with the puzzle. Nothing is crossed out for you.'})}
function openGroupCalc(G){const spec={cells:G.cells,sum:G.sum,editable:!G.derived,
 blurb:G.derived?'The box\'s leftover cells make 45 minus the cages inside it.':'The box\'s leftover cells. Type their sum above.',
 more:G.derived?'Every row, column and box sums to <b>45</b>. These cells are what is left of the box after the cages that stay inside it, so their sum is 45 minus those cage totals.':'A cage crosses this box, so the sum of these leftover cells can\'t be worked out for you. Type it above to list the combinations; tap one to cross it out.',
 elim:()=>{const g=P.groups[G.key];return g&&g.cells===G.ck&&g.dsum===G.dsum?g.elim:[]},
 toggle:x=>{const g=ensureGroup(P,G);g.elim.includes(x)?g.elim.splice(g.elim.indexOf(x),1):g.elim.push(x)},
 setSum:nv=>{const g=ensureGroup(P,G);sumMemSwitch(g,nv);spec.sum=nv}};openCalc(spec)}
function openLineCalc(L){const spec={cells:L.cells,sum:L.sum,editable:!L.derived,step:!L.derived,
 blurb:L.derived?'A whole row, column or box sums to <b>45</b>.':'Type a sum for these cells to list the combinations.',
 more:L.derived?'':(L.cage?'These cells are part of a cage. The sum you type is used as the Total only when you select this exact set again.':'The sum you type is used as the Total only when you select this exact set again.'),
 elim:()=>{const g=P.lineSums&&P.lineSums[L.ck];return (g&&g.elim)||[]},
 toggle:x=>{const g=ensureLine(L);g.elim.includes(x)?g.elim.splice(g.elim.indexOf(x),1):g.elim.push(x)},
 setSum:nv=>{const g=ensureLine(L);sumMemSwitch(g,nv);spec.sum=nv}};openCalc(spec)}
// Thermo sheet: each cell's possible range from its position (bulb of n cells: 1..10-n), narrowed by
// digits already placed on the thermo (each step up needs at least +1).
function thermoRanges(t){const cs=t.cells,n=cs.length,lo=[],hi=[];
 if(t.slow){ // v78: non-decreasing; a step is +1 only between cells that see each other (same row, column or box), else +0
  const st=(a,b)=>sees(cs[a],cs[b])?1:0;
  for(let k=0;k<n;k++){lo[k]=1;hi[k]=9;const v=valAt(cs[k]);if(v){lo[k]=v;hi[k]=v}}
  for(let k=1;k<n;k++)for(let j=0;j<k;j++)lo[k]=Math.max(lo[k],lo[j]+st(j,k));
  for(let k=n-2;k>=0;k--)for(let j=k+1;j<n;j++)hi[k]=Math.min(hi[k],hi[j]-st(k,j));
  return cs.map((i,k)=>({i,lo:lo[k],hi:hi[k],v:valAt(i)}))}
 for(let k=0;k<n;k++){lo[k]=k+1;hi[k]=9-(n-1-k);const v=valAt(cs[k]);if(v){lo[k]=Math.max(lo[k],v);hi[k]=Math.min(hi[k],v)}}
 for(let k=1;k<n;k++)lo[k]=Math.max(lo[k],lo[k-1]+1);
 for(let k=n-2;k>=0;k--)hi[k]=Math.min(hi[k],hi[k+1]-1);
 return cs.map((i,k)=>({i,lo:lo[k],hi:hi[k],v:valAt(i)}))}
function openThermoCalc(k){const t=P.thermos[k];if(!t)return;const rs=thermoRanges(t),bad=rs.some(r=>r.lo>r.hi);
 const row=(r,k)=>`<div class="trow${r.lo>r.hi?' tbad':''}"><span class="tpos">${k===0?'Bulb':k===rs.length-1?'Tip':'Cell '+(k+1)}</span><span class="tcell">${RC(r.i)}</span><span class="trng">${r.v?`<b>${r.v}</b> placed`:r.lo>r.hi?'no digit fits':r.lo===r.hi?`must be <b>${r.lo}</b>`:`<b>${r.lo}–${r.hi}</b>`}</span></div>`;
 $('#mbox').innerHTML=`<h2>${t.slow?'SLOW THERMO':'THERMO'}</h2>${mechHTML(t.slow?'Digits <b>never decrease</b> from the bulb to the tip: a digit may repeat on the next cell, as long as the two cells don\'t share a row or column (or a box, outside Chaos Construction).':'Digits <b>strictly increase</b> from the bulb to the tip.','Each cell\'s range comes from the thermo\'s length and the digits already placed on it. Digits that break the order turn red.')}<div class="muted">${rs.length} cells</div><div class="tlist">${rs.map(row).join('')}</div>
 ${bad?'<p class="muted cnote"><b style="color:#b91c1c">Placed digits break the thermo.</b></p>':''}<div class="r"><button class="btn" id="mClose">Close</button></div>`;
 showModal({pinTop:true});$('#mClose').onclick=closeModal}
$('#bCalc').onclick=()=>{const T=calcTarget();if(!T)return;{const pr=thermoRslPair(T);if(pr&&openThermoRslCalc(pr))return}if(T.type==='thermo'){openThermoCalc(T.k);return}if(T.type==='arrow'){openArrowCalc(T.k);return}if(T.type==='whisper'){openWhisperCalc(T.k);return}if(T.type==='between'){openBetweenCalc(T.k);return}if(T.type==='renban'){openRenbanCalc(T.k);return}if(T.type==='palindrome'){openPalindromeCalc(T.k);return}if(T.type==='entropic'){openEntropicCalc(T.k);return}if(T.type==='quad'){openQuadCalc(T.k);return}if(T.type==='rsl'){openRslCalc(T.k);return}if(T.type==='zipper'){openZipperCalc(T.k);return}if(T.type==='kropki'){openKropkiCalc(T.k);return}if(T.type==='xv'){openXvCalc(T.k);return}if(T.type==='odd'||T.type==='even'){openParityCalc(T);return}if(T.type==='cage')openCalculator(T.k);else if(T.type==='group')openGroupCalc(T.G);else openLineCalc(T.L)};
// ARROW sheet: for each circle value, the shaft digit sets that make it. Every cell may hold 1–9 (placed digits and
// row/column peers are NOT used to prune); shaft cells that see each other (row/column/box/cage) must differ, others may
// repeat. The only automatic crossing is a circle value already placed in the circle's own box (see openArrowCalc).
function sees(a,b){return a!==b&&(ROW(a)===ROW(b)||COL(a)===COL(b)||(!(P&&P.chaos)&&BOX(a)===BOX(b))||(!P.cagerepeat&&cagesOf[a].some(k=>cagesOf[b].includes(k)))||diagLines().some(L=>L.includes(a)&&L.includes(b)))}
function arrowOptions(a){const b=a.b||1,shafts=arrowShafts(a),cs=[...a.cells.slice(0,b),...shafts.flat()],n=cs.length;
 const cand=cs.map(()=>[1,2,3,4,5,6,7,8,9]);
 const S=cs.map((i,x)=>cs.map((j,y)=>y<x&&sees(i,j)).map((f,y)=>f?y:-1).filter(y=>y>=0));
 const ends=[];let p=b;for(const sh of shafts){p+=sh.length;ends.push(p)}
 const res=new Map(),asg=Array(n);let nodes=0,capped=false;
 const minFrom=(k,end)=>{let m=0;for(let x=k;x<end;x++)m+=Math.min(...cand[x]);return m};
 const maxFrom=(k,end)=>{let m=0;for(let x=k;x<end;x++)m+=Math.max(...cand[x]);return m};
 const keyOf=()=>ends.map((end,s)=>{const start=s?ends[s-1]:b;return asg.slice(start,end).slice().sort((p,q)=>p-q).join('+')}).join('|');
 (function rec(k,circle,sum,end){if(capped)return;if(++nodes>400000){capped=true;return}
  if(k<b){for(const d of cand[k]){if(S[k].some(y=>asg[y]===d))continue;asg[k]=d;rec(k+1,circle*10+d,0,ends[0])}return}
  if(sum+minFrom(k,end)>circle||sum+maxFrom(k,end)<circle)return;
  for(const d of cand[k]){if(S[k].some(y=>asg[y]===d))continue;asg[k]=d;const nsum=sum+d;
   if(k+1===end){if(nsum!==circle)continue;if(end===n){if(!res.has(circle))res.set(circle,new Set());res.get(circle).add(keyOf())}else rec(k+1,circle,0,ends[ends.indexOf(end)+1])}
   else rec(k+1,circle,nsum,end)}})(0,0,0,ends[0]||n);
 return {res,capped}}
// Crossings are manual and stored per arrow in a.elim: "9" = the whole circle value 9 crossed out,
// "9:1+2+6" = just that shaft set. Keyed by value + digits, so they survive placed digits changing the list.
// v102: nothing is crossed out automatically (previously a circle value placed elsewhere in the circle's 3×3 box was, which is wrong in Chaos Construction).
function openArrowCalc(k){const a=P.arrows[k];if(!a)return;const b=a.b||1,shN=arrowShafts(a).reduce((n,s)=>n+s.length,0),nFork=arrowShafts(a).length,{res,capped}=arrowOptions(a);
 a.elim=a.elim||[];const vals=[...res.keys()].sort((x,y)=>x-y),MAXC=8,open=new Set();
 const parts=s=>s.split('|').map(x=>x.split('+').map(Number));const lists=new Map(vals.map(v=>[v,[...res.get(v)].sort((p,q)=>{const P2=parts(p),Q=parts(q);for(let i=0;i<Math.max(P2.length,Q.length);i++){const A=P2[i]||[],B=Q[i]||[];for(let x=0;x<Math.max(A.length,B.length);x++)if((A[x]||0)!==(B[x]||0))return (A[x]||0)-(B[x]||0)}return 0})]));
 const E=()=>P.arrows[k].elim||(P.arrows[k].elim=[]);
 const comboOff=(v,c)=>E().includes(String(v))||E().includes(v+':'+c);
 const valOff=v=>E().includes(String(v))||lists.get(v).every(c=>E().includes(v+':'+c));
 const row=v=>{const L=lists.get(v),show=open.has(v)?L:L.slice(0,MAXC),off=valOff(v);
  return `<div class="arow${off?' off':''}" data-v="${v}"><button class="av" data-v="${v}">${v}</button><span class="ac">${show.map(x=>`<button class="acb${comboOff(v,x)?' off':''}" data-v="${v}" data-c="${x}">${x}</button>`).join('')}${L.length>show.length?`<button class="more" data-more="${v}">+${L.length-show.length} more</button>`:''}</span></div>`};
 const draw=()=>{const live=vals.filter(v=>!valOff(v));$('#aList').innerHTML=vals.length?vals.map(row).join(''):'<div class="trow tbad">No circle value is possible.</div>';
  $('#aMeta').textContent=`${b>1?`${b}-cell circle (${b}-digit number)`:'Circle'} ${a.cells.slice(0,b).map(RC).join(' ')} · ${nFork>1?`${nFork} shafts, `:''}shaft ${shN} cell${shN>1?'s':''}`+(vals.length?` · ${live.length} of ${vals.length} values left`:'')};
 const change=fn=>{const before=snap();fn(P.arrows[k]);if(snap()!==before){undoS.push(before);redoS=[];save()}draw()};
 $('#mbox').innerHTML=`<h2>ARROW</h2>${mechHTML(`The shaft digits <b>add up to the circle</b>${nFork>1?', each shaft on its own':''}.`,`Each row is a circle value followed by the shaft digit sets that make it${nFork>1?' (one set per shaft, shafts separated by |)':''}. Tap a value to cross out its whole row, or one set to cross out just that set; tap again to restore.<br>Nothing is crossed out for you; placed digits never remove options.<br>Shaft digits can repeat unless the cells share a row, column${P.chaos?'':' or box'}, cage${diagLines().length?' or diagonal':''}.${b>1?' A multi-cell circle is read as a number, left to right.':''}`)}<div class="muted" id="aMeta"></div><div class="tlist" id="aList"></div>
 ${capped?'<p class="muted cnote"><b>Too many options to list them all.</b></p>':''}<div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#aList').onclick=e=>{const t=e.target.closest('button,.arow');if(!t)return;
   if(t.dataset.more){open.add(+t.dataset.more);draw();return}
  const v=+t.dataset.v,c=t.dataset.c,V=String(v),pre=V+':';
  if(c)change(a2=>{const el=a2.elim||(a2.elim=[]);
    if(el.includes(V)){a2.elim=el.filter(x=>x!==V&&!x.startsWith(pre));for(const o of lists.get(v))if(o!==c)a2.elim.push(pre+o)} // whole value crossed: restore just this set
    else{const key=pre+c,ix=el.indexOf(key);ix>=0?el.splice(ix,1):el.push(key)}});
  else change(a2=>{const el=a2.elim||[];const was=valOff(v);a2.elim=el.filter(x=>x!==V&&!x.startsWith(pre));if(!was)a2.elim.push(V)})}}
// WHISPER sheet: each cell's possible digits from the line alone (1–4 or 6–9, never 5), narrowed by
// digits already placed on the line and passed along it (each neighbour must be ≥5 away). Read-only.
function whisperOptions(w){const cs=w.cells,n=cs.length;const D=cs.map(i=>{const v=valAt(i);return v?new Set([v]):new Set([1,2,3,4,6,7,8,9])});
 let ch=true,guard=0;
 while(ch&&guard++<60){ch=false;for(let k=0;k<n;k++){for(const j of [k-1,k+1]){if(j<0||j>=n)continue;for(const d of [...D[k]])if(![...D[j]].some(e=>Math.abs(e-d)>=WGAP)){D[k].delete(d);ch=true}}
  for(let j=0;j<n;j++)if(j!==k&&cs[j]===cs[k])for(const d of [...D[k]])if(!D[j].has(d)){D[k].delete(d);ch=true}}}
 return cs.map((i,k)=>({i,d:[...D[k]].sort((a,b)=>a-b),v:valAt(i)}))}
// v75 Σ for a between line: the open range the circles allow, narrowed by placed digits.
function betweenOptions(b){const cs=b.cells,n=cs.length,mid=cs.slice(1,-1);const pv=mid.map(valAt).filter(Boolean);
 const dom=i=>{const v=valAt(i);return v?[v]:[1,2,3,4,5,6,7,8,9].filter(d=>!sudokuBlocks(i,d))};
 const DA=dom(cs[0]),DB=dom(cs[n-1]);const pairs=[];
 for(const a of DA)for(const c of DB){const lo=Math.min(a,c),hi=Math.max(a,c);if(hi-lo<2)continue;if(pv.some(v=>v<=lo||v>=hi))continue;if(cs[0]!==cs[n-1]&&a===c)continue;pairs.push([a,c])}
 const ends=[new Set(),new Set()],inner=mid.map(()=>new Set());
 for(const [a,c] of pairs){ends[0].add(a);ends[1].add(c);const lo=Math.min(a,c),hi=Math.max(a,c);mid.forEach((i,k)=>{const v=valAt(i);if(v)inner[k].add(v);else for(let d=lo+1;d<hi;d++)inner[k].add(d)})}
 const S=x=>[...x].sort((p,q)=>p-q);
 return {pairs,rows:[{i:cs[0],end:1,d:S(ends[0]),v:valAt(cs[0])},...mid.map((i,k)=>({i,d:S(inner[k]),v:valAt(i)})),{i:cs[n-1],end:1,d:S(ends[1]),v:valAt(cs[n-1])}]}}
function sudokuBlocks(i,d){for(let j=0;j<81;j++){if(j===i)continue;if((ROW(j)===ROW(i)||COL(j)===COL(i)||(!(P&&P.chaos)&&BOX(j)===BOX(i)))&&valAt(j)===d)return true}return false}
function openBetweenCalc(k){const b=P.betweens[k];if(!b)return;const o=betweenOptions(b),bad=!o.pairs.length,m=b.cells.length-2;
 const row=(r,j)=>`<div class="trow wrow${r.d.length?'':' tbad'}"><span class="tpos">${r.end?'◯':j}</span><span class="tcell">${RC(r.i)}</span><span class="trng">${r.v?`<b>${r.v}</b> placed`:r.d.length?r.d.join(' '):'no digit fits'}</span></div>`;
 $('#mbox').innerHTML=`<h2>BETWEEN</h2>${mechHTML('Every digit on the line lies <b>strictly between</b> the two <b>circle</b> digits (either circle can be the low one).',`The circles can never be equal, and with ${m} cell${m===1?'':'s'} on the line they differ by at least 2. Digits can repeat on the line where sudoku allows, so cells in one row, column${P.chaos?'':' or box'} need a wider gap. Options here use the line and placed digits in each cell's row, column${P.chaos?'':' and box'}.`)}<div class="muted">2 circles · ${m} between</div><div class="tlist">${o.rows.map(row).join('')}</div>
 ${bad?'<p class="muted cnote"><b style="color:#b91c1c">Placed digits break the between line.</b></p>':''}<div class="r"><button class="btn" id="mClose">Close</button></div>`;
 showModal({pinTop:true});$('#mClose').onclick=closeModal}
function openWhisperCalc(k){const w=P.whispers[k];if(!w)return;const rs=whisperOptions(w),bad=rs.some(r=>!r.d.length);
 const row=(r,k)=>`<div class="trow wrow${r.d.length?'':' tbad'}"><span class="tpos">${k+1}</span><span class="tcell">${RC(r.i)}</span><span class="trng">${r.v?`<b>${r.v}</b> placed`:r.d.length?r.d.join(' '):'no digit fits'}</span></div>`;
 $('#mbox').innerHTML=`<h2>WHISPER</h2>${mechHTML('Neighbouring digits on a whisper <b>differ by at least 5</b>.','Possible digits come from the line alone, narrowed by digits already placed on it. 5 can never go on a whisper; 4 needs a 9 next to it and 6 needs a 1. Digits can repeat on the line if sudoku rules allow.')}<div class="muted">${rs.length} cells</div><div class="tlist">${rs.map(row).join('')}</div>
 ${bad?'<p class="muted cnote"><b style="color:#b91c1c">Placed digits break the whisper.</b></p>':''}<div class="r"><button class="btn" id="mClose">Close</button></div>`;
 showModal({pinTop:true});$('#mClose').onclick=closeModal}
function rslFitsCombo(seg,combo){const placed=seg.map(valAt).filter(Boolean).map(String);if(placed.length>combo.length)return false;const left=[...combo];for(const d of placed){const i=left.indexOf(d);if(i<0)return false;left.splice(i,1)}return true}
// Stepper range for a region-sum line: only segment *sizes*, not placed digits.
// min = the largest segment's 1+2+…+n; max = the smallest segment's n+(n+1)+…+(9).
function rslSizeRange(segs){if(!segs.length)return {lo:0,hi:0,ok:false};
 const lo=Math.max(...segs.map(s=>minSum(s.length))),hi=Math.min(...segs.map(s=>maxSum(s.length)));
 return {lo,hi,ok:lo<=hi&&lo>0}}
function openRslCalc(k0){const LN=rslLineOf(k0);const k=LN&&LN.paths.length>1?LN.rep:k0;const r=P.rsls[k];if(!r)return;r.elim=r.elim&&typeof r.elim==='object'&&!Array.isArray(r.elim)?r.elim:{};for(const sm of Object.keys(r.elim))if(Array.isArray(r.elim[sm]))r.elim[sm]={};const segs=(LN&&LN.paths.length>1)?LN.segs:rslSegments(r.cells),rs=segs.map(rslRange);
 const lo=rs.length?Math.max(...rs.map(x=>x.lo)):0,hi=rs.length?Math.min(...rs.map(x=>x.hi)):0,bad=lo>hi;
  const common=bad?'no common sum works':lo===hi?`common sum is <b>${lo}</b>`:`common sum ${lo}–${hi}`;
 const elimOf=(sm,si)=>{const slot=r.elim[sm]=r.elim[sm]&&!Array.isArray(r.elim[sm])?r.elim[sm]:{};slot[si]=slot[si]||[];return slot[si]};
 const size=rslSizeRange(segs);
 const syncStep=()=>{const rng=$('#cRange'),dn=$('#cSumDn'),up=$('#cSumUp'),t=r.total;
  if(rng)rng.textContent=size.ok?`range ${size.lo}–${size.hi}`:(segs.length?'no possible total':'');
  if(dn)dn.disabled=!size.ok||(t!=null&&t<=size.lo);
  if(up)up.disabled=!size.ok||(t!=null&&t>=size.hi)};
 const draw=()=>{const sum=r.total,inp=$('#cSum');if(inp&&inp.value!==(sum==null?'':String(sum)))inp.value=sum==null?'':String(sum);
  $('#cMeta').innerHTML=`${(LN&&LN.paths.length>1?LN.cells:r.cells).length} cells · ${segs.length} segment${segs.length>1?'s':''} · ${common}`;
  syncStep();
  let html='';
  segs.forEach((seg,i)=>{const n=seg.length,rng=rs[i],list=sum?combos(n,sum):[];
   const placed=seg.map(valAt).filter(Boolean);
   html+=`<div class="rslseg"><b>Seg ${i+1}</b> · ${n} cell${n>1?'s':''} · ${seg.map(RC).join(' ')} · ${rng.full?`sum <b>${rng.sum}</b>`:rng.lo===rng.hi?`must sum to <b>${rng.lo}</b>`:`${rng.lo}–${rng.hi}`}${placed.length?` · placed ${placed.join(',')}`:''}</div>`;
   if(!sum){html+='<p class="muted">Enter the common sum to see combinations.</p>';return}
   if(!list.length){html+=`<p class="rslimp">No ${n}-cell set of different digits makes ${sum} (range ${minSum(n)}–${maxSum(n)}).</p>`;return}
   const el=elimOf(String(sum),i),cols=list.length<=5||n>=7?1:list.length<=10||n>=6?2:3;
   html+=`<div class="clist c${cols}">`+list.map(x=>{const fit=true,off=el.includes(x);return `<button class="combo${off?' off':''}${fit?'':' imp'}" data-seg="${i}" data-x="${x}">${[...x].map(d=>`<span>${d}</span>`).join('')}</button>`}).join('')+'</div>'});
  $('#cList').innerHTML=html};
 const change=fn=>{const before=snap();fn();if(snap()!==before){undoS.push(before);redoS=[];save()}draw()};
 $('#mbox').innerHTML=`<h2 class="ch rsltot"><span class="rslttl">REGION SUM</span><div class="rslstep"><div class="rslrow"><button type="button" class="step" id="cSumDn" aria-label="Lower total">◀</button><input id="cSum" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${r.total||''}" placeholder="?"><button type="button" class="step" id="cSumUp" aria-label="Higher total">▶</button></div><div class="rslrange" id="cRange"></div></div></h2>${mechHTML(P.chaos?'Each region segment of the line has the <b>same sum</b>.':'Each box segment of the line has the <b>same sum</b>.',(P.chaos?'Region borders you have drawn (or that are given) split the line into segments.':'Box borders split the line into segments.')+' Use the arrows to step the common sum, or tap the box to type it. Each segment then lists the sets of different digits that make that sum. Tap a set to cross it out (tap again to restore); crossings are independent per segment and remembered per sum. Nothing is crossed out automatically; a total a segment\'s cell count can\'t make is flagged.')}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Tap a set to cross it out; tap again to restore.${bad?' <b style="color:#b91c1c">Placed digits break the region-sum line.</b>':''}</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#cSum').addEventListener('input',()=>{const v=parseInt($('#cSum').value);const nv=v>=1&&v<=45?v:null;if(nv===r.total)return;change(()=>{r.total=nv})});
 $('#cSumDn').onclick=()=>{if(!size.ok)return;const nv=r.total==null?size.lo:r.total-1;if(nv<size.lo||(r.total!=null&&nv===r.total))return;change(()=>{r.total=nv})};
 $('#cSumUp').onclick=()=>{if(!size.ok)return;const nv=r.total==null?size.hi:r.total+1;if(nv>size.hi||(r.total!=null&&nv===r.total))return;change(()=>{r.total=nv})};
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b||b.classList.contains('imp'))return;const sum=r.total;if(!sum)return;const i=+b.dataset.seg,x=b.dataset.x,el=elimOf(String(sum),i);change(()=>{const ix=el.indexOf(x);ix>=0?el.splice(ix,1):el.push(x)})}}

// v79: THERMO REGION sheet — a line that is both a thermometer and a region-sum line (same cells, e.g. Region Thermo 3).
// Works like the region-sum sheet (shared total + per-segment sets, crossings stored in the same r.elim/r.total), but
// totals and sets come from every digit assignment that keeps the thermo order (slow: never decrease, equal only between
// cells that don't see each other; strict: always increase), placed digits, centre pencil marks and sudoku peers.
const cellKey=cs=>cs.slice().sort((a,b)=>a-b).join(',');
function thermoRslPair(T){if(!T||!P)return null;
 if(T.type==='thermo'){const t=P.thermos[T.k];if(!t)return null;const key=cellKey(t.cells);for(const L of rslLines||[])if(cellKey(L.cells)===key)return {tk:T.k,rk:L.rep};return null}
 if(T.type==='rsl'){const L=rslLineOf(T.k),cs=L?L.cells:(P.rsls[T.k]||{cells:[]}).cells,key=cellKey(cs);const tk=(P.thermos||[]).findIndex(t=>cellKey(t.cells)===key);return tk>=0?{tk,rk:L?L.rep:T.k}:null}
 return null}
function thermoRslSolve(t,segs){const cs=t.cells,n=cs.length,segOf=cs.map(c=>segs.findIndex(s=>s.includes(c)));if(segOf.some(x=>x<0))return null;
 const cand=cs.map(i=>{const v=valAt(i);if(v)return [v];const m=(P.mn[i]||'').replace(/[^1-9]/g,'');const ds=m?[...m].map(Number):[1,2,3,4,5,6,7,8,9];return ds.filter(d=>!sudokuBlocks(i,d))});
 const gap=cs.map((a,x)=>cs.map((b,y)=>(!t.slow||sees(a,b))?1:0));
 const left=segs.map(s=>s.length),sum=segs.map(()=>0),v=Array(n).fill(0),byT=new Map();let T=null,nodes=0,stop=false;
 (function rec(k){if(stop)return;if(++nodes>3e6){stop=true;return}
  if(k===n){if(T==null)return;if(!byT.has(T))byT.set(T,[]);byT.get(T).push(v.slice());return}
  let lb=1;for(let j=0;j<k;j++)lb=Math.max(lb,v[j]+gap[j][k]);
  const si=segOf[k];
  for(const d of cand[k]){if(d<lb)continue;const ns=sum[si]+d,rem=left[si]-1;
   if(T!=null&&(ns>T||(rem>0&&ns+rem*d>T)))continue;
   let setT=false;if(rem===0&&T==null){if(sum.some((x,q)=>q!==si&&x>ns))continue;T=ns;setT=true}else if(rem===0&&ns!==T)continue;
   v[k]=d;sum[si]=ns;left[si]=rem;rec(k+1);v[k]=0;sum[si]-=d;left[si]=rem+1;if(setT)T=null}})(0);
 return stop?null:byT}
function openThermoRslCalc(pr){const t=P.thermos[pr.tk],r=P.rsls[pr.rk];if(!t||!r)return false;const LN=rslLineOf(pr.rk);
 const segs=LN?LN.segs:rslSegments(r.cells),byT=thermoRslSolve(t,segs);if(!byT)return false;
 r.elim=r.elim&&typeof r.elim==='object'&&!Array.isArray(r.elim)?r.elim:{};for(const sm of Object.keys(r.elim))if(Array.isArray(r.elim[sm]))r.elim[sm]={};
 const cs=t.cells,pos=new Map(cs.map((c,k)=>[c,k])),comboOf=(a,seg)=>seg.map(c=>a[pos.get(c)]).sort((x,y)=>x-y).join('');
 const elimOf=(sm,si)=>{const slot=r.elim[sm]=r.elim[sm]&&!Array.isArray(r.elim[sm])?r.elim[sm]:{};slot[si]=slot[si]||[];return slot[si]};
 const peekElim=(sm,si)=>{const slot=r.elim[sm];return slot&&slot[si]||[]};
 const validFor=T=>(byT.get(T)||[]).filter(a=>segs.every((seg,i)=>!peekElim(String(T),i).includes(comboOf(a,seg))));
 const totals=()=>[...byT.keys()].filter(T=>validFor(T).length).sort((a,b)=>a-b);
 const fmtTs=Ts=>{if(!Ts.length)return '';const out=[];let a=Ts[0],b=a;for(const x of Ts.slice(1)){if(x===b+1){b=x;continue}out.push(a===b?a:a+'–'+b);a=b=x}out.push(a===b?a:a+'–'+b);return out.join(', ')};
 const fmtDs=ds=>{const L=[...ds].sort((a,b)=>a-b);if(!L.length)return '–';return L.length>2&&L[L.length-1]-L[0]===L.length-1?L[0]+'–'+L[L.length-1]:L.join(',')};
 const placedAny=cs.some(i=>valAt(i));
 const syncStep=Ts=>{const rng=$('#cRange'),dn=$('#cSumDn'),up=$('#cSumUp'),c=r.total;
  if(rng)rng.textContent=Ts.length?`totals ${fmtTs(Ts)}`:'no possible total';
  if(dn)dn.disabled=!Ts.length||(c!=null&&!Ts.some(x=>x<c));
  if(up)up.disabled=!Ts.length||(c!=null&&!Ts.some(x=>x>c))};
 const draw=()=>{const sum=r.total,Ts=totals(),inp=$('#cSum');if(inp&&inp.value!==(sum==null?'':String(sum)))inp.value=sum==null?'':String(sum);
  const common=!Ts.length?'no total works':Ts.length===1?`total must be <b>${Ts[0]}</b>`:`possible totals ${fmtTs(Ts)}`;
  $('#cMeta').innerHTML=`${cs.length} cells · ${segs.length} segment${segs.length>1?'s':''} · ${common}`;syncStep(Ts);
  const valid=sum?validFor(sum):[];let html='';
  if(sum&&!valid.length)html+=`<p class="rslimp">No way to make ${sum} on every segment with the thermo order${placedAny?' and the placed digits':''}.</p>`;
  segs.forEach((seg,i)=>{const n=seg.length,list=sum?combos(n,sum):[];const placed=seg.map(valAt).filter(Boolean);
   const ok=new Set(valid.map(a=>comboOf(a,seg)));
   const cellTxt=seg.map(c=>{const ds=new Set(valid.map(a=>a[pos.get(c)]));return `${RC(c)} <b>${valAt(c)||fmtDs(ds)}</b>`}).join(' · ');
   html+=`<div class="rslseg"><b>Seg ${i+1}</b> · ${n} cell${n>1?'s':''}${placed.length?` · placed ${placed.join(',')}`:''}</div>`;
   if(!sum){html+=`<div class="trcells">${seg.map(RC).join(' ')}</div>`;return}
   if(valid.length)html+=`<div class="trcells">${cellTxt}</div>`;
   if(!list.length){html+=`<p class="rslimp">No ${n}-cell set of different digits makes ${sum} (range ${minSum(n)}–${maxSum(n)}).</p>`;return}
   const el=peekElim(String(sum),i),cols=list.length<=5||n>=7?1:list.length<=10||n>=6?2:3;
   html+=`<div class="clist c${cols}">`+list.map(x=>{const off=el.includes(x),fit=off||ok.has(x);return `<button class="combo${off?' off':''}${fit?'':' imp'}" data-seg="${i}" data-x="${x}">${[...x].map(d=>`<span>${d}</span>`).join('')}</button>`}).join('')+'</div>'});
  $('#cList').innerHTML=html};
 const change=fn=>{const before=snap();fn();if(snap()!==before){undoS.push(before);redoS=[];save()}draw()};
 const kind=t.slow?'never decrease':'strictly increase';
 $('#mbox').innerHTML=`<h2 class="ch rsltot"><span class="rslttl">${t.slow?'SLOW THERMO':'THERMO'}<br>REGION SUM</span><div class="rslstep"><div class="rslrow"><button type="button" class="step" id="cSumDn" aria-label="Lower total">◀</button><input id="cSum" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${r.total||''}" placeholder="?"><button type="button" class="step" id="cSumUp" aria-label="Higher total">▶</button></div><div class="rslrange" id="cRange"></div></div></h2>${mechHTML(`${P.chaos?'Each region segment':'Each box segment'} has the <b>same sum</b>, and digits <b>${kind}</b> from the bulb.`,`This line is both a region-sum line and a ${t.slow?'slow ':''}thermometer. ${t.slow?'Along it digits never go down; a digit may repeat only where the two cells share no row or column (or box, outside Chaos Construction).':'Along it every digit is bigger than the one before.'} The arrows step through the totals that can still work with that order, your placed digits, centre pencil marks and the digits already in each cell's row, column and box (region in Chaos Construction; sets you've crossed out count too). Pick a total to see each cell's possible digits and each segment's sets; grey sets can't fit the thermo order. Tap a set to cross it out (tap again to restore); crossings are shared with the region-sum sheet and remembered per total.`)}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Tap a set to cross it out; tap again to restore. Grey sets don't fit the thermo.${placedAny&&!totals().length?' <b style="color:#b91c1c">Placed digits break the line.</b>':''}</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#cSum').addEventListener('input',()=>{const v=parseInt($('#cSum').value);const nv=v>=1&&v<=45?v:null;if(nv===r.total)return;change(()=>{r.total=nv})});
 $('#cSumDn').onclick=()=>{const Ts=totals();if(!Ts.length)return;const c=r.total,lower=Ts.filter(x=>c==null||x<c);if(!lower.length)return;const nv=c==null?Ts[0]:lower[lower.length-1];change(()=>{r.total=nv})};
 $('#cSumUp').onclick=()=>{const Ts=totals();if(!Ts.length)return;const c=r.total,higher=Ts.filter(x=>c==null||x>c);if(!higher.length)return;const nv=c==null?Ts[Ts.length-1]:higher[0];change(()=>{r.total=nv})};
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b||b.classList.contains('imp'))return;const sum=r.total;if(!sum)return;const i=+b.dataset.seg,x=b.dataset.x,el=elimOf(String(sum),i);change(()=>{const ix=el.indexOf(x);ix>=0?el.splice(ix,1):el.push(x)})};
 return true}

// RENBAN sheet (v26): every run of consecutive digits the line's length allows (length 3: 123 … 789).
// Grey = a digit placed on the line itself isn't in the run (row/column/box digits are not used). Tap a run to
// cross it out (stored in r.elim, like the arrow sheet; tap again to restore). Never crosses anything out by itself.
function renbanRuns(r){const cs=r.cells,n=cs.length,out=[];if(n<1||n>9)return out;
 const cand=cs.map(i=>{const v=valAt(i);return new Set(v?[v]:[1,2,3,4,5,6,7,8,9])});
 const placed=cs.map(valAt).filter(Boolean);
 for(let a=1;a+n-1<=9;a++){const run=[];for(let d=a;d<a+n;d++)run.push(d);const key=run.join('');
  let ok=placed.every(d=>run.includes(d))&&new Set(placed).size===placed.length;
  if(ok){const mt=Array(10).fill(-1);const tryC=(k,seen)=>{for(const d of run){if(!cand[k].has(d)||seen.has(d))continue;seen.add(d);if(mt[d]<0||tryC(mt[d],seen)){mt[d]=k;return true}}return false};
   for(let k=0;k<n&&ok;k++)ok=tryC(k,new Set())}
  out.push({key,run,ok})}
 return out}
function openZipperCalc(k){const z=P.zippers[k];if(!z)return;z.elim=z.elim&&typeof z.elim==='object'&&!Array.isArray(z.elim)?z.elim:{};for(const sm of Object.keys(z.elim))if(Array.isArray(z.elim[sm]))z.elim[sm]={};const cs=z.cells,pairs=zipperPairs(cs),mid=zipperMid(cs),size=zipperSizeRange(cs);
 const elimOf=(sm,pi)=>{const slot=z.elim[sm]=z.elim[sm]&&!Array.isArray(z.elim[sm])?z.elim[sm]:{};slot[pi]=slot[pi]||[];return slot[pi]};
 const syncStep=()=>{const rng=$('#cRange'),dn=$('#cSumDn'),up=$('#cSumUp'),tot=z.total;
  if(rng)rng.textContent=size.ok?`range ${size.lo}–${size.hi}`:(cs.length?'no possible total':'');
  if(dn)dn.disabled=!size.ok||(tot!=null&&tot<=size.lo);
  if(up)up.disabled=!size.ok||(tot!=null&&tot>=size.hi)};
 const pairCombos=T=>{const out=[];for(let a=1;a<=9;a++){const b=T-a;if(b>=1&&b<=9&&a<=b)out.push(''+a+b)}return out};
 const draw=()=>{const sum=z.total,inp=$('#cSum');if(inp&&inp.value!==(sum==null?'':String(sum)))inp.value=sum==null?'':String(sum);
  const midTxt=mid==null?'even length, no centre cell':`centre ${RC(mid)}`;
  $('#cMeta').innerHTML=`${cs.length} cells · ${pairs.length} pair${pairs.length!==1?'s':''} · ${midTxt}`;
  syncStep();
  let html='';
  if(!sum){html='<p class="muted cnote">Enter the common total to see pair combinations.</p>'}
  else{
   const list=pairCombos(sum);
   pairs.forEach((pr,i)=>{const [a,b]=pr,va=valAt(a),vb=valAt(b),el=elimOf(String(sum),i);
    html+=`<div class="muted" style="margin:10px 0 4px"><b>Pair ${i+1}</b> · ${RC(a)} + ${RC(b)}${va||vb?` · placed ${va||'?'}+${vb||'?'}`:''}</div>`;
    html+=`<div class="clist c${Math.min(list.length,6)||1}">`+list.map(x=>{const off=el.includes(x);return `<button class="combo${off?' off':''}" data-pair="${i}" data-x="${x}">${[...x].map(d=>`<span>${d}</span>`).join('')}</button>`}).join('')+'</div>'});
  }
  $('#cList').innerHTML=html};
 const change=fn=>{const before=snap();fn();if(snap()!==before){undoS.push(before);redoS=[];save()}draw()};
 const brief=mid==null?'Pairs of cells the same distance from the centre of this line sum to the <b>same total</b>.':'Pairs of cells the same distance from the centre sum to the <b>centre digit</b>.';
 const more='A zipper line is read from one end to the other. Each pair of cells equally far from the middle adds to the same total; on an odd-length line that total is the centre cell. Use the arrows to step the total, or tap the box to type it. Each pair then lists the digit combinations that make that total (including same-digit pairs such as 4 4, which are allowed when the two cells are in different boxes, and always in Chaos Construction, which has no boxes). Tap a set to cross it out on that pair only (tap again to restore); crossings are independent per pair and remembered per total. Nothing is crossed out automatically.';
 $('#mbox').innerHTML=`<h2 class="ch rsltot"><span class="rslttl">ZIPPER</span><div class="rslstep"><div class="rslrow"><button type="button" class="step" id="cSumDn" aria-label="Lower total">◀</button><input id="cSum" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${z.total||''}" placeholder="?"><button type="button" class="step" id="cSumUp" aria-label="Higher total">▶</button></div><div class="rslrange" id="cRange"></div></div></h2>${mechHTML(brief,more)}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Tap a set to cross it out; tap again to restore.</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#cSum').addEventListener('input',()=>{const v=parseInt($('#cSum').value);const nv=v>=1&&v<=18?v:null;if(nv===z.total)return;change(()=>{z.total=nv})});
 $('#cSumDn').onclick=()=>{if(!size.ok)return;const nv=z.total==null?size.lo:z.total-1;if(nv<size.lo||(z.total!=null&&nv===z.total))return;change(()=>{z.total=nv})};
 $('#cSumUp').onclick=()=>{if(!size.ok)return;const nv=z.total==null?size.hi:z.total+1;if(nv>size.hi||(z.total!=null&&nv===z.total))return;change(()=>{z.total=nv})};
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b)return;const sum=z.total;if(!sum)return;const i=+b.dataset.pair,x=b.dataset.x,el=elimOf(String(sum),i);change(()=>{const ix=el.indexOf(x);ix>=0?el.splice(ix,1):el.push(x)})}}

// v81 Σ on an entropic line: the three position groups (every third cell shares a band), the band each
// group is known to be from placed digits, and any clash. Read-only: nothing is crossed out.
// v82 Σ on a quadruple: each circle digit, whether it is placed yet, and which of the four cells can still take it
// (empty, and the digit isn't already in that cell's row, column or box). Read-only.
function openQuadCalc(k){const q=P.quads[k];if(!q)return;const cs=quadCells(q);
 const can=(i,d)=>!valAt(i)&&![...peers(i)].some(j=>valAt(j)===d);
 const draw=()=>{const {need,empty}=quadNeed(q);
  $('#cMeta').innerHTML=`Cells ${cs.map(RC).join(', ')} · ${empty} empty`+(need>empty?' · <b style="color:#b91c1c">not enough room</b>':'');
  let html='';for(const d of [...new Set(q.ds)]){const m=q.ds.filter(x=>x===d).length,have=cs.filter(i=>valAt(i)===d).length,spots=cs.filter(i=>can(i,d));
   html+=`<div class="muted qrow" style="margin:10px 0 4px"><b>${d}${m>1?' ×'+m:''}</b> · ${have>=m?'placed':have?`placed ${have} of ${m}`:'not placed'}${have>=m?'':` · can go in ${spots.length?spots.map(RC).join(', '):'<b style="color:#b91c1c">nowhere</b>'}`}</div>`}
  $('#cList').innerHTML=html};
 const brief='Each digit in the circle appears <b>at least once</b> in the four cells around it.';
 const more='A digit shown twice appears twice; since two equal digits can\'t share a row or column, they sit on a diagonal of the 2×2. The other cell(s) can hold any digit. Nothing is crossed out automatically.';
 $('#mbox').innerHTML=`<h2>QUADRUPLE</h2>${mechHTML(brief,more)}<div class="muted" id="cMeta"></div><div id="cList"></div><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal}
function openEntropicCalc(k){const en=P.entropics[k];if(!en)return;const cs=en.cells,G=entropicGroups(cs),L='ABC';
 const draw=()=>{const bands=G.map(g=>[...new Set(g.map(valAt).filter(Boolean).map(BAND))]);
  const fixed=bands.map(b=>b.length===1?b[0]:null),used=fixed.filter(x=>x!=null);
  $('#cMeta').innerHTML=`${cs.length} cells · 3 groups (every third cell)`;
  let html='';G.forEach((g,gi)=>{const b=bands[gi],clash=b.length>1||(fixed[gi]!=null&&used.filter(x=>x===fixed[gi]).length>1);
   const left=fixed[gi]!=null?BAND_NAME[fixed[gi]]:[0,1,2].filter(x=>!used.includes(x)).map(x=>BAND_NAME[x]).join(' or ');
   const placed=g.map(valAt).filter(Boolean);
   html+=`<div class="muted enrow" style="margin:10px 0 4px"><b>Group ${L[gi]}</b> · ${g.length} cells · ${clash?'<b style="color:#b91c1c">clash</b>':`<b>${left}</b>`}${placed.length?` · placed ${placed.join(' ')}`:''}</div><div class="muted" style="font-size:13px">${g.map(RC).join(' ')}</div>`});
  $('#cList').innerHTML=html};
 const brief='Any three cells in a row on this line hold one <b>low</b> (1–3), one <b>middle</b> (4–6) and one <b>high</b> (7–9) digit.';
 const more='So cells three apart are always in the same band, and the line splits into three groups (A, B, C), one per band. A group\'s band is shown once a digit is placed in it. Nothing is crossed out automatically.';
 $('#mbox').innerHTML=`<h2>ENTROPIC LINE</h2>${mechHTML(brief,more)}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Groups A, B and C take one band each.</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal}
function openPalindromeCalc(k){const pl=P.palindromes[k];if(!pl)return;const cs=pl.cells,pairs=palindromePairs(cs),mid=cs.length%2?cs[(cs.length-1)/2]:null,rk=rslTwinOfPal(cs);
 const draw=()=>{
  $('#cMeta').innerHTML=`${cs.length} cells · ${pairs.length} pair${pairs.length!==1?'s':''}${mid==null?'':` · centre ${RC(mid)}`}`;
  let html='';
  pairs.forEach((pr,i)=>{const [a,b]=pr,va=valAt(a),vb=valAt(b),miss=va&&vb&&va!==vb;
   html+=`<div class="muted" style="margin:10px 0 4px"><b>Pair ${i+1}</b> · ${RC(a)} = ${RC(b)}${va||vb?` · placed ${va||'?'} / ${vb||'?'}`:''}${miss?' <b style="color:#b91c1c">mismatch</b>':''}</div>`});
  if(mid!=null){const mv=valAt(mid);html+=`<div class="muted" style="margin:10px 0 4px"><b>Centre</b> · ${RC(mid)}${mv?` · ${mv}`:''}</div>`}
  $('#cList').innerHTML=html||'<p class="muted">No pairs on this line.</p>'};
 const brief='Digits on this line read the <b>same forwards and backwards</b>.';
 const more='Each pair of cells the same distance from the ends must be equal. An odd-length line has a free centre cell that is not part of a pair. Nothing is crossed out automatically.';
 const rslBtn=rk>=0?'<div class="r" style="margin-top:8px"><button class="btn sec" id="cOpenRsl">Also a region-sum line — open Σ</button></div>':'';
 $('#mbox').innerHTML=`<h2>PALINDROME</h2>${mechHTML(brief,more)}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Pairs must match. There are no combinations to cross out.</p>${rslBtn}<div class="r"><button class="btn" id="mClose">Close</button></div>`;
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 if($('#cOpenRsl'))$('#cOpenRsl').onclick=()=>{closeModal();openRslCalc(rk)}}
function openRenbanCalc(k){const r=P.renbans[k];if(!r)return;r.elim=r.elim||[];const n=r.cells.length;
 const E=()=>P.renbans[k].elim||(P.renbans[k].elim=[]);
 $('#mbox').innerHTML=`<h2>RENBAN</h2>${mechHTML(r.ooo?'An <b>out-of-order</b> renban holds a <b>consecutive set</b> of digits that must <b>not</b> read straight up or down.':'A renban holds a <b>consecutive set</b> of digits, in any order.',(r.ooo?'On a 3-cell line the middle cell must be the smallest or the largest of the three (4 2 3 or 3 5 4, never 3 4 5 or 5 4 3). ':'')+'Every run of '+n+' consecutive digits is listed. Digits can\'t repeat on a renban. Tap a run to cross it out (tap again to restore). Grey = a digit already placed on the line isn\'t in that run.')}<div class="muted" id="cMeta"></div><div id="cList"></div><div class="muted" id="rbMust" style="font-size:15px;margin:2px 0 4px"></div>
 <p class="muted cnote">Tap a run to cross it out; tap again to restore.</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 const draw=()=>{const runs=renbanRuns(P.renbans[k]),el=E(),live=runs.filter(x=>x.ok&&!el.includes(x.key));
  $('#cMeta').textContent=`${n} cells · ${runs.length} possible run${runs.length===1?'':'s'} · ${live.length} still possible`;
  const cols=runs.length<=5||n>=7?1:runs.length<=10||n>=6?2:3;$('#cList').className='clist c'+cols;
  $('#cList').innerHTML=runs.map(x=>`<button class="combo${el.includes(x.key)?' off':''}${x.ok?'':' imp'}" data-x="${x.key}">${x.run.map(d=>`<span>${d}</span>`).join('')}</button>`).join('')||'<p class="err">Too long for a renban.</p>';
  const must=live.length?[1,2,3,4,5,6,7,8,9].filter(d=>live.every(x=>x.run.includes(d))):[];
  $('#rbMust').innerHTML=!live.length?'<b style="color:#b91c1c">No run left.</b>':must.length?`Always on the line: <b>${must.join(' ')}</b>`:'No digit is on every remaining run yet.'};
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b)return;const before=snap();const el=E(),x=b.dataset.x,ix=el.indexOf(x);ix>=0?el.splice(ix,1):el.push(x);if(snap()!==before){undoS.push(before);redoS=[];save()}draw()}}
// KROPKI sheet (v27): the unordered digit pairs a dot allows. Grey = impossible with the digits placed in the two
// cells (row/column/box digits are not used). Tap a pair to cross it out (d.elim, saved, undoable); never crosses
// anything out by itself.
const KPAIRS={w:['12','23','34','45','56','67','78','89'],b:['12','24','36','48']};
function kropkiPairs(d){const cand=[d.a,d.b].map(i=>{const v=valAt(i);return new Set(v?[v]:[1,2,3,4,5,6,7,8,9])});
 return KPAIRS[d.t].filter(key=>!P.mod3Edges||(+key[0])%3!==(+key[1])%3).map(key=>{const x=+key[0],y=+key[1];return {key,ok:(cand[0].has(x)&&cand[1].has(y))||(cand[0].has(y)&&cand[1].has(x))}})}
function openKropkiCalc(k){const d=P.kropki[k];if(!d)return;d.elim=d.elim||[];const E=()=>P.kropki[k].elim||(P.kropki[k].elim=[]);
 const white=d.t==='w';
 $('#mbox').innerHTML=`<h2>${white?'WHITE':'BLACK'} DOT</h2><div class="muted" id="cMeta"></div>${mechHTML(white?'The two digits are <b>consecutive</b>.':'One digit is <b>double</b> the other.',`Pairs work in either order. Tap a pair to cross it out (tap again to restore). Grey = doesn't fit the digits already placed in these two cells.${white?' 1–2 also fits a black dot.':' 9 never sits on a black dot; 5 and 7 can only pair on a white dot.'}`)}<div id="cList"></div><div class="muted" id="rbMust" style="font-size:15px;margin:2px 0 4px"></div>
 <p class="muted cnote">Tap a pair to cross it out; tap again to restore.</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 const draw=()=>{const ps=kropkiPairs(P.kropki[k]),el=E(),live=ps.filter(x=>x.ok&&!el.includes(x.key));
  $('#cMeta').textContent=`${RC(d.a)} – ${RC(d.b)} · ${ps.length} pairs · ${live.length} still possible`;
  $('#cList').className='clist c'+(ps.length<=4?2:3);
  $('#cList').innerHTML=ps.map(x=>`<button class="combo${el.includes(x.key)?' off':''}${x.ok?'':' imp'}" data-x="${x.key}">${[...x.key].map(c=>`<span>${c}</span>`).join('')}</button>`).join('');
  const dg=[...new Set(live.flatMap(x=>[...x.key]))].sort();$('#rbMust').innerHTML=!live.length?'<b style="color:#b91c1c">No pair left.</b>':`Digits still possible here: <b>${dg.join(' ')}</b>`};
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b)return;const before=snap();const el=E(),x=b.dataset.x,ix=el.indexOf(x);ix>=0?el.splice(ix,1):el.push(x);if(snap()!==before){undoS.push(before);redoS=[];save()}draw()}}
function openParityLike(title,blurb,meta){
 $('#mbox').innerHTML=`<h2>${title}</h2><p class="mech">${blurb}</p>${meta?`<div class="muted">${meta}</div>`:''}<div class="r" style="margin-top:12px"><button class="btn" id="mClose">Close</button></div>`;
 showModal({pinTop:true});$('#mClose').onclick=closeModal}
function openParityCalc(T){const i=T.i,odd=T.type==='odd',v=valAt(i);
 const clash=v&&((odd&&v%2===0)||(!odd&&v%2===1));
 const blurb=odd?'A grey <b>circle</b>: <b>odd</b> (1, 3, 5, 7, 9).':'A grey <b>square</b>: <b>even</b> (2, 4, 6, 8).';
 openParityLike(odd?'ODD':'EVEN', blurb, RC(i)+(v?` · placed ${v}${clash?' — that breaks the parity mark':''}`:''))}
function openXvCalc(k){const d=P.xv[k];if(!d)return;d.elim=d.elim||[];const E=()=>P.xv[k].elim||(P.xv[k].elim=[]);
 const isX=d.t==='x',pairs=xvPairsOf(d.t).filter(x=>!P.mod3Edges||(+x[0])%3!==(+x[1])%3);
 const neg=isX?P.xvNegX:P.xvNegV, both=P.xvNegX&&P.xvNegV;
 const ok=()=>true; // pairs are never crossed out automatically
 const blurb=isX?'An <b>X</b>: the two cells <b>sum to 10</b>.':'A <b>V</b>: the two cells <b>sum to 5</b>.';
 const negNote=(both?' All X and V pairs are given: two neighbours with no letter can\'t sum to 10 or 5.':P.xvNegX?' All X pairs are given: two neighbours with no X can\'t sum to 10.':P.xvNegV?' All V pairs are given: two neighbours with no V can\'t sum to 5.':'')+(P.mod3Edges?' Digits must also come from different mod-3 groups ({1,4,7}, {2,5,8}, {3,6,9}).':'');
 $('#mbox').innerHTML=`<h2>${isX?'X PAIR':'V PAIR'}</h2>${mechHTML(blurb,`Pairs work in either order, like a two-cell cage of ${isX?10:5}. Tap a pair to cross it out (tap again to restore).${negNote}`)}<div class="muted" id="cMeta"></div><div id="cList"></div>
 <p class="muted cnote">Tap a pair to cross it out; tap again to restore.</p><div class="r"><button class="btn" id="mClose">Close</button></div>`;
 const draw=()=>{const el=E(),live=pairs.filter(x=>!el.includes(x)&&ok(x));
  $('#cMeta').textContent=`${RC(d.a)} – ${RC(d.b)} · ${pairs.length} pairs · ${live.length} still possible`;
  $('#cList').className='clist c2';
  $('#cList').innerHTML=pairs.map(x=>`<button class="combo${el.includes(x)?' off':''}${ok(x)?'':' imp'}" data-x="${x}">${[...x].map(c=>`<span>${c}</span>`).join('')}</button>`).join('')};
 draw();showModal({pinTop:true});$('#mClose').onclick=closeModal;
 $('#cList').onclick=e=>{const b=e.target.closest('.combo');if(!b)return;const before=snap();const el=E(),x=b.dataset.x,ix=el.indexOf(x);ix>=0?el.splice(ix,1):el.push(x);if(snap()!==before){undoS.push(before);redoS=[];save()}draw()}}
function showModal(opts){$('#modal').classList.toggle('pin-top',!!(opts&&opts.pinTop));$('#modal').classList.remove('hidden')}
function closeModal(){if(window._genStop){const f=window._genStop;window._genStop=null;f()}if(document.activeElement)document.activeElement.blur();$('#modal').classList.add('hidden');$('#modal').classList.remove('pin-top');$('#mbox').onclick=null;$('#mbox').classList.remove('help');$('#mbox').innerHTML=''}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});

// ---------- Timer ----------
const fmtT=s=>{s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
let lastTick=Date.now();
setInterval(()=>{const now=Date.now(),dt=(now-lastTick)/1000;lastTick=now;
 if(!document.hidden&&!paused&&!P.solved&&!editing&&curScreen==='game'&&$('#menu').classList.contains('hidden')&&$('#visuals').classList.contains('hidden')&&dt<5){P.time+=dt;P.played=now;if(!saveT)saveT=setTimeout(saveNow,5000)}
 $('#timer').textContent=paused?'⏸ '+fmtT(P.time):fmtT(P.time);$('#timer').classList.toggle('paused',paused)},1000);
$('#timer').onclick=()=>{paused=!paused;$('#timer').classList.toggle('paused',paused);$('#timer').textContent=paused?'⏸ '+fmtT(P.time):fmtT(P.time)};
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow();lastTick=Date.now()});

// ---------- Puzzle list, import / export ----------
function openPuzzle(id){saveNow();curId=id;P=DB[id];undoS=[];redoS=[];sel.clear();numSel=0;postPlaceCell=-1;colHl=0;editing=false;editCage=-1;paused=false;cellCache=Array(81).fill(null);SV('sdk_cur',curId);go('game');render()}
// v77 CR: % complete counts only the cells the solver fills — filled non-given cells over non-given
// cells. Givens are left out of both sides, so an untouched puzzle reads 0% however many givens it has.
// Computed from p.givens and p.v on every render (nothing stored), so older saves read correctly too.
function progress(p){const G=p.givens||[],V=p.v||[];let f=0,n=0;for(let i=0;i<81;i++){if(+G[i])continue;n++;if(+V[i])f++}return n?Math.round(100*f/n):100}
// ---------- Screens (v23): game, home (main menu), list (select puzzle), add (add puzzle) ----------
// Each move pushes a history entry, so a browser/Android back gesture works; the ‹ Menu buttons do the same.
let curScreen='game',navDepth=0;
function showScreen(s){if(s==='add')s='list';if(s==='game'&&!DB[curId])s='home';endCeleb();closeMenu();if(typeof closeVisuals==='function')closeVisuals();if(curScreen==='game'&&s!=='game')saveNow();curScreen=s;if(s!=='game'&&typeof UPD!=='undefined'&&UPD&&UPD.waiting&&!UPD.asked&&!updRecentReload()){updShowBar(false);setTimeout(updApply,0)}document.body.classList.toggle('on-home',s==='home');
 for(const x of ['game','home','list'])$('#'+x).classList.toggle('hidden',x!==s);
 if(s==='home')renderHome();else if(s==='list'){renderList();syncCatalog()}else if(s==='game')render();window.scrollTo(0,0)}
let cameFrom=null;
function go(s){if(s===curScreen)return showScreen(s);cameFrom=curScreen;showScreen(s);try{history.pushState({s},'');navDepth++}catch(e){}}
function back(){if(navDepth>0)history.back();else go('home')}
window.addEventListener('popstate',e=>{navDepth=Math.max(0,navDepth-1);closeModal();showScreen((e.state&&e.state.s)||'home')});
// v83: no player progress at all (entries, pencil marks, letters, colours, timer).
function catUntouched(p){const pn=p.pen||{};return !p.solved&&!(p.v||[]).some(x=>x)&&!(p.cn||[]).some(x=>x)&&!(p.mn||[]).some(x=>x)&&!(p.lt||[]).some(x=>x)&&!(p.bl||[]).some(x=>x)&&!(p.col||[]).some(x=>x&&((x.c&&x.c.length)||x.b))&&!((pn.b&&pn.b.length)||(pn.x&&pn.x.length)||(pn.g&&pn.g.length)||(pn.d&&pn.d.length))&&!(p.time>0)}
const statusOf=p=>p.solved?'solved':(p.v.some(x=>x)||p.cn.some(x=>x)||p.mn.some(x=>x)||(p.pen&&((p.pen.b&&p.pen.b.length)||(p.pen.x&&p.pen.x.length)||(p.pen.g&&p.pen.g.length)||(p.pen.d&&p.pen.d.length)))||p.time>=60)?'prog':'new';
const STATUS_TXT={solved:'Solved ✓',prog:'In progress',new:'Not started'};
// v73 backdrop: scattered pencil-mark digits (fixed pseudo-random layout so it never jumps), built once.
function homeBackdrop(){const box=$('#home .hbg-digits');if(!box||box.childElementCount)return;let seed=73;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const out=[];for(let k=0;k<34;k++){const big=k%7===0,x=(rnd()*96+2).toFixed(1),y=(rnd()*96+2).toFixed(1),d=1+Math.floor(rnd()*9),t=['c','m','b'][k%3];
  out.push(`<span class="pd ${big?'g':t}" style="left:${x}%;top:${y}%">${big?d:(t==='m'?[d,1+(d+3)%9].sort().join(''):d)}</span>`)}
 box.innerHTML=out.join('')}
// v73 main menu: Continue only for a puzzle that's been started and isn't solved (the one you were last in).
// v73: the most recently PLAYED puzzle that is started and unsolved (p.played is stamped by edits and the running timer, never by merely opening one).
function contPuzzle(){let best=null,bt=-1;for(const p of Object.values(DB)){if(p.solved||statusOf(p)!=='prog')continue;const t=p.played||p.updated||0;if(t>bt){bt=t;best=p}}return best}
function renderHome(){const p=contPuzzle(),cont=!!p;$('#hCont').classList.toggle('hidden',!cont);$('#hSel').classList.toggle('prim',!cont);
 if(cont)$('#hContSub').textContent=`${displayName(p)} · ${fmtT(p.time)}`;
 if(typeof homeBackdrop==='function')homeBackdrop();
 const ps=Object.values(DB),n=ps.length,sv=ps.filter(x=>x.solved).length;$('#hSelSub').textContent=`${n} puzzle${n===1?'':'s'} · ${sv} solved`}
function puzzleFingerprint(p){
 if(!p)return '';
 const cells=x=>(x&&x.cells?x.cells:x||[]).join(',');
 const pack=(arr,fn)=>(arr||[]).map(fn).sort();
 return JSON.stringify({g:(p.givens||[]).map(x=>+x||0).join(''),cages:pack(p.cages,c=>(c.sum==null?'':c.sum)+':'+cells(c)),thermos:pack(p.thermos,t=>(t.slow?'s:':'')+cells(t)),arrows:pack(p.arrows,a=>(a.b||1)+':'+cells(a)+':'+(a.forks||[]).map(f=>(f||[]).join(',')).join('|')),whispers:pack(p.whispers,cells),renbans:pack(p.renbans,r=>(r.ooo?'o:':r.x?'x:':'')+cells(r)),rsls:pack(p.rsls,cells),zippers:pack(p.zippers,cells),palindromes:pack(p.palindromes,cells),...((p.lockouts||[]).length?{lo:pack(p.lockouts,cells)}:{}),...((p.entropics||[]).length?{en:pack(p.entropics,cells)}:{}),...((p.modulars||[]).length?{md:pack(p.modulars,cells)}:{}),...(p.mod3Edges?{m3e:1}:{}),...((p.sandwich||[]).length?{sw:(p.sandwich||[]).map(x=>x.side[0]+x.n+':'+x.sum).sort()}:{}),...((p.lk||[]).length?{lk:(p.lk||[]).map(x=>x.r+','+x.c+x.d+':'+x.sum).sort()}:{}),...((p.xsums||[]).length?{xs:(p.xsums||[]).map(x=>x.side[0]+x.n+':'+x.sum).sort()}:{}),...((p.quads||[]).length?{qd:(p.quads||[]).map(q=>q.tl+':'+q.ds.join('')).sort().join('|')}:{}),kropki:pack(p.kropki,d=>(d.t||'')+':'+d.a+':'+d.b),xv:pack(p.xv,d=>(d.t||'')+':'+d.a+':'+d.b),parity:(p.parity||[]).map(x=>x||'').join(''),kn:!!p.kropkiNeg,xnX:!!p.xvNegX,xnV:!!p.xvNegV,...(p.antiknight?{ak:1}:{}),...(p.diagonal?{dg:p.diagonal}:{}),...(p.chaos?{ch:1}:{}),...((p.borders||[]).length?{bd:normBorders(p.borders)}:{}),...((p.betweens||[]).length?{bt:pack(p.betweens,cells)}:{})});
}
// v64: puzzles that share a name are numbered by when they were added: "Name", "Name #2", "Name #3".
function addedAt(p){return (p&&(p.added||p.updated))||0}
function displayName(p,all){
 const name=String(p&&p.name||'Untitled').trim()||'Untitled',key=name.toLowerCase();
 const same=(all||Object.values(DB)).filter(q=>q&&String(q.name||'').trim().toLowerCase()===key);
 if(same.length<2)return name;
 same.sort((a,b)=>addedAt(a)-addedAt(b)||String(a.id).localeCompare(String(b.id)));
 const k=same.indexOf(p);return k>0?name+' #'+(k+1):name;
}
function listRank(p){const s=statusOf(p);return s==='prog'?0:(s==='new'&&p.catalog)?1:s==='new'?2:3}
function cmpList(a,b){const d=listRank(a)-listRank(b);return d||((b.updated||0)-(a.updated||0))}
function renderList(){const ps=Object.values(DB).sort(cmpList);const cardErrs=[];
 $('#items').innerHTML=ps.map(p=>{try{const st=statusOf(p),title=displayName(p,ps);return `<div class="item${p.id===curId?' cur':''}" data-id="${p.id}"><button class="iopen" data-a="open"><span class="t">${esc(title)}</span><span class="s"><span class="chip ${st}">${STATUS_TXT[st]}</span> ⏱ ${fmtT(p.time)}${p.solved?'':` · ${progress(p)}% filled`}${diffHTML(p,'card')}</span><span class="s2">${[...((p.xsums||[]).length?[`${p.xsums.length} X-sum${p.xsums.length===1?'':'s'}`]:[]),...((p.sandwich||[]).length?[`${p.sandwich.length} sandwich clue${p.sandwich.length===1?'':'s'}`]:[]),...((p.lk||[]).length?[`${p.lk.length} little killer${p.lk.length===1?'':'s'}`]:[]),...[['cage',p.cages],['thermo',(p.thermos||[]).filter(t=>!t.slow)],['slow thermo',(p.thermos||[]).filter(t=>t.slow)],['arrow',p.arrows],['whisper',p.whispers],['between line',p.betweens],['renban',p.renbans],['region-sum line',rslGroupsOf(p.rsls)],['palindrome',p.palindromes],['lockout line',p.lockouts],['entropic line',p.entropics],['Nabner line',p.nabners],['quadruple',p.quads],['zipper',p.zippers],['dot',p.kropki],['X/V',p.xv],['odd/even',(p.parity||[]).filter(Boolean)]].filter(([,x])=>(x||[]).length).map(([n,x])=>`${(x||[]).length} ${n}${(x||[]).length===1||n==='X/V'?'':'s'}`),...(p.whisperloop?['Whisper loop']:[]),...((p.circles||[]).length&&!(p.arrows||[]).length?[`${p.circles.length} circle${p.circles.length===1?'':'s'}`]:[]),...(p.antiknight?['anti-knight']:[]),...(p.diagonal==='both'?['both diagonals']:p.diagonal?['diagonal']:[])].join(' · ')} · ${new Date(p.updated).toLocaleDateString('en-US',{month:'short',day:'numeric'})}</span></button><button class="imore" data-a="more" aria-label="More for ${esc(title)}">⋯</button></div>`}catch(e){cardErrs.push((p&&p.name||'?')+': '+(e&&e.message||e));return ''}}).join('');
 if(cardErrs.length){CAT_STATUS.errs.push(...cardErrs.map(x=>'list: '+x));CAT_STATUS.state='err'}
 if(typeof renderCatStatus==='function')renderCatStatus()}
$('#items').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const id=b.closest('.item').dataset.id;
 if(b.dataset.a==='open')openPuzzle(id);else puzzleSheet(id)});
// ⋯ sheet: everything the old ☰ list row had (Copy, Rename, Restart, Delete) plus Edit.
function puzzleSheet(id){const p=DB[id];if(!p)return;const st=statusOf(p);
 $('#mbox').innerHTML=`<h2>${esc(displayName(p))}</h2><p class="muted" style="margin:0 0 10px;font-size:14px">${STATUS_TXT[st]} · ⏱ ${fmtT(p.time)}</p><div class="sheet">
 <button data-a="open" class="btn">Open</button><button data-a="edit">✎ Edit puzzle (cages, lines, givens)</button><button data-a="copy">Copy puzzle code</button><button data-a="ren">Rename</button><button data-a="restart">Restart</button><button data-a="del" class="del">Delete</button><button data-a="x" class="cx">Cancel</button></div>`;
 showModal();$('#mbox').onclick=e=>{const b=e.target.closest('.sheet button');if(!b)return;const a=b.dataset.a;
  if(a==='x'){closeModal();return}
  if(a==='open'){closeModal();openPuzzle(id);return}
  if(a==='edit'){closeModal();openPuzzle(id);setEditing(true);return}
  if(a==='copy'){closeModal();exportDialog(p);return}
  if(a==='ren'){const n=prompt('Puzzle name',p.name);if(n&&n.trim()){p.name=n.trim();saveNow();closeModal();renderList()}return}
  if(a==='restart'){if(confirm(`Restart "${p.name}"? Your digits, notes, colours, letters, ruled-out combos and time will be cleared.`)){Object.assign(p,{v:Array(81).fill(0),cn:Array(81).fill(''),mn:Array(81).fill(''),col:Array.from({length:81},()=>({c:[],b:0})),lt:Array(81).fill(''),bl:Array(81).fill(''),pen:{b:[],x:[],g:[],d:[]},time:0,solved:false});p.cages.forEach(c=>c.elim=[]);(p.arrows||[]).forEach(a=>a.elim=[]);(p.renbans||[]).forEach(r=>r.elim=[]);(p.kropki||[]).forEach(d=>d.elim=[]);(p.xv||[]).forEach(d=>d.elim=[]);(p.rsls||[]).forEach(r=>{r.elim={};r.total=null});(p.zippers||[]).forEach(z=>{z.elim={};z.total=null});p.groups={};p.lineSums={};p.tipReveal=1;if(id===curId){undoS=[];redoS=[];cellCache=Array(81).fill(null)}saveNow();closeModal();renderList()}return}
  if(a==='del'){if(confirm(`Delete "${p.name}"? This can't be undone.`)){if(p.catalog){const h=LS('sdk_catalog_hidden')||[];if(!h.includes(p.catalog)){h.push(p.catalog);SV('sdk_catalog_hidden',h)}}delete DB[id];if(!Object.keys(DB).length){const n=blankPuzzle('Untitled');DB[n.id]=n}if(id===curId){curId=Object.values(DB).sort((a,b)=>b.updated-a.updated)[0].id;P=DB[curId];undoS=[];redoS=[];cellCache=Array(81).fill(null)}saveNow();closeModal();renderList()}return}}}
$('#hCont').onclick=()=>{const p=contPuzzle();if(!p)return;if(p.id!==curId)openPuzzle(p.id);else go('game')};$('#hSel').onclick=()=>go('list');$('#hHelp').onclick=showHelp;
// Back from Select Puzzle always lands on the main menu (history.back when we came from it, so the back gesture stays tidy).
$('#lBack').onclick=()=>{if(navDepth>0&&cameFrom==='home')history.back();else go('home')};
function randomGenSeed(){return String(10000+Math.floor(Math.random()*90000))}
// v65 generator pane: live preview (generated in a Web Worker, stale results ignored), 4 levels, a uniform grid of
// mechanic chips (unimplemented ones greyed with a "soon" note), seed die + mechanics die. Play opens the previewed puzzle.
const GEN_PREFS='sdk_gen_prefs';
const GEN_ALL=[['killer','Killer'],['thermo','Thermo'],['kropki','Kropki'],['xv','XV'],['arrow','Arrow'],['whisper','Whispers'],['renban','Renban'],['parity','Even/odd'],
 ['palindrome','Palindrome'],['rsl','Region sum'],['zipper','Zipper'],['littlekiller','Little killer'],['sandwich','Sandwich'],['between','Between'],['diagonal','Diagonal'],['antiknight','Anti-knight'],['antiking','Anti-king'],['disjoint','Disjoint']];
function genPrefs(){const g=LS(GEN_PREFS)||{};const S=typeof SudokuGen!=='undefined'?SudokuGen:null;
 const ms=S&&S.normMechs?S.normMechs(g.mechs||['killer']):['killer'];
 // v64 stored 'medium'/'hard' for what are now Hard/Nightmare (same puzzles); v65 stores lv:2 with level names.
 let d=g.diff;if(g.lv!==2)d={easy:'easy',medium:'hard',hard:'nightmare'}[d]||'hard';
 return {mechs:ms,diff:['easy','medium','hard','nightmare'].includes(d)?d:'hard'}}
// Small read-only SVG preview (a simplified copy of the board's look; the full board renderer is tied to the live grid).
function genPreviewSVG(g){
 const X=i=>(i%9)*10+5,Y=i=>(i/9|0)*10+5,o=[];
 o.push('<rect width="90" height="90" fill="#fff"/>');
 if(g.parity)g.parity.forEach((m,i)=>{if(m==='o')o.push(`<circle cx="${X(i)}" cy="${Y(i)}" r="3.9" fill="#d9dce1"/>`);else if(m==='e')o.push(`<rect x="${X(i)-3.6}" y="${Y(i)-3.6}" width="7.2" height="7.2" fill="#d9dce1"/>`)});
 const pl=cs=>cs.map(i=>X(i)+','+Y(i)).join(' ');
 for(const t of g.thermos||[]){o.push(`<polyline points="${pl(t.cells)}" fill="none" stroke="#c9ccd3" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(t.cells[0])}" cy="${Y(t.cells[0])}" r="3.9" fill="#c9ccd3"/>`)}
 for(const w of g.whispers||[])o.push(`<polyline points="${pl(w.cells)}" fill="none" stroke="#5ec38a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
 for(const r of g.renbans||[])o.push(`<polyline points="${pl(r.cells)}" fill="none" stroke="#c4a8f0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`);
 for(const a of g.arrows||[]){const c=a.cells,b=c[0],n=c[1],dx=X(n)-X(b),dy=Y(n)-Y(b),L=Math.hypot(dx,dy),sx=X(b)+dx/L*3.8,sy=Y(b)+dy/L*3.8;
  const pts=[sx+','+sy].concat(c.slice(1).map(i=>X(i)+','+Y(i)));const e=c[c.length-1],p=c[c.length-2],ex=X(e)-X(p),ey=Y(e)-Y(p),el=Math.hypot(ex,ey),ux=ex/el,uy=ey/el;
  o.push(`<circle cx="${X(b)}" cy="${Y(b)}" r="3.8" fill="#fff" stroke="#9aa0a9" stroke-width="0.8"/><polyline points="${pts.join(' ')}" fill="none" stroke="#9aa0a9" stroke-width="0.8"/><polyline points="${X(e)-ux*2-uy*1.6},${Y(e)-uy*2+ux*1.6} ${X(e)},${Y(e)} ${X(e)-ux*2+uy*1.6},${Y(e)-uy*2-ux*1.6}" fill="none" stroke="#9aa0a9" stroke-width="0.8"/>`)}
 for(let k=1;k<9;k++){const w=k%3?0.3:0.9,c=k%3?'#b8bec8':'#111827';o.push(`<line x1="${k*10}" y1="0" x2="${k*10}" y2="90" stroke="${c}" stroke-width="${w}"/><line x1="0" y1="${k*10}" x2="90" y2="${k*10}" stroke="${c}" stroke-width="${w}"/>`)}
 const cageOf=Array(81).fill(-1);(g.cages||[]).forEach((c,k)=>c.cells.forEach(i=>cageOf[i]=k));
 for(let i=0;i<81;i++){const k=cageOf[i];if(k<0)continue;const r=i/9|0,c=i%9,x=c*10,y=r*10,d=1.3,s=[];
  if(r===0||cageOf[i-9]!==k)s.push([x+d,y+d,x+10-d,y+d]);if(r===8||cageOf[i+9]!==k)s.push([x+d,y+10-d,x+10-d,y+10-d]);
  if(c===0||cageOf[i-1]!==k)s.push([x+d,y+d,x+d,y+10-d]);if(c===8||cageOf[i+1]!==k)s.push([x+10-d,y+d,x+10-d,y+10-d]);
  for(const q of s)o.push(`<line x1="${q[0]}" y1="${q[1]}" x2="${q[2]}" y2="${q[3]}" stroke="#4b5563" stroke-width="0.35" stroke-dasharray="0.9 0.7"/>`)}
 for(const c of g.cages||[]){const i=Math.min(...c.cells);o.push(`<text x="${(i%9)*10+1.6}" y="${(i/9|0)*10+3.6}" font-size="2.9" fill="#111827" font-family="system-ui,sans-serif">${c.sum}</text>`)}
 for(const d of (g.kropki||[]))o.push(`<circle cx="${(X(d.a)+X(d.b))/2}" cy="${(Y(d.a)+Y(d.b))/2}" r="1.35" fill="${d.t==='b'?'#111827':'#fff'}" stroke="#111827" stroke-width="0.35"/>`);
 for(const d of (g.xv||[])){const x=(X(d.a)+X(d.b))/2,y=(Y(d.a)+Y(d.b))/2;o.push(`<rect x="${x-1.6}" y="${y-1.7}" width="3.2" height="3.4" fill="#fff"/><text x="${x}" y="${y+1.15}" font-size="3.2" text-anchor="middle" font-weight="700" fill="#111827" font-family="system-ui,sans-serif">${d.t.toUpperCase()}</text>`)}
 (g.givens||[]).forEach((v,i)=>{if(v)o.push(`<text x="${X(i)}" y="${Y(i)+2.3}" font-size="6.4" text-anchor="middle" font-weight="600" fill="#111827" font-family="system-ui,sans-serif">${v}</text>`)});
 o.push('<rect x="0.45" y="0.45" width="89.1" height="89.1" fill="none" stroke="#111827" stroke-width="0.9"/>');
 return `<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Puzzle preview">${o.join('')}</svg>`;
}
// Generation runs in a Web Worker (tools/gen_worker.js); a busy worker is terminated when a newer request arrives.
// Without Worker support it falls back to the main thread after a short yield.
let genW=null,genWBusy=false,genWBroken=false;
function genRun(req,cb){
 if(!genWBroken&&typeof Worker!=='undefined'){
  try{
   if(genW&&genWBusy){genW.terminate();genW=null}
   if(!genW){genW=new Worker('tools/gen_worker.js?v='+APP_V);genW.onerror=e=>{e.preventDefault&&e.preventDefault();genWBroken=true;genW=null;genWBusy=false;genRun(req,cb)}}
   genWBusy=true;genW.onmessage=e=>{genWBusy=false;if(e.data&&e.data.id===req.id)cb(e.data.err?null:e.data.g)};
   genW.postMessage(req);return;
  }catch(err){genWBroken=true}
 }
 setTimeout(()=>{let g=null;try{g=SudokuGen.generatePuzzle(req.seed,req.level,req.mechs)}catch(e){}cb(g)},30);
}
function genStop(){if(genW&&genWBusy){genW.terminate();genW=null;genWBusy=false}}
function openGenerate(){
 if(typeof SudokuGen==='undefined'||!SudokuGen.generatePuzzle){toast('Generator failed to load');return}
 const pref=genPrefs();let diff=pref.diff;const on=new Set(pref.mechs);
 const M=SudokuGen.MECHS,LV=SudokuGen.LEVELS,LL=SudokuGen.LEVEL_LABEL;
 $('#mbox').onclick=null;$('#mbox').classList.add('genbox');
 $('#mbox').innerHTML=`<h2>Generate</h2>
 <div class="gtop"><div class="gprev" id="gPrev" aria-live="polite"><div class="gspin" id="gSpin" aria-hidden="true"></div></div>
  <div class="gside"><div class="seedrow"><input id="gSeed" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" spellcheck="false" aria-label="Seed"><button type="button" class="gdie" id="gDice" aria-label="New random seed">🎲</button></div>
  <div class="ginfo" id="gInfo"></div></div></div>
 <div class="diffs four" role="radiogroup" aria-label="Difficulty">${LV.map(d=>`<button type="button" role="radio" data-d="${d}">${LL[d]}</button>`).join('')}</div>
 <div class="mhead"><span class="glabel">Mechanics</span><button type="button" class="gdie sm" id="gMechDice" aria-label="Random mechanics">🎲</button></div>
 <div class="mgrid" role="group" aria-label="Mechanics">${GEN_ALL.map(([m,l])=>M.includes(m)?`<button type="button" class="mchip" data-m="${m}" aria-pressed="false">${l}</button>`:`<button type="button" class="mchip soon" data-m="${m}" aria-disabled="true" data-l="${l}">${l}</button>`).join('')}</div>
 <p class="muted gstat" id="gStatus"></p>
 <div class="r"><button type="button" class="btn sec" id="gCancel">Cancel</button><button type="button" class="btn" id="gGo">Play</button></div>`;
 const save=()=>SV(GEN_PREFS,{mechs:M.filter(m=>on.has(m)),diff,lv:2});
 const paint=()=>{$$('.mgrid .mchip:not(.soon)').forEach(b=>{const v=on.has(b.dataset.m);b.classList.toggle('on',v);b.setAttribute('aria-pressed',v?'true':'false')});$$('.diffs button').forEach(x=>{x.classList.toggle('on',x.dataset.d===diff);x.setAttribute('aria-checked',x.dataset.d===diff?'true':'false')})};
 const dropFocus=()=>{const el=document.activeElement;if(el&&el.id==='gSeed')el.blur()};
 const st=(t)=>{$('#gStatus').textContent=t||''};
 // ---- live preview state
 let reqId=0,timer=0,cur=null,want='',playWhenReady=false,alive=true;
 const recipe=()=>({seed:($('#gSeed').value||'').trim()||'0',level:diff,mechs:M.filter(m=>on.has(m))});
 const keyOf=r=>r.mechs.join('+')+'|'+r.seed.replace(/^0+(?=\d)/,'')+'|'+r.level;
 const spin=v=>{$('#gSpin').classList.toggle('on',v);$('#gPrev').classList.toggle('busy',v)};
 const show=g=>{const old=$('#gPrev').querySelector('svg');if(old)old.remove();$('#gPrev').insertAdjacentHTML('afterbegin',genPreviewSVG(g));
  const n=g.givens.filter(Boolean).length;$('#gInfo').innerHTML=`<b>${esc(LL[g.level]||g.level)}</b> · ${esc(g.mechs.map(m=>SudokuGen.MECH_LABEL[m]).join('+'))}<br>${n} given${n===1?'':'s'}`};
 const run=()=>{clearTimeout(timer);timer=0;const r=recipe();want=keyOf(r);const id=++reqId;spin(true);
  genRun({id,seed:r.seed,level:r.level,mechs:r.mechs},g=>{if(!alive||id!==reqId)return;spin(false);
   if(!g){st('Could not generate that one. Try another seed.');playWhenReady=false;$('#gGo').disabled=false;return}
   cur={key:want,g};show(g);if(playWhenReady)play()})};
 const later=ms=>{clearTimeout(timer);want='';spin(true);timer=setTimeout(run,ms)};
 const play=()=>{
  if(!cur||cur.key!==keyOf(recipe())||timer){playWhenReady=true;$('#gGo').disabled=true;st('Generating…');if(timer||!want||want!==keyOf(recipe()))run();return}
  const g=cur.g,r=parsePuzzle(g.text);if(!r.p){st('Could not open that puzzle. Try another seed.');return}
  const p=r.p;p.generated={seed:g.seed,difficulty:g.level,mechs:g.mechs.slice(),ms:Math.round(g.ms)};
  alive=false;DB[p.id]=p;saveNow();closeModal();openPuzzle(p.id)};
 window._genStop=()=>{alive=false;clearTimeout(timer);genStop();$('#mbox').classList.remove('genbox')};
 $$('.mgrid .mchip').forEach(b=>b.onclick=()=>{dropFocus();
  if(b.classList.contains('soon')){st(b.dataset.l+' is coming soon.');b.classList.add('tapped');b.textContent='Soon';clearTimeout(b._t);b._t=setTimeout(()=>{b.classList.remove('tapped');b.textContent=b.dataset.l},1200);return}
  const m=b.dataset.m;if(on.has(m))on.delete(m);else on.add(m);if(!on.size){on.add('killer');st('At least one mechanic is needed, so Killer is back on.')}else st('');paint();save();later(1000)});
 // Mechanics die: 1–3 of the implemented mechanics, different from the current set.
 $('#gMechDice').onclick=()=>{dropFocus();const was=M.filter(m=>on.has(m)).join();let pick=[];for(let k=0;k<20;k++){const n=1+Math.floor(Math.random()*3);pick=M.slice().sort(()=>Math.random()-0.5).slice(0,n);pick=M.filter(m=>pick.includes(m));if(pick.join()!==was)break}
  on.clear();pick.forEach(m=>on.add(m));st('');paint();save();run()};
 $('#gSeed').value=randomGenSeed();
 // The die never focuses the field, so the iOS keyboard only appears when the field itself is tapped.
 $('#gDice').onclick=()=>{dropFocus();$('#gSeed').value=randomGenSeed();st('');run()};
 $('#gSeed').oninput=()=>{st('');later(700)};
 $('#gSeed').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();dropFocus();run()}};
 $$('.diffs button').forEach(b=>b.onclick=()=>{dropFocus();if(diff===b.dataset.d)return;diff=b.dataset.d;paint();save();st('');run()});
 $('#gCancel').onclick=closeModal;
 $('#gGo').onclick=()=>{dropFocus();save();play()};
 paint();
 showModal({pinTop:true});
 run();
}
if($('#bGen'))$('#bGen').onclick=openGenerate;

// ---------- ☰ menu (v42): Tips, Help, Main menu, Visuals (same button style) ----------
function openMenu(){$('#mTips').disabled=!(P.tips&&P.tips.length);if($('#mEdit'))$('#mEdit').textContent=editing?'✓ Done editing':'✎ Edit puzzle';$('#menu').classList.remove('hidden');$('#bMenu').setAttribute('aria-expanded','true')}
// v28 CR3: tips from the puzzle text ("tip <text>" lines), one at a time; Prev/Next only when there is one.
function openTips(n){const T=P.tips||[];if(!T.length)return;
 P.tipReveal=Math.max(1,Math.min(P.tipReveal||1,T.length));
 const max=P.tipReveal-1;
 if(n==null)n=max;n=Math.max(0,Math.min(n,max));
 const hasPrev=n>0,canReveal=P.tipReveal<T.length&&n===max,hasNext=n<max;
 const nextLabel=canReveal?'Reveal next tip':'Next ›';
 $('#mbox').innerHTML=`<h2>TIPS</h2><div class="muted" id="tipN">Tip ${n+1} of ${T.length}${P.tipReveal<T.length?` · ${P.tipReveal} revealed`:''}</div><p id="tipTxt" style="font-size:17px;line-height:1.45;margin:10px 0 14px">${esc(T[n])}</p>
 <div class="r">${hasPrev?'<button class="btn sec" id="tPrev">‹ Prev</button>':''}${(hasNext||canReveal)?`<button class="btn sec" id="tNext">${nextLabel}</button>`:''}<button class="btn" id="mClose">Close</button></div>`;
 showModal();$('#mClose').onclick=closeModal;
 if(hasPrev)$('#tPrev').onclick=()=>openTips(n-1);
 if(hasNext)$('#tNext').onclick=()=>openTips(n+1);
 else if(canReveal)$('#tNext').onclick=()=>{P.tipReveal=Math.min(T.length,(P.tipReveal||1)+1);save();openTips(P.tipReveal-1)}}
function closeMenu(){$('#menu').classList.add('hidden');$('#bMenu').setAttribute('aria-expanded','false')}
function visOpen(){return !$('#visuals').classList.contains('hidden')}
function optOpen(){return $('#options')&&!$('#options').classList.contains('hidden')}
function syncOptionsUI(){
 $$('#oCheckSeg button').forEach(b=>{const on=b.dataset.chk===optCheck;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false')});
 const cn=$('#oCheckNote');
 if(cn){
  if(optCheck==='off')cn.textContent='No error flagging — any placed digit acts as valid.';
  else if(optCheck==='rules')cn.textContent='Flags digits that break row, column, box or variant rules.';
  else cn.textContent=hasSolution()?'Checks placed digits against the puzzle’s solution.':'Checks placed digits against the solution (falls back to Rules when a puzzle has no stored solution).';
 }
 const sw=$('#oAutoUnsel');
 if(sw){sw.classList.toggle('on',optAutoUnsel);sw.setAttribute('aria-checked',optAutoUnsel?'true':'false')}
 const an=$('#oAutoNote');
 if(an)an.textContent=optAutoUnsel?'Unselects valid placed digits (and exits Multi) so highlight buttons are ready.':'Keeps placed digits selected without highlighting — tap once to unselect.';
}
function openOptions(){
 closeMenu();syncOptionsUI();
 const gr=$('#gridWrap').getBoundingClientRect(),gap=8;
 document.documentElement.style.setProperty('--vis-top',Math.round(gr.bottom+gap)+'px');
 $('#options').classList.remove('hidden')}
function closeOptions(){if($('#options'))$('#options').classList.add('hidden')}
function syncVisSliders(){
 $('#vCnDark').value=vis.cnDark;$('#vCnDarkVal').textContent=vis.cnDark;
 $('#vCnOut').value=vis.cnOut;$('#vCnOutVal').textContent=vis.cnOut;
 $('#vMnDark').value=vis.mnDark;$('#vMnDarkVal').textContent=vis.mnDark;
 $('#vMnOut').value=vis.mnOut;$('#vMnOutVal').textContent=vis.mnOut;
 $('#vMarkOutA').value=vis.markOutA;$('#vMarkOutAVal').textContent=vis.markOutA+'%';
 $('#vCageDark').value=vis.cageDark;$('#vCageDarkVal').textContent=vis.cageDark;
 $('#vLine').value=vis.line;$('#vLineVal').textContent=vis.line;
 $('#vValOut').value=vis.valOut;$('#vValOutVal').textContent=vis.valOut;
 if($('#vLetSize')){$('#vLetSize').value=vis.letSize;$('#vLetSizeVal').textContent=vis.letSize+'%'}
 const ko=vis.koMargin||0;$('#vKo').value=ko;$('#vKoVal').textContent=(ko>0?'+':'')+ko+'%';
 const k=Math.round(uiK*100);$('#kSlider').value=k;$('#kVal').textContent=k}
function openVisuals(){
 closeMenu();syncVisSliders();
 const grid=$('#gridWrap').getBoundingClientRect(),gap=8;
 document.documentElement.style.setProperty('--vis-top',Math.round(grid.bottom+gap)+'px');
 $('#visuals').classList.remove('hidden')}
function closeVisuals(){$('#visuals').classList.add('hidden')}
$('#bMenu').onclick=()=>{if(visOpen())closeVisuals();else if(optOpen())closeOptions();else if($('#menu').classList.contains('hidden'))openMenu();else closeMenu()};
if($('#options'))$('#options').addEventListener('click',e=>{if(e.target.id==='options')closeOptions()});
if($('#mOptions'))$('#mOptions').onclick=openOptions;
if($('#oDone'))$('#oDone').onclick=closeOptions;
$$('#oCheckSeg button').forEach(b=>b.onclick=()=>setOptCheck(b.dataset.chk));
if($('#oAutoUnsel'))$('#oAutoUnsel').onclick=()=>setOptAutoUnsel(!optAutoUnsel);
$('#menu').addEventListener('click',e=>{if(e.target.id==='menu')closeMenu()});
$('#visuals').addEventListener('click',e=>{if(e.target.id==='visuals')closeVisuals()});
$('#mVisuals').onclick=openVisuals;
$('#vDone').onclick=closeVisuals;
// v92: Copy settings - compact JSON of all Visuals values, for sending tuning data
function visSettingsText(){const o={};for(const k of [...VIS_KEYS,'markOutA','letSize','koMargin'])o[k]=vis[k];o.contrast=Math.round(uiK*100);return `Sudoku Visuals (v${APP_V}): `+JSON.stringify(o)}
function copyTextFallback(t){const ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';document.body.appendChild(ta);
 const sel=document.getSelection(),saved=sel&&sel.rangeCount?sel.getRangeAt(0):null;ta.focus();ta.select();ta.setSelectionRange(0,t.length);let ok=false;try{ok=document.execCommand('copy')}catch(e){}
 ta.remove();if(saved&&sel){sel.removeAllRanges();sel.addRange(saved)}return ok}
let visCopyT=0;
$('#bVisCopy').onclick=async()=>{const t=visSettingsText(),btn=$('#bVisCopy');let ok=false;
 try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(t);ok=true}}catch(e){}
 if(!ok)ok=copyTextFallback(t);
 btn.textContent=ok?'Copied ✓':'Copy failed';clearTimeout(visCopyT);visCopyT=setTimeout(()=>{btn.textContent='Copy settings'},1500)};
let visResetT=0;
$('#vReset').onclick=()=>{vis={...VIS_DEF};uiK=K_DEF;syncVisSliders();applyVisuals(true);saveVis();
 const btn=$('#vReset');btn.textContent='Reset ✓';clearTimeout(visResetT);visResetT=setTimeout(()=>{btn.textContent='Reset'},1500)};
function bindVis(id,key){$('#'+id).addEventListener('input',e=>{vis[key]=+e.target.value;$('#'+id+'Val').textContent=e.target.value;applyVisuals(true);saveVis()})}
bindVis('vCnDark','cnDark');bindVis('vCnOut','cnOut');bindVis('vMnDark','mnDark');bindVis('vMnOut','mnOut');
bindVis('vCageDark','cageDark');bindVis('vLine','line');bindVis('vValOut','valOut');
$('#vMarkOutA').addEventListener('input',e=>{vis.markOutA=+e.target.value;$('#vMarkOutAVal').textContent=e.target.value+'%';applyVisuals(true);saveVis()});
if($('#vLetSize'))$('#vLetSize').addEventListener('input',e=>{vis.letSize=+e.target.value;$('#vLetSizeVal').textContent=e.target.value+'%';applyVisuals(true);saveVis()});
$('#vKo').addEventListener('input',e=>{vis.koMargin=+e.target.value;$('#vKoVal').textContent=(vis.koMargin>0?'+':'')+vis.koMargin+'%';applyVisuals(true);saveVis()});
$('#kSlider').addEventListener('input',e=>{uiK=+e.target.value/100;$('#kVal').textContent=e.target.value;applyContrast();saveVis()});
$('#mHelp').onclick=()=>{closeMenu();showHelp()};$('#mTips').onclick=()=>{closeMenu();openTips()};$('#mHome').onclick=()=>go('home');if($('#mEdit'))$('#mEdit').onclick=()=>{closeMenu();setEditing(!editing)};
$('#bNew').onclick=()=>{const n=prompt('Name for the new puzzle','Puzzle '+(Object.keys(DB).length+1));if(n===null)return;const p=blankPuzzle(n.trim()||'Untitled');DB[p.id]=p;openPuzzle(p.id);setEditing(true)};
$('#bPaste').onclick=()=>{
 $('#mbox').innerHTML=`<h2>Paste puzzle</h2><p class="muted" style="font-size:14px;margin:4px 0 8px">Paste the code Dev gave you (starts with <b>SUDOKU v1</b>).</p><textarea id="pIn" placeholder="SUDOKU v1\nname ...\ngivens ...\ncage 21 r1c1 r1c2 ..."></textarea><div id="pErr" class="err"></div>
 <div class="r"><button class="btn sec" id="pClip">Paste from clipboard</button><button class="btn" id="pGo">Import</button></div><div class="r"><button class="btn sec" id="pX">Cancel</button></div>`;
 showModal();$('#pX').onclick=closeModal;
 $('#pClip').onclick=async()=>{try{$('#pIn').value=await navigator.clipboard.readText()}catch(e){$('#pErr').textContent='Clipboard not available — long-press in the box and choose Paste.'}};
 $('#pGo').onclick=()=>{const r=parsePuzzle($('#pIn').value);if(!r.p){$('#pErr').textContent=r.errs.join('\n');return}
  const hard=r.errs.filter(x=>!x.startsWith('Note:'));if(hard.length&&!confirm('Some lines had problems:\n\n'+hard.join('\n')+'\n\nImport anyway?'))return;
  DB[r.p.id]=r.p;closeModal();openPuzzle(r.p.id);const notes=r.errs.filter(x=>x.startsWith('Note:'));if(notes.length)toast(notes[0].slice(6))}};
function exportDialog(p){
 $('#mbox').innerHTML=`<h2>Copy “${esc(p.name)}”</h2><div class="r"><button class="btn" id="xP">Copy puzzle</button><button class="btn" id="xS">Copy with progress</button></div><textarea id="xOut" readonly></textarea><div class="r"><button class="btn sec" id="xX">Close</button></div>`;
 showModal();$('#xX').onclick=closeModal;
 const go=async st=>{const t=exportPuzzle(p,st);$('#xOut').value=t;try{await navigator.clipboard.writeText(t);toast('Copied')}catch(e){$('#xOut').select();toast('Select all and copy')}};
 $('#xP').onclick=()=>go(false);$('#xS').onclick=()=>go(true);$('#xOut').value=exportPuzzle(p,false)}

// ---------- Help (☰ menu and main menu) ----------
// One entry per section. To document a new element (arrows, kropki…), add an object to HELP_ELEMENTS;
// app controls live in HELP_CONTROLS. Each body is a small HTML string.
const HELP_ELEMENTS=[
 {id:'rules',title:'Sudoku rules',body:`<p>Place 1–9 once in every row, column and 3×3 box.</p>`},
 {id:'chaos',title:'Chaos Construction',body:`<p>Instead of 3×3 boxes, divide the grid into nine orthogonally connected 9-cell regions. Place 1–9 once in every row, column and region. Use the <b>Pen</b> tool to sketch region borders and red edge crosses (× for edges that stay in the same region); drawn lines are pure notes and never spoil your deductions.</p>`},
 {id:'cage',title:'Killer cages',body:`<p>A dashed outline is a <b>cage</b>. Its digits add up to the small number in its top-left corner, and no digit repeats inside a cage.</p><p>Σ Combos lists every set of different digits that makes the sum. Tap a combo to rule it out; nothing is crossed out for you.</p>`},
 {id:'45',title:'Uncaged sums and the rule of 45',body:`<p>Every row, column and box adds up to <b>45</b>. If a box's other cells are all in cages that stay inside it, the leftover cells must make 45 minus those cages. Double-tap an uncaged cell to select that leftover group and see its sum.</p><p>You can also select 2+ cells in one row, column or box (or part of a cage) and type a sum for them with Σ. The status line shows the total and how far it is from a multiple of 45.</p>`},
 {id:'kropki',title:'Kropki dots',body:`<p>A dot on the line between two cells links their digits.</p><ul><li><span class="hdots"></span> <b>White</b>: the digits are <b>consecutive</b> (differ by 1), e.g. 4 and 5.</li><li><span class="hdots b"></span> <b>Black</b>: one digit is <b>double</b> the other, e.g. 3 and 6. Possible pairs: 1–2, 2–4, 3–6, 4–8.</li><li>1 and 2 fit either colour.</li></ul><p>Usually <b>not all dots are given</b>: a missing dot tells you nothing. If a puzzle says <b>all dots are given</b>, two neighbours with no dot can be neither consecutive nor double.</p><p>Tips: 9 can't be on a black dot, and 5 or 7 only pair with 1 less or 1 more. A dot turns red when the digits beside it break its rule.</p><p>Select exactly the two cells beside a dot and press <b>Σ Pairs</b> to list its pairs (white: 12 23 34 45 56 67 78 89; black: 12 24 36 48). Tap a pair to cross it out.</p>`},
 {id:'thermo',title:'Thermometers',body:`<p>A grey line with a round <b>bulb</b> is a thermometer. Digits must <b>strictly increase</b> from the bulb to the far end, so no digit repeats on a thermo.</p><p>A thermo with a <b>dashed white stripe</b> down its middle is a <b>slow thermo</b>: digits <b>never decrease</b> from the bulb, so a digit may repeat on the next cell, but only when the two cells don't share a row, column or box. In a puzzle file: <code>thermo slow BULB r1c2 …</code>; in the editor the thermo tab has a <b>Slow</b> toggle.</p><p>On a 4-cell thermo the bulb can only be 1–6 and the tip 4–9. Select a thermo (or one uncaged cell on it) and press Σ to see each cell's possible range, narrowed by digits you've placed. Digits that break the order turn red.</p><p>When a thermo runs along a <b>region-sum line</b> (same cells), Σ opens one <b>thermo region</b> sheet instead: step the total (only totals that fit the thermo order are offered), and each segment lists its sets with the ones that can't fit greyed, plus each cell's possible digits.</p>`},
 {id:'arrow',title:'Arrows',body:`<p>A grey <b>circle</b> with a line and an arrowhead is an arrow. The digits along the line (the <b>shaft</b>) <b>add up to the digit in the circle</b>. A forked arrow has several shafts; <b>each sums to the circle on its own</b>.</p><p>Digits can repeat on an arrow unless the cells share a row, column, box (not in Chaos Construction) or cage. A 2-cell oval circle is read as a 2-digit number.</p><p>Select an arrow and press Σ for each circle value and the shaft sets that make it. Tap a value or a set to cross it out. Nothing is crossed out for you.</p>`},
 {id:'whisper',title:'German whispers',body:`<p>A thick <b>green line</b> is a German whisper. Any two cells <b>next to each other on the line</b> must differ by <b>at least 5</b>.</p><ul><li><b>5</b> can never be on a whisper (nothing is 5 away from it).</li><li>So digits alternate <b>low</b> (1–4) and <b>high</b> (6–9) along the line.</li><li><b>4</b> only fits next to 9, and <b>6</b> only next to 1 — so a 4 or 6 can't sit between two cells that see each other.</li><li>Digits can repeat on a whisper if sudoku rules allow.</li></ul><p>Select a whisper (or one uncaged cell on it) and press Σ to see the digits each cell can take, given the digits already placed on the line. Neighbours that break the rule turn red.</p>`},
 {id:'between',title:'Between lines',body:`<p>A thin <b>grey line</b> with a hollow <b>circle</b> at each end is a between line. Every digit on the line (not the circles) lies <b>strictly between</b> the two circle digits — e.g. circles 2 and 7 allow only 3, 4, 5, 6 on the line.</p><ul><li>Either circle can be the low one.</li><li>The circles are never equal, and differ by at least 2.</li><li>Digits can repeat on the line where sudoku allows; cells in the same row, column or box need different digits, so a long line in one box forces a wide gap.</li><li>Σ on a between line (or one cell on it) shows each cell's options.</li><li>Where a circle is also an <b>arrow's circle</b>, the cell gets <b>one shared ring</b>: the between line stops at the arrow's ring, and that digit is both the arrow total and the line's end.</li></ul>`},
 {id:'renban',title:'Renban lines',body:`<p>A thick <b>pink-purple line</b> is a renban. Its digits are a set of <b>consecutive</b> digits in <b>any order</b>, with <b>no repeats</b> — e.g. a 3-cell renban could be 4 6 5, but not 4 6 7 or 3 3 4.</p><p>An <b>out-of-order renban</b> (puzzle line <code>renban ooo …</code>) is drawn with a <b>dashed white stripe</b> down the middle of the pink line. It adds one more rule: along the line the digits must <b>not</b> run straight up or straight down, so on a 3-cell line the middle cell is the smallest or the largest (4 2 3 and 3 5 4 are fine, 3 4 5 and 5 4 3 are not). The puzzle's rules say when it applies.</p><ul><li>A renban of length n spans exactly n−1: if 2 and 6 are on a 5-cell renban it must be 23456.</li><li>Long renbans must contain the middle digits: a 5-cell renban always has 5; a 6-cell one always has 4, 5 and 6.</li><li>Cells on a renban that see each other in a box often decide which end of the run goes where.</li></ul><p>Select a renban (or one uncaged cell on it) and press Σ to list every possible run. Tap a run to cross it out yourself; runs that don't contain a digit already placed on the line go grey. Repeats or digits too far apart turn the line red.</p>`},
 {id:'parity',title:'Odd and even cells',body:`<p>A grey <b>circle</b> is <b>odd</b> (1, 3, 5, 7 or 9). A grey <b>square</b> is <b>even</b> (2, 4, 6 or 8). These are the usual SudokuPad shapes.</p><p>Select a marked cell and press Σ for a one-line reminder. There are no combinations to cross out — it's that simple. A placed digit that breaks the mark turns red.</p>`},
 {id:'xv',title:'X and V pairs',body:`<p>An <b>X</b> on the line between two cells means they <b>sum to 10</b> (pairs 1–9, 2–8, 3–7, 4–6). A <b>V</b> means they <b>sum to 5</b> (1–4 or 2–3).</p><p>Usually <b>not all X and V are given</b>: a missing letter tells you nothing. Only if the rules say <b>all X and V are given</b> (a negative constraint) do two neighbours with no letter become a clue — they can't sum to 10 or 5 (or just 10, or just 5, if only one type is fully given).</p><p>Select the two cells and press <b>Σ Pairs</b> to list the options, like a two-cell cage of 10 or 5. Tap a pair to cross it out. The letter turns red when the digits break the rule.</p>`},
 {id:'rsl',title:'Region-sum lines',body:`<p>A thick <b>cyan line</b> is a region-sum line. <b>Box borders</b> split the line into <b>segments</b>, and the digits on <b>each segment of a line have the same sum</b>. Different lines may have different sums.</p><ul><li>If a line leaves a box and later comes back, that later visit is a <b>new</b> segment.</li><li>A 1-cell segment means that digit <b>is</b> the common sum of the other segments — so a 3-cell partner must be at least 6.</li><li>A 2-cell line with one cell in each of two boxes forces the two digits to be <b>equal</b>.</li><li>Digits can repeat on the line if sudoku rules allow.</li></ul><p>Select a region-sum line (or one uncaged cell on it) and press Σ. Type the common sum at the top to list each segment's combinations; a total that a segment's cell count can't make is flagged. Tap a set to cross it out — crossings apply to that segment only, are remembered per sum, and are saved with the puzzle. Segments that can't share a sum turn the line red.</p>`},
 {id:'zipper',title:'Zipper lines',body:`<p>A thin <b>lavender line</b> with a centre spot is a zipper. Pairs of cells the same distance from the centre sum to the <b>same total</b>; on an odd-length line that total is the <b>centre digit</b>.</p><p>Select a zipper line and press Σ. Type or step the total to list each pair's combinations. Crossing a set applies to that pair only. Nothing is crossed out automatically.</p>`},
 {id:'diagonal',title:'Diagonal',body:`<p>When a puzzle has the <b>diagonal</b> rule, a thin <b>blue line</b> runs corner to corner across the grid, and every digit on that diagonal is different, so it holds <b>1–9 once each</b>, just like a row. Some puzzles mark one diagonal (↘ from r1c1 to r9c9, or ↗ from r9c1 to r1c9); an <b>X-sudoku</b> marks both. A <b>⤡</b>, <b>⤢</b> or <b>✕</b> badge sits beside Σ (tap it for the rules panel) and the status line says <b>diagonal</b>.</p><p>The line sits <b>under</b> the digits and pencil marks, so it never hides them. Two equal digits on a marked diagonal both turn red. Placing a digit also clears that pencil mark from the rest of its diagonal, and with a number highlighted, cells on its diagonal darken as places it can't go.</p><p>In the editor, the <b>Diagonal</b> button on the Dots tab cycles off → ↘ → ↗ → both. In a puzzle file the rule is one line: <code>diagonal</code> (both), <code>diagonal down</code> (r1c1–r9c9) or <code>diagonal up</code> (r9c1–r1c9).</p>`},
 {id:'antiknight',title:'Anti-knight',body:`<p>When a puzzle has the <b>anti-knight</b> rule, a small <b>♞</b> badge sits beside Σ and the status line says <b>anti-knight</b>. Two cells a chess <b>knight's move</b> apart (two steps one way and one step sideways) may <b>not</b> hold the same digit. Tap the badge to open a panel that lists every rule that applies to the whole grid, with a short description of each. Nothing is drawn on the grid; if two equal digits are a knight's move apart, both turn red like any other clash.</p><p>In a puzzle file the rule is one line: <code>antiknight</code>.</p>`},
 {id:'quad',title:'Quadruples',body:`<p>A <b>white circle</b> on the corner where four cells meet is a quadruple. Every digit written in it appears <b>at least once</b> in those four cells. A digit written twice appears twice, so the two copies sit on a diagonal of the 2×2 (equal digits can't share a row or column).</p><p>The other cells around the circle can hold any digits. Select the four cells (double-tap one of them) and press Σ to see where each circle digit can still go. A circle turns red when there's no longer room for its digits.</p>`},
 {id:'nabner',title:'Nabner lines',body:`<p>A <b>golden line</b> is a Nabner line. No two digits <b>anywhere</b> on it may be <b>equal</b> or <b>consecutive</b> in value, even when they are not neighbours on the line. For example, if a 5 is on a Nabner line, that line cannot hold another 5, a 4 or a 6.</p><p>So the digits on a Nabner line are spaced at least 2 apart in value: a 4-cell line needs four such digits, and no Nabner line can be longer than 5 cells (1 3 5 7 9 or 2 4 6 8). Two placed digits on the line that are equal or consecutive turn the line and those digits red.</p>`},
 {id:'entropic',title:'Entropic lines',body:`<p>A thick <b>orange line</b> is an entropic line. Any <b>three consecutive cells</b> along it contain one <b>low</b> digit (1–3), one <b>middle</b> digit (4–6) and one <b>high</b> digit (7–9). Digits may repeat on the line if sudoku allows it.</p><p>So cells three apart on the line are always in the same band: the line repeats a pattern such as low–high–middle, low–high–middle…</p><p>Select an entropic line and press Σ to see its three groups (every third cell) and which band each group is known to be. Two placed digits from the same band within three cells turn the line red.</p>`},
 {id:'palindrome',title:'Palindrome lines',body:`<p>A thick <b>grey line</b> is a palindrome. Digits along it read the <b>same forwards and backwards</b>: cells the same distance from the ends are equal. An odd-length line has a free centre cell.</p><p>A palindrome may also be another kind of line (for example a region-sum line). The app draws it as a palindrome; open Σ on it for the pairs, and use <b>Also a region-sum line</b> if you want that sheet.</p><p>Select a palindrome and press Σ to see each pair. There are no combinations to cross out. Mismatched placed digits turn the line red.</p>`},
];
const HELP_CONTROLS=[
 {id:'select',title:'Selecting cells',body:`<ul><li><b>Tap</b> a cell to select just that cell (and clear any other selected cells). Tap it again (after a short pause) to deselect.</li><li><b>Double-tap</b> selects the whole top-priority mechanic covering that cell (cage, then thermo, arrow, whisper, renban, palindrome, entropic line, region-sum line, zipper, quadruple, then the box). Each further double-tap on the same cell, even after a pause, cycles to the next mechanic, then back to the first. If the cell holds a <b>big letter</b> (e.g. E), the first double-tap selects every cell with that letter (so you can replace them all with a number), and further double-taps cycle through the cage/box groups. Tapping a different cell starts the cycle again.</li><li>If the cell is not in a cage, the uncaged cells of its box are in the cycle too, just before the whole box.</li><li>A single tap is instant — it is not delayed to see whether a double-tap is coming.</li><li><b>Drag</b> to select several cells, or turn on <b>Multi</b> to add/remove cells with taps (in Multi, double-tap still adds or removes a group, as before).</li><li>While <b>Multi</b> is on, the number highlight is <b>locked</b>: selecting cells won't change it. To change it, clear the selection (tap the status line) and tap a number key; tap the same key to turn it off.</li><li>Tap the status line to clear the selection.</li></ul>`},
 {id:'modes',title:'Digit, Corner, Centre, Colour, ABC',body:`<p>Pick a mode, then a number. Digit places a value; Corner and Centre add pencil marks; Colour paints cells. Placing a digit clears that digit's marks from the same row, column, box, cage and thermo.</p><p><b>Corner marks</b> are packed by how many there are, in sorted order (letters A–I first, then 1–9): one sits top-left; two top-left and top-right; three across the top; a fourth goes bottom-left, a fifth bottom-right, a sixth bottom-middle, a seventh middle-left and an eighth middle-right, so the centre stays clear for centre marks. More than eight shrink to fit around the edge. In a cage's top-left cell the top row moves right of the cage total.</p><p>With cells selected, <b>double-tap Centre</b> while Centre is already on to move every corner mark into the centre marks (a single undo). A tap when Centre is not already on just switches mode. With nothing selected, the number keys <b>highlight</b> that number. Tap the key again to clear.</p>`},
 {id:'look',title:'Selection vs highlight',body:`<ul><li><b>Selected</b> cells get a navy outline drawn on the grid lines around the selection, and turn slightly brighter. Every unselected cell also darkens a little.</li><li><b>Highlighted</b> cells (holding the number, or a pencil mark of it — shown as an amber chip) have no border; every other cell darkens a little, and cells where the number can't go darken a bit more.</li><li>A cell that is both keeps the border and isn't darkened.</li><li>A cell that is neither selected nor highlighted gets both darkenings, so the three kinds stay easy to tell apart.</li><li><b>☰ → Visuals</b> opens a pane of sliders (mark darkness and outlines, letter-tile size, cage darkness, line strength, line knockout margin, placed-digit outlines, and UI contrast) so you can tune how the grid looks. The pane stays below the grid and updates it live.</li></ul>`},
 {id:'rulescard',title:'Rules card',body:`<p>The button just left of Σ opens the puzzle's <b>rules card</b>: the puzzle name, <b>by</b> the author (or <b>Generated</b> for puzzles made by the generator; pasted or new puzzles have no byline), then the rules in plain English — “Normal sudoku rules apply.” and one sentence for each kind of clue in the puzzle.</p><p>The button always shows <b>i</b>, followed by the whole-grid rule icon(s) (✕ ⤡ ⤢ ♞) when the puzzle has any (e.g. <b>i ⤡</b>). A puzzle file can set <code>author NAME</code> and <code>rules TEXT</code> (the author's own wording, used instead of the app's summary); in the editor they're on the <b>Info</b> tab.</p>`},
 {id:'colour',title:'Colours and letters',body:`<p>In Colour mode (the colour-pie button) each key has a <b>+</b> half and a <b>−</b> half. + adds a colour (up to <b>4</b> per cell, drawn as pie wedges); + on a colour already there makes it 2/3 of the cell. − shrinks or removes it. <b>Double-tap</b> a cell that is <b>one solid colour</b> to <b>select</b> every cell that is <b>fully</b> that colour; cells with only <b>part</b> of it are <b>highlighted</b>.</p><p><b>ABC</b> flips the keys between <b>1–9</b> and <b>A–I</b> (the Digit, Corner and Centre icons change to A, A B C and AB). Letters work like digits in every entry mode: Digit places a big letter (drawn in teal), Corner and Centre add letter pencil marks, listed before the numbers. Placing a big letter clears that letter from the corner and centre marks of its row, column, box and cage. Big letters don't count towards % complete or the solved check, and the same big letter twice in a row, column or box shows red. Tap ABC again to go back to 1–9; tapping it in Colour mode returns to your last entry mode with A–I on. Selecting a cell with a big letter, or tapping a letter key with no cell selected, <b>highlights</b> that letter everywhere, just like a number: other cells with the same big letter, and its corner and centre marks. Double-tap works the same on a big letter as on a digit. Erase, undo and redo treat letters like digits, and letters are saved with the puzzle. (Letters from older versions became corner letters.)</p>`},
 {id:'sigma',title:'Σ Combos and Total',body:`<p>Σ works on: one cell in a cage (the whole cage), an uncaged box group, 2+ cells all in one cage, row, column or 3×3 box (type their sum; a whole row, column or box is 45), a thermo (ranges), an arrow (circle values and shaft digits), a whisper (each cell's possible digits), a renban (the possible runs), a region-sum line (type the common sum and list each segment's combinations; on a line that is also a thermometer, the thermo region sheet filters the totals and sets by the thermo order), a palindrome (the equal pairs), an entropic line (its three band groups), a quadruple's four cells (where each circle digit can go), a zipper line (type the common total and list each pair's combinations), or the two cells of a kropki dot or an X/V (the possible pairs), or a cell with an odd/even mark (a one-line reminder). Every Σ pane starts with a short description of the mechanic. The Σ button names what it will show (Combos, Ranges, Sums, Digits, Runs, Pairs, Odd, Even), and the status line uses the same label when there isn't already a known total. If a selection exactly matches a mechanic (one odd/even cell, both cells of an X/V, a whole cage or line), that mechanic's pane opens; otherwise the usual priority applies.</p>`},
 {id:'test',title:'Test',body:`<p>For puzzles that come with a solution, select cells with centre marks and press <b>Test</b>: a green ✓ means the right digit is among the marks, a red ✕ means it's missing. Wrong placed digits also show red.</p>`},
 {id:'generator',title:'Generate puzzle',body:`<p><b>Select Puzzle → Generate</b> builds a killer-cage puzzle on your phone from a seed. The same seed and difficulty always give the same puzzle. Difficulty (Easy / Medium / Hard) is a rough guide: it changes typical cage size and how many given digits remain. Type a seed, or tap the dice to fill a new random number. Generated puzzles have a known solution, so Test and the greyed-out completed-digit keys work. This is a first prototype — cages only, no other variants, and no authored tips beyond a line naming the seed.</p>`},
 {id:'pen',title:'Pen tool & Multi mode',body:`<p>Tap the <b>Pen</b> icon in the mode bar to sketch region borders, red edge crosses (×) or short <b>green links</b> (━ across an edge, marking two cells in the same region) along interior cell edges. Tapping <b>Pen</b>, <b>Colour</b> or <b>ABC</b> again turns it off, and you can switch straight from any mode to any other. While Pen is on, a teal frame around the grid shows that touching the grid draws. Tap an edge to toggle, or drag smoothly — starting on an empty edge draws the whole stroke, while starting on an existing mark erases. Each stroke is one Undo step, and <b>Clear pen</b> clears all drawn marks.</p><p><b>Multi</b> sits in the right-hand tool column (and changes the selection outline to amber when ON). You can also <b>press and hold</b> any cell to toggle Multi mode without moving your thumb. When Multi is off, a press doesn't change the selection until you lift your finger, so holding on a cell of a selected group keeps the whole group and turns Multi on — then tap more cells to add them.</p>`},
 {id:'other',title:'Timer, test, edit, menus',body:`<p>Tap the timer to pause. <b>✓</b> in the top-right tests selected cells' centre marks against the solution, and on Chaos Construction puzzles it also checks your drawn borders and green links touching the selected cells (right ones flash green, wrong ones red). <b>Double-tap</b> a cell inside an area fully enclosed by region borders (given or drawn, any size, with no loose lines inside) to select that whole area. <b>☰ → Edit puzzle</b> opens the editor for cages, thermos, arrows, whispers, between lines, renbans (the ⇄ Out of order button switches a renban to out-of-order), region-sum lines, zipper lines, palindromes, entropic lines, quadruples, dots, odd/even, givens and Info (author and rules wording for the rules card). In the Arrows tab, tap the circle then the shaft cells in order; with an arrow selected, <b>Add shaft</b> adds another shaft from the same circle (a fork). In the Dots tab, tap the line between two cells to cycle no mark → white → black → X → V → none.</p><p><b>☰</b> has Visuals, Tips, Help and Main menu. <b>Tips</b> shows the puzzle's hints one at a time, revealed progressively (opening, then middle, then the key breakthrough). Use <b>Reveal next tip</b> when you want the next one; Prev/Next walk through the ones you have already revealed. The button is greyed out when the puzzle has none. In a puzzle code each hint is a line <code>tip your text</code>, in order. The app opens on the main menu: <b>Continue</b> (only when your last puzzle is started and not solved; it shows the name and time and resumes exactly where you left off) and <b>Select Puzzle</b>. Select Puzzle lists every puzzle (newest first; tap one to open; <b>⋯</b> to edit, copy its code, rename, restart or delete) and has <b>Generate</b>, <b>Paste</b> (a puzzle code) and <b>Create</b> (a blank puzzle in the editor) at the top. <b>☰ → Main menu</b> goes back to it from a game.</p>`},
];
function showHelp(){
 const sec=h=>`<details class="hs" id="help-${h.id}"><summary>${esc(h.title)}</summary><div class="hb2">${h.body}</div></details>`;
 $('#mbox').innerHTML=`<h2>Help</h2><div class="hgrp">Puzzle elements</div>${HELP_ELEMENTS.map(sec).join('')}<div class="hgrp">Using the app</div>${HELP_CONTROLS.map(sec).join('')}<div class="r"><button class="btn" id="hClose">Close</button></div>`;
 $('#mbox').classList.add('help');showModal();$('#hClose').onclick=closeModal}

// ---------- Keyboard (handy on a Mac/iPad keyboard) ----------
document.addEventListener('keydown',e=>{if(!$('#celeb').classList.contains('hidden')){if(e.key==='Escape'){e.preventDefault();endCeleb()}return}if(e.key==='Escape'&&visOpen()){e.preventDefault();closeVisuals();return}if(e.key==='Escape'&&optOpen()){e.preventDefault();closeOptions();return}if(e.key==='Escape'&&!$('#menu').classList.contains('hidden')){e.preventDefault();closeMenu();return}if(!$('#modal').classList.contains('hidden')||curScreen!=='game'||!$('#menu').classList.contains('hidden')||visOpen()||optOpen())return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
 if(e.key==='Escape'&&!editing){e.preventDefault();sel.clear();numSel=0;render();return}
 if(/^[1-9]$/.test(e.key)&&!editing){pressDigit(+e.key);return}
 if((e.key==='Backspace'||e.key==='Delete')&&!editing){erase();return}
 const m={z:'v',x:'c',c:'m',v:'k',p:'p'}[e.key];if(m&&!editing){mode=m;if(mode==='p'){sel.clear();colHl=0}renderControls();renderSel();return}
 if(e.key==='b'&&!editing){tapAbc();return}
 const mv={ArrowUp:-9,ArrowDown:9,ArrowLeft:-1,ArrowRight:1}[e.key];if(mv&&sel.size){e.preventDefault();let i=[...sel].pop()+mv;if(i<0||i>80)return;postPlaceCell=-1;sel=new Set([i]);renderSel()}});


// ---------- Built-in catalog (v53; v63 name-dedupe + sort) ----------
// puzzles/index.json lists the puzzles that ship with the app, newest first. They show up in
// Select puzzle automatically. A puzzle the player already pasted under the same name is reused
// (progress is kept). Deleting one remembers its slug so it is not added again ("Restore" on the
// Select puzzle screen forgets that).
// A new entry is added, saved and drawn as soon as it is fetched. Each fetch times out, one bad
// entry cannot stop the rest, and a failed or stale fetch falls back to puzzles/catalog.js.
// v63: a built-in is only reused when givens and constraints match (not merely the name). A
// previously-imported puzzle of the same name is left alone, and the new built-in appears as its
// own card, labelled with the author if the name clashes. Unplayed built-ins sit near the top of
// Select puzzle, after anything in progress. The status line is "v63 · 9 built-in · N total".
const APP_V=114;
const CAT_FILE=f=>new URL('puzzles/'+f+'?v='+APP_V,document.baseURI||location.href).href;
const CAT_STATUS={v:APP_V,t:0,state:'idle',expect:0,have:0,added:0,hidden:[],errs:[],src:''};
async function catGet(url,json){
 const ac=typeof AbortController!=='undefined'?new AbortController():null,to=ac?setTimeout(()=>ac.abort(),15000):0;
 try{const r=await fetch(url,{cache:'no-store',signal:ac?ac.signal:undefined});if(!r.ok)throw new Error('HTTP '+r.status);return json?await r.json():await r.text()}
 finally{if(to)clearTimeout(to)}}
let _catJob=null;
function syncCatalog(){if(_catJob)return _catJob;CAT_STATUS.state='busy';renderCatStatus();_catJob=_syncCatalog().catch(e=>{CAT_STATUS.errs.push('sync: '+(e&&e.message||e))}).then(()=>{_catJob=null;CAT_STATUS.t=Date.now();CAT_STATUS.state=CAT_STATUS.errs.length?'err':'ok';renderCatStatus();catRefreshViews()});return _catJob}
function catRefreshViews(){try{if(curScreen==='list')renderList();else if(curScreen==='home')renderHome()}catch(e){}}
function catSave(){try{saveNow();return true}catch(e){CAT_STATUS.errs.push('save: '+(e&&e.name||e));return false}}
function renderCatStatus(){
 const el=document.getElementById('catStat');if(!el)return;const S=CAT_STATUS;
 const total=Object.keys(DB).length,dom=document.querySelectorAll('#items .item').length;
 const useful=S.state==='ok'||S.state==='err';
 if(!useful){el.innerHTML='';el.classList.remove('bad');return}
 let h=`v${S.v} · ${S.have} built-in · ${total} total`;
 if(S.src==='embedded')h+=' · offline copy';
 if(S.added)h+=` · ${S.added} added`;
 if(S.hidden.length)h+=` · ${S.hidden.length} deleted <button type="button" id="catRestore">Restore</button>`;
 const miss=[];
 if(S.expect!=null&&S.have!==S.expect)miss.push(`catalog: ${S.have} of ${S.expect} built-in in the list`);
 if(curScreen==='list'&&dom!==total)miss.push(`showing ${dom} of ${total} puzzles`);
 if(miss.length)S.errs=S.errs.concat(miss.filter(x=>!S.errs.includes(x)));
 if(S.errs.length)h+=`<div class="err">${S.errs.slice(0,3).map(esc).join('<br>')}</div>`;
 el.innerHTML=h;el.classList.toggle('bad',S.state==='err'||miss.length>0||S.errs.length>0)}
document.addEventListener('click',e=>{if(e.target&&e.target.id==='catRestore'){SV('sdk_catalog_hidden',[]);syncCatalog()}});
async function _syncCatalog(){
 // v83: don't sync the catalog while a newer version is waiting or being applied: the old app could save a
 // copy of a puzzle whose new clue lines its parser doesn't know yet.
 if(UPD.waiting||UPD.asked){CAT_STATUS.state='ok';return}
 const S=CAT_STATUS;S.errs=[];S.added=0;S.hidden=[];S.src='net';
 let idx=null;
 try{idx=await catGet(CAT_FILE('index.json'),true)}catch(e){S.errs.push('index.json: '+(e&&e.message||e))}
 if(!Array.isArray(idx))idx=null;
 const emb=Array.isArray(window.SDK_CATALOG)?window.SDK_CATALOG.filter(x=>x&&x.file&&x.text):[];
 const embBy={};for(const x of emb)embBy[x.file]=x;
 // Entries = the fetched index, plus anything the embedded copy has that the fetched index (possibly stale) lacks.
 let ents;
 if(idx){const have=new Set(idx.map(e=>e&&e.file));ents=idx.filter(e=>e&&e.file).concat([]);const extra=emb.filter(x=>!have.has(x.file)).map(x=>({file:x.file,name:x.name}));ents=extra.concat(ents)}
 else{ents=emb.map(x=>({file:x.file,name:x.name}));S.src='embedded'}
 ents=ents.filter(ent=>{const f=String(ent.file||'').trim();return f&&!f.includes('/')&&!f.includes('\\')&&f.endsWith('.txt')});
 const hidden=new Set(LS('sdk_catalog_hidden')||[]);
 const now=Date.now();
 const tryParse=text=>{try{const r=parsePuzzle(text);return r&&r.p?{p:r.p,unk:(r.errs||[]).some(e=>/aren't supported yet/.test(e))}:{err:(r&&r.errs&&r.errs[0])||'?'}}catch(e){return {err:'parse error '+(e&&e.message||e)}}};
 async function catalogText(file){
  let note='';
  try{const text=await catGet(CAT_FILE(file),false);const r=tryParse(text);if(!r.err)return {p:r.p,note:'',unk:r.unk};note=file+': could not parse ('+r.err+')'}
  catch(e){note=file+': '+(e&&e.message||e)}
  if(embBy[file]){const r=tryParse(embBy[file].text);if(!r.err)return {p:r.p,note:'',unk:r.unk};note=file+': could not parse ('+r.err+')'}
  return {p:null,note};
 }
 const expect=[];
 await Promise.all(ents.map(async(ent,i)=>{
  const file=String(ent.file).trim(),slug=file.slice(0,-4),cid='cat:'+slug;
  if(hidden.has(slug)){S.hidden.push(slug);return}
  expect.push(slug);
  const got=await catalogText(file);if(!got.p){if(got.note)S.errs.push(got.note);return}
  if(got.unk){S.errs.push(file+': has lines this version doesn\'t understand; not added');expect.splice(expect.indexOf(slug),1);return} // v83
  const fp=puzzleFingerprint(got.p);
  const nameK=String(ent.name||got.p.name||'').trim().toLowerCase();
  const cands=[];
  if(DB[cid])cands.push(DB[cid]);
  for(const q of Object.values(DB)){
   if(!q||cands.includes(q))continue;
   if(q.catalog===slug||(nameK&&String(q.name||'').trim().toLowerCase()===nameK))cands.push(q);
  }
  // v83: a copy saved under this built-in's catalog id by an older app (whose parser may have dropped clue
  // lines it didn't know) that doesn't match the current parse and has no player progress is replaced in
  // place (or, if the real copy is already here, deleted). Copies with progress are never touched.
  const isStale=q=>q&&q!==DB[cid]?String(q.id||'').startsWith(cid+'-')||q.catalog===slug:!!q;
  const stale=Object.values(DB).filter(q=>q&&(q.id===cid||isStale(q))&&puzzleFingerprint(q)!==fp&&catUntouched(q)&&q.id!==curId);
  let match=cands.find(q=>puzzleFingerprint(q)===fp),cleaned=false;
  if(stale.length){
   if(!match&&DB[cid]&&stale.includes(DB[cid])){
    const keep=DB[cid],p=got.p;p.id=cid;p.catalog=slug;p.added=keep.added;p.updated=now;p.appV=APP_V;DB[cid]=p;match=p;S.added++;
    for(const q of stale)if(q!==keep)delete DB[q.id];
   }else for(const q of stale)delete DB[q.id];
   cleaned=true;
  }
  if(cleaned){catSave();catRefreshViews()}
  let changed=false;
  for(const q of Object.values(DB)){if(q&&q.catalog===slug&&q!==match){delete q.catalog;changed=true}}
  if(match){
   if(match.catalog!==slug){match.catalog=slug;changed=true}
   if(got.p.author&&match.author!==got.p.author){match.author=got.p.author;changed=true} // v79: built-in byline follows the catalog
   if((got.p.difficulty??null)!==(match.difficulty??null)){match.difficulty=got.p.difficulty??null;changed=true} // v87: built-in difficulty follows the catalog
   if((got.p.rules||'')!==(match.rules||'')){match.rules=got.p.rules||'';changed=true}
   if(got.p.tips&&JSON.stringify(got.p.tips)!==JSON.stringify(match.tips||[])){match.tips=got.p.tips.slice();match.tipReveal=1;changed=true}
   if(normRegions(got.p.regions)&&normRegions(match.regions)!==normRegions(got.p.regions)){match.regions=normRegions(got.p.regions);changed=true} // v99: solved region map for ✓ border checks follows the catalog
   if(got.p.whisperloop&&!match.whisperloop){match.whisperloop=true;changed=true} // v106
   if((got.p.loop||[]).length&&JSON.stringify(normBorders(match.loop))!==JSON.stringify(normBorders(got.p.loop))){match.loop=normBorders(got.p.loop);changed=true} // v106: verified loop edges for ✓ link checks follow the catalog
   if(changed){catSave();catRefreshViews()}
   return;
  }
  const p=got.p;
  p.id=(DB[cid]&&puzzleFingerprint(DB[cid])!==fp)?cid+'-'+uid():cid;
  p.catalog=slug;p.updated=now-i;p.appV=APP_V;
  DB[p.id]=p;S.added++;
  catSave();catRefreshViews();
 }));
 S.expect=expect.length;
 S.have=expect.filter(slug=>Object.values(DB).some(q=>q&&q.catalog===slug)).length;
}

document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncCatalog()});

// v81 in-app update check. sw.js no longer skips waiting on its own: a new version installs and waits.
// We look for it when the app comes back to the foreground (visibilitychange / pageshow) and every 30 min
// while it's open (reg.update(), throttled to once a minute). When a new worker is waiting and a worker
// already controls this page (so not a first install): on the main menu or puzzle list we tell it to
// skip waiting and reload once it takes over; mid-puzzle we save and show a small "Update ready · tap to
// refresh" pill in the header, in place of the puzzle name (never over the grid), and do the same on tap,
// or as soon as the player leaves the puzzle. A reload is only ever triggered by our own request (one per
// page), and if we already reloaded for an update in the last 30 s we don't reload again automatically.
var UPD={reg:null,waiting:null,asked:false,reloading:false,lastCheck:0,EVERY:30*60*1000,GUARD_MS:30000,
 log:[],reload:()=>location.reload(),hasController:()=>!!(navigator.serviceWorker&&navigator.serviceWorker.controller)};
function updRecentReload(){try{const t=+sessionStorage.getItem('sdk_upd_reload')||0;return t&&Date.now()-t<UPD.GUARD_MS}catch(e){return false}}
function updShowBar(on){document.body.classList.toggle('upd-ready',!!on);const b=$('#updBar');if(b)b.classList.toggle('hidden',!on)}
function updApply(){const w=UPD.waiting;if(!w||UPD.asked)return;UPD.asked=true;UPD.log.push('apply');try{saveNow()}catch(e){}
 try{sessionStorage.setItem('sdk_upd_reload',String(Date.now()))}catch(e){}
 try{w.postMessage({type:'SKIP_WAITING'})}catch(e){}
 // If the new worker never takes over (it was replaced, or the browser is slow), reload anyway after 4 s.
 setTimeout(()=>updReloadOnce('timeout'),4000)}
function updReloadOnce(why){if(!UPD.asked||UPD.reloading)return;UPD.reloading=true;UPD.log.push('reload:'+why);UPD.reload()}
function updWaiting(w){if(!w||w===UPD.waiting&&UPD.asked)return;
 if(!UPD.hasController()){UPD.log.push('first-install');return}
 UPD.waiting=w;UPD.log.push('waiting');
 if(curScreen!=='game'&&!updRecentReload()){updApply();return}
 try{saveNow()}catch(e){}updShowBar(true)}
function updCheck(force){const r=UPD.reg;if(!r)return;const now=Date.now();if(!force&&now-UPD.lastCheck<60000)return;UPD.lastCheck=now;
 if(r.waiting)updWaiting(r.waiting);try{const p=r.update();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
function updWatch(reg){UPD.reg=reg;if(reg.waiting)updWaiting(reg.waiting);
 reg.addEventListener('updatefound',()=>{const w=reg.installing;if(!w)return;w.addEventListener('statechange',()=>{if(w.state==='installed')updWaiting(reg.waiting||w)})})}
if($('#updBar'))$('#updBar').onclick=()=>{updShowBar(false);updApply()};
if('serviceWorker' in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',()=>updReloadOnce('controllerchange'));
 navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(updWatch).catch(()=>{});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')updCheck()});
 addEventListener('pageshow',()=>updCheck());
 setInterval(()=>{if(document.visibilityState==='visible')updCheck(true)},UPD.EVERY)}
// Launch (v73): always the main menu; Continue resumes the current puzzle exactly where it was left.
{const s0='home';try{history.replaceState({s:s0},'')}catch(e){}showScreen(s0);syncCatalog()}
