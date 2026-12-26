import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5215/';
const dir=process.env.BETA095_DIR??'.local-validation/beta095/device';
await mkdir(dir,{recursive:true});
const sizes=[[1366,768],[1920,1080],[1024,768],[768,1024],[360,740],[390,844],[844,390],[667,375]];
const summary=[];
for(const engine of process.argv.includes('--webkit')?[webkit]:process.argv.includes('--quick')||process.argv.includes('--chromium')?[chromium]:[chromium,webkit]){
 const browser=await engine.launch();
 try{
 for(const [i,[width,height]] of sizes.entries()){
  if(process.argv.includes('--quick')&&![0,5].includes(i))continue;
  if(process.env.BETA095_WIDTHS&&!process.env.BETA095_WIDTHS.split(',').includes(String(width)))continue;
  const difficulty=1+i%2, tag=engine.name()+'-'+width;
  const video=process.argv.includes('--video')&&engine===chromium;
  const p=await browser.newPage({recordVideo:video?{dir,size:{width,height}}:undefined,hasTouch:i>=2,isMobile:i>=4,viewport:{width,height},serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.routeWebSocket('**/*',()=>{});
  await p.goto(base);
  const start=p.locator('#start-run');
  await start.waitFor({timeout:60000});
  const press=loc=>i<2?loc.click():loc.tap();
  const shot=name=>p.screenshot({path:dir+'/'+tag+'-'+name+'.png'});
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.locator('#difficulty').inputValue(),'1');
  assert(await p.locator('#difficulty option[value="2"]').evaluate(option=>option.disabled));
  if(i===0||i===5)await shot('lobby');
  const lock=await p.locator('#difficulty').boundingBox();
  assert(lock.x>=0&&lock.x+lock.width<=width,tag+' difficulty select');
  await press(p.locator('#player-name'));
  await p.evaluate(mountCombatQA);
  await p.evaluate(async difficulty=>{
   const {harbor}=await import('/tests/helpers/harbor095.js');
   const {RunController}=await import('/src/game/runController.js');
   const {newProfile}=await import('/src/services/localStore.js');
   q.c=harbor({...q.f,RunController,newProfile,difficulty});
   q.show();
   const a=q.audio;
   await a.unlock();
   a.configure({volume:.60,bgmVolume:.8,muted:false});
   const measure=bus=>{
    if(!bus)return ()=>null;
    const probe=a.context.createAnalyser();
    probe.fftSize=4096;bus.connect(probe);
    const f=new Float32Array(probe.fftSize);
    return ()=>{probe.getFloatTimeDomainData(f);let peak=0;for(const x of f)peak=Math.max(peak,Math.abs(x));return peak;};
   };
   const sfx=measure(a.master),mix=measure(a.limiter),bg=measure(a.bgmBus);
   q.data={frames:[],steps:[],maxFx:0,voicePeak:0,sfx:0,mix:0,bg:0,errors:[]};
   q.command=async cmd=>{
    if(cmd.type!=='SUBMIT')return q.f.checked(q.c,cmd);
    const t=performance.now(),d=q.data;
    const s=q.c.getState(),r=q.f.checked(q.c,cmd).resolution;
    d.input=performance.now()-t;d.power=r.finalPower;d.actual=r.actualHpLoss;d.overkill=r.overkill;
    q.show(true,s);q.view.beginPresentation();
    const v=q.p.createDOMPresentation(q.view.element,{audio:a});
    const get=sel=>document.querySelector(sel);
    const box=n=>{if(!n)return;const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height].map(Math.round);};
    v.onError=e=>d.errors.push(String(e));
    for(const name of ['flyRune','onScore','impact','lunge','charge','recoil']){
     const fn=v[name];v[name]=(...args)=>{
      const st=performance.now(),e=args[0];fn(...args);
      const ring=get('.rune-fx-wave'),delta=get('.score-overlay-delta');
      d.steps.push({name,at:Math.round(st-t),id:e.sourceId,after:e.after,
       delta:delta?.textContent,color:ring?.style.getPropertyValue('--rune-fx-color'),
       duck:a.impactDuck?.ratio,gain:a.bgmBus?.gain.value,number:box(get('.score-overlay-number')),
       label:box(get('.score-overlay-label')),increase:box(delta)});
      q.step=name==='onScore'?e.sourceId:name;
     };
    }
    let last;
    const poll=()=>{
     const now=performance.now();
     if(last)d.frames.push(Math.round(now-last));last=now;
     d.maxFx=Math.max(d.maxFx,document.querySelectorAll('.combo-particle,.rune-fx-node').length);
     d.sfx=Math.max(d.sfx,sfx());d.mix=Math.max(d.mix,mix());d.bg=Math.max(d.bg,bg());
     d.voicePeak=Math.max(d.voicePeak,a.voices.size);
     if(!q.done)requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
    const result=await q.p.playAttack(r,v,{speed:1});
    d.duration=Math.round(performance.now()-t);d.status=result.status;
    q.f.checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
    d.hp=q.c.getState().combat.enemyState.hp;
    d.duplicate=q.c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok;
    await new Promise(r=>setTimeout(r,380));
    d.bgm=a.bgmStatus;d.restored=a.bgmBus?.gain.value;d.voices=a.voices.size;
    d.residue=document.querySelectorAll('.rune-flight,.rune-fx-node,.score-overlay,.combo-particle').length;
    q.done=true;
   };
  },difficulty);
  await press(p.locator('.enemy-area'));
  const audioAvailable=await p.evaluate(()=>!!(window.AudioContext||window.webkitAudioContext));
  if(audioAvailable)await p.waitForFunction(()=>['PLAYING','ERROR'].includes(q.audio.bgmStatus),null,{timeout:18000}).catch(async()=>console.log(await p.evaluate(()=>q.audio.bgmSnapshot())));
  if(i===0||i===5)await shot('ready');
  await press(p.locator('#attack-submit'));
  if(process.argv.includes('--shots')&&(i===0||i===5)&&engine===chromium){
   for(const [index,key] of ['FRAME.SVOO','rune.svoo','rune.longSentence','stage.02','charge','lunge','impact','recoil'].entries()){
    const step=await p.waitForFunction(k=>q.step===k||q.done,key,{timeout:index===0?5000:650}).catch(()=>null);
    if(step&&!await p.evaluate(()=>q.done))await shot(index+'-'+key);
   }
  }
  if(process.argv.includes('--rotate')){
   await p.waitForFunction(()=>q.data.steps.some(s=>s.after===95));
   await p.setViewportSize({width:height,height:width});
   await p.evaluate(()=>window.dispatchEvent(new Event('atlas:viewport')));
  }
  await p.waitForFunction(()=>q.done,null,{timeout:25000});
  const d=await p.evaluate(()=>q.data);
  d.errors.push(...errors);
  summary.push({tag,width,height,difficulty,audioAvailable,...d});
  await writeFile(dir+'/measures.json',JSON.stringify(summary,null,2));
  console.log(tag,d.status,d.duration,d.power,d.actual,d.hp,d.sfx,d.mix,d.bgm,d.voices,d.residue,d.errors);
  assert.deepEqual(d.errors,[]);
  assert.deepEqual([d.status,d.power,d.actual,d.overkill,d.hp,d.duplicate,d.residue,d.voices],
    ['FINISHED',798,difficulty===1?650:798,difficulty===1?148:0,difficulty===1?0:2,false,0,0]);
  assert.deepEqual(d.steps.filter(x=>x.name==='onScore').map(x=>x.after),[15,30,45,55,65,95,209,355,639,798,798,798]);

  assert.deepEqual(d.steps.filter(x=>x.name==='onScore'&&x.id.startsWith('rune.')).map(x=>[x.color,x.delta]),
   [['#FFB21E','+146'],['#51DBFF','+284']]);
  assert.equal(d.steps.filter(x=>x.name==='impact').length,1);
  if(audioAvailable){
   assert.ok(d.sfx>0&&d.mix>0&&d.bg>0&&Math.abs(d.restored-.64)<.001);
   assert.ok(d.steps.find(x=>x.name==='impact').duck<=.57);
   assert.ok(d.steps.filter(x=>x.name==='onScore'&&x.id.startsWith('rune.')).every(x=>Math.abs(x.duck-.708)<.001));
  }else{
   assert.equal(engine,webkit);
   assert.deepEqual([d.sfx,d.mix,d.bg,d.voicePeak],[0,0,0,0]);
   console.log('Audio NOT RUN: no Web Audio API. Silent fallback completed.');
  }
  await p.close();
  if(video){await p.video().saveAs(dir+'/'+tag+'.webm');await p.video().delete();}
 }
 }finally{await browser.close();}
}
