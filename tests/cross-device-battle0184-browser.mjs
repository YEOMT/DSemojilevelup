/** Assigned physical card states, actual help/order/card commands; not a natural run. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/',out=process.env.SB_BATTLE0184_OUT??'.local-validation/v0184/battle-layout';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']}),report={scope:'Registered physical cards in designated combat; live controller commands and actual hit targets.',rows:[],errors:[],rankingRequests:[],notRun:['Physical iOS/Android touch, installed PWA, listening']};
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
const all=[[1920,1080],[1440,900],[1280,720],[1366,1024],[1180,820],[1024,768],[1024,600],[932,430],[844,390],[844,310],[667,375],[390,690]];
const cases=process.env.SB_BATTLE0184_WIDTH?all.filter(([w,h])=>`${w}x${h}`===process.env.SB_BATTLE0184_WIDTH):process.env.SB_BATTLE0184_SCOPE==='landscape'?all.filter(([w,h])=>w<1000&&w>h):all;
let page;
try{for(const [width,height] of cases){
 const landscape=width<1000&&width>height,portrait=height>width;
 const context=await browser.newContext({viewport:{width,height},hasTouch:width<1400,isMobile:width<1000});page=await context.newPage();page.setDefaultTimeout(7000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==new URL(base).origin&&/firestore|firebaseio|hall-of-fame|leaderboard/.test(r.url()))report.rankingRequests.push(r.url());});
 await page.goto(base+'?debug=1#lobby',{waitUntil:'domcontentloaded',timeout:30000});await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
 await page.addStyleTag({content:'.monster-art-motion{animation:none!important}'});
 await page.evaluate(async()=>{
  const {renderCombat}=await import('/src/ui/combat.js'),{monsterViewFor}=await import('/src/ui/monsterArt.js');
  q.show=function(){this.view=renderCombat(this.root,this.c.getState(),{previous:this.view,command:c=>this.command(c),openOverlay:()=>{}});};
  q.assign=(count=4,boss=false)=>{q.reset();const s=q.c.getState();s.combat.sentenceSlots=s.activeCardIds.slice(0,count).map(cardInstanceId=>({cardInstanceId,selection:null}));s.combat.handIds=s.activeCardIds.slice(count,Math.min(count+10,28));s.combat.drawIds=s.activeCardIds.slice(count+10);s.combat.discardIds=[];s.runes.slotLimit=4;const ids=['rune.longSentence','rune.perfectSentence','rune.svo','rune.svc'];s.runes.orderedInstanceIds=ids;s.runes.instances=Object.fromEntries(ids.map(id=>[id,{instanceId:id,runeId:id,level:2}]));if(boss){s.progress={stageId:'stage.02',roundIndex:3,battleNumber:7};s.combat.enemyState=q.getEncounter('stage.02',3,s.version);}q.c._state=s;q.show();};
  q.measure=()=>{const r=n=>n?.getBoundingClientRect().toJSON(),sel=s=>r(document.querySelector(s));return{stage:sel('.enemy-area'),monster:monsterViewFor(document.querySelector('.enemy-avatar'))?.visibleRect(),left:sel('.enemy-tactics'),right:sel('.enemy-info'),resources:sel('.mobile-resources'),guide:sel('.battle-target-guide'),board:sel('.combat-sentence'),runePanel:sel('.rune-panel'),runes:[...document.querySelectorAll('.rune-slot')].map(n=>({box:r(n),art:r(n.querySelector('.rune-art')),info:r(n.querySelector('.rune-info'))})),boardCards:[...document.querySelectorAll('.combat-sentence .word-card')].map(r),handCards:[...document.querySelectorAll('.hand-cards>.word-card:not([hidden])')].map(r),columns:Number(document.querySelector('.combat-sentence').dataset.columns),prepare:sel('.prepare-button'),attack:sel('#attack-submit'),clear:sel('#clear-sentence'),discard:sel('#discard-selected'),actions:[...document.querySelectorAll('.core-actions>button:not([hidden])')].map(n=>n.textContent)};};q.assign();
 });
 await page.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]'));await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(100);
 const normal=await page.evaluate(()=>q.measure());report.current={width,height,normal};
 assert.deepEqual(normal.actions,['턴 넘기기','공격','카드 버리기']);
 assert.ok(normal.prepare.right<=normal.attack.x+.5&&normal.attack.right<=normal.discard.x+.5);
 assert.ok(Math.abs(normal.attack.x+normal.attack.width/2-width/2)<2);
 assert.ok(normal.clear.width>0&&normal.clear.height>0);
 if(landscape){assert.equal(normal.runes.length,4);assert.ok(normal.runePanel.y>=normal.resources.bottom);assert.ok(normal.guide.y>=normal.right.y);assert.equal(normal.runePanel.x>=normal.left.x,true);assert.ok(normal.clear.right<=normal.board.x+.5&&normal.attack.y>=normal.board.bottom-.5);assert.ok(Math.abs(normal.monster.left+normal.monster.width/2-(normal.stage.x+normal.stage.width/2))<15,'actual body near whole-stage center');assert.ok(normal.clear.x>=0);for(const rune of normal.runes){assert.ok(rune.art.width>=24);assert.ok(rune.box.bottom<=normal.runePanel.bottom+1);}}
 if([[1440,900],[844,390],[390,690]].some(([w,h])=>w===width&&h===height))await page.screenshot({path:out+`/battle-${width}x${height}.png`});
 // Both guides must be separate hit targets, including a real mechanic boss.
 await page.evaluate(()=>q.assign(4,true));await page.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]'));await page.waitForTimeout(50);
 const guides=await page.locator('.battle-guide-actions > button').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().toJSON()));assert.equal(guides.length,2);assert.equal(overlap(...guides),0);
 const beforeHelp=await page.evaluate(()=>JSON.stringify(q.c.getState()));await page.locator('.target-grammar').click();await expect(page.locator('dialog[open]')).toContainText('4형식');await page.keyboard.press('Escape');await page.locator('.boss-guide-button').click();await expect(page.locator('dialog[open]')).toContainText('장막');await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),beforeHelp);
 if(width===1440)await page.screenshot({path:out+'/boss-guides-1440.png'});
 if(landscape){await page.locator('.rune-order-toggle').first().tap();await page.locator('.rune-down').first().tap();assert.equal(await page.evaluate(()=>q.c.getState().runes.orderedInstanceIds[1]),'rune.longSentence');await page.locator('.rune-info').first().tap();await expect(page.locator('dialog[open]')).toContainText('Lv.2');await page.keyboard.press('Escape');}
 if(landscape){
  await page.evaluate(()=>{q.assign(4);const s=q.c.getState();s.progress={stageId:'stage.final',roundIndex:1,battleNumber:49};s.combat.enemyState=q.getEncounter('stage.final',1,s.version);Object.assign(s.combat.enemyState.bossMechanic,{orderedSealTargets:s.runes.orderedInstanceIds.slice(0,2).map(id=>s.runes.instances[id]),completedRuneSeals:0,sealedRuneInstanceId:s.runes.orderedInstanceIds[0],activeTask:{type:'TENSE',target:'PRESENT_PERFECT'},pendingNextRuneSeal:false,sealedWordIds:s.combat.handIds.slice(0,2)});q.c._state=s;q.show();});
  await page.waitForTimeout(70);await expect(page.locator('.battle-target-guide .region-bonus-line')).toHaveCount(0);
  const status=await page.locator('.boss-status-compact').boundingBox(),info=await page.locator('.enemy-info').boundingBox();assert.ok(status.y>=info.y&&status.y+status.height<=info.y+info.height+.5,'live Deep status visible');
  await page.locator('.boss-guide-button').tap();await expect(page.locator('dialog[open]')).toContainText('딥 스트럭처');await page.keyboard.press('Escape');
  if(width===844&&height===390){
   const state=await page.evaluate(()=>JSON.stringify(q.c.getState()));await page.evaluate(()=>{q.monsterNode=document.querySelector('.enemy-avatar');q.runeNode=document.querySelector('[data-rune-instance-id]');});
   await page.setViewportSize({width:390,height:690});await page.waitForTimeout(90);assert.equal(await page.evaluate(()=>document.documentElement.dataset.portrait),'true');await expect(page.locator('.portrait-info-band .rune-panel')).toBeVisible();
   await page.setViewportSize({width,height});await page.waitForTimeout(90);assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),state);assert.equal(await page.evaluate(()=>q.monsterNode===document.querySelector('.enemy-avatar')&&q.runeNode===document.querySelector('[data-rune-instance-id]')),true);await expect(page.locator('.enemy-tactics .rune-panel')).toBeVisible();
  }
 }

 await page.evaluate(()=>q.assign(24));await page.waitForTimeout(50);const full=await page.evaluate(()=>q.measure());
 if(landscape){assert.ok([8,10].includes(full.columns));const tops=[...new Set(full.boardCards.map(r=>Math.round(r.y)))];const completeRows=tops.filter(y=>full.boardCards.filter(r=>Math.round(r.y)===y).every(r=>r.y>=full.board.y-.5&&r.bottom<=full.board.bottom+.5)).length;assert.ok(completeRows>=(height<340?1:2),`${width}x${height} has ${completeRows} full rows`);full.completeRows=completeRows;}
 if(width===844&&height===390)await page.screenshot({path:out+'/board-24-844x390.png'});
 const last=page.locator('.combat-sentence .word-card').last();await last.scrollIntoViewIfNeeded();await last.locator('.card-body').click();await expect(page.locator('.combat-sentence .word-card')).toHaveCount(23);
 // Real prepare keeps existing words and advances exactly once; clear uses hand capacity.
 if(width===1440||width===844&&height===390){await page.evaluate(()=>q.assign(4));const before=await page.evaluate(()=>q.c.getState());await page.locator('.prepare-button').click();const after=await page.evaluate(()=>q.c.getState());assert.equal(after.combat.turnsRemaining,before.combat.turnsRemaining-1);assert.deepEqual(after.combat.sentenceSlots,before.combat.sentenceSlots);if(width===1440){await page.evaluate(()=>{const s=q.c.getState();s.combat.drawIds.push(...s.combat.handIds.splice(-3));q.c._state=s;q.show();});await page.locator('#clear-sentence').click();assert.equal(await page.evaluate(()=>q.c.getState().combat.sentenceSlots.length),1);}}
 report.rows.push({width,height,normal,guides,full});await context.close();console.log('PASS',width,height,'guide clicks/actions/runes/24-card access');
 }assert.deepEqual(report.errors,[]);assert.deepEqual(report.rankingRequests,[]);report.status='PASS';
}catch(e){report.status='FAIL';report.failure=e.stack;if(page&&!page.isClosed())await page.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}
finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
