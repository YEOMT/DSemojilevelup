/** Supplied-state UI checks and real shop commands, not a natural expedition. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/',out=process.env.SB_PORTRAIT_FLOWS_OUT??'.local-validation/v0182/flows';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const context=await browser.newContext({viewport:{width:390,height:690},hasTouch:true,isMobile:true}),page=await context.newPage();
const report={scope:'Designated states; real shop service/buy/cancel commands. No natural clear claim.',checks:[],captures:[],errors:[],notRun:['Physical iOS/Android touch, keyboard and audio','Natural 50-battle completion']};
page.on('pageerror',e=>report.errors.push(e.message));
const shot=async name=>{await page.screenshot({path:`${out}/${name}.png`});report.captures.push(name+'.png');};
const close=()=>page.locator('dialog[open] .dialog-header button').click();
async function reachable(locator){await locator.scrollIntoViewIfNeeded();const r=await locator.boundingBox(),v=page.viewportSize();assert.ok(r&&r.x>=-1&&r.y>=-1&&r.x+r.width<=v.width+1&&r.y+r.height<=v.height+1,JSON.stringify({r,v}));if(await locator.evaluate(n=>n.tagName==='BUTTON'))assert.ok(r.height>=44,JSON.stringify(r));}
async function noHorizontalOverflow(){assert.equal(await page.locator('#app').evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);const dialog=page.locator('dialog[open] .dialog-body');if(await dialog.count())assert.equal(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);}
try{
 await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();
 for(const [width,height]of [[320,480],[390,690],[430,760]]){
  await page.setViewportSize({width,height});await page.waitForFunction(()=>document.documentElement.dataset.portrait==='true');
  await reachable(page.locator('#player-name'));await page.locator('#player-name').fill('세로 여행자');await reachable(page.locator('#start-run'));await reachable(page.locator('#open-hall-of-fame'));await noHorizontalOverflow();
  report.checks.push({name:'lobby-input-actions',viewport:[width,height],status:'PASS'});
 }
 await page.setViewportSize({width:390,height:690});await page.locator('#app').evaluate(n=>n.scrollTop=0);await shot('portrait-lobby');
 await page.evaluate(async()=>{
  const f=await import('/tests/helpers/corridor-state.js'),ui=await import('/src/ui/progression.js'),shop=await import('/src/ui/shop.js'),overlay=await import('/src/ui/overlays.js'),{showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
  window.flowQA={f,ui,shop,overlay,root:document.querySelector('#app'),dispose(){this.feedback?.();this.cleanup?.();document.querySelectorAll('dialog[open]').forEach(d=>d.close());this.cleanup=null;},reset(operation){this.dispose();this.c=f.assignedCorridor({version:'0.14.0',entry:true,seed:'portrait.flows.'+(operation??'shop')}).c;const s=this.c.getState();s.economy.gold=100;if(operation){this.id='qa.operation.polish';s.activeCardIds.push(this.id);s.cardInstances[this.id]={instanceId:this.id,cardDefId:'card.operation.'+operation,polishLevel:0,specialEffectId:null};}this.c._state=s;},showShop(){this.dispose();this.cleanup=shop.renderShop(this.root,this.c.getState(),{command:async cmd=>{const before=this.c.getState(),result=this.c.dispatch(cmd);this.last={before,after:this.c.getState(),result,cmd};if(result.ok){this.showShop();this.feedback=showTransactionFeedback(this.root,before,this.c.getState(),result,cmd,{effectsOff:true});}return result;}});},preview(){this.dispose();this.cleanup=ui.renderBetween(this.root,this.c.getState(),{encounterIndex:4,onNext:()=>this.next=(this.next??0)+1,onSaves:()=>this.saves=(this.saves??0)+1});}};
  flowQA.reset();flowQA.preview();
 });
 const original=await page.evaluate(()=>flowQA.c.getState());await page.locator('.preparation-scene[data-ready=true]').waitFor();
 await reachable(page.locator('.preparation-guide'));await page.getByRole('button',{name:'보스 공략',exact:true}).click();await expect(page.locator('dialog[open]')).toContainText('운명의 직조자');await noHorizontalOverflow();await reachable(page.locator('dialog[open] .dialog-header button'));await close();
 await reachable(page.locator('#next-battle'));await page.locator('#next-battle').click();await page.locator('.preparation-topbar').getByRole('button',{name:'저장',exact:true}).click();assert.deepEqual(await page.evaluate(()=>[flowQA.next,flowQA.saves]),[1,1]);assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),original);await shot('portrait-preparation');report.checks.push({name:'read-only-preview-and-boss-guide',status:'PASS'});
 for(const operation of ['supply','search','nounSearch','verbSearch','adjectiveSearch','connectorSearch','recycle']){
  await page.evaluate(operation=>{flowQA.reset(operation);flowQA.f.checked(flowQA.c,{type:'ENTER_STAGE'});flowQA.showShop();},operation);
  const before=await page.evaluate(()=>flowQA.c.getState());await page.getByRole('button',{name:'연마 대상 선택'}).click();const target=page.locator('[data-target-id="qa.operation.polish"]');
  await reachable(target);await expect(target).toContainText('운영');await target.click();await expect(target).toHaveAttribute('aria-pressed','true');await expect(target.locator('.card-value')).toHaveCount(0);assert.equal((await target.textContent()).includes('→'),false);
  const expected=await page.evaluate(async()=>{const {cardModel,operationText}=await import('/src/ui/models.js'),s=flowQA.c.getState();return operationText(cardModel({...s.cardInstances[flowQA.id],polishLevel:1},null,s.version,s.wordPolishPolicy));});const preview=page.locator('.service-selection');await expect(preview).toContainText('→');await expect(preview).toContainText(expected.effect);await expect(preview).toContainText(expected.limit);assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),before);
  await page.locator('#cancel-shop-target').click();assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),before);await expect(page.locator('.polish-feedback')).toHaveCount(0);
  await page.getByRole('button',{name:'연마 대상 선택'}).click();await target.click();const yes=page.getByRole('button',{name:'8골드로 연마',exact:true});await reachable(yes);await yes.click();await expect(page.locator('.polish-success-score')).toHaveText(expected.effect+' · '+expected.limit);await expect(page.locator('[data-shop-gold]')).toHaveText('92 골드');
  const after=await page.evaluate(()=>flowQA.c.getState());assert.equal(after.cardInstances['qa.operation.polish'].polishLevel,1);assert.equal(after.activeCardIds.length,before.activeCardIds.length);assert.deepEqual(after.rng,before.rng);
  const duplicate=await page.evaluate(()=>{const {cmd}=flowQA.last,s=flowQA.c.getState(),r=flowQA.c.dispatch({...cmd,expectedRevision:s.revision,commandId:'duplicate.qa'});return {ok:r.ok,same:JSON.stringify(s)===JSON.stringify(flowQA.c.getState())};});assert.deepEqual(duplicate,{ok:false,same:true});
  report.checks.push({name:'operation-after-preview-cancel-real-polish',operation,status:'PASS',effect:expected.effect,limit:expected.limit,gold:92});
 }
 await page.evaluate(()=>{flowQA.reset();flowQA.f.checked(flowQA.c,{type:'ENTER_STAGE'});flowQA.showShop();});await shot('portrait-shop');
 const shopBefore=await page.evaluate(()=>flowQA.c.getState());
 // Keep native touch ownership isolated from the deliberately replaced QA runs.
 // The earlier combined-harness failure is retained in the local run evidence.
 const touchContext=await browser.newContext({viewport:{width:390,height:690},hasTouch:true,isMobile:true}),touchPage=await touchContext.newPage();
 try{
  touchPage.on('pageerror',e=>report.errors.push(e.message));await touchPage.goto(base+'?debug=1#lobby');await touchPage.locator('#start-run').waitFor();
  await touchPage.evaluate(async()=>{const {assignedCorridor,checked}=await import('/tests/helpers/corridor-state.js'),{renderShop}=await import('/src/ui/shop.js');window.scrollShop=assignedCorridor({version:'0.14.0',entry:true,seed:'portrait.touch.scroll'}).c;checked(scrollShop,{type:'ENTER_STAGE'});renderShop(document.querySelector('#app'),scrollShop.getState(),{command:cmd=>scrollShop.dispatch(cmd)});});
  await touchPage.locator('.shop-notices>summary').tap();await touchPage.locator('.shop-shelves').evaluate(n=>n.scrollTop=0);
  const before=await touchPage.evaluate(()=>scrollShop.getState()),scrollBefore=await touchPage.locator('.shop-shelves').evaluate(n=>n.scrollTop),buy=touchPage.locator('.shop-item:not([hidden])>button').first(),r=await buy.boundingBox(),cdp=await touchContext.newCDPSession(touchPage),x=r.x+r.width/2,y=r.y+r.height/2;
  assert.equal(await buy.evaluate(n=>getComputedStyle(n).touchAction),'pan-y');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});for(const dy of [20,40,60,80,100,120,140]){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x,y:y-dy}]});await touchPage.waitForTimeout(35);}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await touchPage.waitForFunction(before=>document.querySelector('.shop-shelves').scrollTop>before,scrollBefore,{timeout:3000});assert.deepEqual(await touchPage.evaluate(()=>scrollShop.getState()),before);
  report.checks.push({name:'isolated-simulated-touch-scroll-over-product-does-not-buy',status:'PASS',scrolled:await touchPage.locator('.shop-shelves').evaluate(n=>n.scrollTop)-scrollBefore});
 }finally{await touchContext.close();}
 await reachable(page.locator('#leave-shop'));await page.locator('#leave-shop').click();await expect(page.locator('dialog[open]')).toContainText('상점을 나가면 다시 돌아올 수 없습니다.');await page.getByRole('button',{name:'취소',exact:true}).click();assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),shopBefore);
 await page.getByRole('button',{name:'제거 대상 선택'}).click();await expect(page.locator('dialog[open] .dialog-header h2')).toHaveText('카드 제거 · '+shopBefore.shop.services.REMOVE.price+'골드');await page.locator('#cancel-shop-target').click();assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),shopBefore);report.checks.push({name:'shop-exit-and-removal-cancel',status:'PASS'});
 for(const kind of ['dictionary','settings','draw','discard']){
  await page.evaluate(kind=>{const s=flowQA.c.getState();if(kind==='dictionary')flowQA.overlay.openDictionary(s);else if(kind==='settings')flowQA.overlay.openSettings({},()=>{});else flowQA.overlay.openDeck(s,kind);},kind);
  await reachable(page.locator('dialog[open] .dialog-header button'));await noHorizontalOverflow();await close();assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),shopBefore);report.checks.push({name:'read-only-popup',kind,status:'PASS'});
 }
 await page.evaluate(async()=>{flowQA.dispose();const {bossReward}=await import('/tests/helpers/shop-flow-state.js');flowQA.c=bossReward(1);flowQA.cleanup=flowQA.ui.renderReward(flowQA.root,flowQA.c.getState(),{command:cmd=>flowQA.c.dispatch(cmd),onSaves(){},onDictionary(){},onLobby(){}});});
 const rewardBefore=await page.evaluate(()=>flowQA.c.getState());await expect(page.locator('.mixed-rewards .reward-choice')).toHaveCount(3);await expect(page.locator('.victory-summary')).toHaveText('획득 골드 +'+rewardBefore.combat.victorySummary.totalGold);await noHorizontalOverflow();await reachable(page.locator('#skip-reward'));assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),rewardBefore);await shot('portrait-reward');
 await page.locator('#skip-reward').click();const rewardAfter=await page.evaluate(()=>flowQA.c.getState());assert.equal(rewardAfter.economy.gold,rewardBefore.economy.gold+rewardBefore.reward.skipGold);assert.deepEqual(rewardAfter.rng,rewardBefore.rng);report.checks.push({name:'reward-total-and-single-skip',status:'PASS'});
 await page.evaluate(async()=>{flowQA.dispose();const s=flowQA.c.getState();flowQA.ui.renderResult(flowQA.root,{...s,status:'DEFEAT'},{onNew(){},onLoad(){},onLobby(){}});});await reachable(page.locator('#new-run-result'));await noHorizontalOverflow();report.checks.push({name:'assigned-defeat-actions',status:'PASS'});
 await page.evaluate(async()=>{const {renderEnding}=await import('/src/ui/ending.js');flowQA.cleanup=renderEnding(flowQA.root,{effectsOff:true,onDone:()=>flowQA.endingDone=true});});await reachable(page.locator('#skip-ending'));await page.locator('#skip-ending').click();assert.equal(await page.evaluate(()=>flowQA.endingDone),true);report.checks.push({name:'ending-skip-display-only',status:'PASS'});
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(`PASS ${report.checks.length} portrait flow/transaction checks`);
}catch(e){report.status='FAIL';report.failure=e.stack;await page.screenshot({path:out+'/failure.png'});throw e;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
