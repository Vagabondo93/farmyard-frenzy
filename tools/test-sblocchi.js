// Test degli sblocchi a step: tutorial -> Principiante -> Intermedio -> tutto; classificata dopo 10 amichevoli; "Sblocca tutto" con doppia conferma.
// Uso: node tools/test-sblocchi.js
const {chromium}=require('playwright');const path=require('path');
const ok=(c,m)=>{console.log((c?'  OK   ':'  NO   ')+m);if(!c)process.exitCode=1};
const URL='file://'+path.join(__dirname,'..','index.html')+'?prog=1';
(async()=>{const b=await chromium.launch(),errs=[];
  const ctx=await b.newContext({locale:'it-IT',viewport:{width:1280,height:800}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
  const set=async v=>{await p.evaluate(v=>localStorage.setItem('ff-prog',JSON.stringify(v)),v);await p.reload();if(await p.isVisible('#tutSkip'))await p.click('#tutSkip');await p.evaluate(()=>openPlay('bot','classic'))};
  const vis=id=>p.isVisible('#'+id);
  await p.goto(URL);await p.evaluate(()=>{localStorage.clear()});await p.reload();if(await p.isVisible('#tutSkip'))await p.click('#tutSkip');
  await p.evaluate(()=>openPlay('bot','classic'));
  ok(await vis('tutGo')&&!(await vis('botBtn'))&&(await p.textContent('#progBox')).includes('tutorial'),'nuovo giocatore: c\'è solo il tutorial');
  await set({tut:true,b:2,i:0,f:{},all:false,seen:{}});
  ok(await vis('botBtn')&&await p.isDisabled('[data-lv="2"]')&&await p.isHidden('[data-pm="fog"]')&&await p.isHidden('[data-pt="ranked"]')&&(await p.textContent('#progBox')).includes('2/5'),'dopo il tutorial: solo Principiante in Classica, Intermedio bloccato (2/5)');
  await set({tut:true,b:5,i:1,f:{},all:false,seen:{}});
  ok(!(await p.isDisabled('[data-lv="2"]'))&&await p.isDisabled('[data-lv="3"]'),'dopo 5 partite Principiante si sblocca l\'Intermedio');
  await set({tut:true,b:5,i:5,f:{classic:3},all:false,seen:{}});
  ok(await p.isVisible('[data-pm="fog"]')&&await p.isVisible('[data-pt="ranked"]')&&!(await p.isDisabled('[data-lv="3"]')),'dopo 5 partite Intermedio: tutte le modalità e il livello Completo');
  await p.evaluate(()=>openPlay('ranked','classic'));
  ok(await p.isHidden('#quickRanked')&&(await p.textContent('#progBox')).includes('3/10'),'classificata Classica bloccata fino a 10 amichevoli (3/10)');
  await set({tut:true,b:5,i:5,f:{classic:10},all:false,seen:{}});await p.evaluate(()=>openPlay('ranked','classic'));
  ok(await p.isVisible('#quickRanked'),'dopo 10 amichevoli la classificata Classica è aperta');
  await set({tut:false,b:0,i:0,f:{},all:false,seen:{}});
  await p.click('#unlockAll');ok(await p.isVisible('#uaModal'),'"Sblocca tutto" spiega a cosa servono gli step');
  await p.click('#uaYes');ok(await p.isVisible('#uaModal')&&await p.isVisible('#uaP2'),'chiede una seconda conferma');
  await p.click('#uaYes');ok(await p.isHidden('#uaModal')&&await p.isVisible('[data-pm="fog"]')&&await p.isVisible('#botBtn'),'alla seconda conferma si sblocca tutto');
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'nessun errore JavaScript');
  await b.close()})();
// home da app: grandi pulsanti e sezioni
(async()=>{const {chromium}=require('playwright');const b=await chromium.launch(),p=await (await b.newContext({locale:'it-IT',viewport:{width:1280,height:800}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+require('path').join(__dirname,'..','index.html')+'?view=1');if(await p.isVisible('#tutSkip'))await p.click('#tutSkip');
  ok(await p.isVisible('#homeNav [data-view="play"]')&&await p.isHidden('#rankPanel'),'home: i grandi pulsanti, senza le sezioni');
  await p.click('#homeNav [data-view="rank"]');ok(await p.isVisible('#rankPanel')&&await p.isHidden('#metaPanel')&&await p.isHidden('#homeNav'),'Classifiche e risultati apre le classifiche');
  await p.click('[data-rk="meta"]');ok(await p.isVisible('#metaPanel')&&await p.isHidden('#rankPanel'),'il pulsante Meta passa alla Meta dei personaggi');
  await p.click('#viewBack');await p.click('#homeNav [data-view="play"]');ok(await p.isVisible('#playModal .ptabs'),'Gioca apre la scelta della partita');
  await p.goBack();ok(await p.isVisible('#homeNav'),'il tasto Indietro del browser torna alla home');
  ok(errs.length===0,errs.length?'errori: '+errs.join(' | '):'home: nessun errore JavaScript');await b.close()})();
