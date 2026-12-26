import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPresentationTimeline, playAttack} from '../src/engine/presentation.js';
import {scoreVoicePlan} from '../src/services/audio.js';

function sequence(pattern) {
  let value=0;
  const events=[...pattern].map((code,i)=>{
    const [phase,sourceType]={
      c:['CARD_BASE','CARD'],a:['COMPLETE_BONUS','GRAMMAR'],m:['MAIN_FRAME','GRAMMAR'],
      r:['RUNES_SLOT_ORDER','RUNE'],n:['NEUTRAL','GRAMMAR'],l:['ACCURACY','GRAMMAR'],
      g:['REGION','STAGE'],d:['NORMAL_RESISTANCE','STAGE'],b:['BOSS','BOSS']
    }[code];
    const before=value,multiply='mgldb'.includes(code);
    const operand=multiply?{num:'ldb'.includes(code)?3:5,den:4}:code==='n'?0:10;
    value=multiply?Math.floor(value*operand.num/operand.den):value+operand;
    return Object.freeze({phase,sourceType,sourceId:code==='r'?'rune.polished':phase,
      eventId:'id.'+i,before,after:value,operation:multiply?'MULTIPLY':'ADD',
      operand:Object.freeze(operand),highlightCardIds:Object.freeze(['card.'+i])});
  });
  return Object.freeze({attackId:'attack',scoreTimeline:Object.freeze(events),finalPower:value,
    actualHpLoss:value,enemyHpBefore:10000,enemyHpAfter:10000-value});
}

test('SCORE beat: frozen receipts keep every event, pitch and flight at all speeds',async()=>{
  for(const pattern of ['ccccccaammrrr','caarrrrrrrrr','c'.repeat(24)+'aammmmm'+'r'.repeat(9),'rr','clrnrgdb','n']){
    const receipt=sequence(pattern),saved=structuredClone(receipt);
    for(const speed of [1,1.5,2]){
      const firstRune=receipt.scoreTimeline.find(e=>e.sourceType==='RUNE');
      const beat=e=>Math.round((e.before===e.after?0:e.phase==='CARD_BASE'?244:e.phase==='MAIN_FRAME'?320:
        e.phase==='COMPLETE_BONUS'?280:e.sourceType==='RUNE'?e===firstRune?320:360:e.before>e.after?480:295)/speed);
      const travel=150/speed;
      let time=0,confirmed=0;
      const scores=[],flights=[],tones=[];
      const steps=buildPresentationTimeline(receipt,{speed});
      assert.ok(steps.filter(s=>s.kind==='SCORE').every(s=>s.duration===beat(s.event)));
      const status=await playAttack(receipt,{
        flyRune(event,{duration,delay}){flights.push({event,at:time+delay,duration});},
        onScore(event,{cue}){
          scores.push({event,time});
          const voices=scoreVoicePlan(event,cue);
          for(const tone of voices)assert.ok((tone.delay+tone.duration)*1000<=beat(event)-9);
          if(event.before===event.after)assert.equal(voices.length,0);
          if(cue.bonus)tones.push(cue.leadHz);
        },
        powerCue(){confirmed++;}
      },{speed,clock:{now:()=>time},wait:async ms=>{time+=ms;}});
      assert.equal(status.status,'FINISHED');
      assert.equal(confirmed,Number(receipt.finalPower>0));
      assert.deepEqual(scores.map(s=>s.event),saved.scoreTimeline);
      assert.equal(scores[0].time,Math.round(50/speed)+(pattern.startsWith('r')?travel:0));
      for(let i=1;i<scores.length;i++)assert.equal(scores[i].time-scores[i-1].time,beat(scores[i-1].event));
      assert.deepEqual(flights.map(f=>f.event),receipt.scoreTimeline.filter(e=>e.sourceType==='RUNE'));
      for(const f of flights){
        assert.equal(f.duration,travel);
        assert.equal(f.at+travel,scores.find(s=>s.event===f.event).time);
      }
      assert.equal(status.plannedDuration,time);
      if(pattern.startsWith('c'.repeat(24))){
        assert.equal(tones.length,16);assert.equal(tones[0],440);assert.equal(tones.at(-1),880);
        assert.deepEqual(tones,[...tones].sort((a,b)=>a-b));
      }
      assert.deepEqual(receipt,saved);
    }
  }
});

test('reading gates precede flight, duplicates do not create a silent beat', async()=>{
  const seq=sequence('car'),calls=[];
  const [card,add,rune]=seq.scoreTimeline;
  const r={...seq,scoreTimeline:[card,add,rune,rune]};
  const s=await playAttack(r,{
    flyRune(){calls.push('flight');},onScore(e){calls.push(e.eventId);},powerCue(){calls.push('power');}
  },{guided:true,wait:async()=>{},waitForGate:async({cueId})=>calls.push(cueId)});
  assert.equal(s.status,'FINISHED');
  assert.deepEqual(calls,['id.0','T26','id.1','T27','flight','id.2','power','T28']);
  const duration=r=>buildPresentationTimeline(r).reduce((n,x)=>n+x.duration,0);
  assert.equal(duration(r),duration(seq));
});

test('SCORE rhythm preserves POWER through recoil for protected and high scores',()=>{
  for(const p of [0,88,1000,5000,10000])for(const speed of [1,1.5,2]){
    const r={...sequence('car'),finalPower:p,actualHpLoss:0,enemyHpAfter:10000};
    const timeline=buildPresentationTimeline(r,{speed});
    const tail=timeline.slice(timeline.findIndex(s=>s.kind==='POWER'));
    assert.deepEqual(tail.map(s=>s.kind),['POWER','CHARGE','LUNGE','IMPACT','RECOIL']);
    assert.deepEqual(tail.slice(0,4).map(s=>s.duration),[325,450,255,0].map(ms=>Math.round(ms/speed)));
  }
});
