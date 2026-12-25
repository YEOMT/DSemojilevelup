import assert from 'node:assert/strict';
import {choose} from './helpers/grammar0244.js';
import {matchFinaleTask} from '../src/game/finaleTasks.js';
import {bossFeedback} from '../src/ui/bossFeedback.js';
import {resolveFateThreads,initialFateThreads} from '../src/engine/fateThreads.js';
import {resolveFrostCrystalLock} from '../src/engine/frostCrystalLock.js';
import {readFileSync} from 'node:fs';

// Both writers must refuse an over-budget parse before moving any card.
for(const prefix of ['../.local-validation/beta092/base82/','../']){
 const {start}=await import(prefix+'tests/helpers/grammar0244.js');
 const {registryForVersion}=await import(prefix+'src/data/language/index.js');
 const {snapshotFromText}=await import(prefix+'src/engine/grammar/index.js');
 const c=start(),s=c.getState();
 const sentence='I know that '.repeat(7)+'they play games';
 const snap=snapshotFromText(sentence,{registry:registryForVersion(s)});
 s.combat.sentenceSlots=snap.orderedTokens.map(t=>{
  const instanceId=t.cardInstanceId;
  s.cardInstances[instanceId]={instanceId,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null};
  s.activeCardIds.push(instanceId);return {cardInstanceId:instanceId,selection:t.selectionId};
 });
 assert.equal(s.combat.sentenceSlots.length,24);
 c._state=s;
 const original=c.getState();
 assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);
 assert.deepEqual(c.getState(),original);
 console.log(prefix,'nested24 unchanged');
}
const matches=(analysis,target)=>!!matchFinaleTask({type:'GRAMMAR',target},analysis);
for(const obj of [' a book',' the book',' my book','']){
 const {analysis:a}=choose('It is useful to read'+obj);
 assert.equal(a.credit.grade,'FULL');
 assert(matches(a,'INFINITIVE')&&matches(a,'EXTRAPOSITION'));
 assert(!a.grammarHits.some(h=>h.tag==='PARTICIPLE.PAST'));
}
for(const [sentence,target] of [['I go to school','PHRASE.PP'],['The book was read','VOICE.PASSIVE'],['I have a dream showing me the solution','PARTICIPLE.PRESENT']]){
 const {analysis:a}=choose(sentence);
 assert.equal(a.credit.grade,'FULL');assert(a.grammarHits.some(h=>h.tag===target),sentence);
 assert(!matches(a,'INFINITIVE'));
}
for(const sentence of ['I know when to go','She knows what to read','I remember who to help']){
 const {analysis:a}=choose(sentence);
 assert(matches(a,'INFINITIVE'));
 assert(!matches(a,'EXTRAPOSITION')&&!matches(a,'RELATIVE'));
 assert(!a.grammarHits.some(h=>h.tag==='LINK.CLAUSE'));
}
const task={type:'GRAMMAR',target:'COUNTERFACTUAL'};
for(const [text,both] of [
 ['Having a gift, I would be happy',true],['Having been helped by them, she would have smiled',true],
 ['Given a gift, they would be happy',true],['Having been help, I would run',false],
 ['Having a gift, I was happy',false],['Seeing him, she could run',false]
]){
 const {analysis}=choose(text);
 assert.equal(Boolean(matchFinaleTask(task,analysis)),both,text);
 if(!both)continue;
 const enemy={hp:4000,bossMechanic:initialFateThreads()};
 const clauseThreadResult=resolveFateThreads(analysis,100,enemy,{attackId:'test',eligibleAnalysis:analysis});
 assert.equal(clauseThreadResult.unlockedThreads.length,2);
 const event=bossFeedback({analysis,clauseThreadResult,bossStateBefore:enemy.bossMechanic,bossStateAfter:clauseThreadResult.bossStateAfter});
 assert.match(event.progress,/조건을 나타낸 분사구문 · 두 실 동시 해제/);
}
console.log('Fate, Surface and display agree');
const frost=JSON.parse(readFileSync('.local-validation/beta094/play27-1.json'));
const {enemyState,temporaryCardMeta}=frost.combat;
const ids=Object.keys(temporaryCardMeta).filter(id=>temporaryCardMeta[id].cardDefId==='card.as');
const {submissionRegistry,createSentenceSnapshot}=await import('../src/data/language/index.js');
const {analyzeSentence}=await import('../src/engine/grammar/index.js');
const registry=submissionRegistry(frost);
const hand=[...frost.combat.handIds];
const slots=choose('They are as nice as dogs').snapshot.orderedTokens.map(t=>{
 const at=hand.findIndex(id=>frost.cardInstances[id].cardDefId===t.cardDefId);
 assert.ok(at>=0);
 return {cardInstanceId:hand.splice(at,1)[0],selection:{formId:t.selectionId}};
});
const analysis=analyzeSentence(createSentenceSnapshot(slots,frost.cardInstances,{registry,languageVersion:registry.languagePolicyVersion}),registry);
assert.equal(analysis.credit.grade,'FULL');
const keys=slots.map(s=>frost.cardInstances[s.cardInstanceId]);
assert.equal(ids.length,2);
const one=structuredClone(enemyState);
Object.assign(one.bossMechanic,{crystalsRemaining:1,brokenCount:4});
const result=resolveFrostCrystalLock(analysis,100,one,{attackId:'single',temporaryCardMeta,submittedCards:keys});
assert.equal(result.brokenCrystalCount,1);
assert.equal(result.actualHpLoss,100);
console.log('one core, two physical copies');
