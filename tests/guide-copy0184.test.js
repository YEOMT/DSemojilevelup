import test from 'node:test';
import assert from 'node:assert/strict';
import {battleLearningGuide} from '../src/data/battleLearningGuide.js';
import {getEncounter,roundsForRun} from '../src/data/stages.js';
import {PLAY_FEEDBACK_POLICY} from '../src/data/playFeedbackPolicy.js';
import {targetGrammarModel} from '../src/ui/targetGrammar.js';
import {describeBoss} from '../src/ui/bossGuideModel.js';
import {soundButtonState} from '../src/ui/soundControls.js';

const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const run=(stageId,roundIndex,version='0.14.0')=>({version,playFeedbackPolicy:version==='0.14.0'?PLAY_FEEDBACK_POLICY:undefined,status:'BATTLE',progress:{stageId,roundIndex},rng:{encounter:{state:971,cursor:12}}});

test('0.18.4 all regional grammar guides retain full versioned conditions and omit boss mechanics',()=>{
 for(const version of ['0.14.0','0.12.1'])for(let n=1;n<=10;n++){
  const state=run('stage.'+String(n).padStart(2,'0'),0,version);
  for(let i=0;i<roundsForRun(state).length;i++){
   const s=freeze({...state,progress:{...state.progress,roundIndex:i}}),before=JSON.stringify(s),g=battleLearningGuide(s),model=targetGrammarModel(s);
   assert.deepEqual(model.conditions,g.bonusHelp,`${version}/${n}/${i} complete bonus conditions`);
   assert.ok(model.topics.length&&model.topics.every(t=>t.pattern),`${version}/${n}/${i} grammar structures`);
   assert.doesNotMatch(JSON.stringify(model),/예견|두 실|세 실|보호막|빙결핵|회복 저지|봉인|보스 미리보기/);
   assert.equal(JSON.stringify(s),before,'guide leaves state and RNG unchanged');
  }
 }
 const harbor=targetGrammarModel(run('stage.02',3));assert.match(harbor.conditions.join(' '),/SVO \+ to\/for는 4형식이 아닙니다/);
 const fate=targetGrammarModel(run('stage.10',4));assert.match(fate.conditions.join(' '),/조건절·가정법·과거완료/);assert.match(fate.conditions.join(' '),/현재완료진행만으로는 지역 보너스를 받지 않습니다/);
 assert.deepEqual(fate.topics.map(t=>t.label),['현재분사 분사구문','과거분사 분사구문','가정법 과거','가정법 과거완료']);
});

test('0.18.4 finale grammar reads only a confirmed current task, never future task plans',()=>{
 const s=run('stage.final',1),enemy=structuredClone(getEncounter('stage.final',1,s.version));
 enemy.bossMechanic.activeTask={type:'TENSE',target:'PRESENT_PERFECT'};s.combat={enemyState:enemy};
 const before=JSON.stringify(s),model=targetGrammarModel(freeze(s));
 assert.deepEqual(model.topics,[{label:'현재완료',pattern:'주어 + have/has + p.p.',example:'I have seen you.'}]);
 assert.equal(model.bonus,null);assert.deepEqual(model.conditions,[]);assert.equal(JSON.stringify(s),before);
 const next={...s,combat:{enemyState:{...enemy,bossMechanic:{id:'FINALE_DEEP'}}}};
 Object.defineProperty(next.combat.enemyState.bossMechanic,'activeTask',{get(){throw Error('unconfirmed task read');}});
 assert.equal(targetGrammarModel(next,{preview:true}).topics.length,5);
 assert.doesNotMatch(JSON.stringify(targetGrammarModel(next,{preview:true})),/지역 보너스 없음|봉인|전투 시작 후/);
});

test('0.18.4 boss guides omit placeholder states but preserve strict release conditions and limits',()=>{
 const deep=structuredClone(getEncounter('stage.final',1,'0.14.0'));
 Object.assign(deep.bossMechanic,{orderedSealTargets:[],activeTask:null,completedRuneSeals:0,sealedRuneInstanceId:null});
 const d=describeBoss(freeze(deep));assert.deepEqual(d.statusLines,[]);
 const text=JSON.stringify(d);assert.match(text,/최대 2개/);assert.match(text,/룬 적용 전 위력이 양수/);assert.match(text,/해방한 공격부터/);assert.match(text,/×1.25를 1회/);assert.match(text,/다음 턴부터 봉인/);assert.match(text,/배치할 수 없지만 버릴 수 있습니다/);
 assert.doesNotMatch(text,/봉인 · 없음|해방 과제 · 없음|전투 시작 후 과제 표시/);
 for(const [stage,index,label]of [['stage.06',4,'코어'],['stage.08',4,'인장'],['stage.10',4,'두 실'],['stage.final',0,'방어막']]){
  const enemy=getEncounter(stage,index,'0.14.0',PLAY_FEEDBACK_POLICY),g=describeBoss(enemy,{preview:true});
  assert.deepEqual(g.statusLines,[]);assert.match(JSON.stringify(g),new RegExp(label+'.*격파 불가'));assert.match(JSON.stringify(g),/HP 1/);assert.match(JSON.stringify(g),/공격부터 격파/);
 }
});

test('0.18.4 speaker icon describes settings action, mute and resume state without changing audio',()=>{
 for(const a of [{muted:true,context:{state:'running'}},{muted:false,context:{state:'running'}},{muted:false,context:{state:'interrupted'}},{muted:false,context:null}]){
  const before=JSON.stringify(a),s=soundButtonState(freeze(a));assert.match(s.label,/소리 설정 열기/);assert.equal(JSON.stringify(a),before);
  assert.equal(s.icon,a.muted?'🔇':a.context?.state==='running'?'🔊':'🔈');
  assert.match(s.label,a.muted?/음소거 중/:/음소거 해제/);
  if(!a.muted&&a.context?.state!=='running')assert.match(s.label,/재생 시작 필요/);
 }
});
