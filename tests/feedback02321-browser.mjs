/** Display probes only. Values below never enter the controller. */
import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const out=process.env.SB_FINAL_OUT||'.local-validation/v02321';
const base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/',ref=process.env.SB_REFERENCE_URL;
const browser=await chromium.launch(),rows=[];
await mkdir(out,{recursive:true});
try{
 for(const [width,height] of [[390,844],[375,667],[320,568],[844,390],[667,375],[1024,768],[1366,768],[1440,900],[1920,1080]]){
  if(process.argv[2]&&width!==Number(process.argv[2]))continue;
  const portrait=width<height,touch=width<=1024;
  for(const [tag,url] of [['before',ref],['after',base]]){
   if(!url)continue;
   const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:width===320?'reduce':'no-preference'});
   await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
   await p.goto(url+'?debug=1#lobby');await p.locator('#start-run').waitFor();await p.evaluate(mountCombatQA);
   await p.evaluate(async()=>{
    const {createScoreOverlay,scoreOverlayGeometry}=await import('/src/ui/scoreOverlay.js');
    q.f.assignSentence(q.c,'I run.');q.show(true,q.c.getState());q.view.beginPresentation();
    await document.fonts.ready;await Promise.allSettled(Array.from(q.root.querySelectorAll('img'),n=>n.decode()));
    const root=q.view.element,overlay=createScoreOverlay(root);
    overlay.begin('measure',{effectsOff:true});
    window.measure=async ([value,label])=>{
     overlay.text('score',value);overlay.text('label',label);overlay.position();
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const g=scoreOverlayGeometry(root),a=overlay.number.getBoundingClientRect(),b=overlay.label.getBoundingClientRect();
     return {value,px:parseFloat(getComputedStyle(overlay.number).fontSize),height:a.height,
      labelPx:parseFloat(getComputedStyle(overlay.label).fontSize),labelHeight:b.height,available:g.maxHeight,
      fits:a.left>=g.left-1&&a.right<=g.right+1&&a.top>=g.top-1&&a.bottom<=b.top+1&&b.bottom<=g.bottom+1&&b.left>=g.left-1&&b.right<=g.right+1&&overlay.label.scrollWidth<=overlay.label.clientWidth+1};
    };
    window.removeScore=()=>overlay.clear();
    window.notice=(await import('/src/ui/dom.js')).toast;
   });
   if(portrait)await p.waitForTimeout(750); // Allow the asynchronous scene art to paint before the first comparison.
   const tests=portrait?[[88,'격파! · 77 피해'],[1234,'방어에 막힘 · 피해 0'],[123456,'격파! · 초과 피해 +118456'],[1234567,'시간의 골렘 · 과거의 핵 해제 · 위력 1234567 / 적용 피해 100']]:[[88,'격파! · 77 피해']];
   const sizes=[];
   for(const test of tests){
    const result=await p.evaluate(t=>measure(t),test);
    sizes.push(result);
    if(portrait)await p.screenshot({path:out+'/mobile-'+width+'-'+tag+'-'+test[0]+'.jpg',quality:88});
   }
   console.log(width,tag,sizes.map(s=>[s.px,s.labelPx,s.fits]));
   rows.push({width,height,tag,sizes});await writeFile(out+'/feedback'+(process.argv[2]||'')+'.json',JSON.stringify(rows,null,2));
   if(tag==='before'){await p.close();continue;}
   if(portrait)assert.ok(sizes.every(r=>r.fits),JSON.stringify(sizes));
   const prev=rows.find(r=>r.width===width&&r.tag==='before');
   if(prev){
    if(portrait)assert.ok(sizes[0].height>prev.sizes[0].height&&sizes[0].labelPx>prev.sizes[0].labelPx);
    else assert.deepEqual(sizes,prev.sizes);
   }
   await p.evaluate(()=>{
    removeScore();window.missed=0;
    document.addEventListener('click',e=>{if(!e.target.closest('#toast'))window.missed++},true);
    notice('기기에 저장하지 못했습니다. 브라우저 저장 공간을 확인한 다음 다시 시도해 주세요.');
   });
   const node=p.locator('#toast');
   const check=async()=>{
    await expect(node).toBeVisible();await p.waitForTimeout(230);
    const ok=await node.evaluate(n=>{
     const t=n.getBoundingClientRect(),h=document.querySelector('.game-header').getBoundingClientRect();
     return t.top>=h.bottom&&t.bottom<=innerHeight&&t.x>=0&&t.right<=innerWidth&&Math.abs(t.x+t.width/2-innerWidth/2)<2&&n.scrollWidth<=n.clientWidth+1;
    });
    if(!ok){
     await p.screenshot({path:out+'/toast-failed.jpg'});
     console.log(await node.evaluate(n=>[n.getBoundingClientRect().toJSON(),document.querySelector('.game-header').getBoundingClientRect().toJSON(),n.style.cssText,getComputedStyle(n).top,innerWidth,n.scrollWidth,n.clientWidth,n.getAnimations().map(a=>a.currentTime)]));
    }
    assert.ok(ok,'toast bounds '+width);
   };
   await check();
   if(width===390){
    await p.screenshot({path:out+'/toast.jpg',quality:87});
    await p.setViewportSize({width:844,height:390});await check();
   }
   if(touch)await node.tap();else await node.click();
   await expect(node).toBeHidden();assert.equal(await p.evaluate(()=>window.missed),0);
   if(width===1366){
    await p.evaluate(()=>notice('첫 번째'));await p.waitForTimeout(1600);
    await p.evaluate(()=>notice('두 번째'));await p.waitForTimeout(2250);
    await expect(node).toHaveCount(1);await expect(node).toHaveText('두 번째');await expect(node).toBeVisible();
    await expect(node).toBeHidden({timeout:2200});
   }
   await p.close();
  }
 }
}finally{await browser.close();}
