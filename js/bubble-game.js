import {SpeechSession} from './speech-session.js';
import {speechModel,vocabularyEntry} from './vocabulary.js';
import {packStatus} from './resources.js';
export function createBubbleGame({bridge,profile,bindTap}){
 const $=id=>document.getElementById(id);let active=false,paused=false,waiting=false,items=[],nextId=0,epoch=0,world=null,round=0,settleTimer=0;
 const session=new SpeechSession({speaking:()=>bridge().isSpeaking(),onStatus:detail=>{
  $('bubbleMic').textContent=detail.message||({listening:'Микрофон включён',off:'Микрофон выключен'}[detail.state]||'Подготовка…');
  $('bubbleMic').dataset.state=detail.state;window.dispatchEvent(new CustomEvent('matvey:speech-diagnostics',{detail}));
 }});
 const mode=()=>profile.read().bubbleMode||'touch';
 function controls(){
  $('bubbleMore').disabled=!waiting||paused;$('bubbleRetry').hidden=!waiting||mode()==='touch'||!profile.enabled('request.more');$('bubbleRetry').disabled=paused||bridge().isSpeaking();
  $('bubblePause').textContent=paused?'Продолжить':'Пауза';$('bubbleModeLabel').textContent={touch:'Игра касанием',attempt:'Звуковая попытка · без распознавания слова',command:'Локальная команда · эксперимент'}[mode()];
 }
 function render(){
  const host=$('bubbleTargets');host.replaceChildren();
  for(const item of items){const button=document.createElement('button');button.className='bubble-target';button.dataset.bubble=String(item.id);button.setAttribute('aria-label','Лопнуть пузырь');button.style.left=item.x*100+'%';button.style.top=item.y*100+'%';bindTap(button,()=>pop(item.id));host.append(button);}
  world?.set(items);$('bubbleRemaining').textContent=items.length?'Пузырей: '+items.length:'Пузыри закончились';controls();
 }
 function batch(source='touch'){
  if(!active||paused||!waiting&&round>0)return;
  epoch++;clearTimeout(settleTimer);session.stop();waiting=false;round++;profile.encounter('request.more');
  items=[[.25,.25],[.72,.35],[.36,.62],[.76,.75]].map(([x,y])=>({id:++nextId,x,y}));
  $('bubblePrompt').textContent=source==='command'?'Ещё пузыри!':source==='attempt'?'Слышу звуковую попытку — ещё пузыри!':'Лови пузыри!';render();
 }
 function pop(id){
  if(!active||paused||!items.some(i=>i.id===id))return;world?.pop(id);items=items.filter(i=>i.id!==id);bridge().tap();render();if(!items.length)ask();
 }
 async function ask(){
  waiting=true;const token=++epoch;
  const phrase=profile.enabled('request.more')?speechModel('request.more',profile.level('words')):'Пузыри закончились. Можно нажать кнопку.';
  $('bubblePrompt').textContent=phrase;controls();await bridge().say(phrase);
  if(token!==epoch||!active||paused)return;controls();
  if(mode()!=='touch'&&profile.enabled('request.more'))settleTimer=setTimeout(()=>{if(token===epoch)listen();},400);
 }
 async function listen(){
  if(!active||paused||!waiting||bridge().isSpeaking())return;session.stop();
  if(mode()==='touch'||!profile.enabled('request.more'))return;
  if(mode()==='command'&&!(await packStatus('speech')).complete){$('bubbleMic').textContent='Речевой модуль не загружен. Кнопка «Ещё пузыри» работает.';return;}
  const token=epoch;
  await session.start({mode:mode(),commands:[{id:'request.more',word:'ещё',forms:vocabularyEntry('request.more').commandForms,variants:profile.variants('request.more'),enabled:profile.enabled('request.more')}],allowed:()=>active&&!paused&&waiting&&token===epoch,
   onResult:result=>{
    if(!active||paused||token!==epoch||!waiting)return;
    if(result.type==='command'&&result.id==='request.more')batch('command');
    else if(result.type==='attempt')batch('attempt');
    else{$('bubblePrompt').textContent='Можно попробовать снова или нажать «Ещё пузыри».';controls();}
   }});
 }
 function pause(){if(!active)return;paused=true;epoch++;clearTimeout(settleTimer);bridge().stop();session.stop();controls();}
 function close(){if(!active)return;active=false;epoch++;clearTimeout(settleTimer);session.stop(true);world?.dispose();world=null;items=[];$('bubbleTargets').replaceChildren();}
 async function open(){
  close();active=true;paused=false;waiting=true;round=0;bridge().enter('bubScr');$('bubbleCanvas').dataset.renderer='2d';batch();const token=epoch;
  try{const {BubbleWorld}=await import('./bubble-scene.js');if(!active||epoch!==token)return;world=new BubbleWorld($('bubbleCanvas'),{onLost:()=>{$('bubbleCanvas').dataset.renderer='2d';world=null;}});world.set(items);}catch{$('bubbleCanvas').dataset.renderer='2d';}
 }
 bindTap($('bubbleMore'),()=>{if(waiting)batch();});bindTap($('bubbleRetry'),listen);
 bindTap($('bubblePause'),()=>{if(paused){paused=false;controls();if(waiting)ask();}else pause();});
 bindTap($('bubbleReplay'),()=>{if(waiting)ask();});
 window.addEventListener('matvey:parent-open',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('pagehide',close);
 window.addEventListener('matvey:profile',()=>{if(active){session.stop();epoch++;clearTimeout(settleTimer);controls();if(waiting)$('bubblePrompt').textContent='Настройки изменились. Можно продолжить касанием или нажать «Послушать».';}});
 return {open,close,pause,session,state:()=>({active,paused,waiting,remaining:items.length,round,mode:mode(),renderer:world?'webgl':'2d',microphone:session.capture.state,speech:session.state}),pop};
}
