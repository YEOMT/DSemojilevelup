import test from 'node:test';
import assert from 'node:assert/strict';
import {buildScoreCrescendoPlan} from '../src/engine/scoreCrescendo.js';
import {buildPresentationTimeline,playAttack} from '../src/engine/presentation.js';
import {resolveAttack} from '../src/engine/stage.js';
import {snapshotFromText,analyzeSentence} from './helpers/legacy-language.js';

const receipt=(power,scoreTimeline=[])=>({attackId:'same',scoreTimeline,finalPower:power,enemyHpBefore:6000,
  enemyHpAfter:6000-power,actualHpLoss:power});
const freeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
};
const add={phase:'COMPLETE_BONUS',sourceType:'GRAMMAR',operation:'ADD',operand:10,before:20,after:30};
const mult={phase:'RUNE',sourceType:'RUNE',sourceId:'rune.polished',operation:'MULTIPLY',operand:{num:5,den:4},before:30,after:37};

test('crescendo: committed increases only, stable fallback keys, no saturation from 24 cards',()=>{
  const cards=Array.from({length:24},()=>({...add,phase:'CARD_BASE',sourceType:'CARD'}));
  const events=[...cards,add,{...mult,eventId:'a'},{...mult,eventId:'a'},{...mult,eventId:'b'},
    {...mult,phase:'REGION',sourceType:'STAGE'},{...mult,after:30},{...mult,phase:'RESISTANCE',after:22},
    {...mult,phase:'ACCURACY',sourceType:'GRAMMAR',after:17},{...mult,operation:'SET'},
    {...add,operation:'CLAMP_ZERO'},{...mult,phase:'FINAL'}, {...add,phase:'MAIN_FRAME'}];
  const plan=buildScoreCrescendoPlan(freeze(receipt(37,events)));
  assert.ok(plan.slice(0,24).every(c=>!c.bonusOrdinal&&c.cueKind==='CARD'&&c.pitchSlot===null));
  assert.equal(new Set(plan.slice(0,24).map(c=>c.displayEventKey)).size,24);
  assert.deepEqual(plan.slice(24).map(c=>c.cueKind),['ADD','MULTIPLY','NEUTRAL','MULTIPLY','REGION','NEUTRAL','LOSS','LOSS','NEUTRAL','NEUTRAL','NEUTRAL','ADD']);
  assert.deepEqual(plan.slice(24).map(c=>c.pitchSlot),[0,1,null,2,2,null,null,null,null,null,null,3]);
  assert.equal(plan[26].duplicate,true);
  assert.equal(plan.at(-1).bonusCount,4);
  assert.equal(plan.at(-1).leadHz,440*2**(5/12));
  assert.ok(plan.at(-1).isLastBonus);
  assert.deepEqual(buildScoreCrescendoPlan(receipt(0)),[]);
});

test('crescendo: frozen real attack and repeated physical rune hits, pitched identically at every speed',async()=>{
  const sentenceSnapshot=snapshotFromText('I often read a useful book in the park');
  const cards=sentenceSnapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId,baseScore:10,polishLevel:1}));
  const resolution=freeze(resolveAttack({analysis:analyzeSentence(sentenceSnapshot),sentenceSnapshot,cards,
    equippedRunes:['rune.svo','rune.adverbs','rune.polished'].map(runeId=>({instanceId:runeId,runeId,level:3})),
    enemy:{hp:999,hpMax:999}}));
  const before=JSON.stringify(resolution),plan=buildScoreCrescendoPlan(resolution);
  const bonuses=plan.filter(c=>c.bonus);
  assert.ok(bonuses.length>8);
  assert.equal(resolution.scoreTimeline.filter(e=>e.sourceId==='rune.polished').length,cards.length);
  assert.deepEqual(bonuses.map(c=>c.pitchSlot),bonuses.map((_,i)=>Math.round(i*7/(bonuses.length-1))));
  assert.equal(bonuses.at(-1).leadHz,880);
  const sessions=new Set();
  for(const speed of [1,1.5,2]){
    const played=[],flight=[],powers=[];
    const result=await playAttack(resolution,{
      onScore(e,{cue}){played.push(e);assert.equal(cue.leadHz,plan[played.length-1].leadHz);sessions.add(cue.replaySessionId);},
      flyRune(e,{cue}){flight.push(e);assert.equal(cue.actualDurationMs,Math.round(150/speed));},
      powerCue(cue){powers.push(cue);},
    },{speed,guided:true,wait:async()=>{}});
    assert.equal(result.status,'FINISHED');
    assert.deepEqual(played,resolution.scoreTimeline);
    assert.deepEqual(flight,played.filter(e=>e.sourceType==='RUNE'));
    assert.equal(powers.length,1);
    assert.equal(powers[0].leadHz,880);
    assert.equal(JSON.stringify(resolution),before);
  }
  assert.equal(sessions.size,3);
});

test('crescendo: contact floor, charge and confirmation are timed once, never on a blocked/static hit',()=>{
  for(const speed of [1,1.5,2]){
    const steps=(p,opts={},override={})=>Object.fromEntries(buildPresentationTimeline(
      {...receipt(p,[mult]),...override},{speed,...opts}).map(s=>[s.kind,s.duration]));
    for(const p of [1,99,100,999,1000,4999,5000]){
      const t=steps(p);
      assert.equal(t.SCORE,speed===1?296:Math.round(260/speed));
      assert.equal(t.POWER,Math.round((p>=5000?700:p>=1000?620:420)/speed));
      assert.equal(t.CHARGE,Math.max(250,Math.round((p>=5000?750:p>=1000?680:600)/speed)));
      assert.ok(t.IMPACT>=16);
      if(p<=100)assert.equal(t.IMPACT,Math.max(16,Math.round((p<100?24:25)/speed)));
      for(const mode of ['effectsOff','reducedMotion'])assert.equal(steps(p,{[mode]:true}).IMPACT,0);
      assert.equal(steps(p,{},{actualHpLoss:0}).IMPACT,0);
    }
  }
});

test('crescendo: neutral duplicates, replay replacement, cancellation and zero never confirm twice',async()=>{
  const event={...mult,eventId:'a'},r=receipt(37,[event,event]),calls=[];
  const view={onScore(){calls.push('score');},powerCue(){calls.push('power');},cancel(){calls.push('cancel');},
    finish(){calls.push('finish');},impact(){calls.push('impact');}};
  const old=playAttack(r,view,{guided:true});
  const fresh=await playAttack(r,view,{guided:true,wait:async()=>{}});
  assert.equal((await old).reason,'replaced');assert.equal(fresh.status,'FINISHED');
  assert.deepEqual(calls,['cancel','score','power','impact','finish']);
  calls.length=0;
  await playAttack(receipt(0),view,{wait:async()=>{}});
  await playAttack(r,view,{signal:AbortSignal.abort()});
  assert.deepEqual(calls,['impact','finish','impact','finish']);
});
