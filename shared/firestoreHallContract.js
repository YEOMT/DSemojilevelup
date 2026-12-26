// Firestore public data is deliberately smaller than local run/attack records.
import {HALL_CURRENT_RULESET,DIFFICULTY_RULESETS} from './hallLocalContract.js';
export const HALL_BOARD_PATH='syntaxAtlasHall/board';
export const HALL_CUT_PATH='syntaxAtlasHall/cut';
export function hallPaths(rulesetId=HALL_CURRENT_RULESET){
 if(rulesetId===HALL_CURRENT_RULESET)return {board:HALL_BOARD_PATH,cut:HALL_CUT_PATH};
 const index=DIFFICULTY_RULESETS.indexOf(rulesetId);
 if(index<0)throw Error('지원하지 않는 명예의 전당입니다.');
 const collection='syntaxAtlasHallD'+(index+1);
 return {board:collection+'/board',cut:collection+'/cut'};
}
export const FIRESTORE_HALL_SCHEMA=1;
export const FIRESTORE_HALL_LIMIT=50;
const plain=value=>value&&Object.getPrototypeOf(value)===Object.prototype;
const exact=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&Object.keys(value).every(key=>keys.includes(key));
const integer=(value,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const nonempty=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
const candidateKeys=['displayName','clearedBattles','bestDamage'];
const rowKeys=['uid',...candidateKeys,'acceptedOrder'];
export function validateFirestoreHallCandidate(candidate){
 if(!exact(candidate,candidateKeys)||!nonempty(candidate.displayName,30)||!integer(candidate.clearedBattles,0,50)||!integer(candidate.bestDamage,0))throw Error('잘못된 공용 랭킹 후보입니다.');
 return true;
}
export function validateFirestoreHallRow(row){
 if(!exact(row,rowKeys)||!nonempty(row.uid,128)||!integer(row.acceptedOrder,1))throw Error('잘못된 공용 랭킹 행입니다.');
 validateFirestoreHallCandidate({displayName:row.displayName,clearedBattles:row.clearedBattles,bestDamage:row.bestDamage});return true;
}
/** Incomplete runs with equal progress tie, regardless of single-attack power. */
export function firestoreHallScoreComparison(a,b){return b.clearedBattles-a.clearedBattles||(a.clearedBattles===50&&b.clearedBattles===50?b.bestDamage-a.bestDamage:0);}
export const compareFirestoreHallScores=firestoreHallScoreComparison;
export function compareFirestoreHallRows(a,b){return firestoreHallScoreComparison(a,b)||a.acceptedOrder-b.acceptedOrder||(a.uid<b.uid?-1:a.uid>b.uid?1:0);}
export function validateFirestoreHallBoard(board){
 if(!exact(board,['schemaVersion','revision','rows','order','insertedIndex'])||board.schemaVersion!==FIRESTORE_HALL_SCHEMA||!integer(board.revision,1)||!plain(board.rows)||!Array.isArray(board.order)||!integer(board.insertedIndex,0,49))throw Error('잘못된 공용 랭킹 문서입니다.');
 const rows=Object.values(board.rows),order=board.order;
 if(!rows.length||rows.length>50||order.length!==rows.length||new Set(order).size!==rows.length||board.insertedIndex>=rows.length)throw Error('공용 랭킹 크기가 잘못되었습니다.');
 for(const row of rows){validateFirestoreHallRow(row);if(board.rows[row.uid]!==row||row.acceptedOrder>board.revision)throw Error('공용 랭킹 식별자가 잘못되었습니다.');}
 if(new Set(rows.map(row=>row.acceptedOrder)).size!==rows.length||order.some(uid=>!Object.hasOwn(board.rows,uid))||order.some((uid,index)=>index>0&&compareFirestoreHallRows(board.rows[order[index-1]],board.rows[uid])>0))throw Error('공용 랭킹 정렬이 잘못되었습니다.');
 return true;
}
export function firestoreHallCut(board){
 validateFirestoreHallBoard(board);const last=board.rows[board.order.at(-1)];
 return {schemaVersion:FIRESTORE_HALL_SCHEMA,revision:board.revision,count:board.order.length,uid:last.uid,clearedBattles:last.clearedBattles,bestDamage:last.bestDamage,acceptedOrder:last.acceptedOrder};
}
export function validateFirestoreHallCut(cut){
 if(!exact(cut,['schemaVersion','revision','count','uid','clearedBattles','bestDamage','acceptedOrder'])||cut.schemaVersion!==FIRESTORE_HALL_SCHEMA||!integer(cut.revision,1)||!integer(cut.count,1,50)||!nonempty(cut.uid,128)||!integer(cut.clearedBattles,0,50)||!integer(cut.bestDamage,0)||!integer(cut.acceptedOrder,1)||cut.acceptedOrder>cut.revision)throw Error('잘못된 공용 랭킹 컷입니다.');return true;
}
export function qualifiesFirestoreHallCut(candidate,cut){
 validateFirestoreHallCandidate(candidate);if(cut===null||cut===undefined)return true;validateFirestoreHallCut(cut);
 return cut.count<FIRESTORE_HALL_LIMIT||firestoreHallScoreComparison(candidate,cut)<0;
}
/** No-op for ties/lower results. Caller must re-run this within the transaction. */
export function makeFirestoreHallUpdate(current,candidate,uid){
 validateFirestoreHallCandidate(candidate);if(!nonempty(uid,128))throw Error('익명 인증이 필요합니다.');if(current!==null&&current!==undefined)validateFirestoreHallBoard(current);
 const previous=current??null,old=previous&&Object.hasOwn(previous.rows,uid)?previous.rows[uid]:null;
 if(old&&firestoreHallScoreComparison(candidate,old)>=0)return {status:'KEPT',board:previous,cut:firestoreHallCut(previous),record:old,changed:false};
 const revision=(previous?.revision??0)+1;if(!integer(revision,1))throw Error('랭킹 갱신 한도입니다.');
 const record={uid,...candidate,acceptedOrder:revision};
 const ordered=[...Object.values(previous?.rows??{}).filter(row=>row.uid!==uid),record].sort(compareFirestoreHallRows).slice(0,FIRESTORE_HALL_LIMIT);
 const insertedIndex=ordered.findIndex(row=>row.uid===uid);
 if(insertedIndex<0)return {status:'OUTSIDE_TOP50',board:previous,cut:firestoreHallCut(previous),record:null,changed:false};
 const board={schemaVersion:FIRESTORE_HALL_SCHEMA,revision,rows:Object.fromEntries(ordered.map(row=>[row.uid,row])),order:ordered.map(row=>row.uid),insertedIndex};
 return {status:'REGISTERED',board,cut:firestoreHallCut(board),record,changed:true};
}
