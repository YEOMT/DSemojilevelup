/** Real submitted runes, controlled waits. Keep the previous beat's particles live. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const browser=await chromium.launch(),errors=[];
try{
 for(const [width,height] of [[390,690],[320,480],[844,310]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.SB_BASE_URL??'http://127.0.0.1:5788/')+'?debug=1#lobby');
  await page.locator('#start-run').waitFor();
  await page.evaluate(mountCombatQA);
  const result=await page.evaluate(async()=>{
   const ids=q.f.assignSentence(q.c,'I often read a useful book in the park.');
   const s=q.c.getState();
   for(const id of ids)s.cardInstances[id].polishLevel=1;
   const gear=['svo','polished'].map(id=>({instanceId:id,runeId:'rune.'+id,level:2}));
   s.runes.orderedInstanceIds=gear.map(r=>r.instanceId);
   s.runes.instances=Object.fromEntries(gear.map(r=>[r.instanceId,r]));
   q.c._state=s;
   const r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
   const expected=r.scoreTimeline.filter(e=>e.sourceType==='RUNE').map(e=>e.eventId);
   const state=JSON.stringify(q.c.getState());
   q.show(true,s);q.view.beginPresentation();
   const num=()=>Number(document.querySelector('.score-overlay')?.dataset.value);
   const nodes=()=>document.querySelectorAll('.combo-particle,.rune-fx-node').length;
   const shots=[],waves=[],applied=[];
   let peak=0;
   const view=q.p.createDOMPresentation(q.view.element,{audio:{playScoreCue(e){
    if(e.sourceType!=='RUNE')return;
    const wave=document.querySelector('.rune-fx-wave');
    if(wave?.dataset.after===String(e.after)&&num()===e.after)waves.push(e.eventId);
   }}});
   const fly=view.flyRune,score=view.onScore;
   view.onScore=(e,ctx)=>{score(e,ctx);applied.push(num());peak=Math.max(peak,nodes());};
   view.flyRune=(e,ctx)=>{
    fly(e,ctx);
    const trails=document.querySelectorAll('.rune-flight');
    const a=trails[0]?.getAnimations()[0];
    if(trails.length===1&&trails[0].dataset.runeId===e.sourceId&&a&&num()===e.before){
     const {delay,duration}=a.effect.getTiming();
     const prev=r.scoreTimeline[r.scoreTimeline.indexOf(e)-1];
     const expectedDelay=prev.sourceType==='RUNE'?prev.eventId===expected[0]?85:105:Math.round(({COMPLETE_BONUS:280,MAIN_FRAME:320}[prev.phase]??295)/2)-75;
     if(delay===expectedDelay&&duration===75)shots.push(e.eventId);
    }
    peak=Math.max(peak,nodes());
   };
   // The clock never waits for previous WAAPI cleanup. This reproduces the
   // saturated 24-node case without a real-device timing assumption.
   const played=await q.p.playAttack(r,view,{speed:2,wait:async()=>{}});
   return {expected,shots,waves,peak,status:played.status,residue:nodes(),
    exact:JSON.stringify(applied)===JSON.stringify(r.scoreTimeline.map(e=>e.after)),
    unchanged:state===JSON.stringify(q.c.getState())};
  });
  console.log(width,height,result);
  assert.equal(result.status,'FINISHED');
  assert.equal(result.expected.length,10);
  assert.deepEqual(result.shots,result.expected);
  assert.deepEqual(result.waves,result.expected);
  assert.ok(result.peak<=24&&result.exact&&result.unchanged);
  assert.equal(result.residue,0);
  // The preview does not dispatch a removal on first tap. Use a separate
  // Stage 3 copy with its normal entry grant, leaving the attack above intact.
  if(width===320){
   const id=await page.evaluate(async()=>{
    const {chooseServiceCard}=await import('/src/ui/servicePicker.js');
    const {grantStage3Entry}=await import('/src/game/timeCanyon.js');
    const state=q.c.getState();
    state.combat=null;state.progress={stageId:'stage.03',battleNumber:10,roundIndex:2};
    grantStage3Entry(state);
    const id=state.activeCardIds.find(id=>state.cardInstances[id].cardDefId==='card.will');
    q.confirmed=[];
    chooseServiceCard(state,{kind:'REMOVE',ids:state.activeCardIds,commit:id=>{q.confirmed.push(id);return {ok:true};}});
    return id;
   });
   const target=page.locator('[data-target-id="'+id+'"]');
   await target.tap();await page.locator('#confirm-card-service').tap();
   assert.match(await page.locator('.entry-warning').last().innerText(),/마지막 will.*미래 코어/);
   await page.locator('#cancel-reward-target').tap();
   assert.deepEqual(await page.evaluate(()=>q.confirmed),[]);
   await page.locator('#confirm-card-service').tap();
   await page.locator('#confirm-card-service').tap();
   assert.deepEqual(await page.evaluate(()=>q.confirmed),[id]);
   console.log('PASS last will removal preview, cancel, confirm');
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
