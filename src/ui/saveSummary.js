import {stageForRun} from '../data/stages.js';
import {hasFinaleCampaign} from '../data/campaignFeatures.js';
import {resolvePresentationRegion} from '../services/presentationRegion.js';
import {stageDisplayName} from './displayText.js';

export const checkpoint = run => run && JSON.stringify([run.runId, run.revision]);
export const unsaved = (run, saved) => !!run && !['DEFEAT','CONTENT_COMPLETE'].includes(run.status)
  && checkpoint(run) !== saved;

export function saveSummary(run) {
  const unknown = '저장 정보가 부족해요. 불러오기 전에 확인해 주세요.';
  const id = resolvePresentationRegion(run);
  if (!id || !run.progress?.stageId) return unknown;
  let place;
  try {
    place = stageDisplayName(stageForRun({...run, progress:{...run.progress,stageId:id}}));
  } catch { return unknown; }
  const {battleNumber:n,contentBoundary} = run.progress;
  if (run.status === 'CONTENT_COMPLETE') {
    const final = run.clearKind === 'FINAL_CLEAR' && contentBoundary === 'FINAL50_CLEAR'
      && hasFinaleCampaign(run) && id==='stage.final' && n===50 && run.runId
      && Array.isArray(run.settlementIds) && run.settlementIds.includes(run.runId+':50:VICTORY');
    return final ? '50전 완주' : place+' · 제공 구간 완료';
  }
  if (run.status === 'STAGE_CLEAR') return place+' 클리어';
  if (run.status === 'SHOP') return place+(run.shop?.stageId === 'stage.final' ? ' · 마지막 준비 상점' : ' · 상점');
  const choice = run.entryChoice?.pending || run.waterwaysEntryChoice?.pending;
  const phase = {STAGE_INTRO:choice?'입장 카드 선택':'지역 입장',BATTLE:run.combat?.phase==='EDIT'?'전투 중':'전투 준비',
    BETWEEN_BATTLES:'다음 전투 준비', REWARD:'보상 선택', DEFEAT:'원정 종료'}[run.status];
  if (!phase || !Number.isInteger(n) || n<1 || n>50) return unknown;
  return [place, n+(hasFinaleCampaign(run)?'/50전':'전'), phase].join(' · ');
}
