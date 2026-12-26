// Real Firestore Rules emulator checks. This script cannot target production.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {DIFFICULTY_RULESETS} from '../shared/hallLocalContract.js';
import {hallPaths,makeFirestoreHallUpdate,firestoreHallCut,compareFirestoreHallRows,HALL_BOARD_PATH,HALL_CUT_PATH} from '../shared/firestoreHallContract.js';
import {createFirestoreHallTransport} from '../src/services/firestoreHallTransport.js';

const host=process.env.FIRESTORE_EMULATOR_HOST;
if(!host||! /^(127\.0\.0\.1|localhost):\d+$/.test(host))throw Error('A loopback FIRESTORE_EMULATOR_HOST is required; production is forbidden.');
const projectId=process.env.HALL_RULES_PROJECT||'demo-syntax-atlas';
if(!projectId.startsWith('demo-'))throw Error('Use a demo- emulator project only.');
if(!process.env.FIREBASE_TEST_TOOLS_ROOT)throw Error('FIREBASE_TEST_TOOLS_ROOT must point to the isolated local emulator tools.');
const requireTools=createRequire(resolve(process.env.FIREBASE_TEST_TOOLS_ROOT,'package.json'));
const {initializeTestEnvironment,assertFails,assertSucceeds}=requireTools('@firebase/rules-unit-testing');
const firestoreSDK=requireTools('firebase/firestore');
const {doc,getDoc,setDoc,deleteDoc,collection,getDocs,writeBatch,runTransaction}=firestoreSDK;
const [hostname,port]=host.split(':');
if(process.argv.slice(2).some(arg=>arg!=='--with-soccer'))throw Error('Only --with-soccer is supported.');
// The old --with-soccer argument is still accepted. Both invocations now
// exercise the same deployable file, including the full classroom regression suite.
const config=JSON.parse(readFileSync(new URL('../firebase.json',import.meta.url),'utf8'));
const ruleset=config.firestore.rules;
assert.equal(ruleset,'firebase/firestore.rules');
const rules=readFileSync(new URL('../'+ruleset,import.meta.url),'utf8');
const sha256=createHash('sha256').update(rules).digest('hex');
const environment=await initializeTestEnvironment({projectId,firestore:{host:hostname,port:Number(port),rules}});
const results=[];
const candidate=(progress,power=100,name='Player')=>({displayName:name,clearedBattles:progress,bestDamage:power});
const dbFor=(uid,provider='anonymous')=>environment.authenticatedContext(uid,{firebase:{sign_in_provider:provider}}).firestore();
const refs=db=>({board:doc(db,HALL_BOARD_PATH),cut:doc(db,HALL_CUT_PATH)});
async function read(db){const r=refs(db);return (await getDoc(r.board)).data();}
async function submit(uid,value){
 const db=dbFor(uid),r=refs(db);
 return runTransaction(db,async tx=>{
  const snapshot=await tx.get(r.board),cutSnapshot=await tx.get(r.cut);
  const board=snapshot.exists()?snapshot.data():null;
  if(board)assert.deepEqual(cutSnapshot.data(),firestoreHallCut(board));else assert.equal(cutSnapshot.exists(),false);
  const update=makeFirestoreHallUpdate(board,value,uid);
  if(update.changed){tx.set(r.board,update.board);tx.set(r.cut,update.cut);}return update;
 });
}
function direct(db,board,cut=firestoreHallCut(board)){const r=refs(db),batch=writeBatch(db);batch.set(r.board,board);batch.set(r.cut,cut);return batch.commit();}
function submitClient(uid,value){
 // The Rules context carries its mock token/loopback binding on this instance.
 // Do not reacquire a default database from the app and lose that test binding.
 const db=dbFor(uid),transport=createFirestoreHallTransport({enabled:true,auth:{configured:true,getClient:async()=>({uid,app:db.app})},loadFirestore:async()=>({...firestoreSDK,getFirestore:()=>db})});
 return transport.submit(value,{expectedUid:uid,shouldContinue:()=>true});
}
async function flow(name,callback){await environment.clearFirestore();const start=Date.now();await callback();results.push({name,status:'PASS',durationMs:Date.now()-start});console.log('PASS '+name);}

try{
 await flow('A: anonymous-only bootstrap and fixed paths',async()=>{
  const first=makeFirestoreHallUpdate(null,candidate(1),'a'),a=dbFor('a');
  await assertFails(direct(environment.unauthenticatedContext().firestore(),first.board));
  await assertFails(direct(dbFor('a','password'),first.board));
  await assertFails(direct(dbFor('other'),first.board));
  await assertFails(setDoc(refs(a).board,first.board));await assertFails(setDoc(refs(a).cut,first.cut));
  await assertSucceeds(direct(a,first.board));
  await assertSucceeds(getDoc(refs(a).board));await assertSucceeds(getDoc(refs(a).cut));
  await assertFails(getDoc(refs(environment.unauthenticatedContext().firestore()).board));
  await assertFails(getDoc(refs(dbFor('a','password')).cut));
  await assertFails(getDocs(collection(a,'syntaxAtlasHall')));await assertFails(setDoc(doc(a,'syntaxAtlasHall','other'),{}));
  await assertFails(deleteDoc(refs(a).board));await assertFails(deleteDoc(refs(a).cut));
  assert.deepEqual((await read(a)).order,['a']);
 });
 await flow('B: same UID best, progress priority, final-clear-only power and idempotent ties',async()=>{
  await submit('a',candidate(20,100));let board=await read(dbFor('a'));
  assert.equal((await submit('a',candidate(19,999999))).changed,false);
  assert.equal((await submit('a',candidate(20,999999))).changed,false);assert.deepEqual(await read(dbFor('a')),board);
  const forged=structuredClone(board);forged.revision++;forged.rows.a.bestDamage++;forged.rows.a.acceptedOrder=forged.revision;
  await assertFails(direct(dbFor('a'),forged));
  await submit('a',candidate(21,1));await submit('b',candidate(21,999999));assert.deepEqual((await read(dbFor('b'))).order,['a','b']);
  await submit('b',candidate(50,1));await submit('a',candidate(50,2));board=await read(dbFor('a'));assert.deepEqual(board.order,['a','b']);
  assert.equal((await submit('a',candidate(50,2,'Other name'))).changed,false);assert.deepEqual(await read(dbFor('a')),board);
  assert.deepEqual(Object.keys(board.rows.a).sort(),['acceptedOrder','bestDamage','clearedBattles','displayName','uid']);
 });
 await flow('C: real fifty-row Rules path and correct fifty-first eviction',async()=>{
  for(let n=1;n<=50;n++)await submit('u'+n,candidate(50,100+n));
  let board=await read(dbFor('u1'));assert.equal(board.order.length,50);assert.equal(Object.keys(board.rows).length,50);
  assert.equal((await submit('outsider',candidate(49,999999))).changed,false);
  assert.equal((await submit('outsider',candidate(50,101))).changed,false);
  await submit('outsider',candidate(50,102));board=await read(dbFor('outsider'));assert.equal(board.order.length,50);assert.equal(board.rows.u1,undefined);assert.equal(board.order.at(-1),'outsider');
  assert.equal((await submit('u1',candidate(50,101))).changed,false);
  const next=makeFirestoreHallUpdate(board,candidate(50,999),'intruder');
  const wrong=structuredClone(next.board);wrong.rows.outsider=board.rows.outsider;delete wrong.rows.u3;wrong.order=Object.values(wrong.rows).sort(compareFirestoreHallRows).map(row=>row.uid);
  await assertFails(direct(dbFor('intruder'),wrong));
  const tooMany=structuredClone(next.board);tooMany.rows.outsider=board.rows.outsider;tooMany.order.push('outsider');await assertFails(direct(dbFor('intruder'),tooMany,{...next.cut,count:51}));
  assert.deepEqual(await read(dbFor('outsider')),board);
 });
 await flow('D: forged UID, foreign updates, reorder, duplicate, private data and invalid numbers denied',async()=>{
  await submit('a',candidate(10));await submit('b',candidate(20));await submit('c',candidate(30));
  const board=await read(dbFor('a')),valid=makeFirestoreHallUpdate(board,candidate(40),'a');
  const variants=[];
  let bad=structuredClone(valid.board);bad.rows.a.uid='b';variants.push(bad);
  bad=structuredClone(valid.board);bad.rows.b.displayName='Stolen';variants.push(bad);
  bad=structuredClone(valid.board);bad.order=['a','b','c'];variants.push(bad);
  bad=structuredClone(valid.board);bad.order=['a','a','b'];variants.push(bad);
  bad=structuredClone(valid.board);bad.insertedIndex=1;variants.push(bad);
  bad=structuredClone(valid.board);bad.rows.a.bestSentence='Do not upload';variants.push(bad);
  bad=structuredClone(valid.board);bad.rows.a.displayName='   ';variants.push(bad);
  for(const name of ['\u00a0','\u3000','\ufeff','😀'.repeat(16)]){bad=structuredClone(valid.board);bad.rows.a.displayName=name;variants.push(bad);}
  bad=structuredClone(valid.board);bad.rows.a.clearedBattles=51;variants.push(bad);
  bad=structuredClone(valid.board);bad.rows.a.bestDamage=1.5;variants.push(bad);
  bad=structuredClone(valid.board);bad.rows.a.bestDamage=-1;variants.push(bad);
  bad=structuredClone(valid.board);bad.rows.a.acceptedOrder=1;variants.push(bad);
  bad=structuredClone(valid.board);bad.revision--;variants.push(bad);
  for(const value of variants)await assertFails(direct(dbFor('a'),value,valid.cut));
  await assertFails(direct(dbFor('another'),valid.board,valid.cut));assert.deepEqual(await read(dbFor('a')),board);
  const unicode=structuredClone(valid.board);unicode.rows.a.displayName='😀'.repeat(15);await assertSucceeds(direct(dbFor('a'),unicode,valid.cut));
 });
 await flow('E: board/cut atomic coupling rejects partial writes and forged cutoff',async()=>{
  await submit('a',candidate(10));const board=await read(dbFor('a')),db=dbFor('b'),update=makeFirestoreHallUpdate(board,candidate(20),'b'),r=refs(db);
  await assertFails(setDoc(r.board,update.board));await assertFails(setDoc(r.cut,update.cut));
  await assertFails(direct(db,update.board,{...update.cut,count:50}));await assertFails(direct(db,update.board,{...update.cut,uid:'b'}));
  await assertFails(direct(db,update.board,{...update.cut,bestDamage:999}));
  await assertSucceeds(direct(db,update.board,update.cut));assert.deepEqual((await getDoc(r.cut)).data(),firestoreHallCut(await read(db)));
 });
 await flow('F: competing transactions retry against latest board and preserve Top50',async()=>{
  for(let n=1;n<=49;n++)await submit('u'+n,candidate(50,100+n));
  await Promise.all([submitClient('x',candidate(50,500)),submitClient('y',candidate(50,600))]);
  const board=await read(dbFor('x'));assert.equal(board.order.length,50);assert.equal(Object.keys(board.rows).length,50);assert.deepEqual(board.order.slice(0,2),['y','x']);assert.equal(board.rows.u1,undefined);
  await Promise.all([submitClient('x',candidate(50,700)),submitClient('x',candidate(50,800))]);
  const latest=await read(dbFor('x'));assert.equal(latest.rows.x.bestDamage,800);assert.equal(latest.order[0],'x');assert.equal(latest.order.length,50);
 });
 await flow('Separate difficulty boards and cuts, no cross-board substitution',async()=>{
  const db=dbFor('owner');
  for(const [i,rulesetId] of DIFFICULTY_RULESETS.entries()){
   const next=makeFirestoreHallUpdate(null,candidate(50,300+i),'owner');
   const {board,cut}=hallPaths(rulesetId);
   await assertFails(getDoc(doc(environment.unauthenticatedContext().firestore(),board)));
   const wrong=writeBatch(db);
   wrong.set(doc(db,board),next.board);
   wrong.set(doc(db,hallPaths(DIFFICULTY_RULESETS[1-i]).cut),next.cut);
   await assertFails(wrong.commit());
   await assertSucceeds(submitClient('owner',{...candidate(50,300+i),rulesetId}));
   await assertFails(deleteDoc(doc(db,board)));
   await assertFails(setDoc(doc(dbFor('other'),board),next.board));
   assert.deepEqual((await getDoc(doc(db,cut))).data(),next.cut);
  }
  await assertFails(getDoc(doc(db,'syntaxAtlasHallD3/board')));
  assert.equal(await read(db),undefined);
  for(const [i,id] of DIFFICULTY_RULESETS.entries())
    assert.equal((await getDoc(doc(db,hallPaths(id).board))).data().rows.owner.bestDamage,300+i);
 });
 await flow('096 deck tags: old clients, paired acceptance, strict metadata and stale joins',async()=>{
  const rulesetId=DIFFICULTY_RULESETS[0],{board,cut}=hallPaths(rulesetId);
  const labels='syntaxAtlasHallD1/decks',db=dbFor('a');
  const value=(damage,id)=>({...candidate(50,damage),rulesetId,...(id?{starterDeckId:id}:{})});
  await assertSucceeds(submitClient('a',value(100,'collector')));
  const old=await getDoc(doc(db,board));
  assert.deepEqual(old.data(),makeFirestoreHallUpdate(null,candidate(50,100),'a').board);
  assert.deepEqual((await getDoc(doc(db,cut))).data(),firestoreHallCut(old.data()));
  const current=async()=> (await getDoc(doc(db,labels))).data();
  const first=await current();
  assert.deepEqual(first,{schemaVersion:1,rows:{a:{acceptedOrder:1,starterDeckId:'collector'}}});
  await submitClient('a',value(100,'herald'));
  assert.deepEqual(await current(),first);
  await assertFails(setDoc(doc(db,labels),{schemaVersion:1,rows:{a:{acceptedOrder:1,starterDeckId:'editor'}}}));
  await assertFails(getDoc(doc(environment.unauthenticatedContext().firestore(),labels)));
  await assertFails(deleteDoc(doc(db,labels)));
  await assertFails(setDoc(doc(db,'syntaxAtlasHall/decks'),first));
  const b=dbFor('b'),newer=makeFirestoreHallUpdate(old.data(),candidate(50,200),'b');
  for(const change of [d=>d.schemaVersion++,d=>d.rows.a.starterDeckId='editor',d=>delete d.rows.a,
      d=>d.rows.b.acceptedOrder--,d=>d.rows.b.starterDeckId='bad',d=>d.rows.b.seed='leak',d=>d.other=1]){
   const next=structuredClone(first);
   next.rows.b={acceptedOrder:2,starterDeckId:'editor'};
   change(next);
   const tx=writeBatch(b);
   tx.set(doc(b,board),newer.board);tx.set(doc(b,cut),newer.cut);tx.set(doc(b,labels),next);
   await assertFails(tx.commit());
  }
  await assertSucceeds(submitClient('b',value(200,'editor')));
  const reader=createFirestoreHallTransport({enabled:true,auth:{configured:true,getClient:async()=>({uid:'a',app:db.app})},
   loadFirestore:async()=>({...firestoreSDK,getFirestore:()=>db})});
  const top=()=>reader.listTop({rulesetId});
  assert.deepEqual((await top()).map(x=>x.starterDeckId),['editor','collector']);
  await submitClient('a',value(300));
  assert.equal((await top())[0].starterDeckId,undefined);
  await submitClient('a',value(400,'herald'));
  assert.deepEqual((await top()).map(x=>x.starterDeckId),['herald','editor']);
 });
 const {testSoccerCoexistence}=await import('./firestore-soccer-coexistence.mjs');
 await testSoccerCoexistence({flow,environment,dbFor,firestoreSDK,assertFails,submitClient});
 const report={status:'PASS',ruleset,sha256,flows:results.length,projectId,results};
 console.log(JSON.stringify(report,null,2));
 if(process.env.HALL_RULES_RESULT){const path=resolve(process.env.HALL_RULES_RESULT);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(report,null,2)+'\n');}
}finally{await environment.cleanup();}
