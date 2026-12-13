/** Real tutorial under selectively delayed or missing assets. No timing assumptions about the network. */
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch();
try {
 for(const asset of ['combat.png','01_idle.png','01_hit.png']){
  const page=await browser.newPage({viewport:{width:390,height:690},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(16000);
  let release,hits=0;
  const held=new Promise(resolve=>{release=resolve;});
  await page.route('**/'+asset+'*',async route=>{
   hits++;
   if(asset==='01_hit.png')return route.abort();
   await held;
   return route.continue();
  });
  await page.goto((process.env.SB_BASE_URL||'http://127.0.0.1:5210/')+'?debug=1#lobby');
  const tap=async s=>page.locator(s).tap();
  await page.fill('#player-name','그림 확인');
  await tap('#start-run');await tap('#start-battle');await tap('#guided-confirm');
  await page.evaluate(()=>document.fonts.ready);
  const positions=()=>page.evaluate(()=>['.hand-cards .card-body','#attack-submit','.prepare-button','#discard-selected'].map(s=>{
   const {x,y,width,height}=document.querySelector(s).getBoundingClientRect();
   return [x+width/2,y+height/2,width,height];
  }));
  const before=await positions();
  assert.ok(hits>0,asset);
  release();
  if(asset!=='01_hit.png')await page.waitForFunction(name=>performance.getEntriesByType('resource').some(r=>r.name.includes(name)&&r.responseEnd>0),asset);
  await page.waitForTimeout(750);
  assert.deepEqual(await positions(),before);
  for(const s of [0,1,1,1,'[data-card-id="tutorial.021.02"] .card-select','#discard-selected',6,'#guided-move','#attack-submit'])
   await tap(typeof s==='number'?'[data-card-id="tutorial.021.0'+s+'"] .card-body':s);
  await page.locator('[data-tutorial-step="13"][data-positioned=true]').waitFor();
  assert.equal(await page.evaluate(()=>__SB_DEV__.getState().combat.enemyState.hp),17);
  console.log('PASS',asset,before);
  await page.close();
 }
}finally{await browser.close();}
