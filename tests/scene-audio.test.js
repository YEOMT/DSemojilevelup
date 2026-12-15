import test from 'node:test';
import assert from 'node:assert/strict';
import {AudioManager} from '../src/services/audio.js';
import {createFirstPreparationGate} from '../src/ui/firstPreparation.js';
import {resolveMusicContext,musicManifest} from '../src/services/musicContext.js';
import {MONSTER_ASSETS,SCENE_ASSETS,sceneAssetUrl} from '../src/services/sceneAssets.js';
import {SHOP_FLOW_POLICY} from '../src/game/shopFlow.js';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

test('scene assets: fifty monsters, all ten regions and separate final backgrounds',()=>{
  const files=[...new Set([...Object.values(SCENE_ASSETS).flatMap(v=>[v.background,v.entry,v.combat,v.bgm,...Object.values(v.combatByEnemy??{}),...Object.values(v.bgmByEnemy??{})].filter(Boolean)),...Object.values(MONSTER_ASSETS).flatMap(v=>[v.idle,v.hit,...Object.values(v.states??{}).flatMap(p=>[p.idle,p.hit])].filter(Boolean))])];
  // The defeat scene adds one image without replacing the ending or hall artwork.
  assert.equal(SCENE_ASSETS.defeat.background,'assets/defeat/background.png');
  assert.equal(Object.keys(MONSTER_ASSETS).length,50);assert.equal(files.length,147);for(const path of files)assert.ok(fs.statSync('public/'+path).size>0);
  for(let n=1;n<=10;n++){const number=String(n).padStart(2,'0'),scene=SCENE_ASSETS['stage.'+number];for(const [kind,ext]of [['entry','png'],['combat','png'],['bgm','mp3']])assert.equal(scene[kind],`assets/stages/stage-${number}/${kind}.${ext}`);}
  assert.equal(sceneAssetUrl(undefined),null);assert.equal(SCENE_ASSETS['stage.final'].bgm,undefined);
  assert.ok(MONSTER_ASSETS['enemy.stage2.03'].idle.endsWith('06_idle.png'));
});
test('restored Stage 3–10 assets match the supplied originals byte for byte',()=>{
  const originals=JSON.parse(fs.readFileSync(new URL('./fixtures/stage-scene-assets.json',import.meta.url),'utf8'));
  assert.equal(originals.length,24);
  for(const file of originals){const bytes=fs.readFileSync('public/'+file.path);assert.equal(bytes.length,file.bytes,file.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);}
});
test('music context: boss reward/shop/choices retain source region, actual intro switches; legacy preserved',()=>{
  const run={version:'0.11.0',config:{shopFlowPolicy:SHOP_FLOW_POLICY},progress:{stageId:'stage.01'},status:'REWARD'};
  assert.equal(resolveMusicContext('#lobby',run),'lobby');assert.equal(resolveMusicContext('#game',run),'stage.01');
  for(const [next,previous]of [['stage.02','stage.01'],['stage.04','stage.03'],['stage.06','stage.05'],['stage.08','stage.07'],['stage.10','stage.09'],['stage.final','stage.10']]){
    // The shared place resolver also reads the frozen supply target. Do not carry
    // the previous iteration's closed shop into a different region's SHOP state.
    run.progress.stageId=next;run.status='SHOP';run.shop={stageId:next,closed:false};assert.equal(resolveMusicContext('#game',run),previous);
    run.status='STAGE_INTRO';run.shop={stageId:next,closed:true};run.combat=null;assert.equal(resolveMusicContext('#game',run),next);
  }
  // The actual UI gate, not the shop's target or its closed flag, identifies the first panorama.
  const gate=createFirstPreparationGate(),owner={};
  run.progress.roundIndex=0;run.progress.battleNumber=48;
  assert.equal(gate.open(owner,run),true);
  assert.equal(resolveMusicContext('#game',run,gate.current(owner,run)),'stage.final.48');
  gate.clear();assert.equal(resolveMusicContext('#game',run,gate.current(owner,run)),'stage.final');
  for(const [stage,field,previous]of [['stage.04','entryChoice','stage.03'],['stage.08','waterwaysEntryChoice','stage.07']]){
    run.progress.stageId=stage;run.shop=null;run[field]={pending:true};assert.equal(resolveMusicContext('#game',run),previous);
  }
  run.config={};run.status='SHOP';run.progress.stageId='stage.02';assert.equal(resolveMusicContext('#game',run),'stage.02');
  assert.equal(Object.keys(musicManifest).length,15);assert.equal(musicManifest['stage.03'],'assets/stages/stage-03/bgm.mp3');
});
const flush=()=>new Promise(r=>setImmediate(r));
function context(){const parameter=()=>({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.target=v;},cancelScheduledValues(){}});return {state:'running',currentTime:0,destination:{},createGain(){return{gain:parameter(),connect(target){this.target=target;},disconnect(){}};},async decodeAudioData(){return{duration:90};},createBufferSource(){return{connect(){},disconnect(){},start(){this.starts=(this.starts??0)+1;},stop(){}};}};}
test('BGM independent 0.8 bus, stable source/position on renders, mute/settings/SFX cleanup',async()=>{
  const ctx=context(),a=new AudioManager({contextFactory:()=>ctx,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})});
  a.setBgmAsset('lobby',musicManifest);assert.equal(a.bgmSources.size,0);await a.unlock();await flush();
  const source=a.currentBgm;assert.equal(a.bgmBus.gain.value,.8);assert.equal(a.bgmBus.target,ctx.destination);assert.equal(a.master.gain.value,.7);
  ctx.currentTime=12;a.setBgmAsset('lobby',musicManifest);a.configure({muted:true});a.stopAll();assert.equal(a.bgmBus.gain.value,0);a.configure({muted:false,volume:.1});
  assert.equal(a.currentBgm,source);assert.equal(a.bgmSnapshot().sources[0].position,12);assert.equal(a.bgmBus.gain.value,.8);a.configure({bgmVolume:.5});assert.equal(a.bgmBus.gain.value,.4);
});
test('BGM late loads cannot resurrect stale requests; replacement has no overlapping sources and failed/unregistered regions fade out',async()=>{
  const pending=[],ctx=context(),a=new AudioManager({contextFactory:()=>ctx,fetchAudio:(url)=>new Promise(resolve=>pending.push({url,resolve}))});await a.unlock();
  const ready=async i=>{pending[i].resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});await flush();};
  a.setBgmAsset('lobby',musicManifest);a.setBgmAsset('stage.01',musicManifest);await ready(1);await ready(0);assert.equal(a.currentBgm.assetId,'stage.01');assert.equal(a.bgmSources.size,1);
  ctx.currentTime=2;a.setBgmAsset('stage.02',musicManifest);await ready(2);assert.equal(a.bgmSources.size,1);assert.equal(a.currentBgm.gain.gain.target,1);
  a.setBgmAsset('lobby',musicManifest);await ready(3);assert.equal(a.bgmSources.size,1);
  a.setBgmAsset('bad',{bad:'assets/missing.mp3'});pending[4].resolve({ok:false,status:404});await flush();assert.equal(a.bgmStatus,'ERROR');assert.equal(a.currentBgm,null);
  for(const voice of [...a.bgmSources])voice.source.onended();assert.equal(a.bgmSources.size,0);
  a.setBgmAsset('stage.final',musicManifest);assert.equal(a.bgm,null);assert.equal(pending.length,5);
});
