import { meaningfulComboEvent } from './comboFeel.js';

export const SCORE_BEAT_MS = 260;
export const RUNE_TRAVEL_MS = 150;
const scale = [0, 2, 4, 5, 7, 9, 11, 12];

function classify(event) {
  if (event.after < event.before) return 'LOSS';
  if (event.after === event.before || ['SET', 'CLAMP_ZERO', 'FINAL'].includes(event.operation)) return 'NEUTRAL';
  if (event.phase === 'CARD_BASE') return 'CARD';
  if (event.phase === 'REGION') return 'REGION';
  return meaningfulComboEvent(event) ? event.operation : 'NEUTRAL';
}

// Normal speed gives words, frame and later bonuses distinct reading times.
// Faster modes retain their original uniform beat (scaled once by the timeline).
function scoreBeat(event,speed) {
  if (speed !== 1) return SCORE_BEAT_MS;
  if (event.phase === 'CARD_BASE') return 273;
  if (event.phase === 'MAIN_FRAME') return 286;
  return event.sourceType === 'RUNE' || event.sourceType === 'GRAMMAR' ? 296 : 286;
}

/** Read the committed receipt once. No changes to its IDs, scores, RNG or ordering. */
export function buildScoreCrescendoPlan({scoreTimeline},speed=1) {
  const seen = new Set();
  let bonusCount = 0;
  const events = scoreTimeline.map((event, eventIndex) => {
    const displayEventKey = event.eventId ? 'id:' + event.eventId : 'index:' + eventIndex;
    const duplicate = seen.has(displayEventKey);
    seen.add(displayEventKey);
    const cueKind = duplicate ? 'NEUTRAL' : classify(event);
    const bonus = cueKind === 'ADD' || cueKind === 'MULTIPLY';
    if (bonus) bonusCount++;
    return {eventIndex, displayEventKey, duplicate, cueKind, bonusOrdinal: bonusCount, bonus};
  });

  return events.map(({bonus, ...cue}) => {
    const {cueKind, bonusOrdinal, eventIndex} = cue;
    const slot = bonusCount <= scale.length ? bonusOrdinal - 1
      : Math.round((bonusOrdinal - 1) * (scale.length - 1) / (bonusCount - 1));
    const pitched = bonus || cueKind === 'REGION';
    const pitchSlot = pitched && bonusOrdinal ? slot : null;
    const leadHz = pitchSlot === null ? null : 440 * 2 ** (scale[pitchSlot] / 12);
    const progress = bonusOrdinal ? slot / (scale.length - 1) : 0;
    const pulsePeak = cueKind === 'MULTIPLY' ? 1.10 + .06 * progress
      : cueKind === 'ADD' ? 1.07 + .02 * progress
      : cueKind === 'CARD' ? 1.035 : cueKind === 'REGION' ? 1.05 : 1;
    return {...cue, bonus, bonusCount, isLastBonus: bonus && bonusOrdinal === bonusCount, pitchSlot, leadHz, pulsePeak, baseDurationMs:scoreBeat(scoreTimeline[eventIndex],speed)};
  });
}
