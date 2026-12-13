import {runeArt} from './runeArt.js';
import {bossImage} from './bossAssets.js';
import {el,button,modal} from './dom.js';
import {runeForVersion,runesForVersion} from '../data/runes.js';
import {comboEligibility} from '../engine/comboEligibility.js';
import {runeDescription,runeCondition,runeValue} from './models.js';
import {installInputGuard,inputRevision} from './inputGuard.js';
const requiredPack={'rune.svoo':'pack.svoo','rune.past':'pack.time.past','rune.progressive':'pack.time.progressive','rune.svoc':'pack.svoc.basic','rune.presentPerfect':'pack.time.perfect','rune.clauseLink':'pack.clauseLink','rune.infinitive':'pack.infinitive','rune.gerund':'pack.gerund','rune.passive':'pack.passive','rune.relative':'pack.relative','rune.unrealPresent':'pack.corridor'};
const grammarNames={svoo:'4형식',svoc:'5형식',past:'과거 시제',progressive:'진행형',presentPerfect:'현재완료',clauseLink:'절 연결',infinitive:'to부정사',gerund:'동명사',passive:'수동태',relative:'관계절',unrealPresent:'가정법 과거'};
export function runeReadiness(id,run){
 if(!requiredPack[id]||!run?.eligibility||comboEligibility(run).unlocks.includes(requiredPack[id]))return '';
 const name=grammarNames[id.slice(5)];
 return name+(['4형식','5형식','진행형','절 연결','관계절'].includes(name)?'을':'를')+' 배우면 발동합니다.';
}
export function runeNotice(id,run){
 const message=runeReadiness(id,run);
 return message?el('small',{text:message}):null;
}
function levels(rune,version){
 return [1,2,3].map(level=>el('p',{text:'Lv.'+level+' · '+runeValue(rune,level,version)}));
}
export function runeCatalogBody(run,unlocks=[]){
  const version=run?.version??'0.10.2';
  const owned=Object.values(run?.runes?.instances??{});
  return el('div',{class:'dictionary-grid'},runesForVersion(version).map(r=>{
    const equipped=owned.find(instance=>instance.runeId===r.id);
    const status=equipped?`보유 · Lv.${equipped.level}`:run?.runes?'미보유':unlocks.includes(r.id)?'해금됨':null;
    return el('article',{class:'dictionary-entry rune-catalog-entry',dataset:{runeId:r.id,rarity:r.rarity}},
      runeArt(r,{size:'catalog'}),el('h3',{text:r.nameKo}),
      status&&el('p',{class:'rune-ownership',text:status}),
      el('p',{text:({COMMON:'일반',UNCOMMON:'고급',RARE:'희귀'})[r.rarity]+' · '+runeCondition(r)}),
      ...levels(r,version),runeNotice(r.id,run),
      equipped&&equipped.instanceId===run?.combat?.enemyState?.bossMechanic?.sealedRuneInstanceId&&el('small',{text:'봉인 중'}));
  }));
}
export function runeCatalog(run){return modal('룬 도감',runeCatalogBody(run),{wide:true});}
export function runeView(instance,{index=0,total=1,onOrder,readonly=false,entry=false,version='0.3.0',run=null}={}){
 const rune=runeForVersion(instance.runeId,version);
 const node=el('div',{class:'rune-slot',dataset:{runeId:rune.id,runeInstanceId:instance.instanceId,runeIndex:String(index),rarity:rune.rarity,level:String(instance.level)},style:`--rune-color:${rune.color}`});
 const info=()=>modal(`${rune.nameKo} · Lv.${instance.level}`,[runeArt(rune,{size:'detail'}),el('p',{text:runeCondition(rune)}),runeNotice(rune.id,run),mechanic?.sealedRuneInstanceId===instance.instanceId&&el('p',{text:'봉인 중'}),...levels(rune,version)]);
 const orderToggle=button('',()=>{
  const expanded=!node.classList.contains('rune-order-open');
  node.closest('.rune-panel')?.querySelectorAll('.rune-order-open').forEach(other=>{
   other.classList.remove('rune-order-open');other.querySelector('.rune-order-toggle')?.setAttribute('aria-expanded','false');
  });
  node.classList.toggle('rune-order-open',expanded);
  orderToggle.setAttribute('aria-expanded',String(expanded));
  node.closest('.rune-panel')?.dispatchEvent(new Event('scroll'));
 },'rune-order-toggle',{'aria-label':`${index+1}번 ${rune.nameKo} 순서 조절`,'aria-expanded':'false',disabled:readonly});
 orderToggle.append(runeArt(rune),el('span',{class:'rune-toggle-number',text:String(index+1),'aria-hidden':'true'}));
 const infoButton=button('',info,'rune-info',{disabled:readonly});
 infoButton.append(el('span',{class:'rune-name',text:rune.nameKo}),el('span',{class:'rune-level',text:` · Lv.${instance.level}`}));
 node.append(el('div',{class:'rune-slot-head'},orderToggle,infoButton),el('div',{class:'rune-effect',text:runeDescription(rune,instance.level,version)}));
 const mechanic=run?.combat?.enemyState?.bossMechanic;
 if(mechanic?.sealedRuneInstanceId===instance.instanceId){
  node.classList.add('rune-sealed');
  infoButton.append(el('small',{class:'rune-seal-label',text:'봉인 중',title:'시제 과제로 해제'}));
  const frame=el('span',{class:'shackled-art','aria-hidden':'true'});
  frame.append(orderToggle.querySelector('.rune-art'),bossImage('rune_shackle','rune-shackle'));
  orderToggle.prepend(frame);
 }
 const move=to=>{if(!readonly&&!document.querySelector('dialog[open]'))onOrder?.(index,to);};
 node.append(el('div',{class:'rune-order-controls'},button('▲',()=>move(index-1),'rune-up',{'aria-label':`${rune.nameKo} 위로`,disabled:readonly||index===0}),button('▼',()=>move(index+1),'rune-down',{'aria-label':`${rune.nameKo} 아래로`,disabled:readonly||index===total-1}),button('⠿',()=>{},'rune-drag-handle',{'aria-label':`${rune.nameKo} 끌어서 순서 변경 · 방향키도 사용 가능`,disabled:readonly,onkeydown:e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const to=index+(e.key==='ArrowUp'?-1:1);if(to>=0&&to<total)move(to);}}})));
 return node;
}
/** Dedicated vertical handle; DOM order stays unchanged until controller acceptance. */
export function bindRuneDrag(panel,onOrder,{enabled=()=>true}={}){
 const guard=installInputGuard(panel.ownerDocument,panel.ownerDocument.defaultView);let active=null,disposed=false;
 let scrollFrame=0;
 const scrollHint=()=>{scrollFrame=0;if(!disposed)panel.dataset.moreBelow=String(document.documentElement.dataset.portable==='true'&&panel.scrollTop+panel.clientHeight<panel.scrollHeight-2);};
 const scheduleHint=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollHint);};
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(scheduleHint):null;
 resize?.observe(panel);panel.addEventListener('scroll',scheduleHint,{passive:true});document.addEventListener('atlas:viewport',scheduleHint);scheduleHint();
 const clear=(cancelled=true)=>{if(active){const a=active;active=null;if(cancelled)guard.suppress(a.id);try{a.handle.releasePointerCapture(a.id);}catch{}}panel.querySelectorAll('.rune-drop-before,.rune-drop-after,.rune-drag-source').forEach(n=>n.classList.remove('rune-drop-before','rune-drop-after','rune-drag-source'));};
 const valid=()=>active&&!disposed&&active.node.isConnected&&enabled()&&!guard.blocked&&!document.querySelector('dialog[open]')&&active.revision===inputRevision(panel);
 const down=e=>{const handle=e.target.closest('.rune-drag-handle');if(active||disposed||guard.blocked||!handle||handle.disabled||e.button!==0||!enabled()||document.querySelector('dialog[open]'))return;const node=handle.closest('[data-rune-index]');active={handle,node,id:e.pointerId,x:e.clientX,y:e.clientY,revision:inputRevision(panel),from:Number(node.dataset.runeIndex),to:null,moved:false};try{handle.setPointerCapture(e.pointerId);}catch{clear();}};
 const move=e=>{if(!active||e.pointerId!==active.id)return;if(!valid()){clear();return;}if(!active.moved&&Math.hypot(e.clientX-active.x,e.clientY-active.y)<8)return;active.moved=true;e.preventDefault();active.node.classList.add('rune-drag-source');panel.querySelectorAll('.rune-drop-before,.rune-drop-after').forEach(n=>n.classList.remove('rune-drop-before','rune-drop-after'));
  const nodes=[...panel.querySelectorAll('[data-rune-index]')],rect=panel.getBoundingClientRect();active.to=null;
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return;
  const horizontal=nodes.length>1&&Math.abs(nodes[0].getBoundingClientRect().top-nodes[1].getBoundingClientRect().top)<10;
  // A two-column top band has multiple rows: resolve the pointed row before x order.
  const candidates=horizontal?nodes.filter(n=>{const r=n.getBoundingClientRect();return e.clientY>=r.top&&e.clientY<=r.bottom;}):nodes;
  const target=candidates.find(n=>horizontal?e.clientX<n.getBoundingClientRect().right:e.clientY<n.getBoundingClientRect().bottom)??candidates.at(-1);if(!target)return;
  const r=target.getBoundingClientRect(),after=horizontal?e.clientX>r.left+r.width/2:e.clientY>r.top+r.height/2,insertion=Number(target.dataset.runeIndex)+(after?1:0);active.to=insertion-(active.from<insertion?1:0);target.classList.add(after?'rune-drop-after':'rune-drop-before');
 };
 const up=e=>{if(!active||e.pointerId!==active.id)return;if(!valid()){clear();return;}if(active.moved)move(e);const a=active;if(a.moved)guard.suppress(a.id);clear(false);if(a.moved&&a.to!==null&&a.to!==a.from)onOrder(a.from,a.to);};
 const cancel=e=>{if(!e.pointerId||e.pointerId===active?.id)clear();};
 const escape=e=>{if(e.key==='Escape')clear();};
 panel.addEventListener('pointerdown',down);panel.addEventListener('pointermove',move);panel.addEventListener('pointerup',up);panel.addEventListener('pointercancel',cancel);panel.addEventListener('lostpointercapture',cancel);window.addEventListener('scroll',cancel,true);document.addEventListener('atlas:cancel-drag',cancel);window.addEventListener('keydown',escape);
 return()=>{disposed=true;clear();resize?.disconnect();cancelAnimationFrame(scrollFrame);panel.removeEventListener('scroll',scheduleHint);document.removeEventListener('atlas:viewport',scheduleHint);panel.removeEventListener('pointerdown',down);panel.removeEventListener('pointermove',move);panel.removeEventListener('pointerup',up);panel.removeEventListener('pointercancel',cancel);panel.removeEventListener('lostpointercapture',cancel);window.removeEventListener('scroll',cancel,true);document.removeEventListener('atlas:cancel-drag',cancel);window.removeEventListener('keydown',escape);};
}
