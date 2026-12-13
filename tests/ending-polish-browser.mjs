/** v0.20.1 assigned presentation states. No settlement, storage or remote ranking. */
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {visibleArea} from './helpers/link-viewport-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5163/';
const sentences=['You made it!','I read books and you have read books.',
  'When I arrived at the library, I found the book that my teacher had recommended and read it with my friends after school yesterday.'];
const names=['별','문장을만드는여행자','AAAAAAAAAAAAAAAAAAAAAAAA','빛 & 별 <atlas>'];
const sizes=[[1366,768],[1920,1080],[1024,768],[360,740],[390,844],[844,390],[390,844,690],[844,390,310]];
const paragraphs=[['수많은 단어 중에서','어떤 말을 고를지는','언제나 당신의 몫이었습니다.'],['앞으로 당신만의 문장으로','당신의 이야기를 써 내려가길.']];
const browser=await chromium.launch(),errors=[];

async function mount(page){
  page.on('pageerror',e=>errors.push(e.message));
  // Keep Vite live reload from replacing the document midway through the synthetic clock.
  await page.routeWebSocket(url=>url.host===new URL(base).host,()=>{});
  await page.goto(base);await page.locator('#start-run').waitFor();
  await page.evaluate(async()=>{
    const {renderFinalClear}=await import('/src/ui/finale.js');
    const {renderEnding}=await import('/src/ui/ending.js');
    const {actorCenter,actorParadeMotion,cardParadeLayout,cardCenter}=await import('/src/ui/endingModel.js');
    const root=document.querySelector('#app'),noop=()=>{};
    let clean,now,callback;
    function run(count=28){
      const state={version:'0.14.0',vocabularyPolicy:'vocabulary.0.19.0',config:{},runId:'presentation',
        progress:{stageId:'stage.final',battleNumber:50,contentBoundary:'FINAL50_CLEAR'},status:'CONTENT_COMPLETE',clearKind:'FINAL_CLEAR',
        rngState:{draw:7},cardInstances:{},activeCardIds:[],stats:{attacks:127},finale:{}};
      function add(id,word,extra={}){
        state.activeCardIds.push(id);
        state.cardInstances[id]={instanceId:id,cardDefId:'card.'+word,polishLevel:1,...extra};
      }
      for(let i=0;i<count;i++)add('card-'+i,['book','dream','operation.supply','book','have'][i%5]);
      add('dust','obstacle.blackDust');add('temporary','book',{temporary:{source:'SUPPORT'}});
      add('removed','book');state.activeCardIds.pop();
      return state;
    }
    const q=window.endingQA={
      done:0,actorCenter,actorParadeMotion,cardCenter,cardParadeLayout,
      result(text,playerName,qa=false,saved=true,sessionOnly=false){
        clean?.();const state=run();
        state.config.qaFixture=qa;
        state.finale[qa?'qaBestAttackSnapshot':'bestAttackSnapshot']={sentenceText:text,finalPower:12345678,battleNumber:49,stageId:'stage.final'};
        clean=renderFinalClear(root,state,{playerName,onLobby:noop,onSaves:noop,onReplayEnding:noop,onHallOfFame:noop,onRetryLocal:noop,localSaved:saved,sessionOnly});
      },
      ending(playerName='여행자',count=28,effectsOff=false){
        clean?.();now=0;q.state=run(count);q.before=JSON.stringify(q.state);
        clean=renderEnding(root,{state:q.state,playerName,effectsOff,onDone:()=>q.done++,
          clock:{now:()=>now,schedule:fn=>{callback=fn;return 1;},cancel:()=>{callback=null;}}});
        q.model=clean.model;q.sequence=clean.sequence;
      },
      at(time){now=time;callback?.();},
      dispose(){clean?.();}
    };
  });
}
async function result(page,width,height){
  for(const [i,sentence]of sentences.entries()){
    for(const qa of [false,true]){
      const initial=await page.evaluate(({sentence,qa,name})=>{
        endingQA.result(sentence,name,qa);
        const find=selector=>document.querySelector(selector),body=find('.finale-result-body'),clip=body.getBoundingClientRect();
        const line=find('.finale-full-sentence'),words=line.firstElementChild;
        function inside(node,clipped=false){
          const b=node.getBoundingClientRect();
          return b.width>0&&b.height>0&&b.left>=0&&b.right<=visualViewport.width+1&&b.top>=0&&b.bottom<=visualViewport.height+1&&
            (!clipped||b.left>=clip.left-1&&b.right<=clip.right+1&&b.top>=clip.top-1&&b.bottom<=clip.bottom+1);
        }
        const range=new Range();range.selectNodeContents(words);
        const buttons=[...document.querySelectorAll('.finale-result-panel .reward-footer .secondary')];
        const widths=buttons.map(button=>button.getBoundingClientRect().width);
        return {clip:inside(line,true)&&inside(find('.finale-best-power'),true)&&inside(find('.finale-run-summary'),true)&&inside(find('#finale-hall-of-fame'))&&buttons.every(b=>inside(b)),
          x:line.scrollLeft,y:body.scrollTop,start:words.getBoundingClientRect().left-line.getBoundingClientRect().left,
          lines:range.getClientRects().length,text:line.textContent,font:parseFloat(getComputedStyle(line).fontSize),
          overflow:line.scrollWidth>line.clientWidth,arrows:[...document.querySelectorAll('.finale-sentence-row button')].map(b=>b.hidden?'hidden':b.disabled?'disabled':'enabled'),
          widthDelta:Math.max(...widths)-Math.min(...widths),count:buttons.length,header:find('.finale-result-header .eyebrow').textContent,
          score:find('.finale-best-power').textContent,topbar:!!find('#app>.topbar'),pageOverflow:document.documentElement.scrollWidth>innerWidth};
      },{sentence,qa,name:names[2]});
      assert.ok(initial.clip&&initial.x===0&&initial.y===0&&Math.abs(initial.start)<=1,JSON.stringify(initial));
      assert.ok(!initial.pageOverflow&&!initial.topbar&&initial.lines===1&&initial.font>=(width>=1024?18:16));
      assert.equal(initial.text,sentence);assert.equal(initial.score,(12345678).toLocaleString());
      assert.equal(initial.header,qa?'지정 덱 QA · 랭킹 제외':'✦ 50 / 50 CLEAR ✦');
      assert.equal(initial.count,3);assert.ok(initial.widthDelta<=2);
      assert.deepEqual(initial.arrows,initial.overflow?['disabled','enabled']:['hidden','hidden']);
      if(i===0)assert.equal(initial.overflow,false);
      if(i!==2||qa)continue;
      assert.equal(initial.overflow,true);
      const line=page.locator('.finale-full-sentence'),arrows=page.locator('.finale-sentence-row button');
      await line.press('ArrowRight');await expect(arrows.first()).toBeEnabled();
      await line.press('ArrowLeft');await expect(arrows.first()).toBeDisabled();
      await line.press('End');await expect(arrows.last()).toBeDisabled();
      assert.ok(await line.evaluate(n=>Math.abs(n.firstElementChild.getBoundingClientRect().right-n.getBoundingClientRect().right)<=1));
      await line.press('Home');await expect(arrows.first()).toBeDisabled();
      await arrows.last().click();await expect(arrows.first()).toBeEnabled();
      await arrows.first().click();await expect(arrows.first()).toBeDisabled();
      await line.hover();await page.mouse.wheel(200,0);await expect(arrows.first()).toBeEnabled();
      if(width===360||height===310){
        await line.press('Home');
        const cdp=await page.context().newCDPSession(page),box=await line.boundingBox();
        for(const [i,f]of [.85,.7,.5,.35,.15].entries()){
          await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:box.x+box.width*f,y:box.y+box.height/2}]});
        }
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
        await expect(arrows.first()).toBeEnabled();
      }
    }
  }
  await page.evaluate(text=>endingQA.result(text,'여행자',false,false),sentences.at(-1));
  await expect(page.locator('.finale-local-status')).toContainText('기기 저장이 확인되지 않았습니다.');
  assert.ok(await page.locator('#retry-ending-save').evaluate(n=>n.getBoundingClientRect().bottom<=n.closest('.finale-result-body').getBoundingClientRect().bottom+1));
  assert.equal(await page.locator('.finale-result-header .eyebrow').innerText(),'원정 결과');
  await page.evaluate(text=>endingQA.result(text,'여행자',false,false,true),sentences[0]);
  await expect(page.locator('.finale-local-status')).toHaveText('이번 세션에만 보관 중');
  await expect(page.locator('#retry-ending-save')).toHaveCount(1);
  await page.evaluate(text=>endingQA.result(text,'여행자',false,true,true),sentences[0]);
  await expect(page.locator('.finale-local-status')).toHaveText('이 기기에 기록이 자동 저장됐습니다. 기기 랭킹은 이번 세션에만 보관합니다.');
  await expect(page.locator('#retry-ending-save')).toHaveCount(0);
}

function inspectEnding({names,paragraphs,thorough}){
  const check=(ok,reason)=>{if(!ok)throw Error(reason);};
  const q=endingQA,find=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],bounds=n=>n.getBoundingClientRect();
  const content=s=>all(s).map(n=>n.textContent);
  const inspectCards=expected=>{
    const cards=all('.ending-word-sequence .ending-card');
    check(JSON.stringify(content('.ending-word-sequence .card-word'))===JSON.stringify(expected),'credit words');
    check(!find('.ending-word-sequence .card-footline'),'rarity');
    for(const [i,node]of cards.entries()){
      const r=bounds(node),word=node.querySelector('.card-word'),range=new Range();range.selectNodeContents(word);
      check(i===2||Math.abs(r.width/r.height-.8)<.002,'ratio '+r.width+'/'+r.height);
      check(r.left>=0&&r.right<=visualViewport.width+1&&r.top>=0&&r.bottom<=bounds(find('.ending-controls')).top,'credit edges');
      for(const rect of range.getClientRects())check(rect.left>=r.left&&rect.right<=r.right&&rect.top>=r.top&&rect.bottom<=r.bottom,'credit overflow '+word.textContent);
    }
  };
  q.ending();check(document.activeElement.id==='pause-ending','initial focus');
  q.at(81000);inspectCards(['You','made','it']);check(find('.ending-exclamation').textContent==='!','!');
  q.at(84500);check(all('.ending-message')[1].style.opacity==='0','paragraph two delayed');
  q.at(88500);
  const lines=all('.ending-message span');
  check(lines.length===5&&JSON.stringify(all('.ending-message').map(p=>[...p.children].map(n=>n.textContent)))===JSON.stringify(paragraphs),'3+2 copy');
  for(const line of lines){
    const range=new Range();range.selectNodeContents(line);
    check(range.getClientRects().length===1&&line.parentElement.style.opacity==='1'&&bounds(line).bottom<=bounds(find('.ending-controls')).top,'five visible lines');
  }
  for(const name of names){
    q.ending(name);q.at(96000);inspectCards(['Played','by',name]);q.at(103500);inspectCards(['Made','by','YeomT.']);
    check(find('.polish-badge').textContent.endsWith('+3'),'creator +3');
    check(bounds(find('.ending-thanks')).bottom<=bounds(find('.ending-controls')).top,'thanks visible');
  }
  let minGap=Infinity,minCardGap=Infinity,live=0;
  for(const count of thorough?[0,13,28,36,48,49,60,120]:[28]){
    q.ending('별',count);q.at(10000);
    const {actors,stages,paradeDuration:total,cardRows:rows,cards}=q.model;
    const track=find('.ending-monster-track'),width=track.clientWidth,height=track.clientHeight,deck=find('.ending-card-track');
    for(const node of [track,deck,find('.ending-parade-backgrounds')]){
      const r=bounds(node);check(Math.abs(r.left)<=1&&Math.abs(r.right-visualViewport.width)<=1,'edge to edge');
    }
    check(cards.length===count&&rows===(count>48?2:1),'deck count');
    const times=new Set([0,total-1]),seenCards=new Set(),seenActors=new Set();
    const motion=q.actorParadeMotion(actors,total,stages.length,width,height);
    const first=motion.get(actors[0].enemyId),last=motion.get(actors.at(-1).enemyId);
    times.add(first.center-first.travel/2);times.add(last.center+last.travel/2);
    const cardTravel=q.cardParadeLayout(width,deck.clientHeight,count,total,rows).travel;
    if(count){
      times.add(q.cardCenter(0,count,total,rows)-cardTravel/2);
      times.add(q.cardCenter(count-1,count,total,rows)+cardTravel/2);
    }
    for(const actor of actors){
      const {center,travel}=motion.get(actor.enemyId);times.add(center);
      if(thorough&&count===28){
        for(const t of [center-travel/2,center+travel/2])for(const delta of [-16,0,16])times.add(t+delta);
      }
    }
    for(let i=0;i<cards.length;i+=rows)times.add(q.cardCenter(i,count,total,rows));
    if(thorough&&count===28)for(let i=1;i<11;i++)for(const dt of [-16,0,16])times.add(3000+i*(total-6000)/11+dt);
    for(const t of [...times].sort((a,b)=>a-b)){
      q.at(10000+t);
      const nodes=[...track.children];live=Math.max(live,nodes.length);
      let right=-Infinity;
      for(const node of nodes){
        const r=bounds(node),actor=actors[Number(node.dataset.battleNumber)-1],[,,l,top,end,bottom]=actor.bounds;
        const unit=Math.min(Math.max(20,height*.78)/(bottom-top),Math.max(80,width*(width<600?.48:.28))/(end-l));
        check(Math.abs(r.width-unit*(end-l)*.82)<.03&&Math.abs(r.height-unit*(bottom-top)*.82)<.03,'body scale');
        check(node.dataset.flipX===String(actor.flipX),'flip');
        if(Math.abs(r.left+r.width/2-width/2)<.05)seenActors.add(actor.enemyId);
        minGap=Math.min(minGap,r.left-right);right=r.right;
        if(t<=first.center-first.travel/2)check(r.left>=width-1,'entry');
        if(t>=last.center+last.travel/2)check(r.right<=1,'exit');
      }
      const byRow=new Map();
      for(const node of deck.children){
        const r=bounds(node);
        if(t<=q.cardCenter(0,count,total,rows)-cardTravel/2)check(r.left>=width-1,'card entry');
        if(t>=q.cardCenter(count-1,count,total,rows)+cardTravel/2)check(r.right<=1,'card exit');
        if(r.left>=-1&&r.right<=width+1)seenCards.add(node.dataset.cardId);
        if(byRow.has(r.top))minCardGap=Math.min(minCardGap,r.left-byRow.get(r.top).right);
        byRow.set(r.top,r);
      }
      if(byRow.size===2){const [a,b]=[...byRow.values()];minCardGap=Math.min(minCardGap,b.top-a.bottom);}
    }
    check(seenActors.size===50&&[...seenActors].every((id,i)=>id===actors[i].enemyId),'50 ordered');
    check(seenCards.size===count&&cards.every(c=>seenCards.has(c.id)),'every physical card enters');
    check(minGap>=12&&minCardGap>=8,'gaps '+minGap+' '+minCardGap);
    check(JSON.stringify(q.state)===q.before,'immutable');
    check(find('.ending-region span').textContent==='REGION 11','region number');
  }
  q.dispose();
  return {minGap,minCardGap,live};
}

async function playback(page){
  await page.evaluate(()=>{endingQA.ending();endingQA.at(15000);});
  await expect(page.locator('.ending-controls')).toHaveClass(/is-idle/,{timeout:6000});
  await page.locator('#pause-ending').click();
  await expect(page.locator('.ending-controls')).not.toHaveClass(/is-idle/);
  const time=await page.evaluate(()=>{
    const q=endingQA;
    for(const hidden of [true,false]){
      Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }
    delete document.hidden;
    q.at(16500);
    return q.sequence.current.stageTime;
  });
  assert.equal(time,5000);
  await page.locator('#pause-ending').click();
  for(const speed of [2,1,2]){
    await page.locator('#ending-speed').click();
    assert.equal(await page.evaluate(()=>endingQA.sequence.current.speed),speed);
  }
  await page.evaluate(()=>endingQA.at(47000));
  assert.equal(await page.evaluate(()=>endingQA.sequence.current.speed),1);
  await expect(page.locator('#pause-ending')).toBeFocused();
  for(const reduced of [true,false]){
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    await page.evaluate(off=>{endingQA.ending('별',28,off);endingQA.at(22000);},!reduced);
    await expect(page.locator('.ending-overlay')).toHaveClass(/ending-still/);
    assert.ok(await page.locator('.ending-monster-float').evaluateAll(nodes=>nodes.length>0&&nodes.every(n=>n.style.transform==='none')));
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const t of [100,3100,6100,10100,76100,82100,94100,98100,104100]){
    const done=await page.evaluate(t=>{endingQA.ending();endingQA.at(t);return endingQA.done;},t);
    await page.locator('#skip-ending').click();
    await page.evaluate(t=>{endingQA.ending();endingQA.at(t);},t);
    await page.keyboard.press('Escape');
    await expect(page.locator('.ending-overlay')).toHaveCount(0);
    assert.equal(await page.evaluate(()=>endingQA.done),done+2);
  }
}

try{
  for(const touch of [false,true]){
    const page=await browser.newPage({hasTouch:touch});await mount(page);
    for(const [width,layoutHeight,height=layoutHeight]of sizes.filter(([w])=>(w<=1024)===touch)){
      console.log('checking',width,height);await page.setViewportSize({width,height:layoutHeight});await visibleArea(page,height);
      await result(page,width,height);
      console.log(await page.evaluate(inspectEnding,{names,paragraphs,thorough:width===1366||width===360||height===310}));
      if(width===1366||width===390&&height===844||height===310)await playback(page);
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);console.log('PASS eight visible rectangles, assigned ending and final results');
}finally{await browser.close();}
