import test from 'node:test';
import assert from 'node:assert/strict';
import {golemRemovalHint} from '../src/ui/servicePicker.js';

test('only preview the last will after the one-off grant and before the time golem',()=>{
  const s={progress:{stageId:'stage.03',battleNumber:10},entryGrants:{'stage.03':{applied:true}},
    cardInstances:{a:{cardDefId:'card.will',polishLevel:1},b:{cardDefId:'card.will'},c:{cardDefId:'card.be'}},
    activeCardIds:['a','c']};
  const before=structuredClone(s);
  assert.match(golemRemovalHint(s,'a'),/마지막 will.*미래 코어/);
  assert.deepEqual(s,before);
  for(const id of ['b','c'])assert.equal(golemRemovalHint(s,id),'');
  assert.equal(golemRemovalHint({...s,activeCardIds:['a','b','c']},'a'),'');
  assert.equal(golemRemovalHint({...s,entryGrants:{}},'a'),'');
  for(const battleNumber of [7,12,13])assert.equal(golemRemovalHint({...s,progress:{...s.progress,battleNumber}},'a'),'');
});
