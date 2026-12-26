import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPresentationTimeline,playAttack} from '../src/engine/presentation.js';
import {impactProfile} from '../src/engine/impactProfile.js';
import {scoreHeatVisual} from '../src/engine/scoreHeat.js';
import {runeFxProfile,RUNE_FX_PROFILES} from '../src/ui/runeFxProfiles.js';
import {scoreVoicePlan} from '../src/services/audio.js';
import {runesForVersion} from '../src/data/runes.js';

// A display fixture. Damage and rounding have already been settled by the engine.
function harbor(hp){
 const scores=[15,30,45,55,65,95,209,355,639,798,798,798];
 const scoreTimeline=scores.map((after,i)=>{
  const phase=['CARD_BASE','CARD_BASE','CARD_BASE','CARD_BASE','CARD_BASE','COMPLETE_BONUS','MAIN_FRAME','RUNES','RUNES','REGION','BOSS','FINAL_POWER'][i];
  const sourceType=({CARD_BASE:'CARD',RUNES:'RUNE',REGION:'STAGE',BOSS:'BOSS',FINAL_POWER:'SYSTEM'})[phase]??'GRAMMAR';
  const sourceId=i===7?'rune.svoo':i===8?'rune.longSentence':phase;
  return Object.freeze({before:scores[i-1]??0,after,phase,sourceType,sourceId,eventId:'e'+i,operation:i<6?'ADD':i<10?'MULTIPLY':'SET',
   operand:i<6?after-(scores[i-1]??0):{num:[220,170,180,125][i-6],den:100}});
 });
 return Object.freeze({scoreTimeline:Object.freeze(scoreTimeline),finalPower:798,enemyHpBefore:hp,visualBasis:{enemyMaxHp:hp},
  enemyHpAfter:hp===650?0:2,actualHpLoss:hp===650?650:798,killed:hp===650,overkill:hp===650?148:0});
}

test('095 B · both Harbor receipts keep a single 5.05s clock and 150ms leads',async()=>{
 for(const hp of [650,800]){
  const receipt=harbor(hp),before=structuredClone(receipt);
  const profile=impactProfile(receipt);
  assert.equal(profile.duckGain,.53);assert.equal(profile.hitStop,83);
  assert.ok(profile.compression<=.095);
  for(const speed of [1,1.5,2]){
   const expected=[50,244,244,244,244,244,280,320,320,360,295,360,0,325,450,255,83,730];
   const steps=buildPresentationTimeline(receipt,{speed});
   assert.deepEqual(steps.map(s=>s.duration),expected.map(ms=>Math.round(ms/speed)));
   assert.deepEqual(steps.filter(s=>s.flight).map(s=>s.flight.duration),[150/speed,150/speed]);
   const delta=[],impact=[];
   const played=await playAttack(receipt,{onScore:e=>delta.push(e.after-e.before),impact:x=>impact.push(x)},{speed,wait:async()=>{}});
   assert.deepEqual(delta,[15,15,15,10,10,30,114,146,284,159,0,0]);
   assert.deepEqual(impact.map(x=>[x.finalPower,x.actualHpLoss,x.overkill,x.hpAfter]),hp===650?[[798,650,148,0]]:[[798,798,0,2]]);
   if(speed===1)assert.equal(played.plannedDuration,5048);
  }
  assert.deepEqual(receipt,before);
 }
});

test('095 B · heat follows decreases and only scoring runes create a score path',()=>{
 assert.deepEqual([1,99,100,299,300,599,600,1999,2000,9999,10000,120000,200].map(n=>scoreHeatVisual(n).heat),
  ['cold','cold','warm','warm','ember','ember','fire','fire','blaze','blaze','white','white','warm']);
 const profiles=runesForVersion({version:'0.14.0',betaPolicy:'beta090.v1'}).map(r=>RUNE_FX_PROFILES[r.id]);
 const current=Object.values(RUNE_FX_PROFILES);
 assert.equal(current.filter(p=>!p.resource).length,22);
 assert.equal(current.filter(p=>p.resource).length,5);
 assert.equal(new Set(current.map(p=>p.color)).size,27);
 assert.equal(new Set(current.map(p=>p.core)).size,27);
 assert.equal(profiles.filter(p=>!p.resource).length,19);
 assert.equal(profiles.filter(p=>p.resource).length,5);
 assert.equal(new Set(profiles.map(p=>p.color)).size,24);
 assert.equal(new Set(profiles.map(p=>p.core)).size,24);
 const r=harbor(650),runes=r.scoreTimeline.slice(7,9);
 const frames=runes.map(e=>runeFxProfile(e.sourceId));
 assert.deepEqual(frames.map(p=>[p.color,p.core,p.motif,p.trail]),[
  ['#FFB21E','#FFF3A2','fork','split'],['#51DBFF','#F1FDFF','crystal','chain']]);
 assert.deepEqual(runes.map((e,i)=>scoreVoicePlan(e,{cueKind:'MULTIPLY',runeProfile:frames[i]})[0].wave),['triangle','sine']);
 const invalid=[{...runes[0],after:209},{...runes[1],sourceId:'rune.taaffeite'}];
 assert.equal(buildPresentationTimeline({...r,scoreTimeline:invalid}).some(s=>s.flight||s.kind==='RUNE_FLIGHT'),false);
});

test('095 B · delayed native paints are bounded, stalled progress earns no time',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const r=harbor(650);
 let time=0,done=false;
 const clock={now:()=>time};
 const first=playAttack(r,{}, {clock}).then(result=>{done=true;return result;});
 for(let i=0;i<60&&!done;i++){
  time+=400;t.mock.timers.tick(400);await Promise.resolve();await Promise.resolve();
 }
 const result=await first;
 assert.equal(result.status,'FINISHED');
 assert.equal(result.watchdogMs,result.plannedDuration+2000);
 assert.ok(result.paintOverrunMs>0&&result.paintOverrunMs<=11*250);
 const stall=playAttack(r,{}, {clock,wait:()=>new Promise(()=>{})});
 time+=result.watchdogMs+1;t.mock.timers.tick(result.watchdogMs+1);
 const interrupted=await stall;
 assert.equal(interrupted.reason,'timeout');
 assert.equal(interrupted.paintOverrunMs,0);
});
