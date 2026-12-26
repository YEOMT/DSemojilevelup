// Run with the original #85 and #87 worktrees as argv[2] and argv[3]. Copy progress and receipts,
// never copy the new registry into the writer.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {registryForReceipt,registryForVersion} from '../src/data/language/index.js';
import {validateRunState} from '../src/services/localStore.js';
import {STARTER_DECKS} from '../src/data/starterDecks.js';
import {send} from './helpers/starter096.js';
const writer=path=>import(pathToFileURL(resolve(process.argv[2],path)).href);
const {start}=await writer('tests/helpers/starter096.js');
const {assignSentence}=await writer('tests/helpers/waterways-state.js');
const legacy='grading.095.v1', intermediate='grading.097.v1', current='grading.098.v1';
const prior=path=>import(pathToFileURL(resolve(process.argv[3],path)).href);
const {RunController:Prior}=await prior('src/game/runController.js');
const {start:start097}=await prior('tests/helpers/starter096.js');
const {validateRunState:validate097}=await prior('src/services/localStore.js');
const {registryForVersion:registry097}=await prior('src/data/language/index.js');
function verify(state){
 const copy=JSON.parse(JSON.stringify(state));
 assert.equal(validateRunState(copy,registryForVersion(copy)),true);
 assert.deepEqual(copy,JSON.parse(JSON.stringify(state)));
 return copy;
}
for(const {id} of STARTER_DECKS)for(const difficulty of [1,2]){
 const before=start(id,{difficulty});
 send(before,'START_BATTLE');
 const original=verify(before.getState());
 assert.equal(original.gradingPolicy,legacy);
 const load=new RunController({profile:before.getProfile()});
 send(load,'RESUME_RUN',{state:original});
 assert.deepEqual(load.getState(),original);

 // Assigned physical cards for an unfinished sentence and an existing,
 // committed attack. Every attack is scored by its own build.
 const fixture=before.getState();
 fixture.config.qaFixture=true;
 before._state=fixture;
 assignSentence(before,'I');
 const old=send(before,'SUBMIT').resolution;
 const pending=verify(before.getState());
 const recovered=new RunController({profile:before.getProfile(),initialState:pending});
 const finish={attackId:old.attackId};
 send(before,'FINISH_PRESENTATION',finish);
 send(recovered,'FINISH_PRESENTATION',finish);
 assert.deepEqual(recovered.getState(),before.getState());
 assert.equal(recovered.dispatch({type:'FINISH_PRESENTATION',...finish}).ok,false);
 assignSentence(before,'I know who is he');
 const edit=verify(before.getState());
 const after=new RunController({profile:before.getProfile(),initialState:edit});
 const reference=send(before,'SUBMIT').resolution;
 assert.equal(reference.analysis.credit.grade,'FULL');
 const r=send(after,'SUBMIT').resolution;
 assert.equal(r.sentenceSnapshot.gradingPolicy,current);
 assert(['MINOR','LOCAL'].includes(r.analysis.credit.grade));
 assert(r.finalPower>0);
 assert.equal(registryForReceipt(edit,r).gradingPolicy,current);
 assert.equal(registryForReceipt(edit,old).gradingPolicy,legacy);
 const mixed=verify(after.getState());
 assert.equal(mixed.gradingPolicy,legacy);
 assert.deepEqual(mixed.contentManifest,original.contentManifest);
 assert.deepEqual(mixed.stats.history.find(x=>x.attackId===old.attackId),edit.stats.history[0]);
 assert.equal(after.dispatch({type:'SUBMIT'}).ok,false);
 send(after,'FINISH_PRESENTATION',{attackId:r.attackId});
 verify(after.getState());
 console.log(id,difficulty,reference.analysis.credit.grade,r.analysis.credit.grade,r.finalPower);
}
// Both native 097 runs and campaigns opened in 096 may carry confirmed
// 097 attacks. Resume pending FX, then an edit of exactly the same words.
for(const {id} of STARTER_DECKS)for(const difficulty of [1,2])for(const native of [true,false]){
 const source=(native?start097:start)(id,{difficulty});
 send(source,'START_BATTLE');
 const s=source.getState();
 s.config.qaFixture=true;
 const before=new Prior({initialState:s,profile:source.getProfile()});
 assignSentence(before,'I have finished');
 const original=send(before,'SUBMIT').resolution;
 assert.equal(original.sentenceSnapshot.gradingPolicy,intermediate);
 assert.equal(original.analysis.credit.grade,'ZERO');
 assert.equal(original.finalPower,0);
 const pending=verify(before.getState());
 assert(validate097(pending,registry097(pending)));
 const after=new RunController({initialState:pending,profile:before.getProfile()});
 const finish={attackId:original.attackId};
 send(before,'FINISH_PRESENTATION',finish);
 send(after,'FINISH_PRESENTATION',finish);
 assert.deepEqual(after.getState(),before.getState());
 assert.equal(after.dispatch({type:'FINISH_PRESENTATION',...finish}).ok,false);
 assignSentence(before,'I have finished');
 const edit=verify(before.getState());
 const resumed=new RunController({profile:before.getProfile()});
 send(resumed,'RESUME_RUN',{state:edit});
 const r=send(resumed,'SUBMIT').resolution;
 assert.equal(r.sentenceSnapshot.gradingPolicy,current);
 assert.equal(r.analysis.credit.grade,'FULL');
 assert(r.finalPower>0&&r.actualHpLoss>0);
 assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.selectionId),original.sentenceSnapshot.orderedTokens.map(t=>t.selectionId));
 assert.equal(resumed.dispatch({type:'SUBMIT'}).ok,false);
 const mixed=verify(resumed.getState());
 assert.deepEqual(mixed.stats.history[1],edit.stats.history[0]);
 assert.deepEqual(mixed.contentManifest,s.contentManifest);
 const old=structuredClone(mixed);
 old.stats.history[0].sentenceSnapshot.gradingPolicy=legacy;
 assert.throws(()=>validateRunState(old,registryForVersion(old)));
 send(resumed,'FINISH_PRESENTATION',{attackId:r.attackId});
 verify(resumed.getState());
 console.log(id,difficulty,s.gradingPolicy,original.analysis.credit.grade,original.finalPower,r.analysis.credit.grade,r.finalPower);
}
// D1 can retain the first role for a later attack. Start the lock and
// first evidence in #85, finish it in the candidate in both input orders.
const {validateRelativeSealReceipt}=await import('../src/engine/dualRelativeSeal.js');
const {validateBossPolicy}=await import('../src/game/bossPolicyState.js');
const {playRoute}=await writer('tests/helpers/student091-route.js');
const {RunController:Original}=await writer('src/game/runController.js');
const {readFileSync}=await import('node:fs');
let checkpoint;
const route=readFileSync(resolve(process.argv[2],'tests/fixtures/journey096-1.txt'),'utf8');
const clear=playRoute('school-wednesday',route,{difficulty:1,onBattle(s,player){
 if(s.progress.battleNumber===37)checkpoint={initialState:s,profile:player.getProfile()};
}});
assert.equal(clear.settlements,50);
assert.equal(checkpoint.initialState.progress.battleNumber,37);
const subject='I see a dog that runs',object='I see the book you read';
let native097;
const {playRoute:play097}=await prior('tests/helpers/student091-route.js');
play097('school-wednesday',route,{difficulty:1,onBattle(s,player){
 if(s.progress.battleNumber===37)native097={initialState:s,profile:player.getProfile()};
}});
for(const mode of ['095','097','chain'])for(const [first,second] of [[subject,object],[object,subject]]){
 let c=mode==='097'?new Prior(structuredClone(native097)):new Original(structuredClone(checkpoint));
 function fire(player,text) {
  assignSentence(player,text);
  const r=send(player,'SUBMIT').resolution;
  send(player,'FINISH_PRESENTATION',{attackId:r.attackId});
  return r;
 }
 if(mode==='chain'){
  const neutral=fire(c,'I run');
  assert.equal(neutral.sentenceSnapshot.gradingPolicy,legacy);
  c=new Prior({initialState:verify(c.getState()),profile:c.getProfile()});
 }
 const r=fire(c,first);
 assert.equal(r.bossStateAfter.unlocked,false);
 assert.equal(r.sentenceSnapshot.gradingPolicy,mode==='095'?legacy:intermediate);
 const saved=verify(c.getState());
 assert(validateRelativeSealReceipt(saved));
 assert(validateBossPolicy(saved));
 const next=new RunController({profile:c.getProfile(),initialState:saved});
 const last=fire(next,second);
 assert.equal(last.sentenceSnapshot.gradingPolicy,current);
 assert.equal(last.bossStateAfter.unlocked,true);
 const mixed=verify(next.getState());
 assert.deepEqual(mixed.stats.history.find(row=>row.attackId===r.attackId),saved.stats.history[0]);
 assert(validateRelativeSealReceipt(mixed));
 assert(validateBossPolicy(mixed));
 const tamper=structuredClone(mixed);
 tamper.stats.history[0].sentenceSnapshot.gradingPolicy=legacy;
 assert.throws(()=>validateRelativeSealReceipt(tamper));
 console.log('37',first,r.sentenceSnapshot.gradingPolicy,second,last.sentenceSnapshot.gradingPolicy);
}
