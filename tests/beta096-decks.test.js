import test from 'node:test';
import {as098} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import { STARTER_DECK_POLICY, STARTER_DECKS, starterDeckById, starterRunes } from '../src/data/starterDecks.js';
import { combatBalanceForVersion } from '../src/data/balance.js';
import { registryForVersion, createSentenceSnapshot } from '../src/data/language/index.js';
import { analyzeSentence } from '../src/engine/grammar/index.js';
import { deriveCombatRules } from '../src/engine/runes.js';
import { explicitFormSelection, findPlayableSentences, generateStarterDeck, validateStarterDeck, VOCABULARY_MODES } from '../src/game/deck.js';
import { tutorialCommand, tutorialCardId as id } from '../src/game/guidedTutorial.js';
import { getStage4EntryChoice, grantStage4Entry } from '../src/game/skyIslands.js';
import { createRewardOffer, resolveReward, validRegionalOffer } from '../src/game/rewards.js';
import { guaranteeOperations } from '../src/game/openingOperations.js';
import { start, send, resume, attack, use } from './helpers/starter096.js';

const version = '0.19.0';
test('0.9.6 definitions, physical copies, independent stream and vocabulary by mode', () => {
  assert.equal(STARTER_DECK_POLICY,'starter.096.v1');
  assert.deepEqual(STARTER_DECKS.map(d => d.id), ['traveler','herald','editor','collector','storyteller']);
  assert.throws(() => {starterDeckById('editor').operations[0][1] = 0;}, TypeError);
  assert.throws(() => generateStarterDeck({version,starterDeckId:'unknown'}));
  assert.throws(() => generateStarterDeck({version,starterDeckId:'collector',starterDeckPolicy:'obsolete'}));
  for (const vocabularyMode of VOCABULARY_MODES) {
    const options = {seed:'inventory',version,vocabularyMode};
    const original = generateStarterDeck(options);
    for (const d of STARTER_DECKS) {
      for (let i=0; i<20; i++) assert.equal(starterDeckById(d.id),d);
      const current = {...options,starterDeckId:d.id};
      const a = generateStarterDeck(current);
      assert.deepEqual(a, generateStarterDeck(current));
      assert.deepEqual(a.rng, original.rng);
      assert.deepEqual(validateStarterDeck(a).errors,[]);
      assert.equal(a.generationTrace.starterDeckPolicy,STARTER_DECK_POLICY);
      assert.equal(a.activeCardIds.length,d.size);
      assert.equal(a.vocabulary.encounteredLexemeIds.includes(undefined),false);
      assert.deepEqual(a.generationTrace.slotRoles.map(e => [e.cardDefId,e.polishLevel??0]),
        a.activeCardIds.map(id => [a.cardInstances[id].cardDefId,a.cardInstances[id].polishLevel]));
      if (d.id !== 'storyteller') for (const id of original.activeCardIds)
        assert.deepEqual(a.cardInstances[id],original.cardInstances[id]);
      if (d.id === 'collector') {
        const extra = a.activeCardIds.slice(28,38).map(id => a.cardInstances[id].cardDefId);
        assert.equal(extra.filter(def => Object.values(original.cardInstances).some(c => c.cardDefId === def)).length,1);
        assert.ok(extra.includes('card.the'));
        assert.ok(a.generationTrace.repairs.some(r => r.role === 'DETERMINER' && r.reason === 'NO_NEW_LEXEME'));
      }
      if (d.id === 'storyteller') {
        const ids = a.activeCardIds.map(id => a.cardInstances[id].cardDefId);
        assert.equal(ids.slice(-2).join(' '),'card.and card.because');
        assert.equal(ids.filter(id => id === 'card.be').length,2);
        for (const name of ['i','you','a','the','have','make']) assert.ok(ids.includes('card.'+name));
      }
      a.cardInstances[a.activeCardIds.at(-1)].polishLevel++;
      assert.equal(validateStarterDeck(a).valid,false);
    }
  }
});

test('0.9.6 first combat and turn resources after a saved guide restart, skip and defeat', () => {
  for (const d of STARTER_DECKS) for (const difficulty of [1,2]) {
    const c = start(d.id,{difficulty},true), direct = start(d.id,{difficulty});
    send(c,'START_BATTLE');
    send(direct,'START_BATTLE');
    resume(c);
    let state = c.getState();
    assert.equal(state.combat.exchangesRemaining,1);
    assert.equal(state.combat.handIds.length,6);
    assert.deepEqual(state.runes,starterRunes('traveler'));
    const parked = state.tutorialSession.parked;
    assert.equal(parked.activeCardIds.length,d.size);
    assert.deepEqual(parked.runes,starterRunes(d.id));
    const broken = structuredClone(state);
    broken.tutorialSession.parked.cardInstances[parked.activeCardIds.at(-1)].polishLevel++;
    assert.ok(!c.dispatch({type:'RESUME_RUN',state:broken}).ok);
    assert.deepEqual(c.getState(),state);
    send(c,'TUTORIAL_RESTART',{confirmed:true,sessionId:state.tutorialSession.sessionId});
    assert.deepEqual(c.getState().tutorialSession.parked,parked);
    const skip = tutorialCommand(c.getState(),{type:'SKIP_TUTORIAL',confirmed:true,commandId:'skip'});
    send(c,skip.type,skip);
    assert.equal(c.dispatch(skip).ok,false);
    resume(c);
    state = c.getState();
    const control = direct.getState();
    for (const k of ['activeCardIds','cardInstances','rng','runes','openingFrames','vocabulary','economy'])
      assert.deepEqual(state[k],control[k]);
    for (const k of ['handIds','drawIds','openingTrace','rulesSnapshot']) assert.deepEqual(state.combat[k],control.combat[k]);
    assert.equal(state.combat.rulesSnapshot.startingDeckSize,d.size);
    assert.equal(state.combat.handIds.length,d.openingHand);
    assert.equal(state.combat.exchangesRemaining,d.discards);
    assert.equal(state.combat.turnsRemaining,6);
    assert.equal(state.economy.gold,0);
    for (let i=0;i<6;i++) {
      send(c,'PREPARE',{confirmed:true});
      if (i === 0) {
        assert.equal(c.getState().combat.handIds.length,Math.min(10,d.openingHand+3));
        resume(c);
      }
    }
    assert.equal(c.getState().status,'DEFEAT');
    assert.deepEqual(c.getState().activeCardIds,parked.activeCardIds);
    assert.deepEqual(c.getState().runes,parked.runes);
  }
});

function guide(c) {
  const cue = (type,fields) => send(c,type,tutorialCommand(c.getState(),{type,...fields}));
  const add = (i,index) => cue('ADD_CARD',{cardId:id(i),index});
  const submit = () => {
    const {resolution} = cue('SUBMIT');
    assert.deepEqual(resolution.runeSnapshot,[]);
    cue('FINISH_PRESENTATION',{attackId:resolution.attackId});
    cue('TUTORIAL_ACK');
    return resolution.finalPower;
  };
  cue('TUTORIAL_ACK');
  add(0); add(1); add(2);
  cue('RETURN_CARD',{cardId:id(0)});
  cue('TUTORIAL_SELECT',{cardId:id(0)});
  cue('EXCHANGE',{cardIds:[id(0)]});
  add(6);
  cue('REORDER_SENTENCE',{cardId:id(6),index:0});
  const first = submit();
  add(7); add(8); add(9);
  cue('PREPARE');
  add(10,1);
  cue('TUTORIAL_FORM_OPEN',{cardId:id(10)});
  cue('SET_FORM',{cardId:id(10),formId:'form.run.third'});
  return [first,submit()];
}

test('0.9.6 real guide completion restores exactly one loadout before reward and next shuffle', () => {
  for (const d of STARTER_DECKS) for (const difficulty of [1,2]) {
    const c = start(d.id,{difficulty},true);
    const parked = c.getState().tutorialSession.parked;
    send(c,'START_BATTLE');
    assert.deepEqual(guide(c),[56,133]);
    resume(c);
    const s = c.getState();
    assert.equal(s.status,'REWARD');
    assert.equal(s.tutorialSession.parked,undefined);
    for (const k of ['activeCardIds','cardInstances','runes','stats']) assert.deepEqual(s[k],parked[k]);
    for (const k of ['deck','encounter','shop']) assert.deepEqual(s.rng[k],parked.rng[k]);
    assert.ok(s.rng.reward.cursor > parked.rng.reward.cursor);
    send(c,'SKIP_REWARD',{offerId:s.reward.offerId});
    send(c,'NEXT_BATTLE');
    const after = c.getState();
    assert.equal(after.progress.battleNumber,2);
    assert.equal(after.combat.handIds.length,d.openingHand);
    assert.equal(after.combat.exchangesRemaining,d.discards);
    assert.deepEqual(after.activeCardIds,parked.activeCardIds);
    assert.deepEqual(after.runes,parked.runes);
    resume(c);
  }
});

test('0.9.6 real past/participle controls retain explicit form, score and saved receipt', () => {
  for (const difficulty of [1,2]) for (const wrong of [false,true]) {
    const c = start('traveler',{difficulty,vocabularyMode:'FREE'});
    c._commit(as098(c.getState()));
    send(c,'START_BATTLE');
    const s = c.getState(), w = s.combat.openingTrace.witnessSlots;
    assert.deepEqual(w.map(t => t.selection.formId),['form.child.plural','form.develop.past','form.she.object']);
    assert.equal(w[1].selection.fixedTense,true);
    if (wrong) w[1].selection.formId='form.develop.pp';
    const r = attack(c,w);
    assert.equal(r.sentenceSnapshot.orderedTokens[1].fixedTense,true);
    assert.equal(r.analysis.credit.grade,wrong?'MINOR':'FULL');
    assert.deepEqual(r.analysis.issues.map(i => i.code),wrong?['FINITE_PAST_REQUIRED']:[]);
    assert.equal(r.finalPower,wrong?52:146);
    assert.equal(r.actualHpLoss,wrong?52:difficulty===1?75:77);
    resume(c);
    assert.deepEqual(c.getState().stats.lastAttack.sentenceSnapshot,r.sentenceSnapshot);
  }
});

test('0.9.6 pinned irregular, same-spelling, auxiliary and like controls use the real parser', () => {
  const registry = registryForVersion(start('traveler').getState());
  const check = (text,grade,issue) => {
    const cards = {};
    const slots = text.split(' ').map((word,i) => {
      const cardInstanceId = String(i), cardDefId = 'card.'+word.split('.')[0];
      const card = cards[cardInstanceId] = {instanceId:cardInstanceId,cardDefId};
      return {cardInstanceId,selection:explicitFormSelection(card,'form.'+word,registry)};
    });
    const a = analyzeSentence(createSentenceSnapshot(slots,cards,{registry,languageVersion:registry.languagePolicyVersion}),registry);
    assert.equal(a.credit.grade,grade,text);
    assert.deepEqual(a.issues.map(i => i.code),issue?[issue]:[],text);
  };
  for (const inflection of ['buy.past','read.past','read.present']) check('i.subject '+inflection+' book.plural','FULL');
  for (const verb of ['buy','read']) check('i.subject '+verb+'.pp book.plural','MINOR','FINITE_PAST_REQUIRED');
  check('i.subject go.past','FULL');
  check('i.subject go.pp','ZERO','MISSING_FINITE_VERB');
  for (const [correct,wrong] of [
    ['book.plural be.are read.pp','book.plural be.are read.past'],
    ['i.subject have.present read.pp book.plural','i.subject have.present read.past book.plural'],
    ['he.subject be.is run.ing','he.subject be.is run.present'],
    ['he.subject be.is like.preposition you.object','he.subject be.is like.present you.object'],
  ]) {
    check(correct,'FULL');
    check(wrong,'MINOR','AUXILIARY_FORM_REQUIRED');
  }
  check('i.subject like.present music.singular','FULL');
  check('i.subject like.preposition music.singular','ZERO','MISSING_FINITE_VERB');
});

test('0.9.6 utility runes change only the matching resource once, using current equipment', () => {
  for (const deck of STARTER_DECKS) {
    const s = start(deck.id).getState();
    const rules = runes => deriveCombatRules(combatBalanceForVersion(s.version),'traveler',1,runes,{version:s.version,policy:s});
    const owned = Object.values(s.runes.instances);
    assert.equal(rules(owned).initialHand,deck.openingHand);
    assert.equal(rules([]).initialHand,6);
    assert.equal(rules([{runeId:'rune.discards',level:1}]).discardActions,deck.discards + 1);
    for (const level of [1,2,3]) assert.equal(rules([{runeId:'rune.openingHand',level}]).initialHand,7+level);
  }
});

test('0.9.6 amber four/five card boundary, growth and removal', () => {
  for (const count of [4,5]) for (const level of [1,2,3,0]) {
    const c = start('herald',{seed:count===4?'run.3':'op.3'});
    // Assigned equipment only. Draws and actual player inputs are unchanged.
    const state = c.getState(), runes = state.runes;
    if (level) runes.instances[runes.orderedInstanceIds[0]].level = level;
    else state.runes = starterRunes('traveler');
    c._state=state;
    send(c,'START_BATTLE');
    const s = c.getState();
    assert.equal(s.combat.exchangesRemaining,3);
    const choices = findPlayableSentences(s.combat.handIds,s.cardInstances,{registry:registryForVersion(s),perFrame:5,includeModifiers:true});
    const r = attack(c,choices.find(w => w.slots.length === count).slots);
    const events = r.scoreTimeline.filter(e => e.sourceId === 'rune.short');
    assert.equal(events.length,Number(level > 0 && count === 4));
    if (events.length) {
      assert.equal(events[0].runeInstanceId,runes.orderedInstanceIds[0]);
      assert.deepEqual(events[0].operand,{num:[0,7,9,12][level],den:5});
    }
  }
});

test('0.9.6 boss reward proposals upgrade and replace real starter instances with no extra copies', () => {
  for (const deck of ['herald','collector']) {
    const c = start(deck);
    const s = as098(c.getState()), original = s.runes.orderedInstanceIds[0], owned = s.runes.instances[original];
    // Assigned encounter boundary. Exercise the ordinary proposal and target
    // checks directly without claiming a victory or changing any enemy HP.
    s.progress.roundIndex=2;
    s.progress.battleNumber=3;
    c._beginBattle(s);
    const acquisitionRounds = [3,7,12,17,22];
    const offer = () => {
      s.progress.battleNumber=acquisitionRounds.shift();
      s.reward=null;
      const reward=createRewardOffer(s,c.getProfile());
      assert.ok(validRegionalOffer(s,reward));
      assert.equal(new Set(reward.choices.map(v=>v.runeId)).size,3);
      return reward;
    };
    const choose = (r,i,target) => {
      const result = resolveReward(s,r.offerId,r.choices[i].choiceId,{replaceRuneInstanceId:target});
      assert.ok(result.ok,result.message);
      assert.ok(!resolveReward(s,r.offerId,r.choices[i].choiceId).ok);
    };
    for (const level of [2,3]) {
      const r = offer();
      assert.equal(r.choices[2].runeInstanceId,original);
      choose(r,2);
      assert.equal(owned.level,level);
      assert.equal(s.runes.orderedInstanceIds.length,1);
    }
    for (let i=0;i<2;i++) {
      const r = offer();
      assert.ok(!r.choices.some(v => v.runeId === owned.runeId));
      choose(r,0);
    }
    const r=offer();
    choose(r,0,original);
    assert.ok(!s.runes.instances[original]);
    assert.equal(s.runes.orderedInstanceIds.length,3);
    assert.ok(!Object.values(s.runes.instances).some(v => v.runeId === owned.runeId));
    if (deck==='collector') assert.equal(s.combat.rulesSnapshot.initialHand,8);
    s.progress.battleNumber=3;
    c._beginBattle(s);
    if (deck==='collector') assert.equal(s.combat.rulesSnapshot.initialHand,6);
  }
});

test('0.9.6 editor spends a physical card without a normal discard, retrieve returns it', () => {
  const c = start('editor',{seed:'op.30'});
  send(c,'START_BATTLE');
  const s = c.getState(), [exchange,retrieve] = s.activeCardIds.slice(-2);
  assert.ok(s.combat.handIds.includes(exchange) && s.combat.handIds.includes(retrieve));
  const {candidates,costs} = send(c,'OPEN_OPERATION',{sourceCardId:exchange});
  const target=candidates[0].cardInstanceId, cost=costs.find(id => id !== retrieve);
  use(c,exchange,{targetCardIds:[target],costCardId:cost});
  const after = c.getState().combat;
  assert.ok(after.handIds.includes(target) && after.discardIds.includes(cost));
  assert.equal(after.exchangesRemaining,3);
  assert.equal(after.handIds.length,5);
  send(c,'OPEN_OPERATION',{sourceCardId:retrieve});
  use(c,retrieve,{targetCardIds:[cost]});
  const b = c.getState().combat;
  assert.ok(b.handIds.includes(cost) && !b.discardIds.includes(cost));
  assert.deepEqual(b.exhaustedIds,[exchange,retrieve]);
  assert.equal(b.exchangesRemaining,3);
  resume(c);
  // No replaceable slot. Keep the protected witness and move the operation
  // to the first ordinary draw, preserving temporary supply positions.
  const witness = findPlayableSentences(s.activeCardIds,s.cardInstances,
    {registry:registryForVersion(s),frames:['frame.sv'],perFrame:1,maxCards:2})[0].slots;
  const handIds = witness.map(t => t.cardInstanceId);
  const rest = s.activeCardIds.filter(id => !handIds.includes(id) && id !== exchange);
  const piles = {handIds,drawIds:[...rest,exchange],openingTrace:{witnessSlots:witness,shuffleOrder:s.activeCardIds}};
  guaranteeOperations(s,piles);
  assert.equal(piles.drawIds[0],exchange);
  assert.equal(piles.openingTrace.operations[0].guaranteed,false);
  assert.deepEqual(piles.handIds,witness.map(t => t.cardInstanceId));
});

test('0.9.6 collector supplies are separate, exhaust once, respect hand limit and draw order', () => {
  const c = start('collector',{seed:'op.1'});
  send(c,'START_BATTLE');
  const s = c.getState(), [source,other] = s.activeCardIds.slice(-2);
  assert.equal(s.combat.openingTrace.operations,undefined);
  assert.ok(s.combat.handIds.includes(source));
  assert.deepEqual(use(c,source).drawnCardIds,s.combat.drawIds.slice(0,2));
  assert.equal(c.getState().combat.handIds.length,9);
  assert.deepEqual(c.getState().combat.exhaustedIds,[source]);
  assert.equal(c.dispatch({type:'USE_OPERATION',sourceCardId:source}).ok,false);
  resume(c);
  const full = start('collector',{seed:'op.1'});
  send(full,'START_BATTLE');
  send(full,'PREPARE');
  assert.equal(full.getState().combat.handIds.length,10);
  assert.equal(use(full,source).drawnCardIds.length,1);
  assert.equal(full.getState().combat.handIds.length,10);
  assert.ok(full.getState().activeCardIds.includes(other));
});

test('0.9.6 storyteller direct connectors suppress duplicate grants until both leave the deck', () => {
  const s = start('storyteller').getState();
  s.progress={stageId:'stage.04',roundIndex:0,battleNumber:13,contentBoundary:null};
  const before = structuredClone(s);
  assert.equal(getStage4EntryChoice(before),null);
  assert.ok(grantStage4Entry(before).cardDefIds.every(def => !['card.and','card.because'].includes(def)));
  for (const name of ['card.and','card.because']) {
    assert.equal(getStage4EntryChoice(s),null);
    const id = s.activeCardIds.find(id => s.cardInstances[id].cardDefId === name);
    s.activeCardIds.splice(s.activeCardIds.indexOf(id),1);
    delete s.cardInstances[id];
  }
  assert.deepEqual(getStage4EntryChoice(s).cardDefIds,['card.and','card.but','card.because']);
  const grant=grantStage4Entry(s,{connectorCardDefId:'card.and'});
  assert.equal(grant.selectedConnectorCardDefId,'card.and');
  assert.equal(getStage4EntryChoice(s),null);
});
