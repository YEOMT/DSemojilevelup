import { meaningfulComboEvent } from './comboFeel.js';

export const SCORE_BEAT_MS = 295;
export const RUNE_TRAVEL_MS = 150;
const scale = [0, 2, 4, 5, 7, 9, 11, 12];

function classify(event) {
  if (event.after < event.before) return 'LOSS';
  if (event.after === event.before || ['SET', 'CLAMP_ZERO', 'FINAL'].includes(event.operation)) return 'NEUTRAL';
  if (event.phase === 'CARD_BASE') return 'CARD';
  if (event.phase === 'REGION') return 'REGION';
  return meaningfulComboEvent(event) ? event.operation : 'NEUTRAL';
}

// Unscaled lengths. A neutral receipt still reaches the log callback but only
// a real boss transition (such as breaking a veil) needs a reading beat.
function scoreBeat(event,runeIndex) {
  if (event.phase === 'BOSS') return event.after < event.before ? 480 : 360;
  if (event.before === event.after) return 0;
  if (event.phase === 'CARD_BASE') return 244;
  if (event.phase === 'COMPLETE_BONUS') return 280;
  if (event.phase === 'MAIN_FRAME') return 320;
  if (event.sourceType === 'RUNE') return runeIndex===1 ? 320 : 360;
  if (event.after < event.before) return 480;
  return SCORE_BEAT_MS;
}

/** Read the committed receipt once. No changes to its IDs, scores, RNG or ordering. */
export function buildScoreCrescendoPlan({scoreTimeline}) {
  const seen = new Set();
  let bonusCount = 0, runeIndex = 0;
  const events = scoreTimeline.map((event, eventIndex) => {
    const displayEventKey = event.eventId ? 'id:' + event.eventId : 'index:' + eventIndex;
    const duplicate = seen.has(displayEventKey);
    seen.add(displayEventKey);
    const cueKind = duplicate ? 'NEUTRAL' : classify(event);
    const bonus = cueKind === 'ADD' || cueKind === 'MULTIPLY';
    if (bonus) bonusCount++;
    if(!duplicate && event.sourceType==='RUNE' && event.after>event.before)runeIndex++;
    return {eventIndex, displayEventKey, duplicate, cueKind, bonusOrdinal: bonusCount, bonus,
      baseDurationMs: duplicate ? 0 : scoreBeat(event,runeIndex)};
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
    return {...cue, bonus, bonusCount, isLastBonus: bonus && bonusOrdinal === bonusCount, pitchSlot, leadHz, pulsePeak};
  });
}
