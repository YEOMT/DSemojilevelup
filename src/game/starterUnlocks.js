import {STARTER_DECKS, starterDeckById} from '../data/starterDecks.js';
import {receiptScore} from '../engine/wordEvidence.js';
import {validateHallCandidate} from '../../shared/hallLocalContract.js';
import {isRecordEligibleRun} from '../services/clearLeaderboard.js';

const order=STARTER_DECKS.map(deck=>deck.id);
const unique=ids=>order.filter(id=>id==='traveler'||ids.includes(id));
export const unlockedStarterDeckIds=p=>unique(Array.isArray(p?.unlockedStarterDeckIds)?p.unlockedStarterDeckIds:[]);
export const pendingStarterDeckIds=p=>unlockedStarterDeckIds(p).filter(id=>id!=='traveler'&&p.starterDeckUnlocks?.[id]?.acknowledged===false);

export function acknowledgeStarterDecks(profile,ids){
  const p=structuredClone(profile);
  for(const id of pendingStarterDeckIds(p))if(ids.includes(id))p.starterDeckUnlocks[id].acknowledged=true;
  return p;
}

// The durable row owns the earliest evidence. A stale tab may add a grant or
// acknowledge it, but cannot revoke it or put it back in the reveal queue.
export function mergeStarterDecks(current,incoming){
  if(current&&current.playerId!==incoming.playerId)throw Error('다른 여행자의 시작 덱입니다.');
  const ids=unique([...unlockedStarterDeckIds(current),...unlockedStarterDeckIds(incoming)]);
  const grants={};
  for(const id of ids){
    const old=current?.starterDeckUnlocks?.[id], next=incoming.starterDeckUnlocks?.[id];
    if(old||next)grants[id]={...(old??next),acknowledged:!!(old?.acknowledged||next?.acknowledged)};
  }
  const selected=incoming.selectedStarterDeckId??current?.selectedStarterDeckId;
  return {...incoming,unlockedStarterDeckIds:ids,starterDeckUnlocks:grants,
    selectedStarterDeckId:ids.includes(selected)?selected:'traveler'};
}

export function grantStarterDecks(p,awards){
  const ids=unlockedStarterDeckIds(p),grants={...p.starterDeckUnlocks};
  for(const {id,...proof} of awards){
    if(ids.includes(id)||!order.includes(id))continue;
    ids.push(id);
    grants[id]={...proof,acknowledged:false,reason:starterDeckById(id).unlock.label};
  }
  return {...p,unlockedStarterDeckIds:unique(ids),starterDeckUnlocks:grants};
}

export function permanentCount(run){
  const temporary=new Set(run.combat?.temporaryCardIds);
  return new Set(run.activeCardIds.filter(id=>{
    const c=run.cardInstances[id];
    return c&&!c.temporary&&!temporary.has(id)&&!run.combat?.temporaryCardMeta?.[id]&&
      !c.cardDefId.startsWith('card.obstacle.');
  })).size;
}

export const eligibleForDecks=run=>isRecordEligibleRun(run)&&!run.sandbox&&!run.practice&&!run.replay&&!run.test;
export function starterAwards(profile,run,events,retroactive=false){
  if(!eligibleForDecks(run))return [];
  const awards=[],owned=unlockedStarterDeckIds(profile);
  const add=(id,source)=>{if(!owned.includes(id)){awards.push({id,runId:run.runId,source,retroactive});owned.push(id);}};
  for(const event of events){
    if(event.type==='STAGE2_CLEAR'&&event.runId===run.runId)add('herald',event.type);
    const r=event.resolution;
    if(!r?.accepted||r.runId!==run.runId||r.visualBasis?.synthetic||!['VALID','VALID_WITH_ISSUES'].includes(r.status))continue;
    if(r.wordEvidence?.ids.length>=12)add('editor',r.attackId);
    if(Number.isSafeInteger(r.finalPower)&&r.finalPower>=2000)add('storyteller',r.attackId);
  }
  if(!owned.includes('collector')&&permanentCount(run)>=40)add('collector','ACTIVE_40');
  return awards;
}

// A receipt reaches here only after validateRunState has verified its original
// policy, snapshot and credit. Never feed old text through today's parser.
export function awardsFromSave(profile,run){
  if(!eligibleForDecks(run))return [];
  const events=[];
  if(Array.from({length:7},(_,i)=>run.runId+':'+(i+1)+':VICTORY').every(id=>run.settlementIds?.includes(id)))
    events.push({type:'STAGE2_CLEAR',runId:run.runId});
  const seen=new Set();
  for(const r of [...(run.stats?.history??[]),run.stats?.lastAttack]){
    if(!r?.accepted||seen.has(r.attackId)||!r.attackId?.startsWith(run.runId+':battle.')||
       !['VALID','VALID_WITH_ISSUES'].includes(r.status)||!r.analysis?.credit)continue;
    seen.add(r.attackId);
    const wordEvidence=r.wordEvidence??receiptScore(run,r,r.analysis).evidence;
    events.push({resolution:{...r,wordEvidence}});
  }
  const awards=starterAwards(profile,run,events,true);
  const best=run.finale?.bestAttackSnapshot;
  if(best?.runId===run.runId&&!best.qaFixture&&best.attackId?.startsWith(run.runId+':battle.')&&powerReached(best.finalPower))
    awards.push({id:'storyteller',source:best.attackId,retroactive:true});
  return awards;
}

const powerReached=n=>Number.isSafeInteger(n)&&n>=2000;
function provesSentence(p,r){
  if(!p.appliedAttackIds?.includes(r?.recordId)||!/:battle\.\d+:attack\.\d+$/.test(r.recordId)||
     !['VALID','VALID_WITH_ISSUES'].includes(r.status)||!r.mainFrameId)return false;
  const c=r.credit,s=c?.score,tokens=r.sentenceSnapshot?.orderedTokens;
  if(!Array.isArray(tokens)||tokens.length<12||tokens.length>24||!Array.isArray(c?.excludedCardIds)||
    !['FULL','MINOR','LOCAL'].includes(c.grade)||s?.grade!==c.grade||!s.preRuneScore||s.preRuneScore<1||
    s.policy!==c.policy||c.policy!==r.sentenceSnapshot.gradingPolicy||!Array.isArray(s.clauses))return false;
  const ids=new Set(tokens.map(t=>t.cardInstanceId));
  if(ids.size!==tokens.length||tokens.some((t,i)=>!t.cardInstanceId||t.position!==i||
    !t.cardDefId?.startsWith('card.')||/^card\.(operation|obstacle)\./.test(t.cardDefId)))return false;
  // Old learning summaries lack coverage. Count provable clauses only; an
  // unweighted connector can only be established by a full saved receipt.
  const words=new Set(s.clauses.filter(x=>['FULL','MINOR','LOCAL'].includes(x.grade)).flatMap(x=>x.cardIds));
  return words.size>=12&&[...words].every(id=>ids.has(id)&&!c.excludedCardIds.includes(id));
}

export function profileAwards(p,device){
  if(!p?.playerId||p.qaFixture||p.debug||p.sandbox||p.test||p.replay||p.practice)return [];
  const list=[];
  const grant=(id,source)=>list.push({id,source,retroactive:true});
  if(p.stage2CompletedRunIds?.some?.(id=>typeof id==='string'&&id.length)||
     Number.isInteger(p.highestCompletedStage)&&p.highestCompletedStage>=2&&p.highestCompletedStage<=11)
    grant('herald','STAGE2_CLEAR');
  for(const own of [p,...Object.values(p.rulesetRecords??{})]){
    if(!own||own.playerId&&own.playerId!==p.playerId||own.qaFixture||own.debug)continue;
    if(powerReached(own.bestAttack))grant('storyteller','PERSONAL_BEST');
    const records=Object.values(own.grammarRecords??{}).flatMap(row=>[row?.bestLearning,row?.firstLearning,row?.firstComplete,row?.bestComplete]);
    for(const item of [...(Array.isArray(own.recentSubmissions)?own.recentSubmissions:[]),...records]){
      try{if(item&&provesSentence(p,item)){grant('editor',item.recordId);break;}}catch{/* Incomplete older record. */}
    }
  }
  for(const {record} of device?.clears??[]){
    if(record.playerId!==p.playerId||record.bestAttackSnapshot.qaFixture)continue;
    grant('herald',record.clearId);
    if(powerReached(record.bestAttackSnapshot.finalPower))grant('storyteller',record.clearId);
  }
  for(const row of device?.rows??[]){
    try{
      const r=row.candidate;
      if(row.playerId!==p.playerId||row.kind!=='DEVICE_RUN'||row.key!=='hall:run:'+JSON.stringify([p.playerId,r.runId])||
        device.state?.excludedRunIds?.includes(r.runId)||!validateHallCandidate(r)||!r.bestAttackId?.startsWith(r.runId+':battle.'))continue;
      if(powerReached(r.bestDamage))grant('storyteller',r.bestAttackId);
    }catch{/* Skip just the damaged row. */}
  }
  return list;
}
