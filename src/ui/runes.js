import {taskInstruction} from './bossGuideModel.js';
import {runeArt} from './runeArt.js';
import {bossImage} from './bossAssets.js';
import {el,button,modal} from './dom.js';
import {BALANCE_099,BETA_POLICY} from '../data/betaPolicy.js';
import {runeForVersion,runesForVersion} from '../data/runes.js';
import {comboEligibility} from '../engine/comboEligibility.js';
import {runeDescription,runeCondition,runeValue} from './models.js';
import {installInputGuard,inputRevision,tapButton} from './inputGuard.js';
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
  return el('div',{class:'dictionary-grid'},runesForVersion(run??{version,betaPolicy:BETA_POLICY,balancePolicy:BALANCE_099}).map(r=>{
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
/** A single native modal survives the controller's combat re-render. Only
 * successful, revision-checked moves advance the local projection. */
export function openEquippedRunes(run,{id,command,readonly=false,source}={}){
 if(!run?.runes||document.querySelector('dialog[open]'))return;
 let order=[...run.runes.orderedInstanceIds],revision=run.revision,pending=false;
 const {version}=run,mechanic=run.combat?.enemyState?.bossMechanic;
 const sealed=key=>mechanic?.sealedRuneInstanceId===key;
 const fromList=!id;
 const item=key=>run.runes.instances[key];
 const definition=key=>runeForVersion(item(key).runeId,run);
 const back=tapButton('목록',()=>list(id),'quiet rune-back');
 const front=tapButton('앞으로 이동',()=>move(-1),'secondary rune-forward');
 const rear=tapButton('뒤로 이동',()=>move(1),'secondary rune-backward');
 const close=tapButton('닫기',()=>view.close(),'quiet');
 const view=modal('나의 룬',[],{footerClose:true,actions:[front,rear,close],onClose:()=>{
  if(document.querySelector('dialog[open]'))return;
  const target=source?.isConnected?source:fromList?document.querySelector('.rune-title-action'):
   [...document.querySelectorAll('.rune-slot')].find(n=>n.dataset.runeInstanceId===id)?.querySelector('.rune-info');
  target?.focus({preventScroll:true});
 }});
 const {dialog,content}=view;
 dialog.classList.add('rune-reader');
 const heading=dialog.querySelector('h2');
 heading.tabIndex=-1;
 let scroll=0,outside=false;
 const backdrop=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
 dialog.addEventListener('pointerdown',e=>{outside=backdrop(e);});
 dialog.addEventListener('click',e=>{if(outside&&backdrop(e))view.close();outside=false;});
 function list(previous){
  id=null;back.remove();front.hidden=rear.hidden=true;heading.textContent='나의 룬';
  const rows=order.map((key,i)=>{
   const rune=definition(key),{level}=item(key);
   const row=tapButton('',()=>{scroll=content.scrollTop;detail(key);},'equipped-row',{dataset:{instance:key}});
   row.append(el('span',{text:i+1}),runeArt(rune),
    el('span',{},el('strong',{text:rune.nameKo+' · Lv.'+level}),el('small',{text:runeDescription(rune,level,version)})));
   if(sealed(key))row.append(el('strong',{class:'reader-sealed',text:'봉인 중'}));
   return row;
  });
  content.replaceChildren(...rows);
  if(rows.length){
   content.append(el('p',{class:'reader-help',text:'발동 조건을 만족하는 공격 룬은 번호 순서대로 발동합니다. 목록은 위에서 아래로 읽으세요. 룬을 눌러 순서를 바꿀 수 있습니다.'}),
    tapButton('룬 도감',()=>runeCatalog(run),'quiet'));
  }else content.append(el('p',{text:'아직 장착한 룬이 없습니다.'}));
  content.scrollTop=scroll;
  (rows.find(n=>n.dataset.instance===previous)??heading).focus({preventScroll:true});
 }
 function detail(key){
  id=key;const rune=definition(key),{level}=item(key);
  heading.textContent=rune.nameKo+' · Lv.'+level;
  if(fromList)heading.before(back);
  front.hidden=rear.hidden=false;
  const main=el('section',{class:'equipped-detail'},runeArt(rune,{size:'detail'}),
   el('div',{},el('strong',{class:'reader-order','aria-live':'polite'}),
    el('p',{class:'reader-effect',text:runeDescription(rune,level,version)}),runeNotice(rune.id,run)));
  content.replaceChildren(main);
  if(sealed(key))content.append(el('p',{class:'reader-sealed',text:['봉인 중',taskInstruction(mechanic.activeTask)].filter(Boolean).join(' · ')}));
  content.append(el('p',{class:'reader-next',text:level>=3?'최고 레벨':'다음 레벨 · Lv.'+(level+1)+' · '+runeValue(rune,level+1,version)}));
  content.scrollTop=0;updateOrder();heading.focus({preventScroll:true});
 }
 function updateOrder(){
  const index=order.indexOf(id);
  content.querySelector('.reader-order').textContent='발동 순서 '+(index+1)+'/'+order.length;
  front.disabled=readonly||!command||index<=0||pending;
  rear.disabled=readonly||!command||index>=order.length-1||pending;
 }
 async function move(delta){
  const i=order.indexOf(id),to=i+delta;
  if(pending||readonly||!command||i<0||to<0||to>=order.length||!dialog.open)return;
  const next=order.slice();next.splice(to,0,...next.splice(i,1));
  pending=true;updateOrder();
  try{
   const result=await command({type:'REORDER_RUNES',instanceIds:next,expectedRevision:revision});
   if(result?.ok){order=next;revision++;}
  }finally{
   pending=false;
   if(dialog.open&&id){
    updateOrder();
    const control=delta<0?front:rear;
    (control.disabled?heading:control).focus({preventScroll:true});
   }
  }
 }
 if(id)detail(id);else list();
 return view;
}

export function runeView(instance,{index=0,total=1,onOrder,command,readonly=false,entry=false,version='0.3.0',run=null}={}){
 const rune=runeForVersion(instance.runeId,run??version);
 const node=el('div',{class:'rune-slot',dataset:{runeId:rune.id,runeInstanceId:instance.instanceId,runeIndex:String(index),rarity:rune.rarity,level:String(instance.level)},style:`--rune-color:${rune.color}`});
 const info=e=>openEquippedRunes(run,{id:instance.instanceId,source:e.currentTarget,command,readonly});
 const orderToggle=tapButton('',()=>{
  const expanded=!node.classList.contains('rune-order-open');
  node.closest('.rune-panel')?.querySelectorAll('.rune-order-open').forEach(other=>{
   other.classList.remove('rune-order-open');other.querySelector('.rune-toggle-number')?.setAttribute('aria-expanded','false');
  });
  node.classList.toggle('rune-order-open',expanded);
  orderToggle.setAttribute('aria-expanded',String(expanded));
  node.closest('.rune-panel')?.dispatchEvent(new Event('scroll'));
 },'rune-toggle-number',{'aria-label':`${index+1}번 ${rune.nameKo} 순서 조절`,'aria-expanded':'false',disabled:readonly});
 orderToggle.textContent=String(index+1);
 const emblem=el('span',{class:'rune-order-toggle'},runeArt(rune),orderToggle,
  el('span',{class:'rune-toggle-number touch-number',text:index+1,'aria-hidden':'true'}));
 const infoButton=tapButton('',info,'rune-info',{disabled:readonly,'aria-haspopup':'dialog','aria-label':rune.nameKo+' Lv.'+instance.level+' 상세'});
 infoButton.append(el('span',{class:'rune-name',text:rune.nameKo}),el('span',{class:'rune-level',text:` · Lv.${instance.level}`}));
 node.append(el('div',{class:'rune-slot-head'},emblem,infoButton),el('div',{class:'rune-effect',text:runeDescription(rune,instance.level,version)}));
 const mechanic=run?.combat?.enemyState?.bossMechanic;
 if(mechanic?.sealedRuneInstanceId===instance.instanceId){
  node.classList.add('rune-sealed');
  infoButton.append(el('small',{class:'rune-seal-label',text:'봉인 중',title:'시제 과제로 해제'}));
  const frame=el('span',{class:'shackled-art','aria-hidden':'true'});
  infoButton.setAttribute('aria-label',infoButton.getAttribute('aria-label')+' · 봉인 중');
  frame.append(emblem.querySelector('.rune-art'),bossImage('rune_shackle','rune-shackle'));
  emblem.prepend(frame);
 }
 const move=to=>{if(!readonly&&!document.querySelector('dialog[open]'))onOrder?.(index,to);};
 node.append(el('div',{class:'rune-order-controls'},tapButton('▲',()=>move(index-1),'rune-up',{'aria-label':`${rune.nameKo} 위로`,disabled:readonly||index===0}),tapButton('▼',()=>move(index+1),'rune-down',{'aria-label':`${rune.nameKo} 아래로`,disabled:readonly||index===total-1}),button('⠿',()=>{},'rune-drag-handle',{'aria-label':`${rune.nameKo} 끌어서 순서 변경 · 방향키도 사용 가능`,disabled:readonly,onkeydown:e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const to=index+(e.key==='ArrowUp'?-1:1);if(to>=0&&to<total)move(to);}}})));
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
