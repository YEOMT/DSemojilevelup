/** Final attack through the real production UI from a legal assigned deck; not natural50. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {RunController} from '../src/game/runController.js';
import {checked} from './helpers/finale-state.js';
import {canSaveRun,validateRunState} from '../src/services/localStore.js';
import {registryForVersion} from '../src/data/language/index.js';
import {verifyLateEndingSave} from './helpers/ending-save-race.js';
const out=process.env.SB_ENDING_PRODUCTION_OUT||'.local-validation/monster-ending/production';
await fs.mkdir(out,{recursive:true});
const plan=buildFinaleUiPlan(),c=new RunController({profile:plan.profile});checked(c,{type:'RESUME_RUN',state:plan.initialState});
let start,tail;
for(let i=0;i<plan.transcript.length;i++){checked(c,plan.transcript[i].command);if(c.getState().progress.battleNumber===50&&c.getState().status==='BATTLE'){start=c.getState();tail=plan.transcript.slice(i+1);break;}}
assert.ok(start&&canSaveRun(start));validateRunState(start,registryForVersion(start.version));
const server=spawn(process.execPath,['tools/static-server.mjs','dist','4193','/SyntaxAtlas/'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
let browser,context,page;const report={scope:'Production final attack after assigned legal deck/controller48-49, not natural50 or public service',checks:[],errors:[],captures:[]};
const rows=()=>page.evaluate(()=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,r=db.transaction('slots').objectStore('slots').getAll();r.onsuccess=()=>{db.close();resolve(r.result);};r.onerror=()=>reject(r.error);};op.onerror=()=>reject(op.error);}));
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
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error('Server exited '+code)));});
 browser=await chromium.launch();context=await browser.newContext({viewport:{width:1440,height:900}});page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://127.0.0.1:4193/SyntaxAtlas/#game');await page.locator('#start-run').waitFor();report.checks.push({name:'fresh-game-link-without-archive-shows-lobby',status:'PASS'});
 const originals=JSON.parse(await fs.readFile(new URL('./fixtures/last-sentence-assets.json',import.meta.url),'utf8'));
 const assets=await page.evaluate(async originals=>{const rows=[];for(const original of originals){const url=new URL('/SyntaxAtlas/'+original.path,location.origin),r=await fetch(url);if(!r.ok)throw Error(url+': '+r.status);const bytes=await r.arrayBuffer(),sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');let size;if(original.path.endsWith('.png')){const image=new Image();image.src=url;await image.decode();size=[image.naturalWidth,image.naturalHeight];}rows.push({path:original.path,url:url.href,status:r.status,sha256,bytes:bytes.byteLength,size});}return rows;},originals);
 for(const row of assets){const original=originals.find(x=>x.path===row.path);assert.equal(row.sha256,original.sha256);assert.equal(row.bytes,original.bytes);}report.checks.push({name:'seven-originals-production-SyntaxAtlas-subpath',status:'PASS',assets});

 await page.evaluate(({run,profile})=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,tx=db.transaction(['profiles','slots'],'readwrite');tx.objectStore('profiles').put(profile);tx.objectStore('slots').put({key:profile.playerId+':1',slot:1,playerId:profile.playerId,version:run.version,savedAt:Date.now(),run});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};op.onerror=()=>reject(op.error);}),{run:start,profile:plan.profile});
 await page.reload();await page.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(plan.profile.playerId);await page.getByRole('button',{name:'불러오기',exact:true}).click();await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();await page.locator('#attack-submit').waitFor();
 async function playTail(c,{ending=false,storageFailure=false}={}){for(const entry of tail){const cmd=entry.command;
  if(cmd.type!=='FINISH_PRESENTATION')await page.locator('.presentation-locked').waitFor({state:'detached',timeout:30000});
  if(cmd.type==='ADD_CARD'){await(await hand(cmd.cardId)).locator('.card-body').click();checked(c,{type:'ADD_CARD',cardId:cmd.cardId});for(let index=c.getState().combat.sentenceSlots.length-1;index>(cmd.index??index);index--){const {editor}=await sentenceControls(cmd.cardId);await page.getByRole('button',{name:editor?'← 앞으로':'← 왼쪽으로',exact:true}).click();checked(c,{type:'REORDER_SENTENCE',cardId:cmd.cardId,index:index-1});}}
  else if(cmd.type==='SET_FORM'){await sentenceControls(cmd.cardId);const option=page.locator(`dialog [data-form-id="${cmd.formId}"],dialog [data-form-aliases~="${cmd.formId}"]`);const id=await option.getAttribute('data-form-id');await option.click();checked(c,{...cmd,formId:id});}
  else if(cmd.type==='EXCHANGE'){for(const id of cmd.cardIds)await(await hand(id)).locator('.card-select').click();await page.locator('#discard-selected').click();checked(c,cmd);}
  else if(cmd.type==='PREPARE'){await page.locator('.prepare-button').click();checked(c,cmd);}
  else if(cmd.type==='SUBMIT'){const result=checked(c,cmd).resolution;await page.locator('#attack-submit').click();if(await page.locator('#confirm-first-attack').count())await page.locator('#confirm-first-attack').click();if(result.killed){if(ending)await page.locator('.ending-overlay[open]').waitFor({timeout:30000});else await expect(page.getByRole('heading',{name:'여정의 끝',exact:true})).toBeVisible({timeout:30000});}else{await page.locator('.presentation-locked').waitFor();await page.locator('.presentation-locked').waitFor({state:'detached',timeout:30000});}report.checks.push({name:storageFailure?'local-write-failure-final-attack':'real-QA-final-attack',power:result.finalPower,hpLoss:result.actualHpLoss,killed:result.killed,status:'PASS'});}
  else if(cmd.type==='FINISH_PRESENTATION')checked(c,cmd);
  else throw Error('Unexpected final phase command '+cmd.type);
 }
 }await playTail(c);
 const saved=await rows(),archive=saved.find(r=>r.key===`hall:completed:${plan.profile.playerId}`);assert.deepEqual(archive.run,c.getState());assert.equal(archive.run.progress.contentBoundary,'FINAL50_CLEAR');assert.equal(archive.run.finale.phaseClearReceipts.length,3);assert.deepEqual(saved.find(r=>r.kind==='HALL_STATE').state.pending,{});assert.ok(saved.find(r=>r.key==='hall:completed-return'));
 await expect(page.locator('.ending-overlay')).toHaveCount(0);await page.locator('#replay-ending').click();await page.locator('.ending-overlay[data-stage=title]').waitFor();await page.screenshot({path:out+'/ending-production.png'});report.captures.push('ending-production.png');report.checks.push({name:'QA-no-auto-ending-archive-before-explicit-replay',status:'PASS'});
 await page.reload();await expect(page.getByRole('heading',{name:'여정의 끝',exact:true})).toBeVisible();await expect(page.locator('.ending-overlay')).toHaveCount(0);const before=await rows();await page.locator('#replay-ending').click();await page.locator('#skip-ending').click();await expect(page.getByRole('heading',{name:'여정의 끝',exact:true})).toBeVisible();assert.deepEqual(await rows(),before);
 await page.locator('#finale-hall-of-fame').click();await expect(page.locator('dialog[open]')).toContainText('공용 랭킹 준비 중');await page.keyboard.press('Escape');await page.locator('#start-run').waitFor();await page.screenshot({path:out+'/result-production.png'});report.captures.push('result-production.png');report.checks.push({name:'reload-result-replay-skip-no-settlement-and-disconnected-hall',status:'PASS'});
 // Actual local-write failure must never be presented as a saved ending.
 await context.close();context=await browser.newContext({viewport:{width:1440,height:900}});page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://127.0.0.1:4193/SyntaxAtlas/');await page.locator('#start-run').waitFor();
 await page.evaluate(({run,profile})=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,tx=db.transaction(['profiles','slots'],'readwrite');tx.objectStore('profiles').put(profile);tx.objectStore('slots').put({key:profile.playerId+':1',slot:1,playerId:profile.playerId,version:run.version,savedAt:Date.now(),run});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};op.onerror=()=>reject(op.error);}),{run:start,profile:plan.profile});
 await page.reload();await page.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(plan.profile.playerId);await page.getByRole('button',{name:'불러오기',exact:true}).click();await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();await page.locator('#attack-submit').waitFor();
 await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;window.originalPut=put;IDBObjectStore.prototype.put=function(value,...args){if(value?.kind==='HALL_COMPLETED_RUN')throw new DOMException('Isolated QA quota failure','QuotaExceededError');return put.call(this,value,...args);};});
 const failureController=new RunController({profile:plan.profile});checked(failureController,{type:'RESUME_RUN',state:start});await playTail(failureController,{ending:false,storageFailure:true});await expect(page.locator('.ending-overlay')).toHaveCount(0);assert.ok(!(await rows()).some(r=>r.kind==='HALL_COMPLETED_RUN'));
 await page.locator('#replay-ending').click();await expect(page.locator('.toast').filter({hasText:'기기 저장을 완료하지 못했습니다'}).first()).toBeVisible();await expect(page.locator('.ending-overlay')).toHaveCount(0);report.checks.push({name:'atomic-write-failure-keeps-result-playable-without-unsaved-ending',status:'PASS'});
 await page.evaluate(()=>{IDBObjectStore.prototype.put=window.originalPut;});await page.locator('#retry-ending-save').click();await page.waitForFunction(()=>document.querySelector('.finale-local-status')?.textContent.startsWith('이 기기에 기록이 자동 저장됐습니다.'));assert.ok((await rows()).some(r=>r.kind==='HALL_COMPLETED_RUN'));await expect(page.locator('.ending-overlay')).toHaveCount(0);report.checks.push({name:'explicit-storage-retry-archives-without-auto-ending',status:'PASS'});

 // Same UID/runId loaded into a NEW controller must not inherit an earlier save-success flag.
 const priorArchive=(await rows()).find(r=>r.kind==='HALL_COMPLETED_RUN');
 await page.locator('#finale-lobby').click();await page.locator('#start-run').waitFor();await page.getByRole('button',{name:'불러오기',exact:true}).click();await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();await page.locator('#attack-submit').waitFor();
 await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,...args){if(value?.kind==='HALL_COMPLETED_RUN')throw new DOMException('Same-run retry failure','QuotaExceededError');return put.call(this,value,...args);};});
 const staleController=new RunController({profile:plan.profile});checked(staleController,{type:'RESUME_RUN',state:start});await playTail(staleController,{storageFailure:true});await expect(page.locator('.finale-local-status')).toContainText('기기 저장이 확인되지 않았습니다');assert.deepEqual((await rows()).find(r=>r.kind==='HALL_COMPLETED_RUN'),priorArchive);await expect(page.locator('.ending-overlay')).toHaveCount(0);report.checks.push({name:'same-run-older-save-does-not-inherit-persistence-success',status:'PASS'});
 report.checks.push(await verifyLateEndingSave(page,{rows,expectedRun:staleController.getState()}));
 // Hall Back uses a completed-slot fixture in ending-stale-save-browser.mjs.
 // This runner intentionally preserves slot 1 as the pre-final-attack save.
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(error){report.status='FAIL';report.failure=error.stack;if(page){report.dom=await page.locator('body').innerText();await page.screenshot({path:out+'/failure.png'});}console.error(error);process.exitCode=1;}
finally{await context?.close();await browser?.close();server.kill();await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(report.status);}
