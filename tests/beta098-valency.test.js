import {test} from 'node:test';
import assert from 'node:assert/strict';
import {grading097,gradingRegistry as current,makeToken,formsForCard,registryForVersion,submissionRegistry} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {buildRuneEvidence} from '../src/engine/runeEvidence.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {validateRunState} from '../src/services/localStore.js';
import {visibleForms} from '../src/ui/formView.js';
import {cardModel} from '../src/ui/models.js';
import {start} from './helpers/grammar0244.js';
import {assignSentence,checked} from './helpers/waterways-state.js';

test('098 · the first partial-credit policy can replay its own receipt but cannot downgrade a later run',()=>{
 const legacy=start().getState();
 const recent=structuredClone(legacy);
 legacy.gradingPolicy=legacy.contentManifest.gradingPolicy='grading.091.v1';
 assert.equal(submissionRegistry(legacy,legacy.gradingPolicy),registryForVersion(legacy));
 assert.equal(submissionRegistry(legacy),current);
 assert.throws(()=>submissionRegistry(recent,legacy.gradingPolicy));
 assert.throws(()=>submissionRegistry(legacy,'grading.unknown'));
});

function parse(text,{registry=current,prefix='word',forms={},grade='FULL'}={}){
 const snapshot=snapshotFromText(text,{registry,prefix});
 for(const [position,id] of Object.entries(forms)){
  const t=snapshot.orderedTokens[position];
  const selected=makeToken(t.cardInstanceId,t.cardDefId,'form.'+id,t.position,registry);
  assert.equal(selected.surface,t.surface,text);
  snapshot.orderedTokens[position]=selected;
 }
 const before=structuredClone(snapshot);
 const a=analyzeSentence(snapshot,registry);
 assert.deepEqual(snapshot,before,text);
 assert.equal(a.credit?.policy,registry.gradingPolicy,text+' '+JSON.stringify(a.diagnostics));
 if(grade==='NOT_FULL'){
  assert.ok(['MINOR','LOCAL','FRAGMENT','ZERO'].includes(a.credit.grade),text);
  assert.ok(a.issues.length,text);
  return a;
 }
 assert.equal(a.credit.grade,grade,text+' '+JSON.stringify(a.issues));
 const ids=snapshot.orderedTokens.map(t=>t.cardInstanceId);
 if(grade==='FULL'){
  assert.equal(a.status,'VALID',text);
  assert.deepEqual(a.issues,[],text);
  assert.deepEqual(a.coverage.consumedCardIds,ids,text);
  assert.deepEqual(a.excludedCardIds,[],text);
  assert.deepEqual(a.resolvedTokenRoles.map(r=>r.cardInstanceId).sort(),ids.toSorted(),text);
 }else if(grade==='MINOR'){
  assert.equal(a.status,'VALID_WITH_ISSUES',text);
  assert.deepEqual(a.issues.map(i=>i.code),['SUBJECT_VERB_AGREEMENT'],text);
 }
 return a;
}
const roles=a=>a.resolvedTokenRoles.map(r=>r.role);
const main=a=>a.clauses.find(c=>c.id===a.mainClauseId);
const adverbs=a=>a.grammarHits.filter(h=>h.tag==='MODIFIER.ADVERB');

test('098 · intransitive finish shares tense, infinitive and relative-clause machinery',()=>{
 for(const text of ['I finish','The teacher finishes','They finished quickly','We can finish',
  'She will finish soon','He is finishing','Finish','We have finished']){
  const a=parse(text);
  assert.equal(main(a).internalFrameId,'frame.sv',text);
  assert.equal(main(a).objectNodeId,null,text);
  assert.ok(!roles(a).includes('OBJECT'),text);
 }
 const perfect=parse('I have finished',{forms:{2:'finish.pp'}});
 assert.ok(buildRuneEvidence(perfect)['rune.presentPerfect'].eligible);
 parse('I have finished',{registry:grading097,forms:{2:'finish.pp'},grade:'ZERO'});
 parse('I have finished',{forms:{2:'finish.past'},grade:'NOT_FULL'});
 const relative=parse('The teacher who has finished can go home');
 assert.equal(relative.relativeClauses[0].relativeRole,'SUBJECT');
 assert.ok(buildRuneEvidence(relative)['rune.relative'].eligible);
 const questions=parse('I know who has finished and who needs help',{forms:{4:'finish.pp',8:'help.noun.base'}});
 assert.equal(libraryTargetEvidence(questions).length,2);
 assert.equal(roles(questions).at(-1),'OBJECT');
 assert.equal(questions.resolvedTokenRoles.at(-1).selectedPos,'NOUN');
 assert.ok(!buildRuneEvidence(questions)['rune.relative'].eligible);
 assert.equal(main(parse('It takes him a day to finish')).internalFrameId,'frame.svoo');
 assert.equal(main(parse('When you have finished, help me')).mood,'IMPERATIVE');
 parse('The student have finished',{grade:'MINOR'});
});

test('098 · finish retains its transitive, extracted and gerund objects',()=>{
 assert.equal(main(parse('She finished my homework')).internalFrameId,'frame.svo');
 const gerund=parse('She finished reading the story');
 assert.equal(main(gerund).internalFrameId,'frame.svo.gerund');
 assert.ok(buildRuneEvidence(gerund)['rune.gerund'].eligible);
 assert.equal(parse('The new book they finished is good').relativeClauses[0].relativeRole,'OBJECT');
 const gap=parse('I know what they have finished');
 assert.equal(gap.embeddedQuestions[0].whRole,'OBJECT');
 assert.equal(gap.clauses.find(c=>c.role==='EMBEDDED_QUESTION').internalFrameId,'frame.svo');
 for(const text of ['They have finished the','We finish reading the','He will finish and the',
  'I enjoy','I admire','The student gave','We finish to play','I finish to read books']){
  parse(text,{grade:'NOT_FULL'});
 }
});

test('098 · bare direction attaches once after an object within its own predicate',()=>{
 for(const text of ['Take him home','They can bring the dog and the cat home','Bring the books you bought home',
  'The teacher sent the students home','She will bring us home','I have taken her home']){
  const a=parse(text);
  assert.equal(main(a).internalFrameId,'frame.svo',text);
  assert.equal(roles(a).at(-1),'ADVERB',text);
  const last=a.coverage.consumedCardIds.at(-1);
  assert.deepEqual(adverbs(a).map(h=>h.cardIds),[[last]],text);
  const object=a.nodes.find(n=>n.id===main(a).objectNodeId);
  assert.ok(!object.cardIds.includes(last),text);
  assert.ok(a.nodes.some(n=>n.type==='AdvP'&&n.headCardId===last),text);
 }
 for(const text of ['She take the children home','My teachers sends him home'])parse(text,{grade:'MINOR'});
 for(const text of ['Send home','Bring home','They take home','He sent him home home','Take him school',
  'We give him home','They sent me a gift home','It takes him time home','I finish home','I bring the home to']){
  parse(text,{grade:'NOT_FULL'});
 }
 for(const text of ['I go home','He came home','They are home'])assert.equal(roles(parse(text)).at(-1),'ADVERB');
 assert.equal(roles(parse('They are at home')).at(-1),'PP_OBJECT');
 assert.equal(roles(parse('I like my home')).at(-1),'OBJECT');
 assert.equal(roles(parse('They took the children to school')).at(-1),'PP_OBJECT');
 for(const text of ['It takes him time','We sent him a book','We gave her a gift']){
  assert.equal(main(parse(text)).internalFrameId,'frame.svoo');
 }
});

test('098 · explicit pronoun case is per copy, automatic and old menu choices remain contextual',()=>{
 const oldForms=formsForCard('card.she',{registry:grading097});
 assert.deepEqual(visibleForms('PRONOUN',oldForms).find(f=>f.surface==='her').aliasFormIds,
  ['form.she.object','form.she.possessive']);
 assert.deepEqual(roles(parse('Take her home',{registry:grading097,forms:{1:'she.object'}})),
  ['FINITE_VERB','DETERMINER','OBJECT']);
 assert.equal(roles(parse('Her friend likes music'))[0],'DETERMINER');
 assert.equal(roles(parse('We helped her'))[2],'OBJECT');
 for(const prefix of ['first','another']){
  const a=parse('Her friends gave her a gift',{prefix,forms:{0:'she.possessive',3:'she.object'}});
  assert.deepEqual(roles(a),['DETERMINER','SUBJECT','FINITE_VERB','INDIRECT_OBJECT','DETERMINER','DIRECT_OBJECT']);
  assert.deepEqual(roles(parse('They brought her new story home',{prefix,forms:{2:'she.possessive'}})).slice(2),
   ['DETERMINER','ADJECTIVE','OBJECT','ADVERB']);
 }
 assert.equal(main(parse('They bring her books',{forms:{2:'she.object'}})).internalFrameId,'frame.svoo');
 assert.equal(main(parse('They bring her books',{forms:{2:'she.possessive'}})).internalFrameId,'frame.svo');
 parse('My teacher help her today',{forms:{3:'she.object'},grade:'MINOR'});
 parse('They met her',{forms:{2:'she.possessive'},grade:'NOT_FULL'});
 parse('Her dog is happy',{forms:{0:'she.object'},grade:'NOT_FULL'});
});

test('098 · two choices for the same spelling lead to different objects and adverb rune evidence',()=>{
 for(const [formId,direction] of [['form.she.object',true],['form.she.possessive',false]]){
  const c=start(),ids=assignSentence(c,'I take her home'),s=c.getState();
  s.runes.orderedInstanceIds=['jade'];
  s.runes.instances.jade={instanceId:'jade',runeId:'rune.adverbs',level:1};
  c._state=s;
  const model=cardModel(s.cardInstances[ids[2]],null,s);
  assert.deepEqual(visibleForms(model.pos,model.forms).filter(f=>f.surface==='her').map(f=>f.id),
   ['form.she.object','form.she.possessive']);
  checked(c,{type:'SET_FORM',cardId:ids[2],formId});
  const edited=JSON.parse(JSON.stringify(c.getState()));
  assert.deepEqual(edited.combat.sentenceSlots[2].selection,{formId,fixedCase:true});
  assert.ok(validateRunState(edited,current));
  const r=checked(c,{type:'SUBMIT'}).resolution,a=r.analysis;
  assert.equal(r.sentenceSnapshot.orderedTokens[2].selectionId,formId);
  assert.equal(a.credit.grade,'FULL');
  assert.deepEqual(roles(a).slice(-2),direction?['OBJECT','ADVERB']:['DETERMINER','OBJECT']);
  assert.deepEqual(a.nodes.find(n=>n.id===main(a).objectNodeId).cardIds,direction?[ids[2]]:ids.slice(-2));
  const triggers=r.scoreTimeline.filter(e=>e.sourceId==='rune.adverbs');
  assert.deepEqual(triggers.map(e=>e.highlightCardIds),direction?[[ids[3]]]:[]);
  if(direction)assert.deepEqual(triggers[0].evidenceRefs,[adverbs(a)[0].id]);
  checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  assert.ok(validateRunState(JSON.parse(JSON.stringify(c.getState())),current));
 }
});

import {as098} from './helpers/pre-beta.js';
test('098 · an edited 097 alias is contextual until its case is selected on resume',()=>{
 const c=start(),ids=assignSentence(c,'Her friends gave her a gift'),saved=c.getState();
 as098(saved);
 saved.gradingPolicy=saved.contentManifest.gradingPolicy=grading097.gradingPolicy;
 // The old picker had one button for both readings of her.
 for(const index of [0,3])saved.combat.sentenceSlots[index].selection={formId:'form.she.object'};
 assert.ok(validateRunState(saved,grading097));
 assert.ok(c.restoreRun(saved).ok);
 const model=cardModel(saved.cardInstances[ids[0]],saved.combat.sentenceSlots[0].selection,c.getState());
 assert.equal(visibleForms(model.pos,model.forms).filter(f=>f.surface==='her').length,2);
 checked(c,{type:'SET_FORM',cardId:ids[3],formId:'form.she.object'});
 const r=checked(c,{type:'SUBMIT'}).resolution;
 assert.equal(r.sentenceSnapshot.gradingPolicy,current.gradingPolicy);
 assert.equal(r.analysis.credit.grade,'FULL');
 const first=r.sentenceSnapshot.orderedTokens[0],second=r.sentenceSnapshot.orderedTokens[3];
 assert.equal(first.selectionId,second.selectionId);
 assert.equal(first.fixedCase,undefined);
 assert.equal(second.fixedCase,true);
 assert.equal(roles(r.analysis)[0],'DETERMINER');
 assert.equal(roles(r.analysis)[3],'INDIRECT_OBJECT');
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 assert.ok(validateRunState(c.getState(),grading097));
 const changed=JSON.parse(JSON.stringify(c.getState()));
 delete changed.stats.history[0].sentenceSnapshot.orderedTokens[3].fixedCase;
 assert.throws(()=>validateRunState(changed,grading097));
});
