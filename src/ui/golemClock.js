import {bossImage} from './bossAssets.js';

// Positions use the complete 1312 × 1199 canvases, including transparent margins.
const clocks={
  PAST:{x:434,y:447,d:236,hue:-27,seconds:4.6},
  PRESENT:{x:609,y:373,d:286,hue:0,seconds:3.6},
  FUTURE:{x:758,y:439,d:246,hue:159,seconds:1.9},
};
const active=state=>state?.phases?.[state.activePhase]?.id;

/** A child of the same reaction layer as the sprites, so grounding, breathing,
 * fit and recoil transform the clock and its short-lived fragments just once. */
export function createGolemClock(reaction,initialState,settings){
  const doc=reaction.ownerDocument,clock=doc.createElement('div');
  clock.className='golem-clock';
  clock.setAttribute('aria-hidden','true');
  const sweep=bossImage('time_sweep','golem-sweep');
  clock.append(bossImage('time_dial','golem-dial'),sweep);
  // Start loading only this encounter's two transient sprites before the
  // short impact window. A slow or missing image never delays gameplay.
  const spark=bossImage('core_hit','golem-burst'),shards=bossImage('core_break','golem-burst');
  const bursts=new Set();
  let phase=active(initialState),speed=1;

  function clear(){
    for(const animation of bursts)animation.cancel();
    bursts.clear();
    clock.querySelectorAll('.golem-burst').forEach(n=>n.remove());
  }
  function sync(state,options,phaseId){
    clear();
    sweep.style.animationPlayState='';
    if(options){
      clock.dataset.static=String(!!(options.effectsOff||options.reducedMotion));
      speed=options.speed||1;
    }
    if(state)phase=active(state);
    // A mismatched receipt must never move a burst onto the next clock.
    if(phaseId&&phase!==phaseId)phase=null;
    if(!phase||!clocks[phase])clock.remove();
  }
  function place(image){
    const spec=clocks[phase];
    if(!spec||!image){clock.remove();return;}
    const hit=phase==='PAST'&&image.dataset.sourceFile==='12_hit.png';
    const style=image.style,w=parseFloat(style.width),h=parseFloat(style.height);
    if(!w||!h){clock.remove();return;}
    clock.dataset.phase=phase;
    clock.style.left=parseFloat(style.left)+w*(hit?470:spec.x)/1312+'px';
    clock.style.top=parseFloat(style.top)+h*(hit?418:spec.y)/1199+'px';
    clock.style.width=w*spec.d/1312+'px';
    clock.style.setProperty('--clock-hue',spec.hue+'deg');
    sweep.style.animationDuration=spec.seconds+'s';
    if(clock.parentNode!==reaction)reaction.append(clock);
  }
  function burst(img,duration,delay,scales,peak){
    clock.append(img);
    const animation=img.animate([
      {transform:'scale('+scales[0]+')',opacity:0},
      {transform:'scale('+scales[1]+')',opacity:1,offset:peak},
      {transform:'scale('+scales[2]+')',opacity:0},
    ],{duration:duration/speed,delay:delay/speed,fill:'both'});
    bursts.add(animation);
    const done=()=>{if(bursts.delete(animation))img.remove();};
    animation.finished.then(done,done);
  }
  sync(initialState,settings);
  return {
    sync,place,
    point(){
      if(!clock.isConnected)return null;
      const r=clock.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2};
    },
    hit(phaseBreak){
      if(!clock.isConnected||clock.dataset.static==='true'||!clock.animate||
          doc.defaultView.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
      burst(spark,255,0,[.4,1.55,1],.15);
      if(phaseBreak===true)burst(shards,410,90,[.7,1.25,1.9],.23);
    },
    pause(paused){
      sweep.style.animationPlayState=paused?'paused':'';
      for(const a of bursts)if(paused)a.pause();else a.play();
    },
    cleanup(){clear();clock.remove();},
  };
}
