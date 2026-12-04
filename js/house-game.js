import {HOUSE_GUESTS,HOUSE_TOYS,HOUSE_PHRASES,HOUSE_MODELS,LINES,houseCommands,matchHouseResult} from './house-data.js';
import {normalizePhrase,sentenceParts} from './local-voice.js';
import {packStatus} from './resources.js';
import {speechModel} from './vocabulary.js';

const $=id=>document.getElementById(id),B=()=>window.MatveyGameBridge,session=()=>window.__bubbles.session;
const portraits={bunny:'rabbit',fox:'fox',duck:'duck'};
let active=false,game='visit',stage='knock',guest='bunny',guests=[],toy='ball',paused=false,scene=null,loading=false;
let readyTimer=null;
let epoch=0,loadEpoch=0,promptEpoch=0,turn=0,timer=null,due=0,after=null,remaining=0,unlock=0,pendingAction=null;
let audio=null,fx=[],speakingLine='',speakingPromise=null;
const profile=()=>B().profile.read(),mode=()=>profile().houseMode||'touch';
const state=()=>({active,game,stage,guest,guests:[...guests],toy,paused,loaded:!!scene?.ready,loading,webgl:!!scene,pendingAction,mic:session().capture.state});
const animation=['opening','entering','playing','leaving','ringing','showing','bye'];
const modelKey=()=>game==='visit'?({knock:'house.open',greet:'house.greet',choose:'house.give',farewell:'house.bye',done:'house.more'}[stage]):({contacts:'house.call',incoming:'house.yes',hello:'house.call',talk:'house.more',ended:'house.more'}[stage]);
function model(key=modelKey()){
 if(!key||!B().profile.enabled(key))return '';
 return speechModel(key,B().profile.level('words'),{guest:HOUSE_GUESTS[guest].name,toy:HOUSE_TOYS[toy].name});
}
function enabledText(text){
 const muted=new Set(profile().houseMuted||[]);
 if(muted.has(normalizePhrase(text)))return '';
 const used=new Set();
 return sentenceParts(text).filter(line=>{const key=normalizePhrase(line);if(muted.has(key)||used.has(key))return false;used.add(key);return true;}).join(' ');
}
function stopFx(){for(const node of fx){try{node.stop();}catch{}}fx=[];}
function sound(kind){
 stopFx();if(!window.__sp.S().sound||B().isSpeaking()||session().state!=='off')return;
 try{
  audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume();
  for(let i=0;i<(kind==='knock'?2:3);i++){
   const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*(kind==='knock'?.22:.16);
   osc.type=kind==='knock'?'triangle':'sine';osc.frequency.value=kind==='knock'?160:660+i%2*165;
   gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.045,at+.015);gain.gain.exponentialRampToValueAtTime(.0001,at+.12);
   osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.14);fx.push(osc);
   osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
 }catch{}
}
function render(){
 if(!active)return;
 $('houseScr').dataset.game=game;$('houseScr').dataset.stage=stage;
 $('houseTitle').textContent=game==='visit'?'В гости к Матвею':'Игрушечный телефон';
 $('houseSwitch').setAttribute('aria-label',game==='visit'?'Игрушечный телефон':'В гости к Матвею');
 $('houseSwitch').textContent=game==='visit'?'☎\uFE0E':'⌂';
 $('housePause').textContent=paused?'▶':'Ⅱ';$('housePause').setAttribute('aria-label',paused?'Продолжить':'Пауза');
 $('houseStatus').textContent=paused?'Игра на паузе':loading?'Готовим домик…':mode()==='touch'?'':session().state==='listening'?'Слушаю…':pendingAction?'Можно попробовать звук или нажать ладошку.':'';
 $('houseStatus').hidden=!$('houseStatus').textContent;
 $('houseRetry').hidden=mode()==='touch'||animation.includes(stage);
 $('houseHelp').hidden=!pendingAction;
 $('houseEnd').hidden=game!=='phone'||['contacts','ended'].includes(stage);
 $('houseLight').checked=!!profile().houseLight;
 const actions=actionList();
 const actionHost=$('houseActions');
 // Retain buttons across meter/frame updates so a held touch cannot act twice.
 const advanceReady=performance.now()>=unlock;
 clearTimeout(readyTimer);if(!advanceReady)readyTimer=setTimeout(render,unlock-performance.now()+20);
 const signature=JSON.stringify([stage,guests,paused,loading,advanceReady]);
 if(actionHost.dataset.signature!==signature){
  actionHost.dataset.signature=signature;
  actionHost.replaceChildren(...actions.map(([id,label,image])=>{
   const button=document.createElement('button');button.dataset.action=id;button.type='button';button.setAttribute('aria-label',label);
   if(image){const img=document.createElement('img');img.src=image;img.alt='';img.draggable=false;button.append(img);}else{const span=document.createElement('span');span.textContent=label;span.setAttribute('aria-hidden','true');button.append(span);}
   button.title=label;button.disabled=paused||loading||(['next','incoming'].includes(id)&&!advanceReady);
   button.addEventListener('pointerdown',e=>{if(e.button&&e.button!==0)return;e.preventDefault();pick(id);});
   button.addEventListener('click',e=>{if(e.detail===0)pick(id);});return button;
  }));
 }
 const flat=$('houseFlat');flat.hidden=!!scene?.ready;
 $('houseFlatGuest').src='assets/guest-'+portraits[guest]+'-v20.webp';
 $('houseFlatGuest').hidden=game==='visit'?['knock','done'].includes(stage):!['hello','talk','showing','bye'].includes(stage);
 $('houseFlatToy').src='assets/toy-'+toy+'-v19.svg';$('houseFlatToy').hidden=!['playing','showing'].includes(stage);
 flat.dataset.stage=stage;flat.dataset.game=game;
 scene?.update(state());
}
function actionList(){
 if(game==='visit'){
  if(stage==='knock')return [['open','Открыть дверь','assets/house-door-v20.webp']];
  if(stage==='greet')return [['hello','Поздороваться и пригласить','assets/guest-'+portraits[guest]+'-v20.webp']];
  if(stage==='choose')return Object.entries(HOUSE_TOYS).map(([id,t])=>[id,t.name,'assets/toy-'+id+'-v19.svg']);
  if(stage==='farewell')return [['bye','Помахать на прощание','assets/guest-'+portraits[guest]+'-v20.webp']];
  if(stage==='done')return [['next','Пригласить следующего гостя','assets/house-door-v20.webp']];
 }else{
  if(stage==='contacts')return [...guests.map(id=>[id,'Позвонить '+HOUSE_GUESTS[id].to,'assets/guest-'+portraits[id]+'-v20.webp']),['incoming','Мне позвонят','assets/house-phone-v20.webp']];
  if(stage==='incoming')return [['answer','Ответить','assets/house-phone-v20.webp']];
  if(stage==='hello')return [['hello','Алло! Привет!','assets/guest-'+portraits[guest]+'-v20.webp']];
  if(stage==='talk')return [['again','Ещё раз','assets/toy-'+toy+'-v19.svg']];
  if(stage==='ended')return [['next','Позвонить ещё','assets/house-phone-v20.webp']];
 }
 return [];
}
function cancelTurn(){epoch++;promptEpoch++;session().stop();stopFx();B().stop();pendingAction=null;clearTimeout(timer);after=null;due=0;}
function later(ms,fn){
 clearTimeout(timer);const token=epoch;remaining=ms;due=performance.now()+ms;after=fn;
 timer=setTimeout(()=>{if(!active||token!==epoch||paused)return;after=null;due=0;fn();},ms);
}
function setStage(next){cancelTurn();stage=next;render();}
function promptText(){
 if(game==='visit')return ({knock:LINES.knock,greet:LINES.hello+' '+model('house.greet'),choose:LINES.choose,farewell:model('house.bye'),done:LINES.done})[stage]||'';
 return ({contacts:LINES.contacts,incoming:LINES.incoming,hello:LINES.phoneHello+' '+model('house.call'),talk:LINES.talk,ended:LINES.ended})[stage]||'';
}
async function speak(text,shouldListen=true){
 const filtered=enabledText(text),key=normalizePhrase(filtered);
 if(speakingPromise&&speakingLine===key)return speakingPromise;
 const token=epoch,request=++promptEpoch;stopFx();session().stop();
 speakingLine=key;
 const promise=(async()=>{
  if(filtered){$('houseText').textContent=filtered;await B().say(filtered);}
  await B().whenIdle();
  if(active&&!paused&&token===epoch&&request===promptEpoch&&shouldListen&&!animation.includes(stage))await listen();
 })();
 speakingPromise=promise;
 try{await promise;}finally{if(speakingPromise===promise){speakingPromise=null;speakingLine='';}}
}
async function listen(){
 if(!active||paused||loading||mode()==='touch'||animation.includes(stage)||B().isSpeaking())return;
 if(mode()==='attempt'&&!pendingAction)return;
 const token=epoch,expected=stage;
 if(mode()==='command'&&!(await packStatus('speech')).complete){$('houseStatus').hidden=false;$('houseStatus').textContent='Касание работает. Речевой модуль можно скачать в настройках.';return;}
 if(token!==epoch||paused||!active)return;
 stopFx();
 await session().start({mode:mode(),commands:houseCommands(state(),B().profile),allowed:()=>active&&!paused&&stage===expected&&!B().isSpeaking(),onResult:r=>{
  if(token!==epoch)return;
  if(r.type==='attempt'&&pendingAction){const chosen=pendingAction;pendingAction=null;act(chosen);}
  else if(r.type==='command'){
   const id=matchHouseResult(r,state(),B().profile);
   if(id==='refuse'){
    if(game==='phone'&&!['contacts','ended'].includes(stage))hangup();
    else{$('houseText').textContent='Можно помахать, выбрать касанием или закончить игру.';render();}
   }else if(id)act(id);else uncertain();
  }else uncertain();
 }});render();
}
function uncertain(){$('houseText').textContent='Можно ответить касанием или попробовать ещё раз.';render();}
function pick(id){
 if(!active||paused||loading)return;
 if(id==='phone'&&game==='visit'){switchGame();return;}
 if(id==='guest'){
  if(['greet','hello'].includes(stage))id='hello';else if(stage==='farewell')id='bye';else{replay();return;}
 }
 if(id==='door')id=stage==='knock'?'open':stage==='done'?'next':'replay';
 if(id==='phone')id=stage==='incoming'?'answer':'replay';
 if(id==='replay'){replay();return;}
 if(!actionList().some(([key])=>key===id))return;
 if(['next','incoming'].includes(id)&&performance.now()<unlock)return;
 if(mode()==='attempt'){
  if(pendingAction===id)return;
  pendingAction=id;render();speak(model()||promptText());return;
 }
 act(id);
}
function act(id){
 if(!active||paused||loading)return;
 if(game==='visit'){
  if(stage==='knock'&&id==='open'){
   setStage('opening');later(1500,()=>{setStage('greet');speak(promptText());});
  }else if(stage==='greet'&&id==='hello'){
   setStage('entering');speak(HOUSE_GUESTS[guest].sound+' '+model('house.enter'),false);
   later(2800,()=>{setStage('choose');speak(LINES.choose);});
  }else if(stage==='choose'&&HOUSE_TOYS[id]){
   toy=id;setStage('playing');speak(HOUSE_TOYS[id].action,false);
   later(3100,()=>{setStage('farewell');speak(model('house.bye'));});
  }else if(stage==='farewell'&&id==='bye'){
   setStage('leaving');speak(LINES.friendBye,false);
   later(3100,()=>{unlock=performance.now()+3000;setStage('done');speak(LINES.done);});
  }else if(stage==='done'&&id==='next'){
   turn=(turn+1)%guests.length;guest=guests[turn];toy=HOUSE_GUESTS[guest].toy;
   setStage('knock');sound('knock');later(500,()=>speak(LINES.knock));
  }
 }else{
  if(stage==='contacts'&&guests.includes(id)){
   guest=id;toy=HOUSE_GUESTS[id].toy;setStage('ringing');sound('ring');
   later(1100,()=>{setStage('hello');speak(promptText());});
  }else if(stage==='contacts'&&id==='incoming'){
   guest=guests[turn%guests.length];toy=HOUSE_GUESTS[guest].toy;setStage('incoming');sound('ring');later(650,()=>speak(LINES.incoming));
  }else if(stage==='incoming'&&id==='answer'){setStage('hello');speak(promptText());}
  else if(stage==='hello'&&id==='hello'||stage==='talk'&&id==='again'){
   setStage('showing');speak(HOUSE_GUESTS[guest].show,false);
   later(2200,()=>{setStage('talk');speak(LINES.talk);});
  }else if(stage==='ended'&&id==='next'){turn++;setStage('contacts');speak(LINES.contacts);}
 }
}
function hangup(){
 if(!active||game!=='phone'||['contacts','ended','bye'].includes(stage))return;
 setStage('bye');speak(LINES.friendBye,false);
 later(1100,()=>{unlock=performance.now()+3000;setStage('ended');$('houseText').textContent=LINES.ended;});
}
function replay(){if(!animation.includes(stage))speak(promptText()||model());}
function pause(){
 if(!active||paused)return;paused=true;remaining=due?Math.max(1,due-performance.now()):0;
 clearTimeout(timer);session().stop();stopFx();B().stop();promptEpoch++;render();
}
function resume(){
 if(!active||!paused)return;paused=false;const callback=after;if(callback)later(remaining,callback);render();
 // The child's next action controls resumption of speech and microphone.
}
async function loadScene(){
 if(profile().houseLight)return;
 const token=++loadEpoch;loading=true;render();let own;
 try{
  const {HouseScene}=await import('./house-scene.js');if(!active||token!==loadEpoch)return;
  own=new HouseScene($('houseView'),()=>{
   if(scene!==own)return;scene=null;loading=false;session().stop();render();
  },pick);scene=own;own.update(state());await own.load();
  if(!active||token!==loadEpoch){own.dispose();return;}
 }catch(e){own?.dispose();if(scene===own)scene=null;}
 finally{if(active&&token===loadEpoch){loading=false;render();await B().whenIdle();if(active&&!paused&&token===loadEpoch)listen();}}
}
export async function open(which='visit'){
 if(active){if(game!==which)switchGame();return;}
 game=which==='phone'?'phone':'visit';active=true;paused=false;turn=0;
 const selected=profile().houseGuests;
 guests=Array.isArray(selected)?selected.filter(id=>HOUSE_GUESTS[id]):Object.keys(HOUSE_GUESTS);
 if(!guests.length)guests=Object.keys(HOUSE_GUESTS);
 guest=guests[0];toy=HOUSE_GUESTS[guest].toy;stage=game==='visit'?'knock':'contacts';epoch++;
 B().enter('houseScr');history.replaceState(null,'',location.pathname+location.search+'#'+game);
 unlock=performance.now()+3000;render();loadScene();
 if(game==='visit'){sound('knock');later(500,()=>speak(LINES.knock));}else speak(LINES.contacts);
}
function switchGame(){
 cancelTurn();game=game==='visit'?'phone':'visit';stage=game==='visit'?'knock':'contacts';paused=false;
 history.replaceState(null,'',location.pathname+location.search+'#'+game);unlock=performance.now()+3000;render();
 if(game==='visit'){sound('knock');later(500,()=>speak(LINES.knock));}else speak(LINES.contacts);
}
export function close(){
 if(!active)return;active=false;cancelTurn();session().stop(true);clearTimeout(readyTimer);loadEpoch++;loading=false;scene?.dispose();scene=null;
 audio?.close().catch(()=>{});audio=null;speakingPromise=null;speakingLine='';
}
$('houseHome').onclick=()=>{close();B().home();};$('houseSwitch').onclick=switchGame;
$('housePause').onclick=()=>paused?resume():pause();$('houseReplay').onclick=replay;
$('houseRetry').onclick=()=>{if(!B().isSpeaking())listen();};$('houseHelp').onclick=()=>{const id=pendingAction;pendingAction=null;act(id);};
$('houseEnd').onclick=hangup;
$('houseFlatDoor').onpointerdown=e=>{e.preventDefault();pick('door');};
$('houseFlatGuest').onpointerdown=e=>{e.preventDefault();pick('guest');};
$('houseFlatPhone').onpointerdown=e=>{e.preventDefault();pick('phone');};
window.addEventListener('matvey:parent-open',pause);
window.addEventListener('matvey:speech',e=>{if(e.detail.active)stopFx();});
window.addEventListener('matvey:speech-diagnostics',e=>{if(e.detail.state!=='off')stopFx();});
window.addEventListener('pagehide',()=>{pause();session().stop(true);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();session().stop(true);}});
window.__house={state,open,close,pick,pause,project:id=>scene?.project(id)};
