import {runeFeel} from '../engine/comboFeel.js';
/** Presentation palette/motifs only. Rarity and level come from the frozen event. */
const entries=[
 ['short','호박 룬','#FF912E','#FFE0A0','square','gather','gem'],
 ['sv','루비 룬','#FF3E59','#FFA4B6','line','straight','gem'],
 ['svc','사파이어 룬','#3879FF','#9ACCFF','triangle','arc','gem'],
 ['svo','에메랄드 룬','#0CDE8A','#A0FFD2','arrow','straight','gem'],
 ['perfectSentence','수정 룬','#B7FDFF','#F8FFFF','check','halo','glass'],
 ['adverbs','비취 룬','#8BDE73','#D6FFBC','wind','wave','air'],
 ['polished','철 룬','#99B2D0','#E1EFFF','spark','straight','metal'],
 ['openingHand','금빛 룬','#FFDC45','#FFF4B6','cards','fan','resource'],
 ['handSize','옥 룬','#A1E64C','#EAFFB2','expand','halo','resource'],
 ['discards','구리 룬','#E7834A','#FFD1AD','rotate','arc','resource'],
 ['svoo','토파즈 룬','#FFB21E','#FFF3A2','fork','split','gem'],
 ['longSentence','다이아몬드 룬','#51DBFF','#F1FDFF','crystal','chain','glass'],
 ['past','화석 룬','#D19B5C','#FFE5BE','spiral','arc','metal'],
 ['progressive','석영 룬','#C399FF','#F0DDFF','flow','wave','air'],
 ['svoc','가넷 룬','#ED316D','#FF9CC8','diamond','arc','gem'],
 ['presentPerfect','백금 룬','#D9DEFF','#FFFFFF','timeline','straight','glass'],
 ['clauseLink','라피스 룬','#5868FF','#BCC6FF','chain','wave','glass'],
 ['infinitive','아쿠아마린 룬','#29D6DC','#B2FEFF','rise','arc','air'],
 ['gerund','자수정 룬','#AB58FF','#EACEFF','bolt','gather','gem'],
 ['passive','흑요석 룬','#8154CB','#CFBFFF','shield','arc','deep'],
 ['relative','아다만티움 룬','#21DEBE','#B3FFF1','orbit','orbit','glass'],
 ['unrealPresent','미스릴 룬','#759FFF','#E2EDFF','converge','split','deep'],
 ['taaffeite','타파이트 룬','#EA83FF','#FFE0FF','hourglass','arc','resource'],
 ['malachite','공작석 룬','#00EAAB','#91FFD0','draw','fan','resource'],
 ['roseQuartz','장미석 룬','#F09A96','#FFF0DD','petals','wave','glass'],
 ['moonstone','월장석 룬','#91B8FF','#F0FBFF','crescent','arc','air'],
 ['pinkDiamond','핑크다이아몬드 룬','#FE429D','#FFF0FC','prism','gather','glass'],
];
export const RUNE_FX_PROFILES=Object.freeze(Object.fromEntries(entries.map(([id,name,color,core,motif,trail,sound])=>['rune.'+id,Object.freeze({id:'rune.'+id,name,color,core,motif,trail,sound,resource:sound==='resource'})])));
export function runeFxProfile(id,{runeRarity='COMMON',runeLevel=1}={}){
 const p=RUNE_FX_PROFILES[id];if(!p)return null;
 const rarity=['COMMON','UNCOMMON','RARE'].includes(runeRarity)?runeRarity:'COMMON',level=Math.max(1,Math.min(3,Number(runeLevel)||1));
 return Object.freeze({...p,rarity,level,weight:runeFeel(rarity,level),frame:rarity==='RARE'?'#efd18b':rarity==='UNCOMMON'?'#e3edf6':'#c9baa0'});
}
export const RUNE_MOTIFS=Object.freeze({
 petals:'M16 26C8 18 11 10 16 4C21 10 24 18 16 26 M16 26Q3 26 3 11Q7 11 11 15 M16 26Q29 26 29 11Q25 11 21 15',
 crescent:'M20 3C9 14 15 23 28 21C22 34 4 29 4 16Q4 3 20 3Z M23 7V16 M19 12H27',
 prism:'M16 2L27 16L16 30L5 16Z M16 9Q16 16 22 16Q16 16 16 23Q16 16 10 16Q16 16 16 9 M27 3V9 M24 6H30',
 hourglass:'M7 4H25L9 27H23L7 4Z M6 28H26',draw:'M7 8H25V27H7Z M10 4H22 M16 12V22 M11 17L16 22L21 17',
 square:'M5 5H27V27H5Z M10 10H22V22H10Z',line:'M4 16H28 M4 12V20 M28 12V20',triangle:'M4 24L16 5L28 24Z M4 24H28',arrow:'M3 16H28 M19 7L28 16L19 25',
 check:'M5 17L12 24L27 8 M3 3H29V29H3Z',wind:'M3 10Q17 1 28 10 M3 17Q17 8 28 17 M3 24Q17 15 28 24',spark:'M16 2L19 12L29 16L19 20L16 30L13 20L3 16L13 12Z',
 cards:'M3 8L12 4L20 24L11 28Z M12 4H23V27H12 M23 5L30 9L23 28',expand:'M3 16H29 M9 10L3 16L9 22 M23 10L29 16L23 22',spiral:'M16 16Q23 8 25 18Q25 29 12 26Q1 21 8 9Q16 -1 28 8',
 flow:'M2 8L9 16L2 24 M12 8L19 16L12 24 M22 8L29 16L22 24',rotate:'M5 12A12 12 0 0 1 27 9L23 3 M27 20A12 12 0 0 1 5 23L9 29 M27 9H20 M5 23H12',
 fork:'M3 16H13L26 5 M13 16L26 27 M21 5H27V11 M21 27H27V21',diamond:'M2 16H10 M22 16H30 M16 5L26 16L16 27L6 16Z',timeline:'M2 16H30 M7 10V22 M15 6V26 M24 10V22 M20 7L24 11L30 3',
 chain:'M14 9L9 4Q0 6 4 14L10 20Q16 21 18 15 M18 23L23 28Q32 26 28 18L22 12Q16 11 14 17 M11 21L21 11',rise:'M6 28L25 5 M14 5H26V17',bolt:'M4 4H28V28H4Z M18 6L10 18H17L14 27L23 13H16Z',
 crystal:'M5 9L16 2L27 9L16 30Z M5 9H27 M16 2L11 9L16 30L21 9Z',shield:'M16 2L28 7V17Q26 25 16 30Q6 25 4 17V7Z M10 16L15 21L23 11',orbit:'M2 16Q16 -5 30 16Q16 37 2 16Z M16 2Q-5 16 16 30Q37 16 16 2Z',converge:'M2 5Q15 5 16 16Q17 27 30 27 M2 27Q15 27 16 16Q17 5 30 5 M25 2L30 5L25 8 M25 24L30 27L25 30',
});
export function runeEventKey(event){return event?.attackId&&event?.eventId?`${event.attackId}:${event.eventId}`:event?.eventId??null;}
export function isRuneScoreEvent(event){return event?.sourceType==='RUNE'&&!!runeEventKey(event)&&!!RUNE_FX_PROFILES[event.sourceId]&&!RUNE_FX_PROFILES[event.sourceId].resource&&Number.isSafeInteger(event.before)&&Number.isSafeInteger(event.after)&&event.after>event.before;}
