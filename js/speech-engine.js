import {packStatus,resourceURL} from './resources.js';
import {normalizePhrase} from './local-voice.js';
let libraryLoading;
const loadLibrary=()=>libraryLoading||(libraryLoading=new Promise((resolve,reject)=>{
 const script=document.createElement('script');script.src=resourceURL('optional/speech/vosk-0.0.8.js');script.onload=resolve;script.onerror=()=>{libraryLoading=null;script.remove();reject(Error('Не удалось открыть локальную библиотеку'));};document.head.append(script);
}));
export class CommandMatcher{
 constructor(commands){this.commands=commands;}
 match(text,words=[],{speechMs=0}={}){
  const normalized=normalizePhrase(text),confidence=words.length?Math.min(...words.map(w=>Number(w.conf)||0)):0;
  if(speechMs<180||confidence<.7||!normalized)return {type:'uncertain',text:normalized,confidence};
  for(const entry of this.commands)if(entry.enabled!==false&&[entry.word,...(entry.forms||[]),...(entry.variants||[])].some(w=>normalizePhrase(w)===normalized))return {type:'command',id:entry.id,text:normalized,confidence};
  return {type:'uncertain',text:normalized,confidence};
 }
}
export class SpeechEngine{
 constructor(){this.model=null;this.recognizer=null;this.epoch=0;this.loading=null;this.cancelLoad=null;this.state='idle';this.startupMs=null;this.onResult=()=>{};this.onError=()=>{};}
 async load(){
  if(this.model?.ready)return;
  if(this.loading)return this.loading;
  const token=++this.epoch;this.state='loading';const start=performance.now();
  this.loading=(async()=>{
   if(!(await packStatus('speech')).complete)throw Error('Сначала загрузите речевой модуль в настройках родителей.');
   if(token!==this.epoch)throw Error('Загрузка отменена');
   await loadLibrary();if(token!==this.epoch)throw Error('Загрузка отменена');
   const model=new window.Vosk.Model(resourceURL('optional/speech/ru-small-0.22.tar.gz'),-1);this.model=model;
   await new Promise((resolve,reject)=>{
    let settled=false;const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);this.cancelLoad=null;fn(value);};
    const timer=setTimeout(()=>finish(reject,Error('Долгий запуск речевого модуля. Используйте касание.')),60000);
    this.cancelLoad=()=>finish(reject,Error('Загрузка отменена'));
    model.on('load',event=>event.result?finish(resolve):finish(reject,Error('Модель не загрузилась')));
    model.on('error',event=>finish(reject,Error(event.error||'Ошибка речевого модуля')));
   });
   if(token!==this.epoch)throw Error('Загрузка отменена');
   this.startupMs=performance.now()-start;this.state='ready';
  })().catch(error=>{if(token===this.epoch){this.releaseModel();this.state='error';}throw error;}).finally(()=>{if(token===this.epoch)this.loading=null;});
  return this.loading;
 }
 configure(commands,sampleRate){
  if(!this.model?.ready)throw Error('Модель не готова');
  this.recognizer?.remove();
  // Distractors + [unk] reduce forced matches. Confidence is not an assessment of pronunciation.
  const grammar=[...new Set([...commands.flatMap(c=>[c.word,...(c.forms||[]),...(c.variants||[])]),'нет','мама','папа','да','привет','[unk]'])];
  const recognizer=new this.model.KaldiRecognizer(sampleRate,JSON.stringify(grammar));this.recognizer=recognizer;recognizer.setWords(true);
  recognizer.on('result',event=>{if(this.recognizer===recognizer)this.onResult(event.result);});
  recognizer.on('error',event=>{if(this.recognizer===recognizer)this.onError(Error(event.error));});
 }
 accept(samples,rate){this.recognizer?.acceptWaveformFloat(samples,rate);}
 finish(){this.recognizer?.retrieveFinalResult();}
 stop(){this.recognizer?.remove();this.recognizer=null;}
 releaseModel(){
  const model=this.model;this.model=null;
  if(!model)return;
  // In pinned vosk-browser 0.0.8 Model.terminate only enqueues a message. During startup
  // its handler can run before the WASM model exists. End this dedicated Worker immediately.
  try{model.terminate();}finally{model.worker?.terminate();}
 }
 dispose(){this.epoch++;this.cancelLoad?.();this.cancelLoad=null;this.stop();this.releaseModel();this.loading=null;this.state='idle';}
}
