/** Assigned shop views. The controller still owns stock, prices and visits. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {visibleArea} from './helpers/link-viewport-browser.js';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {RunController} from '../src/game/runController.js';
import {checked} from './helpers/finale-state.js';

const plan=buildFinaleUiPlan(), c=new RunController({profile:plan.profile});
checked(c,{type:'RESUME_RUN',state:plan.initialState});
for(const event of plan.transcript){
  checked(c,event.command);
  if(c.getState().status==='SHOP')break;
}
const state=c.getState();
assert.equal(state.shop.stageId,'stage.final');
assert.ok(state.shop.inventory.some(i=>i.cardDefId==='card.question'&&i.role==='LOCAL_SYNTAX_RELEVANT'));

const browser=await chromium.launch();
try{
  const page=await browser.newPage({hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.SB_BASE_URL||'http://127.0.0.1:5163/');
  await page.locator('#start-run').waitFor();
  await page.evaluate(async state=>{
    const {renderShop}=await import('/src/ui/shop.js');
    window.shopQA={saves:0,commands:[],show(stage,variant){
      this.cleanup?.();
      const run=structuredClone(state);
      run.shop.stageId=stage;
      if(variant==='unaffordable')run.economy.gold=0;
      if(variant==='bought')run.shop.inventory[2].purchased=true;
      this.cleanup=renderShop(document.querySelector('#app'),run,{
        onSaves:()=>this.saves++,command:cmd=>this.commands.push(cmd),
      });
    }};
  },state);
  // 0.9.9 §6.3: keep the stage-specific selection role internal and show
  // the actual meaning at every shop, regardless of the destination.
  for(const stage of ['02','04','06','08','10','final']){
    await page.evaluate(stage=>shopQA.show('stage.'+stage),stage);
    await expect(page.locator('.shop-item').filter({hasText:'question'}).locator(':scope > small')).toHaveText('질문');
    assert.doesNotMatch(await page.locator('.shop-inventory').textContent(),/항구 문장|절 연결에 사용할|비교·정도에 사용할|덱에 추가할 단어|손패에서 사용하는 운영/);
  }
  for(const [width,height,h=height] of [[1366,768],[1920,1080],[1024,768],[360,740],[390,844],[844,390],[390,844,690],[844,390,310]]){
    await page.setViewportSize({width,height});await visibleArea(page,h);
    for(const variant of ['normal','unaffordable','bought']){
      await page.evaluate(v=>shopQA.show('stage.final',v),variant);
      await expect(page.getByRole('button',{name:'저장하기',exact:true})).toHaveCount(1);
      await expect(page.locator('#leave-shop')).toBeVisible();
      await page.locator('#save-shop').tap();
      await page.locator('.shop-notices>summary').tap();
      await expect(page.locator('.shop-notice-content')).toBeVisible();
      await page.locator('.shop-notices>summary').tap();
      if(variant==='normal'&&width===844){
        const edge=await page.locator('.shop-inventory').evaluate(n=>n.getBoundingClientRect().bottom);
        const buttons=await page.locator('.shop-item:not([hidden])>button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().bottom));
        assert.ok(buttons.every(bottom=>bottom<=edge+1),'first purchase row clear of page navigation');
      }
      const products=page.locator('.shop-item:not([hidden])');
      let count=0,maxOffset=0;
      for(;;){
        const rows=await products.evaluateAll(nodes=>nodes.map(n=>{
          const b=n.querySelector(':scope>button'),a=n.querySelector('.shop-art');
          return {top:n.getBoundingClientRect().top,bottom:b.getBoundingClientRect().bottom,art:a.getBoundingClientRect().bottom,
            fits:b.scrollWidth<=b.clientWidth+1,label:b.textContent,price:n.querySelector('.shop-price')?.textContent};
        }));
        assert.ok(rows.length>0);
        for(const r of rows){
          assert.ok(r.fits);
          if(variant==='unaffordable'){
            assert.equal(r.price,'가격 '+state.shop.inventory[count].price+' 골드');
            assert.equal(r.label,state.shop.inventory[count].price+'골드 부족');
          }
          if(variant==='bought'&&count===2)assert.equal(r.label,'구매 완료');
          for(const s of rows.filter(s=>Math.abs(s.top-r.top)<1)){
            maxOffset=Math.max(maxOffset,Math.abs(s.bottom-r.bottom));
            assert.ok(Math.abs(s.art-r.art)<=2,'image baseline '+JSON.stringify(rows));
          }
          count++;
        }
        const next=page.getByRole('button',{name:'다음 상품'});
        if(!await next.isVisible()||!await next.isEnabled())break;
        await next.tap();
      }
      assert.equal(count,5); assert.ok(maxOffset<=2);
      if(variant==='normal')console.log(width,h,'purchase offset',maxOffset);
      await page.locator('#leave-shop').tap();
      await expect(page.locator('dialog[open]')).toContainText('상점을 나가면 다시 돌아올 수 없습니다.');
      await page.getByRole('button',{name:'취소',exact:true}).tap();
    }
  }
  assert.deepEqual(await page.evaluate(()=>[shopQA.saves,shopQA.commands]),[24,[]]);
  assert.deepEqual(errors,[]);
  console.log('PASS six supply labels and eight sizes with normal / purchased / unaffordable goods');
}finally{await browser.close();}
