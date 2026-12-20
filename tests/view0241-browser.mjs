// Assigned scenes only. The title and controls are measured after webfont swap.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {boot,scene,measure,settle} from './helpers/battle024.js';
import {reward,action} from './helpers/reward0241.js';
const baseline=process.argv.includes('--baseline'),wk=process.argv.includes('--webkit');
const dir='.local-validation/v0241/'+(wk?'webkit':baseline?'before':'after');
await mkdir(dir,{recursive:true});
const browser=await (wk?webkit:chromium).launch(),errors=[],rows=[];
const sizes=wk?[[390,844],[844,390],[820,1180]]:[[390,844],[320,568],[360,640],[430,932],[667,375],[844,390],[820,1180],[1180,820],[1280,720],[1796,1005],[1920,1080],[2048,1280]];
function header(){
 const find=s=>document.querySelector(s),box=s=>find(s).getBoundingClientRect();
 const r=box('.stage-path'),a=box('.header-actions'),brand=box('.brand-small'),h=box('.stage-path h1');
 const font=s=>getComputedStyle(find(s)).fontSize;
 return {heading:find('.stage-path').innerText,offset:Math.round((r.left+r.right-innerWidth)/2),
  room:[r.left-brand.right,a.left-r.right],num:font('.stage-path .active'),title:font('.stage-path h1'),
  visible:h.width>0&&h.bottom<box('.game-header').bottom+1&&find('.stage-path h1').scrollWidth<=h.width+1};
}
try{
 for(const [width,height] of sizes){
  const touch=width<1280||width===2048;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:width<1280,deviceScaleFactor:width===390?3:1});
  p.setDefaultTimeout(12500);p.on('pageerror',e=>errors.push([width,e.message]));
  const snap=async suffix=>p.screenshot({path:dir+'/'+width+'-'+suffix+'.jpg',quality:88,scale:'css'});
  const press=async l=>touch?l.tap():l.click();
  const check=(value,msg)=>{if(!value)errors.push([width,msg]);};
  try{
   await boot(p);
   const row={width,height,touch,titles:[]};rows.push(row);
   for(const [stage,round] of [[11,2],[10,4],[8,4],[9,4],[4,4]]){
    await scene(p,{stage,round,board:3,slots:4});
    const h=await p.evaluate(header);row.titles.push(h);
    if(!baseline)check(h.visible&&Math.abs(h.offset)<2&&Math.min(...h.room)>=0,h);
   }
   await p.waitForTimeout(450);
   row.layout=await p.evaluate(measure);await snap('stage');
   if(!baseline){
    const icon=p.locator('.rune-slot .rune-art').nth(2),box=await icon.boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
    await p.locator('dialog[open] .reader-effect').waitFor({timeout:1800});
    await settle(p);await snap('reader');
    row.rune=await p.evaluate(()=>{
     const d=document.querySelector('dialog[open]'),r=d.getBoundingClientRect(),b=d.querySelector('.reader-effect').getBoundingClientRect(),f=d.querySelector('footer').getBoundingClientRect();
     return [d.innerText,r.left,r.top,innerWidth-r.right,innerHeight-r.bottom,f.top-b.bottom];});
    check(row.rune[0].includes('토파즈')&&row.rune[0].includes('3/4')&&Math.min(...row.rune.slice(1))>=-1,row.rune);
    await press(p.locator('.rune-reader footer .quiet'));await p.locator('dialog[open]').waitFor({state:'hidden'});
   }
   for(const level of [0,1]){
    await reward(p,level,{replace:!level});await settle(p);
    const btn=p.locator(action);
    await btn.scrollIntoViewIfNeeded();
    await p.waitForTimeout(190);
    if(level===0)await snap('reward');
    if(width===390&&level===0)await p.screenshot({path:dir+'/phone.png'});
    const state=await btn.evaluate(n=>{
     const b=n.getBoundingClientRect(),s=getComputedStyle(n);
     return [n.innerText,n.disabled,b.height,n.scrollWidth-n.clientWidth,s.color,s.backgroundImage];});
    row['reward'+level]=state;
    check(state[0]===(level?'룬 강화':'룬 획득')&&!state[1]&&state[3]<2,state);
    await press(btn);
    if(!level){
     await press(p.getByRole('button',{name:'교체 취소'}));
     await p.locator('dialog[open] .mixed-rewards').waitFor();check(await p.locator('dialog[open] .mixed-rewards .reward-choice').count()===3,'replacement');
    }else check(await p.evaluate(()=>q.submitted?.choiceId==='three'),'upgrade');
    await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'hidden'});
   }
   console.log(width,'complete',row.titles.at(-1).title,errors.length);
  }catch(e){console.log(width,e.message.slice(0,150));errors.push([width,e.message.slice(0,260)]);await snap('error');}
  finally{await p.close();}
 }
}finally{
 await browser.close();await writeFile(dir+'/metrics.json',JSON.stringify({rows,errors},null,2));console.log(errors);assert.deepEqual(errors,[]);
}
