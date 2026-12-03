// Test della modalità Puzzle: elenco in Gioca → Puzzle, il puzzle 1 si risolve comprando il ladro, il 2 si sblocca.
// Uso: node tools/test-puzzle.js
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
(async()=>{const ROOT=path.join(__dirname,'..');
  const tmp=path.join(ROOT,'.test-puzzle.html');fs.writeFileSync(tmp,fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace('let G;','let G;window.__g=()=>G;window.__pz=n=>startPuzzle(n);window.__buy=(p,i)=>{const r=buyUnit(p,i);renderAll();return r};'));
  const b=await chromium.launch(),errs=[];const p=await (await b.newContext({locale:'it-IT',viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
  try{
  await p.goto('file://'+tmp);await p.evaluate(()=>{localStorage.clear();localStorage.setItem('ff-prog',JSON.stringify({tut:true,b:5,i:5,f:{},all:true,seen:{}}))});await p.reload();if(await p.isVisible('#tutSkip'))await p.click('#tutSkip');
  const L=await p.evaluate(()=>window.FF_PUZZLES.map(x=>({n:x.n,sec:x.sec,goal:x.goal})));
  ok(L.length===250&&L.every((x,i)=>x.n===i+1),'250 puzzle numerati');
  ok([1,2,3,4,5,6].every(s=>L.some(x=>x.sec===s))&&L.some(x=>x.goal==='defend'),'6 sezioni, con puzzle di difesa');
  await p.evaluate(()=>openPlay('puzzle'));
  ok(await p.isVisible('#pzBox [data-pz="1"]')&&await p.isDisabled('#pzBox .pzb[title]:nth-child(2)')&&await p.isHidden('#botBtn'),'Gioca → Puzzle: elenco, il 2 è bloccato');
  ok((await p.textContent('#pzBox')).includes('Primi passi'),'titoli delle sezioni');
  await p.click('[data-pz="1"]');await p.waitForFunction(()=>window.__g()&&window.__g().phase==='shop');
  const st=await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me];return{gold:me.gold,shop:me.shop.length,P:G.puzzle}});
  ok(st.gold===st.P.gold&&st.shop===st.P.shop.length,'market e oro fissi del puzzle');
  // compra la carta chiave
  await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me];const i=me.shop.indexOf(G.puzzle.key);return window.__buy(me,i)});
  await p.click('#readyBtn');
  await p.waitForFunction(()=>['battle','over'].includes(window.__g().phase),null,{timeout:30000});if(await p.isVisible('[data-speed="4"]'))await p.click('[data-speed="4"]');
  await p.waitForFunction(()=>window.__g().phase==='over',null,{timeout:120000});
  ok((await p.textContent('#banner')).includes('risolto'),'puzzle 1 risolto con il personaggio chiave');
  // alcuni puzzle per sezione: la soluzione pensata funziona anche nel gioco vero (non solo nel generatore)
  for(const n of await p.evaluate(()=>[2,3].map(s=>window.FF_PUZZLES.filter(x=>x.sec===s&&x.key)).flatMap(l=>[l[0],l[l.length-1]]).concat(window.FF_PUZZLES.filter(x=>x.sec===4).slice(0,2)).map(x=>x.n))){
    await p.evaluate(n=>{document.getElementById('banner').classList.add('hidden');window.__pz(n)},n);await p.waitForFunction(()=>window.__g().phase==='shop');
    const P=await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me],P=G.puzzle;if(P.tt==='order')me.board[0].order=P.key;else window.__buy(me,me.shop.indexOf(P.key));return P});
    await p.click('#readyBtn');await p.waitForFunction(()=>['battle','over'].includes(window.__g().phase),null,{timeout:30000});if(await p.isVisible('[data-speed="4"]'))await p.click('[data-speed="4"]');
    await p.waitForFunction(()=>window.__g().phase==='over',null,{timeout:120000});
    ok((await p.textContent('#banner')).includes('risolto'),`puzzle ${n} (${P.goal}, ${P.key}) risolto nel gioco con la soluzione pensata`)}
  await p.evaluate(()=>{showLobby();openPlay('puzzle')});
ok(await p.isVisible('#pzBox [data-pz="2"]'),'il puzzle 2 si sblocca');
  }catch(e){ok(false,'eccezione: '+e.message)}
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close();fs.unlinkSync(tmp)})();
