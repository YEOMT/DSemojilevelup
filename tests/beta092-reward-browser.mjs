import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const out='.local-validation/beta092/ui';
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
 for(const [width,height]of [[390,844],[844,390],[1024,768],[1366,768]]){
  const mobile=width<1300;
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
   ...(width===390?{recordVideo:{dir:out,size:{width,height}}}:{})});
  const p=await context.newPage();
  p.on('pageerror',e=>console.error(e.message));
  p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
  const action=async loc=>mobile?loc.tap():loc.click();
  const button=name=>p.getByRole('button',{name,exact:true}).first();
  const shot=name=>p.screenshot({path:out+'/reward-'+width+'-'+name+'.png'});
  console.log(width);
  try{
   await p.goto(base);await p.locator('#start-run').waitFor();
   const before=await p.evaluate(async()=>{
    const {RunController}=await import('/src/game/runController.js'),{newProfile,LocalStore}=await import('/src/services/localStore.js');
    const {renderReward}=await import('/src/ui/progression.js'),{registry}=await import('/src/data/language/index.js');
    const {assignSentence,checked}=await import('/tests/helpers/waterways-state.js');
    const c=window.rewardC=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1'}});
    checked(c,{type:'NEW_RUN',config:{seed:'reward092'}});checked(c,{type:'START_BATTLE'});
    const s=c.getState();
    s.combat=null;s.progress={stageId:'stage.01',roundIndex:2,battleNumber:3,contentBoundary:null};
    s.runes.orderedInstanceIds=['taaffeite','sv','svo'];
    for(const instanceId of s.runes.orderedInstanceIds)s.runes.instances[instanceId]={instanceId,runeId:'rune.'+instanceId,level:instanceId==='taaffeite'?2:3};
    c._beginBattle(s);c._state=s;
    assignSentence(c,'I like a very good book');
    const r=checked(c,{type:'SUBMIT'}).resolution;
    if(!r.killed)throw Error('power '+r.finalPower);
    checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
    const db=await new LocalStore({registry}).init();
    await db.saveRun('local',1,c.getState());const state=await db.loadRun('local',1);
    if(JSON.stringify(state)!==JSON.stringify(c.getState()))throw Error('redrawn');
    renderReward(document.querySelector('#app'),state,{command:cmd=>{
     const result=c.dispatch(cmd);
     window.lastChoice={cmd,result};return result;
    }});
    return state;
   });
   await p.waitForTimeout(350);
   await shot('choices');
   const upgrade=p.locator('[data-rune-id="rune.taaffeite"].reward-choice');
   assert.match(await upgrade.innerText(),/Lv.2 → Lv.3/);
   await action(button('룬 획득'));await button('교체 취소').waitFor();
   await p.waitForTimeout(400);await shot('cancel');
   await action(button('교체 취소'));
   await action(p.locator('summary').filter({hasText:'효과 확인'}));
   await upgrade.scrollIntoViewIfNeeded();await p.waitForTimeout(400);await shot('details');
   assert.deepEqual(await p.evaluate(()=>rewardC.getState()),before);
   await action(button('강화하기'));
   const {result,after,dup}=await p.evaluate(()=>({result:lastChoice.result,after:rewardC.getState(),dup:rewardC.dispatch(lastChoice.cmd)}));
   assert.ok(result.ok,JSON.stringify(result));
   assert.equal(dup.ok,false);
   assert.equal(after.runes.instances.taaffeite.level,3);
   assert.deepEqual(after.economy,before.economy);
   assert.deepEqual(after.runes.orderedInstanceIds,before.runes.orderedInstanceIds);
   assert.deepEqual(after,await p.evaluate(()=>rewardC.getState()));
  }catch(e){await shot('error');throw e}
  finally{await context.close();if(p.video())await p.video().saveAs(out+'/reward-cancel.webm')}
 }
}finally{await browser.close()}
