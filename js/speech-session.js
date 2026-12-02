import {AudioCapture,VoiceActivityDetection} from './audio-capture.js';
import {SpeechEngine,CommandMatcher} from './speech-engine.js';
export class SpeechSession{
 constructor({speaking=()=>false,onStatus=()=>{}}={}){
  this.capture=new AudioCapture();this.engine=new SpeechEngine();this.speaking=speaking;this.onStatus=onStatus;this.state='off';this.epoch=0;
  this.metrics={attempts:0,commands:0,uncertain:0,confirmed:0,falseTriggers:0,missed:0,lastCommand:'',latencyMs:null,startupMs:null,level:0};
  this.interrupt=()=>this.stop();
  this.voice=e=>{if(e.detail.active)this.stop();};
  window.addEventListener('matvey:speech',this.voice);window.addEventListener('matvey:mic-interrupted',this.interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop(true);});window.addEventListener('pagehide',()=>this.stop(true));
 }
 status(value,message){this.state=value;this.onStatus({state:value,message,metrics:{...this.metrics},capture:this.capture.state,engine:this.engine.state});}
 async start({mode,commands,onResult,allowed=()=>true}){
  this.stop();const token=this.epoch,matcher=new CommandMatcher(commands);this.status('preparing','Готовим микрофон…');
  if(this.speaking()||document.hidden)return this.status('off','Сначала послушаем подсказку.');
  let vad=new VoiceActivityDetection(),utteranceEndedAt=0,lastActivityAt=0,handled=false;
  const deliver=result=>{
   if(token!==this.epoch||handled||!allowed()||this.speaking()||document.hidden)return;
   handled=true;clearTimeout(this.finalTimer);this.capture.stop();this.engine.stop();
   if(result.type==='command'){this.metrics.commands++;this.metrics.lastCommand=result.text;}
   if(result.type==='attempt')this.metrics.attempts++;
   if(result.type==='uncertain')this.metrics.uncertain++;
   this.metrics.latencyMs=utteranceEndedAt?Math.round(performance.now()-utteranceEndedAt):0;
   this.status('off',result.type==='command'?'Распознана ожидаемая команда':result.type==='attempt'?'Обнаружена звуковая попытка. Слово не распознавалось.':'Не удалось уверенно определить команду. Можно нажать кнопку.');
   onResult(result);
  };
  try{
   if(mode==='command'){await this.engine.load();this.metrics.startupMs=this.engine.startupMs;if(token!==this.epoch)return;}
   const started=await this.capture.start(frame=>{
    if(token!==this.epoch||handled||this.speaking()||!allowed()){this.stop();return;}
    const activity=vad.update(frame);this.metrics.level=frame.rms;if(activity.type==='activity')lastActivityAt=performance.now();
    if(mode==='command'&&activity.type!=='warmup')this.engine.accept(frame.samples,frame.rate);
    if(activity.type==='attempt'){
     utteranceEndedAt=lastActivityAt||performance.now();
     if(mode==='attempt')deliver({type:'attempt',speechMs:activity.speechMs});
     else{this.engine.finish();this.finalTimer=setTimeout(()=>deliver({type:'uncertain',reason:'timeout'}),3000);}
    }else if(activity.type==='uncertain')deliver({type:'uncertain',reason:'long-sound'});
    this.onStatus({state:this.state,metrics:{...this.metrics},capture:this.capture.state,engine:this.engine.state});
   });
   if(token!==this.epoch||!started)return;
   if(mode==='command'){
    this.engine.configure(commands,this.capture.context.sampleRate);
    this.engine.onResult=result=>{if(token===this.epoch&&vad.activeMs>=180){utteranceEndedAt=utteranceEndedAt||lastActivityAt||performance.now();deliver(matcher.match(result.text,result.result,{speechMs:vad.activeMs}));}};
    this.engine.onError=error=>deliver({type:'uncertain',reason:error.message});
   }
   this.status('listening',mode==='attempt'?'Слушаем звуковую попытку — слово не проверяется.':'Слушаем ожидаемое слово.');
  }catch(error){
   if(token!==this.epoch)return;this.capture.stop();this.engine.stop();
   this.status('error',error.name==='NotAllowedError'?'Микрофон не разрешён. Можно играть касанием.':error.message);
   onResult({type:'unavailable',reason:error.message});
  }
 }
 stop(releaseModel=false){this.epoch++;clearTimeout(this.finalTimer);this.capture.stop();this.engine.stop();if(releaseModel||this.engine.state==='loading')this.engine.dispose();this.status('off','Микрофон выключен');}
}
