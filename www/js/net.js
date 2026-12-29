
/* ---------- кто сейчас может действовать ---------- */
// isLocal — герой, которым управляют с этого телефона (не компьютер и не игрок с другого телефона)
const isLocal=q=>!!q&&!q.cpu&&(!S||!S.online||q.net===NET.id);
const lockedTurn=()=>!!(S&&!S.over&&S.players[S.cur]&&!isLocal(S.players[S.cur]));
// Действие игрока. В сетевой партии оно сначала уходит на сервер и выполняется на всех телефонах,
// когда сервер разошлёт его обратно — так у всех одинаковый порядок событий.
function act(a,d={}){
  if(!S||S.over)return;
  if(!S.online)return doAct(a,d);
  // отправлять только то, что можно сделать прямо сейчас: не во время анимации броска,
  // не дважды и не раньше, чем телефон догнал все ходы соперников
  if(!isLocal(P())||NET.sent||NET.queue.length)return;
  if(a==='tp'?!(S.phase==='tp'&&S.tp):(!netIdle()||!PHASE_OK[a]?.()))return;
  NET.sent=true;netInput({a,...d});
}
const PHASE_OK={roll:()=>S.phase==='roll',skip:()=>S.phase==='roll',hide:()=>S.phase==='roll',cloak:()=>S.phase==='roll',ghost:()=>S.phase==='roll',move:()=>S.phase==='move',exit:()=>S.phase==='exit',
  potion:()=>['roll','move','exit'].includes(S.phase),adpot:()=>['roll','move','exit'].includes(S.phase)&&adPotDet(P()),haste:()=>['roll','move'].includes(S.phase),brave:()=>S.phase==='roll',bag:()=>['roll','move'].includes(S.phase),claim:()=>true,
  dact:()=>S.phase==='move'&&coopOn(),dend:()=>S.phase==='move'&&coopOn(),shoot:()=>S.phase==='move'&&coopOn(),dismantle:()=>S.phase==='move'&&coopOn(),abil:()=>abilOk(P())&&!abilPhase(P())};
function doAct(a,d){
  switch(a){
    case'roll':return rollD4();
    case'skip':return skipTurn();
    case'hide':return hideTurn();
    case'cloak':return useCloak();
    case'ghost':return useGhost();
    case'haste':return useHaste();
    case'brave':return useBrave();
    case'move':{const o=options(P()).find(o=>o.r===d.r&&o.c===d.c&&!!o.jump===!!d.j);return o?move(o):undefined;}
    case'exit':return doExit(d.r,d.c);
    case'potion':return drinkAct();
    case'adpot':return adPotion();
    case'bag':return useScrollBag(d);
    case'claim':return claimVictory(P());
    case'dact':return descAction(d.k,d);
    case'dend':return descEndTurn();
    case'shoot':return d&&d.k?spellAct(d):shootAct(d);   // t171: d.k = 'fire' | 'freeze'
    case'dismantle':return dismantleWall(d.r,d.c);   // t244: демонтаж щита-баррикады Стража (0 ОД)
    case'abil':return useAbility();
    case'tp':if(S.phase==='tp'&&S.tp&&S.tp.spots.some(([r,c])=>r===d.r&&c===d.c))S.tp.res([d.r,d.c]);return;
  }
}  
function useHaste(){
  const p=P();
  if((S.phase!=='roll'&&S.phase!=='move')||rolling)return;
  if(!(p.hasteP>0))return;
  if(S.phase==='roll'&&p.haste>0)return;   // «уже действует» — только до броска
  if(S.phase==='move'){
    p.hasteP--;sfx('speed');
    p.moves+=2;
    addLog(`${p.name} выпил зелье скорости: +2 к шагам этого хода.`);
    if(isLocal(p))toast('Зелье скорости: +2 к шагам этого хода',2600);
    render();return;
  }
  p.hasteP--;p.haste=3;sfx('speed');
  addLog(`${p.name} выпил зелье скорости: 3 хода +1 шаг к броску d4.`);
  if(isLocal(p))toast('Зелье скорости: 3 хода +1 шаг к броску d4',2600);
  render();showRollPop(p);
}
function useBrave(){
  const p=P();if((S.phase!=='roll'&&S.phase!=='move')||rolling||!(p.brave>0)||p.braveB)return;
  p.brave--;p.braveB=1;sfx('potion');
  addLog(`${p.name} выпил зелье бесстрашия: следующая проверка против нежити и потусторонних тварей пройдёт на +20.`);
  if(isLocal(p))toast('Зелье бесстрашия: +20 к следующей проверке против нежити и потусторонних тварей',2600);
  render();if(S.phase==='roll')showRollPop(p);
}
/* ---------- игра по сети ---------- */
// Адрес сервера: ?server=wss://… в адресе страницы, window.DRAGON_SERVER или значение по умолчанию.
const NET_SERVER=(()=>{let u='';try{u=new URLSearchParams(location.search).get('server')||'';}catch(e){}
  u=u||window.DRAGON_SERVER||
    // веб-версия на самом сервере (https://<проект>.relaxdev.ru/) — подключаемся к нему же
    (/\.relaxdev\.ru$/.test(location.hostname)?'wss://'+location.host:'wss://dragla2.relaxdev.ru');   // второй сервер: список открытых комнат (игра 0.7+)
  if(!/\/ws$/.test(u))u=u.replace(/\/+$/,'')+'/ws';return u;})();
// версия правил: в одной комнате могут играть только телефоны с одинаковой версией игры
const NET_PROTO=40;   // 40: t203 — «Спуск»: пленник (дальний зал, шаг каждый раунд, 20% пропуск, погоня, Берсерк несёт dact k:'carry'), защита алтаря (½ ♥, 10 раундов, ×1.3 по отряду), зелья Алхимика (S.pud: масло/огонь/кислота), болезнь шамана и яд ведьмы, ритуал снятия проклятия (scn a:'uncurse'), «Скрытое перемещение» Следопыта (a:'shoot' k:'sneak')
// было: const NET_PROTO=39;   // 39: t195 — «Спуск»: боеприпасы (p.ammo: Лучница 15 стрел, Следопыт 10 болтов; выстрел и «Прицельный» тратят 1), стрелы/болты у Боровика и в находках, отброс врага «Натиском» (S.cells…from/fly), «Натиск» +6
// было: const NET_PROTO=38;   // 38: t191 — «Спуск»: пленник сам идёт к точке (1 шаг, 2 отдыха, растворяется), большой зал алтаря 8×8 (S.hall, so.k='altarpart'), другая генерация этажей «Защита/Уничтожение алтаря»
// было: const NET_PROTO=37;   // 37: t186 — «Спуск»: обстановка залов (клетка со скелетом — непроходимая глыба x.cage, декор у стен x.wd)
// было: const NET_PROTO=36;   // 36: t181 — «Спуск»: монстрам +1 ♥ (monHp), без стартового меча, «!» и лупа в нижней панели (локально)
// было: const NET_PROTO=35;   // 35: t180 — «Спуск»: умения aim/sense/flask/charge (a:'shoot' k:…), колонна этажа «Рычаги» (S.levF), камера без поворота
// было: const NET_PROTO=34;   // 34: t177 — «Спуск»: босс ходит, лестница после босса (S.exitOpen/S.bossUp), стрелки меняют позицию
// было: const NET_PROTO=33;   // 33: t174 — «Спуск»: Страж «Щит стража» и Воин «Боевой дух» (a:'shoot' k:'shield'|'morale'), монстры-стрелки (бес-огнеметатель, скелет-лучник)
// было: const NET_PROTO=32;   // 32: t171 — «Спуск»: ловушки бьют соседей, газ травит, помощь соратнику (dact k:'help'), заклинившие двери, заклинания Чародейки/Ведуньи (a:'shoot' с k:'fire'|'freeze'), заморозка монстров
// было: const NET_PROTO=31;   // 31: t169 — сценарии этажей «Спуска» (цель уровня, модификатор d6, действие dact k:'scn', запечатанная лестница)
// было: const NET_PROTO=30;   // 30: t138 — после последнего шага во всех режимах пауза, на кубике «X», затем ход переходит (иначе старый клиент уйдёт в ход раньше)
// было: const NET_PROTO=29;   // 29: t137 — умения вернулись к «родной» характеристике, но «Ярость» и «Второй удар» работают в любой боевой проверке; в «Спуске» ход людей сам не кончается (раньше шла общая логика)
// было: const NET_PROTO=28;   // 28: t136 — способности героев (Второй удар, Ярость, Верный шаг, Иней) доступны в любой проверке (кнопки окна броска и встречи героев считаются иначе), значок двери вместо вопроса «Исследовать дальше?» (то же действие a:'dact' k:'door')
// было: const NET_PROTO=27;   // 27: t133 — дальний бой в «Спуске» (действие a:'shoot', штраф ближнего боя лучнице и следопыту), мимик — один бой за ход, «Сердце некроманта» на боссов, пауза 2 с перед сменой героя в Арене, табличка этажа
// было: const NET_PROTO=26;   // 26: t131 — «Ярость» берсерка во встрече героев (лишнее окно), урон героя в «Спуске» считается от итогового броска (сила + «Ярость»)
// было: const NET_PROTO=25;   // 25: реклама VK — «Второй шанс» после гибели (окно с роликом через синхронные окна партии) и действие a:'adpot' (зелье за ролик); без них старые клиенты разошлись бы
// было: const NET_PROTO=24;   // 24: Арена — другой набор стартовых свитков (без «Сердца некроманта» и «Призыва зверя»)
// было: const NET_PROTO=23;   // 23: «Спуск» — без обрывка карты и камня судьбы, Огненный вождь стал 7-м боссом (седьмой по кругу), другой выбор рядовых монстров
// было: const NET_PROTO=22;   // 22: классы героев — характеристики к проверкам d20 и способности (старые клиенты в одной комнате разошлись бы в бросках)
// было: const NET_PROTO=21;   // 21: вопрос о выходе — один раз на попадание на край (после «Остаться» не повторяется в этом ходу)
// было: const NET_PROTO=20;   // 20: чат в сетевой партии (сообщения a:'chat' идут мимо очереди ходов)
// было: const NET_PROTO=19;   // 19: «Спуск» — огр-босс 1-го этажа (6 боссов), огр и минотавр в рядовых только с 3-го этажа
// было: const NET_PROTO=18;   // 18: «Спуск» — ловушки срабатывают 1 раз, обезвредить можно 4 вида, монстры обходят вещи, появление только в залах без героев
// было: 17: «Спуск» — переход в открытый зал за шаги, передача вещей из инвентаря
// было: const NET_PROTO=16;   // 16: зелье до броска, зелье скорости из инвентаря, вопрос перед выходом из подземелья   // 15: «Спуск» — фазы раунда и очки действий (правила изменились — старые клиенты в комнату не попадут)
const NET={ws:null,id:null,token:null,room:null,queue:[],lastSeq:0,sent:false,drops:[],connecting:null,
  onRoom:null,onStart:null,onError:null,pendingStart:null,stuck:0,lost:0};
try{NET.token=sessionStorage.getItem('dragon-net-token');}catch(e){}
function netSend(m){if(NET.ws&&NET.ws.readyState===1){try{NET.ws.send(JSON.stringify(m));return true;}catch(e){}}return false;}
function netInput(d){
  d.turn=S.turnNo;d.n=Math.random().toString(36).slice(2,10)+Date.now().toString(36);
  NET.pending=d;NET.pendingAt=Date.now();
  if(!netSend({t:'input',d}))toast('Нет связи с сервером — действие отправится после переподключения.');
}
// действие ушло, но ответа нет (связь моргнула) — отправить ещё раз; сервер не задвоит его
function netResend(){if(NET.pending&&S&&S.online&&!S.over){NET.pendingAt=Date.now();netSend({t:'input',d:NET.pending});}}
function netConnect(){
  if(NET.ws&&NET.ws.readyState===1&&NET.id)return Promise.resolve();
  if(NET.connecting)return NET.connecting;
  NET.connecting=new Promise((res,rej)=>{
    let ws,ok=false;
    try{ws=new WebSocket(NET_SERVER);}catch(e){NET.connecting=null;rej(e);return;}
    const to=setTimeout(()=>{if(!ok){try{ws.close();}catch(e){}NET.connecting=null;rej(new Error('timeout'));}},75000);
    ws.onopen=()=>{NET.ws=ws;ws.send(JSON.stringify({t:'hello',token:NET.token,lastSeq:NET.lastSeq,gid:NET.gid}));};
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}
      NET.lastMsg=Date.now();
      if(m.t==='welcome'){ok=true;clearTimeout(to);NET.id=m.id;NET.token=m.token;try{sessionStorage.setItem('dragon-net-token',m.token);}catch(x){}NET.connecting=null;
        if(NET.room&&!m.room)netRoomLost();          // сервер перезапускался — комнаты больше нет
        else if(NET.pending)setTimeout(()=>{if(NET.pending)netResend();},1500);
        res();}
      netMsg(m);};
    ws.onclose=()=>{clearTimeout(to);if(NET.ws===ws)NET.ws=null;if(!ok){NET.connecting=null;rej(new Error('closed'));}else netLost();};
    ws.onerror=()=>{};
  });
  return NET.connecting;
}
// связь оборвалась — пробуем вернуться в ту же комнату и партию
async function netLost(){
  if(!NET.room||NET.lost)return;
  NET.lost=Date.now();toast('Связь потеряна — переподключаемся…',0);
  while(NET.room&&Date.now()-NET.lost<60000){
    try{await netConnect();NET.lost=0;toast('Связь восстановлена.');return;}catch(e){}
    await new Promise(r=>setTimeout(r,2500));
  }
  NET.lost=0;
  if(NET.room){toast('Не удалось переподключиться к серверу.',0);
    if(S&&S.online&&!S.over){await modal({local:true,icon:'⚠',tone:'fire',title:'Связь потеряна',sub:'Игра по сети',text:'Не удалось вернуться в партию. Твоим героем теперь играет компьютер.',buttons:[{label:'В меню',cls:'primary'}]});netLeave();newGame();}}
}
function netLeave(){netSend({t:'leave'});NET.room=null;NET.queue=[];NET.drops=[];NET.sent=false;NET.pending=null;NET.pendingStart=null;}
// комната пропала на сервере (перезапуск, обновление) — сказать игроку и вернуть в меню
async function netRoomLost(){
  const inGame=S&&S.online&&!S.over;
  NET.room=null;NET.queue=[];NET.drops=[];NET.sent=false;NET.pending=null;
  if(NET.onError){NET.onError({msg:'Комната закрылась: сервер игры перезапускался. Создай комнату заново.'});return;}
  if(inGame){S.over=true;toast('Сервер игры перезапустился — партия прервана.',0);
    await modal({local:true,icon:'⚠',tone:'fire',title:'Партия прервана',sub:'Игра по сети',text:'Сервер игры перезапустился, и комната закрылась. Создай новую комнату и пригласи друзей ещё раз.',buttons:[{label:'В меню',cls:'primary'}]});
    $('toast').hidden=true;newGame();}
}
function netMsg(m){
  switch(m.t){
    case'room':NET.room=m.room;if(NET.onRoom)NET.onRoom();if(S&&S.online)render();break;
    case'rooms':if(NET.onRooms)NET.onRooms(m);break;
    case'error':if(NET.onError)NET.onError(m);else toast(m.msg);if(NET.sent&&S&&S.online)NET.sent=false;break;
    case'resume':
      if(m.gid===NET.gid)break;               // это наша партия — дошлют только пропущенное
      // старт партии прошёл мимо (связь моргнула) — входим в неё сейчас; ходы придут следом
      if(S&&S.online&&!S.over)break;
      // falls through
    case'start':
      NET.gid=m.gid;NET.queue=[];NET.drops=[];NET.lastSeq=0;NET.sent=false;NET.pending=null;
      if(NET.onStart)NET.onStart(m);
      else{NET.pendingStart=m;if(MODAL&&MODAL.local&&S&&S.online&&S.over)MODAL.close();}
      break;
    case'input':if(m.seq<=NET.lastSeq)return;NET.lastSeq=m.seq;
      if(m.d&&m.d.a==='chat'){chatGot({game:true,from:m.from,txt:m.d.txt,n:m.d.n});break;}   // чат — не ход: мимо очереди
      NET.queue.push(m);netPump();break;
    case'chat':chatGot({from:m.from,name:m.name,portrait:m.portrait,txt:m.txt,n:m.n});break;   // чат в лобби (нужна поддержка сервера)
    case'gone':if(S&&S.online&&!S.over)netAbandon('Ты слишком долго был без связи — партия для тебя окончена.');break;
  }
}
/* ---------- чат по сети ----------
   В партии сообщение идёт по тому же каналу, что и ходы: {t:'input',d:{a:'chat',txt,n}} — сервер просто
   пересылает его всем игрокам комнаты. На ходы оно не влияет: показывается сразу, мимо очереди lockstep.
   В лобби комнаты — {t:'chat'}; работает, только если сервер это умеет (в описании комнаты есть chat).
   Текст игроков выводится только через textContent. */
const CHAT={list:[],seen:new Set(),unread:0,open:false,sent:[],last:'',lastAt:0,key:'',rate:{}};
const CHAT_MAX=200;
const chatClean=t=>String(t==null?'':t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,CHAT_MAX);
function chatMode(){
  const r=NET.room;if(!r)return null;
  if(S&&S.online&&(r.playing||!S.over))return 'game';
  if(r.chat&&!r.playing&&NET.onRoom)return 'lobby';
  return null;
}
function chatLine(m){
  const d=document.createElement('div');d.className='cmsg'+(m.mine?' me':'')+(m.sys?' sys':'');
  if(m.sys){d.textContent=m.txt;return d;}
  if(m.img){const im=document.createElement('img');im.alt='';im.src=m.img;d.appendChild(im);}
  const b=document.createElement('div');b.className='cb';
  const nm=document.createElement('b');nm.textContent=m.name;if(m.col)nm.style.color=m.col;
  const tx=document.createElement('span');tx.textContent=m.txt;
  b.append(nm,tx);d.appendChild(b);return d;
}
function chatPaint(){
  const log=$('chatLog');log.textContent='';
  if(CHAT.logMode){const L=(S&&S.log||[]).slice().reverse();if(!L.length){const e=document.createElement('div');e.className='empty';e.textContent='Журнал пока пуст.';log.appendChild(e);}
    L.forEach(t=>log.appendChild(chatLine({sys:true,txt:t})));log.scrollTop=log.scrollHeight;return;}
  if(!CHAT.list.length){const e=document.createElement('div');e.className='empty';e.textContent='Сообщений пока нет. Напиши первым!';log.appendChild(e);}
  CHAT.list.forEach(m=>log.appendChild(chatLine(m)));
  log.scrollTop=log.scrollHeight;
}
function chatPush(m){
  CHAT.list.push(m);if(CHAT.list.length>80)CHAT.list.shift();
  if(CHAT.open){const log=$('chatLog');const nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<60;
    const e=log.querySelector('.empty');if(e)e.remove();log.appendChild(chatLine(m));while(log.children.length>80)log.firstChild.remove();
    if(nearEnd||m.mine)log.scrollTop=log.scrollHeight;}
}
const chatNote=t=>chatPush({sys:true,txt:t});
let chatPeekT=0;
function chatGot(o){
  const n=chatClean(o.n).slice(0,40);if(n){if(CHAT.seen.has(n))return;CHAT.seen.add(n);}
  const txt=chatClean(o.txt);if(!txt)return;
  chatSync();
  let name,col='',img=null,mine=false;
  if(o.game){const q=S&&S.players&&S.players[o.from];if(!q)return;name=q.name;col=pcol(q);img=q.portrait!=null?PORTRAITS[q.portrait]:null;mine=!!NET.id&&q.net===NET.id;}
  else{const r=NET.room,sl=r&&r.slots&&r.slots[o.from];name=chatClean(o.name).slice(0,20)||'Герой';
    const pi=+o.portrait;img=Number.isInteger(pi)&&pi>=0&&pi<PORTRAITS.length?PORTRAITS[pi]:null;mine=!!(sl&&sl.id===NET.id);
    if(o.from>=0&&o.from<4)col=css(SEATS[o.from].color);}
  // от чужого флуда: больше 8 сообщений за 10 секунд от одного игрока не показываем
  const t=Date.now(),rk=String(o.from);CHAT.rate[rk]=(CHAT.rate[rk]||[]).filter(x=>t-x<10000);
  if(!mine&&CHAT.rate[rk].length>=8)return;CHAT.rate[rk].push(t);
  chatPush({name,col,img,txt,mine,t});
  if(!CHAT.open&&!mine){CHAT.unread++;
    const pk=$('chatPeek');pk.textContent='';const b=document.createElement('b');b.textContent=name+':';pk.append(b,document.createTextNode(txt.length>90?txt.slice(0,90)+'…':txt));
    pk.hidden=false;clearTimeout(chatPeekT);chatPeekT=setTimeout(()=>{pk.hidden=true;},4500);
    try{sfx('step');}catch(e){}}
  chatSync();
}
function chatCount(){const n=$('chatIn').value.length;$('chatCnt').textContent=n>150?`${n}/${CHAT_MAX}`:'';}
function chatSend(){
  const inp=$('chatIn'),txt=chatClean(inp.value);if(!txt){inp.value='';chatCount();return;}
  const mode=chatMode();if(!mode){chatNote('Чат сейчас недоступен.');return;}
  const t=Date.now();CHAT.sent=CHAT.sent.filter(x=>t-x<15000);
  if((CHAT.sent.length&&t-CHAT.sent[CHAT.sent.length-1]<1500)||CHAT.sent.length>=5){chatNote('Не так быстро — подожди пару секунд.');return;}
  if(txt===CHAT.last&&t-CHAT.lastAt<10000){chatNote('Это сообщение только что отправлено.');return;}
  const n='c'+Math.random().toString(36).slice(2,9)+t.toString(36);
  const ok=mode==='game'?netSend({t:'input',d:{a:'chat',txt,n}}):netSend({t:'chat',txt,n});
  if(!ok){chatNote('Нет связи с сервером — сообщение не ушло.');return;}
  CHAT.sent.push(t);CHAT.last=txt;CHAT.lastAt=t;inp.value='';chatCount();
}
function chatPlace(){
  const el=$('chat');if(el.hidden)return;
  // экранная клавиатура: окно чата держится в видимой части экрана и не вылезает за неё
  const vv=window.visualViewport,top=vv?vv.offsetTop:0,h=vv?vv.height:innerHeight;
  el.style.top=`calc(env(safe-area-inset-top,0px) + ${Math.round(top+8)}px)`;
  el.style.height=Math.max(150,Math.min(360,Math.round(innerHeight*.55),Math.round(h-16)))+'px';
}
// t133: в одиночной партии (и на одном устройстве) сетевого чата нет — та же кнопка открывает журнал партии (только чтение)
const chatLogOk=()=>!!(S&&!S.over&&!S.online&&$('mainmenu').hidden);
function chatOpen(){
  if(!chatMode()&&!chatLogOk())return;
  CHAT.logMode=!chatMode();$('chatForm').hidden=CHAT.logMode;
  CHAT.open=true;CHAT.unread=0;$('chatPeek').hidden=true;
  const el=$('chat');el.hidden=false;
  $('chatSub').textContent=CHAT.logMode?'журнал партии':chatMode()==='game'?'игроки партии':'комната '+(NET.room&&NET.room.code||'');
  chatPaint();chatPlace();chatSync();
  if(matchMedia('(pointer:fine)').matches)setTimeout(()=>$('chatIn').focus(),30);
}
function chatClose(){CHAT.open=false;CHAT.logMode=false;$('chatForm').hidden=false;const el=$('chat');el.hidden=true;try{$('chatIn').blur();}catch(e){}chatSync();}
function chatSync(){
  const mode=chatMode(),key=NET.room?NET.room.code:'';
  if(key&&key!==CHAT.key){CHAT.key=key;CHAT.list=[];CHAT.unread=0;CHAT.rate={};}
  if(!mode&&CHAT.open&&!(CHAT.logMode&&chatLogOk()))chatClose();
  if(mode&&CHAT.logMode&&CHAT.open)chatClose();
  gchatSync();
  const u=CHAT.unread?String(Math.min(CHAT.unread,99)):'';
  const bc=$('bMenu'),fb=$('chatFab');
  if(bc)bc.classList.toggle('hasdot',mode==='game'&&CHAT.unread>0&&!CHAT.open);   // в игре чат — в меню; новое сообщение — красная точка на кнопке меню
  if(fb){const on=mode==='lobby';if(fb.hidden===on)fb.hidden=!on;if($('nChatFab').textContent!==u)$('nChatFab').textContent=u;}
  if(!mode)$('chatPeek').hidden=true;
}
$('chatFab').onclick=e=>{e.stopPropagation();CHAT.open?chatClose():chatOpen();};
// t133: кнопка чата в партии — в правом верхнем углу, сразу под табличками героев
function gchatSync(){const b=$('gChat');if(!b)return;
  const mode=chatMode(),on=!!(S&&!S.over&&$('mainmenu').hidden&&$('tutor').hidden&&!introOn&&(mode==='game'||chatLogOk())&&$('top').children.length);
  if(b.hidden===on)b.hidden=!on;if(!on)return;
  const bx=$('box');let t,rt;if(bx){const br=bx.getBoundingClientRect(),cs=getComputedStyle(bx),bt=parseFloat(cs.borderTopWidth)||12,brw=parseFloat(cs.borderRightWidth)||14;t=Math.round(br.top+bt+10)+'px';rt=Math.round(Math.max(8,innerWidth-(br.right-brw)+10))+'px';}else{const r=$('top').getBoundingClientRect();t=Math.round(r.bottom+5)+'px';rt=Math.round(Math.max(4,innerWidth-r.right))+'px';}if(b.style.top!==t)b.style.top=t;if(b.style.right!==rt)b.style.right=rt;   // t314: внутри правого верхнего угла поля (#box)
  const u=mode==='game'&&CHAT.unread&&!CHAT.open?String(Math.min(CHAT.unread,99)):'';if($('nGChat').textContent!==u)$('nGChat').textContent=u;
  const lab=mode==='game'?'Чат партии':'Журнал партии';if(b.title!==lab){b.title=lab;b.setAttribute('aria-label',lab);}b.classList.toggle('on',!!CHAT.open);}
$('gChat').onclick=e=>{e.stopPropagation();CHAT.open?chatClose():chatOpen();};
addEventListener('resize',()=>gchatSync());
$('chatPeek').onclick=()=>chatOpen();
$('chatX').onclick=()=>chatClose();
$('chatForm').onsubmit=e=>{e.preventDefault();chatSend();};
$('chatIn').oninput=chatCount;
['pointerdown','click','touchstart'].forEach(t=>$('chat').addEventListener(t,e=>e.stopPropagation()));
if(window.visualViewport){visualViewport.addEventListener('resize',chatPlace);visualViewport.addEventListener('scroll',chatPlace);}
addEventListener('resize',chatPlace);
setInterval(chatSync,500);
setInterval(()=>{netSend({t:'ping'});},10000);
// соединение «молчит» больше 30 секунд — считаем его оборванным и переподключаемся
setInterval(()=>{
  if(NET.ws&&NET.ws.readyState===1&&NET.lastMsg&&Date.now()-NET.lastMsg>30000){try{NET.ws.close();}catch(e){}}
  if(NET.pending&&NET.ws&&NET.ws.readyState===1&&Date.now()-NET.pendingAt>8000)netResend();
},5000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||!NET.room)return;
  if(!NET.ws||NET.ws.readyState!==1)netLost();else netSend({t:'ping'});
});
// Ждём, пока игра дойдёт до места, где нужно это действие. Порядок действий у всех одинаковый.
const netIdle=()=>!busy&&!rolling&&(!MODAL||MODAL.local);
// 'ready' — выполнить сейчас; 'wait' — игра ещё не дошла до этого места; 'stale' — действие устарело
// (лишний повторный клик, окно уже закрыто, ход уже прошёл). Устаревшее у всех одинаково пропускается,
// иначе одно такое действие навсегда остановило бы очередь.
function netReady(it){
  const d=it.d;
  if(d.a==='drop')return 'ready';
  if(S.over)return 'stale';
  if(d.a==='timeout'){
    if(d.turn>S.turnNo)return 'wait';
    if(d.turn<S.turnNo)return 'stale';
    const st=timerState();if(!st)return 'wait';           // игра в движении — дождаться, пока встанет
    const q=S.players[d.s];
    return q&&st.who===q&&st.key===d.k?'ready':'stale';
  }
  if(d.a==='btn'){
    if(MODAL&&MODAL.sync&&MODAL.seq===d.m)return MODAL.stage===d.st?'ready':MODAL.stage>d.st?'stale':'wait';
    if(modalSeq>d.m)return 'stale';                       // это окно уже закрылось
    if(modalSeq===d.m&&!MODAL&&netIdle())return 'stale';  // окно закрыто, игра стоит — ждать нечего
    return 'wait';
  }
  if(d.turn>S.turnNo)return 'wait';
  if(d.turn<S.turnNo)return 'stale';
  if(d.a==='tp')return S.phase==='tp'&&S.tp?'ready':netIdle()?'stale':'wait';
  if(!netIdle())return 'wait';
  const ok=PHASE_OK[d.a];if(!ok)return 'stale';
  return ok()?'ready':'stale';
}
function netApply(it){
  const d=it.d;
  if(d.a==='drop'){NET.drops.push(d.seat);return;}
  if(d.a==='timeout'){const q=S.players[d.s];addLog(`${q.name}: время хода вышло — ход доигрывает компьютер.`);
    toast(isLocal(q)?'Время хода вышло — этот ход за тебя доиграет компьютер.':`Время хода ${q.name} вышло — ход доигрывает компьютер.`,4000);
    takeOver(q,'afk');return;}
  if(d.a==='btn'){if(MODAL&&MODAL.owner&&!MODAL.owner.cpu&&S.players.indexOf(MODAL.owner)===it.from&&MODAL.acts[d.i])MODAL.acts[d.i]();return;}
  if(it.from!==S.cur)return;            // действие не в свой ход — у всех одинаково пропускается
  if(S.players[it.from]&&S.players[it.from].cpu)return;   // за героя уже играет компьютер (таймер) — запоздалое действие не в счёт
  doAct(d.a,d);
}
let netPumping=false;
function netPump(){
  if(!S||!S.online||netPumping)return;
  netPumping=true;
  try{
    const mine=S.players.findIndex(q=>q.net===NET.id);
    for(let k=0;k<4;k++){
      const it=NET.queue[0];if(!it)break;
      const st=netReady(it);
      if(st==='stale'){NET.queue.shift();console.warn('NET skip stale',JSON.stringify(it.d),{turn:S.turnNo,phase:S.phase});
        if(it.from===mine){NET.sent=false;if(NET.pending&&it.d.n===NET.pending.n)NET.pending=null;}
        continue;}
      if(st!=='ready'){NET.stuck=NET.stuck||Date.now();
        if(Date.now()-NET.stuck>20000&&!NET.stuckWarned){NET.stuckWarned=true;
          console.warn('NET stuck',JSON.stringify(it),{turn:S.turnNo,phase:S.phase,busy,rolling,modal:MODAL&&{seq:MODAL.seq,stage:MODAL.stage,sync:MODAL.sync}});}
        break;}
      NET.stuckWarned=false;
      NET.stuck=0;NET.queue.shift();
      if(it.from===mine){NET.sent=false;if(NET.pending&&it.d.n===NET.pending.n)NET.pending=null;}
      netApply(it);
    }
    netDropCheck();
    netHumansCheck();
  }finally{netPumping=false;}
}
setInterval(netPump,60);
// Живых героев у людей не осталось — компьютеры не доигрывают партию сами с собой.
// Последний живой игрок отключился → партия останавливается, все возвращаются в главное меню.
// Последний живой игрок погиб или выбрался → партия заканчивается, показываются итоги.
const humanAlive=q=>alive(q)&&(!q.cpu||q.afk)&&!NET.drops.includes(S.players.indexOf(q));
function netHumansCheck(){
  if(!S||!S.online||S.over)return;
  if(S.players.some(humanAlive))return;
  const leftNow=S.players.some(q=>alive(q)&&(q.dropped||NET.drops.includes(S.players.indexOf(q))));
  if(leftNow)netAbandon('Последний игрок отключился — партия остановлена.');
}
function netAbandon(msg){
  if(!S)return;
  S.over=true;S.phase='over';
  $('rollpop').hidden=true;stopHeart();
  if(MODAL&&!MODAL.local)MODAL.close();
  netLeave();
  newGame();
  toast(msg,7000);
}
// Игрок отключился: его героем начинает играть компьютер — ровно в тот момент, когда игра ждёт его хода.
function netDropCheck(){
  for(const seat of NET.drops.slice()){
    const q=S.players[seat],rm=()=>NET.drops.splice(NET.drops.indexOf(seat),1);
    if(!q){rm();continue;}
    if(q.cpu){rm();q.dropped=true;q.net=null;q.afk=false;addLog(`${q.name} отключился — дальше за него играет компьютер.`);render();continue;}
    const now=(MODAL&&MODAL.sync&&MODAL.owner===q)||(P()===q&&S.phase==='tp'&&S.tp)||(P()===q&&alive(q)&&netIdle()&&['roll','move','exit'].includes(S.phase));
    if(now){rm();addLog(`${q.name} отключился — дальше за него играет компьютер.`);takeOver(q,'drop');}
  }
}
// Героем начинает играть компьютер — ровно с того места, где игра ждёт его действия.
// kind: 'drop' — игрок отключился (до конца партии), 'afk' — вышло время хода (только до конца этого хода).
function takeOver(q,kind){
  if(kind==='drop'){q.dropped=true;q.net=null;}
  if(q.cpu){render();return;}
  q.cpu=true;if(kind==='afk')q.afk=true;
  render();
  if(MODAL&&MODAL.sync&&MODAL.owner===q){MODAL.auto(900);return;}
  if(P()!==q||!alive(q))return;
  if(S.phase==='tp'&&S.tp){const t=S.tp;setTimeout(()=>{if(S.tp===t)t.res(cpuTpPick(q,t.spots));},900);return;}
  if(S.phase==='exit'){const e=cpuExit(q),turn=S.turnNo;setTimeout(()=>{if(S.turnNo===turn&&S.phase==='exit'&&P()===q)doExit(e[0],e[1]);},900);return;}
  if(S.phase==='roll'||S.phase==='move'){if(S.phase==='roll')showRollPop(q);cpuTurn();}
}
/* ---------- таймер хода (игра по сети) ----------
   Игра стоит и ждёт игрока дольше заданного — его телефон (или, если он молчит, телефон соперника)
   присылает «время вышло». Сервер рассылает это всем в общем порядке, и на всех телефонах
   ход этого героя одинаково доигрывает компьютер. Со следующего хода герой снова в руках игрока. */
// null — игра в движении; иначе кого ждём (who) и «отпечаток» места, где ждём (key)
function timerState(){
  const key=()=>[S.turnNo,modalSeq,MODAL&&MODAL.sync?MODAL.stage:0,S.phase,P().moves|0,P().ap?P().ap.atk+'.'+P().ap.act:''].join('|');
  if(MODAL&&MODAL.sync){if(MODAL.anim)return null;const o=MODAL.owner;return{who:o&&!o.cpu?o:null,key:key()};}
  if(busy||rolling)return null;
  const p=P();
  const waiting=p&&alive(p)&&!p.cpu&&(S.phase==='tp'?!!S.tp:['roll','move','exit'].includes(S.phase));
  return{who:waiting?p:null,key:key()};
}
const TMR={key:'',until:0,sent:''};
setInterval(()=>{
  const el=$('tmr');if(!el)return;
  const st=S&&S.online&&!S.over&&S.timer&&!NET.queue.length?timerState():null;
  if(!st||!st.who){if(!el.hidden&&(!S||!S.online||S.over||!st||!st.who)){el.hidden=true;srowSync();}return;}
  const seat=S.players.indexOf(st.who),k=st.key+'|'+seat;
  if(k!==TMR.key){TMR.key=k;TMR.until=Date.now()+S.timer*1000;}
  const left=Math.ceil((TMR.until-Date.now())/1000),mine=isLocal(st.who);
  el.textContent=`⏱ ${Math.max(0,left)}`;el.title=mine?'Время на твой ход':`Время на ход: ${st.who.name}`;
  el.classList.toggle('me',mine);el.classList.toggle('low',left<=10);
  if(el.hidden){el.hidden=false;srowSync();}
  // время вышло: свой телефон шлёт сразу, чужие — через 5 секунд (если у игрока пропала связь)
  if(left<=(mine?0:-5)&&TMR.sent!==k&&!(mine&&NET.sent)){
    TMR.sent=k;
    netSend({t:'input',d:{a:'timeout',k:st.key,s:seat,turn:S.turnNo,n:Math.random().toString(36).slice(2,10)+Date.now().toString(36)}});
  }
},250);
// Лобби: комната с кодом, места игроков и ИИ, готовность. Возвращает данные старта партии или null.
function netLobby(cfg){
  return new Promise(resolve=>{
    let closeFn=null,ended=false,err='',rooms=null,online=0,poll=null,conn=false;
    const browsing=cfg.action==='browse';
    const MAPN={small:'малая',medium:'средняя',large:'большая'};
    const end=v=>{if(ended)return;ended=true;try{pickHero.close();}catch(e){}clearInterval(poll);NET.onRooms=null;NET.onRoom=NET.onStart=NET.onError=null;$('mtext').onclick=null;if(closeFn)closeFn(v);resolve(v);};
    const lob=()=>$('lobby');
    const paint=()=>{
      const box=lob();if(!box)return;const r=NET.room;
      const bReady=document.querySelector('#mbtns button[data-v="ready"]'),bStart=document.querySelector('#mbtns button[data-v="start"]');
      const bRetry=document.querySelector('#mbtns button[data-v="retry"]');if(bRetry)bRetry.hidden=!(!r&&err);
      if(!r&&browsing&&conn){   // список открытых комнат
        if(bReady)bReady.hidden=true;if(bStart)bStart.hidden=true;
        box.innerHTML=`<div class="robhead"><span>Открытые комнаты</span><span>сейчас в игре: <b>${online}</b></span></div>
          ${rooms===null?'<p class="lobstat">Ищем комнаты…</p>':rooms.length?`<div class="roblist">${rooms.map(x=>`<div class="robrow"><img alt="" src="${PORTRAITS[x.portrait]||PORTRAITS[0]}"><div class="ri"><b>${esc(x.host)}</b><small>${esc((RULES_SET[x.rules]||RULES_SET.free).t)} · ${MAPN[x.map]||''} карта${x.timer?` · ${x.timer} с на ход`:''}</small></div><span class="rn">${x.n}/4</span><button type="button" class="primary" data-act="enter" data-v="${esc(x.code)}">Войти</button></div>`).join('')}</div>`
            :'<div class="robempty">Пока открытых комнат нет.<br>Нажми «Быстрая игра» — мы создадим комнату, и другие игроки увидят её в списке.</div>'}
          <div class="robact"><button type="button" class="primary" data-act="quick">⚡ Быстрая игра</button><button type="button" data-act="mk">Создать свою</button></div>
          ${err?`<p class="lobstat"><span class="f">${esc(err)}</span></p>`:''}`;
        return;}
      if(!r){box.innerHTML=`<p class="lobstat">${err?esc(err):'Подключаемся к серверу… Если сервер спал, это займёт до минуты.'}</p>`;if(bReady)bReady.hidden=true;if(bStart)bStart.hidden=true;return;}
      const host=r.host===NET.id,mine=r.slots.find(s=>s&&s.id===NET.id);
      if(host&&NET.wantRules){if((r.rules||'free')!==NET.wantRules)netSend({t:'rules',v:NET.wantRules});NET.wantRules=null;}
      const coopR=r.rules==='descent';
      if(host&&coopR)r.slots.forEach((s,i)=>{if(s&&s.bot)netSend({t:'bot',add:false,slot:i});});   // в «Спуске» ИИ не играет
      const hs=r.slots.filter(s=>s&&!s.bot),canStart=hs.filter(s=>s.online).length>=2&&hs.every(s=>s.ready||s.id===r.host||!s.online);
      const slot=(s,i)=>{
        if(!s)return`<div class="lobslot empty"><span class="ln">Свободное место</span>${host&&!coopR?`<button type="button" data-act="addbot" data-i="${i}">+ ИИ</button>`:''}</div>`;
        const st=s.bot?'<span class="ai">ИИ</span>':!s.online?'<span class="f">нет связи</span>':s.id===r.host?'<span class="y">хозяин</span>':s.ready?'<span class="g">готов ✓</span>':'<span class="m">ждём…</span>';
        return`<div class="lobslot${s.id===NET.id?' me':''}" style="--pc:var(${SEATS[i].color})"><img alt="" src="${PORTRAITS[s.portrait]}"><span class="ln">${esc(s.name)}${s.id===NET.id?' <small>(ты)</small>':''}</span>${st}${s.bot&&host?`<button type="button" data-act="rmbot" data-i="${i}" aria-label="Убрать">✕</button>`:''}</div>`;};
      const taken=new Set(r.slots.filter(s=>s&&s!==mine).map(s=>s.portrait));
      // одинаковых героев в комнате быть не может: если сервер (старый) всё же дал повтор — позже вошедший берёт свободного
      if(mine&&taken.has(mine.portrait)&&r.slots.findIndex(s=>s&&s.portrait===mine.portrait)!==r.slots.indexOf(mine)&&!NET.portFix){
        const k=PORTRAITS.findIndex((x,k)=>!taken.has(k));if(k>=0){NET.portFix=true;netSend({t:'portrait',v:k});setTimeout(()=>{NET.portFix=false;},1500);}}
      box.innerHTML=`<div class="lobcode"><small>Код комнаты</small><b>${esc(r.code)}</b><small>Скажи его друзьям — они войдут по коду</small></div>
        <div class="lobslots">${r.slots.map(slot).join('')}</div>
        <div class="cnt maps lobmap" ${coopR?'hidden':''}><span>Карта${host?'':' (выбирает хозяин)'}</span>${[['large','Большая','41×41'],['medium','Средняя','31×31'],['small','Малая','21×21']].map(([k,t,d])=>`<button type="button" data-act="map" data-v="${k}" class="${r.map===k?'on':''}" ${host?'':'disabled'}>${t}<small>${d}</small></button>`).join('')}</div>
        <div class="lobrule"><small>Правила партии</small><b>${esc((RULES_SET[r.rules]||RULES_SET.free).t)}</b></div>
        <div class="cnt tmrs lobtmr"><span>Таймер хода${host?'':' (выбирает хозяин)'}</span>${[[0,'Без таймера','не спешить'],[30,'30 секунд','на ход'],[60,'60 секунд','на ход']].map(([k,t,d])=>`<button type="button" data-act="timer" data-v="${k}" class="${(+r.timer||0)===k?'on':''}" ${host?'':'disabled'}>${t}<small>${d}</small></button>`).join('')}</div>
        <div class="cnt lobopen"><span>Комната${host?'':' (выбирает хозяин)'}</span><button type="button" data-act="open" data-v="1" class="${r.open?'on':''}" ${host?'':'disabled'}>Открытая<small>видна в списке</small></button><button type="button" data-act="open" data-v="0" class="${r.open?'':'on'}" ${host?'':'disabled'}>По коду<small>только друзья</small></button></div>
        ${mine?`<div class="lobhero"><span>Твой герой</span><button type="button" data-act="pickhero"><img alt="" src="${PORTRAITS[mine.portrait]}"><b>Сменить героя</b></button></div>`:''}
        <p class="lobstat">${err?`<span class="f">${esc(err)}</span><br>`:''}${host?(canStart?'Все готовы — можно начинать.':hs.length<2?(coopR?'Ждём хотя бы ещё одного игрока — «Спуск» по сети играют от 2 до 4 человек.':'Ждём хотя бы ещё одного игрока. Свободные места можно отдать ИИ.'):'Ждём, пока все нажмут «Готов».'):'Нажми «Готов» и жди, пока хозяин начнёт игру.'}</p>`;
      if(bReady){bReady.hidden=host;bReady.textContent=mine&&mine.ready?'Не готов':'Готов';}
      if(bStart){bStart.hidden=!host;bStart.disabled=!canStart;}
    };
    // подключение к серверу; при неудаче — сообщение и кнопка «Повторить подключение»
    const askList=()=>{if(!NET.room)netSend({t:'list',v:NET_PROTO});};
    const go=()=>netConnect().then(()=>{
      conn=true;
      if(cfg.action==='stay'){netSend({t:'back'});return;}
      if(browsing){askList();clearInterval(poll);poll=setInterval(askList,4000);paint();return;}
      if(cfg.action==='join')netSend({t:'join',code:cfg.code,name:cfg.name,portrait:cfg.portrait,v:NET_PROTO});
      else netSend({t:'create',name:cfg.name,portrait:cfg.portrait,map:'small',v:NET_PROTO});
      if(cfg.rules)NET.wantRules=cfg.rules;
    }).catch(()=>{err='Не удалось подключиться к серверу игры. Проверь интернет и попробуй ещё раз.';paint();});
    NET.onRoom=()=>{err='';paint();try{pickHero.refresh();}catch(e){}};
    NET.onRooms=m=>{rooms=Array.isArray(m.list)?m.list:[];online=m.online|0;if(!NET.room)paint();};
    NET.onError=m=>{err=m.msg||'Ошибка сервера.';paint();if(browsing&&!NET.room)askList();};
    NET.onStart=m=>end({seed:m.seed,map:m.map,players:m.players,rules:m.rules,timer:m.timer});
    modal({local:true,icon:'⚔',tone:'gold',title:'Игра по сети',sub:'Лобби',html:'<div id="lobby"></div>',noFocus:true,
      buttons:[{label:'Готов',cls:'primary',value:'ready',onClick:()=>{const r=NET.room,me=r&&r.slots.find(s=>s&&s.id===NET.id);netSend({t:'ready',v:!(me&&me.ready)});}},
        {label:'Начать игру',cls:'primary',value:'start',onClick:()=>netSend({t:'start'})},
        {label:'Повторить подключение',cls:'primary',value:'retry',onClick:()=>{err='';paint();go();}},
        {label:'Выйти',value:'leave',onClick:()=>{if(browsing&&NET.room&&!NET.room.playing){netLeave();err='';rooms=null;paint();askList();return;}netLeave();end(null);}}],
      onOpen:done=>{closeFn=done;
        $('mtext').onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;
          const a=b.dataset.act;
          if(!NET.room){   // действия в списке комнат
            const join=code=>{err='';netSend({t:'join',code,name:cfg.name,portrait:cfg.portrait,v:NET_PROTO});};
            const make=()=>{err='';netSend({t:'create',name:cfg.name,portrait:cfg.portrait,map:'small',open:true,v:NET_PROTO});if(cfg.rules)NET.wantRules=cfg.rules;};
            if(a==='enter')join(b.dataset.v);
            if(a==='quick'){if(rooms&&rooms.length)join(rooms[0].code);else make();}
            if(a==='mk')make();
            return;}
          if(a==='addbot')netSend({t:'bot',add:true,slot:+b.dataset.i});
          if(a==='rmbot')netSend({t:'bot',add:false,slot:+b.dataset.i});
          if(a==='map')netSend({t:'map',v:b.dataset.v});
          if(a==='rules')netSend({t:'rules',v:b.dataset.v});
          if(a==='timer')netSend({t:'timer',v:+b.dataset.v});
          if(a==='open')netSend({t:'open',v:b.dataset.v==='1'});
          if(a==='port')netSend({t:'portrait',v:+b.dataset.v});
          if(a==='pickhero'){   // fx3: экран выбора героя; занятых другими игроками выбрать нельзя; итог уходит на сервер тем же сообщением
            const me=()=>{const rm=NET.room;return rm?rm.slots.find(s=>s&&s.id===NET.id):null;};
            const m0=me();if(!m0)return;
            pickHero({current:m0.portrait,taken:()=>{const rm=NET.room,m=me();return rm?rm.slots.filter(s=>s&&s!==m).map(s=>s.portrait):[];}}).then(k=>{if(k!=null&&NET.room&&k!==(me()||{}).portrait)netSend({t:'portrait',v:k});});}};
        paint();
        if(NET.pendingStart){const m=NET.pendingStart;NET.pendingStart=null;end({seed:m.seed,map:m.map,players:m.players,rules:m.rules,timer:m.timer});return;}
        go();
      }});
  });
}
