/** T16–18. Assigned hands/gear with real controller submissions and DOM playback.
 * Page visibility is simulated. Still captures replay one frozen cue separately.
 */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.env.SB_095_FX_OUT??'.local-validation/beta095/fx/browser';
await mkdir(out,{recursive:true});
const server=process.env.SB_BASE_URL?null:await createServer({base:'/',server:{host:'127.0.0.1',port:5778,hmr:false}});
await server?.listen();
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const report={scope:'Assigned registered cards and levels, Chromium. Synthetic hide and abort. No human listening.',errors:[],attacks:[]};
page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto((process.env.SB_BASE_URL??server.resolvedUrls.local[0])+'?debug=1#lobby');
 await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  const {AudioManager}=await import('/src/services/audio.js');
  const audio=new AudioManager();audio.configure({volume:.6,bgmVolume:.8});
  if(!await audio.unlock())throw Error('AudioContext unavailable');
  const longSentence='I give you a book and you give me a book and they give her a book and we give him a good book.';
  const fxCount=()=>document.querySelectorAll('.combo-particle,.rune-fx-node').length;
  const residues='.combo-particle,.rune-fx-node,.combat-impact-stage,.combat-impact-scenery-layer,.attack-overlay,.attack-core,.score-overlay';
  q.equip=(controller,keys,level=1)=>{
   const state=controller.getState();
   state.runes={slotLimit:Math.max(keys.length,3),orderedInstanceIds:keys,instances:Object.fromEntries(
    keys.map(id=>[id,{instanceId:id,runeId:'rune.'+id,level}]))};
   controller._state=state;
  };
  q.attack=async({speed=2,reducedMotion=false,effectsOff=false,interrupt,long=false,muted=false})=>{
   audio.configure({muted});
   q.reset();
   q.equip(q.c,long?['svoo','polished','longSentence','clauseLink']:['sv'],3);
   const ids=q.f.assignSentence(q.c,long?longSentence:'I run.');
   const state=q.c.getState();
   if(long){
    state.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');
    for(const id of ids)state.cardInstances[id].polishLevel=3;
    q.c._state=state;
   }
   const t=performance.now(),r=q.f.checked(q.c,{type:'SUBMIT'}).resolution,submitMs=performance.now()-t;
   const committed=JSON.stringify(q.c.getState());
   if(q.c.dispatch({type:'SUBMIT'}).ok)throw Error('Double submit');
   q.show(true,state);q.view.beginPresentation();
   const root=q.view.element,view=q.p.createDOMPresentation(root,{audio}),abort=new AbortController();
   const {onScore,impact,charge}=view;
   const events=[],errors=[],intervals=[];
   let peak=0,hits=0,voices=0,last=performance.now(),raf;
   view.onError=e=>errors.push(e.stack);
   view.onScore=(event,ctx)=>{
    onScore(event,ctx);events.push(event.eventId);
    peak=Math.max(peak,fxCount());voices=Math.max(voices,audio.voices.size);
   };
   view.impact=data=>{
    impact(data);hits++;
    if(interrupt==='impact')abort.abort();
   };
   view.charge=data=>{
    charge(data);
    if(interrupt==='hidden'){
     Object.defineProperty(document,'hidden',{configurable:true,value:true});
     document.dispatchEvent(new Event('visibilitychange'));
    }
   };
   const frame=now=>{intervals.push(now-last);last=now;raf=requestAnimationFrame(frame);};
   raf=requestAnimationFrame(frame);
   const timers=new Set(),start=performance.now();
   const nativeSet=window.setTimeout,nativeClear=window.clearTimeout;
   window.setTimeout=(callback,ms,...args)=>{
    const id=nativeSet(()=>{timers.delete(id);callback(...args);},ms);timers.add(id);return id;
   };
   window.clearTimeout=id=>{timers.delete(id);nativeClear(id);};
   let outcome,oldReason;
   try{
    const opts={speed,reducedMotion,effectsOff,signal:abort.signal};
    if(interrupt==='speed'){
     const old=q.p.playAttack(r,view,{...opts,speed:1});
     await new Promise(resolve=>nativeSet(resolve,130));
     events.length=0;
     const newer=q.p.playAttack(r,view,opts);
     oldReason=(await old).reason;
     outcome=await newer;
    }else outcome=await q.p.playAttack(r,view,opts);
   }finally{
    window.setTimeout=nativeSet;window.clearTimeout=nativeClear;
    cancelAnimationFrame(raf);delete document.hidden;
   }
   const elapsed=performance.now()-start;
   const stable=committed===JSON.stringify(q.c.getState());
   q.f.checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
   const settled=q.c.getState();
   q.c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId});
   const once=JSON.stringify(settled)===JSON.stringify(q.c.getState())&&settled.stats.attacks===1;
   const exact=JSON.stringify(events)===JSON.stringify(r.scoreTimeline.map(e=>e.eventId));
   const runes=r.scoreTimeline.filter(e=>e.sourceType==='RUNE');
   if(long)q.captureReceipt={r,state};
   intervals.sort((a,b)=>a-b);
   return {speed,interrupt,muted,reducedMotion,effectsOff,long,words:ids.length,slots:state.runes.slotLimit,
    status:r.status,submitMs,power:r.finalPower,loss:r.actualHpLoss,events:events.length,runes:runes.length,
    sources:[...new Set(runes.map(e=>e.sourceId))],stable,once,exact,hits,peak,voices,errors,
    oldReason,replay:outcome.status,reason:outcome.reason,planned:outcome.plannedDuration,elapsed,
    watchdog:outcome.watchdogMs,dom:outcome.viewWorkMs,latePaint:outcome.paintOverrunMs,
    frames:intervals.length,p95:intervals[Math.floor(intervals.length*.95)],
    cleanup:[timers.size,audio.voices.size,audio.attackSounds.size,Number(!!audio.impactDuck),
     document.querySelectorAll(residues).length,Number(root.dataset.presenting!=='false'),
     root.querySelectorAll('.combat-sentence .word-card[style*="opacity: 0"]').length]};
  };
  q.still=async reducedMotion=>{
   const {state,r}=q.captureReceipt;
   q.show(true,state);q.view.beginPresentation();
   await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const view=q.p.createDOMPresentation(q.view.element);
   view.begin(r,{speed:1,reducedMotion,intensity:1,replaySessionId:'capture'});
   const step=q.p.buildPresentationTimeline(r).find(x=>x.event?.sourceId==='rune.longSentence');
   const cue={...step.cue,actualDurationMs:step.duration,replaySessionId:'capture'};
   view.onScore(step.event,{step:cue.eventIndex,combo:step.combo,cue});
   view.setPaused(true);
   for(const n of document.querySelectorAll('.rune-fx-node,.score-overlay-number')){
    for(const a of n.getAnimations())a.currentTime=115;
   }
   q.endStill=()=>view.finish(r);
   return {cards:q.view.element.querySelectorAll('.combat-sentence .word-card').length,fx:fxCount(),
    number:document.querySelector('.score-overlay-number').textContent,expected:step.event.after};
  };
 });
 const attack=async opts=>{
  const row=await page.evaluate(opts=>q.attack(opts),opts);
  report.attacks.push(row);
  assert.deepEqual(row.errors,[]);
  assert.equal(row.hits,1);assert.ok(row.once&&row.stable);
  assert.ok(row.peak<=48&&row.voices<=8);
  if(opts.reducedMotion||opts.effectsOff)assert.equal(row.peak,0);
  if(opts.muted)assert.equal(row.voices,0);
  assert.deepEqual(row.cleanup,[0,0,0,0,0,0,0]);
  if(opts.interrupt==='speed')assert.equal(row.oldReason,'replaced');
  if(['hidden','impact'].includes(opts.interrupt)){
   assert.equal(row.replay,'FAST_FORWARDED');assert.equal(row.reason,opts.interrupt==='hidden'?'hidden':'aborted');
  }else{assert.equal(row.replay,'FINISHED');assert.equal(row.exact,true);}
  return row;
 };
 const long=await attack({long:true});
 assert.equal(long.words,24);assert.equal(long.slots,4);assert.equal(long.status,'VALID');
 assert.equal(long.sources.length,4);assert.ok(long.runes>=27);
 console.log('T18 long',long);
 for(const reduced of [false,true]){
  const shot=await page.evaluate(flag=>q.still(flag),reduced);
  assert.equal(shot.cards,24);assert.equal(Number(shot.number),shot.expected);
  if(reduced)assert.equal(shot.fx,0);else assert.ok(shot.fx>0);
  await page.screenshot({path:out+'/'+(reduced?'reduced':'long')+'.jpg',quality:90});
  await page.evaluate(()=>q.endStill());
 }
 for(const opts of [{speed:1},{speed:1.5},{reducedMotion:true},{effectsOff:true},{muted:true},
  {interrupt:'speed'},{interrupt:'hidden'},{interrupt:'impact'}])await attack(opts);
 console.log('T16 playback and interrupts passed');
 for(let i=0;i<20;i++)await attack({});
 console.log('T18 ×20 consecutive assigned attacks passed');
 assert.deepEqual(report.errors,[]);
}catch(error){report.failure=error.stack;throw error;}
finally{
 await writeFile(out+'/report.json',JSON.stringify(report,null,2));
 await browser.close();await server?.close();
}
