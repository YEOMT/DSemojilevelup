import {assetUrl} from '../services/assets.js';

const objects=['dual_seal','ember_scale','foresight_eye','frost_core','grimoire_closed','grimoire_open','rune_shackle','sky_link','surface_plate','thread_conditional','thread_participle','tide_veil','word_seal'];
const effects=['core_break','core_hit','time_dial','time_sweep'];
export const BOSS_ART=Object.freeze(Object.fromEntries([
  ...objects.map(key=>[key,`assets/boss/objects/${key}.png`]),
  ...effects.map(key=>[key,`assets/boss/effects/${key}.png`]),
]));

export function bossImage(key,className=''){
  const img=document.createElement('img');
  img.className=('boss-object-art '+className).trim();
  img.dataset.bossAsset=key;
  img.alt='';
  img.setAttribute('aria-hidden','true');
  img.draggable=false;
  img.style.pointerEvents='none';
  img.addEventListener('error',()=>{img.style.visibility='hidden';},{once:true});
  const src=assetUrl(key,BOSS_ART);
  if(src)img.src=src;
  return img;
}
