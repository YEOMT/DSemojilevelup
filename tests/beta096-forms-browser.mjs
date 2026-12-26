// Actual opening hands. The profile supplies the Editor unlock and completed
// guide only. Use the shared battle renderer and its usual command handlers.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5218/';
const out=process.env.BETA096_UI_DIR??'.local-validation/beta096/ui';
const engines=process.argv.includes('--chromium')?[chromium]:process.argv.includes('--webkit')?[webkit]:[chromium,webkit];
const hands=[
  {starterDeckId:'traveler',vocabularyMode:'FREE',forms:['child.plural','develop','she.object'],words:['children','developed','her']},
  {starterDeckId:'editor',vocabularyMode:'BEGINNER',forms:['cat.plural','make','gift.plural'],words:['cats','made','gifts']},
];
const rows=[];
await mkdir(out,{recursive:true});

async function openBattle({starterDeckId,vocabularyMode,forms}){
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  const {grantStarterDecks}=await import('/src/game/starterUnlocks.js');
  const profile=grantStarterDecks({...newProfile('형태 대조'),guidedTutorialCompletedVersion:'0.2.1'},[{id:'editor',source:'UI fixture'}]);
  q.c=new RunController({profile});
  q.resolution=null;
  q.f.checked(q.c,{type:'NEW_RUN',config:{starterDeckId,vocabularyMode,seed:'school-wednesday'}});
  q.f.checked(q.c,{type:'START_BATTLE'});
  q.effectsOff=true;
  q.show();
  const s=q.c.getState();
  return forms.map(form=>s.combat.handIds.find(id=>s.cardInstances[id].cardDefId==='card.'+form.split('.')[0]));
}

for(const engine of engines){
  const browser=await engine.launch();
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block',reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.setDefaultTimeout(30000);
    await p.routeWebSocket('**/*',()=>{});
    await p.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await p.locator('#start-run').waitFor();
    await p.evaluate(mountCombatQA);
    for(const hand of hands)for(const variant of ['past','pp']){
      const tag=engine.name()+'-'+hand.forms[1]+'-'+variant;
      const shot=name=>p.screenshot({path:out+'/'+tag+'-'+name+'.png'});
      try{
        const ids=await p.evaluate(openBattle,hand);
        assert.ok(ids.every(Boolean),tag+' '+JSON.stringify(ids));
        const forms=hand.forms.map((f,i)=>'form.'+f+(i===1?'.'+variant:''));
        const card=i=>'[data-card-id="'+ids[i]+'"]';
        const board=i=>p.locator('.combat-sentence '+card(i));
        const menu=i=>board(i).locator('.form-button').click();
        const current=p.locator('dialog[open] .form-choice.current');
        const order=()=>p.locator('.combat-sentence .word-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.cardId));
        let label;
        for(const [i,form] of forms.entries()){
          await p.locator('.hand-cards '+card(i)+' .card-body').click();
          await menu(i);
          const choice=p.locator('dialog[open] .form-choice[data-form-id="'+form+'"]');
          assert.equal((await choice.locator('strong').innerText()).toLowerCase(),hand.words[i]);
          if(i===1){
            label=await choice.locator('small').innerText();
            assert.match(label,variant==='past'?/^과거(형)?$/:/^과거분사/);
          }
          await choice.click();
          await p.locator('.combat-sentence '+card(i)+'[data-form="'+form+'"]').waitFor();
          assert.equal((await board(i).locator('.card-word').innerText()).toLowerCase(),hand.words[i]);
        }
        assert.deepEqual(await order(),ids);
        for(const [button,expected] of [
          ['← 왼쪽으로',[ids[1],ids[0],ids[2]]],
          ['오른쪽으로 →',ids],
        ]){
          await menu(1);
          assert.equal(await current.getAttribute('data-form-id'),forms[1]);
          assert.equal(await current.locator('small').innerText(),label);
          await p.getByRole('button',{name:button,exact:true}).click();
          await p.locator('.combat-sentence .word-card').first().waitFor();
          assert.deepEqual(await order(),expected);
        }
        await menu(1);
        assert.equal(await current.getAttribute('data-form-id'),forms[1]);
        assert.equal(await current.locator('small').innerText(),label);
        await shot('selection');
        await p.keyboard.press('Escape');
        await p.locator('#attack-submit').click();
        await p.waitForFunction(()=>q.resolution&&!q.presenting);
        const result=await p.evaluate(()=>{
          const r=q.resolution,{history,lastAttack}=q.c.getState().stats;
          return {snapshot:r.sentenceSnapshot,record:history[0].sentenceSnapshot,last:lastAttack.sentenceSnapshot,
            grade:r.analysis.credit.grade,issues:r.analysis.issues.map(issue=>issue.code),power:r.finalPower,damage:r.actualHpLoss};
        });
        assert.deepEqual(result.record,result.snapshot);
        assert.deepEqual(result.last,result.snapshot);
        const tokens=result.snapshot.orderedTokens;
        assert.deepEqual(tokens.map(t=>t.cardInstanceId),ids);
        assert.deepEqual(tokens.map(t=>t.selectionId),forms);
        assert.deepEqual(tokens.map(t=>t.surface.toLowerCase()),hand.words);
        assert.equal(tokens[1].fixedTense,true);
        assert.equal(result.grade,variant==='past'?'FULL':'MINOR');
        assert.deepEqual(result.issues,variant==='past'?[]:['FINITE_PAST_REQUIRED']);
        if(hand.starterDeckId==='traveler')assert.equal(result.power,variant==='past'?146:52);
        await p.locator('.status-nav').getByRole('button',{name:'기록',exact:true}).click();
        const entry=p.locator('.records-dialog .save-slots summary');
        assert.equal((await entry.locator('.player-sentence').innerText()).toLowerCase().replace(/\.$/,''),hand.words.join(' '));
        const metadata=await entry.locator('.record-metadata').innerText();
        assert.equal(metadata,'최종 위력 '+result.power+' · 실제 피해 '+result.damage);
        await entry.click();
        await shot('history');
        await p.keyboard.press('Escape');
        await p.locator('.records-dialog[open]').waitFor({state:'detached'});
        assert.deepEqual(errors,[]);
        const row={tag,label,ids,forms,grade:result.grade,issues:result.issues,metadata};
        rows.push(row);
        console.log(JSON.stringify(row));
      }catch(error){
        await shot('failure').catch(()=>{});
        console.error(tag,errors,error.message);
        throw error;
      }
    }
  }finally{await browser.close();}
}
await writeFile(out+'/forms-'+engines.map(e=>e.name()).join('-')+'.json',JSON.stringify(rows,null,2));
