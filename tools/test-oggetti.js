// Regole fisiche degli oggetti di scena dei puzzle: muretti girati (nessuno li attraversa a piedi), copertura dai tiri,
// staccionata neutra (blocca entrambe le squadre, vita condivisa), barile esplosivo, altura, fango.
// Uso: node tools/test-oggetti.js
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
(async()=>{const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace('let G;','let G;window.__api={makeSim:s=>makeSim(s),step:(S,d)=>step(S,d),setG:g=>{G=g},boxes:o=>pzBoxes(o),cover:(a,t,S)=>coverBlocks(a,t,S),rng:(u,S)=>rngOf(u,S),fl:(w,x,y)=>fenceLoc(w,x,y),FL:()=>FENCE_L,FW:()=>FENCE_W,atk:(u,t,S)=>attack(u,t,S),tri:v=>{TRI=v},roll:(r,p)=>rollUnit(r,3,p,[]),shop:(p,r,n)=>rollShop(p,r,n),mul:n=>mulberry(n)};');
const tmp=path.join(os.tmpdir(),'ff-ogg-'+process.pid+'.html');fs.writeFileSync(tmp,src);
const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+tmp);
const r=await p.evaluate(()=>{const A=window.__api,out={};
  const run=(P,mine,enemy,each)=>{A.setG({me:0,variant:'classic',mode:'bot',round:1,puzzle:P,players:[{board:mine.map((x,i)=>({uid:i+1,star:1,order:null,bench:false,...x}))},{board:enemy.map((x,i)=>({uid:100+i,star:1,order:null,bench:false,...x}))}]});
    const S=A.makeSim(5);let k=0;while(!S.over&&k++<4000){A.step(S,1/60);if(each)each(S)}return S};
  // triangolo Umano › Selvatico › Domestico › Umano: +10% di danno a chi batti, −10% da chi ti batte
  {const hit=(a,t,tri)=>{A.tri(tri);A.setG({me:0,variant:'classic',mode:'bot',round:1,players:[{board:[{uid:1,type:a,star:1,order:null,bench:false,px:200,py:270}]},{board:[{uid:100,type:t,star:1,order:null,bench:false,px:220,py:270}]}]});
     const S=A.makeSim(5),u=S.units.find(x=>x.side===0),e=S.units.find(x=>x.side===1);const h=e.hp;A.atk(u,e,S);return h-e.hp};
   const r1=(a,t)=>{const x=hit(a,t,.1),y=hit(a,t,0);A.tri(.1);return y?+(x/y).toFixed(3):null};
   out.tri=[r1('lupo','mucca'),r1('mucca','lupo'),r1('poliziotto','lupo'),r1('lupo','lupo')]}
  // le scelte della fase di ban escono un po' più spesso nel proprio market
  {const cnt=(mine)=>{A.setG({pool:['lupo','volpe','faina','gatto','cane','oca','ladro','gazza'],myPicks:mine,oppPicks:[]});const rng=A.mul(3);let n=0;for(let i=0;i<6000;i++)if(A.roll(rng,{isMe:true,board:[]})==='lupo')n++;return n};
   out.pick=[cnt([]),cnt(['lupo'])];
   // garanzia: un Raro scelto (Avicoltore) compare di sicuro nel market del round 3, anche se tutti gli altri Rari sono in gioco
   const RA=['avicoltore','gufo','volpe','toro','asino','gallico','procione','talpa'],F=[];for(let s=1;s<=40;s++){A.setG({pool:[...RA,'faina','cane','oca','ladro','gatto','lupo'],myPicks:['avicoltore'],oppPicks:[]});const p={isMe:true,board:[]},r=A.mul(s);A.shop(p,r,1);A.shop(p,r,2);const a2=p.shop.includes('avicoltore');A.shop(p,r,3);if(!p.shop.includes('avicoltore')&&!a2)F.push(s)}
   out.pickG=F.length}
  // 1. muretto girato di 30°: la Faina non entra mai nei quadrati del muro
  {const o={k:'muro',x:480,y:270,w:20,h:300,rot:30},B=A.boxes(o);let inside=0;
    const S=run({props:[o]},[{type:'faina',px:120,py:270}],[{type:'tacchino',px:100,py:270}],S=>{const f=S.units.find(u=>u.type==='faina'&&u.alive);if(f&&B.some(q=>f.x>q.x+1&&f.x<q.x+q.w-1&&f.y>q.y+1&&f.y<q.y+q.h-1))inside++});
    out.wall={n:B.length,inside,stole:S.log.some(l=>/afferra/.test(l))}}
  // 1b. il muretto ferma anche chi vola e chi scava
  for(const t of ['gazza','talpa']){const o={k:'muro',x:480,y:270,w:20,h:300,rot:0},B=A.boxes(o);let inside=0;
    const S=run({props:[o]},[{type:t,px:120,py:270}],[{type:'tacchino',px:100,py:270}],S=>{const f=S.units.find(u=>u.type===t&&u.alive);if(f&&B.some(q=>f.x>q.x+1&&f.x<q.x+q.w-1&&f.y>q.y+1&&f.y<q.y+q.h-1))inside++});
    out['w_'+t]={inside,stole:S.log.some(l=>/afferra/.test(l))}}
  // 1c. i Tassi scavano una galleria sotto la fila di staccionate del bot e la usano invece di abbatterle
  {const S=run({props:[200,270,340].map(y=>({k:'staccionata',x:780,y,side:1}))},[{type:'tasso',px:150,py:270},{type:'tasso',px:150,py:200},{type:'faina',px:100,py:330}],[{type:'tacchino',px:60,py:100}]);
    const ws=S.units.filter(u=>u.type==='staccionata');out.tasso={alive:ws.filter(w=>w.alive).length,minHp:Math.min(...ws.map(w=>w.hp)),dug:S.log.filter(l=>/scava una galleria/.test(l)).length,stole:S.log.some(l=>/nel nido/.test(l))}}
  // 1d. un Tasso scava, Tartaruga e l'altro Tasso vanno dritti alla buca e passano sotto (come nello screenshot dell'editor)
  {const used=new Set(),hit=new Set();const S=run({props:[150,220,290,360].map(y=>({k:'staccionata',x:600,y,side:1}))},[{type:'tasso',px:200,py:200},{type:'tasso',px:200,py:300},{type:'tartaruga',px:150,py:250}],[{type:'tacchino',px:60,py:60}],
    S=>{for(const u of S.units)if(u.side===0&&u.alive){if(u.underground)used.add(u.id);if(u.wallHit)hit.add(u.id)}});
    out.route={used:used.size,bumped:hit.size,fences:S.units.filter(u=>u.type==='staccionata'&&u.alive).length,dug:S.log.filter(l=>/scava una galleria/.test(l)).length}}
  // 1e. galleria distrutta: durante la ricarica il Tasso picchia la staccionata (non ha altro modo), a ricarica finita scava di nuovo
  {let killed=false,hitCd=0,hitFree=0,prev=null;const S=run({props:[150,220,290,360,430].map(y=>({k:'staccionata',x:600,y,side:1}))},[{type:'tasso',px:200,py:290},{type:'faina',px:30,py:500}],[{type:'tacchino',px:60,py:60}],
    S=>{const t=S.units.find(u=>u.type==='tasso');const hs=S.units.filter(u=>u.type==='buca'&&u.alive);if(!killed&&hs.length===2){killed=true;hs.forEach(h=>h.alive=false)}
      const hp=S.units.filter(u=>u.type==='staccionata').reduce((a,w)=>a+w.hp,0);if(prev!=null&&hp<prev&&killed){if(t.digCd>0)hitCd++;else hitFree++}prev=hp});
    out.cd={killed,hitCd,hitFree,dug:S.log.filter(l=>/scava una galleria/.test(l)).length}}
  // 1f. niente avanti e indietro sottoterra: chi risale resta fuori almeno un attimo (Scorta e Assalto che seguono ladri e inseguitori)
  {let fast=0,max=0;for(const o of ['scorta','assalto']){const ent={};run({props:[150,220,290,360].map(y=>({k:'staccionata',x:600,y,side:1}))},[{type:'tasso',px:200,py:200,order:o},{type:'faina',px:150,py:250},{type:'tasso',px:220,py:330}],[{type:'cane',px:200,py:300},{type:'lepre',px:100,py:200}],
    S=>{for(const u of S.units){if(u.tun&&!u._in){u._in=1;ent[u.id]=(ent[u.id]||0)+1;if(u._out!=null&&S.t-u._out<1)fast++}if(!u.tun&&u._in){u._in=0;u._out=S.t}}});max=Math.max(max,...Object.values(ent))}
    out.loop={fast,max}}
  // 1g. due colonne di staccionate (il puzzle dell'admin): un Tasso scava sotto la prima, l'altro ci passa e scava sotto la seconda; la Tartaruga ruba
  {const props=[];for(const x of [500,590])for(const y of [21,86,156,224,292,360,429,500])props.push({k:'staccionata',x,y,side:1});
    const S=run({props},[{type:'tasso',px:241,py:110},{type:'tartaruga',px:361,py:190},{type:'tasso',px:241,py:270}],[{type:'tacchino',px:40,py:60}]);
    const hs=S.units.filter(u=>u.type==='buca');out.cols={dug:S.log.filter(l=>/scava una galleria/.test(l)).length,first:hs.filter(h=>h.x<545).length,second:hs.filter(h=>h.x>545).length,stole:S.log.some(l=>/nel nido/.test(l)),t:Math.round(S.t)}}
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
ok(r.tasso.alive===3&&r.tasso.minHp>=100&&r.tasso.dug>=1&&r.tasso.stole,`Tassi: passano nella galleria invece di abbattere le staccionate (${JSON.stringify(r.tasso)})`);
ok(r.route.used===3&&r.route.fences===4&&r.route.bumped<=1&&r.route.dug===1,`un Tasso scava, Tartaruga e l'altro Tasso vanno alla buca e passano sotto (${JSON.stringify(r.route)})`);
ok(r.cd.killed&&r.cd.hitCd>0&&r.cd.hitFree===0&&r.cd.dug>=2,`Tasso: con la galleria distrutta picchia la staccionata solo durante la ricarica, poi scava di nuovo (${JSON.stringify(r.cd)})`);
ok(r.loop.fast===0&&r.loop.max<=6,`gallerie: nessuno rimbalza avanti e indietro sottoterra (${JSON.stringify(r.loop)})`);
ok(r.cols.first===2&&r.cols.second===2&&r.cols.stole,`due colonne: una galleria per colonna (un Tasso ciascuno), la Tartaruga passa e ruba (${JSON.stringify(r.cols)})`);
ok(r.cover[0]===true&&r.cover[1]===false&&r.cover[2]===false,'muretto: copre dai tiri a terra, non verso i Volanti né di lato');
ok(r.neutral.n===2&&r.neutral.ghost===1&&r.neutral.twin&&r.neutral.mineSide==='0,1'&&r.neutral.hit===0,'staccionata neutra: due gemelle (una per squadra), la mia Faina non la attraversa');
ok(Math.abs(r.ramp[0]-155*1.3)<.01&&r.ramp[1]===155,'altura: chi spara da lassù tira il 30% più lontano');
ok(r.tri[0]===1.1&&r.tri[1]===0.9&&r.tri[2]===1.1&&r.tri[3]===1,'triangolo: Lupo→Mucca ×1,1, Mucca→Lupo ×0,9, Poliziotto→Lupo ×1,1, Lupo→Lupo ×1 ('+r.tri.join(', ')+')');
ok(r.pick[1]>r.pick[0]*1.5&&r.pick[1]<r.pick[0]*2.3,'scelta nella fase di ban: esce circa il doppio nel proprio market ('+r.pick.join(' → ')+' su 6000)');
ok(r.pickG===0,'un Raro scelto compare di sicuro nel market entro il round 3 ('+r.pickG+' partite su 40 senza)');
ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
await b.close();fs.unlinkSync(tmp)})();
