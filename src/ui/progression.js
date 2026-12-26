import {lastFeedback} from './creditFeedback.js';
import {runBadge} from './starterDeckArt.js';
import {canSaveRun} from '../services/localStore.js';
import {nextVisualSceneForRun} from '../services/scenePreloadPlan.js';
import {chooseServiceCard} from './servicePicker.js';
import {runeArt} from './runeArt.js';
import {resolvePresentationRegion} from '../services/presentationRegion.js';
import {targetGrammarModel,lessonView,openTargetGrammar} from './targetGrammar.js';
import {openBossGuide} from './bossGuide.js';
import {describeBoss} from './bossGuideModel.js';
import {panoramaPreview} from './panoramaPreview.js';
import './panorama.css';
import {soundButton} from './soundControls.js';
import {sceneBackdrop,warmSceneImages} from '../services/sceneAssets.js';
import {enemyDisplayName,enemyEnglishName,stageDisplayName} from './displayText.js';
import {usesPostBossShop,isPreparedShopIntro} from '../game/shopFlow.js';
import {introViewport} from './viewport.js';
import {hasBalance099} from '../data/betaPolicy.js';
import {runeNotice} from './runes.js';
import {WATERWAYS_HINT} from '../data/stage8.js';
import {EMBER_HINT} from '../data/stage7.js';
import {FROST_HINT} from '../data/stage6.js';
import {TURN_HAND_SEAL_HINT} from '../data/stage5.js';
import { el, button, heading, modal, confirmDialog, toast } from './dom.js';
import { renderCombat } from './combat.js';
import { isMixedOffer } from '../game/rewards.js';
import { wordCard } from './cards.js';
import { cardModel, operationText, runeUpgrade, runeDescription as describeRuneForUI } from './models.js';
import {applyStageTheme} from './theme.js';
import {hasPolishCampaign} from '../data/campaignFeatures.js';
import { runeForVersion } from '../data/runes.js';
import { stageForRun, roundsForRun } from '../data/stages.js';
import { STAGE2_VEIL_HINT } from '../data/stage2.js';

const saveAction = (state, onSaves) => onSaves && button(canSaveRun(state) ? '저장하기' : '불러오기', onSaves, 'secondary save-action');
const nav = ({ onLobby, onSaves, onDictionary, onSettings, saveLabel='저장' } = {}) => el('header', { class: 'topbar' },
  el('span', { class: 'brand-small', text: 'SYNTAX ATLAS' }),
  el('nav', {}, soundButton(), onDictionary && button('사전', onDictionary, 'quiet'), onSaves && button(saveLabel, onSaves, 'quiet'), onSettings && button('설정', onSettings, 'quiet'), onLobby && button('로비', onLobby, 'quiet')));
const metric = (value, label) => el('div', {}, el('strong', { text: value }), el('span', { text: label }));

export const HARBOR_BOSS_HINT = STAGE2_VEIL_HINT;
export function renderIntro(root, state, { viewer, saveState=state, onStart, onLobby, onDictionary, onSaves, onChooseConnector, onChooseWaterways } = {}) {
  applyStageTheme(state);
  const stage=stageForRun(state),stageId=state.progress.stageId;
  const choice=hasPolishCampaign(state)&&stageId==='stage.04'&&state.entryChoice?.pending?state.entryChoice:null;
  const cityChoice=stageId==='stage.08'&&state.waterwaysEntryChoice?.pending?state.waterwaysEntryChoice:null;
  const introductions={
    'stage.01':'단어를 모아 당신의 첫 문장을 완성하세요.',
    'stage.02':'마음을 전하는 문장과 함께 항구로 나아가세요.',
    'stage.03':'흐르는 시간을 따라 협곡을 건너세요.',
    'stage.04':'단어와 절을 이어 하늘섬을 건너세요.',
    'stage.05':'바람에 실린 소원을 따라 사막을 여행하세요.',
    'stage.06':'얼음에 비친 세계를 지나 설원을 탐험하세요.',
    'stage.07':'잿불이 남은 동굴 깊은 곳으로 나아가세요.',
    'stage.08':'오래된 물길을 따라 수로도시를 탐험하세요.',
    'stage.09':'문장들이 꿈꾸는 대서고의 문을 여세요.',
    'stage.final':'당신이 모은 단어와 문장으로 마지막 세 형상을 마주하세요.',
    'stage.10':'거대한 기둥 사이로 흐르는 별빛을 따라가세요.'
  };
  const openChoice=()=>{
    let view;
    const content=cityChoice?renderWaterwaysChoice(state,cityChoice,value=>{view.close();onChooseWaterways?.(value);}):choice?el('section',{class:'panel stage4-connector-choice','aria-label':'무료 연결어 선택'},
      el('h2',{text:'연결어 한 장을 선택하세요'}),el('p',{text:'나머지 연결어는 보상과 상점에서 얻을 수 있습니다.'}),
      el('div',{class:'reward-choices'},choice.cardDefIds.map(cardDefId=>{const model=cardModel({instanceId:'preview.'+cardDefId,cardDefId,polishLevel:0},null,state,state.wordPolishPolicy);return el('section',{class:'reward-choice'},wordCard(model,{readonly:true,compact:true}),el('p',{text:{'card.and':'그리고 · 단어와 절을 이어 줍니다.','card.but':'그러나 · 대조되는 절을 이어 줍니다.','card.because':'왜냐하면 · 이유를 나타내는 절을 이어 줍니다.'}[cardDefId]}),button(`${model.surface} 선택`,()=>{view.close();onChooseConnector?.({choiceId:choice.choiceId,entryId:choice.entryId,cardDefId});},'primary',{id:'choose-stage4-'+cardDefId.slice(5)}));})),
      el('p',{class:'helper',text:'선택 전에는 카드를 받지 않습니다. 나중에 돌아와 이어서 선택할 수 있습니다.'})):null;
    view=modal(cityChoice?'입장 카드 선택':'입장 연결어 선택',content,{wide:true,actions:button('취소',()=>view.close(),'secondary')});
    view.dialog.classList.add('entry-choice-dialog');
  };
  const preparing=usesPostBossShop(state)&&!isPreparedShopIntro(state)&&!!(choice||cityChoice);
  const placeId=resolvePresentationRegion(state),place=stageForRun({...state,progress:{...state.progress,stageId:placeId}});
  const canSave=canSaveRun(saveState);
  root.replaceChildren(nav({onLobby,onDictionary,onSaves:!canSave&&onSaves,saveLabel:'불러오기'}),el('main',{class:preparing?'shop-page harbor-page shop-entry-preparation':'intro-page'},
    preparing&&el('span',{class:'eyebrow',text:'행상인 · 다음 여정 준비'}),
    el('h1',{dataset:preparing?undefined:{chapter:stageId==='stage.final'?'FINAL STAGE':'STAGE '+stageId.slice(-2)},text:preparing?stageDisplayName(place)+' · 상점 입장 준비':stageDisplayName(stage)}),el('p',{text:preparing?stageDisplayName(stage)+' 준비 · 입장 카드를 선택하면 상점의 상품을 확인할 수 있습니다.':introductions[stageId]},runBadge(state,viewer)),
    el('div',{class:(preparing?'shop-footer':'intro-footer')+' flow-actions'},canSave&&saveAction(saveState,onSaves),button(choice||cityChoice?'입장 카드 선택':'입장하기',choice||cityChoice?openChoice:onStart,'primary start-button',{id:stageId==='stage.01'?'start-battle':'enter-stage'}))));
  if(!preparing)introViewport(root.querySelector('.intro-page'));
  const background=sceneBackdrop(root,placeId,'entry',{full:true,next:nextVisualSceneForRun(state)});return()=>background?.cleanup();
}

export function renderStageClear(root,state,{onNext,onSaves,onDictionary,onLobby}={}){
  applyStageTheme(state);
  root.replaceChildren(nav({onLobby,onDictionary}),el('main',{class:'intro-page'},
    el('span',{class:'eyebrow',text:`CHAPTER ${state.progress.stageId.slice(-2)} COMPLETE`}),el('div',{class:'intro-art',text:'🌄'}),el('h1',{text:stageDisplayName(stageForRun(state))+' 클리어'}),
    el('p',{text:hasBalance099(state)&&state.progress.stageId!=='stage.10'?(state.progress.stageId==='stage.03'?'네 번째 룬 슬롯이 열렸습니다.':'현재 덱과 룬, 골드를 가지고 다음 지역으로 이동합니다.'):state.progress.stageId==='stage.10'?'마지막 준비 상점과 최종 세 전투가 기다립니다.':state.progress.stageId==='stage.09'?'별의 회랑으로 향합니다. 상점과 일반전 보상으로 보스 공략을 준비하세요.':state.progress.stageId==='stage.08'?'몽환의 대서고로 향합니다. 일반전 보상으로 영구 덱을 준비하세요. 꿈의 도서관장 전투에는 빙정과 무료 지원이 없습니다.':state.progress.stageId==='stage.07'?'관계절 콤보와 수로도시 단어 보상 풀이 열렸습니다. 고대의 수로도시로 향합니다.':state.progress.stageId==='stage.06'?'분사 수식·수동태·사역과 지각 콤보가 열렸습니다. 잿불 동굴로 향합니다.':state.progress.stageId==='stage.05'?'비교·정도 콤보가 열렸습니다. 거울의 설원으로 향합니다.':state.progress.stageId==='stage.04'?'to부정사·동명사·기본5형식 콤보가 열렸습니다. 소원의 사막으로 향합니다.':state.progress.stageId==='stage.03'?'절 연결 콤보와 네 번째 룬 슬롯이 열렸습니다. 이음의 하늘섬으로 향합니다.':state.progress.stageId==='stage.02'?'과거·진행·완료·will 미래 콤보가 해금되었습니다. 시간의 협곡으로 향합니다.':'4형식 콤보가 활성화되고 토파즈 룬 후보가 열렸습니다.\n지금의 덱·룬·골드를 가지고 전달의 항구로 향합니다.'}),
    el('div',{class:'record-grid'},metric(state.activeCardIds.length,'현재 덱'),metric(state.runes.orderedInstanceIds.length,'나의 룬'),metric(state.economy.gold,'골드')),
    el('div',{class:'reward-footer flow-actions stage-clear-actions'},saveAction(state,onSaves),button(state.progress.stageId==='stage.10'?'최종전으로':state.progress.stageId==='stage.09'?'별의 회랑으로':state.progress.stageId==='stage.08'?'몽환의 대서고로':state.progress.stageId==='stage.07'?'고대의 수로도시로':state.progress.stageId==='stage.06'?'잿불 동굴로':state.progress.stageId==='stage.05'?'거울의 설원으로':state.progress.stageId==='stage.04'?'소원의 사막으로':state.progress.stageId==='stage.03'?'이음의 하늘섬으로':state.progress.stageId==='stage.02'?'시간의 협곡으로':'전달의 항구로',onNext,'primary',{id:'next-stage'}))));
  return warmSceneImages(root.querySelector('.intro-page'),nextVisualSceneForRun(state))??(()=>{});
}

/** Reward presentation reads frozen choices. All gameplay changes are controller commands. */
function renderLegacyReward(root, state, { command, onSaves, onDictionary, onLobby } = {}) {
  applyStageTheme(state);
  const runeDescription=(r,l)=>describeRuneForUI(r,l,state);
  const offer = state.reward;
  if (!offer) {
    root.replaceChildren(nav({ onLobby }), el('main', { class: 'reward-page' }, heading('REWARD', '보상 정보를 확인할 수 없습니다.', '저장한 원정을 불러오거나 로비에서 다시 시작할 수 있습니다.')));
    return;
  }
  const titles = { CARD_COMMON: '새로운 단어를 발견했습니다', CARD_UNCOMMON: '고급 단어를 발견했습니다', CARD_RARE: '희귀 단어를 발견했습니다',
    CARD_ENHANCE: '한 장의 카드를 연마하세요', CARD_REMOVE: '덱에서 한 장을 제거하세요', RUNE: offer.firstRuneIntro ? '첫 룬을 선택하세요' : '당신의 문장에 룬을 더하세요' };
  const description = { CARD_COMMON: '동일 등급의 후보 중 카드 한 장을 덱에 추가합니다.', CARD_UNCOMMON: '현재 판정 가능한 기본 용법으로 사용할 수 있는 카드입니다.', CARD_RARE: '카드에 등록된 현재 지원 용법으로 사용할 수 있습니다.',
    CARD_ENHANCE: '실제 강화 후 카드를 확인하고 한 장을 선택하세요. 최대 +3까지 강화합니다.', CARD_REMOVE: '선택한 실제 카드 한 장을 덱에서 제거합니다. 원정 사전에는 남습니다.',
    RUNE: offer.firstRuneIntro ? '수정은 정확한 문장, 호박은 짧은 문장, 구리는 버리기 횟수를 돕습니다.' : '같은 룬은 레벨이 오릅니다. 다른 룬은 빈 슬롯에 장착하거나 기존 룬과 교체합니다.' };
  let pending = false;
  const choose = async (choiceId, options = {}) => {
    if (pending) return;
    pending = true;
    try {
      const result = await command({ type: choiceId === 'SKIP' ? 'SKIP_REWARD' : 'CHOOSE_REWARD', offerId: offer.offerId, choiceId, ...options });
      if (result?.needsReplacement) showReplacement(choiceId);
      else if (result?.needsConfirmation) confirmDialog('카드 제거 확인', result.message, '확인하고 제거', () => choose(choiceId, { ...options, confirmRemoval: true }));
      else if (!result?.ok && result?.message) toast(result.message);
    } finally { pending = false; }
  };
  function showReplacement(choiceId) {
    let dialog;
    const replacementCards = state.runes.orderedInstanceIds.map((instanceId) => {
      const instance = state.runes.instances[instanceId], definition = runeForVersion(instance.runeId,state);
      return el('section', { class: 'reward-choice', style: `--rune-color:${definition.color}` },
        runeArt(definition,{size:'offer'}), el('h3', { text: definition.nameKo }),
        el('p', { text: `Lv.${instance.level} · ${runeDescription(definition, instance.level)}` }),
        button('이 룬과 교체', () => { dialog.close(); choose(choiceId, { replaceRuneInstanceId: instanceId }); }, 'primary', { 'aria-label': `${definition.nameKo}와 교체` }));
    });
    dialog = modal('교체할 룬을 선택하세요', [el('p', { class: 'body-copy', text: '교체한 룬은 이번 원정에서 사라집니다. 취소하면 기존 룬과 현재 보상이 유지됩니다.' }),
      el('div', { class: 'reward-choices' }, replacementCards)], { wide: true, actions:button('교체 취소', () => dialog.close(), 'secondary') });
  }
  const isTargets = ['CARD_ENHANCE', 'CARD_REMOVE'].includes(offer.type);
  const choices = offer.choices.map((choice) => {
    if (choice.runeId) {
      const definition = runeForVersion(choice.runeId,state);
      const old = state.runes.orderedInstanceIds.map((id) => state.runes.instances[id]).find((entry) => entry.runeId === choice.runeId);
      const level = (old?.level ?? 0) + 1;
      return el('section', { class: 'reward-choice', style: `--rune-color:${definition.color}`, dataset: { choiceId: choice.choiceId, runeId: choice.runeId } },
        runeArt(definition,{size:'offer'}), el('h3', { text: definition.nameKo }),
        el('small', { text: old ? `강화 후 Lv.${level}` : 'Lv.1 · 새 룬' }),
        el('p', { text: runeDescription(definition, level) }),
        button(old ? '레벨 올리기' : '이 룬 선택', () => choose(choice.choiceId), 'primary', { 'aria-label': `${definition.nameKo} 선택`, disabled: choice.disabled }));
    }
    const instance = choice.cardInstanceId ? state.cardInstances[choice.cardInstanceId] : { instanceId: `preview.${choice.choiceId}`, cardDefId: choice.cardDefId, polishLevel: 0, specialEffectId: null };
    if (!instance) return el('section', { class: 'reward-target' }, el('p', { text: '현재 덱에 없는 카드입니다.' }));
    const polish=offer.type==='CARD_ENHANCE'&&!choice.disabled;
    const model = cardModel(polish?{...instance,polishLevel:(instance.polishLevel??0)+1}:instance,null,state,state.wordPolishPolicy);
    const action = offer.type === 'CARD_ENHANCE' ? (choice.disabled ? '강화 완료' : '연마') : offer.type === 'CARD_REMOVE' ? '이 카드 제거' : '이 카드 선택';
    return el('section', { class: isTargets ? 'reward-target' : 'reward-choice', dataset: { choiceId: choice.choiceId, cardInstanceId: instance.instanceId } },
      wordCard(model, { readonly: true, compact: isTargets }), polish&&el('small',{class:'polish-preview-label',text:'연마 후 미리보기'}), !isTargets && el('p', { text: model.glossKo }),
      choice.reasonKo && el('small', { text: choice.reasonKo }),
      button(action, () => choose(choice.choiceId), choice.disabled ? 'secondary' : 'primary', { disabled: choice.disabled, 'aria-label': `${model.surface} ${action}` }));
  });
  root.replaceChildren(nav({ onLobby, onSaves, onDictionary }), el('main', { class: 'reward-page' },
    el('div', { class: 'reward-heading' }, el('span', { class: 'eyebrow', text: `이전 버전 저장 · BATTLE 1-${state.progress.battleNumber} · VICTORY` }),
      el('h1', { text: titles[offer.type] }), el('p', { text: description[offer.type] }), el('small', { text: `현재 골드 ${state.economy.gold} · 승리 골드 정산 완료` })),
    offer.emptyReasonKo && el('p', { class: 'panel body-copy', text: offer.emptyReasonKo.replaceAll('재화','골드') }),
    el('div', { class: isTargets ? 'reward-grid' : 'reward-choices' }, choices),
    el('div', { class: 'reward-footer flow-actions' }, button(`건너뛰기 · +${offer.skipGold} 골드`, () => choose('SKIP'), 'secondary flow-forward', { id: 'skip-reward' }))));
}

const preparationViews=new WeakMap();
export function renderBetween(root, state, { viewer, onNext, onSaves, onDictionary, onSettings, onLobby, onBack, first=false, saveState=state, encounterIndex=state.progress.roundIndex+1 } = {}) {
  preparationViews.get(root)?.();
  applyStageTheme(state);
  const next=roundsForRun(state)[encounterIndex];
  const preview={...state,progress:{...state.progress,roundIndex:encounterIndex,battleNumber:next.battleNumber},combat:{enemyState:next}};
  const target=targetGrammarModel(preview,{preview:true}),panorama=panoramaPreview(state.progress.stageId,next,enemyDisplayName(next));
  const top=nav({onLobby,onDictionary,onSettings});top.classList.add('preparation-topbar');
  top.querySelector('.brand-small').classList.add('eyebrow');
  top.querySelector('.brand-small').textContent=state.progress.stageId==='stage.final'?`FINAL BOSS - ${encounterIndex+1} / ${stageDisplayName(stageForRun(state))}`:`${stageDisplayName(stageForRun(state))} · ${first?'전투 준비':'다음 전투'}`;
  root.replaceChildren(top,el('main',{class:'intro-page battle-preparation panorama-preparation'},panorama.element,
    el('div',{class:'preparation-scroll'},el('div',{class:'preparation-identity'},el('h1',{text:enemyDisplayName(next)}),enemyEnglishName(next)&&el('small',{text:enemyEnglishName(next)}),el('small',{class:next.kind==='NORMAL'?'':'preparation-boss-badge',text:next.kind==='NORMAL'?'일반 전투':'BOSS'})),el('section',{class:'preparation-guide'},
      lessonView(target),
      el('div',{class:'preparation-links'},
        button('목표 문법',()=>openTargetGrammar(preview,{preview:true}),'secondary preparation-target'),
        describeBoss(next,{run:preview,preview:true})&&button('보스 공략',()=>openBossGuide(next,{run:preview,preview:true}),'secondary preparation-boss'))),
      el('p',{class:'preparation-resources',text:`덱 ${state.activeCardIds.length}장 · 룬 ${state.runes.orderedInstanceIds.length}개 · ${state.economy.gold} 골드`},runBadge(state,viewer))),
    el('div',{class:'reward-footer preparation-actions flow-actions'},onBack&&button('지역 입장으로',onBack,'secondary',{id:'preparation-back'}),
      saveAction(saveState,onSaves),button(first?'전투 시작':'다음 전투',onNext,'primary',{id:first?'first-battle-start':'next-battle'}))));
  const cleanup=()=>{panorama.cleanup();if(preparationViews.get(root)===cleanup)preparationViews.delete(root);};
  preparationViews.set(root,cleanup);return cleanup;
}

export function renderResult(root, state, { viewer, onNew, onRetrySeed, onLoad, onSaves, onLobby, onRecords } = {}) {
  applyStageTheme(state);
  const complete = state.status === 'CONTENT_COMPLETE',corridor=state.progress.contentBoundary==='STAGE10_END',library=state.progress.contentBoundary==='STAGE9_END',waterways=state.progress.contentBoundary==='STAGE8_END',ember=state.progress.contentBoundary==='STAGE7_END',snow=state.progress.contentBoundary==='STAGE6_END',desert=state.progress.contentBoundary==='STAGE5_END',sky=state.progress.contentBoundary==='STAGE4_END',harbor=state.progress.contentBoundary==='STAGE2_END',canyon=state.progress.contentBoundary==='STAGE3_END';
  const enemy = state.combat?.enemyState;
  if(!complete){
    const best=state.finale?.bestAttackSnapshot;
    const boss=describeBoss(enemy,{run:state}),m=enemy?.bossMechanic;
    const tip=m?.id==='DUAL_RELATIVE_SEAL'&&!m.unlocked?'다음에는 주격 관계절과 목적격 관계절을 한 문장에 넣으세요.':
      boss?.examples.length&&boss.sections.length?boss.strategy:null;
    root.replaceChildren(nav({onLobby}),el('main',{class:'result-page defeat-summary'},
      el('h1',{text:'이번 원정은 여기까지'}),
      runBadge(state,viewer),
      el('div',{class:'record-grid'},metric(Math.max(0,state.progress.battleNumber-1),'클리어 전투 수'),metric(state.stats.bestAttack,'최고 위력')),
      best?.sentenceText&&el('section',{},el('h2',{text:'최고의 문장'}),el('p',{text:best.sentenceText})),
      lastFeedback(state,'result'),
      tip&&el('p',{class:'helper',text:tip}),
      el('div',{class:'reward-footer flow-actions'},
       onRetrySeed&&button('같은 시드로 재도전',onRetrySeed,'primary'),button('새 원정',onNew,'secondary',{id:'new-run-result'}),
       onLoad&&button('불러오기',onLoad,'quiet'),onRecords&&button('기록 보기',onRecords,'quiet'))));
    sceneBackdrop(root,'defeat','background',{full:true});
    return;
  }
  const actions = [button('완료 상태 저장', onSaves, 'secondary'), button('기록 보기', onRecords, 'secondary'),button('새 원정', onNew, 'primary', { id: 'new-run-result' })];
  root.replaceChildren(nav({ onLobby }), el('main', { class: 'result-page' },
    el('span', { class: 'eyebrow', text: `CHAPTER COMPLETE · VERSION ${harbor?'0.2':state.version}` }),
    el('div', { class: 'intro-art'+(waterways?' waterways-open-gate':''), text: corridor?'✦':library?'📚':waterways?'🏇':'🌄',...waterways?{'aria-label':'고대 수호대장이 연 보관소 문'}:{} }),
    el('h1', { text: corridor?'별의 회랑 완료':library?'몽환의 대서고 완료':waterways?'고대의 수로도시 완료':ember?'잿불 동굴 완료':snow?'거울의 설원 완료':desert?'소원의 사막 완료':sky?'이음의 하늘섬 완료':canyon?'시간의 협곡 완료':harbor?'전달의 항구 완료':'시작의 초원 클리어' }),
    el('p', { text: corridor?'별의 회랑을 통과했습니다. 이번 버전의 여정은 여기까지입니다.':library?'총 42전투를 마쳤습니다. 명사절과 가주어·진주어로 꿈의 도서관장을 넘어섰습니다. 다음 지역은 아직 제공하지 않습니다.':waterways?'총 37전투를 마쳤습니다. 고대 수호대장이 보관소로 향하는 길을 열었습니다. 다음 새 원정의 정규 보상 풀에 수로도시 단어가 추가됩니다. 다음 지역 전투는 아직 제공하지 않습니다.':ember?'총 32전투를 마쳤습니다. 잠든 잿불룡을 넘어 잿불 동굴을 건넜습니다. 다음 지역은 아직 제공하지 않습니다.':snow?'총 27전투를 마쳤습니다. 다음 새 원정의 정규 보상 풀에 설원 단어가 추가됩니다. 비교 콤보 해금은 각 원정의 진행을 따릅니다. 다음 지역은 아직 제공하지 않습니다.':desert?'총 22전투를 마쳤습니다. 봉인에 맞서 소원의 사막을 건넜습니다. 다음 지역은 아직 제공하지 않습니다.':sky?'총 17전투를 마쳤습니다. 연결의 보호막을 넘어 하늘길을 열었습니다. 다음 지역은 아직 제공하지 않습니다.':canyon?'총 12전투를 마쳤습니다. 시간의 골렘을 공략하고 룬 슬롯 4칸을 열었습니다. 다음 지역은 아직 제공하지 않습니다.':harbor?'전달의 항구 완료 — 0.2 제공 구간을 모두 플레이했습니다.\n총 7전투를 마쳤습니다. 다음 지역은 후속 버전에서 이어집니다.':'이 저장은 이전 버전의 시작의 초원 구간입니다.\n0.2의 새 지역은 새 원정에서 시작할 수 있습니다.' }),
    el('div', { class: 'record-grid' }, metric(state.stats.bestAttack, '이번 원정 최고 공격'), metric(state.economy.gold, '보유 골드'), metric(state.stats.attacks, '확정한 공격')),
    el('p', { class: 'helper', text: '최종 여정과 엔딩은 아직 제공하지 않습니다. 여행자·난이도 1로 새 원정을 시작할 수 있습니다.' }),
    el('div', { class: 'reward-footer flow-actions' }, actions)));
}

/** Mixed reward UI holds only a temporary target view; frozen candidates stay in RunState. */
export function renderReward(root,state,handlers={}){
  if(!isMixedOffer(state.reward)){renderLegacyReward(root,state,handlers);return warmSceneImages(root.lastElementChild,nextVisualSceneForRun(state))??(()=>{});}
  const runeDescription=(r,l)=>describeRuneForUI(r,l,state);
  const {command,onSaves,onDictionary,onLobby}=handlers,offer=state.reward;
  const backdrop=renderCombat(root,state,{locked:true,openOverlay:()=>{}});
  backdrop.element.classList.remove('presentation-locked');
  backdrop.element.classList.add('reward-backdrop');
  const auxiliary = open => () => {
    if (pending || !access.isConnected) return;
    open?.(() => {
      if (!pending && access.isConnected) showChoices();
    });
  };
  const access=el('div',{class:'reward-access flow-actions'},saveAction(state,auxiliary(onSaves)),button('사전',auxiliary(onDictionary),'secondary'),button('로비',onLobby,'quiet'),button('보상 다시 열기',showChoices,'primary'));
  root.append(access);
  let pending=false;
  async function choose(choice,options={}){
    if(pending)return;pending=true;
    try{
      const result=await command({type:choice==='SKIP'?'SKIP_REWARD':'CHOOSE_REWARD',offerId:offer.offerId,choiceId:choice==='SKIP'?'SKIP':choice.choiceId,...options});
      if(result?.needsReplacement)showReplacement(choice);
      else if(result?.needsConfirmation){let d;d=modal('카드 제거 확인',el('p',{text:result.message}),{actions:[button('취소',()=>{d.close();showTargets(choice);},'secondary'),button('확인하고 제거',()=>choose(choice,{...options,confirmRemoval:true}),'primary')]});}
      else if(!result?.ok&&result?.message)toast(result.message);
      return result;
    }finally{pending=false;}
  }
  function runeCard(choice,action){
    const def=runeForVersion(choice.runeId,state),upgrade=choice.role==='OWNED_UPGRADE';
    const info=choice.ownedLevel?runeUpgrade(def,choice.ownedLevel,choice.offeredLevel,state):runeDescription(def,choice.offeredLevel);
    return el('section',{class:'reward-choice',style:`--rune-color:${def.color}`,dataset:{choiceId:choice.choiceId,runeId:choice.runeId}},
      runeArt(def,{size:'offer'}),el('h3',{text:def.nameKo}),
      el('small',{text:upgrade?'보유 룬 강화':choice.ownedLevel?'룬 강화':'Lv.1 · 새 룬'}),
      el('p',{text:info}),runeNotice(choice.runeId,state),
      upgrade&&el('details',{},el('summary',{text:'효과 확인'}),
        el('p',{text:'현재 · '+runeDescription(def,choice.ownedLevel)}),
        el('p',{text:'강화 후 · '+runeDescription(def,choice.offeredLevel)})),
      button(choice.ownedLevel>=3?'최고 레벨':upgrade?'강화하기':choice.ownedLevel?'룬 강화':'룬 획득',action,'primary',{disabled:choice.ownedLevel>=3||choice.disabled}));
  }
  function showReplacement(choice){
    const next=runeForVersion(choice.runeId,state);
    const view=modal('교체할 룬을 선택하세요',[el('p',{class:'rune-replacement',text:'교체 후 · '+next.nameKo+' Lv.'+choice.offeredLevel+' · '+runeDescription(next,choice.offeredLevel)}),el('p',{class:'helper',text:'현재 장착 중인 룬입니다. 취소하면 보상 후보와 기존 룬이 그대로 유지됩니다.'}),el('div',{class:'reward-choices'},state.runes.orderedInstanceIds.map(id=>{const r=state.runes.instances[id],def=runeForVersion(r.runeId,state);return el('section',{class:'reward-choice'},runeArt(def,{size:'offer'}),el('h3',{text:`${def.nameKo} Lv.${r.level}`}),el('p',{text:runeDescription(def,r.level)}),button('이 룬과 교체',()=>choose(choice,{replaceRuneInstanceId:id}),'primary'));}))],{wide:true,onClose:()=>{if(view.wasDismissed()&&access.isConnected)showChoices();},actions:button('교체 취소',showChoices,'secondary')});}
  function showTargets(choice){
    chooseServiceCard(state,{kind:choice.serviceKind,ids:choice.targetCardIds,onBack:showChoices,
     commit:id=>choose(choice,{targetCardInstanceId:id,...(choice.serviceKind==='REMOVE'?{confirmRemoval:true}:{})})});
  }
  let hint=handlers.saveHint;
  function showChoices(){const summary=state.combat.victorySummary;
    modal(!offer.choices.length?'전투 승리 · 획득 가능한 룬이 없습니다':offer.firstRuneIntro?'첫 룬을 선택하세요':'전투 승리 · 보상 하나를 선택하세요',[
      el('p',{class:'victory-summary',text:summary?'taaffeiteVictoryGold' in summary?
        `기본 +${summary.baseGold} · 남은 턴 +${summary.turnBonusGold} · 타파이트 +${summary.taaffeiteVictoryGold} · 획득 골드 +${summary.totalGold}`:`획득 골드 +${summary.totalGold}`:'승리 골드 정산 완료'}),
      lastFeedback(state,'result'),
      hint&&el('p',{class:'helper recovery-tip',text:hint}),
      offer.firstRuneIntro&&el('p',{class:'helper',text:'수정은 완벽한 문장, 호박은 짧은 문장, 구리는 버리기 횟수를 돕습니다.'}),
      el('div',{class:'reward-choices mixed-rewards'},offer.choices.map(choice=>{
        if(choice.kind==='RUNE')return runeCard(choice,()=>choose(choice));
        if(choice.kind==='SERVICE')return el('section',{class:'reward-choice service-choice',dataset:{choiceId:choice.choiceId,serviceKind:choice.serviceKind}},el('div',{class:'service-symbol',text:choice.serviceKind==='POLISH'?'✦':'−'}),el('h3',{text:choice.serviceKind==='POLISH'?'카드 연마':'카드 제거'}),el('p',{text:choice.serviceKind==='POLISH'?'카드 한 장을 더 강하게 만듭니다.':'카드 한 장을 덱에서 뺍니다.'}),button(choice.targetCardIds?.length===0?'대상 없음':choice.serviceKind==='POLISH'?'연마할 카드 고르기':'제거할 카드 고르기',()=>showTargets(choice),'primary',{disabled:choice.targetCardIds?.length===0}));
        const model=cardModel({instanceId:choice.choiceId,cardDefId:choice.cardDefId,polishLevel:0},null,state,state.wordPolishPolicy);return el('section',{class:'reward-choice',dataset:{choiceId:choice.choiceId}},wordCard(model,{readonly:true}),el('p',{text:model.cardKind==='OPERATION'?operationText(model).effect:model.glossKo}),button('덱에 추가',()=>choose(choice),'primary'));
      }))],{wide:true,actions:[saveAction(state,auxiliary(onSaves)),button('사전',auxiliary(onDictionary),'quiet'),button(`건너뛰기 · +${offer.skipGold} 골드`,()=>choose('SKIP'),'secondary flow-forward',{id:'skip-reward'})]});
    hint=null;
  }
  if(handlers.reveals)void handlers.reveals.then(()=>{if(access.isConnected)showChoices();});
  else showChoices();
  const stop=warmSceneImages(backdrop.element,nextVisualSceneForRun(state),backdrop.imagesReady);
  return ()=>{stop?.();backdrop.cleanup();};
}

function renderWaterwaysChoice(state,offer,onChoose){
 const submit=(choice,confirmNone=false)=>onChoose?.({offerId:offer.offerId,choice,confirmNone});
 return el('section',{class:'panel waterways-entry-choice','aria-label':'수로도시 입장 선택'},el('h2',{text:'관계사 한 장을 선택하세요'}),el('p',{text:'이미 가지고 있어도 한 장 더 선택할 수 있습니다. 받지 않아도 보상이나 골드를 대신 지급하지 않습니다.'}),el('div',{class:'reward-choices'},...['WHO','WHICH'].map(choice=>{const lemma=choice.toLowerCase(),model=cardModel({instanceId:'preview.'+lemma,cardDefId:'card.'+lemma,polishLevel:0},null,state,state.wordPolishPolicy);return el('section',{class:'reward-choice'},wordCard(model,{readonly:true,compact:true}),el('p',{text:'현재 보유 '+offer.ownedCounts[lemma]+'장'}),button(lemma+' 선택',()=>submit(choice),'primary',{id:'choose-stage8-'+lemma}));}),el('section',{class:'reward-choice'},el('h3',{text:'받지 않기'}),el('p',{text:'현재 that '+offer.ownedCounts.that+'장 · 기존 덱으로 진행합니다.'}),button('받지 않기',()=>offer.needsNoneConfirmation?confirmDialog('관계사 없이 진행할까요?','현재 who·which·that이 없습니다. 고대 수호대장은 한 문장 안의 주격·목적격 관계절을 요구하며, 보스전에서는 부족한 공략 카드를 전투 중에만 지원합니다.','그대로 진행',()=>submit('NONE',true)):submit('NONE'),'secondary',{id:'choose-stage8-none'}))));
}
