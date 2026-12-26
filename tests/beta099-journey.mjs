// QA pilot. Only controller commands affect the expedition. No assigned cards or combat states.
import {start,send,resume,use} from './helpers/starter096.js';
import {formsForCard,submissionRegistry,createSentenceSnapshot} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {stageForRun} from '../src/data/stages.js';
import {isTurnSealed} from '../src/game/turnHandSeal.js';
import {canPolish} from '../src/data/cardCatalog.js';
import {shopRuneQuote} from '../src/game/shopRuneUpgrades.js';
import {comboEligibility} from '../src/engine/comboEligibility.js';
import {resolveAttack} from '../src/engine/stage.js';
import {buildBossPaths} from '../src/game/bossPaths.js';
import {STARTER_DECKS} from '../src/data/starterDecks.js';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const out=process.env.SB_TRIP_DIR??'.local-validation/beta099/mainRun';
mkdirSync(out,{recursive:true});
function pilot(deck,difficulty,seed){
 const c=start(deck,{difficulty,seed}),reg=submissionRegistry(c.getState());
 const commands=[],results=[],log=[],shops=[];
 const act=(type,args={})=>{commands.push({type,...args});return send(c,type,args);};
 const name=deck+difficulty;
 const info=(...args)=>{log.push(args.join(' '));if(process.env.VERBOSE)console.log(...args);};
 const save=()=>writeFileSync(out+'/'+name+'.json',JSON.stringify({deck,difficulty,seed,log,results,shops,commands}));
 const weight=({runeId,level=1})=> (rank[runeId?.slice(5)]??1)+1.8*(level-1);
 const rank={longSentence:27,perfectSentence:15,roseQuartz:11,adverbs:13,presentPerfect:16,short:2,sv:2,svc:7,svo:10,svoc:7,infinitive:5,gerund:3,moonstone:18,pinkDiamond:11,clauseLink:16,polished:14,past:18,openingHand:20,discards:5};
 let previous=0,finalStart=0;
 // Optional per-battle bot tactics only. No game RNG changes or defeat retries.
 const tactics=JSON.parse(process.env.SB_TACTICS??'{}');
 act('START_BATTLE');
 try{
 for(let step=0;step<700;step++){
  const s=c.getState(),b=s.combat,n=s.progress.battleNumber,ci=s.cardInstances,key=id=>ci[id].cardDefId.slice(5),meta={commandId:'pilot.'+s.revision,expectedRevision:s.revision};
  const owned=s.runes.orderedInstanceIds.map(i=>s.runes.instances[i]);
  if(s.status==='STAGE_CLEAR'){act('NEXT_STAGE');continue;}
  if(s.status==='STAGE_INTRO'){
    if(s.entryChoice?.pending)act('CHOOSE_STAGE4_CONNECTOR',{...meta,choiceId:s.entryChoice.choiceId,entryId:s.entryChoice.entryId,cardDefId:'card.and'});
    else if(s.waterwaysEntryChoice?.pending)act('CHOOSE_STAGE8_WORD',{...meta,choice:'WHICH',offerId:s.waterwaysEntryChoice.offerId});
    else act('ENTER_STAGE');
    continue;
  }
  if(s.status==='BETWEEN_BATTLES'){act('NEXT_BATTLE');continue;}
  if(s.status==='REWARD'||s.status==='SHOP'){
    const shop=s.status==='SHOP',items=shop?s.shop.inventory:s.reward.choices;
    const shopId=s.shop?.shopId,offerId=s.reward?.offerId;
    const all=owned.length>=s.runes.slotLimit;
    const weakest=[...owned].sort((a,b)=>weight(a)-weight(b))[0];
    const options=items.filter(i=>i.runeId&&!i.purchased&&(!shop||i.price<=s.economy.gold)&&!owned.some(r=>r.runeId===i.runeId))
      .sort((a,b)=>weight(b)-weight(a));
    const pick=options.find(x=>weight(x)>(all?weight(weakest):0)&&(!shop||weight(x)>8));
    if(shop)info('shop',items.map(r=>r.runeId??r.cardDefId));
    else info('reward',items.map(r=>r.runeId??r.cardDefId??r.kind));
    if(pick){
     info(n,'buy',pick.runeId);
     const args={shopId,offerId,itemId:pick.itemId,choiceId:pick.choiceId,replaceRuneInstanceId:all?weakest.instanceId:undefined};
     act(shop?'SHOP_BUY':'CHOOSE_REWARD',args);continue;
    }
    if(shop){
     const next=owned.sort((a,b)=>weight(b)-weight(a)).map(r=>shopRuneQuote(s,r.instanceId)).find(q=>!q.blocked&&weight(q.rune)>5);
     if(next){
      const {rune,item}=next;info(n,'upgrade',rune.runeId);
      act(item?'SHOP_BUY':'SHOP_SERVICE',{...meta,shopId,serviceKind:'RUNE_UPGRADE',itemId:item?.itemId,targetRuneInstanceId:rune.instanceId,expectedLevel:rune.level});continue;
     }
     const t=s.shop.services.POLISH;
     const polish=s.activeCardIds.find(id=>['have','be','and'].includes(key(id))&&canPolish(ci[id],s));
     if(!t?.used&&polish&&s.economy.gold>=t.price){act('SHOP_SERVICE',{shopId,serviceKind:'POLISH',targetCardInstanceId:polish});continue;}
     shops.push(s.shop.stageId);act('LEAVE_SHOP',{shopId});
    }else{
     const boost=items.find(i=>i.runeId&&owned.some(r=>r.runeId===i.runeId&&r.level<3));
     const plus=items.find(i=>i.serviceKind==='POLISH'&&i.targetCardIds?.length);
     const id=plus?.targetCardIds?.find(id=>['have','be','and','see','make','will','they','very'].includes(key(id)));
     const extra=items.find(i=>['card.have','card.be','card.and','card.operation.supply','card.very'].includes(i.cardDefId));
     const claim=boost??(id?plus:extra);
     if(claim)act('CHOOSE_REWARD',{offerId,choiceId:claim.choiceId,targetCardInstanceId:id});
     else act('SKIP_REWARD',{offerId});
    }
    continue;
  }
  if(s.status!=='BATTLE'){
   info('end',n,s.status);save();console.log(name,n,s.status,results.length,shops.length);
   return s.status==='CONTENT_COMPLETE';
  }
  if(n!==previous){
   previous=n;if(n===48)finalStart=step;
   info('fight',n,owned.map(r=>r.runeId.slice(5)+r.level),b.enemyState.hp);
   if([14,15,27,37,47,48,49,50].includes(n))resume(c);
   const order=owned.sort((a,b)=>Number(!['rune.roseQuartz','rune.perfectSentence','rune.adverbs'].includes(a.runeId))-Number(!['rune.roseQuartz','rune.perfectSentence','rune.adverbs'].includes(b.runeId))).map(r=>r.instanceId);
   if(order.join()!=s.runes.orderedInstanceIds.join()){act('REORDER_RUNES',{instanceIds:order});continue;}
  }
  const trial=tactics[n]??0;
  const m=b.enemyState.bossMechanic,hand=b.handIds.filter(id=>!isTurnSealed(s,id)),words=hand.filter(id=>reg.cardById[ci[id].cardDefId]?.lexemeId);
  const remaining=b.turnsRemaining,room=b.rulesSnapshot.handLimit-b.handIds.length;
  info(n,remaining,b.exchangesRemaining,'hand',hand.map(key));
  if((trial%2===0||remaining<6)&&(remaining>=4||n===12&&remaining>=2&&m.activePhase===2)&&room>=2&&n>=3){act('PREPARE',{confirmed:true});continue;}

  if((room>=2||n>=48||trial%3===2)&&hand.some(id=>key(id)==='operation.supply')){use(c,hand.find(id=>key(id)==='operation.supply'));continue;}
  const locked=n===37&&!m.unlocked||n===47&&!Object.values(m.threads).every(Boolean)||n===48&&m.layersRemaining>0;
  const goal=locked||n===49&&m.activeTask||n===27&&m.crystalsRemaining||n===12;
  const paths=goal?buildBossPaths(s).paths:[];
  let best,plan;
  const available=words.sort((a,b)=>Number(!!ci[b].temporary)-Number(!!ci[a].temporary));
  for(const p of paths){
   const rest=available.slice(),missing=[],chosen=[];
   for(const slot of p.slots){
    const def=ci[slot.cardInstanceId]?.cardDefId??'card.'+slot.selection.formId.split('.')[1];
    const index=rest.findIndex(i=>ci[i].cardDefId===def);
    if(index===-1){missing.push(def.slice(5));continue;}
    chosen.push({...slot,cardInstanceId:rest.splice(index,1)[0]});
   }
   if(!plan||missing.length<plan.missing.length)plan={chosen,missing,p};
   if(!missing.length)break;
   if(n===12||n===48)break;
  }
  if(plan)info('goal',plan.p.text,plan.missing);
  const comp=new Map(available.map(id=>{
   const def=reg.cardById[ci[id].cardDefId],lex=reg.lexemeById[def.lexemeId];
   return [id,{key:key(id),pos:lex.pos,frames:lex.frameIds,forms:formsForCard(ci[id],{registry:reg})}];
  }));
  const search=hand.find(i=>key(i)==='operation.search');
  if(goal&&search){
   const want=n===27?['twice','more','as','be','old','kind']:plan?.missing??[];
   const target=want.flatMap(k=>b.drawIds.filter(i=>key(i)===k))[0];
   if(target){use(c,search,{targetCardIds:[target]});continue;}
  }
  const proposals=new Map();
  function candidate(slots,punctuation=[],priority=0){
    const hash=slots.map(t=>t.selection.formId).join('/')+'#'+punctuation[0]?.gapIndex;
    if(!proposals.has(hash))proposals.set(hash,{slots,punctuation,priority:priority+slots.length+slots.reduce((v,x)=>v+(ci[x.cardInstanceId].polishLevel>0?.5:0),0)});
  }
  if(plan&&!plan.missing.length)candidate(plan.chosen,plan.p.punctuation,100);
  let state=trial*32701+(step-finalStart)*1723+7;
  const rng=()=>((state=Math.imul(48271,state)>>>0)/2**32);
  const random=a=>a[Math.floor(rng()*a.length)];
  for(let cycle=0;cycle<140;cycle++){
   const free=new Set(available),seq=[],commas=[];
   function pick(pred,form){
    const ids=[...free].filter(id=>typeof pred==='function'?pred(comp.get(id)):comp.get(id).key===pred);
    const id=random(ids);if(!id)return;
    const info=comp.get(id),mode=typeof form==='function'?form(info):form;
    const f=mode?info.forms.find(f=>f.id.endsWith('.'+mode)):info.forms[0];
    if(!f)return;
    free.delete(id);seq.push({cardInstanceId:id,selection:{formId:f.id}});return info.key;
   }
   const has=k=>[...free].some(id=>key(id)===k);
   const any=p=>[...free].some(id=>p(comp.get(id)));
   const adj=x=>x.pos==='ADJECTIVE',noun=x=>x.pos==='NOUN',pron=x=>x.pos==='PRONOUN',sv=x=>x.frames.includes('frame.sv'),tr=x=>x.frames.includes('frame.svo');
   function quality(){
    if(!any(adj))return;
    if(!pick('too'))pick('very')||(n>=28&&pick('really'));
    const a=pick(adj);pick('enough');return a;
   }
   function np(sub=false){
    if(any(pron)&&(!any(noun)||rng()<(sub?.62:.36)))return pick(pron,sub?'subject':'object');
    if(!any(noun))return;
    const det=rng()<.8&&(pick('the')||pick('a','a')||pick(pron,'possessive'));
    if(det==='the')pick('most');
    else if(!det)pick('more');
    if(rng()<.65)quality();
    if(!pick(noun,det?'singular':'plural'))return;
    return det?'it':'they';
   }
   function clause(){
    const x=np(true);if(!x)return;
    const third=['she','he','it'].includes(x),sing=third||x==='i',pres=third?'third':'present',cop=third?'is':x==='i'?'am':'are';
    let past=rng()<(n>=28?.9:.66);const phase=n===12?m.phases[m.activePhase].id:'';
    if(phase)past=phase==='PAST';
    const future=(phase==='FUTURE'||!phase&&rng()<(n>=28?.32:.8))&&pick('will','base');
    const perfect=(!phase||past)&&rng()<.53&&pick('have',future?'present':past?'past':pres);
    const tense=perfect?'pp':future?'present':past?'past':pres;
    const be=(n!==7||!m.active||rng()<.25)&&(rng()<.66||!any(tr)&&!any(sv))&&pick('be',perfect?'pp':future?'base':past?(sing?'was':'were'):cop);
    if(be&&rng()<.64&&quality())return true;
    if(be&&rng()<.42&&pick(tr,'pp'))return true;
    const t=be?'ing':tense;
    if(n===7&&m.active&&pick(x=>x.frames.includes('frame.svoo'),t))return pick(pron,'object')&&np();
    if(any(tr)&&rng()<.72){
     const a=pick(tr,t);
     if(!np())return;
     if(a==='make'&&rng()<.8)quality();
     else if(['see','make','have'].includes(a))pick(sv,rng()<.5?'present':'ing');
     return true;
    }
    if(pick(sv,t)){pick('fast')||(n>=28&&pick('again'));return true;}
    return be&&!!(quality()||np());
   }
   if(n===48&&locked&&cycle%5===0){
    if(rng()<.5){
     if(!pick('be','ing')||!(pick(adj)||pick(noun,'plural')))continue;
     commas.push({kind:'COMMA',gapIndex:seq.length});
    }
    if(!pick(noun,'plural')||!(pick('that')||pick('which')))continue;
    if(!(pick(sv,'past')||pick('be','were')&&(quality()||pick(noun,'plural'))||pick(tr,'past')&&np()))continue;
    if(!((pick('be','were')&&quality())||(pick(tr,'past')&&np())||pick(sv,'past')))continue;
    candidate(seq,commas,8);
   }else if(n===47&&difficulty===2&&has('will')&&cycle%4===0){
    if(!pick('have','ing')||!pick(noun,'plural'))continue;
    commas.push({kind:'COMMA',gapIndex:seq.length});
    if(!pick(pron,'subject')||!pick('will','would')||!(pick('be','base')&&quality()||pick(sv,'present')||pick(tr,'present')&&np()))continue;
    candidate(seq,commas,8);
   }else if(n>=48&&cycle%5===0){
    if(!pick('be','ing')||!(rng()<.65?pick(noun,'plural'):pick(adj)))continue;
    commas.push({kind:'COMMA',gapIndex:seq.length});
    if(!clause())continue;
    candidate(seq,commas,8);
   }else if(n===48&&locked&&cycle%4===0){
    if(!(pick(pron,'subject')||pick(noun,'plural'))||!pick('make','past')||!(pick(pron,'object')||pick(noun,'plural'))||!quality())continue;
    candidate(seq,[],10);
   }else if(n===48&&locked&&cycle%3===0){
    if(rng()<.55&&pick('be','ing')){if(!pick(noun,'plural'))continue;commas.push({kind:'COMMA',gapIndex:seq.length});}
    if(!pick(noun,'plural')||!pick(pron,'subject')||!pick(tr,'past'))continue;
    if(!((pick('be','were')&&quality())||(pick(tr,'past')&&np())||pick(sv,'past')))continue;
    candidate(seq,commas,8);
   }else if(n>=28&&n!==37&&cycle%2===0){
    if(!(pick(tr,'ing')&&(pick(pron,'object')||pick(noun,'plural'))))continue;
    commas.push({kind:'COMMA',gapIndex:seq.length});
    if(n===47&&has('will')){
     if(!np(true)||!pick('will','would'))continue;
     if(!((pick('be','base')&&quality())||pick(sv,'present')||pick(tr,'present')&&np()))continue;
    }else if(!clause())continue;
    candidate(seq.slice(),commas,4);
    if(pick('and')||pick('because')){if(!clause())continue;}
    else if(pick(x=>x.pos==='PREPOSITION')){if(!np())continue;}
   }else if(n>=38&&cycle%3===0){
    if(!(pick(pron,'subject')||pick(noun,'plural')))continue;
    if(!pick(x=>['see','like','think'].includes(x.key),'past'))continue;
    pick('that');if(!clause())continue;
   }else if(n===27&&cycle%3===0){
    if(!(pick(pron,'subject')||pick(noun,'plural')))continue;
    if(rng()<.72){
     if(!pick(tr,'past')||!(pick('more')||pick('most'))||!pick(noun,'plural'))continue;
    }else if(!pick(sv,'past'))continue;
    candidate(seq.slice());
    pick('twice');
   }else if(n===27&&cycle%3===1){
    const x=np(true);if(!x||!pick('be',(x==='i'||['he','she','it'].includes(x)?'was':'were')))continue;
    pick('twice');if(!pick('as')||!pick(adj)||!pick('as')||!(pick(pron,'object')||pick(noun,'plural')))continue;
   }else if(n===47&&m.threads&&has('will')&&rng()<.8){
    if(!pick(tr,'ing')||!np())continue;
    commas.push({kind:'COMMA',gapIndex:seq.length});
    if(!np(true)||!pick('will','would'))continue;
    if(!((pick('be','base')&&quality())||pick(sv,'present')||pick(tr,'present')&&np()))continue;
   }else if(n===37&&locked&&rng()<.85){
    if(!pick(noun,'plural')||!(pick('that')||pick('which')||pick('who'))||!pick(sv,rng()<.85?'past':'present')||!pick(tr,rng()<.8?'past':'present')||!pick(noun,'plural'))continue;
    const pronoun=pick(pron,'subject');
    if(!pronoun||!pick(tr,rng()<.85?'past':['she','he','it'].includes(pronoun)?'third':'present'))continue;
   }else{
    if(!clause())continue;
    if(n>=38&&pick('that')){if(!clause())continue;}
    if(n>=28&&rng()<.5)pick('again');
    if(n===27)pick('twice');
    candidate(seq.slice());
    if(pick('and')||pick('because')){if(!clause())continue;}
    else if(any(noun)&&pick(x=>x.pos==='PREPOSITION')){if(!np())continue;}
   }
   candidate(seq,commas);
  }
  const sorted=[...proposals.values()].sort((a,b)=>b.priority-a.priority);
  for(const {slots,punctuation} of sorted.slice(0,goal?26:10)){
   const sentenceSnapshot=createSentenceSnapshot(slots.map(x=>({...x,formId:x.selection.formId})),ci,{registry:reg,languageVersion:reg.languagePolicyVersion??reg.version,punctuation});
   const analysis=analyzeSentence(sentenceSnapshot,reg);
   if(analysis.status!=='VALID'||analysis.credit?.grade!=='FULL')continue;
   const cards=slots.map(x=>{const id=x.cardInstanceId,def=reg.cardById[ci[id].cardDefId];return {...ci[id],baseScore:def.baseScore,rarity:def.rarity,displayCategory:def.displayCategory};});
   const r=resolveAttack({analysis,cards,attackId:'candidate',equippedRunes:owned,enemy:b.enemyState,stage:stageForRun(s),wordPolishPolicy:s.wordPolishPolicy,comboEligibility:comboEligibility(s),temporaryCardMeta:b.temporaryCardMeta??{},policyVersion:s.version,sentenceSnapshot});
   if(!r.accepted||!r.finalPower)continue;
   const after=r.bossStateAfter;
   const advance=!goal&&(![7,17].includes(n)||!m.active||!after.active)||r.killed||n===49&&after.completedRuneSeals>m.completedRuneSeals||n===12&&r.actualHpLoss||n===37&&(after.unlocked||JSON.stringify(after.roleEvidence)!==JSON.stringify(m.roleEvidence))||n===47&&JSON.stringify(after.threads)!==JSON.stringify(m.threads)||n===48&&after.layersRemaining<m.layersRemaining||n===27&&after.crystalsRemaining<m.crystalsRemaining;
   const merit=(n===47&&after.threads?.COUNTERFACTUAL?2e8:0)+ +!!advance*1e8+(n===27?(m.crystalsRemaining-after.crystalsRemaining)*1e6:0)+r.finalPower;
   if(!best||merit>best.merit)best={advance,merit,slots,punctuation,r};
   if(r.killed)break;
  }
  if(!best||!best.advance||n===27&&m.crystalsRemaining>=4&&available.filter(id=>key(id)==='as').length===2&&m.crystalsRemaining-best.r.bossStateAfter.crystalsRemaining<2||n===47&&m.threads&&!Object.values(m.threads).some(Boolean)&&best.r.bossStateAfter?.threads&&!Object.values(best.r.bossStateAfter.threads).every(Boolean)&&b.exchangesRemaining>2&&difficulty===2||n===12&&m.activePhase===2&&!best.r.killed||!goal&&!best.r.killed&&remaining>=2&&(n===42&&best.r.finalPower<2200||best.r.finalPower*remaining<b.enemyState.hp*1.65)){
   const kept=new Set((goal&&plan&&n!==12?plan.chosen:best?.slots??[]).map(x=>x.cardInstanceId));

   if(n===47&&difficulty===2)for(const i of available)if(['will','have'].includes(key(i)))kept.add(i);
   if(n===48&&locked){
    for(const id of available)if(key(id)==='that')kept.add(id);
   }
   if(n===42){
    for(const id of available)if(['that','see','like','think','have'].includes(key(id)))kept.add(id);
   }
   if(n===27&&trial%3!==1){
    kept.clear();
    for(const goal of ['as','as','twice','be','ADJECTIVE','PRONOUN','NOUN','more','too']){
     const i=available.find(i=>!kept.has(i)&&(key(i)===goal||comp.get(i).pos===goal));if(i)kept.add(i);
    }
   }
   let toss=b.handIds.filter(id=>!(n===17&&key(id)==='and')&&!(n===7&&m.active&&['make','give'].includes(key(id)))&&(!kept.has(id)||n!==12&&!locked&&n!==27&&n!==42&&!['and','because','have','will','be','very'].includes(key(id)))&&!(n===12&&(key(id)==='will'||!best&&comp.get(id)?.pos==='PRONOUN')));
   if(trial&&toss.length>2&&rng()<.8)toss.splice(1+Math.floor(rng()*(toss.length-1)));
   if(b.exchangesRemaining&&toss.length){
    act('EXCHANGE',{cardIds:toss});continue;
   }
   if(remaining>1&&room>0){act('PREPARE',{confirmed:true});continue;}
   if(!best){act('PREPARE',{confirmed:true});continue;}
  }
  for(const [i,{cardInstanceId:cardId,selection:{formId}}]of best.slots.entries()){
   act('ADD_CARD',{cardId});act('SET_FORM',{cardId,formId});
   if(i+1===best.punctuation[0]?.gapIndex)act('SET_COMMA',{afterCardInstanceId:cardId});
  }
  const r=act('SUBMIT').resolution;
  assert.equal(r.finalPower,best.r.finalPower);
  const text=r.sentenceSnapshot.orderedTokens.map((t,i)=>t.surface+(best.punctuation[0]?.gapIndex===i+1?',':'')).join(' ');
  info('attack',n,text,r.finalPower,r.actualHpLoss,r.killed);
  results.push({n,text,gear:owned.map(r=>r.runeId.slice(5)+r.level),runes:r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId.slice(5)),power:r.finalPower,hp:r.enemyHpBefore,loss:r.actualHpLoss,killed:r.killed,turn:b.turnIndex,breakthrough:r.resistanceResult?.breakthrough});
  act('FINISH_PRESENTATION',{attackId:r.attackId});
 }
 }finally{save();}
 throw Error('no finish');
}
for(const d of [1,2])for(const {id} of STARTER_DECKS){
 if(process.argv[2]&&!process.argv[2].split(',').includes(id+d))continue;
 if(!pilot(id,d,process.argv[3]??'school-7'))process.exitCode=1;
}
