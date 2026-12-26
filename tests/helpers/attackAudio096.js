// Extra capture run only. A silent parallel branch reads the existing SFX
// manager, never the microphone. Each event has an isolated onset detector.
// The mixed limiter tap independently samples the actual output signal.
export async function mountSoundProbe({record=false}={}){
 const audio=q.probeManager,c=audio.context;
 const script=`class Probe extends AudioWorkletProcessor{
  process(inputs){
   const samples=inputs[0]?.[0];
   if(!samples)return true;
   let peak=0,power=0,first=-1;
   for(let i=0;i<samples.length;i++){
    const v=Math.abs(samples[i]);
    if(v>.0005&&first<0)first=i;
    peak=Math.max(peak,v);power+=v*v;
   }
   if(first>=0)this.port.postMessage([(currentFrame+first)/sampleRate,peak,Math.sqrt(power/samples.length)]);
   return true;
  }
 }
 registerProcessor('probe',Probe);`;
 const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
 try{await c.audioWorklet.addModule(url);}finally{URL.revokeObjectURL(url);}
 const taps=[],samples=[];
 function tap(sources,read){
  const n=new AudioWorkletNode(c,'probe',{numberOfInputs:1,numberOfOutputs:1});
  n.port.onmessage=e=>read(e.data);
  for(const source of sources)source.connect(n);
  n.connect(c.destination);
  taps.push(()=>{
   for(const source of sources){
    try{source.disconnect(n);}
    catch(e){if(e.name!=='InvalidAccessError')throw e;} // Voice already stopped.
   }
   n.disconnect();n.port.close();
  });
 }
 const bus=audio.limiter??audio.master;
 tap([bus],s=>samples.push(s.map(n=>+n.toFixed(6))));
 let movie;
 if(record){
  const screen=document.createElement('canvas');
  screen.width=innerWidth;screen.height=innerHeight;
  const gfx=screen.getContext('2d',{alpha:false});
  const stream=screen.captureStream(0);
  const [video]=stream.getVideoTracks();
  const sink=c.createMediaStreamDestination();
  bus.connect(sink);stream.addTrack(sink.stream.getAudioTracks()[0]);
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:3000000});
  const chunks=[];
  recorder.ondataavailable=e=>chunks.push(e.data);
  movie=new Promise(resolve=>{recorder.onstop=async()=>{
   const blob=new Blob(chunks,{type:recorder.mimeType});
   const reader=new FileReader();
   // The codecs list in the MIME type itself contains a comma.
   reader.onload=()=>resolve(reader.result.slice(reader.result.lastIndexOf(',')+1));
   reader.readAsDataURL(blob);
  };});
  q.draw=async jpeg=>{
   const img=new Image();img.src='data:image/jpeg;base64,'+jpeg;
   await img.decode();gfx.drawImage(img,0,0,screen.width,screen.height);video.requestFrame();
  };
  q.record=()=>recorder.start(250);
  q.stop=()=>{recorder.stop();return movie;};
 }
 q.audioProbe={
  track(row,voices){
   tap(voices.map(v=>v.gain),([t,peak])=>{
    row.onset??=t;
    row.peak=Math.max(peak,row.peak??0);
   });
  },
  async finish(){
   await new Promise(resolve=>setTimeout(resolve,180));
   for(const fn of taps)fn();
   return {rate:c.sampleRate,baseLatency:c.baseLatency,outputLatency:c.outputLatency,samples};
  }
 };
}
