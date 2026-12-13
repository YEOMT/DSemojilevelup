/** Actual tutorial controls. Only the presentation interruption and asset responses are injected. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5210/';
const out=process.env.SB_022_OUT||'.local-validation/v022/student';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
const errors=[];
let page;
try{
 const launch=async()=>{
  await page?.context().close();
  const context=await browser.newContext({viewport:{width:390,height:690},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page=await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/src/engine/presentation.js*',async route=>{
   const r=await route.fetch();
   const js=(await r.text()).replace('export async function playAttack(', 'async function normalPlayback(');
   assert.ok(js.includes('async function normalPlayback('));
   await route.fulfill({response:r,body:js+'\nexport async function playAttack(r,v,o){if(o.guided&&window.stopAttack){window.stopAttack=false;return {status:"INTERRUPTED",reason:"timeout",attackId:r.attackId};}return normalPlayback(r,v,o);}'});
  });
  await page.goto(base+'?debug=1#lobby');
  await page.locator('#player-name').fill('중단 복구');
 };
 const state=()=>page.evaluate(()=>__SB_DEV__.getState());
 const card=i=>'[data-card-id="tutorial.021.'+String(i).padStart(2,'0')+'"] ';
 const click=async s=>page.locator(typeof s==='number'?card(s)+'.card-body':s).tap();
 async function step(n){await page.locator('[data-tutorial-step="'+n+'"][data-positioned=true]').waitFor();}
 async function playToFirst(){
  for(const s of ['#start-run','#start-battle','#guided-confirm',0,1,1,1,card(2)+'.card-select','#discard-selected',6,'#guided-move'])await click(s);
 }
 async function stop(){
  await page.evaluate(()=>{window.stopAttack=true;});
  await click('#attack-submit');await page.locator('#resume-attack').waitFor();
  const frozen=await state();
  assert.equal(frozen.combat.phase,'PRESENTING');
  await page.keyboard.press('Escape');
  await expect(page.locator('#resume-attack')).toBeVisible();
  return frozen;
 }
 const tab=async()=>{
  const other=await page.context().newPage();await other.bringToFront();await other.close();await page.bringToFront();
 };
 await launch();await playToFirst();
 const first=await stop();await expect(page.locator('dialog[open]')).toContainText('I am happy.');
 await tab();await page.setViewportSize({width:844,height:390});await page.setViewportSize({width:390,height:690});
 assert.deepEqual(await state(),first);
 await page.screenshot({path:out+'/recovery.png'});
 await page.getByRole('button',{name:'다시 재생',exact:true}).tap();
 await step(13);assert.equal((await state()).combat.enemyState.hp,17);
 for(const s of ['#guided-confirm',7,8,9,'.prepare-button','#guided-insert',card(10)+'.form-button','[data-form-id="form.run.third"]'])await click(s);
 const second=await stop();await expect(page.locator('dialog[open]')).toContainText('He runs very fast.');
 assert.equal((await page.locator('dialog[open]').textContent()).match(/he runs very fast\./gi).length,1);
 await page.locator('#resume-attack').evaluate(b=>{b.click();b.click();});
 await step(31);
 const restored=await state();assert.equal(restored.combat.enemyState.hp,0);
 assert.deepEqual(restored.rng,second.tutorialSession.parked.rng);
 await click('#guided-confirm');
 const choices=page.locator('.mixed-rewards .reward-choice');
 await expect(choices).toHaveCount(3);
 const won=await state();assert.equal(won.economy.gold,5);assert.deepEqual(won.activeCardIds,first.tutorialSession.parked.activeCardIds);
 await choices.locator('button:enabled').first().tap();
 await click('#next-battle');
 assert.equal((await state()).progress.battleNumber,2);
 console.log('PASS two interrupted attacks, replay, tab and rotation, repeated resume, real reward and next battle');
 for(const mode of ['다시 시작','나가기']){
  await launch();await playToFirst();const snapshot=await stop();
  const choose=()=>page.locator('.recovery-exit').getByRole('button',{name:mode}).tap();
  await choose();await page.getByRole('button',{name:'취소',exact:true}).tap();assert.deepEqual(await state(),snapshot);
  await choose();await page.locator('dialog[open]').getByRole('button',{name:mode,exact:true}).tap();
  if(mode==='나가기')await page.locator('#start-run').waitFor();
  else{await step(1);assert.equal((await state()).combat.enemyState.hp,77);assert.equal((await state()).economy.gold,0);}
  console.log('PASS',mode);
 }
 assert.deepEqual(errors,[]);
}catch(e){
 console.error(errors,await page?.locator('body').innerText().catch(()=>''));await page?.screenshot({path:out+'/recovery-failure.png'});throw e;
}finally{await browser.close();}
