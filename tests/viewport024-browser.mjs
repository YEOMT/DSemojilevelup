/** Resize an active, non-empty board. Window and standalone emulation are separate. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {boot,scene,measure,settle} from './helpers/battle024.js';
import {visibleArea,withVisibleArea} from './helpers/link-viewport-browser.js';
const b=await chromium.launch();
try{
 const errors=[];
 const open=async(width,height,touch,scale=1,standalone=false)=>{
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:scale});
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  if(standalone)await p.addInitScript(()=>{
   const original=window.matchMedia.bind(window);
   window.matchMedia=q=>q==='(display-mode: standalone)'?original('all'):original(q);
  });
  await boot(p);return p;
 };
 const desktop=await open(2048,1243,false);
 await desktop.evaluate(()=>{
  q.reset();const s=q.c.getState();
  const ids=['hard','i','game','be','go','a'].map((key,i)=>{
   const id='hand.'+i;
   s.activeCardIds.push(id);s.cardInstances[id]={instanceId:id,cardDefId:'card.'+key,polishLevel:0,specialEffectId:null};
   return id;
  });
  s.combat.drawIds.push(...s.combat.handIds);s.combat.handIds=ids;
  q.c._state=s;q.show();
 });
 await settle(desktop);
 const size=async()=> (await desktop.evaluate(measure)).size;
 const first=await size();
 for(let cycle=0;cycle<2;cycle++){
  for(const id of [1,3,4])await desktop.locator('.hand-cards [data-card-id="hand.'+id+'"] .card-body').click();
  await settle(desktop);
  assert.equal(await desktop.locator('.combat-sentence .word-card').count(),3);
  assert.deepEqual(await size(),first);
  await desktop.locator('.game-header .fullscreen-toggle').click();
  await desktop.waitForFunction(()=>!!document.fullscreenElement);
  await desktop.setViewportSize({width:2048,height:1280});await settle(desktop);
  const full=await size();
  await desktop.locator('#clear-sentence').click();await settle(desktop);
  assert.equal(await desktop.locator('.hand-cards .word-card:not([hidden])').count(),6);
  assert.deepEqual(await size(),full);
  await desktop.locator('.game-header .fullscreen-toggle').click();
  await desktop.waitForFunction(()=>!document.fullscreenElement);
  await desktop.setViewportSize({width:2048,height:1243});await settle(desktop);
  assert.deepEqual(await size(),first);
  console.log('PASS window/fullscreen 6→3→6',cycle+1,first,full);
 }
 await desktop.close();
 const phone=await open(390,844,true,2);
 await scene(phone,{count:12,board:3,comma:true});
 await phone.locator('.hand-cards .card-select').first().tap();
 const state=await phone.evaluate(()=>q.c.getState());
 await phone.locator('.rune-title button').tap();
 await phone.locator('dialog[open]').waitFor();
 for(const [width,height] of [[844,390],[390,725],[820,1180],[1180,820],[768,1024],[1023,768],[1024,768],[1025,768],[390,844]]){
  await phone.setViewportSize({width,height});await settle(phone);
  const m=await phone.evaluate(measure);
  assert.equal(await phone.locator('dialog[open]').count(),1);
  assert.equal(await phone.locator('.hand-cards .card-select[aria-pressed=true]').count(),1);
  assert.equal(await phone.locator('.combat-sentence .word-card').count(),3);
  assert.equal(await phone.locator('.drag-ghost').count(),0);
  assert.equal(m.layout,width>=1024?'touch':'phone');
  assert.ok(m.hand[1]+m.hand[3]<=height+1,'visible hand '+[width,height]);
  assert.deepEqual(await phone.evaluate(()=>q.c.getState()),state);
  console.log('PASS open dialog',width,height,m.size,m.capacity);
 }
 await phone.locator('dialog[open]').getByRole('button',{name:/닫기/}).tap();
 await phone.locator('dialog[open]').waitFor({state:'hidden'});
 await withVisibleArea(phone,async()=>{
  await phone.evaluate(()=>document.documentElement.style.setProperty('--safe-bottom','20px'));
  await visibleArea(phone,725);await settle(phone);
  const m=await phone.evaluate(measure);
  assert.ok(m.hand[1]+m.hand[3]<=706);
  await phone.locator('.card-pager >button').last().tap();
  assert.equal(await phone.locator('.hand-cards').getAttribute('data-page'),'1');
  await phone.locator('.card-pager >button').first().tap();
  assert.equal(await phone.locator('.hand-cards .card-select[aria-pressed=true]').count(),1);
  console.log('PASS chrome + safe inset',m.hand);
 });
 await phone.close();
 const layouts=[];
 for(const [dpr,touch,app]of [[1,false,false],[1,true,false],[1.25,false,false],[2,true,true]]){
  const p=await open(1796,1005,touch,dpr,app);
  await scene(p,{stage:4,round:4,board:3});
  const m=await p.evaluate(measure);
  layouts.push([m.size,m.portions,m.action,m.zone]);
  assert.equal(await p.locator('.game-header .fullscreen-toggle').isVisible(),!app);
  console.log('PASS DPR/app',dpr,touch,app,layouts.at(-1));await p.close();
 }
 for(const layout of layouts)assert.deepEqual(layout,layouts[0]);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
