const C='sdk-v102',F=['./','index.html','app.js','style.css','manifest.json','icon-192.png','icon-512.png','icon-180.png','puzzles/index.json?v=82','puzzles/catalog.js?v=82','tools/gen_killer.js','tools/gen_worker.js?v=82','tools/gen_killer.js?v=82'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(u=>c.add(u).catch(()=>{})))))});
// v81: a new version waits until the app asks for it (SKIP_WAITING), so it never swaps under a puzzle in progress.
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
