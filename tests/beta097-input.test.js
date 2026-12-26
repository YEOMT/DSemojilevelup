import test from 'node:test';
import assert from 'node:assert/strict';
import {installInputGuard} from '../src/ui/inputGuard.js';

test('097 input: a late touch click cannot consume a different pointer or the next reuse of that ID',()=>{
 const doc=new EventTarget(),win=new EventTarget(),guard=installInputGuard(doc,win);
 const control={isConnected:true,closest(s){return s.startsWith('#app')||s.startsWith('button')?this:null;}};
 const fire=(type,pointerId,pointerType='touch',clientX=42)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{pointerId,pointerType,detail:1,button:0,clientX,clientY:500});
  Object.defineProperty(event,'target',{value:control});
  doc.dispatchEvent(event);
  return event.defaultPrevented;
 };
 try{
  fire('pointerdown',2);
  fire('pointerup',2);
  guard.suppress(2);
  assert.equal(fire('click',19,'mouse',100),false);
  assert.equal(fire('click',1,'mouse'),true);
  fire('pointerdown',1,'mouse');fire('pointerup',1,'mouse');
  assert.equal(fire('click',1,'mouse'),false);
  fire('pointerdown',3);
  fire('pointerup',3);
  assert.equal(fire('click',2),true);
  assert.equal(fire('click',3),false);
  fire('pointerdown',2);
  fire('pointerup',2);
  assert.equal(fire('click',2),false);
 }finally{guard.dispose();}
});
