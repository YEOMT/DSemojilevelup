/** Assigned deck, real stock, revision and transactions. No network or save. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const out=process.env.SB_022_OUT||'.local-validation/v022/student';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:390,height:690},hasTouch:true,isMobile:true});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(10000);
try{
 await page.goto((process.env.SB_BASE_URL||'http://127.0.0.1:5210/')+'?debug=1#lobby');
 await page.locator('#start-run').waitFor();
 await page.evaluate(async()=>{
  const {assignedCorridor,checked}=await import('/tests/helpers/corridor-state.js');
  const {renderShop}=await import('/src/ui/shop.js');
  const {c}=assignedCorridor({version:'0.14.0',entry:true,seed:'shop.student'});
  const s=c.getState();s.economy.gold=100;
  const extras=['operation.supply','operation.search','run','run','run','book','operation.supply'];
  // Replace seven slots of this assigned deck without changing the number of cards.
  for(const id of s.activeCardIds.splice(0,extras.length))delete s.cardInstances[id];
  for(const [i,word]of extras.entries()){
   const id='qa.'+i;s.cardInstances[id]={instanceId:id,cardDefId:'card.'+word,polishLevel:i===6?1:i===2?3:0,specialEffectId:null};
   s.activeCardIds.push(id);
  }
  c._state=s;checked(c,{type:'ENTER_STAGE'});
  const log=[];window.shopTest={c,log};
  let cleanup;
  function render(){
   cleanup?.();cleanup=renderShop(document.querySelector('#app'),c.getState(),{command:cmd=>{
    const r=c.dispatch(cmd);log.push([cmd,r.ok,r.message]);if(r.ok)render();return r;
   }});
  }
  render();
 });
 const loc=s=>page.locator(s),state=()=>page.evaluate(()=>shopTest.c.getState());
 const before=await state(),initial=before.activeCardIds.length;
 assert.equal(initial,35);
 const click=s=>loc(s).tap(),capture=name=>page.screenshot({path:out+'/'+name+'.png'});
 const visible=async s=>{
  const box=await loc(s).boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=690&&box.x>=0&&box.x+box.width<=390,s+JSON.stringify(box));
 };
 await visible('#leave-shop');await visible('[data-shop-gold]');await capture('shop');
 for(let i=0;i<Math.ceil(before.shop.inventory.length/2);i++){
  const n=before.shop.inventory.length;
  await expect(loc('.shop-pager span')).toHaveText('상품 '+(2*i+1)+(2*i+2<=n?'~'+(2*i+2):'')+' / '+n);
  if(2*i+2<=n&&2*i+2<n)await page.getByRole('button',{name:'다음 상품'}).tap();
 }
 assert.deepEqual(await state(),before);
 const open=name=>page.getByRole('button',{name:name+' 대상 선택'}).tap();
 await open('연마');
 const counts=await loc('.service-list').evaluate(node=>{
  const b=node.getBoundingClientRect();
  const rows=[...node.querySelectorAll('button:enabled')];
  return {height:node.clientHeight,scroll:node.scrollHeight,enabled:rows.length,visible:rows.filter(n=>{const r=n.getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom;}).length};
 });
 console.log(initial,counts);await capture('polish');assert.ok(counts.visible>=6);
 const yes='#confirm-card-service',cancel='#cancel-shop-target',item='[data-target-id="qa.3"]';
 await expect(loc(yes)).toBeDisabled();
 for(const id of ['qa.2','qa.6'])await expect(loc('[data-target-id="'+id+'"]:enabled')).toHaveCount(0);
 await click(item);await expect(loc('.service-selection')).toContainText('→');
 await page.getByLabel('카드 정렬').selectOption({label:'이름순'});
 await expect(loc(item)).toHaveAttribute('aria-pressed','true');
 await page.getByLabel('카드 분류').selectOption({label:'운영'});
 await expect(loc(yes)).toBeDisabled();await click(cancel);
 assert.deepEqual(await state(),before);
 await open('제거');await loc('[data-target-id]').last().tap();await visible(yes);await click(yes);
 await expect(loc('.service-list')).toContainText('덱에서 제거하시겠습니까?');
 await click(cancel);await click(cancel);assert.deepEqual(await state(),before);
 for(const kind of ['연마','제거']){
  await open(kind);await click(item);await visible(yes);
  if(kind==='제거')await click(yes);
  await loc(yes).evaluate(b=>{b.click();b.click();});
  await expect(loc('dialog[open]')).toHaveCount(0);
  if(kind==='연마')assert.equal((await state()).cardInstances['qa.3'].polishLevel,1);
 }
 const end=await state();
 assert.equal(end.activeCardIds.includes('qa.3'),false);assert.equal(end.activeCardIds.length,initial-1);
 assert.equal(end.economy.gold,100-before.shop.services.REMOVE.price-before.shop.services.POLISH.price);
 assert.equal((await page.evaluate(()=>shopTest.log)).length,2);
 assert.deepEqual(end.rng,before.rng);assert.deepEqual(errors,[]);console.log('PASS responsive shop, select/cancel, double submit, same card, no reroll');
} catch(e){
 await page.screenshot({path:out+'/shop-error.png'});console.error(errors,await page.evaluate(()=>shopTest?.log).catch(()=>null));throw e;
} finally{await browser.close();}
