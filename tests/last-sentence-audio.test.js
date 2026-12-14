import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {AudioManager} from '../src/services/audio.js';
import {createMusicDirector,musicManifest,resolveMusicContext} from '../src/services/musicContext.js';
const finalRun=()=>({runId:'ending.audio.qa',version:'0.14.0',status:'BATTLE',progress:{stageId:'stage.final',roundIndex:0,battleNumber:48},combat:{enemyState:{id:'boss.final.surface'}}});
const complete=run=>Object.assign(run,{status:'CONTENT_COMPLETE',clearKind:'FINAL_CLEAR',progress:{stageId:'stage.final',roundIndex:2,battleNumber:50,contentBoundary:'FINAL50_CLEAR'}});
const flush=()=>new Promise(r=>setImmediate(r)),tick=()=>new Promise(r=>setTimeout(r,35));
function context(){const param=()=>({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.target=v;},cancelScheduledValues(){}});return {state:'running',currentTime:0,destination:{},createGain(){return{gain:param(),connect(){},disconnect(){}};},async decodeAudioData(){return{duration:90};},createBufferSource(){return{playbackRate:{value:1},connect(){},disconnect(){},start(when,offset){this.starts=(this.starts??0)+1;this.offset=offset;},stop(when){this.stopped=when;}};}};}

test('v0.20 music: actual final enemy identity, verified fallback, invalid progress and completed-result music',()=>{
 const run=finalRun();
 for(const [index,name]of ['surface','deep','universal'].entries()){
  run.combat.enemyState.id=`boss.final.${name}`;
  assert.equal(resolveMusicContext('#game',run),`stage.final.${48+index}`);
 }
 run.combat.enemyState.id='enemy.unknown';assert.equal(resolveMusicContext('#game',run),'stage.final');
 run.combat=null;run.progress.roundIndex=1;run.progress.battleNumber=49;assert.equal(resolveMusicContext('#game',run),'stage.final.49');
 run.progress.battleNumber=50;assert.equal(resolveMusicContext('#game',run),'stage.final');
 run.status='BETWEEN_BATTLES';run.combat={enemyState:{id:'boss.final.surface'}};assert.equal(resolveMusicContext('#game',run),'stage.final');
 run.progress.battleNumber=49;assert.equal(resolveMusicContext('#game',run),'stage.final.50');
 run.progress.roundIndex=0;run.progress.battleNumber=48;assert.equal(resolveMusicContext('#game',run),'stage.final.49');
 run.status='SHOP';run.config={shopFlowPolicy:'BOSS_REWARD_FIRST_V1'};run.shop={stageId:'stage.final',closed:false};assert.equal(resolveMusicContext('#game',run),'stage.10');
 complete(run);assert.equal(resolveMusicContext('#game',run),'ending');assert.equal(resolveMusicContext('#lobby',run),'lobby');
 run.clearKind='STAGE10_END';assert.equal(resolveMusicContext('#game',run),'stage.final');
});
test('finale: actual enemyId, verified old battle ids, stale progress and unknown keys',()=>{
 const run=finalRun(),enemy=run.combat.enemyState;
 for(const [i,phase]of ['surface','deep','universal'].entries()){
  Object.assign(run.progress,{roundIndex:i,battleNumber:48+i});
  enemy.id='battle.final.0'+(i+1);enemy.enemyId='boss.final.'+phase;
  assert.equal(resolveMusicContext('#game',run),'stage.final.'+(48+i));
  delete enemy.enemyId;
  assert.equal(resolveMusicContext('#game',run),'stage.final.'+(48+i));
  enemy.id='boss.final.surface';enemy.enemyId='boss.final.'+phase;
  assert.equal(resolveMusicContext('#game',run),'stage.final.'+(48+i));
  for(const bad of ['unknown','constructor','__proto__','']){
   enemy.enemyId=bad;assert.equal(resolveMusicContext('#game',run),'stage.final');
  }
 }
 delete enemy.enemyId;enemy.id='battle.final.01';assert.equal(resolveMusicContext('#game',run),'stage.final');
 run.status='BETWEEN_BATTLES';assert.equal(resolveMusicContext('#game',run),'stage.final');
});
test('v0.20 director: repeated battle/result/hall, title hold, early skip, replay and abandoned title',()=>{
 const calls=[],audio={setBgmAsset:(key,manifest,options)=>calls.push({key,options})},d=createMusicDirector(audio),owner={},run=finalRun();
 d.sync('#game',run,owner);d.sync('#game',run,owner);assert.equal(calls.length,1);
 complete(run);d.beginEnding(run,owner);d.beginEnding(run,owner);d.sync('#game',run,owner);assert.equal(calls.length,2);assert.equal(calls.at(-1).key,null);assert.equal(calls.at(-1).options.sequential,true);
 d.endingTitle(run,{});assert.equal(calls.length,2);d.endingTitle(run,owner);assert.equal(calls.at(-1).key,'ending');
 d.endingTitle(run,owner);d.endingResult(run,owner);d.sync('#game',run,owner);assert.equal(calls.length,3);
 d.beginEnding(run,owner);d.endingResult(run,owner);assert.deepEqual(calls.slice(-2).map(c=>c.key),[null,'ending']);
 d.beginEnding(run,owner);d.sync('#lobby',run,owner);const count=calls.length;d.endingTitle(run,owner);assert.equal(calls.length,count);assert.equal(calls.at(-1).key,'lobby');
 const direct=createMusicDirector(audio);direct.endingResult(run,owner);assert.equal(calls.at(-1).key,'ending');assert.equal(calls.at(-1).options.sequential,true);
});
test('v0.20 audio: fast title/skip retargets existing fade and one-second silent gap without overlap or speed change',async()=>{
 const ctx=context(),a=new AudioManager({contextFactory:()=>ctx,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})}),d=createMusicDirector(a),run=finalRun(),owner={};
 try{
  await a.unlock();run.combat.enemyState.id='boss.final.universal';d.sync('#game',run,owner);await flush();const old=a.currentBgm;ctx.currentTime=8;
  complete(run);d.beginEnding(run,owner);const gate=a.bgmTransition;assert.equal(old.source.stopped,9.5);d.endingResult(run,owner);await flush();assert.equal(a.bgmTransition,gate);assert.equal(a.currentBgm,old);assert.equal(a.bgmSources.size,1);
  ctx.currentTime=9.5;old.source.onended();assert.equal(a.bgmSources.size,0);ctx.currentTime=10.49;await tick();assert.equal(a.bgmSources.size,0);ctx.currentTime=10.51;await tick();assert.equal(a.currentBgm.assetId,'ending');
  const ending=a.currentBgm;assert.equal(ending.source.loop,true);assert.equal(ending.source.playbackRate.value,1);assert.equal(a.bgmBus.gain.value,.8);assert.equal(a.master.gain.value,.7);
  ctx.currentTime=15;d.endingResult(run,owner);d.sync('#game',run,owner);a.configure({muted:true});a.configure({muted:false});assert.equal(a.currentBgm,ending);assert.equal(ending.source.starts,1);
  d.sync('#lobby',run,owner);assert.equal(a.bgmTransition.voice,ending);ctx.currentTime=16.5;ending.source.onended();ctx.currentTime=17.51;await tick();assert.equal(a.currentBgm.assetId,'lobby');assert.equal(a.bgmSources.size,1);
 }finally{a.disposeClosedContext();}
});

test('return to 48 during its scheduled fade: replace the stopping voice once, after the same gap',async()=>{
 const ctx=context(),a=new AudioManager({contextFactory:()=>ctx,fetchAudio:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})});
 try{
  const request=n=>a.setBgmAsset('stage.final.'+n,musicManifest,{sequential:true});
  request(48);assert.equal(a.bgmSnapshot().context,'locked');await a.unlock();await flush();
  const old=a.currentBgm;ctx.currentTime=3;request(49);request(48);await flush();
  assert.equal(a.bgmSources.size,1);ctx.currentTime=4.5;old.source.onended();
  ctx.currentTime=5.51;await tick();
  assert.notEqual(a.currentBgm,old);assert.equal(a.currentBgm.assetId,'stage.final.48');
  assert.equal(a.bgmSources.size,1);assert.equal(a.currentBgm.source.starts,1);
 }finally{a.disposeClosedContext();}
});

test('v0.20 supplied seven assets are copied byte-identically',()=>{
 const originals=JSON.parse(fs.readFileSync(new URL('./fixtures/last-sentence-assets.json',import.meta.url),'utf8'));
 assert.equal(originals.length,7);
 for(const file of originals){const data=fs.readFileSync('public/'+file.path);assert.equal(data.length,file.bytes,file.path);assert.equal(createHash('sha256').update(data).digest('hex'),file.sha256,file.path);}
 for(const n of [48,49,50])assert.equal(musicManifest[`stage.final.${n}`],`assets/stages/stage-11/${n}_bgm.mp3`);
 assert.equal(musicManifest.ending,'assets/ending/bgm.mp3');
});
