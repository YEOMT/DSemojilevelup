import {createFirebaseAnonymousAuth} from './firebaseAnonymousAuth.js';
import {hallPaths,validateFirestoreHallCandidate,validateFirestoreHallBoard,validateFirestoreHallCut,makeFirestoreHallUpdate} from '../../shared/firestoreHallContract.js';
const failure=(code,message)=>Object.assign(Error(message),{code});
const proceed=check=>{if(check&&!check())throw failure('hall/cancelled','현재 장면에서는 랭킹 요청을 하지 않습니다.');};
// Deliberately project only three public fields. No sentence, run ID, save or attack receipt.
export const publicHallCandidate=candidate=>({displayName:candidate.displayName,clearedBattles:candidate.clearedBattles,bestDamage:candidate.bestDamage});

/** One-shot Firestore reads and bounded transactions; never installs a realtime subscription. */
export function createFirestoreHallTransport({enabled=import.meta.env?.VITE_HALL_FIRESTORE_ENABLED==='true',auth=createFirebaseAnonymousAuth(),loadFirestore=()=>import('firebase/firestore')}={}){
 const configured=Boolean(enabled&&auth.configured);let sdkPromise;
 const sdk=()=>sdkPromise??=(loadFirestore().catch(error=>{sdkPromise=null;throw error;}));
 function check(shouldContinue){if(!configured)throw failure('UNCONFIGURED','공용 명예의 전당 미연결');proceed(shouldContinue);}
 async function client({expectedUid,shouldContinue}={}){
  check(shouldContinue);const identity=await auth.getClient({expectedUid,shouldContinue});proceed(shouldContinue);
  const api=await sdk();proceed(shouldContinue);
  return {...identity,api,db:api.getFirestore(identity.app)};
 }
 return {configured,
  async getUid({shouldContinue}={}){check(shouldContinue);const uid=await auth.getUid({shouldContinue});proceed(shouldContinue);return uid;},
  async readCut({rulesetId,shouldContinue}={}){
   const {api,db}=await client({shouldContinue});proceed(shouldContinue);
   const snapshot=await api.getDocFromServer(api.doc(db,hallPaths(rulesetId).cut));proceed(shouldContinue);
   if(!snapshot.exists())return null;const cut=snapshot.data();validateFirestoreHallCut(cut);return cut;
  },
  async listTop({rulesetId,shouldContinue}={}){
   const {api,db}=await client({shouldContinue});proceed(shouldContinue);
   const snapshot=await api.getDocFromServer(api.doc(db,hallPaths(rulesetId).board));proceed(shouldContinue);
   if(!snapshot.exists())return [];const board=snapshot.data();validateFirestoreHallBoard(board);return board.order.map(uid=>board.rows[uid]);
  },
  async submit(candidate,{expectedUid,shouldContinue}={}){
   const compact=publicHallCandidate(candidate);validateFirestoreHallCandidate(compact);
   const {api,db,uid}=await client({expectedUid,shouldContinue});proceed(shouldContinue);
   const paths=hallPaths(candidate.rulesetId);
   const boardRef=api.doc(db,paths.board),cutRef=api.doc(db,paths.cut);
   let conflict=null;
   for(let attempt=0;attempt<3;attempt++){
    let observedRevision=null;
    try{return await api.runTransaction(db,async transaction=>{
    // Firestore may invoke this again after contention; recheck the current scene each time.
    proceed(shouldContinue);const boardSnapshot=await transaction.get(boardRef);proceed(shouldContinue);
    const cutSnapshot=await transaction.get(cutRef);proceed(shouldContinue);
    if(boardSnapshot.exists()!==cutSnapshot.exists())throw failure('hall/invalid-response','순위와 컷의 상태가 일치하지 않습니다.');
    const board=boardSnapshot.exists()?boardSnapshot.data():null;
    if(board){
     validateFirestoreHallBoard(board);const cut=cutSnapshot.data();validateFirestoreHallCut(cut);
     const tail=board.rows[board.order.at(-1)];
     if(cut.revision!==board.revision||cut.count!==board.order.length||cut.uid!==tail.uid||cut.clearedBattles!==tail.clearedBattles||cut.bestDamage!==tail.bestDamage||cut.acceptedOrder!==tail.acceptedOrder)throw failure('hall/invalid-response','순위와 컷의 상태가 일치하지 않습니다.');
    }
    observedRevision=board?.revision??0;
    // With getAfter-coupled documents a stale concurrent write can be denied by Rules
    // before its version precondition becomes ABORTED. Never treat denial as success:
    // proceed only when this fresh transaction actually observes a newer revision.
    if(conflict&&observedRevision<=conflict.revision)throw conflict.error;
    const result=makeFirestoreHallUpdate(board,compact,uid);proceed(shouldContinue);
    if(result.changed){transaction.set(boardRef,result.board);transaction.set(cutRef,result.cut);}
    return {status:result.status,record:result.record};
    },{maxAttempts:1});}catch(error){
     proceed(shouldContinue);
     if(!['permission-denied','aborted'].includes(error.code)||observedRevision===null||attempt===2||(conflict&&observedRevision<=conflict.revision))throw error;
     conflict={revision:observedRevision,error};
    }
   }
  },
 };
}
