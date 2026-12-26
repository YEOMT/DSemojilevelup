import {CORRIDOR_INITIAL} from '../data/corridorPolicy.js';
import {hasBalance099} from '../data/betaPolicy.js';
import {safeInteger,multiplyFloor} from './numeric.js';

const pierced={'stage.07':[17,20],'stage.08':[33,40],'stage.09':[4,5],'stage.10':[17,20]};
const percentOf=ratio=>ratio?100*(ratio.den-ratio.num)/ratio.den:0;

export function normalResistanceRatio(version,stageId,kind,policy){
 if(kind!=='NORMAL'||!['0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version))return null;
 const standard=CORRIDOR_INITIAL.resistance[stageId]??null;
 return standard&&hasBalance099(policy)&&(policy.config?.difficulty??policy.difficulty)===1?{num:4,den:5}:standard;
}

/** A single attack owns this reduction. Only the region event just awarded
 * by the encounter can pierce it. No enemy status changes or extra damage. */
export function resolveNormalResistance({version,stageId,kind,power,hp,balancePolicy,difficulty,regionEvent}){
 safeInteger(power,'preResistancePower',{min:0});safeInteger(hp,'enemy hp',{min:0});
 const policy={balancePolicy,difficulty};
 let ratio=normalResistanceRatio(version,stageId,kind,policy);
 const details={};
 if(ratio&&hasBalance099(policy)){
  if(![1,2].includes(difficulty))throw new TypeError('저항 난이도가 없습니다.');
  const basePercent=percentOf(ratio);
  const target=power>0&&regionEvent?.phase==='REGION'&&regionEvent.sourceId===stageId&&regionEvent.evidenceRefs?.length>0;
  const breakthrough=target?(difficulty===1?'BREAK':'PIERCE'):null;
  if(target){
   const [num,den]=difficulty===1?[1,1]:pierced[stageId];
   ratio={num,den};
  }
  Object.assign(details,{basePercent,breakthrough,evidenceRefs:target?[...regionEvent.evidenceRefs]:[],
   labelKo:target?`저항 ${difficulty===1?'돌파':'관통'}! ${basePercent}% → ${percentOf(ratio)}%`:`기본 저항 −${basePercent}%`});
 }
 const postResistancePower=ratio?multiplyFloor(power,ratio):power;
 return {applied:!!ratio,ratio:ratio?{...ratio}:null,percent:percentOf(ratio),...details,
  preResistancePower:power,postResistancePower,preventedByResistance:power-postResistancePower,
  finalPower:postResistancePower,actualHpLoss:Math.min(hp,postResistancePower),enemyHpAfter:Math.max(0,hp-postResistancePower),overkill:Math.max(0,postResistancePower-hp)};
}
