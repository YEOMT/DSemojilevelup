/** Actual registered physical-card witnesses, not production lookup data. */
import {registryForVersion,gradingRegistry} from '../../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../../src/engine/grammar/index.js';
import {scoreableAnalysis,comboEligibility} from '../../src/engine/comboEligibility.js';
import {scoreAttack} from '../../src/engine/scoring.js';
import {applyRunes} from '../../src/engine/runes.js';
import {buildRuneEvidence} from '../../src/engine/runeEvidence.js';
export const runeWitnesses={short:'I go.',sv:'I go.',svc:'I am happy.',svo:'I help you.',perfectSentence:'I go.',adverbs:'I often run quickly.',polished:'I go.',past:'I worked.',progressive:'She is reading books.',svoo:'I give you books.',svoc:'I make you happy.',presentPerfect:'I have read books.',clauseLink:'I run and you work.',infinitive:'I want to work.',gerund:'I like reading books.',longSentence:'I give you a book and you give me a book.',passive:'I am helped by you.',relative:'I know the teacher who helped me.',unrealPresent:'If I had time, I would help you.'};
export const runeUnlocks=['pack.svoo','pack.svoc.basic','pack.time.past','pack.time.progressive','pack.time.perfect','pack.time.futureWill','pack.clauseLink','pack.infinitive','pack.gerund','pack.passive','pack.relative','pack.relativeAdverb','pack.corridor','pack.participles','pack.causativePerception'];
export const runeWitnesses099={...runeWitnesses,
 adverbs:'He really works very hard.',
 roseQuartz:'She is very honest and really healthy.',
 moonstone:'Seeing you, I wanted to run.',
 pinkDiamond:'Seeing you, I have read the good book that was written by her.'};
export function actualRuneEvents(id,level=1,{current=false,text}={}){
 const registry=current?gradingRegistry:registryForVersion('0.14.0');
 const snapshot=snapshotFromText(text??(current?runeWitnesses099:runeWitnesses)[id.slice(5)],{registry,prefix:'rune.fx.physical'});
 const analysis=analyzeSentence(snapshot,registry);
 const eligibility=current?comboEligibility({version:'0.14.0',balancePolicy:'balance.099.v1',config:{difficulty:1}}):{unlocks:runeUnlocks};
 const cards=snapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId,baseScore:10,polishLevel:id==='rune.polished'?1:0}));
 const eligible=scoreableAnalysis(analysis,eligibility),scoring=scoreAttack(analysis,cards,{eligibleAnalysis:eligible}),evidence=buildRuneEvidence(analysis,eligibility);
 const runes=applyRunes(eligible,scoring,[{runeId:id,instanceId:'rune.fx.instance',level}],cards,{version:'0.14.0',attackId:'fx.'+id+'.'+level,runeEvidence:evidence});
 return {snapshot,analysis,cards,runes};
}
