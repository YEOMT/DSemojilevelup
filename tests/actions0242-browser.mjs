import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {boot,scene,base,settle} from './helpers/battle024.js';
import {action,reward} from './helpers/reward0241.js';
// Stored slot and consent callbacks are isolated doubles. No remote writes.
const b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(4800);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await boot(p);await scene(p,{stage:4,round:4,board:3,slots:4});
 const btn=name=>p.getByRole('button',{name,exact:true});
 await p.evaluate(async()=>{
  const {openSaves}=await import('/src/ui/overlays.js');
  const state=q.c.getState();q.writes=0;
  openSaves({profile:q.c.getProfile(),state,store:{available:true,listSlots:async()=>[{slot:1,run:state,savedAt:1000}],saveRun:async()=>{q.writes++;throw Error('QuotaExceededError');}}});
 });
 await btn('슬롯 1 저장').tap();
 await p.keyboard.press('Escape');
 await expect(btn('슬롯 1 저장')).toBeEnabled();
 assert.equal(await p.evaluate(()=>q.writes),0);
 await btn('슬롯 1 저장').tap();await btn('덮어쓰기').tap();
 await expect(p.locator('dialog[open]')).toContainText('QuotaExceededError');await expect(btn('슬롯 1 불러오기')).toBeEnabled();
 assert.equal(await p.evaluate(()=>q.writes),1);
 await p.keyboard.press('Escape');
 await reward(p,3);await expect(p.locator(action)).toBeDisabled();await expect(p.locator(action)).toHaveText('최고 레벨');
 await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});
 await reward(p,0,{services:true});await btn('연마할 카드 고르기').tap();await p.keyboard.press('Escape');await btn('제거할 카드 고르기').tap();await p.keyboard.press('Escape');
 await p.locator('#skip-reward').tap();assert.equal(await p.evaluate(()=>q.submitted.choiceId),'SKIP');
 await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});
 console.log('PASS save cancel/failed write, maxed rune, service cancel and skip');
 await p.evaluate(async()=>{
  const {renderLobby}=await import('/src/ui/lobby.js');
  const profile={playerId:'profile',displayName:'여행자'};q.writes=[];
  const draw=(chosen)=>renderLobby(q.root,{profiles:[profile],activeProfile:chosen,storageAvailable:true,onCreateProfile:()=>draw(),onProfile:id=>draw(id?profile:null),
   hall:{configured:true,getParticipation:async()=>true,setParticipation:async(id,v)=>q.writes.push([id,v])},onStart:data=>q.typed=data,onSettings:()=>{},hasSaves:async()=>false});
  draw(profile);
 });
 await expect(p.getByRole('combobox',{name:'로컬 프로필 선택'})).toHaveValue('profile');
 await expect(p.locator('#player-name')).toHaveCount(0);
 await p.locator('#share-best').uncheck();await p.locator('#share-best').check();
 assert.deepEqual(await p.evaluate(()=>q.writes),[['profile',false],['profile',true]]);
 await btn('새 프로필').tap();await p.locator('#player-name').fill('새 이름');
 await p.locator('summary').filter({hasText:'원정 시드'}).tap();await p.locator('#run-seed').fill('abc');
 await p.locator('#start-run').tap();
 const typed=await p.evaluate(()=>q.typed);assert.equal(typed.seed,'abc');assert.equal(typed.displayName,'새 이름');
 await expect(p.locator('#load-run')).toBeDisabled();
 console.log('PASS profile/consent/empty slots');
 assert.deepEqual(errors,[]);
 for(const ratio of [1,1.25,1.5]){
  const q=await b.newPage({viewport:{width:Math.round(1920/ratio),height:Math.round(1080/ratio)},deviceScaleFactor:ratio});
  await q.goto(base);await q.locator('#start-run').waitFor();await settle(q);
  const fit=await q.evaluate(()=>['.lobby-topbar','.lobby-footer'].every(s=>{let r=document.querySelector(s).getBoundingClientRect();return r.left===0&&r.right===innerWidth&&r.bottom<=innerHeight+1}));
  assert.ok(fit,ratio+' bars');
  await boot(q);await scene(q,{stage:2,round:3,board:3,slots:4});
  await q.locator('#attack-submit').click({trial:true});console.log('PASS CSS width & DPR',ratio);
  await q.close();
 }
}finally{await b.close()}
