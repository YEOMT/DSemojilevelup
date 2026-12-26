import {RunController} from '../../src/game/runController.js';
import {newProfile} from '../../src/services/localStore.js';
import {GUIDED_VERSION} from '../../src/game/guidedTutorial.js';

// Assigned inventory, gold and a cleared #3 for transaction/UI checks.
// Offer generation, reward choice, shop opening and purchases use the game.
export function shop099({seed='balance099',runes={roseQuartz:1,moonstone:2,pinkDiamond:1},gold=90,reward=false}={}){
 const c=new RunController({profile:{...newProfile('상점 검증'),guidedTutorialCompletedVersion:GUIDED_VERSION}});
 const result=c.dispatch({type:'NEW_RUN',config:{seed,qaFixture:true}});
 if(!result.ok)throw Error(result.message);
 const s=c.getState();
 for(const [key,level] of Object.entries(runes)){
  const instanceId='assigned.'+key;
  s.runes.orderedInstanceIds.push(instanceId);
  s.runes.instances[instanceId]={instanceId,runeId:'rune.'+key,level};
 }
 s.progress={...s.progress,battleNumber:3,roundIndex:2};
 c._beginBattle(s);
 s.combat.enemyState.hp=0;
 c._settleVictory(s);
 c._state=s;
 if(!reward){
  const skip=c.dispatch({type:'SKIP_REWARD',offerId:s.reward.offerId});
  if(!skip.ok)throw Error(skip.message);
  c._state.economy.gold=gold;
 }
 return c;
}
