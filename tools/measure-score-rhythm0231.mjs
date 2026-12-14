/** Local QA. From repo root, make .local-validation/v0231/base and extract there:
 * git archive -o .local-validation/v0231/base.tar dd7fd664 src shared tests spec index.html package.json
 * node tools/measure-score-rhythm0231.mjs before  (then after, then timing)
 * For 320×480 boss footage, append protected or release to before and after.
 * node tools/measure-score-rhythm0231.mjs high    (optional independent 1.5x/2x recheck)
 * Uses the same physical submissions, assets, game buses and video encoder as the 0.23.0 review.
 */
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setup,captureFrames,record,mux,checkAndSummarize} from './capture-crescendo023.mjs';

const work='.local-validation/v0231',out='docs/review/v0.23.1';
const [mode,scenario]=process.argv.slice(2);
assert.ok(['before','after','timing','high'].includes(mode));
const recording=mode==='before'||mode==='after';
const checkpoint=work+'/'+mode+'-samples.json';
assert.ok(!scenario||(recording?['small','chain','protected','release'].includes(scenario):scenario==='resume'));
const crystals=({protected:5,release:2})[scenario];
const viewport=recording&&!crystals?{width:390,height:690}:{width:320,height:480};
const builds=recording?[mode]:['before','after'];
const origins={},servers=[],samples=[];
const rounded=n=>+n.toFixed(1);
const sources={};

async function sourceStamp(root){
  const hash=createHash('sha256');
  for(const file of ['engine/presentation.js','engine/scoreCrescendo.js','ui/scoreEffects.js',
    'ui/scoreOverlay.js','ui/runeFX.js','services/audio.js']){
    hash.update((await readFile(path.join(root,'src',file),'utf8')).replaceAll('\r\n','\n'));
  }
  return hash.digest('hex');
}

// Keep observations in the QA page. Instrument creation, not computed style or synchronous layout.
function observe(){
  let plan,trace,frames,origin;
  const tasks=[];
  const observer=new PerformanceObserver(list=>tasks.push(...list.getEntries()));
  observer.observe({type:'longtask'});
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(keys,options){
    const result=animate.call(this,keys,options);
    const row=trace?.rows.at(-1);
    if(row&&!('end' in row)){
      if(this.classList.contains('score-overlay-number'))row.popMs=options.duration;
      if(row.step==='flyRune')row.trailMs=options.duration;
    }
    return result;
  };
  window.rhythmProbe=input=>{
    if(input.plan){
      ({trace,frames}=input);
      origin=performance.now()-input.ms();
      let elapsed=0;
      plan=new Map();
      trace.postScore=[];
      for(const step of input.plan){
        if(step.kind==='SCORE')plan.set(step.event.eventId,{plannedAt:elapsed,beat:step.duration});
        if(['POWER','CHARGE','LUNGE','IMPACT','RECOIL'].includes(step.kind))trace.postScore.push([step.kind,step.duration]);
        elapsed+=step.duration;
      }
      return;
    }
    const {row,args:[event,data]}=input;
    if(row.step==='onScore'){
      Object.assign(row,plan.get(event.eventId),{kind:data.cue.cueKind,phase:event.phase,before:event.before,
        category:event.phase==='CARD_BASE'?'card':event.sourceType==='RUNE'?'rune':
          ['MAIN_FRAME','COMPLETE_BONUS'].includes(event.phase)||data.cue.bonus?'grammar':'other'});
    }
    if(row.step==='flyRune'||row.step==='pulseRune'){
      row.nodes=document.querySelectorAll('.rune-fx-node,.combo-particle').length;
      if(row.step==='flyRune')Object.assign(row,{duration:data.duration,delay:data.delay??0});
    }
  };
  window.collect=()=>{
    tasks.push(...observer.takeRecords());observer.disconnect();
    trace.longTasks=tasks.filter(t=>t.startTime>=origin&&t.startTime-origin<=trace.timings.complete)
      .map(t=>[+(t.startTime-origin).toFixed(1),t.duration]);
    trace.raf=frames;
    return trace;
  };
}

function summarize(t,build,name,speed,round){
  checkAndSummarize(t,build,name);
  const scores=t.rows.filter(row=>row.step==='onScore');
  const flights=t.rows.filter(row=>row.step==='flyRune');
  const signature={seed:t.seed,battle:t.battle,result:t.result,postScore:t.postScore,
    events:scores.map(r=>[r.id,r.source,r.before,r.after])};
  for(const [i,row] of scores.entries()){
    const prev=scores[i-1],next=scores[i+1];
    row.gap=prev?rounded(row.at-prev.at):null;
    row.plannedGap=prev?row.plannedAt-prev.plannedAt:null;
    row.writeGap=prev?rounded(row.write-prev.write):null;
    row.cueMinusWrite=row.cue?rounded(row.request-row.write):null;
    row.frameMax=rounded(Math.max(0,...t.raf.slice(1).flatMap((time,j)=>
      time>=row.at&&time<(next?.at??t.rows.find(r=>r.step==='setPower').at)?[time-t.raf[j]]:[])));
    if(row.category==='rune'){
      const f=flights.find(r=>r.id===row.id);
      assert.ok(f?.at<row.at&&f.trailMs>0,'missing trail animation '+row.id);
      row.flightLead=rounded(row.at-f.at);
      // Animation frame opportunities do not certify actual display refreshes.
      row.flightFrames=t.raf.filter(ms=>ms>f.at+(f.delay??0)&&ms<Math.min(row.at,f.at+(f.delay??0)+f.trailMs)).length;
      if(build==='after')assert.ok(f.at>=prev.at&&row.plannedGap===Math.round(180/speed));
    }
  }
  const {raf,attackId,...data}=t;
  return {build,name,speed,round,signature,...data};
}

async function run(browser,build,name,speed=1,round=1){
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[],origin=origins[build];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  try{
    console.log(build,name,speed,round,'starting');
    await page.goto(origin+'/?debug=1#lobby');
    await page.locator('#start-run').waitFor({timeout:60000});
    await page.evaluate(observe);
    await page.evaluate(setup,{chain:name==='chain',speed,crystals});
    await page.waitForFunction(()=>audio.bgmStatus==='PLAYING');
    const stop=recording?await captureFrames(page):null;
    const zero=recording?await page.evaluate(record):null;
    await page.waitForTimeout(550);
    await page.locator('#attack-submit').tap();
    await page.waitForFunction(()=>trace.error||trace.timings.ready,null,{timeout:45000});
    await page.waitForTimeout(recording?650:100);
    const audio=recording?await page.evaluate(()=>finishRecording()):null;
    const frames=recording?await stop():null;
    const t=await page.evaluate(()=>collect());
    console.log(t.status,t.reason,t.error,errors,t.timings,t.frames);
    await writeFile(work+'/'+[mode,build,name,speed,round].join('-')+'.json',JSON.stringify(t));
    assert.deepEqual(errors,[]);assert.ok(!t.error,t.error);
    const data=summarize(t,build,name,speed,round);
    if(recording){
      assert.ok(t.media.peak>0&&t.media.seconds>t.timings.complete/1000);
      assert.ok(audio.length>10000&&frames.length>10);
      if(build==='after')assert.deepEqual(data.signature,JSON.parse(await readFile(out+'/'+name+'-before.json','utf8')).signature);
      const file=out+'/'+name+'-'+build;
      await mux(frames,audio,zero,t.media.seconds,file+'.webm',work);
      await writeFile(file+'.json',JSON.stringify({viewport,recording,browser:browser.version(),...data},null,2)+'\n');
    }else{
      if(build==='after')assert.deepEqual(data.signature,samples.at(-1).signature);
      samples.push(data);
      await writeFile(checkpoint,JSON.stringify({sources,samples}));
    }
  }finally{await page.close();}
}

await mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
  for(const build of builds){
    const port=build==='before'?5790:5791;
    const root=path.resolve(build==='before'?work+'/base':'.');
    sources[build]=await sourceStamp(root);
    const server=await createServer({configFile:false,root,cacheDir:path.resolve(work,'vite'+port),
      envDir:false,envPrefix:'CAPTURE_LOCAL_ONLY_',publicDir:path.resolve('public'),
      server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,port,strictPort:true,host:'127.0.0.1'}});
    await server.listen();
    origins[build]='http://127.0.0.1:'+port;
    servers.push(server);
  }
  if(recording){
    for(const name of scenario?[scenario]:['small','chain'])await run(browser,mode,name);
  }else{
    // Only resume within one unchanged A/B build pair. Retry the whole interrupted pair.
    if(scenario==='resume'){
      const {sources:priorSources,samples:prior}=JSON.parse(await readFile(checkpoint,'utf8'));
      assert.deepEqual(priorSources,sources,'changed source — restart timing without resume');
      samples.push(...prior.slice(0,prior.length-prior.length%2));
    }
    for(const speed of mode==='high'?[1.5,2]:[1,1.5,2]){
      for(let round=1;round<=(speed===1?5:1);round++){
        if(samples.some(s=>s.speed===speed&&s.round===round))continue;
        for(const build of builds)await run(browser,build,'chain',speed,round);
      }
    }
    // Pool adjacent SCORE gaps by the arriving event, excluding the first score.
    for(const speed of new Set(samples.map(s=>s.speed))){
      for(const build of builds){
        const rows=samples.filter(s=>s.speed===speed&&s.build===build).flatMap(s=>s.rows);
        const percentiles={};
        for(const category of ['card','grammar','rune']){
          const a=rows.filter(r=>r.category===category&&r.gap!=null).map(r=>r.gap).sort((a,b)=>a-b);
          percentiles[category]=[.5,.95].map(f=>a[Math.ceil(a.length*f)-1]);
        }
        console.log(speed,build,'p50/p95',JSON.stringify(percentiles));
      }
    }
    await writeFile(out+'/'+mode+'.json',JSON.stringify({viewport,recording,browser:browser.version(),sources,samples})+'\n');
  }
}finally{
  await browser.close();
  await Promise.all(servers.map(s=>s.close()));
}
