// Test-only progress snapshots, using the original build for each writer.
// As in credit091-boss, interstitial victories are assigned. The test attacks,
// rune snapshots, entry choices, shop visits and settlement are real commands.
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
const roots=['base79','base80','base81','base82','base83','current'];
for(const root of roots){
 const prefix=root==='current'?'../':'../.local-validation/beta092/'+root+'/';
 const {cleanupTemporaryCards}=await import(prefix+'src/game/temporaryCards.js');
 const {RunController:Original}=await import(prefix+'src/game/runController.js');
 const {newProfile}=await import(prefix+'src/services/localStore.js');
 const {checked,chooseEntry}=await import(prefix+'tests/helpers/shop-flow-state.js');
 const {assignSentence,assignPiles}=await import(prefix+'tests/helpers/waterways-state.js');
 const {placeTaskWitness}=await import(prefix+'tests/helpers/finale-state.js');
 const c=new Original({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'region.transitions',qaFixture:true}});
 const initial=c.getState();
 const ids=['perfectSentence','svo','sv'];
 initial.runes.orderedInstanceIds=ids;
 for(const instanceId of ids)initial.runes.instances[instanceId]={instanceId,runeId:'rune.'+instanceId,level:1};
 c._state=initial;
 checked(c,{type:'START_BATTLE'});
 const checks={};
 function recover(label,state=c.getState()){
  const json=JSON.stringify(state),copy=JSON.parse(json);
  assert.equal(validateRunState(copy,registryForVersion(copy)),true,label);
  const loaded=new RunController({profile:c.getProfile(),initialState:copy});
  assert.equal(JSON.stringify(loaded.getState()),json,label);
  checks[label]=(checks[label]??0)+1;
  return loaded;
 }
 for(let n=1;n<=50;n++){
  let s=c.getState();
  assert.equal(s.progress.battleNumber,n);
  if(n===48||n===50){
   if(n===48)placeTaskWitness(c);
   else assignSentence(c,'I like music');
   const next=recover('editor');
   const cmd={type:'SUBMIT',commandId:'restore.'+n};
   const now=checked(next,cmd).resolution;
   assert.equal(now.sentenceSnapshot.gradingPolicy,'grading.098.v1');
   const r=checked(c,cmd).resolution;
   assert.equal(r.sentenceSnapshot.gradingPolicy,({base80:'grading.091.v1',base81:'grading.092.v1',base82:'grading.093.v1',base83:'grading.094.v1',current:'grading.098.v1'})[root]);
   const pending=recover('presentation');
   assert.equal(pending.dispatch(cmd).ok,false);
   const finish={type:'FINISH_PRESENTATION',attackId:r.attackId};
   checked(c,finish);checked(pending,finish);
   assert.equal(pending.dispatch(finish).ok,false);
   assert.deepEqual(pending.getState(),c.getState());
   recover('after');
   if(n===48){
    assert.ok(r.surfaceResult.layerBroken);
    const mid=recover('surface');
    placeTaskWitness(mid);
    const newer=checked(mid,{type:'SUBMIT'}).resolution;
    assert.equal(newer.sentenceSnapshot.gradingPolicy,'grading.098.v1');
    checked(mid,{type:'FINISH_PRESENTATION',attackId:newer.attackId});
    recover('mixedSurface',mid.getState());
   }
   s=c.getState();
  }
  if(n===12){
   for(const text of ['I liked a very good book','I like a very good book','I will like a very good book']){
    assignSentence(c,text);
    const attack=checked(c,{type:'SUBMIT'}).resolution;
    checked(c,{type:'FINISH_PRESENTATION',attackId:attack.attackId});
    recover('golem');
   }
   s=c.getState();
   assert.equal(s.status,'REWARD');
  }
  if([42,47,50].includes(n)){
   const texts=n===47?['Seeing you, I smiled','If I had time I would help you','She is very happy']:Array(n===50?3:1).fill('I know that she likes a very good book and they play games');
   const packs=texts.map(t=>{assignSentence(c,t);return c.getState().combat.sentenceSlots});
   s=c.getState();
   for(const list of packs)for(const slot of list)s.cardInstances[slot.cardInstanceId].polishLevel=3;
   if(n===47){cleanupTemporaryCards(s);s.combat=null;c._beginBattle(s)}
   c._state=s;
   for(const [index,list] of packs.entries()){
    assignPiles(c,{sentence:list});
    if(n===47&&index===0)checked(c,{type:'SET_COMMA',afterCardInstanceId:list[1].cardInstanceId});
    const hit=checked(c,{type:'SUBMIT'}).resolution;
    checked(c,{type:'FINISH_PRESENTATION',attackId:hit.attackId});
    s=c.getState();
    if(n===47)recover('threads');
    if(hit.killed)break;
   }
   if(!['REWARD','CONTENT_COMPLETE'].includes(s.status))throw Error(n+' remaining '+s.combat.enemyState.hp);
  }
  const mech=s.combat.enemyState.bossMechanic;
  if(n===27){
   // This checkpoint assigns a victory, including the physical key evidence
   // required by the new writer. Old writers have exactly five cores.
   assert.equal(mech.crystalsMax,root==='current'?4:5);
   Object.assign(mech,{crystalsRemaining:0,brokenCount:mech.crystalsMax});
   if(mech.brokenCardIds)mech.brokenCardIds=s.combat.temporaryCardIds
    .filter(id=>['than','as','more','most','too','enough','twice'].includes(s.cardInstances[id].cardDefId.slice(5)))
    .slice(0,mech.crystalsMax);
  }
  if(n===37){
   assignSentence(c,'A child who runs likes a book I made');
   const r=checked(c,{type:'SUBMIT'}).resolution;
   checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
   assert.ok(r.bossStateAfter.unlocked);
   recover('waterways');s=c.getState();
  }
  if(!['REWARD','CONTENT_COMPLETE'].includes(s.status)){s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;}
  if(n===50){recover('end');break;}
  if(n<=47){
   if(s.combat.enemyState.kind==='REGIONAL_BOSS'){
    const resumed=recover('reward'),newRune=s.reward.choices.find(x=>x.kind==='RUNE'&&!x.ownedLevel);
    if(newRune&&s.runes.slotLimit===s.runes.orderedInstanceIds.length){
     assert.equal(resumed.dispatch({type:'CHOOSE_REWARD',offerId:s.reward.offerId,choiceId:newRune.choiceId}).needsReplacement,true);
     assert.deepEqual(resumed.getState(),s);recover('cancel',resumed.getState());
    }
   }
   checked(c,{type:'SKIP_REWARD',offerId:s.reward.offerId});
  }
  if(c.getState().status==='BETWEEN_BATTLES'){checked(c,{type:'NEXT_BATTLE'});continue;}
  if(c.getState().status==='SHOP'){
   recover('shop');
   checked(c,{type:'LEAVE_SHOP',shopId:c.getState().shop.shopId});
  }else checked(c,{type:'NEXT_STAGE'});
  chooseEntry(c,'WHO');checked(c,{type:'ENTER_STAGE'});
 }
 console.log(root,JSON.stringify(checks));
}
