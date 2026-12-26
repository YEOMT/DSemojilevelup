import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gradingRegistry as registry} from '../src/data/language/index.js';
import {BALANCE_099,BETA_POLICY} from '../src/data/betaPolicy.js';
import {STAGE_BY_ID} from '../src/data/stages.js';
import {runesForVersion} from '../src/data/runes.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {buildRuneEvidence} from '../src/engine/runeEvidence.js';
import {comboEligibility} from '../src/engine/comboEligibility.js';
import {resolveAttack} from '../src/engine/stage.js';
import {deriveCombatRules} from '../src/engine/runes.js';
import {runeWitnesses099} from './helpers/rune-fx-witnesses.js';

const run={version:'0.14.0',config:{difficulty:1},betaPolicy:BETA_POLICY,balancePolicy:BALANCE_099};
const eligible=comboEligibility(run);
const events=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES');
const ids=r=>events(r).map(e=>e.sourceId.slice(5));
function attack(text,slots,{level=1,grade='FULL',stage='01',polishLevel=0}={}){
 const sentenceSnapshot=snapshotFromText(text,{registry}),analysis=analyzeSentence(sentenceSnapshot,registry);
 assert.equal(analysis.credit?.grade,grade,text);
 const cards=sentenceSnapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId,baseScore:10,polishLevel}));
 const equippedRunes=slots.map((s,i)=>({runeId:'rune.'+(Array.isArray(s)?s[0]:s),level:Array.isArray(s)?s[1]:level,instanceId:'slot.'+i}));
 const result=resolveAttack({analysis,cards,sentenceSnapshot,equippedRunes,policyVersion:run.version,comboEligibility:eligible,
  enemy:{kind:'NORMAL',hp:100,maxHp:100},stage:STAGE_BY_ID['stage.'+stage]});
 assert.ok(result.accepted,text);
 assert.equal(result.actualHpLoss+result.overkill,result.finalPower);
 for(const e of events(result)){
  assert.ok(e.runeReason&&e.runeInstanceId&&e.runeLevel&&e.runeCount&&e.evidenceRefs.length,e.sourceId+' '+text);
  assert.ok(e.highlightCardIds.length&&e.highlightCardIds.every(id=>cards.some(c=>c.instanceId===id)));
 }
 return result;
}

test('099 · G08/G09 count actual finite connections and deduplicate a shared nominal link',()=>{
 for(const [text,n,families] of [
  ['I know whether you like books and where you live.',3,['nominal']],
  ['I know that she is happy.',2,['nominal']],
  ['I know what to do.',0,['infinitive']],
  ['I know what to do and where he lives.',2,['infinitive','nominal']],
  ['I know the school where you work.',0,['relative']],
  ['I know where you work.',2,['nominal']],
  ['I run and you work and they smile and he reads.',4,[]],
  ['They read and write stories.',0,[]],
  ['Run to school because he needs help.',2,[]]
 ]){
  const r=attack(text,['clauseLink','pinkDiamond','relative']);
  assert.equal(r.runeEvidence['rune.clauseLink'].count,n,text);
  assert.deepEqual(r.runeEvidence['rune.pinkDiamond'].families,families,text);
  assert.deepEqual(ids(r),[...(n?['clauseLink']:[]),...(families.length>=2?['pinkDiamond']:[]),...(families.includes('relative')?['relative']:[])],text);
 }
});

test('099 · G10/G17/G20 deduplicate physical heads in sentence order, not by spelling or base part of speech',()=>{
 const slots=['roseQuartz','adverbs'];
 for(const [text,a,b] of [
  ['He works hard.',0,1],['It is a hard game.',1,0],['I am a student.',0,0],
  ['I make her tired.',1,0],['She is very honest and really healthy.',2,2],
  ['She is very very happy.',1,2],['He really works very hard.',0,3],['She really works very very hard.',0,4]
 ]){
  const r=attack(text,slots,{level:3});
  assert.deepEqual(ids(r),[...Array(a).fill('roseQuartz'),...Array(b).fill('adverbs')],text);
  assert.equal(r.postRuneScore-r.preRuneScore,a*60+b*80);
  assert.equal(new Set(events(r).flatMap(e=>e.highlightCardIds)).size,a+b);
  assert.deepEqual(events(r).filter(e=>e.sourceId==='rune.adverbs').map(e=>e.runeOrdinal),[1,2,3,4].slice(0,b));
  const repeated={...r.analysis,grammarHits:[...r.analysis.grammarHits,...r.analysis.grammarHits]};
  assert.equal(buildRuneEvidence(repeated,eligible)['rune.adverbs'].count,b);
 }
});

test('099 · G11/G13/G14 perfect and nonfinite roles come from actual VPs',()=>{
 const slots=['presentPerfect','progressive','gerund','pinkDiamond'];
 for(const [text,names,mithril=false] of [
  ['I have a book.',[]],['I have to run.',[]],['I had seen him.',[],true],
  ['I have been running.',['presentPerfect','progressive']],
  ['I have read the book that you have written.',['presentPerfect','pinkDiamond']],
  ['I am running.',['progressive']],['I like running.',['gerund']],['I see a running dog.',[]]
 ]){
  const r=attack(text,slots);
  assert.deepEqual(ids(r),names,text);
  if(names.includes('pinkDiamond'))assert.deepEqual(events(r).at(-1).runeFamilies,['perfect','relative']);
  assert.equal(r.runeEvidence['rune.unrealPresent'].eligible,mithril,text);
  for(const id of ['roseQuartz','moonstone'])assert.equal(r.runeEvidence['rune.'+id].eligible,false,text);
 }
 for(const level of [1,2,3]){
  const ratio=text=>{const e=events(attack(text,['infinitive','gerund'],{level}))[0];return e.operand.num/e.operand.den;};
  assert.equal(ratio('I like running.')>ratio('I want to run.'),level===1);
 }
});

test('099 · G12 a nested passive VP supplies one shared rune and stage 7 witness without changing grammar points',()=>{
 const slots=['infinitive','passive','pinkDiamond'];
 const r=attack('I want to be helped by you.',slots,{stage:'07'});
 assert.deepEqual(ids(r),slots);
 assert.equal(r.analysis.grammarHits.some(h=>h.tag==='VOICE.PASSIVE'),false);
 assert.deepEqual(r.scoreTimeline.find(e=>e.phase==='REGION').evidenceRefs,events(r)[1].evidenceRefs);
 assert.deepEqual(events(r)[2].runeFamilies,['passive','infinitive']);
 assert.equal(attack('I want to be helped by you.',[]).preRuneScore,r.preRuneScore);
 const other=attack('I want to be happy.',slots,{stage:'07'});
 assert.deepEqual(ids(other),['infinitive']);
 assert.equal(other.scoreTimeline.some(e=>e.phase==='REGION'),false);
});

test('099 · G15/G16 only independent facts create families, overflow keeps all origins and uses the last tier',()=>{
 for(const [text,families] of [
  ['Helped by you, I smiled.',['participleAdjunct']],['Seeing you, I would smile.',['participleAdjunct']],
  ['Having seen you, I smiled.',['participleAdjunct']],['Seeing you, I had seen him.',['perfect','participleAdjunct']],
  ['If I had seen you, I would have smiled.',['unreal']],
  ['If I saw the student who had seen you, I would smile.',['perfect','relative','unreal']]
 ]){
  const r=attack(text,['unrealPresent','moonstone','pinkDiamond','presentPerfect']);
  assert.deepEqual(ids(r),['unrealPresent',...(families.includes('participleAdjunct')?['moonstone']:[]),...(families.length>1?['pinkDiamond']:[])],text);
  assert.deepEqual(r.runeEvidence['rune.pinkDiamond'].families,families,text);
  if(families.includes('unreal'))assert.equal(r.runeEvidence['rune.clauseLink'].count,2);
  else assert.ok(events(r)[1].runeMainCardIds.length);
 }
 const [e]=events(attack('I know that she has been helped by the student who likes running.',['pinkDiamond'],{level:3}));
 assert.equal(e.runeCount,5);
 assert.deepEqual(Object.keys(e.runeFamilyCards),['perfect','passive','gerund','relative','nominal']);
 assert.deepEqual(e.operand,{num:7,den:2});
});

test('099 · G18/G19 no fabricated structure, preserve healthy siblings and the separate late comma adjustment',()=>{
 const slots=['adverbs','roseQuartz','clauseLink','perfectSentence'];
 assert.deepEqual(attack('Very really very hard.',slots,{grade:'ZERO'}).scoreTimeline,[]);
 const mixed=attack('I am happy and she are kind.',slots,{grade:'MINOR'});
 assert.deepEqual(ids(mixed),['roseQuartz','clauseLink']);
 assert.deepEqual(events(mixed)[0].highlightCardIds,[mixed.sentenceSnapshot.orderedTokens[2].cardInstanceId]);
 const q=attack('I know who she is and where she live and what she likes.',slots,{grade:'MINOR'});
 assert.equal(q.runeEvidence['rune.clauseLink'].count,3);
 assert.deepEqual(ids(attack('I know who is she and where is he.',slots,{grade:'MINOR'})),[]);
 const punct=attack('I am, happy.',slots),normal=attack('I am happy.',slots);
 assert.deepEqual(ids(punct),['roseQuartz','perfectSentence']);
 assert.equal(normal.postRuneScore,punct.postRuneScore);
 assert.equal(punct.scoreTimeline.filter(e=>e.sourceId==='PUNCTUATION.COMMA').length,1);
 assert.equal(punct.postPunctuationScore,Math.floor(punct.postRuneScore*9/10));
});

test('099 · 27 runes across three levels retain independent attack and resource semantics',()=>{
 const all=runesForVersion(run);
 assert.deepEqual(['COMMON','UNCOMMON','RARE'].map(k=>all.filter(r=>r.rarity===k).length),[12,9,6]);
 const base=deriveCombatRules(undefined,'traveler',1,[],{version:run.version,policy:run});
 for(const r of all)for(const level of [1,2,3]){
  const key=r.id.slice(5);
  if(r.group==='UTILITY'){
   const rules=deriveCombatRules(undefined,'traveler',1,[{runeId:r.id,level}],{version:run.version,policy:run});
   const field=({openingHand:'initialHand',handSize:'handLimit',discards:'discardActions',taaffeite:'turnLimit',malachite:'turnDraw'})[key];
   assert.equal(rules[field]-base[field],r.levelValues[level-1]);
   assert.deepEqual(ids(attack('I go.',[key],{level})),[]);
  }else{
   const result=attack(runeWitnesses099[key],[key],{level,polishLevel:key==='polished'?1:0});
   assert.ok(ids(result).includes(key),r.id);
   assert.deepEqual(ids(attack('Very really very hard.',[key],{level,grade:'ZERO'})),[]);
   const negative=({sv:'I am happy.',short:'I give you a book.',perfectSentence:'I am happy and she are kind.'})[key]??'I go.';
   assert.deepEqual(ids(attack(negative,[key],{level,grade:key==='perfectSentence'?'MINOR':'FULL'})),[],r.id);
  }
 }
});

test('099 · lengths 4, 5, 9, 10 and 24, mixed levels, order and per-operation flooring',()=>{
 for(const [n,text] of [
  [4,'I like my book.'],[5,'I like my good book.'],[9,'I like my good book and she likes books.'],
  [10,'I like my good book and she likes my books.'],
  [24,'I like my good book and she likes my books and he likes a new book and I want to read the book again.']
 ]){
  const r=attack(text,['short','longSentence'],{level:3,polishLevel:3});
  assert.deepEqual(ids(r),[n===4?'short':'longSentence']);
  const [e]=events(r);
  assert.equal(e.runeCount,n);
  assert.equal(e.operand.num/e.operand.den,n===4?2.4:n<=9?2.6:3.2);
 }
 const slots=[['svc',1],['adverbs',2],['roseQuartz',3],['short',2]];
 const a=attack('She is very happy.',slots),b=attack('She is very happy.',[...slots].reverse());
 const x=a.preRuneScore;
 assert.equal(a.postRuneScore,Math.floor((Math.floor(x*8/5)+35+60)*9/5));
 assert.equal(b.postRuneScore,Math.floor((Math.floor(x*9/5)+60+35)*8/5));
 assert.notEqual(a.postRuneScore,b.postRuneScore);
});
