/** Unmodified local run, browser controls only. No public ranking or campaign simulation. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=process.env.SB_ACTIONS022_OUT||'.local-validation/v022/actions';
await fs.mkdir(out,{recursive:true});
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:390,height:690},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
const state=()=>p.evaluate(()=>__SB_DEV__.getState());
const tap=s=>p.locator(s).tap();
p.setDefaultTimeout(9000);
try{
 await p.goto((process.env.SB_BASE_URL||'http://127.0.0.1:5210/')+'?debug=1#lobby');
 await p.fill('#player-name','재도전');await tap('.seed-details summary');await p.fill('#run-seed','retry22');
 await tap('#start-run');await tap('#start-battle');
 await p.getByRole('button',{name:'튜토리얼 메뉴',exact:true}).tap();
 await tap('#guided-skip');await p.getByRole('button',{name:'건너뛰기',exact:true}).tap();
 await p.waitForFunction(()=>!__SB_DEV__.getState().tutorialSession.active);
 const initial=await state();
 const deck=s=>s.activeCardIds.map(id=>s.cardInstances[id].cardDefId);
 const first='.hand-cards>.word-card:not([hidden])';
 await p.locator(first+' .card-body').first().tap();
 await expect(p.locator('#clear-sentence')).toHaveText('↶ 모두 회수');
 await tap('#clear-sentence');
 assert.equal((await state()).combat.sentenceSlots.length,0);
 const before=await state();await tap('#discard-selected');
 await p.locator(first+' .card-body').first().tap();
 const selected=await p.locator('.hand-cards .selected').getAttribute('data-card-id');
 for(const [width,height] of [[844,310],[390,690]]){
  await p.setViewportSize({width,height});
  await expect(p.locator('.hand-cards .selected')).toHaveAttribute('data-card-id',selected);
  await expect(p.locator('#discard-selected')).toHaveText('1장 버리기');
  await expect(p.locator('.prepare-button')).toBeDisabled();
 }
 await tap('.portrait-discard-cancel');assert.deepEqual(await state(),before);
 for(let n=5;n>=1;n--){
  await tap('.prepare-button');
  await p.waitForFunction(turn=>__SB_DEV__.getState().combat.turnsRemaining===turn,n);
 }
 const last=await state();
 await tap('.prepare-button');
 await p.getByRole('button',{name:'취소',exact:true}).tap();assert.deepEqual(await state(),last);
 await tap('.prepare-button');await p.locator('dialog[open]').getByRole('button',{name:'턴 넘기기',exact:true}).tap();
 await p.locator('.defeat-summary').waitFor();assert.equal((await state()).status,'DEFEAT');
 await p.screenshot({path:out+'/defeat.png'});
 await p.getByRole('button',{name:'같은 시드로 재도전',exact:true}).tap();
 await p.locator('#start-battle').waitFor();const retry=await state();
 assert.notEqual(retry.runId,initial.runId);assert.equal(retry.config.seed,'retry22');assert.deepEqual(deck(retry),deck(initial));
 console.log('PASS recall, selection and rotate, cancel last turn, defeat and same-seed retry');
}catch(e){await p.screenshot({path:out+'/failure.png'});throw e;}finally{await b.close();}
