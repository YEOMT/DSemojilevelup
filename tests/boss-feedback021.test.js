import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOSS_ART} from '../src/ui/bossAssets.js';
import {bossFeedback,bookClosed} from '../src/ui/bossFeedback.js';

test('boss direction registers only the supplied 17 PNGs under the project base',()=>{
 assert.equal(Object.keys(BOSS_ART).length,17);
 for(const path of Object.values(BOSS_ART)){
  assert.match(path,/^assets\/boss\/(effects|objects)\/[a-z_]+\.png$/);
  assert.equal(readFileSync(new URL('../public/'+path,import.meta.url)).toString('hex',0,8),'89504e470d0a1a0a');
 }
});
const hit=(id,before,after,extras={})=>Object.freeze({bossStateBefore:{id,...before},bossStateAfter:{id,...after},actualHpLoss:0,preventedDamage:100,...extras});
test('progress follows the actual mechanic and can survive zero HP loss',()=>{
 const frost=hit('FROST_CRYSTAL_LOCK',{crystalsRemaining:5},{crystalsRemaining:3},{frostCrystalResult:{brokenCrystalCount:2}});
 assert.equal(bossFeedback(frost).label,'빙결핵 2개 파괴 · 3개 남음');
 assert.match(bossFeedback(hit('FROST_CRYSTAL_LOCK',{crystalsRemaining:1},{crystalsRemaining:0},{frostCrystalResult:{brokenCrystalCount:1,eligibleFrostCardIds:['a','b']}})).label,/빙결핵을 모두 파괴했습니다/);
 assert.match(bossFeedback(hit('DUAL_RELATIVE_SEAL',{unlocked:false},{unlocked:true})).progress,/인장 해제/);
 for(const [id,fields,reason]of [['DUAL_RELATIVE_SEAL',{unlocked:false},'이중 인장'],['FATE_CLAUSE_THREADS',{threads:{ACTIVE:null}},'남은 실'],['FINALE_SURFACE',{layersRemaining:1},'방어막']]){
  const result=bossFeedback(hit(id,fields,fields));assert.ok(result.label.includes(reason));assert.doesNotMatch(result.label,/빙결핵/);
 }
 assert.equal(bossFeedback(hit('FINALE_SURFACE',{layersRemaining:2},{layersRemaining:1})).progress,'방어막 해제 · 1겹 남음');
 assert.equal(bossFeedback(hit('FINALE_UNIVERSAL',{},{ })),null);
});
test('foresight block is not a thread release, and released objects cannot release again',()=>{
 const before={threads:{PARTICIPIAL:null,COUNTERFACTUAL:null}},after={threads:{PARTICIPIAL:{},COUNTERFACTUAL:null}};
 const f=(a,b,blocked=false)=>bossFeedback(hit('FATE_FORESIGHT_THREADS',a,b,{clauseThreadResult:{blocked}}));
 assert.match(f(before,before,true).label,/예견/);
 assert.equal(f(before,after).progress,'분사구문 실 해제');assert.equal(f(after,after).progress,'');
 for(const id of ['SVOO_VEIL','CLAUSE_LINK_SHIELD','EMBER_SCALE_SHIELD']){
  assert.match(bossFeedback(hit(id,{active:true},{active:false})).progress,/해제/);
  assert.equal(bossFeedback(hit(id,{active:false},{active:false})).progress,'');
 }
});
test('the book closes only on a successful, nonlethal suppression receipt',()=>{
 const receipt={suppressed:true,actionType:'ATTACK',actualDamage:1,actualHeal:0};
 assert.equal(bookClosed(receipt),true);
 for(const change of [{actionType:'PREPARE'},{killed:true},{actualDamage:0},{suppressed:false}])assert.equal(bookClosed({...receipt,...change}),false);
});

test('at 1 HP a protected strike distinguishes blocked power and actual crystal progress',()=>{
 const frozen=(power,n)=>bossFeedback({bossStateBefore:{id:'FROST_CRYSTAL_LOCK',crystalsRemaining:5},
  bossStateAfter:{id:'FROST_CRYSTAL_LOCK',crystalsRemaining:5-n},frostCrystalResult:{brokenCrystalCount:n},
  finalPower:power,actualHpLoss:0,preventedDamage:power});
 assert.equal(frozen(71,0).label,'위력 71 · 막힌 피해 71');
 assert.equal(frozen(168,2).label,'위력 168 · 빙결핵 2개 파괴 · 3개 남음');
});
