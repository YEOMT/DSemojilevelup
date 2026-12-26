export function relativeSealLabel(m){
 if(m.unlocked)return '이중 인장 해제';
 const roles=m.roleEvidence;
 if(roles)return '주격 '+(roles.SUBJECT?'✓':'○')+' / 목적격 '+(roles.OBJECT?'✓':'○');
 return m.relativeRoles==='sameSentence'?'한 문장에 주격 + 목적격':'이중 인장';
}
export function veilLabel(m){
 return m.active?'보호 장막 · 피해 ×'+(m.multiplier?.den===2?'½':'¼')+' · 4형식으로 해제':'보호 장막 해제';
}
export function crystalLabel(m){
 const max=m.crystalsMax??5,n=m.crystalsRemaining;
 return '◆'.repeat(n)+'◇'.repeat(max-n)+' · 빙결핵 '+n+' / '+max+' · '+(n?'격파 방지':'모두 파괴');
}
export function crystalOrder(m){
 return m.crystalsMax===4?[0,3,1,2]:[0,4,1,3,2];
}
