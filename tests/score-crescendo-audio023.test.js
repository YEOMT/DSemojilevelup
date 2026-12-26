import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioManager, scoreVoicePlan, powerVoicePlan, runeVoicePlan } from '../src/services/audio.js';
import { buildScoreCrescendoPlan } from '../src/engine/scoreCrescendo.js';
import { runeFxProfile } from '../src/ui/runeFxProfiles.js';
import { actualRuneEvents } from './helpers/rune-fx-witnesses.js';

function fakeContext() {
  const parameter=()=>({
    value:0,events:[],
    setValueAtTime(v,t){ this.value=v;this.events.push(['set',v,t]); },
    linearRampToValueAtTime(v,t){ this.events.push(['linear',v,t]); },
    exponentialRampToValueAtTime(v,t){ this.events.push(['exp',v,t]); },
    cancelScheduledValues(t){ this.events.push(['cancel',t]); },
    cancelAndHoldAtTime(t){ this.events.push(['hold',t]); },
  });
  const node=()=>({connect(target){this.target=target;},disconnect(){this.disconnected=true;}});
  return {
    state:'running',currentTime:12,destination:{},oscillators:[],
    createGain(){return {...node(),gain:parameter()};},
    createOscillator(){
      const oscillator={...node(),frequency:parameter(),start(t){this.startTime=t;},stop(t){this.stopTime=t;}};
      this.oscillators.push(oscillator);
      return oscillator;
    },
  };
}

function fixture(maxVoices) {
  const ctx=fakeContext();
  const audio=new AudioManager({contextFactory:()=>ctx,maxVoices});
  audio.beginAttack('a');
  return {audio,ctx};
}

const rune=Object.freeze(actualRuneEvents('rune.passive',3).runes.runeEvents[0]);
const cue=Object.freeze({
  replaySessionId:'a',displayEventKey:rune.eventId,cueKind:'MULTIPLY',leadHz:880,
  runeProfile:Object.freeze(runeFxProfile(rune.sourceId,rune)),speed:1,actualDurationMs:620,
});
const impact=Object.freeze({power:5000,tier:6,layers:4,kind:'hit',actualHpLoss:30});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+b);

test('score sound follows the planner across different rune colours, repeated sources and long chains',()=>{
  const events=['rune.past','rune.adverbs','rune.sv','rune.svoo','rune.infinitive','rune.presentPerfect',
    'rune.gerund','rune.longSentence','rune.relative','rune.passive']
    .flatMap(id=>actualRuneEvents(id).runes.runeEvents).map(e=>Object.freeze(e));
  const plan=buildScoreCrescendoPlan({scoreTimeline:Object.freeze(events)});
  let previous=0;
  for(const [i,event] of events.entries()){
    const runeProfile=runeFxProfile(event.sourceId,event);
    const tones=scoreVoicePlan(event,{...plan[i],runeProfile});
    assert.equal(tones[0].frequency,plan[i].leadHz);
    assert.ok(tones[0].frequency>=previous);
    previous=tones[0].frequency;
    assert.equal(tones[0].delay,0);
    assert.ok(tones.length<=runeVoicePlan(runeProfile).length&&tones.length<=3);
    assert.ok(tones.reduce((sum,t)=>sum+t.gain,0)<=.12);
    if(event.operation==='ADD')assert.equal(tones.length,1);
    if(runeProfile.sound==='metal')assert.equal(tones[0].wave,'triangle');
    if(runeProfile.sound==='deep')assert.equal(tones[1].frequency,tones[0].frequency/2);
  }
  assert.equal(previous,880);
  const grammar={sourceType:'GRAMMAR',before:10,after:20};
  const add=scoreVoicePlan(grammar,{cueKind:'ADD'}),multiply=scoreVoicePlan(grammar,{cueKind:'MULTIPLY'});
  assert.equal(add[0].frequency,440);
  assert.equal(multiply.length,2);
  assert.ok(multiply[0].duration>add[0].duration);
  assert.equal(scoreVoicePlan(grammar,{cueKind:'REGION',leadHz:660})[0].frequency,660);
});

test('card polish, penalty, defense and silent corrections retain their distinct roles',()=>{
  const card={phase:'CARD_BASE',before:0,after:20};
  assert.equal(scoreVoicePlan(card,{cueKind:'CARD',leadHz:880})[0].frequency,330);
  const polished=scoreVoicePlan({...card,polishLevel:3,polishBonus:45},{cueKind:'CARD'});
  assert.deepEqual(polished,runeVoicePlan({kind:'add',rarity:'RARE',sound:'metal',level:3,step:2}));
  const loss={phase:'ACCURACY',before:20,after:10};
  assert.equal(scoreVoicePlan(loss,{cueKind:'LOSS'})[0].endRatio,.55);
  assert.equal(scoreVoicePlan({...loss,phase:'RESISTANCE'},{cueKind:'LOSS'})[0].wave,'square');
  assert.deepEqual(scoreVoicePlan(loss,cue),[]);
  assert.deepEqual(scoreVoicePlan({...rune,after:rune.before},cue),[]);
  assert.deepEqual(scoreVoicePlan(rune,{cueKind:'NEUTRAL'}),[]);
  assert.deepEqual(scoreVoicePlan(rune,{...cue,runeProfile:runeFxProfile('rune.handSize')}),[]);
  for(const power of [0,-1,Infinity,NaN])assert.deepEqual(powerVoicePlan(power,cue),[]);
  assert.equal(powerVoicePlan(60,cue)[0].frequency,880);
});

test('099 crystal cues keep the common lead and respond to actual family evidence',()=>{
  const tones=(id,text)=>{
    const event=actualRuneEvents('rune.'+id,3,{current:true,text}).runes.runeEvents[0];
    return scoreVoicePlan(event,{...cue,leadHz:660,runeProfile:runeFxProfile(event.sourceId,event)});
  };
  const rose=tones('roseQuartz'),moon=tones('moonstone');
  assert.equal(rose.length,1);
  assert.equal(rose[0].frequency,660);
  assert.deepEqual(moon.map(t=>t.frequency),[660,990]);
  assert.ok(moon[1].duration>rose[0].duration);
  for(const [text,frequency] of [
    ['I see the book that was written.',1650],
    ['I have read the book that was written by her.',1980],
    [undefined,2640],
  ]){
    const layers=tones('pinkDiamond',text);
    assert.equal(layers[0].frequency,660);
    assert.equal(layers[2].frequency,frequency);
    assert.ok(layers.reduce((sum,t)=>sum+t.gain,0)<=.12);
  }
});

test('099 shield break sounds once during charge, with mute and attack-session guards',async()=>{
  for(const kind of ['BREAK','PIERCE']){
    const {audio,ctx}=fixture();
    await audio.unlock();
    assert.equal(audio.playBreakthrough(null,'a',200),false);
    assert.equal(audio.playBreakthrough(kind,'stale',200),false);
    assert.equal(audio.playBreakthrough(kind,'a',200),true);
    assert.equal(audio.playBreakthrough(kind,'a',200),false);
    assert.equal(ctx.oscillators.length,2);
    assert.equal(ctx.oscillators[0].frequency.value,kind==='BREAK'?1580:1260);
    assert.ok(ctx.oscillators.every(o=>o.stopTime<=ctx.currentTime+.2));
    audio.beginAttack('b');
    audio.configure({muted:true});
    assert.equal(audio.playBreakthrough(kind,'b',200),false);
    assert.equal(ctx.oscillators.length,2);
  }
});

test('one context, SFX bus and bounded score voices keep the latest lead at 1, 2 and 8 voices',async()=>{
  for(const maxVoices of [1,2,undefined]){
    const {audio,ctx}=fixture(maxVoices);
    await audio.unlock();await audio.unlock();
    assert.equal(audio.context,ctx);
    assert.equal(audio.maxVoices,maxVoices??8);
    const bgm=audio.bgmSnapshot(),gains=ctx.oscillators;
    assert.equal(audio.playScoreCue(rune,cue),true);
    assert.equal(gains.length,Math.min(3,audio.maxVoices));
    assert.equal(gains[0].frequency.value,880);
    for(let i=0;i<20;i++){
      const next=gains.length;
      assert.equal(audio.playScoreCue(rune,{...cue,displayEventKey:'index:'+i}),true);
      assert.ok(audio.voices.size<=audio.maxVoices);
      assert.ok([...audio.voices].some(v=>v.oscillator===gains[next]&&v.gain.target===audio.sfx));
      assert.equal(gains[next].frequency.value,880);
    }
    assert.deepEqual(audio.bgmSnapshot(),bgm);
    close(audio.impactDuck.ratio,10**(-3/20));
    close(audio.impactDuck.end-ctx.currentTime,.238);
    for(const voice of [...audio.voices])voice.oscillator.onended();
    assert.equal(audio.voices.size,0);
    assert.equal(audio.attackSounds.size,0);
  }
});

test('SCORE and POWER start now, scale each tone once and finish within the actual step',async()=>{
  for(const speed of [1,1.5,2]){
    const {audio,ctx}=fixture();await audio.unlock();
    for(const power of [false,true]){
      const timing={...cue,speed,actualDurationMs:Math.round((power?420:620)/speed)};
      const start=ctx.currentTime,index=ctx.oscillators.length;
      const tones=power?powerVoicePlan(99,cue):scoreVoicePlan(rune,cue);
      const play=()=>power?audio.playPowerCue(99,timing):audio.playScoreCue(rune,timing);
      assert.equal(play(),true);
      assert.equal(play(),false);
      const played=ctx.oscillators.slice(index);
      assert.equal(played.length,tones.length);
      for(const [i,tone] of tones.entries()){
        const osc=played[i];
        assert.equal(osc.frequency.value,tone.frequency);
        close(osc.startTime,start+tone.delay/speed);
        close(osc.stopTime,start+(tone.delay+tone.duration)/speed+.01);
        assert.ok(osc.stopTime<=start+timing.actualDurationMs/1000);
        osc.onended();
      }
      ctx.currentTime+=timing.actualDurationMs/1000;
    }
    assert.equal(audio.playPowerCue(99,{...cue,displayEventKey:'finally'}),false);
    assert.equal(audio.voices.size,0);
  }
});

test('rotation preserves consumed cues, guide replay starts fresh and old cleanup leaves the new duck intact',async()=>{
  const {audio,ctx}=fixture();await audio.unlock();
  audio.configure({bgmVolume:.5});
  audio.playRune({kind:'resource'});
  const resource=[...audio.voices][0];
  assert.ok(audio.playScoreCue(rune,cue));
  const [,lead,pending]=ctx.oscillators;
  ctx.currentTime+=.008;
  audio.resetImpact('a');
  assert.deepEqual(lead.target.gain.events.slice(-2),[['hold',ctx.currentTime],['linear',0,ctx.currentTime+.004]]);
  assert.equal(lead.stopTime,ctx.currentTime+.004);
  lead.onended();
  assert.ok(lead.disconnected&&pending.disconnected);
  audio.beginAttack('a');
  assert.equal(audio.playScoreCue(rune,cue),false);
  assert.equal(audio.playScoreCue(rune,{...cue,displayEventKey:'second'}),true);
  assert.equal(audio.playScoreCue(rune,cue),false);
  const oldCancel=audio.playImpact(impact,'a');
  audio.beginAttack('b');
  assert.deepEqual([...audio.voices],[resource]);
  assert.equal(audio.playScoreCue(rune,{...cue,replaySessionId:'b'}),true);
  audio.playImpact(impact,'b');
  const voices=[...audio.voices],duck=audio.impactDuck;
  assert.ok(duck);
  oldCancel();audio.resetImpact('a');audio.endAttack('a');
  audio.playImpact(impact,'a')();audio.playRelease(impact,'a')();
  assert.equal(audio.playPowerCue(5000,cue),false);
  assert.equal(audio.playScoreCue(rune,{...cue,displayEventKey:'late'}),false);
  assert.equal(audio.impactDuck,duck);
  assert.deepEqual([...audio.voices],voices);
  audio.endAttack('b');
  assert.deepEqual([...audio.voices],[resource]);
  assert.equal(audio.attackSounds.size,0);
  assert.equal(audio.attackSession,null);
  assert.equal(audio.impactDuck,null);
  assert.equal(audio.bgmBus.gain.value,.4);
});

test('attack release, charge and seal cues are scoped separately from shop polish',async()=>{
  const {audio}=fixture();await audio.unlock();
  audio.playPolish({level:2});
  const shop=[...audio.voices];
  assert.ok(audio.play('charge',{replaySessionId:'a'}));
  assert.ok(audio.playRune({replaySessionId:'a',kind:'release'}));
  audio.playRelease(impact,'a');
  assert.equal(audio.attackSounds.size,3);
  audio.endAttack('a');
  assert.equal(audio.play('charge',{replaySessionId:'a'}),false);
  assert.deepEqual([...audio.voices],shop);
});

test('lock, mute, SFX zero, suspension and partial node creation failure cannot queue old notes',async()=>{
  const {audio,ctx}=fixture();
  assert.equal(audio.playScoreCue(rune,cue),false);
  await audio.unlock();
  assert.equal(audio.playScoreCue(rune,cue),false);
  for(const settings of [{muted:true},{volume:0}]){
    assert.ok(audio.playScoreCue(rune,{...cue,displayEventKey:'live'+JSON.stringify(settings)}));
    audio.configure(settings);
    assert.equal(audio.voices.size,0);
    const quiet={...cue,displayEventKey:JSON.stringify(settings)};
    assert.equal(audio.playScoreCue(rune,quiet),false);
    audio.configure({muted:false,volume:.6});
    assert.equal(audio.playScoreCue(rune,quiet),false);
  }
  ctx.state='suspended';
  assert.equal(audio.playPowerCue(10,cue),false);
  ctx.state='running';
  assert.equal(audio.playPowerCue(10,cue),false);
  const create=ctx.createOscillator.bind(ctx);
  let calls=0;
  ctx.createOscillator=()=>{if(++calls===2)throw Error('no oscillator');return create();};
  const fault={...cue,displayEventKey:'fault'};
  assert.equal(audio.playScoreCue(rune,fault),false);
  assert.equal(audio.playScoreCue(rune,fault),false);
  assert.equal(audio.voices.size,0);
  assert.equal(audio.attackSounds.size,0);
  assert.equal(ctx.oscillators.at(-1).disconnected,true);
});
