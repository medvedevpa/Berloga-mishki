// Prepared local dialogue. Every level can be completed by touching the same object.
import {normalizePhrase, sentenceParts} from './local-voice.js';

export const TRANSPORT_LABELS = {
  'transport.baggage':'багаж', 'transport.engine':'мотор', 'transport.fly':'лети',
  'transport.land':'вниз', 'transport.exit':'выходи', 'transport.wagon':'вагон',
  'transport.couple':'цепляй'
};

export const TRANSPORT_MODELS = {
  'transport.baggage':['Положи чемодан в самолёт.', 'Оп! Чемодан на борт.', 'Багаж.', 'Грузим багаж.', 'Я положу чемодан в самолёт.', 'Что возьмём с собой? Мой чемодан!'],
  'transport.engine':['Покажи мотор.', 'У-у-у!', 'Мотор.', 'Заводи мотор.', 'У самолёта гудит мотор.', 'Слышишь мотор? Можно в путь!'],
  'transport.fly':['Покажи, как летит самолёт.', 'У-у-у!', 'Лети!', 'Самолёт летит.', 'Зайчик летит в самолёте.', 'Кто летит над лесом? Зайчик и его друг.'],
  'transport.land':['Опусти ладошку вниз.', 'Ш-ш-ш!', 'Вниз.', 'Летим вниз.', 'Самолёт опускается на землю.', 'Куда садится самолёт? На полосу.'],
  'transport.exit':['Помоги друзьям выйти.', 'Топ-топ!', 'Выходи!', 'Друзья выходят.', 'Друзья выходят из самолёта.', 'Кто прилетел? Наши друзья!'],
  'transport.wagon':['Покажи вагон.', 'Ту-ту!', 'Вагон.', 'Выбери вагон.', 'Я выбираю вагон для поезда.', 'Что прицепим к поезду? Этот вагон!'],
  'transport.couple':['Подвинь вагон к поезду.', 'Щёлк!', 'Цепляй!', 'Соедини вагоны.', 'Прицепи вагон к паровозу.', 'Чего не хватает? Ещё одного вагона!']
};

// Reuse the same profile switches, word variants and observations as the bus.
const moreAir = ['Покажи ещё раз.', 'У-у-у!', 'Ещё!', 'Ещё полёт.', 'Хочу ещё раз полететь.', 'Полетим ещё? Да, полетим!'];
const moreRail = ['Покажи ещё раз.', 'Ту-ту!', 'Ещё!', 'Ещё поездка.', 'Хочу ещё раз поехать.', 'Поедем ещё? Да, поедем!'];
export const TRANSPORT_CONTEXTS = {
  'request.more':{airport:moreAir, railway:moreRail},
  'transport.open':{airport:['Открой дверь самолёта.', 'Тук-тук!', 'Открой.', 'Открой дверь.', 'Открой дверь для друзей.', 'Как попасть в самолёт? Откроем дверь.']},
  'transport.board':{
    airport:['Посади зайчика.', 'Топ-топ!', 'Садись!', 'Зайчик, садись!', 'Зайчик садится в самолёт.', 'Кто сядет в самолёт? Наш друг.'],
    railway:['Посади друга в вагон.', 'Топ-топ!', 'Садись!', 'Садись в вагон.', 'Друг садится в поезд.', 'Кто поедет с нами? Наш друг.']
  },
  'transport.go':{railway:['Покажи поезд.', 'Ту-ту!', 'Поехали!', 'Поезд едет.', 'Зайчик едет в поезде.', 'Куда поедем? К лесной станции.']},
  'transport.stop':{
    airport:['Покажи ладошку.', 'Стоп!', 'Стой.', 'Подожди меня.', 'Давай остановим игру.', 'Хочешь передохнуть? Остановимся.'],
    railway:['Покажи ладошку.', 'Стоп!', 'Стой.', 'Поезд стоит.', 'Поезд стоит на станции.', 'Где остановимся? На станции.']
  }
};

const air = {
  baggage:['transport.baggage','Положим багаж на борт?',{load:'Погрузить чемодан'}],
  door:['transport.open','Друзья у трапа. Откроем дверь?',{open:'Открыть дверь'}],
  board:['transport.board','Кто летит с нами?',{board:'Посадить друзей'}],
  engine:['transport.engine','Все на местах. Заводим мотор?',{start:'Завести мотор'}],
  runway:['transport.fly','Полоса свободна. Полетим?',{fly:'Взлететь'}],
  sky:['transport.land','Внизу лес. Приземлимся?',{land:'Приземлиться'}],
  arrival:['transport.exit','Мы прилетели. Кому помочь выйти?',{exit:'Помочь выйти'}],
  done:['request.more','Хочешь полететь ещё?',{again:'Полететь ещё'}]
};
const rail = {
  wagons:['transport.wagon','Какой вагон прицепим?',{coach:'Пассажирский вагон',freight:'Грузовой вагон'}],
  passengers:['transport.board','Кто поедет в вагоне?',{board:'Посадить друга'}],
  platform:['transport.go','Отправляемся со станции?',{go:'Поехали'}],
  station:['transport.board','На станции ждёт ещё один друг.',{board:'Взять пассажира'}],
  crossing:['transport.go','Поедем через мост и тоннель?',{go:'Поехали'}],
  done:['request.more','Хочешь прокатиться ещё?',{again:'Прокатиться ещё'}]
};
const routes = {airport:air, railway:rail};
export const TRANSPORT_DURATIONS = {
  airport:{loadingBag:1600, opening:1300, boarding:4600, starting:1800, takingOff:6800, landing:7000, exiting:4200},
  railway:{coupling:1600, boarding:2700, travelling:6200, collecting:2600, crossingRoute:8500}
};
export const travelStages = new Set(['takingOff','landing','travelling','crossingRoute']);
export function transportTurn({game, stage, wagons=[]}) {
  const row=routes[game]?.[stage];
  if (!row) return null;
  const [key,question,actions]=row;
  if (stage==='wagons' && wagons.length) return {
    key:'transport.couple', question:'Прицепим второй вагон?',
    actions:Object.fromEntries(Object.entries(actions).filter(([id])=>!wagons.includes(id)))
  };
  return {key,question,actions};
}
export const TRANSPORT_PHRASES = [...new Set([
  ...Object.values(TRANSPORT_MODELS).flat(),
  ...Object.values(TRANSPORT_CONTEXTS).flatMap(contexts=>Object.values(contexts).flat()),
  ...[...Object.values(air),...Object.values(rail)].map(row=>row[1]),
  'Прицепим второй вагон?'
].flatMap(line=>[line,...sentenceParts(line)]))];

// Words in the distributed Russian model, with human-readable homophones only for shared sounds.
// «Цепляй» and «у-у-у» are modeled in dialogue/attempt mode. They are absent from Gr.fst.
const forms = {
  load:['багаж','грузи','грузи багаж','положи чемодан','чемодан'],
  open:['открой','открой дверь'], board:['садись','садимся','заходи','зайчик садись'],
  start:['заводи','заведи мотор','мотор','поехали'],
  fly:['лети','летим','вверх','взлетай','поехали'], land:['вниз','летим вниз','садимся'],
  exit:['выходи','выходим'], again:['ещё','ещё раз','снова','давай ещё'],
  coach:['пассажирский','пассажирский вагон'], freight:['грузовой','грузовой вагон'],
  go:['поехали','вперёд','едем','ту ту'], stop:['стой','стоп','подожди'],
  resume:['поехали','продолжим'], refuse:['нет','не хочу','не надо']
};
const singleWagon=['вагон','соедини','соедини вагоны'];
const outside = [...new Set([...Object.values(forms).flat(),...singleWagon,'мама','папа','привет','самолёт','поезд','не лети','не открывай дверь','не грузи багаж','не хочу ехать','не хочу лететь','не надо ехать','не выходи','грузовой или пассажирский','вверх или вниз','стой или поехали'])];

export function transportCommands(state,profile) {
  const turn=transportTurn(state), actions=Object.keys(turn?.actions||{});
  const entries=[];
  function add(id,key,words,variants=true) {
    entries.push({id,word:words[0],forms:words.slice(1),variants:variants?(profile?.variants?.(key)||[]):[],enabled:profile?.enabled?.(key)!==false});
  }
  if(state.paused) add('resume','transport.go',forms.resume);
  else if (travelStages.has(state.stage)) add('stop','transport.stop',forms.stop);
  else for(const id of actions){
    const choice=id==='coach'||id==='freight', onlyChoice=choice && actions.length===1;
    // A generic «вагон» cannot choose between two distinct offered wagons.
    add(id,turn.key,onlyChoice?[...forms[id],...singleWagon]:forms[id],!choice || onlyChoice);
  }
  if (!entries.length) return [];
  add('refuse','house.no',forms.refuse,false);
  const used=new Set(entries.flatMap(c=>[c.word,...c.forms,...c.variants].map(normalizePhrase)));
  entries.push({id:'outside',word:'другие слова',forms:outside.filter(s=>!used.has(normalizePhrase(s))),variants:[],enabled:false});
  return entries;
}
export function matchTransportResult(result,state,profile){
  if(result?.type!=='command')return null;
  const text=normalizePhrase(result.text), tokens=text.split(' ');
  if(result.id!=='refuse' && tokens.some(word=>['не','нет','или'].includes(word)))return null;
  const hits=transportCommands(state,profile).filter(c=>c.enabled && [c.word,...c.forms,...c.variants].some(word=>normalizePhrase(word)===text));
  return hits.length===1 && hits[0].id===result.id ? result.id : null;
}
