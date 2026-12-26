import {hasFairness} from '../data/betaPolicy.js';
/** Pure post-region proposal. A marker hit is deliberately not required. */
export function resolveFrostCrystalLock(analysis,power,enemy,{attackId,submittedCards=[],temporaryCardMeta={}}={}){
 if(!Number.isSafeInteger(power)||power<0||typeof attackId!=='string'||!attackId)throw Error('Invalid frost attack context');
 validateFrostCrystalLock(enemy);const before=structuredClone(enemy.bossMechanic),after=structuredClone(before);
 if(after.appliedAttackIds.includes(attackId))return {bossStateAfter:after,brokenCrystalCount:0,eligibleFrostCardIds:[],enemyHpAfter:enemy.hp,actualHpLoss:0,preventedDamage:0,overkill:0,replayed:true};
 const excluded=new Set([...(analysis.excludedCardIds??[]),...(analysis.coverage?.unlicensedCardIds??[])]),covered=new Set(analysis.coverage?.consumedCardIds??[]);
 if(hasFairness(analysis.credit?.policy))for(const id of analysis.coverage?.issueAffectedCardIds??[])excluded.add(id);
 const eligible=power>0&&['VALID','VALID_WITH_ISSUES'].includes(analysis.status)?[...new Set(submittedCards.filter(c=>{const m=temporaryCardMeta[c.instanceId];return ['MIRROR_SNOWFIELD','MIRROR_RESCUE'].includes(m?.source)&&m.battleId===enemy.id&&m.cardDefId===c.cardDefId&&m.crystalBearing===true&&covered.has(c.instanceId)&&!excluded.has(c.instanceId)&&!after.brokenCardIds?.includes(c.instanceId);}).map(c=>c.instanceId))]:[];
 const brokenCrystalCount=Math.min(after.crystalsRemaining,eligible.length);after.crystalsRemaining-=brokenCrystalCount;after.brokenCount+=brokenCrystalCount;after.brokenCardIds?.push(...eligible.slice(0,brokenCrystalCount));after.appliedAttackIds.push(attackId);
 const floor=after.crystalsRemaining>0?1:0,enemyHpAfter=Math.max(floor,enemy.hp-power),actualHpLoss=enemy.hp-enemyHpAfter;
 const preventedDamage=after.crystalsRemaining>0?Math.max(0,power-actualHpLoss):0;after.totalPreventedDamage+=preventedDamage;
 return {bossStateAfter:after,brokenCrystalCount,eligibleFrostCardIds:eligible,enemyHpAfter,actualHpLoss,preventedDamage,overkill:after.crystalsRemaining>0?0:Math.max(0,power-enemy.hp),replayed:false};
}
export function validateFrostCrystalLock(enemy){
 const b=enemy?.bossMechanic,integer=n=>Number.isSafeInteger(n)&&n>=0;
 if(!b||b.id!=='FROST_CRYSTAL_LOCK'||![4,5].includes(b.crystalsMax)||!integer(b.crystalsRemaining)||b.crystalsRemaining>b.crystalsMax||!integer(b.brokenCount)||b.brokenCount+b.crystalsRemaining!==b.crystalsMax||
   b.brokenCardIds!==undefined&&(!Array.isArray(b.brokenCardIds)||b.brokenCardIds.length!==b.brokenCount||new Set(b.brokenCardIds).size!==b.brokenCount||b.brokenCardIds.some(id=>typeof id!=='string'||!id))||!integer(b.totalPreventedDamage)||!Array.isArray(b.appliedAttackIds)||b.appliedAttackIds.some(id=>typeof id!=='string'||!id)||new Set(b.appliedAttackIds).size!==b.appliedAttackIds.length||b.crystalsRemaining>0&&enemy.hp<1)throw Error('Invalid frost crystal lock');
 return true;
}
