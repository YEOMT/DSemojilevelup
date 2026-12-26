import test from 'node:test';
import assert from 'node:assert/strict';
import {newProfile} from '../src/services/localStore.js';
import {RunController} from '../src/game/runController.js';
import {SHOP_FLOW_POLICY,SHOP_BEFORE_ENTRY_POLICY} from '../src/game/shopFlow.js';
import {CORRIDOR_PACK} from '../src/data/corridorPolicy.js';
import {firstPreparationContext} from '../src/ui/firstPreparation.js';
import {resolvePresentationRegion} from '../src/services/presentationRegion.js';
import {bossReward,checked,chooseEntry} from './helpers/shop-flow-state.js';
import {useLegacyBossRules} from './helpers/pre-beta.js';

// Assigned boss endpoints only. Clone a single saved victory for equivalent seed and physical IDs.
function reload(c,state=c.getState()){
  const copy=new RunController({profile:c.getProfile()});
  checked(copy,{type:'RESUME_RUN',state:JSON.parse(JSON.stringify(state))});
  assert.deepEqual(copy.getState(),state);
  return copy;
}
function reject(c,command){
  const before=c.getState();
  assert.equal(c.dispatch(command).ok,false);
  assert.deepEqual(c.getState(),before);
}
const leave=shop=>({type:'LEAVE_SHOP',shopId:shop.shopId});
const enter={type:'ENTER_STAGE'};
const fresh=new RunController();
checked(fresh,{type:'NEW_RUN',config:{seed:'shop.flow.current'}});
const current=fresh.getState().config.shopFlowPolicy;

for(const [stage,battle] of [[1,4],[3,13],[5,23],[7,33],[9,43],[10,48]]){
 test(`v0.24 shop after boss ${stage}: frozen stock, buy/remove/skip, resume and enter #${battle} once`,()=>{
  assert.equal(current,SHOP_BEFORE_ENTRY_POLICY);
  const c=bossReward(stage,RunController,{legacy:true}),s=c.getState(),reward={type:'SKIP_REWARD',offerId:s.reward.offerId};
  let old=reload(c,{...s,config:{...s.config,shopFlowPolicy:SHOP_FLOW_POLICY}});
  checked(old,reward);
  if(stage===3||stage===7){
    assert.equal(old.getState().status,'STAGE_INTRO');
    old=reload(old);chooseEntry(old,'WHO');
  }
  old=reload(old);
  const expected=old.getState();
  assert.equal(expected.status,'SHOP');
  checked(old,leave(expected.shop));old=reload(old);checked(old,enter);

  const now=reload(c,{...s,config:{...s.config,shopFlowPolicy:current}});
  checked(now,reward);
  const open=now.getState(),{shop}=open,dest=shop.stageId;
  assert.equal(open.status,'SHOP');
  assert.equal(resolvePresentationRegion(open),s.progress.stageId);
  assert.equal(open.entryGrants[dest],undefined);
  for(const key of ['shop','shopHistory','economy','rng'])assert.deepEqual(open[key],expected[key],key);
  assert.deepEqual(open.activeCardIds,s.activeCardIds);
  if(stage===9)assert.equal(open.eligibility.runOwnUnlocks.includes(CORRIDOR_PACK),false);
  reject(now,reward);reject(now,enter);
  const forged=structuredClone(open);forged.entryGrants[dest]=expected.entryGrants[dest];
  reject(now,{type:'RESUME_RUN',state:forged});
  for(const mode of ['skip','buy','remove']){
    let run=reload(now);
    const item=shop.inventory.find(i=>i.kind==='CARD');
    let price=0;
    if(mode!=='skip'){
      const buying=mode==='buy',id=stage===7?open.activeCardIds.find(k=>open.cardInstances[k].cardDefId==='card.that'):open.activeCardIds[0];
      const cmd=buying?{type:'SHOP_BUY',itemId:item.itemId,shopId:shop.shopId}:
        {type:'SHOP_SERVICE',serviceKind:'REMOVE',targetCardInstanceId:id,confirmRemoval:true,shopId:shop.shopId};
      checked(run,cmd);reject(run,cmd);price=buying?item.price:shop.services.REMOVE.price;
      run=reload(run);
    }
    const stock=run.getState();
    checked(run,leave(shop));reject(run,leave(shop));
    run=reload(run);
    const intro=run.getState();
    assert.equal(intro.status,'STAGE_INTRO');assert.equal(resolvePresentationRegion(intro),dest);
    assert.deepEqual(intro.shop,{...stock.shop,closed:true});
    assert.equal(intro.entryGrants[dest],undefined);
    assert.deepEqual(intro.rng,open.rng);
    const boughtAnd=stage===3&&mode==='buy';
    if(boughtAnd){assert.equal(item.cardDefId,'card.and');assert.equal(intro.entryChoice,undefined);}
    if((stage===3&&!boughtAnd)||stage===7){
      assert.equal(firstPreparationContext(intro),null);reject(run,enter);
      const none={type:'CHOOSE_STAGE8_WORD',offerId:intro.waterwaysEntryChoice?.offerId,choice:'NONE',expectedRevision:intro.revision,commandId:'qa.none'};
      if(stage===7&&mode==='remove'){
        assert.equal(intro.waterwaysEntryChoice.needsNoneConfirmation,true);reject(run,none);
        checked(run,{...none,confirmNone:true});
      }else chooseEntry(run,stage===7&&mode==='buy'?'WHICH':'WHO');
      const after=run.getState();
      assert.equal(after.status,'STAGE_INTRO');assert.deepEqual(after.shop,intro.shop);
      assert.deepEqual(after.rng,intro.rng);
      reject(run,stage===7?none:{type:'CHOOSE_STAGE4_CONNECTOR',commandId:'qa.entry.'+intro.revision});
      run=reload(run);
    }
    assert.equal(firstPreparationContext(run.getState()).command,'ENTER_STAGE');
    checked(run,enter);reject(run,enter);
    const first=reload(run).getState(),grant=first.entryGrants[dest];
    assert.equal(first.status,'BATTLE');assert.equal(first.progress.battleNumber,battle);
    assert.equal(first.economy.gold,open.economy.gold-price);
    assert.deepEqual(first.shop,intro.shop);assert.deepEqual(first.rng.shop,open.rng.shop);
    assert.deepEqual(first.activeCardIds,[...stock.activeCardIds,...grant.cardInstanceIds]);
    if(boughtAnd)assert.ok(!grant.cardDefIds.includes('card.and'));
    if(stage===7)assert.deepEqual(grant.cardDefIds,mode==='remove'?[]:[mode==='buy'?'card.which':'card.who']);
    if(stage===9)assert.ok(first.eligibility.runOwnUnlocks.includes(CORRIDOR_PACK));
    if(mode==='skip')for(const key of ['progress','entryGrants','activeCardIds','cardInstances','economy','eligibility','rng','shop'])assert.deepEqual(first[key],old.getState()[key],key);
  }
 });
}

test('v0.24 assigned victories traverse #1–50 once, six shops and no phase shops',()=>{
  const profile={...newProfile('Progression QA'),guidedTutorialCompletedVersion:'0.2.1'};
  const c=new RunController({profile});
  checked(c,{type:'NEW_RUN',config:{seed:'region.transitions',qaFixture:true}});
  // This historical transition fixture assigns five crystals and a one-sentence
  // seal directly. Keep those exact policy snapshots for the six-shop route.
  const initial=useLegacyBossRules(c.getState());
  initial.gradingPolicy=initial.contentManifest.gradingPolicy='grading.094.v1';
  c._state=initial;
  checked(c,{type:'START_BATTLE'});
  const shops=[];
  for(let n=1;n<=50;n++){
    const s=c.getState();
    assert.equal(s.status,'BATTLE');
    assert.equal(s.progress.battleNumber,n);
    assert.equal(s.combat.enemyState.battleNumber,n);
    // Only the transition is under test. This does not simulate an attack or certify a clear.
    const mechanic=s.combat.enemyState.bossMechanic;
    if(n===27)Object.assign(mechanic,{crystalsRemaining:0,brokenCount:5});
    if(n===37)Object.assign(mechanic,{unlocked:true,appliedAttackIds:['qa.assigned'],unlockedByAttackId:'qa.assigned',unlockWitness:{sentenceId:'qa',subjectRelativeId:'s',objectRelativeId:'o',subjectEvidenceDigest:'s',objectEvidenceDigest:'o'}});
    s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;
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
});
