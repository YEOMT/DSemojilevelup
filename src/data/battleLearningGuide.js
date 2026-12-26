import {SKY_GOAL,SKY_DETAIL} from './stage4.js';
import {stageForRun} from './stages.js';
import {registryForVersion} from './language/index.js';
import {progressionEligibility} from '../engine/comboEligibility.js';

// Reviewed classroom material. A chunk and its role always wrap together.
// Never infer roles or bonus eligibility from the editable sentence.
const SV='주어|동사', SVC=SV+'|주격 보어', SVO=SV+'|목적어';
const SVOO=SV+'|간접목적어|직접목적어', SVOC=SVO+'|목적격 보어';
const LINK='첫째 절|접속사|둘째 절', SUB=SVO+'|주격 관계절', OBJ=SVO+'|목적격 관계절';
const ADJUNCT='분사구문|주절', IF='조건절|주절';
function lesson(label,instruction,chunks,roles,meaning=null){
 const names=roles.split('|');
 const parts=chunks.split('|').map((word,i)=>({word,role:names[i]}));
 return {label,instruction,parts,pattern:names.join(' + '),example:parts.map(p=>p.word).join(' '),meaning};
}
const topics={
 1:lesson('1형식','주어와 동사로 1형식 문장을 만드세요.','I|run.',SV),
 2:lesson('2형식','주격 보어로 주어의 상태를 설명하세요.','She|is|kind.',SVC),
 3:lesson('3형식','동사 뒤에 목적어를 넣어 3형식 문장을 만드세요.','I|read|books.',SVO),
 4:lesson('4형식','주절을 4형식으로 만드세요.','I|give|you|a book.',SVOO,'you는 주는 대상이고, a book은 주는 것입니다.'),
 5:lesson('4형식','주절을 4형식으로 만드세요.','I|show|you|a picture.',SVOO,'you는 그림을 보여 주는 대상이고, a picture는 보여 주는 것입니다.'),
 6:lesson('4형식','주절을 4형식으로 만드세요.','I|send|you|a book.',SVOO,'you는 책을 보내는 대상이고, a book은 보내는 것입니다.'),
 8:lesson('과거형','동사를 과거형으로 바꾸세요.','I|ran.',SV),
 9:lesson('진행형','진행형으로 지금 하고 있는 일을 나타내세요.','I|am running.',SV),
 10:lesson('완료형','have나 has 뒤에 과거분사를 넣어 현재완료 문장을 만드세요.','I|have finished|my work.',SVO),
 11:lesson('will 미래','will 뒤에 동사원형을 넣어 미래의 일을 나타내세요.','I|will run.',SV),
 13:lesson('and','and로 두 절을 연결하세요.','I run|and|you work.',LINK),
 14:lesson('but','but을 사용해서 대조되는 두 절을 연결하세요.','I am tired|but|I run.',LINK),
 15:lesson('because','because로 이유를 나타내는 절을 연결하세요.','Because I am happy,|I smile.','이유를 나타내는 절|주절'),
 16:lesson('that','that으로 시작하는 절을 동사의 목적어로 사용하세요.','I|think|that you work.','주어|동사|목적어인 절'),
 17:lesson('절 연결',SKY_GOAL,'I run|because I am happy.','주절|이유를 나타내는 절',SKY_DETAIL),
 18:lesson('to부정사 목적어','to부정사를 동사의 목적어로 사용하세요.','I|want|to run.',SVO),
 19:lesson('to부정사 수식','to부정사로 앞의 명사를 꾸미세요.','I|have|a book|to read.','주어|동사|목적어|명사 수식','a book to read는 ‘읽을 책’입니다.'),
 20:lesson('동명사','동명사를 동사의 목적어로 사용하세요.','I|like|running.',SVO,'running은 ‘달리는 것’입니다.'),
 21:lesson('5형식','목적격 보어로 목적어의 상태를 설명하세요.','I|make|you|happy.',SVOC),
 23:lesson('비교급','비교급과 than을 사용해서 두 대상을 비교하세요.','I|am|bigger|than you.','주어|동사|비교급|비교 대상'),
 24:lesson('최상급','최상급을 사용해서 여럿 중 하나가 가장 크다는 뜻의 문장을 만드세요.','I|have|the biggest book.',SVO),
 25:lesson('as ~ as','as ~ as를 사용해서 두 대상의 정도가 같음을 나타내세요.','I|am|as big as you.',SVC),
 26:lesson('enough','enough를 사용해서 ‘~할 만큼 충분하다’라는 뜻을 나타내세요.','I|am|old enough to read.',SVC,'old enough to read는 ‘책을 읽을 수 있을 만큼 나이가 들었다’라는 뜻입니다.'),
 27:lesson('as ~ as','as ~ as를 사용해서 두 대상의 정도가 같음을 나타내세요.','I|am|as good as you.',SVC),
 28:lesson('분사 수식·목적격 보어','분사로 명사를 꾸미세요.','I|see|a running dog.',SVO,'running은 ‘달리고 있는’이라는 뜻으로 dog를 꾸밉니다.'),
 29:lesson('수동태','be동사와 과거분사로 수동태 문장을 만드세요.','The book|was written|by her.','주어|수동태|행위자'),
 30:lesson('사역·도움','make 뒤에 목적어와 동사원형을 차례로 놓으세요.','I|make|him|run.',SVOC,'나는 그를 달리게 합니다. him은 달리는 사람이고 run은 그 사람이 하는 행동입니다.'),
 31:lesson('지각','지각동사 see를 사용하고 목적격 보어 자리에 현재분사를 놓으세요.','I|see|him|running.',SVOC,'나는 그가 달리고 있는 모습을 봅니다.'),
 33:lesson('주격 관계대명사','주격 관계대명사를 사용해서 앞의 명사를 꾸미세요.','I|see|a dog|that runs.',SUB),
 34:lesson('목적격 관계대명사','목적격 관계대명사를 사용해서 앞의 명사를 꾸미세요.','I|see|the book|that you read.',OBJ,'the book that you read에서 that은 생략할 수 있습니다.'),
 35:lesson('관계부사','관계부사 where를 사용해서 장소를 설명하세요.','I|know|the school|where you work.','주어|동사|목적어|관계부사절','where you work는 the school을 꾸미는 절입니다.'),
 36:lesson('관계절과 수동태','관계절 안에 수동태를 사용하세요.','I|see|the book|that was written.',SUB),
 37:lesson('두 관계절','주격 관계절과 목적격 관계절을 한 문장에 함께 사용하세요.','A child|who runs|likes|a book|I made.','주어|주격 관계절|동사|목적어|목적격 관계절'),
 38:lesson('what 명사절','what을 사용해서 ‘~하는 것’이라는 뜻의 명사절을 만드세요.','I|know|what you like.',SVO),
 39:lesson('간접의문문','의문사 뒤에 주어와 동사를 차례로 놓아 간접의문문을 만드세요.','I|know|where you live.',SVO,'where you live는 know의 목적어입니다.'),
 40:lesson('whether 명사절','whether를 사용해서 ‘~인지 아닌지’를 나타내는 명사절을 만드세요.','I|know|whether you like books.',SVO),
 41:lesson('가주어·진주어','가주어 It을 앞에 놓고 to부정사를 진주어로 사용하세요.','It|is|easy|to run.','가주어|동사|주격 보어|진주어'),
 43:lesson('현재분사 분사구문','현재분사로 시작하는 분사구문을 만드세요.','Seeing you,|I smiled.',ADJUNCT),
 44:lesson('과거분사 분사구문','과거분사로 시작하는 분사구문을 만드세요.','Helped by you,|I smiled.',ADJUNCT),
 45:lesson('가정법 과거','가정법 과거로 현재 사실과 다른 상황을 가정하세요.','If I had time,|I would help you.',IF),
 46:lesson('가정법 과거완료','가정법 과거완료로 과거 사실과 다른 상황을 가정하세요.','If I had seen you,|I would have helped you.',IF),
 or:lesson('or','or로 두 절을 연결하세요.','I run|or|you run.',LINK),
 when:lesson('when','when으로 때를 나타내는 절을 연결하세요.','When I run,|you run.','때를 나타내는 절|주절'),
 if:lesson('if','if로 조건을 나타내는 절을 연결하세요.','If I run,|you run.',IF),
 too:lesson('too','too를 사용해서 지나친 정도를 나타내세요.','I|am|too tired to run.',SVC),
 real:lesson('현실 조건절','실제로 일어날 수 있는 조건과 결과를 if로 연결하세요.','If you run,|I will run.',IF),
 past:lesson('과거완료','과거의 한 시점보다 먼저 일어난 일을 had와 과거분사로 나타내세요.','I|had worked.','주어|과거완료'),
 lend:lesson('4형식','주절을 4형식으로 만드세요.','I|lend|you|a book.',SVOO,'you는 책을 빌려주는 대상이고, a book은 빌려주는 것입니다.'),
};
export const skyExamples=[
 topics[17],
 lesson('명사절',SKY_GOAL,'I think|he is kind.','주절의 주어와 동사|목적어인 절'),
 lesson('관계절',SKY_GOAL,'I like the book|he wrote.','주절|book을 꾸미는 절')
];
export const relativeExample=topics[37];
export const dativeExamples=[topics[4],topics[5],topics[6],topics.lend];
const paths=[
 ['1·2·3형식',1,2,3],['4형식',4],['과거·진행·완료·미래',8,9,10,11],
 ['절 연결',13,14,'or',15,'when','if',16,17],['to부정사·동명사·5형식',18,19,20,21],
 ['비교·정도',23,24,25,26,'too'],['분사·수동태·사역·지각 등',28,29,30,31],
 ['관계절',33,34,35,36],['명사절·가주어와 진주어',38,39,40,41],
 ['분사구문·조건·가정법·과거완료',43,44,'real',45,46,'past']
];
const focus={7:4,12:8,22:18,32:28,42:38,47:43};
const oldCorridor=['real',45,'past',46,'real'];
export const bossLessons={
 7:'주절을 4형식으로 만드세요.',
 12:'표시된 코어의 시제에 맞춰 공격하세요.',
 17:SKY_GOAL,
 22:'봉인되지 않은 카드로 문장을 만드세요.',
 27:'결정 표시가 있는 빙정 카드로 피해를 주세요.',
 32:'현재분사나 과거분사를 사용하세요.',
 37:'주격 관계절과 목적격 관계절을 한 문장에 함께 사용하세요.',
 42:'명사절이나 가주어·진주어 구문으로 피해를 주세요.',
 47:'분사구문과 가정법으로 두 실을 푸세요.',
 48:'표시된 과제에 맞춰 방어막을 한 겹씩 벗기세요.',
 49:'지정된 시제로 주절을 만들어 봉인된 룬을 되찾으세요.',
 50:'가장 자신 있는 문장으로 공격하세요.',
};
export function bossInstruction(n,m){
 if(m?.roleEvidence)return '이번 전투에서 주격 관계절과 목적격 관계절을 한 번씩 사용하세요.';
 if(m?.release==='validFunctionCardOrExistingClause')return '연결어 카드 한 장을 바르게 쓰거나 두 절을 이으세요.';
 return bossLessons[n];
}
function forRun(run,key){
 const item=topics[key];
 const cards=registryForVersion(run).cardById;
 if(key===15&&!cards['card.smile'])return lesson('because','because로 이유를 나타내는 절을 연결하세요.','I run|because I am happy.','주절|이유를 나타내는 절');
 if(key===29&&!cards['card.write'])return lesson(item.label,item.instruction,'The book|was made.','주어|수동태');
 if(key===36&&!cards['card.write'])return lesson(item.label,item.instruction,'I|see|the book|that was made.',SUB);
 if(key===6&&!cards['card.send'])return topics[4];
 if(run.version!=='0.14.0'&&item.example.includes(',')){
  return {...item,parts:item.parts.map(p=>({...p,word:p.word.replace(',','')})),example:item.example.replace(',','')};
 }
 return item;
}
export function battleLearningGuide(run,{preview=false}={}){
 const stage=stageForRun(run),i=run.progress.roundIndex,enemy=stage.rounds[i];
 const n=enemy.battleNumber,region=Number(stage.id.slice(6)),mechanic=enemy.bossMechanic?.id;
 const strategy=mechanic==='FATE_CLAUSE_THREADS'?'현재분사 분사구문, 과거분사 분사구문, 가정법으로 세 실을 푸세요.':
  mechanic==='FATE_FORESIGHT'?'직전과 다른 주절 문형이나 가정법으로 공격하세요.':bossInstruction(n,enemy.bossMechanic);
 if(stage.id==='stage.final')return {title:strategy,instruction:strategy,bonus:null,bonusHelp:[],topics:[],strategy};
 const [short,...ids]=paths[region-1];
 const legacy=region===10&&run.version!=='0.14.0';
 const active=legacy?oldCorridor[i]:focus[n]??n;
 // Preview includes the new lesson, without granting a pack or drawing a task.
 const passive=preview?n>=44:run.eligibility?progressionEligibility(run).unlocks.includes('pack.participial.passive'):n>=44;
 const options=ids.filter(k=>{
  if(k===43)return !legacy;
  if(k===44)return !legacy&&passive;
  if(region===4&&n<15&&[15,'when','if'].includes(k))return false;
  return true;
 });
 const lessons=options.map(key=>forRun(run,key));
 const chosen=enemy.bossMechanic?.roleEvidence?{...forRun(run,active),instruction:strategy}:forRun(run,active);
 const slot=lessons.findIndex(t=>t.label===chosen.label);
 if(slot>=0)lessons[slot]=chosen;
 else if(n===37)lessons.push(chosen);
 const index=Math.max(0,lessons.indexOf(chosen));
 if(region===7&&index!==0)lessons[0]={...lessons[0],instruction:'분사로 명사를 꾸미거나 목적격 보어로 사용하세요.'};
 const topic=lessons[index],ratio=stage.regionMultiplier,rate=ratio.num/ratio.den;
 const summary=legacy?'조건·가정법·과거완료':short;
 return {title:topic.label,pattern:topic.pattern,description:topic.instruction,topics:lessons,index,
  strategy,rate,bonus:summary+' ×'+rate,bonusHelp:lessons.map(t=>t.instruction),
  boss:strategy?[strategy]:null};
}
export function preparationGuide(run){
 const g=battleLearningGuide(run,{preview:true}),t=g.topics[g.index];
 return {targetLabel:g.title,patternKo:t?.pattern,meaningKo:t?.meaning??null,example:t?.example,
  effectLabel:g.bonus,boss:g.boss??[],noticeKo:g.strategy};
}
