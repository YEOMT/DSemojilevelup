import {safeInteger} from './numeric.js';

const rate=Object.freeze({FULL:100,MINOR:80,LOCAL:65,FRAGMENT:40,ZERO:0});

/** The denominator excludes link markers and cards that do not carry a word role.
 * All inputs refer to the selected interpretation, never to a second-best parse. */
export function creditBreakdown(credit,contributingCardIds,base,{floor=0,cap=base}={}){
  safeInteger(base,'credit base',{min:0});
  safeInteger(floor,'credit floor',{min:0});
  safeInteger(cap,'credit cap',{min:floor});
  if(cap>base||!Object.hasOwn(rate,credit.grade))throw new Error('Inconsistent grammar bounds');
  const unused=new Set(contributingCardIds),seen=new Set();
  let numerator=0,denominator=0;
  const clauses=credit.clauses.map(({id,grade,cardIds})=>{
    if(!id||seen.has(id)||!Object.hasOwn(rate,grade)||!Array.isArray(cardIds))throw new Error('Invalid clause credit');
    seen.add(id);
    for(const card of cardIds)if(!unused.delete(card))throw new Error('Unknown or duplicate clause weight');
    const weight=cardIds.length;
    numerator+=weight*rate[grade];
    denominator+=weight*100;
    return {id,grade,weight,rate:rate[grade],cardIds:[...cardIds]};
  });
  if(credit.grade==='ZERO'){
    if(base||numerator||contributingCardIds.length)throw new Error('Zero cannot have a score');
    return {policy:credit.policy,grade:credit.grade,base,floor,cap,numerator,denominator,clauses,raw:0,preRuneScore:0};
  }
  if(!base||!cap||!numerator||!denominator||denominator>2400)throw new Error('Invalid clause weight or power');
  const raw=Number(BigInt(base)*BigInt(numerator)/BigInt(denominator));
  return {policy:credit.policy,grade:credit.grade,base,floor,cap,numerator,denominator,clauses,raw,
    preRuneScore:Math.min(cap,Math.max(floor,1,raw))};
}

export function hasStructure(credit){
  return !credit||credit.clauses.some(c=>c.cardIds.length&&['FULL','MINOR','LOCAL'].includes(c.grade));
}

const label={
  IMPERATIVE_BASE_REQUIRED:'명령문 동사원형',
  EMBEDDED_QUESTION_ORDER:'간접의문문 어순',
  INFINITIVE_BASE_REQUIRED:'동사 원형',BE_FORM_REQUIRED:'be동사 형태',SUBJECT_VERB_AGREEMENT:'주어와 동사',
  DETERMINER_REQUIRED:'한정사',ARTICLE_FORM:'a/an 형태',DETERMINER_NUMBER_AGREEMENT:'관사와 명사의 수',
  ARTICLE_COUNTABILITY_MISMATCH:'관사',PRONOUN_CASE:'대명사 격',
  MISPLACED_ADVERB:'부사 위치',MISPLACED_ADJECTIVE:'형용사 위치',MISSING_INFINITIVE_TO:'to 누락',
  MISSING_COPULA:'be동사 누락',MISSING_DIRECTION_TO:'전치사 누락',VERB_ORDER:'동사 순서',
  EXTRA_WORD:'불필요한 낱말',UNFINISHED_CLAUSE:'미완성 절',
};

export function accuracyEvent(credit,issues){
  const causes=issues.filter(i=>!i.punctuation);
  const loss=credit.base-credit.preRuneScore;
  return {phase:'ACCURACY',sourceType:'GRAMMAR',sourceId:causes.length===1?causes[0].code:'CLAUSE_CREDIT',
    labelKo:causes.length===1?label[causes[0].code]??'문장 다듬기':'문장 다듬기',
    operation:'ADD',operand:-loss,evidenceRefs:causes.map(i=>i.id),
    highlightCardIds:causes.flatMap(i=>i.cardIds??[]),
    causeIds:[...new Set(causes.map(i=>i.causeId??i.id))],
    gaps:[...new Set(causes.map(i=>i.gap).filter(Number.isInteger))],
    reasonKo:causes.map(i=>i.messageKo).filter(Boolean).join(' ')};
}
