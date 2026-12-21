/** Assigned victories for transitions and resource rules, not a win-rate sample. */
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {checked,chooseEntry} from './helpers/shop-flow-state.js';
import {canPolish} from '../src/data/cardCatalog.js';
import {exchangeCosts} from '../src/game/operationResolution.js';
import {isTurnSealed} from '../src/game/turnHandSeal.js';
function reject(c,command){
  const before=c.getState();
  assert.equal(c.dispatch(command).ok,false);
  assert.deepEqual(c.getState(),before);
}
const leave=shop=>({type:'LEAVE_SHOP',shopId:shop.shopId});
const enter={type:'ENTER_STAGE'};
function replay(){

  const profile={...newProfile('Progression QA'),guidedTutorialCompletedVersion:'0.2.1'};
  const c=new RunController({profile});
  checked(c,{type:'NEW_RUN',config:{seed:'region.transitions',qaFixture:true}});
  const initial=c.getState();
  for(const name of ['taaffeite','malachite','handSize']){
    const instanceId='equipped.'+name;
    initial.runes.orderedInstanceIds.push(instanceId);
    initial.runes.instances[instanceId]={instanceId,runeId:'rune.'+name,level:3};
  }
  for(const [i,name] of ['search','exchange','search'].entries()){
    const instanceId='starter.'+i;
    initial.activeCardIds.push(instanceId);
    initial.cardInstances[instanceId]={instanceId,cardDefId:'card.operation.'+name,polishLevel:i===2?1:2,specialEffectId:null};
  }
  c._state=initial;
  checked(c,{type:'START_BATTLE'});
  const shops=[];
  for(let n=1;n<=50;n++){
    let s=c.getState();
    const gold=s.economy.gold,b=s.combat,trace=b.openingTrace;
    const slots=[...b.handIds,...b.drawIds];
    assert.deepEqual(slots.sort(),[...s.activeCardIds,...b.temporaryCardIds??[]].sort());
    assert.equal(b.rulesSnapshot.turnLimit,8);assert.equal(b.rulesSnapshot.turnDraw,6);
    assert.deepEqual(trace.operations.map(o=>o.id),['starter.0','starter.1']);
    assert.ok(trace.witnessSlots.every(t=>b.handIds.includes(t.cardInstanceId)));
    const costs=exchangeCosts(s,'starter.1');
    assert.ok(costs.every(id=>!s.cardInstances[id].temporary&&!isTurnSealed(s,id)));
    if(n===27){
     const temporary=b.handIds.find(id=>s.cardInstances[id].temporary&&s.cardInstances[id].cardDefId==='card.operation.search');
     assert.ok(temporary);
     assert.equal(canPolish(s.cardInstances[temporary],s),false);
     // Fork only this turn. Both sources must be usable independently and the
     // temporary search must never be recycled into the permanent deck.
     const fork=new RunController({initialState:s,profile:c.getProfile()});
     for(const sourceCardId of [temporary,'starter.0']){
       const opened=checked(fork,{type:'OPEN_OPERATION',sourceCardId});
       const use=checked(fork,{type:'USE_OPERATION',sourceCardId,...opened.operationRequest,commandId:'use.'+sourceCardId,
         targetCardIds:[opened.candidates[0].cardInstanceId]});
       checked(fork,{type:'FINISH_OPERATION',effectId:use.operationEffect.effectId});
     }
     const after=fork.getState();
     assert.ok(after.combat.exhaustedIds.includes(temporary));
     assert.ok(after.combat.discardIds.includes('starter.0'));
     assert.equal(after.combat.enemyState.bossMechanic.crystalsRemaining,5);
     after.combat.enemyState.hp=0;Object.assign(after.combat.enemyState.bossMechanic,{crystalsRemaining:0,brokenCount:5});
     fork._settleVictory(after);
     assert.equal(after.cardInstances[temporary],undefined);assert.ok(after.cardInstances['starter.0']);
     for(const i of [0,6,12])assert.ok(b.drawIds.slice(i,i+6).some(id=>s.cardInstances[id].temporary));
    }
    assert.ok(trace.operations.every(o=>o.guaranteed),String(n));
    assert.ok(b.handIds.includes('starter.0')&&b.handIds.includes('starter.1'));
    if([3,7,22,42,47,48,49,50].includes(n)){
      const count=n===3||n===7?4:7;
      for(let t=0;t<count;t++)checked(c,{type:'PREPARE'});
      s=c.getState();
      assert.equal(s.combat.turnsRemaining,8-count);
      assert.equal(s.combat.turnIndex,count+1);
      assert.equal(s.economy.gold,gold);

    }

    assert.equal(s.status,'BATTLE');
    assert.equal(s.progress.battleNumber,n);
    assert.equal(s.combat.enemyState.battleNumber,n);
    // Only the transition is under test. This does not simulate an attack or certify a clear.
    const mechanic=s.combat.enemyState.bossMechanic;
    if(n===27)Object.assign(mechanic,{crystalsRemaining:0,brokenCount:5});
    if(n===37)Object.assign(mechanic,{unlocked:true,appliedAttackIds:['qa.assigned'],unlockedByAttackId:'qa.assigned',unlockWitness:{sentenceId:'qa',subjectRelativeId:'s',objectRelativeId:'o',subjectEvidenceDigest:'s',objectEvidenceDigest:'o'}});
    s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;
    const summary=s.combat.victorySummary;
    assert.equal(summary.taaffeiteVictoryGold,1);
    assert.equal(s.economy.gold-gold,summary.totalGold);
    if(n===3||n===7)assert.equal(summary.totalGold,9);
    if(n>=48){
      assert.equal(summary.turnBonusGold,0);
      const goldBeforeRepeat=s.economy.gold;
      c._settleVictory(s);assert.equal(s.economy.gold,goldBeforeRepeat);
    }
    console.log(n,summary.totalGold,trace.operations.map(o=>o.guaranteed).join('/'));
    if(n<=47)checked(c,{type:'SKIP_REWARD',offerId:s.reward.offerId});
    else assert.equal(s.reward,null);
    assert.equal(c.getState().settlementIds.length,n);
    if(n===50)break;
    if(c.getState().status==='BETWEEN_BATTLES'){
      checked(c,{type:'NEXT_BATTLE'});continue;
    }
    if(c.getState().status==='SHOP'){
      shops.push(n);checked(c,leave(c.getState().shop));
    }else checked(c,{type:'NEXT_STAGE'});
    chooseEntry(c,'WHO');checked(c,enter);
  }
  assert.deepEqual(shops,[3,12,22,32,42,47]);
  const end=c.getState();
  assert.equal(end.status,'CONTENT_COMPLETE');assert.equal(end.clearKind,'FINAL_CLEAR');
  assert.equal(end.progress.contentBoundary,'FINAL50_CLEAR');
  assert.deepEqual(end.finale.phaseClearReceipts.map(r=>r.battleNumber),[48,49,50]);
  assert.equal(end.shopHistory.length,5);assert.ok(end.shop.closed);
  reject(c,{type:'NEXT_STAGE'});reject(c,{type:'NEXT_BATTLE'});
}
replay();
