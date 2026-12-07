// Test della modalità Puzzle: elenco in Gioca → Puzzle, il puzzle 1 si risolve comprando il ladro, il 2 si sblocca.
// Uso: node tools/test-puzzle.js
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
(async()=>{const ROOT=path.join(__dirname,'..');
  const tmp=path.join(ROOT,'.test-puzzle.html');fs.writeFileSync(tmp,fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace('let G;','let G;window.__g=()=>G;window.__pz=n=>startPuzzle(n);window.__adm=v=>{ISADMIN=v;renderPlay()};window.__pze=()=>PZE;window.__buy=(p,i)=>{const r=buyUnit(p,i);renderAll();return r};window.__um=u=>openUnitMenu(u);'));
  const b=await chromium.launch(),errs=[];const p=await (await b.newContext({locale:'it-IT',viewport:{width:1280,height:800}})).newPage();p.on('pageerror',e=>errs.push(e.message));
  try{
  await p.goto('file://'+tmp);await p.evaluate(()=>{localStorage.clear();localStorage.setItem('ff-prog',JSON.stringify({tut:true,b:5,i:5,f:{},all:true,seen:{}}))});await p.reload();if(await p.isVisible('#tutSkip'))await p.click('#tutSkip');
  const L=await p.evaluate(()=>window.FF_PUZZLES.map(x=>({n:x.n,sec:x.sec,goal:x.goal})));
  ok(L.length>=1&&L.every((x,i)=>x.n===i+1),L.length+' puzzle numerati');
  ok(L.every(x=>x.sec>=1&&x.sec<=6)&&L.some(x=>x.goal==='defend'),'sezioni valide, con puzzle di difesa');
  await p.evaluate(()=>openPlay('puzzle'));
  ok(await p.isVisible('[data-pt="puzzle"]')&&await p.isVisible('#pzBox')&&(await p.textContent('#pzBox')).includes('Puzzle in creazione')&&await p.isVisible('#pzBox [data-pzeact="open"]'),'la scheda Puzzle si vede anche senza admin, con l\'avviso «in creazione» e il pulsante Crea un puzzle');
  await p.evaluate(()=>{window.__adm(true);openPlay('puzzle')});
  ok(await p.isVisible('#pzBox [data-pz="1"]')&&await p.isDisabled('#pzBox .pzb[title]:nth-child(2)')&&await p.isHidden('#botBtn'),'Gioca → Puzzle: elenco, il 2 è bloccato');
  ok((await p.textContent('#pzBox')).includes('Puzzle verificati'),'titoli delle sezioni');
  await p.click('[data-pz="1"]');await p.waitForFunction(()=>window.__g()&&window.__g().phase==='shop');
  const st=await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me];return{gold:me.gold,shop:me.shop.length,P:G.puzzle}});
  ok(st.gold===st.P.gold&&st.shop===st.P.shop.length&&await p.isHidden('#rerollBtn')&&await p.isHidden('#lockBtn'),'market e oro fissi del puzzle, senza Blocca e Rimescola');
  {const r=await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me];window.__buy(me,0);const b=me.board.find(x=>!x.bench);window.__um(b.uid);
    const el=document.getElementById('unitMenu');const n=el.querySelectorAll('[data-umo]').length;const txt=el.textContent;const g0=me.gold;
    const fake=document.createElement('button');fake.dataset.ord='assalto';el.appendChild(fake);fake.click();const ord=b.order;
    me.board=me.board.filter(x=>x!==b);me.gold=G.puzzle.gold;me.shop=G.puzzle.shop.map(x=>x[0]);document.querySelector('[data-umclose]')?.click();return{n,txt:txt.includes('non si possono dare ordini'),ord,gold:me.gold===G.puzzle.gold}});
    ok(r.n===0&&r.txt&&!r.ord,`puzzle senza ordini: la scheda del personaggio non ne offre nessuno e non si possono comprare (${JSON.stringify(r)})`)}
  ok(await p.isVisible('#pzGoal')&&(await p.textContent('#pzGoal')).includes('Obiettivo: ruba')&&(await p.textContent('#pzBox')).includes('🎯1'),'obiettivo del puzzle ben visibile sul campo e nell\'elenco');
  // compra la carta chiave
  await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me];for(const i of G.puzzle.sol)window.__buy(me,i);return me.board.length});
  await p.click('#readyBtn');
  await p.waitForFunction(()=>['battle','over'].includes(window.__g().phase),null,{timeout:30000});if(await p.isVisible('[data-speed="4"]'))await p.click('[data-speed="4"]');
  await p.waitForFunction(()=>window.__g().phase==='over',null,{timeout:120000});
  ok((await p.textContent('#banner')).includes('risolto'),'puzzle 1 risolto con la soluzione pensata');
  {const t=await p.textContent('#banner'),gold=await p.evaluate(()=>{const G=window.__g();return G.players[G.me].gold}),pz=await p.evaluate(()=>JSON.parse(localStorage.getItem('ff-puzzle')||'{}'));
   const exp=gold>=2?3:gold===1?2:1;ok(t.includes('★'.repeat(exp)+'☆'.repeat(3-exp))&&pz.stars&&pz.stars[1]===exp,`stelle del puzzle 1: oro avanzato ${gold} → ${'★'.repeat(exp)} (salvate: ${pz.stars&&pz.stars[1]})`)}
  // alcuni puzzle per sezione: la soluzione pensata funziona anche nel gioco vero (non solo nel generatore)
  for(const n of process.env.QUICK?[]:await p.evaluate(()=>window.FF_PUZZLES.slice(1).filter(x=>x.sol).map(x=>x.n))){
    await p.evaluate(n=>{document.getElementById('banner').classList.add('hidden');window.__pz(n)},n);await p.waitForFunction(()=>window.__g().phase==='shop');
    const P=await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me],P=G.puzzle;for(const s of P.sol){const [i,o,x,y]=[].concat(s);window.__buy(me,i);const u=me.board[me.board.length-1];if(o)u.order=o;if(x!=null){u.px=x;u.py=y}}return P});
    await p.click('#readyBtn');await p.waitForFunction(()=>['battle','over'].includes(window.__g().phase),null,{timeout:30000});if(await p.isVisible('[data-speed="4"]'))await p.click('[data-speed="4"]');
    await p.waitForFunction(()=>window.__g().phase==='over',null,{timeout:120000});
    const bt=await p.textContent('#banner');ok(bt.includes('risolto'),`puzzle ${n} (${P.title}) risolto nel gioco con la soluzione pensata`);
    if(P.best)ok(bt.includes(P.win)&&!bt.includes('soluzione migliore'),`puzzle ${n}: con la soluzione migliore (${'★'.repeat(P.best)}) compare il testo di vittoria`)}
  // vinto spendendo di più: niente testo di vittoria, dice che c'è una soluzione migliore (Bosco Lungo: Capretta + Gufo, ★★)
  {const n=(await p.evaluate(()=>window.FF_PUZZLES.find(x=>x.title==='Bosco Lungo'))).n;
    await p.evaluate(n=>{document.getElementById('banner').classList.add('hidden');window.__pz(n)},n);await p.waitForFunction(()=>window.__g().phase==='shop');
    const P=await p.evaluate(()=>{const G=window.__g(),me=G.players[G.me],P=G.puzzle;for(const [i,x,y] of [[1,150,200],[4,150,270]]){window.__buy(me,i);const u=me.board[me.board.length-1];u.px=x;u.py=y}return P});
    await p.click('#readyBtn');await p.waitForFunction(()=>['battle','over'].includes(window.__g().phase),null,{timeout:30000});if(await p.isVisible('[data-speed="4"]'))await p.click('[data-speed="4"]');
    await p.waitForFunction(()=>window.__g().phase==='over',null,{timeout:120000});
    const bt=await p.textContent('#banner');ok(bt.includes('risolto')&&bt.includes('soluzione migliore')&&!bt.includes(P.win),`Bosco Lungo con Capretta + Gufo (★★): «c'è una soluzione migliore», senza il testo di vittoria`)}
  await p.click('[data-pzmenu]');
ok(!!(await p.$('#pzBox [data-pz="2"]')),'i puzzle risolti si sbloccano e si contano');
  // editor: piazza personaggi e oggetti, prova il puzzle, scarica il file
  await p.click('[data-pzeact="open"]');ok(await p.isVisible('#pzEdit'),'l\'editor si apre dall\'elenco');
  await p.click('[data-pzeact="new"]').catch(()=>{});
  const at=async(x,y)=>{await p.$eval('#pzeField',e=>e.scrollIntoView({block:'center'}));const box=await p.$('#pzeField').then(e=>e.boundingBox());await p.mouse.click(box.x+x/960*box.width,box.y+y/540*box.height)};
  await p.selectOption('#pzeUnit','gazza');await p.click('[data-pztool="u0"]');await at(200,270);
  await p.selectOption('#pzeUnit','cane');await p.click('[data-pztool="u1"]');await at(800,270);await at(760,200);await p.click('[data-pzsel="star2"]');
  await p.click('[data-pzown="1"]');
  for(const [k,x,y] of [['muro',600,270],['fango',500,150],['rampa',700,380],['cespuglio',450,420],['staccionata',820,330],['arnia',860,180],['nido',880,420],['trappola',650,200]]){await p.click(`[data-pztool="p:${k}"]`);await at(x,y);await p.click(`[data-pztool="p:${k}"]`)}
  await at(820,330);for(let k=0;k<3;k++)await p.click('[data-pzsel="rot"]');
  const E=await p.evaluate(()=>window.__pze());
  ok(E.items.length===11&&E.items.some(i=>i.k==='staccionata'&&i.rot===90)&&E.items.filter(i=>i.cat==='u'&&i.side===1).length===2,'editor: personaggi dei due lati, oggetti di scena, staccionata girata di 90° in tre scatti da 30°');
  ok(E.items.find(i=>i.k==='staccionata').side===1&&E.items.find(i=>i.k==='arnia').side===1,'con «Di chi è: Bot» staccionata e arnia sono del bot');
  await at(820,330);await p.click('[data-pzselown="2"]');ok((await p.evaluate(()=>window.__pze())).items.find(i=>i.k==='staccionata').side===2,'la staccionata selezionata si può rendere neutra');await p.click('[data-pzselown="1"]');
  {const n=async()=>(await p.evaluate(()=>window.__pze())).items.length,n0=await n();await p.mouse.move(5,5);
    await p.keyboard.press('Control+c');await p.keyboard.press('Control+v');const n1=await n();const cp=(await p.evaluate(()=>window.__pze())).items.slice(-1)[0];
    await p.keyboard.press('Delete');const n2=await n();await at(820,330);await p.keyboard.press('Control+x');const n3=await n();await p.keyboard.press('Control+v');const n4=await n();
    const back=(await p.evaluate(()=>window.__pze())).items.find(i=>i.k==='staccionata');
    ok(n1===n0+1&&cp.k==='staccionata'&&cp.side===1&&cp.rot===90&&n2===n0&&n3===n0-1&&n4===n0&&back&&back.rot===90,`tastiera: Ctrl+C/Ctrl+V copia, Canc elimina, Ctrl+X/Ctrl+V sposta (${[n0,n1,n2,n3,n4]})`)}
  {const st=()=>p.evaluate(()=>window.__pze()),n0=(await st()).items.length;
    await at(600,270);await p.keyboard.down('Shift');await at(500,150);await p.keyboard.up('Shift');
    const selN=await p.$$eval('#pzeField .sel',l=>l.length),pos0=(await st()).items.filter(i=>i.k==='muro'||i.k==='fango').map(i=>[i.x,i.y]);
    const box=await p.$('#pzeField').then(e=>e.boundingBox()),X=x=>box.x+x/960*box.width,Y=y=>box.y+y/540*box.height;
    await p.mouse.move(X(600),Y(270));await p.mouse.down();await p.mouse.move(X(620),Y(290),{steps:4});await p.mouse.up();
    const pos1=(await st()).items.filter(i=>i.k==='muro'||i.k==='fango').map(i=>[i.x,i.y]);
    const moved=pos1.every((q,k)=>Math.abs(q[0]-pos0[k][0]-20)<=2&&Math.abs(q[1]-pos0[k][1]-20)<=2);
    await p.mouse.move(5,5);await p.keyboard.press('Control+c');await p.keyboard.press('Control+v');const n1=(await st()).items.length;
    await p.keyboard.press('Delete');const n2=(await st()).items.length;
    await p.keyboard.down('Shift');await p.mouse.move(X(30),Y(30));await p.mouse.down();await p.mouse.move(X(300),Y(500),{steps:4});await p.mouse.up();await p.keyboard.up('Shift');
    const band=await p.$$eval('#pzeField .sel',l=>l.length);
    await p.mouse.move(X(600),Y(270));await p.mouse.down();await p.mouse.move(X(580),Y(250),{steps:4});await p.mouse.up();
    ok(selN===2&&moved&&n1===n0+2&&n2===n0&&band>=1,`Shift: selezione multipla (${selN}), spostati insieme, copiati e incollati insieme (${n0}→${n1}→${n2}), selezione a rettangolo (${band})`)}
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-pzeact="down"]')]);const js=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  ok(js.enemy.length===2&&js.mine.length===1&&js.props.length===8&&js.enemy[0].px<480,'il file scaricato ha squadre, oggetti e coordinate giuste');
  await p.click('[data-pzeact="copy"]');const tx=JSON.parse(await p.inputValue('#pzeTxt'));ok(tx.props.length===8&&tx.enemy.length===2,'Copia testo: il puzzle come testo, da incollare in chat');
  await p.fill('#pzeTxt',JSON.stringify({...tx,title:'Incollato'}));await p.click('[data-pzeact="paste"]');ok((await p.inputValue('[data-pze="title"]'))==='Incollato','Carica testo rimette il puzzle nell\'editor');
  await p.evaluate(()=>{document.getElementById('banner').classList.add('hidden')});
  await p.click('[data-pzeact="test"]');await p.waitForFunction(()=>window.__g()&&window.__g().phase==='shop'&&window.__g().puzzle.custom);
  await p.click('#readyBtn');await p.waitForFunction(()=>['battle','over'].includes(window.__g().phase),null,{timeout:30000});
  ok(await p.evaluate(()=>{const S=window.__g().sim;return S.plots.length===1&&S.muds.length===1&&S.ramps.length===1&&S.mist&&S.units.some(u=>u.type==='staccionata'&&Math.abs(u.ang-Math.PI/2)<.01)&&S.units.some(u=>u.type==='arnia')&&S.fakes.length===1&&S.traps.length===1}),'in battaglia ci sono tutti gli oggetti di scena');
  if(await p.isVisible('[data-speed="4"]'))await p.click('[data-speed="4"]');
  await p.waitForFunction(()=>window.__g().phase==='over',null,{timeout:120000});
  ok(await p.isVisible('[data-pzedback]'),'a fine prova si torna all\'editor');await p.click('[data-pzedback]');ok(await p.isVisible('#pzEdit'),'di nuovo nell\'editor');
  await p.screenshot({path:path.join(os.tmpdir(),'pzedit.png')});
  }catch(e){ok(false,'eccezione: '+e.message)}
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close();fs.unlinkSync(tmp)})();
