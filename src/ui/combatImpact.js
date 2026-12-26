import {monsterViewFor} from './monsterArt.js';

const SVG='http://www.w3.org/2000/svg';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
let nextClip=0;
const HUD='.enemy-info,.enemy-tactics,.mobile-resources,.battle-target-guide,.rune-panel,.boss-veil,.portrait-info-band';

// Subtract, rather than XOR, overlapping HUD rectangles: nested HUDs must never
// reopen a masked area. The resulting rectangles are disjoint SVG clip regions.
function subtract(rect,hole){
 const left=Math.max(rect.left,hole.left),right=Math.min(rect.right,hole.right),top=Math.max(rect.top,hole.top),bottom=Math.min(rect.bottom,hole.bottom);
 if(right<=left||bottom<=top)return [rect];
 return [{left:rect.left,top:rect.top,right:rect.right,bottom:top},
  {left:rect.left,top:bottom,right:rect.right,bottom:rect.bottom},
  {left:rect.left,top,right:left,bottom},{left:right,top,right:rect.right,bottom}]
  .filter(r=>r.right-r.left>.5&&r.bottom-r.top>.5);
}

/** Presentation only. All durations are already scaled by the presentation
 * clock. No state callbacks, gameplay RNG, timers, damage labels or HUD motion. */
export function createCombatImpact(root,profile,settings={}){
 const doc=root.ownerDocument,win=doc.defaultView,stage=root.querySelector('.enemy-area'),enemy=root.querySelector('[data-presentation="enemy"]');
 let host=null,clip=null,field=null,geometry=null,phase='idle',alive=true,paused=false,resize=null,scenery=null;
 const animations=new Set(),pausedAnimations=new Set();
 let dedicated=false,lastClip=null;
 const staticMode=()=>!!(settings.effectsOff||settings.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 const valid=()=>alive&&stage?.isConnected&&root.isConnected;
 const defended=()=>profile.kind==='blocked'||profile.kind==='protected';
 const mobile=()=>doc.documentElement.dataset.handheld==='true';
 const shortLandscape=()=>mobile()&&doc.documentElement.dataset.portrait!=='true'&&(win.visualViewport?.height??win.innerHeight)<=340;
 const budget=()=>settings.lowBudget||shortLandscape()?12:mobile()?24:48;
 const canHit=()=>profile.actualHpLoss>0&&profile.kind!=='grammar';
 const clearScenery=()=>{for(const a of scenery?.getAnimations({subtree:true})??[]){a.cancel();animations.delete(a);pausedAnimations.delete(a);}scenery?.remove();scenery=null;};
 const clearEffects=()=>{for(const a of animations)a.cancel();animations.clear();pausedAnimations.clear();field?.replaceChildren();clearScenery();};
 function animate(node,frames,duration,{remove=false,delay=0,easing='cubic-bezier(.15,.7,.25,1)'}={}){
  if(!node||staticMode())return null;
  // A delayed ring must not show its resting CSS opacity before its cue.
  if(delay)node.style.opacity='0';
  const a=node.animate(frames,{duration:Math.max(1,duration),delay,easing,fill:'forwards'});animations.add(a);if(paused){pausedAnimations.add(a);a.pause();}
  if(!paused&&a.startTime===null&&typeof doc.timeline?.currentTime==='number')a.startTime=doc.timeline.currentTime;
  a.finished.catch(()=>{}).finally(()=>{animations.delete(a);pausedAnimations.delete(a);if(remove){a.cancel();node.remove();}});return a;
 }
 function node(name,x,y,size){
  const n=doc.createElement('i');n.className=`combat-impact-${name}`;
  Object.assign(n.style,{left:`${x}px`,top:`${y}px`,width:`${size}px`,height:`${size}px`});field.append(n);return n;
 }
 function ensure(){
  if(!valid()||profile.kind==='grammar')return false;
  if(host)return true;
  host=doc.createElement('div');host.className='combat-impact-stage';host.setAttribute('aria-hidden','true');
  host.dataset.kind=profile.kind;host.dataset.tier=String(profile.tier);host.dataset.static=String(staticMode());host.dataset.phase=phase;
  host.style.setProperty('--impact-color',defended()?'#a9cddd':profile.color??'#ffe9ad');
  const defs=doc.createElementNS(SVG,'svg');defs.setAttribute('class','combat-impact-clip');defs.setAttribute('width','0');defs.setAttribute('height','0');
  const definitions=doc.createElementNS(SVG,'defs');clip=doc.createElementNS(SVG,'clipPath');clip.id=`combat-impact-clip-${++nextClip}`;clip.setAttribute('clipPathUnits','userSpaceOnUse');definitions.append(clip);defs.append(definitions);
  field=doc.createElement('div');field.className='combat-impact-field';host.append(defs,field);stage.append(host);
  host.style.clipPath=`url(#${clip.id})`;
  return true;
 }
 function measure(){
  if(!host||!valid())return false;
  const r=host.getBoundingClientRect();if(!r.width||!r.height){geometry=null;return false;}
  let safe=[{left:0,top:0,right:r.width,bottom:r.height}];
  const excluded=[...root.querySelectorAll(HUD),...doc.querySelectorAll('.score-overlay-number,.score-overlay-label,.score-overlay-delta')];
  for(const item of excluded){
   const style=win.getComputedStyle(item);if(style.visibility==='hidden'||style.display==='none'||Number(style.opacity)===0)continue;
   const h=item.getBoundingClientRect();if(h.width<=0||h.height<=0)continue;
   const hole={left:h.left-r.left-3,top:h.top-r.top-3,right:h.right-r.left+3,bottom:h.bottom-r.top+3};
   safe=safe.flatMap(s=>subtract(s,hole));
  }
  let body=enemy?.getBoundingClientRect(),point=null;
  try{const view=monsterViewFor(enemy);body=view?.visibleRect()??body;point=view?.impactPoint();}catch{/* Image decode can lag the first frame; the fixed slot is the fallback. */}
  body??={left:r.left+r.width/2-20,top:r.top+r.height/2-20,width:40,height:40};
  point??={x:body.left+body.width/2,y:body.top+body.height/2};
  const x=clamp(point.x-r.left,2,r.width-2),y=clamp(point.y-r.top,2,r.height-2);
  const tier=phase==='lunge'||phase==='charge'?profile.tier:profile.bodyTier;
  const radius=Math.min(18+clamp(tier??0,0,6)*5,r.height*.3,Math.max(12,body.width*.42),mobile()?42:78);
  // The origin stays INSIDE the stage, where the pre-existing card attack
  // enters it. The actual body anchor is shared by travel, core and burst.
  const origin={x:clamp(x-Math.min(radius*.25,6),2,r.width-2),y:clamp(y+Math.min(r.height*.34,body.height*.46),y,r.height-6)};
  geometry={x,y,bodyWidth:body.width,bodyHeight:body.height,radius:Math.max(5,radius),origin,width:r.width,height:r.height};
  const key=JSON.stringify(safe);
  if(key!==lastClip){
   clip.replaceChildren(...safe.map(s=>{const rect=doc.createElementNS(SVG,'rect');rect.setAttribute('x',s.left);rect.setAttribute('y',s.top);rect.setAttribute('width',s.right-s.left);rect.setAttribute('height',s.bottom-s.top);return rect;}));
   lastClip=key;
  }
  return true;
 }
 function energy(at,size=1){return node('energy',at.x,at.y,geometry.radius*2*size);}
 function core(){
  if(!geometry||dedicated)return;
  const n=node(defended()?'shield':'core',geometry.x,geometry.y,geometry.radius*(staticMode()?1.3:2));
  if(staticMode())n.classList.add('combat-impact-static');
  return n;
 }
 function shakeScenery(duration){
  const original=root.querySelector('.combat-backdrop');if(!original||!host||staticMode()||!canHit())return;
  const r=host.getBoundingClientRect(),b=original.getBoundingClientRect(),style=win.getComputedStyle(original);
  // Draw the SAME background canvas at the SAME scale and position. Only its
  // pre-existing horizontal overscan may be borrowed; never enlarge/crop it.
  const amount=Math.max(0,Math.min(profile.shake??0,shortLandscape()?2:mobile()?4:8,r.left-b.left,b.right-r.right));
  if(amount<.25||style.backgroundImage==='none')return;
  const layer=doc.createElement('div'),copy=doc.createElement('div');layer.className='combat-impact-scenery-layer';layer.setAttribute('aria-hidden','true');
  layer.style.clipPath=host.style.clipPath;copy.className='combat-impact-scenery';
  Object.assign(copy.style,{left:`${b.left-r.left}px`,top:`${b.top-r.top}px`,width:`${b.width}px`,height:`${b.height}px`});
  for(const key of ['backgroundImage','backgroundSize','backgroundPosition','backgroundRepeat','backgroundColor','backgroundBlendMode','backgroundOrigin','backgroundClip','opacity'])copy.style[key]=style[key];
  layer.append(copy);stage.append(layer);scenery=layer;
  const a=animate(copy,[{transform:'translateX(0)'},{offset:.14,transform:`translateX(${-amount}px)`},{offset:.36,transform:`translateX(${amount*.55}px)`},{offset:.64,transform:`translateX(${-amount*.25}px)`},{transform:'translateX(0)'}],duration*Math.min(1,(shortLandscape()?160:mobile()?200:260)/profile.settle),{easing:'ease-out'});
  a?.finished.then(()=>{if(scenery===layer)clearScenery();},()=>{});
 }
 function start(next){
  if(!ensure())return false;clearEffects();phase=next;host.dataset.phase=next;host.dataset.static=String(staticMode());return measure();
 }
 function reposition(){
  if(!host)return;
  if(!valid()){cleanup();return;}
  const previous=geometry;measure();
  if(previous&&geometry&&['x','y','radius','width','height'].every(key=>Math.abs(previous[key]-geometry[key])<.5)&&Math.abs(previous.origin.x-geometry.origin.x)<.5&&Math.abs(previous.origin.y-geometry.origin.y)<.5)return;
  // Stale WAAPI endpoints must not fly through a relocated HUD after rotation.
  // Keep only a static current-phase cue at freshly measured coordinates.
  clearEffects();if(!geometry)return;
  if(phase==='impact')core();
  else if(!staticMode()&&phase==='lunge')energy(geometry,.45);
 }
 function onVisibility(){if(doc.hidden)clearEffects();else reposition();}
 function cleanup(){
  if(!alive)return;alive=false;clearEffects();host?.remove();host=clip=field=null;geometry=null;resize?.disconnect();
  win.removeEventListener('resize',reposition);win.removeEventListener('pagehide',cleanup);doc.removeEventListener('fullscreenchange',reposition);doc.removeEventListener('atlas:viewport',reposition);doc.removeEventListener('visibilitychange',onVisibility);
  win.visualViewport?.removeEventListener('resize',reposition);
 }
 if(stage){resize=new win.ResizeObserver(()=>{if(host)reposition();});resize.observe(stage);}
 win.addEventListener('resize',reposition);win.addEventListener('pagehide',cleanup);doc.addEventListener('fullscreenchange',reposition);doc.addEventListener('atlas:viewport',reposition);doc.addEventListener('visibilitychange',onVisibility);win.visualViewport?.addEventListener('resize',reposition);
 return {
  // The submitted cards already carry one light from the board. Do not
  // spawn a second charging projectile at the monster's feet.
  charge(duration,breakthrough){
   if(!start('charge')||!breakthrough||staticMode())return;
   // Two transparent facets open along a common fault. Reuse the live
   // monster anchor and the impact layer's existing HUD/score clip.
   const {x,y,height,bodyHeight}=geometry;
   const size=Math.min(124,height*.7,Math.max(46,bodyHeight*.68));
   const split=breakthrough==='BREAK';
   for(const side of [-1,1]){
    const piece=node('fracture',x,y,size),svg=doc.createElementNS(SVG,'svg'),path=doc.createElementNS(SVG,'path');
    svg.setAttribute('viewBox','0 0 64 64');
    path.setAttribute('d','M32 3L'+(32+side*24)+' 12Q'+(32+side*26)+' 45 32 61L37 37L28 32L38 20Z');
    path.setAttribute('fill',split?'#91eeff38':'#98bfff36');
    path.setAttribute('stroke',split?'#d7fbff':'#cadbff');
    path.setAttribute('stroke-width','1.6');
    path.setAttribute('stroke-linejoin','round');
    svg.append(path);piece.append(svg);
    const rest='translate(-50%,-50%)';
    animate(piece,[{opacity:.92,transform:rest},{opacity:1,transform:rest,offset:.18},
     {opacity:0,transform:rest+' translateX('+side*(split?47:20)+'%) rotate('+side*(split?22:9)+'deg)'}],
     duration,{easing:'ease-out',remove:true});
   }
  },
  lunge(duration){
   if(!start('lunge')||staticMode()||profile.power<=0)return;
   const n=energy(geometry.origin,.55),dx=geometry.x-geometry.origin.x,dy=geometry.y-geometry.origin.y;
   animate(n,[{opacity:0},{opacity:0,offset:.67,transform:'translate(-50%,-50%) scale(.5)'},{opacity:.85,transform:`translate(-50%,-50%) translate(${dx}px,${dy}px) scale(.7,1.45)`}],duration,{easing:'linear'});
   const trail=node('trail',geometry.origin.x,geometry.origin.y,geometry.radius*.55);
   animate(trail,[{opacity:0,transform:'translate(-50%,-50%) scale(.6,1)'},{opacity:0,offset:.54},{opacity:.65,offset:.8},{opacity:.15,transform:`translate(-50%,-50%) translate(${dx}px,${dy*.9}px) scale(.5,3.2)`}],duration,{easing:'ease-in'});
  },
  impact(options={}){
   // The current clock supplies its own collision, including break fragments.
   // Suppress the generic flash on blocked attacks and viewport re-measures too.
   dedicated=!!options.dedicated||enemy?.dataset.monsterCoreState!==undefined;
   if(!start('impact'))return;
   if(canHit()||defended())core();
   // Deliberately no animation/timer here. The existing IMPACT clock holds
   // both the collision core and the real monster pose until recoil().
  },
  recoil(duration){
   if(!start('recoil'))return;
   if(staticMode()){if(canHit()||defended())core();return;}
   if(!canHit()&&!defended())return;
   shakeScenery(duration);
   const scale=duration/profile.settle;
   const n=core(),tail=Math.min(duration,(shortLandscape()?230:mobile()?320:430)*scale);
   const flare=profile.bodyTier===6?280:Math.max(100,profile.flash*2);
   animate(n,[{opacity:defended() ? .65 : .9,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:`translate(-50%,-50%) scale(${defended()?1.45:2.1})`}],Math.min(tail,flare*scale),{remove:true});
   if(defended())return;
   const count=Math.min(budget(),Math.max(0,profile.particles??0));host.dataset.particles=String(count);
   // Spend part of the existing particle budget on the trailing dissolve.
   // Deterministic offsets are independent of the expedition RNG.
   const motes=profile.killed?Math.min(mobile()?8:14,Math.ceil(count/3)):0;
   for(let i=0;i<motes;i++){
    const angle=i*2.3999632297,dx=Math.cos(angle)*geometry.bodyWidth*.32,dy=Math.sin(angle)*geometry.bodyHeight*.33;
    const mote=node('particle',geometry.x+dx,geometry.y+dy,2.5+i%3);
    const rise=Math.min(geometry.bodyHeight*.35,36)*(1+(i%4)*.2);
    const drift=(i%2?-1:1)*rise*.38;
    animate(mote,[
     {opacity:0,transform:'translate(-50%,-50%) scale(.4)'},
     {opacity:0,offset:.25+(i%5)*.055},
     {opacity:1,offset:.53+(i%4)*.06,transform:'translate(-50%,-50%) scale(1)'},
     {opacity:0,transform:`translate(-50%,-50%) translate(${drift}px,${-rise}px) scale(.32)`}
    ],duration,{remove:true,easing:'linear'});
   }
   const spread=Math.min(geometry.radius*(2.1+profile.bodyTier*.1),geometry.height*.56,mobile()?86:150);
   const streaks=profile.bodyTier>=5?Math.floor((count-motes)/3):0;
   for(let i=0;i<count-motes;i++){
    // Golden-angle sampling is deterministic and never consumes game RNG.
    const angle=i*2.3999632297,speed=.5+(i%7)/12,dx=Math.cos(angle)*spread*speed,dy=Math.sin(angle)*spread*speed;
    const size=i%6===0?4.5:2+(i%3)*.65,p=node('particle',geometry.x,geometry.y,size);
    if(i<streaks){
     // Divert one third of the burst to thin sparks as the body springs back.
     const delay=duration*(.18+(i%4)*.025);
     const ray=t=>`translate(-50%,-50%) translate(${dx*t}px,${dy*t}px) rotate(${angle}rad)`;
     p.classList.add('combat-impact-streak');
     animate(p,[{opacity:0,transform:ray(.1)},{opacity:.95,offset:.24,transform:ray(.65)+' scale(3,.48)'},{opacity:0,transform:ray(1.24)+' scale(1.4,.25)'}],Math.min(tail,duration-delay),{delay,remove:true,easing:'ease-out'});
     continue;
    }
    animate(p,[{opacity:1,transform:'translate(-50%,-50%) scale(1)'},{opacity:.8,offset:.25},{opacity:0,transform:`translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${i*31}deg) scale(.25)`}],tail*(.7+(i%4)*.1),{remove:true});
   }
   if(profile.actualHpLoss>=300){
    const rings=profile.actualHpLoss>=5000?2:1;host.dataset.shockwaves=String(rings);
    for(let i=0;i<rings;i++){
     const ring=node('wave',geometry.x,geometry.y,geometry.radius*1.3);
     const delay=i*Math.round(72*scale);
     animate(ring,[{opacity:i ? .67 : .85,transform:'translate(-50%,-50%) scale(.45)'},{opacity:0,transform:`translate(-50%,-50%) scale(${(spread/geometry.radius)*(i ? .8 : 1.2)})`}],tail-delay,{delay,remove:true,easing:'ease-out'});
    }
   }
  },
  pause(value){paused=!!value;if(host)host.dataset.paused=String(paused);if(paused){for(const a of animations)if(a.playState==='running'||a.pending){pausedAnimations.add(a);a.pause();}}else{for(const a of pausedAnimations)if(a.playState==='paused')a.play();pausedAnimations.clear();}},
  cleanup,
 };
}
