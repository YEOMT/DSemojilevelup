import {starterDeckById} from '../data/starterDecks.js';
import {assetUrl} from '../services/assets.js';
import {el} from './dom.js';

// The six transparent 512 × 512 cells share one decode, including the card back.
const atlas=assetUrl('starter',{starter:'assets/lobby/deck-emblems.png'});
const cells={traveler:'0% 0%',herald:'50% 0%',editor:'100% 0%',collector:'0% 100%',storyteller:'50% 100%',back:'100% 100%'};
let sheet;
export function warmStarterArt(){
  if(sheet)return;
  const image=new Image();
  sheet=image;
  image.onerror=()=>{document.documentElement.dataset.starterArt='missing';sheet=null;};
  image.onload=()=>{delete document.documentElement.dataset.starterArt;};
  image.src=atlas;
  image.decode?.().catch(()=>{});
}

export function emblem(id){
  return el('span',{class:'starter-emblem','aria-hidden':'true',dataset:{emblem:id},
    style:`background-image:url("${atlas}");background-position:${cells[id]}`});
}

export function mysteryEmblem(){
  return el('span',{class:'starter-mystery','aria-hidden':'true',text:'??'});
}

// Ranking and save lists can contain other players' decks. Mask only the
// display for this viewer. Never replace the ID on the underlying record.
export function starterBadge(id,viewer=null){
  const deck=starterDeckById(id);
  if(deck&&deck.id!=='traveler'&&!viewer?.unlockedStarterDeckIds?.includes(deck.id)){
    return el('span',{class:'starter-badge',title:'잠긴 시작 덱',dataset:{starterDeck:'locked'}},
      mysteryEmblem(),'??');
  }
  return el('span',{class:'starter-badge',title:'시작 덱',dataset:{starterDeck:deck?.id??'legacy'}},
    deck&&emblem(deck.id),deck?.name??'기존');
}

export function runBadge(run,viewer){
  const {difficulty,starterDeckId,character}=run.config??{};
  return el('span',{class:'starter-run'},[1,2].includes(difficulty)&&'난이도 '+difficulty+' · ',
    starterBadge(starterDeckId??(character==='traveler'?'traveler':null),viewer));
}
