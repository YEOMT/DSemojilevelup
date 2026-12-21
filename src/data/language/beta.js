// Extend the registered grammar and grades once. The historical registry remains immutable.
import {WORD_RARITY_BASES} from '../wordPolishPolicy.js';
import {BETA_POLICY} from '../betaPolicy.js';

const grades = { 'card.make':'RARE', 'card.to':'RARE', 'card.like':'UNCOMMON',
  'card.know':'UNCOMMON', 'card.twice':'UNCOMMON' };
export function betaLanguage(base, index) {
  const lexemeId = 'lex.like.preposition', formId = 'form.like.preposition';
  const senseId = lexemeId + '.sense.basic', glossKo = '~처럼, ~와 같은';
  const form = {...base.formById['form.with.base'], id:formId, formId, lexemeId, surface:'like', labelKo:'전치사'};
  const auto = {...base.formById['form.like.present'], id:'form.like.auto', formId:'form.like.auto',labelKo:'자동'};
  const forms = [auto, ...base.forms.map(f => f.id === 'form.like.present' ? {...f,labelKo:'동사 원형/현재'} : f), form];
  const lexemes = [...base.lexemes.map(l => l.id === 'lex.like.verb'
    ? {...l, defaultFormId:auto.id, formIds:[auto.id,...l.formIds]} : l),
    {...base.lexemeById['lex.with.preposition'], id:lexemeId, lemma:'like', glossKo,
      secondaryOnly:true, morphologyId:'morph.like.preposition', senseIds:[senseId], defaultFormId:formId,
      formIds:[formId], usageNoteKo:'회화에서 feel/look like 뒤에 절이 오면 ~인 것 같다는 뜻입니다.'}];
  const senses = [...base.senses, {...base.senseById['lex.with.preposition.sense.basic'], id:senseId, lexemeId, glossKo}];
  const cards = base.cards.map(c => grades[c.id] ? {...c, rarity:grades[c.id], baseScore:WORD_RARITY_BASES[grades[c.id]],
    ...(c.id==='card.like'?{secondaryLexemeIds:[lexemeId],dualUsage:{label:'동·전',description:'좋아하다 / ~처럼, ~와 같은',examples:['I like music.','He is like me.']}}:{})} : c);
  const morphologies = [...base.morphologies.map(m=>m.lexemeId==='lex.like.verb'?{...m,formIds:[auto.id,...m.formIds]}:m),
    {id:'morph.like.preposition',lexemeId,formIds:[formId]}];
  return {...base,morphologies,morphologyById:index(morphologies), betaPolicy:BETA_POLICY, cards, cardDefinitions:cards, cardById:index(cards),
    forms, formById:index(forms), lexemes, lexemeById:index(lexemes), senses, senseById:index(senses),
    strandedAdjuncts:{with:['play','work','live','go','come','run','walk','read','write','make','study','eat','sleep','watch','travel','dance','talk','draw','do','learn','practice','help','visit','clean','open','sing','buy','build','solve','cook','meet','stay','smile']}};
}
