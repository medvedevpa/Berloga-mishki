import {TRANSPORT_PHRASES} from './transport-data.js';
import {HOUSE_GUESTS,HOUSE_PHRASES} from './house-data.js';
import {normalizePhrase} from './local-voice.js';
import {TOYS} from './shop-data.js';
import {SPEECH_LEVELS,SKILLS,VOCABULARY,OBSERVATION_STATES} from './vocabulary.js';
import {packStatus,installPack,removePack,packBytes,megabytes} from './resources.js';
export function initSpeechParent({profile,game,settings,save}){
 const $=id=>document.getElementById(id);let selected='request.more',download=null,suggestion=null;
 const resourcePacks=['speech','models','bus','shop','house','airport','railway'];
 const scenarioInputs=[...document.querySelectorAll('[data-transport-scenario]')];
 const message=text=>$('speechParentStatus').textContent=text;
 $('speechLevel').replaceChildren(...SPEECH_LEVELS.map((label,i)=>new Option((i+1)+'. '+label,String(i+1))));
 $('speechWord').replaceChildren(...VOCABULARY.map(v=>new Option(v.ru,v.id)));
 const skills=$('speechSkills');for(const [id,label]of SKILLS){const row=document.createElement('label');row.textContent=label;const select=document.createElement('select');select.dataset.skill=id;select.setAttribute('aria-label',label);select.append(new Option('Общая настройка','0'),...SPEECH_LEVELS.map((l,i)=>new Option((i+1)+'. '+l,String(i+1))));select.onchange=()=>{const p=profile.read(),values={...p.skills};if(+select.value)values[id]=+select.value;else delete values[id];safe(()=>profile.write({skills:values}));};row.append(select);skills.append(row);}
 const observation=$('speechObservations');for(const [id,label]of OBSERVATION_STATES){const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.observation=id;input.onchange=()=>{const p=profile.read();safe(()=>profile.write({observations:{...p.observations,[selected]:{...p.observations[selected],[id]:input.checked}}}));};row.append(input,document.createTextNode(label));observation.append(row);}
 function safe(fn){try{fn();}catch(e){message(e.message);}}
 function render(){
  const p=profile.read();
  $('transportMode').value=p.transportMode;
  $('transportQuality').value=p.transportQuality;
  $('transportLevel').value=String(profile.level('words'));
  $('transportPhraseEnabled').checked=!p.transportMuted.includes(normalizePhrase($('transportPhrase').value));
  for(const input of scenarioInputs){
   const route=input.dataset.transportScenario;
   input.checked=p.transportScenarios.includes(route);
   $(route+'Btn').hidden=!input.checked;
  }
  $('houseMode').value=p.houseMode||'touch';$('houseLight').checked=!!p.houseLight;$('houseLevel').value=String(profile.level('words'));document.querySelectorAll('[data-house-guest]').forEach(el=>el.checked=!p.houseGuests||p.houseGuests.includes(el.dataset.houseGuest));$('housePhraseEnabled').checked=!(p.houseMuted||[]).includes(normalizePhrase($('housePhrase').value));for(const id of ['picnicLevel','worldLevel']){const el=$(id);if(el.options.length!==6)el.replaceChildren(...SPEECH_LEVELS.map((label,i)=>new Option((i+1)+'. '+label,String(i+1))));el.value=String(profile.level('words'));}$('speechLevel').value=String(p.level);$('speechSuggestions').checked=p.suggestions;$('bubbleMode').value=p.bubbleMode||'touch';$('busMode').value=p.busMode||'touch';$('shopMode').value=p.shopMode||'touch';$('shopCount').value=String(p.shopCount===2?2:3);$('shopLight').checked=!!p.shopLight;$('shopExpand').checked=p.shopExpand!==false;document.querySelectorAll('[data-shop-toy]').forEach(e=>e.checked=!p.shopToys||p.shopToys.includes(e.dataset.shopToy));$('busLight').checked=!!p.busLight;
  skills.querySelectorAll('select').forEach(el=>el.value=String(p.skills[el.dataset.skill]||0));
  $('speechSimplify').textContent=profile.simpler()?'Вернуть обычные подсказки':'Сделать подсказки проще до перезапуска';
  $('speechVariants').value=(p.variants[selected]||[]).join(', ');$('speechVariantConfirm').checked=false;$('speechEnabled').checked=!p.disabled.includes(selected);$('speechReviewed').checked=p.review[selected]==='approved';
  observation.querySelectorAll('input').forEach(el=>el.checked=!!p.observations[selected]?.[el.dataset.observation]);
  suggestion=profile.suggest();$('speechSuggestion').hidden=!suggestion;if(suggestion)$('speechSuggestionText').textContent='Вы отметили самостоятельное использование нескольких слов. Хотите попробовать подсказки уровня '+suggestion+'? Текущий уровень не изменён.';
 }
 $('speechLevel').onchange=()=>safe(()=>{profile.write({level:+$('speechLevel').value});message('Уровень изменён вручную. Сложность действий в играх не меняется.');});
 $('speechSuggestions').onchange=()=>safe(()=>profile.write({suggestions:$('speechSuggestions').checked}));
 $('speechSimplify').onclick=()=>{profile.simplify();render();};
 $('speechAcceptLevel').onclick=()=>{if(suggestion)safe(()=>profile.write({level:suggestion}));};
 $('speechDismissLevel').onclick=()=>safe(()=>profile.write({suggestions:false}));
 $('speechWord').onchange=()=>{selected=$('speechWord').value;render();};
 $('speechEnabled').onchange=()=>{const p=profile.read();safe(()=>profile.write({disabled:$('speechEnabled').checked?p.disabled.filter(id=>id!==selected):[...new Set([...p.disabled,selected])]}));};
 $('speechReviewed').onchange=()=>{const p=profile.read();safe(()=>profile.write({review:{...p.review,[selected]:$('speechReviewed').checked?'approved':'unreviewed'}}));};
 $('speechSaveVariants').onclick=()=>{
  if(!$('speechVariantConfirm').checked){message('Подтвердите, что варианты произношения выбраны вами.');return;}
  const values=$('speechVariants').value.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
  if(values.length>8||values.some(s=>!/^[а-яё -]{1,40}$/i.test(s))){message('До 8 коротких вариантов русскими буквами через запятую.');return;}
  const p=profile.read();safe(()=>{profile.write({variants:{...p.variants,[selected]:values}});message('Варианты сохранены. Наличие варианта в словаре модели не гарантируется.');});
 };
 $('transportLevel').replaceChildren(...SPEECH_LEVELS.map((label,i)=>new Option((i+1)+'. '+label,String(i+1))));
 $('transportPhrase').replaceChildren(...TRANSPORT_PHRASES.map(text=>new Option(text,text)));
 function saveTransport(patch){safe(()=>{window.__transport?.pause();profile.write(patch);});}
 for(const id of ['transportMode','transportQuality'])$(id).onchange=()=>saveTransport({[id]:$(id).value});
 $('transportLevel').onchange=()=>saveTransport({skills:{...profile.read().skills,words:+$('transportLevel').value}});
 $('transportPhrase').onchange=render;
 $('transportPhraseEnabled').onchange=()=>{
  const muted=new Set(profile.read().transportMuted),key=normalizePhrase($('transportPhrase').value);
  if($('transportPhraseEnabled').checked)muted.delete(key);else muted.add(key);
  saveTransport({transportMuted:[...muted]});
 };
 for(const input of scenarioInputs)input.onchange=()=>{
  const routes=scenarioInputs.filter(el=>el.checked).map(el=>el.dataset.transportScenario);
  if(routes.length)saveTransport({transportScenarios:routes});
  else{input.checked=true;message('Оставьте хотя бы одну транспортную игру.');}
 };
 $('houseLevel').replaceChildren(...SPEECH_LEVELS.map((label,i)=>new Option((i+1)+'. '+label,String(i+1))));
 $('housePhrase').replaceChildren(...HOUSE_PHRASES.map(text=>new Option(text,text)));
 for(const [id,guest]of Object.entries(HOUSE_GUESTS)){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.dataset.houseGuest=id;
  input.onchange=()=>safe(()=>{const ids=[...document.querySelectorAll('[data-house-guest]:checked')].map(e=>e.dataset.houseGuest);if(!ids.length){input.checked=true;return;}window.__house?.pause();profile.write({houseGuests:ids});});
  label.append(input,document.createTextNode(guest.name));$('houseGuestSettings').append(label);
 }
 for(const id of ['houseMode','houseLight'])$(id).onchange=()=>safe(()=>{window.__house?.pause();profile.write({[id]:id==='houseLight'?$(id).checked:$(id).value});});
 $('houseLevel').onchange=()=>safe(()=>{window.__house?.pause();const p=profile.read();profile.write({skills:{...p.skills,words:+$('houseLevel').value}});});
 $('housePhrase').onchange=render;
 $('housePhraseEnabled').onchange=()=>safe(()=>{window.__house?.pause();const p=profile.read(),line=normalizePhrase($('housePhrase').value);profile.write({houseMuted:$('housePhraseEnabled').checked?(p.houseMuted||[]).filter(x=>x!==line):[...new Set([...(p.houseMuted||[]),line])]});});
 TOYS.forEach(t=>{const label=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.dataset.shopToy=t.id;c.checked=true;c.onchange=()=>safe(()=>{const ids=[...document.querySelectorAll('[data-shop-toy]:checked')].map(e=>e.dataset.shopToy);if(ids.length<2){c.checked=true;return;}profile.write({shopToys:ids});window.__shop?.pause()});label.append(c,document.createTextNode(t.name));$('shopToySettings').append(label)});
 for(const id of ['shopMode','shopCount','shopLight','shopExpand'])$(id).onchange=()=>safe(()=>{window.__shop?.pause();profile.write({[id]:id==='shopCount'?+$(id).value:(id==='shopLight'||id==='shopExpand')?$(id).checked:$(id).value})});
 $('busLight').onchange=()=>safe(()=>profile.write({busLight:$('busLight').checked}));
 $('busMode').onchange=()=>{window.__bus?.pause?.();safe(()=>profile.write({busMode:$('busMode').value}));};
 $('bubbleMode').onchange=()=>safe(()=>{game.pause();profile.write({bubbleMode:$('bubbleMode').value});message('Режим пузырей сохранён. Микрофон включается только в выбранном звуковом режиме после подсказки.');});
 $('speechPauseMs').value=String(settings().speechRepeatPauseMs??650);
 $('speechPauseMs').onchange=()=>{settings().speechRepeatPauseMs=+$('speechPauseMs').value;save();};
 async function resources(){for(const id of resourcePacks){const state=await packStatus(id);$(id+'PackStatus').textContent=(state.complete?'Готово офлайн · ':'Доступно на устройстве '+megabytes(state.bytes)+' из ')+megabytes(packBytes(id));}}
 for(const id of resourcePacks){
  $(id+'PackDownload').onclick=async()=>{
   if(download)return;game.pause();download=new AbortController();$('packCancel').hidden=false;
   for(const name of resourcePacks){$(name+'PackDownload').disabled=true;$(name+'PackRemove').disabled=true;}
   try{await installPack(id,{signal:download.signal,onProgress:(done,total)=>{$(id+'PackStatus').textContent=megabytes(done)+' / '+megabytes(total);}});message('Набор проверен и сохранён для работы без сети.');}
   catch(error){message(error.name==='AbortError'?'Загрузка отменена. Уже проверенные файлы сохранены.':error.message);}
   finally{download=null;$('packCancel').hidden=true;for(const name of resourcePacks){$(name+'PackDownload').disabled=false;$(name+'PackRemove').disabled=false;}resources();}
  };
  $(id+'PackRemove').onclick=async()=>{if(download)return;game.pause();if(id==='speech'){game.session.stop(true);await new Promise(resolve=>{const r=indexedDB.deleteDatabase('/vosk');r.onsuccess=r.onerror=r.onblocked=resolve;});}await removePack(id);message('Удалён только скачанный набор. Настройки и ваши голосовые записи сохранены.');resources();};
 }
 $('packCancel').onclick=()=>download?.abort();
 $('speechMicTest').onclick=()=>{
  game.pause();game.session.start({mode:'attempt',commands:[],allowed:()=>!$('parent').hidden,onResult:result=>message(result.type==='attempt'?'Микрофон услышал звуковую попытку. Слово и личность говорящего не определялись.':'Тест микрофона завершён. '+(result.reason||'Можно повторить.'))});
 };
 $('speechMicStop').onclick=()=>game.session.stop(true);
 window.addEventListener('matvey:speech-diagnostics',e=>{
  const d=e.detail,m=d.metrics;$('speechDiagnostics').textContent=`Микрофон: ${d.capture||'off'} · Движок: ${d.engine||'idle'}\n${d.message||d.state}\nЗапуск: ${m.startupMs===null?'—':Math.round(m.startupMs)+' мс'} · Последняя команда: ${m.lastCommand||'—'}\nПопытки звука: ${m.attempts} · Команды: ${m.commands} · Неопределённые: ${m.uncertain}\nЗадержка после последней активности: ${m.latencyMs??'—'} мс · Уровень: ${m.level.toFixed(3)}\nРучной контроль взрослого: верные ${m.confirmed}, ложные ${m.falseTriggers}, пропуски ${m.missed}`;
 });
 document.querySelectorAll('[data-speech-qa]').forEach(button=>button.onclick=()=>{const key=button.dataset.speechQa;if(['confirmed','falseTriggers','missed'].includes(key)){game.session.metrics[key]++;game.session.status(game.session.state,'Контрольная отметка взрослого добавлена. Она не сохраняется в речевой профиль.');}});
 $('speechExport').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:'matvey-speech-profile',profile:profile.read()},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='matvey-private-speech-profile.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
 $('speechImportBtn').onclick=()=>$('speechImport').click();
 $('speechImport').onchange=async()=>{const file=$('speechImport').files?.[0];$('speechImport').value='';if(!file)return;try{if(file.size>300000)throw Error('Файл слишком большой');const json=JSON.parse(await file.text());if(json.format!=='matvey-speech-profile')throw Error('Это не копия речевого профиля');const value=profile.validate(json.profile);profile.write(value);message('Профиль загружен. Аудио и игровые достижения не менялись.');}catch(e){message('Не удалось загрузить: '+e.message);}};
 $('speechParentDetails').addEventListener('toggle',()=>{if($('speechParentDetails').open){render();resources();}});
 const parent=new MutationObserver(()=>{if($('parent').hidden){game.session.stop();}else{window.dispatchEvent(new Event('matvey:parent-open'));render();resources();}});parent.observe($('parent'),{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('matvey:profile',render);window.addEventListener('pagehide',()=>download?.abort());render();
 return {render,resources};
}
