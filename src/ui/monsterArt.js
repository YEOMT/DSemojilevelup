import {bindPreparedImage,warmImages} from '../services/imagePreparation.js';
import {MONSTER_ASSETS,monsterAssetFor,sceneAssetUrl,prepareSceneImages,warnAsset} from '../services/sceneAssets.js';
import {createGolemClock} from './golemClock.js';
const views=new WeakMap();
export const monsterViewFor=element=>views.get(element);

/** One fixed slot, a common transform for both original canvases, no game callbacks. */
export function attachMonster(element,enemy,name,prepared,settings){
  let art=monsterAssetFor(enemy.enemyId,enemy.bossMechanic);if(!art)return()=>{};
  prepared??=prepareSceneImages(enemy.stageId,enemy.enemyId,'combat',enemy.bossMechanic);
  const doc=element.ownerDocument,slot=doc.createElement('div');slot.className='monster-slot';element.replaceWith(slot);slot.append(element);
  element.classList.add('has-monster-art');element.setAttribute('role','img');element.setAttribute('aria-label',name);
  const fallback=doc.createElement('span');fallback.className='monster-fallback';fallback.textContent=enemy.emoji||'✦';
  const motion=doc.createElement('div');motion.className='monster-art-motion';motion.dataset.motion=art.motion;motion.style.setProperty('--monster-scale',art.scale);
  // Reaction lives below the art-fit transform; it cannot overwrite the common canvas/foot fit.
  const reaction=doc.createElement('div');reaction.className='monster-impact-motion';motion.append(reaction);
  const clock=enemy.bossMechanic?.id==='TIME_GOLEM'?createGolemClock(reaction,enemy.bossMechanic,settings):null;
  element.replaceChildren(fallback,motion);fallback.hidden=true;
  let alive=true,epoch=0,timer=null,pose='idle',dead=enemy.hp===0,animation=null,fitted=false,revealed=false,pending=null;const seen=new Set(),images=new Map(),unbind=[];
  const imageFor=kind=>images.get(sceneAssetUrl(art[kind]));
  const show=()=>{if(!alive)return;const idle=imageFor('idle'),posed=imageFor(pose),image=posed?.dataset.ready==='true'?posed:idle?.dataset.ready==='true'?idle:null;
    for(const img of images.values())img.style.visibility=fitted&&revealed&&img===image?'visible':'hidden';
    if(['EMBER_SCALE_SHIELD','DUAL_RELATIVE_SEAL'].includes(enemy.bossMechanic?.id)){
      const visible=fitted&&revealed&&image;
      reaction.dataset.paintPose=visible?(image===idle?'idle':'hit'):'';
      if(visible){
        for(const prop of ['left','top','width','height'])reaction.style.setProperty('--paint-'+prop,image.style[prop]);
        reaction.style.setProperty('--paint-mask','url("'+image.src+'")');
      }
    }
    clock?.place(fitted&&revealed?image:null);
    fallback.hidden=dead||!!image||idle?.dataset.failed!=='true';element.dataset.monsterPose=dead?'dead':pose;
    if(art.stateKey!==undefined)element.dataset.monsterCoreState=art.stateKey;};
  const setState=(state,options,phaseId)=>{
    clock?.sync(state,options,phaseId);
    if(!state||!art.states)return;
    const next=monsterAssetFor(enemy.enemyId,state);
    if(art.stateKey===next.stateKey)return;
    art=next;
    // Swap only the pose bindings. Preserve the existing clock, slot, fit and motion.
    unbind.splice(0).forEach(stop=>stop());
    images.forEach(img=>img.remove());images.clear();
    bindPoses(prepareSceneImages(enemy.stageId,enemy.enemyId,'combat',state));
  };
  prepared.gate.then(()=>{if(alive){revealed=true;show();}});
  const fit=()=>{
    if(!alive)return;const r=slot.getBoundingClientRect(),stage=slot.closest('.enemy-area');if(!stage||!r.width||!r.height)return;
    const [w,h,left,top,right,bottom]=art.bounds,unit=Math.min(r.width/w,r.height/h);
    const x=(r.width-w*unit)/2,y=r.height-h*unit,foot=y+bottom*unit;
    // Fit the original pair's alpha union, with one ground line for idle/hit.
    // Transparent canvas margins must not consume the newly available stage.
    const portrait=doc.documentElement.dataset.portrait==='true';
    // The landscape header pager uses ten more pixels. Preserve the original
    // alpha body by using the existing stage's safe margins, not a smaller sprite.
    const landscape=doc.documentElement.dataset.handheld==='true'&&!portrait;
    const verticalInset=landscape?3:8;
    const stageRect=portrait?r:stage.getBoundingClientRect();
    // Use the same alpha baseline for both poses and the measured impact anchor.
    const groundInset=portrait?Math.max(6,Math.min(20,r.height*.055)):verticalInset;
    const ground=stageRect.bottom-groundInset;
    const shift=ground-r.top-foot,center=r.left+r.width/2;
    const l=stage.querySelector('.enemy-tactics').getBoundingClientRect(),rr=stage.querySelector('.enemy-info').getBoundingClientRect();
    const boss=enemy.kind==='REGIONAL_BOSS'||enemy.kind==='FINAL_BOSS';
    // Two normal-sized bodies is a target, constrained by this unchanged stage.
    const normalArt=MONSTER_ASSETS[enemy.enemyId==='boss.stage1'?'enemy.stage1.01':'enemy.stage2.01'];
    const baseNormal=(normalArt.bounds[5]-normalArt.bounds[3])*Math.min(r.width/normalArt.bounds[0],r.height/normalArt.bounds[1])*normalArt.scale;
    const normalBody=Math.max(baseNormal,Math.min(baseNormal*1.5,stageRect.height*.78));
    const body=(bottom-top)*unit;
    const compact=portrait||landscape;
    // Size the visible pair inside the actual stage. The two panel edges below
    // remain hard limits, including asymmetric silhouettes and wide weapons.
    const fraction=boss?(enemy.kind==='FINAL_BOSS'?.87:.82)
      :Math.max(.52,Math.min(.71,.62*body*art.scale/baseNormal));
    const desired=compact
      ? (boss?normalBody*2/body:Math.max(art.scale,Math.min(art.scale*1.5,stageRect.height*.78/body)))
      : stageRect.height*fraction/body;
    const shortLandscape=landscape&&doc.defaultView.matchMedia('(max-height:340px)').matches;
    const bodyLimit=shortLandscape?stageRect.height*(boss ? .82 : .66):Infinity;
    const scale=Math.max(0,Math.min(desired,
      bodyLimit/body,
      (portrait?r.width/2-8:center-l.right-8)/(r.width/2-x-left*unit),
      (portrait?Math.min(r.right,rr.left)-center-8:rr.left-center-8)/(x+right*unit-r.width/2),
      (ground-stageRect.top-verticalInset)/body));
    motion.style.transformOrigin=`50% ${foot}px`;
    reaction.style.transformOrigin=`50% ${foot}px`;
    motion.style.setProperty('--monster-foot-shift',`${shift}px`);
    motion.style.setProperty('--monster-scale',scale);
    // New original pairs sometimes have different canvas dimensions. Draw every pose on
    // one bottom-centered virtual canvas, never auto-crop/refit each alpha silhouette.
    if(art.sizes)for(const img of images.values()){
      const size=art.sizes[img.dataset.sourceFile];if(!size)continue;
      Object.assign(img.style,{left:`${x+(w-size[0])*unit/2}px`,top:`${y+(h-size[1])*unit}px`,right:'auto',bottom:'auto',width:`${size[0]*unit}px`,height:`${size[1]*unit}px`});
    }
    fitted=true;show();
    if(boss){motion.dataset.bodyTarget=String(normalBody*2);motion.dataset.bodyHeight=String((bottom-top)*unit*scale);motion.dataset.safetyCapped=String(scale<desired);}
  };
  const resize=new ResizeObserver(fit);resize.observe(slot);fit();
  function bindPoses(plan){
    for(const [kind,record] of Object.entries(plan.assets)){if(kind==='background'||!record||images.has(record.url))continue;const img=doc.createElement('img');images.set(record.url,img);img.alt='';img.draggable=false;img.className='monster-image';img.dataset.sourceFile=record.url.split('/').at(-1);img.style.objectPosition=art.anchor;img.style.visibility='hidden';img.decoding='async';reaction.append(img);
      unbind.push(bindPreparedImage(img,record,ok=>{if(!alive)return;if(ok)img.dataset.ready='true';else{img.dataset.failed='true';warnAsset(img.src);}fit();show();}));}
    const next=art.states?.[Number(art.stateKey)-1]?.idle;
    if(next){
      const ready=Promise.all(Object.values(plan.assets).map(r=>r?.promise));
      const stop=warmImages(element,[sceneAssetUrl(next)],ready);
      if(stop)unbind.push(stop);
    }
  }
  bindPoses(prepared);
  const reset=(killed,state,options,phaseId)=>{epoch++;clearTimeout(timer);animation?.cancel();animation=null;pending=null;delete element.dataset.impactHold;motion.style.animationPlayState='';reaction.style.opacity='';reaction.style.filter='';dead=!!killed;setState(state,options,phaseId);pose=dead?'hit':'idle';motion.style.opacity=dead?'0':'1';show();};
  const canvasRect=()=>art.sizes?motion.getBoundingClientRect():imageFor('idle').getBoundingClientRect();
  const view={impactPoint(){
      const point=clock?.point();if(point)return point;
      if(!art.impactAnchor){const b=this.visibleRect();return {x:b.left+b.width/2,y:b.top+b.height/2};}
      const r=canvasRect(),[w,h]=art.bounds,u=Math.min(r.width/w,r.height/h);
      return {x:r.left+(r.width-w*u)/2+art.impactAnchor[0]*w*u,y:r.bottom-h*u+art.impactAnchor[1]*h*u};
    },visibleRect(){
      const r=canvasRect(),[w,h,left,top,right,bottom]=art.bounds,unit=Math.min(r.width/w,r.height/h);
      const x=r.left+(r.width-w*unit)/2,y=r.bottom-h*unit;
      return {left:x+left*unit,top:y+top*unit,width:(right-left)*unit,height:(bottom-top)*unit};
    },begin(options={},resolution){reset(false,resolution?.bossStateBefore,options,resolution?.phaseId);element.dataset.staticMotion=String(!!(options.effectsOff||options.reducedMotion));},
    impact({attackId,actualHpLoss,killed,bossStateAfter,phaseBreak=false,staticMotion=false,coordinated=false,profile}){
      if(!alive||seen.has(attackId)||actualHpLoss<=0)return;seen.add(attackId);const token=++epoch;clearTimeout(timer);animation?.cancel();dead=killed;pose='hit';show();
      if(!staticMotion)clock?.hit(phaseBreak);
      if(coordinated){
        pending={token,killed,bossStateAfter,phaseBreak,staticMotion};
        element.dataset.impactHold='true';motion.style.animationPlayState='paused';
        if(!staticMotion&&!clock)reaction.style.filter=`brightness(${1.08+(profile?.tier??0)*.045})`;
        return;
      }
      if(killed){motion.style.opacity='0';animation=motion.animate([{opacity:1},{opacity:0}],{duration:staticMotion?100:360});}
      else if(!staticMotion)animation=motion.animate([{translate:'0 0',filter:'brightness(1.25)'},{translate:'3px 0'},{translate:'0 0',filter:'brightness(1)'}],{duration:200});
      timer=setTimeout(()=>{if(alive&&token===epoch){setState(bossStateAfter);pose='idle';show();}},phaseBreak?300:220);
    },
    recoil({profile,duration}){
      if(!alive||!pending)return;const p=pending;pending=null;
      const finish=()=>{
        if(!alive||p.token!==epoch)return;
        // Transfer the terminal opacity before releasing the reaction's fill.
        motion.style.opacity=p.killed?'0':'1';
        animation?.cancel();animation=null;reaction.style.filter='';
        delete element.dataset.impactHold;motion.style.animationPlayState='';
        setState(p.bossStateAfter);pose=p.killed?'hit':'idle';show();
      };
      if(p.staticMotion){finish();return;}
      // Convert screen-space recoil to this scaled virtual canvas once.
      const scale=Number(motion.style.getPropertyValue('--monster-scale'))||1;
      const body=this.visibleRect(),stage=slot.closest('.enemy-area').getBoundingClientRect(),center=motion.getBoundingClientRect().left+motion.getBoundingClientRect().width/2;
      let left=stage.left+2,right=stage.right-2;
      for(const hud of slot.closest('.enemy-area').querySelectorAll('.enemy-tactics,.enemy-info')){
        const h=hud.getBoundingClientRect();if(h.bottom<=body.top||h.top>=body.top+body.height)continue;
        if(h.right<=center)left=Math.max(left,h.right+2);else if(h.left>=center)right=Math.min(right,h.left-2);
      }
      const roomLeft=Math.max(0,body.left-left),roomRight=Math.max(0,right-body.left-body.width);
      const span=Math.max(Math.abs(body.left-center),Math.abs(body.left+body.width-center),1);
      const c=Math.min(profile.compression,Math.min(roomLeft,roomRight)/span*.5),expansion=span*c;
      const amount=Math.max(0,Math.min(1,(roomRight-expansion)/Math.max(1,profile.recoil+profile.shake),(roomLeft-expansion)/Math.max(1,profile.shake)));
      const x=profile.recoil*amount/scale,s=profile.shake*amount/scale;
      const flash=reaction.style.filter||'brightness(1)';reaction.style.filter='';
      // One owner, one clock. Keep feet planted during compression, then let
      // light follow the alpha silhouette as it dissolves into the last motes.
      const compress=`translate(${x}px,0) scale(${1+c},${1-c})`;
      const rim=`brightness(1.36) drop-shadow(0 0 ${Math.min(14,4/scale)}px #fff0c0)`;
      const frames=p.killed?[
        {opacity:1,transform:'translate(0,0)',filter:flash},
        {offset:.12,opacity:1,transform:compress,filter:'brightness(1.05)'},
        {offset:.26,opacity:1,transform:compress,filter:'brightness(1.05)'},
        {offset:.47,opacity:.86,transform:'translate(0,0)',filter:rim},
        {offset:.89,opacity:0,transform:'translate(0,0)',filter:rim},
        {opacity:0,transform:'translate(0,0)',filter:rim}
      ]:
       [{transform:'translate(0,0)',filter:flash},{offset:.18,transform:`translate(${x+s}px,0) scale(${1+c},${1-c})`,filter:'brightness(1)'},{offset:.4,transform:`translate(${-s}px,0)`},{offset:.65,transform:`translate(${s/2}px,0)`},{transform:'translate(0,0)',filter:'brightness(1)'}];
      try{
        animation=reaction.animate(frames,{duration,easing:p.killed?'linear':'ease-out',fill:'forwards'});
        if(animation.startTime===null&&typeof doc.timeline?.currentTime==='number')animation.startTime=performance.now();
        animation.finished.then(finish,()=>{});
      }catch{finish();}
    },
    pause(paused){clock?.pause(paused);motion.style.animationPlayState=paused||element.dataset.impactHold==='true'?'paused':'';if(animation){if(paused)animation.pause();else animation.play();}},
    sync(state,killed,options){reset(killed,state,options);},reset,cleanup(){alive=false;epoch++;clearTimeout(timer);animation?.cancel();clock?.cleanup();pending=null;resize.disconnect();unbind.forEach(stop=>stop());views.delete(element);}};
  views.set(element,view);reset(dead);return view.cleanup;
}
