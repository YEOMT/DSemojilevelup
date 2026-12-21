/** Real guide and first reward, then assigned boss victory to isolate post-boss boundaries. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {RunController} from '../src/game/runController.js';
import {SHOP_BEFORE_ENTRY_POLICY} from '../src/game/shopFlow.js';
import {bossReward} from './helpers/shop-flow-state.js';

const [width,height]=(process.env.SB_RECOVERY_SIZE||'390x844').split('x').map(Number);
const classroom=process.argv.includes('--classroom');
const out=(process.env.SB_REVIEW_DIR||'.local-validation/v0243')+'/recovery-'+width;
await mkdir(out,{recursive:true});
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(12000);
await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
const loc=s=>page.locator(s),button=name=>page.getByRole('button',{name,exact:true});
const tap=s=>loc(s).tap(),shot=label=>page.screenshot({path:out+'/'+label+'.png'});
const state=()=>page.evaluate(()=>__SB_DEV__.getState());
async function tapRealCard(id,part='.card-body'){
 const layer=loc('.card-transfer-layer');
 const target=loc(':is(.hand-cards,.combat-sentence) .word-card[data-card-id="'+id+'"]');
 await expect(layer).toHaveCount(0);
 await expect(target).toHaveCount(1);
 await target.locator(part).tap();
 await expect(layer).toHaveCount(0);
 await expect(target).toHaveCount(1);
}
async function waitCheckpoint(){
  const s=await state();
  await page.waitForFunction(async s=>{
    const {LocalStore}=await import('/src/services/localStore.js');
    const {registry}=await import('/src/data/language/index.js');
    const db=await new LocalStore({registry}).init();
    try{
      const [p]=await db.listProfiles();
      const r=await db.recentProgress(p.playerId);
      return r?.runId===s.runId&&r.revision===s.revision;
    }finally{db.db.close();}
  },s);
  return s;
}
async function resume(){
  const before=await waitCheckpoint();
  await page.reload();
  await tap('#load-run');
  await button('이어하기').tap();
  await page.waitForFunction(()=>location.hash==='#game'&&__SB_DEV__.getState());
  assert.deepEqual(await state(),before);
}
try{
  await page.goto(base+'?debug=1#lobby');
  if(!process.argv.includes('--shop')){
    await page.fill('#player-name','첫 원정!');
    await loc('#player-name').press('Backspace');
    assert.equal(await loc('#player-name').inputValue(),'첫 원정');
    if(classroom){
      await loc('summary').filter({hasText:'원정 시드'}).tap();
      await page.fill('#run-seed','classroom244');
    }
    await tap('#start-run');await tap('#start-battle');
    const card=(i,part='.card-body')=>tapRealCard('tutorial.021.'+String(i).padStart(2,'0'),part);
    await tap('#guided-confirm');
    await card(0);
    if(classroom){
      const cdp=await page.context().newCDPSession(page);
      const send=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
      const drag=loc('.hand-cards [data-card-id="tutorial.021.01"] .card-body');
      const from=await drag.boundingBox(),to=await loc('.combat-sentence').boundingBox();
      const start={x:from.x+from.width/2,y:from.y+from.height/2};
      await send('touchStart',start);
      await send('touchMove',{x:start.x+20,y:start.y});
      await send('touchMove',{x:to.x+to.width-12,y:to.y+to.height/2});
      await loc('.drag-ghost').waitFor({timeout:2500});
      await send('touchEnd');
      await loc('.combat-sentence [data-card-id="tutorial.021.01"]').waitFor();
    }else await card(1);
    for(const n of [1,1])await card(n);
    await card(2,'.card-select');await tap('#discard-selected');
    await card(6);await tap('#guided-move');await tap('#attack-submit');
    await loc('[data-tutorial-step="13"]').waitFor();await tap('#guided-confirm');
    for(const i of [7,8,9])await card(i);
    await tap('.prepare-button');await tap('#guided-insert');await card(10,'.form-button');
    await tap('dialog[open] .guided-form-target[data-form-id="form.run.third"]');
    await tap('#attack-submit');await loc('[data-tutorial-step="31"]').waitFor();await tap('#guided-confirm');
    await expect(loc('.recovery-tip')).toContainText('수업을 멈출');
    const before=await waitCheckpoint();
    await shot('first-reward');
    await page.reload();
    await expect(loc('.recent-notice')).toBeVisible();
    await shot('lobby-notice');
    await tap('#load-run');await button('이어하기').waitFor();
    await expect(loc('.save-slot')).toHaveCount(3);
    await expect(loc('.save-slot')).toHaveText([/비어 있음/,/비어 있음/,/비어 있음/]);
    await shot('recent');
    await button('이어하기').tap();await loc('#skip-reward').waitFor();
    assert.deepEqual(await state(),before);
    if(classroom){
      const choices=loc('.mixed-rewards > [data-choice-id] > button');
      await expect(choices).toHaveCount(3);
      const choice=before.reward.choices[2];
      assert.equal(await choices.nth(2).evaluate(e=>e.parentElement.dataset.choiceId),choice.choiceId);
      await choices.nth(2).scrollIntoViewIfNeeded();
      await choices.nth(2).tap();
      await loc('#next-battle').waitFor();
      const picked=await state();
      if(choice.kind==='RUNE')assert.ok(Object.values(picked.runes.instances).some(r=>r.runeId===choice.runeId));
      else assert.ok(picked.activeCardIds.some(id=>!before.activeCardIds.includes(id)&&picked.cardInstances[id].cardDefId===choice.cardDefId));
    }else await tap('#skip-reward');
    await resume();
    console.log('PASS guide, untouched slots, exact reward and post-choice resume');
    await tap('#next-battle');
    await loc('#attack-submit').waitFor();
    if(classroom){
      assert.equal((await state()).progress.battleNumber,2);
      assert.deepEqual(errors,[]);
      console.log('PASS classroom drag, third reward, reload, next',width,height);
      if(process.argv.includes('--through-shop')){
        // Only read the real hand for suggestions. All play goes through touch input.
        for(const n of [2,3]){
          await loc('#attack-submit').waitFor();
          for(let i=1;i<=6;i++){
            const s=await state(),b=s.combat;
            if(s.status!=='BATTLE')break;
            const route=await page.evaluate(async()=>{
             const s=__SB_DEV__.getState();
             const {findPlayableSentences}=await import('/src/game/deck.js');
             const {registryForVersion}=await import('/src/data/language/index.js');
             const rows=findPlayableSentences(s.combat.handIds,s.cardInstances,{registry:registryForVersion(s),includeModifiers:true,perFrame:5,maxChecks:600});
             const r=rows.sort((a,b)=>b.slots.length-a.slots.length)[0];
             return r?{text:r.text,slots:r.slots}:null;
            });
            console.log(n,i,b.enemyState.hp,route?.text);
            if(!route){await tap('.prepare-button:visible');await expect(loc('.prepare-button:visible')).toBeEnabled();continue;}
            for(const {cardInstanceId:id,selection:sel} of route.slots){
              const q=' [data-card-id="'+id+'"]';
              if(!await loc('.hand-cards'+q).isVisible()){
                await loc('.hand-section button[aria-label$="손패 페이지"]:enabled').first().tap();
              }
              await loc('.hand-cards'+q+' .card-body').tap();
              const slot=(await state()).combat.sentenceSlots.at(-1);
              const btn=loc('.combat-sentence'+q+' .form-button');
              if(slot.selection!==sel.formId&&await btn.count()){
                await btn.tap();await loc('dialog[open] [data-form-id="'+sel.formId+'"]').tap();
              }
            }
            await tap('#attack-submit');
            await page.waitForFunction(()=>__SB_DEV__.getState().pendingResolution==null&&
              (!!document.querySelector('#skip-reward')||!!document.querySelector('.prepare-button:enabled')||!!document.querySelector('.result-page')),null,{timeout:25000});
            await loc('.presentation-locked').waitFor({state:'detached'});
            if((await state()).status==='REWARD')break;
          }
          await loc('#skip-reward').waitFor();await shot('real-victory-'+n);
          if(n===2){
            await loc('.reward-choice[data-rune-id] button').first().tap();
            await tap('#next-battle');
          }else{
            await tap('#skip-reward');await loc('#leave-shop').waitFor();
            await expect(loc('[data-service-kind="POLISH"]')).toContainText('선택·교환·되찾기 최대 +2');
            await tap('[data-service-kind="POLISH"] button');
            await loc('dialog[open] [data-target-id]').first().tap();await tap('#confirm-card-service');
            await page.waitForFunction(()=>__SB_DEV__.getState().shop?.services.POLISH.used);
            await resume();assert.equal((await state()).shop.services.POLISH.used,true);
            console.log('PASS actual first region, polish, exact reload');
          }
        }
      }
    }else{
      for(let i=6;i>0;i--){
        await tap('.prepare-button');if(i===1)await button('턴 넘기기').last().tap();
        await page.waitForFunction(i=>__SB_DEV__.getState().combat.turnsRemaining===i-1,i);
      }
      await button('같은 시드로 재도전').tap();
      await loc('#start-battle').waitFor();
      assert.notEqual((await state()).runId,before.runId);
      await page.reload();await expect(loc('#load-run')).toBeDisabled();
      console.log('PASS terminal defeat, same-seed retry, no revived checkpoint');
    }
  }
  if(!classroom){
    const c=bossReward(3,RunController);
    const s=c.getState();s.config.shopFlowPolicy=SHOP_BEFORE_ENTRY_POLICY;s.economy.gold=200;
    const player=await page.evaluate(async s=>{
      const {LocalStore}=await import('/src/services/localStore.js');
      const {registry}=await import('/src/data/language/index.js');
      const db=await new LocalStore({registry}).init();
      const p=(await db.listProfiles())[0]??await db.createProfile('구매 검사');
      await db.saveRun(p.playerId,1,s,null);db.db.close();
      return p.playerId;
    },s);
    await page.reload();await tap('#load-run');await button('슬롯 1 불러오기').tap();
    await tap('#skip-reward');await loc('#leave-shop').waitFor();await resume();
    await loc('button[aria-label$=" 구매"]:enabled').first().tap();
    assert.ok((await state()).economy.gold<200);
    await resume();
    await tap('#leave-shop');await button('다음 지역으로').tap();await loc('#enter-stage').waitFor();
    await resume();
    await tap('#enter-stage');await tap('#choose-stage4-and');await resume();
    await tap('#enter-stage');await tap('#first-battle-start');await loc('#attack-submit').waitFor();
    await tapRealCard((await state()).combat.handIds[0]);
    await resume();
    console.log('PASS exact shop, purchase, entry, connector, battle edit reload');
    const result=await page.evaluate(async player=>{
      const {LocalStore}=await import('/src/services/localStore.js');
      const {registry}=await import('/src/data/language/index.js');
      const [a,b]=await Promise.all([0,1].map(()=>new LocalStore({registry}).init()));
      const read=await a.recentProgress(player);
      const race=await Promise.allSettled([a,b].map(db=>db.writeProgress(player,read,read.run,{claim:true})));
      const token=await b.recentProgress(player);
      const invalid=structuredClone(token.run);invalid.combat.phase='PRESENTING';
      const attempt=async promise=>promise.then(()=>false,()=>true);
      const transient=await attempt(a.writeProgress(player,token,invalid));
      const stale=await attempt(a.writeProgress(player,read,read.run));
      const unchanged=(await b.recentProgress(player)).generation===token.generation;
      const put=IDBObjectStore.prototype.put;
      let rejected;
      try{
        IDBObjectStore.prototype.put=function(){throw new DOMException('quota','QuotaExceededError');};
        rejected=await attempt(b.writeProgress(player,token,token.run,{claim:true}));
      }finally{IDBObjectStore.prototype.put=put;}
      const rollback=(await b.recentProgress(player)).generation===token.generation;
      await b.writeProgress(player,token,token.run,{closed:true});
      const resurrect=await attempt(a.writeProgress(player,token,token.run));
      const closed=await b.recentProgress(player);
      await b._transaction('slots','readwrite',s=>s.put({...token,version:'unknown'}));
      const corrupt=await attempt(a.recentProgress(player));
      const manual=(await a.loadRun(player,1)).status;
      a.db.close();b.db.close();
      return [race.filter(r=>r.status==='fulfilled').length,transient,stale,unchanged,rejected,rollback,resurrect,closed.closed,closed.run,corrupt,manual];
    },player);
    assert.deepEqual(result,[1,true,true,true,true,true,true,true,null,true,'REWARD']);
    assert.deepEqual(errors,[]);
    console.log('PASS competing IndexedDB connections, stale writes, retirement, corruption isolation');
  }
}catch(error){
  await shot('failure');
  console.error(errors,await page.locator('body').innerText().catch(()=>''));throw error;
}finally{await browser.close();}
