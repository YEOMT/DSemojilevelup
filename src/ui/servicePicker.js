import {cardParts} from './partsOfSpeech.js';
import {button,el,modal} from './dom.js';
import {POS_LABELS,wordCard} from './cards.js';
import {cardDisplayScore,cardModel,operationText,operationPolishPreview} from './models.js';
import {getRemovalWarning} from '../game/rewards.js';
import {canPolish} from '../data/cardCatalog.js';

// A preview only. Losing the last will is recoverable if it is offered again.
export function golemRemovalHint(state,id){
 const {stageId,battleNumber}=state.progress;
 if(stageId!=='stage.03'||battleNumber<8||battleNumber>=12||!state.entryGrants?.['stage.03']?.applied)return '';
 const isWill=key=>state.cardInstances[key]?.cardDefId==='card.will';
 return isWill(id)&&state.activeCardIds.includes(id)&&!state.activeCardIds.some(key=>key!==id&&isWill(key))
   ?'마지막 will입니다. 다시 얻지 못하면 시간의 골렘의 미래 코어를 공략할 수 없습니다.':'';
}

// Only confirm dispatches a command. The selected physical card survives sorting.
export function chooseServiceCard(state,{kind,ids,price,commit,onBack}){
 const polish=kind==='POLISH',paid=price!=null,action=polish?'연마':'제거';
 const targets=ids.map(id=>{
  const instance=state.cardInstances[id],m=cardModel(instance,null,state,state.wordPolishPolicy);
  const op=m.cardKind==='OPERATION',pos=op?'운영':cardParts(m.lexeme,m.secondaryLexemes).map(p=>POS_LABELS[p]).join('·');
  const effect=op?operationText(m).effect:cardDisplayScore(m)+'점';
  const eligible=!polish||canPolish(instance,state);
  const change=!polish||!eligible?effect:op?operationPolishPreview(m):effect+' → '+cardDisplayScore(m,m.polish+1)+'점';
  return {id,model:m,name:m.surface,pos,rank:m.polish??0,eligible,effect,change,order:state.activeCardIds.indexOf(id)+1};
 });
 const options=(label,values)=>el('select',{'aria-label':label},values.map(text=>el('option',{text,value:text})));
 const filter=options('카드 분류',['전체',...new Set(targets.map(t=>t.pos))]),sort=options('카드 정렬',['기본순','이름순']);
 const list=el('div',{class:'service-list'}),summary=el('div',{class:'service-selection','aria-live':'polite'});
 const controls=el('div',{class:'service-filters'},paid&&el('strong',{text:'잔액 '+state.economy.gold+'골드'}),filter,sort);
 let selected=null,pending=false,confirming=false,completed=false;
 const matches=t=>filter.value==='전체'||filter.value===t.pos;
 const cancel=button('취소',()=>{
  if(pending)return;
  if(confirming){confirming=false;render();return;}
  view.close();
 },'secondary',{id:paid?'cancel-shop-target':'cancel-reward-target'});
 const approve=button('',submit,polish?'primary':'destructive',{id:'confirm-card-service'});
 const view=modal('카드 '+action+(paid?' · '+price+'골드':''),[controls,list],{
  actions:[summary,cancel,approve],onClose:()=>{if(!completed&&!pending&&!document.querySelector('dialog[open]'))onBack?.();}
 });
 view.dialog.classList.add('service-picker');
 const enoughRoom=()=>view.content.clientWidth>=720&&view.content.clientHeight>=360;
 let grid=enoughRoom();
 const resize=new ResizeObserver(()=>{
  if(!view.dialog.open||grid===enoughRoom())return;
  grid=enoughRoom();
  if(!confirming)render();
 });
 resize.observe(view.content);
 view.dialog.addEventListener('close',()=>resize.disconnect(),{once:true});
 view.dialog.addEventListener('cancel',e=>{
  if(pending||confirming)e.preventDefault();
  if(confirming&&!pending){confirming=false;render();}
 });
 function refresh(){
  const active=selected&&matches(selected);
  approve.disabled=pending||!active||!selected.eligible||(paid&&(state.economy.gold<price||state.shop.services[kind].used));
  approve.textContent=confirming?'제거하기':(paid?price+'골드로 ':'')+action;
  summary.textContent=active?selected.name+' #'+selected.order+' · '+selected.change:action+'할 카드 한 장을 고르세요.';
  for(const row of list.querySelectorAll('[data-target-id]'))row.setAttribute('aria-pressed',String(selected?.id===row.dataset.targetId));
 }
 function render(){
  controls.hidden=summary.hidden=false;
  view.dialog.classList.remove('confirm-removal');
  list.classList.toggle('service-grid',grid);
  const focused=document.activeElement?.dataset.targetId;
  const visible=targets.filter(matches);
  if(sort.value==='이름순')visible.sort((a,b)=>a.name.localeCompare(b.name,'en')||a.order-b.order);
  list.replaceChildren(...visible.map(t=>{
   const row=button('',()=>{if(!pending&&!confirming){selected=t;refresh();}},grid?'quiet service-tile':'quiet reward-target',{disabled:!t.eligible,dataset:{targetId:t.id}});
   if(grid){
    const card=wordCard(t.model,{readonly:true});
    // Operation cards normally open details. Only the physical target button is interactive here.
    card.inert=true;
    row.setAttribute('aria-label',card.querySelector('.card-body').getAttribute('aria-label')+' · #'+t.order+(t.eligible?'':' · 연마 최대'));
    row.append(card,el('small',{text:'#'+t.order+(t.eligible?'':' · 연마 최대')}));
   }else row.append(el('b',{text:t.name}),el('small',{text:'#'+t.order+' · '+t.pos+' +'+t.rank}),el('span',{text:t.eligible?t.effect:'연마 최대'}));
   return row;
  }));
  if(!visible.length)list.append(el('p',{text:'이 분류에 카드가 없습니다.'}),button('전체 보기',()=>{filter.selectedIndex=0;render();},'secondary'));
  refresh();
  if(focused)Array.from(list.children).find(node=>node.dataset.targetId===focused)?.focus();
  else list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
 }
 async function submit(){
  if(approve.disabled||pending||completed||!view.dialog.open||!selected)return;
  if(!polish&&!confirming){
   confirming=true;
   const warning=getRemovalWarning(state,selected.id);
   controls.hidden=summary.hidden=true;
   view.dialog.classList.add('confirm-removal');
   list.classList.remove('service-grid');
   list.replaceChildren(el('strong',{class:'removal-name',text:selected.name}),
    el('p',{text:'이 카드를 덱에서 제거하시겠습니까?'}),
    el('p',{text:paid?'제거 비용 '+price+'골드':'무료 보상'}));
   if(warning){
    const lost=warning.match(/확인된 ([1-5]형식(?:·[1-5]형식)*) 문장 경로/);
    list.append(el('p',{class:'entry-warning',text:lost?'이 카드를 빼면 '+lost[1]+' 문장을 만들기 어려울 수 있습니다.':warning}));
   }
   const hint=golemRemovalHint(state,selected.id);
   if(hint)list.append(el('p',{class:'entry-warning',text:hint}));
   refresh();cancel.focus();return;
  }
  pending=true;approve.disabled=true;cancel.disabled=true;
  try{
   const result=await commit(selected.id);
   if(result?.ok){completed=true;view.close();}
  }finally{pending=false;cancel.disabled=false;refresh();}
 }
 filter.onchange=sort.onchange=render;
 render();
 return view;
}
