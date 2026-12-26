// Inputs only. This runner has no dependency on fixtures that replace cards or state.
// Default seed entry, skip button and the same commands as an ordinary beginner run.
import {RunController} from '../../src/game/runController.js';
import {newProfile} from '../../src/services/localStore.js';
import {registryForVersion,formsForCard} from '../../src/data/language/index.js';
import {isTurnSealed} from '../../src/game/turnHandSeal.js';

export function playRoute(seed,route,{origin=RunController,observe,opening,observeTurn,waterwaysChoice='WHO',
 difficulty,profile=newProfile('학생 원정'),onBattle,onFinish}={}){
 let player=new origin({profile});
 const state=()=>player.getState();
 const commands={},attacks=[];
 function send(type,fields={}){
  const r=player.dispatch({type,...fields});
  if(!r.ok)throw Error(type+' '+r.message);
  commands[type]=(commands[type]??0)+1;
  return r;
 }
 send('NEW_RUN',{config:{vocabularyMode:'BEGINNER',seed,...(difficulty===undefined?{}:{difficulty})}});
 send('START_BATTLE');
 if(state().tutorialSession?.active)send('SKIP_TUTORIAL',{sessionId:state().tutorialSession.sessionId,commandId:'classroom.skip',confirmed:true,expectedRevision:state().revision});
 // Resume after the real skip command with the exact original run.
 if(origin!==RunController)player=new RunController({profile:player.getProfile(),initialState:state()});
 if(opening){
  // #80 recorded inputs assume its mixed boss rewards. Compare the current
  // real start (including deck, resources and RNG) before loading that save.
  const gameplay=run=>{
   const {runId,tutorialSession,gradingPolicy,contentManifest,...rest}=run;
   const {gradingPolicy:policy,...content}=contentManifest;
   return JSON.stringify([rest,content]);
  };
  if(gameplay(state())!==gameplay(opening))throw Error('The opening state changed');
  const loaded=player.restoreRun(opening);
  if(!loaded.ok)throw Error(loaded.message);
 }
 const reg=registryForVersion(state());
 function advance(){
  const s=state();
  if(s.status==='STAGE_CLEAR')send('NEXT_STAGE');
  else if(s.status==='STAGE_INTRO'){
   const meta={commandId:'entry.'+s.revision,expectedRevision:s.revision};
   if(s.entryChoice?.pending)send('CHOOSE_STAGE4_CONNECTOR',{...meta,choiceId:s.entryChoice.choiceId,entryId:s.entryChoice.entryId,cardDefId:'card.and'});
   else if(s.waterwaysEntryChoice?.pending)send('CHOOSE_STAGE8_WORD',{...meta,choice:waterwaysChoice,confirmNone:waterwaysChoice==='NONE',offerId:s.waterwaysEntryChoice.offerId});
   else send('ENTER_STAGE');
  }else if(s.status==='BETWEEN_BATTLES')send('NEXT_BATTLE');
  else return s;
  return advance();
 }
 let lastBattle;
 function input(action){
  const s=advance(),c=s.combat,ci=s.cardInstances,n=s.progress.battleNumber;
  if(s.status==='BATTLE'&&lastBattle!==n){onBattle?.(s,player);lastBattle=n;}
  const runes=s.runes.orderedInstanceIds.map(id=>s.runes.instances[id]);
  if(s.status==='BATTLE')observeTurn?.(s,action);
  const [line,expected]=action.split(' ='),[k,...args]=line.split(' ');
  const def=id=>ci[id].cardDefId.slice(5).replace('operation.','@');
  const desc=id=>(isTurnSealed(s,id)?'!':'')+(ci[id].temporary?'*':'')+def(id)+(ci[id].polishLevel?'+'+ci[id].polishLevel:'');
  const highest=(a,b)=>ci[b].polishLevel-ci[a].polishLevel||Number(!!ci[b].temporary)-Number(!!ci[a].temporary);
  function pick(ids,name){
   const list=[...ids].sort(highest);
   const id=list.find(i=>desc(i)===name)??list.find(i=>def(i)===name);
   if(!id)throw Error('Missing '+name+' in '+line+' at '+n);
   return id;
  }
  if(s.status==='REWARD'||s.status==='SHOP'){
   const shop=s.status==='SHOP',items=shop?s.shop.inventory:s.reward.choices;
   const meta={offerId:s.reward?.offerId,shopId:s.shop?.shopId};
   if(k==='0')return send(shop?'LEAVE_SHOP':'SKIP_REWARD',meta);
   const item=items[Number(k)-1]??s.shop.services[k];
   const serviceKind=item.serviceKind??(Number.isNaN(+k)?k:undefined);
   const replacement=runes.find(z=>z.runeId==='rune.'+args[0]);
   return send(shop?(serviceKind?'SHOP_SERVICE':'SHOP_BUY'):'CHOOSE_REWARD',{
    ...meta,itemId:item.itemId,serviceKind,choiceId:item.choiceId,confirmRemoval:true,
    targetCardInstanceId:args[0]&&!replacement?pick(item.targetCardIds??s.activeCardIds,args[0]):undefined,
    replaceRuneInstanceId:replacement?.instanceId
   });
  }
  if(k==='p')return send('PREPARE',{confirmed:true});
  if(k==='clear')return send('CLEAR_SENTENCE');
  if(k==='x'){
   const rest=c.handIds.slice();
   const cardIds=args.map(name=>{
    const id=pick(rest,name);
    rest.splice(rest.indexOf(id),1);
    return id;
   });
   return send('EXCHANGE',{cardIds});
  }
  if(k.startsWith('@')){
   const sourceCardId=pick(c.handIds,k);
   const request={sourceCardId,commandId:'op.'+s.revision,battleId:c.enemyState.id,expectedRevision:s.revision};
   if(args.length){
    const {candidates}=send('OPEN_OPERATION',{sourceCardId});
    request.targetCardIds=args.map(w=>pick(candidates.map(z=>z.cardInstanceId),w));
   }
   const r=send('USE_OPERATION',request);
   return send('FINISH_OPERATION',{effectId:r.operationEffect.effectId});
  }
  if(k!=='+')args.unshift(k);
  const hand=c.handIds.filter(id=>!isTurnSealed(s,id)&&reg.cardById[ci[id].cardDefId]).sort(highest);
  for(const w of args){
   const [surface,form]=w.replace(',','').split(':');
   const choices=id=>formsForCard(ci[id],{registry:reg}).filter(f=>f.surface.toLowerCase()===surface&&(!form||f.id.endsWith('.'+form)));
   const cardId=hand.find(id=>choices(id).length);
   if(!cardId)throw Error('Missing '+w+' in '+line+' at '+n);
   hand.splice(hand.indexOf(cardId),1);
   // Reproduce the player's form selection for homographs, without querying the parser.
   const preceding=args.slice(0,args.indexOf(w)).join(' ').split(' and ').at(-1);
   const index=/\b(?:have|had|has|was|is|are|were|been)\b/.test(preceding)?-1:0;
   send('ADD_CARD',{cardId});
   send('SET_FORM',{cardId,formId:choices(cardId).at(index).id});
   if(w.endsWith(','))send('SET_COMMA',{afterCardInstanceId:cardId});
  }
  if(k==='+')return;
  const r=send('SUBMIT').resolution;
  observe?.(s,r);
  const actual=r.finalPower+'/'+r.actualHpLoss;
  if(expected!==actual)throw Error('Battle '+n+' '+line+' '+actual+' expected '+expected);
  const events=r.scoreTimeline;
  attacks.push({
   n,turns:c.turnsRemaining,sealed:c.handIds.filter(id=>isTurnSealed(s,id)).length,grade:r.analysis.credit.grade,issues:r.analysis.issues.map(i=>i.code),
   frame:r.analysis.mainFrameId,events:events.map(e=>e.sourceId),runes:runes.map(z=>z.runeId),
   effects:r.bossEffects.map(e=>e.id),losses:events.filter(e=>e.phase==='ACCURACY').length,
   killed:r.killed,combo:events.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),
   damage:r.actualHpLoss,hp:c.enemyState.hp,power:r.finalPower
  });
  send('FINISH_PRESENTATION',{attackId:r.attackId});
 }
 for(const action of route.trim().split(/; |\r?\n/))input(action);
 const s=state();
 onFinish?.(s,player);
 return {commands,attacks,status:s.status,settlements:new Set(s.settlementIds).size};
}
