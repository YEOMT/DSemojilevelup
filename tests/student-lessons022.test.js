import {start} from './helpers/grammar0244.js';
import {assignSentence} from './helpers/waterways-state.js';
import {replayPreCredit} from './helpers/historicalReceipt.js';
import {freezePreBeta,freeze094,as098} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {registryForVersion,registryForReceipt} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';
import {targetGrammarModel} from '../src/ui/targetGrammar.js';
import {dativeExamples} from '../src/data/battleLearningGuide.js';
import {getEncounter} from '../src/data/stages.js';

// Use the displayed choices, not a parallel list of right answers. As in
// the supplied checks, assign one distinct physical card per occurrence.
const c=new RunController({profile:{...newProfile('Atlas example QA'),guidedTutorialCompletedVersion:'0.2.1'}})
const act=command=>{const r=c.dispatch(command);assert.ok(r.ok,r.message||command.type);return r}
act({type:'NEW_RUN',config:{seed:'qa-022-student-examples'}})
act({type:'START_BATTLE'})
const initial=c.getState()
cleanupTemporaryCards(initial)
initial.config.qaFixture=true
initial.tutorial.visible=false
initial.combat=null
initial.eligibility.runOwnUnlocks=['pack.participial.active','pack.participial.passive','pack.relativeAdverb','pack.relative','pack.passive','pack.participles','pack.causativePerception','pack.comparison','pack.degree','pack.clauseLink','pack.svoo','pack.svoc.basic','pack.infinitive','pack.gerund','pack.corridor','pack.time.perfect','pack.time.past','pack.time.progressive','pack.time.futureWill']
const starts=[1,4,8,13,18,23,28,33,38,43]
function submit(n,text,{legacy=false,locked=false,permanent=false}={}) {

 const s=structuredClone(initial),i=starts.findLastIndex(x=>n>=x)
 s.progress={stageId:'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n,contentBoundary:null}
 if(!legacy&&n===27)freeze094(s); // historical five-core encounters
 if(legacy){freezePreBeta(s);delete s.contentManifest.causativeBarePolicy;}
 if(locked)as098(s).eligibility.runOwnUnlocks=[];
 const snap=snapshotFromText(text,{registry:registryForVersion(s)})
 assert(snap.orderedTokens.every(t=>!!t.cardDefId),'Unknown example word')
 const ids=snap.orderedTokens.map((t,index)=>{
   const id='qa.ex.'+n+'.'+index
   s.cardInstances[id]={instanceId:id,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null}
   s.activeCardIds.push(id)
   return id
 })
 c._beginBattle(s)
 const b=s.combat
 const used=new Set()
 b.sentenceSlots=snap.orderedTokens.map((t,j)=>{
   const frost=n===27&&!permanent&&(b.temporaryCardIds??[]).find(k=>!used.has(k)&&b.temporaryCardMeta[k].crystalBearing&&s.cardInstances[k].cardDefId===t.cardDefId)
   const id=frost||ids[j]
   used.add(id)
   return {cardInstanceId:id,selection:{formId:t.selectionId}}
 })
 // Put any sealed card back into the hand. No unsealing or card duplication.
 const seals=[b.enemyState.bossMechanic?.sealedCardId].filter(Boolean)
 assert(seals.every(id=>!used.has(id)),'Sealed fixture card in example')
 b.handIds=seals
 b.drawIds=[...s.activeCardIds,...(b.temporaryCardIds??[])].filter(id=>!used.has(id)&&!seals.includes(id))
 b.discardIds=[]
 b.battleDirty=true
 c._state=s
 c.undo=[]
 if(text.includes(',')){
   const k=text.split(',')[0].trim().split(/\s+/).length-1
   act({type:'SET_COMMA',afterCardInstanceId:b.sentenceSlots[k].cardInstanceId})
 }
 const original={analyzer:c.analyzer,attackResolver:c.attackResolver};
 let r;
 try{
  if(legacy)replayPreCredit(c,registryForVersion(s));
  r=act({type:'SUBMIT'}).resolution;
 }finally{Object.assign(c,original)}
 const region=r.scoreTimeline.filter(t=>t.phase==='REGION')

 assert.equal(r.analysis.status,'VALID',text);
 return {region,analysis:r.analysis,resolution:r,run:s};
}
test('0.22 student choices are physical submissions with exactly one regional multiplier',()=>{
 for(let n=1;n<=47;n++){
  const i=starts.findLastIndex(x=>n>=x),state=structuredClone(initial);
  state.progress={stageId:'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n};
  if(n===43)state.eligibility.runOwnUnlocks=state.eligibility.runOwnUnlocks.filter(k=>k!=='pack.participial.passive');
  const before=JSON.stringify(state),preview=targetGrammarModel(state,{preview:true}),live=targetGrammarModel(state);
  assert.deepEqual(preview,live);assert.equal(JSON.stringify(state),before);
  if(n===43||n===44)assert.equal(live.topics.some(t=>t.label==='과거분사 분사구문'),n===44);
  for(const t of live.topics){
   assert.ok(t.parts.every(p=>p.role&&p.word));assert.equal(t.parts.map(p=>p.word).join(' '),t.example);
   const {region,analysis}=submit(n,t.example);
   assert.equal(region.length,1,n+' '+t.example);
   assert.equal(region[0].operand.num/region[0].operand.den,live.rate);
   if(n<=7)assert.equal(analysis.mainFrameId,['frame.sv','frame.svc.adj','frame.svo','frame.svoo'][Number(t.label[0])-1]);
  }
 }
});

import {runesForVersion} from '../src/data/runes.js';
import {runeDescription,runeValue} from '../src/ui/models.js';
test('0.22 all 22 rune descriptions and 66 displayed values use versioned data',()=>{
 const expected=[["호박","단어 카드 4장 이하로 문장을 만들면 ×1.4","×1.8","×2.4"],
  ["루비","주절이 1형식이면 ×1.6","×2.2","×2.8"],
  ["사파이어","주절이 2형식이면 ×1.6","×2.2","×2.8"],
  ["에메랄드","주절이 3형식이면 ×1.6","×2.2","×2.8"],
  ["토파즈","주절이 4형식이면 ×1.7","×2.4","×3.2"],
  ["가넷","주절이 5형식이면 ×1.7","×2.4","×3.2"],
  ["수정","단어를 빠짐없이 문법에 맞게 쓰면 +20점","+35점","+50점"],
  ["비취","수식에 사용한 부사 카드 한 장마다 +5점","+8점","+12점"],
  ["철","문장에 쓰인 연마 카드 한 장마다 +5점","+8점","+12점"],
  ["금빛","전투 시작 시 첫 손패 +2장","+3장","+4장"],
  ["옥","손패 한도 +2장","+3장","+4장"],
  ["구리","전투마다 버리기 +1회","+2회","+3회"],
  ["다이아몬드","문장에 쓰인 카드 5~9장 ×1.8 · 10~24장 ×2.4","×2.2 · ×2.8","×2.6 · ×3.2"],
  ["화석","과거 시제를 사용하면 +30점","+50점","+70점"],
  ["석영","진행형을 사용하면 +30점","+50점","+70점"],
  ["백금","현재완료를 사용하면 ×1.4","×1.7","×2"],
  ["라피스","접속사로 두 절을 연결하면 ×1.4","×1.7","×2"],
  ["아쿠아마린","to부정사를 사용하면 ×1.35","×1.65","×2"],
  ["자수정","동명사를 사용하면 ×1.35","×1.65","×2"],
  ["흑요석","수동태를 사용하면 ×1.9","×2.55","×3.2"],
  ["아다만티움","주격 또는 목적격 관계절로 명사를 꾸미면 ×2.1","×2.8","×3.6"],
  ["미스릴","가정법 과거로 조건과 결과를 나타내면 ×2","×2.7","×3.5"]];
 const defs=runesForVersion(initial.version);
 assert.equal(defs.length,22);assert.equal(expected.length,22);
 for(const [name,first,second,third] of expected){
  const r=defs.find(d=>d.nameKo===name+' 룬');
  assert.ok(r,name);
  assert.equal(runeDescription(r,1,initial.version),first);
  for(const [i,v] of [second,third].entries())assert.equal(runeValue(r,i+2,initial.version).replace(/(?:5~9|10~24)장 /g,''),v,name);
 }
 assert.match(runeValue(runesForVersion('0.6.0').find(r=>r.id==='rune.longSentence'),1,'0.6.0'),/10~16장/);
});
test('0.22 dative examples keep their own sense and indirect object',()=>{
 for(const [i,t] of dativeExamples.entries()){
  assert.match(t.meaning,[/주는 대상/,/보여 주는 대상/,/보내는 대상/,/빌려주는 대상/][i]);
  assert.equal(submit(7,t.example).analysis.mainFrameId,'frame.svoo');
 }
});
test('0.22 G039 selects the base verb in active causatives only, including receipt revalidation',()=>{
 for(const [text,frame,tag,n,bonus] of [
  ['I make him work.','svoc','CAUSATIVE',30,1],['I make him run.','svoc','CAUSATIVE',30,1],
  ['Make him work.','svoc','CAUSATIVE',30,1],['I help him run.','svoc','ASSISTANCE',30,1],
  ['I make you a book.','svoo',null,4,1],['I give you a book.','svoo',null,4,1],['I give a book to you.','svo',null,4,0],
  ['I make you happy.','svoc',null,21,1],['I make you happy.','svoc',null,30,0],
  ['I have finished my work.','svo',null,10,1],['I run and you work.','sv',null,13,1],['The book was written by her.','sv',null,29,1]
 ]){
  const {analysis,region}=submit(n,text);
  assert.equal(analysis.mainFrameId,'frame.'+frame,text);
  if(tag)assert.ok(analysis.grammarHits.some(h=>h.tag==='CONSTRUCTION.'+tag),text+' '+analysis.grammarHits.map(h=>h.tag));
  assert.equal(region.length,bonus,text);
 }
 for(const legacy of [true,false]){
  const {resolution,run,analysis}=submit(30,'I make him work.',{legacy});
  assert.equal(analysis.mainFrameId,legacy?'frame.svoo':'frame.svoc');
  if(legacy){
   // Use a complete first-battle save rather than the isolated G039 encounter.
   const original=start(),save=freezePreBeta(original.getState());
   delete save.contentManifest.causativeBarePolicy;
   const resumed=new RunController({profile:original.getProfile(),initialState:save});
   assignSentence(resumed,'I make him work.');
   const newer=resumed.dispatch({type:'SUBMIT'}).resolution;
   assert.equal(newer.sentenceSnapshot.gradingPolicy,'grading.098.v1');
   assert.equal(newer.analysis.mainFrameId,'frame.svoc');
   assert.deepEqual(analyzeSentence(newer.sentenceSnapshot,registryForReceipt(save,newer)),newer.analysis);
  }
  assert.deepEqual(analyzeSentence(resolution.sentenceSnapshot,registryForReceipt(run,resolution)),analysis);
 }
 assert.equal(submit(30,'I make him work.',{locked:true}).region.length,0);
});
test('0.22 final previews never expose a task or a multiplier',()=>{
 for(const roundIndex of [0,1,2]){
  const s={...initial,progress:{stageId:'stage.final',roundIndex},status:'BATTLE',combat:{enemyState:getEncounter('stage.final',roundIndex,initial.version)}};
  const g=targetGrammarModel(s,{preview:true});
  assert.equal(g.bonus,null);assert.equal(g.topics.length,0);assert.ok(g.instruction);
 }
});

test('0.22 examples read the same lesson before and after editing, across the four vocabulary modes',()=>{
 for(const vocabularyMode of ['BEGINNER','STANDARD','ADVANCED','FREE']){
  const trainer=new RunController({profile:{...newProfile('Mode QA'),guidedTutorialCompletedVersion:'0.2.1'}});
  assert.ok(trainer.dispatch({type:'NEW_RUN',config:{seed:'classroom',vocabularyMode}}).ok);
  assert.ok(trainer.dispatch({type:'START_BATTLE'}).ok);
  const s=trainer.getState(),before=targetGrammarModel(s);
  assert.equal(s.config.vocabularyMode,vocabularyMode);
  assert.ok(trainer.dispatch({type:'ADD_CARD',cardId:s.combat.handIds[0]}).ok);
  assert.deepEqual(targetGrammarModel(trainer.getState()),before);
  for(let n=1;n<=47;n++){
   const i=starts.findLastIndex(x=>n>=x);
   s.progress={stageId:'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n};
   for(const t of targetGrammarModel(s,{preview:true}).topics){
    const registry=registryForVersion(s);
    const snap=snapshotFromText(t.example,{registry});
    assert.ok(snap.orderedTokens.every(x=>registry.cardById[x.cardDefId]),vocabularyMode+' '+t.example);
    assert.equal(analyzeSentence(snap,registry).status,'VALID',vocabularyMode+' '+t.example);
   }
  }
 }
});

test('0.22 Mirror Stag counts consumed marked copies independently of the comparison lesson',()=>{
 for(const [text,count,permanent=false] of [
  ['I am as good as you.',2],['I am as good as you.',0,true],
  ['I need more water.',1],['I am too happy.',1],['I am old enough to read.',1]
 ]){
  const {resolution:r,analysis}=submit(27,text,{permanent});
  assert.equal(r.frostCrystalResult.brokenCrystalCount,count,text);
  assert.equal(r.bossStateAfter.crystalsRemaining,5-count,text);
  if(text.includes('water'))assert.ok(!analysis.grammarHits.some(h=>h.tag.startsWith('COMPARISON.')));
 }
});
