import {runeArt} from './runeArt.js';
import {resolvePresentationRegion} from '../services/presentationRegion.js';
import {sceneBackdrop} from '../services/sceneAssets.js';
import './shopBackdrop020.css';
import {stageForRun,roundsForRun} from '../data/stages.js';
import {stageDisplayName,enemyDisplayName} from './displayText.js';
import {openBossGuide} from './bossGuide.js';
import {describeBoss} from './bossGuideModel.js';
import {soundButton} from './soundControls.js';
import {usesPostBossShop} from '../game/shopFlow.js';
import {shopViewport} from './viewport.js';
import {applyStageTheme} from './theme.js';
import {canPolish} from '../data/cardCatalog.js';
import {runeView,bindRuneDrag,runeReadiness} from './runes.js';
import { el, button, modal, confirmDialog } from './dom.js';
import { wordCard } from './cards.js';
import { cardModel, operationText, runeDescription as describeRuneForUI } from './models.js';
import { runeForVersion } from '../data/runes.js';

// This set controls only an entrance animation; the controller owns the persisted grant.
const displayedGrants=new Set();
let commandSerial=0;

/** Render a frozen shop. Opening/cancelling dialogs never dispatches a transaction. */
export function renderShop(root,state,{command,onDictionary,onRecords,onSaves,onLobby}={}){
  applyStageTheme(state);
  const runeDescription=(r,l)=>describeRuneForUI(r,l,state.version);
  const postBoss=usesPostBossShop(state),placeId=resolvePresentationRegion(state),place=stageForRun({...state,progress:{...state.progress,stageId:placeId}});
  const shop=state.shop,finale=shop.stageId==='stage.final',corridor=shop.stageId==='stage.10',waterways=shop.stageId==='stage.08',snow=shop.stageId==='stage.06',sky=shop.stageId==='stage.04',gold=state.economy.gold,grant=state.entryGrants?.[shop.stageId];
  const nextRegion={...state,combat:null,progress:{...state.progress,stageId:shop.stageId}},nextRounds=roundsForRun(nextRegion),nextBoss=finale?nextRounds[0]:nextRounds.at(-1);
  let pending=false;
  const orderRunes=(from,to)=>{if(pending||document.querySelector('dialog[open]'))return;const ids=[...state.runes.orderedInstanceIds];ids.splice(to,0,...ids.splice(from,1));command({type:'REORDER_RUNES',instanceIds:ids,expectedRevision:state.revision});};
  const transaction=async(type,fields)=>{
    if(pending)return;
    pending=true;
    try{return await command({type,shopId:shop.shopId,expectedRevision:state.revision,commandId:`shop.ui.${state.runId}.${state.revision}.${++commandSerial}`,...fields});}
    finally{pending=false;}
  };
  async function buy(item,options={}){
    const result=await transaction('SHOP_BUY',{itemId:item.itemId,...options});
    if(result?.needsReplacement)replacement(item);
  }
  function replacement(item){
    let view;
    view=modal('교체할 룬을 선택하세요',[
      el('p',{text:'구매는 교체 대상을 확정한 뒤 한 번만 처리합니다. 취소하면 룬·골드·상품이 그대로 유지됩니다.'}),
      el('div',{class:'reward-choices'},state.runes.orderedInstanceIds.map(id=>{
        const rune=state.runes.instances[id],def=runeForVersion(rune.runeId,state.version);
        return el('section',{class:'reward-choice',style:`--rune-color:${def.color}`},runeArt(def,{size:'offer'}),el('h3',{text:`${def.nameKo} Lv.${rune.level}`}),
          el('p',{text:runeDescription(def,rune.level)}),button('이 룬과 교체',()=>buy(item,{replaceRuneInstanceId:id}),'primary',{'aria-label':`${def.nameKo}와 교체`}));
      }))],{wide:true,actions:button('교체 취소',()=>view.close(),'secondary',{id:'cancel-shop-replacement'})});
  }
  async function service(kind,id,options={}){
    const result=await transaction('SHOP_SERVICE',{serviceKind:kind,targetCardInstanceId:id,...options});
    if(result?.needsConfirmation){
      let view;
      view=modal('카드 제거 확인',el('p',{text:result.message}),{actions:[
        button('취소',()=>{view.close();targets(kind);},'secondary'),
        button('확인하고 제거',()=>service(kind,id,{confirmRemoval:true}),'destructive')]});
    }
  }
  function targets(kind){
    const polish=kind==='POLISH',ids=state.activeCardIds.filter(id=>!polish||canPolish(state.cardInstances[id],state));
    const price=shop.services[kind].price;
    let view;
    view=modal(polish?'카드 연마':'카드 제거',[
      el('p',{text:polish?(['0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(state.version)?'단어 최대 +3 · 영구 운영 최대 +1 · 상점당 1회':'카드 최대 +3 · 상점당 1회'):'선택한 실제 카드 한 장을 제거합니다. 확정 전에는 골드와 서비스 횟수를 사용하지 않습니다.'}),
      el('div',{class:'reward-target-grid'},ids.map(id=>{
        const instance=state.cardInstances[id],model=cardModel(polish?{...instance,polishLevel:(instance.polishLevel??0)+1}:instance,null,state,state.wordPolishPolicy);
        return el('section',{class:'reward-target',dataset:{targetId:id,polishPreview:polish?'after':undefined}},wordCard(model,{readonly:true,compact:true}),
          polish&&el('small',{class:'polish-preview-label',text:'연마 후 미리보기'}),
          polish&&model.cardKind==='OPERATION'&&el('p',{class:'operation-polish-preview',text:operationText(model).effect+' · '+operationText(model).limit}),
          button(`${polish?'연마':'제거'} · ${price} 골드`,()=>service(kind,id),'primary'));
      })),!ids.length&&el('p',{text:'현재 선택할 수 있는 카드가 없습니다.'})],
      {wide:true,actions:button('취소',()=>view.close(),'secondary',{id:'cancel-shop-target'})});
  }
  const inventory=shop.inventory.map(item=>{
    let detail;
    if(item.kind==='RUNE'){
      const def=runeForVersion(item.runeId,state.version),owned=state.runes.orderedInstanceIds.map(id=>state.runes.instances[id]).find(r=>r.runeId===item.runeId);
      const level=owned?.level??0,nextLevel=Math.min(3,level+1);
      detail=[runeArt(def,{size:'offer'}),el('h2',{text:def.nameKo}),
        el('strong',{text:item.purchased?`구매한 룬 · Lv.${item.offeredLevel}`:level?`강화 후 Lv.${nextLevel}`:'새 룬 · Lv.1'}),
        !item.purchased&&level>0&&el('small',{text:`현재: ${runeDescription(def,level)}`}),el('p',{text:`${item.purchased?'구매 효과':'획득 후'}: ${runeDescription(def,item.purchased?item.offeredLevel:nextLevel)}`}),el('small',{text:runeReadiness(item.runeId,state)})];
    }else{
      const model=cardModel({instanceId:`shop.preview.${item.itemId}`,cardDefId:item.cardDefId,polishLevel:0},null,state,state.wordPolishPolicy);
      // Supply belongs to the next stage, independently of the shop's art and music.
      const use=item.role==='LOCAL_SYNTAX_RELEVANT'&&({
        'stage.02':'항구 문장에 사용할 단어 카드 한 장',
        'stage.04':'절 연결에 사용할 단어 카드 한 장',
        'stage.06':'비교·정도에 사용할 단어 카드 한 장',
      })[shop.stageId];
      detail=[wordCard(model,{readonly:true}),el('p',{text:use||(model.cardKind==='OPERATION'?'손패에서 사용하는 운영 카드':'덱에 추가할 단어 카드')}),el('small',{text:model.descriptionKo??model.glossKo})];
    }
    const [art,...description]=detail;
    return el('article',{class:'shop-item panel',dataset:{itemId:item.itemId,itemKind:item.kind,purchased:String(item.purchased)}},
      el('div',{class:'shop-art'},art),...description,
      gold<item.price&&!item.purchased&&el('strong',{class:'shop-price',text:`가격 ${item.price} 골드`}),
      button(item.purchased?'구매 완료':gold<item.price?'골드 부족':`구매 · ${item.price} 골드`,()=>buy(item),'primary',{disabled:item.purchased||gold<item.price,'aria-label':`${item.kind==='RUNE'?runeForVersion(item.runeId,state.version).nameKo:cardModel({instanceId:'preview',cardDefId:item.cardDefId},null,state,state.wordPolishPolicy).surface} 구매`}));
  });
  const services=Object.entries(shop.services).map(([kind,entry])=>el('article',{class:'shop-service panel',dataset:{serviceKind:kind}},
    el('div',{},el('h2',{text:kind==='POLISH'?'카드 연마':'카드 제거'}),el('p',{text:kind==='POLISH'?(['0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(state.version)?'단어 최대 +3 · 영구 운영 최대 +1':'카드 최대 +3'):'실제 카드 한 장을 덱에서 제거'}),
      el('strong',{text:entry.used?'사용 완료 · 상점당 1회':gold<entry.price?`${entry.price} 골드 · 상점당 1회`:'상점당 1회'})),
    button(entry.used?'사용 완료':gold<entry.price?'골드 부족':`${kind==='POLISH'?'연마':'제거'} · ${entry.price} 골드`,()=>targets(kind),'secondary',{disabled:entry.used||gold<entry.price,'aria-label':`${kind==='POLISH'?'연마':'제거'} 대상 선택`})));
  const animateGrant=grant&&!displayedGrants.has(grant.entryGrantId);
  if(grant)displayedGrants.add(grant.entryGrantId);
  root.replaceChildren(el('header',{class:'topbar shop-topbar'},el('span',{class:'brand-small',text:'SYNTAX ATLAS'}),
    el('nav',{},soundButton(),button('사전',onDictionary,'quiet'),button('도감',onRecords,'quiet'),onSaves&&button('저장',onSaves,'quiet',{id:'save-shop'}),button('로비',onLobby,'quiet'))),
    el('main',{class:'shop-page harbor-page last-sentence-shop'},
      el('header',{class:'shop-heading'},el('div',{},el('h1',{text:stageDisplayName(place)+(finale?' · 마지막 준비 상점':' · 상점')})),
        el('div',{class:'shop-resources'},el('strong',{text:`${gold} 골드`,dataset:{shopGold:String(gold)}}),el('span',{text:`현재 덱 ${state.activeCardIds.length}장 · 룬 ${state.runes.orderedInstanceIds.length} / ${state.runes.slotLimit}`}))),
      describeBoss(nextBoss,{run:nextRegion,preview:true})&&el('section',{class:'shop-boss-hint'},el('p',{text:'다음 보스 · '+enemyDisplayName(nextBoss)}),button('보스 공략',()=>openBossGuide(nextBoss,{run:nextRegion,preview:true}),'secondary')),
      state.runes.orderedInstanceIds.length>0&&el('details',{class:'shop-equipped'},el('summary',{text:'현재 장착 룬 설명'}),
        el('div',{class:'shop-equipped-grid'},state.runes.orderedInstanceIds.map((id,index)=>runeView(state.runes.instances[id],{index,total:state.runes.orderedInstanceIds.length,run:state,version:state.version,onOrder:orderRunes})))),
      grant&&!finale&&el('section',{class:`entry-grant ${animateGrant?'entry-grant-arriving':''}`,dataset:{entryGrantId:grant.entryGrantId}},
        el('div',{},el('strong',{text:waterways&&grant.choice==='NONE'?'입장 선택 완료 · 받지 않기':snow?'전투 한정 빙정 공급 준비 완료':grant.cardInstanceIds.length?`입장 준비 완료 · ${grant.cardInstanceIds.length}장이 덱에 들어갔습니다`:'입장 준비 완료 · 필요한 동사와 연결 카드가 이미 있습니다'}),
          el('p',{text:snow?'빙정은 매 전투에 잠시 제공되며 영구 덱은 늘어나지 않습니다.':postBoss?'입장 지급은 이번 원정에서 한 번입니다. 지역 입장 후 첫 전투에서 덱을 섞습니다.':'입장 지급은 이번 원정에서 한 번입니다. 상점을 나올 때 전체 덱을 섞습니다.'}),grant.warningKo&&el('p',{class:'entry-warning',text:grant.warningKo})),
        el('div',{class:'entry-grant-cards'},grant.cardInstanceIds.filter(id=>state.cardInstances[id]).map(id=>wordCard(cardModel(state.cardInstances[id],null,state,state.wordPolishPolicy),{readonly:true,compact:true})))),
      el('section',{class:'shop-inventory','aria-label':'고정된 상점 상품'},inventory),
      el('section',{class:'shop-services','aria-label':'상점 서비스'},services),
      el('footer',{class:'shop-footer flow-actions'},
        button('상점 나가기',()=>confirmDialog('상점을 나가시겠습니까?',postBoss?'상점을 나가면 다시 돌아올 수 없어요. 다음 지역 입장 화면으로 이동합니다.':'상점을 나가면 다시 돌아올 수 없어요. 현재 덱을 섞고 '+(finale?'최종전':corridor?'별의 회랑':waterways?'수로도시':snow?'설원':sky?'하늘섬':'항구')+' 첫 전투를 시작합니다.',postBoss?'다음 지역으로':'전투 시작',()=>transaction('LEAVE_SHOP',{})),'primary',{id:'leave-shop'}))));
  const background=sceneBackdrop(root,'shop','background',{full:true});
  const viewportCleanup=shopViewport(root.querySelector('.shop-page')),dragCleanup=bindRuneDrag(root.querySelector('.shop-equipped-grid')??root,orderRunes,{enabled:()=>!pending});
  return()=>{background?.cleanup();viewportCleanup();dragCleanup();};
}
