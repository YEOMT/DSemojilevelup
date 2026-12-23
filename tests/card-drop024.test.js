import test from 'node:test';
import assert from 'node:assert/strict';
import {dropRows,sentenceDrop} from '../src/ui/cardDrop.js';
import {compactLayout} from '../src/ui/deviceLayout.js';

const cells=Array.from({length:24},(_,i)=>{
 const left=10+(i%12)*104,top=20+Math.floor(i/12)*110;
 return {left,right:left+100,top,bottom:top+95,id:'copy.'+i};
});
test('0.24 insertion excludes the moving ID before projecting across rendered lines',()=>{
 const rows=dropRows(cells,'copy.3');
 assert.equal(sentenceDrop(rows,0,60).index,0);
 assert.equal(sentenceDrop(rows,1400,118).index,11);
 assert.equal(sentenceDrop(rows,0,125).index,11);
 assert.equal(sentenceDrop(rows,1400,230).index,23);
 assert.equal(sentenceDrop(rows,60,170).mode,'INSERT');
 assert.equal(sentenceDrop([],500,20).index,0);
});
test('0.24 swaps require the middle of an actual face; gutters and edges insert',()=>{
 const rows=dropRows(cells);
 for(const [x,y,expected,index] of [[44,40,'INSERT',0],[46,40,'INSERT',0],[48,40,'INSERT',0],[72,40,'INSERT',1],[74,40,'INSERT',1],[76,40,'INSERT',1],[60,17,'INSERT',1],[60,119,'INSERT',1],[60,127,'INSERT',13]]){
  const hit=sentenceDrop(rows,x,y,{cross:true});
  assert.equal(hit.mode,expected);
  assert.equal(hit.index,index);
 }
 for(const x of [48,60,72])assert.equal(sentenceDrop(rows,x,50,{cross:true,armedId:'copy.0'}).mode,'SWAP');
 const previous=sentenceDrop(rows,50,50);
 assert.equal(sentenceDrop(rows,62,50,{previous}).index,0);
 assert.equal(sentenceDrop(rows,68,50,{previous}).index,1);
});
test('0.24 narrow/short camera classification has no pointer heuristic',()=>{
 for(const width of [1023,1024,1025,1796])for(const touchPoints of [0,5]){
  assert.equal(compactLayout({width,height:720,touchPoints}),width<1024);
  assert.ok(compactLayout({width,height:390,touchPoints}));
 }
});
