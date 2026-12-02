// Runs on the audio rendering thread. No storage, network, or speaker output.
class MatveyCapture extends AudioWorkletProcessor{
 constructor(){super();this.blocks=[];this.size=0;this.volume=0;this.frames=0;}
 process(inputs,outputs){
  const channels=inputs[0];if(!channels?.length)return true;
  const mono=new Float32Array(channels[0].length);
  for(const channel of channels)for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/channels.length;
  this.blocks.push(mono);this.size+=mono.length;
  if(this.size>=2048){
   const samples=new Float32Array(this.size);let offset=0,sum=0,peak=0,crossings=0,prev=0;
   for(const block of this.blocks){samples.set(block,offset);offset+=block.length;}
   for(const value of samples){sum+=value*value;peak=Math.max(peak,Math.abs(value));if(value*prev<0)crossings++;prev=value;}
   this.port.postMessage({samples,rms:Math.sqrt(sum/samples.length),peak,zcr:crossings/samples.length,rate:sampleRate},[samples.buffer]);this.blocks=[];this.size=0;
  }
  return true;
 }
}
registerProcessor('matvey-capture',MatveyCapture);
