import {validateBossPolicy} from '../game/bossPolicyState.js';
import {publicRuleset,DIFFICULTY_RULESETS} from '../../shared/hallLocalContract.js';
import {canSelectDifficulty,validateDifficulty} from '../game/difficulty.js';
import {deriveCombatRules} from '../engine/runes.js';
import {combatBalanceForVersion as baseCombat} from '../data/balance.js';
import {victoryGold} from '../game/turnResources.js';
import {validRegionalOffer} from '../game/rewards.js';
import {comboEligibility} from '../engine/comboEligibility.js';
import {isBeta,validateBetaPolicy,hasRegionalRewards,isSubmissionPolicy,canFollowGrading} from '../data/betaPolicy.js';
import {APP_VERSION} from '../appVersion.js';
import {validateVocabularyPolicy,hasVocabulary019} from '../data/vocabularyPolicy.js';
import {WORD_RARITY_POLICY,validateWordPolishPolicy} from '../data/wordPolishPolicy.js';
import {validatePlayFeedbackPolicy,hasPlayFeedback,PLAY_FEEDBACK_RULESET} from '../data/playFeedbackPolicy.js';
import {validateClauseThreadsRun} from '../game/clauseThreadsState.js';
import {validateCommaTool} from '../game/commaTool.js';
import {formatSentence} from '../punctuation.js';
import {CLAUSE014_VERSIONS,VOCABULARY019_VERSIONS,POLISH0121_VERSIONS} from '../contracts.js';
import {isPreparedShopIntro,shopBeforeGrant} from '../game/shopFlow.js';
import {validateFinaleRun} from '../game/finaleState.js';
import {hasFinaleCampaign} from '../data/campaignFeatures.js';
import {FINALE_VERSIONS,LEARNING012_VERSIONS} from '../contracts.js';
import {validateForesightRun} from '../engine/foresight.js';
import {validateClearRecord,clearStorageKey,bestStorageKey,FINALE_SEQUENCE_KEY,topClearRecords,FINALE_RULESET_ID,CLAUSE_RULESET_ID} from './clearLeaderboard.js';
import {validateCorridorEntry} from '../game/starCorridor.js';
import {CORRIDOR_PACK} from '../data/corridorPolicy.js';
import {validateLibraryTurnEnds} from '../engine/libraryTurnEnd.js';
import {libraryTargetEvidence} from '../engine/libraryEvidence.js';
import {LIBRARY_REWARD_PACK} from '../data/libraryPolicy.js';
import {validateWaterwaysEntry} from '../game/ancientWaterways.js';
import {validateDualRelativeSeal,validateRelativeSealReceipt} from '../engine/dualRelativeSeal.js';
import {WATERWAYS_PACKS,WATERWAYS_REWARD_PACK} from '../data/language/waterwaysLanguage.js';
import {EMBER_PACKS} from '../data/stage7.js';
import {validateEmberScale,validateEmberReleaseReceipt} from '../engine/emberScaleShield.js';
import {getStage4EntryChoice,STAGE4_CONNECTOR_CHOICES} from '../game/skyIslands.js';
import {hasCorridorCampaign,hasLibraryCampaign,hasWaterwaysCampaign,hasEmberCampaign,hasPolishCampaign,hasSnowCampaign,hasSkyCampaign,hasTimeCampaign,hasDesertCampaign} from '../data/campaignFeatures.js';
import {SNOW_PACKS,SNOW_REWARD_PACK} from '../game/mirrorSnowfield.js';
import {validateTemporaryCards} from '../game/temporaryCards.js';
import {validateFrostCrystalLock} from '../engine/frostCrystalLock.js';
import {DESERT_PACKS} from '../game/wishDesert.js';
import {validateTurnHandSeal} from '../game/turnHandSeal.js';
import {validateSkyShops} from '../game/skyShopValidation.js';
import {validateSkyShield} from '../engine/skyShield.js';
import {validateOperationHistory} from '../game/operationHistory.js';
import {cardDefinition,campaignCards,maxPolish,canPolish} from '../data/cardCatalog.js';
import {assertCardTypes,assertCardConservation} from '../game/invariants.js';
import {TIME_PACKS} from '../data/language/timeLanguage.js';
import {validateTimeGolem} from '../engine/timeGolem.js';
import {isGuided,validateTutorial} from '../game/guidedTutorial.js';
import {learningRecord,reviewProfileLearning} from '../engine/learningRecords.js';
import { clone, requireInteger, assertSerializable,POLISH_VERSIONS,EMBER_VERSIONS,WATERWAYS_VERSIONS,PATCH081_VERSIONS,LIBRARY_VERSIONS,CORRIDOR_VERSIONS,PATCH0101_VERSIONS,RECOVERY_VERSIONS } from '../contracts.js';
import { assertRng } from '../game/rng.js';
import { runeForVersion,runesForVersion, RUNE_SLOT_LIMIT } from '../data/runes.js';
import {registryForVersion,submissionRegistry,makeToken} from '../data/language/index.js';
import {receiptScore} from '../engine/wordEvidence.js';
import {grantStarterDecks,mergeStarterDecks,acknowledgeStarterDecks,awardsFromSave,profileAwards} from '../game/starterUnlocks.js';
import {analyzeSentence as verifyAnalysis} from '../engine/grammar/index.js';
import {stageForRun,getEncounter,isCurrentCampaign} from '../data/stages.js';

export const SAVE_VERSION = '0.14.0';
const supportedVersion = version => ['0.1.0','0.1.1','0.2.0','0.2.1','0.2.2','0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version);
export const STORE_NAME = 'sentence-balatro-v0-1';
const uniqueId = prefix => `${prefix}.${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}.${++uniqueId.counter}`}`;
uniqueId.counter = 0;
export function newProfile(displayName) {
  return {unlockedStarterDeckIds:['traveler'],selectedStarterDeckId:'traveler',starterDeckUnlocks:{},version:SAVE_VERSION,playerId:uniqueId('player'),displayName:String(displayName).trim().slice(0,30)||'여행자',settings:{speed:1,sfxVolume:60,bgmVolume:80,muted:false,effectsOff:false},firstRuneIntroSeen:false,guideSeen:false,qualifiedRunIds:[],appliedAttackIds:[],grammarRecords:{},bestAttack:0,totalActualDamage:0,unlocks:[],storyClearCount:0};
}
/** Display only the selected ruleset; historical aggregates are not upgraded. */
export function profileRecordsForVersion(profile,version,playFeedbackPolicy){return version==='0.14.0'?{...profile,grammarRecords:{},nominalRecords:{},recentSubmissions:[],bestAttack:0,totalActualDamage:0,...profile.rulesetRecords?.[hasPlayFeedback({version,playFeedbackPolicy})?PLAY_FEEDBACK_RULESET:CLAUSE_RULESET_ID]}:profile;}
/** Profile events are idempotent; replay/sandbox never calls this reducer. */
export function applyProfileEvent(profile,event) {
  if(event.type==='STARTER_DECKS')return grantStarterDecks(profile,event.awards);
  if(event.type==='GUIDED_TUTORIAL_SKIPPED'&&event.version==='0.2.1')return {...clone(profile),guidedTutorialSkippedVersion:event.version};
  const p=clone(reviewProfileLearning(profile));
  if(event.type==='GUIDED_TUTORIAL_COMPLETED'&&event.version==='0.2.1')p.guidedTutorialCompletedVersion=event.version;
  if(event.type==='FIRST_RUNE_SHOWN')p.firstRuneIntroSeen=true;
  if(event.type==='GUIDE_SEEN')p.guideSeen=true;
  if(['GUIDE_COMPLETED','GUIDE_SKIPPED'].includes(event.type)){p.guideSeen=true;p.tutorial={tutorialVersion:event.tutorialVersion,completed:event.type==='GUIDE_COMPLETED',skipped:event.type==='GUIDE_SKIPPED',actions:event.actions,reason:event.reason};}
  if(event.type==='ATTACK'&&!p.appliedAttackIds.includes(event.resolution.attackId)){
    const r=event.resolution;p.appliedAttackIds.push(r.attackId);
    const target=['0.14.0','0.19.0'].includes(r.sentenceSnapshot.languageVersion)?((p.rulesetRecords??={})[publicRuleset(r.rulesetId)?PLAY_FEEDBACK_RULESET:CLAUSE_RULESET_ID]??={rulesetId:publicRuleset(r.rulesetId)?PLAY_FEEDBACK_RULESET:CLAUSE_RULESET_ID,grammarRecords:{},bestAttack:0,totalActualDamage:0}):p;target.bestAttack=Math.max(target.bestAttack,r.finalPower);target.totalActualDamage+=r.actualHpLoss;
    const sentence=formatSentence(r.sentenceSnapshot)+'.';
    target.recentSubmissions=[learningRecord(r),...(target.recentSubmissions??[])].slice(0,12);
    // Educational uses are independent of combo unlocks and never add scoring tags.
    for(const kind of new Set(libraryTargetEvidence(r.analysis).map(n=>n.kind))){
      target.nominalRecords??={};const record=target.nominalRecords[kind]??{count:0,bestPower:0};record.count++;
      if(r.analysis.status==='VALID'&&!r.analysis.issues?.length){const complete=learningRecord(r);record.firstComplete??=complete;if(!record.bestComplete||r.finalPower>record.bestComplete.finalPower)record.bestComplete=complete;}
      record.bestPower=Math.max(record.bestPower,r.finalPower);target.nominalRecords[kind]=record;
    }
    for(const tag of new Set(r.analysis.grammarHits.filter(h=>r.scoreableHitIds?.includes(h.id)??true).map(h=>h.tag))){
      const old=target.grammarRecords[tag]??{count:0,firstSentence:sentence,bestSentence:sentence,bestPower:0,firstLearning:learningRecord(r)};
      old.count++;if(r.analysis.status==='VALID'&&!r.analysis.issues?.length){const complete=learningRecord(r);if(!old.firstComplete){old.firstComplete=complete;}if(!old.bestComplete||r.finalPower>old.bestComplete.finalPower)old.bestComplete=complete;}if(r.finalPower>old.bestPower){old.bestPower=r.finalPower;old.bestSentence=sentence;old.bestLearning=learningRecord(r);}target.grammarRecords[tag]=old;
    }
  }
  if(event.type==='FINAL50_CLEAR'&&event.clearRecord&&!p.finalClearIds?.includes(event.clearRecord.clearId)){validateClearRecord(event.clearRecord);
    if(event.clearRecord.playerId!==p.playerId)throw Error('다른 여행자의 클리어 기록입니다.');
    // A resumed D2 may finish without the original unlock metadata. Only a
    // D1/legacy victory, or a pre-existing unlock, authorizes new D2 runs.
    p.difficulty2Unlocked=event.clearRecord.rulesetId!==DIFFICULTY_RULESETS[1]||canSelectDifficulty(p,2);
    p.finalClearIds=[...(p.finalClearIds??[]),event.clearRecord.clearId];p.storyClearCount=(p.storyClearCount??0)+1;}
  if(event.type==='STAGE1_CLEAR'&&!p.qualifiedRunIds.includes(event.runId)){
    p.qualifiedRunIds.push(event.runId);
    p.unlocks=[...new Set([...p.unlocks,'pack.svoo','rune.svoo','rune.humanSubject',...(p.qualifiedRunIds.length>=3?['rune.turnDraw']:[])])];
    p.highestCompletedStage=Math.max(p.highestCompletedStage??0,1);
  }
  if(event.type==='STAGE2_CLEAR'&&!(p.stage2CompletedRunIds??[]).includes(event.runId)){
    p.stage2CompletedRunIds=[...(p.stage2CompletedRunIds??[]),event.runId];
    p.highestCompletedStage=Math.max(p.highestCompletedStage??0,2);
  }
  if(event.type==='STAGE3_CLEAR'&&!(p.stage3CompletedRunIds??[]).includes(event.runId)){p.stage3CompletedRunIds=[...(p.stage3CompletedRunIds??[]),event.runId];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,3);}
  if(event.type==='STAGE10_CLEAR'&&hasCorridorCampaign(event.version)){p.stage10CompletedRunIds=[...new Set([...(p.stage10CompletedRunIds??[]),event.runId])];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,10);}
  if(event.type==='STAGE9_CLEAR'&&hasLibraryCampaign(event.version)){p.stage9CompletedRunIds=[...new Set([...(p.stage9CompletedRunIds??[]),event.runId])];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,9);}
  if(event.type==='STAGE8_CLEAR'&&hasWaterwaysCampaign(event.version)){p.stage8CompletedRunIds=[...new Set([...(p.stage8CompletedRunIds??[]),event.runId])];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,8);p.unlocks=[...new Set([...p.unlocks,WATERWAYS_REWARD_PACK])];}
  if(event.type==='STAGE7_CLEAR'&&hasEmberCampaign(event.version)){p.stage7CompletedRunIds=[...new Set([...(p.stage7CompletedRunIds??[]),event.runId])];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,7);}
  if(event.type==='STAGE6_CLEAR'&&hasEmberCampaign(event.version))p.unlocks=[...new Set([...p.unlocks,...EMBER_PACKS])];
  if(event.type==='STAGE4_CLEAR'&&!(p.stage4CompletedRunIds??[]).includes(event.runId)){p.stage4CompletedRunIds=[...(p.stage4CompletedRunIds??[]),event.runId];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,4);}
  if(event.type==='STAGE5_CLEAR'&&!(p.stage5CompletedRunIds??[]).includes(event.runId)){p.stage5CompletedRunIds=[...(p.stage5CompletedRunIds??[]),event.runId];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,5);}
  if(event.type==='STAGE6_CLEAR'&&['0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(event.version)){p.stage6CompletedRunIds=[...new Set([...(p.stage6CompletedRunIds??[]),event.runId])];p.highestCompletedStage=Math.max(p.highestCompletedStage??0,6);p.unlocks=[...new Set([...p.unlocks,SNOW_REWARD_PACK])];}
  if(event.type==='STAGE4_CLEAR'&&['0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(event.version))p.unlocks=[...new Set([...p.unlocks,...DESERT_PACKS])];
  return reviewTimeUnlocks(p);
}
export function reviewTimeUnlocks(profile){
 const p=clone(profile);if(p.stage2CompletedRunIds?.length){p.unlocks=[...new Set([...(p.unlocks??[]),...TIME_PACKS])];p.timeUnlockReviewVersion='0.3.0';}if(p.stage3CompletedRunIds?.length){p.unlocks=[...new Set([...(p.unlocks??[]),'pack.clauseLink'])];p.clauseUnlockReviewVersion='0.4.0';}return p;
}
/** Only a new 0.5 run imports verified Stage 4 completion; loaded legacy runs stay frozen. */
export function reviewDesertUnlocks(profile){const p=reviewTimeUnlocks(profile);if(p.stage4CompletedRunIds?.length){p.unlocks=[...new Set([...(p.unlocks??[]),...DESERT_PACKS])];p.desertUnlockReviewVersion='0.5.0';}return p;}
export function canSaveRun(run) {
  if(!run)return false;
  if(isPreparedShopIntro(run))return true;
  if(run.version==='0.14.0'&&!isGuided(run)&&run.status==='BATTLE'&&run.combat?.phase==='EDIT'&&!run.combat.pendingAttackId&&!run.combat.pendingOperationId)return true;
  if(hasFinaleCampaign(run)&&run.progress?.stageId==='stage.final'){if(run.status==='STAGE_INTRO'&&run.combat===null)return true;if(run.status==='BATTLE')return run.combat?.phase==='EDIT'&&!run.combat.battleDirty&&run.combat.turnIndex===1;}
  if(isGuided(run))return run.status==='BATTLE'&&run.tutorialSession.step===1&&run.combat?.phase==='EDIT'&&!run.combat.battleDirty;
  if(['REWARD','BETWEEN_BATTLES','CONTENT_COMPLETE','STAGE_CLEAR'].includes(run.status))return true;
  if(hasPolishCampaign(run)&&run.status==='STAGE_INTRO'&&(run.entryChoice?.pending===true||run.waterwaysEntryChoice?.pending===true)&&run.combat===null)return true;
  if(run.status==='SHOP')return ['0.2.0','0.2.1','0.2.2','0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&run.combat===null&&run.shop?.closed===false;
  return run.status==='BATTLE'&&run.combat?.phase==='EDIT'&&((!run.combat.battleDirty&&run.combat.turnIndex===1)||(['0.2.2','0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&!run.combat.sentenceSlots.length&&!run.combat.pendingAttackId));
}
/** Defense in depth on persisted plain data; never repairs unknown content. */
// Historical receipts keep their original rules. Recompute only the new
// pre-rune projection, using the inventory and unlocks captured at submission.
function verifyCredit(run,r,analysis,registry){
 const mismatch=()=>{throw Error('저장된 공격의 부분 점수 근거가 일치하지 않습니다.');};
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!analysis.credit||analysis.credit.policy!==registry.gradingPolicy||r.status!==analysis.status||
    !equal(analysis.credit,r.analysis.credit)||!equal(analysis.coverage,r.analysis.coverage)||
    !equal(analysis.clauses,r.analysis.clauses)||!equal(analysis.nodes,r.analysis.nodes)||
    !equal(analysis.verbPhrases,r.analysis.verbPhrases)||!equal(analysis.excludedCardIds,r.analysis.excludedCardIds))mismatch();
 const cards=r.cardScoringSnapshot,ts=r.sentenceSnapshot.orderedTokens;
 if(r.wordPolishPolicy!==run.wordPolishPolicy||cards.length!==ts.length||
   cards.some((c,i)=>c.cardDefId!==ts[i].cardDefId||c.instanceId!==ts[i].cardInstanceId||
    c.baseScore!==registry.cardById[c.cardDefId].baseScore||
    c.rarity!==(run.wordPolishPolicy===WORD_RARITY_POLICY?registry.cardById[c.cardDefId].rarity:undefined)))mismatch();
 if(r.status==='INVALID_CORE'){
  if(r.credit||r.preRuneScore||r.finalPower||r.scoreTimeline.length)mismatch();
  return;
 }
 const {score,eligibleAnalysis,evidence}=receiptScore(run,r,analysis);
 if((run.config.starterDeckPolicy||r.wordEvidence!==undefined)&&!equal(r.wordEvidence,evidence))mismatch();
 if(!equal(score.credit,r.credit)||score.preRuneScore!==r.preRuneScore||
    !equal(score.events,r.scoreTimeline.slice(0,score.events.length))||
    !equal(eligibleAnalysis.grammarHits.map(h=>h.id),r.scoreableHitIds))mismatch();
}
function verifyBetaReceipts(run,original){
 if(!run.betaPolicy&&submissionRegistry(run)===original)return;
 const records=run.stats?.history??[];
 if(run.gradingPolicy&&new Set(records.map(r=>r.attackId)).size!==records.length)throw Error('중복된 공격 기록입니다.');
 let previous=run.gradingPolicy;
 for(const r of [...records].reverse().concat(run.stats?.lastAttack)){
  if(!r?.accepted)continue;
  if(r.comboEligibility?.balancePolicy!==run.balancePolicy ||
     (run.balancePolicy && JSON.stringify(r.comboEligibility)!==JSON.stringify(comboEligibility(run))))
    throw Error('공격의 룬·저항 정책이 다릅니다.');
  if(r.analysis?.betaPolicy!==run.betaPolicy)throw Error('공격 문법 정책이 다릅니다.');
  const snapshot=r.sentenceSnapshot;
  // Oldest first. A resumed run may span several upgrades, never a downgrade.
  if(isSubmissionPolicy(previous)&&!canFollowGrading(previous,snapshot.gradingPolicy))
   throw Error('이전 채점 방식으로 바꿀 수 없습니다.');
  previous=snapshot.gradingPolicy;
  const registry=isSubmissionPolicy(snapshot.gradingPolicy)
   ?submissionRegistry(run,snapshot.gradingPolicy):original;
  if(snapshot.gradingPolicy!==registry.gradingPolicy||r.analysis.credit?.policy!==registry.gradingPolicy)
   throw Error('공격의 부분 점수 정책이 다릅니다.');
  if(!registry.gradingPolicy&&(!run.betaPolicy||!snapshot.orderedTokens.some(t=>t.cardDefId==='card.like')))continue;
  snapshot.orderedTokens.forEach((t,i)=>{
   const input=makeToken(t.cardInstanceId,t.cardDefId,t.selectionId,i,registry);
   if(t.surface!==input.surface||t.lexemeId!==input.lexemeId||t.position!==i||
      (run.cardInstances[t.cardInstanceId]&&run.cardInstances[t.cardInstanceId].cardDefId!==t.cardDefId))
     throw Error('겸용 카드의 입력이 일치하지 않습니다.');
  });
  const check=verifyAnalysis(snapshot,registry);
  if(registry.gradingPolicy)verifyCredit(run,r,check,registry);
  for(const key of ['inputFingerprint','status','mainFrameId','resolvedTokenRoles','issues','grammarHits']){
   if(JSON.stringify(check[key])!==JSON.stringify(r.analysis[key]))throw Error('겸용 카드의 분석이 일치하지 않습니다.');
  }
 }
}
export function validateRunState(run,registry) {
  assertSerializable(run);
  const fail=message=>{throw Error(message);};
  const record=(value,name)=>{if(!value||Array.isArray(value)||typeof value!=='object')fail(`${name} 정보가 잘못되었습니다.`);return value;};
  const ids=(value,name)=>{if(!Array.isArray(value)||value.some(x=>typeof x!=='string'||!x||x.length>200)||new Set(value).size!==value.length)fail(`${name} ID가 잘못되거나 중복되었습니다.`);return value;};
  record(run,'저장');
  if(!registry?.cardById||!registry?.formById)fail('단어 데이터가 준비되지 않았습니다.');
  if(!supportedVersion(run.version))fail('지원하지 않는 저장 버전입니다.');
  validateBetaPolicy(run);validateVocabularyPolicy(run);validateWordPolishPolicy(run);validatePlayFeedbackPolicy(run);registry=registryForVersion(run);verifyBetaReceipts(run,registry);validateTutorial(run);validateCommaTool(run);
  const finale=hasFinaleCampaign(run),corridor=hasCorridorCampaign(run),library=hasLibraryCampaign(run),waterways=hasWaterwaysCampaign(run),ember=hasEmberCampaign(run),snow=hasSnowCampaign(run),desert=hasDesertCampaign(run),sky=hasSkyCampaign(run),currentCampaign=isCurrentCampaign(run),time=hasTimeCampaign(run);
  const runeInScope=id=>Boolean(runeForVersion(id,run)?.runtimeReady)&&(!currentCampaign||run.contentManifest?.runeIds?.includes(id))&&(['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)||id!=='rune.svoo'||currentCampaign&&[...(run.eligibility?.runStartUnlockBaseline??[]),...(run.eligibility?.runOwnUnlocks??[])].includes(id));
  if(typeof run.runId!=='string'||!run.runId||run.runId.length>200)fail('원정 ID가 없습니다.');
  if(!['STAGE_INTRO','BATTLE','REWARD','BETWEEN_BATTLES','CONTENT_COMPLETE','DEFEAT',...(currentCampaign?['STAGE_CLEAR','SHOP']:[])].includes(run.status))fail('잘못된 원정 상태입니다.');
  requireInteger(run.revision,'revision');requireInteger(run.economy?.gold,'gold');
  if(run.appliedCommandIds!==undefined)ids(run.appliedCommandIds,'처리된 행동');
  if(run.settlementIds!==undefined)ids(run.settlementIds,'전투 정산');
  const config=record(run.config,'설정');
  validateDifficulty(run);
  if(config.character!=='traveler'||!['BEGINNER','STANDARD','ADVANCED','FREE'].includes(config.vocabularyMode))fail('이번 버전에서 지원하지 않는 원정 설정입니다.');
  if(!['string','number'].includes(typeof config.seed)||(typeof config.seed==='number'&&!Number.isSafeInteger(config.seed)))fail('시드가 잘못되었습니다.');
  const progress=record(run.progress,'진행');
  if(!['stage.01',...(currentCampaign?['stage.02']:[]),...(time?['stage.03']:[]),...(sky?['stage.04']:[]),...(desert?['stage.05']:[]),...(snow?['stage.06']:[]),...(ember?['stage.07']:[]),...(waterways?['stage.08']:[]),...(library?['stage.09']:[]),...(corridor?['stage.10']:[]),...(finale?['stage.final']:[])].includes(progress.stageId))fail('지원하지 않는 전투 진행입니다.');
  const stage=stageForRun(run);
  requireInteger(progress.roundIndex,'roundIndex',0,stage.rounds.length-1);
  if(progress.battleNumber!==stage.rounds[progress.roundIndex].battleNumber)fail('지원하지 않는 전투 진행입니다.');
  const endBoundary=finale?'FINAL50_CLEAR':corridor?'STAGE10_END':library?'STAGE9_END':waterways?'STAGE8_END':ember?'STAGE7_END':snow?'STAGE6_END':desert?'STAGE5_END':sky?'STAGE4_END':time?'STAGE3_END':currentCampaign?'STAGE2_END':'STAGE1_END';
  if(![null,undefined,endBoundary].includes(progress.contentBoundary))fail('지원하지 않는 콘텐츠 경계입니다.');
  if(run.status==='CONTENT_COMPLETE'&&(progress.roundIndex!==stage.rounds.length-1||progress.contentBoundary!==endBoundary||currentCampaign&&progress.stageId!==(finale?'stage.final':corridor?'stage.10':library?'stage.09':waterways?'stage.08':ember?'stage.07':snow?'stage.06':desert?'stage.05':sky?'stage.04':time?'stage.03':'stage.02')))fail('제공 구간 완료 상태가 잘못되었습니다.');
  if(run.status==='STAGE_CLEAR'&&(!['stage.01',...(time?['stage.02']:[]),...(sky?['stage.03']:[]),...(desert?['stage.04']:[]),...(snow?['stage.05']:[]),...(ember?['stage.06']:[]),...(waterways?['stage.07']:[]),...(library?['stage.08']:[]),...(corridor?['stage.09']:[]),...(finale?['stage.10']:[])].includes(progress.stageId)||progress.roundIndex!==stage.rounds.length-1||!run.reward?.resolved))fail('지역 완료 상태가 잘못되었습니다.');
  if(run.status!=='CONTENT_COMPLETE'&&progress.contentBoundary!=null)fail('진행 중인 원정의 완료 경계가 잘못되었습니다.');
  if(currentCampaign&&run.status==='STAGE_INTRO'&&progress.roundIndex!==0)fail('지역 소개 전투 번호가 잘못되었습니다.');
  if(currentCampaign&&run.status==='BETWEEN_BATTLES'&&progress.roundIndex>=stage.rounds.length-1)fail('지역 마지막 전투 이후 진행이 잘못되었습니다.');
  if(currentCampaign){
    const manifest=record(run.contentManifest,'콘텐츠 목록');
    if(manifest.id!==(run.version==='0.14.0'?'campaign.0.14.0':run.version==='0.12.1'?'campaign.0.12.1':run.version==='0.12.0'?'campaign.0.12':finale?'campaign.0.11':corridor?'campaign.0.10':library?'campaign.0.9':waterways?'campaign.0.8':ember?'campaign.0.7':hasPolishCampaign(run)?'campaign.0.6.1':snow?'campaign.0.6':desert?'campaign.0.5':sky?'campaign.0.4':time?'campaign.0.3':'campaign.0.2'))fail('지원하지 않는 콘텐츠 목록입니다.');
    ids(manifest.cardDefIds,'콘텐츠 카드');ids(manifest.runeIds,'콘텐츠 룬');ids(manifest.stageIds,'콘텐츠 지역');
    if(hasPolishCampaign(run)){
      const sameIds=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
      if(!sameIds(manifest.cardDefIds,campaignCards(run).filter(c=>c.runtimeReady).map(c=>c.id))||!sameIds(manifest.runeIds,runesForVersion(run).filter(r=>r.runtimeReady).map(r=>r.id)))fail('0.6.1 콘텐츠 목록이 불완전합니다.');
      const versions=record(run.contentVersions,'정책 버전');
      if(Object.entries(hasVocabulary019(run)?VOCABULARY019_VERSIONS:run.version==='0.14.0'?CLAUSE014_VERSIONS:run.version==='0.12.1'?POLISH0121_VERSIONS:run.version==='0.12.0'?LEARNING012_VERSIONS:finale?FINALE_VERSIONS:run.version==='0.10.2'?RECOVERY_VERSIONS:run.version==='0.10.1'?PATCH0101_VERSIONS:corridor?CORRIDOR_VERSIONS:library?LIBRARY_VERSIONS:run.version==='0.8.1'?PATCH081_VERSIONS:waterways?WATERWAYS_VERSIONS:ember?EMBER_VERSIONS:POLISH_VERSIONS).some(([key,value])=>versions[key]!==value))fail('0.6.1 정책 버전이 일치하지 않습니다.');
    }
    if(manifest.stageIds.join('|')!==(finale?'stage.01|stage.02|stage.03|stage.04|stage.05|stage.06|stage.07|stage.08|stage.09|stage.10|stage.final':corridor?'stage.01|stage.02|stage.03|stage.04|stage.05|stage.06|stage.07|stage.08|stage.09|stage.10':library?'stage.01|stage.02|stage.03|stage.04|stage.05|stage.06|stage.07|stage.08|stage.09':waterways?'stage.01|stage.02|stage.03|stage.04|stage.05|stage.06|stage.07|stage.08':ember?'stage.01|stage.02|stage.03|stage.04|stage.05|stage.06|stage.07':snow?'stage.01|stage.02|stage.03|stage.04|stage.05|stage.06':desert?'stage.01|stage.02|stage.03|stage.04|stage.05':sky?'stage.01|stage.02|stage.03|stage.04':time?'stage.01|stage.02|stage.03':'stage.01|stage.02')||manifest.cardDefIds.some(id=>!cardDefinition(id,run)?.runtimeReady)||manifest.runeIds.some(id=>!runeForVersion(id,run)?.runtimeReady))fail('없는 콘텐츠가 포함되어 있습니다.');
    requireInteger(run.economy.paidRemovalCount,'paidRemovalCount');
    ids(run.milestoneIds,'지역 사건');
    if(run.milestoneIds.some(id=>!['STAGE1_CLEAR',...(time?['STAGE2_CLEAR','STAGE3_CLEAR']:[]),...(desert?['STAGE4_CLEAR','STAGE5_CLEAR']:[]),...(snow?['STAGE6_CLEAR']:[]),...(ember?['STAGE7_CLEAR']:[]),...(waterways?['STAGE8_CLEAR']:[]),...(library?['STAGE9_CLEAR']:[]),...(corridor?['STAGE10_CLEAR']:[])].includes(id)))fail('지원하지 않는 지역 사건입니다.');
    if(time&&progress.stageId==='stage.03'&&(!run.milestoneIds.includes('STAGE1_CLEAR')||!run.milestoneIds.includes('STAGE2_CLEAR')))fail('시간의 협곡 이전 지역 완료 기록이 없습니다.');
    if(time&&run.milestoneIds.includes('STAGE3_CLEAR')&&(!(sky&&progress.battleNumber>12)&&(progress.battleNumber!==12||run.combat?.enemyState.hp!==0||!['REWARD','CONTENT_COMPLETE',...(sky?['STAGE_CLEAR']:[])].includes(run.status))))fail('골렘 처치 이전의 완료 기록입니다.');
    if(sky&&progress.stageId==='stage.04'&&(!['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR'].every(id=>run.milestoneIds.includes(id))||!run.eligibility.runOwnUnlocks.includes('pack.clauseLink')))fail('하늘섬 이전 완료·해금 기록이 없습니다.');
    if(desert){
      if(progress.stageId==='stage.05'&&(!['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR','STAGE4_CLEAR'].every(id=>run.milestoneIds.includes(id))||!DESERT_PACKS.every(id=>run.eligibility.runOwnUnlocks.includes(id))))fail('사막 이전 완료·해금 기록이 없습니다.');
      for(const [milestone,battle]of [['STAGE4_CLEAR',17],['STAGE5_CLEAR',22]])if(run.milestoneIds.includes(milestone)&&(progress.battleNumber<battle||progress.battleNumber===battle&&(run.combat?.enemyState.hp!==0||!['REWARD','STAGE_CLEAR','CONTENT_COMPLETE'].includes(run.status))))fail('보스 처치 이전의 사막 완료 기록입니다.');
      if(run.status==='CONTENT_COMPLETE'&&!run.milestoneIds.includes('STAGE5_CLEAR'))fail('사막 완료 사건이 없습니다.');
    }
    if(progress.stageId==='stage.02'&&!run.milestoneIds.includes('STAGE1_CLEAR'))fail('이전 지역 완료 기록이 없습니다.');
  }
  if(snow){if(progress.stageId==='stage.06'&&(!['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR','STAGE4_CLEAR','STAGE5_CLEAR'].every(id=>run.milestoneIds.includes(id))||!SNOW_PACKS.every(id=>run.eligibility.runOwnUnlocks.includes(id))))fail('설원 이전 완료·해금 누락');if(run.milestoneIds.includes('STAGE6_CLEAR')&&(!(ember&&progress.battleNumber>27)&&(progress.battleNumber!==27||run.combat?.enemyState.hp!==0||!['REWARD','CONTENT_COMPLETE',...(ember?['STAGE_CLEAR']:[])].includes(run.status))||!run.eligibility.runOwnUnlocks.includes(SNOW_REWARD_PACK)))fail('설원 완료 기록 오류');if(run.status==='CONTENT_COMPLETE'&&!run.milestoneIds.includes('STAGE6_CLEAR'))fail('설원 완료 누락');}
  if(ember){if(progress.stageId==='stage.07'&&(!['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR','STAGE4_CLEAR','STAGE5_CLEAR','STAGE6_CLEAR'].every(id=>run.milestoneIds.includes(id))||!EMBER_PACKS.every(id=>run.eligibility.runOwnUnlocks.includes(id))))fail('잿불 동굴 이전 완료·해금 누락');if(run.milestoneIds.includes('STAGE7_CLEAR')&&(!(waterways&&progress.battleNumber>32)&&(progress.battleNumber!==32||run.combat?.enemyState.hp!==0||!['REWARD','CONTENT_COMPLETE',...(waterways?['STAGE_CLEAR']:[])].includes(run.status))))fail('잿불 동굴 완료 기록 오류');if(run.status==='CONTENT_COMPLETE'&&!run.milestoneIds.includes('STAGE7_CLEAR'))fail('잿불 동굴 완료 누락');}
  if(waterways){if(progress.stageId==='stage.08'&&(!['STAGE1_CLEAR','STAGE2_CLEAR','STAGE3_CLEAR','STAGE4_CLEAR','STAGE5_CLEAR','STAGE6_CLEAR','STAGE7_CLEAR'].every(id=>run.milestoneIds.includes(id))||![...WATERWAYS_PACKS,WATERWAYS_REWARD_PACK].every(id=>run.eligibility.runOwnUnlocks.includes(id))))fail('수로도시 이전 완료·해금 누락');if(run.milestoneIds.includes('STAGE8_CLEAR')&&(!(library&&progress.battleNumber>37)&&(progress.battleNumber!==37||run.combat?.enemyState.hp!==0||!['REWARD','CONTENT_COMPLETE',...(library?['STAGE_CLEAR']:[])].includes(run.status))))fail('수로도시 완료 기록 오류');if(run.status==='CONTENT_COMPLETE'&&!run.milestoneIds.includes('STAGE8_CLEAR'))fail('수로도시 완료 누락');}
  validateFinaleRun(run);
  validateCorridorEntry(run);
  if(corridor){if(progress.stageId==='stage.10'&&(!Array.from({length:9},(_,i)=>`STAGE${i+1}_CLEAR`).every(id=>run.milestoneIds.includes(id))||run.status!=='STAGE_INTRO'&&!shopBeforeGrant(run)&&!run.eligibility.runOwnUnlocks.includes(CORRIDOR_PACK)))fail('회랑 이전 완료·해금 누락');if(run.milestoneIds.includes('STAGE10_CLEAR')&&!(finale&&progress.battleNumber>47)&&(progress.battleNumber!==47||run.combat?.enemyState.hp!==0||!['REWARD','CONTENT_COMPLETE',...(finale?['STAGE_CLEAR']:[])].includes(run.status)))fail('회랑 완료 기록 오류');if(run.status==='CONTENT_COMPLETE'&&!run.milestoneIds.includes('STAGE10_CLEAR'))fail('회랑 완료 누락');}
  if(library){if(progress.stageId==='stage.09'&&(!Array.from({length:8},(_,i)=>`STAGE${i+1}_CLEAR`).every(id=>run.milestoneIds.includes(id))||run.status!=='STAGE_INTRO'&&!run.eligibility.runOwnUnlocks.includes(LIBRARY_REWARD_PACK)))fail('대서고 이전 완료·해금 누락');if(run.milestoneIds.includes('STAGE9_CLEAR')&&(!(corridor&&progress.battleNumber>42)&&(progress.battleNumber!==42||run.combat?.enemyState.hp!==0||!['REWARD','CONTENT_COMPLETE',...(corridor?['STAGE_CLEAR']:[])].includes(run.status))))fail('대서고 완료 기록 오류');if(run.status==='CONTENT_COMPLETE'&&!run.milestoneIds.includes('STAGE9_CLEAR'))fail('대서고 완료 누락');}
  validateLibraryTurnEnds(run);
  validateWaterwaysEntry(run);validateRelativeSealReceipt(run);
  validateTemporaryCards(run);
  ids(run.activeCardIds,'카드');record(run.cardInstances,'카드');
  for(const [id,c] of Object.entries(run.cardInstances)){
    if(!c||c.instanceId!==id||!cardDefinition(c,run)?.runtimeReady)fail('없는 카드가 포함되어 있습니다.');
    if(currentCampaign&&!run.contentManifest.cardDefIds.includes(c.cardDefId)&&!(ember&&c.cardDefId==='card.obstacle.blackDust'&&['EMBER_CAVE',...(finale?['FINALE_SURFACE_DUST']:[])].includes(c.temporary?.source)))fail('원정 콘텐츠 범위 밖의 카드입니다.');
    requireInteger(c.polishLevel,'polishLevel',0,maxPolish(c,run));if(c.specialEffectId!==null)fail('미지원 카드 효과입니다.');
  }
  for(const id of run.activeCardIds)if(!run.cardInstances[id])fail('없는 카드가 포함되어 있습니다.');
  assertRng(run.rng);
  const runes=record(run.runes,'룬');
  if(runes.slotLimit!==(time&&run.milestoneIds.includes('STAGE3_CLEAR')?4:RUNE_SLOT_LIMIT))fail('지원하지 않는 룬 슬롯 수입니다.');
  ids(runes.orderedInstanceIds,'룬');record(runes.instances,'룬');
  if(runes.orderedInstanceIds.length>runes.slotLimit||Object.keys(runes.instances).length!==runes.orderedInstanceIds.length)fail('잘못된 룬 슬롯입니다.');
  const seenRunes=new Set();
  for(const id of runes.orderedInstanceIds){
    const r=runes.instances[id];
    if(!r||r.instanceId!==id||!runeForVersion(r.runeId,run)?.runtimeReady||seenRunes.has(r.runeId))fail('미지원·중복 룬입니다.');
    if(!['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&r.runeId==='rune.svoo'&&(!currentCampaign||![...(run.eligibility?.runStartUnlockBaseline??[]),...(run.eligibility?.runOwnUnlocks??[])].includes('rune.svoo')))fail('원정에서 해금되지 않은 룬입니다.');
    if(currentCampaign&&!run.contentManifest.runeIds.includes(r.runeId))fail('원정 콘텐츠 범위 밖의 룬입니다.');
    seenRunes.add(r.runeId);requireInteger(r.level,'runeLevel',1,3);
  }
  const c=run.combat;
  if(c){
    validateBossPolicy(run);
    if(!['EDIT','EXCHANGE_SELECT','RESOLVING','PRESENTING','OPERATION_PRESENTING','VICTORY','DEFEAT','TURN_START'].includes(c.phase))fail('잘못된 전투 단계입니다.');
    const rules=record(c.rulesSnapshot,'전투 규칙');
    const allowed={initialHand:[6,8,9,10],handLimit:[10,12,13,14],turnDraw:[3],discardActions:run.tutorialSession&&run.tutorialSession.endReason!=='SKIPPED'&&progress.battleNumber===1?[1]:['editor','herald'].includes(run.config.starterDeckId)?[3,4,5,6]:[4,5,6,7],turnLimit:[6],sentenceLimit:[['0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)?24:16]};
    if(isBeta(run)){
      const drawn=rules.turnDraw-3,extra=rules.taaffeiteExtraTurns??0,gold=rules.taaffeiteVictoryGold??0;
      if(![0,1,2,3].includes(drawn)||![0,1,2].includes(extra)||![0,1].includes(gold)||
         !extra&&gold||extra===2&&!gold)fail('룬 자원 수치가 잘못되었습니다.');
      allowed.turnDraw=[3+drawn];allowed.turnLimit=[6+extra];
      // Between battles a reward can upgrade or replace a previously equipped rune.
      if(!c.settled){
        const expected=deriveCombatRules(baseCombat(run.version),run.config.character,run.config.difficulty,
          runes.orderedInstanceIds.map(id=>runes.instances[id]),{version:run.version,policy:run,slotLimit:runes.slotLimit});
        for(const key of ['turnLimit','turnDraw','taaffeiteVictoryGold','taaffeiteExtraTurns',...(run.config.starterDeckPolicy?['initialHand','handLimit','discardActions','startingDeckSize']:[])])
          if(rules[key]!==expected[key])fail('장착 룬과 전투 규칙이 다릅니다.');
      }
      if(c.victorySummary){
        const id=run.runId+':'+progress.battleNumber+':VICTORY';
        const expected=victoryGold(run.version,c.enemyState.kind,rules,c.turnsRemaining,id);
        if(!run.settlementIds.includes(id)||Object.entries(expected).some(([k,v])=>c.victorySummary[k]!==v))
          fail('승리 골드 정산 기록이 다릅니다.');
      }
    }
    for(const [key,values] of Object.entries(allowed))if(!values.includes(rules[key]))fail(`지원하지 않는 전투 규칙: ${key}`);
    if(rules.initialHand>rules.handLimit)fail('초기 손패 한도가 잘못되었습니다.');
    requireInteger(c.turnsRemaining,'turnsRemaining',0,rules.turnLimit);
    requireInteger(c.exchangesRemaining,'exchangesRemaining',0,rules.discardActions);
    requireInteger(c.turnIndex,'turnIndex',1,rules.turnLimit);
    requireInteger(c.actionSequence,'actionSequence');
    if(typeof c.battleDirty!=='boolean')fail('전투 저장 지점이 잘못되었습니다.');
    if(!c.battleDirty&&(c.turnIndex!==1||c.turnsRemaining!==rules.turnLimit||c.actionSequence!==0))fail('초기 전투 지점이 잘못되었습니다.');
    requireInteger(c.enemyState?.hp,'hp');requireInteger(c.enemyState?.maxHp,'maxHp',1);
    const encounter=getEncounter(progress.stageId,progress.roundIndex,run.version,run.playFeedbackPolicy,run.config);
    if(c.enemyState.maxHp!==encounter.hpMax||c.enemyState.hp>c.enemyState.maxHp)fail('잘못된 적 HP입니다.');
    if(currentCampaign){
      if(c.enemyState.id!==encounter.id||c.enemyState.stageId!==progress.stageId||c.enemyState.kind!==encounter.kind)fail('잘못된 적 정의입니다.');
      if(progress.stageId==='stage.final')validateFinaleRun(run);
      else if(['FATE_CLAUSE_THREADS','FATE_FORESIGHT_THREADS'].includes(encounter.bossMechanic?.id))validateClauseThreadsRun(run);
      else if(encounter.bossMechanic?.id==='FATE_FORESIGHT')validateForesightRun(run);
      else if(encounter.bossMechanic?.id==='LIBRARY_REGENERATION')validateLibraryTurnEnds(run);
      else if(encounter.bossMechanic?.id==='DUAL_RELATIVE_SEAL'){validateDualRelativeSeal(c.enemyState);validateRelativeSealReceipt(run);}
      else if(encounter.bossMechanic?.id==='EMBER_SCALE_SHIELD'){validateEmberScale(c.enemyState);validateEmberReleaseReceipt(run);}
      else if(encounter.bossMechanic?.id==='TIME_GOLEM'){if(c.enemyState.bossMechanic?.policyVersion!==encounter.bossMechanic.policyVersion)fail('골렘 정책 버전 오류');validateTimeGolem(c.enemyState);}
      else if(encounter.bossMechanic?.id==='CLAUSE_LINK_SHIELD')validateSkyShield(c.enemyState);
      else if(encounter.bossMechanic?.id==='FROST_CRYSTAL_LOCK')validateFrostCrystalLock(c.enemyState);
      else if(encounter.bossMechanic?.id==='TURN_HAND_SEAL')validateTurnHandSeal(run);
      else if(encounter.bossMechanic){const veil=c.enemyState.bossMechanic;if(!veil||veil.id!=='SVOO_VEIL'||typeof veil.active!=='boolean'||veil.multiplier?.num!==1||veil.multiplier?.den!==encounter.bossMechanic.multiplier.den)fail('보스 장막 정의가 잘못되었습니다.');}
      else if(c.enemyState.bossMechanic)fail('이 적은 보스 장막을 사용하지 않습니다.');
    }
    assertCardTypes(run);validateOperationHistory(run);validateTurnHandSeal(run);if(c.exhaustedIds!==undefined)ids(c.exhaustedIds,'사용 완료');
    ids(c.drawIds,'드로우');ids(c.handIds,'손패');ids(c.discardIds,'버린 카드');
    if(!Array.isArray(c.sentenceSlots))fail('문장 카드 정보가 잘못되었습니다.');
    const pileIds=[...c.drawIds,...c.handIds,...c.sentenceSlots.map(x=>x.cardInstanceId),...c.discardIds,...(c.exhaustedIds??[])];
    assertCardConservation(run.activeCardIds,c,run.cardInstances);
    if(c.handIds.length>rules.handLimit||c.sentenceSlots.length>rules.sentenceLimit)fail('카드 한도를 초과했습니다.');
    for(const slot of c.sentenceSlots){
      if(slot.selection){
        const formId=typeof slot.selection==='string'?slot.selection:slot.selection.formId;
        const form=registry.formById[formId],card=registry.cardById[run.cardInstances[slot.cardInstanceId].cardDefId];
        if(!form||!(form.lexemeId===card.lexemeId||['0.12.0','0.12.1','0.14.0'].includes(run.version)&&card.secondaryLexemeIds?.includes(form.lexemeId))||form.runtimeReady===false)fail('지원하지 않는 형태입니다.');
      }
    }
  } else if(!['STAGE_INTRO','SHOP'].includes(run.status))fail('전투 정보가 없습니다.');
  if(run.status==='SHOP'&&(!['stage.02',...(sky?['stage.04']:[]),...(snow?['stage.06']:[]),...(waterways?['stage.08']:[]),...(corridor?['stage.10']:[]),...(finale?['stage.final']:[])].includes(progress.stageId)||progress.roundIndex!==0||c!==null))fail('상점 진입 상태가 잘못되었습니다.');
  if(currentCampaign){
    record(run.entryGrants,'입장 지급');
    if(Object.keys(run.entryGrants).some(id=>!['stage.02',...(time?['stage.03']:[]),...(sky?['stage.04']:[]),...(desert?['stage.05']:[]),...(snow?['stage.06']:[]),...(waterways?['stage.08']:[]),...(corridor?['stage.10']:[]),...(finale?['stage.final']:[])].includes(id)))fail('지원하지 않는 입장 지급입니다.');
    const snowGrant=run.entryGrants['stage.06'];if(snowGrant&&(!snow||snowGrant.entryGrantId!==run.runId+':stage.06.entryGrant'||snowGrant.applied!==true||snowGrant.cardInstanceIds?.length!==0||snowGrant.cardDefIds?.length!==0))fail('설원 입장 정보 오류');if(snow&&progress.stageId==='stage.06'&&run.status!=='STAGE_INTRO'&&!shopBeforeGrant(run)&&!snowGrant)fail('설원 입장 정보 없음');
    const desertGrant=run.entryGrants['stage.05'];
    if(desertGrant){
      if(!desert||desertGrant.entryGrantId!==run.runId+':stage.05.entryGrant'||desertGrant.applied!==true)fail('사막 입장 지급 기록이 잘못되었습니다.');ids(desertGrant.cardInstanceIds,'사막 지급 사본');ids(desertGrant.cardDefIds,'사막 지급 종류');
      const order=['card.to','card.want','card.enjoy'],reasons=['MISSING_TO','MISSING_WANT_OR_NEED','MISSING_BASIC_GERUND_OBJECT_VERB'];
      if(desertGrant.cardDefIds.length>3||desertGrant.cardInstanceIds.length!==desertGrant.cardDefIds.length||desertGrant.cardDefIds.some((id,i)=>!order.includes(id)||i>0&&order.indexOf(id)<=order.indexOf(desertGrant.cardDefIds[i-1]))||!Array.isArray(desertGrant.trace)||desertGrant.trace.length!==desertGrant.cardDefIds.length)fail('사막 지급 종류가 잘못되었습니다.');
      for(const [i,id]of desertGrant.cardInstanceIds.entries())if(id!=='entry.'+run.runId+'.stage.05.card.'+i||run.cardInstances[id]&&run.cardInstances[id].cardDefId!==desertGrant.cardDefIds[i]||desertGrant.trace[i].cardInstanceId!==id||desertGrant.trace[i].cardDefId!==desertGrant.cardDefIds[i]||desertGrant.trace[i].kind!==reasons[order.indexOf(desertGrant.cardDefIds[i])])fail('사막 지급 사본이 잘못되었습니다.');
    }
    if(desert&&progress.stageId==='stage.05'&&run.status!=='STAGE_INTRO'&&!desertGrant)fail('사막 지급 기록이 없습니다.');
    const skyGrant=run.entryGrants['stage.04'];
    if(skyGrant){
      if(!sky||skyGrant.entryGrantId!==run.runId+':stage.04.entryGrant'||skyGrant.applied!==true)fail('하늘섬 입장 지급 기록이 잘못되었습니다.');ids(skyGrant.cardInstanceIds,'하늘섬 지급 사본');ids(skyGrant.cardDefIds,'하늘섬 지급 종류');
      const selected=skyGrant.selectedConnectorCardDefId;const expectedOrder=hasPolishCampaign(run)?[...(selected?[selected]:[]),'card.think','card.that']:['card.and','card.because','card.think','card.that'];if(hasPolishCampaign(run)&&(skyGrant.entryVersion!=='0.6.1'||selected!==null&&!STAGE4_CONNECTOR_CHOICES.includes(selected)||selected&&skyGrant.cardDefIds[0]!==selected))fail('연결어 지급 정책 오류');if(skyGrant.cardDefIds.length>(hasPolishCampaign(run)?3:4)||skyGrant.cardInstanceIds.length!==skyGrant.cardDefIds.length||skyGrant.cardDefIds.some((id,i)=>!expectedOrder.includes(id)||i>0&&expectedOrder.indexOf(id)<=expectedOrder.indexOf(skyGrant.cardDefIds[i-1])))fail('하늘섬 지급 종류가 잘못되었습니다.');
      for(const [i,id]of skyGrant.cardInstanceIds.entries())if(id!==`entry.${run.runId}.stage.04.card.${i}`||run.cardInstances[id]&&run.cardInstances[id].cardDefId!==skyGrant.cardDefIds[i])fail('하늘섬 지급 사본이 잘못되었습니다.');
    }
    if(sky&&progress.stageId==='stage.04'&&run.status!=='STAGE_INTRO'&&!shopBeforeGrant(run)&&!skyGrant)fail('하늘섬 지급 기록이 없습니다.');
    if(hasPolishCampaign(run)){
      const choice=run.entryChoice;
      if(choice){
        if(choice.entryVersion!=='0.6.1'||choice.entryId!==run.runId+':stage.04.entryGrant'||choice.choiceId!==run.runId+':stage.04.connectorChoice'||choice.stageId!=='stage.04'||JSON.stringify(choice.cardDefIds)!==JSON.stringify(STAGE4_CONNECTOR_CHOICES))fail('연결어 선택 정보 오류');
        if(choice.pending===true){if(run.status!=='STAGE_INTRO'||progress.stageId!=='stage.04'||run.combat!==null||skyGrant||run.shop?.closed===false||JSON.stringify(choice)!==JSON.stringify(getStage4EntryChoice(run)))fail('연결어 대기 상태 오류');}
        else if(choice.pending!==false||!skyGrant||choice.selectedCardDefId!==skyGrant.selectedConnectorCardDefId||!STAGE4_CONNECTOR_CHOICES.includes(choice.selectedCardDefId))fail('연결어 확정 기록 오류');
      }
      if(!choice&&isPreparedShopIntro(run)&&shopBeforeGrant(run)&&getStage4EntryChoice(run))fail('연결어 선택 대기 기록 없음');
      if(skyGrant?.selectedConnectorCardDefId&&!choice)fail('연결어 선택 기록 없음');
    }else if(run.entryChoice!==undefined)fail('이전 원정의 새 연결어 선택 정보');

    const timeGrant=run.entryGrants['stage.03'];
    if(timeGrant){
      if(timeGrant.entryGrantId!==`${run.runId}:stage.03.entryGrant`||timeGrant.applied!==true)fail('시간 입장 지급 기록이 잘못되었습니다.');
      ids(timeGrant.cardInstanceIds,'시간 입장 카드');ids(timeGrant.cardDefIds,'시간 지급 종류');
      if(timeGrant.cardInstanceIds.length>3||timeGrant.cardInstanceIds.length!==timeGrant.cardDefIds.length||timeGrant.cardDefIds.some(id=>!['card.be','card.have','card.will'].includes(id)))fail('시간 입장 지급 종류가 잘못되었습니다.');
      for(const[id,i]of timeGrant.cardInstanceIds.map((id,i)=>[id,i]))if(id!==`entry.${run.runId}.stage.03.card.${i}`||(run.cardInstances[id]&&run.cardInstances[id].cardDefId!==timeGrant.cardDefIds[i]))fail('시간 입장 카드 ID가 잘못되었습니다.');
    }
    if(time&&progress.stageId==='stage.03'&&run.status!=='STAGE_INTRO'&&!timeGrant)fail('시간 입장 지급 기록이 없습니다.');
    const grant=run.entryGrants['stage.02'];
    if(grant){
      if(grant.entryGrantId!==`${run.runId}:stage.02.entryGrant`||grant.applied!==true)fail('입장 지급 기록이 잘못되었습니다.');
      ids(grant.cardInstanceIds,'입장 카드');if(grant.cardInstanceIds.length>2)fail('입장 카드 한도를 초과했습니다.');
      if(grant.cardInstanceIds.some((id,i)=>id!==`entry.${run.runId}.stage.02.card.${i}`))fail('입장 카드 ID가 잘못되었습니다.');
      if(!registry.cardById[grant.representativeVerbCardDefId]||!registry.cardById[grant.connectorCardDefId])fail('입장 경로가 잘못되었습니다.');
      const verb=registry.lexemeById[registry.cardById[grant.representativeVerbCardDefId].lexemeId];
      const binding=verb.senseIds.flatMap(id=>registry.senseById[id].frameBindings).find(b=>b.runtimeReady&&b.frameId==='frame.svoo');
      if(!binding||grant.connectorCardDefId!==`card.${binding.dativePreposition}`)fail('지원하지 않는 입장 경로입니다.');
    }
    if(time&&progress.stageId==='stage.03'&&(!run.milestoneIds.includes('STAGE1_CLEAR')||!run.milestoneIds.includes('STAGE2_CLEAR')))fail('시간의 협곡 이전 지역 완료 기록이 없습니다.');
    if(progress.stageId==='stage.02'&&run.status!=='STAGE_INTRO'&&!shopBeforeGrant(run)&&!grant)fail('입장 지급 기록이 없습니다.');
    if(sky){validateSkyShops(run);}else if(run.shop){
      const shop=record(run.shop,'상점');
      if(shop.shopId!==`shop.${run.runId}.stage.02`||shop.stageId!=='stage.02'||shop.shopVersion!=='0.2.0'||typeof shop.closed!=='boolean'||!grant)fail('상점 정보가 잘못되었습니다.');
      if((run.status==='SHOP')===shop.closed)fail('상점 종료 상태가 잘못되었습니다.');
      if(!Array.isArray(shop.inventory)||shop.inventory.length!==3)fail('상점 상품 수가 잘못되었습니다.');
      ids(shop.inventory.map(item=>item.itemId),'상점 상품');
      if(shop.inventory.filter(item=>item.kind==='CARD').length!==2||shop.inventory.filter(item=>item.kind==='RUNE').length!==1)fail('상점 상품 종류가 잘못되었습니다.');
      for(const [index,item] of shop.inventory.entries()){
        const def=item.kind==='CARD'?cardDefinition(item.cardDefId,run):runeForVersion(item.runeId,run);
        const prices=item.kind==='CARD'?{COMMON:6,UNCOMMON:10,RARE:14}:{COMMON:18,UNCOMMON:24,RARE:32};
        if(!def?.runtimeReady||def.rarity!==item.rarity||item.price!==prices[item.rarity]||typeof item.purchased!=='boolean')fail('상점 상품이나 가격이 잘못되었습니다.');
        if(item.itemId!==`${shop.shopId}.${index===0?'rune.0':`card.${index-1}`}`||(index===0)!==(item.kind==='RUNE'))fail('상점 상품 ID가 잘못되었습니다.');
        if(!(item.kind==='CARD'?run.contentManifest.cardDefIds:run.contentManifest.runeIds).includes(def.id))fail('원정 콘텐츠 범위 밖의 상품입니다.');
        if(!['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&item.runeId==='rune.svoo'&&![...(run.eligibility?.runStartUnlockBaseline??[]),...(run.eligibility?.runOwnUnlocks??[])].includes('rune.svoo'))fail('해금되지 않은 상점 룬입니다.');
        if(item.kind==='RUNE'){requireInteger(item.ownedLevel,'shopOwnedLevel',0,2);if(item.offeredLevel!==item.ownedLevel+1)fail('상점 룬 레벨이 잘못되었습니다.');}
      }
      for(const kind of ['POLISH','REMOVE']){const service=shop.services?.[kind];if(!service||typeof service.used!=='boolean')fail('상점 서비스 정보가 잘못되었습니다.');requireInteger(service.price,'servicePrice',1);}
      if(shop.services.POLISH.price!==8||shop.services.REMOVE.price<6||shop.services.REMOVE.used&&run.economy.paidRemovalCount<1||shop.services.REMOVE.price!==6+2*(run.economy.paidRemovalCount-(shop.services.REMOVE.used?1:0)))fail('상점 서비스 가격이 잘못되었습니다.');
    }else if(run.status==='SHOP'||progress.stageId==='stage.02'&&run.status!=='STAGE_INTRO')fail('상점 방문 기록이 없습니다.');
  }
  if(run.reward){
    const offer=record(run.reward,'보상');
    const mixed=['MIXED','RUNE_INTRO'].includes(offer.type);
    const types=['MIXED','RUNE_INTRO','CARD_COMMON','CARD_UNCOMMON','CARD_RARE','CARD_ENHANCE','CARD_REMOVE','RUNE'];
    if(typeof offer.offerId!=='string'||!offer.offerId||!types.includes(offer.type)||typeof offer.resolved!=='boolean')fail('보상 정보가 잘못되었습니다.');
    if(offer.battleNumber!==progress.battleNumber)fail('보상 전투 번호가 다릅니다.');
    if(!Array.isArray(offer.choices))fail('보상 후보가 없습니다.');
    ids(offer.choices.map(x=>x?.choiceId),'보상 후보');
    const cardOffer=['CARD_COMMON','CARD_UNCOMMON','CARD_RARE'].includes(offer.type);
    if((cardOffer||offer.type==='RUNE')&&offer.choices.length>3)fail('보상 후보 한도를 초과했습니다.');
    if(!validRegionalOffer(run,offer))fail('지역 보스 보상 대상 또는 레벨이 일치하지 않습니다.');
    const exhausted=hasRegionalRewards(run)&&c?.enemyState?.kind==='REGIONAL_BOSS'&&offer.choices.length<3&&offer.trace?.some(t=>t.kind==='BOSS_POOL_EXHAUSTED');
    if(mixed&&(!['0.1.1',...(currentCampaign?['0.2.0']:[]),...(sky?['0.4.0']:[]),...(snow?['0.6.0']:[]),...(hasPolishCampaign(run)?['0.6.1']:[])].includes(offer.rewardVersion)||(offer.choices.length!==3&&!exhausted&&!(['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&offer.type==='RUNE_INTRO'&&offer.choices.length<3&&offer.trace?.some(t=>t.kind==='INTRO_POOL_EXHAUSTED')))))fail('혼합 보상은 고정된 후보 세 칸이어야 합니다.');
    if(sky&&offer.choices.filter(x=>x.kind==='CARD'&&cardDefinition(x.cardDefId,run)?.cardKind==='OPERATION').length>1)fail('운영 카드 후보가 너무 많습니다.');
    if(offer.type==='RUNE_INTRO'&&(offer.battleNumber!==2||offer.choices.some(x=>x.kind!=='RUNE')))fail('첫 룬 보상이 잘못되었습니다.');
    if(offer.skipGold!==((cardOffer||(mixed&&offer.choices.some(x=>x.kind==='CARD')))?3:2))fail('보상 건너뛰기 골드가 잘못되었습니다.');
    const seenContent=new Set();
    for(const choice of offer.choices){
      let content;
      if(mixed){
        if(choice.kind==='CARD'){const def=cardDefinition(choice.cardDefId,run);if(!def?.runtimeReady||def.rarity!==choice.rarity)fail('미지원 카드 보상입니다.');content=choice.cardDefId;}
        else if(choice.kind==='RUNE'){const def=runeForVersion(choice.runeId,run);if(!runeInScope(choice.runeId)||def.rarity!==choice.rarity)fail('미지원 룬 보상입니다.');requireInteger(choice.ownedLevel,'ownedLevel',0,2);if(choice.offeredLevel!==choice.ownedLevel+1)fail('룬 보상 레벨이 잘못되었습니다.');content=choice.runeId;}
        else if(choice.kind==='SERVICE'){if(!['POLISH','REMOVE'].includes(choice.serviceKind))fail('미지원 서비스입니다.');ids(choice.targetCardIds,'서비스 대상');if(!choice.targetCardIds.length)fail('서비스 대상이 없습니다.');if(!offer.resolved&&choice.targetCardIds.some(id=>!run.activeCardIds.includes(id)||(choice.serviceKind==='POLISH'&&!canPolish(run.cardInstances[id],run))))fail('서비스 대상이 잘못되었습니다.');content=choice.serviceKind;}
        else fail('미지원 보상 종류입니다.');
      }
      else if(cardOffer){const def=registry.cardById[choice.cardDefId];if(!def?.runtimeReady||def.rarity!==offer.type.slice(5))fail('미지원 카드 보상입니다.');content=choice.cardDefId;}
      else if(offer.type==='RUNE'){if(!runeInScope(choice.runeId))fail('미지원 룬 보상입니다.');content=choice.runeId;}
      else {const removedChosen=offer.type==='CARD_REMOVE'&&offer.resolved&&offer.selectedChoiceId===choice.choiceId&&offer.resolution?.kind==='REMOVE';if((!run.cardInstances[choice.cardInstanceId]&&!removedChosen)||(!offer.resolved&&!run.activeCardIds.includes(choice.cardInstanceId)))fail('없는 보상 대상 카드입니다.');content=choice.cardInstanceId;}
      if(seenContent.has(content))fail('보상 후보가 중복되었습니다.');seenContent.add(content);
      if(choice.disabled!==undefined&&typeof choice.disabled!=='boolean')fail('보상 후보 상태가 잘못되었습니다.');
    }
    if(offer.resolved&&offer.selectedChoiceId!=='SKIP'&&!offer.choices.some(x=>x.choiceId===offer.selectedChoiceId))fail('선택한 보상 후보가 없습니다.');
    if(run.status==='REWARD'&&offer.resolved)fail('이미 정산된 보상입니다.');
  } else if(run.status==='REWARD')fail('고정 보상이 없습니다.');
  return true;
}
const deviceKey=(playerId,runId)=>'hall:run:'+JSON.stringify([playerId,runId]);
// Keep the automatic checkpoint outside both manual-slot and completion key ranges.
const recentKey=playerId=>'recent:v1:'+JSON.stringify(playerId);
const range=prefix=>IDBKeyRange.bound(prefix,prefix+'\uffff');
function metadataOf(row){
  return {
    appVersion:typeof row?.appVersion==='string'&&/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(row.appVersion)?row.appVersion:null,
    endedAt:Number.isSafeInteger(row?.endedAt)&&row.endedAt>0&&row.endedAt<=8640000000000000?row.endedAt:null
  };
}

// Both the completion callback and recovery can be the first successful writer.
// Serialize in the caller's transaction, retaining the first receipt on a retry.
function writeClear(slots,record,stamp,done,abort){
  let pending=3;
  const values={};
  const ready=()=>{
    if(--pending)return;
    try{
      const existing=values.clear?.record,previous=values.best?.record;
      if(existing){validateClearRecord(existing);requireInteger(existing.storedSequence,'storedSequence',1);if(existing.playerId!==record.playerId||existing.rulesetId!==record.rulesetId)throw Error('이미 다른 프로필의 클리어로 등록되었습니다.');}
      if(previous){validateClearRecord(previous);requireInteger(previous.storedSequence,'storedSequence',1);if(previous.playerId!==record.playerId||previous.rulesetId!==record.rulesetId)throw Error('저장된 클리어 순위 정보가 잘못되었습니다.');}
      const last=values.sequence?.sequence??0;requireInteger(last,'clear sequence',0,Number.MAX_SAFE_INTEGER-1);
      const stored=existing??{...clone(record),storedSequence:last+1};
      const ownBest=!previous||stored.bestAttackSnapshot.finalPower>previous.bestAttackSnapshot.finalPower?stored:previous;
      // Version and clock belong to the envelope, never the validated wire record.
      const meta=metadataOf(values.clear??stamp);
      if(!existing){
        slots.add({key:clearStorageKey(stored.clearId),kind:'FINAL_CLEAR',record:stored,...meta});
        slots.put({key:FINALE_SEQUENCE_KEY,sequence:stored.storedSequence});
      }
      if(ownBest!==previous)slots.put({key:bestStorageKey(record.playerId,record.rulesetId),kind:'FINAL_CLEAR_BEST',record:ownBest,...meta});
      done({record:stored,ownBest,duplicate:Boolean(existing),mode:'LOCAL',persistence:'INDEXED_DB'},meta);
    }catch(error){abort(error);}
  };
  for(const [name,key]of [['clear',clearStorageKey(record.clearId)],['best',bestStorageKey(record.playerId,record.rulesetId)],['sequence',FINALE_SEQUENCE_KEY]]){
    const request=slots.get(key);request.onsuccess=()=>{values[name]=request.result;ready();};
  }
}

// Keep a single database. An older client opening version 1 must not
// overwrite a slot containing newer per-attack receipts. No save is rewritten
// on open. IndexedDB retains the previous value until readback and commit.
function verifiedSlotWrite(slots,record,abort){
 const write=slots.put(record);
 write.onsuccess=()=>{
  const check=slots.get(record.key);
  check.onsuccess=()=>{
   if(JSON.stringify(check.result)!==JSON.stringify(record))
    abort(Error('저장 확인에 실패해 이전 진행을 유지했습니다.'));
  };
 };
}
// Read and merge inside the same IndexedDB write transaction, including
// terminal saves. An earlier tab cannot clear a grant acknowledged elsewhere.
function putProfile(tx,id,reduce,done){
  const profiles=tx.objectStore('profiles'),read=profiles.get(id);
  read.onsuccess=()=>{
    try{
      const merged=mergeStarterDecks(read.result,reduce(read.result));
      if(merged.playerId!==id)throw Error('여행자 정보가 다릅니다.');
      profiles.put(merged);
      done?.(merged);
    }catch{tx.abort();}
  };
}

export class LocalStore {
  constructor({indexedDB=globalThis.indexedDB,registry}={}){this.factory=indexedDB;this.registry=registry;this.db=null;this.available=false;}
  async init(){
    if(!this.factory)throw Error('이 브라우저에서 로컬 저장을 사용할 수 없습니다.');
    this.db=await new Promise((resolve,reject)=>{const req=this.factory.open(STORE_NAME,2);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('profiles'))d.createObjectStore('profiles',{keyPath:'playerId'});if(!d.objectStoreNames.contains('slots'))d.createObjectStore('slots',{keyPath:'key'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('다른 탭의 저장 연결을 닫고 다시 시도하세요.'));});
    this.db.onversionchange=()=>{this.db.close();this.available=false;};
    this.available=true;return this;
  }
  _transaction(storeName,mode,operation){
    if(!this.db)return Promise.reject(Error('저장소를 사용할 수 없습니다. 메모리 플레이는 계속할 수 있습니다.'));
    return new Promise((resolve,reject)=>{let value;const tx=this.db.transaction(storeName,mode);try{const req=operation(tx.objectStore(storeName));req.onsuccess=()=>{value=req.result;};}catch(error){tx.abort();reject(error);}tx.oncomplete=()=>resolve(clone(value));tx.onerror=()=>reject(tx.error??Error('저장하지 못했습니다.'));tx.onabort=()=>reject(tx.error??Error('저장하지 못했습니다.'));});
  }
  async listProfiles(){
    const profiles=((await this._transaction('profiles','readonly',s=>s.getAll()))??[]).map(reviewProfileLearning);
    // Some old profile rows predate the counter. Only a validated best owned
    // by this local profile is evidence; never infer completion from a name.
    for(const p of profiles){
      if(p.difficulty2Unlocked!==undefined||p.storyClearCount>0)continue;
      for(const rulesetId of [DIFFICULTY_RULESETS[0],PLAY_FEEDBACK_RULESET,CLAUSE_RULESET_ID,FINALE_RULESET_ID]){
        try{
          if(await this.getOwnClearBest({playerKey:p.playerId,rulesetId})){
            p.difficulty2Unlocked=true;break;
          }
        }catch{/* Damaged leaderboard metadata must not block profile access. */}
      }
    }
    return profiles;
  }
  async createProfile(name){const p=newProfile(name);await this.saveProfile(p);return p;}
  async getProfile(playerId){
    const row=await this._transaction('profiles','readonly',s=>s.get(playerId));
    return row?.playerId===playerId?reviewProfileLearning(row):null;
  }
  async _changeProfile(playerId,reduce){
    if(!this.db||!playerId)throw Error('여행자 정보를 저장할 수 없습니다.');
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction('profiles','readwrite');
      let saved;
      putProfile(tx,playerId,reduce,p=>{saved=p;});
      tx.oncomplete=()=>resolve(clone(saved));
      tx.onabort=()=>reject(tx.error??Error('여행자 정보를 저장하지 못했습니다.'));
    });
  }
  async saveProfile(profile){
    assertSerializable(profile);
    const snapshot=clone(profile);
    return this._changeProfile(profile.playerId,()=>snapshot);
  }
  async ackStarterDecks(playerId,ids){
    return this._changeProfile(playerId,p=>acknowledgeStarterDecks(p,ids));
  }
  async recoverStarterDecks(playerId){
    const p=await this.getProfile(playerId);
    if(!p)return null;
    const normalized=mergeStarterDecks(null,p);
    if(normalized.unlockedStarterDeckIds.length===5)return normalized;
    const device=await this.deviceSnapshot(playerId).catch(()=>null);
    const awards=profileAwards(p,device);
    const sources=[async()=>(await this.recentProgress(playerId))?.run,
      ()=>this.getLatestCompletedRun(playerId),...[1,2,3].map(i=>()=>this.loadRun(playerId,i))];
    for(const read of sources){
      try{
        const run=await read();
        if(run)awards.push(...awardsFromSave(p,run));
      }catch{/* One unavailable or damaged save is not evidence. */}
    }
    if(!awards.some(a=>!normalized.unlockedStarterDeckIds.includes(a.id)))return normalized;
    return this._changeProfile(playerId,old=>grantStarterDecks(reviewProfileLearning(old),awards));
  }
  async getHallState(){const row=await this._transaction('slots','readonly',s=>s.get('hall:state:v1'));return row?.state??{schemaVersion:1,best:{},pending:{},statuses:{}};}
  async updateHallState(reducer,{profile,completedRun,deviceRun}={}){
    if(completedRun){
      if(!profile?.playerId||completedRun.status!=='CONTENT_COMPLETE'||completedRun.clearKind!=='FINAL_CLEAR'||completedRun.progress?.contentBoundary!=='FINAL50_CLEAR')throw Error('완료 상태를 확인할 수 없습니다.');
      if(completedRun.finale?.clearRecord&&completedRun.finale.clearRecord.playerId!==profile.playerId)throw Error('완료 원정 소유자가 다릅니다.');
      validateRunState(completedRun,this.registry);assertSerializable(profile);
    }
    if(!this.db)throw Error('영속 저장소를 사용할 수 없습니다.');
    // Existing IDB stores: one serialized transaction owns candidate, outbox and final archive.
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction(completedRun?['slots','profiles']:['slots'],'readwrite'),slots=tx.objectStore('slots');let result,failure;
      const req=slots.get('hall:state:v1');req.onsuccess=()=>{try{
        result=reducer(clone(req.result?.state??{schemaVersion:1,best:{},pending:{},statuses:{}}));assertSerializable(result);
        if(result.schemaVersion!==1)throw Error('명예의 전당 로컬 형식이 다릅니다.');
        if(deviceRun&&!result.excludedRunIds?.includes(deviceRun.candidate.runId)){
          const key=deviceKey(deviceRun.playerId,deviceRun.candidate.runId);
          const append=meta=>{
            const existing=slots.get(key);
            existing.onsuccess=()=>{if(!existing.result)slots.add({key,kind:'DEVICE_RUN',...deviceRun,...meta});};
          };
          const clear=completedRun?.finale?.clearRecord;
          if(clear){
            writeClear(slots,clear,deviceRun,(_saved,meta)=>append(meta),error=>{failure=error;tx.abort();});
          }else append(metadataOf(deviceRun));
        }
        slots.put({key:'hall:state:v1',kind:'HALL_STATE',state:result});
        if(completedRun){slots.put({key:`hall:completed:${profile.playerId}`,kind:'HALL_COMPLETED_RUN',playerId:profile.playerId,run:clone(completedRun)});slots.put({key:'hall:completed-return',playerId:profile.playerId});putProfile(tx,profile.playerId,()=>profile);}
      }catch(error){failure=error;tx.abort();}};
      tx.oncomplete=()=>resolve(clone(result));tx.onerror=()=>reject(failure??tx.error??Error('명예의 전당 기록을 저장하지 못했습니다.'));tx.onabort=()=>reject(failure??tx.error??Error('명예의 전당 기록을 저장하지 못했습니다.'));
    });
  }
  async saveCompletedRun(profile,run){await this.updateHallState(s=>s,{profile,completedRun:run});return clone(run);}
  _validateCompletedRow(row,playerId){if(row.playerId!==playerId||row.run.finale?.clearRecord&&row.run.finale.clearRecord.playerId!==playerId)throw Error('완료 원정 프로필이 다릅니다.');validateRunState(row.run,this.registry);if(row.run.progress?.contentBoundary!=='FINAL50_CLEAR'||row.run.status!=='CONTENT_COMPLETE'||row.run.clearKind!=='FINAL_CLEAR')throw Error('완료 원정이 아닙니다.');return clone(row.run);}
  async getLatestCompletedRun(playerId){const row=await this._transaction('slots','readonly',s=>s.get(`hall:completed:${playerId}`));return row?this._validateCompletedRow(row,playerId):null;}
  async getCompletedReturn(){
    if(!this.db)throw Error('영속 저장소를 사용할 수 없습니다.');
    return new Promise((resolve,reject)=>{let result=null,failure;const tx=this.db.transaction('slots','readonly'),slots=tx.objectStore('slots'),request=slots.get('hall:completed-return');
      request.onsuccess=()=>{const playerId=request.result?.playerId;if(!playerId)return;const saved=slots.get(`hall:completed:${playerId}`);saved.onsuccess=()=>{try{if(saved.result)result={playerId,run:this._validateCompletedRow(saved.result,playerId)};}catch(error){failure=error;tx.abort();}};};
      tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(failure??tx.error);tx.onabort=()=>reject(failure??tx.error);
    });
  }
  async clearCompletedReturn(){await this._transaction('slots','readwrite',s=>s.delete('hall:completed-return'));}
  async saveFinaleClear(profile,record,{restored=false}={}){
    validateClearRecord(record);assertSerializable(profile);if(profile?.playerId!==record.playerId)throw Error('클리어 기록의 프로필이 다릅니다.');
    if(!this.db)throw Error('저장소를 사용할 수 없습니다. 이번 세션의 클리어 기록은 유지됩니다.');
    // The existing stores and database version remain unchanged. Read/write
    // serialization assigns a device-wide sequence and commits the ledger,
    // per-player best and profile together, including across browser tabs.
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction(['profiles','slots'],'readwrite'),slots=tx.objectStore('slots');let result,failure;
      const stamp=restored?null:{appVersion:APP_VERSION,endedAt:Date.now()};
      putProfile(tx,profile.playerId,()=>profile);
      writeClear(slots,record,stamp,saved=>{
        result=saved;
      },error=>{failure=error;tx.abort();});
      tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(failure??tx.error??Error('클리어 기록을 저장하지 못했습니다.'));tx.onabort=()=>reject(failure??tx.error??Error('클리어 기록을 저장하지 못했습니다.'));
    });
  }
  // A single snapshot for the history and leaderboard. Never scan save slots,
  // archived games, or other players' defeat histories.
  async deviceSnapshot(playerId){
    if(!this.db)throw Error('기기 저장소가 열려 있지 않습니다.');
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction('slots','readonly'),slots=tx.objectStore('slots');
      const state=slots.get('hall:state:v1'),clears=new Map();
      const personal=playerId?slots.getAll(range('hall:run:'+JSON.stringify([playerId]).slice(0,-1)+',')):null;
      for(const prefix of ['finale:clear:','finale:best:']){
        const cursor=slots.openCursor(range(prefix));
        cursor.onsuccess=()=>{
          const item=cursor.result;
          if(!item)return;
          const row=item.value,record=row?.record;
          try{
            validateClearRecord(record);
            requireInteger(record.storedSequence,'storedSequence',1);
            const primary=prefix==='finale:clear:';
            const expected=primary?clearStorageKey(record.clearId):bestStorageKey(record.playerId,record.rulesetId);
            const id=deviceKey(record.playerId,record.runId);
            if(expected===item.key&&(primary||!clears.has(id))){
              const entry={record,...metadataOf(row)};
              clears.set(id,entry);
              if(!entry.appVersion){
                const legacy=slots.get(id);
                legacy.onsuccess=()=>{
                  const previous=legacy.result;
                  if(previous?.playerId===record.playerId&&previous.candidate?.runId===record.runId)
                    Object.assign(entry,metadataOf(previous));
                };
              }
            }
          }catch{/* One malformed legacy row must not discard other players' results. */}
          item.continue();
        };
      }
      tx.oncomplete=()=>{
        const hall=state.result?.state??{best:{}},excluded=new Set(hall.excludedRunIds);
        resolve({state:hall,rows:personal?.result??[],clears:[...clears.values()].filter(r=>!excluded.has(r.record.runId))});
      };
      tx.onabort=()=>reject(tx.error??Error('기기 기록을 불러오지 못했습니다.'));
    });
  }
  async listDeviceClearRows(){return (await this.deviceSnapshot()).clears;}
  async listClearTop(options={}){const rows=(await this._transaction('slots','readonly',s=>s.getAll(range('finale:best:'))))??[];return topClearRecords(rows.filter(row=>row.kind==='FINAL_CLEAR_BEST').map(row=>row.record),options);}
  async getOwnClearBest({playerKey,rulesetId=FINALE_RULESET_ID}){const row=await this._transaction('slots','readonly',s=>s.get(bestStorageKey(playerKey,rulesetId)));if(!row)return null;validateClearRecord(row.record);if(row.record.playerId!==playerKey||row.record.rulesetId!==rulesetId)throw Error('클리어 순위의 프로필이 다릅니다.');return clone(row.record);}
  async listFinaleClears(playerId){const rows=(await this._transaction('slots','readonly',s=>s.getAll(range('finale:clear:'))))??[];return rows.filter(row=>row.kind==='FINAL_CLEAR'&&row.record.playerId===playerId).map(row=>{validateClearRecord(row.record);return clone(row.record);});}
  async recentProgress(playerId){
    const row=await this._transaction('slots','readonly',s=>s.get(recentKey(playerId)));
    if(!row)return null;
    if(!playerId||row.playerId!==playerId||row.version!==SAVE_VERSION||!row.generation||!row.runId||
       !Number.isSafeInteger(row.revision)||!Number.isFinite(row.savedAt))throw Error('최근 진행의 저장 정보나 버전을 확인할 수 없습니다.');
    if(row.closed&&!row.run)return row;
    if(row.closed||row.run?.runId!==row.runId||row.run.revision!==row.revision||
       row.run.status==='CONTENT_COMPLETE'||!canSaveRun(row.run))throw Error('최근 진행이 안전한 저장 지점이 아닙니다.');
    validateRunState(row.run,this.registry);
    return row;
  }

  // A stamp belongs to one open controller, never re-read it on a failed write.
  // Closing keeps a small tombstone so an older tab cannot recreate a missing row.
  async writeProgress(playerId,expected,run,{closed=false,claim=false,localOnly=false}={}){
    if(!playerId||!run?.runId||!Number.isSafeInteger(run.revision)||
       (expected&&expected.playerId!==playerId))throw Error('최근 진행의 여행자와 원정을 확인하세요.');
    if(!closed){
      if(!canSaveRun(run)||run.status==='CONTENT_COMPLETE')throw Error('저장 가능한 진행 상태가 아닙니다.');
      validateRunState(run,this.registry);
    }
    const key=recentKey(playerId);
    const record={key,playerId,runId:run.runId,revision:run.revision,generation:uniqueId('recent'),
      version:SAVE_VERSION,savedAt:Date.now(),closed,localOnly,run:closed?null:clone(run)};
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction('slots','readwrite'),slots=tx.objectStore('slots'),read=slots.get(key);
      const ended=slots.get(deviceKey(playerId,run.runId));
      let failure;
      ended.onsuccess=()=>{
        try{
          const old=read.result??null;
          if(old?.playerId!==expected?.playerId||old?.runId!==expected?.runId||
             old?.generation!==expected?.generation||old?.revision!==expected?.revision||
             old?.closed!==expected?.closed)throw Error('다른 창에서 진행이 바뀌었습니다. 저장 목록을 다시 확인하세요.');
          if(!closed&&(ended.result||old?.runId===run.runId&&old.closed))throw Error('이미 종료된 원정입니다.');
          if(old?.runId===run.runId&&old.revision>run.revision)throw Error('더 최근 진행을 유지했습니다.');
          if(claim){
            if(!old?.run||JSON.stringify(old.run)!==JSON.stringify(run))throw Error('최근 진행이 바뀌었습니다.');
            record.savedAt=old.savedAt;
            record.localOnly=old.localOnly;
          }
          verifiedSlotWrite(slots,record,e=>{failure=e;tx.abort();});
        }catch(error){failure=error;tx.abort();}
      };
      tx.oncomplete=()=>resolve(record);
      tx.onabort=()=>reject(failure??tx.error??Error('최근 진행을 저장하지 못했습니다.'));
    });
  }
  async listSlots(playerId){const rows=(await this._transaction('slots','readonly',s=>s.getAll(range(playerId+':'))))??[];return [1,2,3].map(slot=>rows.find(r=>r.key===`${playerId}:${slot}`)??{slot,empty:true});}
  async saveRun(playerId,slot,run,expected=undefined){
    requireInteger(slot,'slot',1,3);if(!canSaveRun(run))throw Error('전투 시작 전이나 보상·전투 사이에서 저장할 수 있습니다.');validateRunState(run,this.registry);
    const record={key:`${playerId}:${slot}`,slot,playerId,savedAt:Date.now(),version:SAVE_VERSION,run:clone(run)};
    if(expected===undefined)await this._transaction('slots','readwrite',slots=>{
      const write=slots.put(record);
      if(slots.transaction){
        const check=slots.get(record.key);
        check.onsuccess=()=>{if(JSON.stringify(check.result)!==JSON.stringify(record))slots.transaction.abort();};
      }
      return write;
    });
    else await new Promise((resolve,reject)=>{
      // Compare the slot the player saw and replace it in the same transaction.
      const tx=this.db.transaction('slots','readwrite'),slots=tx.objectStore('slots'),read=slots.get(record.key);
      let failure;
      read.onsuccess=()=>{
        try{
          if(expected!==undefined&&JSON.stringify(read.result??null)!==JSON.stringify(expected))throw Error('슬롯이 변경됐어요. 슬롯을 다시 읽어 주세요.');
          verifiedSlotWrite(slots,record,e=>{failure=e;tx.abort();});
        }catch(error){failure=error;tx.abort();}
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(failure??tx.error??Error('저장하지 못했습니다.'));
    });
    return record;
  }
  async loadRun(playerId,slot){requireInteger(slot,'slot',1,3);const row=await this._transaction('slots','readonly',s=>s.get(`${playerId}:${slot}`));if(!row)throw Error('비어 있는 슬롯입니다.');if(row.playerId!==playerId||row.slot!==slot||!supportedVersion(row.version))throw Error('지원하지 않는 저장 버전입니다.');validateRunState(row.run,this.registry);if(!canSaveRun(row.run))throw Error('안전 지점 저장이 아닙니다.');return clone(row.run);}
}
