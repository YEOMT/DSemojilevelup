// Use the supplied kit's unmodified input rows and the real #81 engine.
// node tests/beta093-compare.mjs .local-validation/beta093/final1
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {submit,choose} from './helpers/grammar0244.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {submit as previous} from '../.local-validation/beta092/base81/tests/helpers/grammar0244.js';
import {libraryTargetEvidence as olderGoals} from '../.local-validation/beta092/base81/src/engine/libraryEvidence.js';

const source=process.argv[2];
const load=name=>readFileSync(source+'/'+name+'.jsonl','utf8').trim().split(/\r?\n/).map(JSON.parse);
const columns=['등급','위력','실제 피해','주절','선택 형태','교정','재분석 가능한 예문','도서관 목표','관계절'];
const rows=[['분류','입력','기대',...['#81','093'].flatMap(tag=>columns.map(x=>tag+' '+x))]];
const write=(name,rows)=>writeFileSync('docs/beta093/'+name+'.csv',
 rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')+'\n');
function describe(r,goals){
 const a=r.analysis;
 return [a.credit.grade,r.finalPower,r.actualHpLoss,a.mainFrameId??'-',
  r.sentenceSnapshot.orderedTokens.map(t=>t.selectionId).join(' '),
  a.issues.map(i=>i.messageKo).join(' / '),a.credit.grade==='ZERO'?'':a.credit.examples.join(' / '),
  goals(a).map(e=>e.kind).join(' '),(a.relativeClauses??[]).map(t=>t.relativeRole+' '+t.validity).join(' ')];
}
for(const row of [...load('original'),...load('extended')]){
 const old=previous(row.text).r,now=submit(row.text).r;
 assert.ok(row.ok,row.text);
 assert.equal(now.analysis.credit.grade,row.grade,row.text);
 assert.equal(now.finalPower,row.power,row.text);
 const a=now.analysis,t=now.sentenceSnapshot.orderedTokens;
 if(row.group==='content'||!row.group&&row.text.includes(' that ')&&!row.text.startsWith('I like')){
  assert.deepEqual(libraryTargetEvidence(a).map(r=>r.kind),['NOMINAL_THAT'],row.text);
  assert.equal(a.mainFrameId,'frame.svo',row.text);
  const marker=t.find(x=>x.surface==='that');
  assert.equal(a.resolvedTokenRoles.filter(r=>r.cardInstanceId===marker.cardInstanceId).length,1);
 }
 if(row.group==='relative'||!row.group&&row.text.startsWith('I like')){
  const [rel]=a.relativeClauses,[inf]=a.nonfinitePhrases;
  assert.equal(a.mainFrameId,'frame.svo',row.text);
  assert.equal(rel.range[1],t.length,row.text);
  assert.equal(rel.objectRole,'DIRECT_OBJECT',row.text);
  assert.equal(rel.gapGovernorNodeId,inf.nodeId,row.text);
  assert.equal(inf.antecedentNodeId,rel.antecedentNodeId,row.text);
  assert.equal(inf.gapRole,'OBJECT',row.text);
  assert.deepEqual(libraryTargetEvidence(a),[],row.text);
 }
 if(row.group==='partial'||row.group==='guard'&&a.credit.grade!=='ZERO'){
  assert.equal(a.issues.length,1,row.text);
  assert.equal(a.credit.examples.length,1,row.text);
  assert.equal(choose(a.credit.examples[0].slice(0,-1)).analysis.credit.grade,'FULL',row.text);
 }
 rows.push([row.group??'original',row.text,row.want??row.expected,...describe(old,olderGoals),...describe(now,libraryTargetEvidence)]);
}
assert.equal(rows.length,149);
write('focus',rows);
console.log('physical comparisons',rows.length-1);

const mixed=[['작성기','이전 정책','이전 등급','이전 위력','현재 정책','현재 등급','현재 위력','복원·중복 방지']];
for(const version of [79,80,81]){
 const old=await import('../.local-validation/beta092/base'+version+'/tests/helpers/library-state.js');
 const {RunController}=await import('../src/game/runController.js');
 const {validateRunState}=await import('../src/services/localStore.js');
 const {registryForVersion}=await import('../src/data/language/index.js');
 const text='I feel that she is happy';
 const {c,slots}=old.assignedLibrary({version:'0.14.0',sentences:[text,text]});
 old.place(c,slots[0]);
 const first=old.checked(c,{type:'SUBMIT'}).resolution;
 assert.equal(first.finalPower,0);
 old.checked(c,{type:'FINISH_PRESENTATION',attackId:first.attackId});
 old.place(c,slots[1]);
 const json=JSON.stringify(c.getState());
 const load=json=>{
  const state=JSON.parse(json);
  validateRunState(state,registryForVersion(state));
  const latest=new RunController({profile:c.getProfile(),initialState:state});
  assert.equal(JSON.stringify(latest.getState()),json);
  return latest;
 };
 const restored=load(json),cmd={type:'SUBMIT',commandId:'upgrade.'+version};
 const current=old.checked(restored,cmd).resolution;
 assert.equal(current.analysis.credit.grade,'FULL');
 assert.equal(current.sentenceSnapshot.gradingPolicy,'grading.093.v1');
 const pending=load(JSON.stringify(restored.getState()));
 assert.equal(pending.dispatch(cmd).ok,false);
 const finish={type:'FINISH_PRESENTATION',attackId:current.attackId};
 old.checked(pending,finish);
 const done=load(JSON.stringify(pending.getState()));
 assert.equal(done.dispatch(finish).ok,false);
 const history=done.getState().stats.history;
 assert.equal(history.length,2);
 assert.deepEqual(history.find(r=>r.attackId===first.attackId),JSON.parse(json).stats.history[0]);
 assert.ok(current.actualHpLoss>0);
 mixed.push([version,first.sentenceSnapshot.gradingPolicy??'-',first.analysis.credit?.grade??first.status,
  first.finalPower,current.sentenceSnapshot.gradingPolicy,current.analysis.credit.grade,current.finalPower,'PASS']);
}
write('mixed',mixed);
console.log('receipt writers',mixed.length-1);
