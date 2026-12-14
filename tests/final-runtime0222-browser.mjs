/** Local Vite only. Inspect module references, not browser-managed bitmap memory. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {RunController} from '../src/game/runController.js';
import {checked} from './helpers/finale-state.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5185/';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:390,height:690},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(25000);
 await page.route('**/src/services/imagePreparation.js*',async route=>{
  const response=await route.fetch();
  // Test-only observer: no debug export or retention of Image objects in the app.
  const read='\nglobalThis.readCache=()=>({scenes:scenes.size,urls:requests.size,warm:queue?.keys.size??0,flight:!!flight});';
  await route.fulfill({response,body:(await response.text())+read});
 });
 await page.goto(base+'#lobby');await page.locator('#start-run').waitFor();
 const read=()=>page.evaluate(()=>q.audio.bgmSnapshot());
 const playing=id=>page.waitForFunction(id=>q.audio.currentBgm?.assetId===id&&q.audio.bgmSources.size===1,id);
 await page.evaluate(async()=>{
  const {audio}=await import('/src/services/audio.js');
  const {createMusicDirector}=await import('/src/services/musicContext.js');
  const owner={},director=createMusicDirector(audio);
  window.q={audio,trace:[],go(n){
   if(!n)return director.sync('#lobby');
   const run={runId:'qa',version:'0.14.0',progress:{stageId:'stage.final',roundIndex:n===48?0:n-49,battleNumber:n===48?48:n-1},status:n===48?'STAGE_INTRO':'BETWEEN_BATTLES'};
   director.sync('#game',run,owner,n===48?{encounterIndex:0}:null);
  }};
  audio.subscribe(()=>q.trace.push(audio.bgmSnapshot().sources.length));
  q.go(48);
 });
 assert.equal((await read()).context,'locked');
 await page.locator('#player-name').tap();await playing('stage.final.48');
 const before=await read();
 await page.evaluate(async()=>{
  q.audio.configure({muted:true});await q.audio.context.suspend();
  Object.defineProperty(document,'hidden',{configurable:true,value:true});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 assert.equal((await read()).gain,0);assert.equal((await read()).context,'suspended');
 await page.evaluate(()=>{
  q.audio.configure({muted:false});delete document.hidden;
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await page.waitForFunction(()=>q.audio.context.state==='running');
 assert.equal((await read()).sources[0].startedAt,before.sources[0].startedAt);
 console.log('PASS locked → trusted tap, mute, suspended context + simulated visibility return');
 // Hold a real MP3 response past two transitions. Emulate a transport that ignores abort.
 await page.evaluate(()=>{
  const fetchAudio=q.audio.fetchAudio;
  q.audio.fetchAudio=async (url,options)=>{
   if(!url.endsWith('49_bgm.mp3'))return fetchAudio(url,options);
   const response=await fetch(url);
   await new Promise(r=>q.release=r);
   q.returned=true;return response;
  };
  q.go(49);
 });
 await page.waitForFunction(()=>q.release);
 await page.evaluate(()=>{q.go(50);q.go(null);q.release();});await playing('lobby');
 await page.waitForFunction(()=>q.returned&&!q.audio.bgmLoad);
 assert.equal((await read()).sources[0].assetId,'lobby');
 console.log('PASS rapid transitions, stale response after lobby');
 for(const mode of ['404','decode']){
  await page.route('**/50_bgm.mp3',r=>r.fulfill({status:mode==='404'?404:200,body:'bad audio'}),{times:1});
  await page.evaluate(()=>q.go(50));await page.waitForFunction(()=>q.audio.bgmStatus==='ERROR');
  await page.locator('.sound-toggle').tap();await page.locator('dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(()=>q.audio.retryBgm());await playing('stage.final.50');
  await page.evaluate(()=>q.go(null));await playing('lobby');
  console.log('PASS',mode,'controls, retry and lobby');
 }
 assert.ok(await page.evaluate(()=>q.trace.every(n=>n<=1)));
 const counts=await page.evaluate(async()=>{
  const {prepareSceneImages,sceneBackdrop}=await import('/src/services/sceneAssets.js');
  const {getEncounter}=await import('/src/data/stages.js');
  const host=document.createElement('div');document.body.append(host);
  const stats=[];
  for(let round=0;round<3;round++)for(const n of [1,10,20,30,40,48,49,50]){
   const scene=n>=48?'stage.final':'stage.0'+(n===1?1:n/5+1);
   const encounter=getEncounter(scene,n>=48?n-48:n===1?0:2,'0.14.0');
   if(encounter.battleNumber!==n)throw Error('Wrong encounter '+n);
   const prepared=prepareSceneImages(scene,encounter.enemyId);
   const layer=sceneBackdrop(host,scene,'combat',{prepared});
   const ready=await Promise.all(Object.values(prepared.assets).map(r=>r.promise));
   await prepared.gate;await new Promise(requestAnimationFrame);
   if(!ready.every(Boolean)||!layer.dataset.ready)throw Error('Missing image '+n);
   stats.push({round,n,...readCache()});layer.cleanup();layer.remove();
  }
  host.remove();return stats;
 });
 assert.equal(counts.length,24);
 assert.ok(counts.every(s=>s.scenes<=2&&s.urls<=6&&s.warm===0));
 console.log('PASS cache',JSON.stringify(counts));
 for(const memory of [2,8]){
  const order=await page.evaluate(async memory=>{
   const {warmSceneImages}=await import('/src/services/sceneAssets.js');
   const {getEncounter}=await import('/src/data/stages.js');
   const stage=memory===2?'stage.02':'stage.04';
   Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:memory});
   const {enemyId}=getEncounter(stage,0,'0.14.0');
   const owner=document.createElement('div');document.body.append(owner);
   performance.clearResourceTimings();
   const stop=warmSceneImages(owner,{stage,kind:'combat',enemyId},Promise.resolve(true));
   const until=performance.now()+12000;
   const last=memory===2?'_idle.png':'_hit.png';
   while(performance.now()<until){
    if(!readCache().flight&&performance.getEntriesByType('resource').some(r=>r.name.endsWith(last)))break;
    await new Promise(r=>setTimeout(r,25));
   }
   stop();owner.remove();
   return performance.getEntriesByType('resource').filter(r=>r.name.includes(stage.replace('.','-')+'/')).map(r=>({
    file:r.name.split('/').pop(),at:r.startTime,end:r.responseEnd
   }));
  },memory);
  assert.deepEqual(order.map(r=>r.file.replace(/^\d+_/,'')),memory===2?['combat.png','idle.png']:['combat.png','idle.png','hit.png']);
  assert.ok(order.slice(1).every((r,i)=>r.at>=order[i].end));
  console.log('PASS sequential warm, deviceMemory',memory,JSON.stringify(order));
 }
 await page.close();
 await delayedRestoredBattle(browser,errors);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}

/** Restored boss battle, with both pose and music stalled until after a real exit. */
async function delayedRestoredBattle(browser,errors){
 const plan=buildFinaleUiPlan({postBossShop:true});
 const c=new RunController({profile:plan.profile});
 checked(c,{type:'RESUME_RUN',state:plan.initialState});
 for(const {command} of plan.transcript){
  checked(c,command);
  if(c.getState().progress.battleNumber===48&&c.getState().status==='BATTLE')break;
 }
 const start=c.getState();
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#lobby');await page.locator('#start-run').waitFor();
 await page.evaluate(({run,profile})=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,tx=db.transaction(['profiles','slots'],'readwrite');tx.objectStore('profiles').put(profile);tx.objectStore('slots').put({key:profile.playerId+':1',slot:1,playerId:profile.playerId,version:run.version,savedAt:Date.now(),run});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};op.onerror=()=>reject(op.error);}),{run:start,profile:plan.profile});
 await page.reload();await page.locator('#start-run').waitFor();
 let releasePose,poseRequested=false;
 const held=new Promise(r=>releasePose=r);
 await page.route('**/48_idle.png',async r=>{poseRequested=true;await held;await r.continue();});
 await page.evaluate(async()=>{
  const {audio}=await import('/src/services/audio.js');
  const fetchAudio=audio.fetchAudio;
  performance.clearResourceTimings();
  window.probe={audio,voices:[]};
  audio.subscribe(()=>probe.voices.push([...audio.bgmSources].map(v=>v.assetId)));
  audio.fetchAudio=async(url,options)=>{
   if(!url.endsWith('/48_bgm.mp3'))return fetchAudio(url,options);
   const file=await fetch(url);
   await new Promise(r=>probe.resume=r);
   probe.returned=true;return file;
  };
 });
 try{
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await page.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(plan.profile.playerId);
  await click('불러오기');await click('슬롯 1 불러오기');
  await page.waitForFunction(()=>probe.resume&&probe.audio.bgmSnapshot().requested==='stage.final.48');
  await page.locator('.hand-cards .word-card:not([hidden]) .card-body').first().click();
  await page.locator('.sentence-cards .word-card').waitFor();
  assert.equal(poseRequested,true);
  await click('로비');await click('로비로');
  await page.locator('#start-run').waitFor();
  releasePose();await page.evaluate(()=>probe.resume());
  await page.waitForFunction(()=>probe.returned&&probe.audio.currentBgm?.assetId==='lobby'&&!probe.audio.bgmLoad);
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('48_idle.png')));
  assert.ok(await page.evaluate(()=>probe.voices.every(keys=>keys.length<=1&&!keys.includes('stage.final.48'))));
  assert.equal(await page.locator('.enemy-avatar,img[src*="48_idle"]').count(),0);
  console.log('PASS restored 48 input with held MP3 and PNG, real lobby exit before late responses');
 }finally{releasePose();await page.close();}
}
