import {battleLearningGuide,preparationGuide} from '../data/battleLearningGuide.js';
import {stageForRun} from '../data/stages.js';
import {bossTaskDescription} from './bossGuideModel.js';
import {el,modal} from './dom.js';
export const regionBonusSummary=guide=>{
 if(guide.bonus==='최종전 · 지역 배율 ×1')return '없음';
 const text=guide.bonus.replace(/^지역 (?:점수 )?보너스 · /,'');
 const match=text.match(/^(.*?) (×[\d.]+)$/);
 if(!match)return text;
 const target=guide.title==='운명의 직조자'&&match[1].includes('분사구문')?'분사구문·가정법':guide.title;
 const grammaticalTargets=['현재분사 분사구문','과거분사 분사구문','가정법 과거','가정법 과거완료','분사구문·가정법'];
 return grammaticalTargets.includes(target)?`${target} ${match[2]}`:text;
};
/** Read only the versioned curriculum and, if present, the committed current task. */
export function targetGrammarModel(state,{preview=false}={}){
 const g=battleLearningGuide(state),stage=stageForRun(state),enemy=stage.rounds[state.progress.roundIndex];
 const topic=p=>({label:p.targetLabel,pattern:p.patternKo,meaning:p.meaningKo,example:p.example});
 if(stage.id==='stage.final'){
  const current=!preview&&state.status==='BATTLE'&&state.combat?.enemyState?.id===enemy.id?state.combat.enemyState.bossMechanic?.activeTask:null;
  const task=bossTaskDescription(current);
  const topics=(task?[task]:['SV','SVC','SVO','SVOO','SVOC'].map(target=>bossTaskDescription({type:'FRAME',target}))).map(t=>({label:t.label,pattern:t.pattern,example:t.text}));
  return {title:task?.label??'문장 구성',bonus:null,topics,conditions:[],notes:[]};
 }
 // Regional boss titles/patterns describe obstacles. Show the same region's
 // existing grammar topics instead; mechanics belong only in the boss guide.
 const topics=enemy.kind==='REGIONAL_BOSS'?
  stage.rounds.flatMap((e,roundIndex)=>e.kind==='NORMAL'?[topic(preparationGuide({...state,progress:{...state.progress,roundIndex}}))]:[]):[topic(preparationGuide(state))];
 const unique=topics.filter((t,i)=>topics.findIndex(x=>x.label===t.label&&x.pattern===t.pattern)===i);
 const notes=(g.detail?.split('\n')??[]).filter(text=>!/(?:보스|예견|실을)/.test(text));
 return {title:unique.length===1?unique[0].label:g.bonus.replace(/^지역 (?:점수 )?보너스 · /,'').replace(/ ×[\d.]+$/,''),bonus:regionBonusSummary(g),topics:unique,conditions:[...g.bonusHelp],notes};
}
/** No parser, controller commands, edited-sentence feedback or future task generation. */
export function openTargetGrammar(state,options){
 const m=targetGrammarModel(state,options);
 return modal('목표 문법',[
  el('div',{class:'target-heading'},el('h3',{text:m.title}),m.bonus&&el('span',{class:'target-multiplier',text:'지역 보너스 · '+m.bonus})),
  ...m.topics.map(t=>el('section',{class:'target-topic'},m.topics.length>1&&el('h4',{text:t.label}),
    t.pattern&&el('div',{class:'target-pattern'},...t.pattern.split(' + ').map((text,i)=>el('span',{text:(i?'+ ':'')+text}))),
    t.meaning&&el('p',{class:'target-meaning',text:t.meaning}),t.example&&el('blockquote',{class:'target-example',text:t.example}))),
  m.conditions.length>0&&el('section',{class:'target-conditions'},el('h4',{text:'보너스 조건'}),el('p',{text:m.conditions[1]??m.conditions[0]}),
    el('details',{},el('summary',{text:'자세한 조건'}),...m.conditions.filter((_,i)=>i!==1).map(text=>el('p',{text})),...m.notes.map(text=>el('p',{text}))))
 ],{size:'grammar'});
}
