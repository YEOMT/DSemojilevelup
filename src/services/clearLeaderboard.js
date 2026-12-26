import {DIFFICULTY_RULESETS,isStarterDeckId} from '../../shared/hallLocalContract.js';
import {isBattlePolicy} from '../data/bossPolicy.js';
import {APP_VERSION} from '../appVersion.js';
import {VOCABULARY_POLICY} from '../data/vocabularyPolicy.js';
import {hasPlayFeedback,PLAY_FEEDBACK_RULESET} from '../data/playFeedbackPolicy.js';
import {formatSentence,validatePunctuation} from '../punctuation.js';
import {assertSerializable,clone,requireId,requireInteger} from '../contracts.js';

export const FINALE_RULESET_ID='syntax-atlas.0.11.0';
export const CLAUSE_RULESET_ID='syntax-atlas.0.14.0';
export const rulesetForVersion=version=>version==='0.15.0'?PLAY_FEEDBACK_RULESET:version==='0.14.0'?CLAUSE_RULESET_ID:FINALE_RULESET_ID;
export const rulesetForRun=run=>isBattlePolicy(run?.config?.bossPolicy)
  ? DIFFICULTY_RULESETS[run.config.difficulty-1]
  : hasPlayFeedback(run)?PLAY_FEEDBACK_RULESET:rulesetForVersion(run?.version);
export const LOCAL_LEADERBOARD_LABEL='이 기기의 클리어 랭킹';
export const LOCAL_LEADERBOARD_NOTICE='동일한 브라우저와 사이트의 프로필 기록만 표시합니다. 공용 랭킹과 별도로 집계합니다.';
export const MEMORY_LEADERBOARD_NOTICE='이번 세션 기록 — 브라우저를 닫으면 사라질 수 있음';
const text=(value,name,max)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw Error(`${name} 정보가 잘못되었습니다.`);return value;};
const fields=(value,allowed,name)=>{if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).some(key=>!allowed.includes(key)))throw Error(`${name} 형식이 잘못되었습니다.`);};
export const isRecordEligibleRun=run=>['0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)&&!run.tutorialSession?.active&&!run.config?.qaFixture&&!run.config?.practice&&!run.config?.sandbox&&!run.qaFixture&&!run.config?.debug&&!run.config?.test&&!run.config?.replay&&!run.debug;
export const finaleClearId=(runId,rulesetId=FINALE_RULESET_ID)=>`${requireId(runId,'runId')}:${requireId(rulesetId,'rulesetId')}:FINAL50_CLEAR`;
export const clearStorageKey=clearId=>`finale:clear:${clearId}`;
export const bestStorageKey=(playerId,rulesetId)=>`finale:best:${JSON.stringify([playerId,rulesetId])}`;
export const FINALE_SEQUENCE_KEY='finale:sequence';

/** Immutable evidence from this accepted attack, independent of the recent-12 cache. */
export function buildBestAttackSnapshot({run,resolution,actionSequence=run?.revision,rulesetId=rulesetForRun(run),allowQA=false}){
  const qa=allowQA&&['0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)&&(run.config?.qaFixture===true||run.qaFixture===true)&&!run.tutorialSession?.active&&!run.config?.practice&&!run.config?.sandbox;
  if((!isRecordEligibleRun(run)&&!qa)||!resolution?.accepted||resolution.visualBasis?.synthetic||!['VALID','VALID_WITH_ISSUES'].includes(resolution.status??resolution.analysis?.status)||resolution.finalPower<=0)return null;
  const submittedTokens=resolution.sentenceSnapshot.orderedTokens.map((token,position)=>{
    const input={cardDefId:token.cardDefId,lexemeId:token.lexemeId,selectedFormId:token.selectionId??token.selectedFormId,surface:token.surface,position};
    if(run.betaPolicy&&token.cardDefId==='card.like'){
      const role=resolution.analysis.resolvedTokenRoles.find(r=>r.cardInstanceId===token.cardInstanceId);
      if(role?.selectedLexemeId)Object.assign(input,{cardInstanceId:token.cardInstanceId,resolvedRole:role.role,resolvedLexemeId:role.selectedLexemeId});
    }
    return input;
  });
  const snapshot={rulesetId,...(run.vocabularyPolicy?{vocabularyPolicy:run.vocabularyPolicy}:{}),campaignVersion:run.version,languageVersion:resolution.versions?.language??resolution.sentenceSnapshot.languageVersion,scorePolicyVersion:resolution.versions?.balance??run.versions?.balance??run.version,runId:run.runId,attackId:resolution.attackId,battleNumber:run.progress.battleNumber,stageId:run.progress.stageId,
    ...(resolution.phaseId?{phaseId:resolution.phaseId}:{}),finalPower:resolution.finalPower,actualHpLoss:resolution.actualHpLoss,overkill:resolution.overkill,
    ...(resolution.preventedDamage!==undefined?{preventedBySeal:resolution.preventedDamage}:{}),...(qa?{qaFixture:true}:{}),submittedTokens,...(run.version==='0.14.0'?{punctuation:clone(resolution.sentenceSnapshot.punctuation??[])}:{}),sentenceText:formatSentence(resolution.sentenceSnapshot),recordedActionSequence:actionSequence};
  validateBestAttackSnapshot(snapshot);return clone(snapshot);
}
export function updateBestAttackSnapshot(previous,candidate){
  if(!candidate)return previous?clone(previous):null;
  validateBestAttackSnapshot(candidate);if(previous){validateBestAttackSnapshot(previous);if(previous.runId!==candidate.runId||previous.rulesetId!==candidate.rulesetId||Boolean(previous.qaFixture)!==Boolean(candidate.qaFixture))throw Error('최고 공격 기록의 원정이 다릅니다.');}
  return clone(!previous||candidate.finalPower>previous.finalPower?candidate:previous);
}
export function validateBestAttackSnapshot(snapshot){
  if(snapshot?.vocabularyPolicy!==undefined&&(snapshot.vocabularyPolicy!==VOCABULARY_POLICY||snapshot.campaignVersion!=='0.14.0'))throw Error('최고 공격의 어휘 정책이 다릅니다.');
  assertSerializable(snapshot);fields(snapshot,['vocabularyPolicy','rulesetId','campaignVersion','languageVersion','scorePolicyVersion','runId','attackId','battleNumber','stageId','phaseId','finalPower','actualHpLoss','overkill','preventedBySeal','submittedTokens','punctuation','sentenceText','recordedActionSequence','qaFixture'],'최고 공격');
  for(const field of ['rulesetId','campaignVersion','languageVersion','scorePolicyVersion','runId','attackId','stageId'])requireId(snapshot[field],field);
  if(!['0.11.0','0.12.0','0.12.1','0.14.0'].includes(snapshot.campaignVersion))throw Error('클리어 기록의 원정 버전이 다릅니다.');
  if(snapshot.qaFixture!==undefined&&snapshot.qaFixture!==true)throw Error('QA 기록 구분이 잘못되었습니다.');
  if(snapshot.phaseId!==undefined)requireId(snapshot.phaseId,'phaseId');
  requireInteger(snapshot.battleNumber,'battleNumber',1,50);requireInteger(snapshot.recordedActionSequence,'recordedActionSequence',0);
  requireInteger(snapshot.finalPower,'finalPower',1);requireInteger(snapshot.actualHpLoss,'actualHpLoss',0,snapshot.finalPower);requireInteger(snapshot.overkill,'overkill',0,snapshot.finalPower);
  if(snapshot.preventedBySeal!==undefined)requireInteger(snapshot.preventedBySeal,'preventedBySeal',0,snapshot.finalPower);
  if(!Array.isArray(snapshot.submittedTokens)||snapshot.submittedTokens.length<1||snapshot.submittedTokens.length>24)throw Error('제출 카드 기록이 잘못되었습니다.');
  snapshot.submittedTokens.forEach((token,index)=>{const detail=token?.cardDefId==='card.like'&&token.cardInstanceId!==undefined;
    fields(token,['cardDefId','lexemeId','selectedFormId','surface','position',...(detail?['cardInstanceId','resolvedRole','resolvedLexemeId']:[])],'제출 카드');
    if(detail){
      requireId(token.cardInstanceId,'cardInstanceId');requireId(token.resolvedRole,'resolvedRole');
      const prep=token.resolvedLexemeId==='lex.like.preposition';
      if(!prep&&token.resolvedLexemeId!=='lex.like.verb'||token.selectedFormId!=='form.like.auto'&&prep!==(token.selectedFormId==='form.like.preposition')||
         snapshot.submittedTokens.slice(0,index).some(t=>t.cardInstanceId===token.cardInstanceId))throw Error('겸용 카드의 기록이 잘못되었습니다.');
    }
    for(const field of ['cardDefId','lexemeId','selectedFormId'])requireId(token[field],field);text(token.surface,'surface',100);if(token.position!==index)throw Error('제출 카드 순서가 잘못되었습니다.');});
  if(snapshot.campaignVersion==='0.14.0'){if(![CLAUSE_RULESET_ID,PLAY_FEEDBACK_RULESET,...DIFFICULTY_RULESETS].includes(snapshot.rulesetId)||snapshot.languageVersion!==(snapshot.vocabularyPolicy===VOCABULARY_POLICY?'0.19.0':'0.14.0'))throw Error('새 원정의 기록 정책이 다릅니다.');validatePunctuation(snapshot.punctuation,snapshot.submittedTokens.length);}else if(snapshot.punctuation!==undefined||[CLAUSE_RULESET_ID,PLAY_FEEDBACK_RULESET,...DIFFICULTY_RULESETS].includes(snapshot.rulesetId))throw Error('구원정 기록의 문장부호 정책이 다릅니다.');
  text(snapshot.sentenceText,'sentenceText',2425);if(snapshot.sentenceText!==formatSentence(snapshot))throw Error('점수와 실제 제출 문장이 일치하지 않습니다.');
  return true;
}
export function buildClearRecord({starterDeckId,runId,playerId,displayName,campaignVersion='0.11.0',rulesetId=rulesetForVersion(campaignVersion),bestAttackSnapshot,completionEvidence,eligible=false}){
  if(!eligible)return null;
  const record={...(starterDeckId!==undefined?{starterDeckId}:{}),clearId:finaleClearId(runId,rulesetId),runId,playerId,displayName,rulesetId,campaignVersion,bestAttackSnapshot:clone(bestAttackSnapshot),completionEvidence:clone(completionEvidence),verificationLevel:'LOCAL_UNVERIFIED'};
  validateClearRecord(record);return record;
}
export function validateClearRecord(record){
  assertSerializable(record);fields(record,['starterDeckId','clearId','runId','playerId','displayName','rulesetId','campaignVersion','bestAttackSnapshot','completionEvidence','verificationLevel','storedSequence'],'클리어 기록');
  for(const field of ['runId','playerId','rulesetId','campaignVersion'])requireId(record[field],field);text(record.displayName,'displayName',30);
  if('starterDeckId' in record&&(!DIFFICULTY_RULESETS.includes(record.rulesetId)||!isStarterDeckId(record.starterDeckId)))throw Error('클리어 기록의 시작 덱이 다릅니다.');
  if(!['0.11.0','0.12.0','0.12.1','0.14.0'].includes(record.campaignVersion)||record.clearId!==finaleClearId(record.runId,record.rulesetId)||record.verificationLevel!=='LOCAL_UNVERIFIED')throw Error('지원하지 않는 클리어 기록입니다.');
  validateBestAttackSnapshot(record.bestAttackSnapshot);if(record.bestAttackSnapshot.qaFixture)throw Error('지정 덱 QA 기록은 랭킹에 등록하지 않습니다.');if(record.bestAttackSnapshot.runId!==record.runId||record.bestAttackSnapshot.rulesetId!==record.rulesetId||record.bestAttackSnapshot.campaignVersion!==record.campaignVersion)throw Error('대표 공격과 클리어 원정이 다릅니다.');
  const evidence=record.completionEvidence,receipts=evidence?.phaseClearReceipts;
  fields(evidence,['boundary','phaseClearReceipts'],'클리어 근거');
  if(evidence?.boundary!=='FINAL50_CLEAR'||!Array.isArray(receipts)||receipts.length!==3)throw Error('최종 50전투 완료 근거가 없습니다.');
  receipts.forEach((receipt,index)=>{fields(receipt,['battleNumber','runId','settlementId'],'페이즈 정산');if(receipt.battleNumber!==48+index||receipt.runId!==record.runId||receipt.settlementId!==`${record.runId}:${48+index}:VICTORY`)throw Error('최종 페이즈 정산 근거가 잘못되었습니다.');});
  if(new Set(receipts.map(r=>r.settlementId)).size!==3)throw Error('최종 페이즈 정산이 중복되었습니다.');
  if(record.storedSequence!==undefined)requireInteger(record.storedSequence,'storedSequence',1);
  return true;
}
const compareRecords=(a,b)=>b.bestAttackSnapshot.finalPower-a.bestAttackSnapshot.finalPower||a.storedSequence-b.storedSequence||(a.clearId<b.clearId?-1:a.clearId>b.clearId?1:0);
export function topClearRecords(records,{rulesetId=FINALE_RULESET_ID,limit=20}={}){
  requireId(rulesetId,'rulesetId');requireInteger(limit,'limit',1,20);
  const best=new Map();for(const record of records){validateClearRecord(record);requireInteger(record.storedSequence,'storedSequence',1);if(record.rulesetId!==rulesetId)continue;const old=best.get(record.playerId);if(!old||compareRecords(record,old)<0)best.set(record.playerId,record);}
  return [...best.values()].sort(compareRecords).slice(0,limit).map(clone);
}
/** Persistence, not gameplay authority. Caller supplies an engine-produced record. */
export function deviceClearBoard(rows,playerId){
  // Keep the wire record untouched. Rank once per player across all rulesets.
  const best=new Map();
  for(const row of rows){
    validateClearRecord(row.record);
    requireInteger(row.record.storedSequence,'storedSequence',1);
    const old=best.get(row.record.playerId);
    if(!old||compareRecords(row.record,old.record)<0)best.set(row.record.playerId,row);
  }
  const entries=[...best.values()].sort((a,b)=>compareRecords(a.record,b.record)).slice(0,20);
  return clone({entries,own:best.get(playerId)??null});
}
export class LocalLeaderboardRepository{
  constructor(store,{profile}={}){this.mode='LOCAL';this.store=store;this.profile=profile;this.verificationLevel='LOCAL_UNVERIFIED';}
  async deviceBoard(playerId,rows){return deviceClearBoard(rows??await this.store.listDeviceClearRows(),playerId);}
  listTop(options){return this.store.listClearTop(options);}
  getOwnBest(options){return this.store.getOwnClearBest(options);}
  upsertClear(clearRecord,{idempotencyKey=clearRecord.clearId,profile=this.profile,restored=false}={}){if(idempotencyKey!==clearRecord.clearId)return Promise.reject(Error('클리어 재전송 키가 다릅니다.'));return restored?this.store.saveFinaleClear(profile,clearRecord,{restored}):this.store.saveFinaleClear(profile,clearRecord);}
}
/** Explicit session-only fallback; this is never described as public or durable. */
export class MemoryLeaderboardRepository{
  constructor(){this.mode='LOCAL';this.persistence='MEMORY';this.verificationLevel='LOCAL_UNVERIFIED';this.records=new Map();this.versions=new Map();this.sequence=0;}
  async upsertClear(record,{idempotencyKey=record.clearId,restored=false}={}){
    validateClearRecord(record);
    if(idempotencyKey!==record.clearId)throw Error('클리어 재전송 키가 다릅니다.');
    const old=this.records.get(record.clearId);
    if(old&&old.playerId!==record.playerId)throw Error('클리어 플레이어가 다릅니다.');
    if(!old){
      this.versions.set(record.clearId,restored?null:APP_VERSION);
      this.records.set(record.clearId,{...clone(record),storedSequence:++this.sequence});
    }
    return {record:clone(this.records.get(record.clearId)),
      ownBest:await this.getOwnBest({playerKey:record.playerId,rulesetId:record.rulesetId}),
      duplicate:Boolean(old),mode:this.mode,persistence:this.persistence};
  }
  async deviceBoard(playerId){return deviceClearBoard([...this.records.values()].map(record=>({record,appVersion:this.versions.get(record.clearId)??null})),playerId);}
  async listTop(options){return topClearRecords([...this.records.values()],options);}
  async getOwnBest({playerKey,rulesetId=FINALE_RULESET_ID}){requireId(playerKey,'playerKey');return topClearRecords([...this.records.values()].filter(r=>r.playerId===playerKey),{rulesetId,limit:1})[0]??null;}
  async listClears(playerId){return [...this.records.values()].filter(r=>r.playerId===playerId).map(clone);}
}
/** Optional transport is provided by an approved service; no endpoint or credentials ship here. */
export class RemoteLeaderboardRepository{
  constructor({transport=null}={}){this.mode='REMOTE';this.connected=Boolean(transport);this.transport=transport;}
  _call(method,...args){if(!this.transport||typeof this.transport[method]!=='function')return Promise.reject(Error('공용 랭킹 미연결'));return Promise.resolve().then(()=>this.transport[method](...args));}
  listTop(options){return this._call('listTop',options);}
  getOwnBest(options){return this._call('getOwnBest',options);}
  upsertClear(record,{idempotencyKey=record.clearId}={}){validateClearRecord(record);if(idempotencyKey!==record.clearId)return Promise.reject(Error('클리어 재전송 키가 다릅니다.'));return this._call('upsertClear',clone(record),{idempotencyKey});}
}
