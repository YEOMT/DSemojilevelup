import {resolvePresentationRegion} from '../services/presentationRegion.js';
const themedVersions=new Set(['0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0']);
const phases=['surface','deep','universal'];
/** Read-only scene identity. A shop keeps its departure region; preparation
 * previews the next phase without starting a battle or consuming any RNG. */
export function presentationTheme(state){
  if(!themedVersions.has(state?.version))return null;
  const stage=resolvePresentationRegion(state);
  if(/^stage\.(0[1-9]|10)$/.test(stage??''))return {stage,phase:null};
  if(stage!=='stage.final')return null;
  const index=state?.progress?.roundIndex??0;
  const previewIndex=state.status==='BETWEEN_BATTLES'?index+1:index;
  const phase=state.status==='STAGE_INTRO'?'entry':state.status==='BETWEEN_BATTLES'?phases[previewIndex]:
    state.combat?.enemyState?.phaseId?.toLowerCase()??phases[index];
  return {stage,phase:['entry',...phases].includes(phase)?phase:'entry'};
}
/** Only changed attributes are written: same-scene rerenders never reset paint. */
export function applyStageTheme(state,document=globalThis.document){
  if(!document?.body)return;
  const theme=presentationTheme(state),data=document.body.dataset;
  for(const [key,value]of [['stageTheme',theme?.stage],['stagePhase',theme?.phase]]){
    if(value){if(data[key]!==value)data[key]=value;}
    else if(key in data)delete data[key];
  }
}
