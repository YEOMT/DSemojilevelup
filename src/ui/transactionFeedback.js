import {el} from './dom.js';
import {runeArt} from './runeArt.js';
import {runeForVersion} from '../data/runes.js';
import {cardModel,cardDisplayScore,operationText,runeDescription} from './models.js';
import {wordCard} from './cards.js';

const receipts=new WeakMap(),active=new WeakMap();
/** Verify displayed values against both committed physical card states. */
export function polishFeedbackReceipt(before,after,result){
 const e=result?.ok&&result.rewardEffect;
 if(e?.kind!=='POLISH'||before?.runId!==after?.runId||!(after.revision>before.revision))return null;
 const a=before.cardInstances?.[e.cardInstanceId],b=after.cardInstances?.[e.cardInstanceId];
 if(!a||!b||a.cardDefId!==b.cardDefId||a.cardDefId!==e.cardDefId||a.polishLevel!==e.beforeLevel||b.polishLevel!==e.afterLevel||e.afterLevel!==e.beforeLevel+1)return null;
 const old=cardModel(a,null,before,before.wordPolishPolicy),next=cardModel(b,null,after,after.wordPolishPolicy);
 if(next.cardKind==='WORD'&&(cardDisplayScore(old)!==e.beforeScore||cardDisplayScore(next)!==e.afterScore))return null;
 return {before:old,after:next,effect:e};
}

/** Newly committed commands only; temporary copies never issue game commands. */
export function showTransactionFeedback(root,before,after,result,command,options={}){
 if(!result.ok)return()=>{};
 const key=`${after.runId}:${after.revision}:${command.type}`,seen=receipts.get(root)??new Set();
 if(seen.has(key))return()=>{};
 seen.add(key);if(seen.size>128)seen.delete(seen.values().next().value);receipts.set(root,seen);active.get(root)?.();
 const doc=root.ownerDocument,win=doc.defaultView,timers=new Set(),animations=new Set(),nodes=new Set(),restore=[];
 const quiet=options.effectsOff||options.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const speed=Math.max(.25,options.speed??1),later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);fn();},ms/speed);timers.add(t);};
 const animate=(node,frames,duration)=>{if(quiet||!node?.animate)return;const a=node.animate(frames,{duration:duration/speed,easing:'ease-out'});animations.add(a);a.finished.catch(()=>{}).finally(()=>{animations.delete(a);a.cancel();});};
 const cleanup=()=>{for(const t of timers)clearTimeout(t);timers.clear();for(const a of animations)a.cancel();animations.clear();nodes.forEach(n=>n.remove());nodes.clear();restore.forEach(f=>f());doc.removeEventListener('atlas:viewport',cleanup);doc.removeEventListener('visibilitychange',hide);doc.removeEventListener('fullscreenchange',cleanup);if(active.get(root)===cleanup)active.delete(root);};
 const hide=()=>{if(doc.hidden)cleanup();};
 active.set(root,cleanup);doc.addEventListener('atlas:viewport',cleanup);doc.addEventListener('visibilitychange',hide);doc.addEventListener('fullscreenchange',cleanup);
 const flash=node=>{if(!node)return;node.classList.add('purchase-feedback');if(quiet)node.style.animation='none';restore.push(()=>{node.classList.remove('purchase-feedback');if(quiet)node.style.animation='';});later(()=>node.classList.remove('purchase-feedback'),700);};
 const spent=before.economy.gold-after.economy.gold;
 if(spent>0){const gold=root.querySelector('[data-shop-gold]');if(gold){gold.textContent=`${after.economy.gold} 골드`;gold.setAttribute('aria-live','polite');flash(gold);}}
 if(command.type==='SHOP_BUY')flash([...root.querySelectorAll('[data-item-id]')].find(n=>n.dataset.itemId===command.itemId));
 const raised=result.runeUpgrade;
 if(raised&&raised.shopId===before.shop?.shopId&&before.runes.instances[raised.runeInstanceId]?.level===raised.beforeLevel&&
    after.runes.instances[raised.runeInstanceId]?.level===raised.level&&spent===raised.price){
  const def=runeForVersion(raised.runeId,after),icon=runeArt(def,{size:'offer'});
  const value=el('small',{text:runeDescription(def,quiet?raised.level:raised.beforeLevel,after)});
  const note=el('div',{class:'polish-feedback polish-success rune-shop-success',role:'status'},icon,
    el('div',{class:'polish-success-text'},el('strong',{text:def.nameKo+' Lv.'+raised.beforeLevel+' → Lv.'+raised.level}),value));
  (doc.fullscreenElement??doc.body).append(note);nodes.add(note);
  const v=win.visualViewport;
  note.style.maxWidth=Math.max(150,(v?.width??win.innerWidth)-16)+'px';
  note.style.left=((v?.offsetLeft??0)+(v?.width??win.innerWidth)/2)+'px';
  note.style.top=Math.max(v?.offsetTop??0,(v?.offsetTop??0)+(v?.height??win.innerHeight)-note.getBoundingClientRect().height-12)+'px';
  animate(icon,[{transform:'none'},{transform:'translateY(-10px)',filter:'brightness(1.35)',offset:.45},{transform:'none'}],520);
  if(!quiet)later(()=>{value.textContent=runeDescription(def,raised.level,after);},220);
  note.addEventListener('click',cleanup,{once:true});later(cleanup,2200);
 }
 const receipt=polishFeedbackReceipt(before,after,result);
 if(receipt){
  const {effect:e,before:model,after:next}=receipt;
  const note=el('div',{class:'polish-feedback polish-success',role:'status',dataset:{polishedCardId:e.cardInstanceId,level:e.afterLevel},'aria-live':'polite'});
  const copy=wordCard(next,{readonly:true,compact:true}),copyValue=copy.querySelector('.card-value');copy.removeAttribute('data-card-id');copy.dataset.feedbackCopy=e.cardInstanceId;copy.setAttribute('aria-hidden','true');
  const score=next.cardKind==='WORD'?`${e.afterScore}점`:operationText(next).effect+' · '+operationText(next).limit;
  note.append(copy,el('div',{class:'polish-success-text'},el('strong',{text:`${model.surface} · 연마 +${e.afterLevel}`}),el('span',{class:'polish-success-score',text:score}),el('small',{text:next.cardKind==='WORD'?'카드 점수':'운영 효과'})));
  note.addEventListener('click',event=>{event.stopPropagation();cleanup();},{once:true});
  note.dataset.static=String(!!quiet);(doc.fullscreenElement??doc.body).append(note);nodes.add(note);
  const r=root.getBoundingClientRect(),v=win.visualViewport,left=Math.max(r.left,v?.offsetLeft??0),right=Math.min(r.right,(v?.offsetLeft??0)+(v?.width??win.innerWidth)),bottom=Math.min(r.bottom,(v?.offsetTop??0)+(v?.height??win.innerHeight));
  note.style.maxWidth=Math.max(150,right-left-16)+'px';note.style.left=((left+right)/2)+'px';note.style.top=Math.max(v?.offsetTop??0,bottom-note.getBoundingClientRect().height-12)+'px';
  const word=copy.querySelector('.card-word'),range=doc.createRange();if(word){range.selectNodeContents(word);const w=range.getBoundingClientRect().width,available=copy.querySelector('.card-body').clientWidth-12;if(w>available)word.style.fontSize=(parseFloat(win.getComputedStyle(word).fontSize)*available/w)+'px';}
  if(copyValue&&!quiet){copyValue.textContent=String(e.beforeScore);later(()=>{copyValue.textContent=String(e.afterScore);},180);}
  animate(copy,[{boxShadow:'0 0 0 transparent'},{boxShadow:`0 0 ${8+e.afterLevel*5}px #e9c772, inset 0 0 0 2px #fff2b6`,offset:.4},{boxShadow:'0 0 0 transparent'}],550);
  const badge=copy.querySelector('.polish-badge');animate(badge,[{filter:'brightness(1)'},{filter:'brightness(1.65)',offset:.4},{filter:'brightness(1)'}],500);
  if(!quiet)for(let i=0;i<Math.min(6,e.afterLevel*2);i++){const spark=el('i',{class:'polish-success-spark','aria-hidden':'true'});note.append(spark);const angle=i*Math.PI/3;animate(spark,[{opacity:0,transform:`translate(${Math.cos(angle)*36}px,${Math.sin(angle)*36}px)`},{opacity:.9,offset:.3},{opacity:0,transform:'translate(0,0)'}],450);later(()=>spark.remove(),470);}
  options.audio?.playPolish?.({level:e.afterLevel,kind:'success'});
  for(const n of root.querySelectorAll('[data-card-id]'))if(n.dataset.cardId===e.cardInstanceId)flash(n);
 }
 later(cleanup,4500);return cleanup;
}
