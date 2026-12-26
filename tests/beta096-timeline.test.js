// Deterministic scheduler unit checks only. Real acceptance timing is measured
// separately by tests/beta096-perf.mjs without this clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPresentationTimeline,playAttack} from '../src/engine/presentation.js';
const receipt={
 attackId:'timing-unit',enemyHpBefore:100,enemyHpAfter:20,finalPower:80,actualHpLoss:80,
 scoreTimeline:Array.from({length:8},(_,i)=>({phase:'CARD_BASE',sourceType:'CARD',
  eventId:'card-'+i,sourceId:'copy-'+i,before:i*10,after:(i+1)*10,operation:'ADD',operand:10}))
};
function scheduler(){
 let time=0,id=0;
 const pending=new Map();
 const win={
  requestAnimationFrame(fn){pending.set(++id,fn);return id;},
  cancelAnimationFrame(id){pending.delete(id);}
 };
 return {
  document:{defaultView:win},clock:{now:()=>time},
  tick(ms){time+=ms;},
  async render(ms=16){
   time+=ms;
   const callbacks=[...pending.values()];pending.clear();
   for(const cb of callbacks)cb(time);
   await Promise.resolve();
  },
  get pending(){return pending.size;}
 };
}

test('096 native deadlines absorb work once, keep one visible turn and recover from low budget',async()=>{
 const s=scheduler(),rows=[];
 const view={
  onScore(e,{cue}){
   rows.push([e.eventId,s.clock.now(),cue.lowBudget]);s.tick(41);
  }
 };
 const playback=playAttack(receipt,view,s);
 await s.render(82);
 for(let i=0;i<500&&s.pending;i++)await s.render();
 const result=await playback;
 assert.equal(result.status,'FINISHED');
 assert.deepEqual(rows.map(r=>r[0]),receipt.scoreTimeline.map(e=>e.eventId));
 assert.equal(rows[0][2],true);
 assert.equal(rows.at(-1)[2],false);
 assert(rows.every((r,i)=>!i||r[1]>rows[i-1][1]));
 assert(s.clock.now()>=result.plannedDuration&&s.clock.now()<=result.plannedDuration+16);
 assert.equal(result.viewWorkMs,8*41);
 assert.equal(s.pending,0);
});

test('096 changing speed preserves previous progress and updates each remaining beat once',async()=>{
 const s=scheduler(),rows=[],changes=[];
 let speed=1;
 const playback=playAttack(receipt,{
  onScore(e,{cue}){rows.push([e.eventId,cue.actualDurationMs]);if(rows.length===2)speed=2;},
  setSpeed(value){changes.push(value);}
 },{...s,readSpeed:()=>speed});
 for(let i=0;i<500&&s.pending;i++)await s.render();
 const result=await playback;
 const expected=buildPresentationTimeline(receipt,{speed:1}).slice(0,3)
  .concat(buildPresentationTimeline(receipt,{speed:2}).slice(3));
 assert.equal(result.status,'FINISHED');
 assert.equal(result.plannedDuration,expected.reduce((ms,step)=>ms+step.duration,0));
 assert.deepEqual(changes,[2]);
 assert.deepEqual(rows,expected.filter(step=>step.event).map(step=>[step.event.eventId,step.duration]));
 assert.equal(s.pending,0);
});

test('096 interrupt closes native RAF wait with exactly one settlement animation',async()=>{
 const s=scheduler(),abort=new AbortController();
 let impacts=0;
 const playback=playAttack(receipt,{impact(){impacts++;}},{...s,signal:abort.signal});
 assert.equal(s.pending,1);
 abort.abort();
 assert.equal((await playback).reason,'aborted');
 assert.equal(s.pending,0);
 assert.equal(impacts,1);
});
