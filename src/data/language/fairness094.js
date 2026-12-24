import {GRADING_POLICY} from '../betaPolicy.js';

// Allowances are per construction. A character judgement (of) and a
// semantic subject (for) are different even when both refer to a person.
const allowances={
 TO:['healthy','safe','simple','useful','interesting','logical','sad','beautiful','brave','honest'],
 FOR_TO:['healthy','safe','simple','useful','interesting'],
 OF_TO:['honest','brave','careful'],
 THAT:['sad','interesting','logical','nice']
};

export function fairnessLanguage(base,index){
 const table={...base.extrapositionPredicates};
 for(const [kind,words] of Object.entries(allowances))for(const word of words){
  table[word]=[...new Set([...(table[word]??[]),kind])];
 }
 // An assessment of an idea/argument can be compared analytically.
 // No synthetic -er / -est forms, no change to equal.
 const lexemes=base.lexemes.map(l=>l.pos==='ADJECTIVE'&&l.lemma==='valid'
  ?{...l,comparisonPolicy:{...l.comparisonPolicy,gradable:true,allowMore:true,allowMost:true,assessment:true}}:l);
 return {...base,gradingPolicy:GRADING_POLICY,extrapositionPredicates:table,lexemes,lexemeById:index(lexemes)};
}
