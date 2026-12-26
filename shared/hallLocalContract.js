// Shared wire contract and pure transaction reducer. No game implementation or client secrets.
export const isStarterDeckId=id=>['traveler','herald','editor','collector','storyteller'].includes(id);
export const HALL_SCHEMA_VERSION=1;
export const HALL_CURRENT_RULESET='syntax-atlas.0.15.0';
// The old board remains addressable; old rows do not imply a difficulty.
export const DIFFICULTY_RULESETS=Object.freeze(['syntax-atlas.095.d1','syntax-atlas.095.d2']);
export const publicRuleset=id=>id===HALL_CURRENT_RULESET||DIFFICULTY_RULESETS.includes(id);
export const difficultyLabel=id=>DIFFICULTY_RULESETS.includes(id)?'난이도 '+(DIFFICULTY_RULESETS.indexOf(id)+1):'기존';
export const HALL_LIMIT=50;
const own=(value,fields)=>value&&Object.getPrototypeOf(value)===Object.prototype&&Object.keys(value).every(k=>fields.includes(k));
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const string=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const candidateFields=['schemaVersion','displayName','runId','rulesetId','clearedBattles','bestDamage','bestSentence','bestAttackId','bestAttackBattle'];
export function validateHallCandidate(value,{currentOnly=false}={}){
 if(!own(value,[...candidateFields,'starterDeckId'])||
    ('starterDeckId' in value&&(!DIFFICULTY_RULESETS.includes(value.rulesetId)||!isStarterDeckId(value.starterDeckId)))||value.schemaVersion!==HALL_SCHEMA_VERSION)throw Error('랭킹 기록 형식이 잘못되었습니다.');
 if(!string(value.displayName,30)||!string(value.runId,200)||!string(value.rulesetId,100))throw Error('랭킹 식별 정보가 잘못되었습니다.');
 if(currentOnly&&value.rulesetId!==HALL_CURRENT_RULESET)throw Error('현재 공용 랭킹과 다른 규칙입니다.');
 if(!integer(value.clearedBattles,0,50)||!integer(value.bestDamage,0,Number.MAX_SAFE_INTEGER))throw Error('랭킹 수치가 잘못되었습니다.');
 if(value.bestDamage===0){if(value.bestSentence!==null||value.bestAttackId!==null||value.bestAttackBattle!==null)throw Error('공격 없는 기록에 문장을 넣을 수 없습니다.');}
 else if(!string(value.bestSentence,2425)||!string(value.bestAttackId,200)||!integer(value.bestAttackBattle,1,Math.min(50,value.clearedBattles+1)))throw Error('최고 공격과 진행도가 일치하지 않습니다.');
 return true;
}
export function validateHallRow(row){
 if(!own(row,[...candidateFields,'uid','acceptedAt'])||!string(row.uid,128)||!integer(row.acceptedAt,0,Number.MAX_SAFE_INTEGER))throw Error('공용 랭킹 행이 잘못되었습니다.');
 const candidate=Object.fromEntries(candidateFields.map(k=>[k,row[k]]));validateHallCandidate(candidate,{currentOnly:true});return true;
}
export const scoreComparison=(a,b)=>b.clearedBattles-a.clearedBattles||b.bestDamage-a.bestDamage;
export const compareHallRows=(a,b)=>scoreComparison(a,b)||a.acceptedAt-b.acceptedAt||(a.uid<b.uid?-1:a.uid>b.uid?1:0);
export const hallRulesetPath=ruleset=>{if(ruleset!==HALL_CURRENT_RULESET)throw Error('지원하지 않는 공용 랭킹 규칙입니다.');return ruleset.replaceAll('.','_');};
export const hallUidKey=uid=>encodeURIComponent(uid).replaceAll('.','%2E');
export function hallRequestKey(candidate){validateHallCandidate(candidate);const fields=candidate.starterDeckId?[...candidateFields,'starterDeckId']:candidateFields;return JSON.stringify(fields.map(k=>candidate[k]));}
export function selectHallCandidate(previous,candidate){
 validateHallCandidate(candidate);if(!previous)return structuredClone(candidate);validateHallCandidate(previous);
 if(previous.rulesetId!==candidate.rulesetId)throw Error('다른 규칙 기록을 합칠 수 없습니다.');
 // Replace a whole run, never combine another run's progress and best sentence.
 if(scoreComparison(candidate,previous)<0)return structuredClone(candidate);
 if(scoreComparison(candidate,previous)===0&&candidate.runId===previous.runId)return {...structuredClone(previous),displayName:candidate.displayName};
 return structuredClone(previous);
}
/** receivedAt is captured once by the callable, outside every retry of this reducer. */
export function reduceHallTop(current,candidate,uid,receivedAt){
 validateHallCandidate(candidate,{currentOnly:true});if(!string(uid,128)||!integer(receivedAt,0,Number.MAX_SAFE_INTEGER))throw Error('인증 또는 접수 시각이 잘못되었습니다.');
 const rows=Object.values(current??{});rows.forEach(validateHallRow);
 const old=rows.find(r=>r.uid===uid);let next;
 if(old&&scoreComparison(candidate,old)>=0){next={...old,...(scoreComparison(candidate,old)===0?{displayName:candidate.displayName}:{})};}
 else next={...structuredClone(candidate),uid,acceptedAt:receivedAt};
 const top=[...rows.filter(r=>r.uid!==uid),next].sort(compareHallRows).slice(0,HALL_LIMIT);
 return Object.fromEntries(top.map(row=>[hallUidKey(row.uid),row]));
}
export function hallSubmissionResult(top,candidate,uid){
 const rows=Object.values(top??{}).sort(compareHallRows);rows.forEach(validateHallRow);
 const own=rows.find(r=>r.uid===uid);
 return {status:!own?'OUTSIDE_TOP50':scoreComparison(own,candidate)<0?'KEPT':'REGISTERED',record:own??null};
}
