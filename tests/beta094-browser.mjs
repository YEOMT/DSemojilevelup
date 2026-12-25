// Browser checks use a real deficit save from beta094-journey and a
// separately assigned set of cards for the Library. No production hooks.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {chromium,webkit} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';
import {choose} from './helpers/grammar0244.js';
import {RunController} from '../src/game/runController.js';
const dir='.local-validation/beta094/';
mkdirSync(dir+'ui',{recursive:true});
const source=JSON.parse(readFileSync(dir+'play47-0.json'));
const keep=id=>!['card.if','card.will','card.can'].includes(source.cardInstances[id].cardDefId);
for(const k of ['handIds','drawIds','discardIds'])source.combat[k]=source.combat[k].filter(keep);
for(const id of source.activeCardIds.filter(id=>!keep(id)))delete source.cardInstances[id];
source.activeCardIds=source.activeCardIds.filter(id=>source.cardInstances[id]);
const save=new RunController({initialState:source}).getState();
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  for(const [width,height] of [[390,844],[844,390],[1024,768],[1366,768]]){
   const tag=engine.name()+'-'+width;
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width<1000,serviceWorkers:'block'});
   const p=await context.newPage(),errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
   p.setDefaultTimeout(18000);
   const press=async loc=>width>=1200?loc.click():loc.tap();
   const shot=key=>p.screenshot({path:dir+'ui/'+tag+'-'+key+'.png'});
   try{
    await boot(p);
    await p.evaluate(s=>{q.c._state=s;q.show();},save);
    await settle(p);
    await press(p.locator('.boss-guide-button:visible'));
    const guide=p.locator('.boss-guide-dialog');
    await guide.waitFor();
    assert.equal(await guide.locator('[data-support]').count(),2);
    assert.match(await guide.innerText(),/will → would/);
    await shot('guide');
    await press(guide.locator('[data-support]').filter({hasText:'will'}));
    await p.waitForFunction(()=>q.c.getState().combat.sentenceSlots.length===1);
    await press(p.locator('.combat-sentence .form-button:visible').first());
    await press(p.locator('[data-form-id="form.will.would"]'));
    assert.equal(await p.evaluate(()=>q.c.getState().combat.sentenceSlots[0].selection.formId),'form.will.would');
    const tokens=choose('It is healthy to run').snapshot.orderedTokens;
    await p.evaluate(tokens=>{
     q.reset();q.resolution=null;
     const s=q.c.getState();
     s.progress={stageId:'stage.09',roundIndex:4,battleNumber:42,contentBoundary:null};
     s.combat=null;
     s.eligibility.runOwnUnlocks=['pack.infinitive','pack.libraryWords.reward'];
     const ids=tokens.map(({cardDefId},i)=>{
      const instanceId='probe.'+i;
      s.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:0,specialEffectId:null};
      s.activeCardIds.push(instanceId);return instanceId;
     });
     q.c._beginBattle(s);q.c._state=s;
     q.f.assignPiles(q.c,{hand:ids.slice(-1),sentence:ids.slice(0,-1).map((cardInstanceId,i)=>({cardInstanceId,selection:{formId:tokens[i].selectionId}}))});
     q.show();
    },tokens);
    await settle(p);
    await press(p.locator('.hand-cards [data-card-id="probe.4"] .card-body'));
    await shot('target');
    await press(p.locator('#attack-submit'));
    await p.waitForFunction(()=>q.resolution&&!q.presenting,null,{timeout:45000});
    const row=await p.evaluate(()=>{
     const s=q.c.getState(),r=q.resolution;
     return [r.analysis.credit.grade,r.scoreTimeline.filter(e=>e.phase==='REGION').length,r.finalPower,
       s.combat.enemyState.hp,s.combat.libraryTurnEnds.at(-1)?.actualHeal,s.stats.history.length];
    });
    console.log(tag,row);
    assert.equal(row[0],'FULL');assert.equal(row[1],1);
    assert(row[2]>0);assert.equal(row[3],3000-row[2]);assert.equal(row[4],0);assert.equal(row[5],1);
    assert.deepEqual(errors,[]);
   }catch(e){await shot('error').catch(()=>{});throw e;}finally{await context.close();}
  }
 }finally{await browser.close();}
}
