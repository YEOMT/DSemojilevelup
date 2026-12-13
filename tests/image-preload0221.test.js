import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareImages,bindPreparedImage} from '../src/services/imagePreparation.js';

test('visible requests share a decode, detach and retain the 600ms upper bound',async t=>{
 const sent=[];
 class SlowImage{
  set src(url){sent.push(this);}
  decode(){return Promise.resolve();}
 }
 t.mock.method(globalThis,'setTimeout',globalThis.setTimeout);
 const old=globalThis.Image;globalThis.Image=SlowImage;
 try{
  const p=prepareImages('cold-0221',{background:'/cold',idle:'/cold'});
  assert.equal(sent.length,1);
  assert.equal(p.assets.background,p.assets.idle);
  const img=new SlowImage();let writes=0;
  const detach=bindPreparedImage(img,p.assets.idle,()=>writes++);detach();
  assert.ok(setTimeout.mock.calls.some(c=>c.arguments[1]===600));
  await p.gate;
  assert.equal(p.assets.idle.status,'loading');
  sent[0].onerror();
  assert.equal(await p.assets.idle.promise,false);
  assert.equal(writes,0);
 }finally{globalThis.Image=old;}
});

import {nextVisualSceneForRun,lobbyDestination} from '../src/services/scenePreloadPlan.js';
import {STAGE_BY_ID,roundsForRun} from '../src/data/stages.js';
import {SHOP_FLOW_POLICY} from '../src/game/shopFlow.js';
import {canWarmImages,warmImages,cancelWarmImages} from '../src/services/imagePreparation.js';
import {monsterAssetFor,sceneBackgroundPath} from '../src/services/sceneAssets.js';

test('0.22.1 reads the next committed round without creating encounters or rolling RNG',()=>{
 const stages=Object.keys(STAGE_BY_ID);
 const entry=stage=>({stage,kind:'entry'});
 assert.deepEqual(lobbyDestination,entry(stages[0]));
 let count=0;
 for(const [n,stage] of stages.entries()){
  const run={progress:{stageId:stage,roundIndex:0},version:'0.14.0',config:{shopFlowPolicy:SHOP_FLOW_POLICY},rng:{cursor:7}};
  const rounds=roundsForRun(run);
  const battle=i=>rounds[i]?{stage,kind:'combat',enemyId:rounds[i].enemyId}:null;
  const check=(status,expected,extra={})=>{
   const state={...run,status,...extra},before=structuredClone(state);
   assert.deepEqual(nextVisualSceneForRun(state),expected,stage+' '+status);
   assert.deepEqual(state,before);
  };
  const hasShop=[1,3,5,7,9,10].includes(n);
  check('STAGE_INTRO',hasShop?null:battle(0));
  if(hasShop){
   const shop={stageId:stage,closed:false};
   check('SHOP',entry(stage),{shop});
   check('SHOP',battle(0),{shop,config:{}});
   check('STAGE_INTRO',battle(0),{shop:{...shop,closed:true},combat:null});
  }
  if(n===3||n===7)check('STAGE_INTRO',null,{[n===3?'entryChoice':'waterwaysEntryChoice']:{pending:true}});
  for(const [i] of rounds.entries()){
   run.progress.roundIndex=i;count++;
   for(const status of ['REWARD','BETWEEN_BATTLES'])check(status,battle(i+1));
   for(const status of ['DEFEAT','BATTLE','CONTENT_COMPLETE'])check(status,null);
   if(n===10)assert.ok(sceneBackgroundPath(stage,'combat',rounds[i].enemyId).endsWith('/'+(48+i)+'_combat.png'));
  }
  check('STAGE_CLEAR',stages[n+1]?entry(stages[n+1]):null);
 }
 assert.equal(count,50);
 assert.equal(nextVisualSceneForRun({version:'0.1.1',progress:{stageId:'stage.01',roundIndex:2},status:'REWARD'}),null);
 assert.ok(monsterAssetFor('boss.stage10').hit.includes('stage-10'));
});

test('0.22.1 data, visibility and connection guards affect hints only',()=>{
 for(const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'slow-2g'}])
  assert.equal(canWarmImages({connection},{}),false);
 assert.equal(canWarmImages({onLine:false},{}),false);
 assert.equal(canWarmImages({},{visibilityState:'hidden'}),false);
 assert.equal(canWarmImages({},{}),true);
});

test('0.22.1 single flight, ownership transfer, eviction and interrupted warm queue',async()=>{
 const original=globalThis.Image,seen=[],tick=()=>new Promise(r=>setImmediate(r));
 globalThis.Image=class{
  fetchPriority='auto';naturalWidth=10;naturalHeight=10;
  set src(url){this.url=url;seen.push(this);}
 };
 const win=Object.assign(new EventTarget(),{navigator:{},requestAnimationFrame:setImmediate,cancelAnimationFrame:clearImmediate,setTimeout:setImmediate,clearTimeout:clearImmediate});
 const doc=Object.assign(new EventTarget(),{defaultView:win});
 const owner={ownerDocument:doc,isConnected:true};
 const flush=async()=>{for(let i=0;i<6;i++)await tick();};
 try{
  const stop=warmImages(owner,['a221','never221']);await flush();
  assert.deepEqual(seen.map(i=>i.url),['a221']);assert.equal(seen[0].fetchPriority,'low');
  stop();
  const current=prepareImages('show221',{background:'a221'});
  assert.equal(seen.length,1);assert.equal(seen[0].fetchPriority,'auto');
  seen[0].onload();await current.gate;await flush();
  warmImages(owner,['next221','fail221']);await flush();
  assert.equal(seen.length,2);seen[1].onload();await flush();
  assert.equal(seen[2].url,'fail221');seen[2].onerror();await flush();
  const next=prepareImages('n221',{idle:'next221',background:'fail221'});
  assert.equal(seen.length,4);seen[3].onload();await next.gate;
  assert.equal(next.assets.idle.image,seen[1]);
  doc.hidden=true;
  warmImages(owner,['later221']);await flush();assert.equal(seen.length,4);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));await flush();assert.equal(seen.length,5);
  cancelWarmImages();seen[4].onload();await flush();assert.equal(seen.length,5);
  warmImages(owner,['preview-idle','preview-hit']);await flush();
  seen[5].onload();await flush();seen[6].onload();await flush();
  const preview=prepareImages('preview221',{idle:'preview-idle'},'preview-hit');
  await preview.gate;warmImages(owner,['preview-hit']);await flush();
  const actual=prepareImages('entry221',{idle:'preview-idle',hit:'preview-hit'});
  assert.equal(actual.assets.hit.image,seen[6]);
  assert.equal(seen.length,7);
  warmImages(owner,['pending']);await flush();
  for(let i=0;i<6;i++){warmImages(owner,['swap-'+i]);await flush();}
  assert.equal(seen.length,8);
  seen[7].onload();await flush();assert.equal(seen.length,9);
  assert.equal(seen[8].url,'swap-5');seen[8].onload();await flush();
 }finally{cancelWarmImages();globalThis.Image=original;}
});
