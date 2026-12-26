import test from 'node:test';
import {useLegacyBossRules} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {registryForVersion} from '../src/data/language/index.js';
import {skyShieldReleaseHits} from '../src/engine/skyShield.js';
import {skyBattle,reload,submit} from './helpers/sky0241.js';
import {resolveAttack} from '../src/engine/stage.js';
import {getEncounter,STAGE4} from '../src/data/stages.js';

// Preserve the original 32 checks against the 0.90.0 campaign.
const previous=skyBattle().getState();
useLegacyBossRules(previous);delete previous.gradingPolicy;delete previous.contentManifest.gradingPolicy;
const registry=registryForVersion(previous);
const rows=readFileSync(new URL('fixtures/sky0241.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
const cases=rows.map(line=>line.split('\t'));
assert.equal(cases.length,32);
const analyze=t=>analyzeSentence(snapshotFromText(t,{registry}),registry);
for(const [id,want,,text] of cases)test('0241 sky '+id+' '+text,()=>{
 const snapshot=snapshotFromText(text,{registry}),analysis=analyzeSentence(snapshot,registry);
 const cards=snapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,polishLevel:0}));
 const yes=want==='YES';
 assert.equal(new Set(cards.map(c=>c.instanceId)).size,cards.length);
 assert.equal(analysis.status,id==='S30'?'INVALID_CORE':'VALID');
 assert.equal(skyShieldReleaseHits(analysis).length>0,yes);
 for(const round of [0,4]){
  const r=resolveAttack({analysis,sentenceSnapshot:snapshot,cards,enemy:getEncounter('stage.04',round,'0.14.0'),stage:STAGE4,
   policyVersion:'0.14.0',comboEligibility:{version:'0.14.0',unlocks:['pack.clauseLink']}});
  const regional=r.scoreTimeline.filter(e=>e.phase==='REGION');
  assert.equal(regional.length,Number(yes));
  if(yes){
   const h=regional[0];
   assert.equal(h.after,Math.floor(h.before*5/4));
   assert.ok(h.evidenceRefs.length&&h.highlightCardIds.length);
   for(const card of h.highlightCardIds)assert.ok(cards.some(c=>c.instanceId===card));
   if(round===4){
    const event=r.scoreTimeline.find(e=>e.sourceId==='boss.skyShield.release');
    assert.deepEqual(event.evidenceRefs,h.evidenceRefs);
    assert.deepEqual(event.highlightCardIds,h.highlightCardIds);
   }
  }
  if(id==='S30')assert.equal(r.finalPower,0);
  else if(round===4){
   assert.equal(r.bossStateAfter.active,!yes);
   assert.equal(r.finalPower,yes?r.preBossScore:Math.floor(r.preBossScore/2));
  }
 }
});

test('0241 only selected, consumed, distinct finite predicates count',()=>{
 const clean=analyze('I like the book he wrote');
 const cards=clean.coverage.consumedCardIds.map(instanceId=>({instanceId}));
 assert.equal(skyShieldReleaseHits(clean,cards.slice(0,-1)).length,0);
 for(const mutate of [
  a=>a.nodes[0].children=[],
  a=>a.clauses[1].finite=false,
  a=>a.verbPhrases[1].finiteCardId=a.verbPhrases[0].finiteCardId,
  a=>a.relativeClauses[0].ownIssueIds.push('error'),
  a=>a.coverage.unlicensedCardIds.push(cards[3].instanceId)
 ]){
  const a=structuredClone(clean);mutate(a);assert.deepEqual(skyShieldReleaseHits(a,cards),[]);
 }
 assert.equal(skyShieldReleaseHits(analyze('He like the book I read')).length,1);
 assert.equal(skyShieldReleaseHits(analyze('I like the book that he write')).length,0);
 assert.equal(skyShieldReleaseHits(analyze('I run and he run')).length,1);
});

test('0241 S19 → S07 → S19 across save boundaries and duplicate submissions',()=>{
 const beta=skyBattle();
 assert.equal(submit(beta,cases[18][3]).r.finalPower,81);
 let c=skyBattle(4,true);
 for(const [n,active,bonus,power] of [[19,true,false,76],[7,false,true,256],[19,false,false,153]]){
  const {r,ids}=submit(c,cases[n-1][3]);
  assert.equal(r.finalPower,power);
  assert.equal(r.actualHpLoss,power);
  assert.equal(r.bossStateAfter.active,active);
  assert.equal(r.scoreTimeline.filter(e=>e.phase==='REGION').length,Number(bonus));
  if(bonus){
   assert.deepEqual(r.scoreTimeline.find(e=>e.phase==='REGION').highlightCardIds,[ids[3],ids[5]]);
   assert.equal(r.scoreTimeline.some(e=>e.sourceId?.startsWith('CLAUSE.RELATIVE')),false);
  }
  const prior=JSON.stringify(c.getState().stats.history);
  c=reload(c);assert.equal(JSON.stringify(c.getState().stats.history),prior);
  assert.equal(c.getState().combat.enemyState.bossMechanic.active,active);
 }
 assert.equal(c.getState().combat.turnsRemaining,3);
 assert.equal(c.getState().combat.enemyState.hp,515);
});
