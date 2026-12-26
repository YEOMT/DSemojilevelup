import {STARTER_DECK_POLICY,starterDeckById} from '../data/starterDecks.js';
import {BOSS_POLICY,isBattlePolicy} from '../data/bossPolicy.js';
import {GRADING_POLICY,hasGrammar095} from '../data/betaPolicy.js';

// Profile evidence comes from settled final victories, never the selected option,
// a progress number, a display name or a remote leaderboard.
export function canSelectDifficulty(profile, difficulty) {
  if (difficulty === 1) return true;
  if (difficulty !== 2 || !profile?.playerId) return false;
  if (profile.difficulty2Unlocked !== undefined) return profile.difficulty2Unlocked === true;
  return (Number.isSafeInteger(profile.storyClearCount) && profile.storyClearCount > 0) ||
    (Array.isArray(profile.finalClearIds) && profile.finalClearIds.some(id => typeof id === 'string' && id.endsWith(':FINAL50_CLEAR')));
}

// Resuming a run is independent of the currently selected profile's unlocks.
export function validateDifficulty(run) {
  const {config, contentManifest: manifest} = run;
  if (config.bossPolicy === BOSS_POLICY) {
    if (config.starterDeckPolicy !== STARTER_DECK_POLICY || config.starterDeckPolicy !== manifest?.starterDeckPolicy ||
        run.generationTrace?.starterDeckId !== config.starterDeckId ||
        run.generationTrace?.starterDeckPolicy !== config.starterDeckPolicy ||
        !starterDeckById(config.starterDeckId) || config.starterDeckId !== manifest?.starterDeckId)
      throw Error('시작 덱과 생성 규칙이 일치하지 않습니다.');
  } else if ([config,manifest].some(v => v?.starterDeckId !== undefined || v?.starterDeckPolicy !== undefined)) {
    throw Error('이전 원정에 시작 덱을 추가할 수 없습니다.');
  }
  if (hasGrammar095(run.gradingPolicy)) {
    if (run.gradingPolicy === GRADING_POLICY && config.bossPolicy !== BOSS_POLICY)
      throw Error('새 원정의 전투 정책이 일치하지 않습니다.');
    if (!isBattlePolicy(config.bossPolicy) || manifest?.bossPolicy !== config.bossPolicy ||
        ![1, 2].includes(config.difficulty) || config.difficulty !== manifest.difficulty)
      throw Error('원정의 난이도와 보스 규칙이 다릅니다.');
  } else if (config.difficulty !== 1 || config.bossPolicy !== undefined ||
             manifest?.bossPolicy !== undefined || manifest?.difficulty !== undefined) {
    throw Error('이전 원정의 보스 규칙은 바꿀 수 없습니다.');
  }
}
