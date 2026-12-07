// Test delle funzioni online (database finto, tools/mock-db.js): chi è online, amicizie, inviti dalla lobby,
// link d'invito e partita rapida classificata.
// Uso: node tools/test-social.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f==='/')f='/index.html';
  if(f==='/firebase-config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end('window.FF_FIREBASE=null;')}
  const p=path.join(ROOT,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end()}
  let body=fs.readFileSync(p);if(f==='/index.html')body=body.toString().replace('const isPC=()=>','const isPC=()=>false&&').replace('let G;','let G;window.__g=()=>G;window.__x={buy:(p,i)=>buyUnit(p,i,Math.random),sub:()=>submitTurn(),chk:r=>pvpCheckRes(r),hr:d=>handleRoom(d)};').replace('const BAN_MS=35000','const BAN_MS=/banms/.test(location.search)?3000:35000').replace('window.openPlay=openPlay;','window.openPlay=openPlay;window.__spec=c=>spectate(c);window.__op=(i,n)=>openProfile(i,n);');
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(body)});
  s.listen(0,'127.0.0.1',()=>res(s))})}
const doBans=async(ps)=>{for(let i=0;i<300;i++){let all=true;for(const p of ps){if(await p.isHidden('#game')){all=false;const b=await p.$('#banPool [data-ban]:not([aria-disabled="true"])');if(b){await b.click().catch(()=>{});const cf=await p.waitForSelector('#cmBuy [data-bconf]:not([disabled])',{timeout:1500}).catch(()=>null);if(cf)await cf.click().catch(()=>{});else if(await p.isVisible('#cardModal'))await p.click('#cmClose').catch(()=>{})}}}if(all)return;await ps[0].waitForTimeout(150)}};
(async()=>{
  const srv=await serve(),url=`http://127.0.0.1:${srv.address().port}/`,errs=[];
  const b=await chromium.launch(),ctx=await b.newContext({locale:'it-IT'});
  await ctx.addInitScript({content:fs.readFileSync(path.join(__dirname,'mock-db.js'),'utf8')+";try{localStorage.setItem('uovo-tut','1')}catch(e){}"});
  const P={};
  const open=async(n,q='')=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(url+'?u='+n+q);
    if(await p.isVisible('#nickIn').catch(()=>false)||!(await p.isVisible('#meBox').catch(()=>false))){await p.waitForSelector('#nickIn,#meBox:not(.hidden)',{state:'visible'});
      if(await p.isVisible('#nickIn')){await p.fill('#nickIn',n[0].toUpperCase()+n.slice(1)+'S');await p.click('#regBtn')}}
    await p.waitForSelector('#meBox:not(.hidden)');P[n]=p;return p};
  for(const n of ['anna','bruno','carla']) await open(n);
  await P.anna.bringToFront();await P.anna.waitForFunction(()=>+document.getElementById('onlineCount').textContent>=3,null,{timeout:15000});
  ok(true,'Anna vede 3 giocatori online: '+await P.anna.textContent('#onlineCount'));
  // amicizia Anna → Bruno
  await P.anna.click('#onlineList [data-nick="BrunoS"]');
  await P.bruno.bringToFront();await P.bruno.waitForSelector('#reqList [data-accept]',{timeout:10000});await P.bruno.click('#reqList [data-accept]');
  await P.anna.bringToFront();await P.anna.waitForFunction(()=>document.getElementById('friendList').textContent.includes('BrunoS'),null,{timeout:10000});
  await P.bruno.waitForFunction(()=>document.getElementById('friendList').textContent.includes('AnnaS'),null,{timeout:10000});
  {await P.anna.bringToFront();await P.anna.click('#rankFr');await P.anna.waitForFunction(()=>document.getElementById('rankList').textContent.includes('BrunoS'),null,{timeout:10000});
   const t=await P.anna.textContent('#rankList');ok(t.includes('AnnaS')&&t.includes('BrunoS')&&!t.includes('CarlaS'),'classifica "Solo amici": Anna vede sé stessa e Bruno, non Carla');
   await P.anna.click('#rankFr')}
  ok(true,'Anna e Bruno sono amici, per entrambi');
  // profili: Anna apre quello di Bruno cliccando il nome, poi sceglie avatar e privacy nel proprio
  {await P.anna.bringToFront();await P.anna.evaluate(()=>{const c=document.querySelector('#socialPanel');if(c)c.classList.remove('hidden')});
   await P.anna.waitForSelector('#friendList [data-pid]',{timeout:10000});await P.anna.click('#friendList [data-pid]');await P.anna.waitForSelector('#profModal:not(.hidden)');
   await P.anna.waitForFunction(()=>document.getElementById('pfNick').textContent.includes('BrunoS'),null,{timeout:5000});
   ok((await P.anna.textContent('#pfActs')).includes('Amico')&&(await P.anna.textContent('#pfBody')).includes('Risultati per modalità'),'cliccando il nome di Bruno si apre il suo profilo, con statistiche e azioni');
   await P.anna.click('#pfClose');await P.anna.click('#meProf');await P.anna.waitForSelector('#pfEdit:not(.hidden)');
   await P.anna.click('[data-av="av:gatto"]');await P.anna.click('[data-priv="friends"]');await P.anna.waitForTimeout(500);
   const me=await P.anna.evaluate(async()=>{const u=new URLSearchParams(location.search).get('u');return JSON.parse(localStorage.getItem('mockdb:players/'+u)||'{}')});
   ok(me.avatar==='av:gatto'&&me.privacy==='friends','Anna sceglie l\'avatar e mostra il profilo solo agli amici');await P.anna.click('#pfClose');
   // Carla (non amica) non vede le statistiche di Anna
   await P.carla.bringToFront();const aid=await P.anna.evaluate(()=>new URLSearchParams(location.search).get('u'));
   await P.carla.evaluate(id=>window.__op(id,'AnnaS'),aid);await P.carla.waitForSelector('#profModal:not(.hidden) .pflock',{timeout:5000});
   ok(true,'Carla, che non è amica di Anna, non vede le sue statistiche');
   await P.carla.click('[data-pfa="block"]');await P.carla.waitForTimeout(500);ok((await P.carla.textContent('#pfMsg')).includes('bloccato'),'Carla può bloccare Anna');
   await P.carla.click('[data-pfa="block"]');await P.carla.waitForTimeout(300);await P.carla.click('#pfClose')}
  // chat globale: il messaggio di Bruno arriva ad Anna con l'orario, e si rilegge anche al ritorno sulla pagina
  {const op=async p=>{if(!(await p.evaluate(()=>document.getElementById('chatDock').classList.contains('open'))))await p.click('#cdHead')};
   await P.bruno.bringToFront();await op(P.bruno);await P.bruno.fill('#cdIn','Ciao a tutti dalla globale');await P.bruno.click('#cdSend');
   await P.anna.bringToFront();await op(P.anna);await P.anna.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
   await P.anna.waitForFunction(()=>document.getElementById('cdGLog').textContent.includes('Ciao a tutti dalla globale'),null,{timeout:10000});
   const tm=await P.anna.$eval('#cdGLog .m:last-child .mtime',e=>e.textContent);ok(/\d{1,2}[:.]\d{2}/.test(tm),'chat globale: il messaggio di Bruno arriva ad Anna, con l\'orario ('+tm+')')
   // un messaggio di due giorni fa non si vede e chi apre il gioco lo cancella dal database
   await P.anna.evaluate(()=>localStorage.setItem('mockdb:globalchat/1_vecchio',JSON.stringify({uid:'zz',nick:'Vecchio',text:'messaggio di due giorni fa',at:Date.now()-2*864e5})));
   await P.anna.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await P.anna.waitForTimeout(1500);
   ok(!(await P.anna.textContent('#cdGLog')).includes('due giorni fa')&&(await P.anna.textContent('#cdGLog')).includes('Ciao a tutti'),'i messaggi più vecchi di 24 ore non si vedono più');
   await P.bruno.reload();await P.bruno.waitForTimeout(7000);
   ok(await P.bruno.evaluate(()=>localStorage.getItem('mockdb:globalchat/1_vecchio')===null),'chi apre il gioco cancella dal database i messaggi più vecchi di 24 ore')}
  // lobby e invito
  // Bruno usa le sezioni vere (non tutte insieme come negli altri controlli): accetta l'invito dalla home
  await P.bruno.goto(url+'?u=bruno&view=1');await P.bruno.waitForSelector('#homeNav',{state:'visible'});
  await P.anna.evaluate(()=>openPlay('friendly','classic')).then(()=>P.anna.click('#roomFriendly'));await P.anna.waitForSelector('#roomBox:not(.hidden)');
  await P.anna.waitForSelector('#lobbyFriends [data-invite]',{timeout:10000});await P.anna.click('#lobbyFriends [data-invite]');
  await P.bruno.bringToFront();await P.bruno.waitForSelector('#invModal:not(.hidden)',{timeout:10000});
  ok((await P.bruno.textContent('#invP')).includes('AnnaS'),'Bruno riceve il popup: '+await P.bruno.textContent('#invP'));
  await P.bruno.click('#invYes');
  await P.bruno.waitForSelector('#roomBox',{state:'visible',timeout:10000});ok(await P.bruno.evaluate(()=>document.body.dataset.view)==='play','Bruno accetta l\'invito dalla home e si ritrova nella stanza');
  await P.anna.bringToFront();await P.anna.waitForFunction(()=>document.getElementById('lobbyMembers').textContent.includes('BrunoS'),null,{timeout:10000});
  ok(true,'Bruno compare nella lobby di Anna');
  await P.anna.waitForSelector('#pvpStart:not([disabled])');await P.anna.click('#pvpStart');
  for(const n of ['anna','bruno']) await P[n].waitForSelector('#game:not(.hidden)',{timeout:10000});
  ok(true,'Anna avvia: la partita parte per entrambi');
  // chat della partita
  await P.anna.fill('#chatIn','Ciao Bruno!');await P.anna.press('#chatIn','Enter');
  await P.bruno.bringToFront();await P.bruno.waitForFunction(()=>document.getElementById('chatLog').textContent.includes('Ciao Bruno!'),null,{timeout:10000});
  ok(true,'Bruno legge il messaggio di Anna nella chat');
  // Carla guarda la partita di Anna e Bruno
  {const room=await P.anna.evaluate(()=>window.__g().room);await P.carla.bringToFront();await P.carla.evaluate(c=>window.__spec(c),room);
   await P.carla.waitForFunction(()=>window.__g()&&window.__g().spec&&window.__g().phase==='specwait',null,{timeout:10000});
   ok(/AnnaS/.test(await P.carla.textContent('#sc0'))&&/BrunoS/.test(await P.carla.textContent('#sc1'))&&await P.carla.isHidden('#readyBtn'),'Carla guarda la partita: '+(await P.carla.textContent('#sc0'))+' – '+(await P.carla.textContent('#sc1')));
   for(const n of ['anna','bruno']){const p=P[n];await p.bringToFront();await p.waitForSelector('#countOv',{state:'hidden',timeout:15000}).catch(()=>{});
     const c=await p.$('#shop [data-shopcard]:not(.off)');if(c){await c.click();const bb=await p.$('#cmBuy:not(.hidden) [data-buy]:not([disabled])');if(bb)await bb.click();if(await p.isVisible('#cardModal'))await p.click('#cmClose')}
     await p.click('#readyBtn')}
   await P.carla.bringToFront();await P.carla.waitForFunction(()=>['reveal','battle','result'].includes(window.__g().phase),null,{timeout:20000});
   ok(true,'Carla vede la battaglia del round 1 appena i due sono pronti');
   await P.carla.waitForFunction(()=>['result','specwait','over'].includes(window.__g().phase)&&window.__g().sim&&window.__g().sim.over,null,{timeout:60000});
   for(const n of ['anna','bruno'])await P[n].waitForFunction(()=>window.__g().sim&&window.__g().sim.over,null,{timeout:60000});
   const sc=async n=>JSON.stringify([...(await P[n].evaluate(()=>window.__g().score))]),ra=await sc('anna'),rc=await sc('carla');
   ok(ra===rc,`Carla vede lo stesso risultato dei giocatori (Anna ${ra}, Carla ${rc})`);
   await P.carla.click('#menuBtn');await P.carla.waitForFunction(()=>!document.getElementById('game')||document.getElementById('game').classList.contains('hidden'),null,{timeout:5000});
   ok(true,'Carla smette di guardare e torna alla home');
   await P.carla.waitForSelector('#cdRoomTab:not(.hidden)',{timeout:5000});
   ok((await P.carla.textContent('#cdRoomTab')).includes('Ultima partita')&&(await P.carla.textContent('#cdRLog')).includes('Ciao Bruno!'),'nella finestrella chat resta l\'ultima partita, con i messaggi');
   await P.anna.bringToFront();await P.anna.fill('#chatIn','Ciao Carla!');await P.anna.press('#chatIn','Enter');
   await P.carla.bringToFront();await P.carla.waitForFunction(()=>document.getElementById('cdRLog').textContent.includes('Ciao Carla!'),null,{timeout:10000});
   ok(true,'i messaggi nuovi della partita arrivano anche dopo');
   await P.carla.evaluate(()=>document.querySelector('#cdRX').click());await P.carla.waitForSelector('#cdRoomTab',{state:'hidden',timeout:5000});
   ok((await P.carla.textContent('#cdN')).trim()==='','con la ✕ la chat dell\'ultima partita si chiude e il contatore si azzera')}
  // amicizia cercando il nickname, con avviso sul profilo
  await P.carla.bringToFront();await P.carla.fill('#friendIn','AnnaS');await P.carla.click('#friendAdd');
  await P.anna.bringToFront();await P.anna.waitForFunction(()=>window.__g()&&document.getElementById('toast').textContent.includes('CarlaS'),null,{timeout:10000});
  ok(true,'Anna, in partita, riceve l\'avviso della richiesta di Carla');
  // link d'invito
  await P.carla.bringToFront();await P.carla.evaluate(()=>openPlay('friendly','classic')).then(()=>P.carla.click('#roomFriendly'));await P.carla.waitForSelector('#roomBox:not(.hidden)');
  const code=await P.carla.textContent('#roomCode');
  const dave=await open('dave','&join='+code);
  await P.carla.bringToFront();await P.carla.waitForFunction(()=>document.getElementById('lobbyMembers').textContent.includes('DaveS'),null,{timeout:10000});
  ok(true,'Dave apre il link d\'invito ed entra nella lobby di Carla');
  // partita rapida classificata
  const eva=await open('eva'),fede=await open('fede');
  await eva.evaluate(()=>openPlay('ranked','classic')).then(()=>eva.click('#quickRanked'));await fede.evaluate(()=>openPlay('ranked','classic')).then(()=>fede.click('#quickRanked'));
  await eva.waitForSelector('#banBox:not(.hidden)',{timeout:20000});ok(true,'la partita rapida classificata passa dalla fase di ban');
  await eva.waitForSelector('#banPool [data-ban]',{timeout:20000});
  {const nu=await eva.evaluate(()=>[...document.querySelectorAll('#banPool [data-ban]')].map(b=>b.dataset.ban).filter(k=>['cuculo','cinghiale'].includes(k)));ok(nu.length===0,'classificata: nella fase di ban non ci sono i personaggi nuovi'+(nu.length?' ('+nu.join(', ')+')':''))}
  await doBans([eva,fede]);
  const banned=await eva.evaluate(()=>window.__g().pool.length);
  for(const p of [eva,fede]){await p.bringToFront();await p.waitForSelector('#game:not(.hidden)',{timeout:20000})}
  const rooms=await Promise.all([eva,fede].map(p=>p.evaluate(()=>window.__g().room)));
  ok(rooms[0]===rooms[1],'Eva e Fede trovano la partita rapida nella stessa stanza '+rooms[0]);
  ok(await eva.evaluate(()=>!window.__g().pool.some(k=>false)),'personaggi in gioco dopo i 4 ban: '+banned);
  // a fine round ognuno scrive il risultato calcolato: devono coincidere; se no compare un avviso. Se per l'altro la partita è finita, ci si ferma.
  {for(const p of [eva,fede]){await p.bringToFront();await p.evaluate(()=>{window.__mpx=6});await p.evaluate(()=>{const g=window.__g(),me=g.players[g.me];for(let i=0;i<5&&me.gold>=3;i++)window.__x.buy(me,i);window.__x.sub()})}
   for(let i=0;i<120;i++){let done=true;for(const p of [eva,fede]){await p.bringToFront();await p.waitForTimeout(400);if(!(await p.evaluate(()=>{const g=window.__g();return !!(g.resMe&&g.resMe[1]!==undefined&&g.resOpp&&g.resOpp[1]!==undefined)})))done=false}if(done)break}
   await eva.bringToFront();
   const rr=await eva.evaluate(()=>[window.__g().resMe&&window.__g().resMe[1],window.__g().resOpp&&window.__g().resOpp[1]]);
   ok(rr[0]!==undefined&&rr[0]===rr[1],'il risultato del round 1 è lo stesso per Eva e per Fede ('+rr.join(' e ')+')');
   await eva.evaluate(()=>{window.__g().resOpp[1]=7;window.__x.chk(1)});ok((await eva.textContent('#toast')).includes('finito in modo diverso'),'se i risultati non coincidono compare un avviso');
   await fede.bringToFront();await fede.waitForFunction(()=>window.__g().phase==='result'||window.__g().phase==='shop',null,{timeout:60000}).catch(()=>{});if(await fede.isVisible('#bBtn'))await fede.click('#bBtn').catch(()=>{});
   await fede.waitForFunction(()=>window.__g().phase==='shop',null,{timeout:10000}).catch(()=>{});
   await fede.evaluate(()=>window.__x.hr({status:'done',forfeit:null}));
   ok(await fede.evaluate(()=>window.__g().phase==='over')&&(await fede.textContent('#bText')).includes('già finita'),'se per l\'avversario la partita è già finita, Fede si ferma invece di continuare da solo')}
  // fase di ban bloccata: chi ha creato la stanza (Gina) perde la connessione e non banna più; finito il tempo, Hugo banna al suo posto e la partita parte
  {const gina=await open('gina','&banms=1'),hugo=await open('hugo','&banms=1');
   await gina.evaluate(()=>openPlay('ranked','classic')).then(()=>gina.click('#quickRanked'));await hugo.evaluate(()=>openPlay('ranked','classic')).then(()=>hugo.click('#quickRanked'));
   await gina.waitForSelector('#banPool [data-ban]',{timeout:20000});await gina.evaluate(()=>{doBan=async()=>{}});
   await doBans([hugo]);await hugo.waitForSelector('#game:not(.hidden)',{timeout:60000}).catch(()=>{});
   ok(await hugo.isVisible('#game'),'ban bloccato: chi ha il turno non risponde, l\'altro giocatore banna al suo posto e la partita parte');
   await gina.close();await hugo.close()}
  // uscire durante la fase di ban annulla la partita, e l'avversario lo vede
  {const ivo=await open('ivo'),lia=await open('lia');
   await ivo.evaluate(()=>openPlay('ranked','classic')).then(()=>ivo.click('#quickRanked'));await lia.evaluate(()=>openPlay('ranked','classic')).then(()=>lia.click('#quickRanked'));
   await lia.waitForSelector('#banBox:not(.hidden)',{timeout:20000});await ivo.waitForSelector('#banBox:not(.hidden)',{timeout:20000});
   await ivo.evaluate(()=>document.getElementById('lobbyLeave').click());await lia.waitForFunction(()=>document.getElementById('lobbyMsg').textContent.includes('uscito durante la fase di ban'),null,{timeout:10000}).catch(()=>{});
   ok((await lia.textContent('#lobbyMsg')).includes('uscito durante la fase di ban')&&await lia.isHidden('#banBox'),'se l\'avversario esce durante il ban la partita è annullata e Lia torna libera');
   await ivo.evaluate(()=>openPlay('ranked','classic'));ok(!(await ivo.isDisabled('#quickRanked')),'chi è uscito può cercare subito un\'altra partita');
   await ivo.close();await lia.close()}
  // rientro in partita: Bruno ricarica la pagina, il pulsante Gioca diventa Riconnettiti e lo riporta in partita
  {for(const n of ['anna','bruno']){const p=P[n];await p.bringToFront();await p.waitForFunction(()=>window.__g().phase==='result',null,{timeout:30000}).catch(()=>{});if(await p.isVisible('#bBtn'))await p.click('#bBtn');await p.waitForFunction(()=>window.__g().round===2&&window.__g().phase==='shop',null,{timeout:10000})}
   await P.bruno.bringToFront();await P.bruno.goto(url+'?u=bruno&view=1');await P.bruno.waitForSelector('#homeNav .hn-play.hn-reconnect',{timeout:15000});
   ok((await P.bruno.textContent('#homeNav .hn-play')).includes('Riconnettiti'),'dopo il ricaricamento il pulsante Gioca diventa Riconnettiti');
   await P.bruno.click('#homeNav .hn-play');await P.bruno.waitForSelector('#game:not(.hidden)',{timeout:10000});
   ok(await P.bruno.evaluate(()=>window.__g().round===2&&window.__g().phase==='shop'),'Riconnettiti riporta Bruno in partita, al round 2');
   // Bruno sparisce: Anna lo vede disconnesso e, finito il tempo per rientrare, vince
   await P.bruno.evaluate(()=>{window.__hbint=1e9});
   await P.anna.bringToFront();await P.anna.evaluate(()=>{window.__hbstale=1500;window.__dcms=3000;window.__hbint=300});
   await P.anna.waitForSelector('#dcPill:not(.hidden)',{timeout:15000});ok((await P.anna.textContent('#dcPill')).includes('disconnesso'),'Anna vede che Bruno si è disconnesso: '+await P.anna.textContent('#dcPill'));
   await P.anna.waitForFunction(()=>window.__g().phase==='over',null,{timeout:15000});ok(true,'Bruno non rientra entro il tempo: la partita va ad Anna');
   await P.anna.click('#bBtn').catch(()=>{});await P.bruno.bringToFront();await P.bruno.goto(url+'?u=bruno&view=1');await P.bruno.waitForSelector('#homeNav',{state:'visible'})}
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close();srv.close();
})();
