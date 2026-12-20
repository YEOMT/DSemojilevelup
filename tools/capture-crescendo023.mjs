/** Local QA only. Run from repo root with Playwright's Chromium and FFmpeg installed.
 * git archive -o .local-validation/v0230/base.tar 177d3443 src tests shared spec index.html package.json
 * Extract in .local-validation/v0230/base, sharing the unchanged public/ and installed dependencies.
 * node tools/capture-crescendo023.mjs [before|after] [small|chain]
 * node tools/capture-crescendo023.mjs --timing-only   (same submissions without recording)
 */
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {spawnSync} from 'node:child_process';
import {mkdir, writeFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const work='.local-validation/v0230', out='docs/review/v0.23.0';
const viewport={width:390,height:690};
const args=process.argv.slice(2),timingOnly=args.includes('--timing-only');
const samples=[],comparisons=new Map();
const select=choices=>args.some(x=>choices.includes(x))?choices.filter(x=>args.includes(x)):choices;

export async function setup(input){
  const {chain,speed=1}=typeof input==='boolean'?{chain:input}:input;
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const {checked,assignSentence}=await import('/tests/helpers/waterways-state.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  const {renderReward}=await import('/src/ui/progression.js');
  const {playAttack,createDOMPresentation,buildPresentationTimeline}=await import('/src/engine/presentation.js');
  const {audio}=await import('/src/services/audio.js');
  const {resolveMusicContext,musicManifest}=await import('/src/services/musicContext.js');
  const c=new RunController({profile:{...newProfile('Atlas'),guidedTutorialCompletedVersion:'0.2.1'}});
  const seed='crescendo.1';
  checked(c,{type:'NEW_RUN',config:{seed}});
  if(input.arrange){
    await window.arrangeAttack(c,input,assignSentence);
  }else if(input.crystals){
    // Matched renderer fixtures. Only the initial crystal count differs.
    const {placeAssigned}=await import('/tests/helpers/snow-state.js');
    const s=c.getState();
    s.runId='fixture.peak';
    s.progress={stageId:'stage.06',roundIndex:4,battleNumber:27,contentBoundary:null};
    s.config.qaFixture=true;s.tutorial.visible=false;s.combat=null;
    s.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');
    for(const runeId of ['rune.svc','rune.perfectSentence','rune.clauseLink']){
      const instanceId='qa.'+runeId;
      s.runes.orderedInstanceIds.push(instanceId);
      s.runes.instances[instanceId]={instanceId,runeId,level:3};
    }
    c._beginBattle(s);
    s.combat.enemyState.hp=1;
    Object.assign(s.combat.enemyState.bossMechanic,{crystalsRemaining:input.crystals,brokenCount:5-input.crystals});
    c._state=s;
    placeAssigned(c,'I am as good as you and you are happy.',{polish:3});
  }else if(input.long){
    checked(c,{type:'START_BATTLE'});
    const ids=assignSentence(c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
    const s=c.getState();
    s.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');
    s.runes.slotLimit=4;
    for(const runeId of ['rune.svoo','rune.polished','rune.longSentence']){
      const instanceId='qa.'+runeId;
      s.runes.orderedInstanceIds.push(instanceId);
      s.runes.instances[instanceId]={instanceId,runeId,level:3};
    }
    for(const id of ids)s.cardInstances[id].polishLevel=3;
    c._state=s;
  }else if(!chain){
    checked(c,{type:'START_BATTLE'});
    const s=c.getState();
    for(const word of ['card.i','card.run']){
      const cardId=s.combat.handIds.find(id=>s.cardInstances[id].cardDefId===word);
      checked(c,{type:'ADD_CARD',cardId});
    }
  }else{
    // Assigned round, card copies and equipment. Enemy, damage, rune effects and RNG are controller-owned.
    const run=c.getState();
    run.progress={stageId:'stage.07',roundIndex:3,battleNumber:31,contentBoundary:null};
    run.eligibility.runOwnUnlocks.push('pack.svoo','pack.clauseLink');
    for(const runeId of ['rune.svo','rune.polished']){
      const instanceId='qa.'+runeId;
      run.runes.orderedInstanceIds.push(instanceId);
      run.runes.instances[instanceId]={instanceId,runeId,level:2};
    }
    c._beginBattle(run);c._state=run;
    const ids=assignSentence(c,'I have read books and you have read books.');
    const s=c.getState();
    [3,2,1,1,1].forEach((level,i)=>s.cardInstances[ids[i]].polishLevel=level);
    s.combat.handIds=run.combat.handIds.slice(0,4);
    s.combat.drawIds=s.combat.drawIds.filter(id=>!s.combat.handIds.includes(id));
    c._state=s;
  }
  const before=c.getState(), root=document.querySelector('#app');
  const show=(state,locked=false)=>renderCombat(root,state,{previous:view,locked,command});
  let view;
  view=show(before);
  audio.setBgmAsset(resolveMusicContext('#game',before),musicManifest);
  if(!await audio.unlock())throw Error('AudioContext did not start');
  await document.fonts.ready;
  await Promise.allSettled([...root.querySelectorAll('img')].map(img=>img.decode()));
  const context=audio.context, rows=[], frames=[], timings={};
  const trace=window.trace={seed,battle:before.progress.battleNumber,version:before.version,
    vocabulary:before.vocabularyPolicy,polish:before.wordPolishPolicy,feedback:before.playFeedbackPolicy,
    bgm:audio.bgm?.assetId,volumes:[audio.volume,audio.bgmVolume],timings,rows};
  window.audio=audio;
  let start,active;
  const ms=()=>Math.round((performance.now()-start)*10)/10;
  const sample=()=>{
    const now=ms();
    frames.push(now);
    if(timings.firstLockedFrame==null&&root.querySelector('.presentation-locked'))timings.firstLockedFrame=now;
    if(timings.ready==null)requestAnimationFrame(sample);
  };
  document.addEventListener('pointerup',e=>{
    if(e.target.closest('#attack-submit')){start=performance.now();requestAnimationFrame(sample);}
  },true);
  // Observe actual requests and oscillator schedules, including the old departure cue.
  for(const key of ['play','playRune','playPolish','playScoreCue','playPowerCue','playRelease','playImpact']){
    const invoke=audio[key]?.bind(audio);
    if(invoke)audio[key]=(...a)=>{
      if(active&&!active.cue)Object.assign(active,{cue:key==='play'?a[0]:key,request:ms(),context:+context.currentTime.toFixed(5)});
      return invoke(...a);
    };
  }
  const startOscillator=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(when,...args){
    if(active)(active.scheduled??=[]).push(+when.toFixed(5));
    return startOscillator.call(this,when,...args);
  };
  async function command(cmd){
    try{
      timings.submit=ms();
      const {resolution:r}=checked(c,cmd);
      const {attackId,finalPower,actualHpLoss,enemyHpBefore,enemyHpAfter,overkill}=r;
      trace.attackId=attackId;
      trace.result={finalPower,actualHpLoss,enemyHpBefore,enemyHpAfter,overkill};
      if(input.crystals)trace.result.crystals=[input.crystals,r.bossStateAfter.crystalsRemaining];
      window.rhythmProbe?.({plan:buildPresentationTimeline(r,{speed}),frames,trace,ms});
      view=show(before,true);
      view.beginPresentation();
      const adapter=createDOMPresentation(view.element,{audio,hpMax:before.combat.enemyState.maxHp});
      const begin=adapter.begin;
      adapter.begin=(...a)=>{
        begin(...a);
        // Timestamp the synchronous DOM write on the visible number.
        const number=document.querySelector('.score-overlay-number');
        const text=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
        Object.defineProperty(number,'textContent',{get:text.get,set(value){
          text.set.call(this,value);
          if(active&&active.write==null)Object.assign(active,{write:ms(),value:Number(value)});
        }});
      };
      for(const key of ['onScore','pulseRune','flyRune','setPower','powerCue','charge','lunge','impact','recoil']){
        const invoke=adapter[key];if(!invoke)continue;
        adapter[key]=(...a)=>{
          const event=key==='pulseRune'?a[1]:key==='onScore'||key==='flyRune'?a[0]:null;
          const row={step:key,at:ms()};
          if(event)Object.assign(row,{id:event.eventId.slice(attackId.length+1),source:event.sourceId,after:event.after});
          rows.push(row);active=row;
          try{return invoke(...a);}finally{row.end=ms();active=null;window.rhythmProbe?.({row,args:a});}
        };
      }
      adapter.onError=error=>{trace.error=String(error);};
      timings.play=ms();
      const outcome=await playAttack(r,adapter,{speed});
      timings.complete=ms();
      trace.status=outcome.status;trace.reason=outcome.reason;
      timings.planned=outcome.plannedDuration;
      timings.viewWork=+outcome.viewWorkMs.toFixed(1);
      checked(c,{type:'FINISH_PRESENTATION',attackId});
      const final=c.getState();
      Object.assign(trace.result,{status:final.status,attacks:final.stats.attacks,turns:final.combat.turnsRemaining,
        hand:final.combat.handIds,settlements:final.settlementIds.length});
      if(final.status==='REWARD'){view.cleanup();renderReward(root,final,{command:cmd=>c.dispatch(cmd)});}
      else view=show(final);
      requestAnimationFrame(()=>{
        if(!document.querySelector(final.status==='REWARD'?'#skip-reward:enabled':'.prepare-button:enabled')){
          trace.error='No enabled control';return;
        }
        timings.ready=ms();
        const gaps=frames.slice(1).map((f,i)=>f-frames[i]).sort((a,b)=>a-b);
        trace.frames={count:frames.length,p95:+gaps[Math.ceil(.95*gaps.length)-1].toFixed(1),max:+gaps.at(-1).toFixed(1)};
      });
    }catch(e){trace.error=e.stack;}
  }
}

export async function record({sfxOnly=false}={}){
  // Mix only the existing game buses, without opening any system audio inputs.
  const bus=audio.context.createMediaStreamDestination();
  audio.master.connect(bus);
  // A disconnected master has no input between short cues. Feed silent PCM
  // only into the test recorder to preserve those gaps on its own clock.
  const silence=sfxOnly?audio.context.createConstantSource():null;
  if(silence){silence.offset.value=0;silence.connect(bus);silence.start();}
  else audio.bgmBus.connect(bus);
  const chunks=[],recorder=new MediaRecorder(bus.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});
  recorder.ondataavailable=e=>chunks.push(e.data);
  window.finishRecording=async()=>{
    await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop();});
    if(silence){silence.stop();silence.disconnect();}
    else audio.bgmBus.disconnect(bus);
    audio.master.disconnect(bus);
    bus.stream.getTracks().forEach(t=>t.stop());
    const blob=new Blob(chunks,{type:recorder.mimeType});
    const pcm=await audio.context.decodeAudioData(await blob.arrayBuffer());
    let peak=0;
    for(const v of pcm.getChannelData(0))peak=Math.max(peak,Math.abs(v));
    trace.media={width:innerWidth,height:innerHeight,seconds:+pcm.duration.toFixed(3),peak:+peak.toFixed(4)};
    return new Promise(resolve=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',').at(-1));reader.readAsDataURL(blob);
    });
  };
  const now=Date.now();
  recorder.start();return now;
}

export async function captureFrames(page,options={}){
  const cdp=await page.context().newCDPSession(page),frames=[];
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    frames.push([metadata.timestamp*1000,Buffer.from(data,'base64')]);
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,...options});
  return async()=>{
    await cdp.send('Page.stopScreencast');
    return frames;
  };
}

export async function mux(frames,audio,origin,seconds,file,dir=work){
  const audioFile=dir+'/capture-audio.webm';
  await writeFile(audioFile,Buffer.from(audio,'base64'));
  // Resample by Chromium's compositor timestamps after the run to keep encoding off the animation thread.
  const buffers=[];
  for(let i=0,t=0;t<seconds*1000;t+=40){
    while(i+1<frames.length&&frames[i+1][0]<=origin+t)i++;
    buffers.push(frames[i][1]);
  }
  const root=process.env.PLAYWRIGHT_BROWSERS_PATH||path.dirname(path.dirname(path.dirname(chromium.executablePath())));
  const ffmpeg=process.env.FFMPEG||path.join(root,(await readdir(root)).find(name=>name.startsWith('ffmpeg-')),
    process.platform==='win32'?'ffmpeg-win64.exe':process.platform==='darwin'?'ffmpeg-mac':'ffmpeg-linux');
  const ff=spawnSync(ffmpeg,['-hide_banner','-y','-f','image2pipe','-framerate','25','-c:v','mjpeg','-i','pipe:0',
    '-i',audioFile,'-map','0:v:0','-map','1:a:0','-c:v','libvpx','-b:v','1M','-deadline','realtime','-speed','6',
    '-threads','1','-c:a','copy',file],{input:Buffer.concat(buffers),windowsHide:true});
  assert.equal(ff.status,0,ff.error?.message||String(ff.stderr));console.log(frames.length,ff.stderr.toString().slice(-450));
}

export function checkAndSummarize(t,build,scenario){
  const {seed,battle,version,vocabulary,polish,feedback,bgm,volumes,result,rows}=t;
  assert.equal(t.status,'FINISHED');
  assert.equal(result.attacks,1);
  const scores=rows.filter(r=>r.step==='onScore');
  if(['protected','release'].includes(scenario)){
    const wins=scenario==='release';
    assert.equal(result.finalPower,7480);
    assert.equal(result.actualHpLoss,wins?1:0);
    assert.deepEqual(result.crystals,wins?[2,0]:[5,3]);
    assert.equal(result.status,wins?'REWARD':'BATTLE');
    assert.equal(scores.length,18);
  }else{
    assert.ok(scenario==='chain'?result.finalPower>1000:result.finalPower>=30&&result.finalPower<100);
    assert.equal(scores.length,scenario==='chain'?20:6);
  }
  for(const row of scores)assert.equal(row.value,row.after);
  const witness={seed,battle,version,vocabulary,polish,feedback,bgm,volumes,result,
    events:scores.map(r=>[r.id,r.source,r.after])};
  if(comparisons.has(scenario))assert.deepEqual(witness,comparisons.get(scenario));
  comparisons.set(scenario,witness);
  const runes=scores.filter(r=>r.source.startsWith('rune.'));
  if(build==='after'){
    assert.equal(rows.filter(r=>r.cue==='playPowerCue'&&r.scheduled?.length).length,1);
    assert.ok(runes.every(r=>r.cue==='playScoreCue'&&r.scheduled?.length));
    assert.ok(rows.filter(r=>r.step==='pulseRune'||r.step==='flyRune').every(r=>!r.cue));
  }
  const scoreMs=scores.map(r=>r.end-r.at);
  samples.push({build,scenario,seed,battle,finalPower:result.finalPower,status:t.status,
    ...t.timings,impact:rows.find(r=>r.step==='impact').at,frames:t.frames,
    meanScoreWork:+(scoreMs.reduce((a,b)=>a+b,0)/scores.length).toFixed(1),
    maxScoreWork:+Math.max(...scoreMs).toFixed(1),
    runeRequestMinusWrite:runes.map(r=>+(rows.find(c=>c.id===r.id&&c.cue).request-r.write).toFixed(1))});
}

async function capture(browser,origin,build,scenario){
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  try{
    console.log(build,scenario,'starting');
    await page.goto(origin+'/?debug=1#lobby');
    await page.locator('#start-run').waitFor({timeout:60000});
    await page.evaluate(setup,scenario==='chain');
    await page.waitForFunction(()=>audio.bgmStatus==='PLAYING');
    const stop=timingOnly?null:await captureFrames(page);
    const originTime=timingOnly?null:await page.evaluate(record);
    await page.waitForTimeout(550);
    await page.locator('#attack-submit').tap();
    await page.waitForFunction(()=>trace.error||trace.timings.ready,null,{timeout:45000});
    let audio,frames;
    if(!timingOnly){
      await page.waitForTimeout(650);
      audio=await page.evaluate(()=>finishRecording());
      frames=await stop();
    }
    const t=await page.evaluate(()=>trace);
    console.log(build,scenario,t.result,t.timings,t.frames,t.media,t.status,t.reason,errors,t.error);
    assert.deepEqual(errors,[]);assert.ok(!t.error,t.error);
    checkAndSummarize(t,build,scenario);
    if(timingOnly)return;
    assert.ok(t.media.peak>0&&t.media.seconds>t.timings.complete/1000);
    assert.ok(audio.length>10000&&frames.length>10);
    const name=out+'/'+scenario+'-'+build;
    await mux(frames,audio,originTime,t.media.seconds,name+'.webm');
    const {rows,...header}=t;
    await writeFile(name+'.ndjson',[header,...rows].map(row=>JSON.stringify(row)).join('\n')+'\n');
  }finally{await page.close();}
}

if(import.meta.url===pathToFileURL(process.argv[1]).href)await main();
async function main(){
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
  for(const build of select(['before','after'])){
    const port=build==='before'?5790:5791;
    const root=path.resolve(build==='before'?(process.env.SB_BASE_SOURCE||work+'/base'):'.');
    const server=await createServer({configFile:false,root,cacheDir:path.resolve(work,'vite'+port),
      envDir:false,envPrefix:'CAPTURE_LOCAL_ONLY_',publicDir:path.resolve('public'),
      server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,port,strictPort:true,host:'127.0.0.1'}});
    try{
      await server.listen();
      for(const name of select(['small','chain']))await capture(browser,'http://127.0.0.1:'+port,build,name);
    }finally{await server.close();}
  }
  if(timingOnly){
    const report={viewport,touch:true,speed:1,recording:false,browser:browser.version(),
      units:'ms from pointerup. ready is the first frame with enabled reward or prepare button.',
      frames:'requestAnimationFrame intervals during presentation. firstLockedFrame is separate.',
      sampleCountPerCase:1,samples};
    await writeFile(out+'/timing.json',JSON.stringify(report,null,2)+'\n');
  }
}finally{await browser.close();}
}
