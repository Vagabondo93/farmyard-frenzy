// Matrice "batte / perde": verifica in simulazione ogni affermazione delle carte.
// Per "A batte B" gioca K quartetti di partite con le stesse squadre di contorno casuali (X contro Y, stesso seme):
//   X contro Y · X+A contro Y · X contro Y+B · X+A contro Y+B
// Interazione = W(A,B) − W(A,·) − W(·,B) + W(·,·)  (W = punteggio di X: vittoria 1, pari 0,5)
// > 0: A rende meno pericoloso B (A batte B). Toglie di mezzo la forza generale di A e di B.
// Uso: node tools/matrice.js [K=48] [oro contorno=10]    → riepilogo + tools/matrice.md (+ tools/matrice.json)
//      SOLO=cane,mucca node tools/matrice.js            → solo le affermazioni di questi personaggi
//      NONSCRITTE=1 node tools/matrice.js               → prova le coppie che nessuna carta cita, cerca vantaggi non scritti
//      RIPROVA=smentita (o scoperta, con NONSCRITTE=1)  → ripete solo quelle col verdetto dato nell'ultimo .json
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
const K=+process.argv[2]||48,BUDGET=+process.argv[3]||10,PAR=Math.max(1,Math.min(4,os.cpus().length));
(async()=>{
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace('let G;',
 'let G;window.__api={UNITS:()=>UNITS,COST:()=>COST,makeSim:(s)=>makeSim(s),step:(S,d)=>step(S,d),setG:g=>{G=g},pos:(t,n,r)=>defaultPos(t,n,r),mul:mulberry};');
const tmp=path.join(os.tmpdir(),'ff-matrice-'+process.pid+'.html');fs.writeFileSync(tmp,src);
const b=await chromium.launch();const errs=[];
const pages=[];for(let i=0;i<PAR;i++){const p=await b.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+tmp);pages.push(p)}
// affermazioni dalle carte
const claims=await pages[0].evaluate(()=>{const U=window.__api.UNITS(),N=new Map();for(const [k,u] of Object.entries(U))if(!u.hidden)N.set(u.n.toLowerCase(),k);
  const find=w=>{w=w.trim().toLowerCase().replace(/\s*(★+|se .*|scoperta|visibili?|invisibili?|nemic[oi])\s*$/,'').trim();if(N.has(w))return N.get(w);const f=[...N.keys()].find(n=>n.split(' ')[0]===w);return f?N.get(f):null};
  const out=new Map();
  for(const [a,u] of Object.entries(U)){if(u.hidden)continue;
    for(const [lab,s,sg] of [['batte',u.beats,1],['perde',u.loses,-1]])if(s)for(const w of s.split(',')){const bk=find(w);if(!bk||bk===a)continue;
      // "A batte B" e "B perde contro A" sono la stessa affermazione: la tengo una volta, orientata da A
      const key=a<bk?a+'|'+bk:bk+'|'+a,sign=a<bk?sg:-sg,c=out.get(key)||{a:a<bk?a:bk,b:a<bk?bk:a,sign,src:[]};
      if(c.sign!==sign)c.conflict=true;c.src.push(`${u.n} ${lab} ${w.trim()}`);out.set(key,c)}}
  const list=[...out.values()];
  // coppie che nessuna carta cita (A<B in ordine alfabetico, orientate da A)
  const keys=Object.keys(U).filter(k=>!U[k].hidden).sort(),free=[];
  for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++)if(!out.has(keys[i]+'|'+keys[j]))free.push({a:keys[i],b:keys[j],sign:1,free:true,src:[`${U[keys[i]].n} contro ${U[keys[j]].n}`]});
  return {list,free}});
const NS=!!process.env.NONSCRITTE,BASE=NS?'matrice-nonscritte':'matrice',ALL=NS?claims.free:claims.list;
const SOLO=process.env.SOLO?process.env.SOLO.split(','):null;
// RIPROVA=smentita: ripete solo le affermazioni con quel verdetto nell'ultimo tools/matrice.json
const RIP=process.env.RIPROVA?new Set(JSON.parse(fs.readFileSync(path.join(__dirname,BASE+'.json'),'utf8')).filter(r=>process.env.RIPROVA.split(',').includes(r.v)).map(r=>r.a+'|'+r.b)):null;
const todo=ALL.filter(c=>(!SOLO||SOLO.includes(c.a)||SOLO.includes(c.b))&&(!RIP||RIP.has(c.a+'|'+c.b)));
console.log(`${ALL.length} ${NS?'coppie non scritte':'affermazioni'} (${todo.length} da provare), ${K} quartetti ciascuna, contorno ${BUDGET} oro, ${PAR} processi`);
const runClaim=(p,c,seed)=>p.evaluate(({c,K,BUDGET,seed})=>{const A=window.__api,U=A.UNITS(),C=A.COST(),rng=A.mul(seed);
  const cost=t=>U[t].cost??C[U[t].t];
  const fog=U[c.a].fogOnly||U[c.b].fogOnly,cls=U[c.a].classicOnly||U[c.b].classicOnly||U[c.a].noFog||U[c.b].noFog;if(fog&&cls)return {skip:'mappe diverse (una solo Nebbia, l\'altra solo classica)'};
  const VAR=fog?'fog':'classic';
  const types=Object.keys(U).filter(k=>!U[k].hidden&&!U[k].nuovo&&!U[k].max1&&(VAR==='fog'||!U[k].fogOnly)&&!(VAR==='fog'&&(U[k].noFog||U[k].classicOnly))&&k!==c.a&&k!==c.b);
  const thieves=types.filter(t=>U[t].tags.includes('Ladro')&&!U[t].tags.includes('Oggetto'));
  const filler=()=>{let g=BUDGET,list=[],guard=0;const th=thieves.filter(t=>cost(t)<=g);const t0=th[Math.floor(rng()*th.length)];list.push(t0);g-=cost(t0);
    while(g>=1&&list.length<5&&guard++<60){const t=types[Math.floor(rng()*types.length)];if(cost(t)>g)continue;g-=cost(t);list.push(t)}return list};
  const mk=(list,r)=>list.map((t,i)=>({uid:i+1,type:t,star:1,order:null,bench:false,...A.pos(t,i,r)}));
  const play=(X,Y,xs,s)=>{const r=A.mul(s^0x9e37),tX=mk(X,r),tY=mk(Y,r),pl=xs?[{board:tY},{board:tX}]:[{board:tX},{board:tY}];
    A.setG({me:0,variant:VAR,mode:'bot',round:4,players:pl});const S=A.makeSim(s);let k=0;while(!S.over&&k++<6000)A.step(S,1/60);
    const w=S.over?S.over.winner:null;return w===null?.5:(w===(xs?1:0)?1:0)};
  const I=[],cells=[0,0,0,0];
  for(let i=0;i<K;i++){const X=filler(),Y=filler(),s=Math.floor(rng()*1e9),xs=rng()<.5;
    const w00=play(X,Y,xs,s),wA=play([...X,c.a],Y,xs,s),wB=play(X,[...Y,c.b],xs,s),wAB=play([...X,c.a],[...Y,c.b],xs,s);
    cells[0]+=w00;cells[1]+=wA;cells[2]+=wB;cells[3]+=wAB;I.push(wAB-wA-wB+w00)}
  const m=I.reduce((a,b)=>a+b,0)/K,sd=Math.sqrt(I.reduce((a,b)=>a+(b-m)**2,0)/(K-1));
  return {I:m,se:sd/Math.sqrt(K),cells:cells.map(x=>x/K),VAR}},{c,K,BUDGET,seed});
const res=[];let next=0,done=0;const t0=Date.now();
await Promise.all(pages.map(async p=>{while(next<todo.length){const c=todo[next++];const r=await runClaim(p,c,(next*7919)>>>0);res.push({...c,...r});
  if(++done%20===0)console.log(`  ${done}/${todo.length} (${Math.round((Date.now()-t0)/1000)} s)`)}}));
await b.close();fs.unlinkSync(tmp);
// verdetto: l'interazione va nel verso dichiarato (sign) e oltre 1,5 errori standard
const U=await (async()=>{const x={};return x})();
const verdict=r=>{if(r.skip)return 'saltata';if(r.free){const z=Math.abs(r.I)/(r.se||1e-9);return z>2.5&&Math.abs(r.I)>=.06?'scoperta':'nessun effetto'}const z=r.I*r.sign/(r.se||1e-9);return z>1.5?'confermata':z<-1.5?'smentita':'incerta'};
for(const r of res)r.v=verdict(r);
const cnt=v=>res.filter(r=>r.v===v).length,pc=x=>(x*100).toFixed(0)+'%';
let md=`# Matrice batte / perde\n\n_${res.length} affermazioni, ${K} quartetti di partite ciascuna, contorno ${BUDGET} oro (\`node tools/matrice.js\`)._\n\n`+
  `Interazione: quanto la presenza di A cambia l'effetto di B sul risultato (punti percentuali). Positiva = A batte B.\n\n`+
  `Scoperte ${cnt('scoperta')} · nessun effetto ${cnt('nessun effetto')} · confermate ${cnt('confermata')} · incerte ${cnt('incerta')} · **smentite ${cnt('smentita')}** · saltate ${cnt('saltata')}\n\n`;
for(const v of ['scoperta','smentita','incerta','confermata','nessun effetto','saltata']){const L=res.filter(r=>r.v===v).sort((x,y)=>(x.I*x.sign)-(y.I*y.sign));if(!L.length)continue;
  md+=`## ${v[0].toUpperCase()+v.slice(1)} (${L.length})\n\n| Affermazione | Interazione | ± | Mappa |\n|---|---|---|---|\n`+
    L.map(r=>`| ${r.src.join(' · ')}${r.conflict?' ⚠️ carte in contraddizione':''} | ${r.skip?'–':(r.I*r.sign>=0?'+':'')+pc(r.I*r.sign)} | ${r.skip?r.skip:pc(r.se)} | ${r.VAR||''} |`).join('\n')+'\n\n'}
const suf=process.env.RIPROVA?'-riprova':'';fs.writeFileSync(path.join(__dirname,BASE+suf+'.md'),md);fs.writeFileSync(path.join(__dirname,BASE+suf+'.json'),JSON.stringify(res));
console.log(`Scoperte ${cnt('scoperta')}, nessun effetto ${cnt('nessun effetto')}, confermate ${cnt('confermata')}, incerte ${cnt('incerta')}, smentite ${cnt('smentita')}, saltate ${cnt('saltata')} · ${Math.round((Date.now()-t0)/1000)} s`);
for(const r of res.filter(r=>r.v==='smentita'))console.log(`  SMENTITA  ${r.src.join(' · ')}  (${pc(r.I*r.sign)} ± ${pc(r.se)})`);
for(const r of res.filter(r=>r.v==='scoperta').sort((x,y)=>Math.abs(y.I)-Math.abs(x.I))){const [w,l]=r.I>0?[r.a,r.b]:[r.b,r.a];console.log(`  NON SCRITTA  ${w} batte ${l}  (+${pc(Math.abs(r.I))} ± ${pc(r.se)})`)}
console.log('Report: tools/'+BASE+(process.env.RIPROVA?'-riprova':'')+'.md');if(errs.length)console.log('ERRORI: '+errs.slice(0,3).join(' | '));
})();
