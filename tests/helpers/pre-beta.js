import {installTutorial,isMusicLesson} from '../../src/game/guidedTutorial.js';
import {getEncounter} from '../../src/data/stages.js';
import {campaignCards} from '../../src/data/cardCatalog.js';
import {runesForVersion} from '../../src/data/runes.js';

// Recreate the archived pre-balance run BEFORE the first action, without
// changing the grading version or migrating any completed attack.
export function as098(state){
 delete state.balancePolicy;
 delete state.contentManifest.balancePolicy;
 const ids=runesForVersion(state).filter(r=>r.runtimeReady).map(r=>r.id);
 state.contentManifest.runeIds=ids;
 state.eligibility.runStartUnlockBaseline=state.eligibility.runStartUnlockBaseline.filter(id=>!id.startsWith('rune.')||ids.includes(id));
 return state;
}

export function removeStarterPolicy(state){
 as098(state);
 for(const source of [state.config,state.contentManifest,state.generationTrace]){
  if(!source)continue;
  delete source.starterDeckId;
  delete source.starterDeckPolicy;
  delete source.starterCursor;
 }
 if(state.tutorialSession?.parked)delete state.tutorialSession.parked.runes;
}

// Keep pre-095 fixtures on the actual legacy encounters and board.
export function useLegacyBossRules(state){
 // Some tests construct a legacy opener from a freshly dealt first turn.
 // Materialize that encounter before their first action, never alter a receipt.
 const pristine=state.config.starterDeckPolicy&&state.progress?.battleNumber===1&&
  state.combat?.turnIndex===1&&state.combat.enemyState.hp===state.combat.enemyState.maxHp;
 removeStarterPolicy(state);
 delete state.config.bossPolicy;
 delete state.contentManifest.bossPolicy;
 delete state.contentManifest.difficulty;
 if(pristine){
  const {stageId,roundIndex}=state.progress;
  const {hpMax}=getEncounter(stageId,roundIndex,state.version,state.playFeedbackPolicy,state.config);
  Object.assign(state.combat.enemyState,{hp:hpMax,maxHp:hpMax});
 }
 if(state.combat?.rulesSnapshot)delete state.combat.rulesSnapshot.bossRules;
 return state;
}

export function freeze094(state){
 useLegacyBossRules(state);
 state.gradingPolicy=state.contentManifest.gradingPolicy='grading.094.v1';
 return state;
}

// Construct fixtures whose policies predate the student beta, never edit a loaded save.
export function freezePreBeta(state){
 useLegacyBossRules(state);
 delete state.gradingPolicy;delete state.contentManifest.gradingPolicy;
 // These fixtures construct historical starts. Their fixed deck and cues also predate 0.9.1.
 if(isMusicLesson(state)){
  const {parked,policy}=state.tutorialSession;
  installTutorial(state,{parked,policy,attempt:0});
 }
 delete state.betaPolicy;delete state.contentManifest.betaPolicy;
 const ids=runesForVersion(state).filter(r=>r.runtimeReady).map(r=>r.id);
 state.contentManifest.runeIds=ids;
 state.contentManifest.cardDefIds=campaignCards(state).filter(c=>c.runtimeReady).map(c=>c.id);
 state.eligibility.runStartUnlockBaseline=state.eligibility.runStartUnlockBaseline.filter(id=>!['rune.taaffeite','rune.malachite'].includes(id));
 return state;
}
