// Extra seeds, independent of the supplied acceptance probe. An optional second
// checkout compares all Traveler shuffles and RNG streams against #84.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { STARTER_DECKS } from '../src/data/starterDecks.js';
import { VOCABULARY_MODES, validateStarterDeck } from '../src/game/deck.js';
import { registryForVersion, createSentenceSnapshot } from '../src/data/language/index.js';
import { analyzeSentence } from '../src/engine/grammar/index.js';
import { start, send, attack } from './helpers/starter096.js';

const base = process.argv[2];
const load = file => import(pathToFileURL(resolve(base,'src',file)));
const baseline = base && (await load('game/runController.js')).RunController;
if (base) assert.equal((await load('appVersion.js')).APP_VERSION,'0.90.5');
const seeds = ['school-wednesday', ...Array.from({length:9},(_,i) => 'deck-096-' + (i+1)),
  ...Array.from({length:10},(_,i) => 'independent-' + i)];
const counts = {full:0, matchedTraveler:0, corrected:0, minPower:Infinity, maxPower:0};
for (const vocabularyMode of VOCABULARY_MODES) for (const difficulty of [1,2]) for (const seed of seeds) {
  const config = {vocabularyMode,difficulty,seed};
  let traveler;
  for (const def of STARTER_DECKS) {
    if (def.id !== 'traveler' && !seed.startsWith('independent-')) continue;
    const c = start(def.id,config), setup = c.getState();
    if (!traveler) traveler = setup;
    assert.deepEqual(setup.rng, traveler.rng);
    if (def.id !== 'storyteller') for (const id of traveler.activeCardIds)
      assert.deepEqual(setup.cardInstances[id], traveler.cardInstances[id]);
    const validation = validateStarterDeck(setup);
    assert.deepEqual(validation.errors,[]);
    assert.equal(validation.witnesses.length,4);
    send(c,'START_BATTLE');
    const s = c.getState(), b = s.combat;
    if (baseline && def.id === 'traveler') {
      const old = new baseline({profile:c.getProfile()});
      send(old,'NEW_RUN',{config});
      send(old,'START_BATTLE');
      const previous = old.getState(), prev = previous.combat;
      for (const key of ['activeCardIds','cardInstances','runes','rng','vocabulary','openingFrames'])
        assert.deepEqual(s[key],previous[key]);
      assert.deepEqual(b.handIds,prev.handIds);
      assert.deepEqual(b.drawIds,prev.drawIds);
      counts.matchedTraveler++;
      const selected = trace => trace.witnessSlots.map(x => [x.cardInstanceId,x.selection.formId]);
      if (JSON.stringify(selected(b.openingTrace)) !== JSON.stringify(selected(prev.openingTrace))) {
        assert.deepEqual(selected(b.openingTrace).map(([id]) => id),selected(prev.openingTrace).map(([id]) => id));
        counts.corrected++;
      }
    }
    const registry = registryForVersion(s), witness = b.openingTrace.witnessSlots;
    const snap = createSentenceSnapshot(witness,s.cardInstances,{registry,languageVersion:registry.languagePolicyVersion});
    assert.equal(analyzeSentence(snap,registry).credit.grade,'FULL');
    const r = attack(c,witness);
    assert.deepEqual(r.sentenceSnapshot.orderedTokens,snap.orderedTokens);
    assert.equal(r.analysis.credit.grade,'FULL');
    assert.ok(r.actualHpLoss > 0);
    counts.full++;
    counts.minPower = Math.min(counts.minPower,r.finalPower);
    counts.maxPower = Math.max(counts.maxPower,r.finalPower);
  }
}
assert.equal(counts.full,480);
console.log(JSON.stringify(counts));
