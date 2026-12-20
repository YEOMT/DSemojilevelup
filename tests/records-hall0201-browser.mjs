import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {visibleArea} from './helpers/link-viewport-browser.js';

const base=process.env.SB_APP_URL??'http://127.0.0.1:5173/';
const sizes={PC1:[1366,768],PC2:[1920,1080],TAB:[1024,768],P1:[360,740],P2:[390,844],L1:[844,390],P3:[390,844,690],L2:[844,390,310]};
const browser=await chromium.launch({headless:true});
const errors=[];
try{
  await Promise.all([false,true].map(async touch=>{
    const context=await browser.newContext({hasTouch:touch});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    // Ignore Vite live updates while the two test pages are active.
    await page.routeWebSocket('**/*',()=>{});
    await page.route('**/src/services/firestoreHallTransport.js*',route=>route.fulfill({
      contentType:'text/javascript',body:'export const createFirestoreHallTransport=()=>({configured:false});'
    }));
    await page.goto(base+'#lobby',{timeout:90000});
    await page.locator('#start-run').waitFor();
    for(const [id,[width,height,visible=height]] of Object.entries(sizes)){
      if(id.startsWith('PC')===touch)continue;
      await page.setViewportSize({width,height});
      await visibleArea(page,visible);
      const tab=name=>page.getByRole('tab',{name,exact:true});
      const btn=name=>page.getByRole('button',{name,exact:true});
      const close=async()=>{
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog')).toHaveCount(0);
      };
      await page.evaluate(async()=>{
        const {openHallOfFame}=await import('/src/ui/hallOfFame.js');
        const {openRecords,openRecentAttack}=await import('/src/ui/overlays.js');
        const {PLAY_FEEDBACK_RULESET,PLAY_FEEDBACK_POLICY}=await import('/src/data/playFeedbackPolicy.js');
        const {CLAUSE_RULESET_ID}=await import('/src/services/clearLeaderboard.js');
        const {snapshotFromText}=await import('/src/engine/grammar/index.js');
        const data=window.fixture={openRecords,openRecentAttack,PLAY_FEEDBACK_RULESET,PLAY_FEEDBACK_POLICY,CLAUSE_RULESET_ID,snapshotFromText};
        data.showHall=({count=50,pos=17,state='REGISTERED',completions=20,wait=false,memory=false,error=false,retryError=false}={})=>{
          const entries=Array.from({length:count},(_,i)=>({
            uid:'uid.'+(i+1),displayName:i===0?'AAAAAAAAAAAAAAAAAAAAAAAA':'빛 & 별 <atlas>',
            clearedBattles:i<2?50:49,bestDamage:[Number.MAX_SAFE_INTEGER,500,10,100000][i]??800,
            bestSentence:'PRIVATE TEXT'
          }));
          data.reads=0;data.retries=0;
          const repository={mode:'LOCAL',persistence:memory?'MEMORY':'INDEXEDDB',
            deviceBoard:async()=>({entries:Array.from({length:completions},(_,i)=>({record:{
              playerId:String(i),displayName:'검사 '+i,clearId:String(i),rulesetId:i%2?CLAUSE_RULESET_ID:PLAY_FEEDBACK_RULESET,
              bestAttackSnapshot:{sentenceText:'Local '+i,finalPower:500-i,battleNumber:30}}}))})};
          const service={
            deviceSummary:async()=>({runs:[],best:{displayName:'여행자',clearedBattles:47,bestSentence:'My local record.',bestDamage:700}}),
            getStatus:async()=>({state,persistent:!memory}),
            getOwnBest:async({rulesetId})=>rulesetId===PLAY_FEEDBACK_RULESET?{clearedBattles:47,bestSentence:'My local record.',bestDamage:700}:null,
            listTop:async({shouldContinue})=>{
              if(!shouldContinue())throw Error('closed');
              data.reads++;
              if(wait&&data.reads===1)await new Promise(resolve=>data.release=resolve);
              if(error&&data.reads===1)throw Error('network');
              return {entries,uid:pos?'uid.'+pos:null};
            },
          };
          data.view=openHallOfFame(service,{profile:{playerId:'p'},repository,onRetrySubmission:async()=>{data.retries++;if(retryError)throw Error('network');state='REGISTERED';}});
        };
      });
      const open=options=>page.evaluate(o=>{fixture.showHall(o);},options);
      const reads=()=>page.evaluate(()=>fixture.reads);
      await open({state:'UNCONFIGURED',completions:0});
      await expect(page.locator('.hall-summary')).toContainText('47 / 50');
      await expect(page.locator('.finale-leaderboard')).toContainText('아직 등록된 50전투 클리어 기록이 없습니다.');
      await expect(page.getByLabel('클리어 기록 규칙')).toHaveCount(0);
      await expect(page.locator('.hall-local-best')).toContainText('My local record.');
      await expect(page.locator('.hall-summary')).toContainText('47 / 50');
      assert.equal(await reads(),0);
      await close();
      await open({state:'UNCONFIGURED',memory:true});
      await expect(tab('내 기기 기록')).toHaveAttribute('aria-selected','true');
      await expect(page.locator('.hall-notices')).toContainText('이번 세션에만 남는 기록');
      await expect(page.locator('.hall-local-best')).toContainText('My local record.');
      await expect(page.locator('.finale-ranking-entry')).toHaveCount(20);
      await tab('공용 랭킹').click();
      await expect(page.locator('.hall-connection')).toHaveText('공용 랭킹 준비 중');
      assert.equal(await reads(),0);
      await close();
      for(const [count,pos] of [[0,null],[2,2],[50,1],[50,3],[50,17],[50,50],[50,null],[50,51]]){
        await open({count,pos,state:pos===51?'OUTSIDE_TOP50':pos?'REGISTERED':'NONE'});
        await expect(tab('공용 랭킹')).toHaveAttribute('aria-selected','true');
        await expect(page.locator('.hall-entry')).toHaveCount(count);
        await expect(page.locator('.hall-public')).not.toContainText('PRIVATE TEXT');
        const own=pos&&pos<=count;
        await expect(page.locator('.hall-own')).toHaveCount(own?1:0);
        if(own){
          await expect(page.locator('.hall-own')).toHaveAttribute('data-rank',String(pos));
          const power=await page.locator('.hall-own .hall-damage').innerText();
          await expect(page.locator('.hall-own-position')).toContainText(pos+'위 · '+(pos<=2?'CLEAR':'49 / 50')+' · 최고 위력 '+power);
        }else await expect(page.locator('.hall-own-position')).toContainText(pos===51?'50위 밖':'확인된 내 순위가 없습니다.');
        assert.equal(await reads(),1);
        const box=await page.locator('.hall-dialog').boundingBox();
        assert.deepEqual(box,{x:0,y:0,width,height:visible});
        if(pos===17){
          const rows=page.locator('.hall-entry'),list=page.locator('.hall-list');
          const order=await rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.uid));
          assert.deepEqual(order,Array.from({length:50},(_,i)=>'uid.'+(i+1)));
          const metrics=await page.evaluate(()=>{
            const rect=selector=>document.querySelector(selector).getBoundingClientRect();
            const overflow=[...document.querySelectorAll('.hall-dialog,.hall-list,.hall-row,.hall-damage,.hall-summary')].some(n=>n.scrollWidth>n.clientWidth+1);
            return {top:rect('.hall-columns').top,summary:rect('.hall-summary').top,second:rect('[data-rank="2"]').bottom,overflow};
          });
          console.log(id,metrics);
          assert.ok(!metrics.overflow&&metrics.second<=metrics.summary+1&&metrics.summary<visible);
          await page.locator('.hall-name').first().click();
          await expect(page.locator('.hall-name').first()).toBeFocused();
          await list.evaluate(n=>n.scrollTop=n.scrollHeight);
          const last=await rows.last().boundingBox();
          assert.ok(last.y+last.height<=metrics.summary+1);
          assert.equal((await page.locator('.hall-columns').boundingBox()).y,metrics.top);
          const scroll=await list.evaluate(n=>n.scrollTop);
          await tab('내 기기 기록').click();
          await expect(page.locator('.finale-ranking-entry')).toHaveCount(20);
          await expect(page.locator('.finale-ranking-entry')).toHaveCount(20);
          await page.locator('.finale-ranking-entry summary').last().click();
          await expect(page.locator('.finale-ranking-entry[open]')).toContainText('달성 전투 30');
          const device=page.locator('.hall-device-list');
          const deviceScroll=await device.evaluate(n=>n.scrollTop);
          await tab('공용 랭킹').click();
          assert.equal(await list.evaluate(n=>n.scrollTop),scroll);
          assert.equal((await page.locator('.hall-summary').first().boundingBox()).y,metrics.summary);
          await tab('내 기기 기록').click();
          assert.equal(await device.evaluate(n=>n.scrollTop),deviceScroll);
          assert.equal(await reads(),1);
        }
        await close();
      }
      if(['PC1','P1','TAB'].includes(id)){
        await open({wait:true,state:'PENDING'});
        await tab('내 기기 기록').click();
        await page.evaluate(()=>fixture.release());
        await expect(tab('내 기기 기록')).toHaveAttribute('aria-selected','true');
        await tab('공용 랭킹').click();
        await btn('전송 다시 시도').click();
        await expect(page.locator('.hall-connection')).toHaveText('등록 완료');
        await expect.poll(()=>page.evaluate(()=>[fixture.reads,fixture.retries])).toEqual([2,1]);
        await close();
        await open({state:'PENDING',pos:null,retryError:true});
        await btn('전송 다시 시도').click();
        await expect(page.locator('.hall-connection')).toContainText('전송 대기');
        await expect(page.locator('.hall-own-position')).toHaveText('확인된 내 순위가 없습니다.');
        assert.deepEqual(await page.evaluate(()=>[fixture.reads,fixture.retries]),[1,1]);
        await close();
        await open({wait:true});
        await close();
        await page.evaluate(()=>fixture.release());
        await expect(page.locator('dialog')).toHaveCount(0);
        await context.setOffline(true);
        await open({state:'PENDING'});
        await expect(page.locator('.hall-connection')).toContainText('오프라인');
        assert.equal(await reads(),0);
        await close();
        await context.setOffline(false);
        await open({error:true});
        await expect(page.locator('.hall-connection')).toContainText('랭킹을 불러오지 못했습니다');
        await btn('다시 불러오기').click();
        await expect(page.locator('.hall-entry')).toHaveCount(50);
        assert.deepEqual(await page.evaluate(()=>[fixture.reads,fixture.retries]),[2,0]);
        await tab('내 기기 기록').click();
        await expect(page.locator('.hall-local-best')).toContainText('My local record.');
        await close();
      }
      await page.locator('#player-name').fill('검사');
      await page.locator('#open-hall-of-fame').click();
      await expect(page.locator('.hall-summary')).toContainText('아직 이 기기에');
      await page.goBack();
      await expect(page.locator('#open-hall-of-fame')).toBeFocused();
      await expect(page.locator('#player-name')).toHaveValue('검사');
      await btn('내 기록').click();
      await expect(tab('요약')).toHaveAttribute('aria-selected','true');
      await btn('내 기기 기록').click();
      await expect(page.locator('dialog[open]')).toHaveCount(1);
      await expect(tab('내 기기 기록')).toHaveAttribute('aria-selected','true');
      await tab('공용 랭킹').click();
      await tab('내 기기 기록').click();
      await page.goBack();
      await expect(btn('내 기기 기록')).toBeFocused();
      await close();
      await expect(page.locator('#player-name')).toHaveValue('검사');
      if(['PC1','TAB','P1','L2'].includes(id)){
        await page.evaluate(()=>{
          const {PLAY_FEEDBACK_RULESET,CLAUSE_RULESET_ID,snapshotFromText}=fixture;
          const make=(finalPower,surface)=>({recordId:'example.'+finalPower,finalPower,actualHpLoss:7,
            grammarVersion:'0.14.0',complete:true,status:'VALID',
            sentenceSnapshot:snapshotFromText(surface),scoreableTags:['DEGREE.ENOUGH']});
          const grammar=make(90,'I go');
          const nominal={...make(98,'I know that you go'),nominalStructures:[{kind:'NOMINAL_THAT',cardIds:[],validity:'VALID'}]};
          fixture.build=(count,legacy=false)=>({
            displayName:'학습 기록',playerId:legacy?'old':'current',bestAttack:200,highestCompletedStage:10,
            recentSubmissions:[make(200,'I read books')],rulesetRecords:legacy?{
              [CLAUSE_RULESET_ID]:{bestAttack:300,totalActualDamage:90,recentSubmissions:[make(300,'you read books')]}
            }:{
              [PLAY_FEEDBACK_RULESET]:{bestAttack:500,totalActualDamage:70,
                recentSubmissions:Array.from({length:count},(_,i)=>make(500-i,i?'You go':'I go')),
                grammarRecords:{'DEGREE.ENOUGH':{count:4,bestPower:90,firstComplete:grammar,bestComplete:grammar}},
                nominalRecords:{NOMINAL_THAT:{count:2,bestPower:98,firstComplete:nominal,bestComplete:nominal}}},
            }
          });
        });
        for(const count of [0,1,3,12]){
          await page.evaluate(n=>{
            fixture.profile=fixture.build(n);
            fixture.original=JSON.stringify(fixture.profile);
            fixture.openRecords(fixture.profile,null,{getOwnBest:async({rulesetId})=>({
              rulesetId,clearedBattles:49,bestDamage:300,bestSentence:'Different score.',bestAttackId:'other'
            })});
          },count);
          await expect(page.locator('.record-preview')).toHaveCount(Math.min(count,2));
          await expect(page.locator('.record-grid')).toContainText('49전');
          await expect(page.locator('.record-best')).toHaveText('최고 문장 원문이 남아 있지 않습니다.');
          await btn('전체 보기').click();
          await expect(tab('최근 공격')).toBeFocused();
          const attacks=page.locator('.records-recent .save-slots>details');
          await expect(attacks).toHaveCount(count);
          if(count){
            await expect(attacks.first()).toContainText('위력 500 · 실제 피해 7');
            await expect(attacks.last()).toContainText('위력 '+(501-count));
          }
          if(count===12){
            await page.keyboard.press('ArrowRight');
            await expect(tab('문장 도감')).toBeFocused();
            await expect(page.locator('.grammar-entry[data-used=false]').first()).toContainText('미사용');
            for(const [selector,n] of [['[data-grammar-tag="DEGREE.TOO"]',4],['[data-nominal-kind="NOMINAL_THAT"]',2]]){
              const item=page.locator(selector);
              await expect(item).toContainText('✓ 누적 사용 '+n+'회');
              const summary=item.locator(':scope>summary');
              await summary.click();
              await expect(item.locator('.learning-details')).toHaveCount(2);
              await item.locator('.learning-details summary').first().click();
              await expect(item.locator('.learning-details .learning-evidence').first()).toBeVisible();
              await summary.click();
              await expect(summary).toBeFocused();
            }
            await tab('룬 도감').click();
            await expect(page.locator('.rune-catalog-entry')).toHaveCount(22);
            await expect(page.locator('.rune-catalog-entry').first()).toContainText('Lv.3');
            assert.equal(await page.locator('.records-runes button').count(),0);
            assert.equal(await page.evaluate(()=>JSON.stringify(fixture.profile)===fixture.original),true);
          }
          await close();
        }
        await page.evaluate(()=>{fixture.openRecords(fixture.build(1,true),null);});
        await expect(page.locator('.record-grid')).toContainText('10지역');
        await expect(page.locator('.record-grid')).not.toContainText('50전');
        await expect(page.locator('.record-preview')).toHaveCount(0);
        await expect(page.locator('.record-history')).toHaveCount(0);
        await expect(page.locator('.record-best')).toHaveText('아직 최고 공격 기록이 없습니다.');
        await close();
        for(const version of ['0.14.0','0.12.1']){
          await page.evaluate(v=>{fixture.openRecords(fixture.build(1,true),{version:v});},version);
          await expect(page.locator('.record-best')).toHaveText('최고 문장 원문이 남아 있지 않습니다.');
          await close();
        }
        await page.evaluate(()=>{fixture.openRecentAttack({
          version:'0.14.0',playFeedbackPolicy:fixture.PLAY_FEEDBACK_POLICY,stats:{history:[]}
        },fixture.build(12));});
        await expect(tab('최근 공격')).toHaveAttribute('aria-selected','true');
        await expect(page.locator('.records-recent')).toContainText('이번 원정에서 아직 공격하지 않았습니다.');
        await expect(page.locator('.records-recent details')).toHaveCount(0);
        await close();
        await page.evaluate(()=>{
          const profile=fixture.build(12,true);
          const lastAttack=profile.rulesetRecords[fixture.CLAUSE_RULESET_ID].recentSubmissions[0];
          fixture.openRecentAttack({
            version:'0.14.0',stats:{lastAttack},runes:{instances:{a:{runeId:'rune.sv',level:2}}}
          },profile);
        });
        await expect(page.locator('.records-recent details')).toHaveCount(1);
        await expect(page.locator('.records-recent .player-sentence')).toHaveText('you read books');
        await tab('룬 도감').click();
        await expect(page.locator('.rune-ownership',{hasText:'보유 · Lv.2'})).toHaveCount(1);
        await close();
      }
    }
    await context.close();
  }));
  assert.deepEqual(errors,[]);
  console.log('PASS · H01–05 D01–03 · isolated display fixtures, Chromium');
}finally{await browser.close();}
