/** Local QA. Assigned harbor board + actual controller receipt. Only explicit
 * rendering probes below vary the numbers, never the controller state. */
import {chromium,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const baseline=process.argv.includes('--baseline'),engine=process.argv.includes('--webkit')?webkit:chromium;
const framesOnly=process.argv.includes('--frames');
if(baseline&&!process.env.SB_BASE_URL&&!process.env.SB_096_ROOT)throw Error('Specify the #85 checkout in SB_096_ROOT or its server in SB_BASE_URL');
const out=process.env.SB_FX_OUT??'.local-validation/beta097/fx/'+(framesOnly?'frames-':baseline?'base-':'next-')+engine.name();
await mkdir(out,{recursive:true});
process.env.VITE_HALL_FIRESTORE_ENABLED='false';
const server=process.env.SB_BASE_URL?null:await createServer({
 root:baseline?process.env.SB_096_ROOT:'.',base:'/',server:{host:'127.0.0.1',port:5244,hmr:false},
});
await server?.listen();
const base=process.env.SB_BASE_URL??server.resolvedUrls.local[0];
const browser=await engine.launch(),errors=[],summary=[];

async function setup(){
 const {harbor}=await import('/tests/helpers/harbor095.js');
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 const {createScoreOverlay}=await import('/src/ui/scoreOverlay.js');
 const {createRuneEffects}=await import('/src/ui/runeFX.js');
 const {createScoreEffects}=await import('/src/ui/scoreEffects.js');
 const {runeFxProfile}=await import('/src/ui/runeFxProfiles.js');
 const {impactProfile}=await import('/src/engine/impactProfile.js');
 const {createCombatImpact}=await import('/src/ui/combatImpact.js');
 const {monsterViewFor}=await import('/src/ui/monsterArt.js');
 const raf=()=>new Promise(r=>requestAnimationFrame(r));
 const check=(condition,label)=>{if(!condition)throw Error(label);};
 q.c=harbor({...q.f,RunController,newProfile,current:true});
 const state=q.c.getState();
 q.r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
 q.show(true,state);q.view.beginPresentation();
 await q.view.imagesReady;
 await Promise.all([...q.view.element.querySelectorAll('.monster-image')].map(img=>img.decode()));
 await document.fonts.ready;await raf();await raf();
 const root=q.view.element,enemy=root.querySelector('[data-presentation=enemy]'),view=monsterViewFor(enemy);
 view.begin({},q.r);
 q.measure=()=>{
  const {x,y}=view.impactPoint(),panel=root.querySelector('.enemy-info').getBoundingClientRect();
  const body=view.visibleRect();
  check(x>body.left&&x<body.left+body.width&&y>body.top&&y<body.top+body.height,'impact inside body');
  check(x<panel.left||x>panel.right||y<panel.top||y>panel.bottom,'unobstructed hit');
  return {x,y,panelLeft:panel.left,bodyRight:body.left+body.width,avatarPointer:getComputedStyle(enemy).pointerEvents};
 };
 const overlay=createScoreOverlay(root),fx=createRuneEffects(root,{score:()=>overlay.number});
 const effects=createScoreEffects(root,()=>({score:overlay.number,label:overlay.label}));
 q.clear=()=>{fx.clear();effects.clear();overlay.clear();q.impact?.cleanup();};
 q.draw=({sourceId,before=209,after=229,operation='ADD',eventId=sourceId,operand={},amount='+'+(after-before)},settings={},historic=false)=>{
  q.clear();
  const options={replaySessionId:eventId,speed:1,...settings};
  const p=runeFxProfile(sourceId),event={eventId,before,after,operation,sourceType:'RUNE',sourceId,operand};
  const cue={...options,cueKind:operation,displayEventKey:'id:'+eventId,actualDurationMs:300/options.speed,pulsePeak:1.1};
  overlay.begin(eventId,options);fx.begin(options);effects.begin(options);
  overlay.text('score',before);
  overlay.score(event,cue,p.name+' '+amount);fx.amplify(event,cue);effects.score(event,1,cue);
  overlay.pause(true);fx.pause(true);
  const number=overlay.number,wave=document.querySelector('.rune-fx-wave');
  check(+number.textContent===after&&overlay.label.textContent.includes(p.name)&&overlay.label.textContent.includes(amount),sourceId+' result');
  if(options.reducedMotion||options.effectsOff){
   check(!wave&&!number.getAnimations().length,'quiet score');
   return;
  }
  check(wave?.dataset.after===String(after)&&wave.dataset.before===String(before),'arrival deltas '+sourceId);
  const beat=wave.getAnimations()[0],pulse=number.getAnimations();
  check(beat.effect.getTiming().duration===300/options.speed&&pulse.length===1,'single clock');
  beat.currentTime=65/options.speed;
  pulse[0].currentTime=pulse[0].effect.getTiming().duration*.38;
  const b=number.getBoundingClientRect(),style=getComputedStyle(wave);
  if(!historic){
   const light=wave.querySelector('path'),path=light.getAttribute('d'),paint=getComputedStyle(light);
   check(wave.dataset.eventId===eventId&&wave.dataset.displayEventKey===cue.displayEventKey,'event identity');
   check(style.borderStyle==='none'&&style.boxShadow==='none'&&paint.fill==='none'&&!/[zZ]/.test(path),'open path');
   check(style.opacity>.5&&paint.stroke===getComputedStyle(overlay.label).color&&parseFloat(paint.strokeWidth)>0,'rune ink');
   check(getComputedStyle(number).webkitTextStrokeColor===paint.stroke,'lit digits '+getComputedStyle(number).webkitTextStrokeColor+' '+paint.stroke);
   const pieces=path.split('M').length-1;
   check(operation==='ADD'?pieces>=3&&pieces<=6:pieces===2,'distinct operators');
   const matrix=light.getScreenCTM();
   for(let j=0;j<=20;j++){
    const pt=light.getPointAtLength(light.getTotalLength()*j/20).matrixTransform(matrix);
    check(pt.x>=0&&pt.x<=innerWidth&&pt.y>=0&&pt.y<=innerHeight,'visible glyph '+sourceId+' '+pt.x+' / '+pt.y);
    if(operation==='MULTIPLY')check(pt.x<b.left||pt.x>b.right,'no crossing digits');
   }
  }
  return {x:Math.max(0,b.left+b.width/2-150),y:Math.max(0,b.top-25),width:300,height:Math.ceil(b.height+98)};
 };
 q.runes=()=>{
  let active=0,quiet=0;
  for(const [speed,lowBudget,reducedMotion,effectsOff] of [[1],[2],[2,true],[1,false,true],[2,false,false,true]]){
   for(const [name,add] of [['perfectSentence',20],['polished',5],['adverbs',5],['past',30],['progressive',30],['svoo'],['longSentence']]){
    const num=name==='svoo'?17:18;
    const event={eventId:'e'+(active+quiet),sourceId:'rune.'+name,...(add?{after:209+add}:
     {operation:'MULTIPLY',after:Math.floor(209*num/10),amount:'×'+num/10,operand:{num,den:10}})};
    if(q.draw(event,{speed,lowBudget,reducedMotion,effectsOff}))active++;else quiet++;
   }
  }
  q.clear();return {active,quiet};
 };
 q.reaction=(damage,speed=1,opts={})=>{
  q.clear();
  const receipt={finalPower:opts.power??damage,actualHpLoss:damage,visualBasis:{enemyMaxHp:12000},killed:opts.killed,
    overkill:opts.power?opts.power-damage:0,preventedDamage:damage?0:opts.power};
  const mobile=document.documentElement.dataset.handheld==='true';
  const profile=impactProfile(receipt,{mobile,...opts});
  q.impact=createCombatImpact(root,profile,opts);
  q.impact.impact({dedicated:opts.dedicated});
  check(!opts.dedicated||!document.querySelector('.combat-impact-core'),'dedicated contact');
  check(damage||!!root.querySelector('.combat-impact-shield'),'cold shield');
  const duration=Math.round(profile.settle/speed);
  q.impact.recoil(duration);
  const waves=[...root.querySelectorAll('.combat-impact-wave')],streaks=root.querySelectorAll('.combat-impact-streak');
  const particles=root.querySelectorAll('.combat-impact-particle').length;
  const timings=waves.map(w=>w.getAnimations()[0].effect.getTiming());
  check(timings.every(t=>t.duration+t.delay<=duration+.01),'recoil owns all waves');
  return {particles,streaks:streaks.length,delays:timings.map(t=>t.delay),shake:profile.shake};
 };
 q.frames=async speed=>{
  await raf();
  const info=q.reaction(5400,speed);
  const [main,echo]=root.querySelectorAll('.combat-impact-wave');
  const start=main.getAnimations()[0].startTime;
  let first=null,lastDark=0;
  check(+getComputedStyle(main).opacity>0&&+getComputedStyle(echo).opacity===0,'first wave alone');
  do{
   const t=await raf()-start;
   if(+getComputedStyle(echo).opacity>0){first=t;break;}
   lastDark=t;
  }while(lastDark<500);
  q.clear();
  check(first!==null&&lastDark<=info.delays[1]+.1&&first>=info.delays[1]-.1,'aftershock sampled '+JSON.stringify({speed,first,lastDark}));
  return {speed,delay:info.delays[1],lastDark,first};
 };
 q.integrated=async()=>{
  const calls=[],stages=[];
  Object.defineProperty(navigator,'vibrate',{configurable:true,value:ms=>{calls.push(ms);return true;}});
  const {openSettings}=await import('/src/ui/overlays.js');
  const probe=()=>{
   const v=openSettings({muted:true},()=>{throw Error('vibration wrote audio settings');});
   const button=v.dialog.querySelector('[aria-label="타격 진동"]');
   const prior=button.checked;
   if(!prior)button.click();
   v.close();return prior;
  };
  check(!probe()&&probe(),'opt-in local setting');
  const run=async opts=>{
   const v=q.p.createDOMPresentation(root,{audio:{playImpact:()=>stages.push(root.dataset.corePhase)}});
   const r=await q.p.playAttack(q.r,v,{speed:2,wait:async()=>{},...opts});
   check(r.reason===null||r.reason==='aborted','presentation '+r.reason);
  };
  await run({});
  await run({liveAttack:true,signal:AbortSignal.abort()});
  check(!calls.length,'replay and silent abort');
  await run({liveAttack:true});
  await run({liveAttack:true});
  check(calls.filter(Boolean).join()===String(impactProfile(q.r).vibrationMs),'single vibration '+calls);
  check(stages.length===3&&stages.every(s=>s==='IMPACT'),'single impact voice '+stages);
  check(!document.querySelector('.rune-fx-node,.combo-particle,.score-overlay,.combat-impact-stage,.combat-impact-scenery-layer,.attack-overlay'),'cleanup');
  return {damage:q.r.actualHpLoss,calls,stages};
 };
}

try{
 const sizes=framesOnly?[[1366,768]]:baseline?[[1366,768],[390,844]]:[[1366,768],[390,844],[320,568],[844,390],[360,800]];
 for(const [width,height] of sizes){
  if(process.env.SB_FX_WIDTHS&&!process.env.SB_FX_WIDTHS.split(',').includes(String(width)))continue;
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,serviceWorkers:'block'});
  await page.routeWebSocket('**/*',()=>{}); // Keep Vite hot reloads out of a measured scene.
  page.setDefaultTimeout(90000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();
  await page.evaluate(mountCombatQA);await page.evaluate(setup);
  const row={width,height,anchor:await page.evaluate(()=>q.measure())};
  if(framesOnly){
   row.frames=[];
   for(const speed of [1,1.5,2])row.frames.push(await page.evaluate(speed=>q.frames(speed),speed));
   summary.push(row);console.log(engine.name(),row.frames);await page.close();continue;
  }
  if(width===1366||width===390||width===360){
   for(const event of [{sourceId:'rune.perfectSentence'},{sourceId:'rune.svoo',after:355,operation:'MULTIPLY',operand:{num:17,den:10},amount:'×1.7'}]){
    const clip=await page.evaluate(([e,historic])=>q.draw(e,{},historic),[event,baseline]);
    await page.screenshot({path:out+'/'+width+'-'+event.sourceId+'.png',clip});
   }
   await page.evaluate(()=>q.clear());
   await page.evaluate(()=>{q.reaction(5400);for(const a of document.querySelector('.combat-impact-stage').getAnimations({subtree:true})){a.pause();a.currentTime=112;}});
   await page.locator('.enemy-area').screenshot({path:out+'/'+width+'-echo.png'});
   await page.evaluate(()=>q.clear());
  }
  if(!baseline){
   row.runes=await page.evaluate(()=>q.runes());assert.deepEqual(row.runes,{active:21,quiet:14});
   const checks=await page.evaluate(()=>{
    const rows=[0,1,99,100,300,600,1000,2000,5000,12000].map(d=>[d,q.reaction(d,1,d===0?{power:12000}:{})]);
    const extra=[
     q.reaction(1,1,{power:12000,killed:true}),q.reaction(5400,1,{lowBudget:true,killed:true}),
     q.reaction(5400,1,{reducedMotion:true}),q.reaction(5400,1,{effectsOff:true}),
     q.reaction(5400,2,{dedicated:true})
    ];
    q.clear();return {rows,extra};
   });
   for(const [d,r] of checks.rows){
    assert.ok(r.particles<=(width<1000?24:48));assert.equal(r.streaks>0,d>=2000);
    assert.deepEqual(r.delays,d>=5000?[0,72]:d>=300?[0]:[]);
   }
   assert.deepEqual(checks.extra[0].delays,[]);assert.equal(checks.extra[1].particles,12);
   assert.ok(checks.extra.slice(2,4).every(x=>x.particles===0&&!x.delays.length));
   assert.deepEqual(checks.extra[4].delays,[0,36]);
   row.checks=checks;
   row.impact=await page.evaluate(()=>q.integrated());
  }
  summary.push(row);
  console.log(engine.name(),width,row.anchor,row.runes,row.impact);
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(out+'/results.json',JSON.stringify({summary,errors},null,2));
 await browser.close();await server?.close();
}
