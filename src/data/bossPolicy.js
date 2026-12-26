import {deepFreeze} from '../contracts.js';

export const BOSS_POLICY='boss.095.v1';

// Only authored differences are overlaid on the campaign's actual encounters.
const rows=deepFreeze({
  3:[{hp:400},{hp:400}],
  7:[{hp:650,veilReductionPct:50,openingVerbSwapMax:1},{hp:800,veilReductionPct:75,openingVerbSwapMax:0}],
  12:[{hp:630,phaseHp:[210,210,210]},{hp:780,phaseHp:[260,260,260]}],
  17:[{hp:1000,shieldReductionPct:50,release:'validFunctionCardOrExistingClause'},
      {hp:1000,shieldReductionPct:50,release:'existingClause'}],
  22:[{hp:1300,safeSealsMax:1},{hp:1300,safeSealsMax:2}],
  27:[{hp:1600,crystals:4},{hp:1600,crystals:5}],
  32:[{hp:1900,blackDust:5,scaleReductionPct:75},{hp:2100,blackDust:7,scaleReductionPct:75}],
  37:[{hp:2200,relativeRoles:'sameBattle'},{hp:2200,relativeRoles:'sameSentence'}],
  42:[{hp:3000,regenCap:600},{hp:3000,regenCap:1000}],
  47:[{hp:4500,mechanic:'FATE_FORESIGHT_THREADS'},{hp:5000,mechanic:'FATE_FORESIGHT_THREADS'}],
  48:[{hp:4500},{hp:5000}],
  49:[{hp:5400},{hp:6000}],
  50:[{hp:9000},{hp:10000}]
});

export function bossRulesFor(config,battle){
  if(config?.bossPolicy===undefined)return null;
  const {bossPolicy,difficulty}=config;
  if(bossPolicy!==BOSS_POLICY||![1,2].includes(difficulty)||!Number.isInteger(battle)||battle<1||battle>50)
    throw Error('잘못된 전투 난이도 또는 보스 정책입니다.');
  return deepFreeze({bossPolicy,difficulty,battle,...rows[battle]?.[difficulty-1]});
}

export function applyBossRules(round,config){
  const rules=bossRulesFor(config,round.battleNumber);
  if(!rules?.hp)return round;
  const result=structuredClone(round),m=result.bossMechanic;
  result.hp=rules.hp;
  switch(rules.battle){
    case 7:
      m.multiplier={num:1,den:100/(100-rules.veilReductionPct)};
      break;
    case 12:
      m.policyVersion=BOSS_POLICY;
      m.difficulty=rules.difficulty;
      m.phases.forEach((p,i)=>{p.maxHp=p.hp=rules.phaseHp[i];});
      break;
    case 17:
      m.release=rules.release;
      if(rules.release==='validFunctionCardOrExistingClause')result.focusKo='연결어 사용 또는 절 연결';
      break;
    case 22:
      if(rules.safeSealsMax===2)result.focusKo='손패 최대 두 장의 봉인에 대응하기';
      break;
    case 27:
      m.crystalsMax=m.crystalsRemaining=rules.crystals;
      m.brokenCardIds=[];
      result.focusKo='빙정 사본으로 빙결핵 '+rules.crystals+'개 깨기';
      break;
    case 37:
      m.relativeRoles=rules.relativeRoles;
      if(rules.relativeRoles==='sameBattle'){
        m.roleEvidence={};
        result.focusKo='이번 전투에서 주격·목적격 관계절';
      }
      break;
    case 42:
      m.healPerTurnEnd=rules.regenCap;
      break;
  }
  return deepFreeze(result);
}
