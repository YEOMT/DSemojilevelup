import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5194/',out=process.env.SB_HEAT_OUT??'.local-validation/v0181/heat';await fs.mkdir(out,{recursive:true});
const report={scope:'Display-only heat fixtures are separate from assigned physical-card controller attacks. Neither is natural campaign play.',checks:[],captures:[],notRun:['Physical device touch and human listening'],errors:[]};
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});let context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();
const pass=(name,data={})=>{report.checks.push({name,status:'PASS',...data});console.log('PASS',name);};
async function mount(){page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{const {createScoreOverlay,scoreOverlayGeometry}=await import('/src/ui/scoreOverlay.js');window.heatqa={createScoreOverlay,scoreOverlayGeometry};q.show=function(locked=false,state=this.c.getState()){this.view=window.renderHeatCombat(this.root,state,{previous:this.view,locked,command:c=>this.command(c)});};window.renderHeatCombat=(await import('/src/ui/combat.js')).renderCombat;
  heatqa.reset=(settings={})=>{heatqa.overlay?.clear();q.reset();q.f.assignSentence(q.c,'I have read books and you have read books.');q.show(true);q.view.beginPresentation();heatqa.before=JSON.stringify(q.c.getState());heatqa.overlay=createScoreOverlay(q.view.element);heatqa.overlay.begin('display-fixture.'+JSON.stringify(settings),settings);};
  heatqa.measure=()=>{const n=heatqa.overlay.number,l=heatqa.overlay.label,r=n.getBoundingClientRect(),lr=l.getBoundingClientRect(),g=scoreOverlayGeometry(q.view.element),s=getComputedStyle(n),h=n.parentNode;return{number:n.textContent,tier:h.dataset.tier,color:s.color,font:parseFloat(s.fontSize),stroke:s.webkitTextStrokeWidth,numberRect:r.toJSON(),labelRect:lr.toJSON(),geometry:g,anchorError:Math.hypot(r.left+r.width/2-g.x,r.bottom-g.y),label:l.textContent,flame:h.dataset.flame,bursts:Number(h.dataset.bursts),effects:document.querySelectorAll('.combo-particle,.rune-fx-node').length,pointer:getComputedStyle(h).pointerEvents,stateUnchanged:JSON.stringify(q.c.getState())===heatqa.before};};
 });}
async function capture(name){const file=out+'/'+name+'.png';await page.screenshot({path:file});report.captures.push(file);}
try{
 await mount();await page.evaluate(()=>heatqa.reset());
 let prior=0;const heats=[];
 for(const value of [100,500,1500,3000,5000,8000,12000]){await page.evaluate(({value,prior})=>{heatqa.overlay.score({eventId:'heat.'+value,before:prior,after:value,sourceType:'GRAMMAR',phase:'FRAME',operation:'MULTIPLY'});heatqa.overlay.text('label','표시 검증 · '+value+' 위력');},{value,prior});await page.waitForTimeout(350);const m=await page.evaluate(()=>heatqa.measure());assert.equal(m.number,String(value));assert.ok(m.anchorError<1);assert.ok(m.numberRect.top>=m.geometry.top-1&&m.numberRect.left>=m.geometry.left-1&&m.numberRect.right<=m.geometry.right+1);assert.equal(m.pointer,'none');assert.equal(m.stateUnchanged,true);assert.ok(m.labelRect.width<260,'short capsule must fit its actual text');heats.push(m);await capture('heat-'+value);prior=value;}
 assert.ok(heats.at(-1).font>heats[0].font);assert.equal(heats.at(-1).color,'rgb(255, 248, 236)');pass('seven actual-after display fixtures: persistent scale/color, first-row anchor, compact capsule, readable safe bounds',{heats});
 const dedup=await page.evaluate(()=>{const o=heatqa.overlay;o.score({eventId:'down',before:12000,after:800,sourceType:'GRAMMAR',phase:'ACCURACY'});o.text('label','12000 → 800 · 실제 오류 사유 · −11200');const before=o.number.parentNode.dataset.bursts;o.score({eventId:'recross',before:800,after:12000,sourceType:'RUNE',sourceId:'rune.svo'});o.score({eventId:'recross',before:800,after:12000,sourceType:'RUNE',sourceId:'rune.svo'});return{before,after:o.number.parentNode.dataset.bursts,number:o.number.textContent};});assert.equal(dedup.before,dedup.after);assert.equal(dedup.number,'12000');pass('decrease/re-cross and duplicate do not repeat tier flashes',dedup);
 await page.evaluate(()=>{heatqa.overlay.score({eventId:'defense',before:12000,after:3000,sourceType:'BOSS',phase:'BOSS'});heatqa.overlay.text('label','12000 → 3000 · 방어 · −9000');});await page.waitForTimeout(350);assert.equal(await page.locator('.score-overlay').getAttribute('data-feedback'),'defense');assert.equal(await page.locator('.score-overlay').getAttribute('data-tier'),'7');
 await page.evaluate(()=>{heatqa.overlay.score({eventId:'grammar',before:3000,after:1500,sourceType:'GRAMMAR',phase:'ACCURACY'});heatqa.overlay.text('label','3000 → 1500 · 긴 실제 오류 설명도 생략하지 않고 읽을 수 있게 전체 사유를 유지합니다. 제출한 문장의 근거를 확인하세요. · −1500');});await page.waitForTimeout(350);assert.equal(await page.locator('.score-overlay').getAttribute('data-feedback'),'grammar-loss');const loss=await page.evaluate(()=>heatqa.measure());assert.equal(loss.effects,0);assert.ok(loss.label.includes('전체 사유'));assert.ok(loss.labelRect.width<=loss.geometry.labelMax+.5);pass('actual loss values retain full explanation; grammar warm and boss cool feedback remain separate',loss);
 await page.locator('.fullscreen-toggle').click();await page.waitForFunction(()=>!!document.fullscreenElement);assert.equal(await page.evaluate(()=>document.fullscreenElement.contains(heatqa.overlay.number)),true);await page.locator('.fullscreen-toggle').click();await page.waitForFunction(()=>!document.fullscreenElement);pass('trusted fullscreen control reparents and restores the score overlay');
 const layouts=[];
 for(const viewport of [{width:1180,height:820},{width:844,height:390},{width:667,height:375}]){await page.setViewportSize(viewport);await page.evaluate(()=>{heatqa.reset();heatqa.overlay.score({eventId:'wide',before:0,after:123456789012345,sourceType:'RUNE'});heatqa.overlay.text('label','긴 자릿수 표시 검증');});await page.waitForTimeout(350);const m=await page.evaluate(()=>heatqa.measure());assert.ok(m.anchorError<1);assert.ok(m.numberRect.left>=m.geometry.left-1&&m.numberRect.right<=m.geometry.right+1&&m.numberRect.top>=m.geometry.top-1);assert.ok(m.numberRect.bottom<=m.geometry.rowTop);assert.ok(m.effects<=24);layouts.push({viewport,...m});if(viewport.width===844)await capture('mobile-long-digits');}
 pass('tablet/mobile visible viewport and long real font widths fit without moving controls',{layouts});
 for(const settings of [{effectsOff:true},{reducedMotion:true}]){await page.evaluate(settings=>{heatqa.reset(settings);heatqa.overlay.score({eventId:'static',before:0,after:12000,sourceType:'RUNE'});},settings);const m=await page.evaluate(()=>heatqa.measure());assert.equal(m.effects,0);assert.equal(m.number,'12000');assert.equal(await page.locator('.score-overlay').getAttribute('data-static'),'true');}
 await page.evaluate(()=>{heatqa.reset();heatqa.overlay.score({eventId:'cancel',before:0,after:12000,sourceType:'RUNE'});document.dispatchEvent(new Event('atlas:viewport'));});assert.equal(await page.locator('.score-heat-ember').count(),0);await page.evaluate(()=>heatqa.overlay.clear());assert.equal(await page.locator('.score-overlay,.score-heat-ember').count(),0);pass('reduced/effects-off still show actual heat; viewport/cancel cleanup removes bounded decoration');
 await context.close();context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:out+'/video',size:{width:1440,height:900}}});page=await context.newPage();await mount();
 await page.evaluate(()=>{
  q.attackHeat=async function(level,settings={}){q.reset();const ids=q.f.assignSentence(q.c,'I have read books and you have read books.'),s=q.c.getState();for(const id of ids)s.cardInstances[id].polishLevel=level;s.runes.orderedInstanceIds=['heat.svo','heat.polished'];s.runes.instances={'heat.svo':{instanceId:'heat.svo',runeId:'rune.svo',level:2},'heat.polished':{instanceId:'heat.polished',runeId:'rune.polished',level:1}};q.c._state=s;q.show();const before=q.c.getState(),baseline=JSON.stringify(q.rects()),r=q.f.checked(q.c,{type:'SUBMIT'});q.show(true,before);q.view.beginPresentation();q.presenting=true;q.heatEvents=[];q.heatFrames=[];q.polishSounds=[];q.impacts=0;const audio={play(){},playRune(){},playScoreCue:(e,cue)=>{if(cue.cueKind==='CARD'&&e.polishBonus>0)q.polishSounds.push(e.polishLevel);}},a=q.p.createDOMPresentation(q.view.element,{audio}),score=a.onScore,impact=a.impact;
   a.onScore=(e,ctx)=>{score(e,ctx);const n=document.querySelector('.score-overlay-number');q.heatEvents.push({id:e.eventId,phase:e.phase,sourceType:e.sourceType,after:Number(n.parentNode.dataset.value),expected:e.after,polishLevel:e.polishLevel,polishBonus:e.polishBonus,operand:e.operand,baseScore:e.baseScore,policy:e.wordPolishPolicy,rarity:r.resolution.cardScoringSnapshot.find(c=>c.instanceId===e.sourceId)?.rarity,particles:document.querySelectorAll('.polish-score-particle').length});};a.impact=x=>{q.impacts++;impact(x);};
   const sampler=setInterval(()=>{const n=document.querySelector('.score-overlay-number'),b=n?.getBoundingClientRect(),copies=[...document.querySelectorAll('.core-attack-body>.word-card')].map(n=>n.getBoundingClientRect().toJSON());q.heatFrames.push({phase:q.view.element.dataset.corePhase,stable:JSON.stringify(q.rects())===baseline,effects:document.querySelectorAll('.combo-particle,.rune-fx-node').length,copies,score:b?.toJSON()});},16);
   q.heatResult=await q.p.playAttack(r.resolution,a,{speed:2,...settings});clearInterval(sampler);q.f.checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});const once=JSON.stringify(q.c.getState());q.c.dispatch({type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});q.heatDuplicate=once===JSON.stringify(q.c.getState());q.presenting=false;q.show();
  };
 });
 // The committed data-value is available on arrival. Check the actual
 // interpolated glyphs as well, after each rune has had its own beat.
 const displayed=await page.evaluate(async()=>{
  heatqa.reset();
  const {buildScoreCrescendoPlan}=await import('/src/engine/scoreCrescendo.js');
  const scoreTimeline=[
   {eventId:'topaz',sourceType:'RUNE',sourceId:'rune.svoo',before:209,after:355,operation:'MULTIPLY'},
   {eventId:'diamond',sourceType:'RUNE',sourceId:'rune.longSentence',before:355,after:639,operation:'MULTIPLY'}
  ];
  const plan=buildScoreCrescendoPlan({scoreTimeline}),out=[];
  for(const [i,e] of scoreTimeline.entries()){
   const cue=plan[i];
   heatqa.overlay.score(e,{...cue,actualDurationMs:cue.baseDurationMs},e.sourceId);
   const frames=[],start=performance.now();
   do{
    frames.push(Number(heatqa.overlay.number.textContent));
    await new Promise(r=>requestAnimationFrame(r));
   }while(performance.now()-start<cue.baseDurationMs);
   frames.push(Number(heatqa.overlay.number.textContent));
   out.push(frames);
  }
  heatqa.overlay.clear();
  return out;
 });
 assert.deepEqual(displayed.map(v=>v.at(-1)),[355,639]);
 for(const v of displayed)assert(v.every((n,i)=>!i||n>=v[i-1]));
 pass('rune counters settle at exact rendered integers',{displayed});
 const attacks=[];
 for(const level of [1,3]){await page.evaluate(level=>{q.attackHeat(level);},level);await page.waitForFunction(()=>q.heatEvents.some(e=>e.sourceType==='RUNE'),{},{timeout:25000});if(level===3)await capture('actual-polish-attack');await page.waitForFunction(()=>!q.presenting,{},{timeout:30000});const a=await page.evaluate(()=>({result:q.heatResult,events:q.heatEvents,frames:q.heatFrames,sounds:q.polishSounds,impacts:q.impacts,duplicate:q.heatDuplicate}));assert.equal(a.result.status,'FINISHED');assert.equal(a.impacts,1);assert.equal(a.duplicate,true);assert.ok(a.events.every(e=>e.after===e.expected));const cards=a.events.filter(e=>e.phase==='CARD_BASE');assert.ok(cards.every(e=>e.polishLevel===level&&e.polishBonus===(level===1?10:45)&&e.policy==='word-polish.0.18.5'&&e.baseScore===({COMMON:10,UNCOMMON:15,RARE:20}[e.rarity])&&e.operand===({COMMON:10,UNCOMMON:15,RARE:20}[e.rarity])+(level===1?10:45)));assert.equal(a.sounds.length,cards.length);assert.ok(cards.some(e=>e.particles>0));assert.ok(a.frames.every(f=>f.stable));assert.ok(a.frames.some(f=>f.phase==='CHARGE'&&f.copies.length>0));assert.ok(a.frames.some(f=>f.phase==='LUNGE'&&f.copies.length>0));assert.ok(a.frames.every(f=>f.effects<=48));assert.equal(await page.locator('.score-overlay,.combo-particle,.rune-fx-node,.core-attack-layer').count(),0);attacks.push({level,...a});}
 pass('two physical-card controller attacks: real polish base/rune events, visible charge/lunge, stable regions, one settlement, no leaked FX',{attacks});
 assert.deepEqual(report.errors,[]);report.status='PASS';const video=page.video();await context.close();report.video=await video.path();context=null;
}catch(e){report.status='FAIL';report.failure=e.stack;throw e;}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await context?.close();await browser.close();}
