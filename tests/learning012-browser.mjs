import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const out=process.env.SB_LEARNING012_OUT||'.local-validation/v012/browser';await fs.mkdir(out,{recursive:true});
const report={scope:'Registered physical cards + real controller/presentation. High-score display is explicitly a visual fixture, not natural campaign power.',checks:[],errors:[]};
report.scoreAnchorPolicy='v0.18.1: number bottom-center anchors above the first board row; event values, damage and one-settlement assertions are unchanged.';
report.expectationUpdates=['v0.14.2 hides /50 in play UI: assert the current region heading and actual next encounter name instead of 5 / 50 or 7 / 50.','The merged classroom guide uses a student instruction and separate grammar and boss dialogs. Check the current exact lesson, example roles and the real boss mechanism.'];
const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1366,height:768}});page.on('pageerror',e=>report.errors.push(e.message));
const pass=(name,data={})=>{report.checks.push({name,status:'PASS',...data});console.log('PASS',name);};
const expectedNextName=index=>page.evaluate(async index=>{const {getEncounter}=await import('/src/data/stages.js'),{enemyDisplayName}=await import('/src/ui/displayText.js');return enemyDisplayName(getEncounter('stage.02',index,q.preview.version));},index);
try{
 await page.goto((process.env.SB_BASE_URL||'http://127.0.0.1:5173/')+'?debug=1#lobby');await page.locator('#start-run').waitFor();await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  const {renderCombat}=await import('/src/ui/combat.js');
  q.scoreGeometry=(await import('/src/ui/scoreOverlay.js')).scoreOverlayGeometry;
  q.show=function(locked=false,state=this.c.getState()){this.view=renderCombat(this.root,state,{previous:this.view,locked,command:c=>this.command(c)});};
  q.attack=async function(speed=2,settings={}){
   const before=this.c.getState(),r=this.f.checked(this.c,{type:'SUBMIT'});this.resolution=r.resolution;this.show(true,before);this.view.beginPresentation();this.presenting=true;this.events=[];this.frames=[];this.impacts=0;
   const a=this.p.createDOMPresentation(this.view.element,{audio:this.audio}),score=a.onScore,impact=a.impact;
   a.onScore=(e,ctx)=>{score(e,ctx);const n=document.querySelector('.score-overlay-number'),label=document.querySelector('.score-overlay-label');const r=n.getBoundingClientRect(),s=this.scoreGeometry(this.view.element);this.events.push({id:e.eventId,after:Number(n.textContent),expected:e.after,centerError:Math.hypot(r.x+r.width/2-s.x,r.bottom-s.y),tier:Number(n.parentNode.dataset.tier),label:label.textContent,static:n.parentNode.dataset.static});};
   a.impact=x=>{this.impacts++;impact(x);};
   const sample=setInterval(()=>this.frames.push({phase:this.view.element.dataset.corePhase,rects:this.rects(),copies:document.querySelectorAll('.core-attack-body>.word-card').length,overlay:!!document.querySelector('.score-overlay')}),16);
   this.result=await this.p.playAttack(r.resolution,a,{speed,...settings});clearInterval(sample);this.f.checked(this.c,{type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});const once=JSON.stringify(this.c.getState());this.c.dispatch({type:'FINISH_PRESENTATION',attackId:r.resolution.attackId});this.duplicateSame=JSON.stringify(this.c.getState())===once;this.presenting=false;this.show();
  };
 });
 // The opening witness uses the cards actually drawn by the current generator.
 await page.evaluate(async()=>{const {findPlayableSentences}=await import('/src/game/deck.js'),{registryForVersion}=await import('/src/data/language/index.js');const s=q.c.getState(),w=findPlayableSentences(s.combat.handIds,s.cardInstances,{perFrame:1,registry:registryForVersion(s.version)})[0];if(!w)throw Error('No real opening witness');for(const slot of w.slots){q.f.checked(q.c,{type:'ADD_CARD',cardId:slot.cardInstanceId});q.f.checked(q.c,{type:'SET_FORM',cardId:slot.cardInstanceId,formId:slot.selection.formId});}q.show();q.originalRect=q.rects();q.stageRef=document.querySelector('.monster-art-motion');q.attack(1);});
 await page.waitForFunction(()=>q.events.length>=3);await page.screenshot({path:out+'/pc-real-attack.png'});await page.waitForFunction(()=>!q.presenting,{},{timeout:30000});
 const actual=await page.evaluate(()=>({events:q.events,frames:q.frames,result:q.result,impacts:q.impacts,duplicate:q.duplicateSame,baseline:q.originalRect,stageStable:q.stageRef===document.querySelector('.monster-art-motion')}));
 assert.equal(actual.result.status,'FINISHED');assert.equal(actual.impacts,1);assert.equal(actual.duplicate,true);assert.equal(actual.stageStable,true);assert.ok(actual.events.every(e=>e.after===e.expected&&e.centerError<1));assert.ok(actual.frames.every(f=>JSON.stringify(f.rects)===JSON.stringify(actual.baseline)));assert.equal(await page.locator('.score-overlay').count(),0);pass('actual opening attack: real events, centered overlay, stable stage/regions, one settlement',{events:actual.events.length});
 for(const [label,text,settings]of [['compound','I have read books and you have read books.',{}],['loss','I were an clearly big student.',{}],['static','I was a clearly big student.',{effectsOff:true,reducedMotion:true}]]){
  await page.evaluate(({text,settings})=>{q.reset();q.f.assignSentence(q.c,text);q.show();q.attack(2,settings);},{text,settings});await page.waitForFunction(()=>!q.presenting,{},{timeout:30000});const r=await page.evaluate(()=>({result:q.result,events:q.events,duplicate:q.duplicateSame,impacts:q.impacts,power:q.resolution.finalPower}));assert.equal(r.result.status,'FINISHED');assert.equal(r.duplicate,true);assert.equal(r.impacts,1);assert.ok(r.events.every(e=>e.after===e.expected&&e.centerError<1));if(label==='loss')assert.ok(r.events.some(e=>e.label.includes('−')&&e.label.includes('→')));if(label==='static')assert.ok(r.events.every(e=>e.static==='true'));pass(label+' assigned physical-card attack',r);
 }
 // Explicit score display fixture. No game state or damage changes.
 await page.evaluate(async()=>{q.reset();q.show();q.view.beginPresentation();const {createScoreOverlay}=await import('/src/ui/scoreOverlay.js');q.heat=createScoreOverlay(q.view.element);q.heat.begin('DISPLAY_FIXTURE',{});q.heat.score({eventId:'a',before:0,after:800,sourceType:'GRAMMAR'});q.heat.score({eventId:'b',before:800,after:6500,sourceType:'RUNE'});q.heat.text('label','표시 fixture · 800 → 6500');});
 await page.waitForTimeout(350);await page.locator('.fullscreen-toggle').click();await page.waitForFunction(()=>!!document.fullscreenElement);await page.screenshot({path:out+'/pc-fullscreen-6500-fixture.png'});
 const heat=await page.evaluate(()=>{const n=q.heat.number,r=n.getBoundingClientRect(),a=q.scoreGeometry(q.view.element);return{centerError:Math.hypot(r.x+r.width/2-a.x,r.bottom-a.y),font:parseFloat(getComputedStyle(n).fontSize),tier:n.parentNode.dataset.tier,pointer:getComputedStyle(n.parentNode).pointerEvents,insideFullscreen:document.fullscreenElement.contains(n),viewport:r.left>=0&&r.right<=innerWidth};});assert.ok(heat.centerError<1&&heat.font>70&&heat.viewport&&heat.insideFullscreen);assert.equal(heat.tier,'10');assert.equal(heat.pointer,'none');
 await page.evaluate(()=>{q.heat.score({eventId:'c',before:6500,after:3000,phase:'BOSS',sourceType:'BOSS'});q.heat.score({eventId:'d',before:3000,after:10000,sourceType:'RUNE'});});await page.waitForTimeout(350);assert.equal(await page.locator('.score-overlay').getAttribute('data-tier'),'11');await page.locator('.fullscreen-toggle').click();await page.evaluate(()=>q.heat.clear());pass('high score visual fixture: settled scale, fullscreen relocation, decrease and final tier',heat);
 await page.setViewportSize({width:1180,height:820});await page.evaluate(()=>{q.reset();q.f.assignSentence(q.c,'I have worked.');q.show();});await page.locator('.combat-sentence .word-card').filter({hasText:'worked'}).getByRole('button',{name:/형태 선택/}).click();
 await expect(page.locator('.form-dialog')).toBeVisible();await expect(page.locator('.form-dialog .form-choice small').filter({hasText:'과거분사 · p.p.'})).toHaveCount(1);await page.screenshot({path:out+'/tablet-forms.png'});const form=await page.locator('.form-dialog').boundingBox();assert.ok(form.x>=0&&form.y>=0&&form.x+form.width<=1180&&form.y+form.height<=820);await page.keyboard.press('Escape');
 const bottom=await page.evaluate(()=>q.bounds());assert.ok(bottom.every(r=>r.gap>=8));pass('tablet form choices and preserved hand clearance',{form,minimumGap:Math.min(...bottom.map(r=>r.gap))});
 for(const [sentence,word,selection]of [['I am happy.','am','form.be.was'],['I watch you.','watch','form.watch.pp'],['I have a plan.','plan','form.plan.plural']]){
  await page.evaluate(text=>{q.reset();q.f.assignSentence(q.c,text);q.show();q.formStage=document.querySelector('.monster-art-motion');},sentence);
  await page.locator('.combat-sentence .word-card').filter({has:page.locator('.card-word',{hasText:new RegExp('^'+word+'$')})}).getByRole('button',{name:/형태 선택/}).click();
  await expect(page.locator('.form-dialog')).toBeVisible();await page.locator('.form-dialog [data-form-id="'+selection+'"]').click();assert.equal(await page.evaluate(()=>q.formStage===document.querySelector('.monster-art-motion')),true);
  assert.equal(await page.evaluate(id=>q.c.getState().combat.sentenceSlots.some(s=>(s.selection?.formId??s.selection)===id),selection),true);
 }
 await page.evaluate(()=>{q.reset();q.show();q.discardBefore=q.c.getState();q.discardId=q.discardBefore.combat.handIds[0];});await page.locator('.hand-cards .card-select').first().click();await page.locator('#discard-selected').click();
 const discarded=await page.evaluate(()=>{const s=q.c.getState();return{sameDeck:JSON.stringify(s.activeCardIds)===JSON.stringify(q.discardBefore.activeCardIds),discarded:s.combat.discardIds.includes(q.discardId),exchanges:s.combat.exchangesRemaining,expected:q.discardBefore.combat.exchangesRemaining-1,turns:s.combat.turnsRemaining,beforeTurns:q.discardBefore.combat.turnsRemaining};});assert.ok(discarded.sameDeck&&discarded.discarded);assert.equal(discarded.exchanges,discarded.expected);assert.equal(discarded.turns,discarded.beforeTurns);pass('be/new verb/dual form selection and actual discard preserve stage/card/turn rules');
 // Current copy policy hides the total; verify both the region and the actual next encounter.
 await page.evaluate(async()=>{q.view.cleanup();const {renderBetween}=await import('/src/ui/progression.js');const s=q.c.getState();s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4};s.status='BETWEEN_BATTLES';q.previewBefore=JSON.stringify(s);q.preview=s;renderBetween(q.root,s,{onNext:()=>q.previewClicked=true});renderBetween(q.root,s,{onNext:()=>q.previewClicked=true});});await page.locator('.monster-preview img').evaluate(n=>n.decode());
 const guide=page.locator('.preparation-guide');
 await expect(guide.locator('.preparation-target')).toHaveText('목표 문법');
 await expect(guide.locator('.target-multiplier')).toHaveText('점수 보너스(1.25배)');
 await expect(guide).toContainText('주절을 4형식으로 만드세요.');
 await expect(guide).toContainText('I주어show동사you간접목적어a picture.직접목적어');
 await guide.locator('.preparation-target').click();
 await expect(page.locator('dialog[open] .student-lesson')).toContainText('주절을 4형식으로 만드세요.');
 await page.locator('dialog[open] .dialog-header button').click();
 await expect(page.locator('.eyebrow')).toHaveText('전달의 항구 · 다음 전투');await expect(page.locator('.preparation-identity h1')).toHaveText(await expectedNextName(1));await page.screenshot({path:out+'/tablet-next-battle.png'});await page.locator('#next-battle').click();assert.equal(await page.evaluate(()=>q.previewClicked&&JSON.stringify(q.preview)===q.previewBefore),true);pass('read-only next-battle preview: correct encounter, idle, exact guidance, action');
 await page.evaluate(async()=>{const {renderBetween}=await import('/src/ui/progression.js');q.preview.progress={stageId:'stage.02',roundIndex:2,battleNumber:6};q.previewBefore=JSON.stringify(q.preview);renderBetween(q.root,q.preview,{});});
 await expect(guide.locator('.preparation-boss')).toHaveText('보스 공략');
 await guide.locator('.preparation-boss').click();
 const rule=page.locator('dialog[open] .boss-guide[data-preview="true"] .boss-guide-mechanism');
 await expect(rule).toBeVisible();
 await expect(rule).toContainText('4형식');
 await page.locator('dialog[open] .boss-guide-actions button').click();
 await expect(page.locator('.eyebrow')).toHaveText('전달의 항구 · 다음 전투');await expect(page.locator('.preparation-identity h1')).toHaveText(await expectedNextName(3));assert.equal(await page.evaluate(()=>JSON.stringify(q.preview)===q.previewBefore),true);pass('boss preview: actual next boss, separate brief mechanic, no state advance');
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(e){report.status='FAIL';report.failure=e.stack;throw e;}finally{await fs.writeFile(out+'/result.json',JSON.stringify(report,null,2));await browser.close();}
