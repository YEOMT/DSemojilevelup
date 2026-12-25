// Branch from the input-only #80 replay. Only remove specified WORDs to
// model an old save. Never insert, assign a hand, change HP or reseed a roll.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {RunController} from '../src/game/runController.js';
import {registry,formsForCard,registryForVersion} from '../src/data/language/index.js';
import {callableSupport} from '../src/game/bossSupport.js';
import {validateRunState,newProfile} from '../src/services/localStore.js';
import {playRoute} from './helpers/student091-route.js';
const files='.local-validation/beta094/';
const states=new Map();
if(!process.argv.includes('--cached')){
 const remember=(key,s)=>{if(states.has(key))return;states.set(key,s);writeFileSync(files+'play'+key+'.json',JSON.stringify(s));};
 const {RunController:origin}=await import('../.local-validation/beta092/base80/src/game/runController.js');
 const route=readFileSync('tests/fixtures/classroom091-route.txt','utf8');
 const result=playRoute('school-wednesday',route,{origin,observeTurn:s=>{if([37,47].includes(s.progress.battleNumber))remember(s.progress.battleNumber+'-0',s);},observe:(s,r)=>{
  const n=s.progress.battleNumber;
  if([12,27].includes(n))remember(n+'-'+s.combat.turnIndex,s);
  if(n===49)assert.ok(r.deepRelease?.unsealedNow);
  if(n===50)assert.equal(r.scoreTimeline.some(e=>e.phase==='REGION'),false);
  if(n>=48)console.log(n,r.finalPower,r.killed,r.surfaceResult?.layerBroken,r.deepRelease?.unsealedNow);
 }});
 assert.equal(result.settlements,50);
 // Repeat the route, selecting an actual removal service before Surface.
 const stop=Error('checkpoint');
 // Real last-marker removal and NONE choice. The new draw order must be
 // played from battle 33 all the way through the closed gates.
 try{
  playRoute('school-wednesday',route.replace('POLISH @connectorSearch; REMOVE for;','POLISH @connectorSearch; REMOVE that;'),{origin,waterwaysChoice:'NONE',observeTurn:s=>{
   if(s.progress.battleNumber===33){remember('33-0',s);throw stop;}
  }});
 }catch(e){if(e!==stop)throw e;}
 try{
  playRoute('school-wednesday',route.replace('3 if+2; 1; POLISH happy;','3 if+2; 1; REMOVE if+3;'),{origin,observeTurn:s=>{
   if(s.progress.battleNumber===48){remember('48-9',s);throw stop;}
  }});
 }catch(e){if(e!==stop)throw e;}
 assert.equal(states.get('48-9').combat.enemyState.bossMechanic.activeTask.supportCardDefId,'card.if');
}
const checks=[];
const city=[
 "+ they;@ supply;@ supply;@ verbSearch;+ had nice gifts;x for run student;@ connectorSearch;and you made me happy;+ the school;p;p;p;+ was;x will like operation.nounSearch;very hard",
 "x cat run have like operation.nounSearch;@ adjectiveSearch;students they saw were very nice;school is hard",
 "+ the school where i ran was;p;p;p;x need you make gift;very nice",
 "+ the gift;x cat and need operation.connectorSearch;+ she made was;p;p;p;x student have dog run;very nice;i see them",
 "+ dogs that;x have see school with operation.adjectiveSearch;@ supply;@ nounSearch;x will nice like;ran needed gifts she made;@ connectorSearch;p;+ the student was very happy and you;@ supply;had cats"
];
function trial(tag,removed,script){
 const s=structuredClone(states.get(tag)??JSON.parse(readFileSync(files+'play'+tag+'.json')));
 const b=s.combat;
 const drop=id=>!removed.includes(s.cardInstances[id].cardDefId.slice(5));
 b.sentenceSlots=b.sentenceSlots.filter(x=>drop(x.cardInstanceId));
 for(const key of ['drawIds','handIds','discardIds'])b[key]=b[key].filter(drop);
 for(const id of s.activeCardIds.filter(id=>!drop(id)))delete s.cardInstances[id];
 s.activeCardIds=s.activeCardIds.filter(id=>s.cardInstances[id]);
 validateRunState(s,registry);
 const p=newProfile('R2');
 let c=new RunController({initialState:s,profile:p});
 const state=()=>c._state,send=(type,fields={})=>{
  const r=c.dispatch({type,...fields});
  if(!r.ok)throw Error(type+' '+r.message+' '+(r.analysis?.diagnostics?.detail??''));
  return r;
 };
 const restore=()=>{
  const json=JSON.parse(JSON.stringify(state()));
  validateRunState(json,registry);c=new RunController({initialState:json,profile:c.getProfile()});
  assert.deepEqual(state(),json);
 };
 restore();
 assert.deepEqual(state().rng,s.rng);
 assert.deepEqual(state().stats,s.stats);
 const name=id=>state().cardInstances[id].cardDefId.slice(5);
 const available=()=>[...state().combat.handIds,...callableSupport(state().combat)];
 const status=()=>{const q=state().combat;return [q.enemyState.hp,q.turnsRemaining,available().map(name).join(' '),q.drawIds.slice(0,12).map(name).join(' ')];};
 const added=(state().combat.aidReceipts??[]).map(r=>r.key);
 const rows=[];
 for(const line of script.split(';')){
  const [a,...args]=line.split(' ');
  if(!a)continue;
  if(a==='p'){send('PREPARE',{confirmed:true});continue;}
  if(a==='clear'){send('CLEAR_SENTENCE');continue;}
  if(a==='x'){send('EXCHANGE',{cardIds:args.map(k=>state().combat.handIds.find(id=>name(id)===k))});continue;}
  if(a==='@'){
   const sourceCardId=state().combat.handIds.find(id=>name(id)==='operation.'+args[0]);
   const r=send('USE_OPERATION',{sourceCardId,battleId:b.enemyState.id,expectedRevision:state().revision,commandId:'op.'+state().revision});
   send('FINISH_OPERATION',{effectId:r.operationEffect.effectId});continue;
  }
  for(const item of (a==='+'?args:[a,...args])){
   const [word,pos]=item.replace(',','').split('@');
   const [surface,suffix]=word.split(':');
   const pick=id=>registryForVersion(s).cardById[state().cardInstances[id].cardDefId]&&formsForCard(state().cardInstances[id],{registry:registryForVersion(s)}).find(f=>f.surface.toLowerCase()===surface&&(!suffix||f.id.endsWith('.'+suffix)));
   const cardId=available().find(pick);
   if(!cardId)throw Error(tag+' missing '+word+' '+JSON.stringify(status()));
   const formId=pick(cardId).id;
   send(state().combat.handIds.includes(cardId)?'ADD_CARD':'CALL_SUPPORT',{cardId});
   send('SET_FORM',{cardId,formId});
   if(pos)send('REORDER_SENTENCE',{cardId,index:Number(pos)});
   if(item.endsWith(','))send('SET_COMMA',{afterCardInstanceId:cardId});
  }
  if(a==='+')continue;
  const r=send('SUBMIT').resolution;
  assert(!c.dispatch({type:'SUBMIT'}).ok);
  if(r.clauseThreadResult?.unlockedThreads.length===2){
   assert.equal(r.enemyHpBefore,1);
   assert(r.clauseThreadResult.bypassed);
   assert.equal(r.clauseThreadResult.rememberedFrameBefore,r.clauseThreadResult.rememberedFrameAfter);
   assert.match(r.clauseThreadResult.labelKo,/두 실 동시 해제/);
  }
  if(tag==='27-1'&&r.finalPower===0)assert.deepEqual(r.consumedTemporaryCardIds,[]);
  const row=[r.sentenceSnapshot.orderedTokens.map(t=>t.surface).join(' '),r.analysis.credit.grade,r.finalPower,r.enemyHpAfter,r.clauseThreadResult?.unlockedThreads??r.frostCrystalResult?.brokenCrystalCount??r.relativeSealResult?.unlockedNow??r.phaseId??r.surfaceResult?.layerBroken];
  rows.push(row);
  send('FINISH_PRESENTATION',{attackId:r.attackId});
  assert(!c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok);
  restore();
 }
 console.log(tag,removed,added,rows,state().status);
 if(script){
  assert.equal(state().combat.enemyState.hp,0,JSON.stringify(status()));
  assert.equal(state().combat.temporaryCardIds?.length??0,0);
  assert(!Object.values(state().cardInstances).some(x=>x.temporary));
 }
 checks.push({tag,removed,script,added,rows,status:state().status});
 if(tag.endsWith('-city')&&state().progress.battleNumber<37){
  send('SKIP_REWARD',{offerId:state().reward.offerId});
  send('NEXT_BATTLE');
  states.set(state().progress.battleNumber+'-city',c.getState());
 }
 return state();
}

trial('12-2',['will'],'she saw the school;x on run make with;you are very nice;p;they will be happy');
trial('27-1',[],'too;they were twice as nice as dogs;p;@ nounSearch;she will need more gifts;x run see like school;you are happy enough');
trial('37-0',['who','that','which'],'+ the student that ran needs dogs i;p;x make you;x nice operation.connectorSearch;@ nounSearch;p;like;+ she was very happy and;@ verbSearch;@ supply;+ had;p;cats');
trial('47-0',['if'],'');
trial('47-0',['will','can'],'');
trial('47-0',['if','will','can'],'x that school run who the;@ adjectiveSearch;@ supply;x see make like operation.connectorSearch hard;@ verbSearch;x need operation.nounSearch cat;@ supply;+ she had been;p;very nice and they were happy students;x i operation.nounSearch see;p;having dogs, you would be very nice');
trial('48-9',[],'if;x obstacle.blackDust that who run;@ supply;@ verbSearch;@ adjectiveSearch;x they;+ if nice students had cats, i would;p;be very happy;@ connectorSearch;@ nounSearch;x obstacle.blackDust;p;x like need obstacle.blackDust;@ supply;+ the school;p;was hard and you have seen dogs she made');
assert.deepEqual(checks.map(c=>c.added),[['will'],[],['that'],['if'],['will'],['if','will'],[]]);
assert.deepEqual(checks.at(-1).rows.map(r=>r[4]),[undefined,true,true]);
states.set('33-city',states.get('33-0')??JSON.parse(readFileSync(files+'play33-0.json')));
for(const [i,script] of city.entries())trial((33+i)+'-city',[],script);
const gate=states.get('37-city');
assert(!gate.activeCardIds.some(id=>['card.who','card.which','card.that'].includes(gate.cardInstances[id].cardDefId)));
assert.deepEqual(checks.at(-1).added,['that']);
assert.equal(checks.at(-1).rows[0][4],true);
writeFileSync('docs/beta094/branches.json',JSON.stringify(checks,null,2)+'\n');
