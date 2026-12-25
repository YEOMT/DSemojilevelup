import {dropRows,sentenceDrop} from './cardDrop.js';
import {sealExplanation} from './displayText.js';
import {bossImage} from './bossAssets.js';
import {cardFinish,cardEngraving} from './cardRefinement0185.js';
import {operationText,cardDisplayScore,polishPreview} from './models.js';
import {visibleForms,formLabel} from './formView.js';
import {isIngForm} from '../data/language/desertLanguage.js';
import { el, button, modal } from './dom.js';
import {TURN_HAND_SEAL_LABEL} from '../data/stage5.js';
import {installInputGuard,inputRevision} from './inputGuard.js';
import {applyPartBand,cardParts,POS_LABELS} from './partsOfSpeech.js';
export {POS_LABELS};
export const RARITY_LABELS = { COMMON: '일반', UNCOMMON: '고급', RARE: '희귀' };
// Display the committed model's level; WORD/operation limits remain owned by data.
function polishMark(model){
  const level=model.polish??0;
  const operation=model.cardKind==='OPERATION';
  return el('span',{class:level?'polish-badge':'','data-level':level,
    'aria-label':`연마 +${level}`,title:operation?`연마 +${level}`:`기본 ${model.baseScore??10} + 연마 ${cardDisplayScore(model)-(model.baseScore??10)} = ${cardDisplayScore(model)}`},level&&(!operation||model.betaPolicy)?el('span',{class:'polish-spark',text:'✦ '}):null,level?`+${level}`:operation?'':'◇');
}
function rarityLabel(model){return el('span',{class:'card-rarity-label',text:RARITY_LABELS[model.rarity]});}
/** Display-only card model. No grammar inspection takes place while rendering. */
export function wordCard(model, { zone, displayMode=zone??'catalog', onActivate, onForm, onEdit, onSelect, selected = false, readonly = false, compact = false, onUse, useCount, useReason,useDisabled=false, sealed=false } = {}) {
  if(model.cardKind==='OBSTACLE')return obstacleCard(model,{zone,onSelect,selected,readonly,compact});
  if(model.cardKind==='OPERATION')return operationCard(model,{zone,displayMode,onSelect,selected,readonly,compact,onUse,useCount,useReason,useDisabled});
  const parts=cardParts(model.lexeme??{pos:model.pos},model.secondaryLexemes);
  const labels=parts.map(p=>POS_LABELS[p]).join(' · ');
  const node = el('article', { class: `word-card pos-${parts[0] || 'NOUN'} rarity-${model.rarity} polish-${model.polish||0} ${selected ? 'selected' : ''} ${compact ? 'compact' : ''} ${sealed?'turn-sealed':''}`, dataset: { cardId: model.id, lexemeId: model.lexemeId,definition:model.definition?.id,form:model.formId, zone: zone || 'readonly',sealed:String(sealed),rarity:model.rarity,polish:model.polish??0 } });
  const body = el('div', { class: 'card-body', role: readonly ? 'group' : 'button', tabIndex: readonly ? -1 : 0, 'aria-disabled':sealed?'true':null, 'aria-label': `${model.surface}, ${labels || model.pos}, ${RARITY_LABELS[model.rarity]}, 연마 +${model.polish??0}${sealed?', '+TURN_HAND_SEAL_LABEL+' · 버리기 가능':readonly ? '' : ', Enter로 이동'}` },
    el('div', { class: 'card-topline' }, el('span', { class: 'pos-label', text: POS_LABELS[parts[0]] || model.pos }), el('span', { class: 'card-value', text: `${cardDisplayScore(model)}` })),
    el('strong', { class: `card-word ${model.surface?.length > 10 ? 'long-word' : ''}`, text: model.surface, style: `--fit-factor:${Math.max(1,model.surface.length * .66)}` }),
    el('div', { class: 'card-footline' },el('span',{class:'card-metadata'},displayMode!=='sentence'&&rarityLabel(model),el('span', {class:'card-type-badge',text:model.temporary?'빙정':''}),polishMark(model))));
  body.prepend(cardEngraving());node.dataset.displayMode=displayMode;
  if (!readonly) {
    body.addEventListener('click', () => onActivate?.(model.id));
    body.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate?.(model.id); } });
  }
  node.title=`${model.surface} · ${labels} · ${RARITY_LABELS[model.rarity]} · 연마 +${model.polish??0} · 기본 ${model.baseScore??10} + 연마 ${cardDisplayScore(model)-(model.baseScore??10)} = ${cardDisplayScore(model)}점`;
  node.append(cardFinish(),body);
  applyPartBand(node,parts);
  const dual=parts.length>1;
  if(dual){node.classList.add('dual-usage-card');const label=body.querySelector('.pos-label');label.replaceChildren(el('span',{class:'dual-usage-badge',text:parts.map(p=>POS_LABELS[p][0]).join('·')}));}
  if(zone==='hand'||((dual||model.temporary)&&zone==='sentence')){
    const details=()=>modal(model.surface+' · 카드 상세',[el('p',{text:labels+(dual?' · 선택 형태 '+(model.forms.find(f=>f.id===model.formId)?.labelKo??model.surface):'')}),sealed&&el('p',{text:sealExplanation}),el('p',{text:`${RARITY_LABELS[model.rarity]} · 카드 점수 ${cardDisplayScore(model)} · 연마 +${model.polish}`}),model.polish<3&&!model.temporary&&el('p',{text:polishPreview(model)}),
      ...model.secondaryLexemes.filter(l=>l.id==='lex.dream.verb').map(l=>el('p',{text:l.usageNoteKo})),
      ...(dual?[el('p',{text:model.definition.dualUsage?.description??'동사: 돕다 / 명사: 도움(셀 수 없는 명사)'}),...(model.definition.dualUsage?.examples??['I help you.','I need more help.']).map(text=>el('p',{text})),el('p',{text:'실제 용법은 표면형과 문장 구조로 제출 후 판정합니다.'})]:[]),
      ...(model.temporary?[el('p',{text:model.deer&&model.frostCore?'빙결핵을 깬 카드만 사라지고 나머지는 버린 카드로 돌아갑니다.':'이번 전투에서만 쓸 수 있습니다. 공격에 사용하면 사라집니다.'}),model.deer&&el('p',{text:model.frostCore?'이 빙정 카드를 문장에 넣어 공격하면 빙결핵이 하나 깨집니다. too나 enough로 정도를 나타내도 빙결핵이 깨집니다.':'문장 조합을 돕는 카드입니다. 빙결핵은 깨지지 않습니다.'})]:[])]);
    body.append(button('ⓘ',e=>{e.stopPropagation();details();},'card-info',{'aria-label':model.surface+' 카드 상세',onpointerdown:e=>e.stopPropagation(),onkeydown:e=>e.stopPropagation()}));
  }
  if(model.temporary){node.classList.add('frost-card');node.dataset.temporary='true';node.title+=' · 공격 제출 시 파괴 · 전투 종료 시 소멸';}
  if(sealed&&zone==='hand'){
    node.title+=' · '+TURN_HAND_SEAL_LABEL+' · 버리기 가능';
    body.append(el('span',{class:'seal-slash','aria-hidden':'true'}),
      el('span',{class:'seal-badge','aria-hidden':'true'},bossImage('word_seal','word-seal'),el('span',{text:'봉인'})));
  }
  if(model.frostCore&&(zone==='hand'||zone==='sentence')){
    body.setAttribute('aria-label',body.getAttribute('aria-label')+' · 빙결핵 파괴용 빙정');
    body.append(bossImage('frost_core','frost-core-marker'));
  }
  if(onSelect){
    node.classList.add('selectable-card');
    const foot=body.querySelector('.card-footline');node.append(foot);
    const info=body.querySelector('.card-info');
    if(info){
      // Keep the separate detail action outside the move-card body. Touch target
      // adjustment must not turn an ordinary word tap into a detail dialog.
      info.classList.add('card-footer-detail');
      info.replaceChildren(el('span',{class:'card-detail-metadata'},...[...foot.children]),el('span',{'aria-hidden':'true',text:'ⓘ'}));
      foot.append(info);
    }
    foot.append(button(selected?'✓':'□',e=>{e.stopPropagation();onSelect(model.id);},'card-select',{disabled:readonly,'aria-label':`${model.surface} 버리기 선택`,'aria-pressed':String(selected),onpointerdown:e=>e.stopPropagation(),onkeydown:e=>e.stopPropagation()}));
  }
  if (onForm&&visibleForms(model.pos,model.forms).length>1) {
    const activate=e=>{ e.stopPropagation(); if(!readonly)onForm(model.id); };
    const form=button('형태 ▾',activate,'form-button',{disabled:readonly,'aria-label':`${model.surface} 형태 선택`});
    bindActionTap(form,activate);
    node.append(form);
  }
  if(onEdit)node.append(button('⋯',e=>{e.stopPropagation();onEdit(model.id);},'card-edit-button',{disabled:readonly,'aria-label':`${model.surface} 세부 편집`,onpointerdown:e=>e.stopPropagation()}));
  if(zone==='sentence')node.append(el('div',{class:'card-motion'},...[...node.childNodes]));
  return node;
}
export function formMenu(model, forms, onSelect, { onMoveLeft, onMoveRight, onRemove, onCopy, onSwap, editor=false } = {}) {
  let view;forms=visibleForms(model.pos,forms);
  const choices = el('div', { class: 'form-choices' }, forms.map(form => { const duplicate = forms.filter(f => f.surface === form.surface).length > 1; const choice = button('', () => { view.close(); onSelect(form.id || form.formId); }, `form-choice ${form.aliasFormIds.includes(model.formId) ? 'current' : ''}`, { 'aria-label': `형태 ${form.surface}${duplicate ? ` · ${form.labelKo}` : ''}`, dataset: { formId: form.id || form.formId,formAliases:form.aliasFormIds.join(' ') } }); choice.append(el('strong', { text: form.surface }), el('small', { text: form.id==='form.be.base'?'원형':isIngForm(form)?'-ing형':formLabel(form) || '기본형' })); return choice; }));
  const extras = el('div', { class: 'dialog-actions wrap' }, onMoveLeft && button(editor?'← 앞으로':'← 왼쪽으로', () => { view.close(); onMoveLeft(); }, 'secondary'), onMoveRight && button(editor?'뒤로 →':'오른쪽으로 →', () => { view.close(); onMoveRight(); }, 'secondary'), onSwap && button('손패와 맞교환', () => { view.close(); onSwap(); }, 'secondary'), onCopy && button('한 장 복사', () => { view.close(); onCopy(); }, 'secondary'), onRemove && button(editor?'손패로 회수':'카드 회수', () => { view.close(); onRemove(); }, 'secondary'));
  view = modal(`${model.surface} · ${editor?'카드 편집':'형태 선택'}`, [editor&&el('p',{class:'card-editor-current',text:`현재 형태 · ${model.surface}`}),choices, extras,editor&&el('div',{class:'dialog-actions'},button('취소',()=>view.close(),'quiet'),button('완료',()=>view.close(),'primary'))]);
  view.dialog.classList.add('form-dialog');
  view.dialog.classList.add('compact-form-dialog');
  view.dialog.dataset.formCardId=model.id;
  if(editor)view.dialog.classList.add('card-editor-dialog');
  return view;
}
// The two buttons routinely used immediately after dropping a card share
// the same touch path. Mouse and keyboard still use the native click.
export function bindActionTap(control,activate){
  let contact;
  control.addEventListener('pointerdown',e=>{
    e.stopPropagation();
    if(e.pointerType==='touch')contact={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  control.addEventListener('pointercancel',()=>{contact=null;});
  // A browser can omit the compatibility click immediately after a touch drag.
  // Consume a single in-bounds tap; the shared guard rejects its later click.
  control.addEventListener('pointerup',e=>{
    if(!contact||contact.id!==e.pointerId)return;
    const start=contact,doc=control.ownerDocument;
    contact=null;
    const guard=installInputGuard(doc,doc.defaultView);
    guard.suppress(e.pointerId);
    if(!control.disabled&&!guard.blocked&&Math.hypot(start.x-e.clientX,start.y-e.clientY)<=10&&
        control.contains(doc.elementFromPoint(e.clientX,e.clientY)))activate(e);
  });
}

export function isCompletedCardTap(start,end,bounds){return Math.hypot(end.x-start.x,end.y-start.y)<8&&end.x>=bounds.left&&end.x<=bounds.right&&end.y>=bounds.top&&end.y<=bounds.bottom;}
/** Pointer capture + one pointer + 8px threshold. Zones and stable IDs are supplied by the caller. */
export function bindCardDrag(container, onDrop, { enabled = () => true, canDrop = () => true, onTap } = {}) {
  const doc=container.ownerDocument,guard=installInputGuard(doc,doc.defaultView);
  let active = null,disposed=false,scrollFrame=0;
  const resetHold=()=>{
    const hold=active?.hold;
    if(!hold)return;
    clearTimeout(hold.timer);
    cancelAnimationFrame(hold.frame);
    hold.indicator.remove();
    active.hold=null;
  };
  const clearPreview=()=>{
    const t=active.target;
    if(!t)return;
    t.zone.classList.remove('drop-zone-active','insert-full');
    t.label?.remove();
    t.card?.classList.remove('drop-before','drop-after','drop-replace');
    t.left?.node.style.removeProperty('--preview-shift');
    t.right?.node.style.removeProperty('--preview-shift');
    active.target=null;
  };
  const cleanup = (cancelled=true) => {
    if (!active) return;
    resetHold();clearPreview();const saved=active;active=null;
    cancelAnimationFrame(scrollFrame);scrollFrame=0;
    if(cancelled)guard.suppress(saved.pointerId);
    saved.ghost?.remove(); saved.node.classList.remove('drag-source');
    try { saved.body.releasePointerCapture(saved.pointerId); } catch {}
  };
  const valid=()=>active&&!disposed&&active.node.isConnected&&enabled()&&!guard.blocked&&!doc.querySelector('dialog[open]')&&active.revision===inputRevision(container);
  const targetAt = (x, y) => {
    const target = doc.elementFromPoint(x,y);
    const zone = target?.closest('[data-card-zone]');
    if (!zone || !container.contains(zone)) return null;
    if(target.closest('.comma-marker')||target.closest('button')&&!target.closest('.word-card[data-zone=sentence]'))return null;
    if(zone.dataset.cardZone==='sentence'){
      if(!active.rows){
        active.rows=dropRows([...zone.querySelectorAll('.word-card')].map(node=>{
          const {left,right,top,bottom}=node.getBoundingClientRect();
          return {id:node.dataset.cardId,node,left,right,top:top+zone.scrollTop,bottom:bottom+zone.scrollTop};
        }),active.id);
      }
      const options={cross:active.zone==='hand',touch:active.coarse,previous:active.target};
      const hold=active.hold;
      if(hold?.ready&&hold.scroll===zone.scrollTop&&Math.hypot(x-hold.x,y-hold.y)<6)options.armedId=hold.id;
      return {zone,targetZone:'sentence',...sentenceDrop(active.rows,x,y+zone.scrollTop,options)};
    }
    const card = target.closest('.word-card');
    if(['OPERATION','OBSTACLE'].includes(card?.dataset.cardKind)&&active.zone==='sentence')return null;
    if (card && zone.contains(card)) {
      const rect = card.getBoundingClientRect(); const offset = (x - rect.left) / rect.width;
      const crossZone = active.zone !== zone.dataset.cardZone;
      const mode = crossZone && offset > .2 && offset < .8 ? 'SWAP' : 'INSERT';
      const cards = [...zone.querySelectorAll('.word-card')].filter(n=>!n.hidden);
      return { zone, card, targetZone: zone.dataset.cardZone, targetCardId: card.dataset.cardId, index: Number(card.dataset.absoluteIndex??cards.indexOf(card)) + (offset > .5 ? 1 : 0), mode, after: offset > .5 };
    }
    const area=zone.getBoundingClientRect();
    const cards = [...zone.querySelectorAll('.word-card')].filter(n=>{const r=n.getBoundingClientRect();return !n.hidden&&r.bottom>area.top&&r.top<area.bottom&&r.right>area.left&&r.left<area.right;});
    if (!cards.length) return { zone, targetZone: zone.dataset.cardZone, index: 0, mode: 'INSERT' };
    let nearest = cards[0], distance = Infinity;
    for (const candidate of cards) { const rect=candidate.getBoundingClientRect(); const dx=Math.max(rect.left-x,0,x-rect.right),dy=Math.max(rect.top-y,0,y-rect.bottom); const d=dx*dx+dy*dy; if(d<distance){distance=d;nearest=candidate;} }
    const rect=nearest.getBoundingClientRect(), after=x>=rect.left+rect.width/2;
    return { zone, card:nearest, targetZone:zone.dataset.cardZone, targetCardId:nearest.dataset.cardId, index:Number(nearest.dataset.absoluteIndex??cards.indexOf(nearest))+(after?1:0), mode:'INSERT', after };
  };
  const permitted=t=>t&&canDrop({cardId:active.id,sourceZone:active.zone,targetZone:t.targetZone,targetCardId:t.targetCardId,index:t.index,mode:t.mode});
  const preview=(x,y)=>{
    let next=targetAt(x,y);
    const hover=next?.hover,hold=active.hold;
    if(hold&&(!hover||hold.id!==hover.id||hold.scroll!==next.zone.scrollTop||Math.hypot(x-hold.x,y-hold.y)>=6))resetHold();
    if(hover&&!active.hold&&permitted({...next,mode:'SWAP',targetCardId:hover.id})){
      const candidate=active.hold={id:hover.id,x,y,scroll:next.zone.scrollTop};
      const delay=active.coarse?350:250;
      // Paint above the ghost (also inside the fullscreen top layer).
      // The immutable row is in scroll coordinates, not preview coordinates.
      const label=candidate.indicator=el('span',{class:'swap-progress','aria-hidden':'true'});
      label.style.left=(hover.left+hover.right)/2+'px';
      label.style.top=(hover.top+hover.bottom)/2-next.zone.scrollTop+'px';
      label.style.setProperty('--swap-time',delay+'ms');
      (doc.fullscreenElement??doc.body).append(label);
      candidate.timer=setTimeout(()=>{
        if(candidate!==active?.hold)return;
        if(!valid())return cleanup();
        candidate.frame=requestAnimationFrame(()=>{
          if(candidate!==active?.hold)return;
          if(!valid())return cleanup();
          candidate.ready=true;
          preview(active.pointer.x,active.pointer.y);
        });
      },delay);
    }
    if(!permitted(next)){
      if(next?.targetZone==='sentence'&&active.zone==='hand'&&next.mode==='INSERT')next={...next,mode:'FULL'};
      else {resetHold();next=null;}
    }
    const old=active.target;
    if(next&&old&&old.zone===next.zone&&old.card===next.card&&old.mode===next.mode&&old.after===next.after)return;
    clearPreview();
    if(!next)return;
    active.target=next;
    if(next.mode==='FULL'){next.zone.classList.add('insert-full');return;}
    next.zone.classList.add('drop-zone-active');
    if(next.mode==='SWAP'&&next.targetZone==='sentence'){
      next.label=active.hold.indicator;
      next.label.className='swap-confirm';
      next.label.textContent='↔ 교체';
    }
    next.card?.classList.add(next.mode==='SWAP'?'drop-replace':next.after?'drop-after':'drop-before');
    const area=next.zone.getBoundingClientRect();
    for(const [item,sign] of [[next.left,-1],[next.right,1]]){
      if(!item)continue;
      const free=sign<0?item.left-area.left:area.right-item.right;
      if(free>=11)item.node.style.setProperty('--preview-shift',sign*Math.min(12,free-3)+'px');
    }
  };
  const autoScroll=()=>{
    scrollFrame=0;
    if(!active?.dragging)return;
    if(!valid()){cleanup();return;}
    const zone=container.querySelector('.combat-sentence');
    if(!zone||zone.scrollHeight<=zone.clientHeight+1)return;
    const r=zone.getBoundingClientRect(),{x,y}=active.pointer;
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return;
    const start=zone.scrollTop;
    zone.scrollTop+=y<r.top+18?-5:y>r.bottom-18?5:0;
    if(zone.scrollTop===start)return;
    preview(x,y);
    scrollFrame=requestAnimationFrame(autoScroll);
  };
  const down = e => {
    if (active || disposed || guard.blocked || !enabled() || doc.querySelector('dialog[open]') || e.button !== 0 || e.target.closest('button')) return;
    const body = e.target.closest('.card-body'), node = body?.closest('.word-card');
    if (!node || ['OPERATION','OBSTACLE'].includes(node.dataset.cardKind) || !container.contains(node) || body.tabIndex < 0 || body.getAttribute('aria-disabled')==='true') return;
    const rect=node.getBoundingClientRect();
    active = { node, body, pointerId: e.pointerId, startX:e.clientX, startY:e.clientY,lastY:e.clientY, started:performance.now(),touch:e.pointerType==='touch',coarse:['touch','pen'].includes(e.pointerType), offsetX:e.clientX-rect.left,offsetY:e.clientY-rect.top,revision:inputRevision(container), id:node.dataset.cardId, zone:node.dataset.zone, dragging:false };
    try{body.setPointerCapture(e.pointerId);}catch{cleanup();}
  };
  const move = e => {
    if (!active || e.pointerId !== active.pointerId) return;
    if(!valid()){cleanup();return;}
    const portrait=doc.documentElement.dataset.portrait==='true';
    if(portrait&&active.touch&&active.zone==='sentence'&&!active.dragging){
      const dx=e.clientX-active.startX,dy=e.clientY-active.startY;
      if(active.scrolling||Math.abs(dy)>=8&&Math.abs(dy)>Math.abs(dx)&&performance.now()-active.started<260){
        active.scrolling=true;active.node.closest('.combat-sentence').scrollTop-=e.clientY-active.lastY;active.lastY=e.clientY;e.preventDefault();return;
      }
    }
    if (!active.dragging && Math.hypot(e.clientX-active.startX,e.clientY-active.startY) >= 8) {
      active.dragging = true; active.node.classList.add('drag-source');
      const rect = active.node.getBoundingClientRect(); active.ghost = active.node.cloneNode(true);
      {
        // The fixed ghost leaves the board/hand ancestors. Freeze only its visible
        // child geometry; keep the existing root size, pointer offset and transform.
        const parts='.card-motion,.card-body,.card-topline,.card-footline,.card-word,.form-button,.card-info,.card-select';
        const copies=active.ghost.querySelectorAll(parts);
        active.node.querySelectorAll(parts).forEach((part,index)=>{
          const style=getComputedStyle(part);
          for(const name of ['display','width','height','min-height','padding','margin','gap','grid-template-rows','grid-template-columns','justify-content','align-items','align-self','font-size','line-height','position','top','right','bottom'])copies[index].style.setProperty(name,style.getPropertyValue(name));
        });
      }
      active.ghost.classList.add('drag-ghost'); active.ghost.inert=true; active.ghost.setAttribute('aria-hidden','true'); active.ghost.style.width=`${rect.width}px`; active.ghost.style.height=`${rect.height}px`; active.ghost.removeAttribute('data-card-id');(doc.fullscreenElement??doc.body).append(active.ghost);
    }
    if (!active.dragging) return;
    e.preventDefault(); active.ghost.style.left=`${e.clientX-active.offsetX}px`; active.ghost.style.top=Math.max(0,e.clientY-active.offsetY-(active.coarse?30:0))+'px';
    active.pointer={x:e.clientX,y:e.clientY};
    preview(e.clientX,e.clientY);
    if(!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);
  };
  const up = e => {
    if (!active || e.pointerId !== active.pointerId) return;
    if(!valid()){cleanup();return;}
    const saved = active;
    // Touch can omit the compatibility click after a drag in either orientation.
    const touchTap=!!onTap&&saved.touch&&!saved.dragging&&!saved.scrolling;
    const bounds=saved.body.getBoundingClientRect();
    const directTap=touchTap&&isCompletedCardTap({x:saved.startX,y:saved.startY},{x:e.clientX,y:e.clientY},bounds);
    const current=saved.dragging&&targetAt(e.clientX,e.clientY),last=saved.target;
    const near=saved.pointer&&Math.hypot(e.clientX-saved.pointer.x,e.clientY-saved.pointer.y)<(saved.coarse?12:7);
    const target=last&&last.mode!=='FULL'&&current?.zone===last.zone&&
      (last.mode==='SWAP'?current.mode==='SWAP'&&current.card===last.card&&
        (last.targetZone==='hand'||last.label?.getClientRects().length):
        near||current.mode==='INSERT'&&current.index===last.index)&&permitted(last)?last:null;
    if (saved.dragging||saved.scrolling||touchTap) { e.preventDefault();guard.suppress(saved.pointerId); }
    const unchanged=saved.zone==='sentence'&&target?.targetZone==='sentence'&&
      [...target.zone.querySelectorAll('.word-card')].indexOf(saved.node)===target.index;
    cleanup(false);
    if (saved.dragging && target && !unchanged) onDrop({cardId:saved.id,sourceZone:saved.zone,targetZone:target.targetZone,targetCardId:target.targetCardId,index:target.index,mode:target.mode});
    // A real completed touch dispatches once. Do not rely on a compatibility click
    // that the browser may omit after scrolling, and never synthesize a click.
    else if(directTap)onTap({cardId:saved.id,zone:saved.zone});
  };
  const cancel = e => { if (!e.pointerId || active?.pointerId === e.pointerId) cleanup(); };
  const native=e=>{if(e.target.closest('.word-card[data-zone=hand],.word-card[data-zone=sentence]'))e.preventDefault();};
  container.addEventListener('pointerdown',down); container.addEventListener('pointermove',move); container.addEventListener('pointerup',up); container.addEventListener('pointercancel',cancel);container.addEventListener('lostpointercapture',cancel);container.addEventListener('dragstart',native);document.addEventListener('atlas:cancel-drag',cancel);
  return () => { disposed=true;cleanup(); container.removeEventListener('pointerdown',down); container.removeEventListener('pointermove',move); container.removeEventListener('pointerup',up); container.removeEventListener('pointercancel',cancel);container.removeEventListener('lostpointercapture',cancel);container.removeEventListener('dragstart',native);document.removeEventListener('atlas:cancel-drag',cancel); };
}

/** Hand operations share physical dimensions and discard controls with words. */
function operationCard(model,{zone,displayMode,onSelect,selected,readonly,compact,onUse,useCount,useReason,useDisabled}){
 const copy=operationText(model);
 const node=el('article',{class:'word-card operation-card rarity-'+model.rarity+' polish-'+model.polish+' '+(selected?'selected ':'')+(compact?'compact ':'')+(model.temporary?'frost-card':''),dataset:{cardId:model.id,cardKind:'OPERATION',zone:zone??'readonly',temporary:String(!!model.temporary),rarity:model.rarity,polish:model.polish??0}});
 const body=el('div',{class:'card-body',role:'button',tabIndex:0,'aria-label':model.surface+' · 운영 · '+RARITY_LABELS[model.rarity]+' · 연마 +'+(model.polish??0)+' · '+copy.effect+' · '+copy.limit,title:copy.effect+' · '+copy.limit},
   el('div',{class:'card-topline'},el('span',{text:model.temporary?'빙정 · 운영':'운영'}),polishMark(model)),
   el('strong',{class:'operation-name',text:model.surface}),el('div',{class:'operation-bottom'},el('span',{class:'operation-rarity'},rarityLabel(model)),el('small',{class:'operation-limit',title:copy.limit},el('span',{class:'operation-limit-full',text:model.temporary?'전투당 1회':model.operation.afterUseDestination==='DISCARD'?'다시 뽑아 재사용':'전투당 1회'}),el('span',{class:'operation-limit-short',text:!model.temporary&&model.operation.afterUseDestination==='DISCARD'?'재사용':'1회'}))));
 body.prepend(cardEngraving());node.dataset.displayMode=displayMode;
 const explain=()=>modal(model.surface+' · 운영',[el('p',{text:RARITY_LABELS[model.rarity]+' · 연마 +'+(model.polish??0)}),el('p',{text:copy.effect+' · '+copy.limit}),useDisabled&&useReason&&el('p',{text:useReason}),el('p',{text:model.temporary?'사용 후 사용 완료로 이동하며 전투 종료 시 사라집니다. 영구 소유와 빙결핵 파괴에 포함되지 않습니다.':model.operation.afterUseDestination==='DISCARD'?'효과를 해결한 뒤 버린 카드로 이동합니다. 나중에 같은 카드를 다시 뽑으면 사용할 수 있습니다.':'사용 후 사용 완료로 이동하고 다음 전투에 돌아옵니다.'}),el('p',{text:copy.polish+' · 턴과 버리기 횟수를 소모하지 않습니다.'}),model.polish<model.operation.polishMax&&!model.temporary&&el('p',{text:polishPreview(model)})]);
 body.addEventListener('click',explain);body.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();explain();}});node.append(cardFinish(),body);
 if(onSelect){node.classList.add('selectable-card');node.append(el('div',{class:'card-footline operation-footer'},button('사용',e=>{e.stopPropagation();onUse?.();},'operation-use',{disabled:readonly||useDisabled||!onUse,'aria-label':model.surface+' 사용',title:useDisabled?useReason??'현재 유효 대상이나 손패 빈자리가 없습니다.':copy.effect,onpointerdown:e=>e.stopPropagation()}),button(selected?'✓':'□',e=>{e.stopPropagation();onSelect(model.id);},'card-select',{disabled:readonly,'aria-label':model.surface+' 버리기 선택','aria-pressed':String(selected),onpointerdown:e=>e.stopPropagation()})));}
 return node;
}

function obstacleCard(model,{zone,onSelect,selected,readonly,compact}){
 const node=el('article',{class:`word-card obstacle-card ${selected?'selected ':''}${compact?'compact ':''}`,dataset:{cardId:model.id,cardKind:'OBSTACLE',zone:zone??'readonly',temporary:'true'}});
 const body=el('div',{class:'card-body',role:'button',tabIndex:0,'aria-label':'검은 먼지 · 방해 · 상세 보기'},el('div',{class:'card-topline'},el('span',{text:'방해'})),el('strong',{class:'obstacle-name',text:model.surface}));
 const explain=()=>modal('검은 먼지 · 방해',el('p',{text:'검은 먼지는 문장에 넣을 수 없습니다. 버리세요.'}));
 body.addEventListener('click',explain);body.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();explain();}});node.append(body);
 if(onSelect){node.classList.add('selectable-card');node.append(el('div',{class:'card-footline obstacle-footer'},el('span',{text:'버리기'}),button(selected?'✓':'□',e=>{e.stopPropagation();onSelect(model.id);},'card-select',{disabled:readonly,'aria-label':'검은 먼지 버리기 선택','aria-pressed':String(selected),onpointerdown:e=>e.stopPropagation(),onkeydown:e=>e.stopPropagation()})));}
 return node;
}
