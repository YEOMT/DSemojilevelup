import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch();
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5210/';
const entry='stage-01/entry.png';
async function start(page){
 await page.locator('#player-name').fill('준비 검사');
 await page.locator('#start-run').click();
 await page.locator('#start-battle').waitFor();
}
async function launch(mode){
 const page=await browser.newPage({viewport:{width:390,height:690},isMobile:true,hasTouch:true});
 const traffic=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.url().endsWith('.png'))traffic.push(r.url())});
 await page.addInitScript(mode=>{
  const connection=new EventTarget();
  connection.saveData=mode==='saveData';connection.effectiveType=mode;
  Object.defineProperty(navigator,'connection',{value:connection});
  if(mode==='hidden')Object.defineProperty(document,'visibilityState',{get:()=>window.reveal?'visible':'hidden'});
  if(mode==='offline')Object.defineProperty(navigator,'onLine',{get:()=>!!window.reveal});
  if(mode==='decode'){
   Object.defineProperty(window,'requestIdleCallback',{value:undefined});
   Image.prototype.decode=async function(){throw Error('decode rejected');};
  }
 },mode);
 return {page,traffic,errors};
}
async function open(page){
 await page.goto(base+'?debug=1#lobby');
 await page.locator('.scene-backdrop[data-ready=true]').waitFor();
}
try{
 for(const mode of ['saveData','slow-2g','2g','hidden','offline']){
  const {page,traffic,errors}=await launch(mode);
  await open(page);
  await page.waitForTimeout(750);
  assert.ok(!traffic.some(u=>u.includes('/stages/')),mode);
  if(mode==='hidden'||mode==='offline'){
   await page.evaluate(()=>{window.reveal=true;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('online'));});
   await expect.poll(()=>traffic.filter(u=>u.endsWith(entry)).length).toBe(1);
  }else{
   await start(page);await page.locator('.scene-backdrop[data-ready=true]').waitFor();
   await page.waitForTimeout(550);
   assert.equal(traffic.filter(u=>u.includes('/stages/')).length,1);
  }
  assert.deepEqual(errors,[]);await page.close();console.log('PASS',mode);
 }
 {
  const {page,errors}=await launch('404');
  let visits=0;
  // Persistent Playwright routing disables HTTP caching for the CSS consumer.
  // Inject only the failure, then observe the real cache-enabled retry.
  page.on('request',r=>{if(r.url().endsWith(entry))visits++;});
  await page.route('**/'+entry,r=>r.fulfill({status:404,body:''}),{times:1});
  await open(page);await expect.poll(()=>visits).toBe(1);await page.waitForTimeout(400);
  await start(page);await page.locator('.scene-backdrop[data-ready=true]').waitFor();
  assert.equal(visits,2);assert.deepEqual(errors,[]);await page.close();
  console.log('PASS 404 once, single retry on entry');
 }
 {
  const {page,errors}=await launch('decode');
  await open(page);await start(page);await page.locator('#start-battle').click();
  await page.locator('.monster-image[data-ready=true]').first().waitFor({state:'attached'});
  await page.locator('.combat-backdrop[data-ready=true]').waitFor();
  assert.deepEqual(errors,[]);await page.close();console.log('PASS no idle callback and rejected decode');
 }
 {
  const {page,traffic,errors}=await launch('delayed');
  let release;
  const held=new Promise(r=>{release=r;});
  await page.route('**/stage-01/combat.png',async r=>{await held;await r.continue();});
  await open(page);await start(page);
  await expect.poll(()=>traffic.filter(u=>u.endsWith('/combat.png')).length).toBe(1);
  // Replace the owner with another real entry before the delayed download returns.
  await page.evaluate(async()=>{
   const {renderIntro}=await import('/src/ui/progression.js'),state=window.__SB_DEV__.getState();
   state.progress={stageId:'stage.03',battleNumber:8,roundIndex:0};
   renderIntro(document.querySelector('#app'),state);
  });
  release();await page.locator('.scene-backdrop[data-ready=true]').waitFor();
  await page.waitForTimeout(650);
  assert.match(await page.locator('.scene-backdrop').evaluate(n=>n.style.backgroundImage),/stage-03/);
  assert.ok(!traffic.some(u=>u.includes('stage-01/monsters')));
  assert.deepEqual(errors,[]);await page.close();console.log('PASS stale queue detached');
 }
 {
  const {page,errors}=await launch('network');
  await open(page);await page.context().setOffline(true);
  await start(page);
  await page.locator('#start-battle').tap();await page.locator('#guided-confirm').tap();
  await page.locator('[data-card-id="tutorial.021.00"] .card-body').tap();
  await expect(page.locator('.sentence-cards [data-card-id="tutorial.021.00"]')).toHaveCount(1);
  assert.deepEqual(errors,[]);await page.close();console.log('PASS Chromium offline battle and input');
 }
}finally{await browser.close();}
