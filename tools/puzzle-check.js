// Verifica dei puzzle fatti a mano: per ogni puzzle prova tutte le combinazioni del market che si possono pagare
// (posizioni di base, nell'ordine del market) su più seed e dice quali vincono. Così si vede se la soluzione è unica.
// Uso: node tools/puzzle-check.js file.json [seed...]   (file con un puzzle o una lista; formato dell'editor)
// Se il puzzle ammette ordini (P.orders), prova anche ogni modo di darli con l'oro che avanza (1 oro a ordine, solo se l'ordine ha effetto).
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
(async()=>{const L=[].concat(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));const seeds=process.argv.slice(3).map(Number);
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace('let G;','let G;window.__api={makeSim:s=>makeSim(s),step:(S,d)=>step(S,d),setG:g=>{G=g},pos:(t,n)=>defaultPos(t,n,()=>.5),cost:(k,s)=>{const c=costOf(k);if((s||1)!==2)return c;const d=c*2;return d<5?d+2:d},U:()=>UNITS,ok:(t,k)=>ordOK(t,k),OC:()=>ORDER_COST};');
const tmp=path.join(os.tmpdir(),'ff-pzc-'+process.pid+'.html');fs.writeFileSync(tmp,src);
const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+tmp);
if(process.env.DBG)await p.evaluate(()=>window.__dbg=[]);
const out=await p.evaluate(([L,seeds])=>{const A=window.__api,res=[];
  for(const P of L){const SE=seeds.length?seeds:[P.seed||1,2,3,4,5];
    const fight=(list,seed)=>{const mine=(P.mine||[]).map((x,i)=>({uid:i+1,type:x.type,star:x.star||1,order:x.order||null,bench:false,px:x.px,py:x.py}));
      let n=mine.length;const bought=list.map((x,i)=>({uid:50+i,type:x.type,star:x.star||1,order:x.order||null,bench:false,...(x.px!=null?(n++,{px:x.px,py:x.py}):A.pos(x.type,n++))}));
      const enemy=(P.enemy||[]).map((x,i)=>({uid:100+i,type:x.type,star:x.star||1,order:x.order||null,bench:false,px:x.px,py:x.py}));
      A.setG({me:0,variant:P.variant==='fog'?'fog':'classic',mode:'bot',round:1,puzzle:P,players:[{board:[...mine,...bought]},{board:enemy}]});
      const S=A.makeSim(seed);let k=0;while(!S.over&&k++<6000)A.step(S,1/60);const w=S.over?S.over.winner:null;if(window.__dbg)window.__dbg.push((list.map(x=>x.type+(x.order?'/'+x.order:'')).join('+'))+' s'+seed+': '+JSON.stringify(S.over&&{w:S.over.winner,r:S.over.reason,t:Math.round(S.t)})+' '+S.log.slice(-4).join(' | ').replace(/<[^>]+>/g,''));return P.goal==='defend'?w!==1:w===0};
    const sh=P.shop||[],r=[];
    for(let m=0;m<(1<<sh.length);m++){let c=0,l=[];for(let i=0;i<sh.length;i++)if(m&(1<<i)){c+=A.cost(sh[i][0],sh[i][1]);l.push({type:sh[i][0],star:sh[i][1]||1})}
      if(c>P.gold)continue;
      // ordini: per ogni unità comprata nessun ordine o uno di quelli ammessi (con effetto), finché basta l'oro
      const OS=P.orders||[],oc=A.OC(),U=A.U();let combos=[[]];
      for(const x of l){const opt=[null,...OS.filter(k=>!U[x.type].noOrders&&A.ok(x.type,k))];const nx=[];for(const cb of combos)for(const o of opt){const n=cb.filter(Boolean).length+(o?1:0);if(c+n*oc<=P.gold)nx.push([...cb,o])}combos=nx}
      for(const cb of combos){const ll=l.map((x,i)=>({...x,order:cb[i]||null})),cc=c+cb.filter(Boolean).length*oc;const wins=SE.filter(s=>fight(ll,s)).length;
        r.push({buy:ll.map(x=>x.type+(x.star>1?'★'+x.star:'')+(x.order?'/'+x.order:'')).join('+')||'(niente)',cost:cc,wins,of:SE.length})}}
    for(const sol of P.solutions||[]){const wins=SE.filter(s=>fight(sol,s)).length;r.push({buy:'SOL '+sol.map(x=>x.type+(x.order?'/'+x.order:'')).join('+'),wins,of:SE.length})}
    res.push({title:P.title,r})}
  return res},[L,seeds]);
for(const x of out){console.log('\n== '+x.title);for(const r of x.r.sort((a,b)=>b.wins-a.wins))console.log((r.wins===r.of?'  ✅ ':r.wins?'  ⚠️ ':'  ❌ ')+r.buy+(r.cost!=null?' ('+r.cost+' oro)':'')+'  '+r.wins+'/'+r.of);
  // stelle: 1 se si usa tutto l'oro, 2 se ne avanza 1, 3 se ne avanzano 2 o più; conta la vittoria più economica sicura
  const gold=(L.find(P=>P.title===x.title)||{}).gold,wins=x.r.filter(r=>r.cost!=null&&r.wins===r.of).sort((a,b)=>a.cost-b.cost);
  if(wins.length){const st=c=>gold-c>=2?3:gold-c===1?2:1,best=st(wins[0].cost);console.log(`  Stelle possibili: ${'★'.repeat(best)+'☆'.repeat(3-best)} con ${wins[0].buy} (avanzano ${gold-wins[0].cost} oro)`+[...new Set(wins.map(w=>st(w.cost)))].sort().reverse().map(s=>'').join(''));
    for(const s of [3,2,1]){const w=wins.filter(r=>st(r.cost)===s);if(w.length)console.log(`    ${'★'.repeat(s)}: ${w.map(r=>r.buy).join(', ')}`)}}}
if(process.env.DBG)console.log((await p.evaluate(()=>window.__dbg)).join('\n'));
if(errs.length)console.log('ERRORI',errs);await b.close();fs.unlinkSync(tmp)})();
