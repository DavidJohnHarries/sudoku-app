// Puzzle generator (v60 killer cages; v64 mechanics: killer, thermo, kropki, XV; v65: arrow, German whispers, renban, even/odd, four levels). Deterministic for
// (sorted mechanics, seed, difficulty) via mulberry32 seeded from a hash of that canonical string.
// Works in the browser (global SudokuGen) and in Node (module.exports).
(function(root){
function mulberry32(a){return function(){let t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function seedToU32(s){s=String(s==null?'':s).trim();if(!s)return 1;if(/^\d+$/.test(s)){let x=0;for(const ch of s)x=(x*10+(ch|0))>>>0;return x||1}let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0)||1}
function shuffle(rng,arr){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
function boxOf(i){return((i/9|0)/3|0)*3+((i%9)/3|0)}
function adj(i){const r=i/9|0,c=i%9,o=[];if(c>0)o.push(i-1);if(c<8)o.push(i+1);if(r>0)o.push(i-9);if(r<8)o.push(i+9);return o}
function bitCount(m){m>>>=0;m=m-((m>>>1)&0x55555555);m=(m&0x33333333)+((m>>>2)&0x33333333);return(((m+(m>>>4))&0x0F0F0F0F)*0x01010101)>>>24}

function genSolution(rng){
 const g=Array(81).fill(0),row=Array(9).fill(0),col=Array(9).fill(0),box=Array(9).fill(0);
 const order0=shuffle(rng,[1,2,3,4,5,6,7,8,9]);
 function place(i){
  if(i===81)return true;
  const r=i/9|0,c=i%9,b=boxOf(i),used=row[r]|col[c]|box[b];
  const order=i===0?order0:shuffle(rng,[1,2,3,4,5,6,7,8,9]);
  for(let k=0;k<9;k++){const d=order[k],bit=1<<d;if(used&bit)continue;g[i]=d;row[r]|=bit;col[c]|=bit;box[b]|=bit;if(place(i+1))return true;g[i]=0;row[r]&=~bit;col[c]&=~bit;box[b]&=~bit}
  return false;
 }
 if(!place(0))throw new Error('failed to build a grid');
 return g;
}

function minSum(allow,k){let s=0,n=0;for(let d=1;d<=9&&n<k;d++)if(allow&(1<<d)){s+=d;n++}return n<k?1e9:s}
function maxSum(allow,k){let s=0,n=0;for(let d=9;d>=1&&n<k;d--)if(allow&(1<<d)){s+=d;n++}return n<k?-1e9:s}

// Count solutions up to `limit`. Node cap keeps a loose puzzle from running long; exceeding it is treated as "not unique".
function countKiller(givens,cages,limit,nodeCap){
 limit=limit||2;nodeCap=nodeCap||100000;
 const val=givens.slice(),row=Array(9).fill(0),col=Array(9).fill(0),box=Array(9).fill(0);
 const cageOf=Array(81).fill(-1);
 cages.forEach((c,k)=>c.cells.forEach(i=>cageOf[i]=k));
 const crem=cages.map(c=>c.cells.filter(i=>!val[i]).length);
 const srem=cages.map(c=>c.sum-c.cells.reduce((s,i)=>s+(val[i]||0),0));
 const cbits=cages.map(c=>{let b=0;for(const i of c.cells)if(val[i])b|=1<<val[i];return b});
 for(let i=0;i<81;i++)if(val[i]){const b=1<<val[i];row[i/9|0]|=b;col[i%9]|=b;box[boxOf(i)]|=b}
 let found=0,nodes=0,capped=false;
 function search(){
  if(found>=limit||capped)return;
  if(++nodes>nodeCap){capped=true;return}
  let best=-1,bestN=10,bestMask=0;
  for(let i=0;i<81;i++)if(!val[i]){
   const used=row[i/9|0]|col[i%9]|box[boxOf(i)];
   const ci=cageOf[i];let allow=0;
   for(let d=1;d<=9;d++){
    const bit=1<<d;if(used&bit)continue;if(ci>=0&&(cbits[ci]&bit))continue;allow|=bit;
   }
   const n=bitCount(allow);if(!n)return;
   if(n<bestN){bestN=n;best=i;bestMask=allow;if(n===1)break}
  }
  if(best<0){found++;return}
  const i=best,r=i/9|0,c=i%9,b=boxOf(i),ci=cageOf[i];
  for(let d=1;d<=9;d++){
   const bit=1<<d;if(!(bestMask&bit))continue;
   if(ci>=0){
    const left=crem[ci]-1,suml=srem[ci]-d;if(left===0&&suml!==0)continue;
    if(left>0){const allowC=((1022)&~cbits[ci]&~bit);if(suml<minSum(allowC,left)||suml>maxSum(allowC,left))continue}
   }
   val[i]=d;row[r]|=bit;col[c]|=bit;box[b]|=bit;
   if(ci>=0){crem[ci]--;srem[ci]-=d;cbits[ci]|=bit}
   search();
   val[i]=0;row[r]&=~bit;col[c]&=~bit;box[b]&=~bit;
   if(ci>=0){crem[ci]++;srem[ci]+=d;cbits[ci]&=~bit}
   if(found>=limit||capped)return;
  }
 }
 search();
 return {n:capped?Math.max(found,2):found,capped,nodes};
}

function partitionCages(rng,sol,maxSize,stopProb){
 const used=Array(81).fill(false),cages=[],order=shuffle(rng,[...Array(81).keys()]);
 for(const start of order){
  if(used[start])continue;
  const cells=[start],seen=new Set([sol[start]]);
  used[start]=true;
  while(cells.length<maxSize){
   const cand=[];
   for(const i of cells)for(const j of adj(i))if(!used[j]&&!seen.has(sol[j]))cand.push(j);
   if(!cand.length)break;
   if(cells.length>=1&&rng()<stopProb)break;
   const j=cand[Math.floor(rng()*cand.length)];
   cells.push(j);used[j]=true;seen.add(sol[j]);
  }
  const sum=cells.reduce((s,i)=>s+sol[i],0);
  cages.push({sum,cells:cells.slice().sort((a,b)=>a-b),elim:[]});
 }
 return cages;
}

function dropCellFromCages(cages,i){
 const out=[];
 for(const c of cages){
  if(!c.cells.includes(i)){out.push(c);continue}
  const cells=c.cells.filter(x=>x!==i);
  if(!cells.length)continue;
  const sum=c.sum; // adjusted by caller via sol
  out.push({sum,cells,elim:[]});
 }
 return out;
}
function retotal(cages,sol){for(const c of cages)c.sum=c.cells.reduce((s,i)=>s+sol[i],0);return cages}


// Fold most 1-cell cages into a neighbouring cage (no repeated digit, at most one cell over the size cap).
function mergeSingles(rng,cages,sol,share){
 if(!share)return cages;
 const cageOf=Array(81).fill(-1);cages.forEach((c,k)=>c.cells.forEach(i=>cageOf[i]=k));
 const dead=new Set();
 for(let k=0;k<cages.length;k++){const c=cages[k];if(c.cells.length!==1||rng()>share)continue;const i=c.cells[0];
  const opts=shuffle(rng,adj(i)).map(j=>cageOf[j]).filter(o=>o>=0&&o!==k&&!dead.has(o)&&cages[o].cells.length<6&&!cages[o].cells.some(x=>sol[x]===sol[i]));
  if(!opts.length)continue;const o=opts[0];cages[o].cells.push(i);cages[o].cells.sort((a,b)=>a-b);cageOf[i]=o;dead.add(k)}
 return retotal(cages.filter((c,k)=>!dead.has(k)),sol);
}
// New mechanics are appended so the canonical string (and the puzzle) of every v64 recipe is unchanged.
const MECHS=['killer','thermo','kropki','xv','arrow','whisper','renban','parity'];
const MECH_LABEL={killer:'Killer',thermo:'Thermo',kropki:'Kropki',xv:'XV',arrow:'Arrow',whisper:'Whispers',renban:'Renban',parity:'Even/odd'};
// Levels shown to the player -> internal recipe key. v64 'medium' is now Hard and v64 'hard' is Nightmare (same puzzles); Medium is new.
const LEVELS=['easy','medium','hard','nightmare'];
const LEVEL_KEY={easy:'easy',medium:'gentle',hard:'medium',nightmare:'hard'};
const LEVEL_LABEL={easy:'Easy',medium:'Medium',hard:'Hard',nightmare:'Nightmare'};
function normMechs(m){const s=new Set((m||[]).map(x=>String(x).toLowerCase()).filter(x=>MECHS.includes(x)));if(!s.size)s.add('killer');return MECHS.filter(x=>s.has(x))}
function normSeed(seed){let s=String(seed==null?'':seed).trim();if(/^\d+$/.test(s))s=String(s.replace(/^0+(?=\d)/,''));return s||'0'}
function hashStr(str){let h=2166136261;for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return(h>>>0)||1}
function canonical(seed,difficulty,mechs){return 'v2|'+normMechs(mechs).join('+')+'|'+normSeed(seed)+'|'+String(difficulty||'medium').toLowerCase()}

// ---- generic solution counter: givens + cages + thermos + kropki (w/b) + XV (x/v); no negative constraints
const PAIR_OK={w:(a,b)=>Math.abs(a-b)===1,b:(a,b)=>a===2*b||b===2*a,x:(a,b)=>a+b===10,v:(a,b)=>a+b===5,g:(a,b)=>Math.abs(a-b)>=5};
const PAIR_MASK={};for(const t in PAIR_OK){PAIR_MASK[t]=[0];for(let v=1;v<=9;v++){let m=0;for(let d=1;d<=9;d++)if(PAIR_OK[t](v,d))m|=1<<d;PAIR_MASK[t].push(m)}}
const PAIR_STATIC={};for(const t in PAIR_OK){let m=0;for(let v=1;v<=9;v++)if(PAIR_MASK[t][v])m|=1<<v;PAIR_STATIC[t]=m}
const LOW=new Int8Array(1024),HIGH=new Int8Array(1024),GT=new Int16Array(11),LT=new Int16Array(11);
for(let m=1;m<1024;m++){let l=0,h=0;for(let d=1;d<=9;d++)if(m&(1<<d)){if(!l)l=d;h=d}LOW[m]=l;HIGH[m]=h}
for(let k=0;k<=10;k++){let g=0,l=0;for(let d=1;d<=9;d++){if(d>k)g|=1<<d;if(d<k)l|=1<<d}GT[k]=g;LT[k]=l}
const ODD=0b1010101010,EVEN=0b0101010100;
const RANGE=(lo,hi)=>{let m=0;for(let d=Math.max(1,lo);d<=Math.min(9,hi);d++)m|=1<<d;return m};
const PAIR_UNION={};for(const t in PAIR_MASK){const u=new Int16Array(1024);for(let m=1;m<1024;m++){let x=0;for(let d=1;d<=9;d++)if(m&(1<<d))x|=PAIR_MASK[t][d];u[m]=x}PAIR_UNION[t]=u}
const HOUSES=[];for(let k=0;k<9;k++){HOUSES.push([...Array(9)].map((_,j)=>k*9+j));HOUSES.push([...Array(9)].map((_,j)=>j*9+k));HOUSES.push([...Array(9)].map((_,j)=>(((k/3|0)*3+(j/3|0))*9+(k%3)*3+j%3)))}
// Constraint-propagating solution counter: givens, killer cages, thermos, kropki (w/b), XV (x/v), German whispers,
// renban, arrows (1-cell circle), even/odd cells; no negative constraints.
// Each node propagates singles, hidden singles, pair/thermo arc consistency and cage-sum bounds to a fixpoint.
function countSolutions(P,limit,nodeCap){
 limit=limit||2;nodeCap=nodeCap||20000;
 const cages=(P.cages||[]).filter(c=>c.cells.length),thermos=P.thermos||[],pairs=(P.kropki||[]).concat(P.xv||[]);
 for(const w of P.whispers||[])for(let k=1;k<w.cells.length;k++)pairs.push({t:'g',a:w.cells[k-1],b:w.cells[k]});
 const renbans=(P.renbans||[]).map(r=>r.cells),arrows=(P.arrows||[]).map(a=>a.cells);
 const peerSet=Array.from({length:81},()=>new Set());
 for(const h of HOUSES)for(const i of h)for(const j of h)if(i!==j)peerSet[i].add(j);
 for(const c of cages)for(const i of c.cells)for(const j of c.cells)if(i!==j)peerSet[i].add(j);
 for(const cs of renbans)for(const i of cs)for(const j of cs)if(i!==j)peerSet[i].add(j);
 const peers=peerSet.map(s=>Int16Array.from(s));
 const edges=[];for(const th of thermos)for(let k=1;k<th.cells.length;k++)edges.push(th.cells[k-1],th.cells[k]);
 const PA=Int16Array.from(pairs.map(q=>q.a)),PB=Int16Array.from(pairs.map(q=>q.b)),PU=pairs.map(q=>PAIR_UNION[q.t]);
 const c0=new Int16Array(81);
 for(let i=0;i<81;i++)c0[i]=P.givens[i]?(1<<P.givens[i]):1022;
 for(const th of thermos){const L=th.cells.length;th.cells.forEach((i,k)=>{c0[i]&=RANGE(k+1,9-(L-1-k))})}
 if(P.parity)for(let i=0;i<81;i++){if(P.parity[i]==='o')c0[i]&=ODD;else if(P.parity[i]==='e')c0[i]&=EVEN}
 const WIN=renbans.map(cs=>{const L=cs.length,w=[];for(let s=1;s+L-1<=9;s++)w.push(RANGE(s,s+L-1));return w});
 function prop(c){
  for(;;){
   let ch=false;
   for(let i=0;i<81;i++){const m=c[i];if(!m)return false;if((m&(m-1))===0){const pp=peers[i];for(let k=0;k<pp.length;k++){const j=pp[k];if(c[j]&m){const n=c[j]&~m;if(!n)return false;c[j]=n;ch=true}}}}
   for(let h=0;h<27;h++){const H=HOUSES[h];let once=0,twice=0;for(let k=0;k<9;k++){const m=c[H[k]];twice|=once&m;once|=m}
    if(once!==1022)return false;const hs=once&~twice;if(hs){for(let k=0;k<9;k++){const i=H[k],m=c[i]&hs;if(m&&c[i]!==m){if(m&(m-1))return false;c[i]=m;ch=true}}}}
   for(let k=0;k<PA.length;k++){const a=PA[k],b=PB[k],U=PU[k];const na=c[a]&U[c[b]];if(na!==c[a]){if(!na)return false;c[a]=na;ch=true}const nb=c[b]&U[c[a]];if(nb!==c[b]){if(!nb)return false;c[b]=nb;ch=true}}
   for(let k=0;k<edges.length;k+=2){const a=edges[k],b=edges[k+1];const nb=c[b]&GT[LOW[c[a]]];if(nb!==c[b]){if(!nb)return false;c[b]=nb;ch=true}const na=c[a]&LT[HIGH[c[b]]];if(na!==c[a]){if(!na)return false;c[a]=na;ch=true}}
   for(let r=0;r<renbans.length;r++){const cs=renbans[r];let U=0;for(let k=0;k<cs.length;k++)U|=c[cs[k]];let ok=0;
    for(const W of WIN[r]){if((U&W)!==W)continue;let fit=true;for(let k=0;k<cs.length;k++)if(!(c[cs[k]]&W)){fit=false;break}if(fit)ok|=W}
    if(!ok)return false;for(let k=0;k<cs.length;k++){const i=cs[k],n=c[i]&ok;if(n!==c[i]){if(!n)return false;c[i]=n;ch=true}}}
   for(const cs of arrows){const b=cs[0];let mn=0,mx=0;for(let k=1;k<cs.length;k++){mn+=LOW[c[cs[k]]];mx+=HIGH[c[cs[k]]]}
    const nb=c[b]&RANGE(mn,mx);if(nb!==c[b]){if(!nb)return false;c[b]=nb;ch=true}const blo=LOW[c[b]],bhi=HIGH[c[b]];
    for(let k=1;k<cs.length;k++){const i=cs[k],m=c[i],n=m&RANGE(blo-(mx-HIGH[m]),bhi-(mn-LOW[m]));if(n!==m){if(!n)return false;c[i]=n;ch=true}}}
   for(const cg of cages){if(cg.sum==null)continue;let mn=0,mx=0;const cs=cg.cells;for(let k=0;k<cs.length;k++){mn+=LOW[c[cs[k]]];mx+=HIGH[c[cs[k]]]}
    if(mn>cg.sum||mx<cg.sum)return false;
    for(let k=0;k<cs.length;k++){const i=cs[k],m=c[i],lo=cg.sum-(mx-HIGH[m]),hi=cg.sum-(mn-LOW[m]);const n=m&RANGE(lo,hi);if(n!==m){if(!n)return false;c[i]=n;ch=true}}}
   if(!ch)return true;
  }
 }
 let found=0,nodes=0,capped=false;
 function search(c){
  if(found>=limit||capped)return;
  if(++nodes>nodeCap){capped=true;return}
  if(!prop(c))return;
  let best=-1,bn=10;
  for(let i=0;i<81;i++){const n=bitCount(c[i]);if(n>1&&n<bn){bn=n;best=i;if(n===2)break}}
  if(best<0){found++;return}
  const m=c[best];
  for(let d=1;d<=9;d++){if(!(m&(1<<d)))continue;const c2=c.slice();c2[best]=1<<d;search(c2);if(found>=limit||capped)return}
 }
 search(c0);
 return {n:capped?Math.max(found,2):found,capped,nodes};
}

// ---- clue pools built from the solution
const NB8=i=>{const r=i/9|0,c=i%9,o=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const rr=r+dr,cc=c+dc;if(rr>=0&&rr<9&&cc>=0&&cc<9)o.push(rr*9+cc)}return o};
function thermoPool(rng,sol,count,minLen,maxLen){
 const used=Array(81).fill(false),out=[];
 for(let tries=0;tries<400&&out.length<count;tries++){
  const start=Math.floor(rng()*81);if(used[start]||sol[start]>9-minLen+1)continue;
  const cells=[start];const tgt=minLen+Math.floor(rng()*(maxLen-minLen+1));
  while(cells.length<tgt){const last=cells[cells.length-1];const nx=shuffle(rng,NB8(last)).filter(j=>!used[j]&&!cells.includes(j)&&sol[j]>sol[last]);
   if(!nx.length)break;nx.sort((a,b)=>sol[a]-sol[b]);cells.push(rng()<0.7?nx[0]:nx[Math.floor(rng()*nx.length)])}
  if(cells.length<minLen)continue;
  // no diagonal crossings of another thermo segment
  let cross=false;for(let k=1;k<cells.length&&!cross;k++){const a=cells[k-1],b=cells[k];if((a/9|0)!==(b/9|0)&&a%9!==b%9){const p=(a/9|0)*9+b%9,q=(b/9|0)*9+a%9;for(const t of out){const ix=[t.cells.indexOf(p),t.cells.indexOf(q)];if(ix[0]>=0&&ix[1]>=0&&Math.abs(ix[0]-ix[1])===1)cross=true}}}
  if(cross)continue;
  cells.forEach(i=>used[i]=true);out.push({cells});
 }
 return out;
}
function pairPool(rng,sol,kind){
 const out=[];
 for(let i=0;i<81;i++)for(const j of [i+1,i+9]){
  if(j>80||(j===i+1&&i%9===8))continue;const a=sol[i],b=sol[j];
  if(kind==='kropki'){const w=PAIR_OK.w(a,b),bl=PAIR_OK.b(a,b);if(w&&bl)out.push({t:rng()<0.5?'w':'b',a:i,b:j});else if(w)out.push({t:'w',a:i,b:j});else if(bl)out.push({t:'b',a:i,b:j})}
  else{if(a+b===10)out.push({t:'x',a:i,b:j});else if(a+b===5)out.push({t:'v',a:i,b:j})}
 }
 return out;
}

// Line walks over 8-neighbours for whispers / renban / arrow shafts; cells already used by another line are avoided,
// and a diagonal step may not cross a diagonal step of another line.
function crosses(cells,lines){for(let k=1;k<cells.length;k++){const a=cells[k-1],b=cells[k];if((a/9|0)!==(b/9|0)&&a%9!==b%9){const p=(a/9|0)*9+b%9,q=(b/9|0)*9+a%9;for(const L of lines){const x=L.indexOf(p),y=L.indexOf(q);if(x>=0&&y>=0&&Math.abs(x-y)===1)return true}}}return false}
function linePool(rng,sol,kind,count,used,lines){
 const out=[];
 for(let tries=0;tries<(kind==='arrow'?1500:600)&&out.length<count;tries++){
  const start=Math.floor(rng()*81);if(used[start])continue;
  let cells=null;
  if(kind==='whisper'){const tgt=3+Math.floor(rng()*4);const cs=[start];
   while(cs.length<tgt){const last=cs[cs.length-1];const nx=shuffle(rng,NB8(last)).filter(j=>!used[j]&&!cs.includes(j)&&Math.abs(sol[j]-sol[last])>=5);if(!nx.length)break;cs.push(nx[0])}
   if(cs.length>=3)cells=cs}
  else if(kind==='renban'){const tgt=3+Math.floor(rng()*3);const cs=[start];
   while(cs.length<tgt){const vals=cs.map(i=>sol[i]);const nx=shuffle(rng,NB8(cs[cs.length-1])).filter(j=>{if(used[j]||cs.includes(j)||vals.includes(sol[j]))return false;const lo=Math.min(sol[j],...vals),hi=Math.max(sol[j],...vals);return hi-lo<tgt});if(!nx.length)break;cs.push(nx[0])}
   const v=cs.map(i=>sol[i]);if(cs.length>=3&&Math.max(...v)-Math.min(...v)===cs.length-1)cells=cs}
  else{const b=start;if(sol[b]<3)continue;const tgt=2+Math.floor(rng()*2);const cs=[b];let sum=0;
   while(cs.length<tgt+1){const left=sol[b]-sum,rem=tgt+1-cs.length;const nx=shuffle(rng,NB8(cs[cs.length-1])).filter(j=>!used[j]&&!cs.includes(j)&&sol[j]<=left-(rem-1));if(!nx.length)break;cs.push(nx[0]);sum+=sol[nx[0]]}
   if(cs.length===tgt+1&&sum===sol[b])cells=cs}
  if(!cells||crosses(cells,lines))continue;
  cells.forEach(i=>used[i]=true);lines.push(cells);out.push(kind==='arrow'?{cells,b:1}:{cells});
 }
 return out;
}

const DIFF={
 easy:{maxSize:3,stop:0.35,floor:16,floorMix:22,keepExtra:0.35,oneCellToGiven:true,cover:0.45,thermos:7},
 gentle:{maxSize:4,stop:0.28,floor:12,floorMix:16,keepExtra:0.2,oneCellToGiven:true,cover:0.42,thermos:8,logic:true},
 medium:{maxSize:4,stop:0.22,floor:4,floorMix:6,keepExtra:0.08,oneCellToGiven:true,cover:0.4,thermos:8},
 hard:{maxSize:5,stop:0.10,floor:0,floorMix:0,keepExtra:0,oneCellToGiven:false,cover:0.35,thermos:9}
};
const MIN_KEEP={killer:3,thermo:2,kropki:4,xv:4,arrow:2,whisper:2,renban:2,parity:6};
const now=()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
function rc(i){return 'r'+((i/9|0)+1)+'c'+(i%9+1)}
function gridStr(a){let s='';for(let r=0;r<9;r++)s+=(r?' ':'')+a.slice(r*9,r*9+9).map(x=>x||'.').join('');return s}
function toText(g){
 const L=['SUDOKU v1','name '+g.name,'givens '+gridStr(g.givens),'solution '+gridStr(g.sol)];
 for(const c of g.cages)L.push('cage '+c.sum+' '+c.cells.map(rc).join(' '));
 for(const t of g.thermos)L.push('thermo '+t.cells.map(rc).join(' '));
 for(const d of g.kropki)L.push('kropki '+d.t+' '+rc(d.a)+' '+rc(d.b));
 for(const d of g.xv)L.push('xv '+d.t+' '+rc(d.a)+' '+rc(d.b));
 for(const a of g.arrows||[])L.push('arrow '+a.cells.map(rc).join(' '));
 for(const w of g.whispers||[])L.push('whisper '+w.cells.map(rc).join(' '));
 for(const r of g.renbans||[])L.push('renban '+r.cells.map(rc).join(' '));
 if(g.parity){const o=[],e=[];g.parity.forEach((m,i)=>{if(m==='o')o.push(rc(i));else if(m==='e')e.push(rc(i))});if(o.length)L.push('odd '+o.join(' '));if(e.length)L.push('even '+e.join(' '))}
 for(const t of g.tips)L.push('tip '+t);
 return L.join('\n')+'\n';
}
const RULES={killer:'digits in a cage sum to its small total and do not repeat',thermo:'digits increase from the bulb along a thermometer',kropki:'a white dot joins consecutive digits, a black dot joins digits in a 1:2 ratio',xv:'X joins digits summing to 10, V joins digits summing to 5',arrow:'digits on an arrow sum to the digit in its circle (they may repeat if not in the same row, column or box)',whisper:'neighbouring digits on a green line differ by at least 5',renban:'a purple line holds a set of different consecutive digits in any order',parity:'a grey circle holds an odd digit, a grey square an even digit'};

function generatePuzzle(seed,difficulty,mechs){
 const t0=now();
 const level=normLevel(difficulty),diffKey=LEVEL_KEY[level];
 const cfg=DIFF[diffKey],ms=normMechs(mechs),label=normSeed(seed);
 const rng=mulberry32(hashStr(canonical(label,diffKey,ms)));
 const sol=genSolution(rng);
 const mix=ms.length>1,only=k=>ms.length===1&&ms[0]===k;
 // clue pool: each clue is {m:mechanic, ...}
 let cages=[],thermos=[],kropki=[],xv=[];
 if(ms.includes('killer')){
  cages=mergeSingles(rng,partitionCages(rng,sol,cfg.maxSize,cfg.stop),sol,diffKey==='easy'?0:(diffKey==='medium'?0.7:1));
  if(mix){const pick=[];let cov=0;for(const c of shuffle(rng,cages)){if(cov>=81*cfg.cover)break;pick.push(c);cov+=c.cells.length}cages=pick}
 }
 if(ms.includes('thermo'))thermos=thermoPool(rng,sol,mix?Math.ceil(cfg.thermos*0.6):cfg.thermos*2,3,mix?6:7);
 if(ms.includes('kropki'))kropki=pairPool(rng,sol,'kropki');
 if(ms.includes('xv'))xv=pairPool(rng,sol,'xv');
 // v65 mechanics (drawn after the v64 ones so old recipes are unchanged)
 let arrows=[],whispers=[],renbans=[],parity=null;const parCl=[];
 {const used=Array(81).fill(false),lines=thermos.map(t=>t.cells);thermos.forEach(t=>t.cells.forEach(i=>used[i]=true));
  const n=k=>mix?k:k*2;
  if(ms.includes('arrow'))arrows=linePool(rng,sol,'arrow',n(6),used,lines);
  if(ms.includes('whisper'))whispers=linePool(rng,sol,'whisper',n(5),used,lines);
  if(ms.includes('renban'))renbans=linePool(rng,sol,'renban',n(5),used,lines);
  if(ms.includes('parity')){parity=Array(81).fill('');for(const i of shuffle(rng,[...Array(81).keys()]).slice(0,mix?24:45)){parity[i]=sol[i]%2?'o':'e';parCl.push(i)}}}
 const P=()=>({givens,cages,thermos,kropki,xv,arrows,whispers,renbans,parity});
 const givens=sol.slice();
 // Deterministic work budget (search nodes, not wall time) so a slow phone gets the same puzzle, just as fast relative to its speed.
 // Once spent, no more clues are removed; the puzzle so far is already unique.
 let spent=0;const BUDGET=NODE_BUDGET;
 // Easy with a v65 mechanic gets the same rule (v64 Easy recipes are left unchanged).
 const logic=cfg.logic||(diffKey==='easy'&&ms.some(m=>['arrow','whisper','renban','parity'].includes(m)));
 // Medium (cfg.logic) also requires the puzzle to solve by propagation alone, with no guessing (one search node).
 const unique=()=>{if(spent>BUDGET)return false;const u=countSolutions(P(),2,4000);spent+=u.nodes;return u.n===1&&!u.capped&&(!logic||u.nodes===1)};
 // Phase A: drop givens while unique (down to the difficulty floor)
 const floor=only('killer')?cfg.floor:cfg.floorMix;
 for(const i of shuffle(rng,[...Array(81).keys()])){
  if(givens.filter(Boolean).length<=floor)break;
  const v=givens[i];givens[i]=0;if(!unique())givens[i]=v;
 }
 // Phase B: drop redundant clues (a share is kept on easier levels); keep a few of each enabled mechanic
 if(!only('killer')){
  const all=[];cages.forEach(c=>all.push(['killer',c]));thermos.forEach(t=>all.push(['thermo',t]));kropki.forEach(d=>all.push(['kropki',d]));xv.forEach(d=>all.push(['xv',d]));
  arrows.forEach(d=>all.push(['arrow',d]));whispers.forEach(d=>all.push(['whisper',d]));renbans.forEach(d=>all.push(['renban',d]));parCl.forEach(i=>all.push(['parity',i]));
  const count={killer:cages.length,thermo:thermos.length,kropki:kropki.length,xv:xv.length,arrow:arrows.length,whisper:whispers.length,renban:renbans.length,parity:parCl.length};
  for(const [m,c] of shuffle(rng,all)){
   if(count[m]<=MIN_KEEP[m])continue;
   if(rng()<cfg.keepExtra)continue;
   if(m==='parity'){const v=parity[c];parity[c]='';if(unique())count[m]--;else parity[c]=v;continue}
   const arr=m==='killer'?cages:m==='thermo'?thermos:m==='kropki'?kropki:m==='xv'?xv:m==='arrow'?arrows:m==='whisper'?whispers:renbans;const k=arr.indexOf(c);arr.splice(k,1);
   if(unique())count[m]--;else arr.splice(k,0,c);
  }
 }
 if(only('killer')&&cfg.oneCellToGiven){const kept=[];for(const c of cages){if(c.cells.length===1){const i=c.cells[0];if(!givens[i])givens[i]=sol[i];continue}kept.push(c)}cages=kept}
 cages=retotal(cages.filter(c=>c.cells.some(i=>!givens[i])),sol);
 kropki.sort((a,b)=>a.a-b.a||a.b-b.b);xv.sort((a,b)=>a.a-b.a||a.b-b.b);
 const recipe=ms.map(m=>MECH_LABEL[m]).join('+');
 const name='Generated #'+(label.length>24?label.slice(0,24)+'…':label)+' · '+LEVEL_LABEL[level]+' · '+recipe;
 const tips=['Generated from seed '+label+' · '+LEVEL_LABEL[level]+' · '+recipe+' (rough difficulty). Rules: '+ms.map(m=>RULES[m]).join('; ')+'.'+(ms.some(m=>m==='kropki'||m==='xv')?' Not every possible dot'+(ms.includes('xv')?' or X/V':'')+' is shown.':'')];
 const g={seed:label,difficulty:level,level,recipeKey:diffKey,mechs:ms,name,givens,sol,cages,thermos,kropki,xv,arrows,whispers,renbans,parity,tips};
 g.text=toText(g);g.ms=now()-t0;g.nodes=spent;
 return g;
}
let NODE_BUDGET=60000;
// v64 saved preferences / callers used 'medium' and 'hard' for what are now Hard and Nightmare; v65 callers pass level names.
function normLevel(d){d=String(d||'medium').toLowerCase();return LEVELS.includes(d)?d:'medium'}
function generateKillerPuzzle(seed,difficulty){return generatePuzzle(seed,difficulty,['killer'])}

const api={setBudget:b=>{NODE_BUDGET=b},mulberry32,seedToU32,hashStr,canonical,normMechs,MECHS,MECH_LABEL,generatePuzzle,generateKillerPuzzle,countSolutions,countKiller,DIFF,LEVELS,LEVEL_KEY,LEVEL_LABEL,normLevel};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.SudokuGen=api;
})(typeof globalThis!=='undefined'?globalThis:this);
