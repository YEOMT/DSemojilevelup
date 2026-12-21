// Service prices, exposed choices and historical receipts, independently of a battle win.
import assert from 'node:assert/strict';
import {start} from './helpers/grammar0244.js';
import {checked,grantOperation,assignSentence} from './helpers/waterways-state.js';
import {createStream} from '../src/game/rng.js';
import {eligibleRunes,createRewardOffer} from '../src/game/rewards.js';
import {createShop} from '../src/game/shop.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
import {RunController} from '../src/game/runController.js';
import {canPolish} from '../src/data/cardCatalog.js';

function restore(s){
  const copy=JSON.parse(JSON.stringify(s));
  assert.ok(validateRunState(copy,registryForVersion(copy)));
  assert.deepEqual(copy,JSON.parse(JSON.stringify(s)));
  return copy;
}
for(const kind of ['search','exchange','retrieve']){
  const c=start(),targetCardInstanceId=grantOperation(c,kind,1),original=c.getState();
  original.progress={stageId:'stage.01',roundIndex:2,battleNumber:3};
  original.combat=null;c._beginBattle(original);
  original.combat.enemyState.hp=0;c._settleVictory(original);
  for(const source of ['reward','shop']){
    const s=structuredClone(original);
    let command;
    if(source==='reward'){
      for(let i=0;i<128;i++){
        s.rng.reward=createStream('op.polish.'+i,'reward');
        s.reward=null;
        const offer=createRewardOffer(s,c.getProfile());
        const pick=offer.choices.find(x=>x.serviceKind==='POLISH');
        if(!pick)continue;
        assert.ok(pick.targetCardIds.includes(targetCardInstanceId));
        command={type:'CHOOSE_REWARD',choiceId:pick.choiceId,offerId:offer.offerId,targetCardInstanceId};break;
      }
      assert.ok(command);
    }else{
      c._state=s;
      checked(c,{type:'SKIP_REWARD',offerId:s.reward.offerId});
      Object.assign(s,c.getState());assert.equal(s.status,'SHOP');
      s.economy.gold=30;
      command={type:'SHOP_SERVICE',serviceKind:'POLISH',shopId:s.shop.shopId,targetCardInstanceId};
    }
    c._state=restore(s);
    const before=c.getState(),gold=before.economy.gold;
    const max=c.getState();max.cardInstances[targetCardInstanceId].polishLevel=2;c._state=max;
    assert.equal(c.dispatch(command).ok,false);
    assert.deepEqual(c.getState(),max);
    c._state=before;
    checked(c,command);
    const after=c.getState(),card=after.cardInstances[targetCardInstanceId];
    assert.equal(card.polishLevel,2);assert.equal(canPolish(card,after),false);
    assert.equal(after.economy.gold,gold-(source==='reward'?0:8));
    assert.equal(c.dispatch(command).ok,false);assert.deepEqual(c.getState(),after);
    if(source==='shop')assert.deepEqual(after.rng,before.rng);
    restore(after);
    console.log(source,kind,'PASS');
  }
}

// Two physical copies with the same printed form and different editing histories.
{
 const c=start(),ids=assignSentence(c,'I like games like this.');
 const choose=formId=>checked(c,{type:'SET_FORM',cardId:ids[3],formId});
 choose('form.like.preposition');
 choose('form.like.third');
 checked(c,{type:'RETURN_CARD',cardId:ids[3]});
 checked(c,{type:'SWAP_CARDS',sentenceCardId:ids[1],handCardId:ids[3]});
 assert.equal(c.getState().combat.sentenceSlots[1].selection.formId,'form.like.third');
 checked(c,{type:'SWAP_CARDS',sentenceCardId:ids[3],handCardId:ids[1]});
 checked(c,{type:'ADD_CARD',cardId:ids[3],index:0});
 checked(c,{type:'REORDER_SENTENCE',cardId:ids[3],index:3});
 const edit=restore(c.getState());
 assert.equal(edit.combat.sentenceSlots[3].selection.formId,'form.like.third');
 const bad=new RunController({initialState:edit});
 assert.notEqual(checked(bad,{type:'SUBMIT',commandId:'wrong'}).resolution.status,'VALID');
 choose('form.like.auto');
 checked(c,{type:'SET_FORM',cardId:ids[1],formId:'form.like.present'});
 const good=new RunController({initialState:restore(c.getState())});
 const r=checked(good,{type:'SUBMIT',commandId:'correct'}).resolution;
 assert.equal(r.status,'VALID');
 assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId),ids);
 assert.deepEqual(r.sentenceSnapshot.orderedTokens.filter(t=>t.cardDefId==='card.like').map(t=>t.selectionId),
   ['form.like.present','form.like.auto']);
 checked(good,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 restore(good.getState());console.log('Two copies, return, reorder, restore, inflection, auto PASS');
}

for(const [levels,expected] of [[[1,2],2],[[2,2,2,1],2],[[0,0],0]]){
 const c=start();
 const ids=levels.map((n,i)=>grantOperation(c,i===1?'exchange':'search',n));
 grantOperation(c,'retrieve',2);
 const fresh=()=>{
   const s=c.getState();s.combat=null;c._beginBattle(s);return s;
 };
 const s=fresh(),b=s.combat,t=b.openingTrace.operations??[];
 assert.deepEqual(b.handIds,fresh().combat.handIds);
 assert.deepEqual(b.handIds,restore(s).combat.handIds);
 assert.equal(b.handIds.length,6);assert.equal(t.length,expected);
 assert.ok(t.every(o=>o.guaranteed&&b.handIds.includes(o.id)));
 assert.ok(b.openingTrace.witnessSlots.every(x=>b.handIds.includes(x.cardInstanceId)));
 if(expected)assert.ok(t.some(o=>o.id===ids[1]));
 if(levels.length>2)assert.ok([ids[0],ids[2]].includes(t[0].id));
 console.log('Opening',levels,expected,'PASS');
}

{
 const c=start(),s=c.getState();
 for(const stage of ['stage.02','stage.04','stage.06','stage.08','stage.10','stage.final']){
   s.progress.stageId=stage;
   const ids=eligibleRunes(s,{source:'SHOP'}).map(x=>x.id);
   assert.ok(ids.includes('rune.malachite'));
   assert.equal(ids.includes('rune.taaffeite'),stage!=='stage.02');
 }
 s.progress.stageId='stage.02';s.progress.roundIndex=0;s.progress.battleNumber=4;
 s.combat=null;s.milestoneIds=['STAGE1_CLEAR'];s.status='STAGE_INTRO';
 assert.ok(!eligibleRunes(s).some(r=>r.id==='rune.taaffeite'));
 s.progress.roundIndex=3;s.progress.battleNumber=7;
 assert.ok(eligibleRunes(s).some(r=>r.id==='rune.taaffeite'));
 const id='qa.taaffeite';s.runes.orderedInstanceIds.push(id);
 s.runes.instances[id]={instanceId:id,runeId:'rune.taaffeite',level:3};
 assert.ok(!eligibleRunes(s).some(r=>r.id==='rune.taaffeite'));
 console.log('Late shops, rare drops and level cap PASS');
}

// Optional archived checkout input. No old saves are rewritten.
if(process.argv[2]){
  const path=process.argv[2],load=f=>import(new URL('../'+path+'/'+f+'.js',import.meta.url));
  const old=await load('tests/helpers/grammar0244');
  const {grantOperation}=await load('tests/helpers/waterways-state');
  const {createShop:oldShop}=await load('src/game/shop');
  const {createStream:stream}=await load('src/game/rng');
  const c=old.start();grantOperation(c,'search',1);
  const {saved}=old.submit('I like games.',c);restore(saved);
  let restoredShop=false;
  for(let i=0;i<512;i++){
    const s=old.start().getState();
    s.combat=null;s.status='STAGE_INTRO';s.milestoneIds=['STAGE1_CLEAR'];
    s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4};
    s.rng.shop=stream('beta.restore.'+i,'shop');
    const shop=oldShop(s);
    if(!shop.inventory.some(v=>v.cardDefId==='card.operation.supply'))continue;
    s.status='SHOP';
    const copy=restore(s);
    assert.deepEqual(createShop(copy),shop);
    assert.equal(shop.inventory.find(v=>v.cardDefId==='card.operation.supply').price,10);
    restoredShop=true;
    console.log('Archived receipt, search +1, supply 10, shop',i,'PASS');break;
  }
  assert.ok(restoredShop);
}
