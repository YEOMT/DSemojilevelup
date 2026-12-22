import {test} from 'node:test';
import assert from 'node:assert/strict';
import {creditBreakdown} from '../src/engine/clauseCredit.js';
import {GRADING_POLICY} from '../src/data/betaPolicy.js';
import {submit,start} from './helpers/grammar0244.js';
import {assignSentence,checked} from './helpers/waterways-state.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';

function value(base,groups,bounds){
  const ids=[];
  const clauses=groups.map(([grade,w],i)=>({id:'c'+i,grade,cardIds:Array.from({length:w},()=>{
    const id='word.'+ids.length;ids.push(id);return id;
  })}));
  const grade=groups.at(-1)?.[0]??'ZERO';
  return creditBreakdown({policy:GRADING_POLICY,grade,clauses},ids,base,bounds).preRuneScore;
}

test('091 integer policy • 12 reference vectors, limits and unique contribution',()=>{
  for(const [base,groups,bounds,expected] of [
    [65,[['FULL',2]],{},65],
    [65,[['MINOR',2]],{},52],
    [153,[['MINOR',4]],{},122],
    [331,[['FULL',3],['MINOR',3]],{floor:126},297],
    [100,[['LOCAL',3]],{},65],
    [70,[['FRAGMENT',2]],{},28],
    [226,[['FULL',4]],{floor:226,cap:226},226],
    [131,[['FULL',3],['FRAGMENT',2]],{floor:126},126],
    [300,[['MINOR',4]],{cap:201},201],
    [300,[['FULL',2],['FULL',4],['MINOR',3]],{},280],
    [1,[['FRAGMENT',1]],{},1],
    [0,[],{},0],
  ])assert.equal(value(base,groups,bounds),expected);
  for(const base of [1,2,20,81,153,1000,Number.MAX_SAFE_INTEGER]){
    const scores=['FRAGMENT','LOCAL','MINOR','FULL'].map(g=>value(base,[[g,24]]));
    assert.deepEqual(scores,[...scores].sort((a,b)=>a-b));
    assert.equal(scores.at(-1),base);
  }
  for(const bounds of [{floor:50,cap:49},{cap:301},{floor:-1},{cap:0}])
    assert.throws(()=>value(300,[['LOCAL',3]],bounds));
  for(const w of [0,25])assert.throws(()=>value(100,[['MINOR',w]]));
  assert.throws(()=>value(Number.MAX_SAFE_INTEGER+1,[['FULL',2]]));
  for(const id of ['a','c']){
    const clauses=[{id:'1',grade:'FULL',cardIds:['a']},{id:'2',grade:'MINOR',cardIds:[id]}];
    assert.throws(()=>creditBreakdown({grade:'MINOR',clauses},['a','b'],100));
  }
});

const bySource=(r,id)=>r.scoreTimeline.filter(event=>event.sourceId===id);
const adjustments=r=>r.scoreTimeline.filter(event=>event.phase==='ACCURACY');

test('091 classroom anchor scores • one adjustment, no synthetic role or sentence badge',()=>{
  for(const [text,grade,base,pre,power] of [
    ['She runs','FULL',65,65,81],
    ['She run','MINOR',65,52,65],
    ['A dream makes really books','MINOR',153,122,152],
    ['I like books and she likes really games','MINOR',331,297,371],
    ['I want to play because he','FRAGMENT',226,226,282],
    ['him they a she','ZERO',0,0,0],
  ]){
    const {r}=submit(text);
    assert.equal(r.analysis.credit.grade,grade,text);
    assert.equal(r.preRuneScore,pre,text);
    assert.equal(r.finalPower,power,text);
    assert.equal(r.actualHpLoss,Math.min(power,r.enemyHpBefore),text);
    if(grade!=='ZERO')assert.equal(r.credit.base,base,text);
    assert.equal(adjustments(r).length,Number(base>pre),text);
    if(base>pre){
      const [event]=adjustments(r);
      assert.equal(event.before,base);
      assert.equal(event.after,pre);
      assert.equal(event.causeIds.length,1);
    }
    if(grade!=='FULL')assert.equal(bySource(r,'COMPLETE_SENTENCE').length,0);
  }
  const {r}=submit('I happy');
  assert.equal(r.credit.grade,'LOCAL');
  assert.equal(r.scoreTimeline.some(e=>e.phase==='MAIN_FRAME'||e.phase==='REGION'),false);
  assert.deepEqual(adjustments(r)[0].gaps,[1]);
  const {r:fragment}=submit('I want');
  assert.equal(fragment.credit.grade,'FRAGMENT');
  assert.equal(fragment.scoreTimeline.some(e=>e.phase==='COMPLETE_BONUS'||e.phase==='MAIN_FRAME'),false);
  assert.equal(fragment.preRuneScore,Math.floor(fragment.credit.base*0.4));
});

test('091 connected clause rates preserve an independent original and count a shared marker zero times',()=>{
  const {r:ok}=submit('I like books');
  const {r:mix,ids}=submit('I like books and she likes really games');
  assert.equal(mix.credit.floor,ok.preRuneScore);
  assert.deepEqual(mix.credit.clauses.map(c=>[c.weight,c.rate]),[[3,100],[3,80]]);
  const weighed=new Set(mix.credit.clauses.flatMap(c=>c.cardIds));
  assert.equal(weighed.has(ids[3]),false);
  assert.equal(weighed.has(ids[6]),false);
  assert.ok(bySource(mix,ids[3]).length===1);
  assert.deepEqual(adjustments(mix)[0].highlightCardIds,[ids[6]]);
  const {r:two}=submit('She like book');
  assert.equal(two.credit.grade,'LOCAL');
  assert.equal(adjustments(two).length,1);
  assert.equal(adjustments(two)[0].causeIds.length,2);
  const {r:tail}=submit('I like music and I want');
  assert.ok(tail.preRuneScore>=submit('I like music').r.preRuneScore);
});

function withRunes(text,names,polish=-1){
  const c=start(),ids=assignSentence(c,text),s=c.getState();
  if(polish>=0)s.cardInstances[ids[polish]].polishLevel=3;
  s.eligibility.runOwnUnlocks=['pack.clauseLink','pack.svoo','pack.infinitive','pack.svoc.basic','pack.time.perfect'];
  for(const name of names){
    const rune={runeId:'rune.'+name,instanceId:'test.'+name,level:2};
    s.runes.orderedInstanceIds.push(rune.instanceId);
    s.runes.instances[rune.instanceId]=rune;
  }
  c._state=s;
  const r=checked(c,{type:'SUBMIT'}).resolution;
  checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  assert.ok(validateRunState(c.getState(),registryForVersion(s)));
  assert.deepEqual(r.proposedStateEffects.discardCardIds,ids);
  return {ids,r};
}
test('091 padding cannot activate length, polish, adverb or virtual grammar effects',()=>{
  const runes=['longSentence','polished','adverbs'];
  const {r:base}=withRunes('A dream makes books',runes);
  const {r:padded,ids}=withRunes('A dream makes really books',runes,3);
  assert.equal(padded.credit.base,base.preRuneScore);
  assert.ok(padded.finalPower<base.finalPower);
  assert.ok(!padded.scoreTimeline.some(e=>e.phase==='RUNES'||e.sourceId===ids[3]));
  assert.ok(withRunes('A dream really makes books',runes,2).r.scoreTimeline.filter(e=>e.phase==='RUNES').length===3);
  const {r:short}=withRunes('A dream makes really books',['short']);
  assert.equal(bySource(short,'rune.short').length,0);
  const {r:unrelated}=withRunes('She run',['sv','perfectSentence']);
  assert.equal(bySource(unrelated,'rune.sv').length,1);
  assert.equal(bySource(unrelated,'rune.perfectSentence').length,0);
  for(const [text,rune] of [['I happy','svc'],['He wants play games','infinitive'],['I like books and she a student','clauseLink'],['I have dream','presentPerfect']]){
    const {r}=withRunes(text,[rune]);
    assert.ok(r.preRuneScore>0,text);
    assert.equal(bySource(r,'rune.'+rune).length,0,text);
  }
  const {r:linked}=withRunes('I like books and she like games',['clauseLink']);
  assert.equal(bySource(linked,'rune.clauseLink').length,1);
});

test('091 repeated adjuncts and duplicate cards never buy a polish or length bonus',()=>{
  for(const [clean,padded,extra] of [
    ['I play with him','I play with him with him',4],
    ['They go to school','They go to school to school',5],
    ['I run quickly','I run quickly quickly quickly',4],
    ['She can run','She can to run',2],
    ['I like music','I I like music',1],
  ]){
    const runes=['longSentence','polished','adverbs'];
    const {r:control}=withRunes(clean,runes);
    const {r,ids}=withRunes(padded,runes,extra);
    assert.equal(r.credit.grade,'MINOR',padded);
    assert.ok(r.analysis.excludedCardIds.includes(ids[extra]));
    assert.equal(r.credit.base,control.preRuneScore,padded);
    assert.ok(r.finalPower<=control.finalPower,padded);
    assert.equal(r.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
    assert.equal(bySource(r,'rune.polished').length,0,padded);
    assert.equal(bySource(r,'rune.longSentence').length,0,padded);
  }
});

test('091 actual 1–5 frame bonuses + runes use only the supported physical argument pattern',()=>{
  for(const [text,rune] of [
    ['She runs','sv'],['She is happy','svc'],['I like books','svo'],
    ['I give him a book','svoo'],['I make him work','svoc'],
  ]){
    const {r,ids}=withRunes(text,[rune,'perfectSentence']);
    assert.equal(r.credit.grade,'FULL',text);
    assert.equal(r.scoreTimeline.filter(e=>e.phase==='MAIN_FRAME').length,1,text);
    assert.equal(bySource(r,'FRAME.'+rune.toUpperCase()).length,1,text);
    const [bonus]=bySource(r,'rune.'+rune);
    assert.ok(bonus?.after>bonus?.before,text);
    assert.ok(bonus.highlightCardIds.length&&bonus.highlightCardIds.every(id=>ids.includes(id)),text);
    assert.equal(bySource(r,'rune.perfectSentence').length,1,text);
  }
});

// Deterministic diagonal through the bundled 2,700 pairs, using a new run
// and real instance IDs for each SUBMIT, presentation finish and save replay.
const samples=[
  ['I','like','games'],['You','read','the story'],['We','play','music'],
  ['They','need','a friend'],['My friends','know','him'],['He','sees','the dog'],
  ['She','makes','a plan'],['My friend','wants','a book'],
  ['The student','helps','my friends'],['The teacher','watches','the game']
];
for(const prefix of ['','I like books and ','I think that '])
for(const adverb of ['really','often','always']){
  test('091 committed scale • '+(prefix||'simple ')+adverb+' × 10 pairs',()=>{
    for(const [subject,verb,object] of samples){
      const head=prefix+(prefix&&subject!=='I'?subject[0].toLowerCase()+subject.slice(1):subject);
      const good=submit([head,adverb,verb,object].join(' ')).r;
      const badText=[head,verb,adverb,object].join(' ');
      const {r:bad,ids}=submit(badText);
      const id=ids[head.split(' ').length+1];
      assert.equal(good.credit.grade,'FULL',badText);
      assert.equal(bad.credit.grade,'MINOR',badText);
      assert.equal(bad.analysis.issues.length,1,badText);
      assert.deepEqual(bad.analysis.issues[0].cardIds,[id],badText);
      assert.equal(bad.analysis.issues[0].code,'MISPLACED_ADVERB',badText);
      assert.equal(bySource(bad,id).length,0,badText);
      assert.equal(adjustments(bad).length,1,badText);
      assert.ok(good.finalPower>bad.finalPower&&bad.finalPower>0,badText);
      assert.equal(bySource(bad,'LINK.CLAUSE').length,Number(!!prefix),badText);
    }
  });
}
