import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHallCandidate,HallOfFameService,emptyHallState,mergeHallCapture} from '../src/services/hallOfFame.js';
import {buildBestAttackSnapshot,buildClearRecord} from '../src/services/clearLeaderboard.js';
import {PLAY_FEEDBACK_POLICY} from '../src/data/playFeedbackPolicy.js';
import {HALL_CURRENT_RULESET,validateHallCandidate,reduceHallTop,compareHallRows,hallSubmissionResult,selectHallCandidate} from '../firebase/functions/hallContract.js';
import {createFirebaseHallTransport} from '../src/services/firebaseHallTransport.js';
import {LocalStore} from '../src/services/localStore.js';
import {createHallSubmissionHandler} from '../firebase/functions/hallHandler.js';
// Firestore end-only policy: service fixtures now represent ended expeditions; legacy wire tests remain unchanged.
const profile={playerId:'player.hall',displayName:'여행자'};
function run(n=49,power=1000,id='run.hall'){
 const r={version:'0.14.0',playFeedbackPolicy:PLAY_FEEDBACK_POLICY,runId:id,config:{},revision:20,status:n===50?'CONTENT_COMPLETE':'DEFEAT',progress:{battleNumber:Math.min(n+1,50),stageId:'stage.final',contentBoundary:n===50?'FINAL50_CLEAR':null},settlementIds:Array.from({length:n},(_,i)=>`${id}:${i+1}:VICTORY`),finale:{}};
 if(power){r.finale.bestAttackSnapshot=buildBestAttackSnapshot({run:r,resolution:{attackId:'attack.hall',accepted:true,status:'VALID',finalPower:power,actualHpLoss:Math.min(power,30),overkill:Math.max(0,power-30),versions:{language:'0.14.0',balance:'0.10.2'},sentenceSnapshot:{orderedTokens:[{cardDefId:'card.i',lexemeId:'lex.i',selectionId:'form.i',surface:'I'},{cardDefId:'card.run',lexemeId:'lex.run',selectionId:'form.run.past',surface:'ran'}],punctuation:[]}}});}
 if(n===50){r.clearKind='FINAL_CLEAR';r.finale.clearRecord=buildClearRecord({runId:id,playerId:profile.playerId,displayName:profile.displayName,campaignVersion:r.version,rulesetId:HALL_CURRENT_RULESET,bestAttackSnapshot:r.finale.bestAttackSnapshot,completionEvidence:{boundary:'FINAL50_CLEAR',phaseClearReceipts:[48,49,50].map(battleNumber=>({battleNumber,runId:id,settlementId:`${id}:${battleNumber}:VICTORY`}))},eligible:true});}
 return r;
}
const candidate=(n=49,power=1000,id='run.hall')=>buildHallCandidate(run(n,power,id),profile);
function store(){let state=emptyHallState();
 // Both travelers have explicitly opted in for these outbox/retry tests.
 state.participation={[JSON.stringify(profile.playerId)]:true,[JSON.stringify('second')]:true};
 state.confirmedParticipation={...state.participation};
 return{available:true,archives:[],async getHallState(){return structuredClone(state);},async updateHallState(fn,archive){state=fn(structuredClone(state));if(archive)this.archives.push(archive);return structuredClone(state);}};}
test('hall progress counts only contiguous committed victories, 47/48/49/50 retain exact single-run attack',()=>{
 for(const n of [0,47,48,49,50]){const r=run(n),row=buildHallCandidate(r,profile);assert.equal(row.clearedBattles,n);assert.equal(row.bestDamage,1000);assert.equal(row.bestSentence,'I ran');assert.equal(row.runId,r.runId);}
 const failed=run(49,9000);failed.status='GAME_OVER';assert.equal(buildHallCandidate(failed,profile).clearedBattles,49);assert.equal(buildHallCandidate(failed,profile).bestDamage,9000);
 assert.ok(compareHallRows({...candidate(50,900),uid:'a',acceptedAt:1},{...candidate(49,9000),uid:'b',acceptedAt:1})<0);
 assert.throws(()=>buildHallCandidate({...run(50),status:'BATTLE'},profile));
 const missing=run(49);missing.settlementIds.shift();assert.throws(()=>buildHallCandidate(missing,profile));
 const foreign=run(49);foreign.finale.bestAttackSnapshot.runId='other';assert.throws(()=>buildHallCandidate(foreign,profile));
});
test('hall eligibility rejects QA, debug, practice, sandbox, active tutorial; missing snapshot is zero without invented sentence',()=>{
 for(const config of [{qaFixture:true},{practice:true},{sandbox:true},{debug:true}])assert.equal(buildHallCandidate({...run(),config},profile),null);
 assert.equal(buildHallCandidate(run(),profile,{debug:true}),null);assert.equal(buildHallCandidate({...run(),tutorialSession:{active:true}},profile),null);
 assert.deepEqual(buildHallCandidate(run(1,0),profile),{schemaVersion:1,displayName:profile.displayName,runId:'run.hall',rulesetId:HALL_CURRENT_RULESET,clearedBattles:1,bestDamage:0,bestSentence:null,bestAttackId:null,bestAttackBattle:null});
 const a=candidate(50,900,'a'),b=candidate(49,9000,'b');assert.deepEqual(selectHallCandidate(a,b),a);
});
test('hall wire validation rejects foreign uid/time, overflows, invalid ranges and fabricated no-attack fields',()=>{
 const row=candidate();for(const change of [{uid:'victim'},{acceptedAt:1},{clearedBattles:51},{bestDamage:Infinity},{bestDamage:Number.MAX_SAFE_INTEGER+1},{bestAttackBattle:51},{bestDamage:0},{displayName:'x'.repeat(31)},{bestSentence:'x'.repeat(2426)},{schemaVersion:2}])assert.throws(()=>validateHallCandidate({...row,...change}));
 assert.throws(()=>validateHallCandidate({...row,rulesetId:'old'},{currentOnly:true}));
});
test('server reducer bounds actual stored rows, preserves first acceptance on retries/name changes and uses authenticated UID',()=>{
 let top={};for(let i=0;i<60;i++)top=reduceHallTop(top,candidate(49,1000+i,'run.'+i),'uid.'+i,100+i);
 assert.equal(Object.keys(top).length,50);assert.equal(Object.values(top).sort(compareHallRows)[0].uid,'uid.59');
 const first=Object.values(top).find(r=>r.uid==='uid.59');top=reduceHallTop(top,{...candidate(49,1059,'run.59'),displayName:'new'},'uid.59',9999);
 assert.equal(Object.values(top).find(r=>r.uid==='uid.59').acceptedAt,first.acceptedAt);
 assert.equal(Object.values(top).find(r=>r.uid==='uid.59').displayName,'new');
 const retry=reduceHallTop(top,candidate(49,1059,'run.59'),'uid.59',99999);assert.equal(Object.values(retry).find(r=>r.uid==='uid.59').acceptedAt,first.acceptedAt);
 const improved=reduceHallTop(top,candidate(50,900,'new.run'),'uid.59',10000);assert.equal(Object.values(improved).find(r=>r.uid==='uid.59').acceptedAt,10000);
 assert.equal(hallSubmissionResult(top,candidate(49,1000,'run.0'),'uid.0').status,'OUTSIDE_TOP50');
 assert.equal(hallSubmissionResult(improved,candidate(49,9999),'uid.59').status,'KEPT');
 assert.deepEqual(reduceHallTop(top,candidate(50,1500),'x',1234),reduceHallTop(top,candidate(50,1500),'x',1234));
 const tied=[{...candidate(),uid:'b',acceptedAt:5},{...candidate(),uid:'a',acceptedAt:5}].sort(compareHallRows);assert.equal(tied[0].uid,'a');
});
test('callable auth boundary and concurrent retried transactions keep 50 rows and one server timestamp per request',async()=>{
 let board={},chain=Promise.resolve(),timeCalls=0;
 const handler=createHallSubmissionHandler({now:()=>1000+(timeCalls++),getReference:path=>{assert.equal(path,'hallOfFame/v1/syntax-atlas_0_15_0');return{transaction(fn){const commit=chain.then(()=>{const a=fn(structuredClone(board)),b=fn(structuredClone(board));assert.deepEqual(a,b);board=b;return{committed:true,snapshot:{val:()=>structuredClone(b)}};});chain=commit;return commit;}};}});
 await assert.rejects(handler({data:candidate()}),{code:'unauthenticated'});await assert.rejects(handler({auth:{uid:'owner'},data:{...candidate(),uid:'victim'}}),{code:'invalid-argument'});
 await Promise.all(Array.from({length:60},(_,i)=>handler({auth:{uid:'uid.'+i},data:candidate(49,1000+i,'r.'+i)})));
 assert.equal(Object.keys(board).length,50);assert.equal(timeCalls,60);
 const own=Object.values(board).find(r=>r.uid==='uid.59');await Promise.all(Array.from({length:5},()=>handler({auth:{uid:'uid.59'},data:candidate(49,1059,'r.59')})));
 assert.equal(Object.keys(board).length,50);assert.equal(Object.values(board).find(r=>r.uid==='uid.59').acceptedAt,own.acceptedAt);
});
test('durable outbox survives service restart; better whole run replaces older; stale ack cannot delete newer candidate',async()=>{
 const db=store(),requests=[],finishes=[];const transport={configured:true,readCut:async()=>null,getUid:async()=> 'uid.one',submit:(candidate,{expectedUid})=>{assert.equal(expectedUid,'uid.one');requests.push(candidate);return new Promise(r=>finishes.push(r));}};
 let service=new HallOfFameService({store:db,transport});await service.capture(run(47,900,'a'),profile);service=new HallOfFameService({store:db,transport});
 const sending=service.flush();while(!finishes.length)await new Promise(r=>setImmediate(r));
 await service.capture(run(48,700,'b'),profile);finishes[0]({status:'REGISTERED'});while(finishes.length<2)await new Promise(r=>setImmediate(r));
 const queued=Object.values((await db.getHallState()).pending);assert.equal(queued.length,1);assert.equal(queued[0].candidate.runId,'b');assert.equal(queued[0].candidate.bestDamage,700);
 assert.equal((await service.getOwnBest({playerId:profile.playerId})).clearedBattles,48);
 assert.deepEqual(requests.map(r=>r.runId),['a','b']);finishes[1]({status:'REGISTERED'});await sending;assert.equal(Object.keys((await db.getHallState()).pending).length,0);
});
test('transient submission failure returns once without an automatic retry loop',async()=>{
 const db=store();let calls=0;const service=new HallOfFameService({store:db,transport:{configured:true,readCut:async()=>null,getUid:async()=> 'uid',submit:async()=>{calls++;throw Object.assign(Error('offline'),{code:'functions/unavailable'});}}});
 await service.capture(run(49),profile);assert.equal((await service.flush()).status,'PENDING');await new Promise(r=>setImmediate(r));assert.equal(calls,1);assert.equal(Object.keys((await db.getHallState()).pending).length,1);
});
test('Firebase transport refuses an outbox submission if auth UID changes before the call',async()=>{
 const auth={currentUser:{uid:'original'},authStateReady:async()=>{}};let calls=0;
 const transport=createFirebaseHallTransport({config:{apiKey:'public',projectId:'demo',appId:'demo-app',databaseURL:'https://demo.invalid'},loadSdk:async()=>[
  {getApps:()=>[],initializeApp:()=>({})},{getAuth:()=>auth,setPersistence:async()=>{},browserLocalPersistence:{}},{getDatabase:()=>({})},{getFunctions:()=>({}),httpsCallable:()=>async()=>{calls++;return{data:{status:'REGISTERED'}};}}
 ]});
 assert.equal(await transport.getUid(),'original');auth.currentUser={uid:'new'};await assert.rejects(transport.submit(candidate(),{expectedUid:'original'}),{code:'AUTH_CHANGED'});assert.equal(calls,0);
});
test('UID-bound pending records never migrate after auth reset; profiles coalesce per UID with no mixed fields',async()=>{
 const db=store();let uid='original',submits=[];const transport={configured:true,readCut:async()=>null,getUid:async()=>uid,submit:async c=>{submits.push(c);throw Object.assign(Error('offline'),{code:'functions/unavailable'});}};
 let service=new HallOfFameService({store:db,transport});await service.capture(run(49,900,'a'),profile);await service.flush();assert.equal(submits.length,1);
 uid='different';service=new HallOfFameService({store:db,transport});await service.flush();assert.equal(submits.length,1);
 await service.capture(run(50,500,'b'),profile);await service.capture(run(49,90000,'c'),{...profile,playerId:'second'});await service.flush();assert.equal(submits.at(-1).runId,'b');assert.equal(submits.at(-1).bestDamage,500);
 assert.ok(Object.values((await db.getHallState()).pending).some(r=>r.uid==='original'));
});
test('offline/auth failures do not erase queue; format rejection is terminal; unconfigured status is explicit',async()=>{
 const db=store();let submissions=0;const transport={configured:true,readCut:async()=>null,getUid:async()=> 'u',submit:async()=>{submissions++;throw Object.assign(Error('invalid'),{code:'functions/invalid-argument'});}};
 const service=new HallOfFameService({store:db,transport});await service.capture(run(49),profile);await service.flush();await service.flush();assert.equal(submissions,1);assert.equal((await service.getStatus({playerId:profile.playerId})).state,'REJECTED');
 await service.capture(run(49),profile);await service.flush();assert.equal(submissions,1);
 const off=new HallOfFameService({store:db,transport:{configured:false}});assert.equal((await off.getStatus()).state,'UNCONFIGURED');assert.equal((await off.flush()).status,'UNCONFIGURED');await assert.rejects(off.listTop(),/미연결/);
 let loaded=false;const absent=createFirebaseHallTransport({config:{},loadSdk:()=>{loaded=true;}});await assert.rejects(absent.getUid(),/미연결/);assert.equal(loaded,false);
});
test('debug eligibility exclusion persists when query flag disappears after a service restart',async()=>{
 const db=store(),transport={configured:false};let service=new HallOfFameService({store:db,transport});
 await service.capture(run(47),profile,{debug:true});service=new HallOfFameService({store:db,transport});
 assert.equal(await service.capture(run(49),profile),null);assert.equal(await service.getOwnBest({playerId:profile.playerId}),null);assert.equal(Object.keys((await db.getHallState()).pending).length,0);
});
test('existing IDB stores serialize hall reducer and retain archive-independent manual slots',async()=>{
 const db=new LocalStore(),tables={slots:new Map([['player:1',{key:'player:1',run:{unchanged:true}}]]),profiles:new Map()};let current;
 db.db={transaction(names){const tasks=[],writes=[],tx={objectStore(name){return{get(key){const req={};tasks.push(()=>{req.result=structuredClone(tables[name].get(key));req.onsuccess();});return req;},put(row){writes.push([name,row]);return{};}};},abort(){tx.onabort();}};current={run(){tasks.forEach(fn=>fn());writes.forEach(([name,row])=>tables[name].set(row.key??row.playerId,structuredClone(row)));tx.oncomplete();}};return tx;}};
 const saving=db.updateHallState(s=>mergeHallCapture(s,candidate(),profile.playerId));current.run();await saving;
 assert.equal(tables.slots.get('hall:state:v1').state.best[JSON.stringify([profile.playerId,HALL_CURRENT_RULESET])].clearedBattles,49);assert.deepEqual(tables.slots.get('player:1').run,{unchanged:true});
});
