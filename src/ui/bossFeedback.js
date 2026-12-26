// Read only the committed resolution. A protected hit can advance an objective without losing HP.
export function bossFeedback(r){
 const before=r?.bossStateBefore,after=r?.bossStateAfter;
 const id=after?.id;
 if(!id||before?.id!==id)return null;
 let progress='',guard='',blocked=false,dedicated=false;
 switch(id){
  case 'SVOO_VEIL':
  case 'CLAUSE_LINK_SHIELD':
  case 'EMBER_SCALE_SHIELD':{
   const label={SVOO_VEIL:'보호 장막',CLAUSE_LINK_SHIELD:'연결 보호막',EMBER_SCALE_SHIELD:'검댕 비늘'}[id];
   dedicated=!!before.active;
   if(before.active&&!after.active)progress=r.bossEffects?.some(e=>e.labelKo==='연결어 사용 · 보호막 해제')?'연결어 사용 · 보호막 해제':label+' 해제';
   break;
  }
  case 'FROST_CRYSTAL_LOCK':{
   dedicated=before.crystalsRemaining>0;
   const n=r.frostCrystalResult?.brokenCrystalCount,remaining=after.crystalsRemaining;
   if(n>0&&before.crystalsRemaining-remaining===n)
    progress=r.killed?'격파 완료':remaining?`빙결핵 ${n}개 파괴 · ${remaining}개 남음`:'빙결핵을 모두 파괴했습니다.';
   if(remaining)guard='빙결핵';
   break;
  }
  case 'DUAL_RELATIVE_SEAL':
   dedicated=!before.unlocked;
   if(!before.unlocked&&after.unlocked)progress='이중 인장 해제';
   if(!after.unlocked)guard='이중 인장';
   break;
  case 'FATE_FORESIGHT':
  case 'FATE_CLAUSE_THREADS':
  case 'FATE_FORESIGHT_THREADS':{
   blocked=!!(r.foresightResult?.blocked||r.clauseThreadResult?.blocked);
   dedicated=blocked;
   const labels={PARTICIPIAL:'분사구문',ACTIVE:'행동',PASSIVE:'흔적',COUNTERFACTUAL:'가정법'};
   if(id==='FATE_CLAUSE_THREADS')labels.COUNTERFACTUAL='가능성';
   const keys=Object.keys(after.threads??{});
   const unlocked=keys.filter(key=>!before.threads?.[key]&&after.threads[key]);
   if(!blocked&&unlocked.length)progress=unlocked.length===2&&r.analysis?.conditionalAdjuncts?.length?r.clauseThreadResult.labelKo:unlocked.map(key=>labels[key]).join('·')+' 실 해제';
   if(keys.some(key=>!after.threads[key]))guard='남은 실';
   break;
  }
  case 'FINALE_SURFACE':
   dedicated=before.layersRemaining>0;
   if(before.layersRemaining-after.layersRemaining===1)
    progress=after.layersRemaining?'방어막 해제 · 1겹 남음':'방어막 모두 해제';
   if(after.layersRemaining)guard='방어막';
   break;
  default:return null;
 }
 const protection=guard&&r.preventedDamage>0?`${guard} · 막힌 피해 ${r.preventedDamage}`:'';
 const stopped=id==='FROST_CRYSTAL_LOCK'&&r.finalPower>0&&r.actualHpLoss===0;
 const label=stopped?`위력 ${r.finalPower} · ${progress||('막힌 피해 '+r.preventedDamage)}`:blocked?'같은 문형을 예견했습니다. 주절의 형식을 바꾸세요.':progress||protection;
 return {label,progress,blocked,dedicated,protection};
}

export function bookClosed(receipt){
 return !!(receipt?.suppressed&&!receipt.killed&&receipt.actionType==='ATTACK'&&receipt.actualDamage>0);
}
