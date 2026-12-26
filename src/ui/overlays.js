import {BALANCE_099,BETA_POLICY,hasGrammar098} from '../data/betaPolicy.js';
import {impactHaptics} from '../services/haptics.js';
import {effectLabel} from './displayText.js';
import {dativeExamples} from '../data/battleLearningGuide.js';
import {runeCatalogBody} from './runes.js';
import {VERSIONS} from '../contracts.js';
import {PLAY_FEEDBACK_POLICY} from '../data/playFeedbackPolicy.js';
import {rulesetForRun} from '../services/clearLeaderboard.js';
import {recordTabs,trackRecordBack} from './recordTabs.js';
import './records.css';
import {creditPanel} from './creditFeedback.js';
import {formatSentence} from '../punctuation.js';
import {cardPager} from './viewport.js';
import {fullscreenButton,linkSettings} from './immersive.js';
import {APP_VERSION,versionLabel} from '../appVersion.js';
import {CORRIDOR_GRAMMAR_DISPLAY,CLAUSE_GRAMMAR_DISPLAY} from '../data/grammarDisplay.js';
import {NOMINAL_GUIDE,NOMINAL_CATALOG} from '../data/grammarGuideData.js';
import {SNOW_GRAMMAR_DISPLAY as GRAMMAR_DISPLAY,EMBER_GRAMMAR_DISPLAY,WATERWAYS_GRAMMAR_DISPLAY} from '../data/grammarDisplay.js';
import {visibleForms,formLabel,dictionaryForms} from './formView.js';
import {isIngForm} from '../data/language/desertLanguage.js';
import {CLAUSE_ROLES,LINK_ROLES,CLAUSE_GUIDE,RELATIVE_ROLE_LABELS,QUESTION_ROLE_LABELS} from '../data/grammarGuideData.js';
import {learningRecord,reviewProfileLearning,studentStatus,displayLearningRecord} from '../engine/learningRecords.js';
import {GRAMMAR_GUIDE,ROLE_GUIDE,DATIVE_GUIDE,LOCATION_GUIDE,TIME_ROLE_LABELS,formMeaning,verbUsage,ING_FORM_GUIDE,nonfiniteUsageNotes,nonfiniteLabel} from '../data/grammarGuideData.js';
import { el, button, modal, toast } from './dom.js';
import { wordCard, POS_LABELS } from './cards.js';
import { cardModel, operationText, operationPolishSummary } from './models.js';
import {displayedLexemes,displayedPos,verbNotes} from './partsOfSpeech.js';
import { registry, registryForVersion, submissionRegistry, grammarTags } from '../data/language/index.js';
import { canSaveRun, profileRecordsForVersion } from '../services/localStore.js';
import {runBadge} from './starterDeckArt.js';

const locked = state => ['RESOLVING', 'PRESENTING', 'OPERATION_PRESENTING', 'TURN_START'].includes(state?.combat?.phase);
const number = value => Number.isFinite(value) ? value.toLocaleString('ko-KR') : '0';
import {saveSummary} from './saveSummary.js';
const sentenceText = resolution => formatSentence(resolution?.sentenceSnapshot);
const small = text => el('p', { class: 'muted', text });

function zoneOf(state, id) {
  const combat = state.combat;
  if (!combat) return '원정 덱';
  if (combat.handIds.includes(id)) return '손패';
  if (combat.sentenceSlots.some(slot => slot.cardInstanceId === id)) return '문장 조합대';
  if (combat.drawIds.includes(id)) return '뽑을 카드';
  if (combat.discardIds.includes(id)) return '버린 카드';
  if(combat.exhaustedIds?.includes(id))return '사용 완료';
  return '원정 덱';
}

/** Read-only pile inspection. Draw is sorted by visible words and never exposes RNG or draw indices. */
export function openDeck(state, kind = 'all', viewer = null) {
  if (!state) return openDictionary(state);
  const normalized = String(kind).toLowerCase();
  const isExhausted=normalized==='exhausted';
  const isDraw = ['draw', 'drawids'].includes(normalized), isDiscard = ['discard', 'discardids'].includes(normalized);
  const ids = [...(isDraw ? state.combat?.drawIds ?? [] : isDiscard ? state.combat?.discardIds ?? [] : isExhausted ? state.combat?.exhaustedIds??[] : state.activeCardIds)];
  const models = ids.filter(id => state.cardInstances[id]).map(id => {
    const selection = state.combat?.sentenceSlots.find(slot => slot.cardInstanceId === id)?.selection;
    return cardModel(state.cardInstances[id], selection,state,state.wordPolishPolicy);
  });
  if (!isDiscard) models.sort((a, b) => (a.lexeme?.lemma??a.surface).localeCompare(b.lexeme?.lemma??b.surface, 'en') || b.polish - a.polish);
  const countByLexeme = new Map();
  for (const id of state.activeCardIds) {
    const def = registry.cardById[state.cardInstances[id]?.cardDefId];
    if (def) countByLexeme.set(def.lexemeId, (countByLexeme.get(def.lexemeId) ?? 0) + 1);
  }
  const title = isDraw ? `뽑을 카드 ${models.length}장 · 순서는 공개하지 않음` : isDiscard ? `버린 카드 ${models.length}장` : isExhausted ? `사용 완료 ${models.length}장 · 다음 전투에 복귀` : `나의 덱 ${models.length}장`;
  const grid = el('div', { class: 'deck-grid' }, models.map((model, index) => el('div', { class: 'deck-entry' },
    wordCard(model, { readonly: true,displayMode:normalized==='all'?'deck':'pile' }),
    el('small', { text: `${isDiscard && index === 0 ? '최근 버린 카드 · ' : ''}${zoneOf(state, model.id)} · ${model.cardKind==='OPERATION'?'운영 · '+operationText(model).limit:(model.temporary?'이번 전투 전용 · 영구 보유 ':'같은 단어 보유 ')+(countByLexeme.get(model.lexemeId)??0)+'장'}` }),
  )));
  return modal(title, [small(isDraw ? '단어 이름순으로 정렬한 목록입니다. 다음에 뽑을 카드는 알 수 없습니다.' : isDiscard ? '가장 최근에 버린 카드부터 표시합니다. 이 화면에서는 카드를 이동하지 않습니다.' : '현재 원정에 남아 있는 실제 카드와 영역입니다. 이 화면에서는 카드를 이동하지 않습니다.'),
    normalized==='all'&&runBadge(state,viewer),models.length ? grid : small('현재 이 영역에 카드가 없습니다.')], { wide: true });
}

/** Only words encountered during this run are visible, including words removed later. */
export function openDictionary(state) {
  const registry=submissionRegistry(state);
  const words=[...new Set(state?.vocabulary?.encounteredLexemeIds??[])].map(id=>registry.lexemeById[id]).filter(Boolean).sort((a,b)=>a.lemma.localeCompare(b.lemma,'en'));
  const search=el('input',{type:'search',placeholder:'영단어 또는 뜻 찾기','aria-label':'원정 사전 검색'});
  const count=el('span',{class:'dictionary-count',role:'status'}),grid=el('div',{class:'dictionary-grid'});
  const definition=word=>registry.cards.find(c=>c.lexemeId===word.id);
  const secondary=word=>(definition(word)?.secondaryLexemeIds??[]).map(id=>registry.lexemeById[id]).filter(Boolean);
  const render=()=>{
    const term=search.value.trim().toLocaleLowerCase();
    const filtered=words.filter(word=>[word,...secondary(word)].some(w=>`${w.lemma} ${w.glossKo}`.toLocaleLowerCase().includes(term)));
    count.textContent=term?`검색 결과 ${filtered.length}개`:`${words.length}개`;
    grid.replaceChildren(...filtered.map(word=>{
      const def=definition(word),others=secondary(word),senses=word.senseIds.map(id=>registry.senseById[id]).filter(Boolean);
      const [primary,...secondaryMeanings]=displayedLexemes(word,others);
      const forms=[...word.formIds,...(registry.languagePolicyVersion?others.flatMap(w=>w.formIds):[])].map(id=>registry.formById[id]).filter(f=>f?.runtimeReady);
      const tips={want:'want + to V / 목적어 + to V',need:'need + to V / 목적어 + to V; need + -ing는 ~될 필요가 있다는 뜻도 있습니다.',enjoy:'enjoy 뒤에는 동명사(-ing)를 씁니다.',finish:hasGrammar098(registry.gradingPolicy)?null:'finish 뒤에는 명사나 동명사(-ing)를 씁니다.',give:'give + 간접목적어 + 직접목적어 / 직접목적어 + to + 대상',show:'show + 간접목적어 + 직접목적어 / 직접목적어 + to + 대상',send:'send + 간접목적어 + 직접목적어 / 직접목적어 + to + 대상',make:'make + 간접목적어 + 직접목적어 / 직접목적어 + for + 대상',to:'명사구 앞 전치사 / 동사 원형 앞 부정사 표지',that:'지시 한정사·대명사 / 관계절·내용 목적어절 연결'};
      const notes=[...(others.length?(def.dualUsage?[def.dualUsage.description,...def.dualUsage.examples,...others.map(w=>w.usageNoteKo)]:['동사: 돕다 / 명사: 도움(셀 수 없는 명사)','I help you. / I need more help.','명사 도움은 기본형 help로 씁니다. 활용형은 기존 동사 용법을 따릅니다.']):[]),tips[word.lemma]??(word.pos==='VERB'&&!['will','can'].includes(word.lemma)&&!registry.languagePolicyVersion?null:word.usageNoteKo)].filter(Boolean);
      if(registry.gradingPolicy&&tips[word.lemma]&&word.usageNoteKo)notes.push(word.usageNoteKo);
      if(word.pos==='NOUN')notes.push(({COUNT:'가산명사: 단수에는 한정사를 쓰고, 복수형도 사용할 수 있습니다.',MASS:'불가산명사: 이 게임의 뜻에서는 a/an과 복수형을 사용하지 않습니다.',BOTH:'가산·불가산 용법: 종류·개별 사례는 a/an 또는 복수형, 일반 개념·물질은 무관사 단수형을 사용할 수 있습니다.'})[senses[0]?.countability]);
      return el('article',{class:'dictionary-entry dictionary-word',dataset:{dictionaryMode:'dictionary'}},
        el('div',{class:`dictionary-word-heading pos-${displayedPos(primary)}`},el('strong',{class:'word-heading',text:word.lemma}),el('strong',{class:'dictionary-gloss',text:primary.glossKo||'뜻 확인 중'}),el('small',{class:'dictionary-pos',text:POS_LABELS[displayedPos(primary)]??'단어'})),
        ...secondaryMeanings.map(w=>el('div',{class:`dictionary-secondary pos-${w.pos}`},el('small',{class:'dictionary-pos',text:POS_LABELS[w.pos]??'단어'}),el('span',{text:w.glossKo}))),
        el('div',{class:'dictionary-forms'},...dictionaryForms(word,forms).map(f=>el('span',{class:'dictionary-form'},f.label&&el('small',{text:f.label}),el('span',{text:f.surfaces})))),
        notes.filter(Boolean).length>0&&el('details',{class:'dictionary-usage'},el('summary',{text:'용법'}),...[...new Set(notes.filter(Boolean))].map(text=>el('p',{text}))));
    }));
    if(!filtered.length)grid.append(small(words.length?'검색 결과가 없습니다.':'원정을 시작하면 만난 단어가 여기에 남습니다.'));
  };
  search.addEventListener('compositionend',render);
  search.addEventListener('input',event=>{if(!event.isComposing)render();});render();
  return modal('사전',[el('div',{class:'dictionary-toolbar'},search,count),grid],{size:'dictionary'});
}

function learningBlock(record,feedback){
 record=displayLearningRecord(record);
 if(!record)return small('이전 문장 기록이 없습니다.');
 return el('section',{class:'learning-evidence'},el('strong',{text:studentStatus(record)}),
  record.credit&&creditPanel(record),
  ...(record.lexicalUses??[]).map(r=>el('p',{class:'lexical-use',text:(record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===r.cardInstanceId)?.surface??'')+' · '+POS_LABELS[r.selectedPos]})),
  el('div',{class:'grammar-badges'},...(record.scoreableTags??[]).filter(tag=>GRAMMAR_GUIDE[tag]).map(tag=>el('span',{class:'badge',text:GRAMMAR_GUIDE[tag].label}))),
  ...(record.clauses?.length?record.clauses.map(c=>el('section',{class:'clause-learning'+(c.parentClauseId?' nested-clause':''),style:'--clause-depth:'+Math.min(c.level,3)},el('strong',{text:(c.id===record.primaryScoringClauseId&&record.clauses.some(x=>x.role==='COORDINATE'&&!x.parentClauseId)?'첫 번째 절 · 계산 기준':CLAUSE_ROLES[c.role]??'절')}),el('p',{class:'player-sentence',text:c.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' ')}),...(record.roles??[]).filter(r=>r.clauseId===c.id&&ROLE_GUIDE[r.role]).map(r=>el('p',{text:r.text+' · '+ROLE_GUIDE[r.role].label})))):(record.roles??[]).filter(r=>ROLE_GUIDE[r.role]).map(r=>el('p',{text:r.text+' · '+ROLE_GUIDE[r.role].label,title:ROLE_GUIDE[r.role].description}))),
  ...(record.links??[]).map(l=>el('p',{class:'record-metadata',text:(l.connectorCardIds.length?l.connectorCardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' / '):'that 생략')+' · '+(LINK_ROLES[l.role]??'구 연결')})),
  ...verbNotes(record).map(text=>el('p',{class:'record-metadata',text})),
  ...(record.verbPhrases??[]).map(v=>el('p',{class:'record-metadata',text:v.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' ')+' · '+(!v.chainWellFormed?'형태 연결 확인':v.mood==='IMPERATIVE'?'명령문 · 암시 주어 you (실제 카드 없음) · 시제 과제 아님':v.finiteCardId?[TIME_ROLE_LABELS[v.tenseFamily],v.mood==='COUNTERFACTUAL'?'가정 상황':null,...v.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface).filter(x=>['would','could','can'].includes(x)).map(x=>x==='would'?'would · 가정·가능성':x+' · 능력·가능성'),...v.aspects.map(a=>TIME_ROLE_LABELS[a])].filter(Boolean).join(' · '):'비정형 동사구 · 독립된 시간 열쇠 없음')})),
  ...(record.nonfinitePhrases??[]).filter(p=>nonfiniteLabel(p)).map(p=>el('p',{class:'nonfinite-evidence',text:p.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' ')+' · '+nonfiniteLabel(p)})),
  ...(record.participialAdjuncts??[]).map(p=>el('p',{class:'participial-adjunct-evidence',text:(p.voice==='PASSIVE'?'과거분사 분사구문':'현재분사 분사구문')+' · 주절 주어와 연결'+(p.validity!=='VALID'?' · 경계/구조 확인':'')})),
  ...(record.nominalStructures??[]).map(n=>el('p',{class:'nominal-evidence',text:n.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' ')+' · '+NOMINAL_GUIDE[n.kind]+(n.validity!=='VALID'?' · 구문 형태 확인':'')})),
  ...(record.relativeClauses??[]).map(r=>el('p',{class:'relative-evidence',text:(record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===r.antecedentHeadCardId)?.surface??'')+' → '+r.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' ')+' · '+(RELATIVE_ROLE_LABELS[r.relativeRole]??'관계절')+(r.markerOmitted?' · 목적격 관계사 생략':'')+(r.ownIssueIds.length?' · 관계절 형태 확인':'')})),
  ...[...(record.questionClauses??[]),...(record.embeddedQuestions??[])].map(q=>el('p',{class:'question-evidence',text:q.cardIds.map(id=>record.sentenceSnapshot.orderedTokens.find(t=>t.cardInstanceId===id)?.surface??'').join(' ')+' · '+(q.kind.startsWith('EMBEDDED')?'간접의문절':'의문문')+' · '+(QUESTION_ROLE_LABELS[q.whRole]??'질문 구조')})),
  // Use the committed explanation. Never infer missing parts from old receipts.
  ...(record.credit?[]:record.status==='INVALID_CORE'
    ? [el('p',{class:'learning-feedback',text:'피드백 · '+(feedback||'문장을 완성하지 못하면 데미지를 줄 수 없습니다. 주어와 동사의 위치를 다시 확인해 보세요.')})]
    : (record.issues??[]).filter(i=>i.messageKo).map(i=>el('p',{class:'learning-feedback',text:'피드백 · '+i.messageKo}))));
}
function submittedExplanation(resolution){
 if(resolution.analysis?.status!=='VALID')return null;
 const text=resolution.sentenceSnapshot?.orderedTokens?.map(t=>t.surface.toLowerCase()).join(' ');
 if(resolution.analysis.mainFrameId==='frame.svo'&&text==='i give a book to you')
  return el('p',{class:'body-copy',text:'이 문장은 3형식입니다. 4형식으로 바꾸려면 give 뒤에 you를 먼저 놓으세요. I give you a book.'});
 const known=dativeExamples.find(t=>t.example.slice(0,-1).toLowerCase()===text);
 return resolution.analysis.mainFrameId==='frame.svoo'&&known?small(known.meaning):null;
}
const familyLabels={perfect:'완료',passive:'수동태',infinitive:'to부정사',gerund:'동명사',relative:'관계절',nominal:'명사절',
 participleAdjunct:'분사구문',unreal:'가정법',comparison:'비교',causativePerception:'사역·지각·도움'};
function runeSources(event,resolution){
 if(!event.runeInstanceId||!event.runeCount)return null;
 const cards=new Set(event.highlightCardIds);
 const words=resolution.sentenceSnapshot.orderedTokens.filter(t=>cards.has(t.cardInstanceId)).map(t=>t.surface);
 const groups=(event.runeFamilies??[]).map(key=>familyLabels[key]).filter(Boolean);
 const count=event.sourceId==='rune.clauseLink'?event.runeCount+'절':'';
 return small([count,groups.join(' · '),words.join(' ')].filter(Boolean).join(' — '));
}
function attackRecord(resolution) {
  const table = el('table', { class: 'timeline-table' },
    el('thead', {}, el('tr', {}, ['순서', '효과', '이전', '이후'].map(text => el('th', { text })))),
    el('tbody', {}, (resolution.scoreTimeline ?? []).map((event, index) => el('tr', {},
      el('td', { text: index + 1 }), el('td', {},effectLabel(event.labelKo) ?? '점수 효과',runeSources(event,resolution)),
      el('td', { text: number(event.before) }), el('td', { text: number(event.after) }),
    ))),
  );
  return el('details', { class: 'dictionary-entry' },
    el('summary', {},el('span',{class:'player-sentence',text:sentenceText(resolution)}),el('small',{class:'record-metadata',text:`최종 위력 ${number(resolution.finalPower)} · 실제 피해 ${number(resolution.actualHpLoss)}`})),
    small(`실제 피해 ${number(resolution.actualHpLoss)} · ${resolution.phaseId?'부위 초과 '+number(resolution.phaseExcess)+' (이월 없음)':'오버킬 '+number(resolution.overkill)} · 적 HP ${number(resolution.enemyHpBefore)} → ${number(resolution.enemyHpAfter)}`),
    resolution.resistanceResult?.applied&&small(`저항 전 ${number(resolution.preResistancePower)} → 저항 후 ${number(resolution.postResistancePower)} · ${resolution.resistanceResult.breakthrough?resolution.resistanceResult.labelKo:'저항 '+resolution.resistanceResult.percent+'%'}`),
    resolution.foresightResult&&small(effectLabel(resolution.foresightResult.labelKo)),
    resolution.clauseThreadResult&&small(effectLabel(resolution.clauseThreadResult.labelKo)),
    submittedExplanation(resolution),learningBlock(learningRecord(resolution),resolution.feedbackKo),table,
  );
}

function catalogEntry({dataset,name,pattern,description,entries,eligible}){
  const count=entries.reduce((sum,r)=>sum+r.count,0);
  const examples=entries.flatMap(entry=>['first','best'].map(kind=>({
    kind,value:displayLearningRecord(entry[kind+'Complete']??entry[kind+'Learning'])
  }))).filter(({value})=>value?.complete&&eligible(value));
  return el('details',{class:'dictionary-entry grammar-entry',dataset:{...dataset,used:count>0}},
    el('summary',{},el('span',{class:'grammar-heading'},el('span',{text:name}),el('span',{class:'grammar-pattern',text:'('+pattern+')'})),
      el('span',{class:'grammar-count',text:count?'✓ 누적 사용 '+number(count)+'회':'미사용 · 0회'})),
    el('p',{class:'grammar-description',text:description}),
    count>0&&small('당시 최고 위력 '+number(Math.max(...entries.map(r=>r.bestPower)))),
    examples.map(({kind,value})=>el('section',{},el('small',{class:'record-metadata',text:kind==='first'?'처음 완성':'최고 완성 문장'}),
      el('p',{class:'player-sentence',text:formatSentence(value.sentenceSnapshot)}),
      el('details',{class:'learning-details'},el('summary',{text:'문법·위력 상세'}),small('위력 '+number(value.finalPower)+' · 실제 피해 '+number(value.actualHpLoss)),learningBlock(value)))));
}

function grammarCatalog(profile,state){
  const available=state.version==='0.14.0'?CLAUSE_GRAMMAR_DISPLAY:
    ['0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1'].includes(state.version)||profile.highestCompletedStage>=10?CORRIDOR_GRAMMAR_DISPLAY:
    state.milestoneIds?.includes('STAGE7_CLEAR')||profile.highestCompletedStage>=7?WATERWAYS_GRAMMAR_DISPLAY:
    state.milestoneIds?.includes('STAGE6_CLEAR')||profile.highestCompletedStage>=6?EMBER_GRAMMAR_DISPLAY:GRAMMAR_DISPLAY;
  const catalog=el('div',{class:'dictionary-grid'},[...available].sort((a,b)=>a.order-b.order).map(guide=>{
    const tags=[guide.tag,...(guide.relatedTags??[])];
    return catalogEntry({dataset:{grammarTag:guide.tag},name:guide.titleKo,pattern:guide.pattern,description:guide.shortDescriptionKo,
      entries:tags.map(tag=>profile.grammarRecords?.[tag]).filter(Boolean),eligible:value=>value.scoreableTags?.some(tag=>tags.includes(tag))});
  }));
  if(['0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(state.version)||profile.nominalRecords){
    for(const guide of NOMINAL_CATALOG)catalog.append(catalogEntry({dataset:{nominalKind:guide.kind},
      name:NOMINAL_GUIDE[guide.kind],pattern:guide.pattern,description:guide.description,entries:[profile.nominalRecords?.[guide.kind]].filter(Boolean),
      eligible:value=>value.nominalStructures?.some(n=>n.kind===guide.kind&&n.validity==='VALID')}));
  }
  const previous=(profile.educationalReview?.entries??[]).filter(e=>e.sentence);
  if(previous.length)catalog.append(el('details',{},el('summary',{text:'이전 기록 · 당시 집계 보존'}),
    previous.map(e=>el('section',{},el('p',{class:'player-sentence',text:e.sentence}),
      el('small',{class:'record-metadata',text:e.verified?'교육용 구조 재확인 · '+e.verified.tags.map(t=>GRAMMAR_GUIDE[t]?.label).filter(Boolean).join(' · '):'이전 기록(문형 예문으로 사용하지 않음)'})))));
  return catalog;
}

function submittedAttack(record){
  if(record.analysis)return attackRecord(record);
  return el('details',{class:'dictionary-entry'},el('summary',{},el('span',{class:'player-sentence',text:sentenceText(record)}),
    el('small',{class:'record-metadata',text:'위력 '+number(record.finalPower)+' · 실제 피해 '+number(record.actualHpLoss)})),learningBlock(record));
}

const currentRules={version:VERSIONS.game,betaPolicy:BETA_POLICY,balancePolicy:BALANCE_099,playFeedbackPolicy:PLAY_FEEDBACK_POLICY};
function recordData(player,state){
  const selected=profileRecordsForVersion(player??{},state.version,state.playFeedbackPolicy);
  // educationalReview on the root profile describes pre-0.14 examples only.
  const profile=reviewProfileLearning(state.version==='0.14.0'?{...selected,educationalReview:undefined}:selected);
  const run=state.stats;
  const attacks=run?(run.history?.length?run.history:run.lastAttack?[run.lastAttack]:[]):profile.recentSubmissions??[];
  return {profile,state,attacks:attacks.slice(0,12),empty:run?'이번 원정에서 아직 공격하지 않았습니다.':'아직 기록이 없습니다.'};
}

// The selected ruleset owns its learning records. Historical learningRecord
// snapshots can have a language ID independent of the parent score policy.
function bestEvidence(profile){
  if(!profile.bestAttack)return '';
  const snapshot=profile.bestAttackSnapshot;
  return snapshot?.finalPower===profile.bestAttack?snapshot.sentenceText??'':'';
}

function personalSummary(data,{getOwnBest,onDevice,showAll}){
  const {profile,state,attacks,empty}=data;
  const metric=(label,value)=>el('div',{},el('strong',{text:value}),el('span',{text:label}));
  const progress=profile.highestCompletedStage?metric('최고 완료 지역',number(profile.highestCompletedStage)+'지역'):metric('최고 클리어 전투 수','—');
  const evidence=bestEvidence(profile);
  const sentence=el('p',{class:'record-best',text:evidence||(profile.bestAttack?'최고 문장 원문이 남아 있지 않습니다.':'아직 최고 공격 기록이 없습니다.')});
  const summary=el('section',{class:'record-summary'},
    state.stats&&runBadge(state,profile),
    el('div',{class:'record-grid'},metric('최고 공격 위력',number(profile.bestAttack)),progress,metric('누적 실제 피해',number(profile.totalActualDamage))),
    sentence,
    el('div',{class:'record-section'},el('h3',{text:state.stats?'이번 원정 · 최근 공격':'최근 공격'}),button('전체 보기',showAll,'quiet')),
    attacks.length?attacks.slice(0,2).map(r=>el('div',{class:'record-preview'},el('span',{text:sentenceText(r)}),el('small',{text:'위력 '+number(r.finalPower)+' · 실제 피해 '+number(r.actualHpLoss)}))):small(empty),
    el('div',{class:'record-section'},small(`프로필 전체 · 초원 완료 원정 ${number(profile.qualifiedRunIds?.length)}회 · 완주 ${number(profile.storyClearCount)}회`),
      onDevice&&button('내 기기 기록',onDevice,'secondary')),
    small('튜토리얼과 연습 화면은 기록하지 않습니다.'));
  const rulesetId=rulesetForRun(state);
  if(profile.playerId&&getOwnBest)void getOwnBest({playerId:profile.playerId,rulesetId}).then(own=>{
    if(!summary.isConnected||!own)return;
    progress.replaceWith(metric('최고 클리어 전투 수',number(own.clearedBattles)+'전'));
    if(!evidence&&own.rulesetId===rulesetId&&own.bestAttackId&&own.bestSentence&&own.bestDamage===profile.bestAttack)sentence.textContent=own.bestSentence;
  }).catch(()=>{if(summary.isConnected)summary.append(small('기기 최고 원정 기록을 읽지 못했습니다.'));});
  return summary;
}

/** Recorded attacks are displayed directly. Opening this panel never reapplies their effects. */
export function openRecords(player,run,{initialTab='summary',getOwnBest,onDevice,trackBack=false}={}){
  const body=el('section',{class:'records'});
  const view=modal('내 기록',body,{wide:true});
  view.dialog.classList.add('records-dialog');
  if(trackBack)view.dialog.addEventListener('close',trackRecordBack(view.close),{once:true});
  const title=view.dialog.querySelector('h2');
  const labels={summary:'요약',recent:'최근 공격',grammar:'문장 도감',runes:'룬 도감'};
  function display(state){
    const data=recordData(player,state);
    const tabs=recordTabs('records','기록 보기',Object.entries(labels),(key,panel)=>{
      title.textContent=key==='summary'?(player?.displayName||'여행자')+'의 기록':labels[key];
      if(panel.childElementCount)return;
      if(key==='summary'){
        panel.append(personalSummary(data,{getOwnBest,showAll:()=>tabs.select('recent'),
          onDevice:onDevice&&(()=>onDevice(view,rulesetForRun(state)))}));
      }
      if(key==='recent')panel.append(el('h3',{text:(state.stats?'이번 원정 · ':'')+'최근 제출 '+data.attacks.length+'회'}),
        data.attacks.length?el('div',{class:'save-slots'},data.attacks.map(submittedAttack)):small(data.empty));
      if(key==='grammar')panel.append(grammarCatalog(data.profile,state));
      if(key==='runes'){
        if(!state.runes)panel.append(small('보유 룬과 레벨은 원정 중에 확인할 수 있습니다.'));
        panel.append(runeCatalogBody(state,player?.unlocks));
      }
    });
    body.replaceChildren(tabs.list,...tabs.panels.values());
    tabs.select(initialTab);
  }
  display(run??currentRules);
  return view;
}
export function openRecentAttack(state,profile,options){
  return openRecords(profile,state,{...options,initialTab:'recent'});
}

/** Emits a new settings value; caller owns profile persistence and AudioManager configuration. */
export function openSettings(settings = {}, onChange, onGuide) {
  // Profiles created before per-track volume used 100 for a missing BGM field.
  let value={speed:1,sfxVolume:60,bgmVolume:'sfxVolume' in settings?100:80,muted:false,effectsOff:false,...settings};
  const update=patch=>{value={...value,...patch};try{Promise.resolve(onChange?.({...value})).catch(error=>toast(`설정을 저장하지 못했습니다: ${error.message}`));}catch(error){toast(`설정을 바꾸지 못했습니다: ${error.message}`);}};
  const volumeRow=(key,label,aria)=>{
    const output=el('output',{text:`${value[key]}%`});
    const input=el('input',{type:'range',min:0,max:100,step:1,value:value[key],'aria-label':aria,oninput:e=>{const n=Number(e.target.value);output.textContent=`${n}%`;update({[key]:n});}});
    return el('label',{class:'settings-row'},el('span',{text:label}),input,output);
  };
  const toggle=(key,label,checked=!!value[key],change=next=>update({[key]:next}))=>{
    const text=el('span',{class:'toggle-value',text:checked?'켜짐':'꺼짐','aria-hidden':'true'});
    const input=el('input',{type:'checkbox',checked,'aria-label':label,onchange:e=>{text.textContent=e.target.checked?'켜짐':'꺼짐';change(e.target.checked);}});
    return el('label',{class:'settings-row settings-toggle'},el('span',{text:label}),input,text);
  };
  const speed=el('select',{'aria-label':'연출 속도',onchange:e=>update({speed:Number(e.target.value)})},[1,1.5,2].map(n=>el('option',{value:String(n),text:`${n}×`,selected:value.speed===n})));
  const links=linkSettings();links.querySelector('summary').textContent='홈 화면·접속 안내';
  let view;
  const groups=el('div',{class:'settings-groups'},
    el('section',{class:'settings-group'},el('h3',{text:'소리'}),volumeRow('bgmVolume','배경음악','배경음악 음량'),volumeRow('sfxVolume','효과음','효과음 음량'),toggle('muted','음소거')),
    el('section',{class:'settings-group'},el('h3',{text:'화면·연출'}),el('div',{class:'settings-row'},el('span',{text:'화면'}),fullscreenButton()),el('label',{class:'settings-row'},el('span',{text:'연출 속도'}),speed),
      toggle('effectsOff','효과 감소',!!value.effectsOff,next=>{if(next)impactHaptics.cancel();update({effectsOff:next});}),
      impactHaptics.supported()&&toggle(null,'타격 진동',impactHaptics.enabled(),impactHaptics.setEnabled),
      small('공격·피격 표시는 유지됩니다.'),globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&small('기기의 동작 줄이기를 적용 중입니다.')));
  view=modal('설정',[groups,el('div',{class:'settings-footer'},onGuide&&button('튜토리얼 다시 보기',()=>{view.close();onGuide();},'secondary'),links,
    el('div',{class:'game-info',text:`게임 정보 · Syntax Atlas ${versionLabel(APP_VERSION)}`}))],{size:'settings'});return view;
}

/** Three manual slots, transaction completion before success, and validated load through caller. */
export function openSaves({ store, profile, state, onLoad, onSaved, dirty=false, profiles=[profile] }) {
  const list = el('div',{class:'save-slots'});
  const message = el('p',{class:'muted',role:'status','aria-live':'polite'});
  const present = locked(state), canSave = canSaveRun(state) && !present;
  const travelers=profiles.filter(Boolean);
  let recent=null;
  let owner=profile??travelers[0], busy=false, slots=[], loaded=false, request=0, confirming=false;
  const choose=travelers.length>1 && el('select',{'aria-label':'저장한 여행자',onchange:e=>{
    owner=travelers.find(p=>p.playerId===e.target.value);void refresh();
  }},travelers.map(p=>el('option',{value:p.playerId,selected:p===owner,text:p.displayName})));
  const reload=button('저장 목록 새로고침',refresh,'quiet');
  const view=modal('저장 · 불러오기',[
    small('이 브라우저에 저장합니다. 저장한 시점부터 이어 할 수 있습니다.'),choose,message,list,reload]);
  const current=()=>view.dialog.open && view.dialog.isConnected;
  const reason=present?'연출이 끝난 뒤 저장하거나 불러올 수 있습니다.':
    state&&!canSave?'지금은 저장할 수 없습니다. 전투 편집이나 보상 선택 등 안전한 시점에 저장하세요.':'';
  function render(){
    confirming=false;
    if(choose)choose.disabled=busy;
    reload.disabled=busy;
    list.replaceChildren(...[1,2,3].map(slot=>{
      const saved=slots.find(row=>row.slot===slot&&!row.empty);
      const date=saved&&Number.isFinite(saved.savedAt)?new Date(saved.savedAt).toLocaleString('ko-KR'):'시각 미상';
      const run=saved?.run;
      const info=el('div',{},el('strong',{text:'슬롯 '+slot+(saved?'':loaded?' · 비어 있음':' · 확인 중')}),
        saved && el('p',{text:saveSummary(run)}),
        run&&runBadge(run,profile??null),
        run&&submissionRegistry(run)!==registryForVersion(run)&&small('이전 전투 기록은 그대로 유지되며, 다음 공격부터 최신 문법 판정이 적용됩니다.'),
        saved && el('small',{text:date+' · 덱 '+(run?.activeCardIds?.length??'—')+'장 · '+(run?.economy?.gold??'—')+'골드'}));
      const save=state && button('저장하기',()=>{
        const write=()=>perform(async()=>{
          const record=await store.saveRun(owner.playerId,slot,state,saved??null);
          if(!current())return;
          slots=slots.filter(row=>row.slot!==slot).concat(record);
          message.textContent='슬롯 '+slot+'에 저장했습니다.';
          toast('슬롯 '+slot+' 저장 완료');
          onSaved?.(state,view);
        });
        if(saved)ask('슬롯 '+slot+'의 기록을 덮어쓸까요?',info,'덮어쓰기',write,true);
        else void write();
      },'secondary',{disabled:busy||!loaded||!canSave,'aria-label':'슬롯 '+slot+' 저장'});
      const load=button('불러오기',()=>{
        const read=()=>perform(async()=>{
          const run=await store.loadRun(owner.playerId,slot);
          if(!current())return;
          const result=await onLoad(run,owner,current);
          if(result?.ok===false)throw Error(result.message);
          view.close();toast('슬롯 '+slot+'을 불러왔습니다.');
        });
        if(dirty)ask('저장하지 않은 진행은 사라집니다.',info,'불러오기',read,false);
        else void read();
      },'secondary',{disabled:busy||!loaded||!saved||present,'aria-label':'슬롯 '+slot+' 불러오기'});
      return el('article',{class:'save-slot'},info,el('div',{class:'save-slot-actions'},save,load));
    }));
    if(recent?.run){
      const run=recent.run;
      const suffix=['SHOP','STAGE_CLEAR'].includes(run.status)?' · '+run.progress.battleNumber+'전':'';
      const info=el('div',{},el('strong',{text:'최근 진행'}),
        el('p',{text:saveSummary(run)+suffix}),
        runBadge(run,profile??null),
        submissionRegistry(run)!==registryForVersion(run)&&small('이전 전투 기록은 그대로 유지되며, 다음 공격부터 최신 문법 판정이 적용됩니다.'),small(new Date(recent.savedAt).toLocaleString('ko-KR')));
      const resume=button('이어하기',()=>perform(async()=>{
        await onLoad(run,owner,current,recent);
        view.close();
      }),'primary',{disabled:busy});
      const abandon=button('포기',()=>ask('최근 진행을 포기할까요? 수동 슬롯은 유지됩니다.',info,'포기하기',
        ()=>perform(async()=>{
          await store.writeProgress(owner.playerId,recent,run,{closed:true});
          recent=null;
          message.textContent='최근 진행을 포기했습니다.';
        }),true),'quiet',{disabled:busy});
      list.prepend(el('article',{class:'recent-progress'},info,el('div',{class:'save-slot-actions'},resume,abandon)));
    }
  }
  function ask(text,info,label,action,overwrite){
    if(busy||confirming)return;
    confirming=true;
    reload.disabled=true;
    if(choose)choose.disabled=true;
    const cancel=button('취소',()=>{message.textContent='취소했습니다.';render();},'secondary');
    list.replaceChildren(el('strong',{text}),info,el('div',{class:'flow-actions'},cancel,
      button(label,action,overwrite?'destructive':'primary')));
    cancel.focus();
  }
  view.dialog.addEventListener('cancel',e=>{
    if(busy&&loaded){e.preventDefault();return;}
    if(confirming){e.preventDefault();render();}
  });
  async function perform(action){
    if(busy||present||!current())return;
    busy=true;message.textContent='처리 중입니다…';render();
    const close=view.dialog.querySelector('.dialog-header button');
    close.disabled=true;
    try{await action();}
    catch(error){if(current())message.textContent='완료하지 못했습니다. '+error.message+' 목록을 새로고침한 뒤 다시 시도하세요.';}
    finally{busy=false;close.disabled=false;if(current())render();}
  }
  async function refresh(){
    const ticket=++request;
    loaded=false;busy=true;slots=[];recent=null;message.textContent='저장 목록을 확인하고 있습니다.';render();
    try{
      if(!store?.available||!owner?.playerId)throw Error('저장소 또는 여행자 정보를 확인할 수 없어요.');
      const result=await store.listSlots(owner.playerId);
      let latest=null,notice=reason;
      if((!state||['DEFEAT','CONTENT_COMPLETE'].includes(state.status))&&store.recentProgress){
        try{latest=await store.recentProgress(owner.playerId);}
        catch(error){notice='최근 진행 조회 실패 · '+error.message+' 수동 슬롯을 확인하세요.';}
      }
      if(ticket!==request||!current())return;
      recent=latest;slots=result;loaded=true;message.textContent=notice;
    }catch(error){if(current())message.textContent='저장 목록을 읽지 못했습니다. '+error.message;}
    finally{if(ticket===request&&current()){busy=false;render();}}
  }
  void refresh();return view;
}

function operationSection(state){
 const polishSummary=operationPolishSummary(state);
 const models=(state?.activeCardIds??[]).map(id=>cardModel(state.cardInstances[id],null,state,state.wordPolishPolicy)).filter(m=>m.cardKind==='OPERATION');
 if(!models.length)return null;return el('section',{class:'operation-deck-section'},el('h3',{text:'운영 카드 · 단어 사전과 별도'}),small(polishSummary?'손패의 사용 버튼으로 사용합니다. 턴·버리기 횟수를 소모하지 않습니다. '+polishSummary+'.':'손패의 사용 버튼으로 사용합니다. 턴·버리기 횟수를 소모하지 않으며 다음 전투에 돌아옵니다. 운영 카드는 연마할 수 없습니다.'),el('div',{class:'deck-grid'},models.map(m=>el('div',{},wordCard(m,{readonly:true}),small(zoneOf(state,m.id))))));
}
