import test from 'node:test';
import assert from 'node:assert/strict';
import {checkpoint,unsaved,saveSummary} from '../src/ui/saveSummary.js';
import {assignedFinale,enterFinale} from './helpers/finale-state.js';
import {SHOP_FLOW_POLICY} from '../src/game/shopFlow.js';

const state=(status,n,stage='stage.final')=>({
 version:'0.14.0',runId:'qa',revision:3,status,progress:{stageId:stage,battleNumber:n},
 config:{shopFlowPolicy:SHOP_FLOW_POLICY},combat:{phase:'EDIT'}
});
test('0.21.1 real finale save and the presentation region of its shop',()=>{
 const {c}=assignedFinale();enterFinale(c);const run=c.getState(),before=structuredClone(run);
 assert.equal(saveSummary(run),'통사의 근원 · 48/50전 · 전투 중');
 assert.deepEqual(run,before);
 assert.equal(saveSummary({...state('SHOP',48),shop:{stageId:'stage.final'}}),'별의 회랑 · 마지막 준비 상점');
 for(const n of [48,49,50])assert.equal(saveSummary(state('BATTLE',n)),'통사의 근원 · '+n+'/50전 · 전투 중');
});
test('0.21.1 slot preview only advertises completion for a settled final victory',()=>{
 const run={...state('CONTENT_COMPLETE',50),clearKind:'FINAL_CLEAR'};
 run.progress.contentBoundary='FINAL50_CLEAR';
 assert.doesNotMatch(saveSummary(run),/50전 완주/);
 run.settlementIds=['qa:50:VICTORY'];assert.equal(saveSummary(run),'50전 완주');
 assert.equal(saveSummary({...state('CONTENT_COMPLETE',47,'stage.10'),version:'0.10.2'}),'별의 회랑 · 제공 구간 완료');
 assert.equal(saveSummary(state('STAGE_CLEAR',37,'stage.08')),'고대의 수로도시 클리어');
 for(const bad of [null,{}, {status:'SHOP'},state('BATTLE',50,'invalid')])assert.match(saveSummary(bad),/부족/);
});
test('0.21.1 checkpoint includes run ID and revision in every playable phase',()=>{
 for(const [status,phase] of Object.entries({BATTLE:'전투 중',STAGE_INTRO:'지역 입장',REWARD:'보상 선택',BETWEEN_BATTLES:'다음 전투 준비',SHOP:'상점',STAGE_CLEAR:'클리어'})){
  const run=state(status,37,'stage.08'),saved=checkpoint(run);
  assert.ok(saveSummary(run).endsWith(phase));
  assert.equal(unsaved(run,saved),false);
  assert.equal(unsaved({...run,revision:4},saved),true);
  assert.equal(unsaved({...run,runId:'other'},saved),true);
  for(const end of ['DEFEAT','CONTENT_COMPLETE'])assert.equal(unsaved({...run,status:end},null),false);
 }
 assert.match(saveSummary({...state('STAGE_INTRO',33,'stage.08'),waterwaysEntryChoice:{pending:true}}),/입장 카드 선택$/);
});
