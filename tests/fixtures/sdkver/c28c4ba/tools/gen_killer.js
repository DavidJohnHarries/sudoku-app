// v60 killer-cage generator. Deterministic from a seed (mulberry32). Works in the browser and in Node.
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

const DIFF={
 easy:{maxSize:3,stop:0.35,targetGivens:16,oneCellToGiven:true},
 medium:{maxSize:4,stop:0.22,targetGivens:6,oneCellToGiven:true},
 hard:{maxSize:5,stop:0.12,targetGivens:0,oneCellToGiven:false}
};

function generateKillerPuzzle(seed,difficulty){
 const t0=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
 const diffKey=(difficulty||'medium').toLowerCase();
 const cfg=DIFF[diffKey]||DIFF.medium;
 const rng=mulberry32(seedToU32(seed));
 const sol=genSolution(rng);
 let cages=partitionCages(rng,sol,cfg.maxSize,cfg.stop);
 // Start with every cell given, then drop givens in shuffled order while the
 // puzzle stays (provably) unique. This keeps each uniqueness check small.
 const givens=sol.slice();
 const order=shuffle(rng,[...Array(81).keys()]);
 const floor=cfg.targetGivens||0;
 for(const i of order){
  if(givens.filter(Boolean).length<=floor)break;
  if(!givens[i])continue;
  givens[i]=0;
  const u=countKiller(givens,cages,2,150000);
  if(u.n>1||u.capped)givens[i]=sol[i];
 }
 if(cfg.oneCellToGiven){
  const kept=[];
  for(const c of cages){
   if(c.cells.length===1){const i=c.cells[0];if(!givens[i])givens[i]=sol[i];continue}
   kept.push(c);
  }
  cages=kept;
 }
 cages=cages.filter(c=>c.cells.some(i=>!givens[i]));
 cages=retotal(cages,sol);
 const t1=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
 const label=seed==null||String(seed).trim()===''?'0':String(seed).trim();
 const name='Generated #'+(label.length>24?label.slice(0,24)+'…':label);
 const tips=['This puzzle was generated from seed '+label+' ('+diffKey+', rough difficulty).'];
 return {seed:label,difficulty:diffKey,name,givens,sol,cages,tips,ms:t1-t0};
}

const api={mulberry32,seedToU32,generateKillerPuzzle,countKiller,DIFF};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.SudokuGen=api;
})(typeof globalThis!=='undefined'?globalThis:this);
