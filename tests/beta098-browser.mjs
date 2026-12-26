// Local Vite only. Use the same assigned commands for both builds, and
// inspect the actual post-battle review and history. No remote sign-in.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const before=process.argv.includes('--before');
const base=before?process.env.SB_PERF_BASE:process.env.SB_BASE_URL;
assert.equal(new URL(base).hostname,'127.0.0.1');
const folder=(process.env.SB_FEEDBACK_DIR??'.local-validation/beta098')+(before?'/before':'/after');
await mkdir(folder,{recursive:true});
const assigned=await readFile(new URL('./helpers/attack098.js',import.meta.url),'utf8');
const examples=[
 ['command','If she is tired, takes her home','takes'],
 ['series','I know who she is and where she live and what she likes','live'],
 ['unfinished','I know what he wants and where to'],
 ['full','I have finished'],
];
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch();
try{
 const rows=[];
 for(const touch of [true,false]){
  const page=await browser.newPage({hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  const press=l=>touch?l.tap():l.click();
  page.setDefaultTimeout(60000);
  const widths=[[320,568],[390,844],[844,390],[768,1024],[1366,768]].filter(([w])=>touch===(w<1300));
  await page.setViewportSize({width:widths[0][0],height:widths[0][1]});
  if(before)await page.route('**/tests/helpers/attack098.js',route=>route.fulfill({body:assigned,contentType:'text/javascript'}));
  await page.goto(base,{timeout:150000});
  await page.locator('#start-run').waitFor();
  await page.evaluate(mountCombatQA);
  await page.evaluate(async()=>{await document.fonts.ready;});
  for(const [width,height] of widths){
   await page.setViewportSize({width,height});
   await page.waitForFunction(w=>Math.abs(visualViewport.width-w)<2,width);
   for(const [key,text,underline] of examples){
    const result=await page.evaluate(async({text,key,before})=>{
     const {attack}=await import('/tests/helpers/attack098.js');
     const {openRecentAttack}=await import('/src/ui/overlays.js');
     const {resolution:r,controller}=attack(1,42,text,{returnController:true,
      selections:key==='full'?{2:'form.finish.pp'}:{},expectedZero:before||key==='unfinished'});
     q.c=controller;q.show();
     if(key==='full')openRecentAttack(controller.getState(),controller.getProfile());
     return {grade:r.analysis.credit.grade,policy:r.sentenceSnapshot.gradingPolicy,power:r.finalPower,
      recognized:r.turnEndReceipt?.evidenceIds?.length};
    },{key,text,before});
    assert.equal(result.policy,before?'grading.097.v1':'grading.098.v1');
    if(key==='full')await press(page.locator('dialog[open] .dictionary-entry summary').first());
    else await press(page.locator('.credit-review'));
    const panel=page.locator('dialog[open] .credit-panel').first();
    await panel.waitFor();
    await panel.evaluate(n=>n.scrollIntoView({block:'nearest'}));
    const detail=await panel.evaluate(n=>{
     const r=n.getBoundingClientRect();
     const b=n.closest('dialog').querySelector('.dialog-header button').getBoundingClientRect();
     return {original:n.querySelector('.credit-original')?.textContent,underline:[...n.querySelectorAll('u')].map(e=>e.textContent),
      message:n.querySelector('.credit-cause')?.textContent,example:n.querySelector('.credit-examples p')?.textContent,
      over:n.scrollWidth-n.clientWidth,visible:r.left>=-1&&r.right<=innerWidth+1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1};
    });
    const label=engine.name()+'-'+width+'-'+key;
    rows.push({label,...result,...detail});
    console.log(label,JSON.stringify(result),detail.message);
    assert.equal(detail.original.toLowerCase(),text.toLowerCase());
    if(!before){
     assert(detail.over<=1&&detail.visible,JSON.stringify(detail));
     if(underline){
      assert.deepEqual(detail.underline,[underline]);
      assert(['MINOR','LOCAL'].includes(result.grade));
      assert.equal(detail.example,key==='command'?'If she is tired, take her home.':'I know who she is and where she lives and what she likes.');
     }
     if(key==='series')assert.equal(result.recognized,2);
     if(key==='full'){assert.equal(result.grade,'FULL');assert(!detail.message);}
     if(key==='unfinished'){assert.equal(result.grade,'ZERO');assert(detail.message);}
    }
    if(engine===chromium){
     await page.screenshot({path:folder+'/'+label+'.png'});
    }
    await panel.locator('.credit-damage').scrollIntoViewIfNeeded();
    assert(await panel.locator('.credit-damage').evaluate(n=>{const r=n.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0;}));
    await press(page.locator('dialog[open] .dialog-header button').first());
    await page.locator('dialog[open]').waitFor({state:'hidden'});
   }
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
 assert.equal(rows.length,20);
 await writeFile(folder+'/'+engine.name()+'.json',JSON.stringify(rows,null,2));
}finally{await browser.close();}
