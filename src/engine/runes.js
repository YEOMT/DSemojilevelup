import {bossRulesFor,isBattlePolicy} from '../data/bossPolicy.js';
import {hasBalance099} from '../data/betaPolicy.js';
import {buildRuneEvidence} from './runeEvidence.js';
import {STARTER_DECK_POLICY,starterDeckById} from '../data/starterDecks.js';
import {hasStructure} from './clauseCredit.js';
import {completeWordStructure} from './punctuation.js';
import { COMBAT_BALANCE, scoreBalanceForVersion } from '../data/balance.js';
import { describeCountTiers, runeForVersion, RUNE_MAX_LEVEL, RUNE_SLOT_LIMIT, RUNE_VERSION } from '../data/runes.js';
import { safeInteger, addSafe, scoreEvent } from './numeric.js';
import { attackableAnalysis, normalizedHits, mainFrameHit, validateCardScoringSnapshot } from './scoring.js';

/** An ordered, validated copy: reading a rune never mutates its instance or grants a resource. */
export function validateEquippedRunes(equippedRunes = [], {version=null,policy=version,slotLimit=['0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?4:RUNE_SLOT_LIMIT}={}) {
  if (!Array.isArray(equippedRunes) || equippedRunes.length > slotLimit) throw new RangeError('Rune slot limit exceeded');
  const seen = new Set();
  return equippedRunes.map((rune, index) => {
    const runeId = rune.runeId ?? rune.id;
    if (!runeForVersion(runeId,policy)?.runtimeReady || seen.has(runeId)) throw new TypeError(`Inactive or duplicate equipped rune: ${runeId}`);
    seen.add(runeId);
    const level = safeInteger(rune.level ?? 1, 'rune level', { min: 1 });
    if (level > RUNE_MAX_LEVEL) throw new RangeError('Maximum rune level is 3');
    return { instanceId: rune.instanceId ?? `runeInstance.${index}.${runeId}`, runeId, level };
  });
}

/**
 * Called at encounter entry only. The controller stores this snapshot and grants its resources once.
 * Reordering a rune later has no effect on that saved snapshot.
 * @param {object} base @param {string|object} character @param {number} difficulty @param {object[]} equippedRunes
 */
export function deriveCombatRules(base = COMBAT_BALANCE, character = 'traveler', difficulty = 1, equippedRunes = [], {version=null,policy=version,slotLimit}={}) {
  if ((typeof character === 'object' ? character?.id : character) !== 'traveler' || (difficulty !== 1 && !(difficulty===2 && isBattlePolicy(policy?.config?.bossPolicy))))
    throw new RangeError('Unsupported traveler or difficulty');
  const rules = { ...base };
  if (policy?.tutorialSession?.active) {
    rules.discardActions = 1;
  } else if (policy?.config?.starterDeckPolicy === STARTER_DECK_POLICY) {
    const deck = starterDeckById(policy.config.starterDeckId);
    if (!deck) throw new RangeError('Unknown starter deck');
    rules.startingDeckSize = deck.size;
    rules.initialHand = deck.baseHand;
    rules.discardActions = deck.discards;
  }
  const bossRules = bossRulesFor(policy?.config, policy?.progress?.battleNumber);
  if (bossRules) {
    if (bossRules.difficulty !== difficulty) throw new RangeError('Difficulty mismatch');
    rules.bossRules = bossRules;
  }
  for (const key of ['initialHand', 'handLimit', 'turnDraw', 'discardActions', 'turnLimit', 'sentenceLimit']) safeInteger(rules[key], key, { min: 0 });
  for (const rune of validateEquippedRunes(equippedRunes,{version,policy,slotLimit})) {
    const definition = runeForVersion(rune.runeId,policy);
    const property = { ADD_TURN_LIMIT:'turnLimit', ADD_TURN_DRAW:'turnDraw', ADD_INITIAL_HAND: 'initialHand', ADD_HAND_LIMIT: 'handLimit', ADD_DISCARD_ACTIONS: 'discardActions' }[definition.operation];
    if (property==='turnLimit'){
      rules.taaffeiteExtraTurns=definition.levelValues[rune.level-1];
      rules.taaffeiteVictoryGold=rune.level>=2?1:0;
    }
    if (property) rules[property] = addSafe(rules[property], definition.levelValues[rune.level - 1]);
  }
  // Opening-hand expansion is still subject to the resulting hand limit.
  rules.initialHand = Math.min(rules.initialHand, rules.handLimit);
  return Object.freeze(rules);
}

/** Apply attack runes strictly in their stored slot order. Utility runes never fire here. */
export function applyRunes(analysis, scoreResult, equippedRunes, cards, { attackId = 'attack.sandbox',version=analysis.grammarVersion,runeEvidence={} } = {}) {
  if (!attackableAnalysis(analysis)) throw new TypeError('Unsupported analysis cannot trigger runes');
  const current=hasBalance099(analysis);
  if(current&&!runeEvidence['rune.roseQuartz'])runeEvidence=buildRuneEvidence(analysis);
  const policy=analysis.betaPolicy||current?analysis:version;
  const runeSnapshot = validateEquippedRunes(equippedRunes,{version,policy});
  const scoringCards = validateCardScoringSnapshot(cards,scoreBalanceForVersion(version));
  const contributionIds = new Set(scoreResult.contributingCardIds);
  const frameHit = mainFrameHit(analysis);
  const allHits = normalizedHits(analysis);
  const runeEvents = [];
  let score = safeInteger(scoreResult.preRuneScore, 'preRuneScore', { min: 0 });
  const emit = (rune, definition, operand, cardIds, evidenceRefs = [], ordinal=1, count=1) => {
    const evidence=runeEvidence[rune.runeId];
    const operation = definition.operation === 'MULTIPLY_SCORE' ? 'MULTIPLY' : 'ADD';
    const amount = operation === 'MULTIPLY' ? `×${operand.num / operand.den}` : `+${operand}`;
    const event = scoreEvent({ attackId, index: scoreResult.events.length + runeEvents.length, phase: 'RUNES', sourceType: 'RUNE',
      sourceId: rune.runeId, runeInstanceId: rune.instanceId, runeLevel: rune.level, ...(['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?{runeRarity:definition.rarity}:{}), labelKo: `${definition.nameKo} ${amount}`,
      operation, operand, before: score, evidenceRefs, highlightCardIds: cardIds,
      ...(current?{runeCount:evidence?.count??count,runeOrdinal:ordinal,runeReason:evidence?.reason??definition.scope,
        ...(evidence?.families?{runeFamilies:evidence.families,runeFamilyCards:evidence.familyCards}:{}),
        ...(evidence?.mainCardIds?{runeMainCardIds:evidence.mainCardIds}:{})}:{}) });
    runeEvents.push(event); score = event.after;
  };
  for (const rune of runeSnapshot) {
    const definition = runeForVersion(rune.runeId,policy);
    const value = definition.levelValues[rune.level - 1];
    if (definition.group === 'UTILITY'||!hasStructure(analysis.credit)) continue;
    if(current&&runeEvidence[rune.runeId]){
      const evidence=runeEvidence[rune.runeId];
      if(!evidence.eligible)continue;
      if(evidence.matches){
        const active=evidence.matches.filter(row=>row.cardIds.every(id=>contributionIds.has(id)));
        active.forEach((row,i)=>emit(rune,definition,value,row.cardIds,[row.id],i+1));
      }else if(evidence.cardIds.every(id=>contributionIds.has(id))){
        const factor=Array.isArray(value)?value[Math.min(4,evidence.count)-2]:value;
        emit(rune,definition,factor,evidence.cardIds,evidence.evidenceRefs);
      }
      continue;
    }
    if(definition.introducedVersion==='0.10.1'){const evidence=runeEvidence[rune.runeId];if(evidence?.eligible&&(!analysis.credit||evidence.cardIds.every(id=>contributionIds.has(id))))emit(rune,definition,value,evidence.cardIds,evidence.evidenceRefs);continue;}
    const matchingFrame = { 'rune.sv': 'FRAME.SV', 'rune.svc': 'FRAME.SVC', 'rune.svo': 'FRAME.SVO', 'rune.svoo':'FRAME.SVOO' }[rune.runeId];
    if (matchingFrame && frameHit?.tag === matchingFrame) emit(rune, definition, value, frameHit.cardIds, [frameHit.id]);
    else if (rune.runeId === 'rune.short' && scoringCards.length <= 4) emit(rune, definition, value,
      analysis.credit?[...contributionIds]:scoringCards.map((card) => card.instanceId), frameHit?[frameHit.id]:[],1,scoringCards.length);
    else if(rune.runeId==='rune.longSentence'&&contributionIds.size>=5)emit(rune,definition,contributionIds.size>=10?value.long:value.short,[...contributionIds],analysis.grammarHits.map(h=>h.id),1,contributionIds.size);
    else if (rune.runeId === 'rune.perfectSentence' && completeWordStructure(analysis) && !scoreResult.excludedCardIds.length)
      emit(rune, definition, value, [...contributionIds], frameHit?[frameHit.id]:[]);
    else if (rune.runeId === 'rune.adverbs') {
      const seen = new Set();
      for (const hit of allHits.filter((entry) => entry.tag === 'MODIFIER.ADVERB')) {
        for (const id of hit.modifierCardIds ?? hit.cardIds ?? []) {
          if (seen.has(id) || !contributionIds.has(id)) continue;
          seen.add(id); emit(rune, definition, value, [id], [hit.id]);
        }
      }
    } else if (rune.runeId === 'rune.polished') {
      const active=scoringCards.filter(card=>card.polishLevel>=1&&contributionIds.has(card.instanceId));
      active.forEach((card,i)=>emit(rune,definition,value,[card.instanceId],[card.instanceId],i+1,active.length));
    }
  }
  return { schemaVersion: 1, runeVersion: ['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?'runes.0.10.1':['0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?'runes.0.6.1':RUNE_VERSION, runeSnapshot, postRuneScore: score, runeEvents, events: runeEvents };
}

/** Shared tooltip formatter derived from the same values used in the engine. */
export function describeRune(runeId, level = 1, version='0.3.0') {
  const definition = runeForVersion(runeId,version);
  if (!definition || !Number.isInteger(level) || level < 1 || level > 3) return '후속 버전';
  const value = definition.levelValues[level - 1];
  if(definition.countUnit)return definition.displayEffectSummaryKo+' '+describeCountTiers(definition,value);
  if(runeId==='rune.longSentence')return `유효 카드 5~9장 ×${value.short.num/value.short.den} / 10~${['0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version?.version??version)?24:16}장 ×${value.long.num/value.long.den}`;
  return `${definition.displayEffectSummaryKo} ${typeof value === 'object' ? `×${value.num / value.den}` : `+${value}`}`;
}
