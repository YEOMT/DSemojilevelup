// Restore the policy on the pre-battle snapshot only, before any enemy, RNG
// or damage exists. The 095 assertions intentionally exercise archived rules.
import {RunController} from '../../src/game/runController.js';
import {as098} from './pre-beta.js';
export function as095(s){
  as098(s);
  if(s.combat)throw Error('Use an unopened expedition');
  s.gradingPolicy=s.contentManifest.gradingPolicy='grading.095.v1';
  for(const entry of [s.config,s.contentManifest]){
    entry.bossPolicy='boss.095.v1';
    delete entry.starterDeckId;
    delete entry.starterDeckPolicy;
  }
  for(const key of ['starterDeckId','starterDeckPolicy','starterCursor'])delete s.generationTrace[key];
  if(s.tutorialSession?.parked)delete s.tutorialSession.parked.runes;
  return s;
}
export class Legacy095 extends RunController{
  dispatch(command){
    const result=super.dispatch(command);
    if(command.type==='NEW_RUN'&&result.ok)this._commit(as095(this.getState()));
    return result;
  }
}
