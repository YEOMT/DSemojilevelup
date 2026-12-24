// Run against a locally built /SyntaxAtlas/ site. Only a disposable profile
// with a validated IndexedDB slot crosses from the local test origin.
import {versionLabel} from '../src/appVersion.js';
import {chromium} from '@playwright/test';
import {start,submit} from './helpers/grammar0244.js';
import {checked,grantOperation,assignSentence} from './helpers/waterways-state.js';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dev=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const url=process.env.BETA_PRODUCTION||'http://127.0.0.1:4173/SyntaxAtlas/';
const out='.local-validation/beta09/dist';
const browser=await chromium.launch(),results=[],errors=[];
await mkdir(out,{recursive:true});
const c=start();
submit('I like games like this.',c);
checked(c,{type:'SKIP_REWARD',offerId:c.getState().reward.offerId});
for(const type of ['exchange','search'])grantOperation(c,type,2);
const s=c.getState();
for(const name of ['taaffeite','malachite','handSize']){
 const instanceId='test.'+name;
 s.runes.orderedInstanceIds.push(instanceId);s.runes.instances[instanceId]={instanceId,runeId:'rune.'+name,level:3};
}
const owner=c.getProfile();owner.settings.speed=1;
c._state=structuredClone(s);
checked(c,{type:'NEXT_BATTLE'});
assignSentence(c,'I like games like this.');
const battle=c.getState();
let page;
try{
 page=await browser.newPage();
 await page.goto(dev);await page.locator('#start-run').waitFor();
 await page.evaluate(async ({s,owner,battle})=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  await db.saveProfile(owner);await db.saveRun(owner.playerId,1,s,null);await db.saveRun(owner.playerId,2,battle,null);db.db.close();
 },{s,owner,battle});
 const storageState=await page.context().storageState({indexedDB:true});
 for(const origin of storageState.origins)origin.origin=new URL(url).origin;
 await page.context().close();
 for(const [width,height]of [[1366,768],[390,844]]){
  const context=await browser.newContext({viewport:{width,height},storageState,hasTouch:true,serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const tap=sel=>page.locator(sel).first().tap();
  page.setDefaultTimeout(18000);
  // Sample actual Web Animations without fabricating any events or DOM sprites.
  await page.addInitScript(()=>{
   window.flashes=[];
   new MutationObserver(rs=>{
    for(const r of rs)for(const n of r.addedNodes)if(n.classList?.contains('rune-fx-node'))
     flashes.push([n.dataset.runeId,n.dataset.motif||n.dataset.trail,performance.now()]);
   }).observe(document,{subtree:true,childList:true});
  });
  await page.goto(url);await page.locator('#start-run').waitFor();
  if(!await page.locator('.lobby-settings').isVisible())await tap('.lobby-menu');
  await page.getByRole('button',{name:'설정',exact:true}).first().tap();
  assert.equal(versionLabel('0.90.0'),'0.9 베타');
  assert.equal(versionLabel('0.90.1'),'0.9.1 베타');
  assert.match(await page.locator('.game-info').innerText(),/0\.9\.4 베타/);
  await page.keyboard.press('Escape');
  if(await page.locator('dialog[open]').count())await page.keyboard.press('Escape');
  const art=await page.evaluate(async()=>Promise.all(['taaffeite','malachite'].map(async name=>{
   const img=new Image();img.src=new URL('assets/runes/rune.'+name+'.png',location.href);await img.decode();return [img.naturalWidth,img.naturalHeight];
  })));
  assert.deepEqual(art,[[120,120],[120,120]]);
  await tap('#load-run');await page.getByRole('button',{name:'슬롯 1 불러오기'}).tap();
  await page.locator('#next-battle').waitFor();
  async function frames(action,name){
   const k='rune.'+name;
   await action();
   await page.waitForFunction(k=>flashes.some(f=>f[0]===k),k);
   for(let i=0;i<3;i++){
    await page.screenshot({path:out+'/'+width+'-'+name+'-'+i+'.jpg',quality:86});
    await page.waitForTimeout(75);
   }
  }
  await page.waitForLoadState('networkidle');
  await frames(()=>tap('#next-battle'),'taaffeite');
  const used=page.locator('.hand-cards .operation-use:visible');
  assert.ok(await used.count()>=1);
  await page.locator('.prepare-button:visible').waitFor();
  await frames(()=>tap('.prepare-button:visible'),'malachite');
  await page.locator('.presentation-locked').waitFor({state:'detached'});
  assert.match(await page.locator('.turn-count').textContent(),/7\s*\/\s*8/);
  assert.match(await page.locator('.hand-title').textContent(),/12\s*\/\s*14/);
  await context.setOffline(true);
  await used.first().tap();await tap('.beta-target');
  if(await page.locator('[data-target-id][aria-pressed=true]').count()===0)await tap('[data-target-id]');
  await tap('.beta-confirm');
  await page.locator('.presentation-locked').waitFor({state:'detached'});
  await context.setOffline(false);
  const fx=await page.evaluate(()=>flashes);
  for(const [id,trail,count] of [['taaffeite','arc',2],['malachite','fan',3]]){
   assert.equal(fx.filter(f=>f[0]==='rune.'+id&&f[1]===trail).length,count,JSON.stringify(fx));
  }
  await page.reload();
  await tap('#load-run');await page.getByRole('button',{name:'슬롯 2 불러오기'}).tap();
  if(width>1000){
   await page.locator('.header-actions button:visible').filter({hasText:'전체화면'}).first().click();
   await page.waitForFunction(()=>!!document.fullscreenElement);
   assert.equal(await page.locator('.hand-cards').isVisible(),true);
  }
  await tap('#attack-submit');
  const summary=await page.locator('.victory-summary:visible').first().innerText();
  assert.match(summary,/기본 \+2 .*남은 턴 \+5 .*타파이트 \+1 .*획득 골드 \+8/);
  await page.screenshot({path:out+'/'+width+'-victory.jpg',quality:86});
  if(width>1000)await page.evaluate(()=>document.exitFullscreen());
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await tap('#load-run');await page.getByRole('button',{name:'슬롯 1 불러오기'}).tap();
  await tap('#next-battle');
  await tap('.prepare-button:visible');
  await page.locator('.presentation-locked').waitFor({state:'detached'});
  assert.match(await page.locator('.turn-count').textContent(),/7\s*\/\s*8/);
  assert.match(await page.locator('.hand-title').textContent(),/12\s*\/\s*14/);
  assert.equal(await page.evaluate(()=>flashes.filter(f=>f[1]==='arc'||f[1]==='fan').length),0);
  results.push({width,height,art,fx,summary,reducedMotion:true});
  console.log(JSON.stringify(results.at(-1)));assert.deepEqual(errors,[]);
  await context.close();
 }
}catch(e){
 if(page&&!page.isClosed())await page.screenshot({path:out+'/fail.jpg'});
 throw e;
}finally{
 await writeFile(out+'/effects.json',JSON.stringify({results,errors},null,2));
 await browser.close();
}
