import { BETA_POLICY, hasFairness } from '../data/betaPolicy.js';
import { operationCardsForVersion } from '../data/operationSpec.js';
import { STARTER_DECK_POLICY, STARTER_POSITIONS, starterDeckById } from '../data/starterDecks.js';
import { registry, registryForVersion, learning012Registry, polish0121Registry, campaign021Registry, campaign04Registry, formsForCard, lexemeForCard, createSentenceSnapshot } from '../data/language/index.js';
import { analyzeSentence } from '../engine/grammar/index.js';
import { createRng, createStream, pick, shuffle, weightedPick, assertStream } from './rng.js';
import { BALANCE } from '../data/balance.js';
import { assertCardConservation } from './invariants.js';

export const VOCABULARY_MODES = Object.freeze(['BEGINNER', 'STANDARD', 'ADVANCED', 'FREE']);
export const GENERATOR_VERSION = '0.1.1';
export const STARTER_SLOT_COUNTS = BALANCE.starter.slotCounts;
const WEIGHTS = {
  BEGINNER: { BEGINNER: 100 }, STANDARD: { BEGINNER: 40, STANDARD: 60 },
  ADVANCED: { BEGINNER: 20, STANDARD: 30, ADVANCED: 50 }, FREE: { BEGINNER: 1, STANDARD: 1, ADVANCED: 1 },
};
const BASIC_FRAMES = ['frame.sv', 'frame.svc.adj', 'frame.svc.np', 'frame.svo'];
const stableSort = values => [...values].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const slot = (id, form) => ({ cardInstanceId: id, selection: { formId: form.id || form.formId } });
const feature = (form, name) => form.grammaticalFeatures?.[name];
const getFrames = row => row.lexeme.frameIds || [];

/** Shared by SET_FORM and generated witnesses. Implicit/default forms remain unlocked. */
export function explicitFormSelection(card, formId, language) {
  const form = language.formById[formId];
  if (form?.selectableCase) return { formId, fixedCase: true };
  const tense = form?.grammaticalFeatures.tense;
  const fixedTense = tense && hasFairness(language.gradingPolicy) &&
    formsForCard(card, { registry: language }).some(f => f.surface === form.surface &&
      f.grammaticalFeatures.tense && f.grammaticalFeatures.tense !== tense);
  return fixedTense ? { formId, fixedTense: true } : { formId };
}

function cardRows(ids, instances, language = registry) {
  return ids.filter(id=>language.cardById[instances[id].cardDefId]).map(id => {
    const card = instances[id];
    if (!card) throw new Error(`Unknown card instance: ${id}`);
    const lexeme = language.lexemeById[language.cardById[card.cardDefId]?.lexemeId];
    if (!lexeme) throw new Error(`Card is outside the content manifest: ${card.cardDefId}`);
    return { id, card, lexeme, forms: formsForCard(card,{registry:language}) };
  });
}

function hasUniqueCards(slots) { return new Set(slots.map(x => x.cardInstanceId)).size === slots.length; }
function* doubleObjects(objects, prefix) {
  for (const io of objects) {
    if (!hasUniqueCards([...prefix,...io.slots])) continue;
    for (const direct of objects) if (hasUniqueCards([...prefix,...io.slots,...direct.slots])) yield {slots:[...io.slots,...direct.slots]};
  }
}

function nounPhrases(rows, role, language = registry) {
  const result = [];
  const determiners = rows.filter(row => row.lexeme.pos === 'DETERMINER');
  for (const row of rows) {
    if (row.lexeme.pos === 'PRONOUN') {
      const wanted = role === 'SUBJECT' ? 'NOMINATIVE' : 'OBJECTIVE';
      const form = row.forms.find(f => feature(f, 'case') === wanted) || row.forms.find(f => (f.allowedRoleCandidates || []).includes(role));
      if (form) result.push({ slots: [slot(row.id, form)], head: row, form });
    }
    if (row.lexeme.pos !== 'NOUN') continue;
    const singular = row.forms.find(f => feature(f, 'number') !== 'PLURAL') || row.forms[0];
    const plural = row.forms.find(f => feature(f, 'number') === 'PLURAL');
    const senses = row.lexeme.senseIds.map(id => language.senseById[id]);
    const mass = senses.some(sense => sense?.countability === 'MASS' || sense?.countability === 'UNCOUNTABLE');
    if (plural) result.push({ slots: [slot(row.id, plural)], head: row, form: plural });
    if (mass) result.push({ slots: [slot(row.id, singular)], head: row, form: singular });
    for (const determiner of determiners) {
      if (mass && determiner.lexeme.lemma === 'a') continue;
      // Article agreement remains verified by the real parser, including sound exceptions.
      for (const article of determiner.forms) {
        result.push({ slots: [slot(determiner.id, article), slot(row.id, singular)], head: row, form: singular });
      }
    }
  }
  return result;
}

/**
 * Bounded short-path search for deck validation and offline QA. This is not gameplay advice.
 * Every returned path is passed through the SAME Grammar Engine as submitted attacks.
 * It never changes cards, RNG, or the live run, and never invents a physical card.
 * @param {string[]} availableIds
 * @param {Object<string,object>} cardInstances
 * @param {{perFrame?:number,maxChecks?:number,maxCards?:number,includeModifiers?:boolean}} options
 */
export function findPlayableSentences(availableIds, cardInstances, options = {}) {
  if (!Array.isArray(availableIds) || new Set(availableIds).size !== availableIds.length) throw new TypeError('Available card IDs must be unique');
  const { perFrame = 3, maxChecks = 512, maxCards = 16, includeModifiers = false, registry: language = registry, includeSvoo = false } = options;
  const frames = options.frames ?? (includeSvoo ? [...BASIC_FRAMES, 'frame.svoo'] : BASIC_FRAMES);
  if (!Number.isSafeInteger(perFrame) || perFrame < 1 || perFrame > 100 || !Number.isSafeInteger(maxChecks) || maxChecks < 1 || maxChecks > 10000) throw new RangeError('Invalid witness search budget');
  const rows = cardRows(availableIds, cardInstances, language);
  const subjects = nounPhrases(rows, 'SUBJECT', language);
  const objects = nounPhrases(rows, 'OBJECT', language);
  const verbs = rows.filter(row => row.lexeme.pos === 'VERB');
  const adjectives = rows.filter(row => row.lexeme.pos === 'ADJECTIVE');
  const results = [];
  const seen = new Set();
  const fixedForms = hasFairness(language.gradingPolicy);
  let checks = 0;
  function verify(slots, expectedFrame) {
    checks += 1;
    const snapshot = createSentenceSnapshot(slots, cardInstances, { sentenceId: `witness.${checks}`, registry:language, languageVersion:language.languagePolicyVersion??language.version });
    const analysis = analyzeSentence(snapshot, language);
    if (analysis.status !== 'VALID' || (fixedForms && analysis.credit?.grade !== 'FULL') ||
        (expectedFrame && analysis.mainFrameId !== expectedFrame)) return null;
    return { frameId: analysis.mainFrameId, slots, snapshot, analysis, text: snapshot.orderedTokens.map(t => t.surface).join(' ') };
  }
  function consider(slots, expectedFrame) {
    if (!hasUniqueCards(slots) || slots.length > maxCards || checks >= maxChecks) return null;
    const key = slots.map(s => `${s.cardInstanceId}:${s.selection.formId}`).join('|');
    if (seen.has(key)) return null;
    seen.add(key);
    if (!fixedForms) return verify(slots, expectedFrame);
    const pinned = slots.map(({cardInstanceId, selection}) => ({
      cardInstanceId, selection: explicitFormSelection(cardInstances[cardInstanceId], selection.formId, language),
    }));
    const candidate = verify(pinned, expectedFrame);
    if (candidate || !options.preserveFormWeights) return candidate;
    // The opening picker samples positions in the historical candidate list.
    // Keep the same copies, surface and weight if a homograph can be pinned
    // successfully. Never reinterpret a player's submitted form here.
    const index = pinned.findIndex(s => s.selection.fixedTense);
    if (index < 0) return null;
    const {cardInstanceId, selection} = pinned[index];
    const card = cardInstances[cardInstanceId], surface = language.formById[selection.formId].surface;
    for (const form of formsForCard(card, { registry: language })) {
      if (form.surface !== surface || form.id === selection.formId || checks >= maxChecks) continue;
      pinned[index] = {cardInstanceId, selection: explicitFormSelection(card, form.id, language)};
      const alternative = verify(pinned, expectedFrame);
      if (alternative) return alternative;
    }
    return null;
  }
  for (const frame of frames) {
    let found = 0;
    const quota = Math.max(1, Math.floor(maxChecks / frames.length));
    const startChecks = checks;
    frameSearch: for (const subject of subjects) {
      for (const verb of verbs.filter(v => getFrames(v).includes(frame))) {
        const complementRows = frame === 'frame.svoo'
          ? doubleObjects(objects,[...subject.slots,slot(verb.id,verb.forms[0])])
          : frame === 'frame.sv' ? [null] : frame === 'frame.svc.adj'
          ? adjectives.map(row => ({ slots: [slot(row.id, row.forms[0])] })) : objects;
        for (const complement of complementRows) {
          for (const verbForm of verb.forms) {
            const candidate = consider([...subject.slots, slot(verb.id, verbForm), ...(complement?.slots || [])], frame);
            if (candidate) { results.push(candidate); found += 1; }
            if (found >= perFrame || checks - startChecks >= quota || checks >= maxChecks) break frameSearch;
          }
        }
      }
    }
  }
  if (includeModifiers && checks < maxChecks) {
    const bases = [...results];
    for (const base of bases) {
      const used = new Set(base.slots.map(s => s.cardInstanceId));
      const advs = rows.filter(row => row.lexeme.pos === 'ADVERB' && !used.has(row.id));
      const preps = rows.filter(row => ['PREPOSITION', 'FUNCTION'].includes(row.lexeme.pos) && !used.has(row.id));
      for (const adv of advs) {
        // Try legal positions; the parser rejects incompatible word-specific adjunct positions.
        for (let at = 0; at <= base.slots.length; at += 1) {
          const expanded = [...base.slots]; expanded.splice(at, 0, slot(adv.id, adv.forms[0]));
          const candidate = consider(expanded, base.frameId);
          if (candidate) results.push(candidate);
        }
      }
      for (const prep of preps) {
        for (const object of objects) {
          if (object.slots.some(s => used.has(s.cardInstanceId))) continue;
          const candidate = consider([...base.slots, slot(prep.id, prep.forms[0]), ...object.slots], base.frameId);
          if (candidate) { results.push(candidate); break; }
          if (checks >= maxChecks) break;
        }
      }
      if (checks >= maxChecks) break;
    }
  }
  return results;
}

export const starterRegistry=version=>version==='0.19.0'?registryForVersion(version):version==='0.12.1'?polish0121Registry:campaign021Registry;
export const allStarterCards = version => stableSort(starterRegistry(version).cards.filter(card => (card.availability?.starterEligible ?? card.starterEligible) && (card.availability?.runtimeReady ?? card.runtimeReady) && (!['0.8.1','0.12.1','0.19.0'].includes(version)||card.id!=='card.help')
  // FREE retains its historical random verb pool. Other modes assign their eight verbs below.
  && (!['0.12.1','0.19.0'].includes(version)||starterRegistry(version).lexemeById[card.lexemeId].pos!=='VERB'||campaign021Registry.cardById[card.id])));

function selectCard(pool, counts, mode, stream, trace, role, distinct = false, language = polish0121Registry) {
  const candidates = pool.filter(card => (counts[card.lexemeId] || 0) < (distinct ? 1 : 2));
  if (!candidates.length) throw new Error(`No starter candidates for ${role}`);
  const requestedBand = weightedPick(stream, WEIGHTS[mode]);
  const lowerBands = requestedBand === 'ADVANCED' ? ['ADVANCED', 'STANDARD', 'BEGINNER', 'CORE']
    : requestedBand === 'STANDARD' ? ['STANDARD', 'BEGINNER', 'CORE'] : ['BEGINNER', 'CORE'];
  let selectedPool = [];
  let usedBand;
  for (const band of lowerBands) {
    selectedPool = candidates.filter(card => (language.lexemeById[card.lexemeId]??campaign04Registry.lexemeById[card.lexemeId]).vocabBand === band);
    if (selectedPool.length) { usedBand = band; break; }
  }
  if (!selectedPool.length) throw new Error(`No same-role/common/lower band candidates for ${role}:${requestedBand}`);
  if (usedBand !== requestedBand) trace.bandFallbacks.push({ role, requestedBand, usedBand });
  const selected = pick(stream, selectedPool);
  counts[selected.lexemeId] = (counts[selected.lexemeId] || 0) + 1;
  return selected;
}

function buildSlotPlan(mode, stream, trace, version) {
  const pool = allStarterCards(version),language=starterRegistry(version);
  const counts = {};
  const planned = [];
  const addFixed = (lemma, pos, role) => {
    const card = pool.find(card => { const lex = language.lexemeById[card.lexemeId]; return lex.lemma.toLowerCase() === lemma.toLowerCase() && lex.pos === pos; });
    if (!card) throw new Error(`Missing starter material ${lemma}`);
    counts[card.lexemeId] = (counts[card.lexemeId] || 0) + 1;
    planned.push({ card, role });
  };
  const choose = (role, filter, distinct = false) => {
    const card = selectCard(pool.filter(card => filter(language.lexemeById[card.lexemeId])), counts, mode, stream, trace, role, distinct, version==='0.19.0'?language:polish0121Registry);
    planned.push({ card, role });
  };
  for (let i = 0; i < STARTER_SLOT_COUNTS.NOUN; i += 1) choose('NOUN', lex => lex.pos === 'NOUN', i < 4);
  for (const lemma of [...BALANCE.starter.pronouns,pick(stream,BALANCE.starter.thirdPersonPronounChoices)]) addFixed(lemma, 'PRONOUN', 'PRONOUN');
  addFixed('be', 'VERB', 'BE'); addFixed('be', 'VERB', 'BE');
  for (let i = 0; i < 2; i += 1) choose('SV', lex => lex.pos === 'VERB' && lex.lemma !== 'be' && lex.frameIds.includes('frame.sv') && ['go','come','run','live'].includes(lex.lemma),true);
  if(['0.4.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.19.0'].includes(version))addFixed('have','VERB','HAVE');
  for (let i = 0; i < (['0.4.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.19.0'].includes(version)?2:3); i += 1) choose('SVO', lex => lex.pos === 'VERB' && lex.lemma !== 'be' && lex.frameIds.includes('frame.svo'));
  choose('MULTI', lex => lex.pos === 'VERB' && lex.lemma !== 'be' && lex.frameIds.filter(frame => BASIC_FRAMES.includes(frame)).length > 1);
  for (let i = 0; i < STARTER_SLOT_COUNTS.ADJECTIVE; i += 1) choose('ADJECTIVE', lex => lex.pos === 'ADJECTIVE', i < 3);
  choose('DEGREE_ADVERB', lex => lex.pos === 'ADVERB' && ['very', 'really'].includes(lex.lemma));
  choose('CLAUSE_ADVERB', lex => lex.pos === 'ADVERB' && !['very', 'really', 'recently'].includes(lex.lemma));
  addFixed('a', 'DETERMINER', 'DETERMINER'); addFixed('a', 'DETERMINER', 'DETERMINER'); addFixed('the', 'DETERMINER', 'DETERMINER');
  for (const lemma of shuffle(stream, ['in', 'on', 'at', 'with']).slice(0, 2)) addFixed(lemma, 'PREPOSITION', 'PREPOSITION');
  return planned;
}

function instantiatePlan(plan) {
  const cardInstances = {};
  const activeCardIds = plan.map((entry, index) => {
    const instanceId = `starter.${String(index + 1).padStart(2, '0')}`;
    cardInstances[instanceId] = { instanceId, cardDefId: entry.card.id, polishLevel: entry.polishLevel ?? 0, specialEffectId: null };
    return instanceId;
  });
  return { activeCardIds, cardInstances };
}

/** Check physical slots and actual parser-backed paths; coverage tags alone never suffice. */
export function validateStarterDeck(deck, {
  version = deck.generationTrace?.generatorVersion,
  mode = deck.generationTrace?.vocabularyMode,
  starterDeckId = deck.generationTrace?.starterDeckId,
} = {}) {
  if (starterDeckId !== undefined) return validateLoadout(deck, version, mode, starterDeckId);
  return validateBasicDeck(deck, version, mode);
}

function validateBasicDeck(deck, version, mode) {
  const learning=['0.12.0','0.12.1','0.19.0'].includes(version)&&mode!=='FREE',language=version==='0.19.0'?registryForVersion(version):version==='0.12.1'?polish0121Registry:learning?learning012Registry:campaign021Registry;
  const rows = cardRows(deck.activeCardIds, deck.cardInstances,language);
  const counts = Object.fromEntries(Object.keys(STARTER_SLOT_COUNTS).map(key => [key, rows.filter(r => r.lexeme.pos === key).length]));
  const errors = [];
  if(version==='0.19.0'){
    const allowed=new Set(allStarterCards(version).map(c=>c.id));
    if(learning)for(const lemma of ['be','have','make','go','run',...LEARNING_VERBS[mode]])allowed.add('card.'+lemma);
    if(rows.some(row=>!allowed.has(row.card.cardDefId)))errors.push('STARTER_SUPPLY_POLICY');
  }
  if (rows.length !== BALANCE.combat.startingDeckSize || new Set(deck.activeCardIds).size !== BALANCE.combat.startingDeckSize) errors.push('PHYSICAL_CARD_COUNT');
  for (const [pos, expected] of Object.entries(STARTER_SLOT_COUNTS)) if (counts[pos] !== expected) errors.push(`SLOT_${pos}`);
  const copies = new Map(); rows.forEach(row => copies.set(row.lexeme.id, (copies.get(row.lexeme.id) || 0) + 1));
  if ([...copies.values()].some(n => n > 2)) errors.push('COPY_LIMIT');
  if (copies.size < 20) errors.push('DISTINCT_TOTAL');
  if (new Set(rows.filter(r => r.lexeme.pos === 'NOUN').map(r => r.lexeme.id)).size < 4) errors.push('DISTINCT_NOUN');
  if (new Set(rows.filter(r => r.lexeme.pos === 'ADJECTIVE').map(r => r.lexeme.id)).size < 3) errors.push('DISTINCT_ADJECTIVE');
  if (rows.filter(r => r.lexeme.lemma === 'be').length !== 2) errors.push('BE_COPIES');
  const lemmasFor = pos => rows.filter(r => r.lexeme.pos === pos).map(r => r.lexeme.lemma.toLowerCase()).sort();
  const pronouns=lemmasFor('PRONOUN');
  if(!['i','you','they'].every(x=>pronouns.includes(x))||pronouns.filter(x=>['he','she'].includes(x)).length!==1)errors.push('FIXED_PRONOUNS');
  if(!learning&&new Set(rows.filter(r=>['go','come','run','live'].includes(r.lexeme.lemma)).map(r=>r.lexeme.id)).size<2)errors.push('DISTINCT_SV_VERBS');
  if (lemmasFor('DETERMINER').join('|') !== 'a|a|the') errors.push('FIXED_DETERMINERS');
  const prepositions = lemmasFor('PREPOSITION');
  if (new Set(prepositions).size !== 2 || prepositions.some(x => !['in', 'on', 'at', 'with'].includes(x))) errors.push('PREPOSITIONS');
  const adverbs = lemmasFor('ADVERB');
  if (adverbs.filter(x => ['very', 'really'].includes(x)).length !== 1) errors.push('ADVERB_ROLES');
  if(learning){
    const expected=['be','be','have','make',...LEARNING_VERBS[mode]],actual=lemmasFor('VERB');
    const movement=actual.filter(x=>['go','run'].includes(x));
    if(movement.length!==1||[...expected,...movement].sort().join('|')!==actual.join('|'))errors.push('FIXED_LEARNING_VERBS');
  }
  const witnesses = findPlayableSentences(deck.activeCardIds, deck.cardInstances, { perFrame: 1, registry:language });
  const found = new Set(witnesses.map(w => w.frameId));
  for (const frame of BASIC_FRAMES) if (!found.has(frame)) errors.push(`MISSING_${frame}`);
  return { valid: errors.length === 0, errors, counts, witnesses };
}

const LEARNING_VERBS={BEGINNER:['see','need','like'],STANDARD:['watch','want','try'],ADVANCED:['notice','allow','remember']};
function learningSlotPlan(mode,stream,trace,version){
  // Reuse the historical nonverb pools and FREE distribution, including random draw order.
  const plan=buildSlotPlan(mode,stream,trace,['0.12.1','0.19.0'].includes(version)?version:'0.8.1'),language=registryForVersion(version);
  if(mode==='FREE')return plan;
  const verbs=['be','be','have','make',...LEARNING_VERBS[mode],pick(stream,['go','run'])];let n=0;
  return plan.map(entry=>{
    if(language.lexemeById[entry.card.lexemeId].pos!=='VERB')return entry;
    const card=language.cardById['card.'+verbs[n++]];
    if(!card?.runtimeReady)throw Error('Missing fixed 0.12 verb material');
    return {card,role:'FIXED_LEARNING_VERB'};
  });
}
const degreeAdverb = lex => ['very', 'really'].includes(lex.lemma);
const objectNoun = (lex, language) => lex.formIds.some(id =>
  language.formById[id].grammaticalFeatures.number === 'PLURAL');
const transitive = (lex, mode) => lex.frameIds.includes('frame.svo') &&
  !['be', 'have', 'make'].includes(lex.lemma) && (mode === 'FREE' || LEARNING_VERBS[mode].includes(lex.lemma));

function extraWordPool(mode, version, language) {
  const pool = new Set(allStarterCards(version));
  for (const lemma of LEARNING_VERBS[mode] ?? []) pool.add(language.cardById['card.' + lemma]);
  return stableSort([...pool].filter(card => {
    const band = language.lexemeById[card.lexemeId].vocabBand;
    return band === 'CORE' || Object.hasOwn(WEIGHTS[mode], band);
  }));
}

/** The original 28 slots are generated and checked before using this independent stream. */
function loadoutPlan(base, deck, stream, trace) {
  const { generatorVersion: version, vocabularyMode: mode } = trace;
  const language = starterRegistry(version);
  const plan = deck.id === 'storyteller' ? [] : [...base];
  const counts = {};
  for (const {card} of plan) counts[card.lexemeId] = (counts[card.lexemeId] ?? 0) + 1;
  const pool = extraWordPool(mode, version, language);
  function choose(pos, filter = () => true, role = pos) {
    const choices = pool.filter(card => {
      const lex = language.lexemeById[card.lexemeId];
      return lex.pos === pos && filter(lex);
    });
    const distinct = choices.some(card => !counts[card.lexemeId]);
    if (!distinct) trace.repairs.push({ role, reason: 'NO_NEW_LEXEME', slotIndex: plan.length });
    const card = selectCard(choices, counts, mode, stream, trace, role, distinct, language);
    plan.push({card, role});
  }
  function fixed(id, role) {
    const card = language.cardById[id];
    if (!card?.runtimeReady) throw new Error('Missing starter card: ' + id);
    counts[card.lexemeId] = (counts[card.lexemeId] ?? 0) + 1;
    plan.push({card, role});
  }
  if (deck.id === 'collector') {
    const basic = starterDeckById('traveler');
    STARTER_POSITIONS.forEach((pos, i) => {
      for (let n = basic.words[i]; n < deck.words[i]; n++) choose(pos);
    });
  } else if (deck.id === 'storyteller') {
    choose('NOUN', lex => objectNoun(lex, language), 'OBJECT_NOUN');
    choose('NOUN');
    choose('NOUN');
    for (const id of ['card.i', 'card.you', pick(stream, ['card.he', 'card.she'])]) fixed(id, 'PRONOUN');
    for (const id of ['card.be', 'card.be', 'card.have', 'card.make']) fixed(id, 'FIXED_LEARNING_VERB');
    fixed(pick(stream, ['card.go', 'card.run']), 'SV');
    if (mode === 'FREE') choose('VERB', lex => transitive(lex, mode), 'SVO');
    else fixed('card.' + pick(stream, LEARNING_VERBS[mode]), 'SVO');
    for (let n = 0; n < 4; n++) choose('ADJECTIVE');
    choose('ADVERB', degreeAdverb, 'DEGREE_ADVERB');
    for (let n = 0; n < 2; n++) choose('ADVERB', lex => !degreeAdverb(lex), 'CLAUSE_ADVERB');
    fixed('card.a', 'DETERMINER');
    fixed('card.the', 'DETERMINER');
    choose('PREPOSITION');
    for (const id of deck.connectors) fixed(id, 'FUNCTION');
  }
  for (const [id, polishLevel] of deck.operations) {
    const card = operationCardsForVersion({betaPolicy: BETA_POLICY}).find(c => c.id === id);
    if (!card?.runtimeReady || card.polishMax < polishLevel) throw Error('Invalid starter operation: ' + id);
    plan.push({card, role: 'OPERATION', polishLevel});
  }
  return plan;
}

// Called only on freshly generated or parked decks. The permanent deck can
// change size and composition as soon as the player earns the first reward.
function validateLoadout(deck, version, mode, starterDeckId, checkedBase) {
  const def = starterDeckById(starterDeckId);
  const {activeCardIds: ids, cardInstances: cards} = deck;
  const invalid = code => ({valid:false, errors:[code], counts:{}, witnesses:[]});
  if (!def || version !== '0.19.0' || !VOCABULARY_MODES.includes(mode)) return invalid('STARTER_POLICY');
  if (ids.length !== def.size || new Set(ids).size !== def.size || Object.keys(cards).length !== def.size ||
      ids.some(id => cards[id]?.instanceId !== id || cards[id].temporary || cards[id].specialEffectId !== null))
    return invalid('PHYSICAL_CARD_COUNT');
  const language = starterRegistry(version);
  const wordCount = def.size - def.operations.length;
  if (def.operations.some(([name, level], i) => {
    const card = cards[ids[wordCount + i]];
    return card.cardDefId !== name || card.polishLevel !== level;
  })) return invalid('STARTER_OPERATIONS');
  const wordIds = ids.slice(0, wordCount);
  if (wordIds.some(id => !language.cardById[cards[id].cardDefId]?.runtimeReady || cards[id].polishLevel !== 0))
    return invalid('STARTER_WORDS');
  const story = def.id === 'storyteller';
  const basicSize = story ? 0 : BALANCE.combat.startingDeckSize;
  const errors = [];
  let witnesses;
  if (!story) {
    const base = checkedBase ?? validateBasicDeck({...deck, activeCardIds: ids.slice(0, basicSize)}, version, mode);
    if (!base.valid) return base;
    witnesses = base.witnesses;
  }
  const rows = cardRows(wordIds, cards, language);
  const count = pos => rows.filter(row => row.lexeme.pos === pos).length;
  const counts = Object.fromEntries(STARTER_POSITIONS.map((pos, i) => {
    const n = count(pos);
    if (n !== def.words[i]) errors.push('SLOT_' + pos);
    return [pos, n];
  }));
  const copies = new Map();
  for (const {lexeme} of rows) copies.set(lexeme.id, (copies.get(lexeme.id) ?? 0) + 1);
  if ([...copies.values()].some(n => n > 2)) errors.push('COPY_LIMIT');
  const encountered = deck.vocabulary?.encounteredLexemeIds;
  if (deck.vocabulary && (!Array.isArray(encountered) || encountered.length !== copies.size ||
      ![...copies.keys()].every(id => encountered.includes(id)))) errors.push('STARTER_VOCABULARY');
  if (wordCount > basicSize) {
    const allowed = new Set([...extraWordPool(mode, version, language).map(c => c.id), ...def.connectors]);
    if (rows.slice(basicSize).some(r => !allowed.has(r.card.cardDefId))) errors.push('STARTER_SUPPLY_POLICY');
  }
  if (story) {
    const words = pos => rows.map(r => r.lexeme).filter(lex => lex.pos === pos);
    const lemmas = pos => words(pos).map(lex => lex.lemma.toLowerCase());
    const hasEach = (pos, wanted) => wanted.every(name => lemmas(pos).includes(name));
    if (!hasEach('PRONOUN', ['i','you']) || !lemmas('PRONOUN').some(n => ['he','she'].includes(n))) errors.push('FIXED_PRONOUNS');
    if (!hasEach('VERB', ['have','make']) || lemmas('VERB').filter(n => n === 'be').length !== 2 ||
        !lemmas('VERB').some(n => ['go','run'].includes(n)) ||
        !words('VERB').some(lex => transitive(lex, mode))) errors.push('FIXED_STORY_VERBS');
    if (!hasEach('DETERMINER', ['a','the'])) errors.push('FIXED_DETERMINERS');
    if (!def.connectors.every(id => rows.some(r => r.card.cardDefId === id))) errors.push('FIXED_CONNECTORS');
    if (new Set(lemmas('NOUN')).size !== 3 || !words('NOUN').some(lex => objectNoun(lex, language))) errors.push('DISTINCT_NOUN');
    if (new Set(lemmas('ADJECTIVE')).size < 3 || !words('ADVERB').some(degreeAdverb)) errors.push('STORY_MODIFIERS');
    witnesses = findPlayableSentences(ids, cards, {perFrame:1, registry:language});
    for (const frame of BASIC_FRAMES) if (!witnesses.some(w => w.frameId === frame)) errors.push('MISSING_' + frame);
  }
  return { valid: !errors.length, errors, counts, witnesses };
}

/** An optional RNG input is cloned. Only the controller commits the returned streams. */
export function generateStarterDeck({ seed = 'sentence', vocabularyMode = 'BEGINNER', rng, version = GENERATOR_VERSION,
  starterDeckId, starterDeckPolicy = starterDeckId === undefined ? undefined : STARTER_DECK_POLICY } = {}) {
  if (!VOCABULARY_MODES.includes(vocabularyMode)) throw new RangeError('Unknown vocabulary mode');
  const loadout = starterDeckById(starterDeckId);
  if ((starterDeckId !== undefined || starterDeckPolicy !== undefined) &&
      (starterDeckPolicy !== STARTER_DECK_POLICY || !loadout || version !== '0.19.0'))
    throw new RangeError('Unknown starter deck or policy');
  const nextRng = rng ? structuredClone(rng) : createRng(seed);
  const trace = { generatorVersion:version, policy: 'ROLE_SLOTS_THEN_BAND_V2', vocabularyMode, bandFallbacks: [], repairs: [], fallbackUsed: false, attemptLimit: 32, startCursor: nextRng.deck.cursor };
  const makePlan=stream=>['0.12.0','0.12.1','0.19.0'].includes(version)?learningSlotPlan(vocabularyMode,stream,trace,version):buildSlotPlan(vocabularyMode,stream,trace,version);
  let plan = makePlan(nextRng.deck);
  let deck = instantiatePlan(plan);
  let validation = validateStarterDeck(deck,{version,mode:vocabularyMode});
  // Replace only a deficient role. Fixed pronouns/determiners/be are never rerolled.
  for (let attempt = 0; !validation.valid && attempt < trace.attemptLimit; attempt += 1) {
    const failed = validation.errors.find(error => error.startsWith('MISSING_'));
    if (!failed) break;
    const frame = failed.slice('MISSING_'.length);
    const targetRole = frame === 'frame.sv' ? 'SV' : frame === 'frame.svo' ? 'SVO' : frame === 'frame.svc.np' ? 'NOUN' : 'ADJECTIVE';
    const target = plan.findIndex(entry => entry.role === targetRole);
    if (target < 0) break;
    const counts = {};
    plan.forEach((entry, index) => { if (index !== target) counts[entry.card.lexemeId] = (counts[entry.card.lexemeId] || 0) + 1; });
    const candidates = allStarterCards(version).filter(card => {
      const lex = starterRegistry(version).lexemeById[card.lexemeId];
      return ['ADJECTIVE', 'NOUN'].includes(targetRole) ? lex.pos === targetRole : lex.pos === 'VERB' && lex.frameIds.includes(frame);
    });
    const old = plan[target].card.id;
    plan[target] = { card: selectCard(candidates, counts, vocabularyMode, nextRng.deck, trace, targetRole, ['ADJECTIVE', 'NOUN'].includes(targetRole), version==='0.19.0'?starterRegistry(version):polish0121Registry), role: targetRole };
    trace.repairs.push({ attempt: attempt + 1, slotIndex: target, from: old, to: plan[target].card.id, reason: failed });
    deck = instantiatePlan(plan); validation = validateStarterDeck(deck,{version,mode:vocabularyMode});
  }
  if (!validation.valid) {
    trace.fallbackUsed = true;
    trace.fallbackReasons = [...validation.errors];
    // Same mode, independently seeded finite fallback, revalidated against current real language data.
    const fallbackStream = createStream(`validated-fallback-v1:${vocabularyMode}`);
    plan = makePlan(fallbackStream);
    deck = instantiatePlan(plan); validation = validateStarterDeck(deck,{version,mode:vocabularyMode});
    trace.fallbackCursor = fallbackStream.cursor;
    if (!validation.valid) throw new Error(`Starter fallback failed validation: ${validation.errors.join(', ')}`);
  }
  if (loadout) {
    const stream = createStream(seed, starterDeckPolicy + ':' + starterDeckId);
    if (loadout.operations.length || loadout.connectors.length) {
      plan = loadoutPlan(plan, loadout, stream, trace);
      deck = instantiatePlan(plan);
    }
    Object.assign(trace, { starterDeckId, starterDeckPolicy, starterCursor:stream.cursor });
    validation = validateLoadout(deck, version, vocabularyMode, starterDeckId, validation);
    if (!validation.valid) throw Error('Invalid starter deck: ' + validation.errors.join(', '));
  }
  trace.slotRoles = plan.map(({card, role, polishLevel}) => ({ cardDefId: card.id, role,
    ...(polishLevel === undefined ? {} : {polishLevel}) }));
  trace.endCursor = nextRng.deck.cursor;
  return { ...deck, rng: nextRng, vocabulary: { encounteredLexemeIds: [...new Set(plan.map(entry => entry.card.lexemeId).filter(Boolean))] }, generationTrace: trace, witnesses: validation.witnesses };
}

/**
 * Prepare a battle with a real witness subset, random fill, and shuffled hand order.
 * This consumes the provided proposed-state stream; no cards are added to the active deck.
 */
export function createBattlePiles({ activeCardIds, cardInstances, stream, initialHand = 6, previousOpeningFrames = [], focusFrame = null, tutorial = false, registry: language = registry }) {
  if (!Number.isSafeInteger(initialHand) || initialHand < 1) throw new RangeError('Invalid initial hand size');
  assertStream(stream);
  const startCursor = stream.cursor;
  const randomizedIds = shuffle(stream, activeCardIds);
  const searchIds = focusFrame || tutorial ? [...randomizedIds.filter(id=>language.cardById[cardInstances[id].cardDefId]&&lexemeForCard(cardInstances[id],language).pos==='PRONOUN'),...randomizedIds.filter(id=>!language.cardById[cardInstances[id].cardDefId]||lexemeForCard(cardInstances[id],language).pos!=='PRONOUN')] : randomizedIds;
  const witnesses = findPlayableSentences(searchIds, cardInstances, { perFrame: 4, maxCards: initialHand, maxChecks: 768, registry: language, preserveFormWeights: true });
  const availableFrames = BASIC_FRAMES.filter(frame => witnesses.some(w => w.frameId === frame));
  let candidates = availableFrames.filter(frame => !previousOpeningFrames.includes(frame));
  if (!candidates.length) candidates = availableFrames;
  const frame = focusFrame && availableFrames.includes(focusFrame) ? focusFrame : candidates.length ? pick(stream, candidates) : null;
  let eligible = witnesses.filter(w => w.frameId === frame);
  if(focusFrame==='frame.sv'&&eligible.some(w=>w.slots.length===2))eligible=eligible.filter(w=>w.slots.length===2);
  const witness = frame ? pick(stream, eligible) : null;
  let beWitness = null;
  if(tutorial){
    const beOptions=witnesses.filter(w=>w.frameId==='frame.svc.adj'&&w.slots.some(s=>lexemeForCard(cardInstances[s.cardInstanceId]).lemma==='be')&&new Set([...w.slots,...(witness?.slots??[])].map(s=>s.cardInstanceId)).size<=initialHand);
    if(!witness||!beOptions.length)throw Error('Tutorial opener needs real SV and be + adjective paths within the opening hand');
    beWitness=pick(stream,beOptions);
  }
  // A player may remove critical material at a later reward. Never secretly recreate removed cards.
  const requiredIds = [...new Set([...(witness?.slots??[]),...(beWitness?.slots??[])].map(s=>s.cardInstanceId))];
  const required = new Set(requiredIds);
  const fill = randomizedIds.filter(id => !required.has(id));
  const openingIds = [...requiredIds, ...fill.slice(0, Math.max(0, initialHand - requiredIds.length))];
  const handIds = shuffle(stream, openingIds);
  const inHand = new Set(handIds);
  const piles = { drawIds: randomizedIds.filter(id => !inHand.has(id)), handIds, sentenceSlots: [], discardIds: [] };
  assertCardConservation(activeCardIds, piles, cardInstances);
  return { ...piles, openingTrace: { ...(language.betaPolicy?{shuffleOrder:randomizedIds}:{}), policy: 'SEEDED_WITNESS_SUBSET_THEN_RANDOM_FILL', generatorVersion:GENERATOR_VERSION, startCursor, endCursor: stream.cursor, guaranteed: Boolean(witness), frameId: frame, witnessSlots: witness?.slots || [], beWitnessSlots:beWitness?.slots??[], focusFrame, reason: witness ? null : 'NO_SUPPORTED_PATH_IN_CURRENT_DECK' } };
}

/** Draw into a proposed state clone. Excess requested cards are not recorded as future credit. */
export function drawCards(piles, count, handLimit, stream, movements=null) {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(handLimit) || handLimit < 1) throw new RangeError('Invalid draw request');
  assertStream(stream);
  const actual = Math.min(count, Math.max(0, handLimit - piles.handIds.length));
  const drawn = [];
  for (let i = 0; i < actual; i += 1) {
    if (!piles.drawIds.length && piles.discardIds.length) {
      movements?.push({type:'RESHUFFLE',count:piles.discardIds.length});
      piles.drawIds = shuffle(stream, piles.discardIds);
      piles.discardIds = [];
    }
    if (!piles.drawIds.length) break;
    const id = piles.drawIds.shift();
    piles.handIds.push(id); drawn.push(id);
    if(movements){const last=movements.at(-1);if(last?.type==='DRAW')last.ids.push(id);else movements.push({type:'DRAW',ids:[id]});}
  }
  return drawn;
}

/** Validates before any mutation/RNG call. Invalid exchange leaves all input state untouched. */
export function exchangeCards(piles, selectedIds, handLimit, stream, movements=null) {
  if (!Array.isArray(selectedIds) || !selectedIds.length || new Set(selectedIds).size !== selectedIds.length ||
      selectedIds.some(id => !piles.handIds.includes(id)) || !Number.isSafeInteger(piles.exchangesRemaining) || piles.exchangesRemaining <= 0) {
    return { ok: false, reason: 'INVALID_EXCHANGE', drawnIds: [] };
  }
  if (!Number.isSafeInteger(handLimit) || handLimit < 1) return { ok: false, reason: 'INVALID_HAND_LIMIT', drawnIds: [] };
  assertStream(stream);
  const selected = new Set(selectedIds);
  piles.handIds = piles.handIds.filter(id => !selected.has(id));
  piles.discardIds = [...selectedIds].reverse().concat(piles.discardIds);
  piles.exchangesRemaining -= 1;
  movements?.push({type:'DISCARD',ids:[...selectedIds]});
  return { ok: true, drawnIds: drawCards(piles, selectedIds.length, handLimit, stream, movements) };
}

/** Remove only submitted sentence cards; unplayed hand cards stay in hand. */
export function discardSentence(piles) {
  const ids = piles.sentenceSlots.map(s => s.cardInstanceId);
  piles.discardIds = [...ids].reverse().concat(piles.discardIds);
  piles.sentenceSlots = [];
  return ids;
}
