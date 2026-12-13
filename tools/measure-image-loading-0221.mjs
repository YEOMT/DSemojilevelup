/** Comparative Chromium trace. Usage and reference checkout in IMAGE_PRELOAD_0.22.1_REPORT.md. */
import {createServer} from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {assignedTransitions} from '../tests/helpers/image-transitions0221.js';

const dir=process.env.SB_TRACE_DIR||'.local-validation/v0221',base=process.env.SB_BASE_SOURCE||dir+'/base';
const file=dir+'/pairs.ndjson',servers=[],browser=await chromium.launch();
const rounds=Number(process.env.SB_PAIRS||5),args=process.argv.slice(2);
fs.mkdirSync(dir,{recursive:true});
const done=new Set((fs.existsSync(file)?fs.readFileSync(file,'utf8'):'').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s).id));
const sizes=[[1280,720],[1366,768],[390,690],[320,480],[844,310],[390,690,true]];
const all=sizes.filter(v=>!args.length||args.includes(v[2]?'slow':String(v[0])));
try{
 for(const [i,root] of [base,'.'].entries()){
  const app=await createServer({configFile:false,root:path.resolve(root),cacheDir:path.resolve(dir,'vite'+i),
   publicDir:path.resolve('public'),server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,port:5745+i,strictPort:true,host:'127.0.0.1'},
   plugins:[{name:'slow-png-only',configureServer(server){
    server.middlewares.use((req,res,next)=>{
     if(req.headers['x-slow-png']&&req.url.endsWith('.png'))setTimeout(next,420);
     else next();
    });
   }}]});
  await app.listen();servers.push(app);
  const warm=await browser.newPage();
  await warm.goto('http://127.0.0.1:'+(5745+i),{timeout:120000});
  await warm.locator('#start-run').waitFor({timeout:90000});await warm.close();
 }
 async function series([width,height,slow=false]){
 const touch=width<=844,screen=slow?'slow':String(width);
 for(let i=0;i<rounds;i++)for(const build of i%2?[1,0]:[0,1]){
  const id=[screen,i,build].join('-');
  if(done.has(id+'-0')&&done.has(id+'-1'))continue;
  const url='http://127.0.0.1:'+(5745+build)+'/?debug=1#lobby';
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,extraHTTPHeaders:slow?{'x-slow-png':'1'}:{}});
  try{
  for(let visit=0;visit<2;visit++){
  const page=await ctx.newPage();page.setDefaultTimeout(35000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   performance.setResourceTimingBufferSize(4096);
   const t=window.timings={decodes:[]},now=()=>Math.round(performance.now());
   const decode=Image.prototype.decode;
   Image.prototype.decode=async function(){const at=now();try{return await decode.call(this)}finally{t.decodes.push([this.src.split('/assets/').at(-1),at,now()-at])}};
   document.addEventListener('click',e=>{const id=e.target.closest('button')?.id;if(id&&!t[id])t[id]=now()},true);
   const frame=()=>{
    const bg=document.querySelector('.scene-backdrop[data-ready=true]');
    if(!t.lobby&&bg&&bg.style.backgroundImage.includes('lobby'))t.lobby=now();
    if(t['start-run']&&!t.entry&&bg&&/entry/i.test(bg.style.backgroundImage))t.entry=now();
    const avatar=document.querySelector('.enemy-avatar'),img=avatar?.querySelector('img.monster-image[style*="visibility: visible"]');
    if(!t.control&&document.querySelector('#attack-submit'))t.control=now();
    if(!t.idle&&bg&&img?.src.includes('idle'))t.idle=now();
    if(!t.impact&&avatar?.dataset.monsterPose==='hit')t.impact=now();
    if(!t.hit&&img?.src.includes('hit'))t.hit=now();
    if(!t.hit)requestAnimationFrame(frame);
   };requestAnimationFrame(frame);
  });
  await page.goto(url,{timeout:90000});const act=async selector=>{const n=page.locator(selector);if(touch)await n.tap();else await n.click()};
  await page.locator('#start-run').waitFor();
  if(await page.locator('.new-profile').count())await act('.new-profile');
  await page.fill('#player-name','측정'+visit);
  await page.waitForFunction(()=>timings.lobby);await page.waitForTimeout(950);
  await act('#start-run');await page.locator('#start-battle').waitFor();
  await page.waitForFunction(()=>timings.entry);
  await page.waitForTimeout(950);await act('#start-battle');await page.waitForFunction(()=>timings.idle);
  for(const s of ['#guided-confirm',0,1,1,1,'[data-card-id="tutorial.021.02"] .card-select','#discard-selected',6,'#guided-move','#attack-submit']){
   await act(typeof s==='number'?'[data-card-id="tutorial.021.0'+s+'"] .card-body':s);
  }
  await page.waitForFunction(()=>timings.hit);
  await page.locator('[data-tutorial-step="13"]').waitFor();
  const extra=await page.evaluate(assignedTransitions);
  const metrics=await page.evaluate(()=>({...timings,images:performance.getEntriesByType('resource')
    .filter(r=>r.name.includes('/assets/')&&r.name.endsWith('.png'))
    .map(r=>[r.name.split('/assets/').at(-1),Math.round(r.startTime),Math.round(r.requestStart),Math.round(r.responseEnd),r.transferSize,r.encodedBodySize])}));
  const row={id:id+'-'+visit,build,width,height,slow,visit,i,errors,...metrics,...extra};
  if(errors.length)throw Error(JSON.stringify(errors));
  if(!done.has(row.id))fs.appendFileSync(file,JSON.stringify(row)+'\n');
  console.log(row.id,row.entry-row['start-run'],row.idle-row['start-battle'],row.next-row.choose);
  await page.close();
  }
  }catch(e){
   const failure={id,error:String(e),times:await ctx.pages().at(-1)?.evaluate(()=>window.timings).catch(()=>null)};
   fs.appendFileSync(dir+'/failures.ndjson',JSON.stringify(failure)+'\n');
   console.error('FAILED',id,String(e).slice(0,380));process.exitCode=1;
   if(i===0)throw e;
  }finally{await ctx.close();}
 }
 }
 for(let lane=0;lane<all.length;lane+=2)await Promise.all(all.slice(lane,lane+2).map(series));
}finally{await browser.close();for(const server of servers)await server.close()}
