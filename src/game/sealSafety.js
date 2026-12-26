import {findPlayableSentences} from './deck.js';
import {submissionRegistry} from '../data/language/index.js';

// Evaluate an unordered pair as one exclusion. A previously proved witness
// that avoids both IDs remains valid, so the common case needs only one parse.
export function sphinxChoices(run,hand,previous=[]){
 const registry=submissionRegistry(run);
 const words=run.activeCardIds.filter(id=>registry.cardById[run.cardInstances[id]?.cardDefId]?.lexemeId);
 const find=ids=>findPlayableSentences(ids,run.cardInstances,{registry,perFrame:1,includeSvoo:true,maxChecks:96})[0];
 const immediate=find(hand),pool=immediate?hand:words,initial=immediate??find(words);
 if(!initial)return [];
 const reserved=[initial.slots.map(s=>s.cardInstanceId)];
 function safe(group){
  if(reserved.some(ids=>ids.every(id=>!group.includes(id))))return true;
  const another=find(pool.filter(id=>!group.includes(id)));
  if(!another)return false;
  reserved.push(another.slots.map(s=>s.cardInstanceId));
  return true;
 }
 const pairs=hand.flatMap((id,i)=>hand.slice(i+1).map(other=>[id,other]));
 for(const sets of [pairs,hand.map(id=>[id])]){
  const eligible=sets.filter(safe);
  if(!eligible.length)continue;
  const repeats=group=>group.filter(id=>previous.includes(id)).length;
  const fewest=Math.min(...eligible.map(repeats));
  return eligible.filter(group=>repeats(group)===fewest);
 }
 return [];
}

// Keep the published draw when possible. One search witnesses a complete
// sentence, never just a remaining verb or a hidden copy of its subject.
export function safeSeals(run,candidates,drawn,task=run.combat.enemyState.bossMechanic.activeTask){
 if(!drawn.length)return [];
 const registry=submissionRegistry(run);
 const words=run.activeCardIds.filter(id=>registry.cardById[run.cardInstances[id]?.cardDefId]?.lexemeId);
 if(task?.emergency){
  const required=task.witnessSlots.map(s=>s.cardInstanceId);
  return [...new Set([...drawn,...candidates])].filter(id=>!required.includes(id)).slice(0,drawn.length);
 }
 const find=(ids,omit=[])=>findPlayableSentences(ids.filter(id=>!omit.includes(id)),run.cardInstances,
  {registry,perFrame:1,includeSvoo:true,maxChecks:96})[0];
 const hand=candidates.filter(id=>words.includes(id));
 if(find(hand,drawn))return drawn;
 const immediate=find(hand);
 if(!immediate&&find(words,drawn))return drawn;
 const witness=immediate??find(words);
 if(!witness)return words.length<=2?[]:drawn;
 const reserved=new Set(witness.slots.map(s=>s.cardInstanceId));
 return [...new Set([...drawn,...candidates])].filter(id=>!reserved.has(id)).slice(0,drawn.length);
}
