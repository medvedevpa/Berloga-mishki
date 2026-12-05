// Both journeys use the same controller and the application's single input/output session.
import {TRANSPORT_DURATIONS, transportTurn, transportCommands, matchTransportResult, travelStages} from './transport-data.js';
import {TransportAudio} from './transport-audio.js';
import {normalizePhrase, sentenceParts} from './local-voice.js';
import {speechModel} from './vocabulary.js';
import {packStatus} from './resources.js';

const $ = id => document.getElementById(id);
const bridge = () => window.MatveyGameBridge;
const session = () => window.__bubbles.session;
const settings = () => bridge().profile.read();
const mode = () => settings().transportMode || 'touch';
const titles = {airport:'Аэропорт Матвея', railway:'Железная дорога Матвея'};
const firstStage = {airport:'baggage', railway:'wagons'};
const svgNS = 'http://www.w3.org/2000/svg';

// A waiting stage only advances in response to the child. Its animation has one destination.
const trips = {
  airport:{
    baggage:['loadingBag','door','bag'], door:['opening','board','door'],
    board:['boarding','engine','birds'], engine:['starting','runway','motor'],
    runway:['takingOff','sky','sky'], sky:['landing','arrival','sky'],
    arrival:['exiting','done','door']
  },
  railway:{
    wagons:['coupling','wagons','couple'], passengers:['boarding','platform','door'],
    platform:['travelling','station','rail'], station:['collecting','crossing','birds'],
    crossing:['crossingRoute','done','rail']
  }
};

let scene=null, active=false, game='airport', stage='baggage', wagons=[], pendingAction=null;
let quality='balanced', paused=false, loading=false, sceneEpoch=0, turnEpoch=0;
let timer=0, arrival='', due=0, remaining=0, cooldown=0, cooldownTimer=0;
let prompt=null, listening=null, status='', fallback=false, caption='';
const audio=new TransportAudio(()=>active&&!paused&&!document.hidden&&window.__sp.S().sound&&!bridge().isSpeaking()&&session().state==='off');

function turn() {return transportTurn({game,stage,wagons});}
function state() {
  return {active,game,stage,wagons:[...wagons],duration:TRANSPORT_DURATIONS[game]?.[stage]||0,
    actions:Object.keys(turn()?.actions||{}),paused,loading,loaded:!!scene?.ready,webgl:!!scene?.ready,
    fallback,quality,mode:mode(),pendingAction,mic:session().capture.state};
}
function optionalModel(key) {
  return key&&bridge().profile.enabled(key)?speechModel(key,bridge().profile.level('words'),{game}):'';
}
function filterSpeech(lines) {
  const muted=new Set(settings().transportMuted||[]), seen=new Set(), result=[];
  for(const line of lines.filter(Boolean)){
    if(muted.has(normalizePhrase(line)))continue;
    for(const part of sentenceParts(line)){
      const key=normalizePhrase(part);
      if(!muted.has(key)&&!seen.has(key)){seen.add(key);result.push(part);}
    }
  }
  return result.join(' ');
}
function setStatus(text='') {
  status=text;
  const line=paused?'Игра на паузе':loading?'Готовим путешествие…':status;
  $('transportStatus').textContent=line;
  $('transportStatus').hidden=!line;
}
function icon(id) {
  const svg=document.createElementNS(svgNS,'svg'), use=document.createElementNS(svgNS,'use');
  svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
  use.setAttribute('href','assets/transport-icons-v21.svg#'+id);svg.append(use);return svg;
}
function actionButton([id,label]) {
  const b=document.createElement('button'), span=document.createElement('span');
  b.type='button';b.dataset.action=id;b.setAttribute('aria-label',label);b.title=label;
  span.textContent=label;b.append(icon(id),span);
  b.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary&&e.pointerId>0)return;
    e.preventDefault();pick(id);
  });
  b.addEventListener('click',e=>{if(e.detail===0)pick(id);});
  return b;
}
function render() {
  if(!active)return;
  const v=state(), info=turn(), ui=$('transportScr');
  ui.dataset.game=game;ui.dataset.stage=stage;ui.dataset.paused=String(paused);
  ui.dataset.quality=quality;ui.dataset.graphics=fallback?'flat':'3d';
  $('transportTitle').textContent=titles[game];
  const other=game==='airport'?'railway':'airport';
  $('transportSwitch').hidden=!settings().transportScenarios.includes(other);
  $('transportSwitch').setAttribute('aria-label',titles[other]);$('transportSwitch').title=titles[other];
  $('transportPause').setAttribute('aria-label',paused?'Продолжить':'Пауза');
  $('transportPause').querySelector('use').setAttribute('href','assets/transport-icons-v21.svg#'+(paused?'play':'pause'));
  $('transportReplay').disabled=paused||!info||loading;
  $('transportRetry').hidden=mode()==='touch'||loading||!(paused||info||travelStages.has(stage));
  $('transportHelp').hidden=!pendingAction||paused;
  $('transportText').textContent=caption;
  const host=$('transportActions'), entries=Object.entries(info?.actions||{});
  const signature=JSON.stringify(entries);
  if(signature!==host.dataset.signature){host.replaceChildren(...entries.map(actionButton));host.dataset.signature=signature;}
  for(const b of host.children){
    b.disabled=paused||loading||(b.dataset.action==='again'&&performance.now()<cooldown);
    b.setAttribute('aria-pressed',String(b.dataset.action===pendingAction));
  }
  const flat=$('transportFlat');flat.hidden=!fallback;flat.dataset.stage=stage;flat.dataset.game=game;
  if(fallback) {
    const illustrated=game==='airport'?'fly':'coach';
    const action=v.actions[0]||({loadingBag:'load',coupling:wagons[wagons.length-1],boarding:'board',collecting:'board',exiting:'exit'})[stage]||illustrated;
    if(flat.dataset.symbol!==action){flat.replaceChildren(icon(action));flat.dataset.symbol=action;}
  }
  setStatus(status);scene?.update(v);
}
function stopTurn(release=false) {
  turnEpoch++;
  clearTimeout(timer);clearTimeout(cooldownTimer);arrival='';due=0;
  audio.stop();session().stop(release);bridge().stop();
  pendingAction=null;prompt=null;listening=null;status='';
}
function valid(token) {return active&&token===turnEpoch&&!document.hidden;}
async function speakAndListen({selection=false}={}) {
  if(!active||paused||loading||!turn())return;
  const row=turn(), key=selection?'model':'turn', token=turnEpoch;
  if(prompt?.key===key&&prompt.token===token)return prompt.promise;
  session().stop();listening=null;audio.stop();
  const text=filterSpeech(selection?[optionalModel(row.key)]:[row.question,optionalModel(row.key)]);
  if(!selection||text)caption=text||row.question;
  render();
  const record={key,token};prompt=record;
  record.promise=(async()=>{
    if(text)await bridge().say(text);
    await bridge().whenIdle();
    if(valid(token)&&!paused&&prompt===record)await listen();
  })().finally(()=>{if(prompt===record)prompt=null;});
  return record.promise;
}
async function listen(explicit=false) {
  if(!active||loading||document.hidden||!$('parent').hidden||mode()==='touch'||bridge().isSpeaking())return;
  if(paused&&!explicit||mode()==='attempt'&&(!pendingAction||paused))return;
  const v=state(), commands=transportCommands(v,bridge().profile);
  if(mode()==='command'&&!commands.length)return;
  if(listening||session().state==='listening'||session().state==='preparing')return;
  const token=turnEpoch, ticket={};listening=ticket;
  const allowed=()=>valid(token)&&$('parent').hidden&&paused===v.paused&&!bridge().isSpeaking()&&listening===ticket;
  try {
    if(mode()==='command'&&!(await packStatus('speech')).complete){
      if(allowed())setStatus('Можно играть касанием. Речевой модуль доступен в настройках.');
      return;
    }
    if(!allowed())return;
    audio.stop();setStatus('Готовим микрофон…');
    await session().start({mode:mode(),commands,allowed,onResult:result=>{
      if(!allowed())return;
      listening=null;
      if(result.type==='attempt'&&pendingAction){const selected=pendingAction;act(selected);return;}
      const id=matchTransportResult(result,state(),bridge().profile);
      if(id==='stop'){pause();return;}
      if(id==='resume'){resume();return;}
      if(id==='refuse'){if(travelStages.has(stage))pause();else setStatus('Можно подождать или выйти домой.');return;}
      if(id){act(id);return;}
      setStatus(result.type==='unavailable'?'Микрофон недоступен. Можно нажать ладошку или выбрать действие.':'Можно попробовать ещё или выбрать касанием.');
    }});
    if(allowed()&&session().state==='listening')setStatus(mode()==='attempt'?'Слушаю звук…':'Слушаю…');
  }finally{
    if(listening===ticket&&session().state!=='listening')listening=null;
  }
}
function armArrival(ms) {
  remaining=ms;due=performance.now()+ms;
  const token=turnEpoch;
  timer=setTimeout(()=>{
    if(active&&!paused&&token===turnEpoch&&arrival)beginWait(arrival);
  },ms);
}
function beginWait(next) {
  stopTurn();stage=next;
  if(next===firstStage.airport||(next===firstStage.railway&&wagons.length===2))wagons=[];
  if(next==='done'){
    cooldown=performance.now()+3000;
    cooldownTimer=setTimeout(()=>{render();if(!paused&&!prompt)listen();},3010);
  }else cooldown=0;
  caption=turn()?.question||'';
  render();speakAndListen();
}
function act(id) {
  if(!active||paused||loading||!Object.prototype.hasOwnProperty.call(turn()?.actions||{},id))return;
  if(id==='again'){
    if(performance.now()<cooldown)return;
    wagons=[];beginWait(firstStage[game]);return;
  }
  const [animation,next,fx]=trips[game][stage];
  stopTurn();
  if(animation==='coupling')wagons=[...wagons,id];
  stage=animation;arrival=animation==='coupling'&&wagons.length===2?'passengers':next;
  render();audio.play(fx);armArrival(TRANSPORT_DURATIONS[game][stage]);
  if(travelStages.has(stage)&&mode()==='command')listen();
}
function pick(id) {
  if(!active||paused||loading||!Object.prototype.hasOwnProperty.call(turn()?.actions||{},id)||id==='again'&&performance.now()<cooldown)return;
  if(mode()!=='attempt'){act(id);return;}
  if(pendingAction===id)return;
  if(pendingAction){turnEpoch++;prompt=null;listening=null;session().stop();bridge().stop();}
  pendingAction=id;status='Попробуй звук или нажми ладошку.';render();speakAndListen({selection:true});
}
function pause() {
  if(!active)return;
  if(!paused&&arrival){remaining=Math.max(1,due-performance.now());clearTimeout(timer);}
  paused=true;turnEpoch++;prompt=null;listening=null;session().stop(true);bridge().stop();audio.stop();status='';render();
}
function resume() {
  if(!active||!paused)return;
  if(!settings().transportScenarios.includes(game)){bridge().home();return;}
  paused=false;turnEpoch++;listening=null;session().stop();status='';
  if(arrival)armArrival(remaining);
  render();
  if(turn())speakAndListen();else if(travelStages.has(stage)&&mode()==='command')listen();
}
async function loadScene(token) {
  let own;
  try{
    const World=game==='airport'?(await import('./airport-scene.js')).AirportScene:(await import('./railway-scene.js')).RailwayScene;
    if(!active||token!==sceneEpoch)return;
    own=new World($('transportView'),()=>{
      if(scene!==own||!active)return;
      scene=null;fallback=true;loading=false;render();
    },pick,quality);
    scene=own;scene.update(state());await own.load();
  }catch(error){
    if(!active||token!==sceneEpoch)return;
    console.warn('Транспорт переключён на иллюстрированный маршрут',error.name,error.message);
    own?.dispose();scene=null;fallback=true;
  }finally{
    if(active&&token===sceneEpoch){
      loading=false;render();if(!paused)speakAndListen();
    }
  }
}
export function open(which='airport') {
  if(!Object.prototype.hasOwnProperty.call(titles,which)||!settings().transportScenarios.includes(which))return;
  if(active&&game===which)return;
  if(active)leave(false);
  bridge().enter('transportScr');game=which;active=true;paused=false;fallback=false;loading=true;
  quality=settings().transportQuality||'balanced';stage=firstStage[game];wagons=[];cooldown=0;caption=turn().question;
  history.replaceState(null,'',location.pathname+location.search+'#'+game);
  render();loadScene(++sceneEpoch);
}
function leave(release) {
  if(!active)return;
  active=false;sceneEpoch++;stopTurn(release);scene?.dispose();scene=null;audio.dispose();loading=false;paused=false;
}
export function close(){leave(true);}
$('transportHome').onclick=()=>{close();bridge().home();};
$('transportSwitch').onclick=()=>open(game==='airport'?'railway':'airport');
$('transportReplay').onclick=()=>speakAndListen();
$('transportRetry').onclick=()=>listen(true);
$('transportHelp').onclick=()=>{if(pendingAction)act(pendingAction);};
$('transportPause').onclick=()=>paused?resume():pause();
window.addEventListener('matvey:parent-open',pause);
window.addEventListener('matvey:speech',e=>{if(active&&e.detail.active)audio.stop();});
window.addEventListener('pagehide',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.__transport={state,open,close,pick,pause,resume,project:id=>scene?.project(id),metrics:()=>scene?.metrics()||null};
