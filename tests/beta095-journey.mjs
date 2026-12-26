// Fresh beginner campaigns, normal commands only. Each line ends in a victory.
// Numbers after "=" are checked receipts. Words after "+" stay in the editor.
// x exchanges, p prepares, @ uses an operation, and :present locks a homograph.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registry} from '../src/data/language/index.js';
import {canSelectDifficulty} from '../src/game/difficulty.js';
import {canSaveRun,newProfile,validateRunState} from '../src/services/localStore.js';
import {as098} from './helpers/pre-beta.js';
import {Legacy095} from './helpers/legacy095.js';
import {playRoute} from './helpers/student091-route.js';

const latest=process.argv.includes('--098');
const prior=process.argv.includes('--097');
const current=latest||prior||process.argv.includes('--096');
// --096 opens the former campaign before dealing. Submissions subsequently
// use the current grammar, as they do when an old save is resumed.
import {RunController} from '../src/game/runController.js';
class Legacy096 extends RunController{
 dispatch(command){
  const result=super.dispatch(command);
  if(command.type==='NEW_RUN'&&result.ok){
   const s=as098(this.getState());
   s.gradingPolicy=s.contentManifest.gradingPolicy=latest?'grading.098.v1':prior?'grading.097.v1':'grading.095.v1';
   this._commit(s);
  }
  return result;
 }
}
const seed='school-wednesday';
let profile=newProfile('Local');
assert.equal(canSelectDifficulty(profile,2),false);
for(const difficulty of [1,2]){
 const route=readFileSync(new URL('./fixtures/journey'+(current?'096':'095')+'-'+difficulty+'.txt',import.meta.url),'utf8');
 assert.equal(route.trim().split(/\r?\n/).length,50);
 const phases=[],released=[],visited=[],heals=[],battles=[];
 const result=playRoute(seed,route,{origin:current?Legacy096:Legacy095,difficulty,profile,
  onBattle(s,player){
   const n=s.progress.battleNumber;
   battles.push(n);
   assert.equal(s.config.difficulty,difficulty);
   assert.equal(s.gradingPolicy,latest?'grading.098.v1':prior?'grading.097.v1':'grading.095.v1');
   assert.equal(s.config.qaFixture,undefined);
   assert.equal(s.config.bossPolicy,current?'boss.096.v1':'boss.095.v1');
   assert.equal(s.config.starterDeckId,current?'traveler':undefined);
   if(current && n===1){
    assert.equal(s.activeCardIds.length,28);
    assert.equal(s.economy.gold,0);
    assert.equal(s.runes.orderedInstanceIds.length,0);
   }
   if(n<48)return;
   // T13 reload each phase without changing a single hand, task or RNG cursor.
   assert.ok(canSaveRun(s));
   const saved=JSON.parse(JSON.stringify(s));
   const resumed=player.dispatch({type:'RESUME_RUN',state:saved});
   assert.ok(resumed.ok,resumed.message);
   assert.deepEqual(player.getState(),saved);
   assert.equal(canSelectDifficulty(player.getProfile(),2),difficulty===2);
   phases.push(n);
  },
  observe(s,r){
   const n=s.progress.battleNumber;
   assert.equal(r.sentenceSnapshot.gradingPolicy,'grading.098.v1');
   assert.equal(r.analysis.credit.grade,'FULL','battle '+n);
   assert.deepEqual(r.analysis.issues,[],'battle '+n);
   if(n===47)assert.deepEqual(r.clauseThreadResult.unlockedThreads,['PARTICIPIAL','COUNTERFACTUAL']);
   if(n===48){
    assert.ok(r.surfaceResult.layerBroken);
    if(r.surfaceResult.layersAfter===0)
     heals.push(s.combat.enemyState.bossMechanic.turnEndReceipts.at(-1).actualHeal);
   }
   if(n===49){
    assert.ok(r.deepRelease.unsealedNow);
    released.push(r.deepRelease.releasedRuneInstanceId);
   }
   if(n>=47)visited.push([n,r.finalPower,r.actualHpLoss]);
  },
  onFinish(s,player){
   assert.equal(s.progress.contentBoundary,'FINAL50_CLEAR');
   assert.deepEqual(s.finale.phaseClearReceipts.map(r=>r.battleNumber),[48,49,50]);
   assert.equal(s.settlementIds.length,50);
   assert.equal(s.shopHistory.length,5);
   assert.ok(s.shop.closed);
   validateRunState(s,registry);
   profile=player.getProfile();
   assert.equal(profile.storyClearCount,difficulty);
   if(current)for(const id of ['traveler','herald','editor','storyteller'])
     assert.ok(profile.unlockedStarterDeckIds.includes(id),id);
   assert.equal(new Set(profile.finalClearIds).size,difficulty);
   assert.ok(canSelectDifficulty(profile,2));
   assert.ok(canSelectDifficulty(profile,1));
   for(const command of [{type:'FINISH_PRESENTATION',attackId:s.stats.lastAttack.attackId},
    {type:'NEXT_BATTLE'},{type:'NEXT_STAGE'}])assert.equal(player.dispatch(command).ok,false);
   assert.deepEqual(player.getState(),s);
   assert.deepEqual(player.getProfile(),profile);
  }
 });
 const order=Array.from({length:50},(_,i)=>1+i);
 assert.deepEqual(battles,order);
 assert.deepEqual(result.attacks.filter(a=>a.killed).map(a=>a.n),order);
 assert.deepEqual(phases,[48,49,50]);
 assert.deepEqual(heals,[400]);
 assert.equal(new Set(released).size,2);
 assert.equal(result.status,'CONTENT_COMPLETE');
 assert.equal(result.settlements,50);
 assert.equal(result.commands.NEW_RUN,1);
 assert.equal(result.commands.LEAVE_SHOP,6);
 assert.equal(result.commands.SUBMIT,result.commands.FINISH_PRESENTATION);
 assert.equal(result.commands.USE_OPERATION,result.commands.FINISH_OPERATION);
 console.log({unlocked:profile.unlockedStarterDeckIds,difficulty,seed,settlements:result.settlements,commands:result.commands,
  resumed:phases,heals,released:released.length,finalAttacks:visited});
}
