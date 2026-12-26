// Synthetic browser stores only. The Hall service below is a read-only fixture.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5218/';
const production=process.argv.includes('--production');
const output=process.env.BETA096_UI_DIR??'.local-validation/beta096/ui';
await mkdir(output,{recursive:true});
const dimensions=[[320,568],[360,800],[390,844],[667,375],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080]];
const sizes=production?[[390,844]]:process.argv.includes('--quick')?[[320,568],[667,375],[1366,768]]:dimensions;
const engines=process.argv.includes('--chromium')?[chromium]:process.argv.includes('--webkit')?[webkit]:[chromium,webkit];
const evidence=[];
const decks=['traveler','herald','editor','collector','storyteller'];
const names=['여행자','전령','편집자','수집가','이야기꾼'];

async function grant(page,{selected='traveler',ids=decks.slice(1),ack=false,retroactive=false,muted=false,effectsOff=false}={}){
  return page.evaluate(async({selected,ids,ack,retroactive,muted,effectsOff})=>{
    const {LocalStore,newProfile}=await import('/src/services/localStore.js');
    const {grantStarterDecks,acknowledgeStarterDecks}=await import('/src/game/starterUnlocks.js');
    const db=new LocalStore();
    await db.init();
    const p=newProfile('시험 원정');
    // Each fixture is a different owner. The first IndexedDB key is selected on restart.
    p.playerId='ui-fixture-'+(99-(await db.listProfiles()).length);
    p.selectedStarterDeckId=selected;
    p.guidedTutorialCompletedVersion='0.2.1';
    p.guideSeen=true;
    p.difficulty2Unlocked=true;
    p.settings={...p.settings,muted,effectsOff};
    const profile=grantStarterDecks(p,ids.map(id=>({id,source:'UI fixture',retroactive})));
    await db.saveProfile(ack?acknowledgeStarterDecks(profile,ids):profile);
    return p.playerId;
  },{selected,ids,ack,retroactive,muted,effectsOff});
}

async function reachable(locator,tag){
  const box=await locator.evaluate(node=>{
    const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    const target=document.elementFromPoint(x,y);
    return {x:r.x,y:r.y,w:r.width,h:r.height,inside:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
      hit:node.contains(target),target:target?.className,dialog:node.closest('dialog')?.getBoundingClientRect()?.toJSON()};
  });
  assert(box.inside&&box.hit&&box.w>=43&&box.h>=43,tag+' '+JSON.stringify(box));
}
async function mockHall(p,shot,locked=false){
  await p.evaluate(async unlockedStarterDeckIds=>{
    const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
    const {DIFFICULTY_RULESETS}=await import('/shared/hallLocalContract.js');
    const entries=['traveler','collector','editor','herald','storyteller',undefined].map((starterDeckId,i)=>({
      displayName:['용감한 나침반','초록 여행 가방','작은 깃펜','편지 배달부','밤의 별자리','이전 기록'][i],
      uid:'fixture'+i,clearedBattles:50-i,bestDamage:3000-i*91,starterDeckId,rulesetId:DIFFICULTY_RULESETS[i%2],appVersion:i===5?'0.90.5':'0.90.6'
    }));
    openHallOfFame({persistent:true,getStatus:async()=>({state:'LOCAL_ONLY',persistent:true}),
      listTop:async()=>({uid:'fixture1',entries:entries.map(({appVersion,rulesetId,...row})=>row)}),
      deviceSummary:async()=>({runs:entries,best:entries[1],clears:[]})},
      {profile:{playerId:'ui',displayName:'초록 여행 가방',unlockedStarterDeckIds},rulesetId:DIFFICULTY_RULESETS[0]});
  },locked?['traveler']:decks);
  await p.locator('.hall-entry').first().waitFor();
  const expected=locked?['여행자','????','????','????','????','기존']:['여행자','수집가','편집자','전령','이야기꾼','기존'];
  assert.deepEqual(await p.locator('.hall-entry .starter-badge').allTextContents(),expected);
  await shot(locked?'hall-hidden':'hall');
  await p.locator('#hall-device').click();
  await p.locator('.device-history summary').click();
  assert.deepEqual(await p.locator('.device-history .starter-badge').allTextContents(),expected);
  await shot(locked?'history-hidden':'history');
  await p.keyboard.press('Escape');
  await p.locator('.hall-dialog').waitFor({state:'detached'});
}

async function privacy(browser){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultNavigationTimeout(180000);
  await p.routeWebSocket('**/*',()=>{});
  try{
    await p.goto(base);
    await p.locator('#choose-starter').tap();
    const picker=p.locator('.starter-picker');
    const options=picker.locator('.starter-options button');
    assert.equal(await options.count(),5);
    for(const [width,height] of dimensions){
      if(process.env.BETA096_WIDTHS&&!process.env.BETA096_WIDTHS.split(',').includes(String(width)))continue;
      const tag=browser.browserType().name()+'-'+width;
      await p.setViewportSize({width,height});
      await p.waitForFunction(()=>Math.abs(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--visual-height'))-innerHeight)<2);
      await p.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      for(const i of [1,2,3,4]){
        const item=options.nth(i);
        try{await reachable(item,tag);}
        catch(error){await p.screenshot({path:output+'/'+tag+'-masked-failure.png'});throw error;}
        await item.click();
        assert.equal(await item.getAttribute('aria-pressed'),'true');
        assert.equal(await item.locator('b').textContent(),'??');
        assert.equal(await item.locator('.starter-mystery').textContent(),'??');
        assert.equal(await picker.locator('h3').textContent(),'??');
        assert.equal(await picker.locator('.starter-details p').first().textContent(),'??');
        assert.equal(await picker.locator('.starter-stats,.starter-benefit,.starter-equipment,.starter-info .starter-emblem').count(),0);
        assert(!/전령|편집자|수집가|이야기꾼|herald|editor|collector|storyteller/i.test(await picker.innerHTML()));
        try{await reachable(picker.locator('.starter-confirm'),tag);}
        catch(error){await p.screenshot({path:output+'/'+tag+'-confirm-failure.png'});throw error;}
        assert(await picker.locator('.starter-confirm').isDisabled());
        if(i===3&&[320,390,667,1366].includes(width))await p.screenshot({path:output+'/'+tag+'-locked.png'});
      }
      console.log(tag,'locked labels and controls OK');
    }
    await p.keyboard.press('Escape');
    await picker.waitFor({state:'detached'});
    await p.setViewportSize({width:390,height:844});
    const shot=name=>p.screenshot({path:output+'/'+browser.browserType().name()+'-390-'+name+'.png'});
    await mockHall(p,shot,true);
    await mockHall(p,shot);
  }finally{await p.close();}
}

async function previewSeed(browser){
  const p=await browser.newPage({viewport:{width:1366,height:768}});
  p.setDefaultNavigationTimeout(180000);
  await p.routeWebSocket('**/*',()=>{});
  try{
    await p.goto(base);
    await p.locator('#choose-starter').waitFor();
    await grant(p,{selected:'collector',ack:true});
    const start=async times=>{
      await p.goto(base+'?debug=1&preview-check='+times);
      await p.locator('#choose-starter[data-deck=collector]').waitFor();
      await p.locator('#difficulty').selectOption('2');
      await p.locator('.seed-details summary').click();
      await p.locator('#run-seed').fill('school-wednesday');
      if(times){
        await p.locator('#choose-starter').click();
        for(let n=0;n<times;n++){
          await p.keyboard.press('ArrowRight');
          assert.equal(await p.locator('.starter-options [aria-pressed=true]').getAttribute('data-deck'),decks[(4+n)%5]);
        }
        await p.locator('.starter-confirm').click();
        await p.locator('.starter-picker').waitFor({state:'detached'});
      }
      await p.locator('#start-run').click();
      await p.locator('#start-battle').click();
      await p.locator('#first-battle-start').click();
      await p.locator('.hand-section').waitFor();
      return p.evaluate(()=>{
        const s=window.__SB_DEV__.getState();
        return {seed:s.config.seed,difficulty:s.config.difficulty,deck:s.config.starterDeckId,
          ids:s.activeCardIds,cards:s.cardInstances,runes:s.runes,rng:s.rng,hand:s.combat.handIds,
          draw:s.combat.drawIds,enemy:s.combat.enemyState.id,rules:s.combat.rulesSnapshot};
      });
    };
    const first=await start(0);
    assert.deepEqual([first.seed,first.deck,first.difficulty,first.ids.length,first.hand.length],
      ['school-wednesday','collector',2,40,8]);
    assert.deepEqual(await start(20),first);
    console.log(browser.browserType().name(),'0 vs 20 previews OK');
  }finally{await p.close();}
}

async function offlineRotation(browser){
  const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:744},reducedMotion:'reduce'});
  const p=await context.newPage(),tag=browser.browserType().name()+'-offline';
  p.setDefaultNavigationTimeout(180000);
  try{
    await p.routeWebSocket('**/*',()=>{});
    await p.route('**/deck-emblems.png',r=>r.abort());
    await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
    await p.goto(base);
    await p.locator('#choose-starter').waitFor();
    await p.addStyleTag({content:`
      html:root{--safe-bottom:16px!important;--safe-top:20px!important;--safe-right:18px!important;--safe-left:18px!important}
      .starter-dialog .starter-details p{font-size:19px!important}
    `});
    await context.setOffline(true);
    await p.locator('#choose-starter').tap();
    await p.locator('.starter-options button').nth(4).tap();
    for(const [width,height] of [[390,744],[844,390],[390,844]]){
      await p.setViewportSize({width,height});
      await p.waitForFunction(()=>document.documentElement.dataset.portrait===String(innerHeight>innerWidth));
      const title=p.locator('.starter-picker h3');
      assert.equal(await title.textContent(),'??');
      assert.equal(await p.locator('.starter-medallion .starter-mystery').textContent(),'??');
      const confirm=p.locator('.starter-picker .starter-confirm');
      await reachable(confirm,tag);
      assert(await confirm.isDisabled());
      const safe=await p.locator('.starter-picker').evaluate(n=>{
        const r=n.getBoundingClientRect();
        return r.top>=19&&r.left>=17&&r.bottom<=innerHeight-15&&r.right<=innerWidth-17;
      });
      await p.screenshot({path:output+'/'+tag+'-'+width+'-'+height+'.png'});
      assert(safe,tag+' insets '+width+' '+JSON.stringify(await p.locator('.starter-picker').evaluate(n=>[n.getBoundingClientRect(),getComputedStyle(n).getPropertyValue('--safe-left'),innerWidth,innerHeight])));
    }
    await p.evaluate(()=>{
      window.inputLog=[];
      for(const type of ['pointerdown','pointerup','click','pointercancel','atlas:cancel-drag'])window.addEventListener(type,e=>{
        window.inputLog.push([type,e.pointerId,e.clientX,e.clientY,e.target.closest?.('button')?.dataset.deck]);
      },true);
    });
    const traveler=p.locator('.starter-options [data-deck=traveler]');
    await traveler.tap();
    await p.waitForTimeout(400);
    const first=await p.evaluate(()=>window.inputLog.slice());
    // WebKit can deliver pointercancel during rotation followed by a legacy click.
    // That gesture must not change the viewed card, but a fresh tap must work.
    if(first.some(([type])=>type==='pointercancel')){
      assert(await p.locator('.starter-picker .starter-confirm').isDisabled());
      assert.equal(await p.locator('.starter-picker h3').textContent(),'??');
      await traveler.tap();
    }
    await p.locator('.starter-confirm:enabled').waitFor({timeout:3000});
    assert.equal(await p.locator('.starter-picker h3').textContent(),'여행자');
    await p.locator('.starter-picker .starter-confirm').tap();
    await p.locator('.starter-picker').waitFor({state:'detached'});
    assert.equal(await p.locator('#choose-starter').getAttribute('data-deck'),'traveler');
    console.log(tag,'OK');
  }finally{await context.close();}
}

async function run(browser,width,height){
  const tag=(production?'production-':'')+browser.browserType().name()+'-'+width;
  const touch=width<1366;
  const context=await browser.newContext({hasTouch:touch,isMobile:touch,viewport:{width,height},serviceWorkers:'block'});
  const p=await context.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.routeWebSocket('**/*',()=>{});
  p.setDefaultTimeout(30000);
  p.setDefaultNavigationTimeout(180000);
  const press=async loc=>touch?loc.tap():loc.click();
  const shot=async name=>p.screenshot({path:output+'/'+tag+'-'+name+'.png'});
  const choose=p.locator('#choose-starter');
  const picker=p.locator('.starter-picker');
  const option=id=>picker.locator('.starter-options button').nth(decks.indexOf(id));
  const confirm=picker.locator('.starter-confirm');
  const reveal=p.locator('.starter-reveal');
  const next=reveal.locator('.starter-confirm');
  const ready=async id=>p.locator('.starter-reveal[data-step=ready][data-deck="'+id+'"]').waitFor();
  try{
    await p.goto(base);
    await choose.waitFor({timeout:60000});
    await p.evaluate(()=>document.fonts.ready);
    await shot('lobby');
    await reachable(choose,tag+' picker');
    await reachable(p.locator('#start-run'),tag+' start');
    assert.equal(await p.locator('.difficulty-lock').textContent(),'난이도 1에서 50번째 전투를 클리어하면 열립니다.');
    await press(choose);
    await reachable(confirm,tag+' confirm');
    const art=await option('traveler').locator('.starter-emblem').evaluate(async n=>{
      const style=getComputedStyle(n);
      const img=new Image();
      img.src=style.backgroundImage.slice(5,-2);
      await img.decode();
      const r=n.getBoundingClientRect();
      return [img.naturalWidth,img.naturalHeight,style.backgroundPosition,Math.round(r.width-r.height),new URL(img.src).pathname];
    });
    assert.deepEqual(art,[1536,1024,'0% 0%',0,new URL('assets/lobby/deck-emblems.png',base).pathname]);
    assert.deepEqual(await picker.locator('[data-locked=true] b').allTextContents(),['??','??','??','??']);
    assert.deepEqual(await picker.locator('.starter-options .starter-mystery').allTextContents(),['??','??','??','??']);
    await press(option('collector'));
    assert(await confirm.isDisabled());
    assert.equal(await picker.locator('h3').textContent(),'??');
    assert.equal(await picker.locator('.starter-details p').first().textContent(),'??');
    assert.equal(await picker.locator('.starter-stats,.starter-benefit,.starter-equipment,.starter-info .starter-emblem').count(),0);
    assert(!/전령|편집자|수집가|이야기꾼|herald|editor|collector|storyteller/i.test(await picker.innerHTML()));
    assert.equal(await picker.locator('.starter-reason').textContent(),'해금 조건한 원정에서 영구 카드 40장을 동시에 보유하세요.');
    await shot('locked');
    await p.keyboard.press('Escape');
    await picker.waitFor({state:'detached'});
    assert.equal(await choose.getAttribute('data-deck'),'traveler');
    if(production){
      await p.locator('#player-name').fill('새로운 여행자');
      await press(p.locator('#start-run'));
      await p.locator('.intro-page [data-starter-deck=traveler]').waitFor();
      await shot('fresh');
      await p.goto(base+'?fresh-profile');
      await choose.waitFor();
      assert.equal(await p.locator('[aria-label="로컬 프로필 선택"] option:checked').textContent(),'새로운 여행자');
      assert.equal(await choose.getAttribute('data-deck'),'traveler');
      assert.deepEqual(errors,[]);
      console.log(tag,'art / masked chooser / new profile / restart OK');
      return;
    }
    await grant(p,{ack:true});
    await p.reload();
    await choose.waitFor();
    await press(choose);
    await press(option('editor'));
    await p.goBack();
    await picker.waitFor({state:'detached'});
    assert.equal(await choose.getAttribute('data-deck'),'traveler');
    await press(choose);
    for(const [i,id] of decks.entries()){
      await reachable(option(id),tag+' '+id);
      await press(option(id));
      assert.equal(await picker.locator('h3').textContent(),names[i]);
      assert.equal(await option(id).locator('.starter-emblem').evaluate(n=>getComputedStyle(n).backgroundPosition),
        ['0% 0%','50% 0%','100% 0%','0% 100%','50% 100%'][i]);
      assert.deepEqual(await picker.locator('dd').allTextContents(),[
        ['28','6','3','4','6'],['28','6','3','3','6'],['30','6','3','3','6'],
        ['40','8','3','4','6'],['24','6','3','4','6']][i]);
      assert(await confirm.isEnabled());
      assert(await picker.locator('.starter-info').evaluate(n=>n.scrollWidth<=n.clientWidth+1),tag+' detail clipping');
      if(width===1366||id==='collector')await shot(id);
    }
    await p.keyboard.press('ArrowLeft');
    assert.equal(await picker.locator('h3').textContent(),'수집가');
    await press(confirm);
    await picker.waitFor({state:'detached'});
    assert.equal(await choose.getAttribute('data-deck'),'collector');
    await p.waitForFunction(async()=>{
      const {LocalStore}=await import('/src/services/localStore.js');
      const db=new LocalStore();await db.init();
      return (await db.listProfiles())[0]?.selectedStarterDeckId==='collector';
    });
    await p.reload();
    await p.locator('#choose-starter[data-deck=collector]').waitFor();
    await p.locator('#difficulty').selectOption('2');
    await press(p.locator('#start-run'));
    await p.locator('.intro-page [data-starter-deck=collector]').waitFor();
    await shot('intro');
    await press(p.locator('#start-battle'));
    await p.locator('.preparation-resources [data-starter-deck=collector]').waitFor();
    await shot('preparation');
    await press(p.locator('#first-battle-start'));
    await p.locator('.hand-cards .word-card').first().waitFor();
    await shot('combat');
    await p.goto(base+'?profile-test=1');
    await choose.waitFor();
    await grant(p,{ids:['storyteller','editor'],muted:touch});
    await p.reload();
    await p.locator('.starter-reveal[data-deck=editor]').waitFor();
    await shot('back');
    await ready('editor');
    await reachable(next,tag+' reveal');
    await shot('front');
    await p.reload({waitUntil:'domcontentloaded'});
    await p.locator('.starter-reveal[data-deck=editor]').waitFor();
    const skipKey=width%2===0&&width>350?'Enter':'Space';
    await p.keyboard.down(skipKey);
    await p.keyboard.down(skipKey);
    await p.keyboard.up(skipKey);
    await ready('editor');
    await p.waitForTimeout(300);
    assert.equal(await reveal.getAttribute('data-deck'),'editor');
    await shot('restart');
    await press(next);
    await ready('storyteller');
    await shot('second');
    await next.dblclick();
    await reveal.waitFor({state:'detached'});
    await p.reload();
    await choose.waitFor();
    await p.waitForFunction(()=>!document.querySelector('#app').inert);
    assert.equal(await reveal.count(),0);
    if(width===390||width===1366||width===667){
      await grant(p,{retroactive:true,effectsOff:true});
      await p.reload();
      await p.locator('.starter-list').waitFor();
      await shot('summary');
      await press(p.locator('.starter-list button').first());
      await ready('herald');
      assert(!await reveal.evaluate(n=>n.classList.contains('is-animated')));
      await p.waitForTimeout(270);
      await press(next);
      await p.locator('.starter-list').waitFor();
      assert.equal(await p.locator('.starter-list button').count(),3);
      await p.waitForTimeout(270);
      await press(next);
      await reveal.waitFor({state:'detached'});
      await mockHall(p,shot);
      await mockHall(p,shot,true);
    }
    assert.deepEqual(errors,[]);
    console.log(tag,'OK');
  }catch(error){
    await shot('failure').catch(()=>{});
    console.error(tag,errors);
    throw error;
  }finally{
    evidence.push({tag,width,height,engine:browser.version(),errors});
    await context.close();
  }
}

for(const engine of engines){
  const browser=await engine.launch();
  try{
    if(process.argv.includes('--privacy')){
      await privacy(browser);
      if(process.argv.includes('--offline'))await offlineRotation(browser);
      continue;
    }
    if(process.argv.includes('--seed')){
      await previewSeed(browser);
      continue;
    }
    if(process.argv.includes('--offline')){
      await offlineRotation(browser);
      continue;
    }
    const selected=sizes.filter(([w])=>!process.env.BETA096_WIDTHS||process.env.BETA096_WIDTHS.split(',').includes(String(w)));
    const workers=Number(process.env.BETA096_WORKERS)||1;
    for(let i=0;i<selected.length;i+=workers){
      const group=await Promise.allSettled(selected.slice(i,i+workers).map(([w,h])=>run(browser,w,h)));
      const failed=group.find(result=>result.status==='rejected');
      if(failed)throw failed.reason;
    }
  }finally{await browser.close();}
}
if(evidence.length)await writeFile(output+'/'+(production?'production':'viewports-'+engines.map(e=>e.name()).join('-'))+'.json',JSON.stringify(evidence,null,2));
