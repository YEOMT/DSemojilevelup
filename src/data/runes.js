import {NEW_POLISH_RUNES} from './polish0101Runes.js';
// Implemented v0.1 values from the supplied handoff. Future systems remain metadata only.
const deepFreeze = (value) => { Object.values(value).forEach((item) => { if (item && typeof item === "object") deepFreeze(item); }); return Object.freeze(value); };
export const LEGACY_RUNES = deepFreeze([
  {
    "id": "rune.short",
    "nameKo": "호박 룬",
    "group": "GRAMMAR",
    "rarity": "COMMON",
    "conditionDescriptionKo": "핵심 문장 구조가 성립하고 사용한 단어 카드가 4장 이하",
    "operation": "MULTIPLY_SCORE",
    "levelValues": [
      {
        "num": 5,
        "den": 4
      },
      {
        "num": 3,
        "den": 2
      },
      {
        "num": 7,
        "den": 4
      }
    ],
    "scope": "ONCE_PER_ATTACK",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "4장 이하 공격",
    "unlockRuleId": "unlock.rune.short",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#edb751"
  },
  {
    "id": "rune.sv",
    "nameKo": "루비 룬",
    "group": "GRAMMAR",
    "rarity": "COMMON",
    "conditionDescriptionKo": "주절이 1형식",
    "operation": "MULTIPLY_SCORE",
    "levelValues": [
      {
        "num": 7,
        "den": 5
      },
      {
        "num": 9,
        "den": 5
      },
      {
        "num": 11,
        "den": 5
      }
    ],
    "scope": "ONCE_PER_ATTACK",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "주절 1형식",
    "unlockRuleId": "unlock.rune.sv",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#ea616f"
  },
  {
    "id": "rune.svc",
    "nameKo": "사파이어 룬",
    "group": "GRAMMAR",
    "rarity": "COMMON",
    "conditionDescriptionKo": "주절이 2형식",
    "operation": "MULTIPLY_SCORE",
    "levelValues": [
      {
        "num": 7,
        "den": 5
      },
      {
        "num": 9,
        "den": 5
      },
      {
        "num": 11,
        "den": 5
      }
    ],
    "scope": "ONCE_PER_ATTACK",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "주절 2형식",
    "unlockRuleId": "unlock.rune.svc",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#69a8e6"
  },
  {
    "id": "rune.svo",
    "nameKo": "에메랄드 룬",
    "group": "GRAMMAR",
    "rarity": "COMMON",
    "conditionDescriptionKo": "주절이 3형식",
    "operation": "MULTIPLY_SCORE",
    "levelValues": [
      {
        "num": 7,
        "den": 5
      },
      {
        "num": 9,
        "den": 5
      },
      {
        "num": 11,
        "den": 5
      }
    ],
    "scope": "ONCE_PER_ATTACK",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "주절 3형식",
    "unlockRuleId": "unlock.rune.svo",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#68c4a0"
  },
  {
    "id": "rune.perfectSentence",
    "nameKo": "수정 룬",
    "group": "CARD",
    "rarity": "COMMON",
    "conditionDescriptionKo": "전체 제출 문장이 정상이고 정확성 오류가 없음",
    "operation": "ADD_SCORE",
    "levelValues": [
      20,
      35,
      50
    ],
    "scope": "ONCE_PER_ATTACK",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "오류 없는 문장",
    "unlockRuleId": "unlock.rune.perfectSentence",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#b7e4e5"
  },
  {
    "id": "rune.adverbs",
    "nameKo": "비취 룬",
    "group": "CARD",
    "rarity": "COMMON",
    "conditionDescriptionKo": "정상적으로 수식 역할을 수행한 서로 다른 부사 카드 각각",
    "operation": "ADD_SCORE",
    "levelValues": [
      5,
      8,
      12
    ],
    "scope": "PER_VALID_ADVERB_CARD",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "유효한 부사 카드별 덧셈",
    "unlockRuleId": "unlock.rune.adverbs",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#83c5a2"
  },
  {
    "id": "rune.polished",
    "nameKo": "철 룬",
    "group": "CARD",
    "rarity": "COMMON",
    "conditionDescriptionKo": "연마 단계가 1 이상인 사용 카드 각각; 같은 카드는 단계 수와 무관하게 한 번",
    "operation": "ADD_SCORE",
    "levelValues": [
      5,
      8,
      12
    ],
    "scope": "PER_POLISHED_CARD",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "연마 카드별 덧셈",
    "unlockRuleId": "unlock.rune.polished",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#adb4c2"
  },
  {
    "id": "rune.openingHand",
    "nameKo": "금빛 룬",
    "group": "UTILITY",
    "rarity": "COMMON",
    "conditionDescriptionKo": "전투 시작 손패에만 적용",
    "operation": "ADD_INITIAL_HAND",
    "levelValues": [
      2,
      3,
      4
    ],
    "scope": "AT_BATTLE_RULES_SNAPSHOT",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "시작 손패",
    "unlockRuleId": "unlock.rune.openingHand",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#f3d779"
  },
  {
    "id": "rune.handSize",
    "nameKo": "옥 룬",
    "group": "UTILITY",
    "rarity": "COMMON",
    "conditionDescriptionKo": "손패 한도에 적용",
    "operation": "ADD_HAND_LIMIT",
    "levelValues": [
      2,
      3,
      4
    ],
    "scope": "AT_BATTLE_RULES_SNAPSHOT",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "손패 한도",
    "unlockRuleId": "unlock.rune.handSize",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#9cce8c"
  },
  {
    "id": "rune.discards",
    "nameKo": "구리 룬",
    "group": "UTILITY",
    "rarity": "UNCOMMON",
    "conditionDescriptionKo": "전투당 교환 행동 횟수에 적용",
    "operation": "ADD_DISCARD_ACTIONS",
    "levelValues": [
      1,
      2,
      3
    ],
    "scope": "AT_BATTLE_RULES_SNAPSHOT",
    "maxMatchesPerAttack": null,
    "displayEffectSummaryKo": "교환 횟수",
    "unlockRuleId": "unlock.rune.discards",
    "unlockTextKo": "처음부터",
    "firstRuneBasicPoolEligible": true,
    "runtimeReady": true,
    "color": "#d7976b"
  },
  {
    id:'rune.svoo',nameKo:'토파즈 룬',group:'GRAMMAR',rarity:'UNCOMMON',
    conditionDescriptionKo:'주절이 4형식',operation:'MULTIPLY_SCORE',
    levelValues:[{num:3,den:2},{num:2,den:1},{num:5,den:2}],
    scope:'ONCE_PER_ATTACK',maxMatchesPerAttack:null,displayEffectSummaryKo:'주절 4형식',
    unlockRuleId:'unlock.rune.svoo',unlockTextKo:'시작의 초원 완료',firstRuneBasicPoolEligible:false,runtimeReady:true,color:'#edac38',
  }
]);
const frameValues=[{num:8,den:5},{num:11,den:5},{num:14,den:5}];
export const RUNES=deepFreeze([...LEGACY_RUNES.map(r=>({...r,levelValues:['rune.sv','rune.svc','rune.svo'].includes(r.id)?frameValues:r.id==='rune.svoo'?[{num:17,den:10},{num:12,den:5},{num:16,den:5}]:r.id==='rune.short'?[{num:7,den:5},{num:9,den:5},{num:12,den:5}]:r.levelValues})),
 {id:'rune.longSentence',nameKo:'운석 룬',group:'GRAMMAR',rarity:'UNCOMMON',conditionDescriptionKo:'문장에 기여한 실제 카드 5~9장 / 10~16장',operation:'MULTIPLY_SCORE',levelValues:[{short:{num:2,den:1},long:{num:3,den:1}},{short:{num:9,den:4},long:{num:7,den:2}},{short:{num:5,den:2},long:{num:4,den:1}}],scope:'ONCE_PER_ATTACK',maxMatchesPerAttack:1,displayEffectSummaryKo:'유효 카드 5~9장 / 10~16장',unlockRuleId:'unlock.rune.longSentence',unlockTextKo:'처음부터',firstRuneBasicPoolEligible:false,runtimeReady:true,color:'#c3a2f2',introducedVersion:'0.3.0'}]);
export const POLISH_RUNES=deepFreeze(RUNES.map(r=>r.id==='rune.longSentence'?{...r,levelValues:[{short:{num:9,den:5},long:{num:12,den:5}},{short:{num:11,den:5},long:{num:14,den:5}},{short:{num:13,den:5},long:{num:16,den:5}}]}:r));
export const LIBRARY_RUNES=deepFreeze(POLISH_RUNES.map(r=>r.id==='rune.longSentence'?{...r,nameKo:'다이아몬드 룬',rarity:'RARE',color:'#ccecf6'}:r));
export const PATCH0101_RUNES=deepFreeze([...LIBRARY_RUNES,...NEW_POLISH_RUNES]);
const RECOVERY_RUNES=deepFreeze(PATCH0101_RUNES.map(r=>r.id==='rune.longSentence'?{...r,conditionDescriptionKo:r.conditionDescriptionKo.replace('10~16','10~24'),displayEffectSummaryKo:r.displayEffectSummaryKo.replace('10~16','10~24')}:r));
import {hasBalance099,isBeta} from './betaPolicy.js';
const betaRunes=deepFreeze([...RECOVERY_RUNES,
 ...[['taaffeite','타파이트 룬','RARE','ADD_TURN_LIMIT',[1,1,2],'최대 턴 증가 · Lv.2부터 승리 +1골드','#d694fa'],
     ['malachite','공작석 룬','UNCOMMON','ADD_TURN_DRAW',[1,2,3],'매 턴 뽑기 증가','#66e8b6']]
 .map(([key,nameKo,rarity,operation,levelValues,conditionDescriptionKo,color])=>({
  id:'rune.'+key,nameKo,rarity,operation,levelValues,conditionDescriptionKo,color,group:'UTILITY',
  displayEffectSummaryKo:conditionDescriptionKo,scope:'COMBAT_RULE',maxMatchesPerAttack:0,
  unlockRuleId:'unlock.rune.'+key,unlockTextKo:'처음부터',firstRuneBasicPoolEligible:false,
  runtimeReady:true,introducedVersion:'0.90.0'}))
]);
// Preserve the 24-rune definitions used by saved expeditions, including
// their level curves, unlock text and reward order.
function ratio(percent){
  let a=percent,b=100;
  while(b)[a,b]=[b,a%b];
  return {num:percent/a,den:100/a};
}
const tiers=rows=>rows.map(row=>row.map(ratio));
const changedValues={
 adverbs:[15,35,80],perfectSentence:[30,60,110],
 svoo:[170,240,360].map(ratio),svoc:[170,240,360].map(ratio),
 presentPerfect:[160,210,270].map(ratio),gerund:[165,190,225].map(ratio),
 infinitive:[145,210,290].map(ratio),
 clauseLink:tiers([[150,180,210],[200,230,260],[250,280,310]])
};
const newConditions={
 presentPerfect:'현재완료 또는 현재완료진행을 사용하면',
 clauseLink:'주어와 동사가 있는 절을 연결하면',
 relative:'관계대명사나 관계부사로 명사를 꾸미면',
 unrealPresent:'가정법·과거완료·분사구문 중 하나를 사용하면',
 roseQuartz:'형용사로 사용한 카드 한 장마다',
 moonstone:'분사구문을 사용하면',
 pinkDiamond:'서로 다른 고급 문법을 조합하면'
};
const scoreRunes=[
 {id:'rune.roseQuartz',nameKo:'장미석 룬',rarity:'COMMON',group:'CARD',color:'#F09A96',
  operation:'ADD_SCORE',levelValues:[12,28,60],scope:'PER_VALID_ADJECTIVE_CARD',maxMatchesPerAttack:null},
 {id:'rune.moonstone',nameKo:'월장석 룬',rarity:'UNCOMMON',group:'GRAMMAR',color:'#91B8FF',
  operation:'MULTIPLY_SCORE',levelValues:[150,190,235].map(ratio)},
 {id:'rune.pinkDiamond',nameKo:'핑크다이아몬드 룬',rarity:'RARE',group:'GRAMMAR',color:'#FE429D',
  operation:'MULTIPLY_SCORE',levelValues:tiers([[150,200,250],[190,245,295],[240,300,350]])}
].map(r=>({scope:'ONCE_PER_ATTACK',maxMatchesPerAttack:1,firstRuneBasicPoolEligible:false,
 runtimeReady:true,introducedVersion:'0.90.9',unlockRuleId:'unlock.'+r.id,...r}));
const balanceRunes=deepFreeze([...betaRunes,...scoreRunes].map(r=>{
 const key=r.id.slice(5),condition=newConditions[key];
 return {...r,unlockTextKo:'처음부터',levelValues:changedValues[key]??r.levelValues,
   ...(condition?{conditionDescriptionKo:condition,displayEffectSummaryKo:condition,conditionKo:condition}:{}),
   ...(key==='clauseLink'?{countUnit:'절'}:key==='pinkDiamond'?{countUnit:'종'}:{})};
}));
export const runesForVersion=value=>hasBalance099(value)?balanceRunes:isBeta(value)?betaRunes:legacyRunes(value?.version??value);

export function describeCountTiers(definition,values){
 return values.map(({num,den},i)=>(i+2)+definition.countUnit+(i===2?' 이상':'')+' ×'+num/den).join(' · ');
}
const legacyRunes=version=>['0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?RECOVERY_RUNES:['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?PATCH0101_RUNES:['0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?LIBRARY_RUNES:['0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?POLISH_RUNES:['0.3.0','0.4.0','0.5.0','0.5.1','0.6.0'].includes(version)?RUNES:LEGACY_RUNES;
export const runeForVersion=(id,version)=>runesForVersion(version).find(r=>r.id===id)??null;
export const RUNE_BY_ID = Object.freeze(Object.fromEntries(RUNES.map(rune => [rune.id, rune])));
export const ACTIVE_RUNE_IDS = Object.freeze(RUNES.map(rune => rune.id));
export const RUNE_SLOT_LIMIT = 3;
export const RUNE_MAX_LEVEL = 3;
export const RUNE_VERSION = "runes.0.2.0";
export function getRuneDefinition(id) { return RUNE_BY_ID[id] ?? null; }
export const BASIC_RUNE_IDS=Object.freeze(RUNES.filter(r=>r.firstRuneBasicPoolEligible).map(r=>r.id));
/** Eligibility is frozen into this run; later profile unlocks do not rewrite its pools. */
export function eligibleRuneDefinitions(run) {
 const unlocked=new Set([...(run?.eligibility?.runStartUnlockBaseline??[]),...(run?.eligibility?.runOwnUnlocks??[])]);
 return runesForVersion(run).filter(r=>r.runtimeReady&&(['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)||r.id!=='rune.svoo'||['0.2.0','0.2.1','0.2.2','0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)&&unlocked.has(r.id)));
}
