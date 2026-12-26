import test from 'node:test';
import assert from 'node:assert/strict';
import {runesForVersion} from '../src/data/runes.js';
import {RUNE_FX_PROFILES,RUNE_MOTIFS,runeFxProfile,isRuneScoreEvent,runeEventKey} from '../src/ui/runeFxProfiles.js';
import {releasedRuneForAttack,runeFxBudget,equippedRuneNode} from '../src/ui/runeFX.js';
import {actualRuneEvents,runeWitnesses,runeWitnesses099} from './helpers/rune-fx-witnesses.js';
import {AudioManager,runeVoicePlan} from '../src/services/audio.js';
test('rune FX: legacy 24 and current 27 IDs, resource separation, all signatures and rarity/level styling',()=>{
 const policy={version:'0.14.0',betaPolicy:'beta090.v1'},legacy=runesForVersion(policy);
 assert.equal(legacy.length,24);assert.equal(new Set(legacy.map(r=>RUNE_FX_PROFILES[r.id].motif)).size,24);
 const defs=runesForVersion({...policy,balancePolicy:'balance.099.v1'});assert.deepEqual(Object.keys(RUNE_FX_PROFILES).sort(),defs.map(r=>r.id).sort());
 assert.equal(new Set(Object.values(RUNE_FX_PROFILES).map(r=>r.motif)).size,27);
 for(const d of defs){const p=RUNE_FX_PROFILES[d.id];assert.ok(RUNE_MOTIFS[p.motif]);assert.equal(p.resource,d.group==='UTILITY');const levels=[1,2,3].map(runeLevel=>runeFxProfile(d.id,{runeRarity:d.rarity,runeLevel}));assert.ok(levels[0].weight<levels[1].weight&&levels[1].weight<levels[2].weight);}
 assert.equal(runeFxProfile('unknown'),null);
});
for(const current of [false,true])for(const key of Object.keys(current?runeWitnesses099:runeWitnesses))test('rune FX actual physical evidence '+(current?'099':'legacy')+': '+key+' levels 1–3',()=>{
 for(const level of [1,2,3]){const r=actualRuneEvents('rune.'+key,level,{current}),before=structuredClone(r);
  assert.ok(['VALID','VALID_WITH_ISSUES'].includes(r.analysis.status),r.analysis.messageKo);assert.ok(r.runes.runeEvents.length,key);
  for(const e of r.runes.runeEvents){assert.ok(isRuneScoreEvent(e));assert.ok(e.highlightCardIds.every(id=>r.cards.some(c=>c.instanceId===id)));assert.equal(runeEventKey(e),e.eventId);runeFxProfile(e.sourceId,e);}
  if(['adverbs','polished'].includes(key))assert.ok(r.runes.runeEvents.length>=2,'keep repeated per-card events');
  if(current&&key==='adverbs')assert.deepEqual(r.runes.runeEvents.map(e=>[e.runeOrdinal,e.runeCount]),[[1,3],[2,3],[3,3]]);
  if(key==='roseQuartz')assert.equal(r.runes.runeEvents.length,2);
  if(key==='moonstone')assert.ok(r.runes.runeEvents[0].runeMainCardIds.length);
  if(key==='pinkDiamond')assert.equal(Object.keys(r.runes.runeEvents[0].runeFamilyCards).length,4);
  assert.deepEqual(r,before,'presentation profiles do not modify event/score/evidence');
 }
});
test('rune FX rejects utility/absent/zero events and requires actual same-attack liberation receipt',()=>{
 const e=actualRuneEvents('rune.sv').runes.runeEvents[0];assert.equal(isRuneScoreEvent({...e,sourceId:'rune.openingHand'}),false);assert.equal(isRuneScoreEvent({...e,after:e.before}),false);assert.equal(isRuneScoreEvent({...e,eventId:null}),false);
 const r={attackId:'a',deepRelease:{unsealedNow:true,releasedRuneInstanceId:'r'},bossStateAfter:{releaseReceipts:[{attackId:'a',runeInstanceId:'r'}]}};assert.equal(releasedRuneForAttack(r).runeInstanceId,'r');assert.equal(releasedRuneForAttack({...r,attackId:'other'}),null);assert.equal(releasedRuneForAttack({...r,deepRelease:{unsealedNow:false}}),null);
});
test('rune audio: bounded layered voices, mute/lock preserved and BGM untouched',async()=>{
 const parameter=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}}),ctx={state:'running',currentTime:0,destination:{},createGain:()=>({gain:parameter(),connect(){},disconnect(){}}),createOscillator:()=>({frequency:parameter(),connect(){},disconnect(){},start(){},stop(){}})};
 const audio=new AudioManager({contextFactory:()=>ctx,maxVoices:4});assert.equal(audio.playRune(),false);await audio.unlock();const before=audio.bgmSnapshot();
 for(const rarity of ['COMMON','UNCOMMON','RARE'])for(const kind of ['add','multiply','resource','release']){assert.ok(audio.playRune({rarity,kind,level:3}));assert.ok(audio.voices.size<=4);const plan=runeVoicePlan({rarity,kind,level:3});assert.ok(plan.reduce((sum,t)=>sum+t.gain,0)<.1);}
 assert.deepEqual(audio.bgmSnapshot(),before);audio.configure({muted:true});assert.equal(audio.voices.size,0);assert.equal(audio.playRune(),false);audio.configure({muted:false,volume:0});assert.equal(audio.playRune(),false);
});

test('rune FX shares a global budget on hybrid tablets and selects only the equipped instance',()=>{
 const doc=(portable,width,coarse)=>({documentElement:{dataset:{portable:String(portable)}},defaultView:{innerWidth:width,matchMedia:()=>({matches:coarse})}});
 assert.equal(runeFxBudget(doc(true,1366,false)),24);assert.equal(runeFxBudget(doc(false,1366,true)),24);assert.equal(runeFxBudget(doc(false,844,false)),24);assert.equal(runeFxBudget(doc(false,1440,false)),48);
 const a={dataset:{runeId:'rune.sv',runeInstanceId:'a'}},b={dataset:{runeId:'rune.sv',runeInstanceId:'b'}},root={querySelectorAll:()=>[a,b]};assert.equal(equippedRuneNode(root,{sourceId:'rune.sv',runeInstanceId:'b'}),b);assert.equal(equippedRuneNode(root,{sourceId:'rune.sv',runeInstanceId:'missing'}),undefined);
});
