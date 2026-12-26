// Same process, same snapshots and alternating order. Keep timing separate
// from the presentation clock and from controller save/restore work.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const samples = {
  short:'I have finished',
  mixed:'I know what he wants and where to find it',
  long:'I know who he is and where he lives and when he works and what he likes',
  broken:'I know who she is and where she lives and what he',
  boundary:'I give you a book and you give me a book and they give her a book and we give him a good book',
};
const load=async root=>{
 const read=p=>import(pathToFileURL(resolve(root,'src',p+'.js')).href);
 const {gradingRegistry:registry}=await read('data/language/index');
 const {snapshotFromText,analyzeSentence}=await read('engine/grammar/index');
 const rows=Object.entries(samples).map(([name,text])=>{
  const snapshot=snapshotFromText(text,{registry});
  if(name==='boundary')assert.equal(snapshot.orderedTokens.length,24);
  return {name,snapshot,ms:[],errors:[]};
 });
 return {rows,registry,analyzeSentence};
};
const pair=await Promise.all([process.argv[2],'.'].map(load));
for(let round=-5;round<40;round++){
 for(const {rows,registry,analyzeSentence} of pair)for(const item of rows){
  const start=performance.now();
  const a=analyzeSentence(item.snapshot,registry);
  const ms=performance.now()-start;
  if(!a.credit||a.diagnostics?.limit)item.errors.push([round,a.status,a.diagnostics]);
  if(round>=0)item.ms.push(ms);
  const observed=[a.credit?.grade,a.diagnostics.candidateCount??0,a.diagnostics.recoveryTrials??0,a.diagnostics.workUnits??null];
  if(item.observed)assert.deepEqual(observed,item.observed);
  item.observed=observed;
 }
 pair.reverse();
}
for(const {registry,rows} of pair)for(const {name,ms,observed,errors} of rows){
 ms.sort((a,b)=>a-b);
 const [grade,candidates,recoveryTrials,workUnits]=observed;
 console.log(JSON.stringify({policy:registry.gradingPolicy,name,grade,candidates,recoveryTrials,workUnits,
  samples:ms.length,ms:[.5,.95,1].map(p=>Number(ms[Math.ceil(ms.length*p)-1].toFixed(3))),errors}));
 assert.equal(errors.length,0);
 if(registry===pair[0].registry)assert.equal(grade==='FULL',name!=='broken');
}
