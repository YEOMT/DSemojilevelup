/** Chromium event and gesture regression. No real OS callout or mobile keyboard claim. */
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {base,settle} from './helpers/battle024.js';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.env.SB_SURFACE_OUT??'.local-validation/v024/surfaces';
await mkdir(out,{recursive:true});
const checks=[],errors=[];
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
async function verify(mobile){
 const viewport=mobile?{width:390,height:844}:{width:1440,height:900};
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
 const page=await context.newPage(),cdp=await context.newCDPSession(page);
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 async function swipe(x,y,distance){
  await touch('touchStart',x,y);
  for(let i=1;i<=10;i++){await touch('touchMove',x,y-distance*i/10);await page.waitForTimeout(16);}
  await touch('touchEnd');await page.waitForTimeout(100);
 }
 async function policy(label,selector,{copy=false,boot=false}={}){
  const node=page.locator(selector).first();
  await node.waitFor({state:label==='brand'&&mobile?'attached':'visible'});
  const r=await node.evaluate(n=>{
   const events={};
   for(const type of ['contextmenu','selectstart','dragstart','copy','paste']){
    const e=new Event(type,{bubbles:true,cancelable:true});
    n.dispatchEvent(e);events[type]=e.defaultPrevented;
   }
   const css=getComputedStyle(n);
   return {visible:!!n.getClientRects().length,select:css.userSelect,touch:css.touchAction,draggable:n.draggable,events};
  });
  checks.push({width:viewport.width,label,...r});
  if(label!=='brand'||!mobile)assert.ok(r.visible,label+' visibility');
  assert.equal(r.select,copy?'text':'none',label+' selection');
  assert.equal(r.events.contextmenu,!copy,label+' menu');
  if(!boot)assert.equal(r.events.selectstart,!copy,label+' native select');
  if(!copy&&await node.evaluate(n=>n.matches('img,.brand-small')))assert.equal(r.draggable,false,label+' drag');
  if(copy){assert.equal(r.events.copy,false);assert.equal(r.events.paste,false);}
  return node;
 }
 async function tryGestures(label,selector,{card=false,boot=false,background=false}={}){
  const n=await policy(label,selector,{boot});
  if(!background)await n.scrollIntoViewIfNeeded();
  const point=await n.evaluate((node,background)=>{
   const r=node.getBoundingClientRect();
   if(background){
    for(let y=100;y<innerHeight-40;y+=25)for(let x=12;x<innerWidth-10;x+=27){
     const target=document.elementFromPoint(x,y);
     if(target?.closest('#app')&&!target.closest('button,input,summary,select,fieldset,a,label,[role=button]')&&
      (target.matches('main,footer,.hero,.result-page,#app')||target.classList.contains('scene-backdrop')))return {x,y,hit:target.className||target.tagName};
    }
    throw Error('No clear background surface');
   }
   const x=r.x+r.width/2,y=r.y+r.height/2;
   return {x,y,hit:document.elementFromPoint(x,y)?.className};
  },background);
  checks.at(-1).point=point;
  const {x,y}=point;
  const zoom=()=>page.evaluate(()=>visualViewport.scale),before=await zoom();
  if(mobile){
   for(let i=0;i<4;i++)await page.touchscreen.tap(x,y);
   if(card)await page.evaluate(()=>{q.reset();q.show();});
   await touch('touchStart',x,y);await page.waitForTimeout(1050);await touch('touchEnd');
   if(card)await page.evaluate(()=>{q.reset();q.show();});
   await swipe(x,y,Math.min(y-6,45));
   assert.equal(await zoom(),before,label+' tap zoom');
  }else{
   await page.mouse.dblclick(x,y);
   if(card)await page.evaluate(()=>{q.reset();q.show();});
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+20,y+3,{steps:5});await page.mouse.up();
  }
  if(!boot)await settle(page);
  assert.equal(await page.evaluate(()=>getSelection().toString()),'',label+' selection');
  assert.equal(await page.locator('.drag-ghost').count(),0,label+' ghost');
  console.log(viewport.width,label,point.hit||'background');
 }
 // Suspend only the ESM entry to exercise the actual short-lived boot markup.
 let release;
 const gate=new Promise(resolve=>{release=resolve;});
 const safeguard=setTimeout(release,10000);
 await page.route('**/src/main.js*',async route=>{await gate;await route.continue();});
 try{
  await page.goto(base+'#lobby',{waitUntil:'commit'});
  await tryGestures('loading','.boot-message',{boot:true});
 }finally{clearTimeout(safeguard);release();}
 await page.locator('#start-run').waitFor();
 await page.locator('.scene-backdrop[data-ready=true]').waitFor({state:'attached'});
 await tryGestures('opening background','.scene-backdrop',{background:true});
 await tryGestures('lobby title','.hero h1');
 await policy('brand','.lobby-topbar a.brand-small');
 await policy('difficulty','#vocabulary-mode .vocabulary-segments span');
 const name=await policy('traveler name','#player-name',{copy:true});
 await name.focus();
 await cdp.send('Input.imeSetComposition',{text:'한글',selectionStart:2,selectionEnd:2});
 await cdp.send('Input.insertText',{text:'한글'});
 assert.equal(await name.inputValue(),'한글');
 await page.keyboard.press('Control+a');await page.keyboard.press('Control+c');
 await page.keyboard.press('End');await page.keyboard.press('Control+v');
 assert.equal(await name.inputValue(),'한글한글');
 await page.locator('.seed-details summary').click();
 await policy('seed','#run-seed',{copy:true});
 await page.locator('.lobby-settings').click();
 await tryGestures('settings popup','dialog[open] .dialog-header h2');
 await page.keyboard.press('Escape');
 await page.locator('dialog[open]').waitFor({state:'detached'});
 // Non-game probes test the opt-in boundaries without adding player controls.
 await page.evaluate(()=>{
  const box=document.createElement('div');
  box.id='copy-test';box.textContent='copy';box.dataset.allowCopy='';
  document.querySelector('#app').append(box);
 });
 await policy('opt-in copy','#copy-test',{copy:true});
 await page.evaluate(()=>document.querySelector('#copy-test').remove());
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  const state=q.c.getState();
  window.step={state,ui:await import('/src/ui/progression.js'),overlays:await import('/src/ui/overlays.js')};
 });
 await tryGestures('battle word','.hand-cards .word-card:not([hidden]) .card-word',{card:true});
 await page.evaluate(()=>{q.reset();q.show();step.overlays.openDictionary(step.state);});
 const search=await policy('dictionary search','dialog input[type=search]',{copy:true});
 await search.fill('be');assert.equal(await search.inputValue(),'be');await search.clear();
 if(mobile){
  const dialogBody=page.locator('.dialog-body'),box=await dialogBody.boundingBox();
  await swipe(box.x+box.width/2,box.y+box.height*.85,160);
  const scroll=await page.evaluate(()=>Math.max(...[...document.querySelectorAll('.dialog-body,.dictionary-grid')].map(n=>n.scrollTop)));
  assert.ok(scroll>0,'dictionary finger scroll');
  checks.at(-1).scroll=scroll;
 }
 await page.keyboard.press('Escape');
 await page.evaluate(()=>step.overlays.openRecords(q.c.getProfile(),step.state));
 await policy('records','dialog[open] .dialog-header h2');
 for(const key of ['grammar','runes']){
  await page.locator('#records-'+key).click();
  await policy(key+' catalog','#records-'+key+'-panel');
 }
 await page.keyboard.press('Escape');
 await page.evaluate(async()=>{
  const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
  openHallOfFame({getStatus:async()=>({state:'UNCONFIGURED'}),getOwnBest:async()=>null},{profile:{playerId:'qa'}});
 });
 await policy('ranking','.hall-connection');
 await page.keyboard.press('Escape');
 await page.evaluate(async()=>{
  const {openTutorialPractice}=await import('/src/ui/tutorial.js');
  step.practice=openTutorialPractice(q.root);
 });
 await tryGestures('practice dialogue','.practice-overlay .guided-copy p');
 await page.evaluate(()=>{step.practice.close();q.view.cleanup();step.clean=step.ui.renderIntro(q.root,{...step.state,status:'STAGE_INTRO'},{});});
 await policy('entry','.intro-page h1');
 await page.evaluate(async()=>{
  step.clean?.();
  const {createRewardOffer}=await import('/src/game/rewards.js');
  const state=structuredClone(step.state);
  state.reward=createRewardOffer(state,q.c.getProfile());state.status='REWARD';
  step.clean=step.ui.renderReward(q.root,state,{command:cmd=>q.c.dispatch(cmd)});
 });
 await policy('reward','dialog[open] .dialog-header h2');
 await page.evaluate(async()=>{
  step.clean?.();document.querySelectorAll('dialog[open]').forEach(n=>n.close());
  const {assignedCorridor}=await import('/tests/helpers/corridor-state.js');
  const {renderShop}=await import('/src/ui/shop.js');
  const {c}=assignedCorridor({version:'0.14.0',entry:true,seed:'input.024'});
  step.clean=renderShop(q.root,c.getState(),{command:cmd=>c.dispatch(cmd)});
 });
 await policy('shop','.shop-item');
 await page.evaluate(()=>{step.clean?.();step.ui.renderResult(q.root,{...step.state,status:'DEFEAT'},{});});
 await page.locator('.scene-backdrop[data-ready=true]').waitFor({state:'attached'});
 await tryGestures('defeat image','.scene-backdrop',{background:true});
 await page.evaluate(async()=>{
  const {renderEnding}=await import('/src/ui/ending.js');
  step.clean=renderEnding(q.root,{state:step.state,durations:{fade:5,dark:30000}});
 });
 await tryGestures('ending dialogue','.ending-prelude');
 await page.evaluate(()=>step.clean());
 await context.close();
}
try{
 await verify(true);
 await verify(false);
 assert.deepEqual(errors,[]);
 console.log('PASS',checks.length);
}finally{
 await writeFile(out+'/report.json',JSON.stringify({checks,errors},null,2));
 await browser.close();
}
