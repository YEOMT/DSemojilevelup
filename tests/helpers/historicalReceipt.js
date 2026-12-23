import {analyzeSentence} from '../../src/engine/grammar/index.js';

// Reconstruct an already confirmed pre-credit receipt with the original
// parser and scoring inputs. Never install these hooks in the application.
export function replayPreCredit(controller,registry){
 const resolve=controller.attackResolver;
 const legacy=({gradingPolicy,...snapshot})=>snapshot;
 controller.analyzer=s=>analyzeSentence(legacy(s),registry);
 controller.attackResolver=args=>resolve({...args,sentenceSnapshot:legacy(args.sentenceSnapshot)});
}
