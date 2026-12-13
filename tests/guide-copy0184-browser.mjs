/** Assigned committed display states; no natural campaign or physical-device claim. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/',out=process.env.SB_GUIDE0184_OUT??'.local-validation/v0184/guides';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),report={scope:'Assigned read-only UI states and native clicks/keyboard; physical touch/audio NOT RUN',checks:[],captures:[],errors:[],rankingRequests:0,rankingUrls:[]};
let context,page;
const unchanged=async before=>assert.equal(await page.evaluate(()=>JSON.stringify(q.c.getState())),before,'guide/sound presentation must preserve cards, state and RNG');
const close=async()=>{await page.locator('dialog[open] .dialog-header button').click();await expect(page.locator('dialog')).toHaveCount(0);};
async function check(name,fn){try{report.checks.push({name,status:'PASS',evidence:await fn()});console.log('PASS',name);}catch(e){report.checks.push({name,status:'FAIL',error:e.stack});console.error('FAIL',name,e.message);await page.screenshot({path:out+'/failure-'+report.checks.length+'.png'});}}
try{
 for(const [width,height,touch]of [[1440,900,false],[1024,768,true],[844,390,true],[390,690,true]]){
  await context?.close();context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});page=await context.newPage();page.setDefaultTimeout(8000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(/^(?:firestore|identitytoolkit|securetoken)\.googleapis\.com$|\.firebaseio\.com$/.test(new URL(r.url()).hostname)){report.rankingRequests++;report.rankingUrls.push(r.url());}});
  await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
  await page.evaluate(()=>{q.assigned=function(stage,index){const s=this.c.getState(),enemy=this.getEncounter(stage,index,s.version,s.playFeedbackPolicy);enemy.maxHp=enemy.hp;s.progress={...s.progress,stageId:stage,roundIndex:index,battleNumber:enemy.battleNumber};s.combat.enemyState=enemy;
   if(enemy.bossMechanic?.id==='FINALE_DEEP'){s.runes.slotLimit=4;s.runes.orderedInstanceIds=['qa.r1','qa.r2','qa.r3','qa.r4'];s.runes.instances=Object.fromEntries(['rune.sv','rune.svc','rune.svo','rune.svoo'].map((runeId,i)=>['qa.r'+(i+1),{instanceId:'qa.r'+(i+1),runeId,level:2}]));Object.assign(enemy.bossMechanic,{orderedSealTargets:[s.runes.instances['qa.r1'],s.runes.instances['qa.r2']],completedRuneSeals:0,sealedRuneInstanceId:'qa.r1',activeTask:{type:'TENSE',target:'PRESENT_PERFECT'},pendingNextRuneSeal:false,sealedWordIds:s.combat.handIds.slice(0,2),sealedForTurnIndex:s.combat.turnIndex});}
   this.c._state=s;this.show();};q.assigned('stage.final',1);});
  await check(`${width}x${height} independent target/boss buttons and confirmed Deep task`,async()=>{
   const before=await page.evaluate(()=>JSON.stringify(q.c.getState()));
   const target=page.getByRole('button',{name:'목표 문법',exact:true}),boss=page.getByRole('button',{name:'보스 공략',exact:true});
   await expect(target).toBeVisible();await expect(boss).toBeVisible();
   const a=await target.boundingBox(),b=await boss.boundingBox(),intersection=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
   assert.equal(intersection,0,'target and boss hit rectangles must be independent');
   await target.click();await expect(page.locator('dialog[open]')).not.toContainText(/(?:^|\s)00?(?:$|\s)/);await expect(page.locator('.lesson-directive')).toContainText('현재완료');await expect(page.locator('.target-example')).toHaveText('I have seen you.');await expect(page.locator('dialog[open]')).not.toContainText(/공격 룬 봉인|룬 해방|지역 보너스 없음/);await unchanged(before);await close();
   await boss.click();await expect(page.locator('.boss-guide-mechanism')).toContainText('주절을 현재완료로 만드세요.');await expect(page.locator('.boss-guide')).toContainText('조건을 만족하면 그 룬도 발동합니다.');await expect(page.locator('.boss-guide')).toContainText('룬이 풀리는 공격의 점수가 1.25배');await expect(page.locator('.boss-guide')).toContainText('다음 봉인은 다음 턴부터');await expect(page.locator('.boss-guide-actions button')).toBeInViewport();
   if(width===390){await page.screenshot({path:out+'/deep-guide-390x690.png'});report.captures.push('deep-guide-390x690.png');}
   await page.getByRole('button',{name:'확인',exact:true}).click();await unchanged(before);
   return {target:a,boss:b,intersection,stateAndRngUnchanged:true};
  });
  await check(`${width}x${height} preparation hides future tasks and sound icon stays operable`,async()=>{
   const before=await page.evaluate(()=>JSON.stringify(q.c.getState()));
   await page.evaluate(async()=>{q.view?.cleanup();const {renderBetween}=await import('/src/ui/progression.js');q.prepCleanup=renderBetween(q.root,q.c.getState(),{encounterIndex:1,onNext(){throw Error('unexpected next');},onSaves(){throw Error('unexpected save');}});});
   await expect(page.locator('.preparation-guide')).not.toContainText(/지역 보너스: 없음|형태: 공격 룬|전투 시작 후 과제 표시/);
   await page.getByRole('button',{name:'보스 공략',exact:true}).click();await expect(page.locator('.boss-guide-current')).toHaveCount(0);await expect(page.locator('.boss-guide-examples')).toHaveCount(0);await expect(page.locator('.boss-guide')).toContainText('최대 두 개');await close();await unchanged(before);
   const sound=page.locator('.sound-toggle');await expect(sound).toHaveAttribute('aria-label',/소리 설정 열기 · 음소거/);await expect(sound).toHaveAttribute('title',/소리 설정 열기/);assert.match((await sound.textContent()).trim(),/^[🔇🔊🔈]+$/u);
   await sound.focus();await expect(sound).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('.sound-dialog')).toBeVisible();await expect(page.getByRole('slider',{name:'배경음',exact:true})).toBeVisible();await close();await unchanged(before);
   await page.evaluate(()=>{q.prepCleanup?.();q.assigned('stage.final',2);});await expect(page.getByRole('button',{name:'보스 공략',exact:true})).toHaveCount(0);assert.doesNotMatch((await page.locator('.battle-target-guide').allTextContents()).join(' '),/지역 보너스 없음|지역 보너스 · 없음/);
   return {futureTasksNotDisplayed:true,soundKeyboardOpen:true,mechaniclessGuideAbsent:true,stateAndRngUnchanged:true};
  });
 }
}catch(e){report.errors.push(e.stack);}finally{
 await context?.close();await browser.close();report.status=report.errors.length||report.rankingRequests||report.checks.some(c=>c.status==='FAIL')?'FAIL':'PASS';await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks.length,errors:report.errors,rankingRequests:report.rankingRequests}));if(report.status==='FAIL')process.exitCode=1;
}
