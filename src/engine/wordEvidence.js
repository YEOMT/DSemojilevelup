import {scoreAttack} from './scoring.js';
import {scoreableAnalysis} from './comboEligibility.js';
import {scoreBalanceForVersion} from '../data/balance.js';

const grades=['FULL','MINOR','LOCAL'];
export const contributorVersion='words.096.v1';
export function creditedWords(analysis,snapshot,contributingCardIds,preRuneScore){
  if(!['VALID','VALID_WITH_ISSUES'].includes(analysis?.status)||
     !grades.includes(analysis.credit?.grade)||!analysis.mainFrameId||!(preRuneScore>0))return [];
  const scored=new Set(contributingCardIds), consumed=new Set(analysis.coverage?.consumedCardIds);
  const exclude=new Set([...(analysis.coverage?.unlicensedCardIds??[]),...(analysis.excludedCardIds??[]),
    ...(analysis.credit.excludedCardIds??[]),...(analysis.credit.clauses??[]).filter(c=>!grades.includes(c.grade)).flatMap(c=>c.cardIds)]);
  return [...new Set(snapshot.orderedTokens.filter(t=>t.cardDefId && !/^card\.(operation|obstacle)\./.test(t.cardDefId))
    .map(t=>t.cardInstanceId).filter(id=>id&&scored.has(id)&&consumed.has(id)&&!exclude.has(id)))];
}

// Only use the receipt's original analysis, eligibility and scoring snapshot.
// Imported saves can predate the contribution list; the credited set must use
// exactly the same score inputs as the historical receipt verification.
export function receiptScore(run,r,analysis){
 const eligibleAnalysis=scoreableAnalysis(analysis,r.comboEligibility);
 const score=scoreAttack(analysis,r.cardScoringSnapshot,{attackId:r.attackId,balance:scoreBalanceForVersion(run.version),eligibleAnalysis,
  wordPolishPolicy:r.wordPolishPolicy,sentenceSnapshot:r.sentenceSnapshot,comboEligibility:r.comboEligibility});
 const evidence={version:contributorVersion,ids:creditedWords(analysis,r.sentenceSnapshot,score.contributingCardIds,score.preRuneScore)};
 return {score,eligibleAnalysis,evidence};
}
