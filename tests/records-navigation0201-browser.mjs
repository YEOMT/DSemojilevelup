import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {visibleArea} from './helpers/link-viewport-browser.js';

const base=process.env.SB_APP_URL??'http://127.0.0.1:5173/';
const sizes={PC1:[1366,768],P2:[390,844],L1:[844,390]};
const browser=await chromium.launch({headless:true});
const errors=[];
try{
  for(const touch of [false,true]){
    const [width,height]=touch?sizes.P2:sizes.PC1;
    const context=await browser.newContext({hasTouch:touch,viewport:{width,height}});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.routeWebSocket('**/*',()=>{});
    await page.route('**/src/services/firestoreHallTransport.js*',route=>route.fulfill({
      contentType:'text/javascript',body:`window.hallCounts={read:0,write:0};
        export const createFirestoreHallTransport=()=>({
          configured:true,getUid:async()=>'uid',listTop:async()=>{hallCounts.read++;return [];},
          submit:async()=>{hallCounts.write++;throw Error('No submission allowed');}
        });`
    }));
    await page.goto(base+'#lobby',{timeout:90000});
    await page.locator('#start-run').waitFor();
    // Use the real lobby, profile switching, battle and modal back handlers.
    await page.evaluate(async()=>{
      const {LocalStore,newProfile}=await import('/src/services/localStore.js');
      const {registry}=await import('/src/data/language/index.js');
      const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
      const {PLAY_FEEDBACK_RULESET}=await import('/src/data/playFeedbackPolicy.js');
      const db=await new LocalStore({registry}).init();
      for(const score of [123,456]){
        const p=newProfile('여행자 '+score);
        p.guideSeen=true;
        p.guidedTutorialSkippedVersion=GUIDED_VERSION;
        p.rulesetRecords={[PLAY_FEEDBACK_RULESET]:{bestAttack:score,totalActualDamage:score}};
        p.settings={...p.settings,effectsOff:true,muted:true};
        await db.saveProfile(p);
      }
      db.db.close();
    });
    await page.goto(base+'?debug=1#lobby',{timeout:90000});
    const device=page.getByRole('button',{name:'내 기기 기록',exact:true});
    for(const score of [123,456]){
      await page.getByLabel('로컬 프로필 선택').selectOption({label:'여행자 '+score});
      await page.getByRole('button',{name:'내 기록',exact:true}).click();
      await expect(page.locator('.record-grid strong').first()).toHaveText(String(score));
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog')).toHaveCount(0);
    }
    await page.getByRole('button',{name:'내 기록',exact:true}).click();
    await device.click();
    await expect(page.getByRole('tab',{name:'내 기기 기록'})).toHaveAttribute('aria-selected','true');
    assert.deepEqual(await page.evaluate(()=>hallCounts),{read:0,write:0});
    await page.getByRole('tab',{name:'공용 랭킹'}).click();
    await expect(page.locator('.hall-empty')).toBeVisible();
    assert.deepEqual(await page.evaluate(()=>hallCounts),{read:1,write:0});
    await page.getByRole('tab',{name:'내 기기 기록'}).click();
    await page.goBack();
    await expect(device).toBeFocused();
    await page.goBack();
    await page.locator('#start-run').click();
    await page.locator('#start-battle').click();
    await page.locator('#first-battle-start').click();
    const before=await page.evaluate(()=>JSON.stringify([__SB_DEV__.getState(),__SB_DEV__.getProfile()]));
    for(const id of touch?['P2','L1']:['PC1']){
      const [width,height]=sizes[id];
      await page.setViewportSize({width,height});
      await visibleArea(page,height);
      const menu=page.getByRole('button',{name:'메뉴',exact:true}).first();
      for(const [name,initial] of [['기록','최근 공격'],['도감','문장 도감']]){
        const entry=page.getByRole('button',{name,exact:true});
        if(!await entry.count())await menu.click();
        await entry.first().click();
        await expect(page.getByRole('tab',{name:initial})).toHaveAttribute('aria-selected','true');
        await page.getByRole('tab',{name:'요약'}).click();
        await device.click();
        await expect(page.getByRole('tab',{name:'내 기기 기록'})).toBeVisible();
        await expect(page.getByRole('tab',{name:'공용 랭킹'})).toHaveCount(0);
        await expect(page.locator('dialog[open]')).toHaveCount(1);
        if(name==='기록')await page.goBack();else await page.keyboard.press('Escape');
        await expect(device).toBeFocused();
        await page.goBack();
        await expect(page.locator('dialog[open]')).toHaveCount(0);
        await expect(page.locator('#attack-submit')).toBeVisible();
        assert.equal(await page.evaluate(()=>JSON.stringify([__SB_DEV__.getState(),__SB_DEV__.getProfile()])),before);
      }
    }
    assert.deepEqual(await page.evaluate(()=>hallCounts),{read:1,write:0});
    await context.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS · H05 D03 integration · isolated display fixtures, Chromium');
}finally{await browser.close();}
