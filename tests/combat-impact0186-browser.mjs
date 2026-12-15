/** Bounded display fixtures + real controller attacks in assigned physical-card states.
 * No fixture is a natural campaign, natural high score, or physical-device listening test. */
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5161/';
const out=process.env.SB_IMPACT0186_OUT??'.local-validation/v0186/impact';
const baseline=process.env.SB_IMPACT0186_BASELINE;
const viewportOnly=process.env.SB_IMPACT0186_CASE==='viewport'||process.argv.includes('--flow=viewport');
const viewports=[[1440,900],[1280,720],[1024,768],[1024,600],[844,390],[844,310],[390,690],[320,480]];
const powers=[1,99,100,299,300,599,600,999,1000,1999,2000,4999,5000,10000];
const expectedTiers=[0,0,1,1,2,2,3,3,4,4,5,5,6,6];
const sentence24='I give you a book and you give me a book and they give her a book and we give him a good book.';
const report={scope:'Presentation fixtures / assigned registered-card controller attacks / Chromium emulation; not a natural campaign',captureNote:'Four display-fixture phase images; recoil paused after45ms so a review screenshot preserves the transient burst. Actual controller attacks and optional video are unpaused.',profiles:[],viewports:[],attacks:[],actualFailures:[],errors:[],serverEvents:[],notRun:['Physical iOS/Android touch, device audio listening, natural 50-battle campaign']};
if(viewportOnly){report.scope+='; viewport-only focused rerun';report.notRun.push('Other cases are not rerun in this invocation; consult the prior full report.');}
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});

function sameRects(before,after,label){
 for(const [selector,box]of Object.entries(before)){assert.ok(after[selector],label+' '+selector);for(const key of ['x','y','width','height'])assert.ok(Math.abs(box[key]-after[selector][key])<.1,`${label} ${selector}.${key}: ${box[key]} -> ${after[selector][key]}`);}
}
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));

async function mount(page,url=base){
 page.on('pageerror',error=>report.errors.push(error.message));
 page.on('framenavigated',frame=>{if(frame===page.mainFrame())report.serverEvents.push({type:'navigation',url:frame.url(),at:Date.now()});});
 page.on('console',message=>{if(/\[vite\]|Outdated Optimize Dep/.test(message.text()))report.serverEvents.push({type:'vite',text:message.text(),at:Date.now()});});
 await page.goto(url+'?debug=1#lobby');await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
 await page.evaluate(()=>{
  q.fixed=()=>Object.fromEntries(['.game-header','.enemy-area','.enemy-info','.battle-target-guide','.mobile-resources','.combat-middle','.score-stage','.combat-sentence','.combat-actions','.hand-section','.rune-panel'].map(s=>[s,q.root.querySelector(s)]).filter(([,n])=>n?.getBoundingClientRect().width).map(([s,n])=>[s,n.getBoundingClientRect().toJSON()]));
  q.inspect=()=>{
   const stage=document.querySelector('.combat-impact-stage'),rect=n=>n?.getBoundingClientRect().toJSON();
   const clip=stage&&getComputedStyle(stage).clipPath,match=clip?.match(/#([^"')]+)/),clipNode=match&&document.getElementById(match[1]);
   const host=rect(stage),cuts=clipNode?[...clipNode.querySelectorAll('rect')].map(n=>({left:host.left+Number(n.getAttribute('x')),top:host.top+Number(n.getAttribute('y')),right:host.left+Number(n.getAttribute('x'))+Number(n.getAttribute('width')),bottom:host.top+Number(n.getAttribute('y'))+Number(n.getAttribute('height'))})):[];
   return {time:performance.now(),presenting:q.view.element.dataset.presenting,handheld:document.documentElement.dataset.handheld,portrait:document.documentElement.dataset.portrait,phase:q.view.element.dataset.corePhase,stagePhase:stage?.dataset.phase,stage:host,enemy:rect(q.root.querySelector('.enemy-area')),pointer:stage&&getComputedStyle(stage).pointerEvents,overflow:stage&&getComputedStyle(stage).overflow,clip,cuts,
    fixed:q.fixed(),overlayHud:[...document.querySelectorAll('.score-overlay-number,.score-overlay-label')].map(rect),particles:stage?.querySelectorAll('.combat-impact-particle').length??0,nodes:stage?.querySelectorAll('*').length??0,
    animations:stage?.getAnimations({subtree:true}).map(a=>({playState:a.playState,time:a.currentTime,duration:a.effect?.getTiming().duration}))??[],
    coreAnimations:stage?.querySelector('.combat-impact-core')?.getAnimations().length??0,
    fallback:q.view.element.dataset.coreFallbackReason,anchor:rect(q.root.querySelector('.enemy-avatar')),
    hiddenSources:[...q.root.querySelectorAll('.combat-sentence .word-card')].filter(n=>getComputedStyle(n).opacity==='0').length,
    copies:document.querySelectorAll('.core-attack-body>.word-card').length,pose:q.root.querySelector('.enemy-avatar')?.dataset.monsterPose,
    defeated:q.root.querySelector('.enemy-avatar')?.dataset.defeated,monsterScale:q.root.querySelector('.monster-art-motion')?.style.getPropertyValue('--monster-scale'),monsterHold:q.root.querySelector('.enemy-avatar')?.dataset.impactHold,monsterPlayState:q.root.querySelector('.monster-art-motion')?.style.animationPlayState,reactionAnimations:q.root.querySelector('.monster-impact-motion')?.getAnimations().length??0,bodyFlash:q.root.querySelector('.monster-impact-motion')?.style.filter,
    scenery:rect(document.querySelector('.combat-impact-scenery-layer')),sceneryClip:document.querySelector('.combat-impact-scenery-layer')?.style.clipPath,
    score:Number(q.root.querySelector('.score-number')?.textContent),leaks:document.querySelectorAll('.combat-impact-stage,.combat-impact-scenery-layer,.attack-overlay,.score-overlay,.rune-fx-node').length};
  };
 });
 await page.waitForFunction(()=>[...document.querySelectorAll('.monster-image')].every(n=>n.complete));
 await page.waitForTimeout(100);
}

async function fixture(page,{power=5000,kind='hit',options={}}={}){
 return page.evaluate(async({power,kind,options})=>{
  const {impactProfile}=await import('/src/engine/impactProfile.js');
  q.reset();q.f.assignSentence(q.c,'I have a book.');const ready=q.c.getState();q.f.assignPiles(q.c,{hand:ready.combat.drawIds.slice(0,5),sentence:ready.combat.sentenceSlots});q.show();
  const state=q.c.getState();const result=q.f.checked(q.c,{type:'SUBMIT'});q.c._state=state;
  // Override only a clone consumed by the display adapter, never controller/scoring state.
  const r={...structuredClone(result.resolution),attackId:'display.fixture.'+power+'.'+kind,scoreTimeline:[],finalPower:power,enemyHpBefore:10000,enemyHpAfter:10000-Math.min(power,9000),actualHpLoss:Math.min(power,9000),killed:false,overkill:0,visualBasis:{...result.resolution.visualBasis,enemyMaxHp:10000},phaseBreak:null,zeroReason:null};
  if(kind==='grammar')Object.assign(r,{finalPower:0,actualHpLoss:0,enemyHpAfter:10000,zeroReason:'INCOMPLETE_SENTENCE'});
  if(kind==='blocked')Object.assign(r,{actualHpLoss:0,enemyHpAfter:10000,zeroReason:'BOSS_DEFENSE'});
  if(kind==='protected')Object.assign(r,{enemyHpBefore:1,enemyHpAfter:1,actualHpLoss:0,preventedDamage:power});
  if(kind==='phase')Object.assign(r,{phaseBreak:{brokenIndex:0,nextIndex:1},killed:false});
  if(kind==='kill')Object.assign(r,{enemyHpBefore:77,enemyHpAfter:0,actualHpLoss:77,killed:true,overkill:power-77});
  q.displayResolution=r;q.displayProfile=impactProfile(r);q.display=q.p.createDOMPresentation(q.view.element);
  q.display.begin(r,{speed:1,intensity:1,...options});q.display.setPower(r.finalPower);q.before=q.fixed();
  q.impactPayload={hpBefore:r.enemyHpBefore,hpAfter:r.enemyHpAfter,finalPower:r.finalPower,actualHpLoss:r.actualHpLoss,killed:r.killed,overkill:r.overkill,zeroReason:r.zeroReason,intensity:1,feel:q.p.impactFeel(r),profile:q.displayProfile};
  return q.displayProfile;
 },{power,kind,options});
}

function bounded(frame,label){
 assert.ok(frame.stage?.width>0&&frame.stage?.height>0,label+' visible stage');
 assert.equal(frame.pointer,'none',label+' pointerless stage');assert.equal(frame.overflow,'hidden',label+' clipped stage');
 for(const key of ['left','top'])assert.ok(frame.stage[key]>=frame.enemy[key]-.1,label+' stage '+key);
 for(const key of ['right','bottom'])assert.ok(frame.stage[key]<=frame.enemy[key]+.1,label+' stage '+key);
 assert.ok(frame.cuts.length,label+' HUD exclusion clip geometry');
 for(const [selector,hud]of Object.entries(frame.fixed).filter(([s])=>['.enemy-info','.battle-target-guide','.mobile-resources','.rune-panel','.score-stage'].includes(s)))for(const cut of frame.cuts)assert.equal(overlap(cut,hud),0,label+' clip excludes '+selector);
 for(const hud of frame.overlayHud)for(const cut of frame.cuts)assert.equal(overlap(cut,hud),0,label+' clip excludes live Score Heat');
 assert.ok(frame.particles<=48,label+' capped particles');
}

async function runActual(page,{speed=1.5,long=false,grammarZero=false,effectsOff=false,reducedMotion=false,interrupt=null}={}){
 if(interrupt==='viewport')await page.exposeFunction('resizeImpactViewport',async()=>{await page.setViewportSize({width:844,height:390});return true;});
 await page.evaluate(({speed,long,grammarZero,effectsOff,reducedMotion,interrupt,sentence24})=>{
  q.reset();q.f.assignSentence(q.c,long?sentence24:grammarZero?'I happy.':'I run.');
  if(long){const s=q.c.getState();s.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');s.runes.slotLimit=4;s.runes.orderedInstanceIds=['impact.svoo','impact.polish','impact.long'];s.runes.instances={'impact.svoo':{instanceId:'impact.svoo',runeId:'rune.svoo',level:3},'impact.polish':{instanceId:'impact.polish',runeId:'rune.polished',level:3},'impact.long':{instanceId:'impact.long',runeId:'rune.longSentence',level:3}};for(const slot of s.combat.sentenceSlots)s.cardInstances[slot.cardInstanceId].polishLevel=3;q.c._state=s;}
  q.show();q.options={speed,effectsOff,reducedMotion};q.interrupt=interrupt;q.beforeState=q.c.getState();q.beforeFixed=q.fixed();q.frames=[];q.events=[];q.impacts=0;q.viewErrors=[];q.abort=new AbortController();q.done=false;q.viewportChanged=false;delete q.failure;
  q.command=async function(cmd){
   const r=this.f.checked(this.c,cmd);this.resolution=r.resolution;if(!r.resolution)throw Error('Expected real attack resolution');this.committed=JSON.stringify(this.c.getState());
   this.show(true,this.beforeState);this.view.beginPresentation();const a=this.p.createDOMPresentation(this.view.element,{audio:this.audio}),impact=a.impact,score=a.onScore,charge=a.charge;
   a.onError=e=>this.viewErrors.push(e.stack??String(e));
   a.impact=data=>{this.impacts++;impact(data);this.frames.push({...this.inspect(),at:'impact'});};
   a.onScore=(event,ctx)=>{score(event,ctx);this.events.push({id:event.eventId,value:Number(this.root.querySelector('.score-number').textContent)});};
   a.charge=data=>{charge(data);this.frames.push({...this.inspect(),at:'charge'});if(this.interrupt==='viewport'){this.resizeAt=this.view.element.dataset.corePhase;window.resizeImpactViewport().then(()=>{this.viewportChanged=true;}).catch(error=>this.viewErrors.push(error.message));}if(this.interrupt==='abort')this.abort.abort();if(this.interrupt==='hidden'){Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));}};
   const timer=setInterval(()=>{if(['CHARGE','LUNGE','IMPACT','RECOIL'].includes(this.view.element.dataset.corePhase))this.frames.push(this.inspect());},40);
   try{const started=performance.now();this.result=await this.p.playAttack(r.resolution,a,{...this.options,signal:this.abort.signal});this.result.elapsed=performance.now()-started;this.stateStable=JSON.stringify(this.c.getState())===this.committed;this.after=this.inspect();this.f.checked(this.c,{type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});this.finalState=this.c.getState();const repeated=this.c.dispatch({type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});this.idempotent=JSON.stringify(this.finalState)===JSON.stringify(this.c.getState());this.repeatResult=repeated.ok;}
   catch(error){this.failure=error.stack;}finally{clearInterval(timer);delete document.hidden;this.done=true;}
  };
 },{speed,long,grammarZero,effectsOff,reducedMotion,interrupt,sentence24});
 await page.locator('#attack-submit').click();
 if(interrupt==='viewport')await page.waitForFunction(()=>q.viewportChanged,{},{timeout:5000});
 await page.waitForFunction(()=>q.done,{},{timeout:45000});
 const result=await page.evaluate(()=>({speed:q.options.speed,long:q.beforeState.combat.sentenceSlots.length,effectsOff:q.options.effectsOff,reducedMotion:q.options.reducedMotion,interrupt:q.interrupt,resizeAt:q.resizeAt,viewportChanged:q.viewportChanged,result:q.result,failure:q.failure,errors:q.viewErrors,finalPower:q.resolution.finalPower,actualHpLoss:q.resolution.actualHpLoss,killed:q.resolution.killed,analysis:q.resolution.analysis.status,expected:q.resolution.scoreTimeline.map(e=>({id:e.eventId,after:e.after,sourceType:e.sourceType,sourceId:e.sourceId})),events:q.events,frames:q.frames,impacts:q.impacts,beforeFixed:q.beforeFixed,after:q.after,stateStable:q.stateStable,idempotent:q.idempotent,attacks:q.finalState?.stats.attacks,turnBefore:q.beforeState.combat.turnsRemaining,turnAfter:q.finalState?.combat.turnsRemaining}));
 report.attacks.push(result);
 assert.equal(result.failure,undefined);assert.deepEqual(result.errors,[]);assert.equal(result.impacts,1);assert.equal(result.attacks,1);assert.equal(result.turnAfter,result.turnBefore-1);assert.equal(result.stateStable,true);assert.equal(result.idempotent,true);assert.equal(result.after.leaks,0);assert.equal(result.after.presenting,'false');
 assert.equal(result.after.hiddenSources,0,'originals restored after finish or interruption');
 for(const f of result.frames)if(f.copies&&['CHARGE','LUNGE'].includes(f.phase))assert.equal(f.hiddenSources,f.copies,'one visible copy per submitted card');
 if(!interrupt){assert.equal(result.result.status,'FINISHED');for(const e of result.events)assert.equal(e.value,result.expected.find(x=>x.id===e.id).after);for(const frame of result.frames)sameRects(result.beforeFixed,frame.fixed,`actual ${speed} HUD`);}
 else if(interrupt==='viewport'){assert.equal(result.result.status,'FINISHED');assert.equal(result.resizeAt,'CHARGE');assert.equal(result.viewportChanged,true);}else{assert.equal(result.result.status,'FAST_FORWARDED');assert.equal(result.result.reason,interrupt==='abort'?'aborted':'hidden');}
 if(result.finalPower>0&&!effectsOff&&!reducedMotion&&!['abort','hidden'].includes(interrupt)){assert.ok(result.frames.some(f=>f.phase==='CHARGE'&&f.copies),'actual card gathering');assert.ok(result.frames.some(f=>f.phase==='LUNGE'&&f.copies),'actual card lunge');assert.ok(result.frames.some(f=>f.stagePhase==='recoil'&&f.particles),'actual impact release');}
 if(grammarZero){assert.equal(result.actualHpLoss,0);assert.equal(result.analysis,'INVALID_CORE');assert.ok(result.frames.every(f=>f.particles===0&&f.pose!=='hit'),'invalid real sentence has no false hit');}
 if(effectsOff||reducedMotion)assert.ok(result.frames.every(f=>f.particles===0),'reduced display removes particles');
 if(long){assert.equal(result.long,24);assert.ok(result.finalPower>=5000);assert.ok(result.expected.filter(e=>e.sourceType==='RUNE').length>=2,'multiple actual rune events');}
 return result;
}

// Use the real adapter on a controlled clock to inspect the first paint and failure paths.
async function verifyHandoff(page){
 await fixture(page);
 const checks=await page.evaluate(async()=>{
  const shell=q.view.element,card=shell.querySelector('.combat-sentence .word-card');
  const layer=()=>document.querySelector('.attack-overlay');
  const begin=()=>q.display.begin(q.displayResolution,{speed:1,intensity:1});
  const charge=()=>q.display.charge({duration:600,intensity:1});
  const original=()=>[card.style.opacity,card.style.getPropertyPriority('opacity'),!!layer()];
  card.style.setProperty('opacity','.83','important');
  charge();
  const hidden=original();
  await q.root.requestFullscreen();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const hosted=layer()?.parentNode===q.root&&document.fullscreenElement===q.root;
  q.display.lunge({duration:400});
  await document.exitFullscreen();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const returned=layer()?.parentNode===document.body;
  q.display.cancel();q.display.cancel();
  const restored=original();
  card.style.display='none';
  begin();charge();const zero=original();q.display.cancel();
  card.style.removeProperty('display');
  const css=document.createElement('style');css.textContent='.attack-overlay{visibility:hidden!important}';
  document.head.append(css);
  begin();charge();const unavailable=original();q.display.cancel();css.remove();
  return {hidden,hosted,returned,restored,zero,unavailable};
 });
 assert.deepEqual(checks.hidden,['0','important',true]);
 assert.ok(checks.hosted&&checks.returned,'fullscreen rehosts the mounted layer');
 for(const result of [checks.restored,checks.zero,checks.unavailable])assert.deepEqual(result,['0.83','important',false]);
 report.handoff=checks;
}

try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});await mount(page);
 if(!viewportOnly){
 await verifyHandoff(page);
 for(const [i,power]of powers.entries()){
  const profile=await fixture(page,{power});assert.equal(profile.tier,expectedTiers[i],`tier ${power}`);assert.ok(profile.particles<=48);assert.ok(profile.shake<=8);assert.ok(profile.hitStop<=110);report.profiles.push({power,profile});await page.evaluate(()=>q.display.finish(q.displayResolution));
 }
 for(const [width,height]of viewports){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:width<1000});await mount(page);await fixture(page);await page.waitForTimeout(100);await page.evaluate(()=>{q.before=q.fixed();q.display.charge({duration:300,intensity:1});});await page.waitForTimeout(50);
  const charge=await page.evaluate(()=>q.inspect());bounded(charge,`${width}x${height} charge`);
  if(width===1440)await page.screenshot({path:out+'/01-charge.png'});
  await page.evaluate(()=>q.display.lunge({duration:220,intensity:1}));await page.waitForTimeout(80);const lunge=await page.evaluate(()=>q.inspect());bounded(lunge,`${width}x${height} lunge`);
  if(width===1440)await page.screenshot({path:out+'/02-lunge.png'});
  await page.evaluate(()=>q.display.impact(q.impactPayload));const impact=await page.evaluate(()=>q.inspect());assert.equal(impact.particles,0,'particles wait for hit stop');assert.equal(impact.coreAnimations,0,'collision core is held, not a running animation');assert.equal(impact.monsterHold,'true','real monster pose held');assert.equal(impact.monsterPlayState,'paused','idle movement actually paused');assert.equal(impact.reactionAnimations,0,'body reaction waits for hold');
  if(width===1440)await page.screenshot({path:out+'/03-impact-hold.png'});
  if(width===1440){const paused=await page.evaluate(async()=>{const read=()=>[...document.querySelectorAll('.core-attack-body,.core-attack-body>.word-card')].map(n=>getComputedStyle(n).transform),before=read();q.display.setPaused(true);await new Promise(r=>setTimeout(r,25));q.display.setPaused(false);await new Promise(r=>setTimeout(r,25));return{before,after:read(),hold:q.inspect().monsterHold};});assert.deepEqual(paused.after,paused.before,'pause/resume does not restart completed card gathering/lunge');assert.equal(paused.hold,'true');}
  await page.evaluate(async()=>{q.display.recoil({...q.impactPayload,duration:400});await new Promise(r=>setTimeout(r,45));q.display.setPaused(true);});const recoil=await page.evaluate(()=>q.inspect());bounded(recoil,`${width}x${height} recoil`);assert.ok(recoil.particles>0,'particles released after hold');
  const before=await page.evaluate(()=>q.before);for(const frame of [charge,lunge,impact,recoil])sameRects(before,frame.fixed,`${width}x${height} fixed HUD`);
  assert.match(impact.bodyFlash,/brightness\(1\.[1-9]/,'alpha-body flash at contact');if(recoil.scenery){for(const key of ['left','top','right','bottom'])assert.ok(Math.abs(recoil.scenery[key]-recoil.stage[key])<.1,'scenery shake shares bounded stage');assert.ok(recoil.sceneryClip.includes('combat-impact-clip'),'scenery shake shares HUD exclusion');}
  if(width===1440)await page.screenshot({path:out+'/04-recoil.png'});if(width===844&&height===310)await page.screenshot({path:out+'/mobile-recoil.png'});
  const maxScale=await page.evaluate(()=>{q.display.finish(q.displayResolution);return q.inspect();});assert.equal(maxScale.leaks,0);assert.equal(maxScale.monsterScale,charge.monsterScale,'base monster scale preserved');
  if(width===844){assert.equal(charge.handheld,'true','mobile uses actual coarse-pointer layout');assert.ok(recoil.particles<=(height<=340?12:24),'mobile-specific particle budget');}
  report.viewports.push({width,height,before,charge,lunge,impact,recoil,after:maxScale});await page.close();
 }
 await page.setViewportSize({width:1440,height:900});
 for(const kind of ['grammar','blocked','protected','phase','kill']){
  const profile=await fixture(page,{kind,power:1000});assert.equal(profile.kind,kind);await page.evaluate(()=>q.display.impact(q.impactPayload));const hold=await page.evaluate(()=>q.inspect());await page.evaluate(()=>q.display.recoil({...q.impactPayload,duration:400}));const recoil=await page.evaluate(()=>q.inspect());
  if(['grammar','blocked','protected'].includes(kind)){assert.notEqual(hold.pose,'hit');assert.equal(recoil.particles,0);assert.equal(recoil.defeated,'false');}
  if(kind==='phase')assert.equal(hold.defeated,'false');if(kind==='kill')assert.equal(hold.defeated,'true');
  report.profiles.push({kind,profile,hold,recoil});await page.evaluate(()=>q.display.finish(q.displayResolution));
 }
 }
 for(const options of viewportOnly?[{interrupt:'viewport'}]:[...[1,1.5,2].map(speed=>({speed,long:true})),{grammarZero:true},{effectsOff:true},{reducedMotion:true},{interrupt:'abort'},{interrupt:'hidden'},{interrupt:'viewport'}]){await page.setViewportSize({width:1440,height:900});try{await runActual(page,options);}catch(error){report.actualFailures.push({options,failure:error.stack});}}
 if(viewportOnly){report.viewportCleanup=[];for(const phase of ['IMPACT','RECOIL']){await page.setViewportSize({width:1440,height:900});await fixture(page);await page.evaluate(phase=>{q.display.impact(q.impactPayload);if(phase==='RECOIL')q.display.recoil({...q.impactPayload,duration:400});},phase);await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(100);const after=await page.evaluate(()=>q.inspect());assert.equal(after.reactionAnimations,0,'viewport removes stale body recoil');assert.notEqual(after.monsterHold,'true','viewport clears old collision hold');bounded(after,phase+' resize');await page.evaluate(()=>q.display.finish(q.displayResolution));assert.equal(await page.evaluate(()=>q.inspect().leaks),0);report.viewportCleanup.push({phase,after});}}
 if(baseline){const old=await browser.newPage({viewport:{width:1440,height:900}});await mount(old,baseline);await old.screenshot({path:out+'/baseline.png'});await old.close();}
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.actualFailures,[]);report.status='PASS';console.log(JSON.stringify({status:report.status,viewports:report.viewports.length,profiles:report.profiles.length,actualAttacks:report.attacks.length,out}));
}catch(error){report.status='FAIL';report.failure=error.stack;const page=browser.contexts().at(-1)?.pages().at(-1);if(page)await page.screenshot({path:out+'/failure.png'});throw error;}
finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
