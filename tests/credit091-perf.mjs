// Pass a repo-relative path to a baseline src/ checkout served by Vite.
// No production test surface, no network outside the local server.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const base=process.argv[2];
assert.ok(base?.startsWith('/')&&!base.startsWith('//'));
const b=await chromium.launch();
try {
 const p=await b.newPage();
 await p.goto(process.env.SB_BASE_URL??'http://127.0.0.1:5173/');
 const results=await p.evaluate(async ({base,boundaries})=>{
  const apis=[];
  for(const prefix of [base,'']){
   const get=f=>import(prefix+'/src/'+f+'.js');
   const {RunController}=await get('game/runController');
   const {newProfile}=await get('services/localStore');
   const {registryForVersion}=await get('data/language/index');
   const {analyzeSentence,snapshotFromText}=await get('engine/grammar/index');
   const c=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
   c.dispatch({type:'NEW_RUN',config:{seed:'cost.091'}});
   c.dispatch({type:'START_BATTLE'});
   const state=c.getState(),registry=registryForVersion(state);
   apis.push(text=>{
    const s=structuredClone(state),snap=snapshotFromText(text,{registry});
    if(snap.orderedTokens.some(t=>!t.cardDefId))throw Error(text);
    s.combat.sentenceSlots=snap.orderedTokens.map(t=>{
     const instanceId=t.cardInstanceId;
     s.cardInstances[instanceId]={instanceId,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null};
     s.activeCardIds.push(instanceId);return {cardInstanceId:instanceId,selection:t.selectionId};
    });
    return ()=>{
     c._state=structuredClone(s);c.busy=false;c.profile.appliedAttackIds=[];
     const start=performance.now();
     const a=analyzeSentence(snap,registry);
     const split=performance.now();
     const r=c.dispatch({type:'SUBMIT'});
     const elapsed=performance.now()-split;
     return {analysis:split-start,submit:elapsed,status:a.status,ok:r.ok,work:a.diagnostics.workUnits??0,
      candidates:a.diagnostics.candidateCount??0,extra:a.diagnostics.recoveryTrials??0,limit:!!a.diagnostics.limit};
    };
   });
  }
  const rows=[];
  const tail=' and you know who she plays games with and I know what he likes to read';
  for(const [family,strings]of Object.entries(boundaries?{
   words12:['He will have shown you the really honest purpose that people dream'],
   words22:['I know who you play games with'+tail.replace('plays games','plays')],
   words23:['I know who you play games with'+tail],
   words24:['I know who you go to school with'+tail],
   comparison:['I like reading books more than playing games and I like reading books more than playing games'],
   repeated:['I work and I like work','I dream a dream']
  }:{
   short:['She reads books','I have dream','He wants play games','She run'],
   medium:['I like books and she likes really games','I think that she likes books','Who did you take a picture with'],
   long:['I have shown him that the courage is really important and healthy and I think that she is happy','I know who you go to school with and you know who she plays games with and I know what he likes to read'],
   mixed24:['like to that '.repeat(8)],nested24:['I know that '.repeat(7)+'they play games'],
   adverbs24:['I like '+'really '.repeat(21)+'books'],
   random24:['he the really who at dream she book '.repeat(3)]
  })){
   const fns=apis.map(create=>strings.map(create)),samples=[[],[]];
   for(let i=-12;i<100;i++)for(const j of i%2?[0,1]:[1,0]){
    const x=fns[j][(i+12)%strings.length]();if(i>=0)samples[j].push(x);
   }
   const stat=(list,k)=>{const a=list.map(x=>x[k]).sort((a,b)=>a-b);return [a[49],a[94],a[99]].map(n=>+n.toFixed(2));};
   rows.push({family,results:samples.map(list=>({n:list.length,analysis:stat(list,'analysis'),submit:stat(list,'submit'),
    candidates:stat(list,'candidates'),work:stat(list,'work'),trials:stat(list,'extra'),limits:list.filter(x=>x.limit).length,
    statuses:list.reduce((a,x)=>({...a,[x.status]:(a[x.status]||0)+1}),{}),rejected:list.filter(x=>!x.ok).length}))});
  }
  return rows;
 },{base,boundaries:process.argv.includes('--boundaries')});
 console.log(JSON.stringify(results,null,2));
}finally{await b.close();}
