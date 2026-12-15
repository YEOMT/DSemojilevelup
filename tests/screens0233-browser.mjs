import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const name=process.argv[2]||'after',out='.local-validation/v0233/'+name;
const browser=await ({firefox,webkit,chromium}[process.env.BROWSER||'chromium']).launch();
const rows=[],failures=[];
await fs.mkdir(out,{recursive:true});
const all=[[320,568],[375,667],[390,844],[412,915],[640,360],[667,375],[844,390],[768,1024],[820,1180],[1024,768],[1180,820],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440]];
try{
 for(const [width,height] of all.filter(([w])=>!process.argv[3]||process.argv.slice(3).includes(String(w)))){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<1200,isMobile:width<900&&process.env.BROWSER!=='firefox'});
  // Some desktop Playwright engines expose coarse touch events but report zero contacts.
  // Simulate the phone capability explicitly for these tests, without changing game detection.
  if(width<900&&['firefox','webkit'].includes(process.env.BROWSER)){
   await p.addInitScript(()=>{
    if(!navigator.maxTouchPoints)
     Object.defineProperty(Navigator.prototype,'maxTouchPoints',{configurable:true,get:()=>5});
   });
  }
  p.setDefaultTimeout(8500);p.on('pageerror',e=>failures.push(width+' '+e.message));
  try{
   await p.goto(base+'?debug=1#lobby');await p.locator('#start-run').waitFor();
   if(width<900){
    const capabilities=await p.evaluate(()=>[navigator.maxTouchPoints,matchMedia('(any-pointer: coarse)').matches,document.documentElement.dataset.handheld]);
    assert.equal(capabilities[2],'true','phone input not detected '+capabilities);
   }
   await p.evaluate(mountCombatQA);
   for(const boss of [false,true]){
    await p.evaluate(boss=>{
     q.reset();let s=q.c.getState();
     if(boss){
      s.progress={stageId:'stage.03',roundIndex:4,battleNumber:12,contentBoundary:null};
      s.combat=null;s.milestoneIds=['STAGE1_CLEAR','STAGE2_CLEAR'];
      s.eligibility.runOwnUnlocks=['pack.svoo','rune.svoo','pack.time.past','pack.time.progressive','pack.time.perfect','pack.time.futureWill'];
      q.c._beginBattle(s);q.c._state=s;
     }
     q.f.assignSentence(q.c,'I have read books and you have read books.');
     s=q.c.getState();
     const hand=['operation.nounSearch','she','be','and','a','book','read','make'].map((word,i)=>{
      const id='ui.card.'+i;s.activeCardIds.push(id);s.cardInstances[id]={instanceId:id,cardDefId:'card.'+word,polishLevel:0,specialEffectId:null};return id;
     });
     s.combat.commaUnlocked=!boss;s.combat.handIds=hand;q.c._state=s;q.show();
    },boss);
    await p.evaluate(()=>document.fonts.ready);
    await p.locator('.monster-art-motion img:visible').first().waitFor();
    await p.waitForTimeout(550);
    const m=await p.evaluate(()=>{
     const q=s=>document.querySelector(s),r=s=>{const n=q(s);if(!n)return null;const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height].map(Math.round);};
     const clips=s=>{const n=q(s);return n?[n.scrollHeight-n.clientHeight,n.scrollWidth-n.clientWidth]:null};
     return {portrait:document.documentElement.dataset.portrait,header:r('.game-header'),stage:r('.enemy-area'),mech:clips('.enemy-mechanics'),hp:clips('.enemy-info'),core:r('.golem-phase.active'),board:r('.sentence-area'),middle:r('.combat-middle'),actions:['.prepare-button','#attack-submit','#discard-selected'].map(r),hand:r('.hand-section'),cards:r('.hand-cards'),op:r('.hand-cards .operation-use'),page:q('.hand-cards').dataset.pageSize,comma:r('.comma-tool'),dict:r('.hand-section .hand-dictionary'),gap:innerHeight-Math.max(...[...document.querySelectorAll('.hand-cards>.word-card:not([hidden])')].map(n=>n.getBoundingClientRect().bottom)),word:r('.combat-sentence .word-card'),status:clips('.status-panel'),use:clips('.operation-use')};
    });
    rows.push({width,height,boss,...m});
    await p.screenshot({path:out+'/'+width+(boss?'-boss':'')+'.jpg',quality:82});
    console.log(width,boss,m.stage[3],m.middle[3],m.hand[3],m.page,m.actions[1],m.mech,m.hp);
    if(name!=='before'){
     assert.ok(m.actions.every(([x,y,w,h])=>x>=0&&y>=0&&x+w<=width+1&&y+h<=height+1&&h>0));
     assert.ok(m.word[2]>30&&m.word[3]>40,'word bounds');
     assert.deepEqual(m.use,[0,0],'operation text');
     if(width>height&&width<900)assert.ok(m.gap>=7.9,'landscape gap '+m.gap);
     if(m.portrait==='true'){
      assert.ok(m.actions.every(([,y,,h])=>h>=44&&y>=m.board[1]+m.board[3]-1&&y+h<=m.hand[1]+1));
      assert.ok(m.cards[1]+m.cards[3]<=height+1);
      assert.ok(m.dict[2]>0&&m.page>=5);
      if(!boss)assert.ok(m.comma[2]>=48&&m.comma[3]>=58&&m.comma[0]>=m.cards[0]+m.cards[2]-1);
      if(boss)assert.ok(m.mech[0]<=1&&m.hp[0]<=1,'golem clipped');
     }
    }
    const tap=async s=>width<1200?p.locator(s).tap():p.locator(s).click();
    await tap('#discard-selected');
    if(name==='before')await tap('.portrait-discard-cancel');
    else await tap('#discard-selected');
    assert.equal(await p.locator('.hand-cards.discard-selecting').count(),0);
    if(m.page<8){
     await tap('.card-pager button:last-child');assert.equal(await p.locator('.hand-cards').getAttribute('data-page'),'1');
     await tap('.card-pager button:first-child');
    }
   }
  }catch(e){failures.push(width+' '+e.message.slice(0,260));}finally{await p.close();}
  await fs.writeFile(out+'/screens.json',JSON.stringify({rows,failures},null,2));
 }
 console.log(failures);if(name!=='before')assert.deepEqual(failures,[]);
}finally{await browser.close()}
