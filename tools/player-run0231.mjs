/** Local QA with new profiles. Only RunController commands can change a run.
 * There are no assigned states, undo retries, hidden pile searches or network calls. */
import {setPriority,constants} from 'node:os';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {RunController} from '../src/game/runController.js';
import {canSaveRun,newProfile} from '../src/services/localStore.js';
import {getRemovalWarning} from '../src/game/rewards.js';
import {registryForVersion} from '../src/data/language/index.js';
import {canPolish,cardKind} from '../src/data/cardCatalog.js';
import {stageForRun} from '../src/data/stages.js';
import {comboEligibility} from '../src/engine/comboEligibility.js';
import {resolveAttack} from '../src/engine/stage.js';
import {findPlayableSentences} from '../src/game/deck.js';
import {isTurnSealed} from '../src/game/turnHandSeal.js';
import {operationAvailability,searchCandidates} from '../src/game/operations.js';
import {expandTimeCandidates} from './time-candidates.js';
import {expandSkyCandidates} from './sky-candidates.js';
import {expandSnowCandidates} from './snow-candidates.js';
import {expandWaterwaysCandidates} from './waterways-candidates.js';
import {expandLibraryCandidates} from './library-candidates.js';
import {expandCorridorCandidates} from './corridor-candidates.js';

if(process.env.SB_PLAYER_IDLE==='1')setPriority(constants.priority.PRIORITY_LOW);
const modes=['BEGINNER','STANDARD','ADVANCED','FREE','KEEP','LEAD','ICE','FROST','TWIN','PAIR'];
const seeds=['run-sequence.17','run-sequence.57','run-sequence.32','crescendo.1','run-sequence.17','run-sequence.17','run-sequence.17','run-sequence.17','run-sequence.17','run-sequence.17'];
const card=(s,id)=>s.cardInstances[id].cardDefId.slice(5);
const cards=(s,ids)=>ids.map(id=>card(s,id)+(s.cardInstances[id].polishLevel?'+'+s.cardInstances[id].polishLevel:''));
const runes=s=>s.runes.orderedInstanceIds.map(id=>s.runes.instances[id]);
const fav=['will','give','have','be','i','you','and','that','who','if','go','run','think','make'];
const runeWeight=id=>({perfectSentence:100,longSentence:96,openingHand:94,polished:90,svo:83,handSize:79,sv:77,svoo:70}[id.slice(5)]??50);
const wordWeight=id=>fav.includes(id)?70-fav.indexOf(id):id.startsWith('operation.')?70:15;
const weight=(s,c)=>c.runeId?runeWeight(c.runeId)+(runes(s).some(r=>r.runeId===c.runeId)?15:0):
  c.cardDefId?wordWeight(c.cardDefId.slice(5)):c.serviceKind==='POLISH'?74:30;

function candidates(s,twin,pair) {
  const c=s.combat,reg=registryForVersion(s),hands=c.handIds.filter(id=>!isTurnSealed(s,id)&&cardKind(s.cardInstances[id],s)==='WORD');
  // The historical candidate helpers take the language ID in their version argument.
  const input={version:reg.languagePolicyVersion,progress:s.progress,cardInstances:s.cardInstances,combat:{handIds:hands,enemyState:c.enemyState,temporaryCardMeta:c.temporaryCardMeta}};
  const basics=findPlayableSentences(hands,s.cardInstances,{registry:reg,perFrame:4,maxChecks:280,includeModifiers:true,includeSvoo:true});
  const expanded=expandTimeCandidates(input,basics,{limit:80});
  const n=s.progress.battleNumber;
  const extra=n===27?expandSnowCandidates:n===37?expandWaterwaysCandidates:n===42?expandLibraryCandidates:n===47?expandCorridorCandidates:n>=13?expandSkyCandidates:null;
  const entries=extra?extra(input,expanded,{limit:twin&&n===27?180:55}):expanded;
  const stage=stageForRun(s),eligible=comboEligibility(s),equippedRunes=runes(s);
  let best;
  for(const {slots,snapshot,text,analysis} of entries){
    const physical=slots.map(({cardInstanceId:id})=>{
      const instance=s.cardInstances[id],{baseScore,rarity,displayCategory}=reg.cardById[instance.cardDefId];
      return {...instance,baseScore,rarity,displayCategory};
    });
    const r=resolveAttack({battleId:c.enemyState.id,enemy:c.enemyState,analysis,cards:physical,
      stage,equippedRunes,comboEligibility:eligible,sentenceSnapshot:snapshot,
      policyVersion:s.version,wordPolishPolicy:s.wordPolishPolicy,temporaryCardMeta:c.temporaryCardMeta});
    // Reserve the sole copula for the pair of as crystals when another attack can spend two.
    const saveBe=pair&&n===27&&c.enemyState.bossMechanic.crystalsRemaining===5&&hands.length>=9&&
      !physical.some(p=>p.cardDefId==='card.be')&&r.frostCrystalResult?.brokenCrystalCount>=2;
    const rank=Number(saveBe)*1e6+Number(r.killed)*1e8+Number(n>=17&&r.bossStateBefore?.active===true&&r.bossStateAfter?.active===false)*1e6+Number(r.phaseBreak||r.relativeSealResult?.unlockedNow||false)*1e6+
      (r.frostCrystalResult?.brokenCrystalCount??0)*1e5+r.finalPower*(r.actualHpLoss?1:0);
    if(rank>0&&(!best||best.rank<rank))best={rank,slots,text,power:r.finalPower,damage:r.actualHpLoss,killed:r.killed,phaseBreak:r.phaseBreak};
  }
  return best;
}

function play(vocabularyMode,seed,risk,lead,ice,burst,twin,pair){
  const log={vocabularyMode,seed,risk,...(lead?{lead}:{}),...(ice?{ice}:{}),...(burst?{burst}:{}),...(twin?{twin}:{}),...(pair?{pair}:{}),battles:[],trades:[],restores:{},commands:0};
  const player=new RunController({profile:newProfile('Local QA')});
  const state=()=>player.getState();
  function send(type,params={}){
    assert.ok(++log.commands<2600,'Search command limit');
    const r=player.dispatch({type,...params});
    assert.ok(r.ok,seed+' '+type+' '+r.message);
    return r;
  }
  function restore(s){
    assert.ok(canSaveRun(s));
    send('RESUME_RUN',{state:structuredClone(s)});
    assert.deepEqual(state(),s);
    log.restores[s.status]=(log.restores[s.status]??0)+1;
  }
  send('NEW_RUN',{config:{vocabularyMode,seed}});
  send('START_BATTLE');
  const guided=state();
  send('SKIP_TUTORIAL',{confirmed:true,sessionId:guided.tutorialSession.sessionId,expectedRevision:guided.revision,commandId:'qa.skip'});
  const start=state();
  assert.equal(start.activeCardIds.length,28);
  log.start=cards(start,start.activeCardIds);
  const target=(s,service,ids)=>{
    const ranked=ids.filter(id=>service==='REMOVE'||canPolish(s.cardInstances[id],s))
      .sort((a,b)=>wordWeight(card(s,b))-wordWeight(card(s,a)));
    if(service==='POLISH')return ranked[0];
    const risky=risk&&s.progress.stageId==='stage.03'&&ranked.find(id=>card(s,id)==='will');
    return risky||ranked.find(id=>card(s,id)==='be'&&ranked.filter(i=>card(s,i)==='be').length>1)||ranked.at(-1);
  };
  function trade(s,item){
    const {serviceKind,runeId,cardDefId}=item;
    const current=runes(s).sort((a,b)=>runeWeight(a.runeId)-runeWeight(b.runeId));
    const full=current.length===s.runes.slotLimit;
    const replace=runeId&&full&&!current.some(r=>r.runeId===runeId)?current[0]:null;
    if(replace&&runeWeight(replace.runeId)>=runeWeight(runeId))return false;
    const id=serviceKind&&target(s,serviceKind,item.targetCardIds??s.activeCardIds);
    if(serviceKind&&!id)return false;
    const warning=serviceKind==='REMOVE'?getRemovalWarning(s,id):undefined;
    const params={targetCardInstanceId:id,confirmRemoval:true,replaceRuneInstanceId:replace?.instanceId};
    if(s.status==='SHOP'){
      if(item.price>s.economy.gold)return false;
      send(serviceKind?'SHOP_SERVICE':'SHOP_BUY',{shopId:s.shop.shopId,serviceKind,itemId:item.itemId,...params});
    }else send('CHOOSE_REWARD',{offerId:s.reward.offerId,choiceId:item.choiceId,...params});
    const after=state();
    if(serviceKind==='REMOVE')assert.ok(!after.activeCardIds.includes(id));
    log.trades.push({at:s.progress.battleNumber,source:s.status,action:serviceKind??runeId??cardDefId,
      target:id?card(s,id):replace?.runeId,warning,gold:after.economy.gold});
    return true;
  }
  let round;
  for(;;){
    const s=state(),c=s.combat,n=s.progress.battleNumber;
    if(['CONTENT_COMPLETE','DEFEAT'].includes(s.status)){
      log.result=s.status;log.boundary=s.progress.contentBoundary;
      log.deck=cards(s,s.activeCardIds);log.runes=runes(s).map(r=>[r.runeId,r.level]);
      log.end={battle:n,hp:c.enemyState.hp,hand:cards(s,c.handIds),turns:c.turnsRemaining,
        attacks:s.stats.attacks,settlements:s.settlementIds.length,best:s.stats.bestAttack,clearRecord:!!s.finale.clearRecord};
      assert.equal(log.end.settlements,s.status==='DEFEAT'?n-1:50);
      return log;
    }
    if(s.status==='STAGE_CLEAR'){send('NEXT_STAGE');continue;}
    if(s.status==='STAGE_INTRO'){
      const choice={commandId:'entry.'+s.revision,expectedRevision:s.revision};
      if(s.entryChoice?.pending)send('CHOOSE_STAGE4_CONNECTOR',{...choice,choiceId:s.entryChoice.choiceId,entryId:s.entryChoice.entryId,cardDefId:'card.and'});
      else if(s.waterwaysEntryChoice?.pending)send('CHOOSE_STAGE8_WORD',{...choice,choice:'WHO',offerId:s.waterwaysEntryChoice.offerId});
      else send('ENTER_STAGE');
      continue;
    }
    if(s.status==='SHOP'){
      restore(s);
      for(const item of [...s.shop.inventory].sort((a,b)=>weight(s,b)-weight(s,a)))if(weight(s,item)>=50)trade(state(),item);
      for(const serviceKind of ['POLISH','REMOVE'])trade(state(),{serviceKind,...s.shop.services[serviceKind]});
      send('LEAVE_SHOP',{shopId:s.shop.shopId});continue;
    }
    if(s.status==='BETWEEN_BATTLES'){send('NEXT_BATTLE');continue;}
    if(s.status==='REWARD'){
      restore(s);
      const available=s.reward.choices.filter(c=>!c.disabled);
      const value=c=>risk&&s.progress.stageId==='stage.03'&&c.serviceKind==='REMOVE'?200:weight(s,c);
      if(!available.sort((a,b)=>value(b)-value(a)).some(item=>value(item)>20&&trade(s,item))){
        send('SKIP_REWARD',{offerId:s.reward.offerId});round.skip=true;
      }
      continue;
    }
    assert.equal(s.status,'BATTLE');
    if(round?.n!==n){
      restore(s);
      assert.equal(log.battles.length+1,n);
      round={n,hp:c.enemyState.hp,actions:[]};log.battles.push(round);
      if(c.enemyState.bossMechanic){
        round.boss=c.enemyState.bossMechanic.id;
        round.material=cards(s,s.activeCardIds.filter(id=>fav.includes(card(s,id))));
        round.temporary=cards(s,Object.keys(c.temporaryCardMeta??{}));
      }
      console.log(seed,n,c.enemyState.nameKo);
    }
    const source=c.handIds.find(id=>operationAvailability(s,id).ok);
    if(source&&c.operationSequence<10){
      const direct=operationAvailability(s,source).spec.selectionMode==='DIRECT';
      const priority=t=>burst&&n===27&&t.name==='twice'?120:ice&&n===27&&['twice','more','enough','too'].includes(t.name)?100:wordWeight(t.name);
      const list=direct?searchCandidates(s).sort((a,b)=>priority(b)-priority(a)):[];
      const r=send('USE_OPERATION',{sourceCardId:source,targetCardId:list[0]?.cardInstanceId,battleId:c.enemyState.id,
        expectedRevision:s.revision,commandId:'op.'+s.revision});
      send('FINISH_OPERATION',{effectId:r.operationEffect.effectId});round.actions.push(card(s,source));continue;
    }
    if(twin&&n===27)(round.hands??=[]).push(cards(s,c.handIds));
    const pick=candidates(s,twin,pair);
    const frost=ice&&n===27&&c.enemyState.bossMechanic.crystalsRemaining>0;
    const weak=!pick||(twin&&frost&&pick.rank<Math.min(3,c.enemyState.bossMechanic.crystalsRemaining)*100000)||frost&&pick.rank<(burst&&c.enemyState.bossMechanic.crystalsRemaining>=2?200000:100000)||(!pick.killed&&pick.damage*c.turnsRemaining<c.enemyState.hp);
    if(twin&&frost&&c.turnsRemaining===5&&c.handIds.length<c.rulesSnapshot.handLimit){
      send('PREPARE');round.actions.push('prepare');continue;
    }
    if(lead&&n>=17&&(!frost||burst)&&!pick?.killed&&c.turnsRemaining>=5&&c.handIds.length+3<=c.rulesSnapshot.handLimit){
      send('PREPARE');round.actions.push('prepare');continue;
    }
    if(c.exchangesRemaining&&c.handIds.length&&(weak||n===12&&!pick.phaseBreak)){
      const keep=new Set(pick?.slots.map(sl=>sl.cardInstanceId));
      if(frost){
        keep.clear();
        for(const pos of burst?['ADJECTIVE']:['PRONOUN','VERB','ADJECTIVE','NOUN']){
          const reg=registryForVersion(s);
          keep.add(c.handIds.find(id=>reg.cardById[s.cardInstances[id].cardDefId]?.displayCategory===pos));
        }
      }
      if(twin&&frost){
        const reg=registryForVersion(s);
        keep.add(c.handIds.find(id=>reg.cardById[s.cardInstances[id].cardDefId]?.displayCategory==='NOUN'));
      }
      if(burst&&frost)keep.add(c.handIds.find(id=>card(s,id)==='be'));
      const spare=c.handIds.filter(id=>!keep.has(id)&&(!c.temporaryCardMeta?.[id]?.crystalBearing||
        pair&&frost&&card(s,id)==='than')&&
        !(!frost&&lead&&n>=17&&['and','if','that','who'].includes(card(s,id))));
      if(spare.length){
        const ids=spare.sort((a,b)=>wordWeight(card(s,a))-wordWeight(card(s,b))).slice(0,burst&&frost?8:4);
        send('EXCHANGE',{cardIds:ids});round.actions.push(['exchange',...cards(s,ids)]);continue;
      }
    }
    if(!pick||weak&&c.turnsRemaining>2&&c.handIds.length+3<=c.rulesSnapshot.handLimit){
      send('PREPARE',{confirmed:true});round.actions.push('prepare');continue;
    }
    for(const slot of pick.slots){
      send('ADD_CARD',{cardId:slot.cardInstanceId});
      send('SET_FORM',{cardId:slot.cardInstanceId,formId:slot.selection.formId});
    }
    const r=send('SUBMIT').resolution;
    assert.equal(r.finalPower,pick.power,pick.text);assert.equal(r.actualHpLoss,pick.damage);
    send('FINISH_PRESENTATION',{attackId:r.attackId});
    round.actions.push([pick.text,r.finalPower,r.actualHpLoss,r.bossEffects.map(e=>e.labelKo)]);
  }
}

const out='docs/review/v0.23.1';
await mkdir(out,{recursive:true});
for(const [index,mode] of modes.entries()){
  if(process.argv.length>2&&!process.argv.slice(2).includes(mode))continue;
  const log=play(index>=4?'BEGINNER':mode,seeds[index],mode==='BEGINNER',index>=5,index>=6,index>=7,index>=8,mode==='PAIR');
  console.log(mode,log.result,log.end);
  await writeFile(out+'/runs-'+mode+'.json',JSON.stringify(log)+'\n');
}
