import test from 'node:test';
import assert from 'node:assert/strict';
import {impactProfile} from '../src/engine/impactProfile.js';
import {createImpactHaptics} from '../src/services/haptics.js';
import {buildPresentationTimeline,playAttack} from '../src/engine/presentation.js';

const attack=(damage,extra={})=>Object.freeze({
 attackId:'fx.'+damage,scoreTimeline:[],visualBasis:{enemyMaxHp:12000},
 finalPower:damage,actualHpLoss:damage,enemyHpBefore:12000,enemyHpAfter:12000-damage,...extra,
});
const live={liveAttack:true,replaySessionId:'test'};

test('097 FX · body, particles and vibration use actual HP lost, flight retains power',()=>{
 const damage=[1,99,100,299,300,599,600,999,1000,1999,2000,4999,5000,12000];
 for(const [index,n] of damage.entries()){
  const p=impactProfile(attack(n,{finalPower:12000}));
  assert.equal(p.tier,6);
  assert.equal(p.bodyTier,index>>1);
  assert.equal(p.vibrationMs,[0,0,8,12,16,20,26][p.bodyTier]);
  assert.equal(p.particles,[4,8,12,18,24,36,48][p.bodyTier]);
  assert.ok(p.compression<=.095&&p.hitStop<=110);
 }
 const full=impactProfile(attack(5400)),last=impactProfile(attack(1,{finalPower:5400,killed:true,enemyHpBefore:1,enemyHpAfter:0,overkill:5399}));
 assert.equal(last.kind,'kill');assert.equal(last.vibrationMs,0);assert.equal(last.shake,0);
 assert.equal(last.color,full.color);assert.ok(last.compression<full.compression);
 for(const extra of [{preventedDamage:5400},{zeroReason:'BOSS_DEFENSE'},{zeroReason:'INCOMPLETE_SENTENCE'}]){
  const zero=impactProfile(attack(0,{finalPower:5400,...extra}));
  assert.deepEqual([zero.vibrationMs,zero.particles,zero.recoil,zero.shake],[0,0,0,0]);
 }
 for(const [opts,particles,shake] of [[{},48,8],[{mobile:true},24,4],[{shortLandscape:true},12,2],[{lowBudget:true},12,8]]){
  const p=impactProfile(attack(5400),opts);assert.deepEqual([p.particles,p.shake],[particles,shake]);
 }
});

test('097 FX · aftershock fits a single recoil on the original presentation clock',async()=>{
 for(const speed of [1,1.5,2]){
  const r=attack(5100,{phaseBreak:{nextIndex:1}}),events=[];
  const plan=buildPresentationTimeline(r,{speed});
  const result=await playAttack(r,{impact:d=>events.push(d.duration),recoil:d=>events.push(d.duration)},{speed,wait:async()=>{}});
  assert.equal(result.status,'FINISHED');
  assert.deepEqual(events,[Math.round(110/speed),Math.round(730/speed)]);
  assert.equal(plan.filter(s=>s.kind==='PHASE_BREAK_READ').length,1);
 }
});

function device(){
 const requests=[],data=new Map();
 const host=Object.assign(new EventTarget(),{
  navigator:{vibrate:n=>{requests.push(n);return true;}},
  localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},
  document:new EventTarget(),performance:{now:()=>100}
 });
 const api=createImpactHaptics(host);
 const submit=(r=attack(5000),opts={})=>api.hit(r,impactProfile(r),{...live,...opts});
 return {api,host,requests,submit};
}

test('097 haptics · device opt-in, once per live receipt, hidden/disabled/aborted cleanup and ownership',()=>{
 const {host,api,requests,submit}=device();
 assert.equal(api.enabled(),false);submit();assert.deepEqual(requests,[]);
 api.setEnabled(true);assert.equal(createImpactHaptics(host).enabled(),true);
 const receipt=attack(600);
 submit(receipt,{muted:true});submit(receipt);submit(receipt,{replaySessionId:'second'});
 api.cancel('older');assert.deepEqual(requests,[12]);
 host.document.hidden=true;host.document.dispatchEvent(new Event('visibilitychange'));
 submit();host.document.hidden=false;submit(receipt);
 assert.deepEqual(requests,[12,0]);
 submit();api.setEnabled(false);submit();
 assert.deepEqual(requests,[12,0,26,0]);
 api.setEnabled(true);submit(attack(300));host.dispatchEvent(new Event('pagehide'));
 assert.deepEqual(requests,[12,0,26,0,8,0]);
});

test('097 haptics · blocked, quiet, replay and unsupported requests never reach the device',()=>{
 const {host,api,requests,submit}=device();
 api.setEnabled(true);
 for(const opts of [{effectsOff:true},{reducedMotion:true},{liveAttack:false},{signal:AbortSignal.abort()}])submit(attack(300),opts);
 submit(attack(299));submit(attack(0,{finalPower:12000,preventedDamage:12000}));
 host.matchMedia=()=>({matches:true});submit();delete host.matchMedia;
 delete host.navigator.vibrate;assert.equal(api.supported(),false);submit();
 assert.deepEqual(requests,[]);
 host.navigator.vibrate=n=>{requests.push(n);return false;};submit();api.cancel();
 host.navigator.vibrate=n=>{requests.push(n);throw Error('denied');};submit();api.cancel();
 assert.deepEqual(requests,[26,26]);
 Object.defineProperty(host,'localStorage',{get(){throw Error('private');}});
 assert.equal(api.enabled(),false);api.setEnabled(true);assert.equal(api.enabled(),true);
});
