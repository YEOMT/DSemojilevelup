import {expect} from '@playwright/test';
import assert from 'node:assert/strict';

/** Real IndexedDB commit, delayed completion delivery only. No game state writes. */
export async function verifyLateEndingSave(page,{rows,expectedRun}){
 await expect(page.locator('.finale-local-status')).toContainText('기기 저장이 확인되지 않았습니다');
 await page.evaluate(()=>{
  if(window.originalPut)IDBObjectStore.prototype.put=window.originalPut;
  const put=IDBObjectStore.prototype.put,descriptor=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,'oncomplete'),archiving=new WeakSet(),pending=[];
  if(!descriptor?.set)throw Error('IDBTransaction completion descriptor missing');
  window.endingSavePending=pending;
  IDBObjectStore.prototype.put=function(value,...args){if(value?.kind==='HALL_COMPLETED_RUN')archiving.add(this.transaction);return put.call(this,value,...args);};
  Object.defineProperty(IDBTransaction.prototype,'oncomplete',{...descriptor,set(handler){descriptor.set.call(this,function(event){if(archiving.has(this)){const tx=this;pending.push(()=>handler?.call(tx,event));}else handler?.call(this,event);});}});
  let released=false;window.releaseEndingSave=()=>{if(released)return;released=true;IDBObjectStore.prototype.put=put;Object.defineProperty(IDBTransaction.prototype,'oncomplete',descriptor);for(const finish of pending.splice(0))finish();};
 });
 try{
  await page.locator('#replay-ending').click();
  await page.waitForFunction(()=>window.endingSavePending?.length===1);
  await expect(page.locator('.ending-overlay')).toHaveCount(0);
  const committed=(await rows()).find(row=>row.kind==='HALL_COMPLETED_RUN');assert.ok(committed,'real archive committed before completion delivery');assert.deepEqual(committed.run,expectedRun);
  await page.locator('#finale-lobby').click();await page.locator('#start-run').waitFor();
  await page.evaluate(async()=>{window.releaseEndingSave();await new Promise(resolve=>setTimeout(resolve,750));});
  await expect(page.locator('#start-run')).toBeVisible();await expect(page.locator('.ending-overlay')).toHaveCount(0);
  assert.equal(new URL(page.url()).hash,'#lobby');assert.deepEqual((await rows()).find(row=>row.kind==='HALL_COMPLETED_RUN').run,expectedRun);
  return {name:'late-replay-save-completion-keeps-lobby',status:'PASS',evidence:'Actual IDB archive commit, deferred oncomplete delivery, user lobby navigation, released callback; no new settlement'};
 }finally{await page.evaluate(()=>window.releaseEndingSave?.());}
}

/** A real browser Back must close the child dialog without restoring a stale hall. */
export async function verifyHallBackClose(page){
 await page.locator('#start-run').waitFor();
 await page.getByRole('button',{name:'불러오기',exact:true}).click();
 await page.getByRole('button',{name:'슬롯 1 불러오기',exact:true}).click();
 await expect(page.getByRole('heading',{name:'여정의 끝',exact:true})).toBeVisible();
 await page.locator('#finale-hall-of-fame').click();
 await page.getByRole('tab',{name:'내 기기 기록',exact:true}).click();
 await expect(page.locator('dialog[open] .finale-leaderboard')).toBeVisible();
 await page.goBack();await page.locator('#start-run').waitFor();
 // close and onClose restoration are asynchronous browser events.
 await page.waitForTimeout(750);await expect(page.locator('dialog[open]')).toHaveCount(0);
 assert.equal(new URL(page.url()).hash,'#lobby');
 return {name:'browser-back-from-local-record-does-not-reopen-hall',status:'PASS'};
}
