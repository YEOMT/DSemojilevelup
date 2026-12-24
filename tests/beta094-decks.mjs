// Actual generators, diagnosed at assigned battle boundaries. No reseeding after start.
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {VOCABULARY_MODES} from '../src/game/deck.js';
import {newProfile} from '../src/services/localStore.js';
import {buildBossPaths} from '../src/game/bossPaths.js';
import {checked} from './helpers/waterways-state.js';
const rows=[];
const counts={12:1,27:0,37:1,42:2,47:2};
for(const vocabularyMode of VOCABULARY_MODES)for(const seed of ['r2-beta','morning','library','school-wednesday','r2-extra']){
 const c=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed,vocabularyMode}});
 const run=c.getState();
 for(const n of [12,27,37,42,47]){
  const s=structuredClone(run),stage=Math.floor((n+3)/5);
  s.progress={stageId:'stage.'+String(stage).padStart(2,'0'),roundIndex:4,battleNumber:n,contentBoundary:null};
  // Only unlocks earned on entry to or before this assigned battle.
  s.eligibility.runOwnUnlocks=Object.entries({3:['time.past','time.perfect','time.progressive','time.futureWill'],4:['clauseLink'],5:['infinitive','gerund','svoc.basic'],6:['comparison','degree'],7:['participles','passive'],8:['relative','relativeAdverb'],10:['corridor']}).filter(([k])=>stage>=Number(k)).flatMap(([,ids])=>ids.map(k=>'pack.'+k));
  const begin=performance.now();
  c._beginBattle(s);
  const {paths,issues,grants,checks}=buildBossPaths(s);
  const given=(s.combat.aidReceipts??[]).map(x=>x.key);
  const row={vocabularyMode,seed,n,given,checks,ms:Math.round(performance.now()-begin),issues,examples:paths.map(p=>p.text)};
  console.log(JSON.stringify(row));rows.push(row);
  assert.equal(grants.length,0);
  for(const {slots} of paths)assert.equal(new Set(slots.map(t=>t.cardInstanceId)).size,slots.length);
 }
}
const failed=rows.filter(r=>r.issues.length||!r.examples.length||r.given.length>counts[r.n]);
assert.deepEqual(failed,[]);
