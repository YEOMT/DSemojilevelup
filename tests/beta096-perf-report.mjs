// Produce compact review tables and retain the original per-attack samples.
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const source=process.env.SB_PERF_DIR??'.local-validation/beta096/formal';
const inputs=id=>id==='A'?source:process.env.SB_CANDIDATE_DIR??source;
const diagnostics=process.env.SB_DIAGNOSTIC_DIR??'.local-validation/beta096/performance';
const captures=process.env.SB_CAPTURE_DIR??'.local-validation/beta096/capture';
const out=process.env.SB_REPORT_DIR??'docs/beta096/fx';
const read=async path=>JSON.parse(await readFile(path+'.json','utf8'));
const save=async(path,rows)=>writeFile(out+'/'+path+'.json',JSON.stringify(rows,null,2)+'\n');
const csv=(name,rows)=>writeFile(out+'/'+name+'.csv',[Object.keys(rows[0]),...rows.map(row=>Object.values(row))].map(line=>line.join(',')).join('\n')+'\n');
const round=x=>+x.toFixed(2);
const p=(values,n)=>values.length?round([...values].sort((a,b)=>a-b)[Math.ceil(values.length*n)-1]):null;
const summary=values=>[p(values,.5),p(values,.95),p(values,1)];
const stats=(rows,fn)=>summary(rows.map(fn).filter(Number.isFinite));
const frames=r=>r.frames.slice(1).map((t,i)=>t-r.frames[i]);
const errors=(rows,key,fn)=>{
 const values=rows.map(fn).filter(Number.isFinite);
 assert(values.length>0);
 return [[key+'Median',median(values)],[key+'P95',p(values,.95)],[key+'Max',p(values,1)]];
};
await mkdir(out,{recursive:true});
const perf=[],beats=[],series={},raw={A:[],B:[],C:[]};
const stages=async(path,scene)=>(await readdir(inputs(path)+'/'+path+'/'+scene)).filter(n=>/^(warmup|resumeWarmup|run|extra)\d+\.json$/.test(n)).map(n=>n.slice(0,-5)).sort((a,b)=>{
 const group=x=>['warmup','resumeWarmup','run','extra'].indexOf(x.replace(/\d+$/,''));
 return group(a)-group(b)||a.localeCompare(b);
});
const median=v=>round((p(v,.5)+[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)])/2);

for(const scene of ['harbor','long']){
 const byId={};series[scene]=byId;
 for(const path of 'ABC'){
  const rows=[],all=[];
  for(const stage of await stages(path,scene)){
   const r=await read(inputs(path)+'/'+path+'/'+scene+'/'+stage);
   raw[path].push(JSON.stringify({stage,...r}));
   const missed=r.events.filter(e=>e.duration&&e.visible==null).length;
   const run={scene,path,stage,status:r.status,reason:r.reason,plan:r.plan,ms:r.elapsed,delta:round(r.elapsed-r.plan),
    submit:round(r.submit),clickToPlay:round(r.clickToPlay),clickToFirst:round(r.clickToPlay+r.first),impact:r.impact,
    impactFrame:r.impactFrame,unlock:r.unlock,nextInput:r.nextInput,frames:r.frames.length,frame50:round(r.frameGaps[0]),
    frame95:round(r.frameGaps[1]),maxGap:round(r.frameGaps[2]),events:r.events.length,runes:r.flights.length,soundCalls:r.sounds.length,
    visibleMisses:missed,impactSound:Number(r.sounds.some(e=>e.key==='impact')),lowBudget:r.events.filter(e=>e.low).length,stable:r.stable,once:r.once,
    residual:r.residual.reduce((a,b)=>a+b,0),context:r.audio,bgmSources:r.bgmSources};
   perf.push(run);
   if(!/^(extra|run)/.test(stage))continue;
if(r.status!=='FINISHED')console.error('FAILED sample',path,scene,stage,r.status,r.reason);
   all.push(r);
   if(stage.startsWith('run'))rows.push(r);
   for(const [i,e] of r.events.entries()){
    const voice=r.sounds.find(s=>s.key===e.id);
    const flight=r.flights.find(s=>s.id===e.id);
    beats.push({scene,path,stage,attack:r.attackId,ordinal:i,source:e.source,copy:e.copy,before:e.before,after:e.after,
     scheduled:e.at,callback:e.t,late:round(e.t-e.at),updated:e.updated,travelStarts:flight?.t,deadline:flight?.deadline,
     arrival:e.arrival,rise:e.rise,visible:e.visible,delta:e.delta,voices:voice?.voices,sfxCall:voice?.time,
     soundMapped:voice&&round(voice.performance+(voice.scheduled-voice.output)*1000),low:e.low});
   }
  }
  assert.equal(rows.length,7);
  const metrics={
   inclusive:{count:all.length,finished:all.filter(r=>r.status==='FINISHED').length,
    samples:all.map(r=>r.elapsed),median:median(all.map(r=>r.elapsed)),p95:p(all.map(r=>r.elapsed),.95),
    visibleMisses:all.flatMap(r=>r.events).filter(e=>e.duration&&e.visible==null).length,
    noImpactSound:all.filter(r=>!r.sounds.some(s=>s.key==='impact')).length},
   samples:rows.map(r=>r.elapsed),elapsed:stats(rows,r=>r.elapsed),overrun:stats(rows,r=>r.elapsed-r.plan),
   submission:stats(rows,r=>r.submit),clickToPlay:stats(rows,r=>r.clickToPlay),
   clickToFirst:stats(rows,r=>r.clickToPlay+r.first),impact:stats(rows,r=>r.impact),impactFrame:stats(rows,r=>r.impactFrame),
   unlock:stats(rows,r=>r.unlock),nextInput:stats(rows,r=>r.nextInput),frames:summary(rows.flatMap(frames)),
   finished:rows.filter(r=>r.status==='FINISHED').length,
   callbacks:rows.flatMap(r=>r.events).length,runes:rows.flatMap(r=>r.flights).length,
   missed:rows.flatMap(r=>r.events).filter(e=>e.duration&&e.visible==null).length,
   lowEntries:rows.flatMap(r=>r.events.filter((e,i)=>e.low&&!r.events[i-1]?.low)).length,
   recoveries:rows.flatMap(r=>r.events.filter((e,i)=>!e.low&&r.events[i-1]?.low)).length
  };
  byId[path]=metrics;
 }
 byId.saved=round(byId.A.elapsed[0]-byId.B.elapsed[0]);
 byId.percent=round(100*byId.saved/byId.A.elapsed[0]);
}
await csv('timing',perf);await csv('beats',beats);await save('series',series);
for(const id of 'ABC')await writeFile(out+'/'+id+'.jsonl',raw[id].join('\n')+'\n');
await save('environment',{base:await read(source+'/A/environment'),candidate:await read(inputs('B')+'/B/environment')});
console.log(JSON.stringify(series));

if(!process.argv.includes('--timing-only')){
 const traces=[],sync=[],signals=[],original=[],audio=[];
 for(const scene of ['harbor','long']){
  if(!process.argv.includes('--audio-only'))for(const path of ['A','B'])for(const layer of ['score','runes','sound','trace']){
   const t=await read(diagnostics+'/'+path+'/'+scene+'/'+layer);
   original.push(JSON.stringify({path,...t}));
   const byCallback={};
   for(const [name,time,ms] of t.callbacks){
    byCallback[name]??=[];byCallback[name].push(ms);
   }
   const totals=Object.fromEntries(Object.entries(byCallback).map(([k,v])=>[k,round(v.reduce((a,b)=>a+b,0))]));
   traces.push({scene,path,layer,ms:t.elapsed,plan:t.plan,status:t.status,callbackTotals:totals,
    eventLatency:stats(t.events,e=>e.t-e.at),longTaskCount:t.longTasks.length,
    longTasks:stats(t.longTasks,e=>e[1]),paintOverrun:t.paintOverrun,render:t.render});
  }
  const cap=await read(captures+'/'+scene+'-sync');
  audio.push(JSON.stringify(cap));
  const runes=cap.events.filter(e=>e.copy);
  assert.equal(cap.status,'FINISHED');
  assert.equal(runes.length,scene==='long'?27:2);
assert(Number.isFinite(cap.samples.rate)&&cap.samples.rate>0);
  for(const sound of cap.sounds){
   const e=cap.events.find(e=>e.id===sound.key);
   const impact=sound.key==='impact';
   if(!e?.copy&&!impact)continue;
   const f=cap.flights.find(f=>f.id===sound.key);
   const map=seconds=>round(sound.performance+(seconds-sound.output)*1000);
   const onset=map(sound.onset);
   const visual=impact?cap.impactFrame:e.arrival;
   assert(Number.isFinite(visual)&&Number.isFinite(onset));
   if(!impact){
    assert.equal(f.contact,1);
    assert(e.visible>=visual&&e.rise>=visual);
    const next=runes[runes.indexOf(e)+1];
    assert(onset<(next?.arrival??cap.impactFrame));
   }
   const sampled=cap.samples.samples.find(([t])=>t>=sound.onset);
   sync.push({scene,key:sound.key,copy:e?.copy,source:e?.source??'impact',transferTarget:f?.deadline,
    contactProgress:f?.contact,carrierFirst:f?.first,arrival:visual,rise:e?.rise,visible:e?.visible,
    scheduled:sound.scheduled,audioContext:sound.context,outputContext:sound.output,outputPerformance:sound.performance,
    sfxCall:sound.time,voices:sound.voices,onset:sound.onset,onsetMapped:onset,
    peak:round(sound.peak),limiterPeak:sampled?.[1],absoluteError:round(Math.abs(onset-visual))});
  }
  for(const [time,peak,rms] of cap.samples.samples)signals.push({scene,time,peak,rms});
 }
 const offsets={};
 for(const scene of ['harbor','long']){
  const samples=sync.filter(s=>s.scene===scene);
  assert.equal(samples.length,scene==='long'?28:3);
  offsets[scene]=Object.fromEntries([
   ...errors(samples,'onset',s=>s.absoluteError),
   ...errors(samples,'rise',s=>Math.abs(s.rise-s.arrival)),
   ...errors(samples,'scheduled',s=>Math.abs(s.outputPerformance+(s.scheduled-s.outputContext)*1000-s.arrival)),
   ...errors(samples,'call',s=>Math.abs(s.sfxCall-s.arrival))
  ]);
 }
 if(original.length)await writeFile(out+'/diagnostics.jsonl',original.join('\n')+'\n');
 await writeFile(out+'/audio.jsonl',audio.join('\n')+'\n');
 if(traces.length)await save('traces',traces);
 await save('offsets',offsets);
 await csv('sync',sync);await csv('signal',signals);
 console.log(offsets);
}
