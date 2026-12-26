import {installTutorial,isMusicLesson} from '../../src/game/guidedTutorial.js';
import {campaignCards} from '../../src/data/cardCatalog.js';
import {runesForVersion} from '../../src/data/runes.js';

// Keep pre-095 fixtures on the actual legacy encounters and board.
export function useLegacyBossRules(state){
 delete state.config.bossPolicy;
 delete state.contentManifest.bossPolicy;
 delete state.contentManifest.difficulty;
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
