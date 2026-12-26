import { deepFreeze } from '../contracts.js';

export const STARTER_DECK_POLICY = 'starter.096.v1';
export const STARTER_POSITIONS = Object.freeze(['NOUN', 'PRONOUN', 'VERB', 'ADJECTIVE', 'ADVERB', 'DETERMINER', 'PREPOSITION', 'FUNCTION']);

// openingHand is the lobby preview with the starter rune. In battle only the
// equipped rune can increase baseHand, including after upgrades or replacement.
export const STARTER_DECKS = deepFreeze([
  {
    id: 'traveler', name: '여행자', english: 'Traveler', accent: '#78DFD1',
    quote: '어떤 문장으로 모험을 시작할지 직접 정하세요.',
    kit: '기본 단어 28장 · 빈 룬칸 3개',
    size: 28, baseHand: 6, openingHand: 6, discards: 4, words: [6,4,8,3,2,3,2,0],
    operations: [], connectors: [], rune: null,
    unlock: {event: 'default', threshold: 0, label: '기본 제공', instruction: '기본 제공'},
  },
  {
    id: 'herald', name: '전령', english: 'Herald', accent: '#FFBE62',
    quote: '짧고 정확한 말 한마디에 힘을 담습니다.',
    kit: '호박 룬 Lv.1 · 단어 4장 이내 위력 ×1.4',
    size: 28, baseHand: 6, openingHand: 6, discards: 3, words: [6,4,8,3,2,3,2,0],
    operations: [], connectors: [], rune: ['rune.short',1],
    unlock: {event: 'stage2Clear', threshold: 1, label: '전달의 항구 클리어', instruction: '전달의 항구를 클리어하세요.'},
  },
  {
    id: 'editor', name: '편집자', english: 'Editor', accent: '#FFA1A6',
    quote: '필요한 단어를 찾고, 버린 단어를 다시 가져오세요.',
    kit: '교환 ★1과 되찾기 각 1장 · 교환은 첫 손패 우선',
    size: 30, baseHand: 6, openingHand: 6, discards: 3, words: [6,4,8,3,2,3,2,0],
    operations: [['card.operation.exchange',1],['card.operation.retrieve',0]], connectors: [], rune: null,
    unlock: {event: 'completedContributingWords', threshold: 12, label: '인정된 단어 카드 12장 이상으로 한 문장 완성', instruction: '단어 카드 12장 이상으로 한 문장을 완성하세요.'},
  },
  {
    id: 'collector', name: '수집가', english: 'Collector', accent: '#74E8A8',
    quote: '풍성한 단어 속에서 뜻밖의 조합을 발견하세요.',
    kit: '금빛 룬 Lv.1 · 단어 10장과 보급 2장 추가',
    size: 40, baseHand: 6, openingHand: 8, discards: 4, words: [8,5,11,4,3,4,3,0],
    operations: [['card.operation.supply',0],['card.operation.supply',0]], connectors: [], rune: ['rune.openingHand',1],
    unlock: {event: 'ownedPermanentCards', threshold: 40, label: '한 원정에서 영구 카드 40장 동시 보유', instruction: '한 원정에서 영구 카드 40장을 동시에 보유하세요.'},
  },
  {
    id: 'storyteller', name: '이야기꾼', english: 'Storyteller', accent: '#C7ACFF',
    quote: '적은 단어로도 수많은 이야기를 만들어 낼 수 있습니다.',
    kit: '형용사 4장 · 부사 3장 · and와 because 각 1장',
    size: 24, baseHand: 6, openingHand: 6, discards: 4, words: [3,3,6,4,3,2,1,2],
    operations: [], connectors: ['card.and', 'card.because'], rune: null,
    unlock: {event: 'finalPower', threshold: 2000, label: '한 번의 공격으로 최종 위력 2,000 이상', instruction: '한 번의 공격으로 최종 위력 2,000을 달성하세요.'},
  },
]);

export const starterDeckById = id => STARTER_DECKS.find(deck => deck.id === id);

export function starterRunes(starterDeckId) {
  const { rune } = starterDeckById(starterDeckId);
  const runes = { orderedInstanceIds: [], instances: {}, slotLimit: 3 };
  if (rune) {
    const [runeId, level] = rune;
    const instanceId = `starter.${runeId}`;
    runes.orderedInstanceIds.push(instanceId);
    runes.instances[instanceId] = { instanceId, runeId, level };
  }
  return runes;
}
