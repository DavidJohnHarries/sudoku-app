// Upgrade simulation: v59 -> v60 -> v61 (and later builds) on one WebKit/Chromium profile with a Pages-like server.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {chromium,webkit}=require('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core');
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
let ROOT='/workspace/sudoku-app/tests/fixtures/sdkver/bedc80c';
const hits=[];
const server=http.createServer((req,res)=>{
 const u=decodeURIComponent(req.url.split('?')[0]);let p=u==='/sudoku-app/'||u==='/sudoku-app'?'/sudoku-app/index.html':u;
 if(!p.startsWith('/sudoku-app/')){res.writeHead(404);return res.end()}
 const fp=path.join(ROOT,p.slice('/sudoku-app/'.length));
 if(!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404);return res.end('no')}
 const body=fs.readFileSync(fp);const etag='"'+crypto.createHash('md5').update(body).digest('hex').slice(0,10)+'"';
 hits.push(req.url);
 // Pages-like: max-age=600 + ETag
 if(req.headers['if-none-match']===etag){res.writeHead(304,{ETag:etag,'Cache-Control':'max-age=600'});return res.end()}
 res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream','Cache-Control':'max-age=600',ETag:etag});res.end(body);
});
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const URL0='http://127.0.0.1:8772/sudoku-app/';
const state=()=>({visible:[...document.querySelectorAll('#items .t')].map(e=>e.textContent),names:Object.values(DB).map(p=>p.name),hidden:LS('sdk_catalog_hidden'),src:document.querySelector('script[src*="app.js"]').src});
async function swv(pg){return pg.evaluate(async()=>{const k=await caches.keys();const r=await navigator.serviceWorker.getRegistration();return {keys:k,active:r&&r.active&&r.active.scriptURL,waiting:!!(r&&r.waiting),installing:!!(r&&r.installing)}})}
(async()=>{
 await new Promise(r=>server.listen(8772,'127.0.0.1',r));
 const which=process.argv[2]||'webkit';
 const [E,opts]=which==='webkit'?[webkit,{}]:[chromium,{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}];
 const b=await E.launch(opts);
 const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,serviceWorkers:'allow',...(which==='webkit'?{userAgent:UA}:{})});
 const pg=await ctx.newPage();pg.on('pageerror',e=>console.log('PAGEERROR',String(e)));
 const steps=[['bedc80c','v59'],['c28c4ba','v60'],['9c33787','v61']];
 const extra=process.argv[3];
// v72: 'cur' = the working tree itself (no /tmp copy needed); fixtures for v59–v61 live in tests/fixtures/sdkver.
const APP_ROOT=path.join(__dirname,'..');
if(extra==='cur'){steps.push([{abs:APP_ROOT},'cur'])}
else if(extra)steps.push([extra,'cur']);
 for(const [dir,label] of steps){
  ROOT=dir&&dir.abs?dir.abs:'/workspace/sudoku-app/tests/fixtures/sdkver/'+dir;hits.length=0;
  await pg.goto(URL0,{waitUntil:'domcontentloaded'});await pg.waitForTimeout(1500);
  if(label==='v59'){
   // build a populated profile: solve Sum-things, delete Middling (hidden), progress in Intertwined, a generated-like puzzle
   await pg.waitForFunction(()=>Object.values(DB).some(p=>p.name==='Sum-things in the corners'));
   await pg.evaluate(()=>{
    const s=Object.values(DB).find(x=>x.name==='Sum-things in the corners');s.v=s.sol.slice();s.solved=true;s.time=1842;s.updated=Date.now();
    const i=Object.values(DB).find(x=>x.name==='Intertwined');i.v[10]=3;i.v[11]=4;i.time=300;i.updated=Date.now()-5000;
    const m=Object.values(DB).find(x=>x.name==='Middling');const h=LS('sdk_catalog_hidden')||[];h.push(m.catalog);SV('sdk_catalog_hidden',h);delete DB[m.id];
    saveNow()});
  }
  for(let n=1;n<=2;n++){ // reopen twice
   if(n===2){await pg.reload({waitUntil:'domcontentloaded'});await pg.waitForTimeout(1500)}
   await pg.evaluate(()=>showScreen('list'));await pg.waitForTimeout(1500);
   const s=await pg.evaluate(state);const sw=await swv(pg);
   console.log(`[${label} open#${n}] app=${s.src.split('/').pop()} sw=${JSON.stringify(sw.keys)} Summation=${s.visible.includes('Summation')} first3=${JSON.stringify(s.visible.slice(0,3))} hidden=${JSON.stringify(s.hidden)} total=${s.visible.length}`);
   const prog=await pg.evaluate(()=>{const s=Object.values(DB).find(x=>x.name==='Sum-things in the corners'),i=Object.values(DB).find(x=>x.name==='Intertwined');return {solved:s&&s.solved,iv:i&&i.v[10]}});
   console.log('   progress',JSON.stringify(prog),'index hits',hits.filter(h=>h.includes('index.json')).join(' '));
  }
 }
 await b.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
