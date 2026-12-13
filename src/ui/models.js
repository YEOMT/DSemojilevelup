import {wordCardScore,wordBaseScore,WORD_RARITY_POLICY} from '../data/wordPolishPolicy.js';
import {scoreBalanceForVersion} from '../data/balance.js';
import {operationSpec} from '../data/operationSpec.js';
import {cardDefinition,cardKind} from '../data/cardCatalog.js';
import { registryForVersion, formsForCard, lexemeForCard } from '../data/language/index.js';
import {runeText} from './displayText.js';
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
    const lifetime=instance.temporary?'BATTLE':'PERMANENT',polish=instance.polishLevel??0,spec=operationSpec(card.id,polish,lifetime,version);
    return {id:instance.instanceId,cardKind:'OPERATION',surface:instance.temporary?'빙정 탐색':card.nameKo,descriptionKo:card.descriptionKo,rarity:card.rarity,definition:card,polish,forms:[],temporary:instance.temporary,lifetime,version,operation:spec};
  }
  const lexeme = lexemeForCard(instance,registry);
  const forms = formsForCard(instance,{registry});
  const selectedId = selection?.formId || selection?.selectionId || selection;
  const form = registry.formById[selectedId] || forms.find(f => f.id === lexeme.defaultFormId) || forms[0];
  return { id: instance.instanceId, version, wordPolishPolicy, cardKind:'WORD', temporary:instance.temporary, frostCore:hasFrostCore(instance,context?.combat), lexemeId: lexeme.id, surface: form?.surface || lexeme.lemma, pos: lexeme.pos, baseScore: wordBaseScore(card,wordPolishPolicy), polish: instance.polishLevel || 0, rarity: card.rarity, glossKo: lexeme.glossKo, formId: form?.id, forms, lexeme, definition: card, secondaryLexemes:(card.secondaryLexemeIds??[]).map(id=>registry.lexemeById[id]) };
}
export function runeDescription(rune, level = 1, version='0.3.0') {
  if(!Number.isInteger(level)||level<1||level>3)return '지원하지 않는 레벨';
  const value=rune.levelValues[level-1];
  if(rune.id==='rune.longSentence')return `유효 카드 5~9장 ×${value.short.num/value.short.den} / 10~${['0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(version)?24:16}장 ×${value.long.num/value.long.den}`;
  return `${runeText(rune.id,rune.displayEffectSummaryKo)} ${typeof value==='object'?`×${value.num/value.den}`:`+${value}`}`;
}

/** Display wording is derived from the same versioned effect as execution. */
export function operationText(model){
  const spec=model.operation;
  const count=spec.requestedCount;
  const effects={SUPPLY:`${count}장 뽑기`,SEARCH:`단어 ${count}장 선택`,NOUN_SEARCH:`명사·대명사 최대 ${count}장`,VERB_SEARCH:`동사 최대 ${count}장`,ADJECTIVE_SEARCH:`형용사 최대 ${count}장`,CONNECTOR_SEARCH:`연결어 최대 ${count}장`,RECYCLE:`버린 카드 무작위 ${count}장`};
  const effect=effects[spec.type];
  if(!effect)throw new Error('Unknown operation display type: '+spec.type);
  return {effect,limit:model.temporary?'이번 전투 한정':spec.afterUseDestination==='DISCARD'?'사용 후 버린 카드 · 다시 뽑아 재사용':'전투당 1회',polish:spec.polishMax?`연마 최대 +${spec.polishMax}`:'연마 불가'};
}
export function operationPolishPreview(model){
  const before=operationText(model),next={...model,polish:model.polish+1,operation:operationSpec(model.definition.id,model.polish+1,model.lifetime,model.version)};
  const after=operationText(next);
  return before.effect===after.effect?`${before.effect} · ${before.limit} → ${after.limit}`:`${before.effect} → ${after.effect} · ${after.limit}`;
}

export function cardDisplayScore(model,level=model.polish??0){return wordCardScore(model,level,model.wordPolishPolicy,scoreBalanceForVersion(model.version).polishPerLevel);}
export function polishPreview(model){return model.cardKind==='OPERATION'?operationPolishPreview(model):`카드 점수 ${cardDisplayScore(model)} → ${cardDisplayScore(model,model.polish+1)}`;}
export function wordPolishSummary(policy){if(policy===WORD_RARITY_POLICY)return `기본 점수는 희귀도에 따라 다르며, 연마할수록 증가합니다. 단어 최대 +3.`;return `단어 카드 점수 ${[0,1,2,3].map(level=>wordCardScore(10,level,policy)).join(' → ')} · 최대 +3.`;}
