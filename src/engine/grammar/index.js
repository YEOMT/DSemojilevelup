import {hasFairness,hasGrammar098} from '../../data/betaPolicy.js';
import {registry as defaultRegistry,makeToken,createSentenceSnapshot} from '../../data/language/index.js';
import {gradeSubmission} from './credit.js';
import {parseSupportedClause} from './parser.js';
export const GRAMMAR_VERSION='0.8.0';
export const snapshotFromSlots=createSentenceSnapshot;

/** Development fixture conversion only. Unknown words stay explicitly unsupported.
 * This cannot bypass the same token/surface validation used in normal play.
 */
export function snapshotFromText(text,{sentenceId='fixture',prefix='fixture',registry=defaultRegistry}={}) {
 if(typeof text!=='string')throw new TypeError('Fixture text must be a string');
 const punctuation=[];
 const input=registry.participialAdjunctPolicy?text.replace(/,/g,' , '):text;
 let wordCount=0;
 const words=input.trim().replace(!registry.participialAdjunctPolicy&&['0.4.0','0.5.0','0.6.0','0.6.1','0.7.0','0.8.0','0.9.0','0.10.0'].includes(registry.version)?/[,.!?]/g:/[.!?]+$/g,'').split(/\s+/).filter(Boolean).filter(w=>{if(registry.participialAdjunctPolicy&&w===','){punctuation.push({kind:'COMMA',gapIndex:wordCount});return false;}wordCount++;return true;});
 const orderedTokens=words.map((word,position)=>{
  const matches=registry.forms.filter(f=>f.surface.toLowerCase()===word.toLowerCase()&&(!registry.lexemeById[f.lexemeId].secondaryOnly||registry.languagePolicyVersion));
  const lexemeIds=[...new Set(matches.map(f=>f.lexemeId))];
  const linked=registry.languagePolicyVersion&&registry.cards.find(c=>lexemeIds.every(id=>id===c.lexemeId||c.secondaryLexemeIds?.includes(id)));
  const selected=matches.find(f=>f.runtimeReady)??matches[0];
  if(!selected||lexemeIds.length!==1&&!linked&&!(['0.6.0','0.6.1','0.7.0','0.8.0','0.9.0','0.10.0'].includes(registry.version)&&matches.every(f=>f.grammaticalFeatures.degree&&f.grammaticalFeatures.degree!=='POSITIVE')))return {cardInstanceId:`${prefix}.${position}`,cardDefId:null,lexemeId:null,selectionId:null,surface:word,allowedFormCandidates:[],position,unsupportedFixture:true};
  const def=linked||registry.cards.find(c=>c.lexemeId===selected.lexemeId);
  return makeToken(`${prefix}.${position}`,def.id,selected.id,position,registry,false);
 });
 return {schemaVersion:registry.participialAdjunctPolicy?2:1,...(registry.participialAdjunctPolicy?{punctuation}:{}),sentenceId,languageVersion:registry.languagePolicyVersion??registry.version,orderedTokens,...(['0.8.0','0.9.0','0.10.0'].includes(registry.version)&&/[.!?]\s*\S/.test(text)?{fixtureMultipleSentences:true}:{}),...(/[?]/.test(text)&&!['0.8.0','0.9.0','0.10.0'].includes(registry.version)?{fixtureCapabilityId:'cap.question'}:{})};
}
const fingerprint=(tokens,punctuation=[],policy)=>{
 let value=2166136261;
 // The old automatic alias and a new explicit choice may share a form ID.
 const key=t=>`${t.cardInstanceId}:${t.lexemeId}:${t.selectionId}:${t.surface}`+(hasGrammar098(policy)&&t.fixedCase===true?':fixedCase':'');
 for(const char of tokens.map(key).join('|')+(punctuation.length?'#'+JSON.stringify(punctuation):'')){value^=char.charCodeAt(0);value=Math.imul(value,16777619);}
 return (value>>>0).toString(16).padStart(8,'0');
};
const emptyResult=(snapshot,policy)=>({schemaVersion:1,grammarVersion:GRAMMAR_VERSION,inputFingerprint:fingerprint(snapshot?.orderedTokens??[],snapshot?.punctuation??[],policy),
 status:'ENGINE_ERROR',rootNodeId:null,mainClauseId:null,mainFrameId:null,nodes:[],clauses:[],resolvedTokenRoles:[],grammarHits:[],hits:[],issues:[],evidenceMarks:[],ambiguities:[],
 coverage:{consumedCardIds:[],issueAffectedCardIds:[],unlicensedCardIds:[]},excludedCardIds:[],diagnostics:{},messageKo:''});
/** Pure, bounded analysis of registered current-tense card tokens.
 * @param {{schemaVersion:number,sentenceId:string,orderedTokens:Array}} snapshot
 * @param {object} languageRegistry Immutable language database, never scoring/game data.
 * @returns {object} AnalysisResult
 */
export function analyzeSentence(snapshot,languageRegistry=defaultRegistry,{historicalReceipt=false,skipCredit=false}={}) {
 let result;
 try {
  if(!snapshot||!Array.isArray(snapshot.orderedTokens))throw new TypeError('Malformed SentenceSnapshot');
  result={...emptyResult(snapshot,languageRegistry.gradingPolicy),grammarVersion:languageRegistry.version??GRAMMAR_VERSION};
  if(snapshot.schemaVersion!==1&&!(languageRegistry.participialAdjunctPolicy&&snapshot.schemaVersion===2))throw new TypeError('Unsupported snapshot schema');
  const punctuation=snapshot.punctuation??[];
  if(!Array.isArray(punctuation)||punctuation.length>1||punctuation.some(p=>p.kind!=='COMMA'||!Number.isInteger(p.gapIndex)||p.gapIndex<0||p.gapIndex>snapshot.orderedTokens.length)||punctuation.length&&!languageRegistry.participialAdjunctPolicy)throw new TypeError('Invalid punctuation snapshot');
  const maximum=languageRegistry.maxSentenceCards===24?24:16;
  if(snapshot.orderedTokens.length>maximum)return {...result,status:'UNSUPPORTED',messageKo:`문장 카드 한도는 ${maximum}장입니다.`,diagnostics:{limit:'MAX_TOKENS',maximum}};
  const ids=new Set();
  const tokens=snapshot.orderedTokens.map((token,position)=>{
   if(typeof token.cardInstanceId!=='string'||!token.cardInstanceId||ids.has(token.cardInstanceId))throw new TypeError('Duplicate or absent physical card ID');ids.add(token.cardInstanceId);
   if(token.unsupportedFixture===true&&token.lexemeId===null)return {...token,unsupported:true};
   const def=languageRegistry.cardById[token.cardDefId];const lex=languageRegistry.lexemeById[token.lexemeId];
   if(!def||!lex||def.lexemeId!==lex.id)throw new TypeError('Unregistered card or mismatched lexeme');
   const selection=languageRegistry.formById[token.selectionId];
   if(!selection||!(selection.lexemeId===lex.id||languageRegistry.languagePolicyVersion&&def.secondaryLexemeIds?.includes(selection.lexemeId))||selection.surface.toLowerCase()!==String(token.surface).toLowerCase())throw new TypeError('Surface does not match its registered form');
   if(token.position!==position)throw new TypeError('Position must match the ordered token sequence');
   // Never trust a hidden selection ID to choose the syntactic role of a homograph.
   const candidates=lex.formIds.map(id=>languageRegistry.formById[id]).filter(f=>f.surface.toLowerCase()===selection.surface.toLowerCase());
   const active=candidates.filter(f=>f.runtimeReady);
   const secondaryForms=(historicalReceipt?[]:def.secondaryLexemeIds??[]).flatMap(id=>languageRegistry.lexemeById[id].formIds.map(fid=>languageRegistry.formById[fid])).filter(f=>f.runtimeReady&&f.surface.toLowerCase()===selection.surface.toLowerCase());
   // A former single-button pronoun selection carries no case lock.
   // Its stored form ID remains a contextual reading after an upgrade.
   const locked=languageRegistry.betaPolicy && def.id==='card.like' && selection.id!=='form.like.auto';
   const explicit=selection.selectableCase&&token.fixedCase===true||
     hasFairness(languageRegistry.gradingPolicy)&&token.fixedTense&&lex.pos==='VERB';
   const available=locked||explicit?[selection]:[...active,...secondaryForms];
   const verbUsage=languageRegistry.languagePolicyVersion&&available.map(f=>languageRegistry.lexemeById[f.lexemeId]).find(l=>l.pos==='VERB');
   const usage=verbUsage||(locked?languageRegistry.lexemeById[selection.lexemeId]:lex);
   return {...token,lex:usage,sense:languageRegistry.senseById[usage.senseIds.find(id=>id.endsWith('.sense.basic'))??[...usage.senseIds].sort()[0]],senses:[...usage.senseIds].sort().map(id=>languageRegistry.senseById[id]).filter(Boolean),forms:available,surface:selection.surface,unsupported:available.length===0,unsupportedCapabilityId:selection.requiredCapabilityIds?.[0]};
  });
  if((snapshot.fixtureCapabilityId&&!(['0.8.0','0.9.0','0.10.0'].includes(languageRegistry.version)&&snapshot.fixtureCapabilityId==='cap.question'))||tokens.some(t=>t.unsupported))return {...result,status:'UNSUPPORTED',messageKo:'이 원정의 문법 범위에서는 아직 판정하지 않습니다.',diagnostics:{capabilityId:snapshot.fixtureCapabilityId??tokens.find(t=>t.unsupported)?.unsupportedCapabilityId??'cap.unregistered.lexeme'}};
  if(['0.8.0','0.9.0','0.10.0'].includes(languageRegistry.version)&&snapshot.fixtureMultipleSentences)return {...result,status:'INVALID_CORE',messageKo:'한 문장씩 제출하세요.'};
  const parsed=parseSupportedClause(tokens,languageRegistry,{historicalReceipt,punctuation});
  result={...result,...parsed,...(languageRegistry.betaPolicy?{betaPolicy:languageRegistry.betaPolicy}:{})};
  if(languageRegistry.languagePolicyVersion)result.languagePolicyVersion=languageRegistry.languagePolicyVersion;
  if(languageRegistry.adjectiveModifierPolicy&&!historicalReceipt)result.adjectiveModifierPolicy=languageRegistry.adjectiveModifierPolicy;
  if(['0.9.0','0.10.0'].includes(languageRegistry.version))result.grammarVersion=languageRegistry.version;
  if(['0.9.0','0.10.0'].includes(languageRegistry.version))result.grammarPatchVersion=languageRegistry.version;
  if(languageRegistry.version==='0.8.0'&&!historicalReceipt)result.grammarPatchVersion='0.8.1';
  if(result.relativeClauses)for(const r of result.relativeClauses)r.rootSentenceId=snapshot.sentenceId;
  result.hits=result.grammarHits;result.excludedCardIds=result.coverage.unlicensedCardIds;
  if(languageRegistry.gradingPolicy&&!skipCredit){
   result=gradeSubmission(result,tokens,languageRegistry,punctuation);
   // A one-card repair may be the first analysis to identify a relative clause.
   if(hasGrammar098(languageRegistry.gradingPolicy))for(const r of result.relativeClauses??[])r.rootSentenceId=snapshot.sentenceId;
   result.hits=result.grammarHits;
  }
  return result;
 } catch(error) {
  const base=result??emptyResult({orderedTokens:[]});
  if(error?.code==='ENGINE_LIMIT')return {...base,status:'UNSUPPORTED',messageKo:'문장 분석 한도에 도달했습니다. 문장을 짧게 나누어 주세요.',diagnostics:{limit:error.message}};
  return {...base,status:'ENGINE_ERROR',messageKo:'판정 처리에 문제가 생겼습니다. 카드와 턴은 그대로입니다.',diagnostics:{errorId:`grammar.${base.inputFingerprint}`,detail:String(error?.message??error)}};
 }
}
