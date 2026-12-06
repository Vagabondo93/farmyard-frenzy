// Test: Pronto si preme solo guardando il campo; la Royal Rumble amichevole non cambia l'Elo.
// Uso: node tools/test-pronto.js
const {chromium,devices}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f==='/')f='/index.html';
  const p=path.join(ROOT,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end()}
  let body=fs.readFileSync(p);if(f==='/index.html')body=body.toString().replace('let G;','let G;window.__g=()=>G;window.__db=()=>DB;');
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(body)});
  s.listen(0,'127.0.0.1',()=>res(s))})}
(async()=>{
  const srv=await serve(),url=`http://127.0.0.1:${srv.address().port}/`,errs=[];
  const b=await chromium.launch();
  const init=fs.readFileSync(path.join(__dirname,'mock-db.js'),'utf8')+";try{localStorage.setItem('uovo-tut','1')}catch(e){}";
  for(const [nome,opt] of [['telefono in orizzontale',{...devices['Pixel 7 landscape']}]]){
    console.log('Pronto · '+nome);
    const ctx=await b.newContext({...opt,locale:'it-IT'});await ctx.route(/firebase-config\.js/,r=>r.fulfill({contentType:'text/javascript',body:'window.FF_FIREBASE=null;'}));await ctx.addInitScript({content:init});
    const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(url);await p.waitForTimeout(500);
    await p.evaluate(()=>openPlay('bot','classic'));await p.click('#botBtn');await p.waitForSelector('#game:not(.hidden)');await p.waitForTimeout(300);
    const lab=()=>p.evaluate(()=>[...document.querySelectorAll('#readyBtn span')].find(s=>getComputedStyle(s).display!=='none').textContent);
    ok((await lab()).includes('Pronto'),`sul campo il pulsante dice "${await lab()}"`);
    await p.tap('#quickNav [data-go="shopPanel"]');await p.waitForTimeout(900);
    ok((await lab()).includes('campo'),`dal market il pulsante dice "${await lab()}"`);
    await p.tap('#readyBtn');await p.waitForTimeout(900);
    ok(await p.evaluate(()=>window.__g().phase==='shop'),'premuto dal market non fa partire la battaglia');
    ok((await lab()).includes('Pronto'),`e riporta al campo: ora dice "${await lab()}"`);
    await p.evaluate(()=>{const g=window.__g(),me=g.players[g.me];if(!me.board.some(x=>!x.bench))me.board.push({uid:990,type:'ladro',star:1,order:null,bench:false,px:150,py:270})});
    await p.tap('#readyBtn');await p.waitForTimeout(600);
    ok(await p.evaluate(()=>window.__g().phase!=='shop'),'dal campo Pronto fa partire la battaglia');
    await ctx.close()}
  console.log('Royal Rumble amichevole');
  {const ctx=await b.newContext({locale:'it-IT'});await ctx.route(/firebase-config\.js/,r=>r.fulfill({contentType:'text/javascript',body:'window.FF_FIREBASE=null;'}));await ctx.addInitScript({content:init});
   const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(url+'?u=rum');await p.waitForSelector('#nickIn',{state:'visible'});await p.fill('#nickIn','rumT');await p.click('#regBtn');await p.waitForSelector('#meBox:not(.hidden)');
   for(const pt of ['friendly','ranked']){await p.evaluate(pt=>openPlay(pt,'rumble'),pt);const t=await p.textContent('#rumbleOnline');await p.click('#rumbleOnline');await p.waitForSelector('#rumbleBox:not(.hidden)');
     const code=await p.textContent('#roomCode'),rk=await p.evaluate(c=>window.__db().doc('rooms/'+c).get().then(d=>d.data().ranked),code);
     ok(rk===(pt==='ranked')&&t.includes(pt==='ranked'?'classificata':'amichevole'),`da ${pt==='ranked'?'Classificata':'Amichevole'}: "${t.trim()}", stanza ranked=${rk}`);
     await p.evaluate(()=>{try{leaveRumble&&leaveRumble()}catch(e){}});await p.reload();await p.waitForSelector('#meBox:not(.hidden)')}
   await ctx.close()}
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close();srv.close();
})();
