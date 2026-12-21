/** Designated hands. Card placement, form choices, submission, playback and
 * opening the recorded sentence all use the normal combat view. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';
import {pairs,choose} from './helpers/grammar0244.js';
const out='.local-validation/v0244/record';
await mkdir(out,{recursive:true});
const b=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
p.setDefaultTimeout(12000);
const errors=[],results=[];
p.on('pageerror',e=>errors.push(e.message));
// Same word twice means two physical cards. Never inject sentence slots.
const samples=process.argv.slice(2);
if(!samples.length)samples.push('A033','A076','A094','A098','A105','A114','A120','A119','A104','A137');
try {
 await boot(p);
 for(const id of samples)for(const mode of ['invalid','valid']){
  const pair=pairs.find(t=>t.id===id),key=id+'-'+mode,text=pair[mode].replace(/[?.]$/,'');
  const {snapshot,analysis}=choose(text);
  const forms=snapshot.orderedTokens.map(t=>t.selectionId);
  console.log(key,text);
  await p.evaluate(words=>{
   q.reset();
   const s=q.c.getState();
   const ids=words.map((word,i)=>{
    const instanceId='word.'+i;
    s.cardInstances[instanceId]={instanceId,cardDefId:'card.'+word,polishLevel:0,specialEffectId:null};
    s.activeCardIds.push(instanceId);return instanceId;
   });
   q.c._state=s;q.f.assignPiles(q.c,{hand:ids});q.show();q.resolution=null;
  },snapshot.orderedTokens.map(t=>t.cardDefId.slice(5)));
  const turns=await p.evaluate(()=>q.c.getState().combat.turnsRemaining);
  for(const [j,form] of forms.entries()){
   const card=' [data-card-id="word.'+j+'"]';
   await p.locator('.hand-cards'+card+' .card-body').tap();
   const slot=await p.evaluate(()=>q.c.getState().combat.sentenceSlots.at(-1));
   const button=p.locator('.combat-sentence'+card+' .form-button');
   if(slot.selection!==form&&await button.count()){
    await button.tap();
    await p.locator('[data-form-id="'+form+'"]').tap();
   }
  }
  await settle(p);
  if(['A033-valid','A119-valid'].includes(key))await p.screenshot({path:out+'/'+key+'-cards.png'});
  await p.locator('#attack-submit').tap();
  await p.waitForFunction(()=>q.resolution&&!q.presenting,null,{timeout:30000});
  const r=await p.evaluate(()=>{
   const a=q.c.getState().stats.history[0];
   const deduction=a.scoreTimeline.find(e=>e.phase==='ACCURACY'&&e.sourceType==='GRAMMAR');
   return {liveCorrection:deduction?q.events.find(e=>e.id===deduction.eventId)?.label:q.final.label,
    status:a.status,turns:q.c.getState().combat.turnsRemaining,count:q.c.getState().stats.history.length,
    cards:a.analysis.issues.map(e=>e.cardIds),accuracy:a.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,frame:a.analysis.mainFrameId,forms:a.sentenceSnapshot.orderedTokens.map(w=>w.selectionId),
    sentence:a.sentenceSnapshot.orderedTokens.map(w=>w.surface).join(' '),power:a.finalPower,damage:a.actualHpLoss,
    rune:a.scoreTimeline.some(e=>e.sourceId==='rune.svo'),issue:a.analysis.issues[0]?.messageKo??null};
  });
  assert.deepEqual(errors,[]);assert.equal(r.sentence.toLowerCase(),text.toLowerCase());
  assert.deepEqual(r.forms,forms);assert.equal(r.status,analysis.status);
  assert.equal(r.count,1);assert.equal(r.turns,turns-1);
  if(mode==='valid'){
   assert.equal(r.issue,null);assert.ok(r.power>0&&r.damage>0);
   assert.equal(await p.evaluate(()=>q.poses.length),1);
  }else{
   assert.equal(r.issue,analysis.issues[0].messageKo);
   assert.ok(r.liveCorrection?.includes(r.issue.split(' · ')[0]),JSON.stringify(r));
   assert.equal(r.accuracy,r.status==='INVALID_CORE'?0:1);
   assert.deepEqual(r.cards,[['word.'+pair.index]]);
  }
  results.push({key,...r});
  await p.getByRole('button',{name:'메뉴',exact:true}).tap();
  await p.locator('.battle-menu').getByRole('button',{name:'기록',exact:true}).tap();
  const dialog=p.locator('dialog[open]').filter({has:p.locator('details.dictionary-entry')});
  await dialog.waitFor();await settle(p);
  const entry=dialog.locator('details.dictionary-entry').first();
  if(!await entry.evaluate(d=>d.open))await entry.locator('summary').first().tap();
  if(mode==='valid')await entry.locator('.learning-evidence').waitFor();
  else{
   const feedback=entry.locator('.learning-feedback');
   assert.ok((await feedback.innerText()).includes(r.issue));
   await feedback.scrollIntoViewIfNeeded();
  }
  await settle(p);
  const words=(await dialog.innerText()).toLowerCase().replace(/\s+/g,' ');
  if(['A033-invalid','A076-invalid','A119-invalid'].includes(key))await p.screenshot({path:out+'/'+key+'.png'});
  assert.ok(words.includes(text.toLowerCase()),words.slice(0,200));
  await dialog.locator('.dialog-header button').tap();
  if(await p.locator('dialog[open] .battle-menu').count())await p.locator('dialog[open] .dialog-header button').tap();
 }
}finally{
 await writeFile(out+'/reported.json',JSON.stringify({results,errors},null,2));
 await b.close();
}
