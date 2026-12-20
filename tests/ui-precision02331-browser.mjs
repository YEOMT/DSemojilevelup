/** Assigned combat geometry, plus real user interactions. Run against a local Vite server. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const label=process.argv[2]??'after', before=label==='before';
const out='.local-validation/v02331/'+label;
await fs.mkdir(out,{recursive:true});
const sizes=[[390,844],[1280,720],[360,640],[844,390],[1180,820],[1920,1080],[820,1180],[430,932],[320,568],[320,480]];
const rows=[],errors=[];
const browser=await chromium.launch();

function assign(boss){
  q.reset();
  if(boss){
    const s=q.c.getState();
    s.progress={stageId:'stage.03',roundIndex:4,battleNumber:12,contentBoundary:null};
    s.combat=null;s.milestoneIds=['STAGE1_CLEAR','STAGE2_CLEAR'];
    s.eligibility.runOwnUnlocks=['pack.svoo','rune.svoo','pack.time.past','pack.time.progressive','pack.time.perfect','pack.time.futureWill'];
    q.c._beginBattle(s);q.c._state=s;
  }
  q.f.assignSentence(q.c,'I have read books and you have read books.');
  const s=q.c.getState();
  s.runes.instances=Object.fromEntries(['sv','svc','svo'].map(key=>['qa.'+key,{instanceId:'qa.'+key,runeId:'rune.'+key,level:2}]));
  s.runes.orderedInstanceIds=Object.keys(s.runes.instances);
  s.combat.commaUnlocked=boss;
  s.combat.handIds=['she','remember','be','operation.nounSearch','book','make',...boss?['need','and','a','run']:[]].map((key,i)=>{
    const id='test.hand.'+i;
    s.activeCardIds.push(id);
    s.cardInstances[id]={instanceId:id,cardDefId:'card.'+key,polishLevel:i===5?3:0,specialEffectId:null};
    return id;
  });
  q.c._state=s;q.show();
}

async function geometry(){
  const one=s=>document.querySelector(s),box=s=>one(s).getBoundingClientRect();
  const {monsterViewFor}=await import('/src/ui/monsterArt.js');
  const body=monsterViewFor(one('.enemy-avatar')).visibleRect();
  const panel=box('.hand-section'),cs=getComputedStyle(one('.hand-section')),stage=box('.enemy-area');
  const cards=[...document.querySelectorAll('.hand-cards>.word-card:not([hidden])')].map(n=>n.getBoundingClientRect());
  const bottom=Math.max(...cards.map(c=>c.bottom)),top=Math.min(...cards.map(c=>c.top));
  const centerDiff=s=>{const r=box(s);return (r.bottom+r.top-stage.top-stage.bottom)/2};
  const detail={};
  for(const sel of ['.hand-section','.hand-center','.hand-cards','.card-pager','.hand-page-row','.rune-panel','.rune-title','.rune-title button','.rune-slot','.rune-info','.enemy-area','.enemy-info','.mobile-resources','.enemy-mechanics','.combat-sentence','.sentence-area','.battle-target-guide','.portrait-bottom-actions','.exchange-row','.pile-button']){
    const n=one(sel);if(!n)continue;
    const r=box(sel),style=getComputedStyle(n);
    detail[sel]=[r.x,r.y,r.width,r.height,style.padding,style.borderWidth,style.gridTemplateRows,n.scrollHeight-n.clientHeight];
  }
  const geometricFit=cards.every(r=>r.left>=panel.left&&r.right<=panel.right&&r.top>=panel.top)&&
    document.documentElement.scrollWidth<=innerWidth;
  return {geometricFit,count:cards.length,hand:panel.height,card:cards[0].height,top:top-panel.top,
    gap:panel.bottom-parseFloat(cs.borderBottomWidth)-bottom,screen:visualViewport.height+visualViewport.offsetTop-bottom,
    left:centerDiff('.mobile-resources'),right:centerDiff('.enemy-info'),foot:stage.bottom-body.top-body.height,
    stage:stage.height,body,detail};
}

function checkBounds(m,width,portrait,remaining){
  const minimum=portrait?(width>=760?8:width>=375?6:4):width>=1200?8:6;
  assert.ok(m.gap>=minimum-1 && m.screen>=8,'bottom clearance '+m.gap+'/'+m.screen);
  assert.ok(m.top>0&&m.geometricFit,'outside hand panel');
  const [x,y,w,h]=m.detail['.rune-title button'];
  assert.ok(w>=28&&h>=28&&x>=0&&y>=0&&y+h<=m.detail['.rune-slot'][1],'rune title hit area');
  if(!portrait)return;
  assert.ok(Math.abs(m.left)<=1&&Math.abs(m.right)<=1,'stage centers');
  assert.ok(m.foot>=Math.min(11,m.stage*.05)-1&&m.foot<=23,'ground '+m.foot);
  if(width>=600)assert.ok(m.card>=100&&m.card<=158,'tablet portrait hand');
  else assert.ok(m.card<=74,'phone hand cap');
  if(remaining!==undefined)assert.equal(m.count,remaining,'all remaining hand cards');
  else assert.ok(m.count===5||m.count===6,'first page capacity');
  assert.ok(m.detail['.exchange-row'][1]>=m.detail['.hand-section'][1]+2,'pile top inset');
  const hud=m.detail['.enemy-info'],resources=m.detail['.mobile-resources'];
  assert.ok(m.body.left>=resources[0]+resources[2]-1&&m.body.left+m.body.width<=hud[0]+1,'art crosses HUD');
  assert.ok(hud[3]<m.stage&&resources[3]<m.stage);
}

async function controls(p,tap,desktop){
  const first=s=>p.locator(s).first(),close=()=>tap(first('dialog[open] .dialog-header button'));
  const title=p.getByRole('button',{name:'나의 룬 · 장착 목록과 발동 조건',exact:true});
  await expect(title).toHaveText('나의 룬');
  await expect(p.locator('.rune-title button')).toHaveCount(1);
  await expect(p.locator('.rune-title > span')).toHaveText('3 / 3');
  await expect(p.locator('.rune-help')).toHaveCount(0);
  const previous=await p.evaluate(()=>q.c.getState());
  await tap(title);await expect(p.locator('dialog[open]')).toContainText('발동 조건');await close();
  if(desktop){
    for(const key of ['Enter','Space']){
      await first('button.rune-toggle-number').focus();await p.keyboard.press('Shift+Tab');
      await expect(title).toBeFocused();await p.keyboard.press(key);
      await expect(p.locator('dialog[open]')).toContainText('위에서 아래');await close();
    }
  }
  await tap(first('.rune-info'));await expect(p.locator('dialog[open]')).toBeVisible();await close();
  assert.deepEqual(await p.evaluate(()=>q.c.getState()),previous);
  const down=first('.rune-down');
  if(await first('button.rune-toggle-number').isVisible()){
    if(!await down.isVisible())await tap(first('button.rune-toggle-number'));
    await tap(down);
  }else{
    await tap(first('.rune-info'));await tap(first('.rune-backward'));
    await expect(first('.reader-order')).toHaveText('발동 순서 2/3');await close();
  }
  await expect(first('[data-rune-instance-id]')).toHaveAttribute('data-rune-instance-id','qa.svc');
  await tap(first('.hand-cards .card-select'));
  await expect(p.locator('#discard-selected')).toHaveText('1장 버리기');
  await expect(p.locator('#attack-submit')).toBeDisabled();
  await p.waitForTimeout(180);
  const m=await p.evaluate(geometry);assert.ok(m.gap>=4&&m.geometricFit);
  await tap(p.locator('#discard-selected'));
  await p.waitForFunction(count=>q.c.getState().combat.exchangesRemaining===count-1,previous.combat.exchangesRemaining);
  await tap(first('.hand-cards [data-card-id="test.hand.2"] .card-body'));
  const placed=p.locator('.combat-sentence [data-card-id="test.hand.2"]');
  await tap(placed.locator('.form-button'));
  await tap(p.locator('dialog[open] .form-choice').filter({hasText:/was/}).first());
  await expect(placed.locator('.card-word')).toHaveText('was');
  // The detail button only exists on a dual-use or temporary card.
  await p.evaluate(()=>{
    const s=q.c.getState();s.cardInstances['test.hand.1'].cardDefId='card.help';q.c._state=s;q.show();
  });
  await tap(first('.hand-cards .card-info'));await expect(p.locator('dialog[open]')).toContainText('카드 상세');await close();
  await p.evaluate(()=>q.show(true));await expect(title).toBeDisabled();
}

async function defeat(){
  const {renderResult}=await import('/src/ui/progression.js');
  const s=q.c.getState();s.status='DEFEAT';s.stats.bestAttack=1128;
  s.finale={bestAttackSnapshot:{sentenceText:'I have read books and you have read books.'}};
  q.view.cleanup();renderResult(q.root,s,{onRetrySeed:()=>window.retry=true,onNew:()=>{},onLoad:()=>{},onRecords:()=>{},onLobby:()=>{}});
}

try{
 for(const [width,height] of sizes){
  if(process.argv[3]&&!process.argv.slice(3).includes(String(width)))continue;
  const key=width+'x'+height,touch=width<1200,portrait=height>width;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:width<900});
  p.on('pageerror',e=>errors.push(key+' '+e.message));
  p.setDefaultTimeout(6000);
  const photo=name=>p.screenshot({path:out+'/'+key+'-'+name+'.jpg',quality:88});
  const tap=locator=>touch?locator.tap():locator.click();
  try{
    await p.goto(process.env.SB_BASE_URL??'http://127.0.0.1:5173/');
    await p.locator('#start-run').waitFor();await p.evaluate(mountCombatQA);
    for(const boss of [false,true]){
      await p.evaluate(assign,boss);
      await p.locator('.monster-art-motion img:visible').first().waitFor();await p.evaluate(()=>document.fonts.ready);
      await p.waitForTimeout(350);
      const m=await p.evaluate(geometry);
      rows.push({key,boss,...m});
      console.log(key,boss?'boss':'six',...[m.count,m.hand,m.card,m.gap,m.screen,m.left,m.right,m.foot,m.stage].map(v=>+v.toFixed(1)));
      await photo(boss?'boss':'six');
      if(!before){
        checkBounds(m,width,portrait);
        if(!boss){
          if(!touch)assert.equal(m.count,6);
          await controls(p,tap,!touch);
        }else if(m.count<10){
          await tap(p.locator('.card-pager>button').last());
          await expect(p.locator('.hand-cards')).toHaveAttribute('data-page','1');
          checkBounds(await p.evaluate(geometry),width,portrait,10-m.count);
          await tap(p.locator('.card-pager>button').first());
        }
      }
    }
    if([390,1280,844,820,360].includes(width)){
      await p.evaluate(defeat);
      if(!before)await expect(p.locator('.scene-backdrop-full[data-ready=true]')).toHaveCSS('background-image',/assets\/defeat\/background\.png/);
      await p.waitForTimeout(300);await photo('defeat');
      await tap(p.getByRole('button',{name:'같은 시드로 재도전'}));assert.equal(await p.evaluate(()=>window.retry),true);
    }
  }catch(e){errors.push(key+' '+e.message.slice(0,320)+' '+e.stack?.split('\n').find(s=>s.includes('file:')));}
  finally{await p.close();}
  await fs.writeFile(out+'/results.json',JSON.stringify({rows,errors},null,2));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
