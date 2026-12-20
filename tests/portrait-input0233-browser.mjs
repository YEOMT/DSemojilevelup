/** Assigned progression and physical cards. All gestures dispatch through renderCombat. */
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(6000);
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.goto(process.env.SB_BASE_URL||'http://127.0.0.1:5173/');
 await p.locator('#start-run').waitFor();
 await p.evaluate(mountCombatQA);
 const tap=s=>p.locator(s).first().tap(),state=()=>p.evaluate(()=>q.c.getState());
 const ids=async()=>(await state()).combat.sentenceSlots.map(s=>s.cardInstanceId);
 await p.evaluate(async()=>{
  const {announceComma}=await import('/src/ui/commaTool.js');
  const {openDictionary}=await import('/src/ui/overlays.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  q.show=function(){
   this.view=renderCombat(this.root,this.c.getState(),{previous:this.view,command:c=>this.command(c),openOverlay:id=>{if(id==='dictionary')openDictionary(this.c.getState());}});
  };
  q.reset();
  const s=q.c.getState();
  s.status='BETWEEN_BATTLES';s.progress={stageId:'stage.04',battleNumber:14,roundIndex:1};
  q.c._state=s;
  const result=q.c.dispatch({type:'NEXT_BATTLE'});
  if(!result.commaUnlockedNow)throw Error('No unlock '+JSON.stringify(result));
  q.show();announceComma(q.root);
 });
 const notice=p.locator('.comma-introduction');
 await expect(notice).toHaveCount(1);
 await p.waitForTimeout(800);
 await p.screenshot({path:'.local-validation/v0233/notice.jpg'});
 await notice.locator('button').tap();
 await p.evaluate(()=>q.show());await expect(notice).toHaveCount(0);
 assert.equal((await state()).commaIntroductionSeen,true);
 await tap('.hand-dictionary');await expect(p.locator('dialog[open] .dictionary-entry').first()).toBeVisible();
 await tap('dialog[open] .dialog-header button');
 const before=await state();
 await tap('#discard-selected');await expect(p.locator('#discard-selected')).toHaveText('버리기 취소');
 await tap('#discard-selected');assert.deepEqual(await state(),before);
 await p.evaluate(()=>{
  q.f.assignSentence(q.c,'I have read books and you have read books.');
  const s=q.c.getState();
  s.combat.handIds=s.combat.drawIds.splice(0,8);q.c._state=s;
  q.show();
 });
 await tap('.comma-tool');await tap('.comma-controls button');await p.locator('.comma-gap-list button').nth(2).tap();
 await expect(p.locator('.comma-marker')).toHaveCount(1);
 const source='.hand-cards>.word-card:not([hidden])',card='.combat-sentence .word-card';
 const center=async l=>{const b=await l.boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
 async function drag(point,marker){
  const from=p.locator(source).first(),id=await from.getAttribute('data-card-id');
  await p.mouse.move(...await center(from.locator('.card-body')));
  await p.mouse.down();await p.mouse.move(...point,{steps:7});
  if(marker)await expect(p.locator(marker)).toHaveCount(1);
  await p.mouse.up();return id;
 }
 const board=await p.locator('.combat-sentence').boundingBox(),row=await p.locator(card).first().boundingBox();
 // 0.24: the right gutter belongs to its row. Only the final row appends.
 const old=await ids(),lastRow=await p.locator(card).last().boundingBox();
 assert.ok(lastRow.y>row.y);
 const added=await drag([board.x+board.width-1,lastRow.y+20],card+':last-child.drop-after');
 assert.deepEqual(await ids(),[...old,added]);
 const a=await p.locator(card).first().boundingBox(),b=await p.locator(card).nth(1).boundingBox();
 const atGap=await drag([(a.x+a.width+b.x)/2,a.y+20],'.drop-before');
 assert.deepEqual(await ids(),[old[0],atGap,...old.slice(1),added]);
 const swap=await drag(await center(p.locator(card).first()),'.drop-replace');
 assert.deepEqual(await ids(),[swap,atGap,...old.slice(1),added]);
 const stable=await state();
 await drag(await center(p.locator('#attack-submit')));await p.waitForTimeout(130);
 assert.deepEqual(await state(),stable);
 await tap('.comma-tool');await p.getByRole('button',{name:'회수',exact:true}).tap();
 await expect(p.locator('.comma-marker')).toHaveCount(0);
 const prior=await ids(),last=await p.locator(source).first().getAttribute('data-card-id');
 await tap(source+' .card-body');assert.deepEqual(await ids(),[...prior,last]);
 // Force an unavailable clone only in this isolated adapter and inspect its projectile.
 const fallback=await p.evaluate(()=>{
  q.reset();q.f.assignSentence(q.c,'I run.');q.show();
  const result=q.f.checked(q.c,{type:'SUBMIT'}),snapshot=JSON.stringify(q.c.getState());
  const adapter=q.p.createDOMPresentation(q.view.element);
  const card=document.querySelector('.combat-sentence .word-card');
  card.cloneNode=()=>{throw Error('unavailable test clone');};
  adapter.begin(result.resolution,{speed:1,intensity:1});delete card.cloneNode;
  adapter.charge({duration:600,intensity:1});adapter.lunge({duration:400});
  const orb=document.querySelector('.attack-projectile');
  const visible=!!orb&&orb.getBoundingClientRect().width>0&&orb.getAnimations().length===1;
  adapter.cancel();adapter.cancel();
  return [visible,document.querySelectorAll('.attack-projectile,.attack-overlay,.score-overlay').length,JSON.stringify(q.c.getState())===snapshot];
 });
 assert.deepEqual(fallback,[true,0,true]);
 assert.deepEqual(errors,[]);
 console.log('PASS 15 unlock, dictionary, zero cancel, comma, append/insert/swap, no attack, remove and tap');
}finally{await browser.close();}
