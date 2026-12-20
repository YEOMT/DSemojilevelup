/** Real app, isolated profile, CRUD and controller. No connection to production. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
const out=process.env.SB_RELEASE_OUT||'.local-validation/v0211/release';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],results=[];
const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true});
const loc=s=>page.locator(s),btn=name=>page.getByRole('button',{name,exact:true});
const get=()=>page.evaluate(()=>__SB_DEV__.getState());
const lobby=()=>loc('#start-run').waitFor({state:'visible'});
const close=async()=>{await page.keyboard.press('Escape');await expect(loc('dialog')).toHaveCount(0);};
const shot=name=>page.screenshot({path:out+'/'+name+'.png'});
const leave=()=>loc('.header-actions').getByRole('button',{name:'로비',exact:true}).click();
const editing=async()=>{await loc('#start-battle').click();await loc('#first-battle-start').click();await loc('#attack-submit').waitFor();};
const reaches=async target=>{
 await target.scrollIntoViewIfNeeded();
 assert.ok(await target.evaluate(n=>{
  const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  return n.contains(document.elementFromPoint(x,y))&&r.left>=-1&&r.right<=innerWidth+1;
 }),await target.innerText());
};
const seeded=async(seed,now)=>{
 await lobby();
 if(!await loc('.seed-details').evaluate(n=>n.open))await loc('summary').first().click();
 await loc('#run-seed').fill(seed);
 await page.evaluate(value=>{window.originalNow=Date.now;Date.now=()=>value;},now);
 await loc('#start-run').click();await loc('#start-battle').waitFor();
 await page.evaluate(()=>{Date.now=originalNow;});
 const {config}=await get();
 assert.equal(config.seed,seed.trim()||String(now));
 assert.equal(config.difficulty,1);assert.equal(config.character,'traveler');
};
const deck=s=>[s.activeCardIds,s.combat.handIds].map(ids=>ids.map(id=>s.cardInstances[id].cardDefId));
const url=base+'?debug=1#lobby',share=loc('#share-best');
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(12000);
try{
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(url);await lobby();await expect(share).toHaveCount(0);
 await expect(btn('불러오기')).toBeDisabled();
 await page.route('**/src/services/firestoreHallTransport.js*',r=>r.fulfill({contentType:'text/javascript',
  body:"export const createFirestoreHallTransport=()=>({configured:true,getUid(){throw Error('unexpected request')}})"}));
 await page.reload();await lobby();
 await expect(share).not.toBeChecked();
 assert.equal(await loc('#player-name').getAttribute('placeholder'),'닉네임을 입력하세요');
 await expect(loc('.profile-name-field')).toContainText('여행자 이름');
 await expect(loc('.traveler-summary')).toHaveText('여행자 · 난이도 1');
 await expect(loc('.seed-details summary')).toHaveText('원정 시드 직접 입력');
 await expect(loc('#run-seed')).toHaveAttribute('placeholder','비워 두면 무작위');
 for(const [width,height]of [[1280,720],[1366,768],[1024,768],[390,690],[320,480],[667,375],[844,390],[844,310]]){
  await page.setViewportSize({width,height});
  await page.waitForFunction(w=>innerWidth===w,width);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  await reaches(share);
  if(width===390||width===1280)await shot('lobby-'+width);
  await loc('.seed-details summary').tap();await reaches(loc('#run-seed'));await reaches(loc('#start-run'));
  await loc('.seed-details summary').tap();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await page.setViewportSize({width:1280,height:720});
 await share.uncheck();await seeded('',1800000000001);
 assert.equal(await page.evaluate(()=>__SB_DEV__.getProfile().displayName),'여행자');
 await btn('로비').click();await btn('튜토리얼 나가기').click();await lobby();
 await page.evaluate(async()=>{
  const {LocalStore,newProfile}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const {GUIDED_VERSION}=await import('/src/game/guidedTutorial.js');
  const db=await new LocalStore({registry}).init();
  const p=__SB_DEV__.getProfile();p.guideSeen=true;p.guidedTutorialSkippedVersion=GUIDED_VERSION;
  p.settings={...p.settings,speed:2,muted:true,effectsOff:true};await db.saveProfile(p);
  await db.saveProfile({...newProfile('두 번째'),playerId:'second'});db.db.close();
 });
 await page.reload();await lobby();
 const select=page.getByLabel('로컬 프로필 선택');
 const choose=async label=>{await select.selectOption({label});await expect(share).toBeEnabled();};
 await choose('여행자');await expect(share).not.toBeChecked();await expect(loc('#share-notice')).toContainText('이 기기에만');
 await choose('두 번째');await expect(share).not.toBeChecked();await choose('여행자');
 await share.check();await expect(loc('#share-notice')).toContainText('다음 개인 최고 기록');
 await page.reload();await choose('여행자');await expect(share).toBeChecked();
 results.push('connected / disconnected, eight viewports, blank name, consent and profile changes');
 for(const [i,input] of ['    ','0','0007'].entries()){
  await seeded(input,1800000000002+i);await btn('로비').click();await lobby();
 }
 await seeded(' 우리-원정-001 ',1800000000010);await editing();
 const original=await get();
 await leave();await btn('계속하기').click();await expect(loc('dialog')).toHaveCount(0);
 await page.evaluate(()=>history.back());await btn('계속하기').click();assert.deepEqual(await get(),original);
 await leave();await btn('로비로').click();await lobby();
 await seeded('우리-원정-001',1800000000011);await editing();
 assert.deepEqual(deck(await get()),deck(original));
 results.push('auto and trimmed manual seeds, ordered deck + first hand, dirty hash navigation');
 await page.evaluate(async()=>{
  const {LocalStore}=await import('/src/services/localStore.js'),{registry}=await import('/src/data/language/index.js');
  window.db=await new LocalStore({registry}).init();window.owner=__SB_DEV__.getProfile().playerId;
  window.row=async()=> (await db.listSlots(owner))[0];
  const write=LocalStore.prototype.saveRun;
  window.writes=0;
  LocalStore.prototype.saveRun=async function(...args){
   writes++;
   if(window.failSave)throw Error('QuotaExceededError');
   return write.apply(this,args);
  };
 });
 const slot=btn('슬롯 1 저장'),resume=btn('슬롯 1 불러오기');
 await btn('저장').click();await slot.dblclick();await expect(loc('dialog[open] [role=status]')).toContainText('저장했습니다');
 assert.equal(await page.evaluate(()=>writes),1);
 const old=await page.evaluate(()=>row());
 await close();await leave();await lobby();
 await choose('두 번째');await loc('#load-run').click();
 await page.getByLabel('저장한 여행자').selectOption({label:'여행자'});await resume.click();
 await loc('#attack-submit').waitFor();const restored=await get();
 assert.deepEqual(deck(restored),deck(old.run));assert.equal(restored.config.seed,old.run.config.seed);
 assert.deepEqual(restored.rng,old.run.rng);
 await loc('.prepare-button').click();await expect(loc('.prepare-button')).toBeEnabled();
 const dirty=await get();assert.notEqual(dirty.revision,restored.revision);
 await page.evaluate(async()=>{
  const record=await row();record.run.version='bad';record.key=owner+':2';record.slot=2;
  await db._transaction('slots','readwrite',s=>s.put(record));
 });
 await btn('저장').click();await resume.click();await btn('취소').click();
 await btn('슬롯 2 불러오기').click();await btn('불러오기').click();await expect(loc('dialog [role=status]')).toContainText('완료하지 못했습니다');
 assert.deepEqual(await get(),dirty);
 await slot.click();await expect(btn('취소')).toBeFocused();await page.keyboard.press('Escape');await expect(slot).toBeEnabled();
 assert.deepEqual(await page.evaluate(()=>row()),old);
 await close();await leave();await btn('저장하기').click();await slot.click();
 await page.evaluate(()=>window.failSave=true);await btn('덮어쓰기').click();
 await expect(loc('dialog [role=status]')).toContainText('QuotaExceededError');assert.deepEqual(await get(),dirty);
 assert.deepEqual(await page.evaluate(()=>row()),old);
 await page.evaluate(()=>window.failSave=false);await slot.click();await btn('덮어쓰기').click();await lobby();
 assert.deepEqual((await page.evaluate(()=>row())).run,dirty);
 // A delayed confirmation from a second reader cannot overwrite this newer slot.
 const conflict=await page.evaluate(async stale=>{
  try{await db.saveRun(owner,1,stale.run,stale);return 'unexpected write';}catch(error){return error.message;}
 },old);
 assert.match(conflict,/슬롯이 변경/);assert.deepEqual((await page.evaluate(()=>row())).run,dirty);
 await loc('#load-run').click();await resume.click();await loc('#attack-submit').waitFor();await leave();await lobby();
 results.push('save, double click, clean exit, cross-profile load, corrupt slot, Esc, failed overwrite, stale slot conflict, retry and exit');
 await seeded('0007',1800000000020);await editing();const repeat=deck(await get());
 async function lose(){
  for(let i=0;i<6;i++){await loc('.prepare-button').click();if(i<5)await expect(loc('.prepare-button')).toBeEnabled();}
  await loc('dialog[open]').getByRole('button',{name:'턴 넘기기',exact:true}).click();
  await loc('#new-run-result').waitFor();
 }
 await lose();await btn('같은 시드로 재도전').click();await editing();
 assert.equal((await get()).config.seed,'0007');assert.deepEqual(deck(await get()),repeat);
 await lose();await page.evaluate(()=>Date.now=()=>1800000000030);await loc('#new-run-result').click();
 await loc('#start-battle').waitFor();assert.equal((await get()).config.seed,'1800000000030');
 results.push('actual defeat, retry, new run');assert.deepEqual(errors,[]);
 // Assigned combat separate from the app flow. Verify the rendered status and actual dialog.
 await page.goto(url);await lobby();await page.evaluate(mountCombatQA);
 const crystals=await page.evaluate(async()=>{
  const {bossStatusView,updateBossStatus,compactBossIcons}=await import('/src/ui/bossGuide.js');
  const enemy=q.getEncounter('stage.06',4,q.c.getState().version);
  const host=bossStatusView(enemy);
  host.style.width='300px';document.body.append(host);
  const cells=[];
  for(let left=5;left>0;left--){
   enemy.bossMechanic.crystalsRemaining=left;
   updateBossStatus(host,enemy);host.firstChild.style.width='300px';
   compactBossIcons(host,['frost_core']);
   cells.push([...host.querySelectorAll('.core-strip>span')].map(n=>n.classList.contains('broken')?'_':'x').join(''));
  }
  host.remove();
  const {assignedFinale,enterFinale}=await import('/tests/helpers/finale-state.js');
  q.c=assignedFinale().c;enterFinale(q.c);q.show();
  return cells;
 });
 assert.deepEqual(crystals,['xxxxx','_xxxx','_xxx_','__xx_','__x__']);
 const before=await page.evaluate(()=>q.c.getState());assert.equal(before.progress.battleNumber,48);
 await btn('목표 문법').click();await expect(loc('.lesson-directive')).toBeVisible();
 assert.deepEqual(await loc('dialog[open]').evaluate(node=>{
  const t=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),bad=[];
  while(t.nextNode())if(/^0+$/.test(t.currentNode.textContent.trim()))bad.push(t.currentNode.textContent);
  return bad;
 }),[]);
 await close();assert.deepEqual(await page.evaluate(()=>q.c.getState()),before);
 results.push('assigned compact frost cells and Surface target without stray numeric text');
 assert.deepEqual(errors,[]);
 console.log('PASS',results);
}catch(error){console.error(results,errors);await shot('failure');throw error;}
finally{await browser.close();}
