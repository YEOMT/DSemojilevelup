import {applyBossRules,bossRulesFor} from './bossPolicy.js';
import {hasPlayFeedback} from './playFeedbackPolicy.js';
import {initialFateThreads} from '../engine/fateThreads.js';
import {STAGE_FINAL} from './finalePolicy.js';
import {STAGE10,STAGE10_CLAUSE} from './stage10.js';
import {STAGE9} from './stage9.js';
import {LIBRARY_CONFIRMED} from './libraryPolicy.js';
import {STAGE8} from './stage8.js';
import {STAGE7} from './stage7.js';
import {STAGE5} from './stage5.js';
import {STAGE6} from './stage6.js';
import {hasFinaleCampaign,hasCorridorCampaign,hasLibraryCampaign,hasEmberCampaign,hasTimeCampaign,hasSkyCampaign,hasDesertCampaign,hasSnowCampaign} from './campaignFeatures.js';
import {STAGE4} from './stage4.js';
import { STAGE1, getStage1Encounter, stageRoundsForRun } from './stage1.js';
import { STAGE2 } from './stage2.js';
import { STAGE3 } from './stage3.js';
import { clone,deepFreeze } from '../contracts.js';

export { STAGE1, STAGE2, STAGE3, STAGE4, STAGE5, STAGE6, STAGE7, STAGE8, STAGE9, STAGE10, STAGE_FINAL };
export const STAGE_BY_ID = Object.freeze({ [STAGE1.id]: STAGE1, [STAGE2.id]: STAGE2, [STAGE3.id]:STAGE3, [STAGE4.id]:STAGE4, [STAGE5.id]:STAGE5, [STAGE6.id]:STAGE6, [STAGE7.id]:STAGE7, [STAGE8.id]:STAGE8, [STAGE9.id]:STAGE9, [STAGE10.id]:STAGE10, [STAGE_FINAL.id]:STAGE_FINAL });
export const STAGE_VERSION = 'stage.0.2.0';
export const isCurrentCampaign = run => ['0.2.0','0.2.1','0.2.2','0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version);
// The first Sky and Desert campaigns included this copy in their stage snapshots.
const SKY_ORIGINAL=deepFreeze({...STAGE4,
  bossHintKo:'연결의 보호막: 절을 잇는 접속사 공격으로 해제합니다.\n보호막이 남아 있으면 피해가 50%로 줄어듭니다.',
  rounds:STAGE4.rounds.map(r=>r.battleNumber===17?{...r,focusKo:'접속사로 절을 잇기'}:r)
});
const POLISH_HP={'stage.04':[520,570,620,680,760],'stage.05':[620,670,720,780,960]};
const POLISH_STAGES=deepFreeze(Object.fromEntries([STAGE4,STAGE5].map(s=>[s.id,{...clone(s),rounds:s.rounds.map((r,i)=>({...clone(r),hp:POLISH_HP[s.id][i]}))}])));
const LIBRARY_STAGES=deepFreeze(Object.fromEntries(Object.values(STAGE_BY_ID).map(stage=>[stage.id,{...clone(POLISH_STAGES[stage.id]??stage),rounds:(POLISH_STAGES[stage.id]??stage).rounds.map(r=>{const n=Number(stage.id.slice(-2));if(!Number.isFinite(n)||n>8||r.kind!=='REGIONAL_BOSS')return clone(r);const next={...clone(r),hp:LIBRARY_CONFIRMED.existingBossHp[n-1]};if(n===3){next.bossMechanic.policyVersion='0.9.0';next.bossMechanic.phases=next.bossMechanic.phases.map(p=>({...p,hp:280,maxHp:280}));}return next;})}])));
const PATCH0101_HP=deepFreeze({'stage.02':[200,270,360,750],'stage.03':[300,320,360,400,780],'stage.04':[500,530,570,600,1000],'stage.05':[640,680,740,800,1300]});
const PATCH0101_STAGES=deepFreeze(Object.fromEntries(Object.entries(LIBRARY_STAGES).map(([id,s])=>[id,{...clone(s),rounds:s.rounds.map((r,i)=>{const next={...clone(r),hp:PATCH0101_HP[id]?.[i]??r.hp};if(id==='stage.03'&&r.kind==='REGIONAL_BOSS'){next.bossMechanic.policyVersion='0.10.1';next.bossMechanic.phases=next.bossMechanic.phases.map(p=>({...p,hp:260,maxHp:260}));}return next;})}])));
export function stageForRun(run){
  const stage=campaignStage(run);
  if(run.config?.bossPolicy===undefined)return stage;
  const source=stage.id===STAGE1.id?stageRoundsForRun(run):stage.rounds;
  const rounds=source.map(r=>applyBossRules(r,run.config));
  const rules=bossRulesFor(run.config,rounds.at(-1).battleNumber);
  let hint=stage.bossHintKo;
  if(rules.veilReductionPct)hint=hint.replace('75%',rules.veilReductionPct+'%');
  if(rules.release==='validFunctionCardOrExistingClause')hint='연결어 카드를 한 장 바르게 쓰거나 두 절을 이으세요. 해제 전에는 피해가 절반으로 줄어듭니다.';
  if(rules.safeSealsMax===2)hint=hint.replace('1장','최대 2장');
  if(rules.crystals)hint=hint.replace('5개',rules.crystals+'개');
  if(rules.relativeRoles==='sameBattle')hint='이번 전투에서 주격과 목적격 관계절을 각각 사용하세요. 서로 다른 턴에 달성하거나 한 문장으로 인장을 풀 수 있습니다. 목적격 관계대명사는 생략할 수 있습니다.';
  if(rules.regenCap)hint=hint.replace('1000',String(rules.regenCap));
  return deepFreeze({...stage,rounds,...(hint?{bossHintKo:hint}:{})});
}
function campaignStage(run) {
  const stage = STAGE_BY_ID[run?.progress?.stageId ?? STAGE1.id];
  if(stage?.id===STAGE_FINAL.id){if(!hasFinaleCampaign(run))throw new RangeError('Finale requires a 0.11 campaign');return STAGE_FINAL;}
  if(stage?.id===STAGE10.id&&!hasCorridorCampaign(run))throw new RangeError('Stage 10 requires a 0.10 campaign');
  if(stage?.id===STAGE9.id&&!hasLibraryCampaign(run))throw new RangeError('Stage 9 requires a 0.9 campaign');
  if(stage?.id===STAGE8.id&&!['0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version))throw new RangeError('Stage 8 requires a 0.8 campaign');
  if(stage?.id===STAGE7.id&&!hasEmberCampaign(run))throw new RangeError('Stage 7 requires a 0.7 campaign');
  if(stage?.id===STAGE6.id&&!hasSnowCampaign(run))throw new RangeError('Stage 6 requires a 0.6 campaign');
  if (stage?.id===STAGE4.id&&!hasSkyCampaign(run))throw new RangeError('Stage 4 requires a 0.4 campaign');
  if(stage?.id===STAGE4.id&&['0.4.0','0.5.0'].includes(run.version))return SKY_ORIGINAL;
  if(stage?.id===STAGE5.id&&!hasDesertCampaign(run))throw new RangeError('Stage 5 requires a 0.5 campaign');
  if (!stage || stage.id === STAGE2.id && !isCurrentCampaign(run)||stage.id===STAGE3.id&&!['0.3.0','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)) throw new RangeError('Unsupported stage for this campaign version');
  if(run.version==='0.14.0'&&stage.id===STAGE10.id)return hasPlayFeedback(run)?{...STAGE10_CLAUSE,rounds:STAGE10_CLAUSE.rounds.map((r,i)=>i===4?{...r,bossMechanic:initialFateThreads()}:r)}:STAGE10_CLAUSE;
  if(['0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version))return hasFinaleCampaign(run)&&stage.id===STAGE10.id?{...PATCH0101_STAGES[stage.id],exitStatus:'STAGE_CLEAR',nextStageImplemented:true}:PATCH0101_STAGES[stage.id];
  if(hasLibraryCampaign(run))return LIBRARY_STAGES[stage.id];
  return ['0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)?(POLISH_STAGES[stage.id]??stage):stage;
}
export const getStageForRun = stageForRun;
export function roundsForRun(run) {
  const stage=stageForRun(run);return stage.id === STAGE1.id && !run.config?.bossPolicy ? stageRoundsForRun(run) : stage.rounds;
}
export function getEncounter(stageId, roundIndex, gameVersion = '0.2.0', playFeedbackPolicy, config) {
  if (stageId === STAGE1.id && !config?.bossPolicy) return getStage1Encounter(roundIndex, gameVersion);
  const stage=stageForRun({version:gameVersion,playFeedbackPolicy,config,progress:{stageId}});
  if (!Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex >= stage.rounds.length) throw new RangeError('Invalid stage round index');
  const round = clone(stage.rounds[roundIndex]);
  return { ...round, hpMax: round.hp, stageId };
}
