// Censimento del contenuto: per ogni personaggio, potere ★★★, ordine e puzzle controlla che ci sia tutto
// (immagini, animazioni, testi della carta, consigli, traduzioni) e che i numeri scritti sulle carte
// si ritrovino nei valori del codice.
// Uso: node tools/censimento.js            → riepilogo + report completo in tools/censimento.md
//      STRICT=1 node tools/censimento.js   → esce con errore se ci sono ERRORI (non avvisi)
// ERRORE = manca qualcosa di sicuro (file, traduzione, nome inesistente). AVVISO = da controllare a occhio.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const ROOT=path.join(__dirname,'..');
global.window={};for(const l of ['en','es','fr'])require(path.join(ROOT,'lang',l+'.js'));
const LANGS=['en','es','fr'],I18N=window.FF_I18N;
const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'),PRE=new Set((sw.match(/PRECACHE=\[([\s\S]*?)\]/)[1].match(/['"`]([^'"`]+)['"`]/g)||[]).map(s=>s.slice(1,-1).replace(/^\.\//,'')));
function serve(){return new Promise(res=>{const s=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f==='/')f='/index.html';
  if(f==='/firebase-config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end('window.FF_FIREBASE=null;')}
  const p=path.join(ROOT,f);if(!fs.existsSync(p)){r.writeHead(404);return r.end()}
  let body=fs.readFileSync(p);if(f==='/index.html')body=body.toString().replace('let G;','let G;window.__cz=()=>({UNITS,P3,ADV,ANIM,ABIL,STN,ORDERS,DOMESTICI});window.__tr=s=>tr(s);');
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':f.endsWith('.webp')?'image/webp':f.endsWith('.png')?'image/png':'application/octet-stream'});r.end(body)});
  s.listen(0,'127.0.0.1',()=>res(s))})}
const out={};const add=(sez,liv,msg)=>{(out[sez]=out[sez]||[]).push([liv,msg])};
const exists=f=>fs.existsSync(path.join(ROOT,f));
// numeri scritti nel testo ("155", "1,5", "30%", "×2") e loro forme possibili nel codice
const nums=t=>[...t.replace(/★+/g,'').matchAll(/(×|[+−-])?(\d+(?:,\d+)?)(\s?%)?/g)].map(m=>({raw:m[0].trim(),v:+m[2].replace(',','.'),pct:!!m[3],x:m[1]==='×'}));
function flatNums(o,acc=new Set(),d=0){if(d>4||o==null)return acc;if(typeof o==='number')acc.add(o);else if(typeof o==='object')for(const v of Object.values(o))flatNums(v,acc,d+1);return acc}
const SRC=fs.readFileSync(path.join(ROOT,'index.html'),'utf8').split('\n');
const CODEN=(k,u={})=>{const fl=Object.keys(u).filter(f=>f.length>2&&!['img','tags','role','beats','loses','cost','prio','bonus'].includes(f)),re=new RegExp(`\\b${k}\\b`+(fl.length?`|def\\.(${fl.join('|')})\\b`:'')),S=new Set();for(const l of SRC)if(re.test(l)&&!/^\s*(d:|[a-z0-9]+:\{n:)/.test(l))for(const m of l.matchAll(/(?<![\w.])(\d*\.?\d+)(?![\w])/g))S.add(+m[1]);return S};
const near=(a,b)=>Math.abs(a-b)<=Math.max(1e-6,Math.abs(b)*.011);
function numOK(n,S){const c=[n.v];if(n.pct)c.push(n.v/100,1+n.v/100,1-n.v/100);if(n.x)c.push(n.v);if(!n.pct&&n.v<=10)c.push(n.v/10);
  for(const s of S)for(const x of c)if(near(s,x))return true;return false}
// numeri controllati a mano: il valore sta in un altro personaggio (Germoglio, Monete, Arnia, Trappola) o è un prodotto
const VERIFICATI={cane:['×1,9'],coltivatore:['0,75'],benefattore:['2,5'],oca:['+35%'],lepre:['3'],apicoltore:['85'],trombettiere:['+35%','8'],bracconiere:['2,5','15'],serpente:['5%']};
(async()=>{
  const srv=await serve(),b=await chromium.launch(),p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('uovo-tut','1')}catch(e){}});
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);await p.waitForTimeout(800);
  const D=await p.evaluate(()=>{const z=window.__cz();const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='function'?undefined:v));
    const U={};for(const k in z.UNITS){const u=z.UNITS[k];U[k]=strip(Object.assign({},u,{img:typeof u.img==='string'?u.img.slice(0,200):null}))}
    return {U,P3:strip(z.P3),ADV:strip(z.ADV),ANIM:strip(z.ANIM),ABIL:strip(z.ABIL),STN:strip(z.STN),ORDERS:strip(z.ORDERS),DOM:z.DOMESTICI,PZ:window.FF_PUZZLES||[]}});
  // dimensioni reali dei fogli di animazione
  const files=[];for(const k in D.ANIM)for(const m in D.ANIM[k])if(D.ANIM[k][m]&&D.ANIM[k][m].n)files.push(`icons/anim/${k}-${m}.webp`);
  const dims=await p.evaluate(fs=>Promise.all(fs.map(f=>new Promise(r=>{const i=new Image();i.onload=()=>r([f,i.naturalWidth,i.naturalHeight]);i.onerror=()=>r([f,0,0]);i.src=f}))),files);
  const DIM=Object.fromEntries(dims.map(([f,w,h])=>[f,{w,h}]));
  const U=D.U,NAMES=new Map(Object.entries(U).map(([k,u])=>[u.n.toLowerCase(),k]));
  const playable=k=>!U[k].hidden&&!(U[k].tags||[]).includes('Oggetto');
  const TRQ=[];const tr=(sez,txt,dove)=>{if(txt&&/[a-zà-ù]{3}/i.test(txt))TRQ.push([sez,txt,dove])};
  // parole ammesse in "batte/perde" oltre ai nomi dei personaggi
  const GEN=/^(animali|umani|selvatici|domestici|volanti|ladri|ladri visibili|ladri lenti|trappole|esche|tiratori|difensori|scavatori|invisibili|strutture|oggetti|piccoli|animali piccoli|corpo a corpo|chi vola|talpa scoperta|squadre|chi |tutti|staccionate|ladro invisibile)/i;
  console.log('Censimento del contenuto');
  for(const k of Object.keys(U)){const u=U[k],sez='Personaggi',nm=`${u.n} (${k})`;if(u.hidden){tr('Traduzioni',u.n,`${nm} nome`);tr('Traduzioni',u.d,`${nm} descrizione`);continue}const pl=playable(k);
    // immagine
    if(!u.img)add(sez,'ERRORE',`${nm}: nessuna immagine`);
    else if(u.img.startsWith('data:'))add(sez,'AVVISO',`${nm}: usa ancora il disegno vettoriale, non un'illustrazione`);
    else{const f=u.img.replace(/^\.\//,'');if(!exists(f))add(sez,'ERRORE',`${nm}: il file ${f} non esiste`);else if(!PRE.has(f))add(sez,'ERRORE',`${nm}: ${f} non è in PRECACHE (sw.js)`)}
    // animazioni
    const A=D.ANIM[k];
    if(pl&&!A)add(sez,'AVVISO',`${nm}: nessuna animazione in campo`);
    if(pl&&A&&!A.walk&&!A.fly&&!(u.role==='static'&&A.idle))add(sez,'AVVISO',`${nm}: manca l'animazione di camminata/volo`);
    if(pl&&A&&!u.dmg===false&&u.dmg>0&&!A.atk&&!A.fly)add(sez,'AVVISO',`${nm}: attacca ma non ha l'animazione di attacco`);
    if(A)for(const m in A){const a=A[m];if(!a||!a.n)continue;const f=`icons/anim/${k}-${m}.webp`;
      if(!exists(f)){add(sez,'ERRORE',`${nm}: manca il foglio ${f}`);continue}
      if(!PRE.has(f))add(sez,'ERRORE',`${nm}: ${f} non è in PRECACHE`);
      const d=DIM[f];if(d&&d.w&&a.fw&&Math.abs(d.w-a.n*a.fw)>a.n*2)add(sez,'AVVISO',`${nm}: ${m} largo ${d.w}px ma ANIM dice ${a.n}×${a.fw}=${a.n*a.fw}`);
      if(d&&d.h&&a.fh&&Math.abs(d.h-a.fh)>2)add(sez,'AVVISO',`${nm}: ${m} alto ${d.h}px ma ANIM dice fh ${a.fh}`)}
    // testi della carta
    if(!u.d)add(sez,'ERRORE',`${nm}: manca la descrizione`);
    if(pl&&!u.beats)add(sez,'AVVISO',`${nm}: manca "batte"`);
    if(pl&&!u.loses)add(sez,'AVVISO',`${nm}: manca "perde"`);
    for(const [lab,s] of [['batte',u.beats],['perde',u.loses]])if(s)for(let w of s.split(',')){w=w.trim();const base=w.replace(/\s*(★+|se .*|scoperta|visibili?|invisibili?|lenti|nemico|alleato)\s*$/i,'').trim().toLowerCase();
      const first=[...NAMES.keys()].find(n=>n.split(' ')[0]===base);
      if(!NAMES.has(base)&&!NAMES.has(w.toLowerCase())&&!first&&!GEN.test(w))add(sez,'AVVISO',`${nm}: in "${lab}" «${w}» non è il nome di un personaggio`);
      const ref=NAMES.get(base)||(first&&NAMES.get(first));if(ref===k)add(sez,'INFO',`${nm}: cita se stesso in "${lab}" (contro i suoi simili nemici)`)}
    // batte X e X batte lui insieme? coerenza a coppie
    // numeri della descrizione
    if(u.d){const S=flatNums(u);for(const v of CODEN(k,u))S.add(v);for(const n of nums(u.d))if(!numOK(n,S)&&!(VERIFICATI[k]||[]).includes(n.raw))add('Numeri sulle carte','AVVISO',`${nm}: «${n.raw}» nel testo non corrisponde a nessun valore del codice`)}
    // consigli del market (Principiante e Intermedio: personaggi Comuni e Non comuni)
    if(pl&&u.t<=2&&!D.ADV[k])add(sez,'AVVISO',`${nm}: nessun consiglio nel market (ADV), ma esce ai livelli con i consigli`);
    if(D.ADV[k])for(const s of D.ADV[k].s||[])if(!U[s])add(sez,'ERRORE',`${nm}: il consiglio cita «${s}» che non esiste`);
    // potere ★★★
    if(pl&&!D.P3[k])add('Poteri ★★★','ERRORE',`${nm}: nessun potere ★★★`);
    if(D.P3[k]){const q=D.P3[k];if(!q.n||!q.d)add('Poteri ★★★','ERRORE',`${nm}: potere senza nome o descrizione`);
      const S=flatNums(Object.assign({},u,q.m||{}));for(const v of CODEN(k,Object.assign({},u,q.m||{})))S.add(v);for(const n of nums(q.d||''))if(!numOK(n,S))add('Numeri sulle carte','AVVISO',`${nm} ★★★ «${q.n}»: «${n.raw}» non corrisponde a nessun valore`);
      tr('Traduzioni',q.n,`${nm} ★★★ nome`);tr('Traduzioni',q.d,`${nm} ★★★ testo`)}
    // icone di stato
    for(const s of D.ABIL[k]||[]){if(!D.STN[s])add(sez,'ERRORE',`${nm}: icona di stato «${s}» senza nome`);const f=`icons/st/${s}.webp`;if(!exists(f))add(sez,'ERRORE',`${nm}: manca ${f}`)}
    // categoria del triangolo
    if(u.bonusCat&&!/Umano:|Selvatico:|Domestico:/.test(u.d||''))add(sez,'AVVISO',`${nm}: ha un bonus del triangolo ma la carta non lo dice`);
    if(u.nuovo)add(sez,'INFO',`${nm}: segnato "nuovo" (escluso dalle classificate)`);
    // traduzioni
    tr('Traduzioni',u.n,`${nm} nome`);tr('Traduzioni',u.d,`${nm} descrizione`);tr('Traduzioni',u.beats,`${nm} batte`);tr('Traduzioni',u.loses,`${nm} perde`);
    if(D.ADV[k])tr('Traduzioni',D.ADV[k].t,`${nm} consiglio`)}
  // coerenza batte/perde a coppie: A batte B ma anche B batte A
  for(const a in U)for(const bk in U){if(a>=bk||!U[a].beats||!U[bk].beats)continue;const has=(s,n)=>s.split(',').map(x=>x.trim().toLowerCase()).includes(n.toLowerCase());
    if(has(U[a].beats,U[bk].n)&&has(U[bk].beats,U[a].n))add('Batte / perde','AVVISO',`${U[a].n} e ${U[bk].n} dicono entrambi di battere l'altro`);
    if(has(U[a].loses,U[bk].n)&&has(U[bk].loses,U[a].n))add('Batte / perde','AVVISO',`${U[a].n} e ${U[bk].n} dicono entrambi di perdere contro l'altro`)}
  for(const a in U)for(const bk in U){if(a===bk||!U[a].beats||!U[bk].loses)continue;}
  // ordini
  for(const [k,o] of Object.entries(D.ORDERS)){const nm=`Ordine ${o.n} (${k})`;
    if(!o.d)add('Ordini','ERRORE',`${nm}: manca la descrizione`);
    if(o.img){const f=o.img.replace(/^\.\//,'');if(!exists(f))add('Ordini','ERRORE',`${nm}: manca ${f}`);else if(!PRE.has(f))add('Ordini','ERRORE',`${nm}: ${f} non è in PRECACHE`)}
    else if(!o.noImg)add('Ordini','AVVISO',`${nm}: solo emoji, nessuna icona disegnata`);
    tr('Traduzioni',o.n,nm+' nome');tr('Traduzioni',o.d,nm+' testo')}
  // puzzle
  for(const z of D.PZ){const nm=`Puzzle ${z.n} «${z.title}»`;
    for(const f of ['title','desc','hint','win'])if(!z[f])add('Puzzle','ERRORE',`${nm}: manca ${f}`);else tr('Traduzioni',z[f],`${nm} ${f}`);
    for(const [t] of z.shop||[])if(!U[t])add('Puzzle','ERRORE',`${nm}: nel market c'è «${t}» che non esiste`);
    for(const e of [...(z.enemy||[]),...(z.mine||[])])if(!U[e.type])add('Puzzle','ERRORE',`${nm}: personaggio «${e.type}» inesistente`);
    for(const t of [...(z.shop||[]).map(s=>s[0]),...(z.enemy||[]).map(e=>e.type)])if(U[t]&&U[t].nuovo)add('Puzzle','INFO',`${nm}: usa ${U[t].n}, segnato "nuovo"`);
    if(!z.sol||!z.sol.length)add('Puzzle','AVVISO',`${nm}: nessuna soluzione registrata`)}
  // traduzioni: stessa funzione tr() del gioco, lingua per lingua
  const miss={};for(const l of LANGS){const q=await b.newPage();await q.addInitScript(()=>{try{localStorage.setItem('uovo-tut','1')}catch(e){}});await q.goto(`http://127.0.0.1:${srv.address().port}/?lang=${l}`);await q.waitForTimeout(500);
    const r=await q.evaluate(L=>L.map(t=>window.__tr(t)===t),TRQ.map(x=>x[1]));r.forEach((u,i)=>{if(u&&!(I18N[l][TRQ[i][1]]===TRQ[i][1]))(miss[i]=miss[i]||[]).push(l)});await q.close()}
  for(const i in miss){const [sez,txt,dove]=TRQ[i];add(sez,'ERRORE',`${dove} [${miss[i].join(',')}]: «${txt.slice(0,70)}${txt.length>70?'…':''}»`)}
  // immagini nella cartella non usate da nessuno
  const used=new Set([...Object.values(U).map(u=>u.img),...files,...Object.values(D.ORDERS).map(o=>o.img)].filter(Boolean).map(f=>f.replace(/^\.\//,'')));
  const src=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  for(const f of fs.readdirSync(path.join(ROOT,'icons/anim')))if(!used.has('icons/anim/'+f)&&!src.includes(f.replace('.webp','')))add('File','AVVISO',`icons/anim/${f} non è usato da nessuna animazione`);
  for(const f of PRE)if(!/^https?:/.test(f)&&f&&f!=='/'&&!exists(f))add('File','ERRORE',`PRECACHE cita ${f} che non esiste`);
  if(errs.length)add('Pagina','ERRORE','errori JavaScript: '+errs.join(' | '));
  // riepilogo
  let md=`# Censimento del contenuto\n\n_Generato da \`node tools/censimento.js\`._\n\n`,ne=0,nw=0;
  for(const [sez,L] of Object.entries(out)){const e=L.filter(x=>x[0]==='ERRORE').length,w=L.filter(x=>x[0]==='AVVISO').length;ne+=e;nw+=w;
    console.log(`  ${sez.padEnd(20)} ${String(e).padStart(3)} errori  ${String(w).padStart(3)} avvisi`);
    md+=`## ${sez} (${e} errori, ${w} avvisi)\n\n`+L.sort((a,b)=>a[0].localeCompare(b[0])).map(([l,m])=>`- **${l}** ${m}`).join('\n')+'\n\n'}
  console.log(`Totale: ${ne} errori, ${nw} avvisi · personaggi ${Object.values(U).filter(u=>!u.hidden).length}, ordini ${Object.keys(D.ORDERS).length}, puzzle ${D.PZ.length}`);
  fs.writeFileSync(path.join(__dirname,'censimento.md'),md);console.log('Report completo: tools/censimento.md');
  if(process.env.STRICT&&ne)process.exitCode=1;
  await b.close();srv.close();
})();
