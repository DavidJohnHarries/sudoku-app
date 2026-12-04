// v65: runs the puzzle generator off the main thread for the Generate pane's live preview.
// The worker is loaded as tools/gen_worker.js?v=N and loads the generator with the same version query.
self.importScripts('gen_killer.js'+(self.location.search||''));
self.onmessage=e=>{const q=e.data||{};
 try{const g=self.SudokuGen.generatePuzzle(q.seed,q.level,q.mechs);self.postMessage({id:q.id,g})}
 catch(err){self.postMessage({id:q.id,err:String(err&&err.message||err)})}};
