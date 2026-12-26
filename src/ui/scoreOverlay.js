import {createScoreHeat,scoreHeatVisual} from '../engine/scoreHeat.js';
import {scoreFeedback} from '../engine/scoreFeedback.js';
import {buildScoreCrescendoPlan} from '../engine/scoreCrescendo.js';
import {runeFxRoom,runeGlyph} from './runeFX.js';
import {runeFxProfile} from './runeFxProfiles.js';
import {monsterViewFor} from './monsterArt.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
/** Read actual visible geometry. Reserves no layout row and never moves game controls. */
function availableBounds(root,launched=false){
 const doc=root.ownerDocument,win=doc.defaultView,v=win.visualViewport,app=doc.querySelector('#app')?.getBoundingClientRect(),board=root.querySelector('.combat-sentence')?.getBoundingClientRect(),legacy=root.querySelector('[data-presentation="score"]')?.getBoundingClientRect();
 const b=board??legacy;if(!b)return null;
 const left=Math.max(v?.offsetLeft??0,app?.left??0)+6,right=Math.min((v?.offsetLeft??0)+(v?.width??win.innerWidth),app?.right??win.innerWidth)-6,top=Math.max(v?.offsetTop??0,app?.top??0)+4;
 const header=root.querySelector('.game-header')?.getBoundingClientRect(),safeTop=Math.max(top,header?.bottom??top)+4;
 const bottom=(v?.offsetTop??0)+(v?.height??win.innerHeight)-4;
 // Portrait borrows only the bonus half of the combined bonus/rune strip.
 // Actual rune art and the first card row remain unobscured; no row is added.
 const guide=doc.documentElement?.dataset.portrait==='true'&&root.querySelector('.battle-target-guide')?.getBoundingClientRect();
 if(guide?.height){
  const l=Math.max(left,guide.left),r=Math.min(right,guide.right);
  return {x:(l+r)/2,rowTop:b.top,left:l,right:r,top:Math.max(safeTop,guide.top),bottom:Math.min(bottom,guide.bottom)-1,maxWidth:r-l-12,labelMax:r-l-8,portrait:true};
 }
 // Landscape's rune/HP HUD now flanks the stage. Keep the current score and
 // its label in the real central gap, immediately above the visible board.
 const runes=root.querySelector('.enemy-tactics')?.getBoundingClientRect(),hp=root.querySelector('.enemy-info')?.getBoundingClientRect();
 const hudBottom=Math.max(safeTop,runes?.bottom??0,hp?.bottom??0);
 const handheld=doc.documentElement?.dataset.handheld==='true';
 const visible=[...root.querySelectorAll('.combat-sentence .word-card')].map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.bottom>b.top&&r.top<b.bottom);
 const rowTop=visible.length?Math.max(b.top,Math.min(...visible.map(r=>r.top))):b.top+12;
 // Once the cards have converged, the landscape board has a clear left
 // wing. Show final damage there rather than over the incoming projectile.
 if(launched&&handheld&&b.width>320&&b.height>=64){
  const width=Math.min(260,b.width*.38),x=b.left+b.width*.24;
  return {x,y:b.top+b.height*.61,rowTop,left:x-width/2,right:x+width/2,
   top:b.top+4,bottom:b.bottom-4,maxWidth:width,labelMax:width,landscape:true};
 }
 if(handheld||b.top<hudBottom+40){
  let centerLeft=Math.max(left,runes?.right??left)+4,centerRight=Math.min(right,hp?.left??right)-4;
  // In landscape the board starts directly below the monster. Prefer the
  // wider side of its painted body, keeping the centre of the face unobscured.
  const view=monsterViewFor(root.querySelector('[data-presentation="enemy"]'));
  const body=view?.visibleRect();
  if(body?.width){
   const mid=body.left+body.width/2;
   const half=Math.min(body.width*.5,Math.max(13,Math.max(mid-centerLeft,centerRight-mid)-108));
   if(mid-centerLeft>=centerRight-mid)centerRight=mid-half;
   else centerLeft=mid+half;
  }
  const x=(centerLeft+centerRight)/2,width=centerRight-centerLeft;
  return {x,rowTop:handheld?b.top:rowTop,left:centerLeft,right:centerRight,top:safeTop,bottom:Math.min(bottom,handheld?b.top-2:rowTop-8),maxWidth:width,labelMax:Math.min(260,width),landscape:true};
 }
 // A second desktop row can push the number up into the monster's face.
 // Borrow the empty space below the left HUD without moving the board.
 if(visible.some(r=>r.top>rowTop+32)){
  const body=monsterViewFor(root.querySelector('[data-presentation="enemy"]'))?.visibleRect();
  const l=Math.max(left,b.left+8),r=body?.left-12;
  if(r-l>=230&&body.top+body.height>rowTop-130){
   return {x:(l+r)/2,y:b.top+18,rowTop,left:l,right:r,top:hudBottom,bottom:Math.min(bottom,rowTop-8),maxWidth:r-l,labelMax:r-l};
  }
 }
 const x=clamp(b.left+b.width/2,left+10,right-10),maxWidth=Math.min(b.width-12,2*Math.min(x-left,right-x));
 return {x,y:b.top+18,rowTop,left,right,top:hudBottom,bottom:Math.min(bottom,rowTop-8),maxWidth,labelMax:Math.min(520,maxWidth)};
}

function reserveLabel(bounds,label){
 const gap=label?parseFloat(label.ownerDocument.defaultView.getComputedStyle(label).top):3;
 const y=Math.min(bounds.y??Infinity,bounds.bottom-(label?.getBoundingClientRect().height??0)-gap);
 return {...bounds,y,maxHeight:Math.min(bounds.landscape?60:Infinity,y-bounds.top)};
}

export function scoreOverlayGeometry(root){
 const bounds=availableBounds(root);
 if(!bounds)return null;
 const geometry=reserveLabel(bounds,root.ownerDocument.querySelector('.score-overlay-label'));
 const delta=root.ownerDocument.querySelector('.score-overlay-delta[data-below]');
 if(delta){geometry.y-=delta.offsetHeight;geometry.maxHeight-=delta.offsetHeight;}
 return geometry;
}

/** Input-transparent overlay above clipping panels, below native dialogs. */
export function createScoreOverlay(root){
 const doc=root.ownerDocument,win=doc.defaultView,heat=createScoreHeat();let host=null,number=null,label=null,settings={},geometry=null,value=0,observer=null;
 const animations=new Set(),particles=new Set();
 let digitAnimation=null,peakLimit=1,confirmed=false,delta=null,counter=null,fromValue=0;
 let bounds=null,base=0,digits=null,lastCountFrame=-1;
 const widths=new Map();
 const setDigits=next=>{const text=String(next);if(digits.data!==text)digits.data=text;};
 const settleCount=()=>{
  if(!counter)return;
  win.cancelAnimationFrame(counter.frame);counter=null;
  setDigits(value);
 };
 function count(from,duration){
  if(staticMode()||Math.abs(from-value)<3||!duration)return;
  const run={start:win.performance.now()};
  // Start moving on the contact frame itself. A stale RAF timestamp must
  // never put the preceding score back after this first visible step.
  counter=run;setDigits(from+Math.sign(value-from));
  const frame=now=>{
   if(counter!==run)return;
   const t=clamp((win.performance.now()-run.start)/duration,0,1);
   if(t>=1){settleCount();lastCountFrame=now;return;}
   const change=Math.max(1,Math.round(Math.abs(value-from)*(1-(1-t)**3)));
   setDigits(from+Math.sign(value-from)*change);
   run.frame=win.requestAnimationFrame(frame);
  };
  run.frame=win.requestAnimationFrame(frame);
 }
 const stale=cue=>cue?.replaySessionId!=null&&cue.replaySessionId!==settings.replaySessionId;
 const staticMode=()=>settings.effectsOff||settings.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const stopEffects=()=>{settleCount();for(const a of animations)a.cancel();animations.clear();digitAnimation=null;for(const n of particles)n.remove();particles.clear();};
 const animate=(node,frames,duration,remove=false)=>{
  const cleanup=()=>{if(remove){node.remove();particles.delete(node);}};
  if(!node?.animate||staticMode()||!duration){cleanup();return;}
  let a;
  try{a=node.animate(frames,{duration,easing:remove?'ease-out':'linear'});}catch{cleanup();return;}
  animations.add(a);
  a.finished.catch(()=>{}).finally(()=>{animations.delete(a);if(digitAnimation===a)digitAnimation=null;cleanup();});
  return a;
 };
 // One transform anchored at the bottom, even on a rare rune that crosses several tiers.
 function pulse(cue,burst=false,rune=null){
  const kind=cue.cueKind;
  if(kind==='NEUTRAL'||staticMode())return;
  const multiply=kind==='MULTIPLY',loss=kind==='LOSS',bonus=multiply||kind==='ADD';
  const emphasis=(burst&&bonus ? .02 : 0)+(bonus&&rune ? (rune.weight-1)*.02 : 0);
  const peak=Math.min(1.18,peakLimit,cue.pulsePeak+emphasis);
  const duration=cue.actualDurationMs??cue.baseDurationMs/(settings.speed??1);
  const glow=rune&&!cue.lowBudget?` drop-shadow(0 0 3px ${rune.color})`:'';
  const progress=bonus&&cue.bonusCount?cue.bonusOrdinal/cue.bonusCount:0;
  const rest={transform:'scale(1)',filter:'brightness(1)',easing:'ease-out'};
  const frames=loss?[rest,{transform:host.dataset.feedback==='defense'?'scale(.94)':'scale(.93)',offset:.45},rest]:[
   rest,{transform:`scale(${multiply ? .96 : bonus ? .98 : 1})`,offset:.14,easing:'ease-out'},
   {transform:`scale(${peak})`,filter:`brightness(${burst?1.35:(multiply?1.2:1.12)+.12*progress})${glow}`,
    ...(rune&&{'--rune-ink':rune.color}),offset:.38,easing:'ease-out'},
   {transform:`scale(${1-.035*progress})`,offset:.76},rest
  ];
  digitAnimation?.cancel();
  digitAnimation=animate(number,frames,duration*(loss||kind==='POWER' ? .5 : .6));
 }
 function fit(){
  if(!host||!geometry)return;
  base||=parseFloat(win.getComputedStyle(host).getPropertyValue('--heat-base'))||46;
  const natural=base*scoreHeatVisual(value).scale;
  // Layout dimensions exclude transient WAAPI transforms. Allow for stroke and
  // integer offset rounding. Only shrink the type if the resting text won't fit.
  const room=()=>Math.min((geometry.maxWidth-5)/(number.offsetWidth+.5),(geometry.maxHeight-2)/(number.offsetHeight+.5));
  // Measure the longest integer before starting a count, including the source
  // of a defense reduction. Cinzel can have proportional digits on fallback.
  // Retain a single text node through the whole count. Cache the widest
  // digit at each heat size, also for fallback fonts without tabular figures.
  if(!widths.has(natural)){
   const style=win.getComputedStyle(number);
   const ctx=doc.createElement('canvas').getContext('2d');
   ctx.font=style.fontWeight+' '+natural+'px '+style.fontFamily;
   const tracking=parseFloat(style.letterSpacing)||0;
   widths.set(natural,Math.max(...Array.from('0123456789',n=>ctx.measureText(n).width))+tracking);
  }
  const count=Math.max(String(fromValue).length,String(value).length);
  number.style.width=(count*widths.get(natural)/natural+.05)+'em';
  number.style.fontSize=natural+'px';
  const ratio=room();
  if(ratio<1)number.style.fontSize=Math.max(1,natural*ratio*.96)+'px';
  const limit=Math.max(1,Math.min(1.18,room()));
  if(limit<peakLimit)digitAnimation?.cancel();
  peakLimit=limit;
  delete delta.dataset.below;
  if(delta.textContent){
   const right=number.offsetWidth*limit/2+8;
   const beside=right+delta.offsetWidth<=geometry.maxWidth/2;
   if(beside){
    Object.assign(delta.style,{left:right+'px',top:-(number.offsetHeight+delta.offsetHeight)/2+'px',translate:'none'});
   }else{
    delta.dataset.below='true';
    const height=delta.offsetHeight;
    const top=parseFloat(win.getComputedStyle(label).top)+label.offsetHeight;
    Object.assign(delta.style,{left:'0',top:top+'px',translate:'-50% 0'});
    geometry.y-=height;geometry.maxHeight-=height;host.style.top=geometry.y+'px';
    if(room()<1){
     number.style.fontSize=Math.max(1,parseFloat(number.style.fontSize)*room()*.96)+'px';
     peakLimit=1;
    }
   }
  }
  host.style.setProperty('--heat-number-height',number.offsetHeight+'px');host.style.setProperty('--heat-number-width',number.offsetWidth+'px');
 }
 function position(){if(!host)return;if(!root.isConnected){clear();return;}
  const parent=doc.fullscreenElement??doc.body;if(host.parentNode!==parent)parent.append(host);
  bounds??=availableBounds(root,host.dataset.launched==='true');if(!bounds)return;
  label.style.maxWidth=Math.max(1,bounds.labelMax)+'px';
  delta.style.fontSize='';
  if(delta.offsetWidth>bounds.maxWidth)delta.style.fontSize=Math.max(8,parseFloat(win.getComputedStyle(delta).fontSize)*bounds.maxWidth/delta.offsetWidth*.95)+'px';
  label.style.removeProperty('font-size');
  geometry=reserveLabel(bounds,label);
  // Keep a wrapped boss explanation from squeezing out the power figure.
  if(bounds.portrait&&geometry.maxHeight<26&&label.offsetHeight>25){
   label.style.fontSize='10px';
   geometry=reserveLabel(bounds,label);
  }
  // Exceptionally long explanations may need an extra line in the portrait strip.
  for(let i=0;i<3&&geometry.maxHeight<16&&label.offsetHeight;i++){
   const size=parseFloat(win.getComputedStyle(label).fontSize);
   label.style.fontSize=(size*.95*Math.sqrt(Math.max(.25,1-(16-geometry.maxHeight)/label.offsetHeight)))+'px';
   geometry=reserveLabel(bounds,label);
  }
  Object.assign(host.style,{left:geometry.x+'px',top:geometry.y+'px'});host.dataset.anchor=geometry.portrait?'portrait-guide':'row-top';fit();
 }
 function invalidate(){bounds=null;base=0;widths.clear();position();}
 function viewport(){stopEffects();invalidate();}
 function listen(enabled){
  const method=enabled?'addEventListener':'removeEventListener';
  doc[method]('fullscreenchange',viewport);
  doc[method]('atlas:viewport',viewport);
  doc[method]('visibilitychange',hide);
  doc[method]('scroll',invalidate,true);
  win[method]('resize',viewport);
  win.visualViewport?.[method]('resize',viewport);
  win.visualViewport?.[method]('scroll',invalidate);
  doc.fonts?.[method]('loadingdone',invalidate);
 }
 function hide(){if(doc.hidden)stopEffects();}
 function tier(next,from=next){
  settleCount();fromValue=from;value=next;
  const p=scoreHeatVisual(value);
  Object.assign(host.dataset,{value,heat:p.heat,tier:p.tier,flame:p.flame,whiteHot:p.whiteHot});
  host.style.setProperty('--heat-scale',p.scale);host.style.setProperty('--heat-glow',`${4+p.tier}px`);host.style.setProperty('--heat-color',p.color);host.style.setProperty('--heat-neon',p.glow);
  setDigits(value);
 }
 function embers(state){
  if(staticMode()||state.delta<=0||(!state.burst&&state.value<1000))return;
  const room=runeFxRoom(doc),count=Math.min(room,doc.documentElement.dataset.portable==='true'?2:state.tier>=8?5:3),r=number.getBoundingClientRect();
  for(let i=0;i<count;i++){const n=doc.createElement('i');n.className='combo-particle score-heat-ember';n.setAttribute('aria-hidden','true');n.style.pointerEvents='none';n.style.background=scoreHeatVisual(state.value).glow;n.style.left=(r.left+r.width*(i+1)/(count+1))+'px';n.style.top=(r.bottom-4)+'px';(doc.fullscreenElement??doc.body).append(n);particles.add(n);animate(n,[{opacity:.9,transform:'translateY(0) scale(1)'},{opacity:0,transform:`translate(${i%2?6:-6}px,-${12+state.tier*2}px) scale(.2)`}],380/(settings.speed??1),true);}
 }
 function clear(){heat.reset();stopEffects();observer?.disconnect();observer=null;host?.remove();host=number=label=delta=digits=null;geometry=bounds=null;base=0;widths.clear();root.classList.remove('has-score-overlay');listen(false);}
 return {
  get number(){return number;},get label(){return label;},
  pending(time){return counter!==null||time<=lastCountFrame;},
  begin(id,options={}){
   if(host&&host.dataset.attackId===String(id)&&settings.replaySessionId===options.replaySessionId)return;
   clear();heat.begin(options.replaySessionId??id);settings=options;confirmed=false;
   host=doc.createElement('div');host.className='score-overlay';host.setAttribute('aria-hidden','true');host.inert=true;host.dataset.attackId=id;host.dataset.static=String(!!staticMode());host.dataset.bursts='0';host.style.setProperty('--heat-duration',(800/(options.speed??1))+'ms');
   number=doc.createElement('strong');number.className='score-overlay-number';label=doc.createElement('span');label.className='score-overlay-label';host.append(number,label);(doc.fullscreenElement??doc.body).append(host);root.classList.add('has-score-overlay');
   delta=doc.createElement('span');delta.className='score-overlay-delta';host.append(delta);
   digits=doc.createTextNode('0');number.append(digits);
   listen(true);tier(0);position();
   if(win.ResizeObserver){observer=new win.ResizeObserver(invalidate);for(const n of [root,root.querySelector('.combat-sentence'),root.querySelector('.enemy-area'),root.querySelector('.combat-sentence .word-card')])if(n)observer.observe(n);}
  },
  text(name,next){
   if(!host)return;
   if(name==='score'&&Number(next)!==value){tier(Number(next));fit();}
   if(name==='label'){label.textContent=String(next);label.toggleAttribute('data-hit',/피해|격파/.test(next)&&label.textContent.length<=16);position();}
  },
  score(event,cue=buildScoreCrescendoPlan({scoreTimeline:[event]})[0],detail){
   if(!host||confirmed||stale(cue))return;
   const state=heat.apply({eventId:cue.displayEventKey,before:event.before,after:event.after});
   if(state.duplicate)return;
   digitAnimation?.cancel();
   const feedback=scoreFeedback(event);
   host.dataset.feedback=number.dataset.feedback=feedback.kind;
   const resonance=feedback.kind==='rune'?runeFxProfile(event.sourceId,event):null;
   tier(state.value,event.before);
   const separate=event.operation==='MULTIPLY'||!feedback.amount||!detail?.includes(feedback.amount);
   delta.textContent=state.delta&&detail!=null&&separate
    ?(state.delta>0?'+':'−')+Math.abs(state.delta):'';
   delta.style.setProperty('--delta-color',resonance?.color??feedback.color);
   if(detail!=null){
    const amount=feedback.amount;
    const index=state.delta>0&&event.operation==='MULTIPLY'&&amount?detail.lastIndexOf(amount):-1;
    if(resonance&&detail.includes(resonance.name)){
     label.replaceChildren(runeGlyph(doc,resonance),resonance.name+' ');
     const factor=doc.createElement('b');factor.textContent=amount;label.append(factor);
    }else if(index<0)label.textContent=detail;
    else{
     const factor=doc.createElement('b');factor.textContent=amount;
     label.replaceChildren(detail.slice(0,index),factor,detail.slice(index+amount.length));
    }
    if(resonance&&!label.querySelector('.rune-glyph'))label.prepend(runeGlyph(doc,resonance));
   }
   position();
   if(!host||cue.cueKind==='NEUTRAL')return;
   // Keep the final integer visible even when a slow paint has consumed
   // the period normally available for the intermediate count.
   const remaining=cue.deadline==null?Infinity:cue.deadline-win.performance.now();
   if(cue.actualDurationMs&&!cue.lowBudget&&remaining>50)count(event.before,Math.min(remaining-34,cue.actualDurationMs*.46,(resonance?130:102)/(settings.speed??1)));
   if(state.burst&&!staticMode())host.dataset.bursts=String(Number(host.dataset.bursts)+1);
   pulse(cue,state.burst,resonance);
   if(!cue.lowBudget&&!resonance)embers(state);
  },
  launched(){if(host){host.dataset.launched='true';invalidate();}},
  power(cue){
   if(!host||confirmed||stale(cue)||value<=0)return;
   confirmed=true;settleCount();label.textContent='최종 위력';delta.textContent='';position();pulse(cue);
  },
  charge(duration){
   if(!host||staticMode()||!value)return;
   host.dataset.charging='true';
   digitAnimation?.cancel();
   digitAnimation=animate(number,[{transform:'scale(1)'},{transform:'scale(.8)',offset:.68},{transform:'scale(.92)'}],duration);
   const n=Math.min(settings.lowBudget?4:12,runeFxRoom(doc)),r=number.getBoundingClientRect();
   for(let i=0;i<n;i++){
    const spark=doc.createElement('i');spark.className='combo-particle score-heat-ember';
    spark.style.left=r.left+r.width/2+'px';spark.style.top=r.top+r.height/2+'px';
    spark.style.background=scoreHeatVisual(value).color;
    const a=i*Math.PI*2/n;
    (doc.fullscreenElement??doc.body).append(spark);particles.add(spark);
    animate(spark,[{opacity:0,transform:`translate(${Math.cos(a)*(r.width*.6+12)}px,${Math.sin(a)*r.height*.5}px)`},{opacity:1,offset:.25},{opacity:0,transform:'translate(0,0)'}],duration,true);
   }
  },
  damage(loss,{killed,overkill,prevented,mechanic}){
   if(!host)return;
   host.dataset.damage=String(loss);delete host.dataset.charging;
   const power=value;
   tier(loss);delta.textContent='';
   const protection=prevented>0?'방어 '+prevented:'';
   if(loss||power){
    // The shield break has already had its own full beat. Keep the hit caption
    // short on phones and distinguish the receipt's real loss from overkill.
    label.textContent=[`실제 피해 ${loss}`,!loss&&mechanic,protection,overkill>0?'초과 '+overkill:killed?'격파':''].filter(Boolean).join(' · ');
    label.setAttribute('data-hit','');
   }
   position();
   if(loss>0)pulse({cueKind:'IMPACT',pulsePeak:1.18,actualDurationMs:360/(settings.speed??1)});
  },
  restoreHeat(){
   if(!host)return;
   settleCount();delta.textContent='';
   delete host.dataset.feedback;delete number.dataset.feedback;delete label.dataset.feedback;
   label.style.removeProperty('color');label.style.removeProperty('text-shadow');
  },
  pause(paused){
   if(paused)settleCount();
   if(host)host.dataset.paused=String(paused);
   for(const a of animations)if(paused&&a.playState==='running')a.pause();else if(!paused&&a.playState==='paused')a.play();
  },
  position,clear,
 };
}
