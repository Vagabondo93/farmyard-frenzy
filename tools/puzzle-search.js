// Cerca puzzle "da scacchi": market di 4 carte, squadra nemica piccola, UNA sola combinazione che vince
// (tutte le altre perdono su ogni seed). Scrive tools/puzzles/search.json, da rivedere e rifinire nell'editor.
// Uso: node tools/puzzle-search.js [quanti] [minuti]
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),os=require('os');
(async()=>{const WANT=+process.argv[2]||30,MIN=+process.argv[3]||25;
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').replace('let G;','let G;window.__api={makeSim:s=>makeSim(s),step:(S,d)=>step(S,d),setG:g=>{G=g},pos:(t,n)=>defaultPos(t,n,()=>.5),cost:(k,s)=>{const c=costOf(k);if((s||1)!==2)return c;const d=c*2;return d<5?d+2:d},U:()=>UNITS,mul:mulberry,W:()=>W,H:()=>H};');
const tmp=path.join(os.tmpdir(),'ff-pzs-'+process.pid+'.html');fs.writeFileSync(tmp,src);
const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+tmp);
const out=await p.evaluate(([WANT,MIN])=>{const A=window.__api,U=A.U(),W=A.W(),H=A.H(),rng=A.mul(Date.now()%100000),R=a=>a[Math.floor(rng()*a.length)];
  const ok=k=>U[k]&&!U[k].hidden&&!U[k].fogOnly&&!U[k].minRound||(U[k]&&!U[k].hidden&&!U[k].fogOnly);
  const TH=['faina','topi','postina','ladro','gazza','lepre','tartaruga','talpa','cuculo'].filter(ok);
  const DF=['tacchino','oca','mucca','cane','poliziotto','corvo','riccio','gatto','bracconiere','puzzola','carpentiera'].filter(ok);
  const AT=['cacciatore','lupo','falco','toro','assassino','cinghiale','montone','spazzino','trombettiere','mais','spaventa'].filter(ok);
  const SEEDS=[7,8,9];
  const fight=(P,list,seed)=>{let n=(P.mine||[]).length;const mine=(P.mine||[]).map((x,i)=>({uid:i+1,...x,bench:false}));
    const bought=list.map((x,i)=>({uid:50+i,type:x.type,star:x.star||1,order:null,bench:false,...A.pos(x.type,n++)}));
    const enemy=P.enemy.map((x,i)=>({uid:100+i,type:x.type,star:x.star||1,order:x.order||null,bench:false,px:x.px,py:x.py}));
    A.setG({me:0,variant:'classic',mode:'bot',round:1,puzzle:P,players:[{board:[...mine,...bought]},{board:enemy}]});
    const S=A.makeSim(seed);let k=0;while(!S.over&&k++<5000)A.step(S,1/60);const w=S.over?S.over.winner:null;return P.goal==='defend'?w!==1:w===0};
  const res=[],t0=Date.now();let tried=0;
  while(res.length<WANT&&Date.now()-t0<MIN*60000){tried++;
    const goal=rng()<.3?'defend':'steal';
    const ne=2+Math.floor(rng()*3);const enemy=[];
    for(let i=0;i<ne;i++){const pool=goal==='defend'?(i<2?TH:[...AT,...DF]):(i===0&&rng()<.6?TH:rng()<.7?DF:AT);const t=R(pool);
      const home=['tacchino','mucca','cane','poliziotto','corvo','riccio','oca','bracconiere'].includes(t);
      enemy.push({type:t,star:rng()<.35?2:1,px:Math.round(home?90+rng()*90:TH.includes(t)?60+rng()*80:200+rng()*180),py:Math.round(120+rng()*300)})}
    const mp=goal==='defend'?[...DF,...AT]:[...TH,...TH,...AT,...DF];const shop=[];
    while(shop.length<4){const t=R(mp);if(!shop.some(x=>x[0]===t))shop.push([t,rng()<.15?2:1])}
    const subs=[];for(let m=1;m<16;m++){const l=[];let c=0;for(let i=0;i<4;i++)if(m&(1<<i)){l.push({type:shop[i][0],star:shop[i][1]});c+=A.cost(shop[i][0],shop[i][1])}subs.push({m,l,c})}
    const tgt=R(subs.filter(s=>s.l.length===2));const gold=tgt.c;const aff=subs.filter(s=>s.c<=gold);
    const P={goal,variant:'classic',gold,shop,orders:[],enemy,props:[],seed:SEEDS[0]};
    // prima un seed solo, per scartare in fretta
    const w1=aff.filter(s=>fight(P,s.l,SEEDS[0]));if(w1.length!==1||w1[0].l.length<2)continue;if(fight(P,[],SEEDS[0]))continue;
    const sol=w1[0];if(!SEEDS.slice(1).every(sd=>fight(P,sol.l,sd)))continue;
    if(aff.some(s=>s!==sol&&SEEDS.slice(1).some(sd=>fight(P,s.l,sd))))continue;
    res.push({...P,title:'Trovato '+(res.length+1),sol:sol.l.map(x=>x.type)})}
  return {res,tried}},[WANT,MIN]);
fs.writeFileSync(path.join(__dirname,'puzzles','search.json'),JSON.stringify(out.res,null,1));
console.log(out.res.length+' puzzle con soluzione unica su '+out.tried+' tentativi');
await b.close();fs.unlinkSync(tmp)})();
