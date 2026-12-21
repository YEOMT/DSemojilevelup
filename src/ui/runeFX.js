import {runeFxProfile,RUNE_MOTIFS,isRuneScoreEvent,runeEventKey} from './runeFxProfiles.js';
const sessions=new WeakMap(),NS='http://www.w3.org/2000/svg';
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
 if(!node?.isConnected||node.hidden)return null;
 const win=node.ownerDocument.defaultView,r=node.getBoundingClientRect(),v=win.visualViewport;
 let l=Math.max(r.left,v?.offsetLeft??0),t=Math.max(r.top,v?.offsetTop??0),b=Math.min(r.bottom,(v?.offsetTop??0)+(v?.height??win.innerHeight)),right=Math.min(r.right,(v?.offsetLeft??0)+(v?.width??win.innerWidth));
 if(win.getComputedStyle(node).visibility==='hidden')return null;
 for(let p=node.parentElement;p;p=p.parentElement){const s=win.getComputedStyle(p);if(s.display==='none')return null;
  // A display:contents ancestor has no clipping box (portrait HUD).
  if(s.display==='contents')continue;
  const q=p.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(s.overflowX)){l=Math.max(l,q.left);right=Math.min(right,q.right);}if(/auto|scroll|hidden|clip/.test(s.overflowY)){t=Math.max(t,q.top);b=Math.min(b,q.bottom);}}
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
 let arrival=null;
 const retire=n=>{
  if(!n)return;
  for(const a of n.getAnimations({subtree:true}))a.cancel();
  remove(n);
 };
 const land=()=>{for(const n of flightNodes)retire(n);flightNodes.clear();};
 const remove=n=>{nodes.delete(n);n.remove();};
 const clear=()=>{for(const a of animations)a.cancel();animations.clear();for(const n of nodes)n.remove();nodes.clear();flightNodes.clear();arrival=null;};
 const dispose=()=>{clear();doc.removeEventListener('atlas:viewport',clear);doc.removeEventListener('fullscreenchange',clear);doc.removeEventListener('visibilitychange',hide);win.removeEventListener('resize',clear);};
 const hide=()=>{if(doc.hidden)clear();};
 function animate(n,frames,duration=300,{removeAfter=false,delay=0,actual=false}={}){
  if(!n?.animate||staticMode()){if(removeAfter)remove(n);return;}
  let a;
  try{
   a=n.animate(frames,{duration:actual?duration:Math.max(65,duration/(options.speed??1)),delay:actual?delay:delay/(options.speed??1),easing:actual?'linear':'ease-out',fill:actual?'backwards':'none'});
   if(actual&&a.startTime===null&&doc.timeline?.currentTime!=null)a.startTime=doc.timeline.currentTime;
  }catch{a?.cancel();if(removeAfter)remove(n);return;}
  animations.add(a);a.finished.catch(()=>{}).finally(()=>{animations.delete(a);a.cancel();if(removeAfter)remove(n);});
  if(doc.hidden&&options.guided)a.pause();return a;
 }
 function node(kind,p,point,essential=false){
  if(staticMode()||!point||!runeFxRoom(doc,essential))return null;
  const n=kind==='motif'||kind==='trail'?doc.createElementNS(NS,'svg'):doc.createElement('i');n.classList.add('rune-fx-node','rune-fx-'+kind);if(kind==='trail')n.classList.add('rune-flight');n.dataset.runeId=p.id;n.dataset.rarity=p.rarity;n.dataset.level=p.level;n.setAttribute('aria-hidden','true');n.style.setProperty('--rune-fx-color',p.color);n.style.setProperty('--rune-fx-frame',p.frame);n.style.left=point.x+'px';n.style.top=point.y+'px';n.style.pointerEvents='none';(doc.fullscreenElement??doc.body).append(n);nodes.add(n);return n;
 }
 function motif(p,at,{release=false,delay=0}={}){
  const n=node('motif',p,at);if(!n)return;n.setAttribute('viewBox','0 0 32 32');n.style.margin='-18px';n.dataset.motif=p.motif;
  const path=doc.createElementNS(NS,'path');path.setAttribute('d',RUNE_MOTIFS[p.motif]);n.append(path);
  animate(n,[{opacity:0,transform:'scale(.6) rotate(-12deg)'},{opacity:.95,transform:`scale(${p.weight}) rotate(0deg)`,offset:.35},{opacity:0,transform:`scale(${release?1.8:1.25} ) rotate(${release?15:0}deg)`}],release?420:340,{removeAfter:true,delay});return n;
 }
 function trail(p,a,b,duration,actual=false,delay=0){
  if(!a||!b)return;const n=node('trail',p,{x:0,y:0},actual);if(!n)return;
  if(actual)flightNodes.add(n);
  n.style.width='100%';n.style.height='100%';n.dataset.trail=p.trail;
  const dx=b.x-a.x,dy=b.y-a.y,arc=['arc','wave','orbit','split'].includes(p.trail)?Math.min(70,Math.abs(dx)*.18+20):0;
  const paths=p.trail==='split'?[-1,1]:[1];
  for(const side of paths){const path=doc.createElementNS(NS,'path');path.setAttribute('d',`M${a.x} ${a.y} Q${a.x+dx*.5} ${a.y+dy*.5-arc*side} ${b.x} ${b.y}`);path.setAttribute('pathLength','1');path.style.strokeDasharray='.18 .82';if(side<0)path.classList.add('rune-fx-frame');n.append(path);if(p.rarity==='RARE'&&side>0){const frame=path.cloneNode();frame.classList.add('rune-fx-frame');frame.style.strokeDasharray='.05 .95';n.append(frame);animate(frame,[{strokeDashoffset:1,opacity:0},{strokeDashoffset:.45,opacity:1,offset:.45},{strokeDashoffset:0,opacity:0}],duration,{actual,delay});}animate(path,[{strokeDashoffset:1,opacity:0},{strokeDashoffset:.5,opacity:.9,offset:.45},{strokeDashoffset:0,opacity:0}],duration,{actual,delay});}
  animate(n,[{opacity:1},{opacity:0}],duration,{removeAfter:true,actual,delay});
  const spark=node('spark',p,a,actual);if(actual&&spark)flightNodes.add(spark);if(spark)animate(spark,[{transform:'translate(0,0) rotate(45deg)',opacity:.3},{transform:`translate(${dx*.5}px,${dy*.5-arc}px) rotate(135deg) scale(${p.weight})`,opacity:1,offset:.5},{transform:`translate(${dx}px,${dy}px) rotate(225deg) scale(.4)`,opacity:0}],duration,{removeAfter:true,actual,delay});
 }
 function profile(event,rune){return runeFxProfile(event.sourceId,{runeRarity:event.runeRarity??rune?.dataset.rarity,runeLevel:event.runeLevel??rune?.dataset.level});}
 function consume(event,phase,cue){
  if(sessions.get(root)!==state||cue&&cue.replaySessionId!==state.id)return false;
  if(cue&&!['ADD','MULTIPLY'].includes(cue.cueKind))return false;
  const key=cue?.displayEventKey??runeEventKey(event);
  const identified=key&&!event.eventId?{...event,eventId:key}:event;
  if(!isRuneScoreEvent(identified)||state.seen.has(phase+key))return false;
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
  begin(settings={},resolution={}){dispose();options=settings;state=sessions.get(root);const id=settings.replaySessionId??resolution.attackId;if(!state||state.id!==id){state={id,seen:new Set()};sessions.set(root,state);}doc.addEventListener('atlas:viewport',clear);doc.addEventListener('fullscreenchange',clear);doc.addEventListener('visibilitychange',hide);win.addEventListener('resize',clear);release(resolution);},
  awaken(event,cue){if(!consume(event,'awaken',cue))return;const rune=equippedRuneNode(root,event),p=profile(event,rune);if(!p)return;
   const image=rune?.querySelector('.rune-art')??rune,point=runeFxVisibleBox(image);if(point){animate(image,[{filter:'brightness(1)',transform:'scale(1)'},{filter:`brightness(${1.4+p.weight*.25}) drop-shadow(0 0 5px ${p.frame})`,transform:`scale(${1+.10*p.weight})`,offset:.4},{filter:'brightness(1)',transform:'scale(1)'}],240);motif(p,point);}
   const byId=new Map([...root.querySelectorAll('.combat-sentence [data-card-id]')].map(n=>[n.dataset.cardId,n]));
   const cards=[...new Set(event.highlightCardIds??[])].map(id=>byId.get(id));
   const boxes=cards.map(runeFxVisibleBox);
   let previous=null;
   for(const [i,card]of cards.entries()){const box=boxes[i];if(!box)continue;const body=card.querySelector('.card-motion')??card;animate(body,[{boxShadow:'0 0 0 transparent'},{boxShadow:`inset 0 0 0 2px ${p.color}, 0 0 ${5*p.weight}px ${p.color}`,offset:.4},{boxShadow:'0 0 0 transparent'}],320,{delay:Math.min(100,i*14)});if(i<4)motif(p,box,{delay:i*18});if(p.trail==='chain'&&previous)trail(p,previous,box,200);previous=box;}
  },
  transfer(event,{duration=150,delay=0,cue}={}){if(!consume(event,'transfer',cue))return;land();const rune=equippedRuneNode(root,event),p=profile(event,rune);if(!p)return;trail(p,runeFxVisibleBox(rune?.querySelector('.rune-art')??rune),runeFxVisibleBox(score()),duration,true,delay);},
  amplify(event,cue){if(!consume(event,'amplify',cue))return;land();retire(arrival);const rune=equippedRuneNode(root,event),p=profile(event,rune),point=runeFxVisibleBox(score());if(!p||!point)return;
   const wave=node('wave',p,point,true);arrival=wave;if(wave){wave.style.margin='-14px';wave.dataset.operation=event.operation;wave.dataset.before=event.before;wave.dataset.after=event.after;animate(wave,[{opacity:.9,transform:'scale(.3)'},{opacity:0,transform:`scale(${event.operation==='ADD'?1.6:2.5*p.weight})`}],300,{removeAfter:true});}
   const count=Math.min(runeFxRoom(doc),doc.documentElement.dataset.portable==='true'?3:p.rarity==='RARE'?8:4);for(let i=0;i<count;i++){const spark=node('spark',p,point);if(!spark)break;const angle=(i*137.5+(cue?.bonusOrdinal??1)*31)*Math.PI/180,dist=18+p.level*4;animate(spark,[{opacity:.9,transform:'translate(0,0) rotate(45deg)'},{opacity:0,transform:`translate(${Math.cos(angle)*dist}px,${Math.sin(angle)*dist}px) rotate(150deg)`}],320,{removeAfter:true});}
  },
  resource({runeId,instanceId,level,rarity,anchor,anchors=[anchor],property}){
   const p=runeFxProfile(runeId,{runeRarity:rarity,runeLevel:level});if(!p?.resource)return;
   const rune=equippedRuneNode(root,{sourceId:runeId,runeInstanceId:instanceId});
   const point=runeFxVisibleBox(rune?.querySelector('.rune-art')??rune);
   motif(p,point);
   const incremental=['turnLimit','draw','victory'].includes(property);
   anchors.forEach((target,i)=>{
    const at=runeFxVisibleBox(target);if(!at)return;
    if(!incremental){motif(p,at);trail(p,point,at,320);return;}
    if(staticMode()){
     const glow=target.animate?.([{outline:'2px solid '+p.color},{outline:'2px solid transparent'}],{duration:260});
     if(glow){animations.add(glow);glow.finished.catch(()=>{}).finally(()=>animations.delete(glow));}
     return;
    }
    const delay=110+i*75;
    if(point)trail(p,point,at,220,false,delay);
    else motif(p,at,{delay});
    animate(target,[{boxShadow:'0 0 12px 3px '+p.color+',inset 0 0 0 2px '+p.color,filter:'brightness(1.4)'},{boxShadow:'0 0 0 transparent',filter:'brightness(1)'}],185,{delay:point?delay+205:delay});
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
