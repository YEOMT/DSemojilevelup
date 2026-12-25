import {validateVocabularyPolicy} from '../data/vocabularyPolicy.js';
import {validateWordPolishPolicy} from '../data/wordPolishPolicy.js';
import {validateClauseThreadsRun} from './clauseThreadsState.js';
import {validateCommaTool} from './commaTool.js';
import {validateFinaleRun} from './finaleState.js';
import {validateForesightRun} from '../engine/foresight.js';
import {validateLibraryTurnEnds} from '../engine/libraryTurnEnd.js';
import {validateDualRelativeSeal} from '../engine/dualRelativeSeal.js';
import {validateEmberScale} from '../engine/emberScaleShield.js';
import {hasSkyCampaign} from '../data/campaignFeatures.js';
import {validateTurnHandSeal} from './turnHandSeal.js';
import {validateOperationHistory} from './operationHistory.js';
import {cardDefinition,cardKind,maxPolish} from '../data/cardCatalog.js';
import { assertRng } from './rng.js';
import {validateTimeGolem} from '../engine/timeGolem.js';
import {supportReserve} from './bossSupport.js';
import {validateTemporaryCards} from './temporaryCards.js';
import {validateFrostCrystalLock} from '../engine/frostCrystalLock.js';

const assert = (condition, message) => { if (!condition) throw new Error(`State invariant: ${message}`); };
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;

/** Verify the physical-card partition. Read only; safe to call before committing state. */
export function assertCardConservation(activeCardIds, piles, cardInstances) {
  assert(Array.isArray(activeCardIds), 'activeCardIds must be an array');
  assert(new Set(activeCardIds).size === activeCardIds.length, 'duplicate active card ID');
  const ids = [...supportReserve(piles),...piles.drawIds, ...piles.handIds, ...piles.sentenceSlots.map(slot => slot.cardInstanceId), ...piles.discardIds,...(piles.exhaustedIds??[]),...(piles.shatteredTemporaryIds??[])];
  const temporary=piles.temporaryCardIds??[];assert(!temporary.some(id=>activeCardIds.includes(id)),'temporary card permanently owned');
  assert(ids.length === activeCardIds.length+temporary.length, 'pile count differs from active deck and temporary supply');
  assert(new Set(ids).size === ids.length, 'card occurs in more than one pile');
  const active = new Set([...activeCardIds,...temporary]);
  assert(ids.every(id => typeof id === 'string' && active.has(id)), 'unknown card in pile');
  if (cardInstances) {
    for (const id of active) {
      assert(cardInstances[id]?.instanceId === id, `missing instance ${id}`);
    }
  }
  return true;
}

/** Pile and resource constraints, independent of DOM and animation state. */
export function assertCombatInvariants(activeCardIds, combat, cardInstances) {
  assertCardConservation(activeCardIds, combat, cardInstances);
  const rules = combat.rulesSnapshot || {};
  assert(combat.handIds.length <= (rules.handLimit ?? 10), 'hand exceeds limit');
  assert(combat.sentenceSlots.length <= (rules.sentenceLimit ?? 16), 'sentence exceeds limit');
  if (combat.turnsRemaining !== undefined) assert(nonnegative(combat.turnsRemaining), 'invalid remaining turns');
  if (combat.exchangesRemaining !== undefined) assert(nonnegative(combat.exchangesRemaining), 'invalid remaining exchanges');
  const hp = combat.enemyState?.hp ?? combat.enemyState?.hpRemaining;
  if (hp !== undefined) assert(nonnegative(hp), 'invalid enemy HP');
  if(combat.enemyState?.bossMechanic?.id==='DUAL_RELATIVE_SEAL')validateDualRelativeSeal(combat.enemyState);
  if(combat.enemyState?.bossMechanic?.id==='EMBER_SCALE_SHIELD')validateEmberScale(combat.enemyState);
  if(combat.enemyState?.bossMechanic?.id==='TIME_GOLEM')validateTimeGolem(combat.enemyState);
  if(combat.enemyState?.bossMechanic?.id==='FROST_CRYSTAL_LOCK')validateFrostCrystalLock(combat.enemyState);
  return true;
}

/** Validation shared by RunController and storage. Optional registry strengthens foreign-ID checks. */
export function assertRunInvariants(run, registry) {
  assert(run && typeof run === 'object', 'run must be an object');
  assert(typeof run.runId === 'string' && run.runId.length > 0, 'missing run ID');
  assert(nonnegative(run.revision), 'invalid revision');
  assert(Array.isArray(run.activeCardIds), 'missing active deck');
  assert(new Set(run.activeCardIds).size === run.activeCardIds.length, 'duplicate active card ID');
  assert(run.cardInstances && typeof run.cardInstances === 'object', 'missing card instances');
  for (const id of run.activeCardIds) {
    const card = run.cardInstances[id];
    assert(cardKind(card,run)!=='OBSTACLE','obstacle permanently owned');
    assert(card?.instanceId === id, `missing card ${id}`);
    assert(typeof card.cardDefId === 'string', 'missing card definition');
    assert(nonnegative(card.polishLevel) && card.polishLevel <= maxPolish(card,run), 'invalid polish level');
    assert(card.specialEffectId === null || card.specialEffectId === undefined, 'unsupported special card effect');
    if (registry) assert(Boolean(cardDefinition(card,run)), 'unknown card definition');
  }
  validateVocabularyPolicy(run);validateWordPolishPolicy(run);
  validateFinaleRun(run,{verifyWitnesses:false});
  validateClauseThreadsRun(run);validateCommaTool(run);validateTemporaryCards(run);validateLibraryTurnEnds(run);validateForesightRun(run);
  if (run.combat) {assertCombatInvariants(run.activeCardIds, run.combat, run.cardInstances);assertCardTypes(run);validateOperationHistory(run);validateTurnHandSeal(run);}
  if (run.economy) assert(nonnegative(run.economy.gold), 'invalid gold');
  if (run.rng) assertRng(run.rng);
  return true;
}

/** Result form is convenient for safely rejecting corrupt stored state without modifying it. */
export function validateRunState(run, registry) {
  try { assertRunInvariants(run, registry); return { valid: true, errors: [] }; }
  catch (error) { return { valid: false, errors: [error.message] }; }
}

/** Shared persisted/live type boundary. Missing legacy exhaustion is read as empty. */
export function assertCardTypes(run){
 const c=run.combat;if(!c)return true;
 assert((c.exhaustedIds??[]).length===0||hasSkyCampaign(run),'legacy exhausted cards');
 for(const slot of c.sentenceSlots)assert(cardKind(run.cardInstances[slot.cardInstanceId],run)==='WORD','operation on sentence board');
 for(const id of c.exhaustedIds??[])assert(cardKind(run.cardInstances[id],run)==='OPERATION','word in exhausted pile');
 for(const card of Object.values(run.cardInstances))if(cardKind(card,run)==='OPERATION')assert(card.polishLevel>=0&&card.polishLevel<=maxPolish(card,run)&&card.specialEffectId===null,'enhanced operation');
 return true;
}
