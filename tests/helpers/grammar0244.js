import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RunController} from '../../src/game/runController.js';
import {registryForVersion,makeToken,formsForCard} from '../../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../../src/engine/grammar/index.js';
import {newProfile,validateRunState} from '../../src/services/localStore.js';
import {assignPiles,checked} from './waterways-state.js';

export const pairs=readFileSync(new URL('../fixtures/classroom244.txt',import.meta.url),'utf8')
 .trim().split(/\r?\n/).map(line=>{
  const [id,valid,invalid,position,expected,code]=line.split('|');
  return {id,valid,invalid,index:Number(position)-1,expected,code};
 });
export function start(){
 const c=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'qa244'}});checked(c,{type:'START_BATTLE'});
 return c;
}
const policy=registryForVersion(start().getState()),forms=new Map();
for(const card of policy.cards)for(const form of formsForCard(card,{registry:policy})){
 const key=form.surface.toLowerCase();
 if(!forms.has(key))forms.set(key,[]);
 forms.get(key).push([card.id,form.id]);
}
// Enumerate registered surface readings before locking the physical choices.
export function choose(text,registry=policy){
 const input=snapshotFromText(text,{registry}),tokens=input.orderedTokens;
 let best,unsupported;
 function visit(i,chosen){
  if(i===tokens.length){
   const snapshot={...input,orderedTokens:chosen};
   const analysis=analyzeSentence(snapshot,registry);
   const rank=['VALID','VALID_WITH_ISSUES','INVALID_CORE'].indexOf(analysis.status);
   if(analysis.status==='UNSUPPORTED'){unsupported??=analysis;return;}
   assert.ok(rank>=0,text+' '+JSON.stringify(analysis.diagnostics));
   if(!best||rank<best.rank||rank===best.rank&&analysis.issues.length<best.analysis.issues.length)best={rank,analysis,snapshot};
   return;
  }
  const options=forms.get(tokens[i].surface.toLowerCase());
  assert.ok(options?.length,text);
  for(const [card,form] of options){
   visit(i+1,[...chosen,makeToken('test.word.'+i,card,form,i,registry)]);
   if(best?.rank===0)break;
  }
 }
 visit(0,[]);
 assert.ok(best,text+' '+JSON.stringify(unsupported?.diagnostics));
 return best;
}
export function submit(text,c=start()){
 const s=c.getState(),registry=registryForVersion(s);
 const {snapshot,analysis}=choose(text,registry);
 const ids=snapshot.orderedTokens.map(({cardInstanceId:instanceId,cardDefId})=>{
  s.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:0,specialEffectId:null};
  s.activeCardIds.push(instanceId);return instanceId;
 });
 s.eligibility.runOwnUnlocks=['pack.clauseLink','pack.svoo','pack.svoc.basic','pack.infinitive','pack.gerund','pack.comparison','pack.time.past','pack.time.progressive','pack.time.perfect'];
 c._state=s;
 const reserve=Math.max(0,ids.length-s.combat.rulesSnapshot.handLimit);
 assignPiles(c,{hand:ids.slice(reserve),sentence:ids.slice(0,reserve).map(cardInstanceId=>({cardInstanceId,selection:null}))});
 ids.forEach((cardId,i)=>{
  if(i>=reserve)checked(c,{type:'ADD_CARD',cardId});
  checked(c,{type:'SET_FORM',cardId,formId:snapshot.orderedTokens[i].selectionId});
 });
 const before=c.getState();
 const r=checked(c,{type:'SUBMIT',commandId:'check244'}).resolution;
 assert.equal(r.status,analysis.status,text);
 assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.selectionId),snapshot.orderedTokens.map(t=>t.selectionId));
 assert.equal(c.getState().combat.turnsRemaining,before.combat.turnsRemaining-1);
 assert.equal(c.dispatch({type:'SUBMIT',commandId:'check244'}).ok,false);
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 const saved=JSON.parse(JSON.stringify(c.getState()));
 assert.ok(validateRunState(saved,registry));
 assert.deepEqual(saved.stats.history[0].analysis.issues,r.analysis.issues);
 return {r,ids,saved,before};
}
