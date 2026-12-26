import {test} from 'node:test';
import assert from 'node:assert/strict';
import {useLegacyBossRules} from './helpers/pre-beta.js';
import {choose,start} from './helpers/grammar0244.js';
import {registryForVersion,makeToken} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {buildBossPaths} from '../src/game/bossPaths.js';
import {ensureBossSupport,callableSupport,withoutVerifiedSupport} from '../src/game/bossSupport.js';
import {resolveFateThreads,initialFateThreads} from '../src/engine/fateThreads.js';
import {resolveTimeGolem} from '../src/engine/timeGolem.js';
import {mainFrameEvidence} from '../src/engine/foresight.js';
import {matchFinaleTask} from '../src/game/finaleTasks.js';
import {createDeepTaskPlan,buildFinaleTaskPool,recoverFinalePool} from '../src/game/finaleTasks.js';
import {createStream} from '../src/game/rng.js';

const samples={
 adjective:[
  ['It is logical that she knows him','It is healthy for them to run','It is simple to help people','It is safe for her to go','It is useful to have time','It is brave of you to go'],
  ['It is useful for he to go','It is honest of she to run','It is simple to sees her','It is safe to helped her','It is healthy to ran','It is nice of they to come'],
  ['It is healthy of him to go','It is safe of her to go','It is logical of her to go','It is sad of you to go','It is interesting of me to help','It is healthy to','It is clear that']],
 embedded:[
  ['I know who to help','I remember what to read','I know where to go','I know whether to see him','I know when to go'],
  ['I know whether to goes','I know what to reads','I know when to comes','I know who to helps','I know where to sees you'],
  ['I know who to help you','I know where to see','I know what to go','I know when to','I know if to go','I know whether to see']],
 conditional:[
  ['Having a dog, she would be happy','Having been helped by you, I would have smiled','Given a book, she would read','Having seen him, I would have run','Helped by him, she would run','Having finished her work, she would have come'],
  ['Having been see, I would run','Having been give a book, she would smile','Having go, I would run','Having see him, I would run','Having time, I would runs','Having been help, I would run'],
  ['Having seen him, she ran','Having been helped him, she would run','Seeing her, I can run','I am running','I saw her running','Working, I could run']]
};
for(const [family,groups] of Object.entries(samples))for(const [i,texts] of groups.entries())for(const text of texts)
 test('094 '+family+' '+text,()=>{
  const {analysis:a,snapshot}=choose(text);
  if(i<2)assert.equal(a.credit.grade,i===0?'FULL':'MINOR');
  else if(family!=='conditional')assert.equal(a.credit.grade,'ZERO');
  if(i===1){
   assert.equal(a.issues.length,1);
   const problem=a.issues[0],pos=snapshot.orderedTokens.findIndex(t=>problem.cardIds.includes(t.cardInstanceId));
   assert.ok(pos>=0);
   assert.ok(problem.messageKo);
   if(family!=='conditional'){
    assert.equal(pos,4);
    assert.match(problem.messageKo,/5번째/);
   }
  }
  if(family==='conditional'){
   assert.equal(a.conditionalAdjuncts?.length??0,+!i);
   if(!i){
    const enemy={hp:1,bossMechanic:{...initialFateThreads(),rememberedFrame:mainFrameEvidence(a).key}};
    const r=resolveFateThreads(a,100,enemy,{attackId:'same',eligibleAnalysis:a});
    assert.equal(r.unlockedThreads.length,2);
    assert.equal(r.actualHpLoss,1);
    assert.equal(r.bypassed,true);
    assert.equal(a.grammarHits.filter(h=>h.tag==='LINK.CLAUSE').length,0);
    assert.equal(a.conditionalAdjuncts[0].cardIds.every(id=>snapshot.orderedTokens.some(t=>t.cardInstanceId===id)),true);
    assert.throws(()=>resolveFateThreads(a,100,{hp:1,bossMechanic:r.bossStateAfter},{attackId:'same',eligibleAnalysis:a}));
   }
  }else {
   const rows=libraryTargetEvidence(a);
   assert.equal(rows.length,i?0:1);
   if(!i&&family==='embedded')assert.equal(rows[0].kind,'EMBEDDED_WH_INFINITIVE');
   if(!i&&text.includes(' of '))assert.equal(rows[0].actorRelation,'EVALUATION_TARGET');
   if(!i&&text.includes(' for '))assert.equal(rows[0].actorRelation,'SEMANTIC_SUBJECT');
  }
 });

const reg=registryForVersion(start().getState());
function lock(text,word,key,form){
 const snap=choose(text).snapshot;
 const n=snap.orderedTokens.findIndex(t=>t.surface===word);
 const t=snap.orderedTokens[n];
 snap.orderedTokens[n]=makeToken(t.cardInstanceId,'card.'+key,'form.'+key+'.'+form,n,reg);
 return analyzeSentence(snap,reg);
}
test('094 physical homographs cannot borrow another tense or degree',()=>{
 for(const [form,tense] of [['present','PRESENT'],['past','PAST']]){
  const a=lock('I read books','read','read',form);
  assert.equal(a.credit.grade,'FULL');
  assert.equal(a.verbPhrases[0].tenseFamily,tense);
 }
 assert.notEqual(lock('I will read books','read','read','past').credit.grade,'FULL');
 assert.equal(lock('I have read books','read','read','pp').credit.grade,'FULL');
 for(const [text,word,key,form] of [
  ['I am better than you','better','good','comparative'],['I am the best','best','good','superlative'],
  ['I run better than you','better','well','comparative'],['I run the best','best','well','superlative']
 ])assert.equal(lock(text,word,key,form).credit.grade,'FULL',text);
});
test('094 assessment is local and does not extend to equality or arbitrary people',()=>{
 for(const text of ['This idea is as valid as that idea','This answer is more valid than that answer','This is the most valid plan'])
  assert.equal(choose(text).analysis.credit.grade,'FULL',text);
 for(const text of ['I am more valid than you','I am more equal than you','This cat is more valid than that cat'])
  assert.notEqual(choose(text).analysis.credit.grade,'FULL',text);
});

function encounter(n,keys){
 const c=start(),s=c.getState(),stage=n>=48?11:Math.floor((n+3)/5);
 // The 094 fixtures below exercise the old five-crystal encounter and
 // its original support receipts. New policy boundaries have their own tests.
 s.combat=null;
 s.gradingPolicy=s.contentManifest.gradingPolicy='grading.094.v1';
 useLegacyBossRules(s);
 s.eligibility.runOwnUnlocks=['pack.corridor','pack.relative','pack.participles','pack.time.past','pack.time.futureWill','pack.comparison','pack.degree'];
 s.progress={stageId:stage===11?'stage.final':'stage.'+String(stage).padStart(2,'0'),roundIndex:stage===11?n-48:4,battleNumber:n,contentBoundary:null};
 if(keys)s.activeCardIds=keys.map(k=>s.activeCardIds.find(id=>s.cardInstances[id].cardDefId==='card.'+k));
 assert(s.activeCardIds.every(Boolean));
 c._beginBattle(s);
 return s;
}
test('094 future is not double credited; no prospective shortcut for Deep',()=>{
 const e=encounter(12).combat.enemyState;
 for(const [i,phase] of e.bossMechanic.phases.entries()){
  const hit=text=>resolveTimeGolem(choose(text).analysis,999,e);
  for(const text of ['I am going to run','She is going to see me','They will run'])
   assert.equal(hit(text).blocked,i!==2,text);
  if(i===2)for(const text of ['I am going to school','I was going to run','I would run'])assert(hit(text).blocked,text);
  const done=hit(['I ran','I run','I will run'][i]);
  assert.equal(done.actualHpLoss,phase.hp);
  e.hp-=phase.hp;e.bossMechanic=done.bossStateAfter;
 }
 assert(!matchFinaleTask({type:'TENSE',target:'FUTURE_WILL'},choose('I am going to run').analysis));
});
for(const [remaining,keys] of [[5,4],[5,0],[1,0],[0,0]])test('094 exhausted snow lock '+remaining+'/'+keys,()=>{
 const s=encounter(27),c=s.combat,m=c.enemyState.bossMechanic;
 const ids=c.temporaryCardIds.filter(id=>c.temporaryCardMeta[id].crystalBearing);
 const keep=['too','enough','as','as'].slice(0,keys);
 c.shatteredTemporaryIds=ids.filter(id=>{
  const i=keep.indexOf(s.cardInstances[id].cardDefId.slice(5));
  if(i<0)return true;
  keep.splice(i,1);return false;
 });
 m.crystalsRemaining=remaining;m.brokenCount=5-remaining;
 const plan=ensureBossSupport(s);
 assert.equal(plan.grants.length,Math.max(0,remaining-keys));
 assert.equal(plan.issues.length,0);
 assert.equal(plan.paths.reduce((n,p)=>n+p.result.length,0),remaining);
 assert.equal(ensureBossSupport(s).grants.length,0);
 if(plan.grants.length){
  assert.equal(callableSupport(c).length,plan.grants.length);
  c.aidReceipts[0].ordinal=88;
  assert.throws(()=>withoutVerifiedSupport(s));
 }
});
test('094 no hidden second subject, old counterfactual inventory, no reroll',()=>{
 const s=encounter(47,['i','run','be','sad','have']);
 const p=buildBossPaths(s);
 assert.deepEqual(p.issues,[]);
 const w=p.paths.find(p=>p.goal==='COUNTERFACTUAL');
 assert.ok(w);
 assert.equal(new Set(w.slots.map(x=>x.cardInstanceId)).size,w.slots.length);
 assert.equal(s.combat.aidReceipts.filter(r=>['if','will'].includes(r.key)).length,2);
 assert.equal(ensureBossSupport(s).grants.length,0);
});
test('094 exhausted candidate pool and seal guard are handled at actual battle entry',()=>{
 for(const n of [22,49]){
  const s=encounter(n,['i','run']),m=s.combat.enemyState.bossMechanic;
  assert.equal(m.sealedWordIds?.length??Number(!!m.sealedCardId),0);
 }
 const s=encounter(48,['i','be']),m=s.combat.enemyState.bossMechanic;
 assert.equal(m.taskPlan.length,2);
 assert.notEqual(m.taskPlan[0].type,m.taskPlan[1].type);
 assert.ok(buildBossPaths(s).paths.length);
 const pool=buildFinaleTaskPool(s.activeCardIds,s.cardInstances,{registry:reg});
 recoverFinalePool(pool,s.activeCardIds,s.cardInstances,reg,null,true);
 assert.equal(pool.TENSE.length,1);
 for(let count=0;count<=2;count++){
  const result=createDeepTaskPlan(pool,Array.from({length:count},(_,i)=>({runeInstanceId:'r'+i})),createStream('tiny'));
  assert.equal(result.tasks.length,count);
 }
});
