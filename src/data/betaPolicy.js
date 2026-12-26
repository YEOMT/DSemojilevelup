// Content identity is explicit. Campaign 0.9.0 and historical 0.14.0 saves never opt in.
export const BETA_POLICY = 'beta090.v1';
export const PREVIOUS_GRADING = 'grading.091.v1';
export const GRADING_092 = 'grading.092.v1';
export const GRADING_093 = 'grading.093.v1';
export const GRADING_094 = 'grading.094.v1';
export const GRADING_095 = 'grading.095.v1';
export const GRADING_POLICY = 'grading.097.v1';
export const hasGrammar097 = policy => policy===GRADING_POLICY;
export const hasGrammar095 = policy => policy===GRADING_095 || hasGrammar097(policy);
export const hasFairness = policy => policy===GRADING_094 || hasGrammar095(policy);
export const hasPropositions = policy => policy===GRADING_093 || hasFairness(policy);
// Economic rules follow the expedition. A later submission never changes them.
export const hasRegionalRewards = run => [GRADING_092,GRADING_093,GRADING_094,GRADING_095,GRADING_POLICY].includes(run.gradingPolicy);
export const hasPartialCredit = run => [PREVIOUS_GRADING,GRADING_092,GRADING_093,GRADING_094,GRADING_095,GRADING_POLICY].includes(run.gradingPolicy);
export const isSubmissionPolicy = policy => hasPropositions(policy) || policy===GRADING_092;
export const isBeta = value => value?.betaPolicy === BETA_POLICY;
export function validateBetaPolicy(run) {
  const m = run.contentManifest;
  if ((run.gradingPolicy !== undefined || m?.gradingPolicy !== undefined) &&
      (!hasPartialCredit(run) || m?.gradingPolicy !== run.gradingPolicy || !isBeta(run)))
    throw new TypeError('원정의 부분 점수 정책과 콘텐츠 목록이 다릅니다.');
  if (run.betaPolicy === undefined && m?.betaPolicy === undefined) return;
  if (!isBeta(run) || !isBeta(m) || run.version !== '0.14.0' ||
      run.vocabularyPolicy !== 'vocabulary.0.19.0' || run.wordPolishPolicy !== 'word-polish.0.18.5' ||
      !['causativeBarePolicy','languagePolish024','languageClassroom243','languageLink244'].every(key => m[key] === true))
    throw new TypeError('베타 원정 정책과 콘텐츠 목록이 다릅니다.');
}
