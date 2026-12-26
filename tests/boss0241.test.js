import test from 'node:test';
import {useLegacyBossRules} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import {skyBattle} from './helpers/sky0241.js';
import {stageForRun,getEncounter} from '../src/data/stages.js';
import {registryForVersion} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {resolveAttack} from '../src/engine/stage.js';
import {matchFinaleTask} from '../src/game/finaleTasks.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {battleLearningGuide} from '../src/data/battleLearningGuide.js';

// Retain the original zero-power control for the pre-credit campaign.
const run=skyBattle().getState();
useLegacyBossRules(run);delete run.gradingPolicy;delete run.contentManifest.gradingPolicy;
const registry=registryForVersion(run);
const stages=Array.from({length:11},(_,i)=>stageForRun({...run,progress:{stageId:i===10?'stage.final':'stage.'+String(i+1).padStart(2,'0')}}));
const route=stages.flatMap(stage=>stage.rounds.map((r,i)=>[stage,i,r.battleNumber]));
test('0241 active campaign objectives are tied to the actual encounters',()=>{
 assert.deepEqual(route.map(r=>r[2]),Array.from({length:50},(_,i)=>i+1));
 assert.deepEqual(route.filter(([s,i])=>s.rounds[i].bossMechanic).map(r=>r[2]),[7,12,17,22,27,32,37,42,47,48,49,50]);
 for(const [stage,roundIndex,n] of route){
  const guide=battleLearningGuide({...run,progress:{stageId:stage.id,roundIndex,battleNumber:n}},{preview:true});
  assert.ok(guide.title);
  if(n===17)assert.match(guide.strategy,/두 개 이상의 절/);
  if(n===27)assert.doesNotMatch(guide.strategy,/비교/);
 }
});
function shot(n,text,{frost=false,phase,task}={}){
 const [stage,i]=route[n-1],enemy=getEncounter(stage.id,i,run.version,run.playFeedbackPolicy);
 const sentenceSnapshot=snapshotFromText(text,{registry}),analysis=analyzeSentence(sentenceSnapshot,registry);
 const cards=sentenceSnapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId,polishLevel:0,
  baseScore:registry.cardById[t.cardDefId].baseScore,rarity:registry.cardById[t.cardDefId].rarity,displayCategory:registry.cardById[t.cardDefId].displayCategory}));
 const temporaryCardMeta=Object.fromEntries(cards.filter(c=>frost&&c.cardDefId==='card.too')
  .map(c=>[c.instanceId,{source:'MIRROR_SNOWFIELD',battleId:enemy.id,cardDefId:c.cardDefId,crystalBearing:true}]));
 if(phase){
  const b=enemy.bossMechanic;
  b.activePhase=phase;
  for(const part of b.phases.slice(0,phase)){enemy.hp-=part.hp;part.hp=0;part.broken=true;}
 }
 if(task&&n===48)enemy.bossMechanic={id:'FINALE_SURFACE',layersRemaining:2,taskCursor:0,taskPlan:[task,{type:'FRAME',target:'SV'}],activeTask:task,appliedAttackIds:[]};
 if(task&&n===49)enemy.bossMechanic={id:'FINALE_DEEP',sealedRuneInstanceId:'r1',activeTask:task,orderedSealTargets:[{instanceId:'r1'}],completedRuneSeals:0,appliedAttackIds:[]};
 const r=resolveAttack({stage,enemy,analysis,cards,sentenceSnapshot,temporaryCardMeta,policyVersion:run.version,wordPolishPolicy:run.wordPolishPolicy});
 assert.equal(r.status,text==='I am happy because'?'INVALID_CORE':'VALID',text);
 assert.equal(r.actualHpLoss,enemy.hp-r.enemyHpAfter);
 return r;
}
const region=r=>r.scoreTimeline.some(e=>e.phase==='REGION');
const opens=r=>r.bossStateAfter?.active===false;
const past='If I had time, I would help you.',perfect='If I had seen you, I would have helped you.';
const active='Seeing you, I smiled.',passive='Helped by you, I smiled.';
const invalid='I am happy because';
for(const [n,ok,no,condition,opts] of [
 [3,['I run','I like books'],'I give you a book',region],
 [7,['I give him a book','I gave him a book','Give me a book'],'I gave a book to him',opens],
 [12,['I ran','I was running','I was helped','I think he worked'],'I am helped',r=>r.actualHpLoss>0],
 [12,['I run','I have worked','I am running'],'I ran',r=>r.actualHpLoss>0,{phase:1}],
 [12,['I will run','I will be reading books'],'I have worked',r=>r.actualHpLoss>0,{phase:2}],
 [22,['I want to read books','I make him work','I enjoy reading books'],'I run',region],
 [27,['I am too tired','I run too'],'I am tired',r=>r.bossStateAfter?.crystalsRemaining===4,{frost:true}],
 [32,['I am reading books','I have made a book','I enjoy reading books','I was helped'],'I made a book',opens],
 [37,['A child who runs likes a book I made','A child that runs likes a book which I made'],'I like the book he wrote',r=>r.bossStateAfter?.unlocked===true],
 [42,['I think he is kind','I know where he lives','It is good to read books','I think that he is kind'],'I know where to go',r=>libraryTargetEvidence(r.analysis).length>0],
 [44,[passive,active],'I was helped',region],
 [46,[past,perfect],'I have worked',region],
 [47,[active,passive,past,perfect],'I was helped',r=>r.clauseThreadResult?.unlockedThreads?.length>0],
 [50,['I run','I gave him a book'],'I am happy',r=>r.actualHpLoss>0]
])test('0241 regional audit #'+n+' '+ok[0],t=>{
 const log=[];
 for(const text of [...ok,no,invalid]){
  const r=shot(n,text,opts);
  const expected=ok.includes(text)||n===50&&text!==invalid;
  assert.equal(condition(r),expected,text);
  if(n===3&&text===no)assert.ok(r.actualHpLoss>0);
  if(text===invalid)assert.equal(r.finalPower,0);
  log.push([r.preBossScore,r.finalPower,r.enemyHpAfter]);
 }
 t.diagnostic(JSON.stringify(log));
});
test('0241 permanent too and two subject relatives do not meet the local conditions',()=>{
 assert.equal(shot(27,'I run too').bossStateAfter.crystalsRemaining,5);
 assert.equal(shot(37,'A child who runs likes a child who runs').bossStateAfter.unlocked,false);
});

for(const [type,target,a,b,near] of [
 ['FRAME','SVOO','I gave him a book','I give him a book','I gave a book to him'],
 ['OWNED_VERB','lex.help.verb','I helped her','I want to help you','I need help'],
 ['GRAMMAR','RELATIVE','I like the book he wrote','I like the book that he wrote','I know what he wants'],
 ['GRAMMAR','PASSIVE','I was helped','I am helped','I am happy'],
 ['GRAMMAR','EXTRAPOSITION','It is good to read books','It is clear that he is kind','It is good'],
 ['GRAMMAR','INFINITIVE','I like to read','I want to help you','I give books to you'],
 ['GRAMMAR','COUNTERFACTUAL',past,perfect,'If I see you, I will help you.'],
 ['GRAMMAR','PARTICIPIAL_ACTIVE',active,'Reading books, I smiled.','I am reading books'],
 ['GRAMMAR','PARTICIPIAL_PASSIVE',passive,'Helped by him, I smiled.','I was helped'],
 ['TENSE','PRESENT_SIMPLE','I run','He works','Run!'],
 ['TENSE','PAST_SIMPLE','I ran','I worked','I think he worked'],
 ['TENSE','PRESENT_PROGRESSIVE','I am working','He is running','I was running'],
 ['TENSE','PRESENT_PERFECT','I have worked','He has helped me','I had worked'],
 ['TENSE','FUTURE_WILL','I will work','He will run','I would run']
]) test('0241 final objective '+target,t=>{
 const task={type,target},deep=type==='TENSE',log=[];
 for(const text of [a,b,near,invalid]){
  const r=shot(deep?49:48,text,{task}),yes=text===a||text===b;
  assert.equal(!!matchFinaleTask(task,r.analysis,{submittedCards:r.cardScoringSnapshot}),yes,text);
  assert.equal(deep?!!r.deepRelease?.unsealedNow:r.bossStateAfter?.layersRemaining===1,yes,text);
  log.push(r.actualHpLoss);
 }
 t.diagnostic(JSON.stringify(log));
});
