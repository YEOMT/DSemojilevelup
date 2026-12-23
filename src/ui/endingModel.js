import {cardParts} from './partsOfSpeech.js';
import {stageForRun,roundsForRun} from '../data/stages.js';
import {cardDefinition} from '../data/cardCatalog.js';
import {registryForVersion} from '../data/language/index.js';
import {monsterAssetFor,SCENE_ASSETS} from '../services/sceneAssets.js';
import {stageDisplayName,enemyDisplayName} from './displayText.js';

// Reviewed original idle art only. These flags never affect combat or saved state.
export const PARADE_FLIPS=Object.freeze({"enemy.stage1.01":false,"enemy.stage1.02":false,"boss.stage1":true,"enemy.stage2.01":true,"enemy.stage2.02":false,"enemy.stage2.03":false,"boss.stage2":true,"enemy.stage3.01":false,"enemy.stage3.02":true,"enemy.stage3.03":false,"enemy.stage3.04":false,"boss.stage3":false,"enemy.stage4.01":false,"enemy.stage4.02":false,"enemy.stage4.03":false,"enemy.stage4.04":true,"boss.stage4":false,"enemy.stage5.01":true,"enemy.stage5.02":false,"enemy.stage5.03":false,"enemy.stage5.04":true,"boss.stage5":true,"enemy.stage6.01":true,"enemy.stage6.02":false,"enemy.stage6.03":false,"enemy.stage6.04":false,"boss.stage6":true,"enemy.stage7.01":false,"enemy.stage7.02":false,"enemy.stage7.03":false,"enemy.stage7.04":true,"boss.stage7":false,"enemy.stage8.01":false,"enemy.stage8.02":true,"enemy.stage8.03":true,"enemy.stage8.04":false,"boss.stage8":true,"enemy.stage9.01":false,"enemy.stage9.02":true,"enemy.stage9.03":true,"enemy.stage9.04":true,"boss.stage9":true,"enemy.stage10.01":true,"enemy.stage10.02":false,"enemy.stage10.03":true,"enemy.stage10.04":true,"boss.stage10":false,"boss.final.surface":false,"boss.final.deep":false,"boss.final.universal":false});
const CATEGORIES=['NOUN','VERB','ADJECTIVE','ADVERB','PRONOUN','DETERMINER','PREPOSITION','FUNCTION','OPERATION'];
const RARITIES=['COMMON','UNCOMMON','RARE'];

/** Permanent physical copies; missing legacy definitions retain a readable place. */
export function endingPermanentDeck(run){
 const rows=[],seen=new Set();let registry;
 try{registry=registryForVersion(run);}catch{}
 for(const [order,id]of (run?.activeCardIds??[]).entries()){
  if(seen.has(id))continue;seen.add(id);const instance=run.cardInstances?.[id];if(!instance||instance.temporary)continue;
  let definition;try{definition=cardDefinition(instance,run);}catch{}
  if(definition?.cardKind==='OBSTACLE')continue;
  const operation=definition?.cardKind==='OPERATION',lex=registry?.lexemeById[definition?.lexemeId];
  const category=operation?'OPERATION':definition?.displayCategory??lex?.pos??'FUNCTION';
  rows.push(Object.freeze({id,cardDefId:instance.cardDefId,order,category,kind:operation?'OPERATION':'WORD',
   surface:operation?definition.nameKo:lex?.lemma??instance.cardDefId?.replace(/^card\./,'')??'카드',
   parts:lex?cardParts(lex,definition.secondaryLexemeIds?.map(k=>registry.lexemeById[k])):[],
   rarity:definition?.rarity??'COMMON',polish:instance.polishLevel??0,fallback:!definition,
  }));
 }
 return Object.freeze(rows.sort((a,b)=>{
  const category=x=>{const n=CATEGORIES.indexOf(x);return n<0?7:n;};
  return category(a.category)-category(b.category)||RARITIES.indexOf(a.rarity)-RARITIES.indexOf(b.rarity)||a.polish-b.polish||a.order-b.order;
 }));
}

export function buildEndingModel(run,{playerName}={}){
 const stages=[],actors=[];
 for(const stageId of [...Array.from({length:10},(_,i)=>`stage.${String(i+1).padStart(2,'0')}`),'stage.final']){
  const context={...run,progress:{...run?.progress,stageId}};
  let stage,rounds;try{stage=stageForRun(context);rounds=roundsForRun(context);}catch{continue;}
  const stageIndex=stages.length,name=stageDisplayName(stage),background=SCENE_ASSETS[stageId]?.entry??SCENE_ASSETS[stageId]?.combat;
  stages.push(Object.freeze({id:stageId,name,background,index:stageIndex}));
  for(const [localIndex,enemy]of rounds.entries()){
   const enemyId=enemy.enemyId,art=monsterAssetFor(enemyId),number=enemy.battleNumber??actors.length+1;
   actors.push(Object.freeze({enemyId,battleNumber:number,stageId,stageIndex,stageName:name,name:enemyDisplayName({...enemy,battleNumber:number}),
    idle:art?.idle,bounds:art?.bounds?Object.freeze([...art.bounds]):null,flipX:PARADE_FLIPS[enemyId]===true,icon:enemy.emoji??'✦',localIndex,stageCount:rounds.length}));
  }
 }
 const cards=endingPermanentDeck(run),cardRows=cards.length>48?2:1;
 // Extra space for unusually large permanent decks, without shrinking their words.
 const paradeDuration=Math.max(66000,Math.ceil(cards.length/cardRows)*1500+12000);
 return Object.freeze({stages:Object.freeze(stages),actors:Object.freeze(actors),cards,cardRows,paradeDuration,
  playerName:String(playerName??run?.finale?.clearRecord?.displayName??run?.config?.displayName??'').trim()||'여행자'});
}

/** Constant horizontal pace: t=0 is wholly to the right, t=1 wholly to the left. */
export function paradePosition(time,center,duration,width,bodyWidth){
 const progress=(time-(center-duration/2))/duration;
 return {progress,x:(width+bodyWidth)*(1-progress)-bodyWidth/2,visible:progress>=0&&progress<=1};
}
export function actorCenter(actor,total,stageCount){const margin=Math.min(3000,total*.1),segment=(total-margin*2)/stageCount;return margin+(actor.stageIndex+(actor.localIndex+.5)/actor.stageCount)*segment;}
export function actorBodySize(actor,width,height,reduced=false){
 const b=actor.bounds??[100,100,0,0,100,100],bodyWidth=Math.max(1,b[4]-b[2]),bodyHeight=Math.max(1,b[5]-b[3]);
 const cap=reduced?Math.max(1,width/actor.stageCount-8):Math.max(80,width*(width<600?.48:.28));
 const unit=Math.min(Math.max(20,height*.78)/bodyHeight,cap/bodyWidth)*(reduced?1:.82);
 return {width:bodyWidth*unit,height:bodyHeight*unit,unit};
}
/** One horizontal velocity prevents differently sized bodies catching each other. */
export function actorParadeMotion(actors,total,stageCount,width,height){
 const bodies=actors.map(actor=>({enemyId:actor.enemyId,center:actorCenter(actor,total,stageCount),...actorBodySize(actor,width,height)}));
 let speed=(width+Math.max(0,...bodies.map(body=>body.width)))/Math.min(6000,total*.16);
 // Reserve one extra pixel so fractional layout rounding still leaves twelve.
 for(let i=1;i<bodies.length;i++)speed=Math.max(speed,((bodies[i-1].width+bodies[i].width)/2+13)/(bodies[i].center-bodies[i-1].center));
 speed=Math.ceil(speed*1e6)/1e6;
 return new Map(bodies.map(body=>[body.enemyId,{...body,travel:(width+body.width)/speed}]));
}
export function cardCenter(index,count,total,rows=1){const margin=Math.min(6000,total*.18),columns=Math.ceil(count/rows),column=Math.floor(index/rows);return margin+(column+.5)/Math.max(1,columns)*(total-margin*2);}

/** Keep the existing clock and readable cards; shorten their transit on narrow screens. */
export function cardParadeLayout(width,height,count,total,rows=1){
 const w=Math.min(width<600?92:112,Math.max(70,width/6)),rowGap=8;
 const h=Math.min(Math.max(0,(height-rowGap*rows)/rows),width<600?100:120);
 const margin=Math.min(6000,total*.18),interval=(total-margin*2)/Math.max(1,Math.ceil(count/rows));
 // Horizontal speed × adjacent centre time must leave at least eight CSS pixels.
 // The first/last centres have an extra half-interval. Spend it on screen
 // for sparse decks, leaving room for complete entry and exit at the edges.
 const travel=Math.min(2*margin+interval-100,total*.3,Math.max(1,Math.floor((width+w)*interval/(w+9))));
 return {width:w,height:h,rowGap,travel};
}
