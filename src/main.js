import {cancelWarmImages} from './services/imagePreparation.js';
import {captureCardMovement,presentCardMovement} from './ui/cardMovement.js';
import {showTransactionFeedback} from './ui/transactionFeedback.js';
import './ui/playFeedback.css';
import {openClearLeaderboard,renderFinalClear} from './ui/finale.js';
import {canSelectDifficulty} from './game/difficulty.js';
import {acknowledgeStarterDecks,mergeStarterDecks,pendingStarterDeckIds,unlockedStarterDeckIds} from './game/starterUnlocks.js';
import {warmStarterArt} from './ui/starterDeckArt.js';
import {showStarterReveals} from './ui/starterReveal.js';
import {LocalLeaderboardRepository,MemoryLeaderboardRepository,rulesetForRun} from './services/clearLeaderboard.js';
import {DIFFICULTY_RULESETS,publicRuleset} from '../shared/hallLocalContract.js';
import {HallOfFameService,isEndedHallRun,shouldCaptureHallResult} from './services/hallOfFame.js';
import {createFirestoreHallTransport} from './services/firestoreHallTransport.js';
import {openHallOfFame,hallStatusText} from './ui/hallOfFame.js';
import {renderEnding} from './ui/ending.js';
import {canAutoPlayEnding} from './ui/endingEligibility.js';
import {installOrientationGate} from './ui/orientation.js';
import {installViewport,syncFullscreenButtons,watchTitleWeight} from './ui/viewport.js';
import {presentOperation} from './ui/operationPresentation.js';
import {isGuided,isCombatFirst,tutorialCommand,tutorialPanel} from './game/guidedTutorial.js';
import {finishGuidedAttack,attachGuidedCoach,showScoreGate,skipTutorialButton} from './ui/guidedCoach.js';
import {wordCard} from './ui/cards.js';
import {cardModel,operationPolishPreview} from './ui/models.js';
import {attachTutorial,explainFirstAttack,openTutorialPractice} from './ui/tutorial.js';
import './ui/styles.css';
import './ui/responsive.css';
import './ui/learning012.css';
import './ui/input.css';
import './ui/mobile.css';
import './ui/mobileBoard.css';
import './ui/visibleLayout.css';
import './ui/interfaceCohesion.css';
import './ui/pcBattlePolish.css';
import './ui/immersiveBattle.css';
import './ui/immersiveModals.css';
import './ui/guidedCompact.css';
import './ui/battleRefinement.css';
import './ui/regionalIdentity.css';
import './ui/runeArt.css';
import './ui/runeFX.css';
import './ui/polishFeedback0181.css';
import './ui/combatPolish0181.css';
import './ui/scoreHeat0181.css';
import './ui/cardDetailPolish0182.css';
import './ui/portraitFlows.css';
import './ui/bossGuide.css';
import './ui/portraitBattle.css';
import './ui/portraitFeedback.css';
import './ui/commonFlows0183.css';
import './ui/installGuide.css';
import './ui/crossDeviceBattle0184.css';
import './ui/handPager0184.css';
import './ui/cardPolish0184.css';
import './ui/cardRefinement0185.css';
import './ui/combatImpact.css';
import './ui/lastSentenceResult.css';
import './ui/golemClock.css';
import './ui/bossSeals.css';
import './ui/bossArena.css';
import './ui/releasePolish.css';
import './ui/studentGuides.css';
import './ui/servicePicker.css';
import './ui/battleLayout024.css';
import './ui/atlasType.css';
import './ui/opening.css';
import './ui/bossStage.css';
import './ui/recovery.css';
import './ui/starterDecks.css';
import './ui/starterReveal.css';
import {resourceRuneCues,entryRuneTargets,handAnchor,drawRuneCue,victoryRuneCue} from './ui/resourceRuneCues.js';
import {playResourceRune} from './ui/runeFX.js';
import {usesShopBeforeEntry} from './game/shopFlow.js';
import {createFirstPreparationGate,firstPreparationContext} from './ui/firstPreparation.js';
import {installInputGuard} from './ui/inputGuard.js';
import { renderLobby } from './ui/lobby.js';
import { renderSandbox } from './ui/sandbox.js';
import { renderCombat } from './ui/combat.js';
import { announceComma } from './ui/commaTool.js';
import { renderIntro, renderReward, renderBetween, renderResult } from './ui/progression.js';
import { renderShop } from './ui/shop.js';
import { openDeck, openDictionary, openRecords, openSettings, openSaves, openRecentAttack } from './ui/overlays.js';
import { el, button, modal, toast, confirmDialog } from './ui/dom.js';
import { playAttack, createDOMPresentation, connect } from './engine/presentation.js';
import {configureSoundControls} from './ui/soundControls.js';
import { audio } from './services/audio.js';
import {createMusicDirector} from './services/musicContext.js';
import { registry } from './data/language/index.js';
import { RunController } from './game/runController.js';
import {actionText} from './ui/displayText.js';
import {checkpoint,unsaved} from './ui/saveSummary.js';
import { LocalStore, newProfile, applyProfileEvent, canSaveRun } from './services/localStore.js';

installViewport();syncFullscreenButtons();installOrientationGate();watchTitleWeight();
warmStarterArt();
const musicDirector=createMusicDirector(audio);
const root=document.querySelector('#app');
const firstPreparation=createFirstPreparationGate();
const store=new LocalStore({registry});
const hall=new HallOfFameService({store,transport:createFirestoreHallTransport()});
const debugSession=new URLSearchParams(location.search).has('debug');
const sessionLeaderboard=new MemoryLeaderboardRepository();
let rankingSessionFallback=false;
const leaderboard=()=>store.available&&!rankingSessionFallback?new LocalLeaderboardRepository(store,{profile}):sessionLeaderboard;
let profiles=[],profile=null,controller=null,cleanup=()=>{},combatView=null,presenting=false,selected=new Set(),saveQueue=Promise.resolve(),memoryWarning=false,starting=false;
const defaultSettings={speed:1,sfxVolume:60,bgmVolume:80,muted:false,effectsOff:false};
let presentationAbort=null,presentationEpoch=0,combatOwner=null,cleanupGuide=()=>{};
let endingOwner=null,persistedEndingRunId=null;
const automaticEndingRunIds=new Set();
let hallNetworkEpoch=0;
let sessionSettings={...defaultSettings};
const settings=()=>profile?.settings||sessionSettings;
function applySettings(){const s=settings();audio.configure({muted:s.muted,volume:s.sfxVolume/100,bgmVolume:(s.bgmVolume??100)/100});document.body.classList.toggle('effects-off',s.effectsOff);}
function updateSettings(patch,persist=true){
 sessionSettings={...settings(),...patch};
 if(profile){profile={...profile,settings:{...profile.settings,...patch}};if(controller?.setProfile)controller.setProfile(profile);else if(controller)controller.profile=structuredClone(profile);}
 applySettings();if(persist&&profile)return persistProfile(profile);
}
configureSoundControls(settings,updateSettings);
let revealAbort=null;
function updateDeckProfile(saved){
  if(!saved||profile?.playerId!==saved.playerId)return;
  profile=mergeStarterDecks(saved,profile);
  profiles=profiles.map(p=>p.playerId===profile.playerId?profile:p);
  controller?.setProfile(profile);
}
// Use the committed profile to decide what to reveal. Attacks, tutorial steps
// and reward preview renders must never trigger another gameplay command.
function revealPendingDecks(lobby=false){
  if(!pendingStarterDeckIds(profile).length)return;
  const playerId=profile.playerId,owner=controller,route=location.hash;
  const {signal}=revealAbort=new AbortController();
  const current=()=>!signal.aborted&&playerId===profile?.playerId&&owner===controller&&route===location.hash;
  root.inert=true;
  const acknowledge=async ids=>{
    if(!current())throw Error('원정이 변경되었습니다.');
    const write=saveQueue.catch(()=>{}).then(()=>store.available?store.ackStarterDecks(playerId,ids):acknowledgeStarterDecks(profile,ids));
    saveQueue=write.catch(()=>{});
    const saved=await write;
    if(current())updateDeckProfile(saved);
    return saved;
  };
  return saveQueue.then(async()=>{
    const saved=store.available?await store.getProfile(playerId):profile;
    if(!current()||!saved)return;
    updateDeckProfile(saved);
    if(pendingStarterDeckIds(saved).length&&!store.available)toast('이 탭에서만 시작 덱을 사용할 수 있습니다.');
    await showStarterReveals({profile:saved,acknowledge,audio,effectsOff:settings().effectsOff,signal,lobby});
  }).catch(()=>{if(current())toast('시작 덱 기록을 확인하지 못했습니다. 다음에 다시 확인합니다.');})
    .finally(()=>{
      if(signal.aborted)return;
      revealAbort=null;
      root.inert=false;
      if(current()&&document.activeElement===document.body){
        const target=root.querySelector('#choose-starter,main h1,main h2,header .brand-small');
        if(target){if(target.tabIndex<0)target.tabIndex=-1;target.focus({preventScroll:true});}
      }
    });
}
async function recoverDecks(owner){
  if(!owner||!store.available)return owner;
  try{
    const saved=await store.recoverStarterDecks(owner.playerId);
    return saved?{...owner,...saved}:owner;
  }
  catch{toast('시작 덱 해금 기록을 확인하지 못했습니다. 기존 설정을 유지합니다.');return owner;}
}
async function selectLobbyProfile(id){
  const epoch=++hallNetworkEpoch;
  const form=root.querySelector('.setup-card');
  if(form)form.inert=true;
  await saveQueue.catch(()=>{});
  const owner=await recoverDecks(profiles.find(p=>p.playerId===id));
  if(form)form.inert=false;
  if(epoch!==hallNetworkEpoch||starting)return;
  profile=owner??null;
  if(!profile)sessionSettings={...defaultSettings};
  else profiles=profiles.map(p=>p.playerId===profile.playerId?profile:p);
  applySettings();
  controller=null;
  render();
}
function persistProfile(next){profile=next;profiles=profiles.filter(p=>p.playerId!==next.playerId).concat(next);applySettings();if(!store.available)return Promise.resolve();const frozen=structuredClone(next);saveQueue=saveQueue.catch(()=>{}).then(()=>store.saveProfile(frozen)).catch(error=>{toast(`개인 기록을 저장하지 못했습니다. 플레이는 계속할 수 있습니다. ${error.message}`);});return saveQueue;}
function persistFinalClear(next,record,{restored=false}={}){
 profile=next;profiles=profiles.filter(p=>p.playerId!==next.playerId).concat(next);applySettings();
 if(debugSession)return Promise.resolve();
 const frozen=structuredClone(next),snapshot=structuredClone(record);
 saveQueue=saveQueue.catch(()=>{}).then(()=>store.available?store.saveFinaleClear(frozen,snapshot,{restored}):sessionLeaderboard.upsertClear(snapshot,{restored})).catch(async error=>{rankingSessionFallback=true;await sessionLeaderboard.upsertClear(snapshot,{restored});toast(`클리어는 완료했습니다. 기록은 이번 세션에 보존합니다: ${error.message}`);});return saveQueue;
}
let savedCheckpoint=null,localOnlyRun=false;
let recovery=null;
const shownSaveHint=new WeakSet();
async function inspectProgress(playerId){
  if(!store.available)return null;
  try{return {playerId,prior:await store.recentProgress(playerId)};}
  catch(error){toast('최근 진행을 확인하지 못했습니다. 수동 슬롯을 사용하세요. '+error.message);return null;}
}
function rememberProgress(state,closed=false){
  const session=recovery;
  if(!session||session.playerId!==profile?.playerId||session.closed||!state)return;
  if(!closed&&(!canSaveRun(state)||state.status==='CONTENT_COMPLETE'))return;
  const key=checkpoint(state);
  if(!closed&&session.last===key)return;
  session.last=key;
  session.closed=closed;
  const localOnly=localOnlyRun;
  // Queue the controller's immutable snapshot. No re-dispatch, RNG or UI state.
  saveQueue=saveQueue.catch(()=>{}).then(async()=>{
    session.prior=await store.writeProgress(session.playerId,session.prior,state,{closed,localOnly});
    session.warned=false;
  }).catch(error=>{
    if(!session.warned||closed)toast((closed?'종료 상태를 저장하지 못했습니다. ':'최근 진행 저장 실패. 수동 슬롯을 사용하세요. ')+error.message);
    session.warned=true;
  });
}
async function availableSaves(){
  if(!store.available)return false;
  await saveQueue.catch(()=>{});
  const rows=await Promise.all(profiles.map(async p=>{
    const manual=await store.listSlots(p.playerId);
    const recent=await store.recentProgress(p.playerId).catch(()=>({damaged:true}));
    return {id:p.playerId,manual:manual.some(s=>!s.empty),recent:recent&&!recent.closed};
  }));
  return {available:rows.some(p=>p.manual||p.recent),recovery:rows.some(p=>p.id===profile?.playerId&&p.recent)};
}
function makeController(owner){return new RunController({profile:owner,onProfileEvent:(event,next)=>{if(event.type==='FINAL50_CLEAR')void persistFinalClear(next,event.clearRecord);else void persistProfile(next);}});}
function newController(next=makeController(profile)){
 unsavedDefeat=null;
 recovery=null;
 localOnlyRun=false;
 hallNetworkEpoch++;persistedEndingRunId=null;firstPreparation.clear();controller=next;
 savedCheckpoint=checkpoint(controller.getState());
}
function showClearLeaderboard(options={}){
 const owner=controller,playerId=profile?.playerId,route=location.hash,epoch=hallNetworkEpoch;
 return saveQueue.catch(()=>{}).then(()=>{if(owner!==controller||playerId!==profile?.playerId||route!==location.hash||epoch!==hallNetworkEpoch){options.onClose?.();return;}return openClearLeaderboard(leaderboard(),{profile,version:location.hash!=='#game'||controller?.getState()?.playFeedbackPolicy?'0.15.0':controller?.getState()?.version??'0.15.0',memory:!store.available||rankingSessionFallback,...options});});
}
function hallRequestGuard({lobbyOnly=false}={}){
 const epoch=hallNetworkEpoch,owner=controller,playerId=profile?.playerId;
 return()=>epoch===hallNetworkEpoch&&owner===controller&&playerId===profile?.playerId&&!starting&&location.hash!=='#sandbox'&&(location.hash!=='#game'||!lobbyOnly&&isEndedHallRun(controller?.getState()));
}
async function showHallOfFame(){
 if(starting||presenting)return;
 const fromEnding=location.hash==='#game'&&finalClear(controller?.getState());
 if(location.hash==='#game'&&!fromEnding){if(!isEndedHallRun(controller?.getState()))return;await new Promise(resolve=>{window.addEventListener('hashchange',resolve,{once:true});changeRoute('lobby');});}
 const route=location.hash,contextCurrent=hallRequestGuard({lobbyOnly:!fromEnding});
 const shouldContinue=()=>location.hash===route&&contextCurrent();
 await saveQueue.catch(()=>{});if(!shouldContinue()||document.querySelector('dialog[open]'))return;
 openHallOfFame(hall,{profile,rulesetId:fromEnding?rulesetForRun(controller.getState()):DIFFICULTY_RULESETS[0],shouldContinue,repository:leaderboard(),trackBack:true,onRetrySubmission:()=>hall.flush({shouldContinue}),onClose:()=>{if(fromEnding&&shouldContinue())changeRoute('lobby');}});
}
const finalClear=state=>state?.status==='CONTENT_COMPLETE'&&state.clearKind==='FINAL_CLEAR'&&state.progress?.contentBoundary==='FINAL50_CLEAR';
const flushHall=()=>{const shouldContinue=hallRequestGuard();if(shouldContinue())void hall.flush({shouldContinue}).catch(error=>console.warn('Hall transmission pending',error));};
function clearCompletionReturn(){if(!store.available)return;saveQueue=saveQueue.catch(()=>{}).then(()=>store.clearCompletedReturn()).catch(error=>console.warn('Completion return pointer',error));return saveQueue;}
// Defeat may be rendered before (turn pass) or after (attack) the IDB transaction.
let unsavedDefeat=null;
function showDeviceRetry(){
 const panel=root.querySelector('.defeat-summary');
 if(!panel||panel.querySelector('.device-save-warning')||unsavedDefeat!==controller)return;
 const owner=controller,state=owner.getState();
 const retry=button('기기 저장 다시 시도',async()=>{
  if(retry.disabled||controller!==owner)return;
  retry.disabled=true;
  const saved=await persistRunResult(null,state,{restored:true});
  if(saved)notice.textContent='기기에 저장했습니다.';
  else retry.disabled=false;
 },'secondary');
 const notice=el('div',{class:'device-save-warning flow-actions',role:'status'},
  el('span',{text:store.available?'기기 저장에 실패했습니다. 이 탭에만 남아 있습니다.':'이 탭에만 기록이 남습니다.'}),
  store.available&&retry);
 panel.querySelector('.reward-footer').before(notice);
}
function persistRunResult(before,after,{restored=false}={}){
 if(!restored&&['CONTENT_COMPLETE','DEFEAT'].includes(after?.status))rememberProgress(after,true);
 if(!profile||!shouldCaptureHallResult(before,after,{restored}))return Promise.resolve();
 const frozen=structuredClone(after),owner=structuredClone(profile),session=controller,participate=!localOnlyRun&&!restored;
 saveQueue=saveQueue.catch(()=>{}).then(()=>hall.capture(frozen,owner,{debug:debugSession,participate,restored})).then(candidate=>{
  if(frozen.status==='DEFEAT'&&candidate&&controller===session){
   unsavedDefeat=hall.persistent?null:session;
   showDeviceRetry();
  }
  if(finalClear(frozen)){
   if(!hall.persistent)throw Error('현재 기록은 이 탭에만 보관됩니다.');
   if(controller===session){persistedEndingRunId=frozen.runId;rankingSessionFallback=false;}
  }
  flushHall();return true;
 }).catch(error=>{
  if(controller===session&&frozen.status==='DEFEAT'){unsavedDefeat=session;showDeviceRetry();}
  else toast('원정 결과의 기기 저장을 완료하지 못했습니다. '+error.message);
  return false;
 });
 return saveQueue;
}
function refreshHallStatus(){
 const node=root.querySelector('.finale-registration-status'),owner=controller,p=profile;if(!node||!p)return;
 const run=owner?.getState();if(debugSession||run?.config?.debug||run?.config?.qaFixture||run?.config?.practice||run?.config?.sandbox){node.textContent='QA·디버그·연습 기록은 공용 랭킹에 등록하지 않습니다.';return;}
 void hall.getStatus({playerId:p.playerId,rulesetId:rulesetForRun(run)}).then(status=>{if(node.isConnected&&controller===owner)node.textContent=hallStatusText(status);}).catch(()=>{if(node.isConnected)node.textContent='등록 상태를 읽지 못했습니다. 명예의 전당에서 다시 확인하세요.';});
}
function showEnding(state,{replay=false}={}){
 if(location.hash!=='#game'||controller?.getState()?.runId!==state?.runId||!finalClear(state)||endingOwner||persistedEndingRunId!==state.runId)return false;
 if(!replay&&(!canAutoPlayEnding(state,{persistedRunId:persistedEndingRunId,debug:debugSession})||automaticEndingRunIds.has(state.runId)))return false;
 if(!replay)automaticEndingRunIds.add(state.runId);
 const owner=controller,prior=cleanup;cancelWarmImages();endingOwner=owner;
 musicDirector.beginEnding(state,owner);
 try{
  const dispose=renderEnding(root,{state,playerName:state.finale?.clearRecord?.displayName||profile?.displayName,effectsOff:settings().effectsOff,onTitle:()=>{if(controller===owner&&endingOwner===owner)musicDirector.endingTitle(state,owner);},onDone:()=>{if(controller!==owner)return;endingOwner=null;musicDirector.endingResult(state,owner);render();}});
  cleanup=()=>{dispose();prior();if(endingOwner===owner)endingOwner=null;};return true;
 }catch(error){endingOwner=null;console.warn('Ending presentation unavailable',error);toast('엔딩 화면을 열지 못했습니다. 저장된 결과에서 다시 볼 수 있습니다.');musicDirector.endingResult(state,owner);render();return true;}
}
async function replayEnding(state){
 const owner=controller,runId=state?.runId,route=location.hash,epoch=hallNetworkEpoch;
 const current=()=>route==='#game'&&location.hash===route&&controller===owner&&controller?.getState()?.runId===runId&&hallNetworkEpoch===epoch;
 if(!current())return;
 if(persistedEndingRunId!==state.runId)await persistRunResult(null,state,{restored:true});
 if(current())showEnding(state,{replay:true});
}
async function retryEndingSave(state){
 const owner=controller,runId=state?.runId,route=location.hash,epoch=hallNetworkEpoch;
 const current=()=>route==='#game'&&location.hash===route&&controller===owner&&controller?.getState()?.runId===runId&&hallNetworkEpoch===epoch;
 if(!current())return;
 await persistRunResult(null,state,{restored:true});if(current())render();
}
hall.subscribe(refreshHallStatus);
window.addEventListener('online',flushHall);
function changeRoute(route){hallNetworkEpoch++;if(route==='lobby'){savedCheckpoint=checkpoint(controller?.getState());void clearCompletionReturn();}if(location.hash===`#${route}`)render();else location.hash=route;}
async function startRun(config,{sameSeed=false}={}){
  if(starting||presenting)return;
  const starterDeckId=config.starterDeckId??'traveler';
  if(config.profileId!==profile?.playerId||!unlockedStarterDeckIds(profile).includes(starterDeckId)){
    toast('이 프로필에서 사용할 수 없는 시작 덱입니다.');return;
  }
  if(!canSelectDifficulty(config.profileId===profile?.playerId?profile:null,config.difficulty??1)){
    toast('난이도 1에서 50번째 전투를 클리어하면 열립니다.');return;
  }
  starting=true;hallNetworkEpoch++;void audio.unlock();
  try{
    await clearCompletionReturn();
    if(!profile||config.profileId!==profile.playerId){const p=newProfile(config.displayName||'여행자');p.settings={...sessionSettings,vocabularyMode:config.vocabularyMode||'BEGINNER'};await persistProfile(p);}
    else {profile={...profile,displayName:profile.displayName?.trim()?profile.displayName:(config.displayName||'여행자'),settings:{...profile.settings,vocabularyMode:config.vocabularyMode||profile.settings.vocabularyMode}};await persistProfile(profile);}
    const candidate=makeController(profile);
    const result=candidate.dispatch({type:'NEW_RUN',playerId:profile.playerId,config:{character:'traveler',starterDeckId,difficulty:config.difficulty??1,vocabularyMode:config.vocabularyMode||'BEGINNER',...(debugSession?{debug:true}:{}),...(config.seed?{seed:config.seed}:{})},profile});
    if(!result.ok){toast(result.message);return;}
    newController(candidate);localOnlyRun=!!config.localOnly;
    if(hall.configured&&config.participate!==undefined){
      try{await hall.setParticipation(profile.playerId,config.participate);}
      catch{localOnlyRun=true;toast('참여 설정을 저장하지 못해 이번 기록은 이 기기에만 남겨요.');}
    }
    recovery=await inspectProgress(profile.playerId);
    savedCheckpoint=checkpoint(controller.getState());selected.clear();changeRoute('game');
  }finally{starting=false;}
}
// The old clear screen's only forward command. Consume it at the command boundary,
// never on render. Unprepared intros aren't saveable: keep the exact legal
// pre-transition checkpoint for manual saves until this controller advances.
const stageBoundaries=new WeakMap();
function continueJourney(session,command){
  const result=session.dispatch(command);
  if(result.ok&&command.type==='ENTER_STAGE')stageBoundaries.delete(session);
  if(!result.ok||!['CHOOSE_REWARD','SKIP_REWARD','RESUME_RUN'].includes(command.type))return result;
  const boundary=session.getState();
  if(boundary.status!=='STAGE_CLEAR')return result;
  const advanced=session.dispatch({type:'NEXT_STAGE'});
  if(!advanced.ok)return advanced;
  stageBoundaries.set(session,{at:checkpoint(session.getState()),boundary});
  return result;
}
function savePoint(state){
  const entry=stageBoundaries.get(controller);
  return entry&&state?.status==='STAGE_INTRO'&&entry.at===checkpoint(state)?entry.boundary:state;
}
async function runCommand(command){
  if(presenting)return{ok:false,message:'공격 연출 중입니다.'};
  void audio.unlock();const before=controller.getState();const movementBefore=['EXCHANGE','PREPARE'].includes(command.type)?captureCardMovement(root):null;if(['CHOOSE_STAGE4_CONNECTOR','CHOOSE_STAGE8_WORD'].includes(command.type))command={...command,expectedRevision:before.revision,commandId:`entry.choice.${before.runId}.${before.revision}`};const result=continueJourney(controller,command.sessionId?command:tutorialCommand(before,command));
  if(!result.ok){
    if(result.refreshBoard)showCombat(controller.getState());
    // The generic rejection toast can cover the lesson's only menu on short screens.
    if(command.type==='SET_FORM'&&isGuided(before)&&before.tutorialSession.step===24){
      const retry=root.querySelector('.guided-coach[data-tutorial-step="24"] .guided-copy p');
      if(retry){
        retry.replaceChildren('형태 버튼을 다시 눌러 ',el('b',{text:'runs'}),'를 고르세요.');
        return result;
      }
    }
    if(result.needsTutorialExplanation){explainFirstAttack(()=>{controller.dispatch({type:'ACK_ATTACK_GUIDE'});runCommand(command);});return result;}
    if(result.needsConfirmation&&command.type==='PREPARE')confirmDialog('마지막 행동 턴','이대로 넘기면 패배합니다. 마지막 턴을 준비에 사용하시겠습니까?','턴 넘기기',()=>runCommand({...command,confirmed:true}));
    else if(!result.needsReplacement&&!result.needsConfirmation){toast(actionText(result.message)||'이 행동을 처리하지 못했습니다.');if(result.analysis)combatView?.showAnalysis(result.analysis);}
    return result;
  }
  if(result.noRender)return result;
  const after=controller.getState();
  void persistRunResult(before,after);
  if(after.status==='STAGE_INTRO'&&['CHOOSE_STAGE4_CONNECTOR','CHOOSE_STAGE8_WORD'].includes(command.type))firstPreparation.open(controller,after);
  const grantStages=usesShopBeforeEntry(after)?['stage.02','stage.03','stage.04','stage.05','stage.08']:['stage.03','stage.05'];
  for(const stageId of grantStages)if(!before.entryGrants?.[stageId]&&after.entryGrants?.[stageId]){
    const granted=after.entryGrants[stageId].cardInstanceIds;
    const words=granted.map(id=>after.cardInstances[id].cardDefId).map(id=>registry.lexemeById[registry.cardById[id]?.lexemeId]?.lemma??id);
    if(stageId==='stage.08'&&!words.length)continue;
    toast(words.length?'입장 준비 · '+words.join(' · ')+' 획득':'입장 준비 · 필요한 재료를 이미 보유하고 있습니다.');
  }
  if(result.operationEffect){await presentOperationResult(before,result.operationEffect);return result;}
  if(['CLEAR_SENTENCE','ADD_CARD','RETURN_CARD','SET_FORM','SWAP_CARDS','REORDER_SENTENCE','EXCHANGE','UNDO'].includes(command.type))audio.play('card');
  if(result.rewardEffect||['SHOP_BUY','SHOP_SERVICE'].includes(command.type)){
    document.querySelectorAll('dialog.app-dialog').forEach(d=>d.close());
    render();const feedback=showTransactionFeedback(root,before,after,result,command,{...settings(),audio,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches});const prior=cleanup;cleanup=()=>{feedback();prior();};return result;
  }
  if(result.cardMovement){
    const epoch=++presentationEpoch,owner=controller;presenting=true;presentationAbort=new AbortController();
    selected.clear();showCombat(after,{locked:true});
    playDrawBonus(after,result.bonusDrawIds);
    try{await presentCardMovement(root,result.cardMovement,movementBefore,{signal:presentationAbort.signal,speed:settings().speed,effectsOff:settings().effectsOff,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches});}
    finally{if(epoch===presentationEpoch&&owner===controller){presentationAbort=null;presenting=false;render();}}
    if(epoch===presentationEpoch&&owner===controller){
      const notices=[];
      if(command.type==='PREPARE'&&before.combat.punctuation?.comma)notices.push('쉼표가 회수됐어요. 필요하면 다시 놓으세요.');
      if(result.turnEndReceipt?.actualHeal)notices.push('턴 종료 회복 +'+result.turnEndReceipt.actualHeal);
      if(notices.length)toast(notices.join(' · '));
    }
    return result;
  }
  if(result.resolution){
    await presentResolution(before,result.resolution,true);
  }else{if(['EXCHANGE','PREPARE','NEXT_BATTLE','START_BATTLE'].includes(command.type))selected.clear();else for(const id of selected)if(!controller.getState().combat?.handIds.includes(id))selected.delete(id);render();if(result.turnEndReceipt){const r=result.turnEndReceipt;toast(r.actualHeal?`${r.bossId==='FINALE_SURFACE'?'서피스 스트럭처':'꿈의 도서관장'} 회복 +${r.actualHeal}`:`${r.bossId==='FINALE_SURFACE'?'서피스 스트럭처':'꿈의 도서관장'} 회복 0 · 최대 체력`);}}
  if(result.commaUnlockedNow)announceComma(root);
  const cues=resourceRuneCues(before,after,command.type);
  if(combatView&&after.status==='BATTLE'&&before.status!=='BATTLE'){
    const element=combatView.element;
    for(const cue of cues)resourceEffect(element,entryRuneTargets(element,cue));
    if(!settings().effectsOff&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      for(const row of after.combat.openingTrace?.operations??[])if(row.guaranteed)
        handAnchor(element,row.id)?.animate([{boxShadow:'0 0 14px #ffe29a',filter:'brightness(1.4)'},{filter:'brightness(1)'}],{duration:450/settings().speed});
    }
  }
  return result;
}
function resourceEffect(element,event){
 const dispose=playResourceRune(element,event,{...settings(),audio,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches});
 const prior=cleanup;cleanup=()=>{dispose();prior();};
}
function playDrawBonus(state,ids){
 if(!ids?.length||!combatView)return;
 const element=combatView.element;
 const cue=drawRuneCue(element,state,ids);
 if(cue)resourceEffect(element,cue);
}
function showCombat(state,{locked=false}={}){
 const previous=combatOwner===controller&&combatView?.matches(state)?combatView:null;
 if(previous)cleanupGuide();else cleanup();
 combatView=renderCombat(root,state,{previous,speed:settings().speed,command:runCommand,openOverlay,handSelection:id=>controller.getHandSelection(id),selected,locked,onTutorialSkip:()=>runCommand({type:'SKIP_GUIDE'})});combatOwner=controller;
 cleanupGuide=locked?()=>{}:isGuided(state)?attachGuidedCoach(root,state,runCommand,{onInterrupt:interruptTutorial}):attachTutorial(root,state,runCommand);
 const view=combatView,guide=cleanupGuide;cleanup=()=>{view.cleanup();guide();};
}
async function presentOperationResult(before,effect){
 presenting=true;showCombat(before,{locked:true});
 const source=[...root.querySelectorAll('[data-card-id]')].find(n=>n.dataset.cardId===effect.sourceCardId);
 try{await presentOperation(effect,{sourceElement:source,audio,before:captureCardMovement(root),speed:settings().speed,effectsOff:settings().effectsOff,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,showAfter:()=>{showCombat(controller.getState(),{locked:true});return combatView.element;}});}
 finally{controller.dispatch({type:'FINISH_OPERATION',effectId:effect.effectId});for(const id of selected)if(!effect.after?.handIds.includes(id))selected.delete(id);presenting=false;render();}
}
async function interruptTutorial(mode){
 const state=controller.getState();if(!isGuided(state))return;
 const result=controller.dispatch(tutorialCommand(state,{type:mode==='skip'?'SKIP_TUTORIAL':mode==='restart'?'TUTORIAL_RESTART':'TUTORIAL_EXIT',commandId:`${state.tutorialSession.sessionId}:${mode}:${state.revision}`,confirmed:true}));
 if(!result.ok){toast(result.message);return;}presentationEpoch++;presentationAbort?.abort();presentationAbort=null;presenting=false;selected.clear();
 if(mode==='exit'){rememberProgress(controller.getState(),true);changeRoute('lobby');}else render();
}
async function presentResolution(before,resolution,liveAttack=false){
 selected.clear();presenting=true;showCombat(before,{locked:true});combatView.beginPresentation();
 const epoch=++presentationEpoch,owner=controller,guided=isGuided(before);
 presentationAbort?.abort();
 presentationAbort=new AbortController();
 const {signal}=presentationAbort;
 // The stage label has its own slot, even when the portrait score covers the grammar guide.
 const path=guided&&combatView.element.querySelector('.stage-path');
 const skip=path&&skipTutorialButton(mode=>{
  if(epoch===presentationEpoch&&owner===controller&&!signal.aborted)return interruptTutorial(mode);
 });
 const releaseSkip=()=>{if(skip)skip.remove();};
 if(skip){
  skip.id='guided-skip-live';
  path.append(skip);
  signal.addEventListener('abort',releaseSkip,{once:true});
 }
 const waitForGate=guided&&!isCombatFirst(before)&&controller.getState().tutorialSession.attackCount===2?async gate=>{
  const current=controller.getState();if(!isGuided(current)||current.tutorialSession.completedSteps.includes(Number(gate.cueId.slice(1))))return;
  return showScoreGate(root,gate,{signal,onInterrupt:interruptTutorial,confirm:()=>controller.dispatch({...tutorialCommand(current,{type:'TUTORIAL_GATE_ACK',attackId:gate.attackId}),cueId:gate.cueId}).ok});
 }:undefined;
 let outcome;
 try{
  outcome=await playAttack(resolution,createDOMPresentation(combatView.element,{audio,hpMax:before.combat.enemyState.maxHp}),{liveAttack,guided,waitForGate,signal,speed:guided?1:settings().speed,readSpeed:()=>guided?1:settings().speed,effectsOff:settings().effectsOff,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches});
 }finally{
  signal.removeEventListener('abort',releaseSkip);
  releaseSkip();
 }
 if(epoch!==presentationEpoch||owner!==controller)return;
 let finish;
 if(guided){
  const done=await finishGuidedAttack(owner,before,resolution,outcome,{
   current:()=>epoch===presentationEpoch&&owner===controller,signal,
   interrupt:interruptTutorial,replay:()=>presentResolution(before,resolution)
  });
  if(!done||epoch!==presentationEpoch||owner!==controller)return;
 }else finish=controller.dispatch({type:'FINISH_PRESENTATION',attackId:resolution.attackId});
 presentationAbort=null;
 const settled=controller.getState(),persisted=await persistRunResult(before,settled);
 if(epoch!==presentationEpoch||owner!==controller)return;
 presenting=false;if(persisted&&finalClear(settled)&&showEnding(settled))return;
 render();
 playDrawBonus(settled,finish?.bonusDrawIds);
 const victory=victoryRuneCue(document,settled);
 if(victory)resourceEffect(root,victory);
}
function leaveToLobby(){
 if(presenting)return;
 const state=controller?.getState();
 if(isGuided(state)){confirmDialog('튜토리얼 나가기','완료나 보상 없이 로비로 돌아갑니다.','튜토리얼 나가기',()=>interruptTutorial('exit'));return;}
 if(!unsaved(state,savedCheckpoint)){changeRoute('lobby');return;}
 const view=modal('로비로 돌아가기',el('p',{text:recovery?'최근 진행은 새 원정을 시작하면 교체됩니다. 이 원정을 남기려면 슬롯에 저장하세요.':'저장하지 않은 진행은 사라집니다.'}),{actions:[
   button('계속하기',()=>view.close(),'secondary',{autofocus:true}),
   canSaveRun(savePoint(state))&&store.available&&profile?button('저장하기',()=>{view.close();showSaves(true);},'primary'):null,
   button('로비로',()=>{view.close();changeRoute('lobby');},'secondary')
 ]});
}
function showSaves(leaveAfterSave=false){
 const session=controller,route=location.hash,playing=route==='#game';
 const state=playing?controller?.getState():null;
 return openSaves({store,profile,state:savePoint(state),dirty:unsaved(state,savedCheckpoint),profiles:playing?[profile]:profiles,
   onSaved:(saved,view)=>{
     if(session!==controller||route!==location.hash)return;
     savedCheckpoint=checkpoint(state);
     if(leaveAfterSave&&!unsaved(controller.getState(),savedCheckpoint)){view.close();changeRoute('lobby');}
   },
   onLoad:async(loaded,owner,current,recent)=>{
     await saveQueue.catch(()=>{});
     owner=await recoverDecks(owner);
     if(!current()||session!==controller||location.hash!==route)throw Error('화면이 변경되었습니다.');
     const candidate=makeController(owner);
     const result=continueJourney(candidate,{type:'RESUME_RUN',state:loaded});
     if(!result.ok)throw Error(result.message);
     const record=loaded.finale?.clearRecord;
     if(record&&record.playerId!==owner.playerId)throw Error('다른 여행자의 완료 기록입니다.');
     const next=record?applyProfileEvent(owner,{type:'FINAL50_CLEAR',clearRecord:record}):owner;
     let progress=null;
     if(!current()||session!==controller||location.hash!==route)throw Error('화면이 변경되었습니다.');
     if(recent){
       const prior=await store.writeProgress(owner.playerId,recent,loaded,{claim:true});
       progress={playerId:owner.playerId,prior,last:checkpoint(loaded)};
       if(loaded.status==='REWARD')shownSaveHint.add(candidate);
     }else if(loaded.status!=='CONTENT_COMPLETE'){
       progress=await inspectProgress(owner.playerId);
       if(progress)progress.last=checkpoint(loaded);
     }
     if(!current()||session!==controller||location.hash!==route)throw Error('화면이 변경되었습니다.');
     profile=next;profiles=profiles.map(p=>p.playerId===owner.playerId?next:p);
     newController(candidate);selected.clear();
     recovery=progress;
     if(recent)localOnlyRun=!!recent.localOnly;
     if(!finalClear(loaded))void clearCompletionReturn();
     if(record){controller.setProfile(next);void persistFinalClear(next,record,{restored:true});}
     await persistRunResult(null,controller.getState(),{restored:true});
     if(controller===candidate)changeRoute('game');
   }});
}
function openOverlay(kind){
  if(presenting)return;const state=controller?.getState();
  if(kind==='dictionary'&&isGuided(state)&&!isCombatFirst(state)&&tutorialPanel(state.tutorialSession.step)==='deck')kind='deck';
  if(isGuided(state)&&!isCombatFirst(state)&&['dictionary','deck','draw','discard'].includes(kind)){
   const result=controller.dispatch(tutorialCommand(state,{type:'TUTORIAL_PANEL_OPEN',kind}));if(!result.ok){toast(result.message);return;}
   const panel=kind==='dictionary'?openDictionary(state):openDeck(state,kind==='deck'?'all':kind,profile);
   const opened=controller.getState();panel.dialog.addEventListener('close',()=>{const r=controller.dispatch(tutorialCommand(opened,{type:'TUTORIAL_PANEL_CLOSE',kind}));if(r.ok)render();},{once:true});return panel;
  }
  if(kind==='dictionary')return openDictionary(state);
  if(kind==='deck'||kind==='draw'||kind==='discard'||kind==='exhausted')return openDeck(state,kind==='deck'?'all':kind,profile);
  if(kind==='leaderboard')return showClearLeaderboard();
  if(kind==='records'||kind==='recent'){
    const route=location.hash,run=route==='#game'?state:null;
    const owner=controller,playerId=profile?.playerId,epoch=hallNetworkEpoch;
    const current=()=>!starting&&location.hash===route&&controller===owner&&playerId===profile?.playerId&&epoch===hallNetworkEpoch;
    const options={
      trackBack:true,
      getOwnBest:({playerId})=>hall.getDeviceBest(playerId),
      onDevice:async(parent,rulesetId)=>{
        await saveQueue.catch(()=>{});
        if(!current()||!parent.dialog.open||parent.dialog.classList.contains('hall-dialog'))return;
        const deviceOnly=route==='#game'||!publicRuleset(rulesetId);
        const guard=hallRequestGuard({lobbyOnly:true});
        const shouldContinue=()=>current()&&(deviceOnly||guard());
        openHallOfFame(hall,{parent,profile,rulesetId,repository:leaderboard(),deviceOnly,shouldContinue,trackBack:true,
          onRetrySubmission:deviceOnly?undefined:()=>hall.flush({shouldContinue})});
      },
    };
    if(kind==='recent')return openRecentAttack(run,profile,options);
    const initialTab=['BATTLE','SHOP'].includes(run?.status)?'grammar':'summary';
    return openRecords(profile,run,{...options,initialTab});
  }
  if(kind==='settings')return openSettings(settings(),next=>updateSettings(next),()=>openTutorialPractice(root));
  if(kind==='saves')return showSaves();
  if(kind==='lobby')return leaveToLobby();
}
function render(){
  if(presenting){if(location.hash!=='#game')location.hash='game';return;}
  if(endingOwner&&endingOwner===controller&&location.hash==='#game')return;
  if(revealAbort){revealAbort.abort();revealAbort=null;root.inert=false;}
  if(controller?.operationRequest)controller.dispatch({type:'CANCEL_OPERATION'});
  const state=controller?.getState();
  if(location.hash!=='#game')firstPreparation.clear();
  const preparation=firstPreparation.current(controller,state);
  if(state?.status==='DEFEAT'||state?.status==='CONTENT_COMPLETE'||location.hash==='#sandbox')cancelWarmImages();
  const inBattle=location.hash==='#game'&&state?.status==='BATTLE';
  if(!inBattle){cleanup();cleanup=()=>{};combatView=null;combatOwner=null;}
  document.querySelectorAll('dialog.app-dialog').forEach(d=>d.close());applySettings();
  if(import.meta.env.DEV&&location.hash==='#sandbox'){
    cleanup=renderSandbox(root,{onBack:()=>changeRoute('lobby'),presentationSample:(board,ids)=>{connect(board,ids[0],ids.slice(1));}});return;
  }
  queueMicrotask(()=>{
    const current=controller?.getState();
    musicDirector.sync(location.hash,current,controller,firstPreparation.current(controller,current));
  });
  if(location.hash==='#game'&&state){
    rememberProgress(savePoint(state));
    const reveals=state.status!=='BATTLE'&&!isGuided(state)&&revealPendingDecks();
    if(state.status==='STAGE_INTRO'){
      const owner=controller,valid=()=>owner===controller&&location.hash==='#game'&&controller.getState().runId===state.runId&&controller.getState().revision===state.revision;
      if(preparation){cleanup=renderBetween(root,state,{viewer:profile,first:true,saveState:savePoint(state),encounterIndex:preparation.encounterIndex,onNext:()=>{if(!valid())return;const cmd=firstPreparation.take(owner,controller.getState());if(cmd)runCommand(cmd);},onBack:()=>{if(valid()){firstPreparation.clear();render();}},onDictionary:()=>openOverlay('dictionary'),onSettings:()=>openOverlay('settings'),onSaves:()=>openOverlay('saves'),onLobby:leaveToLobby});return;}
      cleanup=renderIntro(root,state,{viewer:profile,saveState:savePoint(state),onStart:()=>{if(!valid())return;if(firstPreparationContext(state)){firstPreparation.open(owner,state);render();}else runCommand({type:state.progress.stageId==='stage.01'?'START_BATTLE':'ENTER_STAGE'});},onLobby:leaveToLobby,onDictionary:()=>openOverlay('dictionary'),onSaves:()=>openOverlay('saves'),onChooseConnector:payload=>runCommand({type:'CHOOSE_STAGE4_CONNECTOR',...payload}),onChooseWaterways:payload=>runCommand({type:'CHOOSE_STAGE8_WORD',...payload})});return;
    }
    if(state.status==='SHOP'){cleanup=renderShop(root,state,{command:runCommand,onSaves:()=>openOverlay('saves'),onDictionary:()=>openOverlay('dictionary'),onRecords:()=>openOverlay('records'),onLobby:leaveToLobby});return;}
    if(state.status==='BATTLE'){showCombat(state);return;}
    if(state.status==='REWARD'){
      const owner=controller,playerId=profile?.playerId;
      const auxiliary=(kind,restore)=>{
        const view=openOverlay(kind);
        if(!view||typeof restore!=='function')return;
        view.dialog.addEventListener('close',()=>{
          if(!view.wasDismissed()||document.querySelector('dialog[open]')||location.hash!=='#game'||
             presenting||starting||owner!==controller||playerId!==profile?.playerId)return;
          const current=owner.getState();
          if(current.status==='REWARD'&&current.runId===state.runId&&current.revision===state.revision&&
             current.reward?.offerId===state.reward.offerId)restore();
        },{once:true});
      };
      const saveHint=state.progress.battleNumber===1&&!shownSaveHint.has(controller);
      shownSaveHint.add(controller);
      cleanup=renderReward(root,state,{reveals,command:runCommand,onSaves:restore=>auxiliary('saves',restore),
        saveHint:saveHint&&(store.available&&canSaveRun(state)?'수업을 멈출 땐 여기에 저장하세요. 같은 기기와 브라우저에서 이어 할 수 있어요.':'지금은 저장할 수 없습니다. 창을 닫으면 진행이 사라질 수 있습니다.'),
        onDictionary:restore=>auxiliary('dictionary',restore),onLobby:leaveToLobby});
      return;
    }
    if(state.status==='BETWEEN_BATTLES'){cleanup=renderBetween(root,state,{viewer:profile,onNext:()=>runCommand({type:'NEXT_BATTLE'}),onSaves:()=>openOverlay('saves'),onDictionary:()=>openOverlay('dictionary'),onLobby:leaveToLobby});return;}
    if(state.clearKind==='FINAL_CLEAR'&&state.status==='CONTENT_COMPLETE'){musicDirector.endingResult(state,controller);cleanup=renderFinalClear(root,state,{viewer:profile,playerName:state.finale?.clearRecord?.displayName||profile?.displayName,sessionOnly:!store.available||rankingSessionFallback,localSaved:store.available&&persistedEndingRunId===state.runId,onRetryLocal:()=>retryEndingSave(state),onLobby:leaveToLobby,onSaves:()=>openOverlay('saves'),onLeaderboard:showClearLeaderboard,onHallOfFame:showHallOfFame,onReplayEnding:()=>replayEnding(state),registrationStatus:'등록 상태 확인 중…'});refreshHallStatus();return;}
    if(state.status==='CONTENT_COMPLETE'||state.status==='DEFEAT'){renderResult(root,state,{viewer:profile,onNew:()=>startRun({displayName:profile.displayName,profileId:profile.playerId,starterDeckId:state.config.starterDeckId,difficulty:state.config.difficulty,vocabularyMode:state.config.vocabularyMode,localOnly:localOnlyRun}),onRetrySeed:()=>startRun({displayName:profile.displayName,profileId:profile.playerId,localOnly:localOnlyRun,...state.config}),onLoad:()=>openOverlay('saves'),onSaves:()=>openOverlay('saves'),onLobby:leaveToLobby,onRecords:()=>openOverlay('records')});showDeviceRetry();return;}
  }
  renderLobby(root,{storageAvailable:store.available,profiles,activeProfile:profile,hall,hasSaves:availableSaves,
    onStart:startRun,onLoad:()=>openOverlay('saves'),onHallOfFame:showHallOfFame,onSettings:()=>openOverlay('settings'),onRecords:()=>openOverlay('records'),onSandbox:import.meta.env.DEV?()=>changeRoute('sandbox'):null,
    onStarterChoice:id=>{if(profile)void persistProfile({...profile,selectedStarterDeckId:id});},
    onProfile:selectLobbyProfile,onCreateProfile:()=>{profile=null;sessionSettings={...defaultSettings};applySettings();controller=null;render();}});
  void revealPendingDecks(true);
}
window.addEventListener('hashchange',event=>{
  // Browser back must pass the same guard as the lobby button, without remounting the battle.
  if(new URL(event.oldURL).hash==='#game'&&location.hash!=='#game'&&controller&&
     (presenting||unsaved(controller.getState(),savedCheckpoint))){
    history.replaceState(history.state,'','#game');
    if(!presenting&&!document.querySelector('dialog[open]'))leaveToLobby();
    return;
  }
  render();
});
audio.installLifecycle();
installInputGuard();
window.addEventListener('error',event=>{console.error('Application error',event.error);toast('화면 처리에 문제가 생겼습니다. 로비로 돌아가 다시 시도할 수 있습니다.');});
if(import.meta.env.DEV&&new URLSearchParams(location.search).get('debug')==='1')Object.defineProperty(window,'__SB_DEV__',{value:{getState:()=>controller?.getState(),getProfile:()=>profile},writable:false});
root.replaceChildren(el('main',{class:'intro-page'},el('h1',{text:'신택스 아틀라스'}),el('p',{text:'원정 기록을 불러오고 있습니다…'})));
try{await store.init();profiles=await store.listProfiles();profile=await recoverDecks(profiles[0]||null);
 if(profile)profiles[0]=profile;
 if(location.hash==='#game'){const saved=await store.getCompletedReturn();if(saved){const p=profiles.find(p=>p.playerId===saved.playerId);if(p){profile=p;newController();const restored=continueJourney(controller,{type:'RESUME_RUN',state:saved.run});if(!restored.ok)controller=null;else persistedEndingRunId=saved.run.runId;}}}
}catch(error){memoryWarning=true;console.warn('Local persistence unavailable',error);}
render();if(memoryWarning)toast('로컬 저장소를 사용할 수 없습니다. 현재 탭에서 플레이는 계속할 수 있습니다.');
