// Test del tutorial guidato: segue tutti i passi come un giocatore e controlla che arrivi alla fine.
// Uso: node tools/test-tutorial.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const shopBuy=async p=>{const b=await p.$('#cmBuy:not(.hidden) [data-buy]:not([disabled])');if(b)await b.click();if(await p.isVisible('#cardModal'))await p.click('#cmClose')}; // compra dalla scheda del market
const ROOT=path.join(__dirname,'..');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f==='/')f='/index.html';
  if(f==='/firebase-config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end('window.FF_FIREBASE=null;')}
  const p=path.join(ROOT,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end()}
  let body=fs.readFileSync(p);if(f==='/index.html')body=body.toString().replace('let G;','let G;window.__g=()=>G;');
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(body)});
  s.listen(0,'127.0.0.1',()=>res(s))})}
(async()=>{
  const srv=await serve(),b=await chromium.launch(),errs=[];
  const p=await (await b.newContext({locale:'it-IT',viewport:{width:1400,height:900}})).newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);await p.click('#tutSkip');
  ok(await p.evaluate(()=>document.body.classList.contains('fp')&&document.getElementById('fpBtn').classList.contains('hidden')),'da PC c\'è solo la vista compatta (niente pulsante per la vista normale)');
  const step=()=>p.textContent('#coachStep');
  const next=async()=>{await p.waitForSelector('#coachNext:not(.hidden)');await p.click('#coachNext')};
  await p.click('#tutBtn');await p.waitForSelector('#coach:not(.hidden)');ok(true,'il tutorial parte: '+(await p.textContent('#coachT')).slice(0,60)+'…');
  await p.waitForTimeout(500);
  {const d=await p.evaluate(()=>{const d=document.getElementById('coachDim');return{vis:!d.classList.contains('hidden'),full:d.querySelector('i').getBoundingClientRect().height>=innerHeight-2,fs:parseFloat(getComputedStyle(document.getElementById('coachT')).fontSize),h:document.getElementById('coachH').textContent}});
    ok(d.vis&&d.full&&d.fs>=15&&d.h.length>3,`benvenuto: schermo oscurato e sfocato, fumetto grande con titolo «${d.h}» (${d.fs}px)`)}
  await next();await p.waitForTimeout(500);
  {const r=await p.evaluate(()=>{const ring=document.getElementById('coachRing').getBoundingClientRect(),f=document.getElementById('field').getBoundingClientRect();return{w:ring.width,fw:f.width,left:ring.left-f.left}});
    ok(r.w>40&&r.w<r.fw/3&&r.left<r.fw/3,`il riquadro luminoso illumina solo il tuo nido, non tutto il campo (${Math.round(r.w)} su ${Math.round(r.fw)} px)`)}
  await next();await next();await next();await next();await next(); // l'uovo da rubare, market, oro, la regola d'oro
  // prova a rompere il tutorial: Pronto, Rimescola e i Topi al posto della Faina devono essere bloccati
  await p.evaluate(()=>{document.getElementById('readyBtn').click();document.getElementById('rerollBtn').click();const c=document.querySelector('[data-shopcard="2"]');if(c)c.click()});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>window.__g().phase==='shop'&&window.__g().players[0].board.length===0&&window.__g().players[0].shop[0]==='faina'&&document.getElementById('cardModal').classList.contains('hidden')),'nel tutorial non si può premere Pronto, rimescolare o comprare altro prima del passaggio richiesto');
  await p.click('[data-shopcard="0"]');await shopBuy(p);await p.click('[data-shopcard="1"]');await shopBuy(p);
  ok(await p.evaluate(()=>window.__g().players[0].board.map(b=>b.type).join()==='faina,tacchino'),'comprati Faina e Tacchino');
  await next(); // squadra
  await next(); // salta il trascinamento
  await next(); // il bot sceglie di nascosto
  await p.click('#readyBtn');
  // come chi guarda la battaglia senza toccare "Avanti" sul fumetto della velocità: a fine round il tutorial deve andare avanti da solo
  await p.waitForFunction(()=>window.__g().phase==='battle',null,{timeout:20000});
  await p.click('[data-speed="4"]');
  await p.waitForFunction(()=>['result','over'].includes(window.__g().phase),null,{timeout:120000});
  ok(await p.waitForFunction(()=>document.getElementById('coachT').textContent.includes('secondo round'),null,{timeout:5000}).then(()=>true,()=>false),'senza premere Avanti durante la battaglia, a fine round il tutorial passa al market');
  await p.click('#bBtn');await p.waitForFunction(()=>window.__g().round===2&&window.__g().phase==='shop',null,{timeout:5000});
  await next();
  await p.click('[data-shopcard="0"]');await shopBuy(p);await p.click('[data-shopcard="1"]');await shopBuy(p);
  ok(await p.evaluate(()=>window.__g().players[0].board.some(b=>b.type==='faina'&&b.star===2)),'tre Faine unite in una Faina ★★');
  await next();await next(); // gli ordini, leggi il campo
  await p.waitForFunction(()=>document.getElementById('coachT').textContent.includes('selezionarla'));
  await p.click('#board [data-sel]');await p.waitForTimeout(500);
  {const r=await p.evaluate(()=>{const ring=document.getElementById('coachRing').getBoundingClientRect(),o=document.querySelector('[data-ord="fianco"]').getBoundingClientRect();return Math.abs(ring.left+8-o.left)<12&&Math.abs(ring.top+8-o.top)<12});
    ok(r,'il riquadro luminoso va sull\'ordine Aggiramento')}
  await p.click('[data-ord="scatto"]');await p.waitForTimeout(200);
  ok(await p.evaluate(()=>!window.__g().players[0].board.some(b=>b.order)),'un ordine diverso da quello spiegato (Scatto) è bloccato');
  await p.click('[data-ord="fianco"]');
  ok(await p.evaluate(()=>window.__g().players[0].board.some(b=>b.type==='faina'&&b.order==='fianco')),'ordine Aggiramento dato alla Faina');
  await next();await next();await next();await next();await next(); // ordine dato, market, blocca, rimescola, panchina
  await p.click('#readyBtn');await p.waitForFunction(()=>window.__g().phase==='battle',null,{timeout:20000});await p.click('[data-speed="4"]');
  await p.waitForFunction(()=>['result','over'].includes(window.__g().phase),null,{timeout:120000});
  ok((await p.textContent('#bBtn')).includes('menu'),'fine del tutorial: '+await p.textContent('#coachT'));
  await p.click('#bBtn');await p.waitForSelector('#lobby:not(.hidden)');ok(await p.isHidden('#coach'),'si torna al menu e il fumetto sparisce');
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close();srv.close();
})();
