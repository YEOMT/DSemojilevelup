import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {boot,settle} from './helpers/battle024.js';

const dir=process.env.SB_RUNE_OUT||'.local-validation/v0241';
await mkdir(dir,{recursive:true});
const b=await chromium.launch();
const errors=[];
async function player(touch,record=false){
 const viewport=touch?{width:390,height:844}:{width:1440,height:900};
 const p=await b.newPage({viewport,hasTouch:touch,isMobile:touch,recordVideo:record?{dir,size:viewport}:undefined});
 p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));await boot(p);return p;
}
async function assign(p,text,slots=4,legacy=false){
 await p.evaluate(async({text,slots,legacy})=>{
  const {skyBattle,reload}=await import('/tests/helpers/sky0241.js');q.reload=reload;
  q.c=skyBattle(4,legacy);const s=q.c.getState();
  const ids=['svo','short','perfectSentence','svoo'].slice(0,slots);
  s.runes.instances=Object.fromEntries(ids.map((key,i)=>['qa.'+key,{runeId:'rune.'+key,instanceId:'qa.'+key,level:i===3?3:1}]));
  s.runes.orderedInstanceIds=Object.keys(s.runes.instances);
  q.c._state=s;q.f.assignSentence(q.c,text);q.show();
 },{text,slots,legacy});await settle(p);
}
const shot=(p,name)=>p.screenshot({path:dir+'/'+name+'.jpg',quality:90});
async function attack(p,expected,signal){
 await p.locator('#attack-submit').click();
 if(signal){
  await p.waitForFunction(label=>q.presenting&&document.querySelector('.score-label')?.textContent.includes(label),signal);
  await shot(p,'impact'+expected);
 }
 await p.waitForFunction(n=>!q.presenting&&q.c.getState().stats.history.length===n,expected);
 await settle(p);return p.evaluate(()=>({after:q.resolution.bossStateAfter.active,power:q.resolution.finalPower,
  runes:q.resolution.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.sourceId),hp:q.resolution.enemyHpAfter}));
}
try{
 const p=await player(true,true);
 const tap=async s=>{await p.locator(s).first().tap();await p.waitForTimeout(280);};
 const art=async index=>{const r=await p.locator('.rune-slot .rune-art').nth(index).boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await p.waitForTimeout(250);};
 const order=()=>p.evaluate(()=>q.c.getState().runes.orderedInstanceIds);
 const state=()=>p.evaluate(()=>q.c.getState());
 await assign(p,'I like that book');const initial=await state();
 await p.waitForTimeout(500);await art(1);
 assert.deepEqual(await state(),initial);
 await expect(p.locator('.reader-order')).toHaveText('발동 순서 2/4');
 await shot(p,'reader');await tap('.rune-forward');await expect(p.locator('.rune-forward')).toBeDisabled();
 await expect(p.locator('.reader-order')).toHaveText('발동 순서 1/4');
 assert.equal((await order())[0],'qa.short');
 await tap('.rune-reader footer .quiet');await tap('.rune-title-action');
 await expect(p.locator('.equipped-row')).toHaveCount(4);await shot(p,'list');
 await tap('[data-instance="qa.svoo"]');await expect(p.locator('.reader-next')).toHaveText('최고 레벨');
 await expect(p.locator('.rune-backward')).toBeDisabled();
 await tap('.rune-back');await expect(p.locator('[data-instance="qa.svoo"]')).toBeFocused();
 await tap('.rune-reader footer .quiet');
 assert.deepEqual((await state()).combat.sentenceSlots,initial.combat.sentenceSlots);
 await p.evaluate(()=>{q.c=q.reload(q.c);q.show();});assert.equal((await order())[0],'qa.short');
 const result=await attack(p,1);console.log('order',result);
 assert.equal(result.after,true);assert.equal(result.runes.length,3);
 assert.deepEqual(result.runes.map(x=>x.split('.').at(-1)),['short','svo','perfectSentence']);
 await p.waitForTimeout(350);
 const video=p.video();await p.close();await video.saveAs(dir+'/runes.webm');await video.delete();

 // Keep the discard selection and the pager even when changing the rune order.
 const phone=await player(true);
 await assign(phone,'I run',4);
 await phone.evaluate(async()=>{
  const {renderCombat}=await import('/src/ui/combat.js');
  const s=q.c.getState();
  s.combat.handIds=s.combat.drawIds.splice(0,10);
  q.c._state=s;q.c=q.reload(q.c);
  const selected=new Set();
  q.show=function(){
   this.view=renderCombat(this.root,this.c.getState(),{selected,previous:this.view,command:c=>this.command(c),openOverlay:()=>{}});
  };q.show();
 });
 await phone.getByLabel('다음 손패 페이지').tap();
 await phone.locator('#discard-selected').tap();
 const card=phone.locator('.hand-cards>.word-card:visible').first();
 const id=await card.getAttribute('data-card-id');
 await card.locator('.card-body').tap();
 const checked=phone.locator('.hand-cards [data-card-id="'+id+'"] .card-select');
 await expect(checked).toHaveAttribute('aria-pressed','true');
 const selection=()=>phone.evaluate(()=>[q.c.getState(),document.querySelector('.hand-cards').dataset.page]);
 const before=await selection();
 await phone.locator('.rune-info').first().tap();await phone.keyboard.press('Escape');
 await expect(checked).toHaveAttribute('aria-pressed','true');assert.deepEqual(await selection(),before);
 await phone.locator('.rune-info').first().tap();await phone.locator('.rune-backward').tap();
 await phone.locator('.rune-reader footer .quiet').tap();
 await expect(checked).toHaveAttribute('aria-pressed','true');assert.equal((await selection())[1],before[1]);
 assert.equal((await selection())[0].runes.orderedInstanceIds[1],'qa.svo');
 await phone.locator('.rune-title-action').tap();
 await phone.setViewportSize({width:844,height:390});await settle(phone);
 await phone.locator('.equipped-row').last().tap();
 await expect(phone.locator('.rune-backward')).toBeDisabled();
 await phone.setViewportSize({width:390,height:844});await settle(phone);
 await expect(phone.locator('.reader-effect')).toBeInViewport();await phone.keyboard.press('Escape');
 await phone.close();
 const pc=await player(false);
 // Keep the original 76/256/153 with the historical policy. Like now
 // contributes 15 instead of 10 in beta. Test the exact new timeline too.
 for(const legacy of [true,false]){
 await assign(pc,'I like that book',0,legacy);
 for(const [i,text,active,power]of legacy?[[1,null,true,76],[2,'I like the book he wrote',false,256],[3,'I like that book',false,153]]:[[1,null,true,81],[2,'I like the book he wrote',false,270],[3,'I like that book',false,162]]){
  if(text)await pc.evaluate(t=>{q.f.assignSentence(q.c,t);q.show();},text);
  const response=await attack(pc,i,i===1?'피해를 절반':i===2?'보호막이 깨졌어요':null);assert.equal(response.power,power);assert.equal(response.after,active);
  await pc.evaluate(async()=>{const {openRecentAttack}=await import('/src/ui/overlays.js');openRecentAttack(q.c.getState(),q.c.getProfile());});
  if(i<=2){
   await pc.locator('dialog[open] details.dictionary-entry > summary').first().click();
   const line=pc.getByText(i===1?'연결 보호막이 피해를 절반으로 줄였어요.':'두 절이 이어져 보호막이 깨졌어요!',{exact:true}).first();
   if(!await line.count())console.log('history',(await pc.locator('dialog[open]').innerText()).slice(-260));
   await expect(line).toBeVisible();await line.scrollIntoViewIfNeeded();await settle(pc);await shot(pc,'sky'+i);
  }
  await pc.keyboard.press('Escape');
 }
 await assign(pc,'I like that book',0,legacy);
 await pc.evaluate(()=>{q.effectsOff=true;document.body.classList.add('effects-off')});
 for(const [i,label] of [[1,'연결 보호막이 피해를 절반으로 줄였어요.'],[2,'두 절이 이어져 보호막이 깨졌어요!']]){
  if(i===2)await pc.evaluate(()=>{q.f.assignSentence(q.c,'I like the book he wrote');q.show();});
  const response=await attack(pc,i);
  assert.equal(response.power,legacy?(i===1?76:256):(i===1?81:270));
  const labels=await pc.evaluate(()=>q.events.map(e=>e.label));
  const displayed=i===1?(legacy?'🛡 153 → 76 · '+label+' · −77':'🛡 162 → 81 · '+label+' · −81'):label;
  assert.equal(labels.filter(text=>text===displayed).length,1,JSON.stringify(labels));
 }
 await pc.evaluate(()=>{q.effectsOff=false;document.body.classList.remove('effects-off')});
 }
 await pc.locator('.rune-title-action').click();await expect(pc.locator('dialog[open]')).toContainText('아직 장착한 룬이 없습니다.');await pc.keyboard.press('Escape');
 await assign(pc,'I run',1);await pc.locator('.rune-info').first().click();
 await expect(pc.locator('.rune-forward')).toBeDisabled();await expect(pc.locator('.rune-backward')).toBeDisabled();
 await pc.mouse.click(10,10);await expect(pc.locator('dialog[open]')).toHaveCount(0);
 await assign(pc,'I run',3);
 await pc.evaluate(async()=>{
  const {openEquippedRunes}=await import('/src/ui/runes.js');
  openEquippedRunes(q.c.getState(),{id:'qa.short',readonly:true,command:c=>q.command(c)});
 });
 await expect(pc.locator('.rune-forward')).toBeDisabled();await expect(pc.locator('.rune-backward')).toBeDisabled();
 await pc.keyboard.press('Escape');
 const toggle=pc.locator('button.rune-toggle-number').first();
 await toggle.click();await pc.locator('.rune-drag-handle').first().press('ArrowDown');
 await expect(pc.locator('[data-rune-instance-id]').first()).toHaveAttribute('data-rune-instance-id','qa.short');
 await toggle.click();
 const handle=await pc.locator('.rune-drag-handle').first().boundingBox(),third=await pc.locator('[data-rune-index="2"]').boundingBox();
 await pc.mouse.move(handle.x+5,handle.y+5);await pc.mouse.down();
 await pc.mouse.move(third.x+10,third.y+third.height*.8,{steps:15});await pc.mouse.up();
 await expect(pc.locator('[data-rune-instance-id]').last()).toHaveAttribute('data-rune-instance-id','qa.short');
 await expect(pc.locator('dialog[open]')).toHaveCount(0);
 await pc.evaluate(()=>q.show(true));await expect(pc.locator('.rune-info').first()).toBeDisabled();
 await pc.close();assert.deepEqual(errors,[]);console.log('PASS: controller, order, playback, history, drag, keyboard, lock');
}finally{await b.close();}
