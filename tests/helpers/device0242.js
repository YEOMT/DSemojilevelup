import {buildClearRecord,rulesetForVersion} from '../../src/services/clearLeaderboard.js';
export function defeat(runId,n,version='0.14.0'){
  return {runId,version,status:'DEFEAT',settlementIds:Array.from({length:n},(_,i)=>runId+':'+(i+1)+':VICTORY')};
}
export function clear(runId,playerId,finalPower,campaignVersion='0.14.0'){
  const rulesetId=rulesetForVersion(campaignVersion);
  const bestAttackSnapshot={rulesetId,campaignVersion,languageVersion:campaignVersion,scorePolicyVersion:'test',
    runId,attackId:'hit',battleNumber:1,stageId:'stage.01',finalPower,actualHpLoss:1,overkill:finalPower-1,
    submittedTokens:[{cardDefId:'a',lexemeId:'a',selectedFormId:'a',surface:'Run',position:0}],
    ...(campaignVersion==='0.14.0'?{punctuation:[]}:{}),sentenceText:'Run',recordedActionSequence:1};
  const completionEvidence={boundary:'FINAL50_CLEAR',phaseClearReceipts:[48,49,50].map(battleNumber=>({
    runId,battleNumber,settlementId:runId+':'+battleNumber+':VICTORY'}))};
  return buildClearRecord({runId,playerId,displayName:playerId.slice(0,18),campaignVersion,rulesetId,bestAttackSnapshot,completionEvidence,eligible:true});
}
