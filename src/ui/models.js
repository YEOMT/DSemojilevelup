import {wordCardScore,wordBaseScore,WORD_RARITY_POLICY} from '../data/wordPolishPolicy.js';
import {scoreBalanceForVersion} from '../data/balance.js';
import {operationSpec,operationCardsForVersion} from '../data/operationSpec.js';
import {cardDefinition,cardKind} from '../data/cardCatalog.js';
import { registryForVersion, submissionRegistry, formsForCard, lexemeForCard } from '../data/language/index.js';
// Same copy-level provenance as the crystal lock. No inference from the word.
export function hasFrostCore(instance,combat){
  const enemy=combat?.enemyState,meta=combat?.temporaryCardMeta?.[instance.instanceId];
  return enemy?.bossMechanic?.id==='FROST_CRYSTAL_LOCK'&&meta?.source==='MIRROR_SNOWFIELD'
    &&meta.battleId===enemy.id&&meta.cardDefId===instance.cardDefId&&meta.crystalBearing===true;
}
export function cardModel(instance, selection = null, context='0.3.0', wordPolishPolicy) {
  const version=typeof context==='object'?context.version:context;
  const registry=registryForVersion(context);
  const card = cardDefinition(instance,context);
  if(card.cardKind==='OBSTACLE')return {id:instance.instanceId,cardKind:'OBSTACLE',surface:card.nameKo,definition:card,temporary:instance.temporary,forms:[],polish:0,version};
  if(cardKind(instance,context)==='OPERATION'){
    const lifetime=instance.temporary?'BATTLE':'PERMANENT',polish=instance.polishLevel??0,spec=operationSpec(card.id,polish,lifetime,context);
    return {id:instance.instanceId,cardKind:'OPERATION',betaPolicy:context?.betaPolicy,surface:instance.temporary&&!context?.betaPolicy?'빙정 탐색':card.nameKo,descriptionKo:card.descriptionKo,rarity:card.rarity,definition:card,polish,forms:[],temporary:instance.temporary,lifetime,version,operation:spec};
  }
  const lexeme = lexemeForCard(instance,registry);
  // A resumed expedition keeps its inventory. Its pronoun menu needs
  // the case choices understood by the next submission.
  const forms = formsForCard(instance,{registry:lexeme.pos==='PRONOUN'?submissionRegistry(context):registry});
  const selectedId = selection?.formId || selection?.selectionId || selection;
  const form = registry.formById[selectedId] || forms.find(f => f.id === lexeme.defaultFormId) || forms[0];
  return { id: instance.instanceId, version, wordPolishPolicy, cardKind:'WORD', temporary:instance.temporary, deer:context?.combat?.enemyState?.bossMechanic?.id==='FROST_CRYSTAL_LOCK', frostCore:hasFrostCore(instance,context?.combat), lexemeId: lexeme.id, surface: form?.surface || lexeme.lemma, pos: lexeme.pos, baseScore: wordBaseScore(card,wordPolishPolicy), polish: instance.polishLevel || 0, rarity: card.rarity, glossKo: lexeme.glossKo, formId: form?.id, forms, lexeme, definition: card, secondaryLexemes:(card.secondaryLexemeIds??[]).map(id=>registry.lexemeById[id]) };
}
import {describeCountTiers} from '../data/runes.js';
const runeConditions={
 taaffeite:'전투의 최대 턴',malachite:'다음 턴부터 매 턴 뽑기',
 short:'단어 카드 4장 이하로 문장을 만들면',sv:'주절이 1형식이면',svc:'주절이 2형식이면',
 svo:'주절이 3형식이면',svoo:'주절이 4형식이면',svoc:'주절이 5형식이면',
 perfectSentence:'단어를 빠짐없이 문법에 맞게 쓰면',adverbs:'수식에 사용한 부사 카드 한 장마다',
 polished:'문장에 쓰인 연마 카드 한 장마다',openingHand:'전투 시작 시 첫 손패',handSize:'손패 한도',
 discards:'전투마다 버리기',longSentence:'문장에 쓰인 카드',past:'과거 시제를 사용하면',
 progressive:'진행형을 사용하면',presentPerfect:'현재완료를 사용하면',clauseLink:'접속사로 두 절을 연결하면',
 infinitive:'to부정사를 사용하면',gerund:'동명사를 사용하면',passive:'수동태를 사용하면',
 relative:'주격 또는 목적격 관계절로 명사를 꾸미면',unrealPresent:'가정법 과거로 조건과 결과를 나타내면'
};
export function runeCondition(rune){
 return rune.conditionKo??runeConditions[rune.id.slice(5)]??rune.displayEffectSummaryKo;
}
export function runeValue(rune,level,version){
 const value=rune.levelValues[level-1],times=r=>'×'+r.num/r.den;
 if(rune.countUnit)return describeCountTiers(rune,value);
 if(rune.id==='rune.taaffeite')return '+'+value+'턴'+(level>=2?' · 승리 시 +1골드':'');
 if(rune.id==='rune.malachite')return '+'+value+'장';
 if(rune.id==='rune.longSentence'){
  const max=['0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version?.version??version)?24:16;
  return '5~9장 '+times(value.short)+' · 10~'+max+'장 '+times(value.long);
 }
 const unit=rune.id==='rune.discards'?'회':['rune.openingHand','rune.handSize'].includes(rune.id)?'장':'점';
 return typeof value==='object'?times(value):'+'+value+unit;
}
export function runeDescription(rune,level=1,version='0.3.0'){
 if(!Number.isInteger(level)||level<1||level>3)return '지원하지 않는 레벨';
 return runeCondition(rune)+' '+runeValue(rune,level,version);
}
export function runeUpgrade(rune,from,to,version){
 return 'Lv.'+from+' → Lv.'+to+' · '+runeValue(rune,from,version)+' → '+runeValue(rune,to,version);
}


export function operationPolishSummary(state){
  const cards=operationCardsForVersion(state);
  const double=cards.filter(c=>c.polishMax===2).map(c=>c.nameKo);
  if(double.length)return double.join('·')+' 최대 +2 · 나머지 영구 운영 최대 +1';
  return cards.some(c=>c.polishMax)?'영구 운영 최대 +1':'';
}

/** Display wording is derived from the same versioned effect as execution. */
export function operationText(model){
  const spec=model.operation;
  const count=spec.requestedCount;
  const effects={
    PREPOSITION_SEARCH:`뽑을 카드에서 전치사로 쓸 수 있는 단어를 앞에서부터 최대 ${count}장 가져옵니다.`,
    EXCHANGE:'다른 손패 1장을 버리고 뽑을 카드에서 원하는 단어 1장을 가져옵니다.',
    RETRIEVE:`버린 카드에서 단어 최대 ${count}장을 직접 고릅니다.`,SUPPLY:`${count}장 뽑기`,SEARCH:`단어 ${count}장 선택`,NOUN_SEARCH:`명사·대명사 최대 ${count}장`,VERB_SEARCH:`동사 최대 ${count}장`,ADJECTIVE_SEARCH:`형용사 최대 ${count}장`,CONNECTOR_SEARCH:`연결어 최대 ${count}장`,RECYCLE:`버린 카드 무작위 ${count}장`};
  const effect=effects[spec.type];
  if(!effect)throw new Error('Unknown operation display type: '+spec.type);
  const opening=spec.opening?'매 전투 시작 손패에 포함 · ':'';
  return {effect,limit:opening+(model.temporary?'이번 전투 한정':spec.afterUseDestination==='DISCARD'?'사용 후 버린 카드 · 다시 뽑아 재사용':'전투당 1회'),polish:spec.polishMax?`연마 최대 +${spec.polishMax}`:'연마 불가'};
}
export function operationPolishPreview(model){
  const before=operationText(model),next={...model,polish:model.polish+1,operation:operationSpec(model.definition.id,model.polish+1,model.lifetime,model)};
  const after=operationText(next);
  return before.effect===after.effect?`${before.effect} · ${before.limit} → ${after.limit}`:`${before.effect} → ${after.effect} · ${after.limit}`;
}

export function cardDisplayScore(model,level=model.polish??0){return wordCardScore(model,level,model.wordPolishPolicy,scoreBalanceForVersion(model.version).polishPerLevel);}
export function polishPreview(model){return model.cardKind==='OPERATION'?operationPolishPreview(model):`카드 점수 ${cardDisplayScore(model)} → ${cardDisplayScore(model,model.polish+1)}`;}
export function wordPolishSummary(policy){if(policy===WORD_RARITY_POLICY)return `기본 점수는 희귀도에 따라 다르며, 연마할수록 증가합니다. 단어 최대 +3.`;return `단어 카드 점수 ${[0,1,2,3].map(level=>wordCardScore(10,level,policy)).join(' → ')} · 최대 +3.`;}
