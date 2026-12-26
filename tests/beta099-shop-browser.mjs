// Assigned #3 victory and inventory. Real shop, controller, IndexedDB and UI interactions.
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const out=process.env.SB_ECONOMY_OUT??'.local-validation/beta099/shop';
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
 for(const [width,height] of [[390,844],[844,390],[360,800],[1366,768],[1920,1080],[1024,768],[768,1024]]){
  const touch=width<=1024,errors=[];
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  const p=await context.newPage();
  p.setDefaultTimeout(18000);
  p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true}).first();
  const shot=async key=>{await p.waitForTimeout(300);await p.screenshot({path:out+'/'+width+'-'+key+'.png'});};
  const act=async loc=>{
   if(typeof loc==='string')loc=p.locator(loc);
   await loc.scrollIntoViewIfNeeded();
   const ok=await loc.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1);
   assert.ok(ok,'clipped '+await loc.innerText());
   if(touch)await loc.tap();else await loc.click();
  };
  const state=()=>p.evaluate(()=>q.c.getState());
  const reload=()=>p.evaluate(()=>q.reload());
  try{
   await p.goto(base);await p.locator('#start-run').waitFor();
   await p.evaluate(async()=>{
    const {shop099}=await import('/tests/helpers/shop099.js');
    const {renderReward}=await import('/src/ui/progression.js'),{renderShop}=await import('/src/ui/shop.js');
    const {showTransactionFeedback}=await import('/src/ui/transactionFeedback.js');
    const {LocalStore}=await import('/src/services/localStore.js'),{registry}=await import('/src/data/language/index.js');
    const db=await new LocalStore({registry}).init();
    window.q={root:document.getElementById('app'),
     reset(options){this.c=shop099(options);this.draw();},
     draw(){
      document.querySelectorAll('dialog[open]').forEach(d=>d.close());
      this.fx?.();this.cleanup?.();
      const s=this.c.getState();
      if(s.status==='STAGE_INTRO')return;
      this.cleanup=(s.status==='REWARD'?renderReward:renderShop)(this.root,s,{
       onSaves(){},command:cmd=>{
        const before=this.c.getState(),r=this.c.dispatch(cmd);
        if(r.ok){this.draw();this.fx=showTransactionFeedback(this.root,before,this.c.getState(),r,cmd);}
        return r;
       }});
     },
     async reload(){
      await db.saveRun('local',1,this.c.getState());
      const result=this.c.restoreRun(await db.loadRun('local',1));
      if(!result.ok)throw Error(result.message);
      this.draw();
     }};
    q.reset({reward:true});
   });
   const before=await state();
   await shot('reward');
   await act(btn('룬 획득'));await act(btn('교체 취소'));
   assert.deepEqual(await state(),before);
   await act(btn('강화하기'));
   assert.equal((await state()).status,'SHOP');
   const upgrade=before.reward.choices.at(-1);
   assert.equal((await state()).runes.instances[upgrade.runeInstanceId].level,upgrade.offeredLevel);
   await p.evaluate(()=>q.reset({runes:{past:1,moonstone:2,pinkDiamond:1}}));
   const shop=await state();
   await shot('shop');
   const reading=await p.locator('.shop-item:visible .card-word').first().evaluate(word=>{
    const rect=word.closest('.word-card').getBoundingClientRect();
    const r=document.createRange();r.selectNodeContents(word);
    const ink=r.getBoundingClientRect();
    return ink.left>=rect.left&&ink.right<=rect.right;
   });
   assert.ok(reading,'word outside shop card');
   const next=btn('다음 상품');
   if(await next.isVisible()){
    await act(next);
    await p.locator('.shop-item:visible .operation-name').waitFor();
    await act(btn('이전 상품'));
   }
   const service='[data-service-kind=RUNE_UPGRADE] button';
   const target=id=>'dialog[open] .rune-upgrade-option[data-rune-id="rune.'+id+'"] button';
   await act('[data-item-kind=RUNE][data-upgrade=true] button');
   await act('#cancel-rune-upgrade');
   await act(service);
   await shot('list');
   await act(target('past'));
   await act('#cancel-rune-upgrade');
   assert.deepEqual(await state(),shop);
   await act(target('past'));
   await reload();
   assert.deepEqual(await state(),shop);
   await act(service);await act(target('past'));await act('#confirm-rune-upgrade');
   const item=await state();
   assert.equal(item.shop.inventory[0].purchased,true);
   assert.equal(item.shop.services.RUNE_UPGRADE.used,false);
   assert.equal(item.economy.gold,80);
   assert.deepEqual(item.rng,shop.rng);
   await reload();
   assert.deepEqual(await state(),item);
   await act(service);await act(target('moonstone'));
   assert.match(await p.locator('.shop-balance-preview').innerText(),/80골드 → 강화 후 58골드/);
   await shot('confirm');
   await act('#confirm-rune-upgrade');
   await p.locator('.rune-shop-success').waitFor();
   const done=await state();
   assert.equal(done.economy.gold,58);
   assert.equal(done.shop.services.RUNE_UPGRADE.used,true);
   assert.deepEqual(done.runes.orderedInstanceIds,item.runes.orderedInstanceIds);
   assert.deepEqual(done.rng,shop.rng);
   await reload();
   assert.deepEqual(await state(),done);
   await act('#leave-shop');await act(btn('취소'));
   assert.deepEqual(await state(),done);
   await act('#leave-shop');await act(btn('다음 지역으로'));
   assert.equal((await state()).status,'STAGE_INTRO');
   await reload();
   assert.equal((await state()).economy.gold,58);
   assert.deepEqual(errors,[]);
   console.log(width,height,touch?'tap':'click','PASS');
  }catch(e){console.error(width,errors,e);await shot('error').catch(()=>{});throw e;}
  finally{await context.close();}
 }
}finally{await browser.close();}
