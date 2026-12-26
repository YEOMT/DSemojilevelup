import {APP_VERSION} from '../appVersion.js';
import {isRecordEligibleRun,rulesetForRun,validateBestAttackSnapshot,validateClearRecord} from './clearLeaderboard.js';
import {publicRuleset,HALL_SCHEMA_VERSION,HALL_CURRENT_RULESET,validateHallCandidate,selectHallCandidate,hallRequestKey} from '../../shared/hallLocalContract.js';
import {compareFirestoreHallScores,qualifiesFirestoreHallCut} from '../../shared/firestoreHallContract.js';
export {HALL_CURRENT_RULESET};
const copy=value=>structuredClone(value);
const key=(owner,ruleset)=>JSON.stringify([owner,ruleset]);
export const emptyHallState=()=>({schemaVersion:1,best:{},pending:{},statuses:{},excludedRunIds:[]});
export const HALL_SUBMISSION_POLICY='firestore-consented-best.v2';
export const isEndedHallRun=run=>run?.status==='DEFEAT'||run?.status==='CONTENT_COMPLETE';
export const shouldCaptureHallResult=(before,after,{restored=false}={})=>isEndedHallRun(after)&&(restored||before?.runId!==after.runId||before?.status!==after.status);
const publicCandidate=record=>({displayName:record.displayName,clearedBattles:record.clearedBattles,bestDamage:record.bestDamage});
const chooseEnded=(old,candidate)=>!old||compareFirestoreHallScores(candidate,old)<0?copy(candidate):copy(old);
const pendingKeyFor=(uid,owner)=>key(HALL_SUBMISSION_POLICY,key(uid??'UNBOUND',owner));
const consentKey=id=>JSON.stringify(id);
// Older versions pre-checked the box. Preserve that preference for display,
// but a queued or newly finished run needs a confirmed choice before sending.
const participates=(s,id)=>s.participation?.[consentKey(id)]===true&&s.confirmedParticipation?.[consentKey(id)]===true;
const sendable=(entry,state)=>entry?.policy===HALL_SUBMISSION_POLICY&&participates(state,entry.playerId)
 &&publicRuleset(entry.candidate?.rulesetId)&&entry.endedRunId===entry.candidate?.runId&&['DEFEAT','CONTENT_COMPLETE'].includes(entry.endedStatus)
 &&entry.requestKey===hallRequestKey(entry.candidate);
const matches=(a,b)=>a?.uid===b.uid&&a.playerId===b.playerId&&a.candidate.rulesetId===b.candidate.rulesetId&&a.requestKey===b.requestKey;
const receipt=(entry,state)=>({state,policy:HALL_SUBMISSION_POLICY,uid:entry.uid,playerId:entry.playerId,
 rulesetId:entry.candidate.rulesetId,requestKey:entry.requestKey});
export function hallEligible(run,{debug=false}={}){return !debug&&isRecordEligibleRun(run)&&!run.config?.debug&&!run.config?.test&&!run.debug;}
export function buildHallCandidate(run,profile,options={}){
 if(!hallEligible(run,options)||!profile?.playerId)return null;
 if(!Array.isArray(run.settlementIds))return null;
 const victories=new Set();
 for(let n=1;n<=50;n++)if(run.settlementIds.includes(`${run.runId}:${n}:VICTORY`))victories.add(n);
 // Only contiguous committed victories count; entering or losing battle N never counts N.
 for(let n=1;n<=victories.size;n++)if(!victories.has(n))throw Error('승리 정산 근거가 연속되지 않습니다.');
 const clearedBattles=victories.size;
 if(clearedBattles===50){
  if(run.status!=='CONTENT_COMPLETE'||run.clearKind!=='FINAL_CLEAR'||run.progress?.contentBoundary!=='FINAL50_CLEAR')throw Error('최종 클리어 정산이 완료되지 않았습니다.');
  validateClearRecord(run.finale?.clearRecord);
 }
 const best=run.finale?.bestAttackSnapshot??null,rulesetId=rulesetForRun(run);
 if(best){validateBestAttackSnapshot(best);if(best.qaFixture||best.runId!==run.runId||best.rulesetId!==rulesetId||best.campaignVersion!==run.version)throw Error('다른 원정의 최고 공격입니다.');}
 const candidate={schemaVersion:HALL_SCHEMA_VERSION,...(run.config?.starterDeckId?{starterDeckId:run.config.starterDeckId}:{}),displayName:String(profile.displayName??'').trim().slice(0,30),runId:run.runId,rulesetId,clearedBattles,bestDamage:best?.finalPower??0,bestSentence:best?.sentenceText??null,bestAttackId:best?.attackId??null,bestAttackBattle:best?.battleNumber??null};
 validateHallCandidate(candidate);return candidate;
}
export function mergeHallCapture(state,candidate,playerId,uid=null){
 const next=copy(state??emptyHallState()),owner=key(playerId,candidate.rulesetId);
 next.best[owner]=selectHallCandidate(next.best[owner],candidate);
 if(!publicRuleset(candidate.rulesetId))return next;
 // Unauthenticated candidates persist before any network attempt. Binding happens once.
 const pendingKey=key(uid??'UNBOUND',owner),old=next.pending[pendingKey];
 const selected=selectHallCandidate(old?.candidate,next.best[owner]);
 const status=next.statuses[owner];
 if(!old&&status?.requestKey===hallRequestKey(selected)&&['REGISTERED','KEPT','OUTSIDE_TOP50','REJECTED'].includes(status.state))return next;
 if(Object.values(next.pending).some(row=>row.playerId===playerId&&row.requestKey===hallRequestKey(selected)))return next;
 next.pending[pendingKey]={candidate:selected,playerId,uid,requestKey:hallRequestKey(selected)};
 next.statuses[owner]={state:'PENDING',requestKey:hallRequestKey(selected)};return next;
}
function mergeEndedCapture(state,candidate,playerId,uid,endedStatus,allow){
 const next=copy(state??emptyHallState()),owner=key(playerId,candidate.rulesetId),old=next.best[owner];
 // Existing incomplete/tied local records are preserved. Only a strict personal improvement
 // at an actual run end can create a Firestore candidate; a name change is not an improvement.
 if(old&&compareFirestoreHallScores(candidate,old)>=0)return next;
 next.best[owner]=copy(candidate);
 if(!publicRuleset(candidate.rulesetId))return next;
 const queue=allow&&participates(next,playerId);
 if(!queue){
  next.statuses[owner]={state:'LOCAL_ONLY',policy:HALL_SUBMISSION_POLICY,playerId,rulesetId:candidate.rulesetId,requestKey:hallRequestKey(candidate)};
  return next;
 }
 const requestKey=hallRequestKey(candidate);
 const entry={candidate:copy(candidate),playerId,uid,requestKey,policy:HALL_SUBMISSION_POLICY,endedRunId:candidate.runId,endedStatus};
 next.pending[pendingKeyFor(uid,owner)]=entry;
 next.statuses[owner]=receipt(entry,'PENDING');
 return next;
}
const terminalCodes=new Set(['functions/invalid-argument','hall/invalid-argument','invalid-argument','firestore/invalid-argument']);
// Device-only metadata never enters the candidate reducer or public transport.
export function summarizeDevice(playerId,{state,rows,clears}){
 const excluded=new Set(state.excludedRunIds),seen=new Map();
 const add=(candidate,source={},sequence=0)=>{
  try{validateHallCandidate(candidate);}catch{return;}
  const id=candidate.runId;
  if(excluded.has(id)||seen.has(id))return;
  const {appVersion,endedAt}=source;
  seen.set(id,{...candidate,
   appVersion:typeof appVersion==='string'&&/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(appVersion)?appVersion:null,
   endedAt:Number.isSafeInteger(endedAt)&&endedAt>0&&endedAt<=8640000000000000?endedAt:null,
   sequence});
 };
 for(const row of clears){
  const {record}=row;
  if(record.playerId!==playerId)continue;
  const best=record.bestAttackSnapshot;
  add({schemaVersion:HALL_SCHEMA_VERSION,...(record.starterDeckId?{starterDeckId:record.starterDeckId}:{}),displayName:record.displayName,runId:record.runId,
   rulesetId:record.rulesetId,clearedBattles:50,bestDamage:best.finalPower,bestSentence:best.sentenceText,
   bestAttackId:best.attackId,bestAttackBattle:best.battleNumber},row,record.storedSequence);
 }
 for(const row of rows)if(row?.playerId===playerId)add(row.candidate,row);
 for(const [id,old] of Object.entries(state.best??{}))if(old&&id===key(playerId,old.rulesetId))add(old);
 const runs=[...seen.values()];
 // Keep earlier ties for personal best. Unknown dates stay after dated rows in history.
 const stable=(a,b)=>a.sequence-b.sequence||(a.runId<b.runId?-1:a.runId>b.runId?1:0);
 runs.sort((a,b)=>a.endedAt-b.endedAt||stable(a,b));
 const best=runs.reduce(chooseEnded,null);
 runs.sort((a,b)=>b.endedAt-a.endedAt||stable(a,b));
 return {runs,best};
}

export class HallOfFameService{
 constructor({store,transport}={}){this.store=store;this.transport=transport;this.configured=Boolean(transport?.configured);this.currentUid=null;this._flush=null;this.listeners=new Set();this.memory=emptyHallState();this.deviceRuns=new Map();this.blocked=new Set();}
 get persistent(){return Boolean(this.store?.available);}
 async _read(){return this.persistent?await this.store.getHallState():copy(this.memory);}
 async _update(reducer,archive){if(this.persistent)return this.store.updateHallState(reducer,archive);this.memory=reducer(copy(this.memory));return copy(this.memory);}
 subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
 _notify(){for(const fn of this.listeners){try{fn();}catch{}}}
 async participationChoice(playerId){
  const s=await this._read(),id=consentKey(playerId);
  const checked=!this.blocked.has(playerId)&&s.participation?.[id]===true;
  return {checked,needsConfirmation:checked&&!participates(s,playerId)};
 }
 async getParticipation(playerId){
  const value=(await this._read()).participation?.[consentKey(playerId)];
  return this.blocked.has(playerId)?false:typeof value==='boolean'?value:null;
 }
 async setParticipation(playerId,enabled){
  if(!playerId||typeof enabled!=='boolean')throw Error('참여 설정을 확인할 수 없습니다.');
  this.blocked.add(playerId);
  await this._update(s=>{
   (s.participation??={})[consentKey(playerId)]=enabled;
   (s.confirmedParticipation??={})[consentKey(playerId)]=enabled;
   if(!enabled){
    for(const [id,row] of Object.entries(s.pending)){
     if(row.playerId!==playerId)continue;
     delete s.pending[id];
     const k=key(playerId,row.candidate.rulesetId);
     if(s.statuses[k]?.state==='PENDING')s.statuses[k]=receipt(row,'LOCAL_ONLY');
    }
   }
   return s;
  });
  if(enabled)this.blocked.delete(playerId);
  this._notify();
 }
 async capture(run,profile,options={}){
  const exclude=options.debug||run.config?.debug||run.config?.qaFixture||run.config?.practice||run.config?.sandbox||run.config?.test||run.qaFixture||run.debug;
  const alreadyExcluded=(await this._read()).excludedRunIds?.includes(run.runId);
  let candidate=alreadyExcluded||!isEndedHallRun(run)?null:buildHallCandidate(run,profile,options);
  const completed=run.status==='CONTENT_COMPLETE'&&run.clearKind==='FINAL_CLEAR'&&run.progress?.contentBoundary==='FINAL50_CLEAR';
  if(!candidate&&!completed&&!exclude)return null;
  // Local history is independent of the public best/consent reducer.
  const id=key(profile.playerId,run.runId);
  const deviceRun=candidate&&!exclude?(this.deviceRuns.get(id)??{
   playerId:profile.playerId,candidate:copy(candidate),
   appVersion:options.restored?null:APP_VERSION,endedAt:options.restored?null:Date.now()
  }):null;
  if(deviceRun)this.deviceRuns.set(id,deviceRun);
  await this._update(s=>{
   if(exclude){s.excludedRunIds=[...new Set([...(s.excludedRunIds??[]),run.runId])];for(const [id,row]of Object.entries(s.pending))if(row.candidate.runId===run.runId)delete s.pending[id];for(const [id,row]of Object.entries(s.best))if(row.runId===run.runId){delete s.best[id];delete s.statuses[id];}}
   if(s.excludedRunIds?.includes(run.runId))candidate=null;
   return candidate?mergeEndedCapture(s,candidate,profile.playerId,this.currentUid,run.status,
     this.configured&&this.persistent&&!this.blocked.has(profile.playerId)&&options.participate!==false):s;
  },{...(completed?{profile,completedRun:run}:{}),deviceRun});
  if(this.persistent||!candidate)this.deviceRuns.delete(id);
  this._notify();return candidate;
 }
 async deviceSummary(playerId){
  const snapshot=this.persistent&&this.store.deviceSnapshot?await this.store.deviceSnapshot(playerId):
   {state:await this._read(),rows:[],clears:[]};
  // A failed transaction keeps its first snapshot in this tab until retry.
  if(this.deviceRuns.size)snapshot.rows.push(...this.deviceRuns.values());
  return {...summarizeDevice(playerId,snapshot),clears:snapshot.clears};
 }
 async listDeviceRuns(playerId){return playerId?(await this.deviceSummary(playerId)).runs:[];}
 async getDeviceBest(playerId){return (await this.deviceSummary(playerId)).best;}
 async getOwnBest({playerId,rulesetId=HALL_CURRENT_RULESET}={}){return copy((await this._read()).best[key(playerId,rulesetId)]??null);}
 async getStatus({playerId,rulesetId=HALL_CURRENT_RULESET}={}){
  const s=await this._read(),owner=key(playerId,rulesetId),saved=s.statuses[owner],best=s.best[owner];
  const known=saved?.policy===HALL_SUBMISSION_POLICY&&saved.playerId===playerId&&saved.rulesetId===rulesetId
    &&best&&saved.requestKey===hallRequestKey(best)&&(!saved.uid||!this.currentUid||this.currentUid===saved.uid);
  const state=!this.configured?'UNCONFIGURED':!publicRuleset(rulesetId)?'INELIGIBLE_RULESET':
   !this.persistent?'STORAGE_FAILED':s.participation?.[consentKey(playerId)]===false?'OPTED_OUT':
   this.blocked.has(playerId)?'STORAGE_FAILED':!participates(s,playerId)&&known&&saved.state==='PENDING'?'LOCAL_ONLY':known?saved.state:saved||best?'LOCAL_ONLY':'NONE';
  return {state,persistent:this.persistent,uid:this.currentUid};}
 async listTop({rulesetId=HALL_CURRENT_RULESET,shouldContinue=()=>true}={}){
  if(!this.configured)throw Object.assign(Error('공용 랭킹 미연결'),{code:'UNCONFIGURED'});
  if(!shouldContinue())throw Object.assign(Error('랭킹 조회를 중단했습니다.'),{code:'cancelled'});
  const uid=await this.transport.getUid({shouldContinue});this.currentUid=uid;
  if(!shouldContinue())throw Object.assign(Error('랭킹 조회를 중단했습니다.'),{code:'cancelled'});
  return {entries:await this.transport.listTop({rulesetId,shouldContinue}),uid};
 }
 flush({shouldContinue=()=>true}={}){if(this._flush)return this._flush;this._flush=this._flushPending(shouldContinue).finally(()=>{this._flush=null;});return this._flush;}
 async _flushPending(shouldContinue){
  if(!this.configured)return {status:'UNCONFIGURED'};
  if(!shouldContinue())return {status:'PENDING',code:'cancelled'};
  const canSend=(row,s)=>sendable(row,s)&&!this.blocked.has(row.playerId);
  const initial=await this._read();
  if(!Object.values(initial.pending).some(row=>canSend(row,initial)))return {status:'EMPTY'};
  if(!shouldContinue())return {status:'PENDING',code:'cancelled'};
  let uid;try{uid=await this.transport.getUid({shouldContinue});this.currentUid=uid;}catch(error){this._notify();return {status:'PENDING',code:error.code??'AUTH'};}
  if(!shouldContinue())return {status:'PENDING',code:'cancelled'};
  await this._update(s=>{const next=copy(s);for(const [id,entry]of Object.entries(next.pending))if(canSend(entry,next)&&entry.uid===null){
   const boundKey=pendingKeyFor(uid,key(entry.playerId,entry.candidate.rulesetId)),old=next.pending[boundKey],candidate=chooseEnded(old?.candidate,entry.candidate);
   const chosen=old&&candidate.runId===old.candidate.runId?old:entry;
   next.pending[boundKey]={...chosen,candidate,uid,requestKey:hallRequestKey(candidate)};delete next.pending[id];
  }return next;});
  const snapshot=await this._read();
  const pending=Object.entries(snapshot.pending).filter(([,row])=>canSend(row,snapshot)&&row.uid===uid);
  const groups=new Map();
  for(const pair of pending){
   const id=pair[1].candidate.rulesetId;
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(pair);
  }
  let denied;
  for(const entries of groups.values()){
   const [id,winner]=entries.reduce((best,pair)=>compareFirestoreHallScores(pair[1].candidate,best[1].candidate)<0?pair:best);
   const valid=()=>shouldContinue()&&this.currentUid===uid&&!this.blocked.has(winner.playerId);
   if(!valid())return {status:'PENDING',code:'cancelled'};
   let result,error;
   try{
    const cut=await this.transport.readCut({rulesetId:winner.candidate.rulesetId,shouldContinue:valid});
    const latest=await this._read();
    if(!valid()||!matches(latest.pending[id],winner)||!canSend(winner,latest))return {status:'PENDING',code:'cancelled'};
    result=qualifiesFirestoreHallCut(publicCandidate(winner.candidate),cut)?
      await this.transport.submit(winner.candidate,{expectedUid:uid,shouldContinue:valid}):{status:'OUTSIDE_TOP50'};
    if(!['REGISTERED','KEPT','OUTSIDE_TOP50'].includes(result?.status))throw Object.assign(Error('잘못된 랭킹 응답'),{code:'invalid-response'});
    if(result.record?.uid&&result.record.uid!==uid)throw Object.assign(Error('인증 변경'),{code:'AUTH_CHANGED'});
   }catch(e){error=e;}
   if(error?.code==='AUTH_CHANGED'){this._notify();return {status:'PENDING',code:error.code,retryable:false};}
   // A cut may still have the old rules while another board is available.
   // Keep this group's candidate intact and never retry it in the same flush.
   if(['permission-denied','firestore/permission-denied'].includes(error?.code)){
    denied={status:'PENDING',code:error.code,retryable:true};
    continue;
   }
   const terminal=error&&terminalCodes.has(error.code);
   if(error&&!terminal){this._notify();return {status:'PENDING',code:error.code??'NETWORK',retryable:true};}
   await this._update(s=>{
    if(!matches(s.pending[id],winner)||!canSend(winner,s)||this.currentUid!==uid)return s;
    for(const [entryId,sent] of entries){
     if(!matches(s.pending[entryId],sent)||!canSend(sent,s))continue;
     const owner=key(sent.playerId,sent.candidate.rulesetId);
     delete s.pending[entryId];
     if(s.best[owner]&&hallRequestKey(s.best[owner])===sent.requestKey){
      s.statuses[owner]=receipt(sent,entryId!==id?'LOCAL_ONLY':terminal?'REJECTED':result.status);
      if(terminal&&entryId===id)s.statuses[owner].code=error.code;
     }
    }
    return s;
   });
   this._notify();
   if(terminal)return {status:'REJECTED',code:error.code};
  }
  if(denied){this._notify();return denied;}
  if(shouldContinue()&&groups.size&&this.currentUid===uid){
   const s=await this._read();
   if(Object.values(s.pending).some(row=>canSend(row,s)&&(row.uid===uid||row.uid===null)))return this._flushPending(shouldContinue);
  }
  return {status:'COMPLETE'};
 }
}
