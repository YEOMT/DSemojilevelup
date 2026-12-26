import {crystalOrder} from './bossLabels.js';
import {createBodyDefense} from './bodyDefense.js';
import {bossImage} from './bossAssets.js';
import {monsterViewFor} from './monsterArt.js';

const slots = {
  SVOO_VEIL:['tide_veil'],
  CLAUSE_LINK_SHIELD:['sky_link'],
  EMBER_SCALE_SHIELD:['ember_scale'],
  DUAL_RELATIVE_SEAL:['dual_seal'],
  FATE_FORESIGHT_THREADS:['thread_participle','thread_conditional'],
  FINALE_SURFACE:['surface_plate','surface_plate'],
};

// Stable physical positions. Depleting a row never reflows its survivors.
function activeSlots(m){
  switch(m.id){
    case 'FROST_CRYSTAL_LOCK': return m.crystalsRemaining?crystalOrder(m).slice(-m.crystalsRemaining):[];
    case 'FINALE_SURFACE': return [0,1].slice(2-m.layersRemaining);
    case 'FATE_FORESIGHT_THREADS': return [0,1].filter(i=>!m.threads[i?'COUNTERFACTUAL':'PARTICIPIAL']);
    case 'DUAL_RELATIVE_SEAL': return m.unlocked?[]:[0];
    default: return m.active?[0]:[];
  }
}

const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const px=n=>n+'px';
const center=r=>({x:r.left+r.width/2,y:r.top+r.height/2});
const bodyPoints={
  // Measured on the full, transparent idle and hit canvases respectively.
  ember_scale:[[.28,.60],[.25,.575]],
  dual_seal:[[.84,.53],[.855,.47]],
};

function shell(className){
  const el=document.createElement('div');
  el.className=className;
  el.setAttribute('aria-hidden','true');
  return el;
}

function arc(d){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('preserveAspectRatio','none');
  path.setAttribute('d',d);
  path.setAttribute('pathLength','1');
  path.setAttribute('vector-effect','non-scaling-stroke');
  svg.append(path);
  return svg;
}

// A scale or seal lives *inside* the same fit, breath and recoil transforms
// as the pose itself. Never apply the viewport's monster scale here again.
function placeOnBody(node,reaction,key,size){
  const scale=Number(reaction.parentElement.style.getPropertyValue('--monster-scale'));
  if(!scale)return false;
  for(const [i,pose] of ['idle','hit'].entries()){
    const style=reaction.querySelector('.monster-image[data-source-file$="_'+pose+'.png"]')?.style;
    if(!style?.width)return false;
    const [x,y]=bodyPoints[key][i];
    node.style.setProperty('--'+pose+'-x',px(parseFloat(style.left)+x*parseFloat(style.width)));
    node.style.setProperty('--'+pose+'-y',px(parseFloat(style.top)+y*parseFloat(style.height)));
  }
  node.style.width=node.style.height=px(size/scale);
  return true;
}

// Use the fixed slot as the frame for independent goals, not the breathing pose.
function layout(stage,slot,reaction,key,nodes){
  const actor=monsterViewFor(slot.querySelector('.enemy-avatar'));
  const body=actor?.restingRect()??actor?.visibleRect();
  if(!body?.width)return false;
  const frame=slot.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
  const w=body.width,h=body.height;
  const left=body.left-frame.left,top=body.top-frame.top;
  // In tall layouts the HUD lives near the top. A knot level with the
  // boss's waist can use the full width below it.
  const obstacles=[...stage.querySelectorAll('.enemy-tactics,.mobile-resources,.enemy-info')].map(n=>n.getBoundingClientRect());
  const roomAt=(y,size)=>{
    const line=body.top+y*h;
    let edge=Math.min(body.left-bounds.left,bounds.right-body.left-w);
    for(const rect of obstacles){
      if(!rect.width||rect.bottom<line-size/2||rect.top>line+size/2)continue;
      edge=Math.min(edge,rect.left<body.left+w/2?body.left-rect.right:rect.left-body.left-w);
    }
    return edge-4;
  };
  const position=(node,x,y,size)=>{
    Object.assign(node.style,{left:px(left+w*x),top:px(top+h*y),width:px(size),height:px(size)});
  };
  if(bodyPoints[key]){
    const shield=key==='dual_seal',size=shield?Math.min(48,w*.215):Math.min(36,w*.185);
    return size>=(shield?20:17)&&placeOnBody(nodes[0],reaction,key,size);
  }
  if(key==='frost_core'){
    // Once antlers reach the header, fan the crystals across the
    // lower silhouette. Their indices remain stable as they shatter.
    const size=clamp(Math.floor(h*.108),12,32);
    const step=Math.min(.175*w,size*1.28);
    for(const [i,node] of nodes.entries()){
      const x=i-(nodes.length-1)/2;
      position(node,.5+x*step/w,.91-.016*x*x,size);
    }
    return true;
  }
  if(key==='tide_veil'||key==='sky_link'){
    const tide=key==='tide_veil',node=nodes[0];
    const size=clamp(h*.19,Math.min(28,h*.30),40);
    Object.assign(node.style,{left:px(left),top:px(top),width:px(w),height:px(h)});
    Object.assign(node.querySelector('img').style,{left:tide?'14%':'50%',top:tide?'73%':'65%',width:px(size)});
    node.dataset.simple=String(h<102);
    node.style.setProperty('--rim',px(clamp(roomAt(.6,size),0,5)));
    return true;
  }
  const thread=key==='thread_participle';
  const size=thread?clamp(w*.15,24,32):clamp(w*.17,28,40);
  const room=roomAt(thread ? .52 : .64,size);
  const offset=Math.min(room-size/2,w*(thread ? .075 : .04));
  if(offset<-.27*w)return false;
  nodes.forEach((node,i)=>{
    position(node,i?1+offset/w:-offset/w,thread ? .52 : .64,size);
    const line=node.firstElementChild;
    line.hidden=thread?w<125||offset<0:w<148||room<12;
    // The direction of a thread is independent of the other knot's presence.
    if(thread){
      line.style.width=px(offset+w*(i ? .18 : .255));
      line.style.height=px(h*(i ? .16 : .20));
    }else{
      const pad=i?2:9;
      Object.assign(line.style,{width:px(w+2*pad),height:px(h*(i ? .84 : .94)),
        left:px(size/2-(i?w+offset:-offset)-pad),top:px(size/2-h*(i ? .56 : .61))});
    }
  });
  return true;
}

function makeSlot(key,i){
  const node=shell('boss-arena');
  node.dataset.object=key;
  node.dataset.index=i;
  if(key==='tide_veil')node.append(shell('boss-arena-wave'));
  if(key==='sky_link')node.append(arc('M12 34 Q13 65 50 65 M88 34 Q87 65 50 65'));
  if(key.startsWith('thread_')){
    const line=shell('boss-arena-thread');
    line.append(arc('M0 100 Q29 92 100 0'));
    node.append(line);
  }
  if(key==='surface_plate')node.append(shell('boss-arena-plate'));
  node.append(bossImage(key,'boss-arena-object'));
  return node;
}

function frostOrigin(stage,id){
  const board=stage.closest('.responsive-battle')?.querySelector('.combat-sentence');
  const source=[...board?.querySelectorAll('.word-card')??[]].find(n=>n.dataset.cardId===id);
  if(!source)return null;
  const b=board.getBoundingClientRect(),p=center(source.getBoundingClientRect());
  return p.x>b.left&&p.x<b.right&&p.y>b.top&&p.y<b.bottom?p:null;
}

export function createBossArena(stage,mechanic,{onCompact}={}){
  const keys=mechanic?.id==='FROST_CRYSTAL_LOCK'?crystalOrder(mechanic).map(()=>'frost_core'):slots[mechanic?.id],slot=stage.querySelector('.monster-slot'),reaction=slot?.querySelector('.monster-impact-motion');
  if(!keys||!reaction)return {begin(){},impact(){},sync(){},cleanup(){}};
  const key=keys[0],host=bodyPoints[key]?reaction:slot,nodes=keys.map(makeSlot);
  const animations=new Set(),effects=new Set();
  const icons=new Map();
  const defense=bodyPoints[key]?createBodyDefense(reaction,key,animate):null;
  let active=activeSlots(mechanic),compact=false,disposed=false,speed=1,sources=[];
  function paint(){
    defense?.paint(active.length>0);
    nodes.forEach((n,i)=>{
      if(compact||!active.includes(i))n.remove();
      else if(!n.parentNode)host.append(n);
    });
    onCompact?.(compact?[...new Set(active.map(i=>keys[i]))]:[]);
  }
  function clear(){
    for(const a of animations)a.cancel();
    for(const n of effects)n.remove();
    effects.clear();animations.clear();sources=[];icons.clear();
  }
  function position(){
    if(disposed||!stage.isConnected)return;
    compact=!layout(stage,slot,reaction,key,nodes);
    paint();
  }
  function sync(m,killed=false){
    if(disposed)return;
    clear();
    // An incomplete sentence carries no boss delta. Keep the last committed slots.
    if(killed)active=[];
    else if(m?.id===mechanic.id)active=activeSlots(m);
    paint();
  }
  function animate(node,frames,ms,delay=0,temporary=false){
    const a=node.animate(frames,{duration:ms/speed,delay:delay/speed,easing:'ease-out',fill:'both'});
    animations.add(a);
    if(temporary)effects.add(node);
    a.finished.then(()=>{
      animations.delete(a);a.cancel();
      if(temporary){effects.delete(node);node.remove();}
    },()=>{});
  }
  function trail(from,to,delay){
    if(!from||!to)return;
    const d=Math.hypot(to.x-from.x,to.y-from.y),n=shell('boss-arena-fx frost-trail');
    Object.assign(n.style,{left:px(from.x),top:px(from.y),width:px(d),rotate:Math.atan2(to.y-from.y,to.x-from.x)+'rad'});
    (document.fullscreenElement??document.body).append(n);
    animate(n,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 28%)'},{clipPath:'inset(0 0 0 100%)'}],145,delay,true);
  }
  function begin(r){
    if(disposed)return;
    sync(r.bossStateBefore);
    sources=(r.frostCrystalResult?.eligibleFrostCardIds??[]).map(id=>frostOrigin(stage,id));
    for(const icon of stage.querySelectorAll('.boss-compact-icons img')){
      const rect=icon.getBoundingClientRect();
      if(rect.width)icons.set(icon.dataset.bossAsset,rect);
    }
  }
  function release(i,ordinal){
    const asset=keys[i];
    let copy;
    if(compact){
      const r=icons.get(asset);
      if(!r)return;
      copy=bossImage(asset,'boss-arena-fx');
      Object.assign(copy.style,{left:px(r.left),top:px(r.top),width:px(r.width),height:px(r.height)});
      (document.fullscreenElement??document.body).append(copy);
    }else{
      copy=nodes[i].cloneNode(true);
      copy.classList.add('boss-arena-release');
      host.append(copy);
    }
    const glow={filter:'brightness(1.85)',offset:.25},end={opacity:0};
    if(['dual_seal','tide_veil','sky_link'].includes(asset)){
      // Cut the complete, undistorted artwork at the vertical midpoint.
      for(const dir of [-1,1]){
        const part=dir<0?copy:copy.cloneNode(true);
        if(dir>0)copy.after(part);
        part.style.clipPath=dir<0?'inset(-15% 50% -15% -15%)':'inset(-15% -15% -15% 50%)';
        const travel=asset==='dual_seal'?43:9;
        animate(part,[{opacity:1},glow,{...end,translate:dir*travel+'% '+(asset==='tide_veil'?'11%':'0')}],270,0,true);
      }
    }else if(asset==='ember_scale'){
      animate(copy,[{opacity:1},{...glow,translate:'0 -16%'},{...end,translate:'0 82%',rotate:'17deg'}],300,0,true);
    }else if(asset==='frost_core'){
      const delay=ordinal*48;
      trail(sources[ordinal],center(copy.getBoundingClientRect()),delay);
      animate(copy,[{opacity:compact?0:1},{...glow,scale:'1.24',opacity:1,offset:.42},{...end,scale:'.48'}],230,delay,true);
    }else{
      const thread=asset.startsWith('thread_'),sign=i?1:-1;
      animate(copy,[{opacity:1},{...glow,translate:thread?-sign*24+'% 0':'0 0'},
        {...end,translate:sign*30+'% '+(thread?'0':'22%'),scale:thread?'.35':'.92'}],250,0,true);
    }
  }
  function impact(r,{speed:rate=1,reduced=false}={}){
    if(disposed||r.bossStateAfter?.id!==mechanic.id)return;
    speed=rate||1;
    const next=activeSlots(r.bossStateAfter);
    if(!reduced&&!document.hidden){
      const lost=active.filter(i=>!next.includes(i));
      if(active.length)defense?.impact(r,lost.length>0);
      if(key!=='frost_core'||lost.length===r.frostCrystalResult?.brokenCrystalCount)lost.forEach(release);
      if(!lost.length&&active.length&&r.actualHpLoss>0&&!compact){
        const n=nodes[0];
        if(key==='tide_veil'){
          const ripple=shell('boss-arena-ripple');
          n.append(ripple);
          animate(ripple,[{scale:'.4'},{scale:'1.5',opacity:0}],185,0,true);
        }
        if(key==='sky_link'){
          const path=n.querySelector('path');
          if(n.dataset.simple==='true'){
            animate(n.querySelector('img'),[{filter:'brightness(2)'},{filter:'brightness(1)'}],100);
          }else{
            const streak=path.cloneNode();
            streak.style.cssText='stroke:#fffbdc;stroke-width:3px;stroke-dasharray:.09 .41;opacity:1';
            path.after(streak);
            animate(streak,[{strokeDashoffset:'0'},{strokeDashoffset:'-.41'}],150,0,true);
          }
        }
        if(key==='ember_scale')animate(n.querySelector('img'),[{filter:'brightness(1.7) saturate(2)'},{filter:'brightness(1)'}],100);
      }
    }
    active=r.killed?[]:next;
    paint();
  }
  function cleanup(){
    disposed=true;clear();defense?.cleanup();
    observer.disconnect();
    document.removeEventListener('atlas:viewport',resize);
    nodes.forEach(n=>n.remove());
  }
  function resize(){clear();position();}
  const observer=new ResizeObserver(position);
  observer.observe(slot);observer.observe(stage);
  document.addEventListener('atlas:viewport',resize);
  position();
  return {sync,begin,impact,cleanup};
}
