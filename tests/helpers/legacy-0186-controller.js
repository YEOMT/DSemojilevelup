import {RunController as Current} from '../../src/game/runController.js';
import {CLAUSE014_VERSIONS} from '../../src/contracts.js';
import {generateStarterDeck} from '../../src/game/deck.js';
import {SHOP_FLOW_POLICY} from '../../src/game/shopFlow.js';
import {campaignCards} from '../../src/data/cardCatalog.js';

/** Only constructs pre-vocabulary-expansion test starts. Never migrates a loaded save. */
export function freeze0186Start(s){
 const deck=generateStarterDeck({...s.config,version:CLAUSE014_VERSIONS.generator});
 const target=s.tutorialSession?.parked??s;
 for(const key of ['activeCardIds','cardInstances','vocabulary','rng'])target[key]=structuredClone(deck[key]);
 if(target!==s)s.rng=structuredClone(deck.rng);
 s.generationTrace=structuredClone(deck.generationTrace);
 s.contentVersions=structuredClone(CLAUSE014_VERSIONS);
 delete s.vocabularyPolicy;delete s.contentManifest.vocabularyPolicy;
 // Original pre-0.19 fixtures predate the new-run-only 0.22 parse policy too.
 delete s.contentManifest.causativeBarePolicy;
 // Keep the historical grant-before-shop order and grammar policy in this fixture.
 delete s.contentManifest.languagePolish024;
 delete s.contentManifest.languageClassroom243;
 delete s.contentManifest.languageLink244;
 s.config.shopFlowPolicy=SHOP_FLOW_POLICY;
 s.contentManifest.cardDefIds=campaignCards(s.version).filter(c=>c.runtimeReady).map(c=>c.id);
 return s;
}
export class RunController extends Current {
 dispatch(command){const result=super.dispatch(command);if(command.type==='NEW_RUN'&&result.ok)this._state=freeze0186Start(this.getState());return result;}
}
