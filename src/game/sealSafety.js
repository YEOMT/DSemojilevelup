import {findPlayableSentences} from './deck.js';
import {submissionRegistry} from '../data/language/index.js';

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
