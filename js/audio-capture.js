export class AudioCapture{
 constructor(){this.stream=null;this.context=null;this.node=null;this.source=null;this.sink=null;this.epoch=0;this.state='off';}
 async start(onFrame){
  this.stop();const token=this.epoch;this.state='requesting';
  if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)throw Error('Микрофон с AudioWorklet недоступен. Используйте касание.');
  const Context=window.AudioContext||window.webkitAudioContext;
  const context=new Context();this.context=context;
  try{
   await context.resume();
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   if(token!==this.epoch){stream.getTracks().forEach(t=>t.stop());context.close().catch(()=>{});return false;}
   this.stream=stream;await context.audioWorklet.addModule(new URL('js/speech-worklet-v17.js',document.baseURI).href);
   if(token!==this.epoch)return false;
   const node=new AudioWorkletNode(context,'matvey-capture');this.node=node;this.source=context.createMediaStreamSource(stream);this.sink=context.createGain();this.sink.gain.value=0;
   node.port.onmessage=e=>{if(token===this.epoch)onFrame(e.data);};
   this.source.connect(node);node.connect(this.sink);this.sink.connect(context.destination);this.state='listening';
   context.onstatechange=()=>{if(token===this.epoch&&['suspended','interrupted','closed'].includes(context.state)){this.stop();window.dispatchEvent(new CustomEvent('matvey:mic-interrupted'));}};
   return true;
  }catch(error){if(token===this.epoch)this.stop();else context.close().catch(()=>{});throw error;}
 }
 stop(){this.epoch++;if(this.node){this.node.port.onmessage=null;this.node.port.close();this.node.disconnect();}this.source?.disconnect();this.sink?.disconnect();this.stream?.getTracks().forEach(t=>t.stop());if(this.context){this.context.onstatechange=null;this.context.close().catch(()=>{});}this.node=this.source=this.sink=this.stream=this.context=null;this.state='off';}
}
export class VoiceActivityDetection{
 constructor(){this.started=0;this.activeMs=0;this.silenceMs=0;this.noise=.003;this.frames=0;this.ended=false;}
 update({rms,zcr=0,samples,rate}){
  if(this.ended)return {type:'none'};
  const ms=samples.length/rate*1000;this.frames+=ms;
  if(this.frames<300){this.noise=Math.min(.025,Math.max(this.noise,rms*.7));return {type:'warmup'};}
  const threshold=Math.max(.012,this.noise*3);
  const activity=rms>threshold&&zcr>.008&&zcr<.45;
  if(activity){this.activeMs+=ms;this.silenceMs=0;}else{this.silenceMs+=ms;if(this.activeMs===0)this.noise=this.noise*.96+Math.min(rms,.02)*.04;}
  if(this.activeMs>=180&&this.silenceMs>=550){this.ended=true;return {type:'attempt',speechMs:this.activeMs};}
  if(this.activeMs>6000){this.ended=true;return {type:'uncertain',speechMs:this.activeMs};}
  return {type:activity?'activity':'quiet',speechMs:this.activeMs};
 }
}
