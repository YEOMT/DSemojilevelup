import {shopRuneQuote} from '../game/shopRuneUpgrades.js';
import {canSaveRun} from '../services/localStore.js';
import {nextVisualSceneForRun} from '../services/scenePreloadPlan.js';
import {chooseServiceCard} from './servicePicker.js';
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
import {runeView,bindRuneDrag,runeNotice} from './runes.js';
import { el, button, modal, confirmDialog } from './dom.js';
import { wordCard } from './cards.js';
import { cardModel, operationText, operationPolishSummary, runeCondition, runeUpgrade, runeDescription as describeRuneForUI } from './models.js';
import { runeForVersion } from '../data/runes.js';

// This set controls only an entrance animation; the controller owns the persisted grant.
const displayedGrants=new Set();
let commandSerial=0;

/** Render a frozen shop. Opening/cancelling dialogs never dispatches a transaction. */
export function renderShop(root,state,{command,onDictionary,onRecords,onSaves,onLobby}={}){
  applyStageTheme(state);
  const runeDescription=(r,l)=>describeRuneForUI(r,l,state);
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
      el('p',{text:'교체할 룬을 고르세요.'}),
      el('div',{class:'reward-choices'},state.runes.orderedInstanceIds.map(id=>{
        const rune=state.runes.instances[id],def=runeForVersion(rune.runeId,state);
        return el('section',{class:'reward-choice',style:`--rune-color:${def.color}`},runeArt(def,{size:'offer'}),el('h3',{text:`${def.nameKo} Lv.${rune.level}`}),
          el('p',{text:runeDescription(def,rune.level)}),button('이 룬과 교체',()=>buy(item,{replaceRuneInstanceId:id}),'primary',{'aria-label':`${def.nameKo}와 교체`}));
      }))],{wide:true,actions:button('교체 취소',()=>view.close(),'secondary',{id:'cancel-shop-replacement'})});
  }
  function targets(kind){
    const entry=shop.services[kind];
    if(pending||entry.used||entry.price>gold)return;
    const ids=state.activeCardIds.filter(id=>kind!=='POLISH'||canPolish(state.cardInstances[id],state));
    chooseServiceCard(state,{kind,ids,price:entry.price,
     commit:id=>transaction('SHOP_SERVICE',{serviceKind:kind,targetCardInstanceId:id,...(kind==='REMOVE'?{confirmRemoval:true}:{})})});
  }
  const levelService=shop.services.RUNE_UPGRADE;
  const quoted=levelService?state.runes.orderedInstanceIds.map(id=>shopRuneQuote(state,id)):[];
  const sourceLabel=q=>q.item?'매물 강화 · 자유 강화 횟수 유지':'자유 강화 · 상점당 1회';
  function upgradeDetail(q){
    const {rune,definition:def}=q;
    return el('div',{class:'shop-upgrade-info'},
      el('strong',{text:def.nameKo}),
      el('p',{text:runeCondition(def)}),
      el('p',{class:'rune-steps',text:rune.level===3?'Lv.3 · 최고 레벨':runeUpgrade(def,rune.level,rune.level+1,state)}),
      q.price&&el('small',{text:sourceLabel(q)}));
  }
  function confirmUpgrade(q,fromList){
    if(pending||q.blocked)return;
    const {rune,item,price}=q;
    const commit=()=>transaction(item?'SHOP_BUY':'SHOP_SERVICE',{
      ...(item?{itemId:item.itemId}:{serviceKind:'RUNE_UPGRADE'}),
      targetRuneInstanceId:rune.instanceId,expectedLevel:rune.level,price});
    const view=modal('룬 강화 확인',[
      el('section',{class:'rune-upgrade-summary'},runeArt(q.definition,{size:'offer'}),upgradeDetail(q)),
      el('p',{class:'shop-balance-preview',text:`보유 ${gold}골드 → 강화 후 ${gold-price}골드`})
    ],{actions:[
      button('취소',()=>{view.close();if(fromList)showUpgrades();},'secondary',{id:'cancel-rune-upgrade'}),
      button(`강화 · ${price}골드`,commit,'primary',{id:'confirm-rune-upgrade'})
    ]});
  }
  function showUpgrades(){
    if(pending)return;
    modal('룬 강화',[
      el('p',{class:'helper',text:`보유 ${gold}골드 · 자유 강화 ${levelService.used?0:1}회 남음`}),
      quoted.map(q=>el('section',{class:'rune-upgrade-option panel',dataset:{runeId:q.rune.runeId}},
        runeArt(q.definition,{size:'offer'}),upgradeDetail(q),
        el('div',{},q.blocked&&q.price&&el('small',{text:q.blocked}),
          button(q.price?`강화 · ${q.price}골드`:q.blocked,()=>confirmUpgrade(q,true),'secondary',{disabled:!!q.blocked}))))
    ]);
  }
  function description(text){
    if(text.length<=26)return el('small',{text});
    return el('details',{class:'shop-item-info'},el('summary',{title:'전체 설명 열기 · 접기'},el('small',{text})));
  }
  const inventory=shop.inventory.map(item=>{
    const upgrade=!!item.targetRuneInstanceId;
    const q=upgrade?shopRuneQuote(state,item.targetRuneInstanceId):null;
    let detail,name;
    if(item.kind==='RUNE'){
      const def=runeForVersion(item.runeId,state);
      name=def.nameKo;
      const level=item.ownedLevel,next=item.offeredLevel;
      detail=[runeArt(def,{size:'offer'}),el('h2',{text:name}),
        el('strong',{text:item.purchased?'구매 완료 · Lv.'+next:upgrade?sourceLabel({item}):level?'룬 강화':'새 룬 · Lv.1'}),
        description(!item.purchased&&level?runeCondition(def)+' · '+runeUpgrade(def,level,next,state):runeDescription(def,next)),
        runeNotice(item.runeId,state)];
    }else{
      const model=cardModel({instanceId:`shop.preview.${item.itemId}`,cardDefId:item.cardDefId,polishLevel:0},null,state,state.wordPolishPolicy);
      name=model.surface;
      detail=[wordCard(model,{readonly:true}),description(model.cardKind==='OPERATION'?operationText(model).effect:model.glossKo)];
    }
    const [art,...copy]=detail,action=upgrade?'강화':'구매';
    const blocked=item.purchased?'구매 완료':q?.blocked??(gold<item.price?`${item.price-gold}골드 부족`:'');
    return el('article',{class:'shop-item panel',dataset:{itemId:item.itemId,itemKind:item.kind,purchased:String(item.purchased),upgrade:String(upgrade)}},
      el('div',{class:'shop-art'},art),...copy,
      blocked&&el('strong',{class:'shop-price',text:`가격 ${item.price} 골드`}),
      button(blocked||`${action} · ${item.price} 골드`,()=>upgrade?confirmUpgrade(q,false):buy(item),'primary',
        {disabled:!!blocked,'aria-label':`${name} ${action}`}));
  });
  const polishSummary=operationPolishSummary(state);
  const services=Object.entries(shop.services).filter(([kind])=>kind!=='RUNE_UPGRADE').map(([kind,entry])=>el('article',{class:'shop-service panel',dataset:{serviceKind:kind}},
    el('div',{},el('h2',{text:kind==='POLISH'?'카드 연마':'카드 제거'}),el('p',{text:kind==='POLISH'?(polishSummary?'단어 최대 +3 · '+polishSummary:'카드 최대 +3'):'카드 한 장을 덱에서 뺍니다.'}),
      el('strong',{text:entry.used?'사용 완료 · 상점당 1회':gold<entry.price?`${entry.price} 골드 · 상점당 1회`:'상점당 1회'})),
    button(entry.used?'사용 완료':gold<entry.price?'골드 부족':`${kind==='POLISH'?'연마':'제거'} · ${entry.price} 골드`,()=>targets(kind),'secondary',{disabled:entry.used||gold<entry.price,'aria-label':`${kind==='POLISH'?'연마':'제거'} 대상 선택`})));
  if(levelService){
    const summary=!quoted.length?'보유 룬 없음':quoted.every(q=>q.rune.level===3)?'모두 최고 레벨':
      levelService.used?'자유 강화 사용 완료':quoted.some(q=>!q.blocked)?'자유 강화 1회 남음':
      quoted.some(q=>q.blocked?.includes('골드 부족'))?'골드 부족':'이번 상점 강화 완료';
    services.push(el('article',{class:'shop-service panel',dataset:{serviceKind:'RUNE_UPGRADE'}},
      el('div',{},el('h2',{text:'룬 강화'}),el('p',{text:'보유 룬 한 개를 한 단계 강화합니다.'}),el('strong',{text:summary})),
      button('룬 선택',showUpgrades,'secondary',{disabled:!quoted.length,'aria-label':'룬 강화 대상 선택'})));
  }
  const animateGrant=grant&&!displayedGrants.has(grant.entryGrantId);
  if(grant)displayedGrants.add(grant.entryGrantId);
  root.replaceChildren(el('header',{class:'topbar shop-topbar'},el('span',{class:'brand-small',text:'SYNTAX ATLAS'}),
    el('nav',{},soundButton(),button('사전',onDictionary,'quiet'),button('도감',onRecords,'quiet'),button('로비',onLobby,'quiet'))),
    el('main',{class:'shop-page harbor-page last-sentence-shop'},
      el('header',{class:'shop-heading'},el('div',{},el('h1',{text:stageDisplayName(place)+(finale?' · 마지막 준비 상점':' · 상점')})),
        el('div',{class:'shop-resources'},el('strong',{text:`${gold} 골드`,dataset:{shopGold:String(gold)}}),el('span',{text:`현재 덱 ${state.activeCardIds.length}장 · 룬 ${state.runes.orderedInstanceIds.length} / ${state.runes.slotLimit}`}))),
      describeBoss(nextBoss,{run:nextRegion,preview:true})&&el('section',{class:'shop-boss-hint'},el('p',{text:'다음 보스 · '+enemyDisplayName(nextBoss)}),button('보스 공략',()=>openBossGuide(nextBoss,{run:nextRegion,preview:true}),'secondary')),
      state.runes.orderedInstanceIds.length>0&&el('details',{class:'shop-equipped'},el('summary',{text:'현재 장착 룬 설명'}),
        el('div',{class:'shop-equipped-grid'},state.runes.orderedInstanceIds.map((id,index)=>runeView(state.runes.instances[id],{index,total:state.runes.orderedInstanceIds.length,run:state,version:state.version,command:cmd=>pending?null:command(cmd),onOrder:orderRunes})))),
      grant&&!finale&&el('section',{class:`entry-grant ${animateGrant?'entry-grant-arriving':''}`,dataset:{entryGrantId:grant.entryGrantId}},
        el('div',{},el('strong',{text:waterways&&grant.choice==='NONE'?'입장 선택 완료 · 받지 않기':snow?'전투 한정 빙정 공급 준비 완료':grant.cardInstanceIds.length?`입장 준비 완료 · ${grant.cardInstanceIds.length}장이 덱에 들어갔습니다`:'입장 준비 완료 · 필요한 동사와 연결 카드가 이미 있습니다'}),
          el('p',{text:snow?'빙정은 매 전투에 잠시 제공되며 영구 덱은 늘어나지 않습니다.':postBoss?'입장 지급은 이번 원정에서 한 번입니다. 지역 입장 후 첫 전투에서 덱을 섞습니다.':'입장 지급은 이번 원정에서 한 번입니다. 상점을 나올 때 전체 덱을 섞습니다.'}),grant.warningKo&&el('p',{class:'entry-warning',text:grant.warningKo})),
        el('div',{class:'entry-grant-cards'},grant.cardInstanceIds.filter(id=>state.cardInstances[id]).map(id=>wordCard(cardModel(state.cardInstances[id],null,state,state.wordPolishPolicy),{readonly:true,compact:true})))),
      el('section',{class:'shop-inventory','aria-label':'상점 상품'},inventory),
      el('section',{class:'shop-services','aria-label':'상점 서비스'},services),
      el('footer',{class:'shop-footer flow-actions'},
        onSaves&&button(canSaveRun(state)?'저장하기':'불러오기',onSaves,'secondary save-action',{id:'save-shop'}),
        button('상점 나가기',()=>confirmDialog('상점을 나가시겠습니까?',postBoss?'상점을 나가면 다시 돌아올 수 없습니다. 다음 지역 입장 화면으로 이동합니다.':'상점을 나가면 다시 돌아올 수 없습니다. 현재 덱을 섞고 '+(finale?'최종전':corridor?'별의 회랑':waterways?'수로도시':snow?'설원':sky?'하늘섬':'항구')+' 첫 전투를 시작합니다.',postBoss?'다음 지역으로':'전투 시작',()=>transaction('LEAVE_SHOP',{})),'primary',{id:'leave-shop'}))));
  const background=sceneBackdrop(root,'shop','background',{full:true,next:nextVisualSceneForRun(state)});
  const viewportCleanup=shopViewport(root.querySelector('.shop-page')),dragCleanup=bindRuneDrag(root.querySelector('.shop-equipped-grid')??root,orderRunes,{enabled:()=>!pending});
  return()=>{background?.cleanup();viewportCleanup();dragCleanup();};
}
