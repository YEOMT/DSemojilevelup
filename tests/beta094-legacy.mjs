// Original #82 writer. Assigned stage boundary; no new card instances
// inserted. Use the old controller itself to lose the keys at zero damage.
import assert from 'node:assert/strict';
import {RunController as Writer} from '../.local-validation/beta092/base82/src/game/runController.js';
import {RunController} from '../src/game/runController.js';
import {registryForVersion} from '../src/data/language/index.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {recovery,callableSupport} from '../src/game/bossSupport.js';
import {buildBossPaths} from '../src/game/bossPaths.js';
import {checked,assignPiles} from './helpers/waterways-state.js';

import {playRoute} from '../.local-validation/beta092/base82/tests/helpers/student091-route.js';
import {RunController as Origin} from '../.local-validation/beta092/base80/src/game/runController.js';
import {readFileSync,writeFileSync} from 'node:fs';
const folder='.local-validation/beta094/';
const numbers=[12,27,37,47];
if(!process.argv.includes('--cached')){
 const seen=new Set();
 playRoute('school-wednesday',readFileSync('tests/fixtures/classroom091-route.txt','utf8'),{origin:Origin,observe(s){
  const n=s.progress.battleNumber;
  if(!numbers.includes(n)||seen.has(n))return;
  seen.add(n);writeFileSync(folder+'old'+n+'.json',JSON.stringify(s));
 }});
}
const profile=newProfile('R2');
for(const n of numbers){
 const s=JSON.parse(readFileSync(folder+'old'+n+'.json'));
 const drop=({12:['will'],37:['who','which','that'],47:['if','will','can']})[n]??[];
 for(const id of s.activeCardIds)if(drop.includes(s.cardInstances[id].cardDefId.slice(5)))delete s.cardInstances[id];
 s.activeCardIds=s.activeCardIds.filter(id=>s.cardInstances[id]);
 for(const key of ['handIds','drawIds','discardIds'])s.combat[key]=s.combat[key].filter(id=>s.cardInstances[id]);
 s.combat.sentenceSlots=s.combat.sentenceSlots.filter(slot=>s.cardInstances[slot.cardInstanceId]);
 // Change the inventory before any operation is recorded. A post-operation
 // edit would (correctly) fail validation against the original receipts.
 if(n===47){
  s.combat=null;s.openingFrames.pop();
  new Writer({profile})._beginBattle(s);
 }
 const writer=new Writer({profile,initialState:s});
 assignPiles(writer,{hand:s.combat.handIds});
 if(n===27){
  const ids=s.combat.temporaryCardIds.filter(id=>['card.as','card.than','card.too'].includes(s.cardInstances[id].cardDefId));
  assert.equal(ids.length,4);
  assignPiles(writer,{hand:ids});
  for(const id of ids)checked(writer,{type:'ADD_CARD',cardId:id});
  const r=checked(writer,{type:'SUBMIT'}).resolution;
  assert.equal(r.finalPower,0);
  checked(writer,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  assert.equal(writer.getState().combat.shatteredTemporaryIds.length,4);
 }
 if(n===47||n===12)while(writer.getState().combat.turnsRemaining>1)checked(writer,{type:'PREPARE',confirmed:true});
 const old=writer.getState(),before=JSON.stringify(old);
 const controller=new RunController({profile});
 checked(controller,{type:'RESUME_RUN',state:old});
 assert.equal(JSON.stringify(old),before);
 const next=controller.getState();
 assert.deepEqual(next.stats,old.stats);
 assert.deepEqual(next.combat.enemyState,old.combat.enemyState);
 assert.deepEqual(next.rng,old.rng);
 assert.deepEqual(next.runes,old.runes);
 assert.deepEqual(next.activeCardIds,old.activeCardIds);
 assert.deepEqual(next.economy,old.economy);
 assert.equal(next.combat.aidReceipts.length,n===47?2:1);
 assert(validateRunState(next,registryForVersion(next)));
 const restored=new RunController({profile,initialState:JSON.parse(JSON.stringify(next))});
 assert.deepEqual(restored.getState(),next);
 console.log(n,next.combat.aidReceipts.map(r=>r.key),recovery(next)?.possible);
 if(n===12)assert.equal(recovery(next).possible,false);
 if(n!==47)continue;
 const path=buildBossPaths(next).paths[0];
 assert.equal(path.goal,'BOTH');
 assert(recovery(next).possible);
 for(const [index,{cardInstanceId:cardId,selection}] of path.slots.entries()){
  const c=restored.getState().combat;
  const type=c.handIds.includes(cardId)?'ADD_CARD':'CALL_SUPPORT';
  checked(restored,{type,cardId});
  checked(restored,{type:'SET_FORM',cardId,formId:selection.formId});
  if(path.punctuation[0].gapIndex===index+1)checked(restored,{type:'SET_COMMA',afterCardInstanceId:cardId});
 }
 const result=checked(restored,{type:'SUBMIT'}).resolution;
 assert.equal(result.clauseThreadResult.unlockedThreads.length,2);
 assert.equal(result.analysis.credit.policy,'grading.095.v1');
 assert(!restored.dispatch({type:'SUBMIT'}).ok);
 checked(restored,{type:'FINISH_PRESENTATION',attackId:result.attackId});
 const end=restored.getState();
 assert.equal(end.status,'DEFEAT'); // Real damage was insufficient. Do not auto-kill.
 assert.equal(callableSupport(end.combat).length,0);
 assert.equal(new RunController({profile,initialState:end}).getState().status,'DEFEAT');
}
