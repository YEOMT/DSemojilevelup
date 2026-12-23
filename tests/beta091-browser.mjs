// Designated cards, real commands and DOM. Use --production after building /SyntaxAtlas/.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,webkit} from '@playwright/test';
import {boot,settle,base} from './helpers/battle024.js';
import {choose,start} from './helpers/grammar0244.js';
import {assignSentence} from './helpers/waterways-state.js';

const production=process.argv.includes('--production');
const url=process.env.BETA_PRODUCTION||'http://127.0.0.1:4173/SyntaxAtlas/';
const webkitOnly=process.argv.includes('--webkit');
const fairness=process.argv.includes('--fairness');
const classroom=process.argv.includes('--classroom');
const out=(fairness?'.local-validation/beta093/':'.local-validation/beta091/')+(classroom?'student-review':'feedback')+(production?'-production':webkitOnly?'-webkit':'');
await mkdir(out,{recursive:true});
const sizes=[[320,568],[360,800],[390,844],[430,932],[568,320],[667,375],[844,390],[932,430],
 [768,1024],[1024,768],[820,1180],[1180,820],[1280,720],[1366,768],[1920,1080],[2048,1280]];
const samples=fairness?[
 ['I feel that he are happy','MINOR'],['We feel that he can writes books','MINOR'],
 ['I like the book that they want I to write','MINOR'],['I like the book that you want me to to write','MINOR'],
 ['I know the book that she want me to read','MINOR'],['I feel that she have a book','MINOR'],
 ['I know the book that they want me to wrote','MINOR'],['I feel that they likes games','MINOR']
]:classroom?[
 ['I at school','LOCAL'],['I play with with him','MINOR'],
 ['He sad and I like music','LOCAL'],['The book the book','ZERO'],
 ['This dogs is nice','MINOR'],['I want to play because he','FRAGMENT'],
 ['He can to run','MINOR'],['I reading books','LOCAL']
]:[
 ['I happy','LOCAL'],['She run','MINOR'],
 ['I like books and she likes really games','MINOR'],['Him they a she','ZERO'],
 ['A dream makes really books','MINOR'],['I want to play because he','FRAGMENT'],
 ['I like books and she likes really games and he make a dream because I really want to play with my friend at school','MINOR'],
 ['She is happy and I likes books','MINOR']
];
const errors=[],results=[];
const click=async locator=>locator.tap();
const caption=n=>n.toLocaleString('ko-KR');
async function monitor(p){
 await p.evaluate(()=>{
  window.notes={labels:[],cards:new Set(),gaps:new Set(),parts:new Set()};
  const observer=new MutationObserver(()=>{
   const label=document.querySelector('[data-feedback="grammar-loss"] .score-overlay-label');
   if(label&&label.textContent.startsWith('✎')&&label.textContent!==notes.labels.at(-1))notes.labels.push(label.textContent);
   const cards=document.querySelectorAll('.combat-sentence [data-card-id]');
   for(const el of cards){
    if(el.classList.contains('grammar-error'))notes.cards.add(el.dataset.cardId);
    const gap=el.querySelector('.credit-gap');
    if(gap)notes.gaps.add(el.dataset.cardId+'-'+gap.dataset.edge);
    if(el.dataset.creditClause)notes.parts.add(el.dataset.creditClause);
   }
  });
  observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-credit-clause','class']});
  window.collect=()=>{observer.disconnect();return Object.fromEntries(Object.entries(notes).map(([k,v])=>[k,[...v]]));};
 });
}
async function slot(browser){
 const p=await browser.newPage();
 const c=start(),owner=c.getProfile();owner.settings.speed=1;
 assignSentence(c,samples[4][0]);
 const battle=c.getState();
 await p.goto(base);await p.locator('#start-run').waitFor();
 await p.evaluate(async ({owner,battle})=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const db=await new LocalStore({registry}).init();
  await db.saveProfile(owner);await db.saveRun(owner.playerId,1,battle,null);db.db.close();
 },{owner,battle});
 const storageState=await p.context().storageState({indexedDB:true});
 await p.context().close();
 for(const origin of storageState.origins)origin.origin=new URL(url).origin;
 return storageState;
}
async function submit(p,text){
 const {snapshot}=choose(text);
 await p.evaluate(tokens=>{
  q.reset();
  const s=q.c.getState();
  const ids=tokens.map(({cardDefId},i)=>{
   const instanceId='case.'+i;
   s.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:0,specialEffectId:null};
   s.activeCardIds.push(instanceId);return instanceId;
  });
  q.c._state=s;
  const reserve=Math.max(0,ids.length-4);
  q.f.assignPiles(q.c,{hand:ids.slice(reserve),sentence:ids.slice(0,reserve).map((cardInstanceId,i)=>
   ({cardInstanceId,selection:tokens[i].selectionId}))});
  q.show();
 },snapshot.orderedTokens);
 for(const [i,t]of snapshot.orderedTokens.entries()){
  if(i<snapshot.orderedTokens.length-4)continue;
  const sel=' [data-card-id="case.'+i+'"]';
  await click(p.locator('.hand-cards'+sel+' .card-body'));
  const form=p.locator('.combat-sentence'+sel+' .form-button');
  if(await form.count()&&(await p.evaluate(()=>q.c.getState().combat.sentenceSlots.at(-1).selection))!==t.selectionId){
   await click(form);await click(p.locator('[data-form-id="'+t.selectionId+'"]'));
  }
 }
 await settle(p);
 assert.equal(await p.locator('.credit-panel,.credit-review').count(),0);
 await monitor(p);
 await click(p.locator('#attack-submit'));
 await p.waitForFunction(()=>q.resolution&&!q.presenting,null,{timeout:30000});
 return p.evaluate(()=>{
  const s=q.c.getState(),a=s.stats.lastAttack;
  return {notes:collect(),turns:s.combat.turnsRemaining,attacks:s.stats.history.length,
   text:a.sentenceSnapshot.orderedTokens.map(t=>t.surface).join(' '),grade:a.analysis.credit.grade,
   issues:a.analysis.issues,examples:a.analysis.credit.examples,parts:a.credit?.clauses,
   hp:s.combat.enemyState.hp,power:a.finalPower,damage:a.actualHpLoss,hits:q.poses.length,
   losses:a.scoreTimeline.filter(e=>e.phase==='ACCURACY')};
 });
}
async function checkPanel(panel,grade,text){
 await panel.waitFor();
 assert.equal(await panel.getAttribute('data-grade'),grade);
 assert.equal((await panel.locator('.credit-original').innerText()).toLowerCase(),text.toLowerCase());
 assert.equal(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
 const entry=await panel.innerText();
 assert.doesNotMatch(entry,/CLAUSE_CREDIT|MISPLACED|MISSING_|INVALID_CORE|UNSUPPORTED|undefined|NaN/);
 assert.match(entry,/최종 위력 .*실제 피해 .*남은 HP/);
 return entry;
}

async function check(browser,name,index,storageState){
 const [width,height]=sizes[index],key=name+'-'+width+'x'+height;
 const [text,grade]=samples[production?4:index%samples.length];
 console.log(key,text);
 const context=await browser.newContext({viewport:{width,height},storageState,hasTouch:true,isMobile:index<12,serviceWorkers:'block'});
 const p=await context.newPage();
 p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
 const snap=async label=>p.screenshot({path:out+'/'+key+'-'+label+'.png'});
 try{
  if(production){
   await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
   await p.goto(url);await p.locator('#start-run').waitFor();
   await click(p.locator('#load-run'));await click(p.getByRole('button',{name:'슬롯 1 불러오기'}));
   await p.locator('#attack-submit').waitFor();
   await p.locator('.combat-backdrop[data-ready=true]').waitFor({state:'attached'});
   await p.waitForLoadState('networkidle');
   await context.setOffline(true);
   await monitor(p);await click(p.locator('#attack-submit'));
   await p.locator('[data-feedback="grammar-loss"] .score-overlay-label').waitFor();
   await snap('deduction');
   await click(p.locator('.credit-result summary'));
   const entry=await checkPanel(p.locator('.credit-result .credit-panel'),grade,text);
   if(fairness)assert.match(entry,/I know the book that she wants me to read\./i);
   else if(classroom)assert.match(entry,/This dog is nice\./i);
   else assert.match(entry,/A dream really makes books\./i);
   const damage=p.locator('.credit-result .credit-damage');
   await damage.scrollIntoViewIfNeeded();
   assert.equal(await damage.evaluate(n=>document.elementFromPoint(n.getBoundingClientRect().left+5,n.getBoundingClientRect().top+4)===n),true);
   await snap('victory');
   const notes=await p.evaluate(()=>collect());
   assert.equal(notes.labels.length,1);
   await click(p.getByRole('button',{name:/건너뛰기/}));
   await p.locator('#next-battle').waitFor();
   await click(p.locator('#next-battle'));
   await p.locator('.hand-cards .card-body').first().waitFor();
   results.push({key,text,grade,entry,notes});
  }else{
   await boot(p);
   const r=await submit(p,text);
   assert.equal(r.grade,grade);assert.equal(r.text.toLowerCase(),text.toLowerCase());
   assert.equal(r.turns,5);assert.equal(r.attacks,1);
   assert.equal(r.notes.labels.length,r.losses.length);
   for(const event of r.losses){
    assert.ok(r.notes.labels[0].includes('−'+(event.before-event.after)));
    assert.ok(r.notes.labels[0].includes(event.before+' → '+event.after));
    assert.deepEqual(r.notes.cards.sort(),[...event.highlightCardIds].sort());
    assert.equal(r.notes.gaps.length,event.gaps.length);
   }
   if(grade!=='ZERO')assert.equal(r.hits,1);
   if(r.parts?.length>1)assert.ok(r.notes.parts.length>=2);
   await click(p.locator('.credit-review'));
   const panel=p.locator('dialog[open] .credit-panel');
   const entry=await checkPanel(panel,grade,text);
   assert.ok(entry.includes(r.issues[0].messageKo),entry);
   assert.ok(entry.includes('실제 피해 '+caption(r.damage)+' · 남은 HP '+caption(r.hp)),entry);
   for(const e of r.examples.slice(0,2))assert.ok(entry.includes(e),entry);
   if([0,2,4,9,13].includes(index)&&name==='chromium')await snap('review');
   if(!fairness&&text===samples[5][0]){
    assert.match(entry,/준동사\s+to play/);
    assert.match(entry,/미완성\s+because he/i);
   }
   if(r.issues.length>1){
    await click(panel.locator('details summary'));
    assert.ok((await panel.innerText()).includes(r.issues[1].messageKo));
    await panel.locator('.credit-damage').scrollIntoViewIfNeeded();
   }
   if(index===0){await p.setViewportSize({width:height,height:width});await settle(p);}
   await click(p.locator('dialog[open] .dialog-header button'));
   await p.locator('dialog[open]').waitFor({state:'detached'});
   assert.deepEqual(await p.evaluate(()=>[q.c.getState().combat.sentenceSlots.length,q.c.getState().stats.history.length]),[0,1]);
   results.push({key,...r});
  }
  assert.deepEqual(errors,[]);
 }catch(e){
  console.error(errors,await p.locator('body').innerText().catch(()=>''));await snap('failed').catch(()=>{});throw e;
 }finally{await context.close();}
}
async function batch(engine,indices){
 const browser=await engine.launch();
 try{
  const state=production?await slot(browser):undefined;
  for(const index of indices)await check(browser,engine.name(),index,state);
 }finally{
  await browser.close();
  await writeFile(out+'/results.json',JSON.stringify({results,errors},null,2));
 }
}
if(production)await batch(chromium,[2,4,9,13]);
else{
 if(!webkitOnly)await batch(chromium,classroom?[0,2,3,4,6,9,13,15]:sizes.map((_,i)=>i));
 // Use fresh WebKit processes. Repeated device modes can retain decoded art.
 for(const i of [13,0,4,9])await batch(webkit,[i]);
}
console.log('PASS',results.length);
