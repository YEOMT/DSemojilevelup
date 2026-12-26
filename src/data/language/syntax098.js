// Extend the submission view only. Historical senses, inventories and form IDs
// remain shared by expeditions that started under earlier policies.
export function syntax098(base,index) {
  const notes={
    'lex.finish.verb':'finish는 목적어 없이도 쓰고 명사나 동명사(-ing)를 목적어로 받을 수도 있어요.',
    'lex.home.noun':'집을 뜻하는 명사예요. go·come·be 뒤나 take·bring·send의 목적어 뒤에서는 장소나 방향을 나타내는 부사로도 써요.'
  };
  const lexemes=base.lexemes.map(l=>notes[l.id]?{...l,usageNoteKo:notes[l.id]}:l);
  // The two readings of her are different NP constructions. Unlike you
  // and it, they need a visible distinction between object and determiner.
  const forms=base.forms.map(f=>['form.she.object','form.she.possessive'].includes(f.id)
    ?{...f,selectableCase:true}:f);
  const senses=base.senses.map(s=>{
    if(s.lexemeId==='lex.finish.verb')return {...s,usageNoteKo:notes[s.lexemeId],
      frameBindings:[...s.frameBindings,{frameId:'frame.sv',runtimeReady:true,requiredCapabilityIds:['cap.present.basic']}]};
    if(s.lexemeId==='lex.home.noun')return {...s,usageNoteKo:notes[s.lexemeId],
      contextualBareRoles:[...s.contextualBareRoles,{role:'PLACE_ADVERB',verbs:['take','bring','send'],requiresObject:true}]};
    return s;
  });
  return {...base,lexemes,lexemeById:index(lexemes),senses,senseById:index(senses),forms,formById:index(forms)};
}
