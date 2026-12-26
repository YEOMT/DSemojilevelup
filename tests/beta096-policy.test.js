import test from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {creditedWords} from '../src/engine/wordEvidence.js';
import {registry} from '../src/data/language/index.js';
import {getEncounter,roundsForRun,stageForRun} from '../src/data/stages.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {rulesetForRun} from '../src/services/clearLeaderboard.js';
import {buildHallCandidate} from '../src/services/hallOfFame.js';
import {hallRequestKey,selectHallCandidate} from '../shared/hallLocalContract.js';
import {starterAwards,permanentCount,grantStarterDecks,acknowledgeStarterDecks,mergeStarterDecks,pendingStarterDeckIds,profileAwards,awardsFromSave} from '../src/game/starterUnlocks.js';
import {start,resume,send} from './helpers/starter096.js';
import {Legacy095} from './helpers/legacy095.js';
import {assignSentence,checked} from './helpers/waterways-state.js';

const owner=()=>({...newProfile('Local'),guidedTutorialCompletedVersion:'0.2.1'});
function fresh(difficulty=1,C=RunController,extra={}){
 const c=new C({profile:{...owner(),difficulty2Unlocked:true}});
 checked(c,{type:'NEW_RUN',config:{difficulty,seed:'class-096',...extra}});
 return c;
}

test('096 · C01 same name does not grant eligibility, rejected settings cannot replace the active game',()=>{
 const c=fresh(),saved=c.getState(),p=c.getProfile();
 const award=starterAwards(p,saved,[{type:'STAGE2_CLEAR',runId:saved.runId}]);
 const other=grantStarterDecks(owner(),award);
 for(const attempt of [{profile:other},{playerId:other.playerId},{profile:{...other,playerId:p.playerId}},{}]){
  for(const starterDeckId of ['herald',null,'made-up']){
   assert.equal(c.dispatch({type:'NEW_RUN',...attempt,config:{starterDeckId}}).ok,false);
   assert.deepEqual(c.getState(),saved);
   assert.deepEqual(c.getProfile(),p);
  }
 }
 const a=new RunController({profile:other});
 checked(a,{type:'NEW_RUN',config:{starterDeckId:'herald'}});
 assert.equal(a.getState().config.character,'traveler');
});

test('096 · C02 real credit, including link marker and an inflection error, not a comma or fragment',()=>{
 for(const [text,count] of [
   ['I will be very happy and you will have nice cats.',11],
   ['I will be very happy and you will have very nice cats.',12],
   ['I will be very happy and he have very nice cats today.',12]
 ]){
  const c=fresh();
  checked(c,{type:'START_BATTLE'});
  assignSentence(c,text);
  const r=checked(c,{type:'SUBMIT'}).resolution;
  assert.equal(r.wordEvidence.ids.length,count);
  assert.equal(c.getProfile().unlockedStarterDeckIds.includes('editor'),count===12);
  const words=r.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId);
  const countWith=a=>creditedWords(a,{...r.sentenceSnapshot,punctuation:[{kind:'comma'}]},[...words,words[0],'virtual'],r.preRuneScore).length;
  assert.equal(countWith(r.analysis),count);
  assert.equal(countWith({...r.analysis,credit:{...r.analysis.credit,grade:'FRAGMENT'}}),0);
  assert.equal(countWith({...r.analysis,excludedCardIds:words.slice(-1)}),count-1);
  const dropped={...r.analysis,credit:{...r.analysis.credit,clauses:[{grade:'FRAGMENT',cardIds:[words.at(-1)]}]}};
  assert.equal(countWith(dropped),count-1);
  checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  const s=c.getState();
  assert.equal(validateRunState(s,registry),true);
  const fromOld=structuredClone(s);
  for(const a of [...fromOld.stats.history,fromOld.stats.lastAttack])delete a.wordEvidence;
  assert.throws(()=>validateRunState(fromOld,registry));
  assert.equal(awardsFromSave(owner(),fromOld).some(g=>g.id==='editor'),count===12);
  s.stats.history[0].wordEvidence.ids.push('invented');
  assert.throws(()=>validateRunState(s,registry));
 }
});

test('096 · C02-C04 one hand, one attack, permanent ownership and the post-defense threshold',()=>{
 const p=owner(),run=fresh().getState();
 run.combat={temporaryCardIds:['tmp0'],temporaryCardMeta:{tmp1:{}}};
 function add(id,cardDefId='card.book',extra={}){
  run.activeCardIds.push(id);
  run.cardInstances[id]={instanceId:id,cardDefId,...extra};
 }
 for(let i=0;i<11;i++)add('book'+i);
 add('tmp0');add('tmp1');add('tmp2','card.operation.search',{temporary:true});
 assert.equal(permanentCount(run),39);
 const r={accepted:true,runId:run.runId,attackId:run.runId+':battle.1:attack.1',status:'VALID',finalPower:1999,
  preBossScore:2500,actualHpLoss:1,wordEvidence:{ids:Array.from({length:11},(_,i)=>'c'+i)}};
 const awards=()=>starterAwards(p,run,[{type:'ATTACK',resolution:r}]);
 assert.deepEqual(awards(),[]);
 r.wordEvidence.ids.push('connector');
 r.finalPower=0;
 assert.deepEqual(awards().map(a=>a.id),['editor']);
 r.finalPower=2000;
 assert.deepEqual(awards().map(a=>a.id),['editor','storyteller']);
 add('op','card.operation.supply');
 const earned=grantStarterDecks(p,awards());
 run.activeCardIds.pop();
 assert.deepEqual(pendingStarterDeckIds(earned),['editor','collector','storyteller']);
 assert.deepEqual(grantStarterDecks(earned,awards()),earned);
 const confirmed=acknowledgeStarterDecks(earned,['editor','collector']);
 assert.deepEqual(pendingStarterDeckIds(mergeStarterDecks(confirmed,earned)),['storyteller']);
 for(const flag of ['practice','sandbox','debug','replay','qaFixture','test']){
  run.config[flag]=true;assert.deepEqual(awards(),[]);delete run.config[flag];
 }
 assert.deepEqual(profileAwards({...p,highestCompletedStage:1,bestAttack:1999},null),[]);
 assert.deepEqual(profileAwards({...p,highestCompletedStage:2,bestAttack:2000},null).map(a=>a.id),['herald','storyteller']);
});

test('096 · C02 only twelve credited words of thirteen, no grants via a debug profile',()=>{
 const c=fresh(1,RunController,{debug:true});
 checked(c,{type:'START_BATTLE'});
 assignSentence(c,'I will be very happy and you will have very nice cats today.');
 const r=checked(c,{type:'SUBMIT'}).resolution;
 const words=r.sentenceSnapshot.orderedTokens.map(t=>t.cardInstanceId);
 assert.equal(words.length,13);
 const analysis={...r.analysis,excludedCardIds:words.slice(-1)};
 assert.deepEqual(creditedWords(analysis,r.sentenceSnapshot,words,r.preRuneScore),words.slice(0,-1));
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 assert.deepEqual(c.getProfile().unlockedStarterDeckIds,['traveler']);
 assert.deepEqual(profileAwards(c.getProfile(),null),[]);
});

test('096 · C06 resume after the first move and lose without re-granting starters',()=>{
 for(const difficulty of [1,2])for(const deck of ['traveler','herald','editor','collector','storyteller']){
  const c=start(deck,{difficulty,seed:'resume-096'});
  send(c,'START_BATTLE');
  const first=c.getState();
  send(c,'PREPARE',{confirmed:true});
  resume(c);
  for(let n=1;n<6;n++)send(c,'PREPARE',{confirmed:true});
  const last=c.getState();
  assert.equal(last.status,'DEFEAT');
  assert.deepEqual(last.activeCardIds,first.activeCardIds);
  assert.deepEqual(last.runes,first.runes);
  assert.deepEqual(last.cardInstances,first.cardInstances);
  assert.equal(last.config.starterDeckId,deck);
  assert.equal(last.stats.attacks,0);
 }
});

test('096 · new HP thresholds and exactly one victory on the second encounter',()=>{
 for(const [text,power] of [['I like a book.',180],['He is happy.',130],['They run.',81]]){
  const c=fresh(),s=c.getState();
  s.progress.roundIndex=1;s.progress.battleNumber=2;
  c._beginBattle(s);c._state=s;
  assignSentence(c,text);
  const r=checked(c,{type:'SUBMIT'}).resolution;
  assert.equal(r.finalPower,power);
  assert.equal(r.enemyHpBefore,130);
  const finish={type:'FINISH_PRESENTATION',attackId:r.attackId};
  checked(c,finish);
  assert.equal(c.dispatch(finish).ok,false);
  assert.equal(c.getState().settlementIds.length,Number(power>=130));
 }
});

for(const d of [1,2])test('096 · C06/C08 D'+d+' old policy, new HP, 28 other encounters and save checks',()=>{
 const old=fresh(d,Legacy095),current=fresh(d);
 const a=old.getState(),b=current.getState();
 assert.equal(rulesetForRun(a),rulesetForRun(b));
 const hp=d===1?[75,130,380,190,260,345,620,290,310,350,390,600]:[77,132,400,200,270,360,750,300,320,360,400,780];
 let fixed=0;
 for(const stageId of b.contentManifest.stageIds){
  for(const s of [a,b])s.progress.stageId=stageId;
  const prior=roundsForRun(a);
  for(const [i,r] of roundsForRun(b).entries()){
   assert.deepEqual(r,stageForRun(b).rounds[i]);
   assert.equal(getEncounter(stageId,i,b.version,b.playFeedbackPolicy,b.config).hpMax,r.hp);
   if(r.battleNumber<=12)assert.equal(r.hp,hp[r.battleNumber-1]);
   else if(![17,22,27,32,37,42,47,48,49,50].includes(r.battleNumber)){
    assert.deepEqual(r,prior[i]);fixed++;
   }
  }
 }
 assert.equal(fixed,28);
 for(const c of [old,current]){
  checked(c,{type:'START_BATTLE'});
  const s=c.getState();
  assert.deepEqual(new RunController({initialState:s}).getState(),s);
  assert.equal(s.combat.enemyState.maxHp,c===old?77:hp[0]);
  for(const edit of [t=>t.config.starterDeckId='editor',t=>t.contentManifest.starterDeckId='unknown',t=>t.combat.enemyState.maxHp++,t=>t.config.starterDeckPolicy='wrong']){
    const bad=structuredClone(s);edit(bad);assert.throws(()=>validateRunState(bad,registry));
  }
 }
});

test('096 · C09 archive keys stay byte-identical; ties retain the earlier deck',()=>{
 const s=fresh().getState(),p=owner();
 const candidate=buildHallCandidate(s,p);
 assert.equal(candidate.starterDeckId,'traveler');
 const old={...candidate};delete old.starterDeckId;
 assert.equal(hallRequestKey(old),JSON.stringify([old.schemaVersion,old.displayName,old.runId,old.rulesetId,0,0,null,null,null]));
 assert.equal(selectHallCandidate(candidate,{...candidate,starterDeckId:'editor'}).starterDeckId,'traveler');
 assert.throws(()=>hallRequestKey({...candidate,starterDeckId:'unknown'}));
});
