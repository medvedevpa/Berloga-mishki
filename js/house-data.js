import {normalizePhrase, sentenceParts} from './local-voice.js';

export const HOUSE_GUESTS = {
  bunny: {name: 'Зайчик', to: 'зайчику', object: 'зайчика', toy: 'ball', show: 'Смотри, как катится мяч!', sound: 'Прыг-прыг!'},
  fox: {name: 'Лисичка', to: 'лисичке', object: 'лисичку', toy: 'bus', show: 'Би-би! Поехали вместе?', sound: 'Топ-топ!'},
  duck: {name: 'Уточка', to: 'уточке', object: 'уточку', toy: 'block', show: 'Кря-кря! Вот моя башенка.', sound: 'Кря-кря!'}
};

export const HOUSE_TOYS = {
  ball: {name:'мяч', action:'Катим мяч друг другу.'},
  bus: {name:'автобус', action:'Прокатим автобус вместе.'},
  block: {name:'кубик', action:'Кубик на кубик. Башня!'}
};

// The shared Vocabulary Engine fills these templates with the current guest/toy.
export const HOUSE_MODELS = {
  'house.knock': ['Покажи дверь.', 'Тук-тук!', 'Кто там?', 'Кто пришёл?', 'Кто стучится в дверь?', 'Тук-тук! Можно к вам?'],
  'house.open': ['Нажми на ручку.', 'Тук-тук!', 'Открой.', 'Открой дверь.', 'Давай откроем дверь.', 'Можно к нам? Открой дверь.'],
  'house.greet': ['Помаши лапкой.', 'Ау!', 'Привет!', 'Привет, {guest}!', 'Я рад тебя видеть!', 'Привет, {guest}! Как дела?'],
  'house.enter': ['Позови лапкой.', 'Топ-топ!', 'Заходи!', 'Заходи, {guest}!', '{guest}, заходи в гости.', 'Можно к тебе в гости? Заходи!'],
  'house.call': ['Приложи руку к уху.', 'Алло-алло!', 'Алло!', 'Алло, {guest}!', 'Алло! Я тебя слышу.', 'Алло, {guest}! Как дела?'],
  'house.yes': ['Кивни головой.', 'Угу!', 'Да.', 'Да, хочу.', 'Да, давай поиграем.', 'Поиграем вместе? Да, давай!'],
  'house.no': ['Покачай головой.', 'Не-а!', 'Нет.', 'Не хочу.', 'Я пока не хочу.', 'Хочешь ещё? Пока не хочу.'],
  'house.bye': ['Помаши рукой.', 'Пока-пока!', 'Пока!', 'Пока, {guest}!', 'До встречи, {guest}!', 'Уже пора? Пока, {guest}!'],
  'house.more': ['Покажи ещё раз.', 'Ещё-ещё!', 'Ещё!', 'Ещё раз!', 'Хочу поиграть ещё.', 'Поиграем ещё? Да!'],
  'house.give': ['Покажи игрушку.', 'На!', 'Дай.', 'Дай {toy}.', 'Дай мне {toy}.', 'Во что поиграем? Дай {toy}.']
};

export const LINES = {
  knock:'Тук-тук! Кто пришёл?', hello:'Привет!', choose:'Во что поиграем?',
  phoneHello:'Алло! Привет!', contacts:'Кому позвоним?', incoming:'Слышишь? Тебе звонят.',
  talk:'Показать ещё?', friendBye:'Пока!', done:'Кого пригласим теперь?',
  ended:'Трубка на месте.', next:'Можно позвать ещё одного гостя.'
};

export const HOUSE_PHRASES = (() => {
  const full = [...Object.values(LINES)];
  for (const guest of Object.values(HOUSE_GUESTS)) {
    full.push(guest.sound, guest.show);
    for (const toy of Object.values(HOUSE_TOYS)) {
      full.push(toy.action);
      for (const levelModels of Object.values(HOUSE_MODELS)) for (const line of levelModels) {
        full.push(line.replaceAll('{guest}', guest.name).replaceAll('{toy}', toy.name));
      }
    }
  }
  return [...new Set(full.flatMap(text => [text, ...sentenceParts(text)]))];
})();

const OPEN = ['открой','открой дверь','открывай','открывай дверь','тук тук'];
const GREET = ['привет','здравствуй','ау','заходи','заходи в гости','привет друг','привет привет'];
const BYE = ['пока','пока пока','до встречи','до свидания'];
const ACCEPT = ['да','беру трубку','возьми трубку','ответь','алло'];
const REFUSE = ['нет','не хочу','не надо','пока не хочу'];

function entry(id, words, profile, key) {
  return {id, enabled:!key||profile?.enabled?.(key)!==false, word:words[0], forms:words.slice(1), variants:key ? (profile?.variants?.(key)||[]) : []};
}

function commandsForTurn(state, profile) {
  const {game,stage,guest,guests=Object.keys(HOUSE_GUESTS)}=state;
  const name=HOUSE_GUESTS[guest]?.name.toLowerCase();
  const cmd=(id, words, key)=>entry(id, words, profile, key);
  if(game==='visit') {
    switch(stage) {
      case 'knock': return [cmd('open',OPEN,'house.open')];
      case 'greet': return [cmd('hello',[...GREET,...(name?['привет '+name,name+' заходи в гости']:[])],'house.greet')];
      case 'choose': return Object.entries(HOUSE_TOYS).map(([id,t])=>cmd(id,[t.name,'дай '+t.name,'хочу '+t.name],'toy.'+id));
      case 'farewell': return [cmd('bye',[...BYE,...(name?['пока '+name]:[])],'house.bye')];
      case 'done': return [cmd('next',['ещё','ещё раз','зови гостя','позови гостя'],'house.more')];
      default: return [];
    }
  }
  switch(stage) {
    case 'contacts': return guests.filter(id=>HOUSE_GUESTS[id]).map(id=>{
      const g=HOUSE_GUESTS[id];return cmd(id,[g.name.toLowerCase(),g.to,'позвони '+g.to,'позови '+g.object]);
    });
    case 'incoming': return [cmd('answer',ACCEPT,'house.yes'),cmd('hangup',BYE,'house.bye')];
    case 'hello': return [cmd('hello',['алло','алло алло','привет','слушаю','да','ау',...(name?['алло '+name,'привет '+name]:[])],'house.call'),cmd('hangup',BYE,'house.bye')];
    case 'talk': return [cmd('again',['да','ещё','ещё раз','давай','да хочу','покажи ещё'],'house.more'),cmd('hangup',BYE,'house.bye')];
    case 'ended': return [cmd('next',['позвони ещё','ещё','ещё раз'],'house.more')];
    default: return [];
  }
}

const distractors = ['не открывай','не открывай дверь','не открой дверь','не заходи','не звони','не звони зайчику','не хочу звонить','не хочу мяч','не давай мяч','дай мяч или автобус','мяч или автобус','дай мяч и кубик','кто пришёл','мама','папа',
  ...OPEN,...GREET,...ACCEPT,...BYE,'покажи ещё','зайчик','лисичка','уточка','мяч','автобус','кубик'];

export function houseCommands(state, profile) {
  const actions=commandsForTurn(state,profile);
  if (!actions.length) return [];
  const refuse=entry('refuse',REFUSE,profile,'house.no');
  const used=new Set([...actions,refuse].flatMap(c=>[c.word,...c.forms,...c.variants].map(normalizePhrase)));
  return [...actions,refuse,{id:'outside',word:'другие слова',forms:distractors.filter(s=>!used.has(normalizePhrase(s)))}];
}

export function matchHouseResult(result, state, profile) {
  if(result?.type!=='command') return null;
  const text=normalizePhrase(result.text);
  const hits=houseCommands(state,profile).filter(cmd=>cmd.enabled!==false).filter(cmd=>[cmd.word,...cmd.forms,...(cmd.variants||[])].some(s=>normalizePhrase(s)===text));
  if(hits.length!==1||hits[0].id!==result.id||result.id==='outside')return null;
  if(result.id!=='refuse'&&text.split(' ').some(word=>['не','нет','или'].includes(word)))return null;
  return result.id;
}
