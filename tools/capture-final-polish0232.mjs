// Local-only comparison. Extract fef5146 (src, tests, shared, spec, index.html, package.json)
// in .local-validation/v0232/base, then run this file with before and after, in order.
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setup,record,captureFrames,mux} from './capture-crescendo023.mjs';

function observe(){
  let origin,trace;
  const samples=[],tasks=[];
  new PerformanceObserver(list=>tasks.push(...list.getEntries())).observe({type:'longtask'});
  const all=s=>[...document.querySelectorAll(s)];
  window.rhythmProbe=input=>{
    if(input.plan){
      trace=input.trace;
      origin=performance.now()-input.ms();
      trace.epoch=Date.now()-input.ms();
      trace.tail=input.plan.filter(x=>x.kind!=='SCORE').map(x=>[x.kind,x.duration]);
      trace.beat=input.plan.find(x=>x.kind==='SCORE').duration;
      return;
    }
    const {row,args}=input;
    if(row.step==='onScore')Object.assign(row,{before:args[0].before,phase:args[0].phase});
    if(row.step==='flyRune')Object.assign(row,{travel:args[1].duration,delay:args[1].delay});
    if(row.step!=='charge')return;
    const body=document.querySelector('.core-attack-body');
    if(!body)return;
    const cards=[...body.children],sources=all('.combat-sentence .word-card');
    const visible=n=>{
      const s=getComputedStyle(n),r=n.getBoundingClientRect();
      return n.isConnected&&r.width>0&&r.height>0&&s.visibility==='visible'&&+s.opacity>0;
    };
    const layer=body.parentElement,css=getComputedStyle(layer);
    trace.layer=[css.position,css.zIndex,css.overflow];
    const sample=()=>{
      if(!body.isConnected)return;
      const x=cards[0],r=x.getBoundingClientRect(),b=body.getBoundingClientRect();
      const phase=trace.rows.at(-1).step;
      const a=(phase==='charge'?x:body).getAnimations()[0];
      samples.push({ms:Math.round(performance.now()-origin),phase,
        x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
        active:visible(body)&&visible(layer)&&b.bottom>0&&b.top<innerHeight,progress:a?.effect.getComputedTiming().progress,
        drawn:cards.filter(visible).length,originals:sources.length,shown:sources.filter(visible).length});
      requestAnimationFrame(sample);
    };
    sample();
  };
  window.collect=()=>({...trace,samples,tasks:tasks.filter(t=>t.startTime>=origin).map(t=>[Math.round(t.startTime-origin),t.duration]),
    residual:all('.attack-overlay,.core-attack-body,.combat-sentence .word-card[style*="opacity: 0"]').length});
}

const [build,...selected]=process.argv.slice(2),baseline=build==='before';
assert.ok(['before','after'].includes(build));
const work='.local-validation/v0232',out='docs/review/v0.23.2';
const root=path.resolve(baseline?work+'/base':'.'),port=5790,origin='http://127.0.0.1:'+port;
const appVersion=JSON.parse(await readFile(root+'/package.json')).version;
const hash=createHash('sha256');
for(const file of ['engine/presentation.js','engine/scoreCrescendo.js','services/audio.js','ui/scoreOverlay.js','ui/scoreEffects.js','ui/runeFX.js']){
  hash.update((await readFile(root+'/src/'+file,'utf8')).replaceAll('\r\n','\n'));
}
const source=hash.digest('hex');
await mkdir(out,{recursive:true});
const server=await createServer({configFile:false,root,cacheDir:path.resolve(work,'vite'+port),
  envDir:false,envPrefix:'CAPTURE_LOCAL_ONLY_',publicDir:path.resolve('public'),
  server:{fs:{allow:[process.cwd()]},watch:null,hmr:false,port,strictPort:true,host:'127.0.0.1'}});
await server.listen();
const browser=await chromium.launch();
try{
  for(const name of selected.length?selected:['small','chain','long','mobile','fast','double']){
    const mobile=name==='mobile',speed=name==='fast'?1.5:name==='double'?2:1;
    const video=!mobile&&speed===1;
    const file=name+'-'+build;
    const viewport=mobile?{width:844,height:310}:{width:1366,height:768};
    const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.goto(origin+'/?debug=1#lobby');
    await page.locator('#start-run').waitFor({timeout:60000});
    await page.evaluate(observe);
    await page.evaluate(setup,{chain:name==='chain'||speed!==1,speed,long:name==='long'||mobile});
    await page.waitForFunction(()=>audio.bgmStatus==='PLAYING');
    const stop=video||mobile?await captureFrames(page):null;
    const zero=video?await page.evaluate(record):null;
    await page.waitForTimeout(550);
    await page.locator('#attack-submit').click();
    await page.waitForFunction(()=>trace.error||trace.timings.ready,null,{timeout:60000});
    await page.waitForTimeout(video?650:100);
    const sound=video?await page.evaluate(()=>finishRecording()):null;
    const frames=stop?await stop():[];
    const t={build,appVersion,source,viewport,speed,browser:browser.version(),errors,...await page.evaluate(()=>collect())};
    await page.close();
    const scores=t.rows.filter(r=>r.step==='onScore');
    console.log(file,t.status,t.reason,t.error,t.timings,scores.length,t.samples[0],errors);
    await writeFile(work+'/'+file+'.json',JSON.stringify(t));
    assert.deepEqual(errors,[]);assert.equal(t.status,'FINISHED');assert.equal(t.result.attacks,1);
    assert.equal(scores.length,name==='small'?6:name==='long'||mobile?55:20);
    const signature=({rows,result})=>({result,scores:rows.filter(r=>r.step==='onScore').map(r=>[r.id,r.source,r.before,r.after])});
    if(!baseline||speed!==1){
      const compare=(speed===1?name:'chain')+'-before';
      assert.deepEqual(signature(t),signature(JSON.parse(await readFile(work+'/'+compare+'.json'))));
    }
    assert.equal(t.residual,0);
    assert.ok(scores.every(r=>r.value===r.after));
    const cues=scores.filter(r=>r.phase!=='FINAL_POWER');
    assert.ok(cues.every(r=>r.scheduled?.length&&r.request>=r.at&&r.request<=r.end));
    assert.equal(t.beat,Math.round((baseline?180:260)/speed));
    for(const step of ['charge','lunge']){
      const a=t.rows.find(r=>r.step===step).at,b=t.rows.find(r=>r.step===(step==='charge'?'lunge':'impact')).at;
      const good=t.samples.filter(s=>s.phase===step&&s.progress>0&&s.progress<1&&s.active);
      if(frames.length){
        const start=t.rows.find(r=>r.step===step).end;
        const target=t.epoch+start+(b-start)*(mobile ? .16 : .5);
        const closest=frames.reduce((p,q)=>Math.abs(p[0]-target)<Math.abs(q[0]-target)?p:q);
        await writeFile((mobile?work:out)+'/'+file+'-'+step+'.jpg',closest[1]);
      }
      assert.ok(good.length>0,'no visible '+step);
      assert.ok(good.every(s=>s.drawn>0&&s.originals===s.drawn));
      if(!baseline)assert.ok(good.every(s=>!s.shown));
    }
    if(video){
      assert.ok(t.media.peak>0&&t.media.seconds>t.timings.complete/1000);
      await mux(frames,sound,zero,t.media.seconds,out+'/'+file+'.webm',work);
    }
  }
}finally{await browser.close();await server.close();}
