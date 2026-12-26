import {replayPreCredit} from './helpers/historicalReceipt.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pairs,submit,start,choose} from './helpers/grammar0244.js';
import {registryForVersion,registryForReceipt} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {validateRunState} from '../src/services/localStore.js';
import {RunController} from '../src/game/runController.js';
import {checked} from './helpers/waterways-state.js';

import {skyShieldEvent} from '../src/engine/skyShield.js';

function verifyPair({id,valid,invalid,index,expected,code}){
 const {r:good}=submit(valid);
 assert.equal(good.status,'VALID',id+' '+valid);
 assert.equal(good.analysis.issues.length,0);
 assert.ok(good.finalPower>0&&good.actualHpLoss>0);
 const tokens=good.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId);
 assert.deepEqual(good.scoreTimeline.filter(e=>e.phase==='CARD_BASE').map(e=>e.sourceId),tokens);
 const {r,ids}=submit(invalid);
 assert.ok(['VALID_WITH_ISSUES','INVALID_CORE'].includes(r.status),invalid);
 assert.deepEqual(r.analysis.issues.map(i=>i.code),[code],invalid);
 const [issue]=r.analysis.issues;
 assert.deepEqual(issue.cardIds,[ids[index]],invalid);
 const word=r.sentenceSnapshot.orderedTokens[index].surface;
 assert.equal(word.toLowerCase(),invalid.replace(/[.?!]$/,'').split(' ')[index].toLowerCase());
 assert.ok(issue.messageKo.includes(word)&&issue.messageKo.includes('→'),issue.messageKo);
 // Correct the selected pronoun in place. A reference may have changed
 // the noun, person or tense, which is not inferable from the wrong form.
 let correction=expected.toLowerCase();
 if(code==='PRONOUN_CASE'){
  assert.match(issue.messageKo,/목적격/);
  correction={i:'me',he:'him',she:'her',they:'them',we:'us'}[word.toLowerCase()];
 }else if(expected==='did'&&word==='does'){
  // The selected auxiliary is present. Repair its agreement in that tense.
  correction='do';
 }
 assert.equal(issue.messageKo.split('→ ')[1].split(' ·')[0].toLowerCase(),correction,issue.messageKo);
 const penalties=r.scoreTimeline.filter(e=>e.phase==='ACCURACY'&&e.sourceType==='GRAMMAR');
 if(r.status==='VALID_WITH_ISSUES'){
  assert.equal(penalties.length,1);assert.deepEqual(penalties[0].highlightCardIds,[ids[index]]);
  assert.equal(penalties[0].sourceId,code);
 }else{
  assert.equal(r.finalPower,0);assert.equal(penalties.length,0);
  assert.equal(r.feedbackKo,issue.messageKo);
 }
}
for(const pair of pairs)test('244 '+pair.id+' '+pair.valid,()=>verifyPair(pair));

test('v0.24.3 persisted encounter and receipt retain their original interpretation',()=>{
 const {before,saved}=JSON.parse(readFileSync(new URL('./fixtures/classroom243-save.json',import.meta.url)));
 for(const state of [before,saved])assert.ok(validateRunState(state,registryForVersion(state)));
 const old=saved.stats.history[0],view=registryForReceipt(saved,old);
 assert.ok(view.languageClassroom243&&!view.languageLink244);
 const c=new RunController({initialState:before,profile:start().getProfile()});
 const next=new RunController({initialState:before,profile:start().getProfile()});
 const attack=checked(next,{type:'SUBMIT',commandId:'new'}).resolution;
 assert.equal(attack.analysis.credit.policy,'grading.097.v1');
 assert.equal(attack.status,'VALID');
 assert.equal(registryForReceipt(before,attack).gradingPolicy,'grading.097.v1');
 replayPreCredit(c,view);
 const replay=checked(c,{type:'SUBMIT',commandId:'replay'}).resolution;
 assert.equal(replay.status,old.status);
 assert.deepEqual(replay.analysis.issues,old.analysis.issues);
 assert.equal(replay.finalPower,old.finalPower);
 const current=submit('What do you want me to do?').saved;
 assert.equal(registryForVersion(current).languageLink244,true);
 assert.equal(analyzeSentence(old.sentenceSnapshot,registryForVersion(current)).status,'VALID');
 assert.equal(analyzeSentence(old.sentenceSnapshot,view).status,old.status);
});
test('licensed subject and object links do not invent clause or shield credit',()=>{
 for(const sentence of ['What do you want to do?','I want him to read it','It is easy for me to read this book',
  'He is strong enough to help us','What do you think?','What do you think of him?',
  'What time is it?','He runs faster than I do','She is better at music than me',
  'What does he like?','I can run faster than she can','I can run faster than she can run']){
  const {analysis:a}=choose(sentence);
  assert.equal(a.status,'VALID',sentence);
  assert.ok(skyShieldEvent(a,100,{active:true}).bossStateAfter.active,sentence);
 }
 for(const sentence of ['I know what time it is','I know who they play with',
  'I know what she looks like','What do you think she wants?','I know what he is like']){
  const {analysis:a}=choose(sentence);
  assert.equal(a.status,'VALID',sentence);
  assert.equal(skyShieldEvent(a,100,{active:true}).bossStateAfter.active,false,sentence);
 }
 for(const sentence of ['She can','What does she look with?','What did you do it?',
 'I know what time does he go home','What time he goes home?','What do you think he wants it?',
 'What do you want him to do it?','Who did she work at?','What does he eat at?']){
  assert.equal(choose(sentence).analysis.status,'INVALID_CORE',sentence);
 }
 const {analysis:a}=choose('What did she wants I to does?');
 assert.deepEqual(a.issues.map(i=>i.position),[3,4,6]);
 assert.equal(new Set(a.issues.map(i=>i.causeId)).size,3);
});

test('a restored new run keeps the new policy, exact form selections and individual error IDs',()=>{
 const {saved,before,r}=submit('What do you want I to do?');
 const c=new RunController({initialState:JSON.parse(JSON.stringify(before)),profile:start().getProfile()});
 const replay=checked(c,{type:'SUBMIT',commandId:'resumed'}).resolution;
 assert.deepEqual(replay.analysis.issues,r.analysis.issues);
 assert.equal(replay.finalPower,r.finalPower);
 assert.ok(registryForReceipt(saved,r).languageLink244);
 assert.deepEqual(replay.sentenceSnapshot.orderedTokens,r.sentenceSnapshot.orderedTokens);
});
