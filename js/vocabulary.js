import {TRANSPORT_CONTEXTS,TRANSPORT_LABELS,TRANSPORT_MODELS} from './transport-data.js';
import {HOUSE_MODELS} from './house-data.js';
// Stable public content only. Personal variants and observations belong to the local profile.
export const SPEECH_LEVELS=['Понимание, действия и жесты','Звукоподражания','Отдельные слова','Два слова вместе','Короткие предложения','Простые диалоги'];
const unit=(id,ru,category,fn,models,games,real,image,animation)=>({id,ru,category,function:fn,complexity:models.findIndex(Boolean)+1,models,simple:models[2],expanded:models[4],games,real,assets:{image,animation},audioKeys:[ru],parentVariants:[],review:'unreviewed',enabled:true});
export const VOCABULARY=[
 unit('request.more','ещё','общение','просьба',['Ещё пузыри.','Пуф-пуф. Ещё!','Ещё!','Ещё пузыри!','Я хочу ещё пузыри.','Хочешь ещё? Ещё пузыри!'],['bubbles','cafe','bus','airport','orchestra'],'Подождите жеста или слова перед следующей порцией настоящих мыльных пузырей.','assets/bear-hero.webp','bubble-batch'),
 unit('request.give','дай','общение','просьба',['Протяни ладошку.','Дай.','Дай.','Дай {item}.','Дай мне {item}.','Что тебе дать? Дай {item}.'],['cafe','parcels','garden'],'Попросите друг у друга крупную игрушку.','assets/bear-hero.webp','reach'),
 unit('share.take','на','общение','передача',['Передай другу.','На!','На!','На, держи.','Это тебе. На, держи.','Тебе дать? Да. На, держи.'],['cafe','parcels','garden'],'Передайте игрушечную чашку друг другу.','assets/animal-rabbit.webp','serve'),
 unit('action.wash','мой','действия','совместное действие',['Помоем вместе.','Кап-кап!','Мой.','Мой {item}.','Давай помоем {item}.','Будем мыть? Да, мой {item}.'],['cafe'],'Вместе вымойте настоящий фрукт.','assets/bear-hero.webp','wash'),
 unit('action.stir','мешай','действия','совместное действие',['Помешаем вместе.','Меш-меш!','Мешай.','Мешай салат.','Я мешаю салат.','Что готовим? Мешаем салат.'],['cafe'],'Помешайте ложкой в пустой миске.','assets/bear-hero.webp','stir'),
 unit('action.pack','положи','действия','расположение',['Положи внутрь.','Оп!','Положи.','В коробку.','Положи подарок в коробку.','Куда положим? В коробку.'],['parcels'],'Положите большую игрушку в настоящую коробку.','assets/bear-hero.webp','pack'),
 unit('action.close','закрой','действия','совместное действие',['Закроем коробку.','Тук-тук!','Закрой.','Закрой коробку.','Я закрываю коробку.','Посылка готова? Закрой коробку.'],['parcels'],'Закройте коробку, почувствуйте картон ладонью.','assets/bear-hero.webp','close'),
 unit('action.plant','сажай','природа','совместное действие',['Посадим вместе.','Оп!','Сажай.','Посади семечко.','Я сажаю семечко.','Что посадим? Давай семечко.'],['garden'],'Сажайте растение вместе; мелкие семена держит взрослый.','assets/bear-hero.webp','plant'),
 unit('action.water','лей','природа','совместное действие',['Польём цветок.','Кап-кап!','Лей.','Лей воду.','Я поливаю цветок.','Цветок хочет пить? Лей воду.'],['garden'],'Полейте настоящий цветок маленькой лейкой.','assets/bear-hero.webp','water'),
 unit('animal.cow','корова','животные','комментарий',['Посмотри, корова.','Му-му!','Корова.','Корова мычит.','Это корова. Она мычит: му-му.','Кто пришёл? Корова. Как она говорит? Му-му!'],['live','adventure'],'Рассмотрите игрушечную корову и покормите её травой понарошку.','assets/animal-cow.webp','cow'),
 unit('social.hello','привет','общение','приветствие',['Помашем рукой.','Ау!','Привет!','Привет, мишка!','Привет, мишка Матвей!','Привет! Как дела? Хорошо!'],['phone','visitors'],'Поздоровайтесь с игрушкой голосом или жестом.','assets/bear-hero.webp','wave')
];
VOCABULARY.push(...[
 ['go','поехали',['Покажи автобус.','Би-би!','Едет.','Автобус едет.','Автобус едет по дороге.','Куда поедем? Поехали к друзьям.']],
 ['open','открой',['Покажи двери.','Тук-тук!','Открой.','Открой двери.','Автобус приехал. Открой двери.','Кто пришёл на остановку? Откроем двери.']],
 ['board','садись',['Посади друга.','Прыг-прыг!','Садись.','Привет, друг.','Друг едет в автобусе.','Кто едет в автобусе? Наш друг.']],
 ['close','закрой',['Закроем двери.','Тук-тук!','Закрой.','Закрой двери.','Двери закрыты. Можно ехать.','Все сели? Закрой двери.']]
].map(([id,ru,models])=>unit('transport.'+id,ru,'транспорт','действие',models,['bus'],'Поиграйте с настоящим игрушечным автобусом.','assets/bear-hero.webp','bus-'+id)));
VOCABULARY.push(unit('social.bye','пока','общение','прощание',['Помашем рукой.','Пока-пока!','Пока.','Пока, друг.','Друзья приехали на поляну.','Мы приехали? Да. Пока, друзья!'],['bus'],'Попрощайтесь с игрушкой голосом или жестом.','assets/bear-hero.webp','wave'));
VOCABULARY.push(unit('transport.stop','стой','транспорт','остановка',['Остановим автобус.','Стоп!','Стой.','Автобус стоит.','Автобус остановился у домика.','Остановимся? Стой, автобус!'],['bus'],'Остановите игрушечный автобус.','assets/bear-hero.webp','bus-stop'));
VOCABULARY.push(unit('transport.bus','автобус','транспорт','называние',['Покажи автобус.','Би-би!','Автобус.','Дай автобус.','Жёлтый автобус едет по дороге.','Кто едет в автобусе? Наш друг.'],['bus'],'Рассмотрите настоящий игрушечный автобус.','assets/bear-hero.webp','bus-ride'));
VOCABULARY[0].contexts={bus:['Прокатимся ещё.','Би-би!','Ещё!','Ещё поездка.','Хочу ещё прокатиться.','Поедем ещё? Да!']};
VOCABULARY[0].commandForms=['ещё пузыри','дай ещё','хочу ещё','я хочу ещё пузыри'];
for(const [id,n,sound] of [['ball','мяч','Бом!'],['bus','автобус','Би-би!'],['plane','самолёт','У-у!'],['car','машинку','Бр-р!'],['block','кубик','Тук!'],['train','паровоз','Ту-ту!']])VOCABULARY.push(unit('toy.'+id,n,'игрушки','просьба',['Покажи '+n+'.',sound,n+'.','Дай '+n+'.','Хочу '+n+'.','Зайчик, дай '+n+'. На, держи!'],['shop'],'Предложите две настоящие игрушки и примите жест, звук или слово.','assets/animal-rabbit.webp','give'));
for(const [id,models]of Object.entries(HOUSE_MODELS))VOCABULARY.push(unit(id,{'house.knock':'тук-тук','house.open':'открой','house.greet':'привет','house.enter':'заходи','house.call':'алло','house.yes':'да','house.no':'нет','house.bye':'пока','house.more':'ещё','house.give':'дай'}[id],'общение','диалог',models,['visit','phone'],'Поздоровайтесь с игрушкой, позвоните ей и помашите на прощание.','assets/bear-hero.webp','social'));
// Keep earlier vocabulary IDs, custom pronunciations and family observations shared across vehicles.
for(const [id,contexts] of Object.entries(TRANSPORT_CONTEXTS)){
 const entry=VOCABULARY.find(item=>item.id===id);
 entry.contexts={...entry.contexts,...contexts};
 entry.games=[...new Set([...entry.games,...Object.keys(contexts)])];
}
for(const [id,models] of Object.entries(TRANSPORT_MODELS)){
 VOCABULARY.push(unit(id,TRANSPORT_LABELS[id],'транспорт','действие',models,['airport','railway'],
  'Посадите игрушечного пассажира и вместе отправьте транспорт в путь.','assets/bear-hero.webp','travel'));
}
const byId=new Map(VOCABULARY.map(v=>[v.id,v]));
export const vocabularyEntry=id=>byId.get(id);
export const speechModel=(id,level=3,vars={})=>{const entry=byId.get(id);return ((entry?.contexts?.[vars.game]||entry?.models)?.[Math.max(0,Math.min(5,level-1))]||entry?.ru||'').replace(/\{(\w+)\}/g,(_,key)=>vars[key]||'предмет');};
export const OBSERVATION_STATES=[['encountered','Встречалось в игре'],['understands','Понимает'],['imitates','Пробует повторить'],['prompted','Использует с подсказкой'],['independent','Использует самостоятельно'],['realLife','Использует в реальной жизни']];
export const SKILLS=[['understanding','Понимание'],['actions','Действия'],['imitation','Подражание'],['sounds','Звукоподражания'],['words','Слова'],['phrases','Сочетания слов'],['dialogue','Диалог']];

export function createSpeechProfile(getState,save){
 let simpler=false;
 const defaults=()=>({version:1,level:Math.max(1,Math.min(6,(getState().stage||1)+1)),skills:{},variants:{},review:{},disabled:[],observations:{},suggestions:false,transportMode:'touch',transportQuality:'balanced',transportScenarios:['airport','railway'],transportMuted:[]});
 const read=()=>({...defaults(),...(getState().speechProfile||{})});
 const write=patch=>{const prior=getState().speechProfile;getState().speechProfile={...read(),...patch};if(!save()){getState().speechProfile=prior;throw Error('Не удалось сохранить настройки на устройстве');}window.dispatchEvent(new Event('matvey:profile'));};
 const valid=p=>{
  if(!p||p.version!==1||!Number.isInteger(p.level)||p.level<1||p.level>6)throw Error('Неверный профиль');
  const result={...defaults(),level:p.level,suggestions:!!p.suggestions,busLight:!!p.busLight,houseMode:['touch','attempt','command'].includes(p.houseMode)?p.houseMode:'touch',houseLight:!!p.houseLight,houseGuests:Array.isArray(p.houseGuests)&&p.houseGuests.some(x=>['bunny','fox','duck'].includes(x))?[...new Set(p.houseGuests.filter(x=>['bunny','fox','duck'].includes(x)))]:['bunny','fox','duck'],houseMuted:Array.isArray(p.houseMuted)?p.houseMuted.filter(x=>typeof x==='string'&&x.length<=180).slice(0,500):[],shopMode:['touch','attempt','command'].includes(p.shopMode)?p.shopMode:'touch',shopLight:!!p.shopLight,shopExpand:p.shopExpand!==false,shopCount:p.shopCount===2?2:3,shopToys:Array.isArray(p.shopToys)?p.shopToys.filter(x=>['ball','bus','plane','car','block','train'].includes(x)):undefined,busMode:['touch','attempt','command'].includes(p.busMode)?p.busMode:'touch',bubbleMode:['touch','attempt','command'].includes(p.bubbleMode)?p.bubbleMode:'touch'};
  if(['touch','attempt','command'].includes(p.transportMode))result.transportMode=p.transportMode;
  if(['high','balanced','light'].includes(p.transportQuality))result.transportQuality=p.transportQuality;
  if(Array.isArray(p.transportScenarios)){
   const routes=['airport','railway'].filter(id=>p.transportScenarios.includes(id));
   if(routes.length)result.transportScenarios=routes;
  }
  if(Array.isArray(p.transportMuted))result.transportMuted=[...new Set(p.transportMuted.filter(text=>typeof text==='string'&&text.length<=180))].slice(0,500);
  for(const [key] of SKILLS)if(Number.isInteger(p.skills?.[key])&&p.skills[key]>=1&&p.skills[key]<=6)result.skills[key]=p.skills[key];
  result.disabled=VOCABULARY.filter(v=>p.disabled?.includes(v.id)).map(v=>v.id);
  for(const v of VOCABULARY){
   if(Array.isArray(p.variants?.[v.id]))result.variants[v.id]=p.variants[v.id].filter(x=>typeof x==='string'&&/^[а-яё -]{1,40}$/i.test(x)).slice(0,8);
   if(['unreviewed','approved'].includes(p.review?.[v.id]))result.review[v.id]=p.review[v.id];
   if(p.observations?.[v.id])result.observations[v.id]=Object.fromEntries(OBSERVATION_STATES.map(([key])=>[key,!!p.observations[v.id][key]]));
  }return result;
 };
 return {read,write,validate:valid,level:(skill)=>Math.max(1,(read().skills[skill]||read().level)-(simpler?1:0)),simpler:()=>simpler,
  simplify:()=>{simpler=!simpler;window.dispatchEvent(new Event('matvey:profile'));return simpler;},
  enabled:id=>!read().disabled.includes(id),variants:id=>read().variants[id]||[],
  encounter:id=>{const p=read();if(!p.observations[id]?.encountered)write({observations:{...p.observations,[id]:{...p.observations[id],encountered:true}}});},
  suggest:()=>{const p=read();return p.suggestions&&p.level<6&&Object.values(p.observations).filter(v=>v.independent||v.realLife).length>=3?p.level+1:null;}
 };
}
