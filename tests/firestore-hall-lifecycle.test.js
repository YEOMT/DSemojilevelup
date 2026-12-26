import {DIFFICULTY_RULESETS} from '../shared/hallLocalContract.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {HallOfFameService,buildHallCandidate,emptyHallState,mergeHallCapture,HALL_SUBMISSION_POLICY,isEndedHallRun,shouldCaptureHallResult,HALL_CURRENT_RULESET} from '../src/services/hallOfFame.js';
import {buildBestAttackSnapshot,buildClearRecord} from '../src/services/clearLeaderboard.js';
const profile={playerId:'local-owner',displayName:'여행자'};
function run(n=49,power=1000,id='run-ended'){
 const r={version:'0.14.0',playFeedbackPolicy:'play-feedback.0.15.0',runId:id,config:{},revision:20,status:n===50?'CONTENT_COMPLETE':'DEFEAT',progress:{battleNumber:Math.min(n+1,50),stageId:'stage.final',contentBoundary:n===50?'FINAL50_CLEAR':null},settlementIds:Array.from({length:n},(_,i)=>`${id}:${i+1}:VICTORY`),finale:{}};
 r.finale.bestAttackSnapshot=buildBestAttackSnapshot({run:r,resolution:{attackId:id+'.attack',accepted:true,status:'VALID',finalPower:power,actualHpLoss:10,overkill:power-10,versions:{language:'0.14.0',balance:'0.10.2'},sentenceSnapshot:{orderedTokens:[{cardDefId:'card.i',lexemeId:'lex.i',selectionId:'form.i',surface:'I'},{cardDefId:'card.run',lexemeId:'lex.run',selectionId:'form.run.past',surface:'ran'}],punctuation:[]}}});
 if(n===50){r.clearKind='FINAL_CLEAR';r.finale.clearRecord=buildClearRecord({runId:id,playerId:profile.playerId,displayName:profile.displayName,campaignVersion:r.version,rulesetId:HALL_CURRENT_RULESET,bestAttackSnapshot:r.finale.bestAttackSnapshot,completionEvidence:{boundary:'FINAL50_CLEAR',phaseClearReceipts:[48,49,50].map(battleNumber=>({battleNumber,runId:id,settlementId:`${id}:${battleNumber}:VICTORY`}))},eligible:true});}
 return r;
}
function store(initial=emptyHallState()){
 let state=structuredClone(initial);return{available:true,archives:[],devices:[],async getHallState(){return structuredClone(state);},async updateHallState(fn,archive){state=fn(structuredClone(state));if(archive?.completedRun)this.archives.push(archive);if(archive?.deviceRun)this.devices.push(archive.deviceRun);return structuredClone(state);}};
}
function transport(){return{configured:true,calls:{auth:0,cut:0,submit:0,list:0},async getUid(){this.calls.auth++;return 'owner';},async readCut(){this.calls.cut++;return null;},async submit(){this.calls.submit++;return {status:'REGISTERED'};},async listTop(){this.calls.list++;return[];}};}
const cut=(clearedBattles,bestDamage=1000)=>({schemaVersion:1,revision:100,count:50,uid:'cut-owner',clearedBattles,bestDamage,acceptedOrder:50});
const yieldToCallbacks=()=>new Promise(resolve=>setImmediate(resolve));

test('095 T15 legacy and D1/D2 retain independent bests, consent and offline retries',async()=>{
 const db=store(),remote=transport(),service=new HallOfFameService({store:db,transport:remote});
 await service.setParticipation(profile.playerId,true);
 const attempted=[],sent=[];
 for(const [index,rulesetId] of [HALL_CURRENT_RULESET,...DIFFICULTY_RULESETS].entries()){
  const r=run(40+index,1000-index,'release-'+index);
  if(index)r.config={bossPolicy:'boss.095.v1',difficulty:index};
  r.finale.bestAttackSnapshot.rulesetId=rulesetId;
  await service.capture(r,profile);
  await service.capture(r,profile);
  assert.equal((await service.getOwnBest({playerId:profile.playerId,rulesetId})).runId,r.runId);
 }
 const saved=await db.getHallState();
 assert.equal(Object.keys(saved.pending).length,3);
 assert.equal(Object.keys(saved.best).length,3);
 remote.readCut=async({rulesetId})=>{attempted.push(rulesetId);throw Object.assign(Error('No rule yet'),{code:'permission-denied'});};
 assert.equal((await service.flush()).status,'PENDING');
 assert.equal(Object.keys((await db.getHallState()).pending).length,3);
 remote.readCut=async({rulesetId})=>{attempted.push(rulesetId);return null;};
 remote.submit=async c=>{assert.equal(attempted.at(-1),c.rulesetId);sent.push(c.rulesetId);return {status:'REGISTERED'};};
 assert.equal((await service.flush()).status,'COMPLETE');
 assert.deepEqual(sent,[HALL_CURRENT_RULESET,...DIFFICULTY_RULESETS]);
 for(const rulesetId of sent)assert.equal((await service.getStatus({playerId:profile.playerId,rulesetId})).state,'REGISTERED');
 assert.deepEqual((await db.getHallState()).pending,{});
 assert.equal(await service.getOwnBest({playerId:'someone-else',rulesetId:sent[1]}),null);
});
test('095 a D1 rules denial leaves only D1 pending and does not block D2',async()=>{
 const db=store(),remote=transport(),service=new HallOfFameService({store:db,transport:remote});
 await service.setParticipation(profile.playerId,true);
 for(const [i,rulesetId] of DIFFICULTY_RULESETS.entries()){
  const r=run(41+i,750,'isolated-'+i);
  r.config={bossPolicy:'boss.095.v1',difficulty:i+1};
  r.finale.bestAttackSnapshot.rulesetId=rulesetId;
  await service.capture(r,profile);
 }
 const attempts=[],sent=[];
 remote.readCut=async({rulesetId})=>{
  attempts.push(rulesetId);
  if(rulesetId===DIFFICULTY_RULESETS[0])throw Object.assign(Error('D1 only'),{code:'permission-denied'});
  return null;
 };
 remote.submit=async c=>{sent.push(c.rulesetId);return {status:'REGISTERED'};};
 assert.equal((await service.flush()).status,'PENDING');
 assert.deepEqual(attempts,[...DIFFICULTY_RULESETS]);
 assert.deepEqual(sent,[DIFFICULTY_RULESETS[1]]);
 assert.deepEqual(Object.values((await db.getHallState()).pending).map(e=>e.candidate.rulesetId),[DIFFICULTY_RULESETS[0]]);
});
test('Firestore capture boundary excludes victories, ongoing/restored games and lobby exit',async()=>{
 const db=store(),remote=transport(),service=new HallOfFameService({store:db,transport:remote});
 for(const status of ['STAGE_INTRO','BATTLE','REWARD','BETWEEN_BATTLES','SHOP','STAGE_CLEAR','GAME_OVER']){
  const ongoing={...run(),status};assert.equal(isEndedHallRun(ongoing),false);assert.equal(shouldCaptureHallResult(null,ongoing,{restored:true}),false);assert.equal(await service.capture(ongoing,profile),null);
 }
 assert.deepEqual(await db.getHallState(),emptyHallState());assert.deepEqual(remote.calls,{auth:0,cut:0,submit:0,list:0});
 for(const ended of [run(),run(50)]){assert.equal(shouldCaptureHallResult({runId:ended.runId,status:'BATTLE'},ended),true);assert.equal(shouldCaptureHallResult(ended,ended),false);assert.equal(shouldCaptureHallResult(null,ended,{restored:true}),true);}
});

test('only a strict ended personal improvement queues; incomplete ties ignore damage and keep the whole prior run',async()=>{
 const db=store(),service=new HallOfFameService({store:db,transport:transport()});await service.setParticipation(profile.playerId,true);
 await service.capture(run(48,1000,'first'),profile);const first=await db.getHallState();
 await service.capture(run(48,100000,'same-progress'),{...profile,displayName:'renamed'});assert.deepEqual(await db.getHallState(),first);
 await service.capture(run(47,999999,'lower-progress'),profile);assert.deepEqual(await db.getHallState(),first);
 await service.capture(run(49,500,'higher-progress'),profile);assert.equal((await service.getOwnBest({playerId:profile.playerId})).runId,'higher-progress');
 const row=Object.values((await db.getHallState()).pending)[0];assert.equal(row.policy,HALL_SUBMISSION_POLICY);assert.equal(row.endedRunId,'higher-progress');assert.equal(row.endedStatus,'DEFEAT');assert.equal(row.candidate.bestDamage,500);
 await service.capture(run(50,100,'clear-first'),profile);await service.capture(run(50,200,'clear-better'),profile);
 const best=await service.getOwnBest({playerId:profile.playerId});assert.equal(best.runId,'clear-better');assert.equal(best.bestSentence,'I ran');assert.equal(db.archives.length,2);
 assert.deepEqual(db.devices.map(d=>d.candidate.runId),['first','same-progress','lower-progress','higher-progress','clear-first','clear-better']);
 const {candidate}=Object.values((await db.getHallState()).pending)[0];
 assert.ok(!('appVersion' in candidate)&&!('endedAt' in candidate));
});

test('legacy pending and registration status stay local; no auth or cutoff query without ended policy evidence',async()=>{
 const candidate=buildHallCandidate(run(),profile),legacy=mergeHallCapture(emptyHallState(),candidate,profile.playerId,'owner');
 const db=store(legacy),remote=transport(),service=new HallOfFameService({store:db,transport:remote});
 assert.equal((await service.flush()).status,'EMPTY');assert.deepEqual(await db.getHallState(),legacy);assert.equal((await service.getStatus({playerId:profile.playerId})).state,'LOCAL_ONLY');assert.equal(remote.calls.auth,0);
 await service.setParticipation(profile.playerId,true);await service.capture(run(50,20,'new-clear'),profile);assert.equal(Object.keys((await db.getHallState()).pending).length,2);
 await service.flush();assert.equal(Object.keys((await db.getHallState()).pending).length,1);assert.deepEqual(Object.values((await db.getHallState()).pending)[0],Object.values(legacy.pending)[0]);
});

test('cutoff is read once only for a new ended best; ties/outside cut do not submit a board transaction',async()=>{
 const db=store(),remote=transport();remote.readCut=async()=>{remote.calls.cut++;return cut(49,1);};
 const service=new HallOfFameService({store:db,transport:remote});await service.setParticipation(profile.playerId,true);await service.capture(run(49,99999),profile);
 assert.equal((await service.flush()).status,'COMPLETE');assert.equal(remote.calls.cut,1);assert.equal(remote.calls.submit,0);assert.equal((await service.getStatus({playerId:profile.playerId})).state,'OUTSIDE_TOP50');
 await service.capture(run(49,999999,'equal-progress'),profile);await service.flush();assert.equal(remote.calls.cut,1);
 await service.capture(run(50,100,'qualifying-clear'),profile);await service.flush();assert.equal(remote.calls.cut,2);assert.equal(remote.calls.submit,1);
});

test('local result/archive capture completes without waiting for any network or authentication',async()=>{
 const db=store(),remote=transport();remote.getUid=async()=>new Promise(()=>{});
 const service=new HallOfFameService({store:db,transport:remote});const ended=run(50);
 await service.setParticipation(profile.playerId,true);await service.capture(ended,profile);assert.equal(db.archives.length,1);assert.equal(db.archives[0].completedRun.runId,ended.runId);assert.equal(Object.keys((await db.getHallState()).pending).length,1);assert.deepEqual(remote.calls,{auth:0,cut:0,submit:0,list:0});
});

test('a combat/new-run guard stops before auth and stops stale auth/cut callbacks before the next request',async()=>{
 for(const blockedAt of ['before-auth','after-auth','after-cut']){
  const db=store(),remote=transport(),service=new HallOfFameService({store:db,transport:remote});await service.setParticipation(profile.playerId,true);await service.capture(run(),profile);
  let allowed=blockedAt!=='before-auth',release;
  if(blockedAt==='after-auth')remote.getUid=()=>{remote.calls.auth++;return new Promise(resolve=>{release=()=>resolve('owner');});};
  if(blockedAt==='after-cut')remote.readCut=()=>{remote.calls.cut++;return new Promise(resolve=>{release=()=>resolve(null);});};
  const pending=service.flush({shouldContinue:()=>allowed});
  if(blockedAt!=='before-auth'){while(!release)await yieldToCallbacks();allowed=false;release();}
  assert.equal((await pending).status,'PENDING');assert.equal(remote.calls.submit,0);assert.equal(remote.calls.cut,blockedAt==='after-cut'?1:0);assert.equal(Object.keys((await db.getHallState()).pending).length,1);
 }
});

test('classroom opt-in requires an explicit choice, including pending entries from default-on builds',async()=>{
 const db=store(),remote=transport(),a=new HallOfFameService({store:db,transport:remote}),b=new HallOfFameService({store:db,transport:remote});
 const id=profile.playerId;
 assert.deepEqual(await a.participationChoice(id),{checked:false,needsConfirmation:false});
 await a.capture(run(5,100,'local'),profile);
 await a.flush();assert.deepEqual(Object.keys((await db.getHallState()).pending),[]);
 await a.setParticipation(id,true);
 await a.capture(run(6,200,'queued'),profile);
 await db.updateHallState(s=>{delete s.confirmedParticipation;return s;});
 assert.deepEqual(await b.participationChoice(id),{checked:true,needsConfirmation:true});
 await b.flush();assert.equal(remote.calls.auth,0);
 await b.setParticipation(id,false);
 await a.flush();assert.equal(remote.calls.auth,0);
 await b.setParticipation(id,true);
 await b.flush();assert.equal(remote.calls.auth,0);
 await a.capture(run(7,300,'new'),profile);
 remote.readCut=async()=>{await b.setParticipation(id,false);return null;};
 await a.flush();
 assert.equal(remote.calls.submit,0);
 assert.deepEqual(Object.keys((await db.getHallState()).pending),[]);
 assert.equal(db.devices.length,3);
});

test('shared UID never gives a bystander the winner’s receipt, even on ties or rejection',async()=>{
 for(const status of ['REGISTERED','KEPT','OUTSIDE_TOP50','REJECTED']){
  const remote=transport(),sent=[],service=new HallOfFameService({store:store(),transport:remote});
  remote.submit=async c=>{sent.push(c.displayName);if(status==='REJECTED')throw Object.assign(Error('invalid'),{code:'invalid-argument'});return {status};};
  for(const id of ['A','B']){
   await service.setParticipation(id,true);
   await service.capture(run(8,id==='B'?9000:50,'shared-'+id),{playerId:id,displayName:id});
  }
  await service.flush();assert.deepEqual(sent,['A']);
  assert.equal((await service.getStatus({playerId:'A'})).state,status);
  assert.equal((await service.getStatus({playerId:'B'})).state,'LOCAL_ONLY');
 }
});
test('unknown consent is local only and cancellation during the cut check prevents submission',async()=>{
 const db=store(),remote=transport(),service=new HallOfFameService({store:db,transport:remote});
 await service.capture(run(3),profile);await service.flush();assert.equal(remote.calls.auth,0);
 await service.setParticipation(profile.playerId,true);await service.flush();assert.equal(remote.calls.auth,0);
 await service.capture(run(4,90,'improvement'),profile);
 remote.readCut=async()=>{await service.setParticipation(profile.playerId,false);return null;};
 await service.flush();assert.equal(remote.calls.submit,0);
 assert.equal((await service.getStatus(profile)).state,'OPTED_OUT');
 assert.equal((await service.getOwnBest(profile)).clearedBattles,4);
});

test('late ranking-auth completion cannot issue a public board read after the lobby closes',async()=>{
 const remote=transport();let allowed=true,release;remote.getUid=()=>new Promise(resolve=>{release=()=>resolve('owner');});
 const service=new HallOfFameService({store:store(),transport:remote}),read=service.listTop({shouldContinue:()=>allowed});
 allowed=false;release();await assert.rejects(read,{code:'cancelled'});assert.equal(remote.calls.list,0);
});

test('Firestore setup/auth/quota/network failures keep durable candidates without an automatic retry loop',async()=>{
 for(const code of ['permission-denied','unauthenticated','unavailable','deadline-exceeded','resource-exhausted','aborted','cancelled','hall/cancelled','invalid-response']){
  const db=store(),remote=transport();remote.readCut=async()=>{remote.calls.cut++;throw Object.assign(Error('temporary'),{code});};
  const service=new HallOfFameService({store:db,transport:remote});await service.setParticipation(profile.playerId,true);await service.capture(run(),profile);assert.equal((await service.flush()).status,'PENDING',code);await yieldToCallbacks();assert.equal(remote.calls.cut,1,code);assert.equal(remote.calls.submit,0);assert.equal(Object.keys((await db.getHallState()).pending).length,1);
 }
});
