// Separate worktrees, local Vite only. Run --diagnose A and --diagnose B apart
// from the alternating warmups/samples. No tracing, recording or clock shim in the gate.
import {chromium} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
import {mountAttackProbe} from './helpers/attack096.js';
import assert from 'node:assert/strict';
import {cpus,platform,release} from 'node:os';
import {createRequire} from 'node:module';
const arg=name=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:null;
const beta099=process.argv.includes('--099');
const beta098=beta099||process.argv.includes('--098');
const beta097=beta098||process.argv.includes('--097');
const diagnostic=arg('--diagnose'),single=arg('--single');
const path=process.env.SB_PERF_DIR??'.local-validation/beta096/performance';
const base=process.env.SB_PERF_BASE??'http://127.0.0.1:5216/';
const candidate=process.env.SB_BASE_URL??'http://127.0.0.1:5217/';
assert.notEqual(base,candidate);
for(const url of [base,candidate])assert.equal(new URL(url).hostname,'127.0.0.1');
const browser=await chromium.launch();
const cache=new Map(),references=new Map(),summary=[];
const save=async(group,name,data)=>{
 await mkdir(path+'/'+group,{recursive:true});
 await writeFile(path+'/'+group+'/'+name+'.json',JSON.stringify(data));
};
async function open(which,layer){
 const url=which==='A'?base:candidate;
 const key=url+layer;
 if(cache.has(key))return cache.get(key);
 // Isolate each layer, releasing the previous renderer's WebGL and audio
 // resources before loading the next diagnostic or reference page.
 if(diagnostic||process.argv.includes('--candidate')){
  for(const p of cache.values())await p.close();
  cache.clear();
 }
 const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1,serviceWorkers:'block'});
 page.on('pageerror',e=>console.error(e.message));
 if(['score','runes','sound'].includes(layer)){
  // Diagnostic-only ablation. Never used for regular A/B/C measurements.
  await page.route('**/src/engine/presentation.js',async route=>{
   const response=await route.fetch();
   let body=await response.text();
   body=body.replace(/const scoreEffects=createScoreEffects[^\n]*/, 'const scoreEffects={begin(){},score(){},clearEvidence(){},clear(){},pause(){}};');
   if(layer==='score')body=body.replace(/const runeEffects=createRuneEffects[^\n]*/, 'const runeEffects={begin(){},awaken(){},transfer(){},amplify(){},clear(){},pause(){}};');
   await route.fulfill({response,body});
  });
 }
 await page.goto(url+'?debug=1#lobby',{timeout:150000});
 await page.locator('#player-name').click({timeout:90000});
 await page.evaluate(mountCombatQA);
 await page.evaluate(mountAttackProbe);
 if(layer==='full'){
  const surface=await page.evaluate(()=>{
   const gl=document.createElement('canvas').getContext('webgl');
   const renderer=gl?.getExtension('WEBGL_debug_renderer_info');
   return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,ua:navigator.userAgent,
    gpu:renderer?gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL):'unavailable'};
  });
  await save(which,'environment',{...surface,chromium:browser.version(),node:process.version,
   os:[platform(),release()],cpu:cpus()[0].model,playwright:createRequire(import.meta.url)('playwright/package.json').version});
 }
 cache.set(key,page);
 return page;
}
async function trace(page,group,name){
 const session=await page.context().newCDPSession(page);
 const events=[];
 session.on('Tracing.dataCollected',({value})=>events.push(...value));
 await session.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,cc'});
 return async()=>{
  const done=new Promise(resolve=>session.once('Tracing.tracingComplete',resolve));
  await session.send('Tracing.end');
  await done;
  await session.detach();
  await save(group,name+'.trace',{traceEvents:events});
  const summary={};
  for(const {name,dur} of events){
   if(!dur||!['Layout','UpdateLayoutTree','PrePaint','Paint','CompositeLayers','Layerize','RasterTask','Commit','DrawFrame'].includes(name))continue;
   const row=summary[name]??={calls:0,ms:0};
   row.calls++;row.ms+=dur/1000;
  }
  return summary;
 };
}
async function attack(which,scene,round,layer='full',difficulty=1){
 const long=scene==='long',key=scene+difficulty;
 if(which==='B'&&!references.has(key))await attack('A',scene,'reference','full',difficulty);
 // Re-clone the same immutable reference input and receipt on both sides, even
 // in rounds that put B before A. C always generates a new run.
 const source=which==='C'?null:references.get(key);
 const page=await open(which,layer);
 await page.bringToFront();
 await page.evaluate(opts=>q.prepare(opts),{scene,source,layer,difficulty,restorePolicy:beta097?'boss.096.v1':'boss.095.v1',restore:which==='B'});
 const group=which+'/'+scene,name=String(round);
 const finish=diagnostic&&layer==='trace'?await trace(page,group,name):null;
 await page.locator('#attack-submit').click({timeout:15000});
 const row=await page.evaluate(()=>q.pending);
 assert(row,'Attack command did not run');
 if(finish)row.render=await finish();
 if(which==='A'&&!source)references.set(key,await page.evaluate(()=>q.reference));
 await page.evaluate(()=>{q.view.cleanup();q.root.replaceChildren();});
 const frames=row.frames.slice(1).map((t,i)=>t-row.frames[i]).sort((a,b)=>a-b);
 row.frameGaps=[.5,.95,1].map(p=>frames[Math.ceil(frames.length*p)-1]);
 console.log(which,scene,round,{ms:row.elapsed,frames:row.frameGaps,missed:row.events.filter(e=>e.duration&&!e.visible).length,
  policy:row.policy,power:row.power,loss:row.loss,errors:row.errors,render:row.render});
 await save(group,name,row);
 if(name.startsWith('run'))summary.push({which,scene,name,elapsed:row.elapsed});
 try{validate(row,which,long,difficulty);}
 catch(error){
  if(which!=='A'||row.reason!=='timeout')throw error;
  console.error('REFERENCE FAILED',scene,name,row.reason,row.events.length,'scores',row.sounds.length,'sounds');
 }
 return row;
}
function validate(row,which,long,difficulty){
 const standard=beta097||which==='C';
 const hp=long?(standard?75:77):difficulty===2?(standard?750:800):(standard?620:650);
 // C starts a new expedition. 099 uses ×3.6 SVOO and ×3.1 four-clause
 // Lapis. B keeps A's prior 098 levels and every committed score event.
 const power=long?(beta099&&which==='C'?177735:102130):798;
 // The unmodified reference may hit its own watchdog. Preserve that failure
 // in the full series without dropping, repeating or counting it as FINISHED.
 assert.equal(row.status,'FINISHED');
 if(difficulty===1)assert.equal(row.plan,long?9312:5048);
 if(which==='C')assert.equal(row.deck,'traveler');
 assert.equal(row.policy,standard?'boss.096.v1':'boss.095.v1');
 if(beta099){
  assert.equal(row.grading,'grading.098.v1');
  assert.equal(row.submission,'grading.098.v1');
  if(long&&which==='C')assert.deepEqual([28,52,53,54].map(i=>row.events[i].after),[17629,17917,57334,177735]);
 }else if(beta098){
  assert.equal(row.grading,which==='C'?'grading.098.v1':'grading.097.v1');
  assert.equal(row.submission,which==='A'?'grading.097.v1':'grading.098.v1');
 }else if(beta097){
  assert.equal(row.grading,which==='C'?'grading.097.v1':'grading.095.v1');
  assert.equal(row.submission,which==='A'?'grading.095.v1':'grading.097.v1');
 }
 assert.deepEqual([row.hpBefore,row.hpAfter,row.power,row.loss,row.overkill],[hp,Math.max(0,hp-power),power,Math.min(hp,power),Math.max(0,power-hp)]);
 assert.equal(row.impactHp,row.hpAfter+' / '+hp);
 assert.deepEqual(row.errors,[]);
 assert(row.stable&&row.once&&!row.hidden&&row.hitCount===1);
 assert.deepEqual(row.residual,[0,0,0,0,0,0]);
 assert.equal(row.audio,'running');
 assert.equal(row.verdict,'VALID');
 assert.equal(row.restore,which==='B');
 assert.deepEqual(row.polish,Array(long?24:5).fill(long?3:0));
 assert.deepEqual(row.gear,(long?['svoo','polished','longSentence','clauseLink']:['svoo','longSentence']).map(id=>['rune.'+id,long?3:1]));
 assert.equal(row.events.length,long?56:12);
 assert.equal(row.events.filter(e=>e.copy).length,long?27:2);
 if(!long)assert.deepEqual(row.events.map(e=>e.after),[15,30,45,55,65,95,209,355,639,798,798,798]);
 if(which!=='A'&&!diagnostic){
  const seen=row.events.filter(e=>e.duration);
  assert(seen.every((e,i)=>e.visible!=null&&(!i||e.visible>seen[i-1].visible)),'A score did not receive a visible frame');
  assert.deepEqual(row.flights.map(f=>f.id),row.events.filter(e=>e.copy).map(e=>e.id));
  assert(row.flights.every(f=>f.painted));
  if(!long)assert.deepEqual(row.events.slice(7,10).map(e=>e.delta),['+146','+284','+159']);
 }
 if(!['score','runes'].includes(row.layer)){
  assert.deepEqual(row.sounds.map(e=>e.key),[...row.events.filter(e=>e.kind!=='NEUTRAL').map(e=>e.id),'impact']);
  assert(row.sounds.every(e=>e.voices>0));
 }
}
try{
 const scenes=arg('--scene')?[arg('--scene')]:['long','harbor'];
 if(process.argv.includes('--control')){
  for(const which of ['A','B','C'])await attack(which,'harbor','survivor','full',2);
 }else if(diagnostic){
  for(const layer of ['trace','score','runes','sound'])for(const scene of scenes)await attack(diagnostic,scene,layer,layer);
 }else if(single){
  for(const scene of scenes)await attack(single,scene,'single');
 }else{
  const focused=process.argv.includes('--candidate');
  const orders=focused?['BC','CB','BC','CB','BC','CB']:['ABC','BCA','CAB','CBA','ACB','BAC'];
  if(focused)for(const scene of scenes)await attack('A',scene,'reference');
  const resume=process.argv.includes('--continue');
  const finished={long:0,harbor:0};
  if(resume)for(let i=0;i<2;i++)for(const scene of scenes)
   for(const id of orders[i])await attack(id,scene,'resumeWarmup'+(i+1));
  for(let i=0;i<9;i++)for(const scene of scenes){
   for(const id of orders[i%6]){
    const stage=i<2?'warmup'+(i+1):'run'+(i-1);
    let row;
    if(resume){
     try{row=JSON.parse(await readFile(path+'/'+id+'/'+scene+'/'+stage+'.json','utf8'));}
     catch(e){if(e.code!=='ENOENT')throw e;}
     if(row&&id!=='A'){
      validate(row,id,scene==='long',1);
      if(i>=2)summary.push({which:id,scene,name:stage,elapsed:row.elapsed});
     }
    }
    row??=await attack(id,scene,stage);
    if(i>=2&&id==='A'&&row.status==='FINISHED')finished[scene]++;
   }
  }
  if(!focused)for(const scene of scenes){
   // Never discard a slow, failed or missing sample. If the historical
   // build times out, add matched observations for all three routes.
   for(let i=0;finished[scene]<7&&i<7;i++)for(const id of orders[(i+9)%6]){
    const r=await attack(id,scene,'extra'+(i+1));
    if(id==='A'&&r.status==='FINISHED')finished[scene]++;
   }
   assert.equal(finished[scene],7);
  }
  for(const which of ['B','C'])for(const scene of scenes){
   const values=summary.filter(r=>r.which===which&&r.scene===scene).map(r=>r.elapsed).sort((a,b)=>a-b);
   assert.equal(values.length,7);
   assert(scene==='long'?values[3]<=10000:values[3]>=4800&&values[3]<=5400);
  }
 }
}finally{await browser.close();}
