/** Focused production race from an assigned completed Controller state; not a UI campaign. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {verifyLateEndingSave,verifyHallBackClose} from './helpers/ending-save-race.js';
const out=process.env.SB_STALE_ENDING_OUT??'.local-validation/v020/stale-ending';await fs.mkdir(out,{recursive:true});
const plan=buildFinaleUiPlan(),report={scope:'Assigned completed state in production. Actual IDB write failure/deferred completion and real UI navigation; not natural50 or a final attack replay.',checks:[],errors:[]};
const server=spawn(process.execPath,['tools/static-server.mjs','dist','4193','/SyntaxAtlas/'],{windowsHide:true,stdio:['ignore','pipe','pipe']});let browser,page;
const rows=()=>page.evaluate(()=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,r=db.transaction('slots').objectStore('slots').getAll();r.onsuccess=()=>{db.close();resolve(r.result);};r.onerror=()=>reject(r.error);};op.onerror=()=>reject(op.error);}));
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error('Server exited '+code)));});
 browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1440,height:900}});page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',error=>report.errors.push(error.message));
 await page.goto('http://127.0.0.1:4193/SyntaxAtlas/');await page.locator('#start-run').waitFor();
 await page.evaluate(({run,profile})=>new Promise((resolve,reject)=>{const op=indexedDB.open('sentence-balatro-v0-1',1);op.onsuccess=()=>{const db=op.result,tx=db.transaction(['profiles','slots'],'readwrite');tx.objectStore('profiles').put(profile);tx.objectStore('slots').put({key:profile.playerId+':1',slot:1,playerId:profile.playerId,version:run.version,savedAt:Date.now(),run});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};op.onerror=()=>reject(op.error);}),{run:plan.finalState,profile:plan.profile});
 await page.reload();await page.getByRole('combobox',{name:'로컬 프로필 선택'}).selectOption(plan.profile.playerId);
 await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;window.originalPut=put;IDBObjectStore.prototype.put=function(value,...args){if(value?.kind==='HALL_COMPLETED_RUN')throw new DOMException('Isolated archive write failure','QuotaExceededError');return put.call(this,value,...args);};});
 await page.getByRole('button',{name:'불러오기',exact:true}).click();await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();await expect(page.getByRole('heading',{name:'여정의 끝',exact:true})).toBeVisible();await expect(page.locator('.finale-local-status')).toContainText('기기 저장이 확인되지 않았습니다');
 assert.ok(!(await rows()).some(row=>row.kind==='HALL_COMPLETED_RUN'));
 report.checks.push({name:'loaded-complete-slot-write-failure-not-marked-saved',status:'PASS'});
 report.checks.push(await verifyLateEndingSave(page,{rows,expectedRun:plan.finalState}));
 report.checks.push(await verifyHallBackClose(page));
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(error){report.status='FAIL';report.failure=error.stack;if(page){report.dom=await page.locator('body').innerText();report.endingOverlays=await page.locator('.ending-overlay').count();report.route=page.url();await page.screenshot({path:out+'/failure.png'});}console.error(error);process.exitCode=1;}
finally{await browser?.close();server.kill();await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(report.status);}
