import {formsForCard,createSentenceSnapshot,submissionRegistry} from '../data/language/index.js';
import {analyzeSentence} from '../engine/grammar/index.js';
import {eligibleGrammarAnalysis,progressionEligibility} from '../engine/comboEligibility.js';
import {resolveTimeGolem} from '../engine/timeGolem.js';
import {resolveFrostCrystalLock} from '../engine/frostCrystalLock.js';
import {resolveDualRelativeSeal} from '../engine/dualRelativeSeal.js';
import {libraryTargetEvidence} from '../engine/libraryEvidence.js';
import {resolveFateThreads} from '../engine/fateThreads.js';
import {resolveClauseThreads} from '../engine/clauseThreads.js';
import {matchFinaleTask,finaleTaskLabel} from './finaleTasks.js';

// These are *builders* for the guide, not recognizers. A candidate only
// becomes a witness after the same physical parser and target resolver run.
const unique=xs=>[...new Set(xs)];
const comma={kind:'COMMA'};
const recipe=(...parts)=>parts.flat();
const role=(key,form,crystal=false)=>({key,form,crystal});
const word=(key)=>role(key);
const subject=k=>role(k,'subject');
const plural=k=>role(k,'plural');
const modal=[role('will','would'),role('can','could')];
const taskKey=(m)=>m.id==='FINALE_SURFACE'?m.taskCursor:m.completedRuneSeals;
const idFor=(run,goal,i)=>'aid.'+run.runId+'.'+run.progress.battleNumber+'.'+goal+'.'+i;
export const aidSources=new Set(['BOSS_SUPPORT','MIRROR_RESCUE']);
export function aidRecord(run,entry){
 const {goal,key,ordinal,crystal}=entry,id=idFor(run,goal,ordinal),cardDefId='card.'+key;
 const battleId=run.combat.enemyState.id,source=crystal?'MIRROR_RESCUE':'BOSS_SUPPORT';
 const meta={battleId,source,cardDefId,stageId:run.progress.stageId,cardKind:'WORD',supplyIndex:ordinal,crystalBearing:crystal,supportOnly:!crystal,lifetime:'BATTLE',goal};
 const card={instanceId:id,cardDefId,temporary:{battleId,source},polishLevel:0,specialEffectId:null};
 return {id,meta,card};
}
export function buildBossPaths(run){
 const c=run.combat,enemy=c.enemyState,m=enemy.bossMechanic,registry=submissionRegistry(run);
 const inventory=[...run.activeCardIds,...(c.temporaryCardIds??[])].filter(id=>
  !c.shatteredTemporaryIds?.includes(id)&&!c.exhaustedIds?.includes(id)&&!m.sealedWordIds?.includes(id)&&!m.sealedCardIds?.includes(id)&&id!==m.sealedCardId);
 const cards={...run.cardInstances},meta={...c.temporaryCardMeta},available=new Map(),forms=new Map();
 for(const id of inventory){
  const key=cards[id].cardDefId.slice(5);
  if(!available.has(key))available.set(key,[]);
  available.get(key).push(id);
 }
 const lex=k=>registry.lexemeById[registry.cardById['card.'+k]?.lexemeId];
 const keys=[...available.keys()].filter(k=>lex(k));
 const group=(predicate,...fallback)=>unique([...keys.filter(k=>predicate(lex(k))),...fallback]);
 const nouns=group(l=>l.pos==='NOUN','child','book').filter(k=>lex(k).formIds.some(id=>id.endsWith('.plural')));
 const people=group(l=>l.pos==='PRONOUN','i','you').filter(k=>lex(k).formIds.some(id=>id.endsWith('.subject')));
 // Keep a person and an inanimate antecedent in the bounded search.
 const person=nouns.find(k=>available.has(k)&&lex(k).relativeAntecedentClass==='PERSON');
 if(person)nouns.unshift(...nouns.splice(nouns.indexOf(person),1));
 const subjects=[...people.map(subject),...nouns.slice(0,4).map(plural)];
 const objects=[...nouns.slice(0,4).map(plural),...people.map(k=>role(k,'object'))];
 const adjectives=group(l=>l.pos==='ADJECTIVE','good').map(word);
 const prefer=(xs,keys)=>[...xs].sort((a,b)=>keys.indexOf(b)-keys.indexOf(a));
 const verbs=frame=>group(l=>l.pos==='VERB'&&l.frameIds.includes(frame),frame==='frame.sv'?'go':'see');
 const transitive=prefer(verbs('frame.svo'),['make','like','need','want','remember','see','help']),intransitive=verbs('frame.sv');
 const third=s=>s.form!=='plural'&&['he','she','it'].includes(s.key);
 const be=s=>role('be',s.key==='i'?'am':third(s)?'is':'are');
 const present=(k,s)=>role(k,third(s)?'third':'present');
 const paths=[],issues=[],grants=[],spent=new Set(),eligibility=progressionEligibility(run);
 let checks=0;
 const order=(a,b)=>Number(!available.has(a.key))-Number(!available.has(b.key));
 subjects.sort(order);objects.sort(order);
 const budget=48;
 function bind(parts,goal){
  const used=new Set(spent),slots=[],punctuation=[],needs=[];
  for(const p of parts){
   if(p===comma){if(!c.commaUnlocked)return;punctuation.push({kind:'COMMA',gapIndex:slots.length});continue;}
   const {key,form,crystal}=p;
   if(!lex(key))return;
   if(!forms.has(key))forms.set(key,formsForCard('card.'+key,{registry}));
   const selected=forms.get(key).find(f=>!form||f.id===form||f.id.endsWith('.'+form));
   if(!selected)return;
   const id=(available.get(key)??[]).find(id=>!used.has(id)&&Boolean(meta[id]?.crystalBearing)===crystal);
   if(!id&&crystal&&key!=='twice')return;
   let instanceId=id;
   if(!id){
    const entry={key,goal,crystal,ordinal:(c.aidReceipts?.length??0)+grants.length+needs.length};
    instanceId=idFor(run,goal,entry.ordinal);
    needs.push(entry);
   }
   used.add(instanceId);
   slots.push({cardInstanceId:instanceId,selection:{formId:selected.id}});
  }
  if(slots.length>Math.min(24,c.rulesSnapshot.sentenceLimit))return;
  return {slots,punctuation,needs,cost:needs.length};
 }
 function verify(candidate,goal,test){
  const {slots,punctuation,needs}=candidate;
  const instances={...cards},metadata={...meta};
  for(const entry of needs){
   const {id,card,meta:info}=aidRecord(run,entry);instances[id]=card;metadata[id]=info;
  }
  const snapshot=createSentenceSnapshot(slots,instances,{registry,languageVersion:registry.languagePolicyVersion??registry.version,punctuation});
  const analysis=analyzeSentence(snapshot,registry);checks++;
  if(analysis.status!=='VALID'||analysis.credit&&analysis.credit.grade!=='FULL')return;
  const ctx={attackId:'preview.'+goal,eligibleAnalysis:eligibleGrammarAnalysis(analysis,eligibility),
   submittedCards:slots.map(s=>instances[s.cardInstanceId]),temporaryCardMeta:metadata,comboEligibility:eligibility};
  const result=test(analysis,ctx);
  if(!result)return;
  const words=snapshot.orderedTokens.map((t,i)=>t.surface+(punctuation[0]?.gapIndex===i+1?',':''));
  const changes=snapshot.orderedTokens.flatMap(t=>{
   const lemma=registry.lexemeById[t.lexemeId].lemma;
   return lemma.toLowerCase()===t.surface.toLowerCase()?[]:[lemma+' → '+t.surface];
  });
  const consumes=slots.map(s=>s.cardInstanceId).filter(id=>metadata[id]);
  return {goal,slots,punctuation,text:words.join(' ').replace(/^./,x=>x.toUpperCase())+'.',changes,consumes,result};
 }
 function search(goal,options,test,{optional=false,repeat=false,maxCost=Infinity}={}){
  // Stable tie break. Cheap multiplicity filtering before any grammar work.
  const ranked=[],seen=new Set();
  for(const parts of options){
   const candidate=bind(parts,goal);
   if(!candidate||candidate.cost>maxCost)continue;
   const signature=candidate.slots.map(s=>s.selection.formId).join('|')+'@'+candidate.punctuation[0]?.gapIndex;
   if(seen.has(signature))continue;
   // Prefer an explicit object for introductory participles and a clear
   // consequence. This orders equally affordable guide examples only.
   const gap=parts.indexOf(comma);
   candidate.clarity=0;
   if(goal==='BOTH'||goal==='PARTICIPIAL'){
    if(gap<2)candidate.clarity+=4;
    if(parts[0].form!=='ing')candidate.clarity+=2;
    if(parts[0].key==='have'&&lex(parts[1]?.key)?.relativeAntecedentClass==='PERSON')candidate.clarity++;
    if(goal==='BOTH'&&parts[gap+3]?.key!=='be')candidate.clarity+=2;
   }
   ranked.push(candidate);seen.add(signature);
  }
  ranked.sort((a,b)=>a.cost-b.cost||a.clarity-b.clarity||a.slots.length-b.slots.length);
  // On a wide deck reserve a short fallback probe for distinct frames
  // and missing-card patterns instead of only varying the same subject.
  const fallback=new Map();
  if(ranked.length>budget)for(const candidate of ranked.slice(budget)){
   const key=candidate.slots.map(s=>s.selection.formId.split('.').at(-1)).join('|')+'|'+candidate.needs.map(x=>x.key);
   if(!fallback.has(key))fallback.set(key,candidate);
  }
  const attempts=[...ranked.slice(0,budget),...[...fallback.values()].slice(0,16)].sort((a,b)=>a.cost-b.cost);
  for(const candidate of attempts){
   const path=verify(candidate,goal,test);if(!path)continue;
   for(const entry of candidate.needs){
    const r=aidRecord(run,entry);
    cards[r.id]=r.card;meta[r.id]=r.meta;
    const pool=available.get(entry.key)??[];pool.push(r.id);available.set(entry.key,pool);
    grants.push(entry);
   }
   paths.push(path);
   if(!repeat)for(const id of path.consumes)spent.add(id);
   return path;
  }
  if(!optional)issues.push({goal,reason:ranked.length>attempts.length?'LIMIT':'NO_WITNESS'});
 }
 // Vary agreement, frame and complements independently. No punctuation tokens.
 function predicates(s,tense){
  const vf=k=>tense==='present'?present(k,s):role(k,tense);
  const copula=tense==='present'?be(s):role('be',tense==='past'?(third(s)||s.key==='i'?'was':'were'):tense==='presentBase'?'base':tense);
  return [...intransitive.map(k=>[vf(k)]),
   ...adjectives.slice(0,4).map(a=>[copula,a]),
   ...transitive.slice(0,5).flatMap(k=>objects.slice(0,3).map(o=>[vf(k),o]))];
 }
 function clauses(tense='present',aux=[]){
  return subjects.slice(0,6).flatMap(s=>predicates(s,tense).map(p=>recipe(s,aux,p)));
 }
 function bare(s){
  return predicates(s,'presentBase').map(p=>p.map(t=>t.form==='presentBase'?role(t.key,'present'):t));
 }
 const main=()=>clauses().slice(0,48);
 const basic=()=>subjects.slice(0,4).flatMap(s=>bare(s).slice(0,7).map(p=>[s,...p]));
 if(m.id==='TIME_GOLEM'){
  for(const [phaseIndex,phase] of m.phases.entries()){
   if(phaseIndex<m.activePhase)continue;
   const target=structuredClone(enemy);
   target.bossMechanic.activePhase=phaseIndex;
   for(const p of target.bossMechanic.phases.slice(0,phaseIndex)){target.hp-=p.hp;p.hp=0;p.broken=true;}
   const future=phase.id==='FUTURE';
   const options=future?basic().map(([s,...vp])=>recipe(s,word('will'),vp)):clauses(phase.id==='PAST'?'past':'present');
   search(phase.id,options,(a,ctx)=>!resolveTimeGolem(a,1,target,ctx).blocked&&[phase.id]);
  }
 }
 if(m.id==='DUAL_RELATIVE_SEAL'&&!m.unlocked){
  // Two distinct nominal heads and two distinct gaps, the second zero-marked.
  function* relatives(){
   for(const a of nouns.slice(0,4))for(const b of nouns.slice(0,4))if(a!==b||available.get(a)?.length>1)
    for(const marker of ['that','who','which'])for(const s of subjects.slice(0,3)){
     for(const mainV of transitive.slice(0,3))for(const gapV of transitive.slice(0,3)){
      if(mainV===gapV&&!(available.get(mainV)?.length>1))continue;
      for(const sv of intransitive.slice(0,2))
       yield [plural(a),word(marker),role(sv,'present'),role(mainV,'present'),plural(b),s,present(gapV,s)];
      const v=transitive.find(k=>k!==mainV&&k!==gapV);
      if(v)yield [plural(a),word(marker),role(v,'present'),objects[0],role(mainV,'present'),plural(b),s,present(gapV,s)];
     }
    }
  }
  const both=(a,ctx)=>resolveDualRelativeSeal(a,1,enemy,ctx).unlockedNow&&['SUBJECT','OBJECT'];
  const remaining=['SUBJECT','OBJECT'].filter(key=>!m.roleEvidence?.[key]);
  if(!m.roleEvidence||remaining.length===2&&c.turnsRemaining===1){
   search('RELATIVE',relatives(),both);
  }else if(remaining.length===1||!search('RELATIVE',relatives(),both,{optional:true,maxCost:0})){
   // Each path has a separate target. The search reserves consumed copies
   // between paths, while ordinary cards can return on a later turn.
   for(const key of remaining){
    function* singles(){
     for(const noun of nouns.slice(0,4))for(const s of subjects.slice(0,4)){
      const np=plural(noun);
      if(key==='SUBJECT'){
       for(const marker of ['that','who','which'])for(const sv of intransitive.slice(0,3)){
        const phrase=[np,word(marker),role(sv,'present')];
        for(const v of transitive.slice(0,4))yield recipe(s,present(v,s),phrase);
        for(const p of predicates(np,'present').slice(0,6))yield recipe(phrase,p);
       }
      }else for(const gap of transitive.slice(0,4)){
       const phrase=[np,s,present(gap,s)];
       for(const p of predicates(np,'present').slice(0,6))yield recipe(phrase,p);
       for(const other of subjects.slice(0,3))for(const v of transitive.slice(0,3))yield recipe(other,present(v,other),phrase);
      }
     }
    }
    search(key,singles(),(a,ctx)=>resolveDualRelativeSeal(a,1,enemy,ctx).bossStateAfter.roleEvidence[key]&&[key]);
   }
  }
 }
 if(m.id==='LIBRARY_REGENERATION'){
  const options=[];
  for(const s of subjects.slice(0,3)){
   for(const k of group(l=>l.frameIds.some(f=>/content|wh|nominal/.test(f)),'know'))for(const marker of ['that','whether','what','where','when','who']){
    if(!available.has(marker)&&marker!=='that')continue;
    if(!lex(k)?.frameIds.some(f=>/content|wh|nominal/.test(f)))continue;
    for(const inner of main().slice(0,25)){
     options.push(recipe(s,present(k,s),word(marker),inner));
     if(marker==='that')options.push(recipe(s,present(k,s),inner));
    }
    if(['what','who'].includes(marker))for(const v of transitive)options.push([s,present(k,s),word(marker),word('to'),role(v,'present')]);
   }
   for(const v of transitive)options.push([s,present(v,s),word('what'),...subjects.slice(0,3).filter(j=>j.key!==s.key).slice(0,1),role('see','present')]);
  }
  for(const a of adjectives)for(const vp of bare(subjects[0]).slice(0,5))
   options.push(recipe(subject('it'),role('be','is'),a,word('to'),vp));
  search('NOMINAL',options,a=>libraryTargetEvidence(a).length&&['NOMINAL']);
 }
 if(m.threads&&['FATE_CLAUSE_THREADS','FATE_FORESIGHT_THREADS'].includes(m.id)){
  const two=m.id==='FATE_FORESIGHT_THREADS';
  const resolve=two?resolveFateThreads:resolveClauseThreads;
  let target=enemy;
  const prove=(...keys)=>(a,ctx)=>{
   const r=resolve(a,1,target,ctx);
   if(!keys.every(k=>r.unlockedThreads.includes(k)))return false;
   return r.unlockedThreads;
  };
  const needCounter=!m.threads.COUNTERFACTUAL;
  const direct=[];
  if(needCounter){
   for(const s of subjects.slice(0,5))for(const p of predicates(s,'past').slice(0,9)){
    for(const [j,...vp] of basic().slice(0,20))for(const aux of modal)
     direct.push(recipe(word('if'),s,p,comma,j,aux,vp));
   }
  }
  // The direct route is independently proved even if a single combined
  // attack could win. Do not spend its emergency modal in another step.
  const directPath=needCounter&&search('COUNTERFACTUAL',direct,prove('COUNTERFACTUAL'),{repeat:true});
  const needsPart=two?!m.threads.PARTICIPIAL:!m.threads.ACTIVE||!m.threads.PASSIVE;
  if(needsPart){
   const active=predicates(subjects[0],'ing').filter(p=>p[0].key!=='be'),passive=transitive.filter(k=>!['make','have','need','want','like'].includes(k)).map(v=>[role(v,'pp')]);
   const adjuncts=[...active,...passive];
   const resource=objects.map(o=>[role('have','ing'),o]);
   const combined=two&&needCounter&&search('BOTH',[...resource,...adjuncts].flatMap(p=>basic().flatMap(([s,...vp])=>modal.map(aux=>recipe(p,comma,s,aux,vp)))),
    prove('PARTICIPIAL','COUNTERFACTUAL'),{optional:true,maxCost:0,repeat:true});
   if(combined)paths.unshift(paths.pop());
   const options=prefixes=>prefixes.flatMap(p=>main().map(cl=>recipe(p,comma,cl)));
   const keep=new Set(directPath?.consumes);
   for(const id of keep)spent.add(id);
   if(two){
    // A repeated frame may be used after the direct attack changes memory.
    const path=search('PARTICIPIAL',options([...resource,...active,...passive]),prove('PARTICIPIAL'),{optional:true,maxCost:0});
    if(!path&&!combined){
     if(directPath){
      const r=verify({...directPath,needs:[]},'COUNTERFACTUAL',(a,ctx)=>resolve(a,1,target,ctx));
      target={...enemy,bossMechanic:r.result.bossStateAfter};
     }
     search('PARTICIPIAL',options(adjuncts),prove('PARTICIPIAL'));
    }else if(path&&!combined)paths.unshift(paths.pop());
   }else for(const [key,prefixes] of [['ACTIVE',active],['PASSIVE',passive]])if(!m.threads[key])
    search(key,options(prefixes),prove(key));
  }
 }
 if(m.id==='FROST_CRYSTAL_LOCK'){
  let target=enemy;
  const marker=k=>role(k,undefined,true);
  const options=[];
  for(const s of subjects.slice(0,3)){
   for(const adj of adjectives){
    const lead=[s,be(s)];
    options.push(recipe(lead,marker('too'),adj),recipe(lead,adj,marker('enough')));
    for(const o of [...people.slice(0,3).map(k=>role(k,'object')),...nouns.slice(0,2).map(plural)]){
     const pair=recipe(lead,marker('as'),adj,marker('as'),o);
     options.push(pair,recipe(lead,marker('twice'),pair.slice(2)),
      recipe(lead,marker('more'),adj,marker('than'),o),
      recipe(lead,role(adj.key,'comparative'),marker('than'),o));
    }
    options.push(recipe(lead,word('the'),marker('most'),adj));
   }
   for(const v of transitive.slice(0,4))for(const o of nouns.slice(0,3)){
    options.push([s,present(v,s),marker('more'),plural(o)],[s,present(v,s),marker('most'),plural(o)]);
   }
   for(const p of predicates(s,'present'))options.push(recipe(s,p,marker('twice')));
  }
  for(let step=0;step<m.crystalsMax&&target.bossMechanic.crystalsRemaining;step++){
   const key='CRYSTAL'+step;
   const path=search(key,options,(a,ctx)=>{
    const r=resolveFrostCrystalLock(a,1,target,ctx);
    if(!r.brokenCrystalCount)return;
    target={...target,hp:r.enemyHpAfter,bossMechanic:r.bossStateAfter};
    return r.eligibleFrostCardIds.slice(0,r.brokenCrystalCount);
   });
   if(!path)break;
  }
 }
 if(['FINALE_SURFACE','FINALE_DEEP'].includes(m.id)){
  // Re-bind each task to its own surviving physical copies. Only the
  // active layer is materialized. The following task has its own receipt.
  const task=m.activeTask;
  if(task){
   const parts=task.witnessSlots.map((slot,i)=>role(task.witnessCardDefIds[i].slice(5),slot.selection?.formId));
   if(task.witnessPunctuation?.length)parts.splice(task.witnessPunctuation[0].gapIndex,0,comma);
   search('TASK'+taskKey(m),[parts],(a,ctx)=>matchFinaleTask(task,a,ctx)&&[finaleTaskLabel(task)],{maxCost:m.id==='FINALE_DEEP'&&!task.emergency?0:1});
  }
 }
 return {paths,grants,issues,checks};
}
