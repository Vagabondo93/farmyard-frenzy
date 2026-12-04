// Regole fisiche degli oggetti di scena dei puzzle: muretti girati (nessuno li attraversa a piedi), copertura dai tiri,
// staccionata neutra (blocca entrambe le squadre, vita condivisa), barile esplosivo, altura, fango.
// Uso: node tools/test-oggetti.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
(async()=>{const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace('let G;','let G;window.__api={makeSim:s=>makeSim(s),step:(S,d)=>step(S,d),setG:g=>{G=g},boxes:o=>pzBoxes(o),cover:(a,t,S)=>coverBlocks(a,t,S),rng:(u,S)=>rngOf(u,S),fl:(w,x,y)=>fenceLoc(w,x,y),FL:()=>FENCE_L,FW:()=>FENCE_W};');
const tmp=path.join(os.tmpdir(),'ff-ogg-'+process.pid+'.html');fs.writeFileSync(tmp,src);
const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+tmp);
const r=await p.evaluate(()=>{const A=window.__api,out={};
  const run=(P,mine,enemy,each)=>{A.setG({me:0,variant:'classic',mode:'bot',round:1,puzzle:P,players:[{board:mine.map((x,i)=>({uid:i+1,star:1,order:null,bench:false,...x}))},{board:enemy.map((x,i)=>({uid:100+i,star:1,order:null,bench:false,...x}))}]});
    const S=A.makeSim(5);let k=0;while(!S.over&&k++<4000){A.step(S,1/60);if(each)each(S)}return S};
  // 1. muretto girato di 30°: la Faina non entra mai nei quadrati del muro
  {const o={k:'muro',x:480,y:270,w:20,h:300,rot:30},B=A.boxes(o);let inside=0;
    const S=run({props:[o]},[{type:'faina',px:120,py:270}],[{type:'tacchino',px:100,py:270}],S=>{const f=S.units.find(u=>u.type==='faina'&&u.alive);if(f&&B.some(q=>f.x>q.x+1&&f.x<q.x+q.w-1&&f.y>q.y+1&&f.y<q.y+q.h-1))inside++});
    out.wall={n:B.length,inside,stole:S.log.some(l=>/afferra/.test(l))}}
  // 1b. il muretto ferma anche chi vola e chi scava
  for(const t of ['gazza','talpa']){const o={k:'muro',x:480,y:270,w:20,h:300,rot:0},B=A.boxes(o);let inside=0;
    const S=run({props:[o]},[{type:t,px:120,py:270}],[{type:'tacchino',px:100,py:270}],S=>{const f=S.units.find(u=>u.type===t&&u.alive);if(f&&B.some(q=>f.x>q.x+1&&f.x<q.x+q.w-1&&f.y>q.y+1&&f.y<q.y+q.h-1))inside++});
    out['w_'+t]={inside,stole:S.log.some(l=>/afferra/.test(l))}}
  // 2. copertura: il tiro a terra oltre il muretto non passa, quello verso un Volante sì
  {A.setG({me:0,variant:'classic',mode:'bot',round:1,puzzle:{props:[]},players:[{board:[]},{board:[]}]});const S=A.makeSim(1);S.cover=[{x:190,y:200,w:20,h:140}];
    const a={x:100,y:270,def:{ranged:true}},t={x:300,y:270,def:{}},f={x:300,y:270,def:{flying:true}};out.cover=[A.cover(a,t,S),A.cover(a,f,S),A.cover(a,{x:300,y:100,def:{}},S)]}
  // 3. staccionata neutra: due gemelle, una nascosta; blocca anche i miei
  {let hit=0;const S=run({props:[{k:'staccionata',x:300,y:270,side:2,rot:0}]},[{type:'faina',px:120,py:270}],[{type:'tacchino',px:100,py:200}],S=>{const f=S.units.find(u=>u.type==='faina'&&u.alive),w=S.units.find(u=>u.type==='staccionata'&&!u.ghost);if(f&&w&&w.alive){const [lx,ly]=A.fl(w,f.x,f.y);if(Math.abs(lx)<A.FW()&&Math.abs(ly)<w.def.wall*A.FL())hit++}});
    const ws=S.units.filter(u=>u.type==='staccionata');out.neutral={n:ws.length,ghost:ws.filter(u=>u.ghost).length,twin:!!(ws[0]&&ws[0].twin===ws[1]),hit,mineSide:ws.map(u=>u.side).sort().join()}}
  // 4. barile esplosivo del bot: lo Spazzino lo distrugge e lo scoppio colpisce i difensori vicini
  {const S=run({props:[{k:'barile',x:800,y:270,side:1}]},[{type:'spazzino',px:200,py:270},{type:'tartaruga',px:100,py:420}],[{type:'cane',px:150,py:250},{type:'cane',px:150,py:290}]);
    out.barrel={log:S.log.slice(-8).join(' / ').replace(/<[^>]+>/g,''),boom:S.log.some(l=>/esplode/.test(l)),dogsHurt:S.units.filter(u=>u.type==='cane').some(u=>!u.alive||u.hp<u.maxHp)}}
  // 5. altura: la Cacciatrice lassù tira più lontano
  {A.setG({me:0,variant:'classic',mode:'bot',round:1,puzzle:{props:[]},players:[{board:[]},{board:[]}]});const S=A.makeSim(1);S.ramps=[{x:100,y:100,r:40}];
    const u={x:100,y:100,def:{rng:155,ranged:true}};out.ramp=[A.rng(u,S),A.rng({...u,x:300},S)]}
  return out});
ok(r.wall.n>=3&&r.wall.inside===0,`muretto girato di 30° (${r.wall.n} blocchi): la Faina ci gira intorno senza attraversarlo`);
ok(r.w_gazza.inside===0&&r.w_gazza.stole,'muretto: la Gazza non ci vola sopra, lo aggira e ruba lo stesso');
ok(r.w_talpa.inside===0&&r.w_talpa.stole,'muretto: la Talpa non ci scava sotto, lo aggira e ruba lo stesso');
ok(r.barrel.boom&&r.barrel.dogsHurt,'barile esplosivo: distrutto scoppia e ferisce chi è vicino');
ok(r.cover[0]===true&&r.cover[1]===false&&r.cover[2]===false,'muretto: copre dai tiri a terra, non verso i Volanti né di lato');
ok(r.neutral.n===2&&r.neutral.ghost===1&&r.neutral.twin&&r.neutral.mineSide==='0,1'&&r.neutral.hit===0,'staccionata neutra: due gemelle (una per squadra), la mia Faina non la attraversa');
ok(Math.abs(r.ramp[0]-155*1.3)<.01&&r.ramp[1]===155,'altura: chi spara da lassù tira il 30% più lontano');
ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
await b.close();fs.unlinkSync(tmp)})();
