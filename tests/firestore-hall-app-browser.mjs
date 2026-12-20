/** Real app/controller/isolated IndexedDB flow, intercepted transport only. No public writes. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5181/';
const out=process.env.SB_HALL_APP_OUT||'.local-validation/firestore-hall-v0161/app';
await fs.mkdir(out,{recursive:true});
const report={scope:'REAL_APP_FIRST_BATTLE_DEFEAT_AND_RESTART_WITH_MOCK_TRANSPORT',checks:[],errors:[],notRun:['Public Firestore','Physical devices','Natural 50-battle completion']};
const browser=await chromium.launch(),context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage();
page.setDefaultTimeout(15000);page.on('pageerror',error=>report.errors.push(error.message));
const mockModule=`window.hallCalls={auth:0,cut:0,submit:0,list:0};
export function createFirestoreHallTransport(){return{configured:true,
async getUid(){hallCalls.auth++;return 'isolated-owner';},
async readCut(){hallCalls.cut++;if(hallCalls.cut===1)return new Promise(resolve=>window.finishOldCut=()=>resolve(null));return null;},
async submit(){hallCalls.submit++;return {status:'REGISTERED'};},
async listTop(){hallCalls.list++;return [];}};}`;
await page.route('**/src/services/firestoreHallTransport.js',route=>route.fulfill({contentType:'text/javascript',body:mockModule}));
await page.route('**/__hall_app_bootstrap__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated Hall lifecycle QA</title>'}));
const calls=()=>page.evaluate(()=>({...hallCalls}));
async function enterBattle(){await page.locator('#start-battle').click();await page.locator('#first-battle-start').click();await expect(page.locator('#attack-submit')).toBeVisible();}
try{
 await page.goto(base+'__hall_app_bootstrap__');
 await page.evaluate(async()=>{const {LocalStore,newProfile}=await import('/src/services/localStore.js'),{registry}=await import('/src/data/language/index.js'),{GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');const db=await new LocalStore({registry}).init(),profile=newProfile('격리 흐름 확인');profile.guideSeen=true;profile.guidedTutorialSkippedVersion=GUIDED_VERSION;profile.settings={...profile.settings,speed:2,effectsOff:true,muted:true};await db.saveProfile(profile);db.db.close();});
 await page.goto(base+'#lobby');await page.locator('#start-run').waitFor();assert.deepEqual(await calls(),{auth:0,cut:0,submit:0,list:0});
 const choice=page.locator('#share-best');
 await expect(choice).toBeEnabled();
 await expect(choice).not.toBeChecked();
 await choice.check();
 await expect(choice).toBeEnabled();
 await expect(choice).toBeChecked();
 await page.locator('#start-run').click();await enterBattle();
 await page.evaluate(()=>{window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'));});
 for(let i=0;i<5;i++){await page.locator('.prepare-button').click();await expect(page.locator('.prepare-button')).toBeEnabled();assert.deepEqual(await calls(),{auth:0,cut:0,submit:0,list:0});}
 report.checks.push({name:'battle-actions-and-return-events-make-zero-ranking-calls',status:'PASS',calls:await calls()});
 await context.setOffline(true);assert.equal(await page.evaluate(()=>navigator.onLine),false);
 await page.locator('.prepare-button').click();await page.getByRole('dialog').getByRole('button',{name:'턴 넘기기',exact:true}).click();
 await expect(page.locator('.result-page h1')).toHaveText('이번 원정은 여기까지');await page.waitForFunction(()=>typeof finishOldCut==='function');
 const saved=await page.evaluate(async()=>{const {LocalStore}=await import('/src/services/localStore.js'),{registry}=await import('/src/data/language/index.js');const db=await new LocalStore({registry}).init();const state=await db.getHallState();db.db.close();return state;});
 assert.equal(Object.keys(saved.pending).length,1);assert.equal(Object.values(saved.pending)[0].endedStatus,'DEFEAT');assert.equal((await calls()).submit,0);
 report.checks.push({name:'actual-offline-six-turn-defeat-saves-and-displays-with-mock-cutoff-still-pending',status:'PASS',browserOffline:await page.evaluate(()=>!navigator.onLine),calls:await calls()});
 await page.locator('#new-run-result').click();await enterBattle();await context.setOffline(false);await page.evaluate(()=>finishOldCut());
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.waitForTimeout(50);
 assert.equal((await calls()).submit,0);assert.equal((await calls()).cut,1);assert.equal((await calls()).auth,1);
 report.checks.push({name:'old-cutoff-callback-and-online-cannot-submit-during-new-battle',status:'PASS',calls:await calls()});
 await page.locator('.header-actions').getByRole('button',{name:'로비',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'로비로',exact:true}).click();
 await page.locator('#open-hall-of-fame').click();await expect(page.locator('.hall-dialog')).toBeVisible();await expect(page.getByRole('button',{name:'전송 다시 시도',exact:true})).toBeVisible();
 assert.equal((await calls()).list,1);await expect(page.locator('#hall-refresh')).toHaveCount(0);
 await page.getByRole('button',{name:'전송 다시 시도',exact:true}).click();await expect(page.locator('.hall-connection')).toHaveText('등록 완료');await expect.poll(async()=>(await calls()).list).toBe(2);assert.equal((await calls()).submit,1);
 report.checks.push({name:'lobby-opening-reads-once-and-successful-manual-retry-refreshes-board-once',status:'PASS',calls:await calls()});
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(error){report.status='FAIL';report.failure=String(error.stack);process.exitCode=1;}finally{await context.close();await browser.close();await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
