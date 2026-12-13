#!/usr/bin/env node
// Is a candidate puzzle already known? Compares givens + constraints (and the solution grid, under the
// 8 rotations/reflections) against every puzzle file in puzzles/ (catalog and non-catalog, tracked or
// not) plus any extra files/dirs given with --against (e.g. exported codes of David's own imports).
//   node tools/check_dupes.js candidate.txt [more.txt ...] [--against dir-or-file ...]
//   node tools/check_dupes.js --all        (check the repo's puzzle files against each other)
// Exit code 1 if any candidate is an exact match, has the same solution, or the same constraint layout.
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),PUZ=path.join(ROOT,'puzzles');
const cell=t=>{const m=/^r(\d)c(\d)$/i.exec(t);return m?(m[1]-1)*9+(m[2]-1):-1};
function parse(text,file){
 const p={file,name:'',givens:'.'.repeat(81),sol:null,cons:[]};
 const lines=text.replace(/\r/g,'').split('\n');
 for(let i=0;i<lines.length;i++){
  const raw=lines[i],line=raw.replace(/#.*$/,'').trim();if(!line)continue;
  const tk=line.split(/\s+/),kw=tk[0].toLowerCase(),rest=tk.slice(1);
  const grid=()=>{let s=rest.join('');while(s.replace(/[|]/g,'').length<81&&i+1<lines.length&&/^[\s.0-9|]+$/.test(lines[i+1])&&lines[i+1].trim()){i++;s+=lines[i].replace(/\s/g,'')}return s.replace(/[|]/g,'').replace(/0/g,'.')};
  if(kw==='name')p.name=raw.trim().slice(4).trim();
  else if(kw==='givens')p.givens=grid();
  else if(kw==='solution')p.sol=grid();
  else if(['cage'].includes(kw)){const sum=/^\d+$/.test(rest[0])?rest[0]:'';const cs=rest.filter(x=>/^r\d/i.test(x)).map(cell).sort((a,b)=>a-b);p.cons.push('cage:'+sum+':'+cs.join(','))}
  else if(['thermo','arrow','whisper','whispers','gw','renban','rsl','regionsum','region-sum','zipper','zip','palindrome','pal','entropic','entropy','ent'].includes(kw)){p.cons.push(kw.replace(/^(whispers|gw)$/,'whisper').replace(/^(regionsum|region-sum)$/,'rsl').replace(/^zip$/,'zipper').replace(/^pal$/,'palindrome').replace(/^(entropy|ent)$/,'entropic')+':'+rest.map(x=>/^r\d/i.test(x)?cell(x):x).join(','))}
  else if(kw==='between'||kw==='betweens'||kw==='btw'){const cs=rest.filter(x=>/^r\d/i.test(x)).map(cell),f=cs.join(','),b=[...cs].reverse().join(',');p.cons.push('between:'+(f<b?f:b))}
  else if(kw==='kropki'||kw==='xv'){const a=cell(rest[1]),b=cell(rest[2]);p.cons.push(kw+':'+String(rest[0]).toLowerCase()+':'+Math.min(a,b)+','+Math.max(a,b))}
  else if(kw==='quad'||kw==='quadruple'||kw==='quads'){p.cons.push('quad:'+cell(rest[0])+':'+rest.slice(1).map(Number).sort((a,b)=>a-b).join(''))}
  else if(kw==='odd'||kw==='even'){for(const x of rest)p.cons.push(kw+':'+cell(x))}
  else if(/negative$/.test(kw))p.cons.push(kw+':'+rest.join(','));
  else if(kw==='antiknight'||kw==='anti-knight')p.cons.push('antiknight');
  else if(kw==='diagonal'||kw==='diagonals'||kw==='x-sudoku'){const d=(rest[0]||'both').toLowerCase();p.cons.push('diagonal:'+({down:'down','\\':'down',main:'down',up:'up','/':'up',anti:'up'}[d]||'both'))}
 }
 p.cons.sort();p.layout=p.cons.join('|');p.key=p.givens+'#'+p.layout;
 return p;
}
const SYM=[(r,c)=>[r,c],(r,c)=>[c,8-r],(r,c)=>[8-r,8-c],(r,c)=>[8-c,r],(r,c)=>[r,8-c],(r,c)=>[8-r,c],(r,c)=>[c,r],(r,c)=>[8-c,8-r]];
function solForms(s){if(!s||s.length!==81)return [];return SYM.map(f=>{const o=Array(81);for(let i=0;i<81;i++){const [r,c]=f(i/9|0,i%9);o[r*9+c]=s[i]}return o.join('')})}
function load(target){const st=fs.statSync(target);const files=st.isDirectory()?fs.readdirSync(target).filter(f=>f.endsWith('.txt')).map(f=>path.join(target,f)):[target];
 return files.map(f=>{const t=fs.readFileSync(f,'utf8');return /^\s*SUDOKU v/i.test(t)?parse(t,path.relative(process.cwd(),f)):null}).filter(Boolean)}
const args=process.argv.slice(2);
const ai=args.indexOf('--against'),extra=ai>=0?args.splice(ai).slice(1):[];
const all=args.includes('--all');
let known=load(PUZ);for(const e of extra)known=known.concat(load(e));
const cands=all?known:args.filter(a=>!a.startsWith('--')).flatMap(load);
if(!cands.length){console.error('usage: node tools/check_dupes.js candidate.txt [...] [--against dir ...] | --all');process.exit(2)}
let hits=0;
for(const c of cands){
 const forms=solForms(c.sol),out=[];
 for(const k of known){
  if(path.resolve(k.file)===path.resolve(c.file))continue;
  if(k.key===c.key)out.push(['EXACT (same givens and constraints)',k]);
  else if(c.sol&&k.sol&&forms.includes(k.sol))out.push(['SAME SOLUTION'+(forms[0]===k.sol?'':' (rotated/reflected)'),k]);
  else if(c.layout&&k.layout===c.layout)out.push(['SAME CONSTRAINT LAYOUT (givens differ)',k]);
  else if(c.name&&k.name&&c.name.trim().toLowerCase()===k.name.trim().toLowerCase())out.push(['same name only (different puzzle)',k]);
 }
 const serious=out.filter(([w])=>!/name only/.test(w));
 if(serious.length)hits++;
 if(all&&!out.length)continue;
 console.log(`${c.file}${c.name?' ('+c.name+')':''}: ${out.length?'':'no match'}`);
 for(const [w,k] of out)console.log(`  ${w}: ${k.file}${k.name?' ('+k.name+')':''}`);
}
if(all)console.log(hits?`${hits} file(s) with duplicates`:'no duplicates among '+known.length+' files');
process.exit(hits?1:0);
