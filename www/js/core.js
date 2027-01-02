/* t215: новогоднее оформление (снег на камнях меню и рамки поля, гирлянда в меню, снег на верхушках стен).
   После праздников поставить false — игра выглядит как до t215. Настройки в интерфейсе нет. */
const XMAS_THEME=true;
/* t217: «Автобросок кубика d4» — настройка (по умолчанию выключена), хранится в localStorage. */
/* t319: «Ходы без кубика» — герои ходят на личный запас ходов (HERO_CLASSES[i].mv), без броска d4. По умолчанию выключено. */
/* t335: в «Спуске» и «Таверне» ходы всегда без броска d4; в «Арене дракона» — обычный d4 (с настройкой автоброска). */
function useNoD4(){return !!(typeof COOP==='function'&&COOP());}
let noD4=false;
function setNoD4(){}
const HEAVY_ARMOR_EXEMPT=new Set(['guard','warrior','orc']);
function heavyArmorPenalty(p){if(!p||!p.heavyArmor)return{mv:0,stat:0};const c=typeof clsOf==='function'?clsOf(p):null;if(c&&HEAVY_ARMOR_EXEMPT.has(c.id))return{mv:0,stat:0};return{mv:-1,stat:-2};}
function heroMoves(p){const c=typeof clsOf==='function'?clsOf(p):null;const base=c&&c.mv?c.mv:3;const pen=heavyArmorPenalty(p).mv;return Math.max(1,base+pen);}
let autoD4=false;try{autoD4=localStorage.getItem('dragon-auto-d4')==='on';}catch(e){}
function setAutoD4(v){autoD4=!!v;try{localStorage.setItem('dragon-auto-d4',autoD4?'on':'off');}catch(e){}
  if(autoD4)setTimeout(()=>{try{autoRollTick();}catch(e){}},300);}   // t217: включили посреди ожидания броска — бросить сейчас
// ===== LOGIC-START: правила поля и движения (без интерфейса) =====
// Размер поля задаётся при старте партии: 21 (малая), 31 (средняя), 41 (большая).
let N=21, C=10;
const MAXHP=3;
// t348: баланс. Арена дракона — сложность проверок против монстров +3.
// «Спуск» и Таверна: для отряда из 3–4 героев сложность +2; для 1–2 героев без изменений.
function balDc(){if(!S)return 0;if(!COOP())return 3;return S.players.length>=3?2:0;}
// сердце, отданное демону, заперто: пока идёт срок, его нельзя вылечить
const maxHP=p=>Math.max(1,MAXHP+(p&&p.hpBonus?p.hpBonus:0)-((p&&p.lock>0)?1:0));   // t260: бонус/травма Таверны
const HP_SHOW=3;   // t138: в табличке не больше 3 сердец; сверх того — «+N» (свиток «Сердце некроманта» даёт до MAXHP+2)
function hpMarks(p){
  const hp=Math.max(0,p.hp|0),cap=maxHP(p);
  const lock=p.lock>0?`<span class="hplock" title="Сердце в залоге у демона: ещё ${p.lock} ${plural(p.lock,'ход','хода','ходов')}">♥</span>`:'';
  if(hp>HP_SHOW)return `${'♥'.repeat(HP_SHOW)}<span class="hpplus" title="${hp} ♥">+${hp-HP_SHOW}</span>${lock}${armShield(p)}`;
  return `${'♥'.repeat(hp)}${'♡'.repeat(Math.max(0,Math.min(HP_SHOW,cap)-hp))}${lock}${typeof armShield==='function'?armShield(p):''}`;   // t290: щит с бронёй
}
const MAP_SIZES={small:21,medium:31,large:41};
const D={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]};
const OPP={U:'D',D:'U',L:'R',R:'L'};
const ring=(r,c)=>Math.max(Math.abs(r-C),Math.abs(c-C));
// «Спуск» идёт без логова: в нём центр — обычные плитки (функция-объявление, чтобы её можно было звать до let S)
function coopOn(){try{return !!(S&&S.rules==='descent');}catch(e){return false;}}
const inRoom=(r,c)=>ring(r,c)<=1&&!coopOn();                 // логово 3×3
const inChasm=(r,c)=>ring(r,c)===2&&!coopOn();               // бездонная пропасть вокруг логова
const inB=(r,c)=>r>=0&&r<N&&c>=0&&c<N;
const onEdge=(r,c)=>r===0||c===0||r===N-1||c===N-1;
const dist=(r,c)=>Math.abs(r-C)+Math.abs(c-C);
const K=(r,c)=>r*N+c;
// Край обрыва: 12 клеток, откуда через пропасть виден вход в логово (по 3 с каждой стороны)
let EXITS=[];
function jumpDir(r,c){
  if(ring(r,c)!==3)return null;
  if(r===C-3&&Math.abs(c-C)<=1)return'D';
  if(r===C+3&&Math.abs(c-C)<=1)return'U';
  if(c===C-3&&Math.abs(r-C)<=1)return'R';
  if(c===C+3&&Math.abs(r-C)<=1)return'L';
  return null;
}
function setMapSize(n){
  N=n;C=(n-1)>>1;
  EXITS=[];for(let i=-1;i<=1;i++)EXITS.push([C-3,C+i],[C+3,C+i],[C+i,C-3],[C+i,C+3]);
}
setMapSize(21);
// Вся случайность игры идёт через RNG(). В сетевой партии у всех телефонов одно зерно — и одинаковая игра.
let RNG=Math.random;
function seedRNG(seed){let a=seed>>>0;RNG=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const rnd=n=>Math.floor(RNG()*n);
// перемешивание без sort(()=>random): порядок вызовов sort разный в разных браузерах
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const between=([a,b])=>a+rnd(b-a+1);
const EVENTS=[['gold',3.5],['chest',1.8],['potion',2.4],['haste',1.2],['amulet',1],['sword',0.9],['map',0.9],['bomb',0.55],['rope',0.5],['scroll',1.6],['demon',0.8],['stone',0.35],['key',0.35],['door',0.45],['rat',0.7],['kobold',0.6],['cultist',0.5],['whelp',0.35],['shield',0.5],['pick',0.45],['silver',0.4],['merchP',0.42],['merchW',0.42],['cache',0.9],['ghost',0.25],['mantle',0.12],['monster',4.3],['trap',3.8]];
const pickW=list=>{let t=list.reduce((s,x)=>s+x[1],0),v=RNG()*t;for(const x of list){if((v-=x[1])<0)return x[0];}return list[0][0];};
let S;
const cell=(r,c)=>S.cells[r][c];
// тупик — открытая плитка с единственным выходом (только назад); край обрыва тупиком не считается
const dead=(r,c)=>{const x=cell(r,c);return x.rev&&x.arrows.length<=1&&!jumpDir(r,c);};
const blank=()=>({rev:false,arrows:[],ev:null,visited:false});
const walkable=(r,c)=>inB(r,c)&&!inRoom(r,c)&&!inChasm(r,c);

// Плитка: набор выходов из С/В/Ю/З (U/R/D/L).
// Плитка, на которую герой вступил, ВСЕГДА имеет выход назад — к плитке, с которой он пришёл.
// Число выходов вместе с обратным: 1 — тупик, 2 — проход/поворот, 3 — тройник, 4 — перекрёсток.
// В пропасть выходы не ведут, кроме края обрыва: там всегда есть стрелка к логову (прыжок).
const SHAPES=[[1,0.55],[2,4],[3,2.5],[4,0.8]];
const edgeDist=(r,c)=>Math.min(r,c,N-1-r,N-1-c);
function reveal(r,c,mode,from){
  if(coopOn()){revealRoomAt(r,c,from);return;}
  if(!walkable(r,c))return;
  const x=cell(r,c);
  if(x.rev)return;
  x.rev=true;
  if(!onEdge(r,c)&&RNG()<(S.evP??0.33)&&(S.evW||EVENTS).length){x.ev=pickW(S.evW||EVENTS);if(x.ev==='monster'&&SEE())x.mon=pickMon(r,c);}
  if(x.stairs){x.ev=null;x.mon=null;}
  const all=Object.keys(D).filter(k=>walkable(r+D[k][0],c+D[k][1]));
  const jump=jumpDir(r,c);
  const open=k=>{const t=cell(r+D[k][0],c+D[k][1]);return !t.rev||t.arrows.includes(OPP[k]);};
  const ok=all.filter(open);
  const back=mode==='back';
  const good=ok.filter(k=>{const nr=r+D[k][0],nc=c+D[k][1];
    return back?edgeDist(nr,nc)<edgeDist(r,c)||(edgeDist(nr,nc)===edgeDist(r,c)&&dist(nr,nc)>dist(r,c)):dist(nr,nc)<dist(r,c);});
  let n=pickW(SHAPES);
  if(!from&&n<2)n=2;                         // плитки, открытые не шагом (карта, старт), тупиками не бывают
  if(onEdge(r,c)||ring(r,c)<=4)n=Math.max(n,2);
  const ex=new Set();
  if(from&&walkable(r+D[from][0],c+D[from][1]))ex.add(from);   // обратная стрелка
  if(jump)ex.add(jump);                                          // прыжок через пропасть
  if(ex.size<n&&good.length&&RNG()<0.85){const g=good.filter(k=>!ex.has(k));if(g.length)ex.add(g[rnd(g.length)]);}
  for(const k of shuffle(ok)){if(ex.size>=n)break;ex.add(k);}
  for(const k of shuffle(all)){if(ex.size>=Math.min(n,2))break;ex.add(k);}
  x.arrows=['U','R','D','L'].filter(k=>ex.has(k));
}
// 3D-версия: встав на клетку, герой видит, что за её выходами — соседние плитки открываются сразу
// (с выходом назад), и на них заранее видно монстров и вещи
function revealAhead(r,c,mode){if(!(S&&S.rules==='trophy'))return;const x=cell(r,c);if(!x.rev)return;
  for(const d of x.arrows){const nr=r+D[d][0],nc=c+D[d][1];if(walkable(nr,nc)&&!cell(nr,nc).rev)reveal(nr,nc,mode,OPP[d]);}}
function dirTo(p,r,c){for(const k in D)if(p.r+D[k][0]===r&&p.c+D[k][1]===c)return k;return null;}
function newLeg(p){p.stack=[];p.seen=new Map();}
// Ходы: в любой выход текущей плитки. Неизведанная плитка открывается с выходом назад;
// в уже открытую можно войти, только если у неё есть выход в нашу сторону.
// С края обрыва (по пути к логову) — прыжок через пропасть: {jump:true}, цель — клетка пропасти.
// Если все выходы упираются в стены — запасной ход: кратчайший путь к ближайшей неизведанной клетке.
// «Спуск»: из возможных шагов остаются те, на которые хватает очков действий (шаг, атака, переход в соседний зал)
function options(p){const o=optionsBase(p);return coopOn()&&p.ap?o.filter(x=>descCost(p,x)!=null):o;}
function optionsBase(p){
  if(p.mode!=='out'&&p.mode!=='back')return[];
  const x=cell(p.r,p.c);
  const prev=p.stack.length?p.stack[p.stack.length-1]:null;
  const opts=[];
  // t335: зелье прохождения сквозь стены — шаг сквозь стену в уже открытую комнату
  if(p.phaseWall>0&&!p.ghost){
    for(const d of ['U','R','D','L']){
      const r=p.r+D[d][0],c=p.c+D[d][1];
      if(!inB(r,c)||!walkable(r,c))continue;
      const t=cell(r,c);
      if(!t.rev||t.block||t.swall)continue;
      if(!opts.some(o=>o.r===r&&o.c===c))opts.push({d,r,c,ghost:true,back:!!prev&&prev[0]===r&&prev[1]===c});
    }
  }
  // зелье призрачного шага: весь ход — в любую соседнюю клетку сквозь стены
  if(p.ghost){
    for(const d of ['U','R','D','L']){const r=p.r+D[d][0],c=p.c+D[d][1];
      if(!inB(r,c))continue;
      if(inChasm(r,c)){if(p.mode==='out'&&jumpDir(p.r,p.c)===d)opts.push({d,r,c,jump:true});continue;}
      if(!walkable(r,c))continue;
      opts.push({d,r,c,ghost:true,back:!!prev&&prev[0]===r&&prev[1]===c});}
    if(COOP())for(let i=opts.length-1;i>=0;i--)if(opts[i].jump)opts.splice(i,1);
    if(opts.length)return opts;
  }
  for(const d of (x.rev?x.arrows:[])){
    const r=p.r+D[d][0],c=p.c+D[d][1];
    if(!inB(r,c))continue;
    if(inChasm(r,c)){if(p.mode==='out'&&jumpDir(p.r,p.c)===d)opts.push({d,r,c,jump:true});continue;}
    if(inRoom(r,c))continue;
    const t=cell(r,c);if(t.swall||(t.rev&&!t.arrows.includes(OPP[d])))continue;
    opts.push({d,r,c,back:!!prev&&prev[0]===r&&prev[1]===c});
  }
  if(coopOn()&&x.rev)for(const [d1,d2] of [['U','L'],['U','R'],['D','L'],['D','R']]){
    if(!x.arrows.includes(d1)||!x.arrows.includes(d2))continue;
    const r=p.r+D[d1][0]+D[d2][0],c=p.c+D[d1][1]+D[d2][1];if(!inB(r,c))continue;
    const a=cell(p.r+D[d1][0],p.c+D[d1][1]),b=cell(p.r+D[d2][0],p.c+D[d2][1]),t=cell(r,c);
    if(!t.rev||t.block||t.swall||a.swall||b.swall||!a.arrows.includes(d2)||!b.arrows.includes(d1))continue;
    opts.push({d:d1+d2,r,c,diag:true,back:!!prev&&prev[0]===r&&prev[1]===c});
  }
  if(COOP())for(let i=opts.length-1;i>=0;i--)if(opts[i].jump)opts.splice(i,1);
  const pocket=!opts.length||closedPocket(p);
  const res=pocket?wander(p):opts;
  // кирка: из тупика (дальше только назад) можно пробить стену в соседнюю клетку;
  // из замкнутого кармана и так ведёт запасной путь сквозь завалы — там кирка не нужна
  if(p.pick&&!pocket&&!opts.some(o=>!o.back))return opts.concat(pickOpts(p,opts));
  return res;
}
function pickOpts(p,have){
  if(coopOn())return [];
  const out=[];
  for(const d of ['U','R','D','L']){const r=p.r+D[d][0],c=p.c+D[d][1];
    if(!walkable(r,c)||have.some(o=>o.r===r&&o.c===c))continue;out.push({d,r,c,pick:true});}
  return out;
}
// Замкнутый карман: по связанным выходам не дойти ни до неизведанной клетки, ни до цели
function closedPocket(p){
  if(coopOn())return false;
  const seen=new Set([K(p.r,p.c)]),q=[[p.r,p.c]];
  for(let i=0;i<q.length;i++){
    const [r,c]=q[i];const x=cell(r,c);
    if(p.mode==='back'&&onEdge(r,c)&&!(r===p.r&&c===p.c))return false;
    if(!x.rev)return false;
    if(p.mode==='out'&&jumpDir(r,c))return false;
    for(const d of x.arrows){const nr=r+D[d][0],nc=c+D[d][1];
      if(!walkable(nr,nc))continue;
      const t=cell(nr,nc);if(!t.rev)return false;
      if(!t.arrows.includes(OPP[d]))continue;
      const k=K(nr,nc);if(!seen.has(k)){seen.add(k);q.push([nr,nc]);}}
  }
  return true;
}
function wander(p){
  const adj=Object.keys(D).map(d=>({d,r:p.r+D[d][0],c:p.c+D[d][1]}));
  const goal=(r,c)=>!cell(r,c).rev||(p.mode==='out'&&!!jumpDir(r,c));
  const first=new Map(),depth=new Map(),q=[];
  adj.forEach(o=>{if(walkable(o.r,o.c)){first.set(K(o.r,o.c),new Set([o.d]));depth.set(K(o.r,o.c),0);q.push([o.r,o.c,0]);}});
  let best=Infinity;const win=new Set();
  for(let i=0;i<q.length;i++){
    const [r,c,dd]=q[i];if(dd>best)break;
    if(goal(r,c)){best=dd;first.get(K(r,c)).forEach(d=>win.add(d));continue;}
    for(const k in D){const nr=r+D[k][0],nc=c+D[k][1];if(!walkable(nr,nc)||(nr===p.r&&nc===p.c))continue;
      const key=K(nr,nc);
      if(!first.has(key)){first.set(key,new Set(first.get(K(r,c))));depth.set(key,dd+1);q.push([nr,nc,dd+1]);}
      else if(depth.get(key)===dd+1)first.get(K(r,c)).forEach(d=>first.get(key).add(d));}
  }
  const list=win.size?adj.filter(o=>win.has(o.d)):adj.filter(o=>walkable(o.r,o.c));
  return list.map(o=>({...o,lost:true}));
}
function stepTo(p,o){
  p.stack.push([p.r,p.c]);if(p.stack.length>40)p.stack.shift();
  p.r=o.r;p.c=o.c;
  const k=K(p.r,p.c);p.seen.set(k,(p.seen.get(k)||0)+1);
}
// ===== LOGIC-END =====

const KEY={ArrowUp:'U',ArrowDown:'D',ArrowLeft:'L',ArrowRight:'R'};
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const $=id=>document.getElementById(id);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const GLYPH={ammo:'➶',cloak:'❖',scroll:'§',rope:'➰',gold:'$',chest:'◆',potion:'✚',medkit:'🩹',haste:'»',amulet:'☘',sword:'†',map:'◎',bomb:'✹',monster:'☠',trap:'⚠',key:'⚷',door:'⌂',rat:'⚄',kobold:'☠',cultist:'☠',whelp:'☠',shield:'⛨',pick:'⚒',silver:'†',demon:'ψ',stone:'◈',merchP:'⚖',merchW:'⚖',cache:'$',ghost:'≋',mantle:'♨'};
const BAD={monster:1,trap:1,kobold:1,cultist:1,whelp:1};
const MONSTERS=[
  {n:'Гигантская крыса',img:'img/mon-rat.jpg',dc:9,dmg:1,loot:[10,20],d:'Облезлая крыса размером с собаку.'},
  {n:'Слизень',img:'img/mon-slime.jpg',dc:10,dmg:1,steal:.2,loot:[10,25],how:'разъел часть мешка',d:'Из воды поднимается склизкий червь, с клыков капает кислота.'},
  {n:'Гоблин-воришка',img:'img/mon-goblin.jpg',dc:11,dmg:1,steal:.3,loot:[15,30],how:'стащил золото',d:'Он смотрит не на тебя, а на твой мешок.'},
  {n:'Скелет-страж',img:'img/mon-skeleton.jpg',dc:12,dmg:1,undead:1,loot:[20,35],d:'Кости гремят, ржавый меч поднимается.'},
  {n:'Гигантский паук',img:'img/mon-spider.jpg',dc:12,dmg:1,skip:1,loot:[15,30],how:'опутал паутиной',d:'С потолка спускается что-то многоногое.'},
  {n:'Кобольд-шаман',img:'img/mon-shaman.jpg',st:'int',dc:12,dmg:1,skip:1,loot:[20,35],how:'наслал оцепенение',d:'Бормочет заклинание и трясёт черепом на палке.'},
  {n:'Призрак',img:'img/mon-ghost.jpg',dc:13,dmg:1,noSword:1,undead:1,loot:[25,40],d:'Холод пробирает до костей. Сталь его не берёт.'},
  {n:'Мимик',img:'img/mon-mimic.jpg',st:'int',dc:13,dmg:1,loot:[50,70],d:'Сундук открыл крышку. Внутри — зубы.'},
  {n:'Огненный бес',img:'img/mon-imp.jpg',dc:13,dmg:1,steal:.15,loot:[20,35],how:'подпалил мешок',d:'Хихикает и швыряется искрами.'},
  {n:'Вампир',img:'img/mon-vampire.jpg',dc:14,dmg:1,undead:1,steal:.2,loot:[35,55],how:'выпил силы и забрал плату',d:'Бледный господин вежливо улыбается.'},
  {n:'Пещерный тролль',img:'img/mon-troll.jpg',dc:14,dmg:2,loot:[30,50],d:'Огромный, медленный и очень злой.'},
  {n:'Зомби-латник',img:'img/mon-zombie.jpg',dc:13,dmg:1,undead:1,rot:2,loot:[30,50],how:'вцепился гнилыми зубами',d:'Мертвец в ржавых латах прёт напролом, не чувствуя ударов. Его укус несёт трупный яд.'},
  {n:'Болотная ведьма',img:'img/mon-witch.jpg',st:'int',dc:13,dmg:1,hex:1,brew:1,loot:[20,40],how:'полоснула когтями',d:'Сгорбленная карга с клюкой хихикает и шарит взглядом по твоей сумке. Проиграешь — она утащит что-нибудь из вещей; победишь — заберёшь зелье из её котла.'},
  {n:'Минотавр',img:'img/mon-minotaur.jpg',dc:15,dmg:2,loot:[40,60],d:'Рёв, топот и рога наперевес.'},
  // 14 — Огненный вождь: проигравший получает «ожог» (3 хода: −3 к d20 в бою, +1 к d4)
  {n:'Огненный вождь',img:'img/mon-firechief.jpg',dc:16,dmg:1,burn:3,loot:[45,70],how:'ткнул в тебя пылающим факелом',win:'Факел вождя шипит и гаснет, а маска-череп с треском раскалывается надвое.',d:'Из дыма выступает рогатый вождь в маске из черепа. Перья на его плечах тлеют, на поясе гремят костяные трофеи, а факел в руке ревёт, как живой. Он не кричит — он поджигает. Проиграешь — огонь перекинется на тебя.'},
  // 15 — Пустотное тело: чем ближе к пропасти вокруг логова, тем чаще встречается (voidChance); проигравшего телепортирует на клетку в радиусе 3
  {n:'Пустотное тело',img:'img/mon-void.jpg',dc:10,dmg:1,voidTp:3,loot:[15,30],how:'втянуло тебя в свою пустоту',win:'Чёрная дыра в груди твари схлопывается с тихим хлопком, и парящие камни градом осыпаются на пол.',d:'Под капюшоном нет лица — только темнота. В груди зияет чёрная дыра, вокруг неё кружат вырванные из пола камни, по краям мерцает лиловый свет. Эти твари выползают из бездны у логова дракона. Проиграешь — пустота проглотит тебя и выплюнет где-то рядом.'},
  // t174 (ПРЕДЛОЖЕНИЕ): стрелки «Спуска» — бьют издалека (2–4 / 2–5 клеток по прямой видимости), герой уворачивается Ловкостью
  // 16 — Бес-огнеметатель (с 3-го этажа), 17 — Скелет-лучник (со 2-го). В других режимах их нет (MON_BASE).
  {n:'Бес-огнеметатель',img:'img/mon-impfire.jpg',dc:12,dmg:1,loot:[20,35],ranged:{range:4,min:2,dc:12,dmg:1,fx:'fire',w:'огненный шар',verb:'швыряет огненный шар'},how:'обжёг когтями',d:'Бес с пылающими ладонями держится поодаль и швыряет огненные шары.'},
  {n:'Скелет-лучник',img:'img/mon-skelarcher.jpg',dc:12,dmg:1,undead:1,loot:[20,35],ranged:{range:5,min:2,dc:13,dmg:1,fx:null,w:'стрела',verb:'спускает тетиву'},d:'Скелет с потрескавшимся луком целится из темноты.'}
];
// Пустотное тело приходит из бездны: шанс, что монстр на клетке окажется им, растёт к пропасти вокруг логова.
// Кольцо 3 (у самой пропасти) — 90%, внешний край подземелья — 0%, между ними — линейно по кольцу (ring = расстояние Чебышёва до центра).
const MON_VOID=15,VOID_MAX=0.9;
function voidChance(r,c){
  if(r==null||coopOn())return 0;            // в «Спуске» пропасти нет — нет и пустотных тел
  const k=ring(r,c);if(k<3)return 0;
  return VOID_MAX*Math.max(0,Math.min(1,(C-k)/Math.max(1,C-3)));
}
// случайный монстр для клетки (r,c): сначала — шанс пустотного тела, иначе обычный равный выбор из остальных.
// Вся случайность через RNG() — в сетевой партии выбор одинаков у всех.
// «Спуск»: на 1–2 этажах среди рядовых монстров нет пещерного тролля (огра) и минотавра — огр там босс 1-го этажа;
// с 3-го этажа оба приходят как обычные монстры. В остальных режимах набор монстров прежний.
const MON_OGRE=10,MON_MINO=13,MON_FIRE=14,MON_BASE=16,MON_IMPF=16,MON_SKA=17;   // t174: MON_BASE — сколько монстров было до стрелков «Спуска»   // MON_FIRE — «Огненный вождь»: в «Спуске» он не рядовой монстр, а босс (см. BOSSES)
// t273: в походах Таверны золото подземелья ~в 4 раза ниже (обычный Спуск и Арена не тронуты)
function tvLootGold(g){return(typeof S!=='undefined'&&S&&S.tavern)?Math.max(3,Math.round(g*0.25)):g;}
function pickMon(r,c){
  if(r!=null&&RNG()<voidChance(r,c))return MON_VOID;
  if(COOP()){
    const dp=S.depth||1,early=dp<3,ok=MONSTERS.map((m,i)=>i).filter(i=>i!==MON_VOID&&i!==MON_FIRE&&!(early&&(i===MON_OGRE||i===MON_MINO))&&!(i===MON_IMPF&&dp<3)&&!(i===MON_SKA&&dp<2));
    // t273: тематическая стая монстров заказа Таверны (80% из стаи, 20% запасной пул)
    if(S&&S.tavern&&Array.isArray(S.tavern.packMons)&&S.tavern.packMons.length&&RNG()<0.8){
      const pk=S.tavern.packMons.filter(i=>ok.includes(i));
      if(pk.length)return pk[rnd(pk.length)];
    }
    return ok[rnd(ok.length)];
  }
  const i=rnd(MON_BASE-1);return i>=MON_VOID?i+1:i;   // t174: стрелки «Спуска» в другие режимы не попадают
}
const TRAPS=[
  {n:'Сеть под потолком',img:'img/trap-net.jpg',dc:10,dmg:0,skip:1,d:'Над головой что-то щёлкнуло.'},
  {n:'Шипы из стены',img:'img/trap-spikes.jpg',dc:10,dmg:1,d:'Плита под ногой проседает.'},
  {n:'Отравленные дротики',img:'img/trap-darts.jpg',dc:11,dmg:1,skip:1,d:'Из щелей в стене свистят дротики.'},
  {n:'Падающая решётка',img:'img/trap-grate.jpg',dc:11,dmg:1,d:'Сверху с грохотом летит решётка.'},
  {n:'Яма с кольями',img:'img/trap-pit.jpg',dc:12,dmg:1,d:'Пол уходит из-под ног.'},
  {n:'Ядовитый газ',img:'img/trap-gas.jpg',dc:12,dmg:1,skip:1,d:'Зелёный туман сочится из трещин.'},
  {n:'Руна огня',img:'img/trap-rune.jpg',dc:13,dmg:1,steal:.25,d:'Ты наступил на светящийся знак.'},
  {n:'Обвал потолка',img:'img/trap-cavein.jpg',dc:13,dmg:1,skip:1,d:'Своды трещат и сыплются камни.'},
  {n:'Зыбучий песок',img:'img/trap-sand.jpg',dc:12,dmg:0,skip:2,d:'Песок затягивает по колено.'},
  {n:'Каменный шар',img:'img/trap-boulder.jpg',dc:14,dmg:2,d:'Из темноты катится огромный валун.'},
  {n:'Лезвие-маятник',img:'img/trap-pendulum.jpg',dc:14,dmg:2,d:'Над проходом раскачивается лезвие.'},
];

let busy=false, flash=0, sleepFx=0, zoom=null;
const P=()=>S.players[S.cur];
const alive=p=>p.mode==='out'||p.mode==='room'||p.mode==='back';

function mkP(name,short,color,home){const p={name,short,color,home,r:home[0],c:home[1],gold:0,mode:'out',searches:0,calm:0,
  hp:MAXHP,armMax:1,arm:1,haste:0,luck:0,sword:false,shield:false,pick:false,silver:false,stun:0,potions:1,medkit:0,lockKey:0,lockpick:0,bleed:0,permaDead:false,bombs:0,scrolls:[],jinx:0,trail:[],moves:1};newLeg(p);return p;}
const plural=(n,a,b,c)=>{const m=n%10,h=n%100;return m===1&&h!==11?a:m>=2&&m<=4&&(h<12||h>14)?b:c;};
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// места по кругу (по часовой): Юг → Запад → Север → Восток
const SEATS=[
  {side:'Юг',def:'Герой Юга',color:'--p1',home:()=>[N-1,1]},   // нижний край, у левого нижнего угла
  {side:'Запад',def:'Герой Запада',color:'--p3',home:()=>[1,0]},     // левый край, у левого верхнего угла
  {side:'Север',def:'Герой Севера',color:'--p2',home:()=>[0,N-2]},   // верхний край, у правого верхнего угла
  {side:'Восток',def:'Герой Востока',color:'--p4',home:()=>[N-2,N-1]}, // правый край, у правого нижнего угла
];
const SEATS_FOR={1:[0],2:[0,2],3:[0,1,2],4:[0,1,2,3],cpu:[0,2]};
const CPU_NAME='Компьютер';
const PORTRAITS=[1,2,3,4,5,6,7,8].map(i=>`img/hero-${i}.webp`);   // t100: новые аватары героев (круг с прозрачностью, WebP 256)
const isWoman=p=>p&&p.portrait!=null&&p.portrait<4;   // портреты 1–4 — героини, 5–8 — герои
const PORTRAIT_IMG=PORTRAITS.map(src=>{const im=new Image();im.onload=()=>{if(typeof boardDirty!=='undefined')boardDirty=true;};im.src=src;return im;});
const DEF_PORTRAIT=[0,4,2,5];   // по умолчанию у каждого места свой портрет
// Экран выбора режима: против ИИ, на одном устройстве (по очереди), по сети (лобби)
const CPU_MALE=['Ульф','Борг','Торвин'],CPU_FEMALE=['Ирма','Сигрид','Эйра'];
const CPU_NAMES=[...CPU_MALE,...CPU_FEMALE];
const isFemale=k=>k>=0&&k<=3;   // портреты 1–4 — героини, 5–8 — герои
/* ---------- классы героев: 4 характеристики (модификаторы к d20) и одна способность ----------
   Класс задаётся номером портрета (p.portrait есть в состоянии игрока и одинаков у всех телефонов), при старте пишется и в p.cls.
   Способность: p.abD — где она потрачена: в «Спуске» номер этажа (раз за этаж), в остальных режимах 'g' (раз за партию).
   Все характеристики в сумме дают +2: схема +2 / +1 / 0 / −1. */
const STATS={str:{n:'Сила',s:'Сил',i:'⚔'},dex:{n:'Ловкость',s:'Лов',i:'➶'},int:{n:'Разум',s:'Раз',i:'✎'},spi:{n:'Дух',s:'Дух',i:'✦'}};
const STAT_KEYS=['str','dex','int','spi'];
// kind: prompt — предлагается в окне броска; active — кнопка (ряд вещей, лист героя); passive — действует сама
const HERO_CLASSES=[
  {id:'guard',mv:2,cls:'Страж',st:{str:1,dex:0,int:-1,spi:2},ab:'aegis',an:'Плащ-щит',ai:'⛨',kind:'prompt',
    ad:'Отменяет урон одного проигранного боя (в «Спуске» — и соседа рядом)',adD:'Плащ-щит; умения Стража (действие) — на выбор: «Щит стража» (герой до 3 клеток не теряет сердец до хода Стража, КД 3) или «Щит-баррикада» (преграда 1×1 с 3 ♥ в проходе/зале, КД 5, убрать 0 ОД)',adP:'Отменяет урон одного проигранного боя; в «Спуске» — «Щит стража» или «Каменная стена»'},
  {id:'archer',mv:4,cls:'Лучница',st:{str:0,dex:2,int:1,spi:-1},ab:'surestep',an:'Верный шаг',ai:'➶',kind:'prompt',
    ad:'Перебросить проваленную проверку Ловкости: ловушка, пропасть, обвал',adD:'Верный шаг; лук до 5 клеток (15 стрел, каждый выстрел тратит одну); «Прицельный выстрел» — +4 к Ловкости, попадание −2 ♥ и больше, раз в 4 хода (атака)',adP:'Перебросить проваленную проверку Ловкости; в «Спуске» — лук и «Прицельный выстрел»'},
  {id:'mage',mv:3,cls:'Чародейка',st:{str:-1,dex:0,int:2,spi:1},ab:'quickread',an:'Быстрое чтение',ai:'§',kind:'active',   // t321: было passive — теперь активная кнопка
    ad:'Активно: позволяет прочитать второй свиток в этот ход (раз за этаж). Лишний свиток на старте',adD:'Лишний свиток на старте и второй свиток за ход; «Огненный шар» — Разум d20, цель в 2–5 клетках поджигается (−1 ♥ два раунда), раз в 3 хода (атака)',adP:'Лишний свиток на старте и второй свиток за ход; в «Спуске» — «Огненный шар» на 2–5 клеток'},
  {id:'seer',mv:3,cls:'Ведунья',st:{str:0,dex:-1,int:1,spi:2},ab:'frost',an:'Иней',ai:'❄',kind:'prompt',
    ad:'Автоуспех одной проверки Духа: нежить, призраки, охотники',adD:'Автоуспех одной проверки Духа; «Ледяные оковы» — замораживает врага до 3 клеток (в упор ещё и отталкивает на 1 клетку) или лужу масла Алхимика (лёд на 2 хода, враги и герои на нём падают), раз в 3 хода (действие)',adP:'Автоуспех одной проверки Духа; в «Спуске» — «Ледяные оковы»: заморозка, отталкивание в упор, лёд из масла'},
  {id:'alch',mv:3,cls:'Алхимик',st:{str:-1,dex:1,int:2,spi:0},ab:'brew',an:'Котелок',ai:'⚗',kind:'active',
    ad:'Сварить одно зелье здоровья ✚',adD:'Котелок; «Зелья алхимика» (раз в 4 хода, действие) — на выбор: лечение (союзник или пленник до 3 клеток: +1 ♥, снимает все недуги), бутыль с маслом (лужа 2×2 до 6 клеток: наступивший пропускает ход, огненный шар поджигает) или бутыль с кислотой (лужа 2×2: монстр −1 ♥ и −2 к атаке)',adP:'Сварить зелье здоровья; в «Спуске» — «Зелья алхимика»: лечение, масло или кислота'},
  {id:'ranger',mv:4,cls:'Следопыт',st:{str:1,dex:2,int:0,spi:-1},ab:'scout',an:'Тропа следопыта',ai:'◎',kind:'active',
    ad:'Открыть плиты 5×5 вокруг себя, как обрывок карты',adD:'Лишний бросок d4 на шаги; арбалет до 4 клеток (10 болтов, каждый выстрел тратит один); «Скрытое перемещение» — бесшумно перейти на свободную открытую клетку до 3 клеток (как телепорт), раз в 4 хода (действие); рядом со Следопытом обезвреживание +2',adP:'Открыть плиты 5×5 вокруг; в «Спуске» — лишний d4, арбалет и «Скрытое перемещение»'},
  {id:'warrior',mv:2,cls:'Воин',st:{str:2,dex:1,int:-1,spi:0},ab:'second',an:'Второй удар',ai:'⚔',kind:'prompt',
    ad:'Перебросить проваленную проверку Силы; в бою (с монстром, боссом, охотником, выстрел, встреча героев) — на любой проверке',adD:'Второй удар; «Боевой дух» — он и союзники в том же зале +2 ко всем проверкам на 2 хода, раз в 5 хода (действие); закрытые двери (заклинившую и потайную) открывает без проверки',adP:'Перебросить проваленную проверку Силы; в «Спуске» — «Боевой дух»: он и союзники в его зале +2 ко всем проверкам'},
  {id:'orc',mv:3,cls:'Берсерк',st:{str:2,dex:-1,int:0,spi:1},ab:'rage',an:'Ярость',ai:'✊',kind:'prompt',
    ad:'+3 к одной проверке Силы; в любой боевой проверке (бой, выстрел, встреча героев) — на любой характеристике. Объявить до броска',get adD(){return 'Ярость; «Натиск» — рывок до 3 клеток по прямой к монстру или боссу и сразу бой с +'+ORC_B()+' к Силе (выживший отлетает на 3 клетки), раз в 4 хода (атака); закрытые двери (заклинившую и потайную) открывает без проверки';},get adP(){return '+3 к одной проверке Силы; в «Спуске» — «Натиск»: рывок и удар +'+ORC_B()+', выживший враг отлетает назад';}}];   /* t197u: число — из SPELL.orc.b */
const ORC_B=()=>typeof SPELL!=='undefined'&&SPELL.orc?SPELL.orc.b:6;
const ABIL_STAT={surestep:'dex',second:'str',rage:'str',frost:'spi'};   // t131: на какой характеристике предлагается способность в окне проверки. t137: «Ярость» и «Второй удар» в боевых проверках — на любой
window.HERO_CLASSES=HERO_CLASSES;window.HERO_STATS=STATS;
const clsOf=p=>p&&p.portrait!=null?HERO_CLASSES[p.portrait]||null:null;
// t247: Набор первой помощи — 2 использования. p.medkit = всего зарядов (набор = 2): 2 → «2/2», 1 → «1/2»; найденный/купленный набор добавляет 2
const DMG_STEP=2;
/* ===== t290: броня героя и шаг доп. урона оружия ===== */
// Броня: по умолчанию 1 у каждого героя (без экипировки). Ленивый фолбэк для старых сохранений.
function ensureArm(p){if(!p)return;if(p.armMax==null)p.armMax=1;if(p.arm==null)p.arm=p.armMax;if(p.arm>p.armMax)p.arm=p.armMax;if(p.arm<0)p.arm=0;}
// Урон по герою: сначала сбивает броню, остаток снимает ♥. Возвращает {armLost,hpLost}.
function damageHero(p,dmg){if(!p)return{armLost:0,hpLost:0};ensureArm(p);
  dmg=Math.max(0,dmg||0);
  const armLost=Math.min(p.arm,dmg);p.arm-=armLost;
  const hpLost=dmg-armLost;p.hp=Math.max(0,p.hp-hpLost);
  if(p.hp<=0&&typeof passiveLethal==='function')passiveLethal(p);   // t347
  return{armLost,hpLost};}
// Текст результата урона: «−1 🛡», «−1 🛡, −1 ♥», «−1 ♥»
function dmgHeroTxt(res){const a=[];if(res&&res.armLost)a.push(`−${res.armLost} 🛡`);if(res&&res.hpLost)a.push(`−${res.hpLost} ♥`);
  if(!a.length)return 'без урона';return a.join(', ')+(res.armLost&&!res.hpLost?' (броня поглотила удар)':'');}
// Шаг доп. урона: в Таверне — от экипированного оружия (без оружия 5), в остальных режимах — DMG_STEP (2)
function heroDmgStep(p){if(typeof S!=='undefined'&&S&&S.tavern)return p&&p.dmgStep>0?p.dmgStep:5;return DMG_STEP;}
function dmgStepTxt(n){return n===1?'за каждое очко':`за каждые ${n} ${plural(n,'очко','очка','очков')}`;}
// Щит с цифрой брони внутри (inline SVG)
function armShield(p,val,cls){const v=val!=null?val:(p?(ensureArm(p),p.arm):1);
  const mx=p&&p.armMax!=null?p.armMax:v;
  return `<span class="armsh${v<=0?' broken':''}${cls?' '+cls:''}" title="Броня: ${v}${p?' из '+mx:''}" aria-label="Броня ${v}"><svg viewBox="0 0 24 28" aria-hidden="true"><path class="armsh-b" d="M12 1.2 22.2 4.6v8.2c0 6.3-4.2 11.3-10.2 13.9C6 24.1 1.8 19.1 1.8 12.8V4.6Z"/><path class="armsh-i" d="M12 3.6 19.8 6.2v6.6c0 5-3.2 9-7.8 11.2-4.6-2.2-7.8-6.2-7.8-11.2V6.2Z"/></svg><b>${v}</b></span>`;}
// t247: удар по врагу = 1 ♥ + по 1 ♥ за каждые DMG_STEP очка сверх сложности (было 3)
const MK_CH=2,mkCur=p=>{const n=(p&&p.medkit)||0;return n<=0?0:(n%MK_CH||MK_CH);},mkKits=p=>Math.ceil(((p&&p.medkit)||0)/MK_CH);
const mkLabel=p=>mkKits(p)>1?`${mkCur(p)}/${MK_CH} +${mkKits(p)-1}`:`${mkCur(p)}/${MK_CH}`;
const statV=(p,k)=>{const c=clsOf(p);const base=(c&&k?c.st[k]||0:0)+(p&&p.stBonus&&k?p.stBonus[k]||0:0);const hp=(k==='str'||k==='dex')?heavyArmorPenalty(p).stat:0;const bull=(k==='str'&&p&&p.bullStr>0)?(p.bullStr>=3?9:p.bullStr===2?6:3):0;return base+hp+bull;};   // t260: бонусы Таверны
// ЕДИНЫЙ помощник: модификатор характеристики к проверке и подпись для окна броска («+2 Сила»)
function statB(p,k){const v=statV(p,k);return{b:v,t:v?`${v>0?'+':'−'}${Math.abs(v)} ${STATS[k].n}`:''};}
// какая характеристика у боя с монстром: нежить и потустороннее — Дух, хитрые (m.st) — Разум, остальные — Сила
const monStat=m=>m&&m.st?m.st:m&&(m.undead||m.voidTp)?'spi':'str';
const abilDesc=c=>c.adD&&COOP()?c.adD:c.ad;   // t171: и у Чародейки / Ведуньи — своё описание в «Спуске»
const abilOk=(p,id)=>{const c=clsOf(p);if(!c||(id&&c.ab!==id)||!S)return false;return coopOn()?p.abD!==S.depth:p.abD==null;};
function abilUse(p){p.abD=coopOn()?S.depth:'g';}
const abilFreq=()=>COOP()?'раз за этаж':'раз за партию';
// страж с «Плащом-щитом» для проигранного боя: сам герой или (в «Спуске») соратник на соседней клетке; настоящий щит и так примет удар
function aegisGuard(p){
  if(!p||p.shield)return null;
  if(abilOk(p,'aegis'))return p;
  if(coopOn())return S.players.find(q=>q!==p&&alive(q)&&abilOk(q,'aegis')&&Math.max(Math.abs(q.r-p.r),Math.abs(q.c-p.c))<=1)||null;
  return null;
}
// имя компьютера под его портрет, без повторов в партии
function cpuNames(ports){const used=new Set();return ports.map(k=>{const list=isFemale(k)?CPU_FEMALE:CPU_MALE;const n=list.find(x=>!used.has(x))||list[0];used.add(n);return n;});}
// Правила партии: свободное исследование — без спешки; пробуждение дракона — гонка со временем
const RULES_SET={free:{t:'Свободное исследование',d:'без спешки'},wake:{t:'Пробуждение дракона',d:'гонка со временем'},hunt:{t:'Охотники',d:'твари идут по следу'},trophy:{t:'Охота на монстров',d:'трофеи за победы'},descent:{t:'Спуск',d:'отряд вместе ищет лестницу вниз'}};
// «Охота на монстров»: плитки за выходами открываются заранее, монстры и вещи видны издалека, за победы — трофеи
const SEE=()=>!!(S&&(S.rules==='trophy'||S.rules==='descent'));
const COOP=()=>!!(S&&S.rules==='descent');
const TROPHY_GOLD=20;   // столько золотых гильдия платит за очко трофея, когда герой выберется
function trophy(p,v){if(!(S&&S.rules==='trophy')||!(v>0))return '';p.tro=(p.tro||0)+v;addLog(`${p.name} добыл трофей: +${v} (всего ${p.tro}).`);return `\n\nТрофей: +${v} ${plural(v,'очко','очка','очков')} охотника (всего ${p.tro}).`;}
const MODES=[['cpu','Против ИИ','1 игрок'],['hot','На одном','устройстве'],['net','По сети','лобби']];
