/** AC14: assigned paid shop and a Stage 3 victory with a generated free removal. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const out=process.env.SB_SERVICE_OUT||'.local-validation/v0232/service';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],layouts=[];
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
try{
 for(const touch of [false,true]){
  const page=await browser.newPage({viewport:touch?{width:1024,height:768}:{width:1366,height:768},hasTouch:touch,isMobile:touch});
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await page.goto(base+'?debug=1#lobby');
  await page.locator('#start-run').waitFor();
  await page.evaluate(async()=>{
   const {assignedCorridor,checked}=await import('/tests/helpers/corridor-state.js');
   const {renderShop}=await import('/src/ui/shop.js');
   const {c}=assignedCorridor({version:'0.14.0',seed:'service.grid',entry:true,
    words:['run','run','operation.supply','operation.supply','information','remember']});
   const s=c.getState();
   s.cardInstances['qa.corridor.3'].polishLevel=1;
   c._state=s;checked(c,{type:'ENTER_STAGE'});
   const log=[];let cleanup;
   window.service={c,log};
   function render(){
    cleanup?.();
    cleanup=renderShop(document.querySelector('#app'),c.getState(),{command:async cmd=>{
     log.push(cmd);await new Promise(resolve=>setTimeout(resolve,80));
     const result=checked(c,cmd);render();return result;
    }});
    service.cleanup=cleanup;
   }
   render();
  });
  const loc=s=>page.locator(s),state=()=>page.evaluate(()=>service.c.getState()),log=()=>page.evaluate(()=>service.log);
  const target=id=>loc('[data-target-id="'+id+'"]'),item=target('qa.corridor.1'),yes=loc('#confirm-card-service');
  const press=node=>touch?node.tap():node.click(),open=kind=>press(page.getByRole('button',{name:kind+' 대상 선택'}));
  const before=await state();
  await open('연마');
  await expect(yes).toBeDisabled();
  await expect(target('qa.corridor.3')).toHaveCount(0);
  await press(target('qa.corridor.2'));await expect(loc('dialog[open].service-picker')).toBeVisible();
  await expect(loc('.service-selection')).toContainText('→');
  if(touch)await item.tap();else await item.press('Enter');
  await expect(item).toHaveAttribute('aria-pressed','true');
  await expect(target('qa.corridor.0')).toHaveAttribute('aria-pressed','false');
  await expect(loc('.service-selection')).toContainText('run #'+(before.activeCardIds.indexOf('qa.corridor.1')+1));
  await page.getByLabel('카드 정렬').selectOption({label:'이름순'});
  await page.getByLabel('카드 분류').selectOption({label:'운영'});
  await expect(yes).toBeDisabled();
  await page.getByLabel('카드 분류').selectOption({label:'전체'});
  const sizes=touch?[[1024,768,true],[820,1180,true],[390,690,false],[320,480,false],[844,310,false]]:[[1366,768,true],[780,600,true],[1280,480,false]];
  for(const [width,height,grid]of sizes){
   await page.setViewportSize({width,height});
   await expect(loc('.service-grid')).toHaveCount(grid?1:0);
   await expect(item).toHaveAttribute('aria-pressed','true');
   await expect(item.locator('.word-card')).toHaveCount(grid?1:0);
   await expect(loc('.service-list button button')).toHaveCount(0);
   await item.scrollIntoViewIfNeeded();
   const m=await loc('dialog.service-picker').evaluate(dialog=>{
    const list=dialog.querySelector('.service-list'),body=dialog.querySelector('.dialog-body');
    const accessible=[...dialog.querySelectorAll('.dialog-footer button,[aria-pressed=true]')].every(node=>{
     const b=node.getBoundingClientRect();
     return b.bottom<=innerHeight&&b.top>=0&&b.right<=innerWidth&&b.left>=0&&node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    });
    const clipped=[...list.querySelectorAll('.card-word,.operation-name,.card-metadata,.operation-bottom')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText);
    const contained=[...list.querySelectorAll('.service-tile')].every(tile=>{
     const card=tile.querySelector('.word-card').getBoundingClientRect(),number=tile.lastElementChild.getBoundingClientRect();
     return card.bottom<=number.top&&number.bottom<=tile.getBoundingClientRect().bottom;
    });
    return {body:[body.clientWidth,body.clientHeight],list:[list.clientHeight,list.scrollHeight],overflow:list.scrollWidth-list.clientWidth,accessible,clipped,contained};
   });
   layouts.push({width,height,grid,...m});console.log(layouts.at(-1));
   assert.ok(m.accessible&&m.contained&&m.overflow===0&&m.list[1]>m.list[0]);assert.deepEqual(m.clipped,[]);
   if([1366,1024,390].includes(width))await page.screenshot({path:out+'/selector-'+width+'.png'});
  }
  await press(loc('#cancel-shop-target'));assert.deepEqual(await state(),before);assert.deepEqual(await log(),[]);
  await page.setViewportSize(touch?{width:390,height:690}:{width:1366,height:768});
  for(const kind of ['연마','제거']){
   await open(kind);await press(item);
   if(kind==='제거'){
    await press(yes);await expect(loc('.service-list')).toContainText('덱에서 제거하시겠습니까?');
    await expect(yes).toHaveText('제거하기');
    assert.ok((await loc('dialog[open]').boundingBox()).height<320);
    await page.screenshot({path:out+'/remove-'+(touch?'mobile':'pc')+'.jpg'});
    await page.keyboard.press('Escape');await expect(item).toHaveAttribute('aria-pressed','true');
    await press(yes);
   }
   await yes.dblclick({delay:5});await expect(loc('dialog[open]')).toHaveCount(0);
   if(kind==='연마')assert.equal((await state()).cardInstances['qa.corridor.1'].polishLevel,1);
  }
  const end=await state();assert.deepEqual(end.rng,before.rng);
  assert.equal(end.economy.gold,before.economy.gold-before.shop.services.REMOVE.price-before.shop.services.POLISH.price);
  assert.deepEqual(end.activeCardIds,before.activeCardIds.filter(id=>id!=='qa.corridor.1'));
  assert.deepEqual((await log()).map(c=>[c.serviceKind,c.targetCardInstanceId]),[['POLISH','qa.corridor.1'],['REMOVE','qa.corridor.1']]);
  console.log('Paid',touch?'list':'grid',before.economy.gold,end.economy.gold);
  if(!touch){
   const id=await page.evaluate(async()=>{
    service.cleanup();
    const {RunController}=await import('/src/game/runController.js'),{newProfile}=await import('/src/services/localStore.js');
    const {grantStage3Entry}=await import('/src/game/timeCanyon.js'),{createRewardOffer}=await import('/src/game/rewards.js');
    const {renderReward}=await import('/src/ui/progression.js');
    const profile={...newProfile('AC14'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
    const c=new RunController({profile});c.dispatch({type:'NEW_RUN',config:{seed:'AC14.0'}});
    const s=c.getState();s.progress={stageId:'stage.03',battleNumber:10,roundIndex:2};grantStage3Entry(s);c._beginBattle(s);
    s.combat.enemyState.hp=0;s.combat.phase='VICTORY';s.combat.settled=true;s.status='REWARD';
    createRewardOffer(s,profile);c._state=s;
    window.service={c,log:[]};
    renderReward(document.querySelector('#app'),s,{command:cmd=>{service.log.push(cmd);return c.dispatch(cmd);}});
    return s.activeCardIds.find(x=>s.cardInstances[x].cardDefId==='card.will');
   });
   const reward=await state(),remove=loc('[data-service-kind=REMOVE] button');
   await remove.click();await target(id).click();await yes.click();
   await expect(loc('.entry-warning').last()).toContainText('미래 코어');
   await page.setViewportSize({width:1280,height:480});
   await expect(loc('.entry-warning').last()).toContainText('마지막 will');
   await loc('#cancel-reward-target').click();await loc('#cancel-reward-target').click();
   await expect(remove).toBeVisible();assert.deepEqual(await state(),reward);assert.deepEqual(await log(),[]);
   await remove.click();await target(id).click();await yes.click();await yes.click();
   await expect(loc('dialog[open]')).toHaveCount(0);
   const result=await state();assert.equal(result.reward.resolved,true);
   assert.deepEqual(result.activeCardIds,reward.activeCardIds.filter(x=>x!==id));
   assert.equal(result.economy.gold,reward.economy.gold);assert.deepEqual((await log()).map(c=>c.targetCardInstanceId),[id]);
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/layouts.json',JSON.stringify(layouts,null,2));
 console.log('PASS AC14 shop, reward, last will, cancellation, duplicate submission and resize');
}finally{await browser.close();}
