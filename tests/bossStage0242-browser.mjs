/** Real original sprites in assigned encounters, measured independently of the production fit. */
import {chromium} from 'playwright';
import {boot,scene,measure,settle} from './helpers/battle024.js';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const before=process.argv.includes('--before');
const out=(process.env.SB_REVIEW_DIR||'.local-validation/v0242')+'/boss-'+(before?'before':'after');
await fs.mkdir(out,{recursive:true});
const screens=[[390,844],[1440,800],[820,1180],[844,390],[1180,820],[320,568],[430,932],[667,375]];
const encounters=[[1,0],[1,2],[2,3],...Array.from({length:8},(_,i)=>[i+3,4]),[11,0],[11,1],[11,2]];
const selected=process.argv.slice(2).map(Number).filter(Boolean);
const browser=await chromium.launch(),errors=[],rows=[];
const previous=await fs.readFile((process.env.SB_REVIEW_DIR||'.local-validation/v0242')+'/boss-before/metrics.json','utf8').then(JSON.parse,()=>[]);
async function verify(p,m,options){
 const {id,width,stageBox:[x,y,w,h],actual:[l,t,bw,bh]}=m;
 const check=(test,reason)=>{if(!test)errors.push([width,id,reason]);};
 const prev=previous.find(v=>v.id===id&&v.width===width);
 if(prev){
  for(const name of ['stageBox','hand','zone','action','size','capacity','form','runes'])
   check(JSON.stringify(m[name])===JSON.stringify(prev[name]),name+' shifted');
  if(!id)check(JSON.stringify(m.actual)===JSON.stringify(prev.actual),'normal art moved');
 }
 if(!id)return;
 check(m.ratio>=(id>=48?95:id===7&&w/h<1.12?87:90)&&m.ratio<=(id>=48?100:95),'height '+m.ratio);
 check(Math.abs(l+bw/2-x-w/2)<1,'not centred');
 check(l>=x-1&&t>=y-1&&l+bw<=x+w+1&&t+bh<=y+h+1,'clipped');
 check(m.actual.every((v,i)=>Math.abs(v-m.body[i])<.7),'paint and target differ');
 for(const [ox,oy,ow,oh] of m.objects){
  check(ox>=x-1&&oy>=y-1&&ox+ow<=x+w+1&&oy+oh<=y+h+1,'object clipped');
  check(!m.hud.some(([a,b,c,d])=>ox+ow>a+1&&ox<a+c-1&&oy+oh>b+1&&oy<b+d-1),'HUD on object');
 }
 const probe=await p.evaluate(async()=>{
  const el=s=>document.querySelector(s);
  const {monsterViewFor}=await import('/src/ui/monsterArt.js');
  const avatar=el('.enemy-avatar'),view=monsterViewFor(avatar),point=view.impactPoint();
  const stage=el('.enemy-area'),slot=el('.monster-slot'),info=el('.enemy-info');
  const original=info.getAttribute('style');
  const visible=el('.boss-arena')?.parentElement!==slot||Number(getComputedStyle(el('.boss-arena')).zIndex)>=Number(getComputedStyle(avatar).zIndex);
  const before=view.visibleRect();
  info.style.setProperty('width','65%','important');
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const after=view.visibleRect();
  if(original===null)info.removeAttribute('style');else info.setAttribute('style',original);
  return {point,visible,stable:JSON.stringify(before)===JSON.stringify(after),
   independent:slot.offsetWidth===stage.clientWidth&&slot.offsetHeight===stage.clientHeight&&getComputedStyle(slot).position==='absolute',
   transparent:getComputedStyle(slot).pointerEvents==='none'&&getComputedStyle(avatar).pointerEvents==='none',
   info:info.scrollWidth<=info.clientWidth+1,
   focus:!document.elementFromPoint(point.x,point.y)?.closest('.enemy-info,.mobile-resources,.enemy-tactics')};
 });
 for(const [k,v] of Object.entries(probe))check(v,k);
 if(id===4){
  for(const s of ['.target-grammar','.boss-guide-button']){
   const btn=p.locator(s).first();
   if(options.touch)await btn.tap();else await btn.click();
   await p.locator('dialog[open]').waitFor();await p.keyboard.press('Escape');
   await p.locator('dialog[open]').waitFor({state:'hidden'});
  }
 }
}

async function measurements(){
 const rect=n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(v=>+v.toFixed(2));};
 const select=s=>document.querySelector(s);
 const stage=select('.enemy-area'),img=select('.monster-image[data-source-file$="_idle.png"]');
 await img.decode();
 const [x,y,w,h]=rect(img),W=img.naturalWidth,H=img.naturalHeight,u=Math.min(w/W,h/H);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
 const a=ctx.getImageData(0,0,W,H).data;
 let t=H,b=0,l=W,r=0;
 for(let i=3;i<a.length;i+=4)if(a[i]>=16){
  const pixel=i>>2,py=Math.floor(pixel/W),px=pixel%W;
  l=Math.min(l,px);r=Math.max(r,px+1);t=Math.min(t,py);b=Math.max(b,py+1);
 }
 const actual=[x+(w-W*u)/2+l*u,y+h-H*u+t*u,(r-l)*u,(b-t)*u].map(v=>+v.toFixed(1));
 const hud=[...stage.querySelectorAll('.mobile-resources,.enemy-tactics,.enemy-info')].filter(e=>e.clientHeight);
 return {kind:q.c.getState().combat.enemyState.kind,stageBox:rect(stage),slot:rect(select('.monster-slot')),actual,
  pixels:[W,H,l,t,r,b],ratio:+(100*actual[3]/rect(stage)[3]).toFixed(1),hud:hud.map(rect),
  objects:[...stage.querySelectorAll('.boss-arena-object,.golem-clock')].map(rect)};
}

try{
 for(const [width,height] of screens){
  if(selected.length&&!selected.includes(width))continue;
  const touch=width<=1180;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push([width,e.message]));
  await boot(p);
  for(const [stage,round] of encounters){
   const id=stage===11?48+round:round?stage:0;
   if(![390,1440,430].includes(width)&&![0,3,4,6,7,8,10,48,49,50].includes(id))continue;
   await scene(p,{stage,round,board:3,slots:4});
   await p.locator('.combat-backdrop[data-ready=true]').waitFor({state:'attached'});
   await p.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('.monster-image,.boss-arena-object')].map(i=>i.decode()));
    const stage=document.querySelector('.enemy-area');
    for(const a of stage.getAnimations({subtree:true})){
     if(a.effect.getTiming().iterations===1)a.finish();
     else if(a.animationName?.startsWith('monster-')){a.pause();a.currentTime=0;}
    }
   });
   await settle(p);
   const m={id,...await p.evaluate(measure),...await p.evaluate(measurements)};
   if(!before)await verify(p,m,{touch});
   rows.push(m);
   const key=width+'-'+id;
   if(width===390||width===1440||width===430||id===4||id===50)await p.screenshot({path:out+'/'+key+'.jpg',quality:92});
   console.log(key,m.kind,m.ratio,m.actual,m.stageBox);
  }
  await p.close();
  await fs.writeFile(out+'/metrics.json',JSON.stringify(rows,null,2));
 }
 await fs.writeFile(out+'/errors.json',JSON.stringify(errors));
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
