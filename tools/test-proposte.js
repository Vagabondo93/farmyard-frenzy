// Test delle proposte di puzzle (database finto): un giocatore crea un puzzle nell'editor e lo invia;
// l'admin lo trova nella Posta (scheda Proposte), lo valida, e al giocatore si sblocca l'avatar Creatore.
// Uso: node tools/test-proposte.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f==='/')f='/index.html';
  if(f==='/firebase-config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end('window.FF_FIREBASE=null;')}
  const p=path.join(ROOT,decodeURIComponent(f));if(!fs.existsSync(p)){r.writeHead(404);return r.end()}
  let body=fs.readFileSync(p);if(f==='/index.html')body=body.toString().replace('let G;','let G;window.__t={pze:()=>PZE,pzp:()=>PZP,cre:()=>PZCRE,props:()=>PROPS,adm:()=>ISADMIN,sp:id=>{const x=SPECIAL.find(s=>s.id===id);return spProg(x,{}).ok},img:a=>avSrc(a),pz:n=>startPuzzle(n),buy:(i)=>{const me=G.players[G.me];buyUnit(me,i);renderAll()},g:()=>G};');
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(body)});
  s.listen(0,'127.0.0.1',()=>res(s))})}
const login=async(p,url,nick)=>{await p.goto(url);await p.waitForSelector('#nickIn,#meBox:not(.hidden)',{state:'visible'});if(await p.isVisible('#nickIn')){await p.fill('#nickIn',nick);await p.click('#regBtn')}await p.waitForSelector('#meBox:not(.hidden)')};
(async()=>{const srv=await serve(),base=`http://127.0.0.1:${srv.address().port}/`,errs=[];
  const b=await chromium.launch(),ctx=await b.newContext({locale:'it-IT',viewport:{width:1280,height:900}});
  await ctx.addInitScript({content:fs.readFileSync(path.join(__dirname,'mock-db.js'),'utf8')+";try{localStorage.setItem('uovo-tut','1');localStorage.setItem('ff-prog',JSON.stringify({tut:true,b:5,i:5,f:{},all:true,seen:{}}))}catch(e){}"});
  console.log('Proposte di puzzle');
  try{
  const g=await ctx.newPage();g.on('pageerror',e=>errs.push(e.message));await login(g,base+'?u=gio','Giovanna');
  // editor aperto a tutti, leggibile in tema scuro
  await g.evaluate(()=>openPlay('puzzle'));await g.click('#pzBox [data-pzeact="open"]');ok(await g.isVisible('#pzEdit'),'chi non è admin apre l\'editor da Gioca → Puzzle');
  await g.emulateMedia({colorScheme:'dark'});
  const col=await g.evaluate(()=>{const lum=c=>{const m=c.match(/\d+/g).map(Number);return(.2126*m[0]+.7152*m[1]+.0722*m[2])/255};const box=document.querySelector('#pzEdit .pzebox'),lab=document.querySelector('#pzeSet label:nth-child(2)');return{bg:lum(getComputedStyle(box).backgroundColor),fg:lum(getComputedStyle(lab).color)}});
  ok(Math.abs(col.bg-col.fg)>.5,`in tema scuro i testi dell'editor si leggono (luminosità sfondo ${col.bg.toFixed(2)}, testo ${col.fg.toFixed(2)})`);
  await g.emulateMedia({colorScheme:'light'});
  // invio senza dati: messaggio, niente proposta
  await g.click('[data-pzeact="new"]').catch(()=>{});
  g.once('dialog',d=>d.accept());await g.evaluate(()=>document.querySelector('[data-pzeact="new"]').click());
  await g.click('#pzeSend');ok((await g.textContent('#pzePropMsg')).includes('vuoto'),'campo vuoto: la proposta non parte e lo dice');
  // puzzle minimo: un nemico, oro e market, difficoltà, argomenti, soluzione
  const at=async(x,y)=>{await g.$eval('#pzeField',e=>e.scrollIntoView({block:'center'}));const box=await (await g.$('#pzeField')).boundingBox();await g.mouse.click(box.x+x/960*box.width,box.y+y/540*box.height)};
  await g.selectOption('#pzeUnit','cane');await g.click('[data-pztool="u1"]');await at(800,270);await g.click('[data-pztool="u1"]');
  await g.fill('[data-pze="title"]','Il cane da guardia');await g.fill('[data-pze="gold"]','5');
  await g.selectOption('[data-pzp="diff"]','2');await g.check('[data-pzpf="pg"]');await g.check('[data-pzpf="star"]');
  await g.fill('[data-pzp="about"]','Il Cane ferma i ladri umani.');await g.click('#pzeSend');
  ok((await g.textContent('#pzePropMsg')).includes('come si vince'),'senza la soluzione chiede come si vince');
  await g.fill('[data-pzp="sols"]','Faina con Scatto in alto.');await g.click('#pzeSend');
  await g.waitForFunction(()=>document.getElementById('pzePropMsg').textContent.includes('Grazie'),null,{timeout:5000});ok(true,'proposta inviata: «Grazie! La proposta è arrivata»');
  const docs=await g.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mockdb:pzprop/')).map(k=>JSON.parse(localStorage.getItem(k))));
  const d=docs[0]||{},P=JSON.parse(d.json||'{}');
  ok(docs.length===1&&d.by==='gio'&&d.nick==='Giovanna'&&d.status==='new'&&d.diff===2&&d.focus.join()==='pg,star'&&d.sols.includes('Faina')&&P.title==='Il cane da guardia'&&P.enemy.length===1&&P.enemy[0].type==='cane'&&P.gold===5,'nel database: autore, difficoltà, argomenti, soluzione e il puzzle in json');
  await g.click('#pzeSend');ok((await g.textContent('#pzePropMsg')).includes('già inviato')&&(await g.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mockdb:pzprop/')).length))===1,'la stessa versione non si manda due volte');
  ok(!(await g.evaluate(()=>window.__t.sp('creatore1'))),'avatar Creatore ancora bloccato prima della verifica');
  // l'admin la trova nella Posta
  await g.evaluate(()=>localStorage.setItem('mockdb:admins/capo',JSON.stringify({on:true})));
  const a=await ctx.newPage();a.on('pageerror',e=>errs.push(e.message));await login(a,base+'?u=capo','Capo');
  await a.waitForFunction(()=>window.__t.adm()&&window.__t.props().length===1,null,{timeout:8000});
  ok((await a.textContent('#mailN')).trim()==='1','sull\'icona della Posta dell\'admin c\'è 1 proposta nuova');
  await g.evaluate(()=>{document.getElementById('pzEdit').classList.add('hidden')});await g.click('#mailBtn');ok(!(await g.evaluate(()=>window.__t.adm()))&&await g.isHidden('#mailPzTab'),'chi non è admin non ha la scheda Proposte');await g.click('#mailClose');
  await a.click('#mailBtn');ok(await a.isVisible('#mailPzTab'),'l\'admin ha la scheda 🧩 Proposte nella Posta');
  await a.click('#mailPzTab');await a.waitForSelector('#mailPzList li [data-pp="ok"]');
  const li=await a.textContent('#mailPzList');ok(li.includes('Il cane da guardia')&&li.includes('Giovanna')&&li.includes('Media')&&li.includes('Personaggi specifici')&&li.includes('Faina con Scatto')&&li.includes('da verificare'),'la proposta mostra titolo, autore, difficoltà, argomenti, soluzione e stato');
  const [dl]=await Promise.all([a.waitForEvent('download'),a.click('#mailPzList [data-pp="down"]')]);const js=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  ok(js.enemy&&js.enemy[0].type==='cane'&&js.proposta&&js.proposta.nick==='Giovanna'&&js.proposta.sols.includes('Faina')&&/^proposta-il-cane-da-guardia\.json$/.test(dl.suggestedFilename()),'⬇ Scarica JSON: il puzzle con i dati della proposta ('+dl.suggestedFilename()+')');
  await a.click('#mailPzList [data-pp="ok"]');await a.waitForFunction(()=>document.getElementById('mailPzList').textContent.includes('verificata'),null,{timeout:5000});
  const ok1=await a.evaluate(()=>JSON.parse(localStorage.getItem('mockdb:pzok/gio')));ok(ok1&&ok1.n===1&&ok1.ids.length===1,'✅ Valida: conta 1 proposta verificata per Giovanna');
  await a.click('#mailPzList [data-pp="no"]');await a.waitForFunction(()=>document.getElementById('mailPzList').textContent.includes('scartata'),null,{timeout:5000});
  ok((await a.evaluate(()=>JSON.parse(localStorage.getItem('mockdb:pzok/gio')))).n===0,'❌ Scarta dopo averla validata: il conteggio torna a 0');
  await a.click('#mailPzList [data-pp="ok"]');await a.waitForFunction(()=>JSON.parse(localStorage.getItem('mockdb:pzok/gio')||'{}').n===1,null,{timeout:5000});
  // il giocatore: avatar sbloccato e messaggio nella posta
  await g.waitForFunction(()=>window.__t.cre()===1,null,{timeout:5000});
  ok(await g.evaluate(()=>window.__t.sp('creatore1')&&!window.__t.sp('creatore3')),'a Giovanna si sblocca «Primo puzzle» (1 proposta), non ancora «Apprendista creatore» (3)');
  ok(await g.evaluate(()=>/icons\/avatar\/sp\/[a-z0-9]+\.webp$/.test(window.__t.img('sp:creatore1'))),'l\'avatar ha un\'immagine (provvisoria finché non arriva quella vera)');
  const mails=await g.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mockdb:mail/gio/inbox/')).map(k=>JSON.parse(localStorage.getItem(k)).text));
  ok(mails.some(t=>t.includes('Il cane da guardia')&&t.includes('verificata')),'Giovanna riceve un messaggio: la proposta è verificata');
  // l'admin apre la proposta nell'editor
  a.once('dialog',d=>d.accept());await a.click('#mailPzList [data-pp="edit"]');await a.waitForSelector('#pzEdit:not(.hidden)');
  ok((await a.evaluate(()=>window.__t.pze().title))==='Il cane da guardia'&&(await a.evaluate(()=>window.__t.pze().items.length))===1,'✏️ Apri nell\'editor: l\'admin la carica e la può provare');
  // voto dei puzzle: a fine puzzle 1-5 cuori, uno per persona, media e numero di voti
  const play1=async q=>{await q.evaluate(()=>{document.getElementById('pzEdit').classList.add('hidden');document.getElementById('mailModal').classList.add('hidden');window.__t.pz(1)});await q.waitForFunction(()=>window.__t.g().phase==='shop');
    await q.evaluate(()=>{for(const s of window.__t.g().puzzle.sol)window.__t.buy([].concat(s)[0])});await q.click('#readyBtn');await q.waitForFunction(()=>window.__t.g().phase==='over',null,{timeout:120000});await q.waitForSelector('[data-pzvbox="1"]')};
  await play1(g);ok((await g.textContent('[data-pzvbox="1"]')).includes('Ti è piaciuto?')&&(await g.$$('[data-pzvbox="1"] [data-pzvote]')).length===5,'a fine puzzle: «Ti è piaciuto?» con 5 cuori');
  await g.click('[data-pzvbox="1"] [data-pzvote="4"]');await g.waitForFunction(()=>document.querySelector('[data-pzvbox="1"] small').textContent.includes('1 voto'),null,{timeout:5000});
  ok((await g.textContent('[data-pzvbox="1"] small')).includes('4,0')&&(await g.$$('[data-pzvbox="1"] .pzh.on')).length===4,'Giovanna vota 4: media 4,0 · 1 voto, 4 cuori accesi');
  await g.click('[data-pzvbox="1"] [data-pzvote="5"]');await g.waitForFunction(()=>document.querySelector('[data-pzvbox="1"] small').textContent.includes('5,0'),null,{timeout:5000});
  ok((await g.textContent('[data-pzvbox="1"] small')).includes('1 voto'),'cambia il voto in 5: resta un solo voto (media 5,0)');
  await g.evaluate(()=>{window.FF_PUZZLES[0].by='Ziopino'});
  await play1(g);ok(await g.evaluate(()=>document.querySelectorAll('#banner .pzstars').length)===1,'rifacendo un puzzle la schermata finale mostra solo le stelle dell\'ultimo');
  ok((await g.textContent('#banner .pzby').catch(()=>'')).includes('Puzzle creato da Ziopino'),'un puzzle pubblicato da una proposta mostra il nome dell\'autore a fine puzzle');
  await play1(a);await a.click('[data-pzvbox="1"] [data-pzvote="2"]');await a.waitForFunction(()=>document.querySelector('[data-pzvbox="1"] small').textContent.includes('2 voti'),null,{timeout:5000});
  ok((await a.textContent('[data-pzvbox="1"] small')).includes('3,5'),'un secondo giocatore vota 2: media 3,5 · 2 voti');
  await a.evaluate(()=>{document.getElementById('banner').classList.add('hidden');openPlay('puzzle')});
  await a.waitForFunction(()=>{const b=document.querySelector('#pzBox [data-pz="1"]');return b&&b.textContent.includes('♥')},null,{timeout:5000});
  ok((await a.textContent('#pzBox [data-pz="1"]')).includes('♥ 3,5'),'nell\'elenco il puzzle mostra la media dei cuori');
  // la notizia mostra i badge in grande, in ordine
  const nb=await a.evaluate(()=>[...document.querySelectorAll('.nbadge')].map(x=>x.querySelector('small').textContent+'|'+x.querySelector('img').getAttribute('src')));
  ok(nb.length===5&&nb[0].startsWith('1 proposta')&&nb[4].startsWith('20 proposte')&&nb.every(x=>/creatore\d+\.webp$/.test(x)),'nelle novità i 5 badge Creatore in ordine con le proposte necessarie: '+nb.map(x=>x.split('|')[0]).join(', '));
  }catch(e){ok(false,'errore: '+e.message.split('\n')[0])}
  ok(!errs.length,'nessun errore JavaScript'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close();srv.close();
})();
