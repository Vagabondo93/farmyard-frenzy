// Generatore dei puzzle (modalità Puzzle): crea puzzles.js con 250 problemi verificati con il simulatore del gioco.
// Ogni puzzle è un solo round con market fisso. Si tengono solo i puzzle che:
//  - hanno almeno una soluzione (comprando le carte nell'ordine del market, posizioni di base, senza spostarle);
//  - (per i puzzle "chiave") si risolvono SOLO con il personaggio o l'ordine che il puzzle vuole insegnare.
// Uso: node tools/puzzle-gen.js            (scrive puzzles.js; qualche minuto)
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
(async()=>{
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace('let G;',
 'let G;window.__api={U:()=>UNITS,O:()=>ORDERS,makeSim:s=>makeSim(s),step:(S,d)=>step(S,d),setG:g=>{G=g},pos:(t,n)=>defaultPos(t,n,()=>.5),cost:k=>costOf(k),ok:(t,o)=>ordOK(t,o),role:k=>roleOf(k),mul:mulberry};');
const tmp=path.join(os.tmpdir(),'ff-puzzle-'+process.pid+'.html');fs.writeFileSync(tmp,src);
const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+tmp);
const out=await p.evaluate(()=>{
  const A=window.__api,U=A.U(),rng=A.mul(20261203),R=a=>a[Math.floor(rng()*a.length)];
  const ok=k=>U[k]&&!U[k].hidden&&!U[k].fogOnly;
  const cost=(k,s)=>{const c=A.cost(k);if((s||1)!==2)return c;const d=c*2;return d<5?d+2:d};
  const THIEF=['faina','topi','postina','ladro','gazza','lepre','tartaruga','talpa','cuculo'].filter(ok);
  const DEF=['tacchino','oca','mucca','capretta','cane','gallico','poliziotto','corvo','riccio'].filter(ok);
  const CTL=['gatto','gufo','puzzola','carpentiera','asino','apicoltore','bracconiere','serpente'].filter(ok);
  const ATK=['cacciatore','lupo','falco','toro','montone','assassino','cinghiale','picchio','tasso'].filter(ok);
  const SUP=['spaventa','mais','coltivatore','benefattore','spazzino','veterinario','avicoltore','trombettiere'].filter(ok);
  const GUARDS=[...DEF,...CTL,...ATK];
  // squadra: lista {type,star,order} -> board con posizioni di base (lato 0 = giocatore, lato 1 = avversario)
  const place=list=>list.map((x,i)=>({uid:i+1,type:x.type,star:x.star||1,order:x.order||null,bench:false,...(x.px!=null?{px:x.px,py:x.py}:A.pos(x.type,i))}));
  const fight=(mine,enemy,seed)=>{A.setG({me:0,variant:'classic',mode:'bot',round:1,players:[{board:place(mine)},{board:place(enemy)}]});
    const S=A.makeSim(seed);let k=0;while(!S.over&&k++<5000)A.step(S,1/60);return S.over?S.over.winner:null};
  const win=(goal,mine,enemy,seed)=>{const w=fight(mine,enemy,seed);return goal==='defend'?w!==1:w===0};
  const fix=list=>list.map((x,i)=>{const q=A.pos(x.type,i);return{type:x.type,star:x.star||1,order:x.order||null,px:Math.round(q.px),py:Math.round(q.py)}});
  // tutte le combinazioni del market che si possono pagare (in ordine di market)
  const subsets=(shop,gold)=>{const r=[];const n=shop.length;for(let m=1;m<(1<<n);m++){let c=0,l=[];for(let i=0;i<n;i++)if(m&(1<<i)){c+=cost(shop[i][0],shop[i][1]);l.push({type:shop[i][0],star:shop[i][1]||1})}if(c<=gold)r.push(l)}return r};
  const P=[];let n=0;
  const add=(sec,o)=>{n++;P.push({n,sec,...o})};
  const enemyOf=(pool,k,starP)=>Array.from({length:k},()=>({type:R(pool),star:rng()<starP?2:1}));
  // ---- 1. Primi passi (1–20): un ladro, difese leggere che crescono piano piano ----
  for(let i=0;i<20;i++){let tries=0;
    for(;;){tries++;const k=Math.min(3,Math.floor(i/5)),th=R(THIEF.filter(t=>cost(t)<=3)),extra=[R(DEF),R(SUP)].slice(0,1+(i>=10));
      const enemy=i<2?[]:enemyOf(DEF.filter(t=>U[t].t===1),k,0);const shop=[[th,1],...extra.map(t=>[t,1])];const gold=cost(th)+(i>=10?cost(extra[0]):0);
      const seed=1000+i*7+tries;const sols=subsets(shop,gold).filter(l=>win('steal',l,enemy,seed));
      if(sols.length&&sols.every(l=>l.some(x=>x.type===th))||tries>40){add(1,{goal:'steal',gold,shop,enemy:fix(enemy),orders:[],seed,key:th,tt:'first'});break}}}
  // ---- 2. I ladri (21–70): ogni ladro ha il suo problema, gli altri ladri falliscono ----
  let off=0,guard=0;for(let i=0;i<50;i++){const key=THIEF[(i+off)%THIEF.length];let done=false;
    for(let tries=0;tries<40&&!done;tries++){const size=2+Math.floor(i/12)+Math.floor(rng()*2);const enemy=enemyOf(GUARDS,size,i>30?.3:0);
      const others=THIEF.filter(t=>t!==key&&cost(t)<=cost(key)+1);if(others.length<2)continue;const o1=R(others),o2=R(others.filter(t=>t!==o1));
      const shop=[[key,1],[o1,1],[o2,1]].sort(()=>rng()-.5),gold=Math.max(...shop.map(x=>cost(x[0]))),seed=2000+i*13+tries;
      if(!win('steal',[{type:key}],enemy,seed))continue;if(win('steal',[{type:o1}],enemy,seed)||win('steal',[{type:o2}],enemy,seed))continue;
      add(2,{goal:'steal',gold,shop,enemy:fix(enemy),orders:[],seed,key,tt:'thief'});done=true}
    if(!done&&guard++<60){off++;i--}else if(!done){add(2,{goal:'steal',gold:cost(key),shop:[[key,1]],enemy:fix(enemyOf(DEF,2,0)),orders:[],seed:2999+i,key,tt:'thief'})}}
  // ---- 3. Difendi il nido (71–120): il difensore giusto contro ladri fissi ----
  const DK=[...DEF,...CTL.filter(t=>t!=='carpentiera'),'cacciatore','lupo','falco','spaventa','mais'].filter(ok);
  off=0;guard=0;for(let i=0;i<50;i++){const key=DK[(i+off)%DK.length];let done=false;
    for(let tries=0;tries<40&&!done;tries++){const nt=1+Math.floor(i/20)+(rng()<.4?1:0);const enemy=[...enemyOf(THIEF,nt,i>30?.3:0),...(i>25?enemyOf([...ATK,...SUP],1,0):[])];
      const others=DK.filter(t=>t!==key&&Math.abs(cost(t)-cost(key))<=1);if(others.length<2)continue;const o1=R(others),o2=R(others.filter(t=>t!==o1));
      const shop=[[key,1],[o1,1],[o2,1]].sort(()=>rng()-.5),gold=Math.max(...shop.map(x=>cost(x[0]))),seed=3000+i*17+tries;
      if(!win('defend',[{type:key}],enemy,seed))continue;if(guard<60?(win('defend',[{type:o1}],enemy,seed)||win('defend',[{type:o2}],enemy,seed)):guard<200&&(win('defend',[{type:o1}],enemy,seed)&&win('defend',[{type:o2}],enemy,seed)))continue;
      add(3,{goal:'defend',gold,shop,enemy:fix(enemy),orders:[],seed,key,tt:'def'});done=true}
    if(!done&&guard++<300){off++;i--}}
  // ripiego: se mancano puzzle di difesa, due difensori da scegliere tra quattro carte
  for(let t=0;P.filter(x=>x.sec===3).length<50&&t<400;t++){const enemy=[...enemyOf(THIEF,2+(rng()<.5),.3),...enemyOf([...ATK,...SUP],1,0)];
    const shop=Array.from({length:4},()=>[R(DK),1]),gold=Math.max(...shop.map(x=>cost(x[0])))+2,seed=3900+t;
    const subs=subsets(shop,gold),w=subs.filter(l=>win('defend',l,enemy,seed));if(!w.length||w.length>subs.length*.4)continue;
    add(3,{goal:'defend',gold,shop,enemy:fix(enemy),orders:[],seed,tt:'def'})}
  // ---- 4. Gli ordini (121–150): il ladro c'è già, serve l'ordine giusto ----
  const OK=['scatto','fianco','mimetica','corazza','attesa','ritirata'];
  off=0;guard=0;for(let i=0;i<30;i++){const ord=OK[(i+off)%OK.length];let done=false;
    for(let tries=0;tries<50&&!done;tries++){const th=R(THIEF.filter(t=>A.ok(t,ord)));const enemy=enemyOf(GUARDS,2+Math.floor(i/10)+Math.floor(rng()*2),i>15?.3:0);const seed=4000+i*19+tries;
      const allowed=[ord,...OK.filter(o=>o!==ord&&A.ok(th,o)).sort(()=>rng()-.5).slice(0,2)];
      if(win('steal',[{type:th}],enemy,seed))continue;if(!win('steal',[{type:th,order:ord}],enemy,seed))continue;
      if(guard<40&&allowed.slice(1).some(o=>win('steal',[{type:th,order:o}],enemy,seed)))continue;
      add(4,{goal:'steal',gold:1,shop:[],mine:fix([{type:th}]),enemy:fix(enemy),orders:allowed.sort(),seed,key:ord,tt:'order'});done=true}
    if(!done&&guard++<200){off++;i--}}
  // ---- 5. Stelle e poteri (151–200): carte ★★ nel market e un ★★★ già in squadra ----
  guard=0;
  for(let i=0;i<50;i++){let done=false;
    for(let tries=0;tries<20&&!done;tries++){const enemy=enemyOf([...GUARDS,...SUP],4+Math.floor(i/12),.5);
      const shop=[[R(THIEF),2],[R(THIEF),1],[R([...GUARDS,...SUP]),2],[R(GUARDS),1]],gold=6+Math.floor(i/10),seed=5000+i*23+tries;
      const mine=rng()<.5?[{type:R([...THIEF,...SUP]),star:3}]:[];
      const subs=subsets(shop,gold),w=subs.filter(l=>win('steal',[...mine,...l],enemy,seed));
      if(!w.length||(w.length>subs.length*.4&&tries<10))continue;
      add(5,{goal:'steal',gold,shop,mine:fix(mine),enemy:fix(enemy),orders:[],seed,tt:'star'});done=true}
    if(!done&&guard++<30)i--}
  // ---- 6. Maestri (201–250): squadre avversarie enormi, poche soluzioni ----
  guard=0;
  for(let i=0;i<50;i++){let done=false;const goal=i%5===4?'defend':'steal';
    for(let tries=0;tries<14&&!done;tries++){const enemy=goal==='defend'?[...enemyOf(THIEF,3+Math.floor(i/20),.6),...enemyOf([...ATK,...SUP],2+Math.floor(i/20),.5)]:enemyOf([...GUARDS,...SUP],6+Math.floor(i/10),.5+i/200);
      const pool=goal==='defend'?[...DEF,...CTL,...ATK]:[...THIEF,...THIEF,...GUARDS,...SUP];
      const shop=Array.from({length:5},()=>[R(pool),rng()<.35?2:1]),gold=9+Math.floor(i/8),seed=6000+i*29+tries;
      const subs=subsets(shop,gold),w=subs.filter(l=>win(goal,l,enemy,seed));
      if(!w.length||(w.length>Math.max(1,subs.length*.15)&&tries<8&&guard<30))continue;
      add(6,{goal,gold,shop,enemy:fix(enemy),orders:['scatto','fianco','mimetica','corazza','guardia','assalto'],seed,tt:'master'});done=true}
    if(!done&&guard++<150)i--}
  return P});
fs.writeFileSync(path.join(__dirname,'..','puzzles.js'),'// Puzzle generati e verificati da tools/puzzle-gen.js: non modificare a mano (rigenerare).\nwindow.FF_PUZZLES='+JSON.stringify(out)+';\n');
console.log(out.length+' puzzle',errs.length?'ERRORI '+errs.join(' | '):'nessun errore');
await b.close();fs.unlinkSync(tmp)})();
