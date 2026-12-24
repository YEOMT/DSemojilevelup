import {battleLearningGuide,skyExamples} from '../data/battleLearningGuide.js';
import {stageForRun} from '../data/stages.js';
import {bossTaskDescription,taskInstruction} from './bossGuideModel.js';
import {el,button,modal} from './dom.js';

export const regionBonusSummary=guide=>guide.bonus;

/** Preparation and combat share the curriculum. Never inspect a future task. */
export function targetGrammarModel(state,{preview=false}={}){
 const g=battleLearningGuide(state,{preview});
 if(g.rate)return {title:g.title,rate:g.rate,index:g.index,topics:g.topics,conditions:g.bonusHelp,bonus:g.bonus};
 const enemy=stageForRun(state).rounds[state.progress.roundIndex];
 const current=!preview&&state.status==='BATTLE'&&state.combat?.enemyState?.id===enemy.id?
  state.combat.enemyState.bossMechanic?.activeTask:null;
 const task=bossTaskDescription(current);
 const instruction=taskInstruction(current)??(enemy.battleNumber===49&&!preview?'봉인되지 않은 카드로 문장을 만드세요.':enemy.battleNumber===48&&!preview?'자유롭게 공격하세요.':g.instruction);
 return {title:task?.label??instruction,bonus:null,instruction,index:0,conditions:[],
  topics:task?[{label:task.label,pattern:task.pattern,example:task.text}]:[]};
}
export function teachingExample(t){
 if(!t?.example)return null;
 return el('div',{class:'target-example example-chunks',lang:'en','aria-label':t.example},
  t.parts?t.parts.map(({word,role})=>el('span',{class:'grammar-unit',dataset:{role}},
   el('b',{text:word}),el('small',{lang:'ko',text:role}))):t.example);
}
export function lessonView(model){
 const {rate,topics,index}=model,body=el('section',{class:'target-topic','aria-live':'polite'});
 const select=i=>{
  const t=topics[i];
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
  body.replaceChildren(el('p',{class:'lesson-directive',text:t?.instruction??model.instruction}));
  const example=teachingExample(t);
  if(example)body.append(example);
  if(t===skyExamples[0])body.append(...skyExamples.slice(1).map(teachingExample));
  if(t?.meaning)body.append(el('p',{class:'target-meaning',text:t.meaning}));
 };
 const buttons=topics.length>1?topics.map((t,i)=>button(t.label,()=>select(i),'quiet lesson-choice')):[];
 select(index);
 return el('div',{class:'student-lesson'},rate&&el('strong',{class:'target-multiplier',text:'점수 보너스('+rate+'배)'}),
  buttons.length>0&&el('div',{class:'lesson-options'},el('span',{text:'아래 중 한 가지'}),buttons),body);
}
export function openTargetGrammar(state,options){
 const view=lessonView(targetGrammarModel(state,options));
 if(state.progress.stageId==='stage.09'&&state.contentManifest?.vocabularyPolicy)
  view.append(el('p',{text:'무엇을 할지처럼 의문사와 to부정사로 나타낸 표현도 인정해요. I know what to do.'}));
 return modal('목표 문법',view,{size:'grammar'});
}
