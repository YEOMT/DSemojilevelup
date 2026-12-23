import {el} from './dom.js';

export const POS_LABELS={NOUN:'명사',PRONOUN:'대명사',VERB:'동사',ADJECTIVE:'형용사',
 ADVERB:'부사',DETERMINER:'한정사',PREPOSITION:'전치사',FUNCTION:'연결어',MODAL:'조동사'};

// Use lexical identities, not surface spelling or the student's current form.
export function displayedPos(lex){
 return ['lex.will.verb','lex.can.verb'].includes(lex?.id)?'MODAL':lex?.pos;
}
export function displayedLexemes(lex,others=[]){
 const words=[lex,...others];
 if(words.length===2&&lex?.pos==='ADVERB'&&others[0]?.pos==='ADJECTIVE')words.reverse();
 return words;
}
export function cardParts(lex,others=[]){
 return [...new Set(displayedLexemes(lex,others).map(displayedPos).filter(Boolean))];
}
export function applyPartBand(node,parts){
 if(parts.length!==2)return;
 const band=el('span',{class:'card-pos-band','aria-hidden':'true'});
 for(const pos of parts)band.append(el('span',{class:'pos-'+pos}));
 node.classList.add('split-band');
 node.prepend(band);
}

// Read only confirmed verb phrases. No pre-submit interpretation.
export function verbNotes(record){
 const words=new Map(record.sentenceSnapshot?.orderedTokens.map(t=>[t.cardInstanceId,t]));
 const notes=[];
 for(const vp of record.verbPhrases??[]){
  const head=words.get(vp.lexicalVerbCardId);
  if(!head)continue;
  for(const [i,a] of (vp.auxiliaries??[]).entries()){
   const aux=words.get(a.cardInstanceId),next=words.get(vp.auxiliaries[i+1]?.cardInstanceId)??head;
   const base=next.surface;
   const use={WILL:'조동사 · 뒤에는 동사원형',MODAL:'조동사 · 뒤에는 동사원형',HAVE_TO:'의무를 나타내는 have to',PERFECT:'완료 조동사 · 뒤에는 과거분사',PROGRESSIVE:'진행 조동사 · 뒤에는 -ing',PASSIVE:'수동 조동사 · 뒤에는 과거분사',DO:'의문문 조동사 · 뒤에는 동사원형'}[a.role];
   if(aux&&use)notes.push(aux.surface+' · '+use+(vp.chainWellFormed&&a.role!=='HAVE_TO'?' '+base:''));
  }
  if(['card.have','card.be','card.do'].includes(head.cardDefId))
   notes.push(head.surface+' · '+(head.cardDefId==='card.be'?'연결동사':'본동사'));
 }
 return notes;
}
