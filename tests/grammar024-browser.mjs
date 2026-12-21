/** Designated hands. Card placement, form choices, submission, playback and
 * opening the recorded sentence all use the normal combat view. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';
const out=process.env.SB_GRAMMAR_OUT??'.local-validation/v024/language';
await mkdir(out,{recursive:true});
const b=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const p=await b.newPage({viewport:{width:1440,height:900}});
p.setDefaultTimeout(12000);
const errors=[],results=[];
p.on('pageerror',e=>errors.push(e.message));
const samples=[
 {id:'P0001',words:['i','think','that','you','show','and','feel','purpose'],at:7,form:'form.purpose.plural',text:'I think that you show and feel purposes'},
 {id:'P0008',words:['i','have','to','do','i','homework'],at:4,form:'form.i.possessive',text:'I have to do my homework'}
];
try{
 await boot(p);
 for(const sample of samples)for(const legacy of [true,false]){
  const key=sample.id+'-'+(legacy?'before':'after');
  await p.evaluate(async({words,legacy})=>{
   q.reset();
   const s=q.c.getState();
   if(legacy){(await import('/tests/helpers/pre-beta.js')).freezePreBeta(s);delete s.contentManifest.languagePolish024;}
   const ids=words.map((word,i)=>{
    const instanceId='word.'+i;
    s.cardInstances[instanceId]={instanceId,cardDefId:'card.'+word,polishLevel:0,specialEffectId:null};
    s.activeCardIds.push(instanceId);return instanceId;
   });
   s.runes.orderedInstanceIds=['r.svo'];
   s.runes.instances={'r.svo':{instanceId:'r.svo',runeId:'rune.svo',level:1}};
   s.eligibility.runOwnUnlocks=['pack.clauseLink'];
   q.c._state=s;q.f.assignPiles(q.c,{hand:ids});q.show();q.resolution=null;
  },{words:sample.words,legacy});
  for(let j=0;j<sample.words.length;j++)await p.locator('.hand-cards [data-card-id="word.'+j+'"] .card-body').click();
  await p.locator('.combat-sentence [data-card-id="word.'+sample.at+'"] .form-button').click();
  await p.locator('[data-form-id="'+sample.form+'"]').click();
  await settle(p);
  if(!legacy)await p.screenshot({path:out+'/'+sample.id+'-cards.png'});
  await p.locator('#attack-submit').click();
  await p.waitForFunction(()=>q.resolution&&!q.presenting,null,{timeout:30000});
  const r=await p.evaluate(()=>{
   const a=q.c.getState().stats.history[0];
   return {status:a.status,frame:a.analysis.mainFrameId,forms:a.sentenceSnapshot.orderedTokens.map(w=>w.selectionId),
    sentence:a.sentenceSnapshot.orderedTokens.map(w=>w.surface).join(' '),power:a.finalPower,damage:a.actualHpLoss,
    rune:a.scoreTimeline.some(e=>e.sourceId==='rune.svo'),issue:a.analysis.issues[0]?.messageKo??null};
  });
  console.log(key,r);
  assert.deepEqual(errors,[]);assert.equal(r.sentence.toLowerCase(),sample.text.toLowerCase());
  assert.equal(r.forms[sample.at],sample.form);
  assert.equal(r.status,legacy?'INVALID_CORE':'VALID');
  assert.equal(r.rune,!legacy);assert.equal(r.power>0,!legacy);assert.equal(r.damage>0,!legacy);
  results.push({key,...r});
  await p.locator('.status-nav').getByRole('button',{name:'기록',exact:true}).click();
  const dialog=p.locator('dialog[open]');
  await dialog.waitFor();await settle(p);
  const words=(await dialog.innerText()).toLowerCase().replace(/\s+/g,' ');
  await p.screenshot({path:out+'/'+key+'.png'});
  assert.ok(words.includes(sample.text.toLowerCase()),words.slice(0,200));
  await dialog.locator('.dialog-header button').click();
 }
}finally{
 await writeFile(out+'/reported.json',JSON.stringify({results,errors},null,2));
 await b.close();
}
