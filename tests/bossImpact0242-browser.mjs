/** Check the actual presentation against its own committed attack; seek only the visual clock. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {boot,scene,measure,settle} from './helpers/battle024.js';

const browser=await chromium.launch(),errors=[];
try{
 for(const [width,height,standalone] of [[1440,800,false],[1440,800,true],[390,844,true],[844,390,false]]){
  const mobile=width<900;
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
  if(standalone)await p.addInitScript(()=>{
   const media=window.matchMedia.bind(window);
   window.matchMedia=q=>media(q==='(display-mode: standalone)'?'all':q);
  });
  await boot(p);
  await scene(p,{stage:4,round:4,board:3});
  if(!mobile&&!standalone){
   await p.locator('.fullscreen-toggle:visible').first().click();
   await p.waitForFunction(()=>!!document.fullscreenElement);await settle(p);
  }
  const m=await p.evaluate(measure);
  assert.ok(m.silhouette>=90&&m.silhouette<=96);
  const result=await p.evaluate(async shield=>{
   const {monsterViewFor}=await import('/src/ui/monsterArt.js');
   const {renderCombat}=await import('/src/ui/combat.js');
   const sel=s=>document.querySelector(s);
   q.reset();
   const s=q.c.getState();
   s.progress={stageId:'stage.04',battleNumber:17,roundIndex:4,contentBoundary:null};
   s.combat=null;s.eligibility.runOwnUnlocks.push('pack.clauseLink','pack.time.perfect');
   s.runes.slotLimit=4;
   for(const rune of ['svo','polished','perfectSentence','clauseLink']){
    const instanceId='qa.'+rune;
    s.runes.orderedInstanceIds.push(instanceId);
    s.runes.instances[instanceId]={instanceId,runeId:'rune.'+rune,level:2};
   }
   q.c._beginBattle(s);s.combat.enemyState.bossMechanic.active=shield;q.c._state=s;
   const ids=q.f.assignSentence(q.c,'I have read books and you have read books.');
   const before=q.c.getState();
   ids.slice(0,3).forEach((id,i)=>before.cardInstances[id].polishLevel=3-i);
   q.c._state=before;
   let landings=0;
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(...args){
    if(this.matches('.enemy-avatar')&&args[0][0]?.transform?.includes('scale'))landings++;
    return animate.apply(this,args);
   };
   q.show();
   const enemy=sel('.enemy-avatar'),v=monsterViewFor(enemy);
   await Promise.all([...enemy.querySelectorAll('img')].map(n=>n.decode()));
   await q.view.imagesReady;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   q.view.cleanup({preserveStage:true});q.view=renderCombat(q.root,before,{previous:q.view,locked:true,command:()=>{}});
   Element.prototype.animate=animate;
   const r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
   const committed=JSON.stringify(q.c.getState());
   q.view.beginPresentation();
   const a=q.p.createDOMPresentation(q.view.element);
   a.begin(r,{speed:1,intensity:1});
   const target=v.impactPoint(),start=v.visibleRect();
   const chain=sel('.boss-arena-object')?.getBoundingClientRect();
   a.charge({duration:300,intensity:1});a.lunge({duration:230});
   const hit={...r,feel:q.p.impactFeel(r),hpAfter:r.enemyHpAfter,duration:650};
   a.impact(hit);
   const distance=(n,to=target)=>{
    if(!sel(n))throw new Error('Missing '+n);
    const b=sel(n).getBoundingClientRect();
    return Math.hypot(b.left+b.width/2-to.x,b.top+b.height/2-to.y);
   };
   const orb=distance('.core-attack-body');
   // An intact shield splits at its own object instead of flashing a generic core.
   const impact=shield?distance('.boss-arena-release img',{x:chain.x+chain.width/2,y:chain.y+chain.height/2}):distance('.combat-impact-core');
   const pose=enemy.dataset.monsterPose,visible=sel('.monster-image[data-source-file$="_hit.png"]').style.visibility;
   const same=Math.abs(v.visibleRect().height-start.height)<.1;
   a.recoil(hit);
   const reaction=sel('.monster-impact-motion'),animation=reaction.getAnimations()[0];
   animation.pause();animation.currentTime=100;
   const squash=getComputedStyle(reaction).transform!=='none';
   const motes=document.querySelectorAll('.combat-impact-particle').length;
   animation.currentTime=420;
   const opacity=+getComputedStyle(reaction).opacity;
   animation.finish();await animation.finished;
   a.finish(r);
   return {pose,visible,same,landings,impact,orb,squash,motes,opacity,power:r.finalPower,loss:r.actualHpLoss,
    stable:enemy===sel('.enemy-avatar')&&committed===JSON.stringify(q.c.getState()),
    cleared:!sel('.combat-impact-stage')&&sel('.boss-aura').hidden&&getComputedStyle(sel('.monster-art-motion')).opacity==='0'};
  },mobile===standalone);
  console.log(width,standalone,result);
  assert.ok(result.stable&&result.cleared&&result.same&&result.squash);
  assert.ok(result.impact<1&&result.orb<1);
  assert.ok(result.opacity>0&&result.opacity<1&&result.motes>0);
  assert.equal(result.landings,1);assert.equal(result.pose,'dead');assert.equal(result.visible,'visible');
  assert.equal(result.loss,1000);
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
