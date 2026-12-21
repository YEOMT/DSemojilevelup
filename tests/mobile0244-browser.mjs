/** Touch the real controls on the 84 supplied viewport and encounter pairs. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {boot,settle} from './helpers/battle024.js';
const cases=[[3,390,844],
 [3,568,320],
 [3,640,320],
 [3,667,320],
 [3,667,340],
 [3,667,360],
 [3,667,375],
 [3,740,360],
 [3,844,310],
 [3,844,390],
 [4,390,844],
 [4,568,320],
 [4,568,340],
 [4,600,320],
 [4,620,320],
 [4,640,320],
 [4,640,340],
 [4,640,360],
 [4,650,320],
 [4,659,320],
 [4,660,320],
 [4,667,320],
 [4,667,340],
 [4,667,360],
 [4,667,375],
 [4,740,290],
 [4,740,360],
 [4,768,320],
 [4,844,300],
 [4,844,310],
 [4,844,320],
 [4,844,390],
 [6,390,844],
 [6,568,320],
 [6,640,320],
 [6,667,320],
 [6,667,340],
 [6,667,360],
 [6,667,375],
 [6,740,360],
 [6,844,310],
 [6,844,390],
 [8,390,844],
 [8,568,320],
 [8,640,320],
 [8,667,320],
 [8,667,340],
 [8,667,360],
 [8,667,375],
 [8,740,360],
 [8,844,310],
 [8,844,390],
 [10,390,844],
 [10,568,320],
 [10,568,340],
 [10,600,320],
 [10,620,320],
 [10,640,320],
 [10,640,340],
 [10,640,360],
 [10,650,320],
 [10,659,320],
 [10,660,320],
 [10,667,320],
 [10,667,340],
 [10,667,360],
 [10,667,375],
 [10,740,290],
 [10,740,360],
 [10,768,320],
 [10,844,300],
 [10,844,310],
 [10,844,320],
 [10,844,390],
 [11,390,844],
 [11,568,320],
 [11,640,320],
 [11,667,320],
 [11,667,340],
 [11,667,360],
 [11,667,375],
 [11,740,360],
 [11,844,310],
 [11,844,390]];
const baseline=process.argv.includes('--before');
const out='.local-validation/v0244/'+(baseline?'before':'after');
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true});
const errors=[],report=[];
page.on('pageerror',e=>errors.push(e.message));
async function prepare(stage){
 await page.evaluate(async stage=>{
  const {registryForVersion}=await import('/src/data/language/index.js');
  const {assertRunInvariants}=await import('/src/game/invariants.js');
  q.reset();
  if(stage===11){
   const f=await import('/tests/helpers/finale-state.js');
   const {c}=f.assignedFinale({seed:'finale.linked'});
   f.enterFinale(c);
   const fire=()=>f.finish(c,f.checked(c,{type:'SUBMIT'}).resolution);
   for(let i=0;i<2;i++){f.placeTaskWitness(c);fire();}
   for(let phase=0;phase<2;phase++){
    if(c.getState().status==='BATTLE'){f.placeExistingText(c,f.FINALE_POWER_SENTENCE);fire();}
    f.checked(c,{type:'NEXT_BATTLE'});
   }
   q.c=c;
  }
  const c=q.c,s=c.getState(),battleNumber=({3:12,4:17,6:27,8:37,10:47,11:50})[stage];
  if(stage!==11){s.progress={stageId:stage===11?'stage.final':'stage.'+String(stage).padStart(2,'0'),roundIndex:stage===11?2:4,battleNumber,contentBoundary:null};
  s.combat=null;c._beginBattle(s);c._state=s;}
  q.f.assignSentence(c,'I am going');
  const sentence=c.getState().combat.sentenceSlots;
  const hand=s.activeCardIds.filter(id=>!sentence.some(x=>x.cardInstanceId===id)).slice(0,6);
  q.f.assignPiles(c,{hand,sentence});
  assertRunInvariants(c.getState(),registryForVersion(c.getState()));
  q.show();
 },stage);
 await page.waitForFunction(()=>document.querySelector('.monster-image[data-ready=true]')&&q.art()?.height>1);
 await settle(page);
}
function measure(){
 const state=q.c.getState(),enemy=state.combat.enemyState.id;
 const buttons=['.target-grammar','.boss-guide-button','#attack-submit'].map(selector=>{
  const el=document.querySelector(selector);
  if(!el)return null;
  const {left:x,top:y,width:w,height:h}=el.getBoundingClientRect();
  let missed=0,hits=0,edge=0;
  const top=new Set();
  for(const dx of [w/2,2,w-2])for(let i=0;i<Math.floor(h);i++){
   // Keep side samples within the drawn radius, including both near-corner points.
   const rad=Math.min(h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||0);
   const v=Math.max(0,rad-Math.min(i+.5,h-i-.5));
   if(dx!==w/2&&2<rad-Math.sqrt(rad*rad-v*v)+.5)continue;
   const node=document.elementFromPoint(x+dx,y+i+.5);
   if(el.contains(node)){if(dx===w/2)hits++;}
   else {if(dx===w/2)missed++;else edge++;
    top.add(node?.className||node?.tagName||'outside');}
  }
  return {selector,x,y,w,h,hits,missed,edge,top:[...top],titles:[],changed:false};
 });
 return {enemy,buttons,bottom:document.querySelector('.enemy-area').getBoundingClientRect().bottom};
}
function snapshot(){
 return JSON.stringify([q.c.getState(),[...document.querySelectorAll('.hand-cards .selected')].map(e=>e.dataset.cardId)]);
}
try{
 await boot(page);
 for(const [stage,width,height] of cases){
  await page.setViewportSize({width,height});
  await prepare(stage);
  const row={stage,width,height,...await page.evaluate(measure)};
  report.push(row);
  const [grammar,boss,attack]=row.buttons;
  assert.ok(grammar&&attack&&Boolean(boss)===(stage!==11),JSON.stringify(row));
  if([568,640,844].includes(width)&&[320,300].includes(height)&&[4,10].includes(stage))
   await page.screenshot({path:out+'/'+stage+'-'+width+'x'+height+'.png'});
  if(baseline)continue;
  for(const b of [grammar,boss].filter(Boolean)){
   const original=await page.evaluate(snapshot);
   for(const dy of [2,b.h/2,b.h-1,b.h-2]){
    await page.touchscreen.tap(b.x+b.w/2,b.y+dy);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    const title=await page.evaluate(()=>{
     const all=document.querySelectorAll('dialog[open]');
     return all.length===1&&all[0].innerText.length>20?all[0].querySelector('.dialog-header')?.innerText.split('\n')[0]:'';
    });
    b.titles.push(title);
    if(!title||!(b===grammar?title.includes('목표 문법'):title.includes('공략')))errors.push([stage,width,height,b.selector,dy,title]);
    if(await page.locator('dialog[open]').count())await page.locator('dialog[open] .dialog-header button').tap({timeout:2500});
    if(await page.evaluate(snapshot)!==original){b.changed=true;errors.push(['changed',stage,width,height,dy]);await prepare(stage);}
   }
  }
 }
}finally{
 await browser.close();
 const blocked=report.filter(r=>r.buttons.some(b=>b&&(b.missed||b.edge)));
 await writeFile(out+'/mobile.json',JSON.stringify({report,errors}));
 console.log('views',report.length,'blocked',blocked.length,'errors',errors.length,errors.slice(0,3),JSON.stringify(blocked[0]));
 if(blocked.length||errors.length||report.length!==84)process.exitCode=1;
}
