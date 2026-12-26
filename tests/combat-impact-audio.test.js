import test from 'node:test';
import assert from 'node:assert/strict';
import {AudioManager,impactVoicePlan,releaseVoicePlan} from '../src/services/audio.js';
import {musicManifest} from '../src/services/musicContext.js';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
const tick=()=>new Promise(resolve=>setTimeout(resolve,35));
function fakeContext() {
  const parameter=()=>({value:0,events:[],setValueAtTime(v,t){this.value=v;this.events.push(['set',v,t]);},linearRampToValueAtTime(v,t){this.events.push(['linear',v,t]);},exponentialRampToValueAtTime(v,t){this.events.push(['exp',v,t]);},cancelScheduledValues(t){this.events.push(['cancel',t]);}});
  return {
    state:'running',currentTime:0,destination:{},oscillators:[],
    createGain(){return{gain:parameter(),connect(target){this.target=target;},disconnect(){this.disconnected=true;}};},
    createOscillator(){const oscillator={frequency:parameter(),connect(target){this.target=target;},disconnect(){this.disconnected=true;},start(time){this.started=time;},stop(time){this.stopped=time;}};this.oscillators.push(oscillator);return oscillator;},
    async decodeAudioData(){return{duration:90};},
    createBufferSource(){return{connect(){},disconnect(){},start(){this.starts=(this.starts??0)+1;},stop(time){this.stopped=time;}};},
  };
}
const profile=(power=5000,extra={})=>({power,tier:6,layers:4,kind:'hit',actualHpLoss:20,...extra});

test('impact audio: 1–4 layers alter spectrum/duration within a 0.22 gain cap',()=>{
  for(const [power,tier,layers] of [[1,0,1],[99,0,1],[100,1,2],[299,1,2],[300,2,2],[599,2,2],[600,3,3],[999,3,3],[1000,4,3],[1999,4,3],[2000,5,4],[4999,5,4],[5000,6,4],[10000,6,4]]){
    const input=profile(power,{tier,layers}),before=structuredClone(input),plan=impactVoicePlan(input);
    assert.equal(plan.length,layers);assert.ok(plan.reduce((n,t)=>n+t.gain,0)<=.220001);
    assert.ok(plan.every(t=>t.duration<=.4&&t.duration>0&&t.frequency>=100));assert.deepEqual(input,before);
    assert.ok(releaseVoicePlan(input).reduce((n,t)=>n+t.gain,0)<=.08);
  }
  assert.equal(impactVoicePlan(profile(5000,{layers:999})).length,4);
  assert.equal(impactVoicePlan(profile(1,{layers:-9})).length,1);
  assert.notDeepEqual(impactVoicePlan(profile(1,{tier:0,layers:1}))[0],impactVoicePlan(profile(5000))[0]);
  for(const kind of ['phase','kill'])assert.deepEqual(impactVoicePlan(profile(5000,{kind})),impactVoicePlan(profile()),'phase/kill do not invent another impact');
});

test('impact audio: grammar zero stays quiet and confirmed defense zero is one soft cue',()=>{
  assert.deepEqual(impactVoicePlan(profile(0,{kind:'grammar',actualHpLoss:0})),[]);
  assert.deepEqual(releaseVoicePlan(profile(0,{kind:'grammar',actualHpLoss:0})),[]);
  for(const kind of ['blocked','protected']){
    const tones=impactVoicePlan(profile(0,{kind,actualHpLoss:0}));assert.equal(tones.length,1);assert.ok(tones[0].gain<.06);
  }
  assert.deepEqual(impactVoicePlan(profile(5000,{actualHpLoss:0})),[]);
});

test('impact audio: one context, shared voice budget, scoped idempotent cleanup and failure safety',async()=>{
  const ctx=fakeContext();let contexts=0;
  const a=new AudioManager({contextFactory:()=>{contexts++;return ctx;},maxVoices:5});
  assert.doesNotThrow(()=>a.playImpact(profile())());await a.unlock();await a.unlock();assert.equal(contexts,1);
  a.play('card');const card=[...a.voices][0],cancel=a.playImpact(profile());assert.equal(a.voices.size,5);
  assert.ok([...a.voices].every(v=>v.gain.target===a.sfx));cancel();cancel();assert.equal(a.voices.size,1);assert.ok(a.voices.has(card));
  a.playRelease(profile());a.playImpact(profile());assert.ok(a.voices.size<=5);a.resetImpact();assert.equal(a.attackSounds.size,0);
  assert.equal(a.impactDuck,null);assert.equal(a.bgmBus.gain.value,.8);
  a.playImpact(profile());for(const voice of [...a.voices])voice.oscillator.onended();assert.equal(a.voices.size,0);assert.equal(a.attackSounds.size,0);
  const one=new AudioManager({contextFactory:()=>fakeContext(),maxVoices:1});await one.unlock();one.playImpact(profile());assert.equal(one.voices.size,1);one.resetImpact();assert.equal(one.voices.size,0);
  ctx.createOscillator=()=>{throw Error('audio unavailable');};assert.doesNotThrow(()=>a.playImpact(profile())());
  a.disposeClosedContext();one.disposeClosedContext();
});

test('impact audio: duck is volume-relative and cancellation/settings/mute restore the user baseline',async()=>{
  const ctx=fakeContext(),a=new AudioManager({contextFactory:()=>ctx});await a.unlock();a.configure({bgmVolume:.5});
  for(const [power,ratio]of [[999,1],[1000,.53],[2000,.53],[5000,.53],[100000,.53]]){
    const cancel=a.playImpact(profile(power)),gain=a.bgmBus.gain;
    if(ratio===1)assert.equal(a.impactDuck,null);
    else {assert.equal(a.impactDuck.ratio,ratio);assert.deepEqual(gain.events.slice(-2),[['linear',.4*ratio,.018],['linear',.4,.338]]);}
    cancel();assert.equal(gain.value,.4);assert.equal(a.impactDuck,null);
  }
  const first=a.playImpact(profile());ctx.currentTime=.01;const second=a.playImpact(profile(2000));const active=a.impactDuck;first();assert.equal(a.impactDuck,active,'old cleanup cannot erase newer duck');second();assert.equal(a.bgmBus.gain.value,.4);
  a.playImpact(profile());const same=a.impactDuck;a.configure({bgmVolume:.5});assert.equal(a.impactDuck,same,'rendering unchanged settings does not restart duck');
  a.configure({bgmVolume:.25});assert.equal(a.impactDuck,null);assert.equal(a.bgmBus.gain.value,.2);
  a.playImpact(profile());a.configure({muted:true});assert.equal(a.voices.size,0);assert.equal(a.bgmBus.gain.value,0);a.playImpact(profile());assert.equal(a.impactDuck,null);
  a.configure({muted:false,volume:0});a.playImpact(profile());assert.equal(a.voices.size,0);assert.equal(a.impactDuck,null);assert.equal(a.bgmBus.gain.value,.2);
  a.disposeClosedContext();
});

test('impact audio: cancellation does not restart BGM or change sequential source-end/one-second gap',async()=>{
  const ctx=fakeContext(),a=new AudioManager({contextFactory:()=>ctx,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})});
  try{
    await a.unlock();a.setBgmAsset('stage.01',musicManifest);await flush();ctx.currentTime=7;
    const old=a.currentBgm;a.playImpact(profile());a.resetImpact();assert.equal(a.currentBgm,old);assert.equal(old.source.starts,1);assert.equal(a.bgmSnapshot().sources[0].position,7);
    a.setBgmAsset('stage.02',musicManifest,{sequential:true});await flush();const transition=a.bgmTransition;
    a.playImpact(profile());a.resetImpact();assert.equal(a.bgmTransition,transition);assert.equal(old.source.stopped,8.5);
    ctx.currentTime=8.5;old.source.onended();await flush();assert.equal(a.bgmStatus,'SILENT_GAP');assert.equal(a.bgmSources.size,0);
    a.playImpact(profile());a.resetImpact();ctx.currentTime=9.49;await tick();assert.equal(a.bgmSources.size,0);
    ctx.currentTime=9.51;await tick();assert.equal(a.currentBgm.assetId,'stage.02');assert.equal(a.bgmSources.size,1);assert.equal(a.bgmBus.gain.value,.8);
  }finally{a.disposeClosedContext();}
});
