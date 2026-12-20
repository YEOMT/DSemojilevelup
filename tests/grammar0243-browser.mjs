/** Designated hands. Card placement, form choices, submission, playback and
 * opening the recorded sentence all use the normal combat view. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';
const out='.local-validation/v0243/reports';
await mkdir(out,{recursive:true});
const b=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const p=await b.newPage({viewport:{width:1440,height:900}});
p.setDefaultTimeout(12000);
const errors=[],results=[];
p.on('pageerror',e=>errors.push(e.message));
// Same word twice means two physical cards. Never inject sentence slots.
const samples=[
 ['G01','Does he have to work','do.third he.subject have.present to.base work.present'],
 ['G02','He has had to go','he.subject have.third have.pp to.base go.present'],
 ['G03','What does he want to read','what.base do.third he.subject want.present to.base read.present'],
 ['G04','You did well','you.subject do.past well.base'],
 ['G05','Come and help me','come.present and.base help.present i.object'],
 ['G06','I think that he is happy but that she is sad','i.subject think.present that.base he.subject be.is happy.base but.base that.base she.subject be.is sad.base'],
 ['G07','The game is too difficult for him to play','the.base game.singular be.is too.base difficult.base for.base he.object to.base play.present'],
 ['G08','What are you going to do','what.base be.are you.subject go.ing to.base do.present'],
 ['G09','What time do you go to school','what.base time.singular do.present you.subject go.present to.base school.singular'],
 ['G10','What do you think','what.base do.present you.subject think.present'],
 ['G11','He is older than I','he.subject be.is old.comparative than.base i.subject'],
 ['G12','What is it like','what.base be.is it.subject like.present'],
 ['G13','It is time to go','it.subject be.is time.singular to.base go.present'],
 ['report1','I have to do my homework','i.subject have.present to.base do.present i.possessive homework.singular'],
 ['report2','I think that you show and feel purposes','i.subject think.present that.base you.subject show.present and.base feel.present purpose.plural']
];
try {
 await boot(p);
 for(const [key,text,spec] of samples){
  const forms=spec.split(' ').map(x=>'form.'+x);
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
  },forms.map(f=>f.split('.')[1]));
  for(const [j,form] of forms.entries()){
   const card=' [data-card-id="word.'+j+'"]';
   await p.locator('.hand-cards'+card+' .card-body').click();
   const slot=await p.evaluate(()=>q.c.getState().combat.sentenceSlots.at(-1));
   const button=p.locator('.combat-sentence'+card+' .form-button');
   if(slot.selection!==form&&await button.count()){
    await button.click();
    await p.locator('[data-form-id="'+form+'"]').click();
   }
  }
  await settle(p);
  if(['G07','G10'].includes(key))await p.screenshot({path:out+'/'+key+'-cards.png'});
  await p.locator('#attack-submit').click();
  await p.waitForFunction(()=>q.resolution&&!q.presenting,null,{timeout:30000});
  const r=await p.evaluate(()=>{
   const a=q.c.getState().stats.history[0];
   return {status:a.status,frame:a.analysis.mainFrameId,forms:a.sentenceSnapshot.orderedTokens.map(w=>w.selectionId),
    sentence:a.sentenceSnapshot.orderedTokens.map(w=>w.surface).join(' '),power:a.finalPower,damage:a.actualHpLoss,
    rune:a.scoreTimeline.some(e=>e.sourceId==='rune.svo'),issue:a.analysis.issues[0]?.messageKo??null};
  });
  assert.deepEqual(errors,[]);assert.equal(r.sentence.toLowerCase(),text.toLowerCase());
  assert.deepEqual(r.forms,forms);assert.equal(r.status,'VALID',JSON.stringify(r));
  assert.equal(r.issue,null);assert.ok(r.power>0&&r.damage>0);
  assert.equal(await p.evaluate(()=>q.poses.length),1);
  results.push({key,...r});
  await p.locator('.status-nav').getByRole('button',{name:'기록',exact:true}).click();
  const dialog=p.locator('dialog[open]');
  await dialog.waitFor();await settle(p);
  const entry=dialog.locator('details.dictionary-entry').first();
  if(!await entry.evaluate(d=>d.open))await entry.locator('summary').first().click();
  await entry.locator('.learning-evidence').waitFor();
  await settle(p);
  const words=(await dialog.innerText()).toLowerCase().replace(/\s+/g,' ');
  if(['G07','G10','report1'].includes(key))await p.screenshot({path:out+'/'+key+'.png'});
  assert.ok(words.includes(text.toLowerCase()),words.slice(0,200));
  await dialog.locator('.dialog-header button').click();
 }
}finally{
 await writeFile(out+'/reported.json',JSON.stringify({results,errors},null,2));
 await b.close();
}
