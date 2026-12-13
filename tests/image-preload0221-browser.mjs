import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {assignedTransitions} from './helpers/image-transitions0221.js';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5210/';
const out=process.env.SB_PRELOAD_OUT||'.local-validation/v0221/network';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext({viewport:{width:1366,height:768}});
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>performance.setResourceTimingBufferSize(4096));
 const paths=()=>page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.png')).map(r=>[r.name.split('/assets/').at(-1),r.transferSize]));
 const stages=async()=>(await paths()).map(([p])=>p).filter(p=>p.startsWith('stages/'));
 const ready=path=>page.waitForFunction(path=>performance.getEntriesByType('resource').some(e=>e.name.endsWith(path)&&e.responseEnd),path);
 const capture=name=>page.screenshot({path:out+'/'+name+'.png'});
 await page.goto(base+'?debug=1#lobby');
 await ready('stage-01/entry.png');
 assert.deepEqual(await stages(),['stages/stage-01/entry.png']);
 await capture('lobby');
 await page.fill('#player-name','Atlas');
 await page.locator('#start-run').click();
 await ready('01_hit.png');
 assert.ok((await stages()).every(p=>/stage-01\/(entry|combat|monsters\/01_(idle|hit))\.png/.test(p)));
 await capture('entry');
 await page.locator('#start-battle').click();
 await page.locator('.combat-backdrop[data-ready=true]').waitFor();
 await page.locator('#guided-confirm').click();
 const avatar=await page.locator('.enemy-avatar').elementHandle();
 for(const n of [0,1])await page.locator('[data-card-id="tutorial.021.0'+n+'"] .card-body').click();
 for(const [width,height] of [[1366,768],[320,480],[844,310]]){
  await page.setViewportSize({width,height});
  await expect(page.locator('#attack-submit')).toBeInViewport();
  assert.ok(await avatar.evaluate(n=>n.isConnected));
  await page.waitForTimeout(250);await capture('battle-'+width);
 }
 await page.setViewportSize({width:1366,height:768});
 assert.equal(new Set(await stages()).size,4);
 const times=await page.evaluate(assignedTransitions,{dwell:1200});
 const trace=await paths();
 for(const name of ['02_idle.png','48_combat.png','49_combat.png','50_combat.png','50_idle.png'])await ready(name);
 const transfers=trace.filter(([p,b])=>p.startsWith('stages/')&&b>300).map(([p])=>p);
 assert.equal(new Set(transfers).size,transfers.length,JSON.stringify(transfers));
 for(const [n,at] of [[49,times.preview49],[50,times.preview50]]){
  const first=await page.evaluate(n=>performance.getEntriesByType('resource').find(e=>e.name.endsWith(n+'_combat.png')).startTime,n);
  assert.ok(first>=at-1);
 }
 assert.ok(!transfers.some(p=>/stage-0[4-9]|stage-10/.test(p)));
 await capture('last');console.log('PASS transitions',JSON.stringify(times));
 await page.goto('about:blank');
 await page.goto(base+'?debug=1#lobby');await ready('stage-01/entry.png');
 await page.locator('.new-profile').click();
 await page.locator('.scene-backdrop[data-ready=true]').waitFor();
 assert.deepEqual([...new Set(await stages())],['stages/stage-01/entry.png']);
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  const {renderShop}=await import('/src/ui/shop.js');
  const {bossReward,checked}=await import('/tests/helpers/shop-flow-state.js');
  const {SHOP_FLOW_POLICY}=await import('/src/game/shopFlow.js');
  const c=bossReward(1);checked(c,{type:'SKIP_REWARD',offerId:c.getState().reward.offerId});
  checked(c,{type:'NEXT_STAGE'});checked(c,{type:'ENTER_STAGE'});
  q.view.cleanup();const saved=c.getState(),before=JSON.stringify(saved);
  const shop=post=>renderShop(q.root,post?{...saved,config:{...saved.config,shopFlowPolicy:SHOP_FLOW_POLICY}}:saved,{command:()=>{}});
  const close=shop(true);window.legacy=()=>{close();shop(false);return before===JSON.stringify(saved);};
 });
 await ready('stage-02/entry.png');
 assert.ok(!(await stages()).some(p=>p.includes('stage-02/monsters/')));
 assert.ok(await page.evaluate(()=>window.legacy()));
 await ready('04_idle.png');
 assert.ok(!(await stages()).some(p=>p.includes('07_idle')));
 assert.deepEqual(errors,[]);console.log('PASS profile, shop routing, no duplicate bodies');
}finally{await browser.close();}
