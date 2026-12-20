/** Two real tabs, isolated IndexedDB. Assigned records only, never a public submission. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {clear,defeat} from './helpers/device0242.js';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {APP_VERSION} from '../src/appVersion.js';
const baseline=process.argv.includes('--baseline');
const out=(process.env.SB_REVIEW_DIR||'.local-validation/v0242')+'/'+(baseline?'before':'after');
await mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[];
const ctx=await browser.newContext({hasTouch:true});
const pages=await Promise.all([ctx.newPage(),ctx.newPage()]);
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
async function boot(p){
 await p.goto(base);
 await p.locator('#start-run').waitFor();
 await p.evaluate(async()=>{
   const {LocalStore}=await import('/src/services/localStore.js');
   const {HallOfFameService}=await import('/src/services/hallOfFame.js');
   const {LocalLeaderboardRepository}=await import('/src/services/clearLeaderboard.js');
   const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
   const {registry}=await import('/src/data/language/index.js');
   const store=await new LocalStore({registry}).init(),hall=new HallOfFameService({store});
   const profile={playerId:'one',displayName:'one'};
   window.d={store,profile,hall,open:()=>openHallOfFame(hall,{profile,repository:new LocalLeaderboardRepository(store,{profile})})};
 });
}
try{
 for(const p of pages)p.on('pageerror',e=>errors.push(e.message));
 const [a,b]=pages;
 await Promise.all(pages.map(boot));
 await a.evaluate(async({old,second,lost,other})=>{
  await d.hall.setParticipation('one',false);
  await d.store.saveFinaleClear(d.profile,old,{restored:true});
  await d.store.saveFinaleClear(d.profile,second);
  await d.hall.capture(lost,d.profile);
  await d.hall.capture(other,{...d.profile,playerId:'two'});
 },{old:clear('old','one',1800,'0.12.1'),second:clear('second','one',1400),lost:defeat('lost',17),other:defeat('other',23)});
 const summary=()=>a.evaluate(async()=>{
   const {runs,best,clears}=await d.hall.deviceSummary('one');
   const {deviceClearBoard}=await import('/src/services/clearLeaderboard.js');
   const {entries,own}=deviceClearBoard(clears,'one');
   return {runs,best,entries:entries.length,top:own.record.runId};
 });
 for(const [width,height] of [[1440,800],[390,844]]){
  await a.setViewportSize({width,height});
  await a.evaluate(()=>{d.open()});
  await a.locator('#hall-device').tap();
  if(baseline)await a.locator('.clear-controls select').selectOption('0.14.0');
  else await a.locator('.device-history summary').tap();
  await a.locator('.finale-ranking-entry').first().waitFor();
  await a.evaluate(()=>document.fonts.ready);
  await a.screenshot({path:out+'/'+width+'-device.jpg',quality:90});
  await a.keyboard.press('Escape');await a.locator('dialog.hall-dialog').waitFor({state:'detached'});
 }
 if(!baseline){
  const first=await summary();
  assert.deepEqual(first.runs.map(r=>r.runId).sort(),['lost','old','second']);
  assert.equal(first.entries,1);assert.equal(first.top,'old');assert.equal(first.best.bestDamage,1800);
  assert.equal(first.best.appVersion,null);
  const record=clear('record','one',2000);
  await Promise.all(pages.map(p=>p.evaluate(r=>d.store.saveFinaleClear(d.profile,r),record)));
  const saved=await summary();
  for(const p of pages)await p.evaluate(r=>d.store.saveFinaleClear(d.profile,r,{restored:true}),record);
  await boot(a);
  assert.deepEqual(await summary(),saved);
  assert.equal(saved.runs.length,4);assert.equal(saved.entries,1);
  assert.equal(saved.top,'record');assert.equal(saved.best.appVersion,APP_VERSION);
  // The assigned QA path must stay excluded. Build a separate, synthetic legacy
  // save with a complete ledger for the two IDB transaction failure paths.
  const {profile,finalState:qa}=buildFinaleUiPlan();
  const excluded=await b.evaluate(async({qa,profile})=>{
    const {HallOfFameService}=await import('/src/services/hallOfFame.js');
    const isolated=new HallOfFameService();
    await isolated.capture(qa,profile,{participate:false});
    return (await isolated.listDeviceRuns(profile.playerId)).length;
  },{qa,profile});
  assert.equal(excluded,0);
  const finalState=structuredClone(qa);
  finalState.config.qaFixture=false;
  finalState.settlementIds=defeat(qa.runId,50).settlementIds;
  finalState.finale.qaBestAttackSnapshot=null;
  finalState.finale.clearRecord=clear(qa.runId,profile.playerId,200,qa.version);
  finalState.finale.bestAttackSnapshot=finalState.finale.clearRecord.bestAttackSnapshot;
  const repaired=await b.evaluate(async({profile,finalState})=>{
    const original=d.store.saveFinaleClear.bind(d.store);
    // Abort the completion write, then let the ordinary result archive repair it.
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){if(this.name==='profiles')this.transaction.abort();else return put.apply(this,args);};
    let aborted=false;
    try{await original(profile,finalState.finale.clearRecord);}catch(error){if(error.name!=='AbortError'&&!error.message.includes('저장'))throw error;aborted=true;}
    finally{IDBObjectStore.prototype.put=put;}
    const prior=await d.store.deviceSnapshot(profile.playerId);
    await d.hall.capture(finalState,profile,{participate:false});
    const s=await d.hall.deviceSummary(profile.playerId);
    return {aborted,prior:prior.clears.some(r=>r.record.playerId===profile.playerId),runs:s.runs.length,
      version:s.best?.appVersion,recovered:s.clears.some(r=>r.record.playerId===profile.playerId),pending:Object.keys((await d.store.getHallState()).pending)};
  },{profile,finalState});
  assert.deepEqual(repaired,{aborted:true,prior:false,runs:1,version:APP_VERSION,recovered:true,pending:[]});
  await a.evaluate(async lost=>{
    const tx=d.store.db.transaction('slots','readwrite'),slots=tx.objectStore('slots');
    const runKey=runId=>'hall:run:'+JSON.stringify(['one',runId]);
    for(let n=0;n<500;n++){
      const runId='old-'+n;
      slots.put({key:runKey(runId),kind:'DEVICE_RUN',playerId:'one',candidate:{...lost,runId}});
    }
    slots.put({key:runKey('damaged'),kind:'DEVICE_RUN',playerId:'one',candidate:null});
    slots.put({key:'finale:clear:damaged',record:{}});
    await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject;});
  },await a.evaluate(async()=>Object.values((await d.store.getHallState()).best).find(r=>r.runId==='lost')));
  const start=Date.now();const large=await summary();
  assert.equal(large.runs.length,504);assert.equal(large.best.bestDamage,2000);
  console.log('504 runs + invalid rows, read and transfer in ms',Date.now()-start);
  await a.evaluate(()=>{d.open();});await a.locator('#hall-device').tap();await a.locator('.device-history summary').tap();
  await expect(a.locator('.device-history p')).toHaveCount(10);await a.locator('.device-history button').tap();
  await expect(a.locator('.device-history p')).toHaveCount(20);
 }
 assert.deepEqual(errors,[]);
 console.log(baseline?'Baseline captured':'PASS · device history / two tabs / reload / archive repair / pagination');
}finally{await browser.close();}
