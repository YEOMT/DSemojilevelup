import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/';
const out=process.env.SB_BOSS_FX_OUT??'.local-validation/v018/boss-fx';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const report={scope:'Designated registered deck and piles; current RunController resumes a 0.12.1 policy run. Actual Deep SUBMIT, presentation, FINISH; not a natural campaign.',errors:[],notRun:['Physical devices','Human listening','Natural campaign']};
page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
 report.before=await page.evaluate(async()=>{
  const {assignedFinale,checked,placeExistingText,placeTaskWitness,finish,enterFinale,FINALE_POWER_SENTENCE,assignPiles}=await import('/tests/helpers/finale-state.js');
  const {buildFinaleTaskPool}=await import('/src/game/finaleTasks.js'),{comboEligibility}=await import('/src/engine/comboEligibility.js'),{isTurnSealed}=await import('/src/game/turnHandSeal.js'),{registryForVersion}=await import('/src/data/language/index.js'),{validateRunState}=await import('/src/services/localStore.js'),{RunController}=await import('/src/game/runController.js');
  const {c:setup}=assignedFinale({version:'0.12.1',seed:'finale.linked'});
  enterFinale(setup);
  for(let i=0;i<2;i++){placeTaskWitness(setup);finish(setup,checked(setup,{type:'SUBMIT'}).resolution);}
  if(setup.getState().status==='BATTLE'){placeExistingText(setup,FINALE_POWER_SENTENCE);finish(setup,checked(setup,{type:'SUBMIT'}).resolution);}
  checked(setup,{type:'NEXT_BATTLE'});
  // Resume the actual old-policy state in today's unwrapped Controller.
  const c=new RunController({initialState:setup.getState(),profile:setup.getProfile()});
  let witness;
  for(let attempt=0;attempt<3;attempt++){
   const s=c.getState(),pool=buildFinaleTaskPool(s.activeCardIds.filter(id=>!isTurnSealed(s,id)),s.cardInstances,{registry:registryForVersion(s.version),comboEligibility:comboEligibility(s)});
   witness=pool.TENSE.find(t=>t.target===s.combat.enemyState.bossMechanic.activeTask.target);
   if(witness)break;checked(c,{type:'PREPARE'});
  }
  if(!witness)throw Error('No unsealed physical task witness');
  // Explicit pile assignment moves only owned copies. Placement and form choice are real commands.
  assignPiles(c,{hand:witness.witnessSlots.map(s=>s.cardInstanceId)});
  for(const slot of witness.witnessSlots){checked(c,{type:'ADD_CARD',cardId:slot.cardInstanceId});checked(c,{type:'SET_FORM',cardId:slot.cardInstanceId,formId:slot.selection.formId});}
  validateRunState(c.getState(),registryForVersion(c.getState().version));
  q.c=c;q.show();const before=c.getState(),sealed=before.combat.enemyState.bossMechanic.sealedRuneInstanceId;
  window.bossqa={before,sealed,scoreEvents:[],sounds:[],runeFlights:[],impacts:0,peak:0,checked,validate:s=>validateRunState(s,registryForVersion(s.version))};
  q.command=cmd=>{
   window.bossTask=(async()=>{
    const r=checked(c,cmd),resolution=r.resolution;if(!resolution)throw Error('Expected submitted attack');
    bossqa.resolution=resolution;bossqa.committed=c.getState();bossqa.duplicateSubmit=c.dispatch({type:'SUBMIT'});bossqa.duplicateSubmitUnchanged=JSON.stringify(c.getState())===JSON.stringify(bossqa.committed);
    q.show(true,before);q.view.beginPresentation();
    const audio=new Proxy(q.audio,{get(target,key){if(key==='playRune')return o=>{bossqa.sounds.push(o);return target.playRune(o);};if(key==='playScoreCue')return (e,cue)=>{if(e.sourceType==='RUNE')bossqa.sounds.push({...cue.runeProfile,kind:cue.cueKind.toLowerCase()});return target.playScoreCue(e,cue);};const value=target[key];return typeof value==='function'?value.bind(target):value;}});
    const adapter=q.p.createDOMPresentation(q.view.element,{audio}),begin=adapter.begin,onScore=adapter.onScore,fly=adapter.flyRune,impact=adapter.impact;
    adapter.begin=(...args)=>{begin(...args);const slot=[...q.root.querySelectorAll('.rune-slot')].find(n=>n.dataset.runeInstanceId===sealed);bossqa.releasedAtBegin=!slot.classList.contains('rune-sealed');bossqa.releaseNodes=document.querySelectorAll('.rune-fx-node').length;};
    adapter.flyRune=(event,details)=>{fly(event,details);bossqa.runeFlights.push({eventId:event.eventId,instanceId:event.runeInstanceId,nodes:document.querySelectorAll('.rune-fx-node').length});};
    adapter.onScore=(event,context)=>{onScore(event,context);bossqa.scoreEvents.push({eventId:event.eventId,after:event.after,displayed:Number(q.root.querySelector('.score-number').textContent)});if(event.sourceType==='RUNE'&&event.runeInstanceId===sealed&&!bossqa.captured){bossqa.captured=true;adapter.setPaused(true);bossqa.captureReady=true;}};
    adapter.impact=data=>{bossqa.impacts++;impact(data);};
    const sampling=setInterval(()=>{bossqa.peak=Math.max(bossqa.peak,document.querySelectorAll('.rune-fx-node,.combo-particle').length);},16);
    bossqa.playResult=await q.p.playAttack(resolution,adapter,{speed:2,wait:ms=>new Promise(resolve=>{if(bossqa.captureReady){bossqa.resume=()=>{bossqa.captureReady=false;adapter.setPaused(false);resolve();};}else setTimeout(resolve,ms);})});
    clearInterval(sampling);
    bossqa.stateUnchangedByPresentation=JSON.stringify(c.getState())===JSON.stringify(bossqa.committed);
    checked(c,{type:'FINISH_PRESENTATION',attackId:resolution.attackId});bossqa.after=c.getState();bossqa.duplicateFinish=c.dispatch({type:'FINISH_PRESENTATION',attackId:resolution.attackId});bossqa.duplicateFinishUnchanged=JSON.stringify(c.getState())===JSON.stringify(bossqa.after);bossqa.valid=bossqa.validate(bossqa.after);q.show();
   })();return bossTask;
  };
  return {version:before.version,battle:before.progress.battleNumber,boss:before.combat.enemyState.bossMechanic.id,hp:before.combat.enemyState.hp,turns:before.combat.turnsRemaining,task:witness.target,sealed,rune:before.runes.instances[sealed],cards:before.combat.sentenceSlots};
 });
 assert.equal(report.before.boss,'FINALE_DEEP');assert.equal(report.before.hp,6000);
 assert.equal(await page.locator('.rune-sealed').count(),1);await page.screenshot({path:out+'/01-deep-sealed.png'});
 await page.locator('#attack-submit').click();
 await page.waitForFunction(()=>bossqa.captureReady,{timeout:15000});
 await page.screenshot({path:out+'/02-same-attack-restored-rune.png'});
 await page.evaluate(()=>bossqa.resume?.());
 report.result=await page.evaluate(async()=>{await bossTask;const b=bossqa,r=b.resolution;return {status:b.playResult,analysis:r.analysis.status,attackId:r.attackId,finalPower:r.finalPower,hpBefore:r.enemyHpBefore,hpAfter:r.enemyHpAfter,actualHpLoss:r.actualHpLoss,release:r.deepRelease,releaseReceipt:r.bossStateAfter.releaseReceipts.find(x=>x.attackId===r.attackId),releasedAtBegin:b.releasedAtBegin,releaseNodes:b.releaseNodes,runeEvents:r.scoreTimeline.filter(x=>x.sourceType==='RUNE'),releaseBonusCount:r.scoreTimeline.filter(x=>x.sourceId==='boss.deep.release').length,scoreEvents:b.scoreEvents,sounds:b.sounds.map(x=>({id:x.id,kind:x.kind})),flights:b.runeFlights,impacts:b.impacts,peak:b.peak,remaining:document.querySelectorAll('.rune-fx-node,.combo-particle').length,stateUnchangedByPresentation:b.stateUnchangedByPresentation,duplicateSubmit:b.duplicateSubmit.ok,duplicateSubmitUnchanged:b.duplicateSubmitUnchanged,duplicateFinish:b.duplicateFinish.ok,duplicateFinishUnchanged:b.duplicateFinishUnchanged,turnsBefore:b.before.combat.turnsRemaining,turnsAfter:b.after.combat.turnsRemaining,attacksBefore:b.before.stats.attacks,attacksAfter:b.after.stats.attacks,goldBefore:b.before.economy.gold,goldAfter:b.after.economy.gold,ownedUnchanged:JSON.stringify(b.before.activeCardIds)===JSON.stringify(b.after.activeCardIds),valid:b.valid};});
 const r=report.result;
 assert.equal(r.status.status,'FINISHED');assert.equal(r.analysis,'VALID');assert.equal(r.release.unsealedNow,true);assert.equal(r.releaseReceipt.runeInstanceId,report.before.sealed);assert.ok(r.releasedAtBegin);assert.ok(r.releaseNodes>0);
 assert.ok(r.runeEvents.some(e=>e.runeInstanceId===report.before.sealed),'released rune contributes on the same actual attack');assert.equal(r.releaseBonusCount,1);assert.ok(r.flights.some(e=>e.instanceId===report.before.sealed&&e.nodes>0));assert.ok(r.sounds.some(s=>s.kind==='release'));assert.ok(r.sounds.some(s=>s.kind==='multiply'));assert.ok(r.peak>0&&r.peak<=48);
 assert.ok(r.scoreEvents.every(e=>e.after===e.displayed));assert.equal(r.impacts,1);assert.equal(r.remaining,0);assert.ok(r.stateUnchangedByPresentation);assert.equal(r.duplicateSubmit,false);assert.ok(r.duplicateSubmitUnchanged);assert.equal(r.duplicateFinish,false);assert.ok(r.duplicateFinishUnchanged);
 assert.equal(r.turnsAfter,r.turnsBefore-1);assert.equal(r.attacksAfter,r.attacksBefore+1);assert.equal(r.hpBefore-r.hpAfter,r.actualHpLoss);assert.equal(r.goldAfter,r.goldBefore);assert.ok(r.ownedUnchanged);assert.ok(r.valid);assert.deepEqual(report.errors,[]);
 report.status='PASS';console.log(JSON.stringify({status:report.status,boss:report.before.boss,task:report.before.task,power:r.finalPower,actualHpLoss:r.actualHpLoss,releasedRune:report.before.rune.runeId,runeEvents:r.runeEvents.length,impacts:r.impacts,peak:r.peak}));
}catch(error){report.status='FAIL';report.error=error.stack;throw error;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
