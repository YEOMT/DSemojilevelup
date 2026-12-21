/** Designated physical copies. Actual controller, picker, interaction and reward view. */
import {chromium,webkit,firefox} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {boot,settle} from './helpers/battle024.js';

const sizes=[[320,568],[360,800],[390,844],[430,932],[568,320],[667,375],[844,390],[932,430],
 [768,1024],[1024,768],[820,1180],[1180,820],[1280,720],[1366,768],[1920,1080],[2048,1280]];
const engine=process.argv[2]||'chromium',out='.local-validation/beta09/'+engine;
await mkdir(out,{recursive:true});
const browser=await ({chromium,webkit,firefox}[engine]).launch(),observed=[],errors=[];
const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
page.setDefaultTimeout(10500);
page.on('pageerror',e=>errors.push(e.message));
const el=s=>page.locator(s).first(),tap=s=>el(s).tap(),close=async()=>{await page.keyboard.press('Escape');await el('dialog[open]').waitFor({state:'detached'});};
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:85});
const op='.hand-cards .operation-card:visible ',dialog='dialog.operation-picker',confirm=dialog+' .beta-confirm';
async function hit(selector,min=24){
 const rect=await el(selector).evaluate(n=>{
  const r=n.getBoundingClientRect(),x=r.x,y=r.y,w=r.width,h=r.height;
  const hits=[[w/2,h/2],[3,h/2],[w-3,h/2],[w/2,2],[w/2,h-2]]
    .map(([a,b])=>n.contains(document.elementFromPoint(x+a,y+b)));
  return {w,h,x,y,hits};
 });
 assert.ok(rect.w>=min&&rect.h>=min&&rect.hits.every(Boolean),selector+JSON.stringify(rect));
 return [rect.w,rect.h];
}
async function assign(kind,count=6,board=0){
 await page.evaluate(({kind,count,board})=>{
  q.assign({stage:4,round:4,count,slots:4,board,words:['operation.'+kind,'book','game','like','have','i']});
  const s=q.c.getState();
  s.cardInstances['hand.0'].polishLevel=2;
  const extras=Array.from({length:32},(_,i)=>{
   const instanceId='copy.'+i;
   s.cardInstances[instanceId]={instanceId,cardDefId:'card.book',specialEffectId:null,polishLevel:i%4};
   s.activeCardIds.push(instanceId);return instanceId;
  });
  for(const [i,key]of ['taaffeite','malachite'].entries())s.runes.instances[s.runes.orderedInstanceIds[i]].runeId='rune.'+key;
  q.c._state=s;
  q.f.assignPiles(q.c,{hand:s.combat.handIds,sentence:s.combat.sentenceSlots,discard:kind==='retrieve'?extras:[]});
  q.show();
 },{kind,count,board});
 await settle(page);
}
try{
 await boot(page);
 await page.evaluate(async()=>{
  const {renderReward}=await import('/src/ui/progression.js');
  const old=q.command.bind(q);
  q.command=async msg=>{
   if(!['OPEN_OPERATION','CANCEL_OPERATION','USE_OPERATION'].includes(msg.type))return old(msg);
   const result=q.f.checked(q.c,msg);
   if(result.operationEffect){
    q.f.checked(q.c,{type:'FINISH_OPERATION',effectId:result.operationEffect.effectId});
    q.show();
   }
   return result;
  };
  q.reward=()=>{
   q.reset();const s=q.c.getState();s.combat.enemyState.hp=0;
   s.combat.rulesSnapshot.taaffeiteVictoryGold=1;s.combat.rulesSnapshot.taaffeiteExtraTurns=2;
   q.c._settleVictory(s);renderReward(q.root,s,{command:q.command});
  };
 });
 for(const [idx,[width,height]]of sizes.entries()){
  if(engine!=='chromium'&&![0,4,9,13].includes(idx))continue;
  if(process.env.BETA_VIEW&&!process.env.BETA_VIEW.split(',').includes(String(idx)))continue;
  const short=idx===0||idx===4,save=[0,2,4,6,9,13].includes(idx);
  console.log(width,height);
  await page.setViewportSize({width,height});
  const row={width,height,hands:[]};
  for(const n of [10,12,6]){
   await assign('retrieve',n,short?24:5);
   row.hands.push([n,await hit(op+'.operation-use'),await hit(op+'.card-select')]);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  if(save)await shot(width+'-hand');
  if(idx===13){
   const use=el(op+'.operation-use');
   const before=await page.evaluate(()=>q.c.getState());
   await use.focus();await page.keyboard.press('Enter');
   await el(dialog+' .beta-target').waitFor();
   await page.keyboard.press('Enter');
   assert.match(await el(dialog+' h2').innerText(),/1\/2/);
   assert.equal(await el(confirm).isDisabled(),true);
   await close();
   assert.ok(await use.evaluate(n=>document.activeElement===n));
   assert.deepEqual(await page.evaluate(()=>q.c.getState()),before);
  }
  await tap(op+'.card-body');
  assert.match(await el('dialog[open]').innerText(),/되찾기/);await close();
  await tap(op+'.operation-use');
  await hit(dialog+' .beta-target',44);
  await tap('[data-target-id="copy.0"]');
  await tap('[data-target-id="copy.0"]');
  await tap('[data-target-id="copy.1"]');
  await tap('[data-target-id="copy.31"]');
  row.confirm=await hit(confirm,44);
  assert.match(await el(dialog+' h2').innerText(),/2\/2/);
  assert.match(await el(dialog+' .beta-summary').innerText(),/book ✦ \+1 · book ✦ \+3/);
  if(save)await shot(width+'-targets');
  await tap(confirm);
  await el(dialog).waitFor({state:'detached'});
  const taken=await page.evaluate(()=>q.c.getState().combat);
  assert.deepEqual(taken.handIds.slice(-2),['copy.1','copy.31']);
  assert.equal(taken.operationHistory.length,1);
  await tap('.rune-title-action:visible');
  const title=await el('dialog[open]').innerText();
  assert.match(title,/타파이트/);assert.match(title,/공작석/);
  await tap('.equipped-row');assert.match(await el('dialog[open]').innerText(),/타파이트/);await close();
  if(short){
   await assign('exchange',6,24);
   const before=await page.evaluate(()=>q.c.getState());
   await tap(op+'.operation-use');await tap('[data-cost-id="hand.1"]');
   await page.setViewportSize({width:height,height:width});await settle(page);
   await hit(dialog+' .beta-target',44);
   await page.getByRole('button',{name:'이전',exact:true}).tap();
   await close();
   assert.deepEqual(await page.evaluate(()=>q.c.getState()),before);
   await page.setViewportSize({width,height});await settle(page);
   await tap(op+'.operation-use');await tap('[data-cost-id="hand.1"]');await tap('[data-target-id="copy.2"]');
   const b=await el(confirm).boundingBox();
   // Queue both input packets before waiting for the first rendered hand.
   // A round trip can exceed the double-tap interval on a busy machine.
   const point=[b.x+b.width/2,b.y+b.height/2];
   await Promise.all([page.touchscreen.tap(...point),page.touchscreen.tap(...point)]);
   await el(dialog).waitFor({state:'detached'});
   const final=await page.evaluate(()=>q.c.getState().combat);
   assert.equal(final.operationHistory.length,1);assert.equal(final.sentenceSlots.length,24);
   assert.deepEqual(final.handIds.slice(-1),['copy.2']);
  }
  await page.evaluate(()=>q.reward());
  await el('dialog .victory-summary').waitFor();
  assert.match(await el('.victory-summary').innerText(),/타파이트 \+1/);
  await close();
  observed.push(row);assert.deepEqual(errors,[]);
 }
} catch(e){await shot('error');throw e;}
finally{
 await writeFile(out+'/sizes.json',JSON.stringify({observed,errors},null,2));
 await browser.close();
}
