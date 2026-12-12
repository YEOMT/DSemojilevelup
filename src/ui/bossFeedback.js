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
   const label={SVOO_VEIL:'보호 장막',CLAUSE_LINK_SHIELD:'연결의 보호막',EMBER_SCALE_SHIELD:'검댕 비늘'}[id];
   dedicated=!!before.active;
   if(before.active&&!after.active)progress=label+' 해제';
   break;
  }
  case 'FROST_CRYSTAL_LOCK':{
   dedicated=before.crystalsRemaining>0;
   const n=r.frostCrystalResult?.brokenCrystalCount,remaining=after.crystalsRemaining;
   if(n>0&&before.crystalsRemaining-remaining===n)
    progress=`빙결핵 ${n}개 파괴 · `+(remaining?`${remaining}/5 남음`:r.killed?'모두 파괴':'격파 가능');
   if(remaining)guard='빙결핵';
   break;
  }
  case 'DUAL_RELATIVE_SEAL':
   dedicated=!before.unlocked;
   if(!before.unlocked&&after.unlocked)progress='이중 연결 인장 해제';
   if(!after.unlocked)guard='이중 연결 인장';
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
   if(!blocked&&unlocked.length)progress=unlocked.map(key=>labels[key]).join('·')+' 실 해제';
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
 const protection=guard&&r.preventedDamage>0?`${guard} · HP 1 보호 · 막힌 피해 ${r.preventedDamage}`:'';
 const label=blocked?'예견 · 같은 주절 문형, 피해 0':progress||protection;
 return {label,progress,blocked,dedicated,protection};
}

export function bookClosed(receipt){
 return !!(receipt?.suppressed&&!receipt.killed&&receipt.actionType==='ATTACK'&&receipt.actualDamage>0);
}
