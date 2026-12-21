import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {boot,scene,settle} from './helpers/battle024.js';

const sizes=[[390,844],[320,568],[360,800],[430,932],[667,375],[844,390],[768,1024],[820,1180],[1023,768],[1024,768],[1025,768],[1180,820],[1366,768],[375,667],[360,640],[320,480],[568,320],[740,360],[412,915]];
const baseline=process.argv.includes('--before'),out='.local-validation/v0244/'+(baseline?'before':'after');
await mkdir(out,{recursive:true});
const b=await chromium.launch(),p=await b.newPage({hasTouch:true,isMobile:true});
const rows=[],errors=[];
p.on('pageerror',e=>errors.push(e.message));
const words=['game','book','have','dream','operation.nounSearch','be','i','the','you','run','and','information'];
function measure(){
 const root=document.querySelector('.hand-cards'),cards=[...root.querySelectorAll(':scope>.word-card:not([hidden])')];
 const rect=s=>root.querySelector(s).getBoundingClientRect();
 const targets=cards.map(card=>{
  const left=card.querySelector('.card-footer-detail,.operation-use').getBoundingClientRect();
  const right=card.querySelector('.card-select').getBoundingClientRect();
  return [left.width,left.height,right.width,right.height,right.left-left.right];
 });
 return {width:innerWidth,height:innerHeight,count:cards.length,card:[rect('.word-card').width,rect('.word-card').height],
  min:targets[0].map((_,i)=>Math.min(...targets.map(t=>t[i]))),
  overflow:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]};
}
const resize=async(width,height)=>{await p.setViewportSize({width,height});await settle(p);};
const visible=()=>p.locator('.hand-cards>.word-card:not([hidden])').evaluateAll(cards=>cards.map(card=>{
 const word=card.querySelector('.card-word');
 if(word){
  const range=document.createRange();range.selectNodeContents(word);
  const ink=range.getBoundingClientRect(),box=card.getBoundingClientRect();
  if(parseFloat(getComputedStyle(word).fontSize)<12||word.dataset.wordFitReadable!=='true'||ink.left<box.left||ink.right>box.right)
   throw new Error('Unreadable '+word.textContent+' at '+innerWidth+'×'+innerHeight);
 }
 return card.dataset.cardId;
}));
try{
 await boot(p);
 await scene(p,{stage:4,round:4,count:12,board:3,words});
 await p.evaluate(()=>{q.c._state.cardInstances['hand.1'].temporary=true;q.c._state.cardInstances['hand.2'].polishLevel=2;q.show();});
 for(const [w,h] of sizes){
  await resize(w,h);
  const row=await p.evaluate(measure);rows.push(row);
  if(!baseline&&w<h)assert.equal(row.count,w<=360?5:6,JSON.stringify(row));
  if(row.min.some((v,i)=>v<(i===4?-.01:24))||row.overflow.some(v=>v>0))errors.push(row);
  if([320,390,820].includes(w))await p.locator('.hand-section').screenshot({path:out+'/hand-'+w+'-'+h+'.png'});
 }
 if(!baseline){
  const session=await p.context().newCDPSession(p);
  const swipe=async(dx,finish='touchEnd')=>{
   const title=p.locator('.card-pager > span');
   const {x,y,width,height}=await title.boundingBox();
   const send=(type,offset=0)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'||type==='touchMove'?
    [{x:x+width/2+offset,y:y+height/2}]:[]});
   await send('touchStart');await send('touchMove',dx/2);await send('touchMove',dx);
   await send(finish);await settle(p);
  };
  const nav=dir=>p.getByRole('button',{name:dir+' 손패 페이지'});
  for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180]]){
   await resize(width,height);
   await scene(p,{stage:4,round:4,count:12,board:3,words});
   const first=await visible();
   await p.locator('.hand-cards [data-card-id="hand.0"] .card-select').tap();
   await swipe(-54,'touchCancel');assert.deepEqual(await visible(),first);
   await swipe(-54);const second=await visible();
   assert.equal(second[0],'hand.'+first.length);
   await swipe(54);assert.deepEqual(await visible(),first);
   const check=p.locator('.hand-cards [data-card-id="hand.0"] .card-select');
   assert.equal(await check.getAttribute('aria-pressed'),'true');
   await check.tap();
   await nav('다음').tap();await settle(p);assert.deepEqual(await visible(),second);
   await nav('이전').tap();await settle(p);assert.deepEqual(await visible(),first);
   for(const count of [5,6,7,10,11,12])for(const at of [0,Math.floor(count/2),count-1]){
    const list=words.slice(0,count).map((w,i)=>i===at?'information':w==='information'?'go':w);
    await scene(p,{stage:4,round:4,count,board:3,words:list});
    const pages=[await visible()];
    if(count===12&&at===0){
     const long=p.locator('.hand-cards [data-card-id="hand.0"]');
     await long.locator('.card-footer-detail').tap();
     const details=p.locator('dialog[open]');
     assert.match(await details.innerText(),/information/i);
     await details.locator('.dialog-header button').tap();
     await settle(p);assert.deepEqual(await visible(),pages[0]);
    }
    if(at>=6&&width===390)assert.equal(pages[0].length,6);
    while(await nav('다음').isEnabled()){
     await nav('다음').tap();await settle(p);pages.push(await visible());
     assert.ok(pages.length<=count);
    }
    assert.deepEqual(pages.flat(),Array.from({length:count},(_,i)=>'hand.'+i));
    for(let i=pages.length-2;i>=0;i--){
     await nav('이전').tap();await settle(p);assert.deepEqual(await visible(),pages[i]);
    }
    assert.ok(await nav('이전').isDisabled());
   }
  }
 }
}finally{
 await writeFile(out+'/hand.json',JSON.stringify(rows));
 console.log('rows',rows.length,'issues',errors.length,errors.slice(0,3));
 await b.close();
 if(errors.length||rows.length!==19)process.exitCode=1;
}
