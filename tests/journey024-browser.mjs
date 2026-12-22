/** Vite, local profile only. Real UI inputs. The guide, rewards, deck and draws are not injected. */
import {chromium,expect} from '@playwright/test';
import {rankPlayableCandidates} from '../tools/simulate-runs.js';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const out='.local-validation/v024/journey';
await mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],trace=[];
const practice=process.argv.includes('--practice');
const page=await browser.newPage({viewport:practice?{width:390,height:844}:{width:1366,height:768},hasTouch:practice,isMobile:practice,serviceWorkers:'block'});
page.setDefaultTimeout(25000);
await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
page.on('pageerror',e=>errors.push(e.message));
const loc=s=>page.locator(s),btn=name=>page.getByRole('button',{name,exact:true});
const press=target=>practice?target.tap():target.click(),click=s=>press(loc(s));
const read=()=>page.evaluate(()=>__SB_DEV__.getState());
async function shot(label){
 if(!label.includes('failure')){
  await loc('.scene-backdrop[data-ready=true]').first().waitFor({state:'attached'});
  if(label==='04-resumed')await loc('.enemy-avatar img[data-ready=true]').first().waitFor({state:'attached'});
  await page.waitForTimeout(450); // Give the decoded CSS background time to paint before capture.
 }
 await page.screenshot({path:out+'/'+label+'.jpg',quality:84});
}
async function guide(){
 const card=(index,part='.card-body')=>click('[data-card-id="tutorial.021.'+String(index).padStart(2,'0')+'"] '+part);
 const ack=()=>click('#guided-confirm');
 await ack();await card(0);await card(1);
 await expect(loc('.guided-copy')).toContainText('music을 누르세요.');
 await card(2);await card(0);await card(0,'.card-select');await click('#discard-selected');
 await card(6);await click('#guided-move');await click('#attack-submit');
 await loc('[data-tutorial-step="13"]').waitFor();
 await expect(loc('.guided-copy')).toContainText('She likes music.');await ack();
 for(const i of [7,8,9])await card(i);
 await click('.prepare-button');await click('#guided-insert');await card(10,'.form-button');
 if(practice)await page.screenshot({path:out+'/practice-form.jpg',quality:84});
 await click('dialog[open] .guided-form-target[data-form-id="form.run.third"]');
 await click('#attack-submit');await loc('[data-tutorial-step="31"]').waitFor();await ack();
}
async function attack(candidate){
 for(const {cardInstanceId:id,selection} of candidate.slots){
  const css='[data-card-id="'+id+'"]';
  const next=loc('.hand-cards '+css+' .card-body');
  if(!await next.isVisible())await btn('다음 손패 페이지').click();
  await next.click();
  const form=loc('.combat-sentence '+css+' .form-button');
  if(await form.count()){
   await form.click();
   await click('dialog[open] [data-form-aliases~="'+selection.formId+'"]');
  }
 }
 const before=await read();
 assert.deepEqual(before.combat.sentenceSlots.map(s=>s.cardInstanceId),candidate.slots.map(s=>s.cardInstanceId));
 await click('#attack-submit');
 await page.waitForFunction(prev=>{const s=__SB_DEV__.getState();return s.revision>prev&&s.combat?.phase!=='PRESENTING';},before.revision);
 const after=await read();
 trace.push([after.progress.battleNumber,candidate.snapshot.orderedTokens.map(t=>t.surface).join(' '),after.combat.enemyState.hp]);
}
async function expedition(){
 const seed='crescendo.1';
 await page.fill('#player-name','여행 검사');await click('.seed-details summary');await page.fill('#run-seed',seed);
 await click('#start-run');await click('#start-battle');await guide();
 await loc('.reward-access').waitFor();
 const first=await read();assert.equal(first.economy.gold,5);assert.equal(first.activeCardIds.length,28);
 for(let i=0;i<32;i++){
  const s=await read();
  if(s.status==='SHOP')break;
  if(s.status==='REWARD'){
   await loc('#skip-reward').waitFor();
   const rune=loc('.mixed-rewards [data-rune-id] button').first();
   if(await rune.count())await rune.click();else await click('#skip-reward');
   continue;
  }
  if(s.status==='BETWEEN_BATTLES'){await click('#next-battle');continue;}
  assert.equal(s.status,'BATTLE');
  const candidate=rankPlayableCandidates(s,{policy:'LEARNING'})[0];
  if(!candidate)await click('.prepare-button');else await attack(candidate);
 }
 await loc('#leave-shop').waitFor();await shot('03-shop');
 const shop=await read();assert.equal(shop.shop.stageId,'stage.02');assert.equal(shop.entryGrants['stage.02'],undefined);
 await click('#leave-shop');await btn('다음 지역으로').click();
 await click('#enter-stage');await click('#first-battle-start');await loc('#attack-submit').waitFor();
 const checkpoint=await read();assert.equal(checkpoint.progress.battleNumber,4);
 await btn('저장').click();await btn('슬롯 1 저장').click();await expect(loc('dialog[open] [role=status]')).toContainText('슬롯 1에 저장했습니다');
 await page.goto(base+'?debug=1#lobby');await page.reload();await click('#load-run');await btn('슬롯 1 불러오기').click();await loc('#attack-submit').waitFor();
 assert.deepEqual(await read(),checkpoint);await shot('04-resumed');
 for(let i=6;i>0;i--){
  await click('.prepare-button');if(i===1)await btn('턴 넘기기').last().click();
  await page.waitForFunction(i=>__SB_DEV__.getState().combat.turnsRemaining===i-1,i);
 }
 await btn('같은 시드로 재도전').click();await loc('#start-battle').waitFor();const retry=await read();
 assert.equal(retry.config.seed,seed);assert.notEqual(retry.runId,checkpoint.runId);
 await click('#start-battle');await click('#first-battle-start');await loc('#attack-submit').waitFor();
 assert.equal((await read()).progress.battleNumber,1);await btn('로비').click();
 if(await btn('로비로').isVisible())await btn('로비로').click();
 await loc('#start-run').waitFor();trace.push('shop-entry-save-reload-defeat-retry-lobby');
}
try{
 await page.goto(base+'?debug=1#lobby');
 if(practice){
  await btn('설정').click();await btn('튜토리얼 다시 보기').click();await guide();
  await btn('원래 화면으로 돌아가기').tap();await loc('#start-run').waitFor();trace.push('practice-completed');
 }else await expedition();
 assert.deepEqual(errors,[]);console.log('PASS',trace);
}catch(e){
 await shot(practice?'practice-failure':'failure');console.log('FAIL',trace,errors,(await page.locator('body').innerText()).slice(-380));throw e;
}finally{
 await writeFile(out+'/'+(practice?'practice':'journey')+'.json',JSON.stringify({trace,errors},null,2));
 await browser.close();
}
