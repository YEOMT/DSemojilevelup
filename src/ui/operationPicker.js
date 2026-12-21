import {button,el,modal} from './dom.js';
import {cardModel} from './models.js';
import './operationPicker.css';

// The dialog owns only ephemeral IDs. Even the exchange cost is still in hand.
export function pickOperation({state,model,opened,request,command}){
 const {candidates,costs,actualCount:count}=opened;
 const exchange=model.operation.type==='EXCHANGE',retrieve=model.operation.type==='RETRIEVE';
 let cost=null,pending=false,committed=false;
 const chosen=[];
 const caption=id=>{
  const c=cardModel(state.cardInstances[id],null,state,state.wordPolishPolicy);
  return c.surface+(c.polish?' ✦ +'+c.polish:' +0');
 };
 const list=el('div',{class:'beta-options'}),summary=el('div',{role:'status',class:'beta-summary'});
 const cancel=button('취소',()=>view.close(),'quiet');
 const back=button('이전',()=>{cost=null;chosen.length=0;draw();},'secondary');
 const confirm=button('확정',async()=>{
  if(pending||chosen.length!==count||exchange&&!cost)return;
  pending=true;confirm.disabled=true;
  // The next tap of a double tap must not hit the card behind the confirm
  // button. Keep the native modal boundary briefly, even for reduced motion.
  dialog.classList.add('operation-settling');
  try{
   const response=command({...request,...opened.operationRequest,costCardId:cost,targetCardIds:chosen.slice()});
   const [result]=await Promise.all([response,new Promise(resolve=>setTimeout(resolve,320))]);
   committed=!!result?.ok;
  }finally{
   if(!committed)command({type:'CANCEL_OPERATION'});
   view.close();
  }
 },'primary beta-confirm');
 const view=modal(model.surface,list,{actions:[summary,cancel,back,confirm],onClose(){
   if(!committed&&!pending)command({type:'CANCEL_OPERATION'});
 }});
 const dialog=view.dialog,title=dialog.querySelector('h2');
 dialog.classList.add('operation-picker');
 dialog.addEventListener('click',event=>{
  if(pending||event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>=r.right||event.clientY<r.top||event.clientY>=r.bottom)view.close();
 });
 function sync(){
  const paying=exchange&&!cost;
  title.textContent=paying?'버릴 손패 1장 선택':retrieve?'버린 더미에서 단어 선택 · '+chosen.length+'/'+count:'가져올 단어 1장 선택';
  summary.textContent=(cost?'버림 '+caption(cost)+' → ':'')+
   (chosen.length?chosen.map(caption).join(' · '):paying?'교환 비용':retrieve&&count<model.operation.requestedCount?'지금은 1장만 가져올 수 있습니다.':'단어 이름순');
  back.hidden=!cost;confirm.disabled=paying||chosen.length!==count;
  confirm.textContent=retrieve?count+'장 회수':'확정';
  for(const option of list.children){
   const index=chosen.indexOf(option.dataset.targetId);
   option.setAttribute('aria-pressed',String(index>=0));
   option.lastChild.textContent=index<0?'':String(index+1);
  }
 }
 function draw(){
  const paying=exchange&&!cost;
  list.replaceChildren(...(paying?costs:candidates.map(c=>c.cardInstanceId)).map((id,i)=>{
   const item=button('',()=>{
    if(pending)return;
    if(paying){cost=id;draw();return;}
    const at=chosen.indexOf(id);
    if(at>=0)chosen.splice(at,1);
    else if(count===1)chosen.splice(0,1,id);
    else if(chosen.length<count)chosen.push(id);
    sync();
   },'secondary beta-target',{dataset:paying?{costId:id}:{targetId:id}});
   item.append(el('small',{text:'#'+(i+1)}),el('span',{text:caption(id)}),el('strong'));
   return item;
  }));
  sync();view.content.scrollTop=0;list.firstChild?.focus({preventScroll:true});
 }
 draw();
 return view;
}
