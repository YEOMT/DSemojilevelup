import {hasBalance099} from '../data/betaPolicy.js';
import {corridorScoreEvidence} from './grammar/corridorEvidence.js';
/** Grammar describes evidence; this resolver alone reads the frozen run unlock snapshot. */
export const COMBO_VERSION = '0.2.2';
export const SCORE_PACKS=Object.freeze([
  'svoo','svoc.basic','time.past','time.progressive','time.perfect','time.futureWill',
  'clauseLink','infinitive','gerund','comparison','degree','participles','causativePerception',
  'passive','relative','relativeAdverb','participial.active','participial.passive','corridor'
].map(key=>'pack.'+key).sort());

// This snapshot is for grading and rune evidence only. It must not unlock
// cards, tools, curriculum prompts or a boss supply path.
export function comboEligibility(run) {
  if(!hasBalance099(run))return progressionEligibility(run);
  return {version:run.version,balancePolicy:run.balancePolicy,difficulty:run.config.difficulty,unlocks:[...SCORE_PACKS]};
}
export function progressionEligibility(run) {
  const own=run?.eligibility?.runOwnUnlocks??[],baseline=run?.eligibility?.runStartUnlockBaseline??[];
  const inherited=baseline.filter(id=>!['pack.participial.active','pack.participial.passive'].includes(id)&&!(['0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&id==='pack.corridor')&&(!['0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)||!['pack.comparison','pack.degree',...(['0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)?['pack.relative','pack.relativeAdverb']:[])].includes(id)));
  return {version:['0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)?(run.version==='0.5.1'?'0.5.0':run.version):COMBO_VERSION,unlocks:[...new Set([...inherited,...own])].sort()};
}
export function eligibleGrammarAnalysis(analysis, eligibility) {
  if (!eligibility) return analysis;
  const hits=(analysis.grammarHits??[]).filter(hit=>hit.comboImplemented!==false && hit.bonusEligible!==false &&
    (!hit.tag.startsWith('CLAUSE.PARTICIPIAL.')||hit.validity==='VALID'&&eligibility.unlocks.includes(hit.tag==='CLAUSE.PARTICIPIAL.ACTIVE'?'pack.participial.active':'pack.participial.passive'))&&
    (!hit.tag.startsWith('CLAUSE.RELATIVE.')||hit.validity==='VALID'&&eligibility.unlocks.includes(hit.tag==='CLAUSE.RELATIVE.ADVERBIAL'?'pack.relativeAdverb':'pack.relative'))&&
    (hit.tag!=='VOICE.PASSIVE'||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.passive'))&&
    (!hit.tag.startsWith('PARTICIPLE.')||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.participles'))&&
    (!hit.tag.startsWith('CONSTRUCTION.')||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.causativePerception'))&&
    (!(['0.7.0','0.8.0','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(analysis.grammarVersion)&&hit.tag==='MODIFIER.ADJECTIVE'&&hit.modifierCardIds)||eligibility.unlocks.includes('pack.participles'))&&
    (!hit.tag.startsWith('COMPARISON.')||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.comparison'))&&
    (!hit.tag.startsWith('DEGREE.')||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.degree'))&&
    (!hit.tag.startsWith('LINK.')||eligibility.unlocks.includes('pack.clauseLink'))&&
    (hit.tag!=='FRAME.SVOO'||eligibility.unlocks.includes('pack.svoo'))&&
    (hit.tag!=='FRAME.SVOC'||eligibility.unlocks.includes('pack.svoc.basic'))&&
    (hit.tag!=='CLAUSE.INFINITIVE'||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.infinitive'))&&
    (hit.tag!=='CLAUSE.GERUND'||hit.validity==='VALID'&&eligibility.unlocks.includes('pack.gerund'))&&
    (!hit.tag.startsWith('CORRIDOR.')||hit.validity==='VALID'&&(hit.tag==='CORRIDOR.PRESENT_PERFECT_PROGRESSIVE'?eligibility.unlocks.includes('pack.time.perfect')&&eligibility.unlocks.includes('pack.time.progressive'):eligibility.unlocks.includes('pack.corridor')))&&
    (!hit.tag.startsWith('TIME.')||eligibility.unlocks.includes(({'TIME.PAST':'pack.time.past','TIME.PROGRESSIVE':'pack.time.progressive','TIME.PERFECT':'pack.time.perfect','TIME.FUTURE_WILL':'pack.time.futureWill'})[hit.tag])));
  return {...analysis,...(hasBalance099(eligibility)?{balancePolicy:eligibility.balancePolicy}:{}),grammarHits:hits,hits};
}
export function scoreableAnalysis(analysis, eligibility) {
  const result=eligibleGrammarAnalysis(analysis,eligibility);
  return analysis.grammarVersion==='0.10.0'?corridorScoreEvidence(result):result;
}
