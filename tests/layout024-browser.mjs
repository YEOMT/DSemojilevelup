/** Viewport matrix on assigned battle states. Screenshots and measurements stay local. */
import {chromium} from 'playwright';
import {boot,scene,measure,settle} from './helpers/battle024.js';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const tag=process.argv[2]||'after',out='.local-validation/v024/'+tag;
await fs.mkdir(out,{recursive:true});
const devices=[[2048,1243],[1796,1005],[2048,1280],[1920,1080],[1366,768],[1280,720],[1180,820],[1024,768],[820,1180],[768,1024],[844,390],[667,375],[360,640],[390,844],[430,932],[1796,1005,true],[2048,1280,true]];
const b=await chromium.launch(),rows=[],errors=[];
try{
 for(const [width,height,touch=width<1200]of devices){
  const key=width+'x'+height+(touch&&width>1200?'t':'');if(process.argv[3]&&!process.argv.slice(3).includes(key))continue;
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:width<900});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(key+' '+e.message));
  try{
   await boot(p);
   let stable;
   for(const [name,options] of Object.entries({port:{},sky:{stage:4,round:4},three:{words:['hard','game','a'],count:3,board:3},full:{count:12,board:24,comma:true}})){
    await scene(p,options);
    // Ready geometry can precede the browser's first decoded background paint.
    await p.locator('.combat-backdrop[data-ready=true]').waitFor({state:'attached'});
    await p.evaluate(async()=>{
     await Promise.all([...document.querySelectorAll('.combat-backdrop img,.monster-image[data-ready=true]')].map(img=>img.decode()));
     await Promise.all(document.querySelector('.game-shell').getAnimations({subtree:true})
       .filter(a=>a.effect.getTiming().iterations===1&&a.effect.getTiming().duration<=500)
       .map(a=>a.finished.catch(()=>{})));
    });
    await settle(p);
    const m=await p.evaluate(measure);rows.push({key,scene:name,...m});
    console.log(key,name,m.name,m.portions.join('/'),m.size.join('/'),m.gap,m.silhouette,m.overflow.join('/'));
    await p.screenshot({path:out+'/'+key+'-'+name+'.jpg',quality:90});
    if(tag==='before')continue;
    const verify=(ok,label)=>{if(!ok)errors.push(key+' '+name+' '+label);};
    verify(m.overflow[4]<=1&&m.overflow[2]<=1,'screen or hand overflow');
    verify(m.gap>=4,'card clearance');
    verify(!m.hiddenWords.length,'word overhang '+m.hiddenWords);
    if(width>=1024){
     verify(m.size[2]>=1.3&&m.size[2]<=1.4,'aspect');
     verify(Math.abs(m.row[0]-m.row[1])<=4,'centering');
     verify(m.overflow.slice(0,4).every(v=>v<=1),'unexpected scroll '+m.overflow);
     verify(m.capacity===10,'ten-card page');
     verify(m.panel.every(([x,,w],i)=>Math.abs((x+w/2)/m.width-(i?.78:.22))<=.025),'HUD');
     const layout=[m.hand,m.zone,m.action,m.header,m.size];
     if(stable)verify(JSON.stringify(layout)===stable,'shift');
     stable=JSON.stringify(layout);
    }
    if(name==='full'){
     const before=await p.evaluate(()=>q.c.getState().combat.handIds);
     const first=p.locator('.hand-cards .word-card:not([hidden])').first();
     await first.locator('.card-select').click();
     const prev=p.locator('.card-pager>button').first(),next=p.locator('.card-pager>button').last();
     await next.click();await settle(p);
     assert.equal(await first.getAttribute('data-card-id'),before[m.capacity]);
     await prev.click();await settle(p);
     assert.equal(await first.locator('.card-select').getAttribute('aria-pressed'),'true');
     await first.locator('.card-select').click();
     assert.equal(await first.locator('.card-select').getAttribute('aria-pressed'),'false');
     assert.deepEqual(await p.evaluate(()=>q.c.getState().combat.handIds),before);
    }
   }
   if(width>=1024&&tag!=='before'){
    for(const [count,board]of [[1,1],[5,12],[10,13]]){
     await scene(p,{count,board});
     const m=await p.evaluate(measure);
     assert.equal(JSON.stringify([m.hand,m.zone,m.action,m.header,m.size]),stable,'movement at '+count+'/'+board);
     assert.equal(m.visible,count);assert.equal(m.overflow[3],0);
    }
   }
  }catch(e){errors.push(key+' '+e.stack?.slice(0,450));}finally{await p.close();}
  await fs.writeFile(out+'/metrics.json',JSON.stringify({rows,errors},null,2));
  if(errors.length)console.log(errors.slice(-2));
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}
