// Vite on SB_BASE_URL and a local /SyntaxAtlas/ production preview.
import {chromium} from '@playwright/test';
import {boot} from './helpers/battle024.js';
import assert from 'node:assert/strict';
const b=await chromium.launch();
try{
 for(const [width,height] of [[390,844],[844,390],[768,1024],[1366,768]]){
 const p=await b.newPage({viewport:{width,height},hasTouch:width<1200,isMobile:width<1200});
 await boot(p);
 const words=await p.evaluate(async()=>{
  const {openDictionary}=await import('/src/ui/overlays.js'),{registryForVersion}=await import('/src/data/language/index.js');
  const state=q.c.getState(),reg=registryForVersion(state);
  state.vocabulary.encounteredLexemeIds=reg.cards.filter(c=>['well','fast','like','will','can','dream','feel'].includes(c.id.slice(5))).map(c=>c.lexemeId);
  openDictionary(state);
  return Object.fromEntries([...document.querySelectorAll('.dictionary-entry')].map(e=>[e.querySelector('.word-heading').textContent,[...e.querySelectorAll('.dictionary-pos')].map(t=>t.textContent)]));
 });
 for(const w of ['will','can'])assert.deepEqual(words[w],['조동사']);
 for(const w of ['well','fast'])assert.deepEqual(words[w],['형용사','부사']);
 assert.deepEqual(words.like,['동사','전치사']);assert.deepEqual(words.dream,['명사','동사']);
 await p.locator('.dictionary-toolbar input').fill('feel');
 await p.locator('.dictionary-usage summary').click();
 assert.match(await p.locator('.dictionary-entry').innerText(),/feel \+ \(that\)/);
 await p.locator('.dictionary-toolbar input').fill('well');
 assert.equal(await p.locator('.dictionary-entry').count(),1);
 assert.equal(await p.locator('.dictionary-gloss').innerText(),'건강한');
 console.log(width,JSON.stringify(words));
 await p.close();
 }
 const p=await b.newPage({viewport:{width:1440,height:900}});
 p.setDefaultTimeout(10000);
 const local=process.env.BETA_PRODUCTION||'http://127.0.0.1:4173/SyntaxAtlas/';
 await p.route('**/*',r=>r.request().url().startsWith(local)?r.continue():r.abort());
 await p.goto(local);
 for(let i=0;i<2;i++){
  await p.locator('.quick-qr').click();
  const qr=p.locator('.classroom-dialog img');
  await qr.evaluate(e=>e.decode());
  const data=await qr.evaluate(e=>[e.currentSrc,e.naturalWidth,e.naturalHeight]);
  console.log(data);
  assert.deepEqual(data,[local+'assets/SyntaxAtlas_QR.png',1312,1312]);
  await p.getByRole('button',{name:'크게 보기'}).click();
  await p.locator('.classroom-dialog.zoomed').waitFor();
  await p.keyboard.press('Escape');await p.locator('.classroom-dialog.zoomed').waitFor({state:'hidden'});
  await p.keyboard.press('Escape');await p.locator('.classroom-dialog').waitFor({state:'hidden'});
  await p.locator('.lobby-settings').click();
  assert.match(await p.locator('.game-info').innerText(),/0\.9\.3 베타/);
  console.log('Beta 0.9.3, QR close OK. serviceWorkers:',await p.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length));
  await p.reload();
 }
}finally{await b.close()}
