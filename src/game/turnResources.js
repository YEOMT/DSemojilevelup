import {ECONOMY,combatBalanceForVersion} from '../data/balance.js';
import {drawCards} from './deck.js';

export function victoryGold(version,kind,rules,remaining,settlementId){
 const baseGold=kind==='REGIONAL_BOSS'?ECONOMY.regionalBossKillGold:ECONOMY.normalKillGold;
 const extra=rules.taaffeiteExtraTurns??0;
 const paidRemaining=Math.max(0,remaining-extra);
 const turnBonusGold=version==='0.1.0'?0:paidRemaining*ECONOMY.turnBonusPerRemainingTurn;
 const runeGold=rules.taaffeiteVictoryGold??0;
 return {settlementId,baseGold,turnsRemaining:remaining,
  ...(extra?{paidRemaining,taaffeiteVictoryGold:runeGold}:{}),turnBonusGold,totalGold:baseGold+turnBonusGold+runeGold};
}

export function drawNextTurn(combat,version,stream,movements){
 const {turnDraw,handLimit}=combat.rulesSnapshot;
 const ids=drawCards(combat,turnDraw,handLimit,stream,movements);
 const bonus=ids.slice(combatBalanceForVersion(version).turnDraw);
 return {ids,bonus};
}
