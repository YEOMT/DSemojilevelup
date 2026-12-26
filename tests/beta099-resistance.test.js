import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveNormalResistance} from '../src/engine/normalResistance.js';
import {BALANCE_099} from '../src/data/betaPolicy.js';

const sample = (difficulty,stage,kind,power,hp,bonus) => {
 const stageId='stage.'+String(stage).padStart(2,'0');
 return resolveNormalResistance({version:'0.14.0',difficulty,balancePolicy:BALANCE_099,stageId,kind,power,hp,
   regionEvent:bonus?{phase:'REGION',sourceId:stageId,evidenceRefs:['target.1','target.2']}:null});
};
test('0.9.9 resistance table, rounding, HP and overkill',()=>{
 const rows=readFileSync(new URL('fixtures/beta099/resistance.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
 assert.equal(rows.length,312);
 for(const row of rows){
  const [difficulty,stage,kind,,region,postRegion,percent,power,hp,loss,overkill,hpAfter]=row.split(',');
  const r=sample(+difficulty,+stage,kind,+postRegion,+hp,+region);
  assert.deepEqual([r.percent,r.finalPower,r.actualHpLoss,r.overkill,r.enemyHpAfter],
   [+percent,+power,+loss,+overkill,+hpAfter],row);
 }
});
test('R01–03 region bonus applies only to this attack and these normal encounters',()=>{
 const target=sample(2,8,'NORMAL',1250,700,true),next=sample(2,8,'NORMAL',1000,700,false);
 assert.deepEqual([target.percent,target.finalPower,target.actualHpLoss,target.overkill,next.percent,next.finalPower],[17.5,1031,700,331,35,650]);
 const zero=sample(1,9,'NORMAL',1250,700,true);
 assert.deepEqual([zero.basePercent,zero.percent,zero.breakthrough,zero.finalPower],[20,0,'BREAK',1250]);
 assert.match(zero.labelKo,/20% → 0%/);
 for(const difficulty of [1,2])for(const stage of [6,7,8,9,10,'final']){
  for(const kind of ['REGIONAL_BOSS','FINAL_BOSS',...(stage===6||stage==='final'?['NORMAL']:[])]){
   const r=sample(difficulty,stage,kind,1250,700,true);
   assert.equal(r.applied,false);assert.equal(r.finalPower,1250);assert.equal(r.breakthrough,undefined);
  }
 }
});
