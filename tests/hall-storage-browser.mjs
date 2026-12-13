/** Actual isolated IndexedDB, synthetic ranking fixtures/mock transport. No public Firebase writes. */
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5174/',out=path.resolve(process.env.SB_HALL_STORAGE_OUT||'.local-validation/monster-ending/hall-storage');
await fs.mkdir(out,{recursive:true});const profileDir=await fs.mkdtemp(path.join(out,'profile-'));
const report={scope:'REAL_ISOLATED_INDEXED_DB_SYNTHETIC_CANDIDATES_MOCK_TRANSPORT',checks:[],errors:[],notRun:['Firebase emulator','Public Firebase auth/database/functions','Physical devices']};let context,page;
async function boot(){context=await chromium.launchPersistentContext(profileDir,{headless:true,viewport:{width:844,height:390}});page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.route('**/__hall_storage__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated storage QA</title><p>Storage QA — no public service</p>'}));await page.goto(base+'__hall_storage__');await init();}
async function init(){await page.evaluate(async()=>{
 const storage=await import('/src/services/localStore.js'),hall=await import('/src/services/hallOfFame.js'),records=await import('/src/services/clearLeaderboard.js');
 const {registryForVersion}=await import('/src/data/language/index.js');const store=await new storage.LocalStore({registry:registryForVersion('0.14.0')}).init(),profile={...storage.newProfile('격리 저장 검사'),playerId:'isolated.player'};
 const run=(n=47,power=900,id='isolated.run')=>{const r={version:'0.14.0',playFeedbackPolicy:'play-feedback.0.15.0',runId:id,config:{},revision:5,status:'DEFEAT',progress:{battleNumber:n+1,stageId:'stage.final'},settlementIds:Array.from({length:n},(_,i)=>`${id}:${i+1}:VICTORY`),finale:{}};r.finale.bestAttackSnapshot=records.buildBestAttackSnapshot({run:r,resolution:{attackId:id+'.attack',accepted:true,status:'VALID',finalPower:power,actualHpLoss:30,overkill:power-30,versions:{language:'0.14.0',balance:'0.10.2'},sentenceSnapshot:{orderedTokens:[{cardDefId:'card.i',lexemeId:'lex.i',selectionId:'form.i',surface:'I'},{cardDefId:'card.run',lexemeId:'lex.run',selectionId:'form.run',surface:'run'}],punctuation:[]}}});return r;};
 window.q={store,storage,hall,profile,run,service:new hall.HallOfFameService({store,transport:{configured:true}})};
});}
async function close(){await page?.evaluate(()=>q.store.db.close());await context?.close();context=null;}
const check=async(name,fn)=>{try{const evidence=await fn();report.checks.push({name,status:'PASS',evidence});console.log('PASS',name);}catch(error){report.checks.push({name,status:'FAIL',error:String(error.stack)});throw error;}};
try{
 await boot();
 await check('candidate-survives-browser-restart',async()=>{await page.evaluate(async()=>{await q.service.setParticipation(q.profile.playerId,true);await q.service.capture(q.run(),q.profile);});const before=await page.evaluate(()=>q.store.getHallState());await close();await boot();const after=await page.evaluate(()=>q.store.getHallState());assert.deepEqual(after,before);return{queued:Object.keys(after.pending).length};});
 await check('offline-and-stale-ack-preserve-new-whole-run',async()=>{
  await page.evaluate(async()=>{q.service=new q.hall.HallOfFameService({store:q.store,transport:{configured:true,readCut:async()=>null,getUid:async()=> 'isolated-uid',submit:async()=>{throw Object.assign(Error('offline'),{code:'functions/unavailable'});}}});q.offline=await q.service.flush();});assert.equal(await page.evaluate(()=>q.offline.status),'PENDING');
  await page.evaluate(()=>{q.resolvers=[];q.submissions=[];q.service.transport.submit=c=>{q.submissions.push(c);return new Promise(r=>q.resolvers.push(r));};q.sending=q.service.flush().then(()=>q.finished=true);});await page.waitForFunction(()=>q.resolvers.length===1);
  await page.evaluate(()=>q.service.capture(q.run(48,700,'isolated.better-progress'),q.profile));await page.evaluate(()=>q.resolvers[0]({status:'REGISTERED'}));await page.waitForFunction(()=>q.resolvers.length===2);
  const entries=await page.evaluate(async()=>Object.values((await q.store.getHallState()).pending));assert.equal(entries.length,1);assert.equal(entries[0].candidate.runId,'isolated.better-progress');assert.equal(entries[0].candidate.bestDamage,700);
  await page.evaluate(()=>q.resolvers[1]({status:'REGISTERED'}));await page.waitForFunction(()=>q.finished);assert.equal(await page.evaluate(async()=>Object.keys((await q.store.getHallState()).pending).length),0);return{retained:entries[0].candidate.runId,automaticallyDrained:true};
 });
 await check('debug-exclusion-sticks-and-idb-abort-is-atomic',async()=>{
  await page.evaluate(()=>q.service.capture(q.run(47,1000,'debug.run'),q.profile,{debug:true}));await page.reload();await init();assert.equal(await page.evaluate(()=>q.service.capture(q.run(49,9000,'debug.run'),q.profile)),null);
  const before=await page.evaluate(()=>q.store.getHallState());const error=await page.evaluate(async()=>{try{await q.store.updateHallState(s=>{s.best.overwrite={bad:true};throw Error('injected transaction abort');});return null;}catch(e){return e.message;}});assert.match(error,/injected transaction abort/);assert.deepEqual(await page.evaluate(()=>q.store.getHallState()),before);return{sticky:true,atomic:true};
 });
 await check('one-anonymous-account-two-owners-and-consent',async()=>{
  const rows=await page.evaluate(async()=>{
   const evidence=[];
   for(const reverse of [false,true]){
    const sent=[],remote={configured:true,getUid:async()=>'shared',readCut:async()=>null,submit:async c=>{sent.push(c.displayName);return {status:'REGISTERED'};}};
    const service=new q.hall.HallOfFameService({store:q.store,transport:remote});
    const [a,b]=['A','B'].map(name=>({playerId:'user-'+name+reverse,displayName:name}));
    for(const who of reverse?[b,a]:[a,b]){
     await service.setParticipation(who.playerId,true);
     await service.capture(q.run(who===a?8:3,200,'run-'+who.playerId),who);
    }
    await service.flush();
    const statuses=await Promise.all([a,b].map(async who=>[(await service.getStatus(who)).state,(await service.getOwnBest(who)).clearedBattles]));
    await service.capture(q.run(10,100,'b10'+reverse),b);
    await service.capture(q.run(9,100,'a9'+reverse),a);
    await service.setParticipation(b.playerId,false);
    const fresh=new q.hall.HallOfFameService({store:q.store,transport:remote});
    await fresh.flush();
    const opted=await fresh.getParticipation(b.playerId);
    await fresh.setParticipation(b.playerId,true);
    await fresh.capture(q.run(10,999,'tie'+reverse),b);await fresh.flush();
    evidence.push({sent:[...sent],statuses,opted,personal:(await fresh.getOwnBest(b)).clearedBattles});
    await fresh.capture(q.run(11,100,'b11'+reverse),b);await fresh.flush();
    if(sent.join()!=='A,A,B')throw Error('next personal best missing');
   }
   return evidence;
  });
  for(const row of rows)assert.deepEqual(row,{sent:['A','A'],statuses:[['REGISTERED',8],['LOCAL_ONLY',3]],opted:false,personal:10});
  return rows;
 });
 await check('owner response, cutoff tie and a change of anonymous ID',async()=>{
  const evidence=await page.evaluate(async()=>{
   const profile={playerId:'isolated.cut',displayName:'Cut'};
   let uid='one',submissions=0;
   const remote={configured:true,getUid:async()=>uid,
    readCut:async()=>({schemaVersion:1,revision:52,count:50,uid:'other',clearedBattles:12,bestDamage:100,acceptedOrder:50}),
    async submit(record){
     submissions++;
     if(record.clearedBattles===13)return {status:'KEPT'};
     if(submissions===2)return {status:'REGISTERED',record:{uid:'wrong'}};
     return {status:'REGISTERED',record:{uid}};
    }};
   const service=new q.hall.HallOfFameService({store:q.store,transport:remote});
   await service.setParticipation(profile.playerId,true);
   const states=[];
   const check=async()=>{
    const result=await service.flush();
    states.push([result.code??result.status,(await service.getStatus(profile)).state,submissions]);
   };
   for(const n of [12,13,14]){
    await service.capture(q.run(n,300,'auth'+n),profile);
    await check();
   }
   uid='two';await check();
   uid='one';await check();
   return states;
  });
  assert.deepEqual(evidence,[['COMPLETE','OUTSIDE_TOP50',0],['COMPLETE','KEPT',1],['AUTH_CHANGED','PENDING',2],
   ['COMPLETE','LOCAL_ONLY',2],['COMPLETE','REGISTERED',3]]);
  return evidence;
 });
 await check('completed-archive-owner-pointer-restore-and-clear',async()=>{
  const plan=buildFinaleUiPlan();await page.evaluate(async({profile,run})=>{await q.store.saveCompletedRun(profile,run);}, {profile:plan.profile,run:plan.finalState});
  await close();await boot();const restored=await page.evaluate(()=>q.store.getCompletedReturn());assert.equal(restored.playerId,plan.profile.playerId);assert.equal(restored.run.progress.contentBoundary,'FINAL50_CLEAR');assert.deepEqual(restored.run,plan.finalState);
  await page.evaluate(()=>q.store.clearCompletedReturn());assert.equal(await page.evaluate(()=>q.store.getCompletedReturn()),null);assert.deepEqual(await page.evaluate(id=>q.store.getLatestCompletedRun(id),plan.profile.playerId),plan.finalState);return{boundary:restored.run.progress.contentBoundary,ownerMatches:true,archiveRetained:true,qa:true};
 });
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(error){report.status='FAIL';report.failure=String(error.stack);process.exitCode=1;}finally{await close();await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(report.status);}
