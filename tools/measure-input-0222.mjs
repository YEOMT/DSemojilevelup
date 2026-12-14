/** Local paired input/paint proxy. SB_BASE_SOURCE is a v0.22.1 checkout, sharing current unchanged public/. */
import {createServer} from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const dir=process.env.SB_TRACE_DIR||'.local-validation/v0222',file=dir+'/input.ndjson';
const rounds=Number(process.env.SB_PAIRS||5),servers=[],browser=await chromium.launch();
fs.mkdirSync(dir,{recursive:true});
const done=new Set((fs.existsSync(file)?fs.readFileSync(file,'utf8'):'').split('\n').filter(Boolean).map(l=>JSON.parse(l).id));
function instrumentation(){
 const t=window.timing={frames:[],tasks:[],decodes:[],marks:{},release:{}},now=()=>performance.now();
 performance.setResourceTimingBufferSize(4096);
 new PerformanceObserver(list=>{for(const e of list.getEntries())t.tasks.push([e.startTime,e.duration]);}).observe({type:'longtask'});
 const decode=Image.prototype.decode;
 Image.prototype.decode=async function(){
  const start=now();try{return await decode.call(this);}finally{t.decodes.push([this.src.split('/assets/').pop(),start,now()]);}
 };
 const action=e=>{
  if(e.target.closest('#attack-submit'))return 'attack';
  if(e.target.closest('#discard-selected'))return 'discard';
  if(e.target.closest('.hand-cards [data-card-id="tutorial.021.00"] .card-body'))return 'placement';
  if(e.target.closest('.hand-cards [data-card-id="tutorial.021.01"] .card-body'))return 'drag';
 };
 let active;
 document.addEventListener('pointerdown',e=>{
  const key=action(e);
  if(key&&!(key in t.marks)){t.marks[key]=now();active=key;}
 },true);
 document.addEventListener('pointerup',()=>{if(active)t.release[active]=now();active=null;},true);
 const frame=()=>{
  const stamp=now();t.frames.push(stamp);
  if(!t.place&&document.querySelector('.sentence-cards [data-card-id="tutorial.021.00"]'))t.place=stamp;
  if(!t.drop&&document.querySelector('.sentence-cards [data-card-id="tutorial.021.01"]'))t.drop=stamp;
  if(t.marks.discard&&!t.discarded&&!document.querySelector('.hand-cards [data-card-id="tutorial.021.02"]'))t.discarded=stamp;
  if(t.marks.attack&&!t.lock&&document.querySelector('.presentation-locked'))t.lock=stamp;
  if(t.marks.attack&&!t.impact&&document.querySelector('.enemy-avatar')?.dataset.monsterPose==='hit')t.impact=stamp;
  if(document.querySelector('[data-tutorial-step="13"][data-positioned=true]'))t.end=stamp;
  else requestAnimationFrame(frame);
 };requestAnimationFrame(frame);
}
async function drag(page,touch){
 const center=async selector=>{const b=await page.locator(selector).boundingBox();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};};
 const a=await center('.hand-cards [data-card-id="tutorial.021.01"] .card-body');
 const b=await center('.sentence-cards [data-card-id="tutorial.021.00"]');
 const board=await page.locator('.sentence-cards').boundingBox();
 b.x=Math.round(board.x+board.width*.86);
 if(touch){
  const cdp=await page.context().newCDPSession(page);
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',a);await send('touchMove',{...a,y:a.y-23});await send('touchMove',b);
  // Detaching the input session resets Chromium touch emulation. The page owns it until close.
  await send('touchEnd');
 }else{
  await page.mouse.move(a.x,a.y);await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:4});await page.mouse.up();
 }
}
function collect(){
 const {marks,release,frames,tasks,decodes,place,drop,discarded,lock,impact,end}=timing;
 const gl=document.createElement('canvas').getContext('webgl'),info=gl?.getExtension('WEBGL_debug_renderer_info');
 const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):null;
 const resources=performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/stages/')&&r.name.endsWith('.png')).map(r=>[r.name.split('/assets/').pop(),r.startTime,r.responseEnd]);
 const sections={};
 for(const [key,a,b]of [['placement',marks.placement,place],['drag',marks.drag,drop],['discard',marks.discard,discarded],['attack',marks.attack,end]]){
  const gaps=frames.slice(1).flatMap((f,i)=>f>=a&&frames[i]<b?[f-frames[i]]:[]).sort((a,b)=>a-b);
  const overlap=([,start,finish])=>start<b&&finish>=a;
  sections[key]={response:({placement:place,drag:drop,discard:discarded,attack:lock})[key]-release[key],
   frames:gaps.length,p95:gaps[Math.ceil(.95*gaps.length)-1],max:gaps.at(-1),
   longTasks:tasks.filter(([start,ms])=>start<b&&start+ms>=a).map(([,ms])=>ms),
   png:resources.filter(overlap),decode:decodes.filter(overlap)};
 }
 return {marks,release,place,drop,discarded,lock,impact,end,gpu,sections,resources,decodes};
}
async function sample(width,height,build,id,slow){
 const touch=width<1000,page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 const tap=s=>touch?page.locator(s).tap():page.locator(s).click();
 let releaseHit;
 try{
  if(slow){
   const wait=new Promise(r=>releaseHit=r);
   await page.route('**/01_hit.png',async r=>{await wait;await r.continue();});
  }
  await page.addInitScript(instrumentation);
  await page.goto('http://127.0.0.1:'+(5762+build)+'/?debug=1#lobby');
  await page.fill('#player-name','Atlas');
  await tap('#start-run');await tap('#start-battle');await tap('#guided-confirm');
  const card=n=>'[data-card-id="tutorial.021.0'+n+'"] .card-body';
  await tap(card(0));await page.waitForFunction(()=>timing.place);
  await drag(page,touch);await page.waitForFunction(()=>timing.drop);
  for(const s of [card(1),card(1),'[data-card-id="tutorial.021.02"] .card-select','#discard-selected',card(6),'#guided-move','#attack-submit'])await tap(s);
  releaseHit?.();await page.waitForFunction(()=>timing.end);
  assert.equal(await page.evaluate(()=>__SB_DEV__.getState().combat.enemyState.hp),17);
  const data=await page.evaluate(collect);
  data.device=await page.evaluate(()=>({points:navigator.maxTouchPoints,handheld:document.documentElement.dataset.handheld}));
  assert.equal(data.device.points>0,touch);
  assert.equal(data.device.handheld,String(touch));
  assert.deepEqual(errors,[]);assert.ok(data.resources.every(([name])=>name.includes('stage-01/')));
  for(const phase of Object.values(data.sections))assert.ok(Number.isFinite(phase.response)&&phase.response>=0,JSON.stringify(data));
  if(slow)assert.ok(data.sections.attack.decode.length>0,'hit decode must overlap attack');
  fs.appendFileSync(file,JSON.stringify({id,width,height,build,slow,...data})+'\n');
  console.log(id,Math.round(data.sections.placement.response),Math.round(data.sections.attack.p95));
 }catch(e){
  fs.writeFileSync(dir+'/input-failure-'+Date.now()+'.json',JSON.stringify({id,error:e.message,errors,marks:await page.evaluate(()=>timing?.marks).catch(()=>null)}));
  await page.screenshot({path:dir+'/input-failure-'+id+'-'+Date.now()+'.png'});throw e;
 }finally{releaseHit?.();await page.close();}
}
try{
 for(const [i,root]of [process.env.SB_BASE_SOURCE||'.local-validation/v0222/base','.'].entries()){
  const server=await createServer({configFile:false,root:path.resolve(root),cacheDir:path.resolve(dir,'vite'+i),
   publicDir:path.resolve('public'),server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,port:5762+i,strictPort:true,host:'127.0.0.1'}});
  await server.listen();servers.push(server);
  const warm=await browser.newPage();await warm.goto('http://127.0.0.1:'+(5762+i));
  await warm.locator('#start-run').waitFor({timeout:60000});await warm.close();
 }
 for(const [w,h,slow=false]of [[844,310],[1366,768],[390,690,true],[390,690],[320,480]]){
  const size=slow?'slow':String(w);if(process.argv.length>2&&!process.argv.slice(2).includes(size))continue;
  for(let i=0;i<(slow?1:rounds);i++)for(const b of i%2?[1,0]:[0,1]){
   const id=[size,i,b].join('-');if(!done.has(id))await sample(w,h,b,id,slow);
  }
 }
}finally{await browser.close();for(const s of servers)await s.close();}
