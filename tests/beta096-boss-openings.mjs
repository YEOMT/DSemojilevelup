// Assigned progression only. Real starter deck, shuffle, support, seals and
// parser. This diagnoses opening paths, not actual clears or earned equipment.
import assert from 'node:assert/strict';
import { STARTER_DECKS } from '../src/data/starterDecks.js';
import { registryForVersion, createSentenceSnapshot } from '../src/data/language/index.js';
import { analyzeSentence } from '../src/engine/grammar/index.js';
import { assertCardConservation } from '../src/game/invariants.js';
import { isTurnSealed } from '../src/game/turnHandSeal.js';
import { findPlayableSentences } from '../src/game/deck.js';
import { start } from './helpers/starter096.js';

const battles = [3,7,12,17,22,27,32,37,42,47,48,49,50];
const counts = {checked:0, full:0, alternate:0, exchangeOpening:0, exchangePriority:0};
for (const {id:deck,openingHand,discards} of STARTER_DECKS) for (const difficulty of [1,2]) {
  const c = start(deck,{difficulty});
  for (const n of battles) {
    const s = c.getState(), stage = battles.indexOf(n) + 1;
    s.config.qaFixture = true;
    s.progress = {stageId:n < 48 ? 'stage.' + String(stage).padStart(2,'0') : 'stage.final',
      roundIndex:n >= 48 ? n-48 : n === 3 ? 2 : n === 7 ? 3 : 4, battleNumber:n, contentBoundary:null};
    s.eligibility.runOwnUnlocks = ['participial.active','participial.passive','relativeAdverb','relative','passive',
      'participles','causativePerception','comparison','degree','clauseLink','svoo','svoc.basic','infinitive',
      'gerund','corridor','time.perfect','time.past','time.progressive','time.futureWill'].map(k => 'pack.' + k);
    if (n > 12) {
      s.runes.slotLimit=4;
      s.milestoneIds.push('STAGE3_CLEAR');
    }
    c._beginBattle(s);
    const b = s.combat, registry = registryForVersion(s), cards = s.cardInstances;
    const open = b.handIds.filter(id => !isTurnSealed(s,id));
    const label = [deck,difficulty,n].join('/');
    assertCardConservation(s.activeCardIds,b,cards);
    assert.equal(b.rulesSnapshot.initialHand,openingHand,label);
    const frostBonus = Number(n === 27) + (b.finaleFrostTrace?.filter(f => f.destination === 'HAND').length ?? 0);
    assert.equal(b.handIds.length,openingHand + frostBonus,label);
    if (n === 27) {
      assert.equal(b.handIds.filter(id => cards[id].temporary && cards[id].cardDefId === 'card.operation.search').length,1,label);
      assert.ok(b.handIds.filter(id => b.temporaryCardMeta[id]?.crystalBearing).length >= 2,label);
    }
    assert.equal(b.exchangesRemaining,discards,label);
    if (n === 22) assert.ok(b.handIds.length-open.length <= 1,label);
    if (n === 32) assert.ok(b.handIds.filter(id => cards[id].cardDefId === 'card.obstacle.blackDust').length <= 1,label);
    if (deck === 'editor') {
      const target = b.openingTrace.operations.find(o => cards[o.id].cardDefId === 'card.operation.exchange');
      if (target.guaranteed) {
        assert.ok(b.handIds.includes(target.id),label);
        counts.exchangeOpening++;
      } else {
        assert.equal(b.drawIds.find(id => !cards[id].temporary),target.id,label);
        counts.exchangePriority++;
      }
    }
    let witness = b.openingTrace.witnessSlots;
    if (!witness.length || !witness.every(t => open.includes(t.cardInstanceId))) {
      counts.alternate++;
      witness = findPlayableSentences(open,cards,{registry,perFrame:1,includeSvoo:true})[0]?.slots;
    }
    assert.ok(witness?.length,label);
    const snap = createSentenceSnapshot(witness,cards,{registry,languageVersion:registry.languagePolicyVersion});
    assert.equal(analyzeSentence(snap,registry).credit.grade,'FULL',label);
    counts.full++;
    counts.checked++;
  }
}
assert.equal(counts.checked,130);
console.log(JSON.stringify(counts));
