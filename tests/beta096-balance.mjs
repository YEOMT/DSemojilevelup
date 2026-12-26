// Matched exploratory trials, not a win-rate estimate. Hand-only search with
// normal commands, public operation choices and no score/damage simulation.
import assert from 'node:assert/strict';
import { STARTER_DECKS } from '../src/data/starterDecks.js';
import { registryForVersion, formsForCard, createSentenceSnapshot, lexemeForCard } from '../src/data/language/index.js';
import { analyzeSentence } from '../src/engine/grammar/index.js';
import { explicitFormSelection, findPlayableSentences } from '../src/game/deck.js';
import { hasOpenSvoo } from '../src/game/harborOpening.js';
import { operationAvailability } from '../src/game/operations.js';
import { start, send, resume, attack, use } from './helpers/starter096.js';

const seeds = ['school-wednesday', 'deck-096-1', 'deck-096-2'];
const runePreference = ['short','perfectSentence','svo','openingHand','svc','past','svoo','sv','adverbs','discards'];
function chooseReward(c, s) {
  const {offerId, choices} = s.reward;
  assert.equal(choices.length, 3);
  const n = s.progress.battleNumber;
  if ([2,3,7,12].includes(n)) {
    assert.equal(new Set(choices.map(row => row.runeId)).size, 3);
    for (const item of choices) {
      assert.equal(item.kind,'RUNE');
      const owned = Object.values(s.runes.instances).find(r => r.runeId === item.runeId);
      assert.equal(item.ownedLevel, owned?.level ?? 0);
      assert.equal(item.offeredLevel, item.ownedLevel + 1);
      assert.ok(item.offeredLevel <= 3);
    }
  }
  const item = runePreference.map(name => choices.find(v => v.runeId === 'rune.' + name)).find(Boolean)
    ?? choices.find(v => v.runeId || ['card.give','card.show','card.operation.supply','card.operation.search'].includes(v.cardDefId));
  const full = s.runes.orderedInstanceIds.length === s.runes.slotLimit;
  if (!item || (item.runeId && !item.ownedLevel && full)) return send(c, 'SKIP_REWARD', {offerId});
  send(c, 'CHOOSE_REWARD', {offerId, choiceId:item.choiceId});
}

function future(s, registry, options) {
  const cards = s.cardInstances;
  const will = s.combat.handIds.find(id => cards[id].cardDefId === 'card.will');
  if (!will) return [];
  const form = formsForCard(cards[will], {registry})[0];
  const out = [];
  for (const candidate of options) {
    const v = candidate.analysis.verbPhrases[0].lexicalVerbCardId;
    const main = formsForCard(cards[v], {registry}).find(f => f.surface === lexemeForCard(cards[v],registry).lemma);
    if (!main) continue;
    const slots = candidate.slots.flatMap(slot => slot.cardInstanceId !== v ? slot : [
      {cardInstanceId:will,selection:{formId:form.id}},
      {cardInstanceId:v,selection:explicitFormSelection(cards[v], main.id, registry)},
    ]);
    const snapshot = createSentenceSnapshot(slots, cards, {registry, languageVersion:registry.languagePolicyVersion});
    const analysis = analyzeSentence(snapshot, registry);
    if (analysis.credit?.grade === 'FULL') out.push({slots, analysis, frameId:analysis.mainFrameId});
  }
  return out;
}

function strategy(s) {
  const registry = registryForVersion(s), cards = s.cardInstances;
  const {handIds:hand, enemyState:enemy} = s.combat;
  const mechanic = enemy.bossMechanic;
  const phase = mechanic?.phaseOrder?.[mechanic.activePhase];
  const harbor = s.progress.battleNumber === 7;
  const word = id => registry.cardById[cards[id].cardDefId];
  const pos = id => word(id) && lexemeForCard(cards[id],registry).pos;
  const verb = id => hasOpenSvoo(cards[id], registry);
  const keep = new Set();
  if (harbor) keep.add(hand.find(verb));
  if (phase) keep.add(hand.find(id => cards[id].cardDefId === 'card.will'));
  for (const p of ['PRONOUN','NOUN','VERB']) {
    const ids = hand.filter(id => !keep.has(id) && pos(id) === p);
    for (const id of ids.slice(0, harbor && p !== 'VERB' ? 2 : 1)) keep.add(id);
  }
  const discard = hand.filter(id => !keep.has(id));
  const options = findPlayableSentences(hand, cards, {registry, includeSvoo:true, includeModifiers:true, perFrame:3, maxChecks:240});
  const matches = w => !phase || w.analysis.verbPhrases.some(v => v.temporalEvidenceEligible && v.tenseFamily === phase);
  const rank = w => w.slots.length + (w.frameId === 'frame.svoo' ? 8 : w.frameId === 'frame.svo' ? 2 : 0);
  const valid = (phase === 'FUTURE' ? future(s, registry, options) : options).filter(matches);
  const best = valid.sort((a,b) => rank(b) - rank(a))[0];
  const goal = phase === 'FUTURE' ? 'card.will' : harbor ? 'card.give' : 'card.run';
  return {best, goal, discard, needHarbor:harbor && !mechanic.released &&
    s.combat.turnIndex === 1 && best?.frameId !== 'frame.svoo'};
}

function trial(starterDeckId, difficulty, seed) {
  const c = start(starterDeckId, {seed, difficulty});
  send(c,'START_BATTLE');
  const row = {starterDeckId, difficulty, seed, attacks:[], turns:0, discards:0, resumed:[], shops:0, operations:0};
  let last = 0;
  for (let step=0; step < 250; step++) {
    const s = c.getState(), b = s.combat, n = s.progress.battleNumber;
    if (s.status === 'DEFEAT') return {...row, loss:n, hp:b.enemyState.hp};
    if (s.status === 'REWARD') {
      if (n === 3) Object.assign(row,{bossTurns:row.turns, bossDiscards:row.discards});
      if ([3,7,12].includes(n)) resume(c);
      chooseReward(c,s);
    } else if (s.status === 'SHOP') {
      resume(c);
      row.shops++;
      send(c, 'LEAVE_SHOP', {shopId:s.shop.shopId});
      if (n === 13) {
        assert.equal(s.runes.slotLimit,4);
        return {...row, loss:null};
      }
    } else if (s.status === 'BETWEEN_BATTLES') send(c,'NEXT_BATTLE');
    else if (s.status === 'STAGE_CLEAR') send(c,'NEXT_STAGE');
    else if (s.status === 'STAGE_INTRO') send(c,'ENTER_STAGE');
    else {
      assert.equal(s.status,'BATTLE');
      if (last !== n) {
        if ([3,7,12].includes(n)) {
          resume(c);
          row.resumed.push(n);
        }
        if (n === 7) row.harborVerb = b.handIds.some(id => hasOpenSvoo(s.cardInstances[id],registryForVersion(s)));
        last = n;
      }
      const supply = b.handIds.find(id => s.cardInstances[id].cardDefId === 'card.operation.supply' && operationAvailability(s,id).ok);
      if (supply) {
        use(c,supply);
        row.operations++;
        continue;
      }
      const {best,goal,discard,needHarbor} = strategy(s);
      if (!best || needHarbor) {
        const direct = b.handIds.find(id => {
          const op = operationAvailability(s,id);
          return op.ok && op.spec.selectionMode === 'DIRECT' && (!op.spec.extraCost || discard.some(x => op.costs.includes(x)));
        });
        if (direct) {
          const {candidates,costs} = send(c,'OPEN_OPERATION',{sourceCardId:direct});
          const target = candidates.find(x => s.cardInstances[x.cardInstanceId].cardDefId === goal) ?? candidates[0];
          use(c,direct,{costCardId:discard.find(x => costs.includes(x)),targetCardIds:[target.cardInstanceId]});
          row.operations++;
          continue;
        }
        if (b.exchangesRemaining && discard.length) {
          send(c,'EXCHANGE',{cardIds:discard.slice(0,4)});
          row.discards++;
          continue;
        }
      }
      row.turns++;
      if (!best) send(c,'PREPARE',{confirmed:true});
      else {
        const r = attack(c,best.slots);
        assert.equal(r.analysis.credit.grade, 'FULL');
        row.attacks.push({n,turn:b.turnIndex,power:r.finalPower,damage:r.actualHpLoss,
          frame:r.analysis.mainFrameId,words:r.wordEvidence.ids.length,
          forms:r.sentenceSnapshot.orderedTokens.map(t => t.selectionId)});
      }
    }
  }
  throw Error('Decision budget exceeded');
}

// Optional targeted follow-up is kept separate from the matched sample.
const [, , deck, level, ...more] = process.argv;
if (deck) assert.ok(STARTER_DECKS.some(d => d.id === deck) && ['1','2'].includes(level) && more.length);
for (const difficulty of [1,2]) for (const {id} of STARTER_DECKS) for (const seed of deck ? more : seeds) {
  if (deck && (deck !== id || +level !== difficulty)) continue;
  try { console.log(JSON.stringify(trial(id,difficulty,seed))); }
  catch (error) { console.error({difficulty,id,seed}); throw error; }
}
