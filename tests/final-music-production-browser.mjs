/** Real production UI from a designated last-shop save. No public services, user profile or natural-50 claim. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {RunController} from '../src/game/runController.js';
import {checked} from './helpers/finale-state.js';
import {canSaveRun,validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
const out=process.env.SB_FINAL_MUSIC_OUT||'.local-validation/v0222/results/final-music-production';
await fs.mkdir(out,{recursive:true});
const plan=buildFinaleUiPlan({postBossShop:true}),c=new RunController({profile:plan.profile});
checked(c,{type:'RESUME_RUN',state:plan.initialState});
const tail=plan.transcript.slice();
while(c.getState().status!=='SHOP')checked(c,tail.shift().command);
const start=c.getState();
assert.ok(canSaveRun(start));validateRunState(start,registryForVersion(start.version));
const report={scope:'QA last-shop restore, real UI and Web Audio, physical listening NOT RUN',checks:[],errors:[],screens:[]};
const server=spawn(process.execPath,['tools/static-server.mjs','dist','4196','/SyntaxAtlas/'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
let browser,page;
async function hand(id){const card=page.locator(`.hand-cards [data-card-id="${id}"]`),prev=page.getByRole('button',{name:'이전 손패 페이지',exact:true}),next=page.getByRole('button',{name:'다음 손패 페이지',exact:true});while(await prev.isEnabled())await prev.click();for(let i=0;i<6&&!await card.isVisible();i++){assert.ok(await next.isEnabled());await next.click();}await expect(card).toBeVisible();return card;}
async function sentenceControls(id){
 const card=page.locator(`.combat-sentence [data-card-id="${id}"]`),form=card.locator('.form-button');
 await expect(card).toBeVisible();
 // One-form cards (for example and) intentionally expose the existing editor,
 // not a fake form selector. Both paths must use visible, normal UI actions.
 const editor=!await form.isVisible();
 const control=editor?card.locator('.card-edit-button'):form;
 await expect(control).toBeVisible();await control.click();
 await expect(page.locator('dialog.form-dialog[open]')).toBeVisible();
 return {editor};
}
// Instrument playback, without issuing any fetches or controlling the game clock.
function listen(){
 performance.setResourceTimingBufferSize(4096);
 const urls=new WeakMap(),buffers=new WeakMap(),live=new Map(),events=[];
 const read=Response.prototype.arrayBuffer,decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
 Response.prototype.arrayBuffer=async function(){const b=await read.call(this);urls.set(b,this.url);return b;};
 AudioContext.prototype.decodeAudioData=async function(bytes,...args){
  const buffer=await decode.call(this,bytes,...args);
  buffers.set(buffer,urls.get(bytes));return buffer;
 };
 const log=(node,kind)=>events.push({kind,url:buffers.get(node.buffer)?.split('/assets/').pop(),ms:performance.now(),audioTime:node.context.currentTime,voices:live.size});
 AudioBufferSourceNode.prototype.start=function(...args){
  const result=start.apply(this,args);
  if(this.loop){
   live.set(this,this.context.currentTime);log(this,'start');
   this.addEventListener('ended',()=>{live.delete(this);log(this,'end');},{once:true});
  }
  return result;
 };
 window.measure=()=>({events,ms:performance.now(),voices:[...live].map(([node,startedAt])=>({
  url:buffers.get(node.buffer)?.split('/assets/').pop(),startedAt,position:node.context.currentTime-startedAt,context:node.context.state
 }))});
}
async function playing(file){
 await page.waitForFunction(file=>measure().voices.some(v=>v.url?.endsWith(file)&&v.context==='running'&&v.position>.1),file);
}
async function capture(n,kind){
 const snap=await page.evaluate(()=>measure());
 assert.equal(snap.voices.length,1);
 const file=n+'-'+kind+'.png';await page.screenshot({path:out+'/'+file});
 report.screens.push({file,ms:snap.ms,...snap.voices[0]});
}
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error('Server exited '+code)));});
 browser=await chromium.launch();
 page=await browser.newPage({viewport:{width:1366,height:768}});page.setDefaultTimeout(22000);
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4196/')?r.continue():r.abort());
 await page.addInitScript(listen);
 const requests=[];
 page.on('request',r=>{if(/stage-11\/(48|49|50)_/.test(r.url()))requests.push(r.url().split('/').pop());});
 await page.goto('http://127.0.0.1:4196/SyntaxAtlas/');await page.locator('#start-run').waitFor();
 await page.evaluate(({run,profile})=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,tx=db.transaction(['profiles','slots'],'readwrite');tx.objectStore('profiles').put(profile);tx.objectStore('slots').put({key:profile.playerId+':1',slot:1,playerId:profile.playerId,version:run.version,savedAt:Date.now(),run});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};op.onerror=()=>reject(op.error);}),{run:start,profile:plan.profile});
 await page.reload();await page.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(plan.profile.playerId);await page.getByRole('button',{name:'불러오기',exact:true}).click();await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();await page.locator('#leave-shop').waitFor();
 await playing('stage-10/bgm.mp3');
 assert.deepEqual(requests,[]);
 const click=selector=>page.locator(selector).click();
 async function phase(n){
  assert.ok(requests.every(f=>parseInt(f,10)<=n),String(requests));
  await page.locator('.preparation-scene[data-ready=true]').waitFor();
  await playing(n+'_bgm.mp3');await capture(n,'prepare');
  await click(n===48?'#first-battle-start':'#next-battle');
  await page.locator('.combat-backdrop[data-ready=true]').waitFor();
  await page.getByRole('button',{name:'설정',exact:true}).click();
  await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');
  await capture(n,'battle');
  const [a,b]=report.screens.slice(-2);
  assert.equal(a.startedAt,b.startedAt);assert.ok(b.position>a.position);
  assert.equal(b.url,'stages/stage-11/'+n+'_bgm.mp3');
  assert.equal(requests.filter(f=>f===n+'_bgm.mp3').length,1);
  console.log('PASS',n,a.startedAt,b.position);
 }
 for(const {command:cmd} of tail){
  if(['ADD_CARD','SET_FORM','EXCHANGE','SUBMIT','PREPARE'].includes(cmd.type)){
   await expect(page.getByRole('button',{name:'설정',exact:true})).toBeEnabled({timeout:30000});
  }
  const n=c.getState().progress.battleNumber;
  if(cmd.type==='LEAVE_SHOP'){
   checked(c,cmd);await click('#leave-shop');
   await page.getByRole('button',{name:'다음 지역으로',exact:true}).click();
   await page.locator('#enter-stage').waitFor();assert.ok(!requests.some(f=>f.endsWith('.mp3')));
   await click('#enter-stage');
  }else if(['ENTER_STAGE','NEXT_BATTLE'].includes(cmd.type)){
   checked(c,cmd);await phase(c.getState().progress.battleNumber);
  }else if(cmd.type==='SUBMIT'){
   const {resolution:r}=checked(c,cmd);
   assert.ok(requests.every(f=>parseInt(f,10)<=n),'early resource '+requests.join(','));
   await click('#attack-submit');
   if(await page.locator('#confirm-first-attack').count())await click('#confirm-first-attack');
   if(!r.killed){
    await page.locator('.presentation-locked').waitFor();
    await page.locator('.presentation-locked').waitFor({state:'detached',timeout:35000});
   }else await page.locator(n===50?'#replay-ending':'#next-battle').waitFor({timeout:35000});
   report.checks.push({battle:n,power:r.finalPower,killed:r.killed});
  }
  else if(cmd.type==='ADD_CARD'){await(await hand(cmd.cardId)).locator('.card-body').click();checked(c,{type:'ADD_CARD',cardId:cmd.cardId});for(let index=c.getState().combat.sentenceSlots.length-1;index>(cmd.index??index);index--){const {editor}=await sentenceControls(cmd.cardId);await page.getByRole('button',{name:editor?'← 앞으로':'← 왼쪽으로',exact:true}).click();checked(c,{type:'REORDER_SENTENCE',cardId:cmd.cardId,index:index-1});}}
  else if(cmd.type==='SET_FORM'){await sentenceControls(cmd.cardId);const option=page.locator(`dialog [data-form-id="${cmd.formId}"],dialog [data-form-aliases~="${cmd.formId}"]`);const id=await option.getAttribute('data-form-id');await option.click();checked(c,{...cmd,formId:id});}
  else if(cmd.type==='EXCHANGE'){for(const id of cmd.cardIds)await(await hand(id)).locator('.card-select').click();await page.locator('#discard-selected').click();checked(c,cmd);}
  else if(cmd.type==='PREPARE'){await page.locator('.prepare-button').click();checked(c,cmd);}
  else if(cmd.type==='FINISH_PRESENTATION')checked(c,cmd);
  else throw Error('Unexpected final phase command '+cmd.type);
 }
 await playing('ending/bgm.mp3');
 await click('#finale-lobby');await playing('lobby/bgm.mp3');
 const {events}=await page.evaluate(()=>measure());
 assert.ok(events.every(e=>e.voices<=1));
 for(const suffix of ['48_bgm.mp3','49_bgm.mp3','50_bgm.mp3','ending/bgm.mp3']){
  assert.equal(events.filter(e=>e.kind==='start'&&e.url?.endsWith(suffix)).length,1,suffix);
 }
 assert.deepEqual(report.errors,[]);
 report.status='PASS';
}catch(e){
 report.failure=e.stack;report.status='FAIL';
 if(page)await page.screenshot({path:out+'/failure.png'}).catch(()=>{});
 throw e;
}finally{
 if(page)Object.assign(report,await page.evaluate(()=>({
  ...window.measure?.(),resources:performance.getEntriesByType('resource').filter(e=>/(stage-11|stage-10|ending|lobby)\/.*\.(mp3|png)$/.test(e.name)).map(e=>({file:e.name.split('/assets/').pop(),start:e.startTime,end:e.responseEnd,bytes:e.transferSize}))
 })).catch(()=>({})));
 await browser?.close();server.kill();
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));
}
