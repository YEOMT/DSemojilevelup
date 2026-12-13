/** Start 0.22.0, retain one real slot across the version change, and check the restored battle. */
import path from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium,expect} from '@playwright/test';
const dir=process.env.SB_TRACE_DIR||'.local-validation/v0221';
const base=process.env.SB_BASE_SOURCE||dir+'/base',port=5750;
const browser=await chromium.launch(),ctx=await browser.newContext({viewport:{width:1366,height:768}});
const get=page=>page.evaluate(()=>__SB_DEV__.getState());
let original;
try{
 for(const [version,root] of [base,'.'].entries()){
  const server=await createServer({configFile:false,root:path.resolve(root),cacheDir:path.resolve(dir,'geo'+version),
   publicDir:path.resolve('public'),server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,host:'127.0.0.1',strictPort:true,port,headers:{'Cache-Control':'no-store'}}});
  try{
   await server.listen();
   const page=await ctx.newPage();
   const button=name=>page.getByRole('button',{name,exact:true});
   await page.goto('http://127.0.0.1:'+port+'/?debug=1#lobby',{timeout:90000});
   await page.locator('#start-run').waitFor();
   assert.equal(await page.evaluate(async()=>(await import('/src/appVersion.js')).APP_VERSION),'0.22.'+version);
   if(!version){
    await page.fill('#player-name','Atlas');
    await page.locator('#start-run').click();await page.locator('#start-battle').click();
    await button('튜토리얼 메뉴').click();await page.locator('#guided-skip').click();await button('건너뛰기').click();
    await page.waitForFunction(()=>!__SB_DEV__.getState().tutorialSession.active);
    await page.locator('.hand-cards .card-body').first().click();
    original=await get(page);assert.equal(original.combat.sentenceSlots.length,1);
    await button('저장').click();await button('슬롯 1 저장').click();
    await expect(page.locator('dialog[open] [role=status]')).toContainText('저장했습니다');
   }else{
    await page.locator('#load-run').click();await button('슬롯 1 불러오기').click();
    await page.locator('#attack-submit').waitFor();
    await page.locator('.combat-backdrop[data-ready=true]').waitFor();
    await page.locator('.monster-image:visible').first().waitFor();
    const restored=await get(page);
    for(const key of ['rng','activeCardIds','combat','config','cardInstances'])assert.deepEqual(restored[key],original[key],key);
    await page.locator('#clear-sentence').click();
    assert.equal((await get(page)).combat.sentenceSlots.length,0);
    console.log('PASS 0.22.0 -> 0.22.1 real IndexedDB slot, run, restored sprites and recall');
   }
   await page.close();
  }finally{await server.close()}
 }
}finally{await browser.close()}
