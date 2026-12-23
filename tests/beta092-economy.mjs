// Deterministic reward-only audit. No campaign win-rate inference.
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {start} from './helpers/grammar0244.js';
import {registryForVersion,formsForCard} from '../src/data/language/index.js';
import {cardParts,displayedLexemes,POS_LABELS} from '../src/ui/partsOfSpeech.js';
import {getEncounter} from '../src/data/stages.js';
import {createRewardOffer,resolveReward,validRegionalOffer} from '../src/game/rewards.js';
import {createShop,closeShop,useShopService} from '../src/game/shop.js';
import {createRng,createStream} from '../src/game/rng.js';
import {PREVIOUS_GRADING} from '../src/data/betaPolicy.js';

const base=start().getState(),reg=registryForVersion(base);
const css=readFileSync('src/ui/styles.css','utf8')+readFileSync('src/ui/input.css','utf8');
const pos=[['card','parts','colors','forms','gloss']];
for(const d of reg.cards){
 const words=[d.lexemeId,...(d.secondaryLexemeIds??[])].map(id=>reg.lexemeById[id]);
 const parts=cardParts(words[0],words.slice(1));
 const colors=parts.map(p=>p==='MODAL'?'#C05291':css.match(new RegExp('--'+p.toLowerCase()+':\\s*(#[0-9a-fA-F]{6})'))?.[1]);
 assert.ok(colors.every(Boolean),d.id);
 pos.push([d.id,parts.map(p=>POS_LABELS[p]).join('|'),colors.join('|'),formsForCard(d.id,{registry:reg}).map(f=>f.surface).join('|'),displayedLexemes(words[0],words.slice(1)).map(l=>l.glossKo).join('|')]);
}
writeFileSync('docs/beta092/pos.csv',pos.map(row=>row.map(x=>JSON.stringify(x)).join(',')).join('\n')+'\n');
console.log('parts',pos.length-1);

const ends=[3,7,12,17,22,27,32,37,42,47];
const stage=i=>'stage.'+String(i).padStart(2,'0');
function at(s,i){
 s.progress={stageId:stage(i),roundIndex:i===1?2:i===2?3:4,battleNumber:ends[i-1]};
 s.combat={enemyState:getEncounter(s.progress.stageId,s.progress.roundIndex,s.version,s.playFeedbackPolicy)};
 s.status='REWARD';s.reward=null;
}
function equip(s){
 s.runes.orderedInstanceIds=['taaffeite','sv','svo'];
 for(const [i,id] of s.runes.orderedInstanceIds.entries())s.runes.instances[id]={instanceId:id,runeId:'rune.'+id,level:i===0?2:1};
}
const count=(obj,k)=>obj[k]=(obj[k]??0)+1;
const run=structuredClone(base),upgrades={},newRunes={},rarities={};
at(run,1);equip(run);
for(let i=0;i<10000;i++){
 run.reward=null;run.rng.reward=createStream('audit092.'+i,'reward');
 const before=structuredClone(run.rng.reward);
 const offer=createRewardOffer(run,{});
 assert.ok(validRegionalOffer(run,offer));
 const [a,b,c]=offer.choices;
 assert.equal(new Set([a.runeId,b.runeId,c.runeId]).size,3);
 for(const r of [a,b]){assert.equal(r.ownedLevel,0);count(newRunes,r.runeId);count(rarities,r.rarity)}
 assert.ok(c.ownedLevel>0&&c.offeredLevel===c.ownedLevel+1&&c.offeredLevel<=3);
 count(upgrades,c.runeId);
 assert.deepEqual(createRewardOffer({...run,reward:null,rng:{reward:before}},{}),offer);
}
console.log(upgrades,rarities);
function compare(previous){
 const N=100,stages=ends.map(battle=>({battle,levels:0,polish:0,remove:0,shopSpend:0})),maxAt={};
 for(let x=0;x<N;x++){
  const s=structuredClone(base);
  if(previous)s.gradingPolicy=s.contentManifest.gradingPolicy=PREVIOUS_GRADING;
  s.rng=createRng('economy092.'+x);
  s.runes.orderedInstanceIds=['starter'];s.runes.instances.starter={instanceId:'starter',runeId:'rune.sv',level:1};
  s.economy.gold=100;
  let max='none';
  for(let i=1;i<=10;i++){
   at(s,i);
   if(i>=3)s.runes.slotLimit=4;
   const row=stages[i-1];
   const o=createRewardOffer(s,{}),choices=o.choices;
   for(const c of choices){if(c.serviceKind==='POLISH')row.polish++;if(c.serviceKind==='REMOVE')row.remove++}
   const preferred=choices.find(c=>c.ownedLevel>0)??(s.runes.orderedInstanceIds.length<s.runes.slotLimit&&choices.find(c=>c.kind==='RUNE'))??null;
   const pick=preferred||choices.find(c=>c.serviceKind==='POLISH');
   const result=resolveReward(s,o.offerId,pick?.choiceId??'SKIP',{targetCardInstanceId:pick?.targetCardIds?.[0]});
   assert.ok(result.ok,result.message);
   for(const r of Object.values(s.runes.instances)){row.levels+=r.level;if(r.level===3&&max==='none')max=i}
   s.milestoneIds.push('STAGE'+i+'_CLEAR');
   if(![1,3,5,7,9,10].includes(i))continue;
   s.combat=null;s.status='STAGE_INTRO';
   s.progress={stageId:i===10?'stage.final':stage(i+1),roundIndex:0,battleNumber:ends[i-1]+1};
   const shop=createShop(s);s.status='SHOP';
   const target=s.activeCardIds.find(id=>s.cardInstances[id].polishLevel<2);
   if(target){
    const gold=s.economy.gold;
    assert.ok(useShopService(s,shop.shopId,'POLISH',{targetCardInstanceId:target}).ok);
    row.shopSpend+=gold-s.economy.gold;
   }
   closeShop(s,shop.shopId);
  }
  count(maxAt,max);
 }
 return {N,maxAt,stages:stages.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,k==='battle'?v:v/N])))};
}
const report={upgrades,newRunes,rarities,previous:compare(true),current:compare(false)};
writeFileSync('docs/beta092/rewards.json',JSON.stringify(report,null,2)+'\n');
console.log(report.previous.maxAt,report.current.maxAt)
