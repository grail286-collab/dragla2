// короткое сообщение поверх игры
let toastTimer=null;
function toast(t,ms=3500){const el=$('toast');if(!el)return;el.textContent=t;el.hidden=false;clearTimeout(toastTimer);if(ms)toastTimer=setTimeout(()=>{el.hidden=true;},ms);}
/* ---------- ход ---------- */
async function nextTurn(){
  if(S.mission&&!S.over){const r=missionCheck();if(r)return missionEnd(r);}
  if(arenaPause()){const g=S;S.phase='pass';render();await wait(ARENA_PAUSE);if(S!==g||S.over)return;}   // t133: Арена — 2 с видно, чем кончился ход, потом камера переходит к следующему герою
  const notes=[],n=S.players.length;let found=-1;
  // герой, за которого по таймеру сыграл компьютер, со следующего хода снова в руках игрока
  S.players.forEach(q=>{if(q.afk){q.afk=false;if(!q.dropped)q.cpu=false;}});
  {const pp=P();if(pp){pp.psnTurn=false;pp.morTurn=false;pp.sickTurn=false;pp.acidTurn=false;if(pp.carry&&typeof prisCarryEnd==='function')prisCarryEnd(pp);}}   // t171: ход с ядом закончился; t174: и с боевым духом
  S.prev=S.cur;let soloSkip=0;
  for(let i=0;i<n*3;i++){
    S.cur=(S.cur+1)%n;
    const p=P();
    if(!alive(p))continue;
    if(p.ritual&&typeof ritualCheck==='function')ritualCheck(p);   // t203: ритуал снятия проклятия — ранен → прерван
    if(p.iceFall){if(S.players.some(q=>q!==p&&alive(q)&&!q.iceFall)){addLog(`${p.name} лежит на льду — ждёт помощи союзника.`);notes.push(`${p.name} лежит на льду — союзник может поднять его.`);continue;}else{p.iceFall=false;addLog(`${p.name} с трудом поднимается со льда сам.`);}}
    if(p.stun>0&&S.players.filter(alive).length>1){
      if(S.awake&&heroRing(p)<=S.fire){p.burnSkip=true;found=S.cur;break;}   // в огне пламя достанет и оцепеневшего
      p.stun--;if(!p.stun)p.hold=null;addLog(`${p.name} пропускает ход${p.ritual?' (ритуал снятия проклятия)':p.hold?` (${HOLD[p.hold].n})`:''}.`);if(!p.stun&&p.ritual&&typeof ritualDone==='function')ritualDone(p);notes.push(`${p.name} пропускает ход — ещё не пришёл в себя.`);continue;}
    if(p.stun>0&&COOP()&&S.prev>=0)soloSkip=p.stun;   // t171: «Спуск», герой один — пропуск = лишний раунд монстров (раньше пропуск просто отменялся)
    if(p.stun>0){p.stun=0;p.hold=null;if(p.ritual&&typeof ritualDone==='function')ritualDone(p);}
    found=S.cur;break;
  }
  if(found<0){if(!S.players.some(alive))return finish();S.cur=S.players.findIndex(alive);}
  const newRound=S.prev<0||S.cur<=S.prev;
  if(newRound)advanceRound();   // очередь пошла на новый круг — новый раунд
  if(newRound&&COOP()&&S.prev>=0){await descPhases();if(S.over)return;if(S.scnFail)return finish();if(!S.players.some(alive))return finish();if(!alive(P()))return nextTurn();}
  for(let k=0;k<soloSkip&&COOP();k++){const p=P();addLog(`${p.name} пропускает ход — монстры ходят ещё раз.`);advanceRound();await descPhases();   // t171
    if(S.over)return;if(S.scnFail)return finish();if(!S.players.some(alive))return finish();if(!alive(P()))return nextTurn();}
  // все герои людей погибли, в подземелье бродят только компьютеры — доигрывать им незачем, партия окончена
  // (если кто-то из людей выбрался с золотом, компьютеры доигрывают: от них зависит, кто победит)
  if(S.players.filter(alive).length>=2&&S.players.some(q=>!q.cpu)&&!S.players.some(q=>!q.cpu&&(alive(q)||q.mode==='home')))return finish();
  // остался один герой, остальные погибли: он уже победил — предложить забрать победу или доиграть
  const act=S.players.filter(alive);
  if(!COOP()&&S.players.length>1&&act.length===1&&!S.players.some(q=>q.mode==='home')&&!S.soloOffered){
    S.soloOffered=true;
    const w=act[0];S.cur=S.players.indexOf(w);
    if(w.cpu){claimVictory(w);return;}
    const v=await modal({icon:'♛',tone:'gold',img:'img/title.jpg',imgTall:true,title:'Ты остался один',sub:'Победа уже твоя',
      text:`Все остальные герои погибли. ${w.name}, ты побеждаешь — можно закончить прямо сейчас с ${w.gold} золотыми.\n\nИли доиграй: собери ещё золота и драгоценностей и выберись живым. Но если погибнешь, победа сгорит.`,
      buttons:[{label:`Забрать победу — ${w.gold} золотых`,cls:'primary',value:'claim'},{label:'Доиграть и собрать больше',value:'go'}]});
    if(v==='claim'){claimVictory(w);return;}
    addLog(`${w.name} решил доиграть партию.`);
  }
  if(!S.vsCpu&&!S.online&&!S.mission&&(S.players.filter(alive).length>1||S.first))await handoff(notes);
  else if(notes.length)toast(notes.join(' '),4000);
  S.first=false;
  startTurn();
}
// t133: «Арена дракона» (не «Спуск» и не приключение): перед переходом хода к другому герою — пауза 2 с
const ARENA_PAUSE=2000;
function arenaPause(){return !!(S&&!S.over&&!COOP()&&!S.mission&&S.cur>=0&&!S.first&&S.players.length>1&&(S.players.filter(alive).length>1||!alive(S.players[S.cur])));}
async function handoff(notes){
  const p=P(),other=S.players[S.prev]||p;
  S.phase='handoff';S.msg=`Ход переходит: ${p.name}.`;render();follow();
  const where={out:COOP()?'ищет лестницу вниз':'идёт к логову',room:'в логове дракона',back:'возвращается с добычей'}[p.mode];
  const lines=[];
  if(S.first)lines.push(`Первым ходит ${p.name}.`);
  else if(!notes.length&&other!==p)lines.push(`Ход игрока ${other.name} окончен.`);
  lines.push(...notes);
  lines.push(`${p.name} ${where}. Сердец: ${Math.max(0,p.hp)} из ${maxHP(p)}, золота: ${p.gold}.`);
  if(S.players.filter(alive).length>1)lines.push('Передай устройство и нажми кнопку, когда будешь готов.');
  // t247: окно передачи хода без текста — только аватарка и кнопка (заметки раунда — тостом)
  if(notes.length)toast(notes.join(' '),4000);
  // t251: аватарка слева, справа «Ход игрока <имя>», кнопка просто «Начать ход»
  await modal({icon:p.name.slice(0,1).toUpperCase(),iconImg:p.portrait!=null?PORTRAITS[p.portrait]:null,tone:p.color.slice(2),title:`Ход игрока ${p.name}`,sub:'',text:'',
    buttons:[{label:'Начать ход',cls:'primary'}]});
}
/* ---------- автосохранение партии ---------- */
const SAVE_KEY='dragon-save-v1';
function saveGame(){
  if(S&&S.tavern&&!S.online){if(window.TAVERN&&TAVERN.tvRunSave)TAVERN.tvRunSave();return;}   // t260: поход Таверны не затирает сохранение обычной партии; t299: свой ключ dl_tavern_run_v1
  if(!S||S.over||S.online||S.tavern)return;   // t260: поход Таверны не затирает сохранение обычной партии
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(S,(k,v)=>v instanceof Map?{__map:[...v]}:v instanceof Set?{__set:[...v]}:v));}catch(e){}   // t171: и Set (выходы залов «Спуска») — раньше он записывался как {} и после «Продолжить» двери не открывались
}
// t171: старые сохранения «Спуска» (до t171) — выходы залов потеряны ({} вместо Set). Восстанавливаем их по стрелкам клеток-проходов.
function fixRooms(st){const n=Math.floor(st.cells.length/RS);
  for(const k of Object.keys(st.rooms)){const rm=st.rooms[k];if(rm.exits instanceof Set)continue;
    const [R,Cc]=k.split(',').map(Number),ex=new Set();
    for(const d of ['U','R','D','L']){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(R2<0||C2<0||R2>=n||C2>=n)continue;
      const [gr,gc]=roomGate(R,Cc,d),x=st.cells[gr]&&st.cells[gr][gc];if(x&&Array.isArray(x.arrows)&&x.arrows.includes(d))ex.add(d);}
    rm.exits=ex;}}
// t177: в старых сохранениях лестница видна сразу, а босс стоит на ней — прячем лестницу, пока босс жив или цель не выполнена
function fixExit(st){let boss=false;st.cells.forEach(row=>row.forEach(x=>{if(x&&x.ev==='boss')boss=true;}));
  st.bossUp=boss;const done=!st.scn||st.scn.done;
  if(st.stairs){const x=st.cells[st.stairs[0]][st.stairs[1]];if(boss||!done){x.stairs=false;x.stairsHid=true;st.exitOpen=false;}else{x.stairs=true;st.exitOpen=true;}}
  else st.exitOpen=false;}
function clearSave(){try{localStorage.removeItem(SAVE_KEY);}catch(e){}}
function loadSave(){
  try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return null;
    const st=JSON.parse(raw,(k,v)=>v&&typeof v==='object'&&Array.isArray(v.__map)?new Map(v.__map):v&&typeof v==='object'&&Array.isArray(v.__set)?new Set(v.__set):v);
    if(st&&st.rooms&&Array.isArray(st.cells))fixRooms(st);
    if(st&&st.rules==='descent'&&st.exitOpen===undefined&&Array.isArray(st.cells))fixExit(st);   // t177: сохранения до t177
    return st&&Array.isArray(st.players)&&Array.isArray(st.cells)?st:null;}catch(e){return null;}
}
// Страховка после заставки студии: если партия не идёт и на экране нет ни меню, ни окна, ни обучения —
// показываем главное меню (раньше после заставки у игрока мог остаться пустой экран игры без меню).
let menuWait=0,ngWait=0;   // сколько меню / запусков партии сейчас ждут (счётчики: newGame бывает вложенным)
{const mm0=mainMenu;mainMenu=function(){menuWait++;return mm0.apply(this,arguments).finally(()=>{menuWait--;});};}
{const ng0=newGame;newGame=function(){ngWait++;return Promise.resolve().then(()=>ng0.apply(this,arguments)).finally(()=>{ngWait--;});};}
function ensureMenu(){
  const sp=document.getElementById('splash');if(sp&&!sp.classList.contains('gone'))return;
  const mm=$('mainmenu');if(!mm)return;
  // ничего не должно остаться прозрачным/некликабельным
  ['opacity','visibility','pointerEvents','display'].forEach(k=>{if(mm.style[k])mm.style[k]='';});
  const app=document.querySelector('.app');if(app)['opacity','visibility','pointerEvents'].forEach(k=>{if(app.style[k])app.style[k]='';});
  if(S&&!S.over)return;                                   // идёт партия
  const shown=id=>{const e=document.getElementById(id);return !!(e&&!e.hidden&&getComputedStyle(e).display!=='none');};
  if(shown('mainmenu')||shown('modal')||shown('tutor')||shown('charsheet')||shown('bye')||shown('ld3d')||shown('tavern'))return;
  if(introOn||busy)return;
  if(menuWait){mm.hidden=false;return;}                   // меню ждёт выбора, но спрятано — просто показать
  if(ngWait)return;                                       // игрок между окнами настройки партии — не мешаем
  newGame();                                              // меню не открыто вовсе (или запуск сорвался) — открыть
}
window.ensureMenu=ensureMenu;
async function boot(){
  playMusic('intro');
  newGame();
}
function startTurn(){
  saveGame();
  const p=P();
  p.moves=0;p.ap=null;if(coopOn())S.dph='hero';
  S.turnNo++;
  p.jinxTurn=(p.jinx||0)>0;if(p.jinxTurn)p.jinx--;
  p.curseTurn=(p.curse||0)>0;if(p.curseTurn)p.curse--;
  p.burnTurn=(p.burn||0)>0;if(p.burnTurn){p.burn--;if(!p.burn)addLog(`${p.name}: ожог догорает — это последний ход с ним.`);}   // ожог Огненного вождя
  if(p.bless>0)p.bless--;                 // гармония духа: +1 к броскам
  if(p.ward>0)p.ward--;                   // камень судьбы: защита от негативных эффектов
  if(p.lock>0){p.lock--;if(!p.lock){if(p.hp<MAXHP)p.hp++;addLog(`${p.name}: срок сделки истёк — демон вернул сердце.`);}}
  p.woundTurn=(p.wound||0)>0;if(p.woundTurn)p.wound--;
  p.sickTurn=(p.sick||0)>0;if(p.sickTurn)p.sick--;   // t203: болезнь шамана (−3), ходы героя
  p.acidTurn=(p.acid||0)>0;if(p.acidTurn)p.acid--;   // t203: кислота (−2)
  p.psnTurn=(p.poison||0)>0;if(p.psnTurn){p.poison--;addLog(`${p.name} отравлен газом: d4 = 1, ${POISON_B} ко всем проверкам${p.poison?'':' (последний ход)'}.`);}   // t171
  if(p.spCd>0)p.spCd--;   // t171: перезарядка заклинания Чародейки / Ведуньи
  if(typeof passiveTurnStart==='function')passiveTurnStart(p);
  if(typeof passiveTickAll==='function')passiveTickAll();
  if(S&&skillFxOn()&&window.TV_SKILLS)TV_SKILLS.onHeroTurnStart(p);
  S.players.forEach(q=>{if(q.shBy===S.cur){q.shBy=null;if(q!==p)addLog(`${q.name}: щит Стража опущен.`);}});   // t174: щит держится до начала хода Стража
  p.morTurn=(p.mor||0)>0;if(p.morTurn)p.mor--;   // t174: боевой дух
  p.ghost=0;
  p.hidden=false;if(p.invis>0){p.invis--;if(!p.invis)addLog(`${p.name}: невидимость рассеялась.`);}
  if(p.bullStr>0){p.bullStr--;if(!p.bullStr)addLog(`${p.name}: действие «Бычьей силы» закончилось.`);}
  if(p.phaseWall>0)p.phaseWall--;
  if(p.fearless>0)p.fearless--;
  koboldTick(p);
  if(S.mission){const r=missionCheck();if(r){missionEnd(r);return;}}
  if(S.rules==='wake'||S.rules==='hunt'){
    // пробуждение дракона: новости шкалы, пламя, тряска; охотники: появление и поимка — до броска кубика
    S.phase='event';busy=true;render();follow();
    (S.rules==='hunt'?huntEvents(p):wakeEvents(p)).then(()=>{
      busy=false;if(S.over||P()!==p)return;
      if(!alive(p)||p.skipNow||p.burnSkip){
        if(p.burnSkip&&alive(p)){p.stun--;addLog(`${p.name} пропускает ход.`);}
        p.skipNow=false;p.burnSkip=false;render();nextTurn();return;}
      beginTurn(p);});
    return;
  }
  beginTurn(p);
}
async function beginTurn(p){
  if(p.mode==='room'){S.phase='lair';S.msg='В логове дракона.';render();follow();lairTurn();return;}
  if(wantLeave(p)&&!p.cpu&&!COOP()){
    S.phase='event';busy=true;render();follow();
    const out=await askLeave(p);busy=false;
    if(S.over||P()!==p)return;
    if(out){busy=true;await escapeHero(p,'Герой выбрался из подземелья живым');busy=false;nextTurn();return;}
  }
  // перед ходом — бросок d4: столько шагов герой сделает в этот ход
  S.phase='roll';S.roll=null;autoRollArm(p);if(typeof potMenuClose==='function')potMenuClose();   // t218   // t217
  if(typeof useNoD4==='function'&&useNoD4()){noD4Arm(p);if(p.cpu)cpuTurn();return;}   // t319: «Ходы без кубика» — личный запас ходов без броска; t356mp: за компьютер (отключившийся игрок, бот) ход запускает cpuTurn — раньше return его пропускал, и сетевой «Спуск» вставал на фазе броска
  S.msg=!isLocal(p)?`${p.name} бросает d4…`:'Брось кубик d4 — он покажет, сколько шагов ты сделаешь.';
  render();follow();
  showRollPop(p);
  if(p.cpu)cpuTurn();
}
function showRollPop(p){
  // кубик теперь в углу поля; всплывающая карта не показывается
  const pop=$('rollpop');if(pop)pop.hidden=true;
  const loc=isLocal(p)&&!p.cpu;
  $('rpSkip').hidden=!loc;
  $('rpHide').hidden=!loc||canHide(p)==='no';
  $('rpCloak').hidden=!loc||!(p.cloak>0)||p.invis>0;$('rpCloak').textContent=`❖ Плащ${p.cloak>1?' ×'+p.cloak:''}`;
  $('rpGhost').hidden=!loc||!(p.ghostP>0)||!!p.ghost||!(p.mode==='out'||p.mode==='back');$('rpGhost').textContent=`≋ Сквозь стены${p.ghostP>1?' ×'+p.ghostP:''}`;
  paintMovedie(p);
}
// пропуск хода до броска d4: герой остаётся на месте, ход переходит дальше
async function askSkip(){
  const p=P();if(!S||S.phase!=='roll'||rolling||!isLocal(p)||p.cpu||lockedTurn())return;
  const v=await modal({local:true,icon:'⏭',iconImg:'img/ic-skip.webp?v=t186',iconCls:'ic',tone:'gold',title:'Пропустить ход?',sub:p.name,
    text:`Ты не будешь бросать кубик, и ${p.name} останется на месте. Ход перейдёт к следующему игроку.`,
    buttons:[{label:'Отмена',cls:'primary',value:false},{label:'Да, пропустить ход',cls:'danger',value:true}]});
  if(v&&S&&S.phase==='roll'&&P()===p&&!rolling)act('skip');
}
function skipTurn(){
  if(S.phase!=='roll'||rolling)return;
  const p=P();$('rollpop').hidden=true;
  addLog(`${p.name} пропускает ход.`);toast(`${p.name} пропускает ход`,1800);
  S.phase='event';render();nextTurn();
}
let rolling=false;
async function rollD4(){
  if(S.phase!=='roll'||rolling)return;
  rolling=true;
  const p=P(),pop=$('rollpop'),pd=$('mdDie')||$('rpDie'),val=$('mdVal')||$('rpVal'),btn=$('movedie');
  if(pop)pop.hidden=true;
  const fixed=typeof useNoD4==='function'&&useNoD4();   // t319
  pd.classList.add('rolling');if(btn){btn.classList.add('rolling');btn.classList.remove('ready','done');}
  $('rollcard').classList.remove('ready');$('rpSkip').hidden=true;$('rpHide').hidden=true;$('rpCloak').hidden=true;$('rpGhost').hidden=true;
  if(!fixed){sfx('dice');if(window.DIE3D&&DIE3D.ok)DIE3D.spin();
  for(let i=0;i<8;i++){const f=1+Math.floor(Math.random()*4);val.textContent=f;const rv=$('rpVal');if(rv&&rv!==val)rv.textContent=f;await wait(55+i*14);}}
  let v=fixed?heroMoves(p):1+rnd(4);const psn=coopOn()&&p.psnTurn&&!(typeof passiveNoPain==='function'&&passiveNoPain(p));if(psn)v=1;
  if(typeof passiveMoveBonus==='function')v+=passiveMoveBonus(p);   // t171: отравленный газом — на кубике всегда 1
  pd.classList.remove('rolling');if(btn)btn.classList.remove('rolling');
  val.textContent=v;const rv=$('rpVal');if(rv&&rv!==val)rv.textContent=v;
  if(window.DIE3D&&DIE3D.ok)DIE3D.land(v);
  const dm=d4Mods(p);if(dm.haste)p.haste--;if(dm.rot)p.rot--;
  const tot=psn?1:Math.max(1,v+dm.total);
  if(btn)btn.classList.add('done');
  await wait(fixed?120:750);
  if(btn)btn.classList.remove('done');
  p.moves=tot;S.roll=v;
  addLog(psn?`${p.name} отравлен: d4 = 1, всего 1 шаг.`:`${p.name} ${fixed?`ходит без кубика: личный запас ${v}`:`бросил d4: ${v}`}${dm.haste?` +${dm.haste} (скорость)`:''}${dm.burn?' +1 (ожог)':''}${dm.rot?' −1 (трупный яд)':''}.`);
  if(coopOn()){p.ap={atk:1,act:1,mv0:tot};addLog(`${p.name}: очки действий ${tot+2} = скорость ${tot} + 1 атака + 1 действие.`);}
  S.phase='move';S.msg=hereMsg(p);rolling=false;render();
  choiceToast(p);
}
function hereMsg(p){
  if(coopOn()&&p.ap)return descMsg(p);
  const o=options(p);
  if(p.ghost)return`Шагов: ${p.moves}. Зелье призрачного шага: проходи сквозь стены в любую соседнюю клетку.`;
  if(o[0]&&o[0].lost)return'Все выходы упираются в стены. Пробирайся по открытым плитам к ближайшей неизведанной.';
  if(o.some(x=>x.pick))return`Тупик? У тебя есть кирка: клетки с ⚒ — сквозь стену (кирка сломается)${o.some(x=>x.back)?', ↩ — назад':''}.`;
  if(o.length===1&&o[0].back)return'Тупик. Возвращайся назад (↩).';
  const RU={U:'С',R:'В',D:'Ю',L:'З'};
  const way=` Выходы плитки: ${cell(p.r,p.c).arrows.map(k=>RU[k]).join(' ')}.`;
  const nr=nearRival(p);
  const left=`Шагов: ${p.moves}. `+(nr?`Цель рядом: ${nr.q.short} несёт ${nr.q.gold} золотых (${nr.q.r===p.r&&nr.q.c===p.c?'здесь':nr.d+' '+plural(nr.d,'клетка','клетки','клеток')}). `:'');
  if(o.some(x=>x.jump))return left+'Перед тобой бездонная пропасть. Прыгни к логову (проверка d20, сложность 15) или ищи другой путь.'+way;
  return left+(o.length>1?'Развилка — выбери клетку.':'Шагни на подсвеченную клетку.')+way;
}
function crumble(p){
  const others=S.players.filter(q=>q!==p);let n=0;
  p.trail.forEach(([r,c])=>{
    if(others.some(o=>(alive(o)&&o.r===r&&o.c===c)||(o.home[0]===r&&o.home[1]===c)))return;
    if(!cell(r,c).rev)return;
    S.cells[r][c]=blank();n++;
  });
  p.trail=[];return n;
}

// Переход через бездонную пропасть: верёвка — без проверки; иначе d20 (+амулет) против 15 (шанс 30%).
// Провал — герой не решился или соскользнул обратно, ход окончен; выпало 1 — сорвался и разбился: −1 ♥.
const CHASM_DC=15;
// Провал прыжка к логову: бездна уносит героя — он оказывается на случайной плитке у внешнего контура
// и пропускает 1 ход. Провал прыжка из логова: герой остаётся в логове и пропускает 1 ход.
function fallToOutskirts(p){
  const spots=[];
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(edgeDist(r,c)===1&&walkable(r,c)&&!S.players.some(q=>q!==p&&alive(q)&&q.r===r&&q.c===c))spots.push([r,c]);
  const [r,c]=spots[rnd(spots.length)];
  const lost=crumble(p);   // пройденный путь рассыпается
  if(lost)addLog(`Путь, пройденный ${p.name}, рассыпался: ${lost} ${plural(lost,'плита','плиты','плит')}.`);
  reveal(r,c,'out');const x=cell(r,c);x.ev=null;x.visited=true;
  p.r=r;p.c=c;newLeg(p);p.trail=[[r,c]];boardFull=true;
  return [r,c];
}
const ROPE_TEAR=0.7;   // верёвка грибного торговца гнилая: рвётся в 70% переходов
async function crossChasm(p,dir){
  if(p.rope&&p.ropeWorn&&RNG()<ROPE_TEAR){
    p.rope=false;p.ropeWorn=false;buzz(150);
    sfx(isWoman(p)?'fallW':'fallM');addLog(`${p.name}: гнилая верёвка торговца лопнула над пропастью!`);
    await modal({icon:'➰',tone:'fire',img:'img/merchant-arms.jpg',title:'Верёвка лопнула!',sub:'Бездонная пропасть',
      text:dir==='in'?'Крюк зацепился, ты повис над бездной — и гнилые волокна с треском разошлись. Подземный поток вынес тебя к краю подземелья, пройденный путь рассыпался. Пропуск хода.\n\n«Почти новая», говорил Боровик…':
        'Верёвка лопнула на середине — ты едва вскарабкался обратно в логово. Пропуск хода.'});
    if(!warded(p))p.stun+=1;
    if(dir==='in'){fallToOutskirts(p);render();follow();await wait(500);}
    return false;}
  if(p.rope){addLog(`${p.name} перебрался через пропасть по верёвке.`);sfx('success');
    await modal({icon:'➰',tone:'good',title:'Верёвка выручила',sub:'Бездонная пропасть',text:p.ropeWorn?'Гнилая верёвка торговца трещала, но выдержала! Ты на той стороне. В следующий раз может и не повезти.':'Крюк зацепился за камень — ты перебрался через пропасть без риска.'});return true;}
  const b=(p.luck>0?3:0)+curseB(p);let ok=false;
  const fail=dir==='in'?'бездна унесёт тебя к краю подземелья, на случайную плитку у внешнего контура, пройденный путь рассыплется, и ты пропустишь 1 ход':'останешься в логове и пропустишь 1 ход';
  await modal({icon:'⌇',tone:'sleep',title:'Бездонная пропасть',sub:dir==='in'?'Прыжок к логову':'Прыжок из логова',
    text:`Между тобой и ${dir==='in'?'логовом':'выходом'} — чёрная бездна. Нужно прыгнуть.\n\nПровал: ${fail}.\nС верёвкой переход без проверки.`,
    roll:{st:'dex',pl:p,dc:CHASM_DC,bonus:b,bonusText:[p.luck>0?'амулет':'',penLabel(p)].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
      if(p.luck>0)p.luck--;
      ok=win;let t;
      if(win){sfx('success');t='Прыжок! Ты на той стороне.';}
      else if(dir==='in'){sfx(isWoman(p)?'fallW':'fallM');t='Сорвался в бездну! Подземный поток вынес тебя к краю подземелья, а пройденный путь рассыпался. Пропуск хода.';}
      else t='Не долетел и едва вскарабкался обратно в логово. Пропуск хода.';
      addLog(`Пропасть (${p.name}): ${t}`);return t;}}});
  if(!ok){
    if(!warded(p))p.stun+=1;buzz(150);
    if(dir==='in'){fallToOutskirts(p);render();follow();await wait(500);}
  }
  return ok;
}
async function move(o){
  if(busy||S.phase!=='move')return;
  busy=true;
  const p=P();
  // «Спуск»: шаг — 1 очко скорости, бой с монстром — атака, переход в соседний зал — действие
  let dcost=null;
  if(coopOn()&&p.ap){dcost=descCost(p,o);if(!dcost){busy=false;return;}
    if(dcost==='atk')p.ap.atk--;else if(dcost==='act'){p.ap.act--;addLog(`${p.name} переходит в соседний зал (действие).`);}else p.moves--;
    {const t=cell(o.r,o.c);if(dcost==='mv'&&t&&t.ev==='monster'&&t.mon===7&&!t.visited&&!t.mimicOpen&&p.ap.atk>0)p.ap.atk--;}}   // t133: «сундук» оказался мимиком — засада тратит атаку этого хода
  if(o.jump){
    const ok=await crossChasm(p,'in');
    if(!ok){busy=false;nextTurn();return;}
    o={d:o.d,r:o.r+D[o.d][0],c:o.c+D[o.d][1]};
  }
  if(o.pick){
    // кирка ломается о камень: пробиваем выход в стене — и у этой плитки, и у соседней
    p.pick=false;const a=cell(p.r,p.c),t=cell(o.r,o.c);
    const add=(x,d)=>{if(!x.arrows.includes(d))x.arrows=['U','R','D','L'].filter(k=>k===d||x.arrows.includes(k));};
    add(a,o.d);if(t.rev)add(t,OPP[o.d]);
    sfx('wall');buzz(80);quakeShake(0);boardFull=true;
    addLog(`${p.name} пробил стену киркой. Кирка сломалась.`);toast('Кирка пробила стену — и сломалась.',2600);
  }
  if(o.lost){
    // запасной путь из замкнутого кармана: герой протискивается сквозь завал — проход появляется на поле с обеих сторон
    const a=cell(p.r,p.c),t=cell(o.r,o.c);
    const add=(x,d)=>{if(!x.arrows.includes(d))x.arrows=['U','R','D','L'].filter(k=>k===d||x.arrows.includes(k));};
    add(a,o.d);if(t.rev)add(t,OPP[o.d]);boardFull=true;
    if(!p.cpu)toast('Ты протиснулся сквозь завал — здесь теперь есть проход.',2600);
  }
  const pr0=[p.r,p.c];
  if(p._flankLunge)delete p._flankLunge;
  if(COOP()&&dcost==='atk')p._flankLunge={r:pr0[0],c:pr0[1],tr:o.r,tc:o.c};
  stepTo(p,o);
  if(p.carry&&COOP()&&typeof prisCarryStep==='function')await prisCarryStep(p,pr0);   // t203: Берсерк несёт пленника
  if(!onEdge(p.r,p.c))p.leaveNo=null;   // ушёл с края — следующее попадание на край снова спросит
  sfx('step');
  if(p.mode==='out'&&inRoom(p.r,p.c)){
    p.mode='room';p.searches=0;p.calm=0;p.gold+=100;newLeg(p);
    const hadRope=p.rope&&!p.ropeWorn;p.rope=true;p.ropeWorn=false;
    const n=crumble(p);
    addLog(`${p.name} проник в логово: +100 золотых.`);
    render();
    sfx('lair');
    await modal({icon:'🐉',tone:'gold',title:'Логово дракона',sub:p.name,
      text:`Ты у цели! Среди костей и монет спит дракон. В мешок — 100 золотых.\n\n${hadRope?'Твоя верёвка с крюком цела — уйти из логова через пропасть можно без риска.':'У стены логова лежит верёвка с крюком: с ней ты уйдёшь через пропасть без риска.'}\n\nЗа спиной с грохотом рассыпал${n%10===1&&n%100!==11?'ась':'ись'} ${n} ${plural(n,'плита','плиты','плит')}: обратный путь придётся искать заново.`});
    if(!S.online||isLocal(p))await adBreak('lair');   // t127: переход в сцену логова (ход уже закончен); в сети — только на телефоне вошедшего героя
    busy=false;nextTurn();return;
  }
  reveal(p.r,p.c,p.mode,OPP[o.d]);revealAhead(p.r,p.c,p.mode);
  if(COOP()&&typeof checkFlankAnnounce==='function')checkFlankAnnounce();
  if(p.mode==='out')p.trail.push([p.r,p.c]);
  if(wantLeave(p)&&await askLeave(p)){
    await escapeHero(p,'Герой выбрался из подземелья живым');
    busy=false;nextTurn();return;
  }
  render();follow();
  if(COOP()){await roomTrapCheck(p);if(!alive(p)){busy=false;nextTurn();return;}}
  for(const q of rivalsHere(p)){await wait(150);await duel(p,q);}
  for(const h of huntersHere(p)){if(!alive(p))break;await wait(150);await hunterFight(p,h,false);}
  const x=cell(p.r,p.c);
  if(x.stash&&alive(p)){await wait(150);await stashAt(p);}
  if(S.mission&&missionCheck()){busy=false;nextTurn();return;}
  if(coopOn()&&alive(p)&&x.ev==='trap'){x.visited=true;await wait(180);await descCellTrap(p,x);}   // ловушка на клетке срабатывает 1 раз и исчезает
  else if(coopOn()&&alive(p)&&(x.ev==='merchP'||x.ev==='merchW')){if(!x.visited){x.visited=true;addLog(`${p.name} нашёл грибного торговца.`);}
    if(isLocal(p)&&!p.cpu)toast('Грибной торговец! Пока стоишь рядом, он предложит товар (покупка — 1 действие).',3200);}
  else if(!x.visited&&alive(p)){x.visited=true;if(x.ev){await wait(180);await resolve(x.ev,p);}}
  if(coopOn()&&alive(p))descSpot(p);
  if(COOP()&&alive(p))scnStep(p);   // t169: артефакт с пола, проклятый зал, проверка цели
  let rescuedIce=false;
  if(COOP()&&alive(p)){
    for(const q of S.players){
      if(q===p||q.r!==p.r||q.c!==p.c)continue;
      if(alive(q)&&q.iceFall){   // t235/t237: лёд — подъём бесплатный и неограниченный, аптечка не нужна
        q.iceFall=false;rescuedIce=true;sfx('potion');
        addLog(`${p.name} поднимает ${q.name} со льда!`);toast(`${p.name} поднял ${q.name} со льда!`,2200);boardDirty=true;boardFull=true;render();
      }else if(q.mode==='dead'&&!q.permaDead){   // t247: 0 ♥ — над павшим появляется кнопка помощи (🩹, действие, 1 использование Набора); автоматом не поднимается
        if(isLocal(p)&&!p.cpu)toast((p.medkit||0)>0?`🩹 ${q.name} без сил — нажми кнопку помощи над ним (набор ${mkLabel(p)}).`:`Нужен Набор первой помощи 🩹, чтобы поднять ${q.name}!`,2600);
      }
    }
  }
  if(COOP()&&alive(p)&&typeof lootProp==='function')lootProp(p);   // t237: обыск ящиков, шкафов и бочек
  if(!rescuedIce&&COOP()&&alive(p)&&S.pud&&S.pud.length&&typeof pudStepHero==='function')await pudStepHero(p);
  if(S&&skillFxOn()&&window.TV_SKILLS)TV_SKILLS.onHeroStep(p);   // t203: масло / кислота; t235: лёд
  if(COOP()&&alive(p)&&cell(p.r,p.c).so&&cell(p.r,p.c).so.k==='hole'&&scnOpen()){await scnHole(p);busy=false;nextTurn();return;}
  if(COOP()&&alive(p)&&cell(p.r,p.c).stairs&&cell(p.r,p.c).ev!=='boss'&&!scnOpen()&&isLocal(p)&&!p.cpu)toast('Лестница запечатана: сначала цель уровня.',2600);
  if(COOP()&&alive(p)&&cell(p.r,p.c).stairs&&cell(p.r,p.c).ev!=='boss'&&scnOpen()){await descend(p);busy=false;nextTurn();return;}
  busy=false;
  if(p.mode==='dead'){nextTurn();return;}
  if(dcost){descAfter(p);return;}
  if(dead(p.r,p.c))addLog(`${p.name} упёрся в тупик.`);
  p.moves--;
  if(p.moves>0&&!p.stun){S.msg=hereMsg(p);render();follow();}
  else{   // t138: во всех режимах показать «X» на кубике, затем передать ход (в «Спуске» ход людей и так ждёт галочку — сюда не попадаем: dcost → descAfter)
    S.msg=hereMsg(p);render();follow();
    if(p.moves<=0&&S&&!S.over&&P()===p){busy=true;await wait(650);busy=false;}
    if(S&&!S.over)nextTurn();}
}

// t346: метка исходной клетки удара живёт только во время этого шага
{const moveFlank0=move;move=async function(o){
  if(busy||!S||S.phase!=='move')return moveFlank0.apply(this,arguments);
  const st=S,p=P();
  try{return await moveFlank0.apply(this,arguments);}
  finally{if(p&&p._flankLunge){delete p._flankLunge;if(S===st)checkFlankAnnounce();}}
};}

// выход из подземелья: с добычей — на любую клетку края; когда дракон проснулся — и не побывав в логове
const canEscape=p=>(p.mode==='back'||(p.mode==='out'&&S.awake))&&onEdge(p.r,p.c);
// Спрашивать о выходе: один раз на одно попадание на край. Ответил «Остаться» — до конца этого хода, пока герой
// идёт по краю, вопрос не повторяется; сошёл с края и вернулся — спросим снова; в начале следующего хода — тоже.
const wantLeave=p=>canEscape(p)&&p.leaveNo!==S.turnNo;
// Герой у края подземелья: спросить, точно ли выбираться. Компьютер решает сам (выходит).
// В сети окно общее: нажимает только тот, чей герой, остальные видят «Выбирает …».
async function askLeave(p){
  if(!p||p.cpu)return true;
  addLog(`${p.name} у края подземелья.`);
  const v=await modal({icon:'☀',tone:'good',title:'Выбраться наружу?',sub:`${p.name} · в мешке ${p.gold} золотых`,owner:p,
    text:'Точно хотите выбраться наружу? Может, ещё немного золота?',
    buttons:[{label:'Выбраться наружу',cls:'primary',value:'out'},{label:'Остаться в подземелье',value:'stay'}],cpuPick:()=>'out'});
  if(v==='stay'){p.leaveNo=S.turnNo;addLog(`${p.name} решил задержаться в подземелье.`);return false;}
  return true;
}
async function escapeHero(p,lead){
  p.mode='home';let bonusT='';
  if(S.rules==='wake'){const k=[0.25,0.10][S.homeN||0]||0;S.homeN=(S.homeN||0)+1;
    if(k&&p.gold>0){const g=Math.round(p.gold*k);p.gold+=g;bonusT=`\n\nТы выбрался ${S.homeN===1?'первым':'вторым'}: бонус за скорость +${Math.round(k*100)}% — ещё ${g} золотых.`;addLog(`${p.name}: бонус за скорость +${g} золотых.`);}}
  if(SEE()&&p.tro>0){const g=p.tro*TROPHY_GOLD;p.gold+=g;bonusT+=`\n\nГильдия охотников покупает трофеи (${p.tro} ${plural(p.tro,'очко','очка','очков')}): +${g} золотых.`;addLog(`${p.name}: трофеи проданы за ${g} золотых.`);}
  addLog(`${p.name} выбрался живым: ${p.gold} золотых.`);render();
  sfx('escape');
  await modal({icon:'☀',tone:'good',title:'Свобода!',sub:p.name,text:`${lead} и вынес ${p.gold} золотых.${bonusT}`});
}
function buzz(ms){try{if(window.Android&&Android.vibrate)Android.vibrate(Array.isArray(ms)?ms.reduce((x,y,i)=>i%2?x:x+y,0):ms);else if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
// штрафы к броскам d20: проклятие демона (−3) и рана после проигранной встречи (−3); итог броска не ниже 1
const curseB=p=>p?(p.curseTurn?-3:0)+(p.woundTurn?-3:0)+(p.bless>0?1:0)+((p.poison>0||p.psnTurn)&&!(typeof passiveNoPain==='function'&&passiveNoPain(p))?POISON_B:0)+(p.mor>0||p.morTurn?MORALE_B:0)+(p.sick>0||p.sickTurn?-3:0)+(p.acid>0||p.acidTurn?-2:0):0;   // t203: болезнь −3, кислота −2   // t174: боевой дух +2   // t171: газ «Спуска» — −10
const warded=p=>!!(p&&p.ward>0);
const penLabel=p=>[p&&(p.mor>0||p.morTurn)?`боевой дух +${MORALE_B}`:'',p&&(p.poison>0||p.psnTurn)?`яд ${POISON_B}`:'',p&&p.curseTurn?'проклятие демона':'',p&&p.woundTurn?'рана после встречи':'',p&&p.bless>0?'гармония духа':'',p&&(p.sick>0||p.sickTurn)?'болезнь −3':'',p&&(p.acid>0||p.acidTurn)?'кислота −2':''].filter(Boolean).join(', ');

/* t217: «Автобросок кубика d4» (настройка autoD4). В начале хода живого локального героя, когда игра ждёт бросок d4,
   кубик бросается сам — через act('roll'), то есть той же функцией rollD4 (анимация, звук, журнал, сетевая отправка).
   Не срабатывает: у ИИ и чужих сетевых героев, пока крутится кубик, пока открыто окно (modal), обучение/урок, меню партии,
   лист героя, и если ход уже не в фазе броска (пропуск из-за оглушения/масла происходит до фазы броска).
   Один запуск на ход: ключ turnNo; повторные проверки — только пока мешает окно. */
let autoRollKey=null,autoRollT=null;
function autoRollArm(p){if(typeof autoD4==='undefined'||!autoD4)return;clearTimeout(autoRollT);autoRollT=setTimeout(autoRollTick,650);}
function autoRollBlocked(){
  const vis=id=>{const e=document.getElementById(id);return !!(e&&!e.hidden);};
  return vis('modal')||vis('tutor')||vis('charsheet')||(typeof inMenu!=='undefined'&&inMenu)||(typeof introOn!=='undefined'&&introOn)||(typeof MODAL!=='undefined'&&!!MODAL);
}
function autoRollTick(){
  clearTimeout(autoRollT);
  if(typeof autoD4==='undefined'||!autoD4||!S||S.over||S.phase!=='roll'||rolling)return;
  const p=P();if(!p||p.cpu||!isLocal(p)||lockedTurn())return;
  const key=S.turnNo+'|'+S.cur;if(autoRollKey===key)return;   // в этот ход уже бросали сами
  if(autoRollBlocked()){autoRollT=setTimeout(autoRollTick,400);return;}   // окно/обучение — подождём, пока закроется
  autoRollKey=key;act('roll');
}
window.autoRollTick=autoRollTick;

/* t319: «Ходы без кубика» — в начале хода героя личный запас выдаётся сам, без нажатия на кубик. */
let noD4T=null;
function noD4Arm(p){clearTimeout(noD4T);noD4T=setTimeout(noD4Tick,p&&p.cpu?250:60);}
function noD4Tick(){
  clearTimeout(noD4T);
  if(typeof useNoD4!=='function'||!useNoD4()||!S||S.over||S.phase!=='roll'||rolling)return;
  const p=P();if(!p||!alive(p)||lockedTurn())return;
  if(p.cpu)return;   // компьютер сам вызывает rollD4 в cpuTurn — там подставится личный запас
  if(typeof autoRollBlocked==='function'&&autoRollBlocked()){noD4T=setTimeout(noD4Tick,400);return;}
  act('roll');
}
window.noD4Tick=noD4Tick;

/* t356mp: страховка сетевой партии. Если ход героя, за которого играет компьютер (отключился или бот), стоит в фазе броска
   дольше 4 с и cpuTurn не идёт — запускаем cpuTurn на каждом телефоне одинаково (действия компьютера по сети не передаются, их считают все). */
const CPUWD={key:'',since:0,run:0};
setInterval(()=>{
  try{
    if(!S||!S.online||S.over||busy||rolling||MODAL){CPUWD.key='';return;}
    const p=P();
    if(!p||!p.cpu||!alive(p)||S.phase!=='roll'||!coopOn()){CPUWD.key='';return;}
    const k=S.turnNo+'|'+S.cur;
    if(CPUWD.key!==k){CPUWD.key=k;CPUWD.since=Date.now();return;}
    if(Date.now()-CPUWD.since<4000||CPUWD.run===k)return;
    CPUWD.run=k;console.warn('CPU watchdog: запускаем ход компьютера',p.name,k);
    cpuTurn();
  }catch(e){console.error(e);}
},1000);
