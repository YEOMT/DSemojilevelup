// Local, offline verification only. Supply archived #83 src/shared/tests in .local-validation/beta092/base83.
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const dir='.local-validation/beta095/compare';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5215/';
const ref=process.argv[2],browser=await chromium.launch();
await mkdir(dir,{recursive:true});
const results=[];
// Sample the same Web Audio output bus at a fixed 100% slider setting. This
// is an electrical measurement, not a speaker, headphone or device check.
async function setup(p){
 await p.addInitScript(()=>{
  window.peaks=[];
  window.observeBus=node=>{
   const c=node.context,probe=c.createScriptProcessor(1024,1,1);
   probe.onaudioprocess=e=>{
    let max=0,rms=0;
    for(const s of e.inputBuffer.getChannelData(0)){max=Math.max(max,Math.abs(s));rms+=s*s;}
    peaks.push([Math.round(c.currentTime*1000),max,Math.sqrt(rms/1024)]);
   };
   node.connect(probe);probe.connect(c.destination); // second branch outputs silence
  };
 });
}
try{
 if(ref){
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  await setup(p);
  await p.goto(pathToFileURL(ref).href);
  await p.locator('#sample').selectOption('4');
  await p.locator('#difficulty [data-v="1"]').click();
  await p.locator('#mode [data-v="1"]').click();
  await p.locator('#volume').fill('100');
  await p.locator('#play').click();
  await p.evaluate('observeBus(bus)');
  await p.waitForTimeout(6000);
  results.push({version:'B',samples:await p.evaluate(()=>peaks)});
  await p.close();
 }
 for(const prefix of ['/.local-validation/beta092/base83','']){
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  await p.routeWebSocket('**/*',()=>{});
  await setup(p);
  await p.goto(base);
  await p.locator('#player-name').click({timeout:60000});
  const result=await p.evaluate(async prefix=>{
   const {harbor}=await import('/tests/helpers/harbor095.js');
   const {RunController}=await import(prefix+'/src/game/runController.js');
   const {newProfile}=await import(prefix+'/src/services/localStore.js');
   const {renderCombat}=await import(prefix+'/src/ui/combat.js');
   const {audio}=await import(prefix+'/src/services/audio.js');
   const {createDOMPresentation,playAttack,buildPresentationTimeline}=await import(prefix+'/src/engine/presentation.js');
   const f=await import(prefix+'/tests/helpers/waterways-state.js');
   await audio.unlock();audio.configure({volume:1,bgmVolume:0,muted:false});
   observeBus(audio.limiter??audio.master);
   // The archived #83 runner owns its own policy. Only this worktree's
   // controller needs the legacy 095 fixture for the historical comparison.
   const c=harbor({RunController,newProfile,...f,current:Boolean(prefix)});
   const s=c.getState(),v=renderCombat(document.querySelector('#app'),s,{locked:true});
   await document.fonts.ready;await new Promise(r=>setTimeout(r,700));
   const t=performance.now(),resolution=f.checked(c,{type:'SUBMIT'}).resolution;
   const input=performance.now()-t,frames=[],events=[];
   v.beginPresentation();
   const view=createDOMPresentation(v.element,{audio});
   for(const key of ['onScore','impact','charge','lunge']){
    const original=view[key];
    view[key]=(...args)=>{
     events.push([key,args[0].sourceId??'',Math.round(audio.context.currentTime*1000),args[0].after]);
     original(...args);
    };
   }
   let peakFx=0,prev,done=false;
   function poll(){
    if(done)return;
    const now=performance.now();if(prev)frames.push(now-prev);prev=now;
    peakFx=Math.max(peakFx,document.querySelectorAll('.combo-particle,.rune-fx-node,.hit-particle').length);
    requestAnimationFrame(poll);
   }
   const plan=buildPresentationTimeline(resolution).reduce((ms,s)=>ms+s.duration,0);
   const start=performance.now();
   peaks.length=0;poll();
   const {status}=await playAttack(resolution,view,{speed:1});
   done=true;
   const elapsed=performance.now()-start;
   f.checked(c,{type:'FINISH_PRESENTATION',attackId:resolution.attackId});
   await new Promise(r=>setTimeout(r,250));
   return {version:prefix?'094':'095',input,plan,elapsed,status,peakFx,frames,events,samples:peaks,power:resolution.finalPower};
  },prefix);
  assert.equal(result.power,798);
  assert.equal(result.status,'FINISHED');
  results.push(result);await p.close();
 }
 for(const r of results){
  const {samples,frames=[],events,...meta}=r;
  const peak=Math.max(...samples.map(v=>v[1]));
  assert(peak>0&&peak<=1);
  console.log({...meta,peak,p95:[...frames].sort((a,b)=>a-b)[Math.floor(frames.length*.95)]});
 }
 await writeFile(dir+'/audio.json',JSON.stringify(results));
}finally{await browser.close();}
