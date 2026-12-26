import {bossRulesFor} from '../data/bossPolicy.js';
import {stageForRun} from '../data/stages.js';
import {submissionRegistry} from '../data/language/index.js';
import {scoreableAnalysis} from '../engine/comboEligibility.js';
import {resolveEncounter} from '../engine/stage.js';
import {validateTurnHandSeal} from './turnHandSeal.js';
import {hasOpenSvoo} from './harborOpening.js';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=()=>{throw Error('저장된 보스 규칙과 전투 상태가 다릅니다.');};

// Every attack from this battle fits in the twelve-entry history. Replay the
// region and boss step from its committed inputs. No draws or grants occur here.
function verifyActiveBoss(run){
  const c=run.combat,e=c.enemyState,stage=stageForRun(run);
  const initial=stage.rounds[run.progress.roundIndex];
  const handSeal=initial.bossMechanic.id==='TURN_HAND_SEAL';
  let hp=initial.hp,boss=initial.bossMechanic;
  const attacks=run.stats.history.filter(a=>a.battleId===e.id).reverse();
  if(attacks.length>c.rulesSnapshot.turnLimit-c.turnsRemaining)fail();
  for(const a of attacks){
    if(!a.accepted||a.runId!==run.runId||a.enemyHpBefore!==hp||
       !a.attackId.startsWith(run.runId+':battle.'+initial.battleNumber+':attack.'))fail();
    if(a.status==='INVALID_CORE'){
      if(a.finalPower!==0||a.actualHpLoss!==0||a.enemyHpAfter!==hp)fail();
      continue;
    }
    // Sphinx changes at the post-draw boundary. Its seal choices are verified
    // against the recorded hand and encounter RNG, independently of damage.
    if(handSeal)boss=a.bossStateBefore;
    if(!same(boss,a.bossStateBefore))fail();
    const eligible=scoreableAnalysis(a.analysis,a.comboEligibility);
    const replay=resolveEncounter(eligible,a.postPunctuationScore,{...e,hp,bossMechanic:boss},{
      stage,attackId:a.attackId,originalAnalysis:a.analysis,submittedCards:a.cardScoringSnapshot,
      temporaryCardMeta:c.temporaryCardMeta,policyVersion:run.version,comboEligibility:a.comboEligibility
    });
    for(const key of ['preBossScore','finalPower','actualHpLoss','enemyHpAfter','preventedDamage',
                       'overkill','bossStateAfter','phaseExcess','frostCrystalResult']){
      if(!same(a[key],replay[key]))fail();
    }
    hp=replay.enemyHpAfter;
    boss=replay.bossStateAfter;
  }
  if(hp!==e.hp||!handSeal&&!same(boss,e.bossMechanic))fail();
}

export function validateBossPolicy(run){
  const c=run.combat,expected=bossRulesFor(run.config,run.progress.battleNumber);
  if(!c)return true;
  if(!same(c.rulesSnapshot.bossRules,expected??undefined))fail();
  const e=c.enemyState,m=e.bossMechanic,trace=c.openingTrace,swap=trace?.harborSwap;
  if(swap!==undefined){
    if(!expected?.openingVerbSwapMax||!swap)fail();
    const {incomingId,outgoingId,handIndex,drawIndex}=swap;
    const removed=c.settled&&run.reward?.resolved&&run.reward.resolution?.kind==='REMOVE'?run.reward.resolution.cardInstanceId:null;
    if(incomingId===outgoingId||[incomingId,outgoingId].some(id=>id!==removed&&!run.activeCardIds.includes(id))||
       !Number.isInteger(handIndex)||handIndex<0||handIndex>=c.rulesSnapshot.initialHand||
       !Number.isInteger(drawIndex)||drawIndex<0||drawIndex>=run.activeCardIds.length+(removed?1:0)-c.rulesSnapshot.initialHand||
       trace.witnessSlots.some(s=>s.cardInstanceId===outgoingId)||trace.operations?.some(x=>x.id===outgoingId)||
       incomingId!==removed&&!hasOpenSvoo(run.cardInstances[incomingId],submissionRegistry(run)))fail();
  }
  if(expected?.hp&&e.maxHp!==expected.hp)fail();
  if(m?.release!==expected?.release||m?.relativeRoles!==expected?.relativeRoles||!!m?.roleEvidence!==(expected?.relativeRoles==='sameBattle'))fail();
  if(m?.id==='TIME_GOLEM'&&m.difficulty!==expected?.difficulty)fail();
  if(m?.id==='FROST_CRYSTAL_LOCK'&&(m.crystalsMax!==(expected?.crystals??5)||
     (m.brokenCardIds!==undefined)!==!!expected))fail();
  if(expected?.safeSealsMax===2)validateTurnHandSeal(run,{verifyChoices:true});
  if(expected?.mechanic&&m?.id!==expected.mechanic)fail();
  if(e.kind==='REGIONAL_BOSS'&&expected?.hp&&expected.battle>=7&&expected.battle<=37&&run.status==='BATTLE')verifyActiveBoss(run);
  return true;
}
