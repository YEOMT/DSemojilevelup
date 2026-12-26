// A test-only pending notification is restored on a second profile's genuine
// first battle. No enemy, damage, reward or settlement values are injected.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5218/';
const dir=process.env.BETA096_UI_DIR??'.local-validation/beta096/ui';
await mkdir(dir,{recursive:true});
const result=[];
const engines=process.argv.includes('--chromium')?[chromium]:process.argv.includes('--webkit')?[webkit]:[chromium,webkit];

async function createSlots(defeat){
  const {LocalStore,newProfile}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const {RunController}=await import('/src/game/runController.js');
  const {grantStarterDecks}=await import('/src/game/starterUnlocks.js');
  const db=new LocalStore({registry});
  await db.init();
  const name='별빛 여행자';
  const first={...newProfile(name),playerId:'a',selectedStarterDeckId:'invalid'};
  await db.saveProfile(first);
  const profile=grantStarterDecks({...newProfile(name),playerId:'b',guideSeen:true,difficulty2Unlocked:true,
    guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true},[{id:'editor',source:'UI fixture'}]);
  profile.settings.effectsOff=defeat;
  profile.settings.muted=defeat;
  await db.saveProfile(profile);
  const c=new RunController({profile});
  const send=(type,extra={})=>{
    const answer=c.dispatch({type,...extra});
    if(!answer.ok)throw Error(type+' '+answer.message);
  };
  send('NEW_RUN',{config:{seed:'school-wednesday'}});
  send('START_BATTLE');
  if(defeat){
    for(let i=0;i<5;i++)send('PREPARE');
  }else{
    for(const t of c.getState().combat.openingTrace.witnessSlots){
      const cardId=t.cardInstanceId;
      send('ADD_CARD',{cardId});
      send('SET_FORM',{cardId,formId:t.selection.formId});
    }
  }
  await db.saveRun(profile.playerId,1,c.getState());
}

for(const engine of engines){
  const browser=await engine.launch();
  try{
    for(const defeat of [false,true]){
      const tag=engine.name()+(defeat?'-defeat':'-victory');
      const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},
        reducedMotion:defeat?'reduce':'no-preference',serviceWorkers:'block'});
      const p=await context.newPage();
      p.setDefaultTimeout(30000);
      p.setDefaultNavigationTimeout(180000);
      const errors=[];
      p.on('pageerror',e=>errors.push(String(e)));
      await p.routeWebSocket('**/*',()=>{});
      const shot=name=>p.screenshot({path:dir+'/'+tag+'-'+name+'.png'});
      try{
        await p.goto(base);
        const picker=p.locator('#choose-starter');
        await picker.waitFor();
        await p.evaluate(createSlots,defeat);
        await p.reload();
        await picker.waitFor();
        assert.equal(await picker.getAttribute('data-deck'),'traveler');
        await p.locator('#load-run').tap();
        await p.getByLabel('저장한 여행자').selectOption('b');
        await p.locator('.save-slot .starter-badge').waitFor();
        await shot('slot');
        await p.getByLabel('슬롯 1 불러오기').tap();
        await p.locator('.hand-section').waitFor();
        const reveal=p.locator('.starter-reveal');
        assert.equal(await reveal.count(),0);
        await p.evaluate(async()=>{
          const {audio}=await import('/src/services/audio.js');
          window.revealSfx=[];
          window.inputLog=[];
          for(const type of ['pointerdown','pointerup','click'])window.addEventListener(type,event=>{
            const target=event.target.closest('button');
            window.inputLog.push([type,event.pointerId,event.pointerType,event.detail,target?.id||target?.textContent]);
          },true);
          const play=audio.play.bind(audio);
          audio.play=(name,options)=>{
            const fired=play(name,options);
            const step=document.querySelector('.starter-reveal')?.dataset.step;
            if(step)window.revealSfx.push({name,step,fired});
            return fired;
          };
          const put=IDBObjectStore.prototype.put;
          let fail=true;
          IDBObjectStore.prototype.put=function(value,...args){
            if(fail&&this.name==='profiles'&&value?.starterDeckUnlocks?.editor?.acknowledged){
              fail=false;throw new DOMException('Synthetic storage failure','QuotaExceededError');
            }
            return put.call(this,value,...args);
          };
        });
        if(defeat){
          await p.locator('.prepare-button').tap();
          await p.locator('dialog .primary').tap();
        }else{
          await p.locator('#attack-submit').tap();
          await p.locator('.presentation-locked').waitFor();
          assert.equal(await reveal.count(),0);
        }
        await p.locator('.starter-reveal[data-step=ready]').waitFor();
        assert.equal(await reveal.getAttribute('data-deck'),'editor');
        if(!defeat)assert.equal(await p.locator('.mixed-rewards').count(),0);
        const sfx=await p.evaluate(()=>window.revealSfx);
        assert.deepEqual(sfx.map(s=>s.name),defeat?[]:['card','operation','rune']);
        if(!defeat)assert.equal(sfx[2].step,'front');
        await shot('unlock');
        const next=reveal.locator('.starter-confirm');
        await p.waitForTimeout(300);
        await next.tap();
        await reveal.getByRole('alert').waitFor();
        await shot('retry');
        const box=await next.boundingBox();
        const tap=()=>p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
        await tap();
        await tap();
        await reveal.waitFor({state:'detached'});
        if(defeat){
          await p.locator('.defeat-summary').waitFor();
          await shot('result');
          await p.getByRole('button',{name:'로비',exact:true}).tap();
        }else{
          await p.locator('.mixed-rewards').waitFor();
          await shot('reward');
          await p.locator('#skip-reward').tap();
          await p.locator('#next-battle').waitFor();
          await p.getByRole('button',{name:'로비',exact:true}).tap();
          await p.getByRole('button',{name:'로비로',exact:true}).tap();
        }
        await picker.waitFor();
        assert.equal(await picker.getAttribute('data-deck'),'traveler');
        await picker.tap();
        assert.equal(await p.locator('[data-deck=editor]').getAttribute('data-locked'),'false');
        await p.keyboard.press('Escape');
        await p.getByLabel('로컬 프로필 선택').selectOption('a');
        await p.waitForFunction(()=>document.querySelector('[aria-label="로컬 프로필 선택"]').value==='a'&&
          !document.querySelector('.starter-picker'));
        await p.waitForFunction(()=>document.querySelector('#difficulty option[value="2"]').disabled);
        await picker.tap();
        assert.equal(await p.locator('.starter-options button').nth(2).getAttribute('data-locked'),'true');
        assert.equal(await p.locator('.starter-options button').nth(2).locator('b').textContent(),'??');
        assert.deepEqual(errors,[]);
        result.push({tag,sfx});
        console.log(tag,'OK',JSON.stringify(sfx));
      }catch(error){
        await shot('failure').catch(()=>{});
        console.error(tag,errors,await p.evaluate(()=>window.inputLog?.slice(-18)));
        throw error;
      }finally{await context.close();}
    }
  }finally{await browser.close();}
}
await writeFile(dir+'/outcomes-'+engines.map(e=>e.name()).join('-')+'.json',JSON.stringify(result,null,2));
