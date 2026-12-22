/** Actual compulsory tutorial actions, including touch drag; not an assigned combat or natural run. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {playGuided} from './helpers/guided-browser.mjs';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5187/';
const out=process.env.SB_TUTORIAL017_OUT||'.local-validation/v017/tutorial';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
const report={kind:'ACTUAL_TUTORIAL_UI_CHROMIUM_TOUCH_EMULATION',physicalDevices:'NOT RUN',checks:[],errors:[]};
let context,page;
const portrait=process.argv.includes('--portrait');
const review=process.argv.includes('--review');
try {
 for(const [width,height,touch] of process.argv.some(x=>['--interrupts','--safe-area'].includes(x))?[]:review?[[1280,720,false],[1024,768,true],[844,390,true],[390,844,true]]:portrait?[[360,600,true],[390,690,true]]:[[844,390,true],[844,310,true],[1280,720,false]]) {
  context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});
  page=await context.newPage();page.setDefaultTimeout(18000);
  page.on('pageerror',e=>report.errors.push(e.message));
  const cdp=touch?await context.newCDPSession(page):null;
  const state=()=>page.evaluate(()=>__SB_DEV__.getState());
  const card=(i,part='.card-body')=>page.locator(`[data-card-id="tutorial.021.${String(i).padStart(2,'0')}"] ${part}`);
  const activate=locator=>touch?locator.tap():locator.click();
  const inspect=async step=>{
   await page.locator(`[data-tutorial-step="${step}"]`).waitFor();
   await page.waitForFunction(()=>document.querySelector('.guided-coach')?.dataset.positioned==='true');
   const geometry=await page.evaluate(()=>{
    const coach=document.querySelector('.guided-coach'),r=coach.getBoundingClientRect(),v=visualViewport;
    const protectedNodes=[...document.querySelectorAll('.combat-sentence,.hand-section,#attack-submit,#discard-selected,.prepare-button,.form-button,.card-select')];
    const area=b=>Math.max(0,Math.min(r.right,b.right)-Math.max(r.left,b.left))*Math.max(0,Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top));
    return {targetMissing:coach.hasAttribute('data-target-missing'),rect:r.toJSON(),viewport:{left:v.offsetLeft,top:v.offsetTop,width:v.width,height:v.height},pointer:getComputedStyle(coach).pointerEvents,
     overlaps:protectedNodes.filter(n=>n.getClientRects().length).map(n=>({name:n.id||n.className,area:area(n.getBoundingClientRect())})).filter(x=>x.area>0),
     controls:[...coach.querySelectorAll('button')].filter(n=>n.getClientRects().length).map(n=>{const b=n.getBoundingClientRect(),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return {name:n.id||n.textContent,reachable:hit===n||n.contains(hit),rect:b.toJSON()};})};
   });
   assert.equal(geometry.targetMissing,false);assert.equal(geometry.pointer,'none');assert.deepEqual(geometry.overlaps,[],`protected area cue ${step} @${width}x${height}`);
   const {rect:r,viewport:v}=geometry;assert.ok(r.left>=v.left&&r.top>=v.top&&r.right<=v.left+v.width+.5&&r.bottom<=v.top+v.height+.5);
   assert.ok(geometry.controls.every(n=>n.reachable),JSON.stringify(geometry.controls));
   report.checks.push({viewport:[width,height],cue:step,geometry});
  };
  const drag=async(source,destination)=>{
   await expect(source).toBeVisible();await expect(source).toBeEnabled();
   const r=await source.boundingBox();assert.ok(r);const start={x:r.x+r.width/2,y:r.y+r.height/2},end=await destination();
   report.lastDrag={start,end,step:(await state()).tutorialSession.step,hit:await page.evaluate(p=>{const n=document.elementFromPoint(p.x,p.y);return {tag:n?.tagName,cls:n?.className,card:n?.closest('.word-card')?.dataset.cardId,step:__SB_DEV__.getState().tutorialSession.step};},start)};
   const inspectDrop=async()=>{
    if(!review||![10,22].includes(report.lastDrag.step))return;
    await expect(page.locator('.combat-sentence :is(.drop-before,.drop-after)')).toHaveCount(1);
    await page.screenshot({path:`${out}/${width}x${height}-${report.lastDrag.step}.jpg`,quality:86});
   };
   if(cdp){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...start}]});
    for(let n=1;n<=8;n++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:start.x+(end.x-start.x)*n/8,y:start.y+(end.y-start.y)*n/8}]});
    await expect(page.locator('.drag-ghost')).toHaveCount(1);
    await inspectDrop();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   } else {await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:8});await expect(page.locator('.drag-ghost')).toHaveCount(1);await inspectDrop();await page.mouse.up();}
   await expect(page.locator('.drag-ghost')).toHaveCount(0);
  };
  const boundary=async(index)=>{
   const cards=page.locator('.combat-sentence .word-card');const count=await cards.count();
   const r=await cards.nth(Math.min(index,count-1)).boundingBox();assert.ok(r);
   return {x:index<count?r.x+2:r.x+r.width-2,y:r.y+r.height/2};
  };
  await page.goto(base+'?debug=1#lobby');await page.locator('#player-name').fill('모바일 실습 검사');
  await activate(page.locator('#start-run'));await activate(page.locator('#start-battle'));
  await inspect(1);const initial=await state();await activate(page.locator('#guided-confirm'));
  await inspect(2);await activate(card(0));
  await inspect(3);await drag(card(1),()=>boundary(1));
  await inspect(4);await activate(card(2));
  await inspect(5);
  await expect(page.getByRole('button',{name:'튜토리얼 메뉴'})).toHaveText('그만하기');
  if(review)await page.screenshot({path:`${out}/${width}x${height}-music.png`});
  await expect(page.locator('.guided-copy')).toContainText('I like music.');
  await activate(card(0));
  await inspect(7);await activate(card(0,'.card-select'));
  await inspect(8);await activate(page.locator('#discard-selected'));
  await inspect(9);await activate(card(6));
  await inspect(10);if(portrait)await activate(page.locator('#guided-move'));else await drag(card(6),()=>boundary(0));
  await inspect(11);await page.screenshot({path:`${out}/${width}x${height}-first-submit.png`});await activate(page.locator('#attack-submit'));
  // v0.18.5's saved rarity policy makes this fixed-card attack 60 (HP 17).
  // Legacy runs retain the original 40-point attack (HP 37); do not rescore them.
  const firstAttackHp=initial.tutorialSession.lesson==='music.1'?21:initial.wordPolishPolicy==='word-polish.0.18.5'?17:37;
  await inspect(13);await expect(page.locator('.enemy-hp')).toContainText(`${firstAttackHp} / 77`);await activate(page.locator('#guided-confirm'));
  await inspect(20);for(const i of [7,8,9])await activate(card(i));
  await inspect(21);await activate(page.locator('.prepare-button'));
  await inspect(22);if(portrait)await activate(page.locator('#guided-insert'));else await drag(card(10),()=>boundary(1));
  await inspect(23);await activate(card(10,'.form-button'));
  const runs=page.locator('dialog.form-dialog[open][data-form-card-id="tutorial.021.10"] [data-form-id="form.run.third"]');
  if(review){
   await expect(runs).toHaveClass(/guided-form-target/);
   await expect(runs).toBeInViewport({ratio:1});
   await expect(page.locator('dialog[open] .guided-form-tip')).toContainText('runs를 누르세요.');
   await page.screenshot({path:`${out}/${width}x${height}-24.jpg`,quality:86});
   await page.keyboard.press('Escape');
   await inspect(24);await activate(card(10,'.form-button'));
   await activate(page.locator('dialog[open] .form-choice').filter({hasText:/^ran/}));
   await expect(page.locator('.guided-copy')).toContainText('runs를 고르세요.');
   await inspect(24);await activate(card(10,'.form-button'));
   await expect(runs).toHaveClass(/guided-form-target/);
  }
  await expect(page.locator('dialog[open]')).toBeVisible();await activate(runs);
  await expect(page.locator('.guided-form-tip,.guided-form-target')).toHaveCount(0);
  await inspect(25);await page.screenshot({path:`${out}/${width}x${height}-second-submit.png`});await activate(page.locator('#attack-submit'));
  await inspect(31);await expect(page.locator('.enemy-hp')).toContainText('0 / 77');await expect(page.locator('#guided-gate-confirm')).toHaveCount(0);
  assert.deepEqual((await state()).rng,initial.tutorialSession.parked.rng);await activate(page.locator('#guided-confirm'));
  await page.locator('.reward-access').waitFor();const final=await state();
  assert.equal(final.activeCardIds.length,28);assert.equal(final.economy.gold,5);assert.equal(final.tutorialSession.active,false);assert.equal(final.stats.attacks,0);
  assert.deepEqual(final.activeCardIds,initial.tutorialSession.parked.activeCardIds);
  // Completion legitimately generates the existing reward; the restored deck stream must stay untouched.
  assert.deepEqual(final.rng.deck,initial.tutorialSession.parked.rng.deck);assert.deepEqual(final.rng.shop,initial.tutorialSession.parked.rng.shop);
  assert.ok(final.rng.reward.cursor>initial.tutorialSession.parked.rng.reward.cursor);assert.ok(final.reward);
  report.checks.push({viewport:[width,height],completed:true,gold:final.economy.gold,restoredDeckAndRng:true,actualTouchDrags:touch?(portrait?1:3):0,actualMouseDrags:touch?0:3});
  console.log(`PASS complete tutorial ${width}x${height}`);await context.close();context=null;
 }
 if(process.argv.includes('--safe-area')) {
  for(const height of [390,310]) {
   context=await browser.newContext({viewport:{width:844,height},hasTouch:true,isMobile:true});page=await context.newPage();page.setDefaultTimeout(18000);page.on('pageerror',e=>report.errors.push(e.message));
   await page.goto(base+'?debug=1');await page.locator('#player-name').fill('노치 실습');await page.locator('#start-run').tap();await page.locator('#start-battle').tap();await page.locator('#guided-confirm').waitFor();
   await page.evaluate(height=>{
    document.documentElement.style.setProperty('--safe-left','44px');document.documentElement.style.setProperty('--safe-right','44px');
    // Synthetic browser-chrome offset, explicitly not a physical notch/device result.
    for(const [key,value]of Object.entries({offsetLeft:7,offsetTop:12,width:837,height:height-12}))Object.defineProperty(visualViewport,key,{configurable:true,value});
    visualViewport.dispatchEvent(new Event('resize'));
   },height);
   await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--visual-left')==='7px');
   await page.waitForFunction(()=>{const r=document.querySelector('#app').getBoundingClientRect(),c=document.querySelector('.guided-coach').getBoundingClientRect();return r.left===51&&c.left>=r.left&&c.right<=r.right;});
   const inspect=async()=>{
    const result=await page.evaluate(()=>{const n=document.querySelector('.guided-coach'),r=n.getBoundingClientRect(),host=document.querySelector('#app').getBoundingClientRect(),area=b=>Math.max(0,Math.min(r.right,b.right)-Math.max(r.left,b.left))*Math.max(0,Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top));return {step:__SB_DEV__.getState().tutorialSession.step,host:host.toJSON(),coach:r.toJSON(),overlaps:[...document.querySelectorAll('.combat-sentence,.hand-section,#attack-submit,#discard-selected,.prepare-button')].filter(n=>n.getClientRects().length).map(n=>area(n.getBoundingClientRect())).filter(Boolean),buttons:[...n.querySelectorAll('button')].map(n=>{const b=n.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {name:n.textContent,inside:b.left>=host.left&&b.right<=host.right&&b.top>=host.top&&b.bottom<=host.bottom,reachable:hit===n||n.contains(hit)};})};});
    assert.deepEqual(result.overlaps,[]);assert.ok(result.buttons.every(b=>b.inside&&b.reachable));report.checks.push({height,safeArea:[44,44],offset:[7,12],...result});
   };
   await inspect();await page.locator('#guided-confirm').tap();await page.locator('[data-tutorial-step="2"]').waitFor();await page.locator('[data-card-id="tutorial.021.00"] .card-body').tap();await page.locator('[data-tutorial-step="3"]').waitFor();await inspect();
   const stable=await page.evaluate(async()=>{await new Promise(r=>setTimeout(r,100));let writes=0;const observer=new MutationObserver(records=>writes+=records.length);observer.observe(document.querySelector('.guided-coach'),{attributes:true,attributeFilter:['style']});await new Promise(r=>setTimeout(r,250));observer.disconnect();return writes;});assert.equal(stable,0,'idle coach must not continuously re-layout');report.checks.push({height,idleStyleWrites:stable});
   await page.getByRole('button',{name:'튜토리얼 메뉴',exact:true}).tap();await expect(page.locator('#guided-skip')).toBeVisible();await page.getByRole('button',{name:'튜토리얼 메뉴 닫기',exact:true}).tap();await expect(page.locator('dialog[open]')).toHaveCount(0);await context.close();context=null;
  }
 }
 if(process.argv.includes('--interrupts')) {
  // Existing legacy helper keeps its real score gates. Only the visible menu entry moved.
  context=await browser.newContext({viewport:{width:1366,height:768}});page=await context.newPage();page.setDefaultTimeout(18000);page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto(base+'?debug=1');await page.evaluate(async()=>{const {RunController}=await import('/tests/helpers/legacy-0121-controller.js'),{LocalStore}=await import('/src/services/localStore.js'),{registry}=await import('/src/data/language/index.js');const store=new LocalStore({registry});await store.init();const profile=await store.createProfile('구 정책 실습'),c=new RunController({profile});if(!c.dispatch({type:'NEW_RUN',config:{seed:'legacy.guided.017'}}).ok||!c.dispatch({type:'START_BATTLE'}).ok)throw Error('legacy setup');await store.saveRun(profile.playerId,1,c.getState());});
  await page.reload();await page.getByRole('button',{name:'불러오기',exact:true}).click();await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();await page.locator('#guided-confirm').waitFor();
  let restarted=false;try {await playGuided(page,{onGate:async step=>{if(step!==26)return;const before=await page.evaluate(()=>__SB_DEV__.getState());await page.getByRole('button',{name:'튜토리얼 메뉴',exact:true}).click();await page.locator('#guided-restart').click();await page.getByRole('button',{name:'다시 시작',exact:true}).click();await page.locator('[data-tutorial-step="1"]').waitFor();const after=await page.evaluate(()=>__SB_DEV__.getState());assert.equal(after.tutorialSession.attempt,before.tutorialSession.attempt+1);assert.equal(after.combat.enemyState.hp,77);assert.equal(after.economy.gold,0);assert.equal(after.combat.pendingAttackId,null);restarted=true;throw Error('EXPECTED_RESTART');}});}catch(error){assert.equal(error.message,'EXPECTED_RESTART');}
  assert.ok(restarted);report.checks.push({legacyScoreGateRestart:'PASS'});
  const beforeSkip=await page.evaluate(()=>__SB_DEV__.getState());await page.getByRole('button',{name:'튜토리얼 메뉴',exact:true}).click();await page.locator('#guided-skip').click();await page.getByRole('button',{name:'취소',exact:true}).click();assert.deepEqual(await page.evaluate(()=>__SB_DEV__.getState()),beforeSkip);
  await page.getByRole('button',{name:'튜토리얼 메뉴',exact:true}).click();await page.locator('#guided-skip').click();await page.getByRole('button',{name:'건너뛰기',exact:true}).click();await page.waitForFunction(()=>!__SB_DEV__.getState().tutorialSession.active);const normal=await page.evaluate(()=>__SB_DEV__.getState());assert.equal(normal.activeCardIds.length,28);assert.equal(normal.economy.gold,0);assert.equal(normal.combat.enemyState.hp,77);assert.equal(normal.combat.turnsRemaining,6);assert.equal(normal.combat.exchangesRemaining,4);await expect(page.locator('.guided-coach,.guided-spotlight,.guided-arrow,.guided-destination,.drag-ghost')).toHaveCount(0);report.checks.push({cancelAndSkip:'PASS',normalCards:28,reward:0});await context.close();
  context=await browser.newContext({viewport:{width:844,height:310},hasTouch:true,isMobile:true});page=await context.newPage();page.setDefaultTimeout(18000);await page.goto(base+'?debug=1');await page.locator('#player-name').fill('중단 확인');await page.locator('#start-run').tap();await page.locator('#start-battle').tap();await page.locator('#guided-confirm').tap();await page.locator('[data-card-id="tutorial.021.00"] .card-body').tap();await page.getByRole('button',{name:'튜토리얼 메뉴',exact:true}).tap();await page.locator('#guided-exit').tap();await page.getByRole('button',{name:'튜토리얼 나가기',exact:true}).tap();await page.locator('#start-run').waitFor();await expect(page.locator('.guided-coach,.guided-spotlight,.guided-arrow,.guided-destination,.drag-ghost')).toHaveCount(0);assert.equal(await page.evaluate(()=>__SB_DEV__.getProfile().guidedTutorialCompletedVersion),undefined);report.checks.push({touchExitWithoutCompletion:'PASS'});
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';
} catch(error) {report.status='FAIL';report.failure=error.stack;await page?.screenshot({path:out+'/failure.png'});report.failedState=await page?.evaluate(()=>({step:__SB_DEV__?.getState()?.tutorialSession?.step,hand:document.querySelector('.hand-cards')?.outerHTML}));console.error(error);process.exitCode=1;}
finally {await context?.close();await browser.close();await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks.length,errors:report.errors}));}
