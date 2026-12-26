import {runeFxProfile,RUNE_MOTIFS,isRuneScoreEvent,runeEventKey} from './runeFxProfiles.js';
const sessions=new WeakMap(),NS='http://www.w3.org/2000/svg';
export function runeGlyph(doc,p){
 const glyph=doc.createElementNS(NS,'svg'),path=doc.createElementNS(NS,'path');
 glyph.setAttribute('viewBox','0 0 32 32');glyph.dataset.motif=p.motif;
 glyph.setAttribute('aria-hidden','true');glyph.classList.add('rune-glyph');
 glyph.style.setProperty('--rune-fx-color',p.color);glyph.style.setProperty('--rune-fx-core',p.core);
 path.setAttribute('d',RUNE_MOTIFS[p.motif]);glyph.append(path);return glyph;
}
export function runeFxBudget(doc){const win=doc.defaultView;return doc.documentElement.dataset.portable==='true'||win.innerWidth<940||win.matchMedia?.('(pointer: coarse)').matches?24:48;}
// Optional sparks and flourishes must leave room for the current arrival wave
// and the next rune's path + moving light even on a 24-node mobile budget.
export function runeFxRoom(doc,essential=false){
 return Math.max(0,runeFxBudget(doc)-doc.querySelectorAll('.rune-fx-node,.combo-particle').length-(essential?0:3));
}
export function equippedRuneNode(root,event){
 const nodes=[...root.querySelectorAll('.rune-slot[data-rune-id]')];
 return event.runeInstanceId?nodes.find(n=>n.dataset.runeInstanceId===event.runeInstanceId&&n.dataset.runeId===event.sourceId):nodes.find(n=>n.dataset.runeId===event.sourceId);
}
/** Clip against the viewport and actual scrollers; never invent an offscreen origin. */
export function runeFxVisibleBox(node){
 return visibleBox(node);
}
function visibleBox(node,clips){
 if(!node?.isConnected||node.hidden)return null;
 const win=node.ownerDocument.defaultView,r=node.getBoundingClientRect(),v=win.visualViewport;
 let l=Math.max(r.left,v?.offsetLeft??0),t=Math.max(r.top,v?.offsetTop??0),b=Math.min(r.bottom,(v?.offsetTop??0)+(v?.height??win.innerHeight)),right=Math.min(r.right,(v?.offsetLeft??0)+(v?.width??win.innerWidth));
 if(win.getComputedStyle(node).visibility==='hidden')return null;
 for(let p=node.parentElement;p;p=p.parentElement){
  let clip=clips?.get(p);
  if(!clip){
   const s=win.getComputedStyle(p);if(s.display==='none')return null;
   // A display:contents ancestor has no clipping box (portrait HUD).
   const x=s.display!=='contents'&&/auto|scroll|hidden|clip/.test(s.overflowX);
   const y=s.display!=='contents'&&/auto|scroll|hidden|clip/.test(s.overflowY);
   clip={x,y,q:(x||y)&&p.getBoundingClientRect()};
   clips?.set(p,clip);
  }
  if(clip.x){l=Math.max(l,clip.q.left);right=Math.min(right,clip.q.right);}
  if(clip.y){t=Math.max(t,clip.q.top);b=Math.min(b,clip.q.bottom);}
 }
 return r.width&&r.height&&right>l&&b>t?{x:(l+right)/2,y:(t+b)/2,width:right-l,height:b-t}:null;
}
export function releasedRuneForAttack(resolution){
 if(!resolution?.deepRelease?.unsealedNow)return null;
 return resolution.bossStateAfter?.releaseReceipts?.find(r=>r.attackId===resolution.attackId&&r.runeInstanceId===resolution.deepRelease.releasedRuneInstanceId)??null;
}
/** All effects consume committed evidence. No gameplay calls, RNG, timers or extra timeline steps. */
export function createRuneEffects(root,{score=()=>null,audio}={}){
 const doc=root.ownerDocument,win=doc.defaultView;let options={},nodes=new Set(),animations=new Set(),state={seen:new Set()};
 const staticMode=()=>options.effectsOff||options.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const flightNodes=new Set();
 let arrival=null,slots=[],cardsById=new Map(),launch=null;
 const slot=event=>slots.find(n=>n.dataset.runeId===event.sourceId&&(!event.runeInstanceId||n.dataset.runeInstanceId===event.runeInstanceId));
 const indexBoard=()=>{
  slots=[...root.querySelectorAll('.rune-slot[data-rune-id]')];
  cardsById=new Map([...root.querySelectorAll('.combat-sentence [data-card-id]')].map(n=>[n.dataset.cardId,n]));
  launch=null;
 };
 const retire=n=>{
  if(!n)return;
  for(const a of n.getAnimations({subtree:true}))a.cancel();
  remove(n);
 };
 const land=()=>{for(const n of flightNodes)retire(n);flightNodes.clear();};
 const remove=n=>{nodes.delete(n);n.remove();};
 const clear=()=>{for(const a of animations)a.cancel();animations.clear();for(const n of nodes)n.remove();nodes.clear();flightNodes.clear();arrival=launch=null;};
 function refresh(){
  const previous=launch;
  clear();indexBoard();
  // A rotating screen can move both ends while the rune is in flight.
  // Keep the same absolute arrival, with no second awakening or sound.
  if(previous?.arrivalAt==null||!previous.duration||doc.hidden)return;
  launch=previous;
  const rune=slot(launch.event);
  const from=runeFxVisibleBox(rune?.querySelector('.rune-art')??rune)
   ??runeFxVisibleBox(root.querySelector('.rune-title-action'))??runeFxVisibleBox(root.querySelector('.rune-panel'));
  trail(launch.profile,from,runeFxVisibleBox(score()),launch.duration,true,launch.delay);
 }
 const listen=add=>{
  const method=add?'addEventListener':'removeEventListener';
  doc[method]('atlas:viewport',refresh);
  doc[method]('fullscreenchange',refresh);
  doc[method]('visibilitychange',hide);
  doc[method]('scroll',refresh,true);
  doc.fonts?.[method]('loadingdone',refresh);
  win[method]('resize',refresh);
  win.visualViewport?.[method]('resize',refresh);
  win.visualViewport?.[method]('scroll',refresh);
 };
 const dispose=()=>{clear();listen(false);slots=[];cardsById.clear();};
 const hide=()=>{if(doc.hidden)clear();};
 function animate(n,frames,duration=300,{removeAfter=false,delay=0,actual=false}={}){
  if(!n?.animate||staticMode()){if(removeAfter)remove(n);return;}
  let a;
  try{
   a=n.animate(frames,{duration:actual?duration:Math.max(65,duration/(options.speed??1)),delay:actual?delay:delay/(options.speed??1),easing:actual?'linear':'ease-out',fill:actual?'both':removeAfter?'backwards':'none'});
   if(actual&&doc.timeline?.currentTime!=null)a.startTime=launch?.arrivalAt!=null?launch.arrivalAt-delay-duration:doc.timeline.currentTime;
  }catch{a?.cancel();if(removeAfter)remove(n);return;}
  // A late frame must still have a carrier to hand to the arrival wave.
  // Only land() / clear() retire an active transfer.
  animations.add(a);a.finished.catch(()=>{}).finally(()=>{animations.delete(a);if(!actual){a.cancel();if(removeAfter)remove(n);}});
  if(doc.hidden&&options.guided)a.pause();return a;
 }
 function node(kind,p,point,essential=false){
  if(staticMode()||!point||!runeFxRoom(doc,essential))return null;
  const n=kind==='motif'?runeGlyph(doc,p):kind==='trail'||kind==='wave'?doc.createElementNS(NS,'svg'):doc.createElement('i');
  n.classList.add('rune-fx-node','rune-fx-'+kind);
  n.dataset.runeId=p.id;n.dataset.rarity=p.rarity;n.dataset.level=p.level;
  n.setAttribute('aria-hidden','true');n.style.setProperty('--rune-fx-color',p.color);n.style.setProperty('--rune-fx-core',p.core);
  n.style.left=point.x+'px';n.style.top=point.y+'px';n.style.pointerEvents='none';
  (doc.fullscreenElement??doc.body).append(n);nodes.add(n);return n;
 }
 function motif(p,at,{release=false,delay=0}={}){
  const n=node('motif',p,at);if(!n)return;n.style.margin='-18px';
  animate(n,[{opacity:0,transform:'scale(.6) rotate(-12deg)'},{opacity:.95,transform:`scale(${p.weight}) rotate(0deg)`,offset:.35},{opacity:0,transform:`scale(${release?1.8:1.25} ) rotate(${release?15:0}deg)`}],release?420:340,{removeAfter:true,delay});return n;
 }
 // Decorations borrow the existing 150ms lead. Only visible, submitted
 // evidence can be an origin. Neither a hidden row nor a stale slot flies.
 function evidenceLight(p,event,boxes,clips,delay){
  const first=boxes.find(Boolean);
  if(!first)return;
  if(p.motif==='petals'){
   const petal=node('petal',p,first);
   if(petal)animate(petal,[{opacity:0,transform:'scale(.45)'},
    {opacity:1,transform:'translate(5px,-9px) rotate(32deg)',offset:.35},
    {opacity:0,transform:'translate(-7px,-28px) rotate(-28deg)'}],280,{removeAfter:true,delay});
  }else if(p.motif==='crescent'){
   const main=event.runeMainCardIds?.map(id=>visibleBox(cardsById.get(id),clips)).find(Boolean);
   if(main)trail(p,first,main,150,false,delay);
  }else if(p.motif==='prism'&&launch.target){
   const seen=new Set();
   for(const ids of Object.values(event.runeFamilyCards??{}).slice(0,4)){
    const origin=ids.find(id=>!seen.has(id)&&visibleBox(cardsById.get(id),clips));
    if(!origin)continue;
    seen.add(origin);
    const point=visibleBox(cardsById.get(origin),clips),light=node('ray',p,point);
    if(light)animate(light,[{opacity:0},{opacity:1,offset:.2},
     {opacity:.75,transform:'translate('+(launch.target.x-point.x)+'px,'+(launch.target.y-point.y)+'px) scale(.5)'}],
     150,{removeAfter:true,delay});
   }
  }else if(p.motif==='wind'&&event.runeOrdinal>1){
   const previous=visibleBox(cardsById.get(state.adverb),clips);
   if(previous)trail(p,previous,first,150,false,delay);
  }
  if(p.motif==='wind')state.adverb=event.highlightCardIds?.[boxes.indexOf(first)];
 }
 function trail(p,a,b,duration,actual=false,delay=0){
  if(!a||!b)return;const n=node('trail',p,{x:0,y:0},actual);if(!n)return;
  if(actual){flightNodes.add(n);n.classList.add('rune-flight');}
  n.dataset.trail=p.trail;
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.hypot(dx,dy)),arc=Math.min(40,len*.16);
  const pad=arc+12,left=Math.min(a.x,b.x)-pad,top=Math.min(a.y,b.y)-pad;
  const width=Math.abs(dx)+2*pad,height=Math.abs(dy)+2*pad;
  Object.assign(n.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px',filter:'none'});
  n.setAttribute('viewBox',[left,top,width,height].join(' '));
  const paths=['split','gather'].includes(p.trail)?[1,-1]:p.trail==='fan'?[0,1,-1]:[1];
  let motion;
  for(const side of paths){
   const path=doc.createElementNS(NS,'path');
   // Sample the centreline once for both the coloured stroke and moving glyph.
   const points=Array.from({length:17},(_,i)=>{
    const t=i/16,s=Math.sin(t*Math.PI),s2=Math.sin(t*Math.PI*2);
    const bend=({arc:s,split:side*s,wave:s2*.56,orbit:s2,halo:s*s,fan:side*s*.65,gather:side*s*(1-t)})[p.trail]??0;
    return {x:dx*t+dy/len*arc*bend,y:dy*t-dx/len*arc*bend,offset:t};
   });
   motion??=points;
   path.setAttribute('d',points.map(({x,y},i)=>(i?'L':'M')+(a.x+x)+' '+(a.y+y)).join(' '));
   path.setAttribute('pathLength','1');path.style.strokeWidth=String(2.3*p.weight);
   path.style.strokeDasharray='.38 1';n.append(path);
   animate(path,[{strokeDashoffset:.38},{strokeDashoffset:-.62}],duration,{actual,delay});
   if(p.trail==='chain'){
    const links=path.cloneNode();links.classList.add('rune-fx-links');links.style.strokeDasharray='.01 .055';
    links.style.strokeWidth=String(5*p.weight);n.append(links);
    animate(links,[{strokeDashoffset:.13},{strokeDashoffset:0}],duration,{actual,delay});
   }
  }
  animate(n,[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.91},{opacity:.6}],duration,{removeAfter:true,actual,delay});
  const spark=node('spark',p,a,actual);if(!spark)return;
  if(actual)flightNodes.add(spark);
  if(actual||p.resource||p.motif==='crescent'){spark.classList.add('rune-fx-carrier');spark.append(runeGlyph(doc,p));}
  animate(spark,motion.map(({x,y,offset:t})=>({
   transform:`translate(${x}px,${y}px) scale(${p.weight*(.6+.36*Math.sin(t*Math.PI))})`,
   opacity:Math.min(t*12,1),offset:t
  })),duration,{removeAfter:true,actual,delay});
 }
 function profile(event,rune){return runeFxProfile(event.sourceId,{runeRarity:event.runeRarity??rune?.dataset.rarity,runeLevel:event.runeLevel??rune?.dataset.level});}
 function consume(event,phase,cue){
  if(sessions.get(root)!==state||cue&&cue.replaySessionId!==state.id)return false;
  if(cue&&!['ADD','MULTIPLY'].includes(cue.cueKind))return false;
  const key=cue?.displayEventKey??runeEventKey(event);
  const identified=key&&!event.eventId?{...event,eventId:key}:event;
  if(!isRuneScoreEvent(identified)||state.seen.has(phase+key)||slot(event)?.classList.contains('rune-sealed'))return false;
  state.seen.add(phase+key);return true;
 }
 function release(resolution){
  const receipt=releasedRuneForAttack(resolution);if(!receipt||state.seen.has('release'+receipt.attackId))return;
  state.seen.add('release'+receipt.attackId);const rune=[...root.querySelectorAll('.rune-slot')].find(n=>n.dataset.runeInstanceId===receipt.runeInstanceId);if(!rune)return;
  rune.classList.remove('rune-sealed');const label=rune.querySelector('.rune-seal-label');if(label)label.textContent='봉인 해제';
  const chain=rune.querySelector('.rune-shackle');
  if(chain){
   if(staticMode()||doc.hidden||!runeFxVisibleBox(chain))chain.remove();
   else for(const side of [-1,1]){
    const part=side<0?chain.cloneNode():chain;
    if(part!==chain)chain.after(part);
    part.style.clipPath=side<0?'inset(0 50% 0 0)':'inset(0 0 0 50%)';
    nodes.add(part);
    animate(part,[{transform:'none',opacity:1},{transform:`translate(${side*35}%,58%) rotate(${side*20}deg)`,opacity:0}],240,{removeAfter:true});
   }
  }
  const p=profile({sourceId:rune.dataset.runeId},rune);if(!p)return;motif(p,runeFxVisibleBox(rune.querySelector('.rune-art')??rune),{release:true});audio?.playRune?.({...p,kind:'release',step:0,replaySessionId:options.replaySessionId});
 }
 return {
  begin(settings={},resolution={}){
   dispose();options=settings;indexBoard();state=sessions.get(root);
   const id=settings.replaySessionId??resolution.attackId;
   if(!state||state.id!==id){state={id,seen:new Set()};sessions.set(root,state);}
   listen(true);release(resolution);
  },
  awaken(event,cue){if(!consume(event,'awaken',cue))return;const rune=slot(event),p=profile(event,rune);if(!p)return;
   const delay=(cue?.launchDelayMs??0)*(options.speed??1);
   const clips=new Map();
   const image=rune?.querySelector('.rune-art')??rune,point=visibleBox(image,clips);
   launch={event,point,target:visibleBox(score(),clips),arrivalAt:cue?.arrivalAt};
   const cards=cue?.lowBudget?[]:[...new Set(event.highlightCardIds??[])].map(id=>cardsById.get(id));
   const boxes=cards.map(n=>visibleBox(n,clips));
   if(point){animate(image,[{filter:'brightness(1)',transform:'scale(1)'},{filter:`brightness(1.25) drop-shadow(0 0 6px ${p.color})`,transform:`scale(${1+.10*p.weight})`,offset:.4},{filter:'brightness(1)',transform:'scale(1)'}],240,{delay});motif(p,point,{delay});}
   if(cue?.lowBudget)return;
   if(['petals','prism','crescent','wind'].includes(p.motif)){
    evidenceLight(p,event,boxes,clips,delay);
    if(p.motif!=='wind')return;
   }
   if(p.motif==='check'&&event.runeCount)return;
   let previous=null;
   for(const [i,card]of cards.entries()){const box=boxes[i];if(!box)continue;const body=card.querySelector('.card-motion')??card;animate(body,[{boxShadow:'0 0 0 transparent'},{boxShadow:`inset 0 0 0 2px ${p.color}, 0 0 ${5*p.weight}px ${p.color}`,offset:.4},{boxShadow:'0 0 0 transparent'}],260,{delay:delay+Math.min(70,i*12)});if(i<4)motif(p,box,{delay:delay+i*15});if(p.trail==='chain'&&previous)trail(p,previous,box,200,false,delay);previous=box;}
  },
  transfer(event,{duration=150,delay=0,cue}={}){
   if(!consume(event,'transfer',cue))return;land();
   const rune=slot(event),p=profile(event,rune);if(!p)return;
   if(launch?.event!==event)launch=null;
   if(launch)Object.assign(launch,{profile:p,duration,delay});
   const from=launch?.point??runeFxVisibleBox(rune?.querySelector('.rune-art')??rune)
    ??runeFxVisibleBox(root.querySelector('.rune-title-action'))??runeFxVisibleBox(root.querySelector('.rune-panel'));
   trail(p,from,launch?.target??runeFxVisibleBox(score()),duration,true,delay);
  },
  amplify(event,cue){
   const displayEventKey=cue?.displayEventKey??runeEventKey(event);
   if(arrival&&arrival.dataset.displayEventKey!==displayEventKey&&(!cue||cue.replaySessionId===state.id)){
    retire(arrival);arrival=null;
   }
   if(!consume(event,'amplify',cue))return;
   land();launch=null;
   const p=profile(event,slot(event)),point=runeFxVisibleBox(score());
   if(!p||!point)return;
   const wave=node('wave',p,point,true);if(!wave)return;
   arrival=wave;
   const {width:w,height:h}=point,add=event.operation==='ADD',low=cue?.lowBudget||options.lowBudget;
   Object.assign(wave.style,{marginLeft:-w/2+'px',marginTop:-h/2+'px',width:w+'px',height:h+'px'});
   Object.assign(wave.dataset,{eventId:event.eventId??displayEventKey,displayEventKey,operation:event.operation,before:event.before,after:event.after});
   // One painted path per arrival. Leave the digits and the adjacent delta
   // clear, and keep the only transform of the number in scoreOverlay.pulse.
   const path=doc.createElementNS(NS,'path');
   if(add){
    const count=low?3:3+p.level;
    path.setAttribute('d',Array.from({length:count},(_,i)=>{
     const x=w*(i/(count-1)*1.12-.06),y=h*(.84-.13*(i*3%5));
     return `M${x} ${y}l1 -${2+i%3}`;
    }).join(''));
   }else{
    const reach=Math.min(20,h*.46),gap=w*.1+2;
    path.setAttribute('d',[-1,1].map(side=>{
     const x=(side<0?0:w)+side*(gap+reach);
     return `M${x} 0q${-side*reach*1.85} ${h*.35} 0 ${h*.31}`;
    }).join(''));
   }
   wave.append(path);
   if(p.motif==='prism'){
    const tier=Math.max(2,Math.min(4,event.runeCount??2));
    wave.dataset.families=String(tier);
    path.style.strokeWidth=String(1.8+(tier-2)*.65);
    if(!low)wave.style.filter='brightness('+(1+(tier-2)*.24)+') drop-shadow(0 0 '+tier*2+'px '+p.color+')';
   }
   if(p.motif==='wind'&&p.level===3&&event.runeCount&&event.runeOrdinal===event.runeCount){
    wave.dataset.lastAdverb='true';path.style.strokeWidth='3.2';
    if(!low)wave.style.filter='brightness(1.45) drop-shadow(0 0 7px '+p.color+')';
   }
   if(low)wave.style.filter='none';
   const end=add?`translateY(${-h*.88}px)`:'scaleX(1.36)';
   animate(wave,[{opacity:.95,transform:'none'},{opacity:1,offset:.38},{opacity:0,transform:end}],300,{removeAfter:true});
  },
  resource({runeId,instanceId,level,rarity,anchor,anchors=[anchor],property,delta}){
   const p=runeFxProfile(runeId,{runeRarity:rarity,runeLevel:level});if(!p?.resource)return;
   const rune=equippedRuneNode(root,{sourceId:runeId,runeInstanceId:instanceId});
   if(!anchors.length||delta<=0||rune?.classList.contains('rune-sealed')||property==='victory'&&p.level<2)return;
   const point=runeFxVisibleBox(rune?.querySelector('.rune-art')??rune);
   motif(p,point);
   const incremental=['turnLimit','draw','victory'].includes(property);
   anchors.forEach((target,i)=>{
    const at=runeFxVisibleBox(target);if(!at)return;
    if(staticMode()){
     const glow=target.animate?.([{outline:'2px solid '+p.color},{outline:'2px solid transparent'}],{duration:260});
     if(glow){animations.add(glow);glow.finished.catch(()=>{}).finally(()=>animations.delete(glow));}
     return;
    }
    if(!incremental){motif(p,at);trail(p,point,at,320);return;}
    const delay=110+i*75;
    const dialog=target.closest('dialog[open]');
    if(point&&!dialog)trail(p,point,at,220,false,delay);
    else{
     const glyph=motif(p,at,{delay});
     if(dialog&&glyph)dialog.append(glyph);
    }
    animate(target,[{boxShadow:'0 0 12px 3px '+p.color+',inset 0 0 0 2px '+p.color},{boxShadow:'0 0 0 transparent'}],185,{delay:point&&!dialog?delay+205:delay});
   });
   audio?.playRune?.({...p,kind:'resource',count:anchors.length,victory:property==='victory',speed:options.speed});
  },
  pause(paused){for(const a of animations)paused?a.pause():a.play();},
  clear:dispose,
  get active(){return nodes.size;},
 };
}
/** Root calls this only for an actual successful battle-start transition, not render/load. */
export function playResourceRune(root,event,options={}){const fx=createRuneEffects(root,{audio:options.audio});fx.begin(options,{attackId:'resource:'+(options.battleKey??'entry')+':'+event.instanceId});fx.resource(event);let timer;const cleanup=()=>{clearTimeout(timer);fx.clear();};timer=setTimeout(cleanup,700/(options.speed??1));return cleanup;}
