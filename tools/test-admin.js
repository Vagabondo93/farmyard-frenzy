// Test dell'amministrazione dei personaggi (database finto): condizione "nuovo", blocco in classificata, interruttore "tutti i nuovi" in amichevole.
// Uso: node tools/test-admin.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f==='/')f='/index.html';
  if(f==='/firebase-config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end('window.FF_FIREBASE=null;')}
  const p=path.join(ROOT,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end()}
  let body=fs.readFileSync(p);if(f==='/index.html')body=body.toString().replace('let G;','let G;window.__g=()=>G;window.__t={NEW:()=>NEWUNITS(),pool:(v,b,ex,f)=>makePool(v,mulberry(7),b,ex,f),np:v=>newPicks(v),all:d=>allChars(d)};');
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(body)});
  s.listen(0,'127.0.0.1',()=>res(s))})}
(async()=>{const srv=await serve(),url=`http://127.0.0.1:${srv.address().port}/`,errs=[];
  const b=await chromium.launch(),ctx=await b.newContext({locale:'it-IT'});
  await ctx.addInitScript({content:fs.readFileSync(path.join(__dirname,'mock-db.js'),'utf8')+";try{localStorage.setItem('uovo-tut','1')}catch(e){}"});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(url+'?u=admin');
  await p.waitForSelector('#nickIn,#meBox:not(.hidden)',{state:'visible'});if(await p.isVisible('#nickIn')){await p.fill('#nickIn','Capo');await p.click('#regBtn')}await p.waitForSelector('#meBox:not(.hidden)');
  console.log('Amministrazione dei personaggi');
  const n0=await p.evaluate(()=>window.__t.NEW());ok(n0.includes('cuculo')&&n0.includes('riccio'),'di base sono nuovi quelli segnati nel codice: '+n0.join(', '));
  ok(await p.evaluate(()=>!window.__t.np('fog').includes('picchio')&&window.__t.np('classic').includes('picchio')),'il Picchio esiste solo in Classica');
  // diventa amministratore
  const uid=await p.evaluate(()=>Object.keys(localStorage).find(k=>k.startsWith('mockdb:players/')).split('/')[1]);
  await p.evaluate(u=>localStorage.setItem('mockdb:admins/'+u,JSON.stringify({on:true})),uid);await p.reload();await p.waitForSelector('#meBox:not(.hidden)');
  await p.waitForSelector('#admNew [data-admnew="cuculo"]',{state:'attached',timeout:10000});
  await p.evaluate(()=>document.querySelector('#admNew [data-admnew="cuculo"]').click());await p.waitForFunction(()=>!window.__t.NEW().includes('cuculo'),null,{timeout:5000});
  ok(true,'l\'amministratore toglie la condizione nuovo al Cuculo');
  await p.evaluate(()=>document.querySelector('#admRank [data-admrank="lupo"]').click());await p.waitForFunction(()=>window.__t.NEW().includes('lupo'),null,{timeout:5000});
  ok(await p.evaluate(()=>!window.__t.all({ranked:true,variant:'classic',lvl:3}).includes('lupo')&&window.__t.all({ranked:false,variant:'classic',lvl:3}).includes('lupo')),'il Lupo bloccato non c\'è in classificata, resta in amichevole');
  ok(await p.evaluate(()=>window.__t.all({ranked:true,variant:'classic',lvl:3}).includes('cuculo')),'il Cuculo, non più nuovo, entra in classificata');
  // nuovo ma ammesso in classificata: tiene l'etichetta e esce anche in classificata
  await p.evaluate(()=>document.querySelector('#admRankOk [data-admrankok="riccio"]').click());await p.waitForFunction(()=>!window.__t.NEW().includes('riccio'),null,{timeout:5000});
  ok(await p.evaluate(()=>window.__t.all({ranked:true,variant:'classic',lvl:3}).includes('riccio')&&window.__t.np('classic').includes('riccio')),'il Riccio ammesso in classificata ci entra e resta «Nuovo»');
  ok(await p.evaluate(()=>!window.__t.all({ranked:true,variant:'classic',lvl:3}).includes('picchio')),'gli altri nuovi restano fuori dalla classificata');
  // interruttore in amichevole contro il bot
  await p.evaluate(()=>openPlay('bot','classic'));ok(await p.isVisible('#newRow'),'in "Contro il bot" c\'è l\'interruttore "tutti i personaggi nuovi"');
  await p.check('#newOpt');await p.click('#botBtn');await p.waitForSelector('#game:not(.hidden)');
  const miss=await p.evaluate(()=>window.__t.np('classic').filter(k=>!window.__g().pool.includes(k)));ok(miss.length===0,'con l\'interruttore tutti i nuovi sono nel pool'+(miss.length?' (mancano '+miss.join(', ')+')':''));
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close();srv.close();
})();
