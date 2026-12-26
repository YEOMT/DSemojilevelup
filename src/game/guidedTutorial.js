import {hasPartialCredit} from '../data/betaPolicy.js';
import {validateStarterDeck} from './deck.js';
import {STARTER_DECK_POLICY,starterDeckById,starterRunes} from '../data/starterDecks.js';
import {getEncounter} from '../data/stages.js';
import {hasPlayFeedback,COMBAT_FIRST_TUTORIAL} from '../data/playFeedbackPolicy.js';
import {clone} from '../contracts.js';
import {registry,registryForVersion} from '../data/language/index.js';
import {assertRng} from './rng.js';
import {createStream} from './rng.js';

export const COMBAT_FIRST_STEPS=Object.freeze([1,2,3,4,5,7,8,9,10,11,12,13,20,21,22,23,24,25,29,31]);
export const isCombatFirst=run=>run?.tutorialSession?.policy===COMBAT_FIRST_TUTORIAL;
export const GUIDED_VERSION='0.2.1';
export const TUTORIAL_CARDS=Object.freeze(['be','happy','run','really','small','good','i','he','very','fast','run','book','a','be','you','they','like','go','come','give','show','dog','cat','music','friend','the','in','with'].map(x=>`card.${x}`));
// Only new practice sessions follow this path. Never reinterpret a saved cue.
const MUSIC_LESSON='music.1';
const musicCards=Object.freeze(TUTORIAL_CARDS.map((card,i)=>({
 0:'card.i',1:'card.like',2:'card.music',6:'card.she',16:'card.be',23:'card.happy'
})[i]??card));
export const isMusicLesson=run=>run?.tutorialSession?.lesson===MUSIC_LESSON;
const lessonCards=run=>isMusicLesson(run)?musicCards:TUTORIAL_CARDS;
export const tutorialCardId=index=>`tutorial.021.${String(index).padStart(2,'0')}`;
export const isGuided=run=>run?.tutorialSession?.active===true;
const parkedKeys=run=>['activeCardIds','cardInstances','vocabulary','rng','openingFrames','stats',
 ...(run.config.starterDeckPolicy===STARTER_DECK_POLICY?['runes']:[])];
export function installTutorial(run,previous=null){
 const parked=previous?.parked??Object.fromEntries(parkedKeys(run).map(key=>[key,clone(run[key])]));
 if(parked.runes)run.runes=starterRunes('traveler');
 const attempt=(previous?.attempt??0)+1;
 run.tutorialSession={...((previous?previous.policy===COMBAT_FIRST_TUTORIAL:hasPlayFeedback(run))?{policy:COMBAT_FIRST_TUTORIAL}:{}),version:GUIDED_VERSION,active:true,attempt,sessionId:`${run.runId}:tutorial:${attempt}`,step:1,completedSteps:[],panel:null,selectedIds:[],attackId:null,attackCount:0,parked,drawStream:createStream(`${run.config.seed}:tutorial`)};
 if(previous?previous.lesson===MUSIC_LESSON:hasPartialCredit(run))
  run.tutorialSession.lesson=MUSIC_LESSON;
 const deck=lessonCards(run);
 run.activeCardIds=deck.map((_,i)=>tutorialCardId(i));
 run.cardInstances=Object.fromEntries(deck.map((cardDefId,i)=>{if(!registry.cardById[cardDefId])throw Error(`Missing tutorial card ${cardDefId}`);const instanceId=tutorialCardId(i);return[instanceId,{instanceId,cardDefId,polishLevel:0,specialEffectId:null}];}));
 run.vocabulary={...clone(parked.vocabulary),encounteredLexemeIds:[...new Set(deck.map(id=>registry.cardById[id].lexemeId))]};
 run.tutorial.visible=false;
}
export function tutorialPiles(run){return{handIds:run.activeCardIds.slice(0,6),drawIds:run.activeCardIds.slice(6),sentenceSlots:[],discardIds:[],openingTrace:{frameId:null,kind:'FIXED_GUIDED_0.2.1'}};}
export function restoreTutorialDeck(run){
 const t=run.tutorialSession;
 for(const[key,value]of Object.entries(t.parked))run[key]=clone(value);
 const c=run.combat;c.handIds=[];c.sentenceSlots=[];c.discardIds=[];c.drawIds=[...run.activeCardIds];
 t.active=false;t.step=32;t.completedSteps.push(31);delete t.parked;
}
const id=tutorialCardId;
const expectedActions={2:['ADD_CARD',0,0],3:['ADD_CARD',1,1],4:['RETURN_CARD',1],5:['ADD_CARD',1,1],9:['ADD_CARD',6,2],10:['REORDER_SENTENCE',6,0],22:['ADD_CARD',10,1]};
const musicActions={...expectedActions,4:['ADD_CARD',2,2],5:['RETURN_CARD',0]};
const ackSteps=new Set([1,6,13,18,19,30,31]);
export const tutorialPanel=step=>({14:'discard',15:'deck',16:'draw',17:'dictionary'})[step];
/** Pure guard. Every action, including UI-only evidence, identifies its current cue. */
export function guidedAllowed(run,cmd){
 if(!isGuided(run))return true;
 const t=run.tutorialSession,s=t.step,c=run.combat;
 if(cmd.type==='START_BATTLE')return run.status==='STAGE_INTRO';
 if(cmd.type==='SKIP_TUTORIAL')return cmd.sessionId===t.sessionId&&cmd.expectedRevision===run.revision&&typeof cmd.commandId==='string'&&cmd.confirmed===true;
 if(['TUTORIAL_RESTART','TUTORIAL_EXIT'].includes(cmd.type))return cmd.sessionId===t.sessionId&&cmd.confirmed===true;
 if(cmd.type==='FINISH_PRESENTATION')return cmd.attackId===t.attackId&&[12,29].includes(s);
 if(cmd.sessionId!==t.sessionId||cmd.cueId!==`T${String(s).padStart(2,'0')}`)return false;
 if(cmd.type==='TUTORIAL_ACK')return isCombatFirst(run)?[1,13,31].includes(s):ackSteps.has(s);
 if([26,27,28].includes(s))return cmd.type==='TUTORIAL_GATE_ACK'&&cmd.attackId===t.attackId;
 if(tutorialPanel(s))return cmd.kind===tutorialPanel(s)&&(cmd.type==='TUTORIAL_PANEL_OPEN'?!t.panel:cmd.type==='TUTORIAL_PANEL_CLOSE'&&t.panel===cmd.kind);
 const exchangeId=id(isMusicLesson(run)?0:2);
 if(s===7)return cmd.type==='TUTORIAL_SELECT'&&cmd.cardId===exchangeId&&c.handIds.includes(exchangeId);
 if(s===8)return cmd.type==='EXCHANGE'&&cmd.cardIds?.length===1&&cmd.cardIds[0]===exchangeId&&t.selectedIds[0]===exchangeId;
 if(s===11||s===25)return cmd.type==='SUBMIT';
 if(s===20){const at=c.sentenceSlots.length;return cmd.type==='ADD_CARD'&&at<3&&cmd.cardId===id([7,8,9][at])&&(cmd.index??at)===at;}
 if(s===21)return cmd.type==='PREPARE';
 if(s===23)return cmd.type==='TUTORIAL_FORM_OPEN'&&cmd.cardId===id(10);
 if(s===24)return cmd.cardId===id(10)&&(cmd.type==='TUTORIAL_FORM_OPEN'||cmd.type==='SET_FORM'&&cmd.formId==='form.run.third');
 const action=(isMusicLesson(run)?musicActions:expectedActions)[s];return Boolean(action&&cmd.type===action[0]&&cmd.cardId===id(action[1])&&(action[2]===undefined||(cmd.index??c.sentenceSlots.length)===action[2]));
}
export function recordGuided(run,cmd){
 const t=run.tutorialSession;if(!t?.active)return;
 if(cmd.type==='TUTORIAL_PANEL_OPEN'){t.panel=cmd.kind;return;}
 if(cmd.type==='START_BATTLE'||cmd.type==='TUTORIAL_FORM_OPEN'&&t.step===24)return;
 if(cmd.type==='TUTORIAL_SELECT')t.selectedIds=[cmd.cardId];
 if(cmd.type==='EXCHANGE')t.selectedIds=[];
 if(cmd.type==='TUTORIAL_PANEL_CLOSE')t.panel=null;
 if(cmd.type==='SUBMIT'){t.attackId=run.combat.pendingAttackId;t.attackCount++;}
 if(t.step===20&&run.combat.sentenceSlots.length<3)return;
 t.completedSteps.push(t.step);t.step=isCombatFirst(run)?COMBAT_FIRST_STEPS[COMBAT_FIRST_STEPS.indexOf(t.step)+1]:t.step+1;
}
export function tutorialCommand(run,command){const t=run.tutorialSession;return isGuided(run)?{...command,sessionId:t.sessionId,cueId:`T${String(t.step).padStart(2,'0')}`,expectedRevision:run.revision}:command;}

/** Stored tutorial starts are deterministic plain data, not a profile-dependent re-roll. */
export function validateTutorial(run){
 const t=run.tutorialSession;if(!t)return true;
 if(t.policy!==undefined&&(!isCombatFirst(run)||!hasPlayFeedback(run)))throw Error('Invalid tutorial policy');
 const fail=()=>{throw Error('잘못된 고정 튜토리얼 저장입니다.');};
 if(t.lesson!==undefined&&(!isMusicLesson(run)||!hasPartialCredit(run)||!isCombatFirst(run)))fail();
 if(!['0.2.1','0.2.2','0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)||t.version!==GUIDED_VERSION||!Number.isInteger(t.attempt)||t.attempt<1||t.sessionId!==`${run.runId}:tutorial:${t.attempt}`)fail();
 if(!t.active&&t.endReason==='SKIPPED'){if(t.step<1||t.step>31||t.parked||t.skipReceipt!==`${t.sessionId}:skip`||run.activeCardIds.some(x=>x.startsWith('tutorial.021.')))fail();return true;}
 if(!t.active){if(t.step!==32||t.parked||run.activeCardIds.some(x=>x.startsWith('tutorial.021.')))fail();return true;}
 if(run.progress.battleNumber!==1||run.progress.stageId!=='stage.01'||!Number.isInteger(t.step)||t.step<1||t.step>31||run.runes.orderedInstanceIds.length||!t.parked)fail();
 if(run.activeCardIds.join('|')!==TUTORIAL_CARDS.map((_,i)=>id(i)).join('|'))fail();
 for(const [i,def]of lessonCards(run).entries()){const card=run.cardInstances[id(i)];if(card?.cardDefId!==def||card.polishLevel!==0)fail();}
 const parkedRegistry=run.vocabularyPolicy?registryForVersion(run):registry;
 const p=t.parked;
 const loadout=run.config.starterDeckPolicy===STARTER_DECK_POLICY;
 const starter=loadout?starterDeckById(run.config.starterDeckId):null;
 if(loadout&&!starter||Object.keys(p).some(key=>!parkedKeys(run).includes(key)))fail();
 const size=starter?.size??28;
 if(p.activeCardIds.length!==size||new Set(p.activeCardIds).size!==size||p.activeCardIds.some(x=>!p.cardInstances[x]||x.startsWith('tutorial.021.')))fail();
 assertRng(p.rng);
 if(run.vocabularyPolicy&&!validateStarterDeck(p,{version:run.contentVersions.generator,mode:run.config.vocabularyMode,starterDeckId:starter?.id}).valid)fail();
 if(starter){
  if(JSON.stringify(p.runes)!==JSON.stringify(starterRunes(starter.id)))fail();
  const roles=run.generationTrace?.slotRoles;
  if(roles?.length!==size||p.activeCardIds.some((id,i)=>{
   const c=p.cardInstances[id];
   return roles[i].cardDefId!==c.cardDefId||(roles[i].polishLevel??0)!==c.polishLevel;
  }))fail();
 }else if(Object.keys(p.cardInstances).length!==28||p.activeCardIds.some(x=>{const c=p.cardInstances[x];return c.instanceId!==x||!(run.vocabularyPolicy?parkedRegistry.cardById[c.cardDefId]?.runtimeReady:parkedRegistry.cardById[c.cardDefId]?.starterEligible)||c.polishLevel!==0||c.specialEffectId!==null;}))fail();
 if(p.openingFrames.length||p.stats.attacks!==0||!Array.isArray(p.vocabulary.encounteredLexemeIds))fail();
 if(JSON.stringify(run.rng)!==JSON.stringify(p.rng))fail();
 const expected=isCombatFirst(run)?COMBAT_FIRST_STEPS.slice(0,COMBAT_FIRST_STEPS.indexOf(t.step)):Array.from({length:t.step-1},(_,i)=>i+1);
 if(isCombatFirst(run)&&!COMBAT_FIRST_STEPS.includes(t.step)||!Array.isArray(t.completedSteps)||JSON.stringify(t.completedSteps)!==JSON.stringify(expected))fail();
 if(t.step===1&&run.combat){
  if(t.attackCount!==0||t.attackId!==null||t.lastAttack||t.selectedIds?.length||t.panel!==null||JSON.stringify(t.drawStream)!==JSON.stringify(createStream(`${run.config.seed}:tutorial`)))fail();
  const expected=tutorialPiles(run);
  for(const key of ['handIds','drawIds','sentenceSlots','discardIds'])if(JSON.stringify(run.combat[key])!==JSON.stringify(expected[key]))fail();
  const hp=getEncounter('stage.01',0,run.version,run.playFeedbackPolicy,run.config).hp;
  if(run.combat.enemyState.hp!==hp||run.combat.turnsRemaining!==6||run.combat.exchangesRemaining!==1)fail();
 }
 return true;
}
