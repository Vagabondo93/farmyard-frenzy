// Costruisce puzzles.js dai puzzle fatti a mano (tools/puzzles/set.json, nell'ordine): numera e mette i campi di base.
// Uso: node tools/puzzle-build.js   (prima verificarli con tools/puzzle-check.js)
const fs=require('fs'),path=require('path');
const L=JSON.parse(fs.readFileSync(path.join(__dirname,'puzzles','set.json'),'utf8')).map((P,i)=>{const o={...P,n:i+1,sec:P.sec||1};delete o.custom;delete o.solutions;delete o.tries;o.mine=o.mine||[];o.props=o.props||[];o.orders=o.orders||[];return o});
fs.writeFileSync(path.join(__dirname,'..','puzzles.js'),'// Puzzle fatti a mano (editor admin) e verificati con tools/puzzle-check.js. Generato da tools/puzzle-build.js da tools/puzzles/set.json.\nwindow.FF_PUZZLES='+JSON.stringify(L)+';\n');
console.log(L.length+' puzzle');
