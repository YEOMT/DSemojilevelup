import {replayPreCredit} from './helpers/historicalReceipt.js';
import {freezePreBeta} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {analyzeSentence, snapshotFromText} from '../src/engine/grammar/index.js';
import {registryForVersion} from '../src/data/language/index.js';
import {checked, assignSentence} from './helpers/waterways-state.js';

function newGame() {
  const profile = {...newProfile('QA'), guidedTutorialCompletedVersion: '0.2.1'};
  const c = new RunController({profile});
  checked(c, {type: 'NEW_RUN', config: {seed: 'crescendo.1'}});
  checked(c, {type: 'START_BATTLE'});
  return c;
}

test('current campaign distinguishes taught structures, local issues and parser limits', () => {
  const registry = registryForVersion(newGame().getState());
  const analyze = text => {
    const snap = snapshotFromText(text, {registry});
    assert.ok(snap.orderedTokens.every(t => registry.cardById[t.cardDefId] && registry.formById[t.selectionId]), text);
    assert.equal(new Set(snap.orderedTokens.map(t => t.cardInstanceId)).size, snap.orderedTokens.length);
    return analyzeSentence(snap, registry);
  };
  for (const [text, tag] of [
    ['I run.', 'FRAME.SV'],
    ['I ran.', 'TIME.PAST'],
    ['I am running.', 'TIME.PROGRESSIVE'],
    ['I have run.', 'TIME.PERFECT'],
    ['The book was written by her.', 'VOICE.PASSIVE'],
    ['I want to read.', 'CLAUSE.INFINITIVE'],
    ['I like reading.', 'CLAUSE.GERUND'],
    ['The dog that runs is happy.', 'CLAUSE.RELATIVE.SUBJECT'],
    ['The book that I read is good.', 'CLAUSE.RELATIVE.OBJECT'],
    ['The book I read is good.', 'CLAUSE.RELATIVE.OBJECT'],
    ['I know that you run.', 'NOMINAL_THAT'],
    ['I know where you work.', 'NOMINAL_QUESTION'],
    ['Seeing you, I smiled.', 'CLAUSE.PARTICIPIAL.ACTIVE'],
    ['Helped by you, I smiled.', 'CLAUSE.PARTICIPIAL.PASSIVE'],
    ['If I were you I would run.', 'CORRIDOR.UNREAL_PRESENT'],
    ['If I had seen you I would have smiled.', 'CORRIDOR.UNREAL_PAST'],
    ['I make him work.', 'CONSTRUCTION.CAUSATIVE']
  ]) {
    const a = analyze(text);
    assert.equal(a.status, 'VALID', text);
    assert.ok(a.grammarHits.some(h => h.tag === tag) || a.nominalStructures?.some(n => n.kind === tag), text);
  }
  for (const [text, code] of [
    ['He run.', 'SUBJECT_VERB_AGREEMENT'],
    ['I see an book.', 'ARTICLE_FORM'],
    ['I see a books.', 'DETERMINER_NUMBER_AGREEMENT'],
    ['Seeing you I smiled.', 'COMMA_MISSING']
  ]) {
    const a = analyze(text);
    assert.equal(a.status, 'VALID_WITH_ISSUES', text);
    assert.deepEqual(a.issues.map(i => i.code), [code], text);
  }
  const limited = analyze('You run and '.repeat(7) + 'I run.');
  assert.equal(limited.status, 'UNSUPPORTED');
  assert.equal(limited.diagnostics.limit, 'CLAUSE_LINK_CANDIDATES');
});

// Same assigned encounter and Topaz for each submission. Never counted as a natural run.
test('harbor guard: separate validity, combo, actual rune, region and shield evidence', () => {
  const submit = (text,beta=false) => {
    const c = newGame();
    const state = c.getState();
    if(!beta){freezePreBeta(state);replayPreCredit(c,registryForVersion(state));}
    state.combat = null;
    state.progress = {stageId: 'stage.02', roundIndex: 3, battleNumber: 7, contentBoundary: null};
    state.config.qaFixture = true;
    state.tutorial.visible = false;
    state.eligibility.runOwnUnlocks = ['pack.svoo', 'rune.svoo'];
    state.runes.orderedInstanceIds = ['topaz'];
    state.runes.instances.topaz = {instanceId: 'topaz', runeId: 'rune.svoo', level: 1};
    c._beginBattle(state);
    c._state = state;
    assignSentence(c, text);
    return checked(c, {type: 'SUBMIT'}).resolution;
  };
  for (const [text, frame, expected] of [
    ['I give you a book.', 'frame.svoo', [
      ['FRAME.SVOO', 209], ['rune.svoo', 355], ['stage.02', 443], ['boss.svooVeil.release', 443]
    ]],
    ['I give a book to you.', 'frame.svo', [
      ['FRAME.SVO', 198], ['boss.svooVeil.reduce', 52]
    ]]
  ]) {
    const r = submit(text);
    assert.equal(r.status, 'VALID');
    assert.equal(r.analysis.mainFrameId, frame);
    const events = r.scoreTimeline.filter(e => ['MAIN_FRAME', 'RUNES', 'REGION', 'BOSS'].includes(e.phase));
    assert.deepEqual(events.map(e => [e.sourceId, e.after]), expected);
    assert.equal(r.bossEffects[0].id, events.at(-1).sourceId);
    assert.equal(r.bossEffects[0].labelKo, events.at(-1).labelKo);
    assert.equal(r.bossStateAfter.active, frame === 'frame.svo');
    assert.equal(r.actualHpLoss, expected.at(-1)[1]);
  }
  const beta = submit('I give a book to you.',true);
  assert.equal(beta.scoreTimeline.find(e=>e.phase==='MAIN_FRAME').after,207); // rare to
  assert.equal(beta.bossStateAfter.active,true);
  const invalid = submit('I give.');
  assert.equal(invalid.status, 'INVALID_CORE');
  assert.equal(invalid.actualHpLoss, 0);
  assert.deepEqual(invalid.scoreTimeline, []);
});
