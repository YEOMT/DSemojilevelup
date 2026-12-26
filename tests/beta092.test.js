import test from 'node:test';
import {as098} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {choose,start,submit} from './helpers/grammar0244.js';
import {assignedLibrary,assignPiles,checked} from './helpers/library-state.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
import {getEncounter} from '../src/data/stages.js';
import {createRewardOffer,resolveReward,validRegionalOffer} from '../src/game/rewards.js';
import {verbNotes} from '../src/ui/partsOfSpeech.js';
import {dropRows,sentenceDrop} from '../src/ui/cardDrop.js';

const combinations=[["I","the old book","the student","a good dream","they","the teacher"],["We","a new game","the teacher","a bad dream","you","my teacher"],["They","the book","my teacher","a very good dream","we","my student"],["You","the picture","my student","the dream","I","the student"],["The students","a book","the friend","a dream","my friends","my friend"]];
function variants([s,n,person,d,o,p]){
 return [
  [s+' dream '+d,s+' dreams '+d,s+' dream '+n],
  [s+' like '+n+' that '+o+' dream of',s+' like '+n+' that '+o+' dream',s+' like '+n+' that '+o+' dream of it'],
  [s+' see '+n+' that '+o+' look at',s+' sees '+n+' that '+o+' look at',s+' see '+n+' that '+o+' look at it'],
  [s+' know '+person+' that '+o+' want to be like',s+' knows '+person+' that '+o+' want to be like',s+' know '+person+' that '+o+' want to be like him'],
  [s+' like '+n+' that '+o+' think she wants to read',s+' likes '+n+' that '+o+' think she wants to read',s+' like '+n+' that '+o+' think she wants to read it'],
  [s+' like '+n+' because '+o+' went to school',s+' like '+n+' because '+o+' went school',s+' like '+n+' because '+o+' went to to school'],
  ['What did '+o+' say he wants to make','What did '+o+' say he want to make','What did '+o+' say he wants to make it'],
  [s+' help '+p+' that '+o+' think likes music',s+' help '+p+' that '+o+' think like music',s+' help '+p+' that '+o+' think he likes music']
 ];
}
for(const row of combinations)test('092 / physical form contrasts '+row.join(' · '),()=>{
 for(const [full,part,bad] of variants(row)){
  assert.equal(choose(full).analysis.status,'VALID',full);
  assert.equal(choose(part).analysis.status,'VALID_WITH_ISSUES',part);
  assert.notEqual(choose(bad).analysis.status,'VALID',bad);
 }
});

test('092 / morphology and missing PP evidence are disjoint, only an expressed link releases the shield',()=>{
 for(const shown of [true,false])for(const of of [true,false]){
  const c=start(),s=c.getState();
  s.progress={stageId:'stage.04',roundIndex:4,battleNumber:17,contentBoundary:null};
  s.runes.slotLimit=4;s.milestoneIds=['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR'];
  s.combat=null;c._beginBattle(s);c._state=s;
  const text='He will have '+(shown?'shown':'show')+' you the really honest purpose that people dream'+(of?' of':'');
  const {r}=submit(text);
  const slots=r.sentenceSnapshot.orderedTokens.map(t=>{
   const instanceId=t.cardInstanceId;
   s.cardInstances[instanceId]={instanceId,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null};
   s.activeCardIds.push(instanceId);
   return {cardInstanceId:instanceId,selection:t.selectionId};
  });
  assignPiles(c,{sentence:slots});
  const shield=checked(c,{type:'SUBMIT'}).resolution;
  assert.equal(shield.status,r.status);
  const codes=r.analysis.issues.map(i=>i.code);
  assert.equal(codes.length,+!shown + +!of);
  assert.equal(codes.includes('AUXILIARY_FORM_REQUIRED'),!shown);
  assert.equal(codes.includes('MISSING_GOVERNED_PREPOSITION'),!of);
  assert.equal(r.analysis.mainFrameId,'frame.svoo');
  assert.equal(shield.bossEffects.some(e=>e.id==='boss.skyShield.release'),of);
  assert.equal(r.analysis.grammarHits.some(h=>h.id.includes('TIME.PERFECT')),shown);
  assert.ok(r.actualHpLoss>0);
 }
});
test('092 / auxiliaries in the actual VP chain',()=>{
 for(const [text,pattern] of [
  ['I have a book',/본동사/],['I have read a book',/완료 조동사/],['I am happy',/연결동사/],
  ['I am reading',/진행 조동사/],['I do my work',/본동사/],['Do you work?',/의문문 조동사/],
  ['I have to go',/의무/],['He will have shown you a book',/동사원형 have.*과거분사 shown/],
  ['She can run',/동사원형 run/]]){
  const {r}=submit(text);
  assert.match(verbNotes({...r.analysis,sentenceSnapshot:r.sentenceSnapshot}).join(' '),pattern);
 }
 assert.equal(submit('She can runs').r.analysis.status,'VALID_WITH_ISSUES');
});
test('092 / library turn, actual on-screen identity guard, one application and no false target',()=>{
 for(const [text,goal] of [['I feel what people think',true],['I know what people think',true],
  ['I like what you make',true],['What you make is important',true],['What do people think?',false],
  ['I run',false],['I know what she',false]]){
  const {c,slots}=assignedLibrary({version:'0.14.0',sentences:[text]});
  assignPiles(c,{sentence:slots[0]});
  const before=c.getState();
  const displayedCards=slots[0].map(x=>({id:x.cardInstanceId,form:x.selection}));
  const stale=c.dispatch({type:'SUBMIT',displayedCards});
  assert.equal(stale.refreshBoard,true);assert.deepEqual(c.getState(),before);
  const r=checked(c,{type:'SUBMIT'}).resolution;
  const evidence=libraryTargetEvidence(r.analysis);
  assert.deepEqual(evidence.map(e=>e.kind),goal?[text==='I know what people think'?'NOMINAL_QUESTION':'NOMINAL_WHAT']:[],text);
  assert.equal(r.scoreTimeline.filter(t=>t.phase==='REGION').length,Number(goal),text);
  if(goal)assert.equal(r.status,'VALID');
  checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  const s=c.getState(),turn=s.combat.libraryTurnEnds.at(-1);
  assert.equal(turn.hpAfterTurnEnd,goal?turn.hpAfterAttack:Math.min(3000,turn.hpAfterAttack+1000));
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
  assert.deepEqual(c.getState(),s);
  assert.ok(validateRunState(s,registryForVersion(s)));
 }
});
test('092 / 22–24 physical words score and a depth limit leaves all 24 cards untouched',()=>{
 const tail=' and you know who she plays games with and I know what he likes to read';
 const sentences=['I know who you play games with'+tail.replace('plays games','plays'),
  'I know who you play games with'+tail,'I know who you go to school with'+tail];
 for(const [i,text] of sentences.entries()){
  const {r,ids}=submit(text);
  assert.equal(r.status,'VALID');
  assert.equal(new Set(ids).size,22+i);
  assert.ok(r.finalPower>0);
 }
 const c=start(),s=c.getState();
 const snap=snapshotFromText('I know that '.repeat(7)+'they play games',{registry:registryForVersion(s)});
 const sentence=snap.orderedTokens.map(({cardInstanceId:instanceId,cardDefId,selectionId})=>{
  s.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:0,specialEffectId:null};
  s.activeCardIds.push(instanceId);
  return {cardInstanceId:instanceId,selection:selectionId};
 });
 c._state=s;
 assignPiles(c,{sentence});
 const before=c.getState(),profile=c.getProfile();
 assert.equal(c.dispatch({type:'SUBMIT',commandId:'limit.24'}).ok,false);
 assert.deepEqual(c.getState(),before);
 assert.deepEqual(c.getProfile(),profile);
});
test('092 / two physical copies retain default and selected roles through reorder and restore',()=>{
 for(const [word,text,forms] of [
  ['dream','I dream a dream',['form.dream.verb.present','form.dream.singular']],
  ['like','I like people like you',['form.like.present','form.like.preposition']],
  ['read','I read what you read',['form.read.present','form.read.past']],
  ['work','I work and I like work',['form.work.present','form.work.noun.singular']]
 ])for(const locked of [false,true]){
  const c=start(),s=c.getState(),tokens=choose(text).snapshot.orderedTokens;
  const hand=tokens.map(({cardInstanceId:instanceId,cardDefId})=>{
   s.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:0,specialEffectId:null};
   s.activeCardIds.push(instanceId);return instanceId;
  });
  c._state=s;
  assignPiles(c,{hand});
  const pair=tokens.filter(t=>t.cardDefId==='card.'+word).map(t=>t.cardInstanceId);
  assert.equal(new Set(pair).size,2);
  const [first,last]=pair.map(id=>hand.indexOf(id));
  const input=hand.slice();
  [input[first],input[last]]=[input[last],input[first]];
  for(const [i,cardId] of input.entries()){
   checked(c,{type:'ADD_CARD',cardId});
   const copy=pair.indexOf(cardId);
   if(copy<0||locked)checked(c,{type:'SET_FORM',cardId,formId:copy<0?tokens[i].selectionId:forms[copy]});
  }
  checked(c,{type:'REORDER_SENTENCE',cardId:pair[0],index:first});
  checked(c,{type:'REORDER_SENTENCE',cardId:pair[1],index:last});
  const saved=JSON.parse(JSON.stringify(c.getState()));
  assert.ok(c.restoreRun(saved).ok);
  const r=checked(c,{type:'SUBMIT'}).resolution;
  assert.equal(r.status,'VALID',text);
  assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId),hand);
  if(locked)assert.deepEqual([first,last].map(i=>r.sentenceSnapshot.orderedTokens[i].selectionId),forms);
  assert.ok(r.finalPower>0);
 }
});
function boss(levels){
 // This specific 0.9.2 regression requires the historic service fallback on
 // depleted rune stock. Modern rune-only exhaustion is covered separately.
 const run=as098(start().getState());
 run.progress={stageId:'stage.01',roundIndex:2,battleNumber:3};
 run.combat.enemyState=getEncounter('stage.01',2,run.version,run.playFeedbackPolicy);
 run.runes.orderedInstanceIds=levels.map((level,i)=>{
  const instanceId='owned.'+i,runeId=['rune.taaffeite','rune.sv','rune.svo'][i];
  run.runes.instances[instanceId]={instanceId,runeId,level};return instanceId;
 });
 return run;
}
test('092 / new, maxed, rare-only, scarce pools, cancel, stale and duplicate reward commands',()=>{
 for(const levels of [[],[3],[3,3,3],[2],[2,3,3],[2,1,1]]){
  const run=boss(levels),copy=structuredClone(run),ids=run.runes.orderedInstanceIds;
  const offer=createRewardOffer(run,{}),[a,b,c]=offer.choices;
  assert.ok(validRegionalOffer(run,offer));
  assert.equal(new Set(offer.choices.map(t=>t.runeId)).size,3);
  assert.deepEqual([a.ownedLevel,b.ownedLevel],[0,0]);
  assert.deepEqual(createRewardOffer(copy,{}),offer);
  const saved=structuredClone(run);
  assert.deepEqual(createRewardOffer(run,{}),offer);
  assert.deepEqual(run,saved);
  if(ids.length===3){
   assert.ok(resolveReward(run,offer.offerId,a.choiceId).needsReplacement);
   assert.deepEqual(run,saved);
  }
  if(!levels.some(n=>n<3)){assert.equal(c.ownedLevel,0);continue}
  if(levels.slice(1).every(n=>n===3))assert.equal(c.runeId,'rune.taaffeite');
  const corrupted=structuredClone(run);
  corrupted.reward.choices[2].runeInstanceId='obsolete';
  assert.equal(resolveReward(corrupted,offer.offerId,c.choiceId).ok,false);
  assert.equal(resolveReward(run,offer.offerId,c.choiceId).ok,true);
  assert.equal(run.runes.instances[c.runeInstanceId].level,c.ownedLevel+1);
  assert.deepEqual(run.runes.orderedInstanceIds,saved.runes.orderedInstanceIds);
  assert.deepEqual(run.economy,saved.economy);
  const done=structuredClone(run);
  assert.equal(resolveReward(run,offer.offerId,c.choiceId).ok,false);
  assert.deepEqual(run,done);
 }
 const scarce=boss([2]);
 scarce.contentManifest.runeIds=['rune.taaffeite'];
 const offer=createRewardOffer(scarce,{});
 assert.deepEqual(offer.choices.map(c=>c.serviceKind??c.role),['POLISH','REMOVE','OWNED_UPGRADE']);
 assert.ok(validRegionalOffer(scarce,offer));
});
test('092 / insertion geometry across scroll, rows and physical copies',()=>{
 for(const w of [44,60,90,132])for(const n of [0,1,3,6,12,23,24]){
  const items=Array.from({length:n},(_,i)=>{
   const left=i%8*(w+3),top=Math.floor(i/8)*80-45;
   return {id:'copy.'+i,left,right:left+w,top,bottom:top+75};
  });
  const rows=dropRows(items);
  assert.equal(sentenceDrop(rows,-20,-20).index,0);
  for(const [i,obj] of items.entries()){
   const x=obj.left+w/2,y=obj.top+34;
   const t=sentenceDrop(rows,x,y,{cross:true,touch:true});
   assert.equal(t.mode,'INSERT');assert.equal(t.index,i+1);
   assert.equal(sentenceDrop(rows,x-2,y,{cross:true,touch:true,previous:t}).index,i+1);
   assert.equal(sentenceDrop(rows,x,y,{cross:true,armedId:obj.id}).targetCardId,obj.id);
   assert.equal(sentenceDrop(rows,x-1,y,{cross:false}).index,i);
   assert.equal(sentenceDrop(dropRows(items,obj.id),x,y).index,Math.min(i,n-1));
  }
 }
});
