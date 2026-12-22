import test from 'node:test';
import assert from 'node:assert/strict';
import {submit} from './helpers/grammar0244.js';
import {learningRecord,displayLearningRecord,reviewProfileLearning,studentStatus} from '../src/engine/learningRecords.js';
import {buildPresentationTimeline} from '../src/engine/presentation.js';

test('0.9.1 review keeps the submitted order, teaching example, cause and charged damage after restore',()=>{
 const {r,saved}=submit('I like books and she likes really games.');
 const restored=displayLearningRecord(learningRecord(saved.stats.history[0]));
 assert.deepEqual(restored,learningRecord(r));
 assert.equal(restored.sentenceSnapshot.orderedTokens[6].surface,'really');
 assert.deepEqual(restored.issues[0].cardIds,[r.sentenceSnapshot.orderedTokens[6].cardInstanceId]);
 assert.equal(restored.issues[0].displayPosition,7);
 assert.equal(restored.credit.examples[0],'I like books and she really likes games.');
 assert.deepEqual(restored.credit.score.clauses.map(c=>c.rate),[100,80]);
 assert.equal(restored.credit.hpAtTurnEnd,0);assert.equal(restored.actualHpLoss,r.enemyHpBefore);
 assert.match(studentStatus(restored),/부분 점수/);
 assert.equal(reviewProfileLearning({grammarRecords:{sample:{bestLearning:restored}}}).educationalReview.entries.at(-1).verified,null);
});

test('0.9.1 only a real adjustment receives a reading beat, without duplicating charge or contact',()=>{
 const {r}=submit('I happy.');
 const event=r.scoreTimeline.find(e=>e.phase==='ACCURACY');
 assert.deepEqual(event.gaps,[1]);
 const timeline=opts=>buildPresentationTimeline(r,opts);
 const normal=timeline({});
 const reading=normal.find(step=>step.event===event).duration;
 assert.ok(reading>=640);
 const fast=timeline({speed:2,reducedMotion:true,effectsOff:true});
 assert.equal(fast.find(step=>step.event===event).duration,Math.round(reading/2));
 for(const steps of [normal,fast]){
  assert.deepEqual(steps.filter(step=>step.event).map(step=>step.event.eventId),r.scoreTimeline.map(e=>e.eventId));
  assert.deepEqual(steps.map(s=>s.kind).filter(k=>['CHARGE','LUNGE','IMPACT'].includes(k)),['CHARGE','LUNGE','IMPACT']);
 }
 const fragment=submit('I want to play because he.').r;
 assert.equal(fragment.credit.base,fragment.credit.preRuneScore);
 assert.equal(buildPresentationTimeline(fragment).some(s=>s.event?.phase==='ACCURACY'),false);
});
