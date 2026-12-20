/** Same assigned boss victories on the two app versions. Actual UI, IndexedDB and next battle. */
import { chromium,expect } from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {RunController} from '../src/game/runController.js';
import {SHOP_FLOW_POLICY,SHOP_BEFORE_ENTRY_POLICY} from '../src/game/shopFlow.js';
import {bossReward,checked} from './helpers/shop-flow-state.js';

const v2=process.env.SB_SHOP_V2==='1';
const out=process.env.SB_FINAL_OUT||(v2?'.local-validation/v024/regions':'.local-validation/v02321');
const reference=process.env.SB_REFERENCE_URL,base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const browser=await chromium.launch(),rows=[];
await mkdir(out,{recursive:true});
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
async function exercise(url,input,stage,before,legacy){
 const page=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 page.setDefaultTimeout(12000);
 const path=[],shots=[],err=[];
 const loc=s=>page.locator(s),click=s=>loc(s).click(),button=name=>page.getByRole('button',{name,exact:true});
 const state=()=>page.evaluate(()=>__SB_DEV__.getState());
 const snap=async name=>{
  const s=await state();
  const {runId,version,revision,status,progress,entryGrants,shop,shopHistory,economy,runes,activeCardIds,cardInstances,settlementIds,eligibility,rng}=s;
  path.push([name,progress.stageId,progress.battleNumber,status,digest({runId,version,revision,status,progress,entryGrants,shop,shopHistory,economy,runes,activeCardIds,cardInstances,settlementIds,eligibility,rng,hand:s.combat?.handIds,draw:s.combat?.drawIds})]);
  return s;
 };
 await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
 page.on('pageerror',e=>err.push(e.message));
 await page.addInitScript(()=>{
  window.clears=0;
  new MutationObserver(records=>{
   for(const rec of records)for(const n of rec.addedNodes)if(n.querySelector?.('#next-stage'))window.clears++;
  }).observe(document,{childList:true,subtree:true});
 });
 await page.goto(url+'?debug=1#lobby');
 await loc('#start-run').waitFor();
 await page.evaluate(async ({s,owner})=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  await db.saveProfile(owner);await db.saveRun(owner.playerId,1,s,null);db.db.close();
 },input);
 const load=async n=>{
  await page.reload();await click('#load-run');await button('슬롯 '+n+' 불러오기').click();
  await page.waitForFunction(()=>location.hash==='#game'&&__SB_DEV__.getState());
 };
 const image=async (kind,match)=>{
  await loc('.scene-backdrop[data-ready=true]').waitFor({state:'attached'});
  const src=await loc('.scene-backdrop').evaluate(n=>n.style.backgroundImage);
  assert.ok(src.includes(match),src);
  shots.push([kind,await loc('main h1').first().innerText(),src.split('assets/').at(-1).split('"')[0]]);
  if(!before&&!legacy&&(!v2||stage===3||stage===7)){
   await page.waitForTimeout(650);
   await page.evaluate(()=>{
    const notice=document.querySelector('#toast.visible'),header=document.querySelector('.topbar');
    if(notice&&header&&notice.getBoundingClientRect().top<header.getBoundingClientRect().bottom)throw Error('Notification overlaps menu');
   });
   await page.screenshot({path:out+'/'+kind+stage+'.jpg',quality:78});
  }
 };
 const reload=async (selector,slot=2)=>{
  const pre=await state();
  await click(selector);
  await button(`슬롯 ${slot} 저장`).click();
  await expect(loc('dialog[open] [role=status]')).toContainText(`슬롯 ${slot}에 저장했습니다`);
  await load(slot);
  assert.deepEqual(await state(),pre,'save/reload changed the run');
 };
 try{
  await load(1);
  if(input.s.status==='REWARD'){
   await loc('#skip-reward').waitFor();
   assert.deepEqual(await state(),input.s);
   if(stage===1)await loc('.mixed-rewards [data-rune-id] button').first().click();
   else await click('#skip-reward');
  }
  if(before&&(legacy||[2,4,6,8].includes(stage)))await click('#next-stage');
  if(!before)assert.equal(await page.evaluate(()=>window.clears),0);
  if(legacy){
   const s=await snap('legacy');assert.equal(s.config.shopFlowPolicy,undefined);assert.equal(s.status,'STAGE_INTRO');
   await click('#enter-stage');await loc('#leave-shop').waitFor();
   assert.equal((await snap('legacy-shop')).shop.stageId,'stage.02');
   return {path,shots};
  }
  if(!v2&&(stage===3||stage===7)){
   await click('#enter-stage');await click(stage===3?'#choose-stage4-and':'#choose-stage8-who');
  }
  const hasShop=[1,3,5,7,9,10].includes(stage);
  if(hasShop){
   await loc('#leave-shop').waitFor();
   const s=await snap('shop');assert.equal(s.status,'SHOP');assert.equal(s.combat,null);
   assert.equal(s.shop.stageId,s.progress.stageId);
   if(v2){
    assert.equal(s.entryGrants[s.shop.stageId],undefined);
    assert.equal(s.entryChoice?.pending===true||s.waterwaysEntryChoice?.pending===true,false);
    assert.equal(await loc('.entry-grant,.shop-entry-preparation').count(),0);
    await click('#leave-shop');await button('취소').click();
    assert.deepEqual(await state(),s);
   }
   await image('shop','assets/shop/background.png');
   if(!before)await reload('#save-shop');
   await click('#leave-shop');await button('다음 지역으로').click();
  }
  await loc('.intro-page #enter-stage').waitFor();
  const intro=await snap('intro');
  assert.equal(intro.status,'STAGE_INTRO');assert.equal(intro.combat,null);
  const dest=String(stage+1).padStart(2,'0');
  assert.equal(intro.progress.stageId,stage===10?'stage.final':'stage.'+dest);
  await image('intro','stage-'+dest+'/entry.png');
  if(!before&&!hasShop)await reload('.intro-footer .save-action');
  if(v2&&hasShop)await reload('.intro-footer .save-action',3);
  await click('#enter-stage');
  if(v2&&(stage===3||stage===7)){
   await button('취소').click();assert.deepEqual(await state(),intro);
   await click('#enter-stage');
   await click(stage===3?'#choose-stage4-and':'#choose-stage8-who');
   const picked=await snap('choice');
   assert.equal(picked.status,'STAGE_INTRO');assert.equal(picked.shop.closed,true);
   assert.ok(picked.entryGrants[picked.progress.stageId].cardDefIds.includes(stage===3?'card.and':'card.who'));
  }
  await click('#first-battle-start');await loc('#attack-submit').waitFor();
  const s=await snap('battle');
  if(v2&&hasShop){
   assert.deepEqual(s.shop,intro.shop);assert.ok(s.entryGrants[s.progress.stageId].applied);
   assert.deepEqual(s.economy,intro.economy);
  }
  assert.equal(s.status,'BATTLE');assert.equal(s.progress.battleNumber,[0,4,8,13,18,23,28,33,38,43,48][stage]);
  assert.deepEqual(err,[]);
  return {path,shots};
 }finally{await page.close();}
}
try{
 for(const n of process.argv.slice(2).length?process.argv.slice(2).map(Number):[1,2,3,4,5,6,7,8,9,10,0]){
  const c=bossReward(n||1,n?RunController:undefined);
  if(!n)checked(c,{type:'SKIP_REWARD',offerId:c.getState().reward.offerId});
  const s=c.getState();
  if(n)s.config.shopFlowPolicy=v2?SHOP_BEFORE_ENTRY_POLICY:SHOP_FLOW_POLICY;
  const input={s,owner:c.getProfile()};
  console.log('Starting',n,s.status,s.version);
  const prior=reference&&await exercise(reference,input,n,true,!n);
  const now=await exercise(base,input,n,false,!n);
  if(prior)assert.deepEqual(now,prior);
  console.log('PASS',n,now.shots);
  rows.push({n,version:s.version,compared:!!prior,...now});
  await writeFile(out+'/regions.json',JSON.stringify(rows,null,2));
 }
}finally{await browser.close();}
