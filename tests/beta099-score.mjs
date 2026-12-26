// Assigned cases, not a measure of expedition win rate. The authored CSVs
// provide inputs and independent assertions only. No production imports them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const baseline=process.argv[2]==='--baseline';
const load=p=>import(pathToFileURL(resolve(baseline?process.argv[3]:'.','src',p+'.js')).href);
const {RunController}=await load('game/runController');
const {newProfile}=await load('services/localStore');
const {GUIDED_VERSION}=await load('game/guidedTutorial');
const {registryForVersion}=await load('data/language/index');
const {runesForVersion}=await load('data/runes');
const {snapshotFromText}=await load('engine/grammar/index');
const {resolveAttack}=await load('engine/stage');
const {addSafe,multiplyFloor}=await load('engine/numeric');
const {cleanupTemporaryCards}=await load('game/temporaryCards');

function table(file){
 const [names,...lines]=readFileSync(new URL('./fixtures/beta099/'+file+'.csv',import.meta.url),'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 return lines.map(line=>{
  const values=line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.replace(/^"|"$/g,''));
  assert.equal(values.length,names.split(',').length);
  return Object.fromEntries(names.split(',').map((k,i)=>[k,values[i]]));
 });
}
const sentences=table('structure_120'),loadouts=table('fixed_loadouts');
assert.equal(sentences.length,120);
assert.equal(loadouts.length,258);
const starts=[1,4,8,13,18,23,28,33,38,43];
const registryCheck=run=>runesForVersion(run).filter(r=>r.group!=='UTILITY'&&['ADD_SCORE','MULTIPLY_SCORE'].includes(r.operation)).map(r=>r.id.slice(5));
const list=s=>s.split('|').filter(Boolean).sort();
function fixtures(difficulty){
 let context;
 const c=new RunController({profile:{...newProfile('Structure QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,
  difficulty2Unlocked:true,storyClearCount:1,finalClearIds:['qa.clear']},
  attackResolver:args=>{context=structuredClone(args);return resolveAttack(args);}});
 const send=(type,data={})=>{
  const result=c.dispatch({type,...data});
  assert.ok(result.ok,type+' '+result.message);
  return result;
 };
 send('NEW_RUN',{config:{seed:'qa-022-student-examples',difficulty}});
 send('START_BATTLE');
 const initial=c.getState();
 cleanupTemporaryCards(initial);
 initial.config.qaFixture=true;
 initial.combat=null;
 initial.tutorial.visible=false;
 // The old comparison package opened all grammar for its baseline.
 // A new run has to qualify by its own policy, without touching unlocks.
 if(baseline)initial.eligibility.runOwnUnlocks=['pack.participial.active','pack.participial.passive','pack.relativeAdverb','pack.relative','pack.passive','pack.participles','pack.causativePerception','pack.comparison','pack.degree','pack.clauseLink','pack.svoo','pack.svoc.basic','pack.infinitive','pack.gerund','pack.corridor','pack.time.perfect','pack.time.past','pack.time.progressive','pack.time.futureWill'];
 else assert.equal(initial.balancePolicy,'balance.099.v1');
 const pool=registryCheck(initial);
 assert.equal(pool.length,baseline?19:22);
 return {pool,submit:sample=>{
  const state=structuredClone(initial),n=Number(sample.battle),i=starts.findLastIndex(x=>n>=x);
  state.progress={stageId:'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n,contentBoundary:null};
  const snap=snapshotFromText(sample.sentence,{registry:registryForVersion(state)});
  const slots=snap.orderedTokens.map((token,index)=>{
   const id='score.'+sample.id+'.'+index;
   assert(token.cardDefId);
   state.cardInstances[id]={instanceId:id,cardDefId:token.cardDefId,polishLevel:0,specialEffectId:null};
   state.activeCardIds.push(id);
   return {cardInstanceId:id,selection:{formId:token.selectionId}};
  });
  c._beginBattle(state);
  const b=state.combat;
  b.sentenceSlots=slots;
  b.handIds=[];
  b.drawIds=[...initial.activeCardIds,...(b.temporaryCardIds??[])];
  b.discardIds=[];
  b.battleDirty=true;
  c._state=state;
  c.undo=[];
  if(snap.punctuation.length)send('SET_COMMA',{afterCardInstanceId:slots[snap.punctuation[0].gapIndex-1].cardInstanceId});
  const r=send('SUBMIT').resolution;
  assert.equal(r.credit.grade,sample.grade,sample.id);
  assert.equal(r.cardScoringSnapshot.length,+sample.wordCards);
  assert.equal(r.postPunctuationScore,r.preRuneScore);
  send('FINISH_PRESENTATION',{attackId:r.attackId});
  return {r,equip:(names,level)=>resolveAttack({...context,
    equippedRunes:names.map((id,i)=>({runeId:'rune.'+id,instanceId:'tmp.'+i,level}))})};
 }};
}

// Discover real operands from every attack rune at every level. Search all
// slot orders with the engine's integer primitives, then replay the winner.
function best(events,limit,base){
 let max=-1,slots,trials=0;
 function visit(names,score){
  if(names.length===Math.min(limit,events.size)){
   if(score>max){max=score;slots=names;}
   trials++;
   return;
  }
  for(const [id,group] of events){
   if(names.includes(id))continue;
   let next=score;
   for(const event of group)next=event.operation==='ADD'?addSafe(next,event.operand):multiplyFloor(next,event.operand);
   visit([...names,id],next);
  }
 }
 visit([],base);
 return {max,slots,trials};
}

const runeEvents=r=>r.scoreTimeline.filter(e=>e.phase==='RUNES');
let fixed=0,coverage=0,groups=0,paths=0;
for(const difficulty of [1,2]){
 const {pool,submit}=fixtures(difficulty);
 const results=[[],[],[]];
 for(const sample of sentences){
  const {r,equip}=submit(sample),limit=sample.stage<4?3:4;
  if(!baseline){
   const ev=r.runeEvidence;
   assert.equal(r.scoreTimeline.filter(e=>e.phase==='REGION').length,+sample.region,sample.id);
   assert.equal(ev['rune.clauseLink'].count,+sample.lapisFiniteCount,sample.id);
   assert.deepEqual([...ev['rune.pinkDiamond'].families].sort(),list(sample.advancedFamilies),sample.id);
  }
  for(const level of [1,2,3]){
   const map=new Map();
   for(let i=0;i<pool.length;i+=limit){
    groups++;
    const attack=equip(pool.slice(i,i+limit),level);
    for(const e of runeEvents(attack)){
     const name=e.sourceId.slice(5);
     if(!map.has(name))map.set(name,[]);
     map.get(name).push(e);
    }
   }
   if(!baseline){
    assert.deepEqual([...map.keys()].sort(),list(sample.expectedActiveIfEquipped),sample.id);
    assert.equal(map.get('roseQuartz')?.length??0,+sample.adjectives,sample.id);
    assert.equal(map.get('adverbs')?.length??0,+sample.adverbs,sample.id);
    assert.equal(Math.min(4,map.get('pinkDiamond')?.[0]?.runeCount??0),+sample.pinkBucket,sample.id);
   }
   const {max,slots,trials}=best(map,limit,r.preRuneScore);
   paths+=trials;
   const winner=equip(slots,level);
   assert.equal(winner.postRuneScore,max);
   results[level-1].push({id:sample.id,score:winner.finalPower,kill:winner.killed});
  }
  for(const l of loadouts.filter(x=>x.id===sample.id&&Number(x.difficulty)===difficulty)){
   const slots=l.slots.split(' ').filter(id=>pool.includes(id));
   const attack=equip(slots,+l.level);
   if(baseline)assert.equal(attack.finalPower,+l.oldPowerEmptyForNew,sample.id);
   else{
    const events=runeEvents(attack);
    assert.deepEqual([attack.enemyHpBefore,attack.preRuneScore,attack.postRuneScore,attack.postRegionScore,attack.finalPower,attack.actualHpLoss,attack.overkill],
      [l.hp,l.base,l.postRune,l.postRegion,l.power,l.damage,l.overkill].map(Number),sample.id);
    const active=[...new Set(events.map(e=>e.sourceId.slice(5)))];
    assert.equal(active.join('|'),l.activated,sample.id);
    let value=attack.preRuneScore;
    const trace=[value];
    for(const slot of slots){
     for(const e of events.filter(e=>e.sourceId==='rune.'+slot)){
      assert.equal(e.before,value);
      value=e.after;
     }
     trace.push(value);
    }
    assert.equal(trace.join(' > '),l.trace,sample.id);
   }
   fixed++;
  }
  coverage++;
 }
 for(const [i,rows] of results.entries()){
  rows.sort((a,b)=>a.score-b.score);
  console.log(JSON.stringify({baseline,difficulty,level:i+1,battles:rows.length,median:(rows[59].score+rows[60].score)/2,
   peak:rows.at(-1),oneShot:rows.filter(x=>x.kill).length}));
 }
}
assert.equal(coverage,240);
assert.equal(fixed,258);
console.log({coverage,fixed,groups,paths});