import {describeBoss,bossStatusView,openBossGuide} from './bossGuide.js';
import {bindBossView,bossViewFor} from './bossView.js';
import {fateStatusText} from '../engine/fateThreads.js';
import {flashFormChange,clearFormFeedback} from './cardFeedback.js';
import './feedbackPolish.css';
import {lastFeedback} from './creditFeedback.js';
import './discard020.css';
import {openTargetGrammar,regionBonusSummary} from './targetGrammar.js';
import {soundButton} from './soundControls.js';
import {attachCommaTool} from './commaTool.js';
import {sceneBackdrop,prepareSceneImages} from '../services/sceneAssets.js';
import {attachMonster,monsterViewFor} from './monsterArt.js';
import {enemyDisplayName,enemyEnglishName,stageDisplayName} from './displayText.js';
import {finaleStatusText} from './finale.js';
import {observeBoard} from './boardLayout.js';
import {fullscreenButton,cardPager} from './viewport.js';
import {normalResistanceRatio} from '../engine/normalResistance.js';
import {frameLabel} from '../engine/foresight.js';
import {battleLearningGuide} from '../data/battleLearningGuide.js';
import {WATERWAYS_HINT} from '../data/stage8.js';
import {EMBER_HINT} from '../data/stage7.js';
import {applyStageTheme} from './theme.js';
import {FROST_HINT} from '../data/stage6.js';
import {sealExplanation as TURN_HAND_SEAL_HINT} from './displayText.js';

import {isTurnSealed} from '../game/turnHandSeal.js';
import {SKY_SHIELD_HINT} from '../data/stage4.js';
import {pickOperation} from './operationPicker.js';
import {operationAvailability} from '../game/operations.js';
import {runeView,bindRuneDrag,openEquippedRunes} from './runes.js';
export {runeView} from './runes.js';
import {stageForRun} from '../data/stages.js';
import {TIME_GOLEM_HINT} from '../data/stage3.js';
import { el, button, modal, confirmDialog, toast } from './dom.js';
import { wordCard, formMenu, bindCardDrag, bindActionTap } from './cards.js';
import { cardModel, runeDescription } from './models.js';
import {isGuided,tutorialCommand,guidedAllowed} from '../game/guidedTutorial.js';


const displayedSealKeys=new WeakMap();
let operationCommandSerial=0;

function stageStar(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 10 14');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d','M5 0 Q5 7 10 7 Q5 7 5 14 Q5 7 0 7 Q5 7 5 0');
 path.setAttribute('fill','currentColor');
 svg.append(path);
 return svg;
}

export function renderCombat(root,state,{command,openOverlay,selected=new Set(),locked=false,handSelection=()=>null,onTutorialSkip,previous=null,speed=1}={}){
  const battleKey=`${state.runId}:${state.combat.enemyState.id}:${state.tutorialSession?.sessionId??''}`;
  const retained=previous?.battleKey===battleKey?previous:null;
  previous?.cleanup({preserveStage:!!retained});
  applyStageTheme(state);
  const finale=state.progress.stageId==='stage.final',corridor=state.progress.stageId==='stage.10',library=state.progress.stageId==='stage.09',waterways=state.progress.stageId==='stage.08',ember=state.progress.stageId==='stage.07';
  const combat=state.combat,enemy=combat.enemyState,rules=combat.rulesSnapshot,harbor=state.progress.stageId==='stage.02',canyon=state.progress.stageId==='stage.03',sky=state.progress.stageId==='stage.04',snow=state.progress.stageId==='stage.06',desert=state.progress.stageId==='stage.05',stage=stageForRun(state);
  locked=locked||combat.phase==='OPERATION_PRESENTING';
  const guided=isGuided(state);if(guided)selected=new Set(state.tutorialSession.selectedIds);
  let cleanupDrag,handPager,cleanupBoard,attack,prepare;
  let discardMode=!guided&&combat.exchangesRemaining>0&&(retained?.discardMode??false);
  // A check alone doesn't enter the exclusive discard picker.
  let explicitDiscard=discardMode&&retained.explicitDiscard;
  let exchangePending=false;
  let lastExchangeAt=retained?.lastExchangeAt??-Infinity;
  const portrait=()=>document.documentElement.dataset.portrait==='true';

  for(const id of selected)if(!combat.handIds.includes(id))selected.delete(id);
  const guide=battleLearningGuide(state);
  const issue=el('div',{class:'score-label',dataset:{presentation:'label'}});
  const score=el('div',{class:'score-number',dataset:{presentation:'score'},hidden:true,text:'0'});
  const learningGuide=el('div',{class:'score-idle', 'aria-hidden':'true'});
  const scoreWrap=el('div',{class:'score-stage'},score,el('div',{class:'score-copy'},issue,learningGuide));
  const sentence=el('div',{class:'sentence-cards combat-sentence',dataset:{cardZone:'sentence',presentation:'sentence'}});
  const hand=el('div',{class:'hand-cards',dataset:{cardZone:'hand'}});
  function doCommand(cmd){
    const punctuation=cmd.type==='SET_COMMA'||cmd.type==='REMOVE_COMMA';
    if(!locked&&(cmd.type==='EXCHANGE'||state.betaPolicy&&!explicitDiscard&&['OPEN_OPERATION','USE_OPERATION','CANCEL_OPERATION'].includes(cmd.type)||(!exchangePending&&(!discardMode||(punctuation&&!explicitDiscard)))))
      return command(tutorialCommand(state,cmd));
  }
  async function openForm(id,{editor=false}={}){
    if(locked||discardMode)return;
    if(!editor&&guided&&guidedAllowed(state,tutorialCommand(state,{type:'TUTORIAL_FORM_OPEN',cardId:id}))){const r=await doCommand({type:'TUTORIAL_FORM_OPEN',cardId:id});if(!r?.ok)return;}
    const slot=combat.sentenceSlots.find(s=>s.cardInstanceId===id);if(!slot)return;
    const model=cardModel(state.cardInstances[id],slot.selection,state,state.wordPolishPolicy),index=combat.sentenceSlots.indexOf(slot);
    const editing={editor,onMoveLeft:()=>doCommand({type:'REORDER_SENTENCE',cardId:id,index:Math.max(0,index-1)}),onMoveRight:()=>doCommand({type:'REORDER_SENTENCE',cardId:id,index:Math.min(combat.sentenceSlots.length-1,index+1)}),onRemove:()=>doCommand({type:'RETURN_CARD',cardId:id}),onSwap:()=>{let swap;swap=modal('손패와 맞교환',el('div',{class:'form-choices'},combat.handIds.filter(handId=>cardModel(state.cardInstances[handId],null,state,state.wordPolishPolicy).cardKind==='WORD').map(handId=>{
      const sealed=isTurnSealed(state,handId),word=cardModel(state.cardInstances[handId],null,state,state.wordPolishPolicy).surface;
      return button(word+(sealed?' · 봉인':''),()=>{swap.close();doCommand({type:'SWAP_CARDS',handCardId:handId,sentenceCardId:id});},'secondary',{disabled:sealed});
    })));}};
    formMenu(model,model.forms,async formId=>{const result=await command({type:'SET_FORM',cardId:id,formId});if(result?.ok&&formId!==model.formId)flashFormChange(root,id);},portrait()&&!editor?{}:editing);
  }
  async function useCard(id){
    if(locked||guided)return;const model=cardModel(state.cardInstances[id],null,state,state.wordPolishPolicy);
    const request={type:'USE_OPERATION',sourceCardId:id,expectedRevision:state.revision,battleId:enemy.id,commandId:`operation.ui.${state.runId}.${state.revision}.${++operationCommandSerial}`};
    if(model.operation.selectionMode!=='DIRECT'){await doCommand(request);return;}
    const opened=await doCommand({type:'OPEN_OPERATION',sourceCardId:id});if(!opened?.ok)return;
    if(state.betaPolicy)return pickOperation({state,model,opened,request,command:doCommand});
    let view,confirmed=false;view=modal(model.surface+' · 뽑을 카드 선택',[el('p',{text:'단어 이름순입니다. 뽑을 순서는 표시하지 않습니다. 취소하면 카드를 사용하지 않습니다.'}),el('div',{class:'operation-target-list'},opened.candidates.map(candidate=>{const candidateModel=cardModel(state.cardInstances[candidate.cardInstanceId],null,state,state.wordPolishPolicy);const targetButton=button('',async()=>{const result=await doCommand({...request,...opened.operationRequest,targetCardId:candidate.cardInstanceId});if(result?.ok){confirmed=true;view.close();}},'secondary operation-target'+(candidateModel.temporary?' frost-target':''),{dataset:{targetId:candidate.cardInstanceId},'aria-label':candidate.name+' · 연마 +'+candidate.polishLevel});targetButton.append(wordCard(candidateModel,{readonly:true,compact:true}),el('span',{text:'선택'}));return targetButton;})),button('탐색 취소',()=>view.close(),'quiet')],{onClose:()=>{if(!confirmed)doCommand({type:'CANCEL_OPERATION'});}});
  }
  const confirmExchange=button('',async()=>{
    if(locked||exchangePending||combat.exchangesRemaining===0)return;
    const cardIds=[...selected].filter(id=>combat.handIds.includes(id));
    // A checked card is already a complete selection: the next click submits,
    // rather than consuming an extra click to enter mobile selection mode.
    if(!cardIds.length){
      // A second tap can land on the freshly rendered empty button.
      if(!guided&&performance.now()-lastExchangeAt>250){explicitDiscard=discardMode=!discardMode;renderHand();}
      return;
    }
    lastExchangeAt=performance.now();
    exchangePending=true;discardMode=false;renderHand();
    try{await doCommand({type:'EXCHANGE',cardIds});}
    finally{exchangePending=false;if(hand.isConnected)renderHand();}
  },'secondary',{id:'discard-selected'});
  const cancelExchange=button('취소',()=>{if(locked||exchangePending||guided)return;discardMode=false;selected.clear();renderHand();},'quiet portrait-discard-cancel',{hidden:true});
  const tip=el('span',{class:'selection-tip',role:'status',text:'버릴 카드를 고르세요.',hidden:true});
  const toggleSelection=id=>{if(locked||exchangePending||combat.exchangesRemaining===0||!combat.handIds.includes(id))return;if(guided){doCommand({type:'TUTORIAL_SELECT',cardId:id});return;}selected.has(id)?selected.delete(id):selected.add(id);discardMode=selected.size>0;renderHand();};
  // In explicit mobile discard mode body/use taps select physical cards only.
  // Their normal word/operation actions remain unchanged outside that mode.
  hand.addEventListener('click',e=>{if(!discardMode||locked||exchangePending)return;const card=e.target.closest('.word-card[data-card-kind]');if(card&&e.target.closest(state.betaPolicy&&!explicitDiscard?'.card-body':'.card-body,.operation-use')){e.preventDefault();e.stopPropagation();toggleSelection(card.dataset.cardId);}},true);
  hand.addEventListener('keydown',e=>{if(!['Enter',' '].includes(e.key)||!discardMode||locked||exchangePending)return;const card=e.target.closest('.word-card[data-card-kind]');if(card&&e.target.closest(state.betaPolicy&&!explicitDiscard?'.card-body':'.card-body,.operation-use')){e.preventDefault();e.stopPropagation();if(!e.repeat)toggleSelection(card.dataset.cardId);}},true);
  function renderHand(){
    const selecting=discardMode;
    if(!selecting)explicitDiscard=false;
    commaTool.setBlocked?.(explicitDiscard||exchangePending);
    const focus=hand.contains(document.activeElement)?document.activeElement:null;
    const focusedId=focus?.closest('.word-card')?.dataset.cardId;
    const focusedPart=['card-select','card-body','card-info','operation-use'].find(cls=>focus?.classList.contains(cls));
    hand.classList.toggle('expanded-hand',combat.handIds.length>10);
    hand.replaceChildren(...combat.handIds.map(id=>wordCard(cardModel(state.cardInstances[id],handSelection(id),state,state.wordPolishPolicy),{zone:'hand',sealed:isTurnSealed(state,id),selected:selected.has(id),readonly:locked||exchangePending,onSelect:()=>toggleSelection(id),onActivate:()=>selecting?toggleSelection(id):doCommand({type:'ADD_CARD',cardId:id}),onUse:()=>selecting&&(!state.betaPolicy||explicitDiscard)?toggleSelection(id):useCard(id),useDisabled:(!selecting||state.betaPolicy&&!explicitDiscard)&&!operationAvailability(state,id).ok,useReason:operationAvailability(state,id).message,useCount:operationAvailability(state,id).actualDrawCount})));
    if(combat.exchangesRemaining===0)hand.querySelectorAll('.card-select').forEach(n=>{n.disabled=true;});
    tip.hidden=!selecting||selected.size>0;
    confirmExchange.textContent=selected.size?`${selected.size}장 버리기`:selecting?'버리기 취소':'카드 버리기';
    if(attack){
     clear.disabled=locked||selecting||exchangePending||!recoverable;
     sentence.inert=explicitDiscard||exchangePending||(selecting&&!combat.commaUnlocked);
    }
    confirmExchange.classList.toggle('discard-ready',selected.size>0);
    confirmExchange.classList.toggle('discard-prompt',selecting&&selected.size===0);
    confirmExchange.disabled=locked||exchangePending||(guided&&selected.size===0)||combat.exchangesRemaining===0;
    cancelExchange.hidden=guided||(!selecting&&!selected.size);cancelExchange.disabled=locked||exchangePending;
    hand.classList.toggle('discard-selecting',selecting);
    if(attack)attack.disabled=locked||exchangePending||!combat.sentenceSlots.length||selecting;
    if(prepare)prepare.disabled=locked||exchangePending||selecting;
    if(!combat.handIds.length)hand.append(el('p',{class:'helper',text:'손패가 비었습니다. 턴 넘기기로 다음 턴 카드를 뽑을 수 있습니다.'}));
    handPager?.update();
    if(focusedId&&focusedPart){
      const same=[...hand.children].find(n=>n.dataset.cardId===focusedId&&!n.hidden);
      same?.querySelector('.'+focusedPart)?.focus({preventScroll:true});
    }
  }
  sentence.append(...combat.sentenceSlots.map(slot=>wordCard(cardModel(state.cardInstances[slot.cardInstanceId],slot.selection,state,state.wordPolishPolicy),{zone:'sentence',readonly:locked,onActivate:id=>doCommand({type:'RETURN_CARD',cardId:id}),onForm:id=>openForm(id),onEdit:id=>openForm(id,{editor:true})})));
  if(!combat.sentenceSlots.length&&!guided)sentence.append((!locked&&lastFeedback(state,'board'))||el('div',{class:'board-placeholder'},el('p',{text:'손패에서 단어 카드를 눌러 문장을 만드세요.'})));
  const status=el('aside',{class:'status-panel'},el('div',{},el('div',{class:'status-label',text:'남은 턴'}),el('div',{class:'turn-count'},combat.turnsRemaining,el('small',{text:` / ${rules.turnLimit}`})),el('div',{class:'turn-pips','aria-label':`남은 턴 ${combat.turnsRemaining}`},Array.from({length:rules.turnLimit},(_,i)=>el('i',{class:i<combat.turnsRemaining?'filled':''})))),el('div',{class:'resource-row'},el('span',{text:'버리기'}),el('strong',{text:`${combat.exchangesRemaining}회`})),el('div',{class:'resource-row'},el('span',{text:'골드'}),el('strong',{text:`${state.economy.gold} ◈`})),el('div',{class:'status-nav'},button('사전',()=>openOverlay('dictionary'),'quiet',{disabled:locked,dataset:{overlay:'dictionary'}}),button('내 덱',()=>openOverlay('deck'),'quiet',{disabled:locked}),button('도감',()=>openOverlay('records'),'quiet',{disabled:locked}),button('기록',()=>openOverlay('recent'),'quiet',{disabled:locked}),button('저장',()=>openOverlay('saves'),'quiet',{disabled:locked}),button('설정',()=>openOverlay('settings'),'quiet',{disabled:locked})));
  const runePanel=el('aside',{class:'rune-panel',style:`--rune-slots:${Math.max(1,state.runes.slotLimit)}`},el('div',{class:'rune-title'},button('나의 룬',e=>openEquippedRunes(state,{source:e.currentTarget,command,readonly:locked||guided}),'rune-title-action',{'aria-label':'나의 룬 · 장착 목록과 발동 조건','aria-haspopup':'dialog',disabled:locked||guided}),el('span',{text:`${state.runes.orderedInstanceIds.length} / ${state.runes.slotLimit}`})),...state.runes.orderedInstanceIds.map((id,index)=>runeView(state.runes.instances[id],{index,total:state.runes.orderedInstanceIds.length,readonly:locked||guided,run:state,command,version:state.version,entry:!combat.battleDirty,onOrder:(from,to)=>{const ids=[...state.runes.orderedInstanceIds];const [r]=ids.splice(from,1);ids.splice(to,0,r);doCommand({type:'REORDER_RUNES',instanceIds:ids});}})),...Array.from({length:state.runes.slotLimit-state.runes.orderedInstanceIds.length},()=>el('div',{class:'rune-slot empty',role:'img','aria-label':'비어 있는 룬 슬롯'})));
  const enemyArea=el('section',{class:'enemy-area'},el('div',{class:'enemy-avatar',dataset:{presentation:'enemy',defeated:String(enemy.hp===0)},style:enemy.hp===0?'opacity:0':null,text:enemy.emoji||'🌱'}),el('div',{class:'enemy-info'},el('div',{class:'enemy-label',text:enemyEnglishName(enemy)}),el('h2',{text:enemyDisplayName(enemy)}),el('div',{class:'hp-track'},el('div',{class:'hp-fill',dataset:{presentation:'hp-fill'},style:`width:${enemy.hp/enemy.maxHp*100}%`})),el('div',{class:'enemy-hp',dataset:{presentation:'hp'},text:`${enemy.hp} / ${enemy.maxHp}`})),el('span',{class:'region-bonus',text:guide.bonus}),enemy.bossMechanic?.id==='SVOO_VEIL'&&el('span',{class:'boss-veil',dataset:{presentation:'boss-veil',active:String(enemy.bossMechanic.active)},text:enemy.bossMechanic.active?'보호 장막 · 피해 ×¼ · 4형식으로 해제':'보호 장막 해제'}));
  const prepared=retained?null:prepareSceneImages(state.progress.stageId,enemy.enemyId,'combat',enemy.bossMechanic);
  const motion={effectsOff:document.body.classList.contains('effects-off'),reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
  const detach=retained?null:attachMonster(enemyArea.querySelector('.enemy-avatar'),enemy,enemyDisplayName(enemy),prepared,motion);
  const cleanupMonster=retained?.cleanupMonster??(()=>{bossViewFor(shell)?.cleanup();detach();});
  if(finale)enemyArea.querySelector('.enemy-info').append(el('p',{class:'finale-status',dataset:{presentation:'finale-status'},role:'status','aria-live':'polite',text:finaleStatusText(enemy.bossMechanic,state)}));
  const resistance=normalResistanceRatio(state.version,state.progress.stageId,enemy.kind);
  if(resistance)enemyArea.querySelector('.enemy-info').append(el('span',{class:'normal-resistance',text:`일반전 저항 ${Math.round(100*(resistance.den-resistance.num)/resistance.den)}% · 지역 점수 보너스 후 적용`}));
  if(enemy.bossMechanic?.id==='FATE_FORESIGHT_THREADS')enemyArea.querySelector('.enemy-info').append(el('span',{class:'clause-threads',dataset:{presentation:'fate-threads'},role:'status','aria-live':'polite',text:fateStatusText(enemy.bossMechanic)}));
  if(enemy.bossMechanic?.id==='FATE_FORESIGHT')enemyArea.querySelector('.enemy-info').append(el('span',{class:'foresight-memory',dataset:{presentation:'foresight-memory'},role:'status','aria-live':'polite',text:'예견 · 직전 문형 '+frameLabel(enemy.bossMechanic.rememberedFrame)}));
  if(enemy.bossMechanic?.id==='FATE_CLAUSE_THREADS')enemyArea.querySelector('.enemy-info').append(el('span',{class:'clause-threads',dataset:{presentation:'clause-threads'},role:'status','aria-live':'polite',text:Object.entries({ACTIVE:'행동',PASSIVE:'흔적',COUNTERFACTUAL:'가능성'}).map(([key,label])=>`${label} ${enemy.bossMechanic.threads[key]?'●':'○'}`).join(' · ')}));
  if(library){const r=combat.libraryTurnEnds?.at(-1);enemyArea.append(el('div',{class:'library-turn-status',role:'status','aria-live':'polite',dataset:{presentation:'library-turn-end'},text:enemy.bossMechanic?(r?r.killed?'꿈의 도서관장 격파':r.suppressed?'이전 턴 회복 저지':r.actualHeal?`이전 턴 회복 +${r.actualHeal}`:'이전 턴 회복 0':'턴 종료 회복 · 최대 1000'):'빙정은 이번 전투에서만 사용합니다.'}));}
  if(harbor&&enemy.bossMechanic)enemyArea.append(button('장막 공략',()=>modal('항구 수문장',el('p',{text:stage.bossHintKo})),'quiet'));
  if(waterways){enemyArea.append(el('div',{class:'waterways-tools'},enemyArea.querySelector('.region-bonus'),el('small',{class:'waterways-focus',text:guide.title}),el('small',{text:state.progress.roundIndex===4?'목적격 생략 가능 · 공격 간 누적 없음':state.progress.roundIndex===2?'where·when 빙정은 제출 시 깨집니다.':'주격·목적격은 관계절 안의 역할입니다.'}),button('고대 수호대장 공략',()=>modal('고대 수호대장 · 이중 연결 인장',el('p',{text:WATERWAYS_HINT})),'quiet waterways-strategy',{disabled:locked||guided})));if(enemy.bossMechanic?.id==='DUAL_RELATIVE_SEAL'){enemyArea.querySelector('.enemy-avatar').classList.add('waterways-knight');enemyArea.querySelector('.enemy-avatar').dataset.gateOpen=String(enemy.hp===0&&enemy.bossMechanic.unlocked);enemyArea.querySelector('.enemy-info').append(el('span',{class:'relative-seal',dataset:{presentation:'relative-seal',unlocked:String(enemy.bossMechanic.unlocked)},role:'status','aria-live':'polite',text:enemy.bossMechanic.unlocked?'이중 인장 해제':'이중 인장'}));}}
  if(ember){
    enemyArea.append(el('div',{class:'ember-tools'},enemyArea.querySelector('.region-bonus'),el('small',{class:'ember-focus',text:guide.title}),el('span',{class:'dust-counter',text:`전투 한정 먼지 ${combat.temporaryCardIds.length} / ${combat.dustSupplyTrace.count}장`}),button('먼지와 검댕 비늘',()=>modal('잿불 동굴 · 먼지와 비늘',[el('p',{text:'검은 먼지는 조합하거나 사용할 수 없지만 버릴 수 있습니다. 보급과 재활용으로 뽑힐 수 있으며 전투가 끝나면 모두 사라집니다.'}),el('p',{text:EMBER_HINT})]),'quiet ember-strategy',{disabled:locked||guided})));
    if(enemy.bossMechanic?.id==='EMBER_SCALE_SHIELD')enemyArea.querySelector('.enemy-info').append(el('span',{class:'ember-scale',dataset:{presentation:'ember-scale',active:String(enemy.bossMechanic.active)},role:'status','aria-live':'polite',text:enemy.bossMechanic.active?'검댕 비늘 · 피해 75% 감소':'검댕 비늘 해제'}));
  }
  if(snow){enemyArea.append(el('div',{class:'canyon-tools snow-tools'},enemyArea.querySelector('.region-bonus'),el('small',{class:'canyon-focus',text:'빙정은 공격 제출 시 깨지고 전투 종료 시 사라집니다.'}),button('빙정과 거울뿔 사슴',()=>modal('거울뿔 사슴 · 빙결핵',el('p',{text:FROST_HINT})),'quiet canyon-strategy',{disabled:locked||guided})));if(enemy.bossMechanic?.id==='FROST_CRYSTAL_LOCK')enemyArea.querySelector('.enemy-info').append(el('div',{class:'frost-crystals',dataset:{presentation:'frost-crystals'},role:'status','aria-live':'polite',text:'◆'.repeat(enemy.bossMechanic.crystalsRemaining)+'◇'.repeat(5-enemy.bossMechanic.crystalsRemaining)+' · 빙결핵 '+enemy.bossMechanic.crystalsRemaining+' / 5 · '+(enemy.bossMechanic.crystalsRemaining?'격파 방지':'모두 파괴')}));}
  if(desert){
    enemyArea.append(el('div',{class:'canyon-tools desert-tools'},enemyArea.querySelector('.region-bonus'),el('small',{class:'canyon-focus',text:guide.title}),button('스핑크스 공략',()=>modal('소원의 황금 석상 · 이번 턴 봉인',el('p',{text:TURN_HAND_SEAL_HINT})),'quiet canyon-strategy',{disabled:locked||guided})));
    const seal=enemy.bossMechanic;
    if(seal?.id==='TURN_HAND_SEAL'&&state.status==='BATTLE'&&enemy.hp>0){
      const model=seal.sealedCardId&&state.cardInstances[seal.sealedCardId]?cardModel(state.cardInstances[seal.sealedCardId],null,state,state.wordPolishPolicy):null;
      enemyArea.querySelector('.enemy-info').append(el('p',{class:'boss-seal-status',role:'status','aria-live':'polite',title:TURN_HAND_SEAL_HINT,text:model?'이번 턴 봉인: '+model.surface+(combat.handIds.includes(model.id)?' · 버리기 가능':' · 현재 손패 밖'):'이번 턴 봉인 대상 없음'}));
    }
  }
  if(sky){enemyArea.append(el('div',{class:'canyon-tools'},enemyArea.querySelector('.region-bonus'),el('small',{class:'canyon-focus',text:guide.title}),button('문지기 공략',()=>modal('하늘길의 문지기',el('p',{text:SKY_SHIELD_HINT})),'quiet canyon-strategy',{disabled:locked||guided})));if(enemy.bossMechanic?.id==='CLAUSE_LINK_SHIELD')enemyArea.querySelector('.enemy-info').append(el('span',{class:'boss-veil sky-shield',dataset:{presentation:'boss-veil',active:String(enemy.bossMechanic.active)},text:enemy.bossMechanic.active?'연결 보호막 · 피해 50%':'연결 보호막 해제'}));}
  if(canyon){
    enemyArea.append(el('div',{class:'canyon-tools'},enemyArea.querySelector('.region-bonus'),el('small',{class:'canyon-focus',text:guide.title}),button('시간의 골렘 공략',()=>modal('시간의 골렘 · 세 시간 부위',el('p',{text:TIME_GOLEM_HINT})),'quiet canyon-strategy',{disabled:locked||guided})));
  }
  if(enemy.bossMechanic?.id==='TIME_GOLEM'){
    const b=enemy.bossMechanic;enemyArea.append(el('div',{class:'golem-phases',dataset:{presentation:'golem-phases'}},...b.phases.map((p,i)=>el('div',{class:`golem-phase ${p.broken?'broken':i===b.activePhase?'active':'locked'}`,dataset:{phaseId:p.id,phaseIndex:String(i)}},el('strong',{class:'golem-phase-label',text:`${['🛡 과거의 갑옷','⚙ 현재의 엔진','✦ 미래의 신경'][i]} · ${p.broken?'파괴':i===b.activePhase?'활성':'잠금'}`}),el('div',{class:'hp-track'},el('div',{class:'hp-fill',style:`width:${p.hp/p.maxHp*100}%`})),el('small',{class:'golem-phase-hp',text:`${p.hp} / ${p.maxHp}`})))));
  }
  // Keep the regional guide left of the enemy, and live mechanic state beside its HP.
  const tactics=el('aside',{class:'enemy-tactics'});
  for(const node of [...enemyArea.children]){
    if(node.matches('.region-bonus,.canyon-tools,.waterways-tools,.ember-tools,button'))tactics.append(node);
    else if(node.matches('.boss-veil,.library-turn-status'))enemyArea.querySelector('.enemy-info').append(node);
  }
  const dustCounter=tactics.querySelector('.dust-counter');if(dustCounter)enemyArea.querySelector('.enemy-info').append(dustCounter);
  // Keep basic HP readable while only a long, live boss status may scroll.
  const enemyInfo=enemyArea.querySelector('.enemy-info');
  if(describeBoss(enemy,{run:state})){
    for(const node of [...enemyInfo.children])if(!node.matches('.enemy-label,h2,.hp-track,.enemy-hp'))node.remove();
    enemyInfo.append(bossStatusView(enemy,{run:state}));
  }
  const vitals=el('div',{class:'enemy-vitals'}),mechanics=el('div',{class:'enemy-mechanics'});
  for(const node of [...enemyInfo.children]){
    (node.matches('.enemy-label,h2,.hp-track,.enemy-hp')?vitals:mechanics).append(node);
  }
  enemyInfo.append(vitals,mechanics);
  const bonusSummary=regionBonusSummary(guide),hasBonus=!!bonusSummary;
  const bonusLine=hasBonus&&el('button',{type:'button',class:'region-bonus-line quiet',disabled:locked,onclick:()=>openTargetGrammar(state)},
    el('span',{class:'region-bonus'},...bonusSummary.split(/(×[\d.]+)/).map(text=>/^×[\d.]+$/.test(text)?el('b',{class:'region-bonus-rate',text}):el('span',{class:'region-bonus-condition',text}))));
  // The live mechanic indicators remain by HP; help opens without occupying layout space.
  tactics.replaceChildren(el('div',{class:'mobile-resources','aria-label':'전투 자원'},
    ...[['남은 턴',`${combat.turnsRemaining}/${rules.turnLimit}`],['버리기',`${combat.exchangesRemaining}회`],['골드',String(state.economy.gold)]].map(([label,value])=>el('div',{},el('span',{text:label}),el('strong',{text:value})))),
    el('div',{class:'battle-target-guide',dataset:{hasBonus:String(hasBonus)}},bonusLine,
      el('div',{class:'battle-guide-actions'},button('목표 문법',()=>openTargetGrammar(state),'quiet target-grammar',{disabled:locked}),describeBoss(enemy,{run:state})&&button('보스 공략',()=>openBossGuide(enemy,{run:state,command:doCommand}),'quiet boss-guide-button',{disabled:locked}))));
  enemyArea.prepend(tactics);
  const submitAttack=()=>doCommand({type:'SUBMIT',displayedCards:[...sentence.querySelectorAll('.word-card')].map(n=>({
    id:n.dataset.cardId,def:n.dataset.definition,form:n.dataset.form,
    surface:n.querySelector('.card-word')?.textContent,temporary:n.dataset.temporary==='true'
  }))});
  let shell=el('main',{class:`game-shell responsive-battle discard-compact ${locked?'presentation-locked':''}`},el('header',{class:'game-header'},el('div',{class:'stage-path'},el('span',{class:'active',text:finale?`FINAL BOSS - ${state.progress.roundIndex+1}`:`STAGE ${Number(state.progress.stageId.slice(-2))}-${state.progress.roundIndex+1}`}),stageStar(),el('h1',{text:stageDisplayName(stage)})),el('span',{class:'brand-small',text:'SYNTAX ATLAS'}),el('div',{class:'header-actions'},soundButton(),fullscreenButton(),button('로비',()=>openOverlay('lobby'),'quiet',{disabled:locked}))),enemyArea,el('div',{class:'combat-middle'},status,el('section',{class:'sentence-area'},el('div',{class:'board-heading'},el('strong',{text:'문장 조합대'}),el('span',{class:'sentence-count',text:`${combat.sentenceSlots.length} / ${rules.sentenceLimit}장`})),scoreWrap,sentence,el('div',{class:'combat-actions'},button('조합대 비우기',()=>doCommand({type:'CLEAR_SENTENCE'}),'quiet',{id:'clear-sentence',title:'손패 빈자리만큼 오른쪽 카드부터 회수합니다.',disabled:locked||!combat.sentenceSlots.length}),button('공격',submitAttack,'primary attack-button',{id:'attack-submit',disabled:locked||!combat.sentenceSlots.length}),button('턴 넘기기',()=>doCommand({type:'PREPARE'}),'secondary prepare-button',{disabled:locked}))),runePanel),el('section',{class:'hand-section'},el('div',{class:'exchange-row'},),cancelExchange,tip,button('',()=>openOverlay('draw'),'pile-button',{disabled:locked}),el('div',{class:'hand-center'},el('div',{class:'hand-title'},el('span',{text:`나의 손패 ${combat.handIds.length}/${rules.handLimit}`})),hand),button('',()=>openOverlay('discard'),'pile-button pile-discard',{disabled:locked})));
  // Move the same command button, never clone it: guided targets, disabled state
  // and one-submit semantics are shared by desktop and handheld layouts.
  const actions=shell.querySelector('.combat-actions'),clear=actions.querySelector('#clear-sentence');
  attack=shell.querySelector('#attack-submit');prepare=actions.querySelector('.prepare-button');
  bindActionTap(attack,submitAttack);
  const heading=shell.querySelector('.board-heading'),count=combat.sentenceSlots.length;
  const recoverable=Math.min(count,Math.max(0,rules.handLimit-combat.handIds.length));
  clear.hidden=!count;
  clear.textContent=recoverable&&recoverable<count?'오른쪽 '+recoverable+'장 회수':'↶ 모두 회수';
  if(!recoverable&&count){
   clear.title='손패가 가득 찼습니다.';
   clear.setAttribute('aria-description',clear.title);
  }
  heading.querySelector('strong').after(clear);
  const tools=shell.querySelector('.exchange-row');
  const handSection=shell.querySelector('.hand-section'),drawPile=handSection.querySelector('.pile-button'),discardPile=handSection.querySelector('.pile-discard');
  const dictionary=button('사전',()=>openOverlay('dictionary'),'secondary hand-dictionary',{disabled:locked});
  const infoBand=el('section',{class:'portrait-info-band','aria-label':'지역 보너스와 장착 룬'});shell.append(infoBand);
  const bottomActions=el('nav',{class:'portrait-bottom-actions','aria-label':'전투 행동'});shell.append(bottomActions);
  const attackRail=el('aside',{class:'mobile-attack-rail','aria-label':'공격 조작'});
  shell.querySelector('.combat-middle').append(attackRail);
  const placeActions=()=>{
    const currentGuide=shell.querySelector('.battle-target-guide'),currentBand=shell.querySelector('.portrait-info-band');
    if(portrait()){
      currentBand.append(currentGuide,runePanel);

    }else {
      const landscape=document.documentElement.dataset.handheld==='true';
      const tactics=shell.querySelector('.enemy-tactics');
      // Move the same rune instances and help controls; their command handlers,
      // presentation anchors and current ordering remain attached to live nodes.
      if(landscape){tactics.append(runePanel);shell.querySelector('.enemy-info').append(currentGuide);}
      else {tactics.append(currentGuide);shell.querySelector('.combat-middle').insertBefore(runePanel,attackRail);}
    }
    const widePhone=!portrait()&&document.documentElement.dataset.handheld==='true';
    const host=portrait()?bottomActions:widePhone?tools:actions;
    for(const panel of [actions,bottomActions,tools])panel.classList.toggle('core-actions',panel===host);
    if(!portrait())dictionary.remove();
    if(widePhone){
      handSection.insertBefore(drawPile,handSection.querySelector('.hand-center'));handSection.append(discardPile);
      shell.querySelector('.sentence-area').append(clear);
    }else{
      heading.querySelector('strong').after(clear);
      if(portrait())tools.append(dictionary);
      tools.append(drawPile,discardPile);
    }
    if(attack.parentNode!==host||confirmExchange.parentNode!==host)host.append(prepare,attack,confirmExchange);
    if(host===actions){
      actions.style.removeProperty('--attack-offset');
      const r=actions.getBoundingClientRect(),mid=shell.getBoundingClientRect();
      const offset=mid.left+mid.width/2-r.x-r.width/2;
      if(Math.abs(offset)<=(r.width-454)/2)actions.style.setProperty('--attack-offset',offset+'px');
    }
    renderHand();
  };
  document.addEventListener('atlas:viewport',placeActions);
  const openBattleMenu=()=>modal('전투 메뉴',el('div',{class:'battle-menu'},...['dictionary','deck','records','recent','exhausted','saves','settings','lobby'].map((id,i)=>button(['사전','내 덱','도감','기록','사용 완료','저장','설정','로비'][i],()=>openOverlay(id),'secondary'))));
  shell.querySelector('.header-actions').append(button('메뉴',openBattleMenu,'quiet mobile-battle-menu',{disabled:locked}));
  shell.classList.toggle('harbor-combat',harbor);shell.classList.toggle('canyon-combat',canyon);shell.classList.toggle('sky-combat',sky);shell.classList.toggle('desert-combat',desert);shell.classList.toggle('snow-combat',snow);shell.classList.toggle('ember-combat',ember);shell.classList.toggle('waterways-combat',waterways);
  const cleanupRunes=bindRuneDrag(runePanel,(from,to)=>{const ids=[...state.runes.orderedInstanceIds];ids.splice(to,0,...ids.splice(from,1));doCommand({type:'REORDER_RUNES',instanceIds:ids});},{enabled:()=>!locked&&!guided});
  shell.querySelector('.pile-button').append(el('span',{text:'뽑을 카드'}),el('strong',{text:combat.drawIds.length}));shell.querySelector('.pile-discard').append(el('span',{text:'버린 카드'}),el('strong',{text:combat.discardIds.length}));
  if(retained){
    const stable=retained.element,stage=stable.querySelector('.enemy-area');
    // Keep the connected image/animation subtree. Only changed HP/mechanic information is replaced.
    const oldInfo=[...stage.children].filter(n=>!n.matches('.monster-slot,.enemy-avatar'));
    const nextInfo=[...enemyArea.children].filter(n=>!n.matches('.monster-slot,.enemy-avatar'));
    for(let i=0;i<nextInfo.length;i++){if(!oldInfo[i])stage.append(nextInfo[i]);else if(nextInfo[i].matches('.enemy-tactics,.enemy-info')||oldInfo[i].outerHTML!==nextInfo[i].outerHTML)oldInfo[i].replaceWith(nextInfo[i]);}
    for(const n of oldInfo.slice(nextInfo.length))n.remove();
    for(const name of ['combat-middle','hand-section','portrait-bottom-actions','portrait-info-band'])stable.querySelector('.'+name).replaceWith(shell.querySelector('.'+name));
    stable.className=shell.className;
    const oldHeader=stable.querySelector('.game-header'),nextHeader=shell.querySelector('.game-header');
    oldHeader.querySelectorAll('button').forEach((n,i)=>{n.disabled=nextHeader.querySelectorAll('button')[i]?.disabled??false;});
    shell=stable;
    const avatar=stage.querySelector('.enemy-avatar');
    if(combat.phase!=='PRESENTING'){
      if(enemy.bossMechanic?.id==='TIME_GOLEM')monsterViewFor(avatar)?.sync(enemy.bossMechanic,enemy.hp===0,motion);
      bossViewFor(shell)?.sync(enemy.bossMechanic,enemy.hp===0);
    }
    if(enemy.hp===0){monsterViewFor(avatar)?.reset(true,enemy.bossMechanic);avatar.style.opacity='0';}
  }else{sceneBackdrop(shell,state.progress.stageId,'combat',{prepared})?.classList.add('combat-backdrop');root.replaceChildren(shell);}
  shell.dataset.inputRevision=String(state.revision);
  if(!retained&&enemy.bossMechanic&&describeBoss(enemy,{run:state}))bindBossView(shell,enemy);
  // Keep the same live phase nodes as browser bars consume or release the second row.
  const placePhases = () => {
    const stage = shell.querySelector('.enemy-area');
    const phases = stage.querySelector('.golem-phases');
    if (!phases) return;
    const {handheld,portable} = document.documentElement.dataset;
    const inHpPanel = handheld === 'true' || (portable === 'true' && stage.clientHeight < 200);
    const host = inHpPanel ? stage.querySelector('.enemy-mechanics') : stage;
    if (phases.parentElement !== host) host.append(phases);
  };
  placePhases();document.addEventListener('atlas:viewport',placePhases);
  const menu=button('메뉴',()=>modal('전투 메뉴',el('div',{class:'battle-menu'},...['dictionary','deck','records','recent','exhausted','saves','settings'].map((id,i)=>button(['사전','내 덱','도감','기록','사용 완료','저장','설정'][i],()=>openOverlay(id),'secondary')))),'quiet compact-battle-menu',{disabled:locked});status.append(el('div',{class:'compact-battle-controls'},button('사전',()=>openOverlay('dictionary'),'quiet compact-dictionary',{disabled:locked}),button('도감',()=>openOverlay('records'),'quiet compact-records',{disabled:locked}),button('저장',()=>openOverlay('saves'),'quiet compact-saves',{disabled:locked}),menu));
  handPager=cardPager(hand,{title:()=>`나의 손패 ${combat.handIds.length}/${rules.handLimit}`,label:'손패',pageSize:14,selected:()=>selected.size,memory:retained?.handPageMemory??{page:0}});
  const commaTool=attachCommaTool(shell,combat,{command:doCommand,locked});
  placeActions();
  // Only a live turn change stamps the new copies. First render (including a
  // restored battle) records the keys without replaying the original event.
  const seal=enemy.bossMechanic;
  const turn=seal?.id==='TURN_HAND_SEAL'?seal.lastAppliedTurnKey:seal?.id==='FINALE_DEEP'?seal.lastHandSealTurnKey:null;
  if(turn){
    const prior=displayedSealKeys.get(root),keys=new Set();
    const moving=retained&&prior&&!document.hidden&&!document.body.classList.contains('effects-off')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const id of seal.sealedWordIds??[seal.sealedCardId]){
      if(!id||!isTurnSealed(state,id))continue;
      const key=`${battleKey}:${turn}:${id}`;
      keys.add(key);
      if(!moving||prior.has(key))continue;
      const card=[...hand.querySelectorAll('.turn-sealed:not([hidden])')].find(n=>n.dataset.cardId===id);
      card?.querySelector('.word-seal')?.animate?.([{transform:'scale(1.2)'},{transform:'none'}],{duration:130/speed,easing:'ease-out'});
      card?.querySelector('.seal-slash')?.animate?.([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],{duration:100/speed,easing:'ease-out'});
    }
    displayedSealKeys.set(root,keys);
  }
  const arena=shell.querySelector('.enemy-area');
  const stageGeometry=new ResizeObserver(()=>{
    const r=arena.getBoundingClientRect();
    shell.style.setProperty('--portrait-stage-bottom',`${r.bottom-shell.getBoundingClientRect().top}px`);
    arena.dataset.guideSpace=r.height<78?'minimal':r.height<112?'compact':'regular';
  });
  stageGeometry.observe(arena);
  cleanupBoard=observeBoard(sentence);
  if(portrait()&&retained)sentence.scrollTop=retained.boardScroll??0;
  cleanupDrag=bindCardDrag(shell,d=>{if(d.sourceZone==='hand'&&d.targetZone==='sentence'){if(d.mode==='SWAP'&&d.targetCardId)doCommand({type:'SWAP_CARDS',handCardId:d.cardId,sentenceCardId:d.targetCardId});else doCommand({type:'ADD_CARD',cardId:d.cardId,index:d.index});}else if(d.sourceZone==='sentence'&&d.targetZone==='hand'){if(d.mode==='SWAP'&&d.targetCardId)doCommand({type:'SWAP_CARDS',sentenceCardId:d.cardId,handCardId:d.targetCardId});else doCommand({type:'RETURN_CARD',cardId:d.cardId});}else if(d.sourceZone==='sentence'&&d.targetZone==='sentence'){doCommand({type:'REORDER_SENTENCE',cardId:d.cardId,index:d.index});}},{onTap:({cardId,zone})=>zone==='sentence'?doCommand({type:'RETURN_CARD',cardId}):doCommand({type:'ADD_CARD',cardId}),enabled:()=>!locked&&!exchangePending&&!commaTool.placing&&!discardMode,canDrop:d=>d.sourceZone==='hand'&&d.targetZone==='hand'?false:d.mode==='SWAP'?!guided&&d.targetCardId!==d.cardId&&!isTurnSealed(state,d.sourceZone==='hand'?d.cardId:d.targetCardId):d.sourceZone===d.targetZone?true:d.targetZone==='sentence'?combat.sentenceSlots.length<rules.sentenceLimit:combat.handIds.length<rules.handLimit});
  const escape=e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]')&&!locked&&!exchangePending&&!guided){discardMode=false;selected.clear();renderHand();}};window.addEventListener('keydown',escape);
  const removePhasesListener=()=>document.removeEventListener('atlas:viewport',placePhases);
  let cleaned=false;
  return{battleKey,imagesReady:prepared?.gate,cleanupMonster,get discardMode(){return discardMode;},get explicitDiscard(){return explicitDiscard;},get lastExchangeAt(){return lastExchangeAt;},get boardScroll(){return sentence.scrollTop;},handPageMemory:handPager.memory,matches:next=>`${next.runId}:${next.combat?.enemyState.id}:${next.tutorialSession?.sessionId??''}`===battleKey,cleanup({preserveStage=false}={}){if(cleaned)return;cleaned=true;clearFormFeedback(root);removePhasesListener();document.removeEventListener('atlas:viewport',placeActions);if(!preserveStage){cleanupMonster();shell.querySelector('.scene-backdrop')?.cleanup?.();}stageGeometry.disconnect();commaTool.cleanup();handPager.cleanup();cleanupBoard();cleanupRunes();cleanupDrag();window.removeEventListener('keydown',escape);},beginPresentation(){score.hidden=false;if(shell.querySelector('.score-idle'))shell.querySelector('.score-idle').hidden=true;},showAnalysis(analysis){issue.textContent=analysis.messageKo||'문장을 확인하세요.';if(shell.querySelector('.score-idle'))shell.querySelector('.score-idle').hidden=true;for(const id of analysis.issues?.flatMap(i=>i.cardIds||[])||[]){[...shell.querySelectorAll('[data-card-id]')].find(n=>n.dataset.cardId===id)?.classList.add('grammar-error');}},element:shell};
}
