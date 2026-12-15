/** Designated read-only preparation and real shop cancellation; not a natural expedition. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const baseline=process.argv.includes('--baseline'),base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/',out=process.env.SB_COMMON_FLOWS_OUT??`.local-validation/v0183/flows-${baseline?'before':'after'}`;
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const context=await browser.newContext({viewport:{width:390,height:690},hasTouch:true}),page=await context.newPage();
const report={mode:baseline?'baseline':'verification',scope:'Designated read-only UI states and real controller transactions',checks:[],geometry:[],captures:[],errors:[],notRun:['Physical mobile touch and audio','Natural 50-battle completion']};
page.on('pageerror',e=>report.errors.push(e.message));
const shot=async name=>{await page.screenshot({path:`${out}/${name}.png`});report.captures.push(name+'.png');};
async function visibleInViewport(locator){const r=await locator.boundingBox(),v=page.viewportSize();assert.ok(r&&r.x>=-1&&r.y>=-1&&r.x+r.width<=v.width+1&&r.y+r.height<=v.height+1,JSON.stringify({r,v}));}
async function onlyForward(selector,id){
 const next=page.locator(selector+' > button.primary');
 const save=page.getByRole('button',{name:/^(저장하기|불러오기)$/});
 await expect(next).toHaveCount(1);await expect(next).toHaveId(id);
 await expect(save).toHaveCount(1);
 if(id!=='enter-stage')await expect(page.locator(selector+' > .save-action')).toHaveText('저장하기');
 await visibleInViewport(save);
 const before=await page.evaluate(()=>flowQA.saves??0);
 await save.click();assert.equal(await page.evaluate(()=>flowQA.saves),before+1);
 if(id==='leave-shop')await next.scrollIntoViewIfNeeded();
 await visibleInViewport(next);
}
async function forwardLast(selector,primary){const buttons=page.locator(selector+' > button');assert.equal(await buttons.last().getAttribute('id'),primary);const positions=await buttons.evaluateAll(ns=>ns.map(n=>({text:n.textContent,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})));const first=positions[0],last=positions.at(-1);assert.ok(first.y<last.y||first.x<last.x);}
try{
 await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();
 await page.evaluate(async()=>{
  const f=await import('/tests/helpers/corridor-state.js'),ui=await import('/src/ui/progression.js'),shop=await import('/src/ui/shop.js');
  window.flowQA={f,ui,shop,root:document.querySelector('#app'),dispose(){this.cleanup?.();document.querySelectorAll('dialog[open]').forEach(d=>d.close());},reset(){this.c=f.assignedCorridor({version:'0.14.0',entry:true,seed:'common.flows.0183'}).c;const s=this.c.getState();s.economy.gold=100;this.c._state=s;},preview(boss){this.dispose();const s=this.c.getState();s.progress.stageId='stage.02';s.status='BETWEEN_BATTLES';this.previewState=s;this.cleanup=ui.renderBetween(this.root,s,{encounterIndex:boss?3:0,onNext:()=>this.next=(this.next??0)+1,onSaves:()=>this.saves=(this.saves??0)+1});},showShop(){this.dispose();this.cleanup=shop.renderShop(this.root,this.c.getState(),{onSaves:()=>this.saves=(this.saves??0)+1,command:cmd=>this.c.dispatch(cmd)});}};flowQA.reset();
 });
 for(const [width,height]of [[1920,1080],[1024,768],[390,690],[844,390]])for(const boss of [false,true]){
  await page.setViewportSize({width,height});await page.evaluate(boss=>flowQA.preview(boss),boss);
  await page.locator('.monster-preview-image[data-ready=true]').waitFor();await page.waitForTimeout(80);
  const before=await page.evaluate(()=>flowQA.c.getState());
  const measure=await page.evaluate(()=>{const p=document.querySelector('.preparation-panorama'),m=p.querySelector('.preparation-monster'),r=p.getBoundingClientRect(),d=m.dataset;return {stage:{width:r.width,height:r.height},body:{left:+d.bodyLeft,top:+d.bodyTop,width:+d.bodyWidth,height:+d.bodyHeight},target:+d.targetHeight,safetyCapped:d.safetyCapped==='true',buttons:[...document.querySelectorAll('.preparation-actions button')].map(n=>({text:n.textContent,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})),header:[...document.querySelector('.preparation-topbar').children].map(n=>({y:n.getBoundingClientRect().y,h:n.getBoundingClientRect().height}))};});
  report.geometry.push({viewport:[width,height],boss,...measure});
  assert.ok(measure.body.left>=0&&measure.body.left+measure.body.width<=measure.stage.width+.1);
  assert.ok(measure.body.top>=0&&measure.body.top+measure.body.height<=measure.stage.height+.1);
  assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),before);
  if(!baseline){assert.deepEqual(measure.buttons.map(b=>b.text),['저장하기','다음 전투']);await expect(page.locator('.preparation-topbar').getByRole('button',{name:'저장하기',exact:true})).toHaveCount(0);assert.ok(Math.abs(measure.target/measure.stage.height-(boss?.875:.75))<.001);}
  if((width===390&&!boss)||(width===1920&&boss))await shot(`preparation-${width}-${boss?'boss':'normal'}`);
 }
 report.checks.push({name:'preparation-geometry-eight-designated-states',status:'PASS'});
 if(!baseline){
  await page.setViewportSize({width:390,height:690});await page.evaluate(()=>flowQA.preview(false));
  await page.locator('.preparation-actions').getByRole('button',{name:'저장하기',exact:true}).focus();await page.keyboard.press('Enter');await page.locator('#next-battle').focus();await expect(page.locator('#next-battle')).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('.preparation-actions>button')).toHaveCount(2);assert.deepEqual(await page.evaluate(()=>[flowQA.saves,flowQA.next]),[1,1]);
  report.checks.push({name:'save-before-next-DOM-and-keyboard-order',status:'PASS'});
  for(const [stage,index]of [['stage.01',2],['stage.final',2]]){
   await page.evaluate(([stage,index])=>{flowQA.dispose();const s=flowQA.c.getState();s.progress.stageId=stage;flowQA.cleanup=flowQA.ui.renderBetween(flowQA.root,s,{encounterIndex:index,onNext(){},onSaves(){}});},[stage,index]);
   await expect(page.getByRole('button',{name:'보스 공략',exact:true})).toHaveCount(0);
  }
  report.checks.push({name:'grass-and-universal-no-fake-mechanic-guide',status:'PASS'});
  await page.evaluate(()=>{flowQA.dispose();flowQA.reset();flowQA.cleanup=flowQA.ui.renderIntro(flowQA.root,flowQA.c.getState(),{onStart(){},onSaves(){flowQA.saves++;}});});
  await onlyForward('.intro-footer','enter-stage');await visibleInViewport(page.locator('#enter-stage'));
  await page.evaluate(()=>{flowQA.dispose();flowQA.ui.renderStageClear(flowQA.root,{...flowQA.c.getState(),status:'STAGE_CLEAR'},{onNext(){},onSaves(){flowQA.saves++;}});});await onlyForward('.reward-footer','next-stage');
  report.checks.push({name:'entry-and-region-complete-forward-last',status:'PASS'});
  for(const stage of [4,8]){
   await page.evaluate(async stage=>{flowQA.dispose();if(stage===8){const {assignedWaterways}=await import('/tests/helpers/waterways-state.js');flowQA.c=assignedWaterways({version:'0.14.0',entry:true});}else{const {bossReward,checked}=await import('/tests/helpers/shop-flow-state.js');flowQA.c=bossReward(3);checked(flowQA.c,{type:'SKIP_REWARD',offerId:flowQA.c.getState().reward.offerId});checked(flowQA.c,{type:'NEXT_STAGE'});checked(flowQA.c,{type:'ENTER_STAGE'});}flowQA.cleanup=flowQA.ui.renderIntro(flowQA.root,flowQA.c.getState(),{onStart(){},onSaves(){},onChooseConnector(){},onChooseWaterways(){}});},stage);
   const before=await page.evaluate(()=>flowQA.c.getState());await page.locator('#enter-stage').click();await expect(page.locator('.entry-choice-dialog .reward-choice')).toHaveCount(3);await visibleInViewport(page.locator('.entry-choice-dialog>.dialog-footer'));
   const last=page.locator('.entry-choice-dialog .reward-choice>button').last();await last.scrollIntoViewIfNeeded();await visibleInViewport(last);await page.getByRole('button',{name:'취소',exact:true}).click();assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),before);
  }
  report.checks.push({name:'actual-stage4-and8-entry-choice-cancel-no-grant-or-RNG',status:'PASS'});
  await page.evaluate(()=>{flowQA.dispose();flowQA.reset();flowQA.f.checked(flowQA.c,{type:'ENTER_STAGE'});flowQA.showShop();});const shopBefore=await page.evaluate(()=>flowQA.c.getState());
  await onlyForward('.shop-footer','leave-shop');await page.locator('#leave-shop').scrollIntoViewIfNeeded();await page.locator('#leave-shop').click();
  await expect(page.locator('dialog[open]>.dialog-footer button').first()).toHaveText('취소');await visibleInViewport(page.locator('dialog[open]>.dialog-footer'));await page.getByRole('button',{name:'취소',exact:true}).click();
  for(const name of ['연마 대상 선택','제거 대상 선택']){
   await page.getByRole('button',{name}).click();await visibleInViewport(page.locator('#cancel-shop-target'));const body=page.locator('dialog[open]>.dialog-body'),footerBefore=await page.locator('dialog[open]>.dialog-footer').boundingBox();await body.evaluate(n=>n.scrollTop=n.scrollHeight);assert.deepEqual(await page.locator('dialog[open]>.dialog-footer').boundingBox(),footerBefore);await page.locator('#cancel-shop-target').click();
  }
  assert.deepEqual(await page.evaluate(()=>flowQA.c.getState()),shopBefore);report.checks.push({name:'real-shop-cancel-preserves-gold-cards-RNG-and-sticky-actions',status:'PASS'});
  await page.evaluate(async()=>{flowQA.dispose();const {bossReward}=await import('/tests/helpers/shop-flow-state.js');flowQA.c=bossReward(1);flowQA.cleanup=flowQA.ui.renderReward(flowQA.root,flowQA.c.getState(),{command:cmd=>flowQA.c.dispatch(cmd),onSaves(){},onDictionary(){},onLobby(){}});});const rewardBefore=await page.evaluate(()=>flowQA.c.getState());
  await expect(page.locator('.mixed-rewards .reward-choice')).toHaveCount(3);await visibleInViewport(page.locator('#skip-reward'));await forwardLast('dialog[open]>.dialog-footer','skip-reward');
  for(const button of await page.locator('.mixed-rewards .reward-choice>button').all())await visibleInViewport(button);
  await shot('reward-390');await page.setViewportSize({width:320,height:480});await visibleInViewport(page.locator('#skip-reward'));await page.locator('dialog[open] .dialog-body').evaluate(n=>n.scrollTop=n.scrollHeight);await visibleInViewport(page.locator('#skip-reward'));await page.locator('#skip-reward').click();assert.equal((await page.evaluate(()=>flowQA.c.getState())).economy.gold,rewardBefore.economy.gold+rewardBefore.reward.skipGold);
  report.checks.push({name:'three-rewards-visible-390-and-footer-reachable-320-single-settlement',status:'PASS'});
  await page.setViewportSize({width:390,height:690});await page.evaluate(()=>{flowQA.dispose();flowQA.ui.renderResult(flowQA.root,{...flowQA.c.getState(),status:'DEFEAT'},{onNew(){},onLoad(){},onRetrySeed(){}});});
  const defeatButtons=page.locator('.reward-footer > button');
  assert.deepEqual(await defeatButtons.allTextContents(),['같은 시드로 재도전','새 원정','불러오기']);
  assert.equal(await defeatButtons.first().evaluate(n=>n.classList.contains('primary')),true);
  await visibleInViewport(page.locator('#new-run-result'));
  await page.evaluate(async()=>{const {renderFinalClear}=await import('/src/ui/finale.js');flowQA.actions=[];renderFinalClear(flowQA.root,flowQA.c.getState(),{onLobby(){flowQA.actions.push('lobby');},onSaves(){flowQA.actions.push('save');},onHallOfFame(){flowQA.actions.push('hall');},onReplayEnding(){flowQA.actions.push('replay');}});});
  const final=page.locator('.reward-footer > button');
  assert.deepEqual(await final.evaluateAll(ns=>ns.map(n=>n.id)),['finale-hall-of-fame','save-final-clear','replay-ending','finale-lobby']);
  for(const b of await final.all()){await b.scrollIntoViewIfNeeded();await visibleInViewport(b);await b.click();}
  assert.deepEqual(await page.evaluate(()=>flowQA.actions),['hall','save','replay','lobby']);
  await page.evaluate(async()=>{const {renderEnding}=await import('/src/ui/ending.js');flowQA.cleanup=renderEnding(flowQA.root,{effectsOff:true,onDone:()=>flowQA.endingDone=true});});await visibleInViewport(page.locator('#skip-ending'));await page.locator('#skip-ending').click();assert.equal(await page.evaluate(()=>flowQA.endingDone),true);report.checks.push({name:'result-final-clear-and-ending-actions',status:'PASS'});
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(`PASS ${report.geometry.length} preparation geometry states; ${report.checks.length} common-flow groups`);
}catch(e){report.status='FAIL';report.failure=e.stack;await page.screenshot({path:out+'/failure.png'});throw e;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
