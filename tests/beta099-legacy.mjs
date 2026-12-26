// node tests/beta099-legacy.mjs <0.9.7 checkout> <0.9.8 checkout>
// Each archive needs src/, shared/, package.json and tests/helpers/starter096.js.
// Historical controllers produce the actual offer/stock/attack and price records.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {RunController} from '../src/game/runController.js';
import {canSaveRun} from '../src/services/localStore.js';
import {rulesetForRun} from '../src/services/clearLeaderboard.js';
import {start as startCurrent,send} from './helpers/starter096.js';

const copy=obj=>JSON.parse(JSON.stringify(obj));
function restored(old){
 const c=new RunController({profile:old.getProfile()}),state=old.getState();
 assert.equal(state.balancePolicy,undefined);
 assert.equal(state.contentManifest.runeIds.length,24);
 send(c,'RESUME_RUN',{state:copy(state)});
 assert.deepEqual(c.getState(),state);
 return c;
}
for(const [i,beta] of ['097','098'].entries()){
 const path=process.argv[i+2];
 assert.ok(path,'Missing '+beta+' source directory');
 const archive=file=>import(pathToFileURL(resolve(path,file)).href);
 const {start}=await archive('tests/helpers/starter096.js');
 const history=await archive('src/services/clearLeaderboard.js');
 const old=start('traveler',{seed:'legacy099'});
 send(old,'START_BATTLE');
 assert.equal(old.getState().gradingPolicy,'grading.'+beta+'.v1');
 const slots=old.getState().combat.openingTrace.witnessSlots;

 // The original snapshot is at EDIT, then a pending presentation cannot
 // overwrite that save. Resume that command stream with the patched app.
 const [first,...rest]=slots;
 send(old,'ADD_CARD',{cardId:first.cardInstanceId});
 send(old,'SET_FORM',{cardId:first.cardInstanceId,formId:first.selection.formId});
 const fresh=restored(old);
 const play=c=>{
  for(const t of rest){
   send(c,'ADD_CARD',{cardId:t.cardInstanceId});
   send(c,'SET_FORM',{cardId:t.cardInstanceId,formId:t.selection.formId});
  }
  const {resolution:r}=send(c,'SUBMIT');
  assert.equal(canSaveRun(c.getState()),false);
  assert.equal(c.restoreRun(copy(c.getState())).ok,false);
  send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
  return r;
 };
 const a=play(old),b=play(fresh);
 assert.deepEqual(b.scoreTimeline,a.scoreTimeline);
 assert.equal(b.finalPower,a.finalPower);
 assert.equal(b.actualHpLoss,a.actualHpLoss);
 assert.equal(history.rulesetForRun(old.getState()),rulesetForRun(fresh.getState()));
 assert.ok(a.killed);
 restored(old);
 send(old,'SKIP_REWARD',{offerId:old.getState().reward.offerId});

 // Isolate the third victory. Its reward and all following commands use
 // the historical generation streams and prices, with no injected items.
 const assigned=old.getState();
 assigned.progress={...assigned.progress,battleNumber:3,roundIndex:2};
 assigned.combat=null;
 old._beginBattle(assigned);
 assigned.combat.enemyState.hp=0;
 old._settleVictory(assigned);
 old._state=assigned;
 const o=old.getState().reward;
 const common=o.choices.find(x=>x.rarity==='COMMON');
 assert.ok(common,JSON.stringify(o.choices));
 const upgradedApp=restored(old);
 const claim={offerId:o.offerId,choiceId:common.choiceId};
 for(const c of [old,upgradedApp])send(c,'CHOOSE_REWARD',claim);
 assert.deepEqual(upgradedApp.getState(),old.getState());
 const s=old.getState();
 assert.ok(Object.values(s.runes.instances).some(x=>x.runeId===common.runeId));
 assert.equal(s.shop.services.RUNE_UPGRADE,undefined);
 const polish={serviceKind:'POLISH',shopId:s.shop.shopId,targetCardInstanceId:s.activeCardIds[0]};
 for(const c of [old,upgradedApp])send(c,'SHOP_SERVICE',polish);
 const bought=old.getState();
 assert.ok(bought.shop.services.POLISH.used);
 assert.deepEqual(upgradedApp.getState(),bought);
 const resume=restored(old);
 assert.equal(resume.dispatch({type:'SHOP_SERVICE',...polish}).ok,false);
 assert.equal(resume.dispatch({type:'SHOP_SERVICE',shopId:s.shop.shopId,serviceKind:'RUNE_UPGRADE'}).ok,false);
 assert.deepEqual(resume.getState(),bought);
 assert.deepEqual(resume.getState().stats.history,s.stats.history);
 const forged=copy(bought);
 forged.contentManifest.runeIds.push('rune.roseQuartz','rune.moonstone','rune.pinkDiamond');
 assert.equal(resume.restoreRun(forged).ok,false);
 const current=startCurrent('traveler');
 send(current,'START_BATTLE');
 const broken=copy(current.getState());
 assert.equal(broken.contentManifest.runeIds.length,27);
 assert.ok(current.restoreRun(copy(broken)).ok);
 broken.contentManifest.runeIds=bought.contentManifest.runeIds;
 assert.equal(resume.restoreRun(broken).ok,false);
 console.log(beta,'PASS',a.finalPower,common.runeId,bought.shop.inventory.map(i=>i.price),rulesetForRun(bought));
}
