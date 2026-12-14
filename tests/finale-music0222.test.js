import test from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {createFirstPreparationGate} from '../src/ui/firstPreparation.js';
import {createMusicDirector,resolveMusicContext} from '../src/services/musicContext.js';
import {nextVisualSceneForRun} from '../src/services/scenePreloadPlan.js';
import {buildFinaleUiPlan} from './helpers/finale-ui-plan.js';
import {checked} from './helpers/finale-state.js';

test('0.22.2: one cue per visible final panorama, including restores, combat, reward and ending',()=>{
 const {profile,initialState,transcript}=buildFinaleUiPlan({postBossShop:true});
 const owner=new RunController({profile}),gate=createFirstPreparationGate(),calls=[];
 const director=createMusicDirector({setBgmAsset:key=>calls.push(key)});
 checked(owner,{type:'RESUME_RUN',state:initialState});
 const sync=()=>{
  const state=owner.getState(),before=structuredClone(state);
  director.sync('#game',state,owner,gate.current(owner,state));
  assert.deepEqual(state,before);
  return state;
 };
 const restored=[];
 for(const {command} of transcript){
  const s=sync(),n=s.progress.battleNumber;
  if(s.status==='STAGE_INTRO'){
   assert.equal(calls.at(-1),'stage.final');
   assert.ok(gate.open(owner,s));sync();
   assert.equal(gate.take(owner,s).type,command.type);
   assert.equal(calls.at(-1),'stage.final.48');
  }else if(s.status==='SHOP'||s.status==='REWARD'){
   assert.equal(calls.at(-1),'stage.10');
  }else if(s.status==='BETWEEN_BATTLES'){
   assert.equal(calls.at(-1),'stage.final.'+(n+1));
   assert.equal(nextVisualSceneForRun(s).enemyId,n===48?'boss.final.deep':'boss.final.universal');
  }else if(s.status==='BATTLE'&&n>=48){
   assert.equal(calls.at(-1),'stage.final.'+n);
   assert.equal(nextVisualSceneForRun(s),null);
   if(!restored.includes(n)){
    const saved=new RunController({profile});
    checked(saved,{type:'RESUME_RUN',state:structuredClone(s)});
    assert.equal(resolveMusicContext('#game',saved.getState()),'stage.final.'+n);
    restored.push(n);
   }
  }
  checked(owner,command);
 }
 const result=owner.getState();
 assert.equal(result.clearKind,'FINAL_CLEAR');
 director.beginEnding(result,owner);sync();director.endingTitle(result,owner);sync();
 director.sync('#lobby',result,owner);
 assert.deepEqual(restored,[48,49,50]);
 assert.deepEqual(calls,['stage.10','stage.final','stage.final.48','stage.final.49','stage.final.50',null,'ending','lobby']);
});
