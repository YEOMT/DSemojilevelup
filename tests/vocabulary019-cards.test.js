import {replayPreCredit} from './helpers/historicalReceipt.js';
import test from 'node:test';
import {useLegacyBossRules} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {registryForVersion,formsForCard,createSentenceSnapshot} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {visibleForms,dictionaryForms} from '../src/ui/formView.js';
import {wordCardScore} from '../src/data/wordPolishPolicy.js';
import {meaningPreview} from '../src/engine/meaning.js';
import {checked,assignPiles} from './helpers/waterways-state.js';

const profile={...newProfile('Vocabulary actual-card QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
const word=(lemma,suffix)=>['card.'+lemma,'form.'+lemma+'.'+suffix];
const I=word('i','subject'),she=word('she','subject'),me=word('i','object'),you=word('you','object');
const a=word('a','a'),the=word('the','base'),school=word('school','singular'),book=word('book','singular');
const cases=[
 ['dream noun',[I,word('have','present'),a,word('dream','singular')],'frame.svo','rune.svo'],
 ['dream verb homograph',[I,word('dream','singular')],'frame.sv','rune.sv'],
 ['dreams verb homograph',[she,word('dream','plural')],'frame.sv','rune.sv'],
 ['dreamed past',[I,word('dream','verb.past')],'frame.sv','rune.past'],
 ['dreamed pp',[I,word('have','present'),word('dream','verb.pp')],'frame.sv','rune.presentPerfect'],
 ['picture noun',[I,word('like','present'),word('picture','plural')],'frame.svo','rune.svo'],
 ['pictures verb homograph',[she,word('picture','plural'),a,book],'frame.svo','rune.svo'],
 ['clean adjective',[the,school,word('be','is'),word('clean','base')],'frame.svc.adj','rune.svc'],
 ['clean verb homograph',[I,word('clean','base'),the,school],'frame.svo','rune.svo'],
 ['cleans verb',[she,word('clean','verb.third'),the,school],'frame.svo','rune.svo'],
 ['cleaner comparison',[the,school,word('be','is'),word('clean','comparative')],'frame.svc.adj','rune.svc'],
 ['taught SVOO',[she,word('teach','past'),me,a,book],'frame.svoo','rune.svoo'],
 ['taught passive pp',[she,word('be','was'),word('teach','pp'),word('to','base'),word('read','present')],'frame.svc.adj','rune.passive'],
 ['brought SVOO',[she,word('bring','past'),me,a,book],'frame.svoo','rune.svoo'],
 ['bought SVOO',[I,word('buy','past'),you,a,word('gift','singular')],'frame.svoo','rune.svoo'],
 ['lent SVOO',[she,word('lend','past'),me,a,book],'frame.svoo','rune.svoo'],
 ['teach SVOC',[she,word('teach','third'),me,word('to','base'),word('read','present')],'frame.svoc','rune.svoc'],
];

function assignedPhysical(spec,runeId,{legacy=false}={}){
 const c=new RunController({profile});checked(c,{type:'NEW_RUN',config:{seed:'v019.physical'}});checked(c,{type:'START_BATTLE'});
 const s=c.getState();
 if(legacy){useLegacyBossRules(s);delete s.gradingPolicy;delete s.contentManifest.gradingPolicy;}
 const registry=registryForVersion(s),ids=[];
 assert.equal(s.vocabularyPolicy,'vocabulary.0.19.0');
 for(const [index,[cardDefId,formId]]of spec.entries()){
  assert.ok(formsForCard(cardDefId,{registry}).some(f=>f.id===formId),'Actual form is not offered: '+formId);
  const instanceId='v019.copy.'+index;ids.push(instanceId);
  // Designated state supplies legal owned copies; gameplay below uses only
  // normal Controller commands, without changing HP, turns or score.
  s.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:index%4,specialEffectId:null};s.activeCardIds.push(instanceId);
 }
 const unlocks=['pack.svoo','pack.svoc.basic','pack.infinitive','pack.gerund','pack.time.past','pack.time.perfect','pack.time.progressive','pack.passive','pack.participles','pack.comparison'];
 s.eligibility.runOwnUnlocks=[...new Set([...s.eligibility.runOwnUnlocks,...unlocks])];
 s.runes.orderedInstanceIds=['v019.rune'];s.runes.instances={'v019.rune':{instanceId:'v019.rune',runeId,level:1}};
 c._state=s;assignPiles(c,{hand:ids});
 return {c,ids,registry};
}

for(const [label,spec,frame,runeId]of cases)test('0.19 physical Controller/form/save/attack '+label,()=>{
 const assigned=assignedPhysical(spec,runeId);let c=assigned.c;const {ids,registry}=assigned;
 const initial=c.getState(),rng=structuredClone(initial.rng),owned=initial.activeCardIds.slice();
 for(const [i,cardId]of ids.entries()){
  checked(c,{type:'ADD_CARD',cardId});checked(c,{type:'SET_FORM',cardId,formId:spec[i][1]});
 }
 // Moving a real card and undoing the move preserves explicit PAST/PP IDs.
 const first=ids[0];checked(c,{type:'REORDER_SENTENCE',cardId:first,index:ids.length});checked(c,{type:'REORDER_SENTENCE',cardId:first,index:0});
 const edited=c.getState();assert.deepEqual(edited.combat.sentenceSlots.map(s=>s.selection.formId),spec.map(x=>x[1]));
 assert.deepEqual(edited.rng,rng);assert.deepEqual(edited.activeCardIds,owned);
 assert.equal(c.dispatch({type:'SET_FORM',cardId:first,formId:'form.unregistered.fake'}).ok,false);assert.deepEqual(c.getState(),edited);
 assert.equal(validateRunState(edited,registry),true);
 c=new RunController({profile:c.getProfile(),initialState:JSON.parse(JSON.stringify(edited))});assert.deepEqual(c.getState(),edited);
 const before=c.getState(),command={type:'SUBMIT',commandId:'v019.submit',expectedRevision:before.revision,battleId:before.combat.enemyState.id};
 const result=checked(c,command).resolution,after=c.getState();
 assert.equal(result.status,'VALID');assert.equal(result.analysis.mainFrameId,frame);assert.ok(result.finalPower>0);
 assert.equal(result.sentenceSnapshot.languageVersion,'0.19.0');
 for(const id of ids){
  const def=registry.cardById[before.cardInstances[id].cardDefId];
  if(!['card.clean','card.dream','card.picture'].includes(def.id))continue;
  const role=result.analysis.resolvedTokenRoles.find(r=>r.cardInstanceId===id&&r.selectedLexemeId);
  assert.ok(role,'The actual multipurpose card resolves its selected lexical sense');
  const selected=registry.lexemeById[role.selectedLexemeId];assert.equal(selected.pos,role.selectedPos);
  const hint=meaningPreview(result.analysis,result.sentenceSnapshot);
  assert.ok(hint.segments.some(s=>s.cardIds.includes(id)&&s.textKo.includes(selected.glossKo)),'Korean meaning follows the resolved sense');
 }
 assert.deepEqual(result.sentenceSnapshot.orderedTokens.map(t=>t.selectionId),spec.map(x=>x[1]));
 const bases=result.scoreTimeline.filter(e=>e.phase==='CARD_BASE');assert.equal(bases.length,ids.length);
 for(const id of ids){const event=bases.find(e=>e.sourceId===id),card=before.cardInstances[id],def=registry.cardById[card.cardDefId];assert.equal(event.operand,wordCardScore(def,card.polishLevel,before.wordPolishPolicy));assert.equal(after.combat.discardIds.filter(x=>x===id).length,1);}
 assert.ok(result.scoreTimeline.some(e=>e.sourceId===runeId),'Actual grammar evidence must trigger '+runeId);
 assert.equal(after.combat.turnsRemaining,before.combat.turnsRemaining-1);assert.equal(after.stats.attacks,before.stats.attacks+1);
 assert.equal(after.combat.enemyState.hp,result.enemyHpAfter);assert.deepEqual(after.activeCardIds,owned);assert.deepEqual(after.rng,rng);
 assert.equal(c.dispatch(command).ok,false);assert.deepEqual(c.getState(),after);
 assert.equal(after.stats.history[0].attackId,result.attackId);assert.equal(after.stats.history[0].sentenceSnapshot.languageVersion,'0.19.0');
 assert.equal(validateRunState(after,registry),true);
 checked(c,{type:'FINISH_PRESENTATION',attackId:result.attackId});const finished=c.getState();
 assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:result.attackId}).ok,false);assert.deepEqual(c.getState(),finished);
 assert.equal(validateRunState(finished,registry),true);
 assert.deepEqual(new RunController({profile:c.getProfile(),initialState:JSON.parse(JSON.stringify(finished))}).getState(),finished);
});

for(const [label,spec]of [
 ['teach requires to',[she,word('teach','third'),word('we','object'),word('read','present')]],
 ['expect requires to',[I,word('expect','present'),word('he','object'),word('come','present')]],
 ['invite requires to',[I,word('invite','present'),word('he','object'),word('play','present')]],
])test('0.19 invalid core is a single real zero-damage submission: '+label,()=>{
 const {c,ids,registry}=assignedPhysical(spec,'rune.svoc',{legacy:true});
 replayPreCredit(c,registry);
 for(const [i,cardId]of ids.entries()){checked(c,{type:'ADD_CARD',cardId});checked(c,{type:'SET_FORM',cardId,formId:spec[i][1]});}
 const before=c.getState(),r=checked(c,{type:'SUBMIT',commandId:'v019.invalid'}).resolution,after=c.getState();
 assert.equal(r.status,'INVALID_CORE');assert.equal(r.finalPower,0);assert.equal(r.actualHpLoss,0);assert.equal(after.combat.enemyState.hp,before.combat.enemyState.hp);
 assert.equal(after.combat.turnsRemaining,before.combat.turnsRemaining-1);assert.equal(after.stats.attacks,before.stats.attacks+1);
 assert.ok(!r.scoreTimeline.some(e=>e.sourceId==='rune.svoc'));
 assert.deepEqual(after.rng,before.rng);assert.deepEqual(after.activeCardIds,before.activeCardIds);
 for(const id of ids)assert.equal(after.combat.discardIds.filter(x=>x===id).length,1);
 assert.equal(c.dispatch({type:'SUBMIT',commandId:'v019.invalid'}).ok,false);assert.deepEqual(c.getState(),after);assert.equal(validateRunState(after,registry),true);
});

test('0.19 homograph buttons merge POS choices but never past and p.p.; actual selected candidate survives serialization',()=>{
 const registry=registryForVersion('0.19.0');
 for(const lemma of ['clean','dream','picture']){
  const def=registry.cardById['card.'+lemma],lex=registry.lexemeById[def.lexemeId],forms=formsForCard(def,{registry}),visible=visibleForms(lex.pos,forms);
  const base=visible.filter(f=>f.surface===lemma);assert.equal(base.length,1);assert.equal(base[0].aliasFormIds.length,2);assert.ok(!base[0].labelKo.includes('복수'));
  if(lemma!=='clean'){const plural=visible.filter(f=>f.surface===lemma+'s');assert.equal(plural.length,1);assert.equal(plural[0].aliasFormIds.length,2);assert.equal(plural[0].labelKo,'복수 / 3인칭 단수');}
  const past=visible.find(f=>f.grammaticalFeatures.tense==='PAST'),pp=visible.find(f=>f.grammaticalFeatures.tense==='PAST_PARTICIPLE');
  assert.ok(past&&pp);assert.equal(past.surface,pp.surface);assert.notEqual(past.id,pp.id);
  const dictionary=dictionaryForms(lex,forms);assert.ok(dictionary.some(g=>g.label==='과거'));assert.ok(dictionary.some(g=>g.label==='p.p.'));
 }
 assert.ok(!formsForCard('card.dream',{registry}).some(f=>f.surface==='dreamt'));
 const cards=[{instanceId:'one',cardDefId:'card.dream',polishLevel:0}],slots=[{cardInstanceId:'one',selection:'form.dream.verb.pp'}];
 const snapshot=createSentenceSnapshot(slots,cards,{languageVersion:'0.19.0'}),copy=JSON.parse(JSON.stringify(snapshot));assert.deepEqual(copy,snapshot);assert.equal(copy.orderedTokens[0].selectionId,'form.dream.verb.pp');
 const duplicate={...copy,orderedTokens:[copy.orderedTokens[0],{...copy.orderedTokens[0],position:1}]};assert.equal(analyzeSentence(duplicate,registry).status,'ENGINE_ERROR');
});
