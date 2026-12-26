import assert from 'node:assert/strict';
import test from 'node:test';
import {skyBattle} from './helpers/sky0241.js';
import {choose,submit} from './helpers/grammar0244.js';
import {assignedLibrary,place,checked} from './helpers/library-state.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';

const full=text=>{
 const {r}=submit(text);
 assert.equal(r.analysis.credit.grade,'FULL',text);
 assert.deepEqual(r.analysis.issues,[],text);
 assert.ok(r.finalPower>0,text);
 return r.analysis;
};

test('093 • propositions use a real finite child, a demonstrative is not an extra marker',()=>{
 for(const [text,marker] of [
  ['I feel that he needs her to go',2],['They felt that we had made a plan',2],
  ['She will feel that they are happy',3],['We have felt that books are important',3],
  ['I feel that she wants me to help her',2],['I feel he is kind',null],
  ['I know that game is hard',null],['I feel that is good',null],['I think that teacher reads books',null],
  ['They read that the game was hard',2],['I like that you read books',2],
  ['They teach that people are important',2],['I taught her that he was kind',3],
  ['She shows him that they can play',3],['I remember that we saw the teacher',2],
  ['I see that he likes that book',2],['We said that she was kind',2]
 ]){
  const a=full(text),goals=libraryTargetEvidence(a);
  assert.deepEqual(goals.map(g=>g.kind),['NOMINAL_THAT'],text);
  assert.equal(goals[0].markerCardId,marker==null?null:'test.word.'+marker,text);
  assert.equal(a.grammarHits.flatMap(h=>h.connectorCardIds??[]).length,Number(marker!=null),text);
  if(marker==null&&text.split(' ')[2]==='that'){
   const roles=a.resolvedTokenRoles.filter(r=>r.cardInstanceId==='test.word.2');
   assert.equal(roles.length,1);assert.ok(['SUBJECT','DETERMINER'].includes(roles[0].role));
  }
 }
 const inner=full('I feel that they think that you are happy');
 assert.equal(libraryTargetEvidence(inner).length,2);
 for(const text of ['I feel that game','I feel them play','I feel him running','I feel good',
  'I feel like him','We feel like reading books','I feel like he is kind','I like that game']){
  assert.deepEqual(libraryTargetEvidence(full(text)),[],text);
 }
});

test('093 • an object of the finite verb controls the infinitive, it cannot fill its gap',()=>{
 for(const [name,lead,action] of [
  ['game','they need her','play'],['book','she wants me','read'],['teacher','he wanted us','help'],
  ['game','they allow him','play'],['book','we will want her','make'],['book','you need him','write'],
  ['teacher','we invite you','see'],['book','they teach him','read'],['game','we want you','like'],
  ['book','they want me','give him']
 ]){
  const text='I know the '+name+' that '+lead+' to '+action;
  for(const input of [text,text.replace(' that ',' ')]){
   const a=full(input),[rel]=a.relativeClauses,[inf]=a.nonfinitePhrases;
   assert.equal(a.mainFrameId,'frame.svo',input);
   assert.equal(a.relativeClauses.length,1,input);
   assert.equal(rel.objectRole,'DIRECT_OBJECT',input);
   assert.equal(rel.range[1],input.split(' ').length,input);
   assert.equal(rel.markerOmitted,!input.includes(' that '));
   assert.equal(rel.gapGovernorNodeId,inf.nodeId,input);
   assert.equal(inf.antecedentNodeId,rel.antecedentNodeId);
   assert.equal(inf.function,'OBJECT_COMPLEMENT');
   const finite=a.clauses.find(c=>c.id===rel.childClauseId),embedded=a.clauses.find(c=>c.nodeId===inf.nodeId);
   assert.equal(finite.internalFrameId,'frame.svoc.to');
   assert.equal(finite.objectNodeId,inf.controllerNodeId);
   assert.notEqual(inf.controllerNodeId,inf.antecedentNodeId);
   assert.equal(finite.objectComplementNodeId,inf.nodeId);
   assert.equal(embedded.directObjectNodeId??embedded.objectNodeId,rel.antecedentNodeId);
   assert.equal(a.grammarHits.some(h=>h.tag==='FRAME.SVOC'),false);
   assert.deepEqual(libraryTargetEvidence(a),[]);
  }
 }
 for(const text of ['What do you want me to do?','I know what she needs him to read','I like the book they want to see'])
  assert.equal(full(text).nonfinitePhrases.at(-1).gapRole,'OBJECT',text);
});

test('093 • one physical error, one local deduction, a working repair and unaffected peers',()=>{
 for(const [text,index,to] of [
  ['I know that game are hard',4,'is'],['I feel that teacher are happy',4,'is'],
  ['I think that are good',3,'is'],
  ['He feel that people like games',1,'feels'],['I feel that they reads books',4,'read'],
  ['They felt that she were happy',4,'was'],['We feel that he can writes books',5,'write'],
  ['I feel that she have a book',4,'has'],['She feels that I likes music',4,'like'],
  ['I know the book that he need us to read',6,'needs'],['I like the game that they allow she to play',7,'her'],
  ['I see the teacher that you want he to help',7,'him'],['I know the book you want me to wrote',8,'write'],
  ['I like the game that they need me to plays',9,'play'],['I know the book they want him to to read',8,''],
  ['I have read the book that she wrote and she like music',10,'likes'],
  ['I read the game that they play and he know music',9,'knows']
 ]){
  const {r,ids}=submit(text),a=r.analysis,err=a.issues[0];
  assert.equal(a.credit.grade,'MINOR',text);
  assert.equal(a.issues.length,1,text);
  assert.deepEqual(err.cardIds,[ids[index]],text);
  assert.equal(err.position,index);
  const fixed=text.split(' ');fixed.splice(index,1,...(to?[to]:[]));
  assert.deepEqual(a.credit.examples,[fixed.join(' ')+'.'],text);
  assert.equal(choose(fixed.join(' ')).analysis.credit.grade,'FULL');
  assert.equal(a.credit.clauses.filter(c=>c.grade!=='FULL').length,1);
  assert.equal(r.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
  if(!to)assert.deepEqual(a.credit.excludedCardIds,[ids[index]]);
 }
});

test('093 • invalid dependencies cannot pass as clean, no last-card guessing',()=>{
 for(const text of [
  'I feel that they are','They feel that she can to come','I feel that he can to read books',
  'I feel that she can','We feel that I am','They feel that we can to play',
  'I know the game that he wants me to go','I see the teacher that we need them to help her',
  'I like the book that you want her to read it','I know the book she needs him to see it',
  'I like the game that she wants us to to play','I know the book we want him to to see',
  'I like the book that you want me to to write','I know the teacher they want her to smile'
 ]){
  const {r}=submit(text);
  assert.notEqual(r.analysis.credit.grade,'FULL',text);
  assert.deepEqual(libraryTargetEvidence(r.analysis),[],text);
  assert.ok(!r.analysis.relativeClauses?.some(rel=>rel.bonusEligible),text);
 }
});

test('093 • a duplicated final stranded preposition stays recoverable at the input boundary',()=>{
 for(const text of ['I know who you give it to to','I like the teacher that you give the book to to']){
  const {r,ids}=submit(text);
  assert.equal(r.analysis.credit.grade,'MINOR',text);
  assert.deepEqual(r.analysis.issues[0].cardIds,[ids.at(-1)]);
  assert.equal(r.analysis.issues[0].code,'EXTRA_WORD');
  assert.equal(r.analysis.credit.examples[0],text.slice(0,-3)+'.');
 }
});

test('093 • Sky gate needs an actual relative, not a repaired infinitive',()=>{
 for(const [tail,breaks] of [['to write',true],['to wrote',false],['to to write',false],['to write it',false]]){
  const c=skyBattle();
  const {r}=submit('I like the book that they want me '+tail,c);
  assert.equal(r.bossEffects.filter(e=>e.id==='boss.skyShield.release').length,+breaks,tail);
  if(!breaks)assert.equal(r.analysis.relativeClauses?.some(rel=>rel.bonusEligible)??false,false);
 }
});

test('093 • actual library turns, one region hit, healing and main-clause rune evidence',()=>{
 for(const round of [0,4])for(const [text,goal] of [
  ['I feel that people like books','NOMINAL_THAT'],['I feel what people think','NOMINAL_WHAT'],
  ['I feel that he thinks that she is happy','NOMINAL_THAT'],
  ['I feel that he can to go'],['I feel that book'],['I like the game that you want me to play']
 ]){
  const {c,slots}=assignedLibrary({version:'0.14.0',round,sentences:[text],runes:['rune.svo','rune.svoc']});
  place(c,slots[0]);
  const r=checked(c,{type:'SUBMIT'}).resolution;
  assert.deepEqual(r.scoreTimeline.filter(t=>t.phase==='RUNES').map(t=>t.sourceId),['rune.svo'],text);
  assert.equal(libraryTargetEvidence(r.analysis)[0]?.kind,goal,text);
  const region=r.scoreTimeline.filter(t=>t.phase==='REGION');
  assert.equal(region.length,Number(!!goal),text);
  if(goal)assert.equal(region[0].operand.num/region[0].operand.den,1.25);
  const cmd={type:'FINISH_PRESENTATION',attackId:r.attackId};
  checked(c,cmd);
  const s=c.getState();
  if(round===4){
   const turn=s.combat.libraryTurnEnds.at(-1);
   assert.ok(turn.hpAfterAttack>0&&turn.hpAfterAttack<3000);
   assert.equal(turn.hpAfterTurnEnd,goal?turn.hpAfterAttack:Math.min(3000,turn.hpAfterAttack+600)); // 095 D1, D2 verified separately
  }
  assert.ok(validateRunState(JSON.parse(JSON.stringify(s)),registryForVersion(s)));
  assert.equal(c.dispatch(cmd).ok,false);assert.deepEqual(c.getState(),s);
 }
});
