import assert from 'node:assert/strict';
import { STARTER_DECKS } from '../../src/data/starterDecks.js';
import { RunController } from '../../src/game/runController.js';
import { GUIDED_VERSION } from '../../src/game/guidedTutorial.js';
import { newProfile } from '../../src/services/localStore.js';

export function send(c, type, params = {}) {
  const result = c.dispatch({type, ...params});
  assert.ok(result.ok, type + ' ' + (result.message ?? ''));
  return result;
}

// Only difficulty/deck permissions and previous guide participation are assigned.
// No expedition state, RNG, hand, cards, score or HP are supplied.
export function start(starterDeckId, {difficulty=1, seed='school-wednesday', vocabularyMode='BEGINNER'}={}, guide=false) {
  const profile = {
    ...newProfile('Starter QA'), difficulty2Unlocked:true, firstRuneIntroSeen:true,
    storyClearCount:1, highestCompletedStage:10, finalClearIds:['qa:FINAL50_CLEAR'],
    unlockedStarterDeckIds:STARTER_DECKS.map(d => d.id),
    ...(!guide && {guidedTutorialCompletedVersion:GUIDED_VERSION}),
  };
  const c = new RunController({profile});
  send(c, 'NEW_RUN', {config:{starterDeckId, seed, vocabularyMode, difficulty}});
  return c;
}

export function resume(c) {
  const state = JSON.parse(JSON.stringify(c.getState()));
  send(c, 'RESUME_RUN', {state});
  assert.deepEqual(c.getState(), state);
}

export function attack(c, slots) {
  for (const {cardInstanceId:cardId, selection:{formId}} of slots) {
    send(c, 'ADD_CARD', {cardId});
    send(c, 'SET_FORM', {cardId, formId});
  }
  const {resolution:r} = send(c, 'SUBMIT');
  assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t => [t.cardInstanceId, t.selectionId]),
    slots.map(s => [s.cardInstanceId, s.selection.formId]));
  send(c, 'FINISH_PRESENTATION', {attackId:r.attackId});
  return r;
}

export function use(c, sourceCardId, params={}) {
  const {revision:expectedRevision,combat} = c.getState();
  const result = send(c, 'USE_OPERATION', {sourceCardId, expectedRevision, ...params,
    commandId:'operation.'+expectedRevision, battleId:combat.enemyState.id});
  send(c, 'FINISH_OPERATION', {effectId:result.operationEffect.effectId});
  return result.operationEffect;
}
