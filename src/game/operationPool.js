import {isBeta} from '../data/betaPolicy.js';
import {runeDropContext} from '../data/polish0101Runes.js';
import {hasSkyCampaign,hasPolishCampaign} from '../data/campaignFeatures.js';
import {operationCardsForVersion} from '../data/operationSpec.js';
import {weightedPick,pick} from './rng.js';
const gradeWeights={
 NORMAL:{COMMON:55,UNCOMMON:35,RARE:10},
 BOSS:{COMMON:0,UNCOMMON:50,RARE:50},
 SHOP:{COMMON:20,UNCOMMON:60,RARE:20}
};
function drawOperation(run,source,stream,trace){
 const pool=operationCardsForVersion(run).filter(c=>c.runtimeReady&&run.contentManifest.cardDefIds.includes(c.id));
 const weights=Object.fromEntries(Object.entries(gradeWeights[source]).filter(([grade,w])=>w>0&&pool.some(c=>c.rarity===grade)));
 if(!Object.keys(weights).length){
  if(source==='SHOP')throw Error('No eligible permanent operation');
  trace.push({kind:'OPERATION_BRANCH_FALLBACK',reason:'NO_ELIGIBLE_OPERATION'});
  return null;
 }
 const rarity=weightedPick(stream,weights);
 const candidates=pool.filter(c=>c.rarity===rarity),card=pick(stream,candidates);
 trace.push({kind:source==='SHOP'?'DEDICATED_OPERATION_DRAW':'OPERATION_DEFINITION_DRAW',
  source,weights,rarity,policy:'UNIFORM_SAME_RARITY',candidateIds:candidates.map(c=>c.id),cardDefId:card.id});
 return card;
}
/** Internal branch after the unchanged external rarity draw. Protected syntax slots stay WORD. */
export function selectOperation(run,rarity,role,selected,stream,trace){
 if(!hasSkyCampaign(run)||role==='LOCAL_SYNTAX_RELEVANT'||!(hasPolishCampaign(run)?['COMMON','UNCOMMON','RARE']:['UNCOMMON','RARE']).includes(rarity))return null;
 const operations=operationCardsForVersion(run);
 if(isBeta(run)){
  if(operations.some(c=>selected.has(c.id)))return null;
  const weights={OPERATION:20,WORD:80},branch=weightedPick(stream,weights);
  trace.push({kind:'CARD_KIND_DRAW',role,rarity,weights,branch});
  return branch==='WORD'?null:drawOperation(run,runeDropContext(run).rareAllowed?'BOSS':'NORMAL',stream,trace);
 }
 const pool=operations.filter(c=>c.rarity===rarity&&run.contentManifest.cardDefIds.includes(c.id));
 const used=operations.some(c=>selected.has(c.id));
 if(used||!pool.length){trace.push({kind:'OPERATION_BRANCH_FALLBACK',role,rarity,reason:used?'ONE_OPERATION_LIMIT':'NO_ELIGIBLE_OPERATION'});return null;}
 const branch=weightedPick(stream,{OPERATION:20,WORD:80});trace.push({kind:'CARD_KIND_DRAW',role,rarity,weights:{OPERATION:20,WORD:80},branch});
 if(branch!=='OPERATION')return null;
 // Legacy had one definition per eligible rarity and consumed no definition draw.
 if(!hasPolishCampaign(run))return pool[0];
 const selectedOperation=pick(stream,pool);
 trace.push({kind:'OPERATION_DEFINITION_DRAW',rarity,policy:'UNIFORM_SAME_RARITY',candidateIds:pool.map(c=>c.id),cardDefId:selectedOperation.id});
 return selectedOperation;
}

/** One permanent operation in the final card slot, independent of the WORD rarity draws. */
export function selectDedicatedOperation(run,stream,trace){
 if(!hasPolishCampaign(run))throw new TypeError('Dedicated operation slot requires 0.6.1 policy');
 if(isBeta(run))return drawOperation(run,'SHOP',stream,trace);
 const pool=operationCardsForVersion(run.version).filter(c=>c.runtimeReady&&run.contentManifest.cardDefIds.includes(c.id));
 if(!pool.length)throw new TypeError('No eligible permanent operation');
 const card=pick(stream,pool);
 trace.push({kind:'DEDICATED_OPERATION_DRAW',policy:'UNIFORM_PERMANENT_DEFINITION',candidateIds:pool.map(c=>c.id),cardDefId:card.id});
 return card;
}
