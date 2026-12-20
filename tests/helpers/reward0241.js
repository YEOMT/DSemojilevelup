export async function reward(page,ownedLevel=0,options={}){
 await page.evaluate(async({ownedLevel,options})=>{
  const {renderReward}=await import('/src/ui/progression.js');
  const s=q.c.getState();
  s.combat.victorySummary={totalGold:18};
  s.reward={type:'MIXED',skipGold:4,offerId:'display',choices:options.services?
   ['POLISH','REMOVE'].map(serviceKind=>({choiceId:serviceKind,kind:'SERVICE',serviceKind,targetCardIds:s.activeCardIds})):
   [{kind:'CARD',cardDefId:'card.remember',choiceId:'one'},{kind:'CARD',cardDefId:'card.a',choiceId:'two'},
   {kind:'RUNE',runeId:'rune.short',choiceId:'three',ownedLevel,offeredLevel:Math.min(3,ownedLevel+1)}]};
  q.view?.cleanup();q.view={cleanup:renderReward(q.root,s,{command:cmd=>{q.submitted=cmd;return {needsReplacement:options.replace&&!cmd.replaceRuneInstanceId}}})};
 },{ownedLevel,options});
 await page.locator('.mixed-rewards').waitFor();
}
export const action='.mixed-rewards [data-rune-id] > button';
