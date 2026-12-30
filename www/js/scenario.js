async function descend(p){
  if(S&&S.tavern&&window.TAVERN){if(S.tvOrderDone&&TAVERN.returnToTavern)TAVERN.returnToTavern();else TAVERN.onRunEnd(true);return;}   // t260: заказ Таверны завершён; t299
  sfx('door');
  const fallen=S.players.filter(q=>q.mode==='dead');
  addLog(`${p.name} нашёл лестницу. Отряд спускается на уровень ${S.depth+1}.`);
  await modal({icon:'⇣',tone:'good',title:'Лестница вниз',sub:`Уровень ${S.depth} пройден`,
    text:`${p.name} ступает на лестницу — весь отряд спускается глубже.${fallen.length?`\n\nПавшие встают в строй с 1 ♥: ${fallen.map(q=>q.name).join(', ')}.`:''}\n\nВсё снаряжение, зелья, свитки и золото отряд забирает с собой.\n\nНа уровне ${S.depth+1} монстров больше, чаще ловушки, а лестницу стережёт ${bossOf({boss:S.depth%BOSSES.length}).n.replace(/ [IV]+$/,'')}${S.depth%2===0&&S.depth<9?', а бой с ними становится на 1 труднее':''}.`});
  S.scnBonus=S.scn&&S.scn.done&&S.scn.clean?1:0;   // t169: этаж без павших — награда на следующий
  await adBreak('floor');   // t127: полноэкранная реклама на загрузке нового этажа (после окна лестницы, до построения уровня)
  S.depth++;
  S.cells=Array.from({length:N},()=>Array.from({length:N},blank));S.met={};
  coopStart();
  try{const b=+localStorage.getItem(DESC_BEST)||0;if(S.depth>b)localStorage.setItem(DESC_BEST,S.depth);}catch(e){}
  addLog(`Уровень ${S.depth}. Отряд снова в центральном зале.`);
  buildPills();render();follow();
  await floorCard(S.depth);   // t133: табличка «Уровень N» в начале нового этажа, плавно гаснет — и игра идёт дальше
}
// t133: табличка нового этажа поверх поля: появляется, держится ~1,6 с и плавно гаснет (у всех в сетевой партии одинаково — время не влияет на ход игры)
function floorCard(n){return new Promise(res=>{const el=$('floorcard');if(!el){res();return;}
  const bo=bossOf({boss:(n-1)%BOSSES.length});
  const T=scnT(),md=scnMod();   // t169: на табличке — цель уровня и модификатор d6
  el.innerHTML=T?`<div class="fcin"><small>Спуск</small><b>Уровень ${n}</b><span>${T.ic} ${esc(T.n)}: ${esc(T.goal)}</span><span>d6: ${md.ic} ${esc(md.n)} · лестницу стережёт ${esc(bo.n)}</span></div>`:`<div class="fcin"><small>Спуск</small><b>Уровень ${n}</b><span>Лестницу стережёт ${esc(bo.n)}</span></div>`;
  el.classList.remove('on','out');el.hidden=false;void el.offsetWidth;el.classList.add('on');
  setTimeout(()=>el.classList.add('out'),1700);setTimeout(()=>{el.hidden=true;el.classList.remove('on','out');res();},2700);});}
/* ---------- «Спуск»: три фазы раунда и очки действий ----------
   Раунд: 1) фаза искателей — каждый по очереди тратит очки действий (ОД); 2) фаза монстров — твари идут к отряду и нападают;
   3) фаза злодеяния — срабатывают замеченные, но не обезвреженные ловушки залов (1 раз), в открытых залах без героев появляются монстры.
   ОД героя = скорость + 2. Скорость — бросок d4 в начале хода (с зельем скорости, ожогом, трупным ядом), у героев нет своей
   характеристики скорости. Скорость тратится на шаги (1 клетка = 1 очко, в том числе в соседний уже открытый зал),
   «+2» — это 1 атака (бой с монстром) и 1 действие: открыть дверь в неоткрытый зал, обезвредить ловушку,
   поднять соратника без сил, сменить оружие или передать вещь соратнику (в инвентаре), купить у грибного торговца.
   Вопросы «Да/Нет» видит только ходящий игрок: «Да» уходит обычным действием партии, поэтому в сетевой игре всё одинаково. */
const DESC_ENV={spawn:.3,spawnDeep:.05,spot:.35};
const DPH={hero:'Фаза искателей',mon:'Фаза монстров',env:'Фаза злодеяния'};
const isFoe=t=>!!t&&t.rev&&((t.ev==='monster'&&!t.visited&&(t.mon!==7||t.mimicOpen))||t.ev==='boss');   // мимик притворяется сундуком — по нему не видно, что это бой; t133: после первой стычки он раскрыт (mimicOpen) и дальше — обычный враг: бой с ним тратит атаку (раньше шаг на «сундук» стоил 1 шаг, и мимика можно было бить много раз за ход)
const wpnOf=p=>p.silver&&(p.wpn==='silver'||!p.sword)?'silver':'sword';
// чем платить за шаг на клетку o: 'mv' — очко скорости, 'atk' — атака; null — нельзя (не хватает очков или зал за дверью ещё не открыт)
function descCost(p,o){
  const t=cell(o.r,o.c);if(!t||!t.rev||t.swall)return null;          // за закрытой дверью — неоткрытый зал; t235: каменная стена непроходима
  if(isFoe(t))return p.ap.atk>0?'atk':null;
  return p.moves>0?'mv':null;
}
// телепорт в «Спуске»: только на открытые клетки уже исследованных залов (не в стену, не на монстра, не на лестницу)
function descTpOk(r,c){const x=cell(r,c);if(x&&x.so&&x.so.k==='column')return false;const L=levF();if(L&&L.up&&isLevF(Math.floor(r/RS),Math.floor(c/RS)))return false;   // t180
  return !!(roomAt(r,c)&&x.rev&&!x.block&&!x.swall&&!isFoe(x)&&!x.stairs&&!(x.ev==='monster'));}
const cheb=(r1,c1,r2,c2)=>Math.max(Math.abs(r1-r2),Math.abs(c1-c2));
const nearP=(p,r,c)=>cheb(p.r,p.c,r,c)<=1&&roomAt(r,c)===roomAt(p.r,p.c)&&!cell(r,c).block&&!cell(r,c).swall;   // та же клетка или соседняя в том же зале
function isGate(r,c){const R=Math.floor(r/RS),Cc=Math.floor(c/RS),rm=S.rooms[rkey(R,Cc)];if(!rm)return false;
  for(const d of rm.exits){const [gr,gc]=roomGate(R,Cc,d);if(gr===r&&gc===c)return true;}return false;}
function descTraps(p){
  const out=[];
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const r=p.r+dr,c=p.c+dc;if(!inB(r,c)||!nearP(p,r,c))continue;const x=cell(r,c);
    if(x.ev==='trap'&&x.visited&&x.trap!=null&&trapDis(x.trap))out.push({r,c});}   // замеченная, ещё не сработавшая, из 4 обезвреживаемых
  const rm=roomAt(p.r,p.c);if(rm&&rm.trap!=null&&rm.trapSeen&&!rm.trapDone&&!rm.disarmed)out.push({room:1});
  return out;}
const JAM={p:.25,dc:12};
const doorStrong=p=>!!p&&(p.cls==='orc'||p.cls==='warrior');   // t217: Берсерк (орк) и Воин (гном, «дворф») выбивают заклинившую дверь без проверки   // t171 (ПРЕДЛОЖЕНИЕ): доля заклинивших дверей и сложность Силы; воин +1
const jamAt=(p,dd)=>!!(dd&&cell(p.r,p.c).jam===dd.d);
const lockedAt=(p,dd)=>!!(dd&&cell(p.r,p.c).locked===dd.d);
const lockpickChance=p=>p&&p.cls==='ranger'?80:45;   // t237: Следопыт — 80%, остальные — 45%
function descDoor(p){
  const x=cell(p.r,p.c);if(!x.rev)return null;
  for(const d of x.arrows){const r=p.r+D[d][0],c=p.c+D[d][1];if(!inB(r,c))continue;
    const R=Math.floor(r/RS),Cc=Math.floor(c/RS);if(S.rooms[rkey(R,Cc)])continue;return {d,r,c};}
  return null;}
// t247: рядом (или на одной клетке) упавший на льду (бесплатно) или павший при 0 ♥ (нужен заряд Набора первой помощи) — над ним кнопка помощи
const descDown=p=>S.players.filter(q=>q!==p&&q.r!=null&&((alive(q)&&q.iceFall)||(q.mode==='dead'&&!q.permaDead))&&nearP(p,q.r,q.c));
const reviveOk=(p,q)=>!!q&&(q.mode==='dead'?(p.medkit||0)>0:alive(q)&&q.iceFall);
const descAllies=p=>S.players.filter(q=>q!==p&&alive(q)&&nearP(p,q.r,q.c));
function descMerch(p){
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const r=p.r+dr,c=p.c+dc;if(!inB(r,c)||!nearP(p,r,c))continue;const x=cell(r,c);
    if(x.ev==='merchP'||x.ev==='merchW')return {r,c,kind:x.ev==='merchP'?'P':'W'};}
  return null;}
// передача вещей: что есть у героя и может ли соратник это взять
const GIVE_N={potion:'зелье здоровья',medkit:'Набор первой помощи',lockKey:'ключ от двери',lockpick:'воровские отмычки',sword:'меч',silver:'серебряный клинок',shield:'щит',luck:'амулет удачи',haste:'зелье скорости',scroll:'свиток'};
function hasItem(p,k,id){return k==='potion'?p.potions>0:k==='medkit'?(p.medkit||0)>0:k==='lockKey'?(p.lockKey||0)>0:k==='lockpick'?(p.lockpick||0)>0:k==='haste'?p.hasteP>0:k==='luck'?p.luck>0:k==='scroll'?(p.scrolls||[]).includes(id):!!p[k];}
function canTake(q,k){return k==='sword'?!q.sword:k==='silver'?!q.silver:k==='shield'?!q.shield:k==='luck'?!(q.luck>0):true;}
const giveTo=(p,k,id)=>descAllies(p).filter(q=>hasItem(p,k,id)&&canTake(q,k));
const anyGive=p=>descAllies(p).length>0&&['potion','medkit','lockKey','lockpick','sword','silver','shield','luck','haste'].some(k=>giveTo(p,k).length)||(p.scrolls||[]).some(id=>giveTo(p,'scroll',id).length);
// действия, которые можно сделать сейчас (для вопросов, ИИ и решения «ход окончен»)
function descActs(p){
  const has=!!(p&&p.ap&&p.ap.act>0&&alive(p));
  return [
    {k:'revive',ok:has&&descDown(p).some(q=>reviveOk(p,q))},
    {k:'help',ok:has&&descHelp(p).length>0},   // t171
    {k:'disarm',ok:has&&descTraps(p).length>0},
    {k:'door',ok:has&&!!descDoor(p)},
    {k:'shop',ok:has&&!!descMerch(p)},
    {k:'give',ok:has&&anyGive(p)},
    {k:'wpn',ok:has&&!!(p.sword&&p.silver)},
    {k:'scn',ok:!!(p&&alive(p)&&scnActs(p).length)}];   // t169: действия сценария (часть — за атаку)
}
const descLeft=p=>options(p).length>0||descActs(p).some(a=>a.ok&&a.k!=='wpn')||canShoot(p)||(p.cpu?!!cpuSpell(p):canSpell(p));   // t171: и заклинание   // t133: есть по кому выстрелить — ход сам не кончается
function descMsg(p){
  const a=p.ap;return `${DPH.hero}. Шагов ${p.moves} · ${a.atk?'атака есть':'атака потрачена'} · ${a.act?'действие есть':'действие потрачено'}.${!p.cpu&&!descLeft(p)?' Ходы закончились — нажми ✓, чтобы завершить ход.':''}`;
}
// после шага или действия: делать больше нечего — ход сам переходит дальше, иначе ждём «Завершить ход»
function descAfter(p){
  busy=false;
  try{scnCheck();}catch(e){}   // t169: убили элиту/самозванца выстрелом и т. п.
  if(S.over||P()!==p)return;
  // t137: когда ходы кончились, человек завершает ход сам (галочка); сам переходит только компьютер, павший или оглушённый
  if(!alive(p)||p.stun>0||p.iceFall||(p.cpu&&!descLeft(p))){nextTurn();return;}
  S.msg=hereMsg(p);render();follow();
}
function descEndTurn(){
  if(!S||busy||S.phase!=='move'||!coopOn())return;
  const p=P();addLog(`${p.name} завершает ход.`);p.moves=0;
  S.phase='event';render();nextTurn();
}
async function descCellTrap(p,x){   // наступил на ловушку: срабатывает 1 раз и больше не опасна
  if(x.trap==null)x.trap=rnd(TRAPS.length);
  const ti=x.trap,who=trapWho(ti,p,p.r,p.c);   // t171: и соседей (кроме 4 точечных)
  try{await trapHitAll(who,ti,p);}finally{x.ev=null;x.trap=null;boardDirty=true;boardFull=true;}
}
function descSpot(p){
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const r=p.r+dr,c=p.c+dc;if(!inB(r,c)||!nearP(p,r,c))continue;const x=cell(r,c);
    if(x.ev==='trap'&&!x.visited&&RNG()<DESC_ENV.spot){x.visited=true;if(x.trap==null)x.trap=rnd(TRAPS.length);boardDirty=true;
      addLog(`${p.name} заметил ловушку «${TRAPS[x.trap].n}»${trapDis(x.trap)?' — её можно обезвредить (действие)':' — обезвредить её нельзя, лучше обойти'}.`);}}
}
// действие героя (приходит через act('dact') — в сетевой игре у всех в одном порядке). d — цель, выбранная игроком
async function descAction(k,d={}){
  if(!S||busy||S.phase!=='move'||!coopOn())return;
  const p=P();if(!p.ap||!alive(p)||(k!=='scn'&&k!=='carry'&&p.ap.act<1))return;
  busy=true;let did=false;
  try{
    if(k==='door'&&scoutDoorInfo(p)&&scoutDoorInfo(p).locked){const si=scoutDoorInfo(p),dd=si.dd,gx=cell(p.r,p.c);sfx('lockedDoor');   // t325: особый замок исследования
      const hasS=(S.scn.scoutKeys||0)>0,ord=(p.lockKey||0)+(p.lockpick||0)>0;
      const btns=[];
      if(hasS)btns.push({label:'Открыть ключом исследования 🗝 (100%)',cls:'primary',value:'skey'});
      btns.push({label:'Уйти',value:'cancel'});
      const v=await modal({icon:'🗝',tone:'gold',img:'img/secret_door.jpg',title:'Особая комната — особый замок',sub:`Действие · ${p.name}`,
        text:hasS?`Дверь в особую комнату заперта особым замком исследования.

У отряда есть Ключ исследования 🗝 — он открывает эту дверь со 100% шансом (ключ расходуется).${ord?'\n\nОбычные ключи 🔑 и воровские отмычки 🗝 здесь бессильны.':''}`:`Дверь в особую комнату заперта особым замком исследования.

Нужен Ключ исследования 🗝 — он выпадает за зачистку особой комнаты (перебейте всю её стражу).

Обычные ключи 🔑 и воровские отмычки 🗝 здесь бессильны.`,
        buttons:btns,cpuPick:()=>hasS?'skey':'cancel'});
      if(v==='skey'&&(S.scn.scoutKeys||0)>0){p.ap.act--;S.scn.scoutKeys--;did=true;gx.locked=null;gx.jam=null;
        revealRoomAt(dd.r,dd.c,OPP[dd.d]);boardFull=true;boardDirty=true;
        addLog(`${p.name} открывает особую комнату Ключом исследования (100%)!`);toast('🗝 Особая комната открыта Ключом исследования (100%)!',2600);render();follow();await wait(350);}
      else{busy=false;return;}}
    else if(k==='door'&&lockedAt(p,descDoor(p))){const dd=descDoor(p),gx=cell(p.r,p.c);sfx('lockedDoor');   // t237/t284: запертая дверь
      const hasK=(p.lockKey||0)>0,hasP=(p.lockpick||0)>0,ch=lockpickChance(p);
      const btns=[];
      if(hasK)btns.push({label:`Открыть ключом 🔑 (100%)`,cls:'primary',value:'key'});
      if(hasP)btns.push({label:`Взломать отмычкой 🗝 (${ch}%)`,cls:hasK?'':'primary',value:'pick'});
      btns.push({label:'Уйти',value:'cancel'});
      const v=await modal({icon:'🔒',tone:'gold',img:'img/secret_door.jpg',title:'Запертая дверь',sub:`Действие · ${p.name}`,
        text:hasK||hasP?`Массивная окованная дверь крепко заперта — выбить её силой нельзя.

Можно открыть Ключом от двери (100%, ключ расходуется) или попробовать взломать Воровскими отмычками (${p.cls==='ranger'?'Следопыт — 80%':'шанс '+ch+'%'}).`:`Массивная окованная дверь крепко заперта — выбить её силой нельзя.

Нужен Ключ от двери 🔑 (100%) или Воровские отмычки 🗝 (ищите в шкафах и ящиках).`,
        buttons:btns,cpuPick:()=>hasK?'key':hasP?'pick':'cancel'});
      if(v==='key'&&p.lockKey>0){p.ap.act--;p.lockKey--;did=true;gx.locked=null;   // t311: без скрипа двери при открытии зала
        revealRoomAt(dd.r,dd.c,OPP[dd.d]);boardFull=true;boardDirty=true;
        addLog(`${p.name} открывает запертую дверь ключом (100%)!`);toast('🔑 Запертая дверь открыта ключом!',2400);render();follow();await wait(350);}
      else if(v==='pick'&&p.lockpick>0){p.ap.act--;p.lockpick--;did=true;const ok=RNG()*100<ch;
        if(ok){gx.locked=null;revealRoomAt(dd.r,dd.c,OPP[dd.d]);   // t311: без скрипа двериboardFull=true;boardDirty=true;
          addLog(`${p.name} взламывает запертую дверь отмычкой (шанс ${ch}% — успех)!`);toast(`🗝 Замок взломан (${ch}%)!`,2400);render();follow();await wait(350);}
        else{sfx('lockedDoor');addLog(`${p.name} пытается взломать запертую дверь отмычкой (шанс ${ch}% — неудача, отмычка сломалась).`);toast(`🗝 Отмычка сломалась (шанс был ${ch}%)`,2400);render();}}
      else{busy=false;return;}}
    else if(k==='door'&&jamAt(p,descDoor(p))){const dd=descDoor(p),gx=cell(p.r,p.c);p.ap.act--;did=true;   // t171: заклинившая дверь — только силой
      const rb=roleB(p,'warrior'),b=(p.luck>0?3:0)+curseB(p)+rb;let okd=false;   // t311: без скрипа двери при открытии зала
      if(doorStrong(p)){okd=true;sfx('success');const who=p.cls==='orc'?'Берсерк':'Воин';   // t217: без проверки и без броска
        addLog(`${p.name} (${who}) выбивает заклинившую дверь без проверки: дверь с треском распахнулась!`);
        await modal({icon:'⛓',tone:'good',img:'img/ev-door-jammed.jpg',imgTall:true,title:'Заклинившая дверь',sub:`Действие · ${p.name}`,text:`${who} налегает плечом — и дверь с треском распахивается. Без проверки.`});}
      else
      await modal({icon:'⛓',tone:'fire',img:'img/ev-door-jammed.jpg',imgTall:true,title:'Заклинившая дверь',sub:`Действие · ${p.name}`,
        text:`Дверь перекосило в петлях — открыть её можно только силой. Сила d20 против ${JAM.dc}.\n\nПровал — действие потрачено; попробовать снова можно в следующий ход (или другим героем).`,
        roll:{st:'str',pl:p,dc:JAM.dc,bonus:b,bonusText:[p.luck>0?'амулет':'',curseB(p)?penLabel(p):'',rb?'воин +1':''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
          if(p.luck>0)p.luck--;okd=win;const s2=win?'Дверь с треском распахнулась!':'Дверь не поддалась.';if(win)sfx('success');
          addLog(`${p.name} выбивает заклинившую дверь: ${s2}`);return s2;}}});
      if(okd){gx.jam=null;revealRoomAt(dd.r,dd.c,OPP[dd.d]);boardFull=true;boardDirty=true;render();follow();await wait(350);}}
    else if(k==='door'){const dd=descDoor(p);if(!dd)return;p.ap.act--;did=true;   // t311: без скрипа двери при открытии зала
      revealRoomAt(dd.r,dd.c,OPP[dd.d]);boardFull=true;
      addLog(`${p.name} открывает дверь в соседний зал (действие). Войти можно за обычные шаги.`);render();follow();await wait(350);}
    else if(k==='revive'){const q=S.players[d.q]||descDown(p)[0];
      if(q&&alive(q)&&q.iceFall&&descDown(p).includes(q)){p.ap.act--;did=true;q.iceFall=false;sfx('potion');
        addLog(`${p.name} поднимает ${q.name} со льда (действие).`);boardDirty=true;boardFull=true;render();
        await modal({icon:'❄',tone:'good',title:`Поднят со льда: ${q.name}`,sub:`Действие · ${p.name}`,text:`${p.name} помогает ${q.name} подняться со скользкого льда. Союзника со льда можно поднимать сколько угодно раз без расхода аптечки.`});}
      else if(q&&q.mode==='dead'&&!q.permaDead&&descDown(p).includes(q)){
        if(!((p.medkit||0)>0)){toast('Нужен Набор первой помощи 🩹, чтобы поднять '+q.name+'!',2400);return;}
        p.medkit--;p.ap.act--;did=true;q.mode='out';q.hp=1;q.stun=0;q.bleed=0;q.iceFall=false;newLeg(q);q.trail=[[q.r,q.c]];sfx('potion');   // t247: 1 заряд из 2
        addLog(`${p.name} поднимает ${q.name} Набором первой помощи: 1 ♥ (действие; в наборе ${p.medkit>0?mkLabel(p):'пусто'}).`);toast(`🩹 ${p.name} поднял ${q.name} (1 ♥)`,2400);boardDirty=true;boardFull=true;render();}}
    else if(k==='disarm'){const list=descTraps(p);
      const t=list.find(x=>d.room?x.room:(x.r===d.r&&x.c===d.c))||list[0];
      if(t){p.ap.act--;did=true;
        const x=t.room?null:cell(t.r,t.c);if(x&&x.trap==null)x.trap=rnd(TRAPS.length);
        const ti=t.room?roomAt(p.r,p.c).trap:x.trap,tr=TRAPS[ti],snB=senseB(p),b=(p.luck>0?3:0)+curseB(p)+roleB(p,'scout')+snB,dc=Math.max(5,tr.dc-2);let lost=false;   // t169: разведчик +1; t180: Следопыт рядом +2
        await modal({icon:'⚠',tone:'fire',img:tr.img,title:`Обезвредить: ${tr.n}`,sub:`Действие · ${p.name}`,
          text:`Осторожно разобрать механизм. Обезвредить легче, чем увернуться: сложность ${dc}.\n\nПровал — ловушка срабатывает на тебя${TRAP_ONE.has(ti)?'':' и на соседей рядом'}: ${ti===TRAP_GAS?`−${tr.dmg} ♥ и отравление на ${POISON_T} хода (d4 = 1, ${POISON_B} к проверкам), без проверки`:[tr.dmg?`−${tr.dmg} ♥`:'',tr.steal?`сгорит ${tr.steal*100}% золота`:'',tr.skip?'пропуск хода':''].filter(Boolean).join(', ')}.`,
          roll:{st:'dex',pl:p,dc,bonus:b,bonusText:[p.luck>0?'амулет':'',curseB(p)?penLabel(p):'',roleB(p,'scout')?'разведчик +1':'',snB?`Следопыт рядом +${snB}`:''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
            if(p.luck>0)p.luck--;let s2;
            if(t.room){const rm=roomAt(p.r,p.c);rm.trapDone=true;if(win)rm.disarmed=true;}else{x.ev=null;x.trap=null;}   // так или иначе ловушка больше не опасна
            boardDirty=true;boardFull=true;
            if(win){sfx('success');s2='Готово: ловушка больше не опасна.';}
            else{lost=true;s2=`Механизм щёлкнул раньше времени: ${ti===TRAP_GAS?poisonHarm(p,tr):harm(p,tr)}. Ловушка сработала и больше не опасна.`;if(ti!==TRAP_GAS)trapHold(p,ti);}
            addLog(`${p.name} обезвреживает «${tr.n}»: ${s2}`);return s2;}}});
        if(p.hp<=0&&p.mode!=='dead')await die(p,'','☠','Без сил');
        if(lost&&!TRAP_ONE.has(ti)){const nb=trapNear(t.room?p.r:t.r,t.room?p.c:t.c,p).filter(q=>q!==p);if(nb.length)await trapHitAll(nb,ti,null);}}}   // t171: соседей тоже задевает
    else if(k==='help'){const q=S.players[d.q];const H=heldBy(q);   // t171: помочь соратнику в сети / в песке
      if(q&&H&&descHelp(p).includes(q)){p.ap.act--;did=true;
        const rb=roleB(p,H.role),b=(p.luck>0?3:0)+curseB(p)+rb;
        await modal({icon:H.ic,tone:'gold',iconImg:q.portrait!=null?PORTRAITS[q.portrait]:null,title:`Помочь: ${q.name}`,sub:`Действие · ${p.name}`,
          text:`${q.name} ${q.hold==='net'?'запутался в сети':'увяз в зыбучем песке'} (пропуск: ещё ${q.stun} ${plural(q.stun,'ход','хода','ходов')}). ${p.name} пытается помочь — ${H.stn} d20 против ${H.dc}.\n\nУспех — ${q.name} свободен и ходит в свою очередь. Провал — действие потрачено.`,
          roll:{st:H.st,pl:p,dc:H.dc,bonus:b,bonusText:[p.luck>0?'амулет':'',curseB(p)?penLabel(p):'',rb?(H.role==='warrior'?'воин +1':'разведчик +1'):''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
            if(p.luck>0)p.luck--;let s2;
            if(win){q.stun=0;q.hold=null;sfx('success');s2=`${q.name} свободен!`;}else s2=q.hold==='net'?'Сеть только сильнее затянулась.':'Песок не отпускает.';
            addLog(`${p.name} помогает ${q.name} ${H.q}: ${s2}`);return s2;}}});}}
    else if(k==='wpn'){if(p.sword&&p.silver){p.ap.act--;did=true;p.wpn=wpnOf(p)==='silver'?'sword':'silver';sfx('sword');
      addLog(`${p.name} берёт в руку ${p.wpn==='silver'?'серебряный клинок':'меч'} (действие).`);toast(`${p.name}: в руке ${p.wpn==='silver'?'серебряный клинок':'меч'}`,2000);render();}}
    else if(k==='give'){const q=S.players[d.q],it=d.it,id=d.id;
      if(q&&GIVE_N[it]&&giveTo(p,it,id).includes(q)){p.ap.act--;did=true;
        if(it==='potion'){p.potions--;q.potions=(q.potions||0)+1;}
        else if(it==='medkit'){const n=(p.medkit%MK_CH)||MK_CH;p.medkit-=n;q.medkit=(q.medkit||0)+n;}
        else if(it==='lockKey'){p.lockKey--;q.lockKey=(q.lockKey||0)+1;}
        else if(it==='lockpick'){p.lockpick--;q.lockpick=(q.lockpick||0)+1;}
        else if(it==='haste'){p.hasteP--;q.hasteP=(q.hasteP||0)+1;}
        else if(it==='luck'){q.luck=p.luck;p.luck=0;}
        else if(it==='scroll'){const i=p.scrolls.indexOf(id);p.scrolls.splice(i,1);q.scrolls=q.scrolls||[];q.scrolls.push(id);}
        else{p[it]=false;q[it]=true;if(it==='sword'||it==='silver')p.wpn=null;}
        sfx('coins');const nm=it==='scroll'?`свиток «${SCROLLS[id].n}»`:GIVE_N[it];
        addLog(`${p.name} передаёт ${q.name}: ${nm} (действие).`);toast(`${p.name} → ${q.name}: ${nm}`,2200);render();}}
    else if(k==='carry'){if(whyCarry(p))return;p.hp--;p.carry=1;did=true;const so=prisLive();if(so){so.car=1;faceHero(p,S.scn.at[0],S.scn.at[1]);}sfx('step');try{buzz(40);}catch(e){}
      addLog(`${p.name} взваливает пленника на плечи (−1 ♥): до конца хода он идёт вместе с Берсерком.`);toast(`${p.name} несёт пленника (−1 ♥)`,2200);boardDirty=true;boardFull=true;render();}   // t203
    else if(k==='scn'){const a=scnActs(p).find(x=>x.a===d.a&&x.r===d.r&&x.c===d.c);if(!a)return;   // t169
      if(a.cost==='atk')p.ap.atk--;else p.ap.act--;did=true;await scnDo(p,a);}
    else if(k==='shop'){const m=descMerch(p);if(!m)return;const g0=p.gold;
      await merchant(p,m.kind);
      if(p.gold<g0){p.ap.act--;did=true;addLog(`${p.name}: покупка у грибов — действие потрачено.`);}}
  }finally{busy=false;}
  if(p.cpu&&!did)(p.cpuNo=p.cpuNo||{})[S.turnNo+':'+k]=1;
  descAfter(p);
}
// ИИ (и герой, за которого доигрывает таймер): решает сам, по правилам без случайности — одинаково на всех телефонах
function cpuDescPick(p){
  const no=k=>p.cpuNo&&p.cpuNo[S.turnNo+':'+k];
  const a=Object.fromEntries(descActs(p).map(x=>[x.k,x.ok]));
  if(a.revive&&!no('revive'))return {k:'revive',q:S.players.indexOf(descDown(p).find(q=>reviveOk(p,q)))};
  if(a.help&&!no('help'))return {k:'help',q:S.players.indexOf(descHelp(p)[0])};   // t171
  if(!no('carry')&&prisCarryGood(p))return {k:'carry'};   // t203
  if(a.scn&&!no('scn')&&scnActs(p).some(x=>x.a!=='uncurse'||!ritualDanger(p))){const L=scnActs(p).filter(x=>x.a!=='uncurse'||!ritualDanger(p)),o=['ritual','lever','free','cache','take','uncurse','strike'];L.sort((x,y)=>o.indexOf(x.a)-o.indexOf(y.a));return L[0].d;}   // t169
  if(a.disarm&&!no('disarm')){const t=descTraps(p)[0];return t.room?{k:'disarm',room:1}:{k:'disarm',r:t.r,c:t.c};}
  if(a.door&&!no('door')&&!options(p).some(o=>isFoe(cell(o.r,o.c)))){const si=typeof scoutDoorInfo==='function'?scoutDoorInfo(p):null;   // t325: особую дверь без Ключа исследования ИИ не дёргает
    if(!(si&&si.locked&&!(si.keys>0)))return {k:'door'};}
  if(a.shop&&!no('shop')&&p.gold>=60)return {k:'shop'};
  return null;
}
// t203: ритуал снятия проклятия — только Чародейка и Ведунья; героиня пропускает RITUAL_T хода (обычный «пропуск хода»), потом проклятие спадает.
// ПРЕДЛОЖЕНИЕ: ранили (меньше сердец, чем при начале/последней проверке) — ритуал прерван, оставшиеся пропуски снимаются; начать можно заново. Двигаться во время ритуала героиня не может (пропуск хода).
const RITUAL_T=2,RITUAL_CLS=['mage','seer'];
function ritualCheck(p){const R=p.ritual;if(!R)return;if(!alive(p)||!S.scn||S.scn.uncursed){p.ritual=null;return;}
  if(p.hp<R.hp){p.ritual=null;p.stun=0;addLog(`${p.name} ранена — ритуал снятия проклятия прерван.`);toast(`${p.name}: ритуал прерван (ранена)`,2400);boardDirty=true;return;}R.hp=p.hp;}
function ritualDone(p){const sc=S.scn;p.ritual=null;if(!sc||sc.uncursed||!alive(p))return;sc.uncursed=1;sfx('success');boardDirty=true;boardFull=true;
  addLog(`${p.name} завершает ритуал — проклятие снято с зала!`);toast('☍ Проклятие снято!',2600);}
// ИИ начинает ритуал, только если рядом (4 клетки) нет бодрствующих монстров
function ritualDanger(p){for(let r=p.r-4;r<=p.r+4;r++)for(let c=p.c-4;c<=p.c+4;c++){if(!inB(r,c))continue;const x=cell(r,c);if(x.rev&&isFoe(x)&&(x.awake||x.ev==='boss'))return true;}return false;}
// t203 (ПРЕДЛОЖЕНИЕ): ИИ-Берсерк берёт пленника, если у него ≥3 ♥, осталось ≥2 шагов и до выхода ещё ≥3 клеток
function prisCarryGood(p){if(whyCarry(p)||p.hp<3||(p.moves||0)<2)return false;const [hr,hc]=prisHome(),pth=scnBfs(S.scn.at[0],S.scn.at[1],(a,b)=>a===hr&&b===hc,(a,b)=>{const t=cell(a,b);return t.rev&&!t.block;});return !!pth&&pth.dist>=3;}
// ---------- вопросы «Да / Нет» ходящему игроку (только на его телефоне) ----------
const DASK={key:'',turn:-1,no:new Set()};
function daskCand(p){
  const out=[];
  scnActs(p).forEach(a=>{if(a.a==='lever'||a.a==='cache'||a.a==='take'||a.a==='free'||a.a==='ritual'||a.a==='uncurse'||a.a==='riftInt')return;   // t219/t280: рычаг, тайник, узник и ритуал — кнопкой над объектом
    out.push({key:'scn'+a.a+a.r+','+a.c,q:a.q,sub:a.sub,d:a.d});});   // t169: действия сценария
  // t247: вопрос «Взять пленника?» убран — достаточно кнопки с цепями над узником
  // t137: вопрос «Помочь соратнику?» убран — поднимает значок двух фигурок над павшим (paintActIcons)
  descHelp(p).forEach(q=>{const H=heldBy(q),i=S.players.indexOf(q);out.push({key:'help'+i,q:`Помочь ${q.name} ${H.q}?`,sub:`${H.stn} d20, сложность ${H.dc} — действие`,d:{k:'help',q:i}});});   // t171
  descTraps(p).forEach(t=>{const tr=TRAPS[t.room?roomAt(p.r,p.c).trap:cell(t.r,t.c).trap??0];
    out.push({key:t.room?'trapR':'trap'+t.r+','+t.c,q:'Обезвредить ловушку?',sub:`«${tr?tr.n:'ловушка'}» — d20, действие`,d:t.room?{k:'disarm',room:1}:{k:'disarm',r:t.r,c:t.c}});});
  // t136: вопрос «Исследовать дальше?» убран — дверь открывает значок на арке прохода (paintActIcons), то же действие
  const m=null;if(m)out.push({key:'shop'+m.r+','+m.c,q:m.kind==='P'?'Заглянуть к Мухомору-зельевару?':'Поторговать с Боровиком-старьёвщиком?',sub:'Покупка — действие (если ничего не купишь, оно не тратится)',d:{k:'shop'}});
  return out;
}
// t136: значки действий прямо на поле. Дверь — на арке прохода, когда герой стоит у неизведанного зала; «поднять» — над павшим соратником рядом.
// Нажатие делает то же, что «Да» в вопросе: act('dact'). DOM пересобирается только когда набор значков меняется; кадровый цикл идёт, пока значки есть.
const ACTI={key:'',list:[],raf:0};
function paintActIcons(p,ok){
  const L=$('actLayer');if(!L)return;
  const list=[];
  if(ok&&p){const dd=descDoor(p);
    if(dd){const si=scoutDoorInfo(p),lk=!si&&typeof lockedAt==='function'&&lockedAt(p,dd),jm=!si&&!lk&&jamAt(p,dd),dk=si?(si.locked?'scoutlock':'scoutdoor'):lk?'lock':jm?'jam':'door';list.push({k:dk,key:dk+dd.r+','+dd.c,a:[p.r,p.c],b:[dd.r,dd.c],h:.95,d:{k:'door'},t:si?(si.locked?(si.keys>0?'Особая комната: открыть Ключом исследования (100%, действие)':'Особая комната заперта — нужен Ключ исследования (обычные ключи и отмычки не подходят)'):'Особая комната — вход открыт (действие)'):lk?'Открыть запертую дверь (ключ или отмычка, действие)':jm?(doorStrong(p)?'Выбить заклинившую дверь (без проверки, действие)':`Выбить заклинившую дверь (Сила ${JAM.dc}, действие)`):'Открыть дверь (действие)'});}
    descDown(p).forEach(q=>{const i=S.players.indexOf(q),no=reviveOk(p,q)?'':'нужен Набор первой помощи';list.push({k:'revive',key:'revive'+i+(no?'x':''),a:[q.r,q.c],h:1.55,d:{k:'revive',q:i},dis:no,t:no?`Нельзя поднять ${q.name}: ${no}`:q.mode==='dead'?`Поднять: ${q.name} (действие, набор ${mkLabel(p)})`:`Поднять: ${q.name} (действие)`});});
    if(p.cls==='orc'&&!p.carry&&prisNear(p)){const w=whyCarry(p),at=S.scn.at;list.push({k:'carry',key:'carry'+(w?'x':''),a:at,h:1.45,d:{k:'carry'},dis:w,t:w?`Нельзя: ${w}`:'Взять пленника на плечи (−1 ♥)'});}   // t203
    descHelp(p).forEach(q=>{const i=S.players.indexOf(q),H=heldBy(q);list.push({k:'help',key:'help'+i,a:[q.r,q.c],h:1.55,d:{k:'help',q:i},t:`Помочь: ${q.name} — ${H.q} (${H.stn} ${H.dc}, действие)`});});}
  // t219/t220: вместо вопросов «Да/Нет» — кнопки над объектом: весы над торговцем, шестерёнка над рычагом/механизмом, оковы над узником
  if(ok&&p){const m=p.ap&&p.ap.act>0?descMerch(p):null;
    if(m)list.push({k:'shop',key:'shop'+m.r+','+m.c,a:[m.r,m.c],h:1.75,d:{k:'shop'},t:m.kind==='P'?'Поторговать с Мухомором-зельеваром (покупка — действие)':'Поторговать с Боровиком-старьёвщиком (покупка — действие)'});
    scnActs(p).forEach(a=>{const key='scn'+a.a+a.r+','+a.c;if(DASK.no.has(key))return;
      if(a.a==='cache')list.push({k:'chest',key,a:[a.r,a.c],h:1.35,d:a.d,t:`${a.q.replace(/\?$/,'')} (${a.sub})`});
      else if(a.a==='lever'||a.a==='take')list.push({k:'mech',key,a:[a.r,a.c],h:a.a==='lever'?1.5:1.35,d:a.d,t:`${a.q.replace(/\?$/,'')} (${a.sub})`});
      else if(a.a==='free')list.push({k:'free',key,a:[a.r,a.c],h:1.6,d:a.d,t:`${a.q.replace(/\?$/,'')} (${a.sub})`});
      else if(a.a==='ritual'||a.a==='uncurse'||a.a==='riftInt')list.push({k:'ritual',key,a:[a.r,a.c],h:1.55,d:a.d,t:`${a.q.replace(/\?$/,'')} (${a.sub})`});});}
  // t280 → t319: значок сундука над обычными сундуками и мимиками убран (3D-модель сундука и открытие не меняются)
  const key=list.map(x=>x.key).join('|');
  if(key===ACTI.key)return;
  ACTI.key=key;ACTI.list=list;L.textContent='';
  list.forEach(x=>{const b=document.createElement('button');b.type='button';b.className='acti';b.dataset.k=x.k;b.title=x.t;b.setAttribute('aria-label',x.t);b.style.display='none';if(x.dis){b.classList.add('dis');b.setAttribute('aria-disabled','true');}
    if(x.pin){b.tabIndex=-1;}else{b.onclick=e=>{e.stopPropagation();if(x.dis){toast(x.t,2400);return;}ACTI.key='';ACTI.list=[];L.textContent='';L.hidden=true;act('dact',x.d);};}L.appendChild(b);});
  L.hidden=!list.length;
  if(list.length&&!ACTI.raf)ACTI.raf=requestAnimationFrame(actPlace);
}
function actPlace(){ACTI.raf=0;if(!ACTI.list.length)return;
  const L=$('actLayer'),bx=$('box').getBoundingClientRect();
  ACTI.list.forEach((x,i)=>{const el=L.children[i];if(!el)return;
    let q=cellScreenPos(x.a[0],x.a[1],x.h);
    if(q&&x.b){const q2=cellScreenPos(x.b[0],x.b[1],x.h);q=q2?{x:(q.x+q2.x)/2,y:(q.y+q2.y)/2}:null;}
    const ok=!!q&&q.x>=bx.left-4&&q.x<=bx.right+4&&q.y>=bx.top-4&&q.y<=bx.bottom+4;
    const d=ok?'':'none';if(el.style.display!==d)el.style.display=d;
    if(ok){const lx=Math.round(q.x)+'px',ly=Math.round(q.y)+'px';if(el.style.left!==lx)el.style.left=lx;if(el.style.top!==ly)el.style.top=ly;}});
  ACTI.raf=requestAnimationFrame(actPlace);}
function paintAsk(p){
  const el=$('dask');if(!el)return;
  if(DASK.turn!==S.turnNo){DASK.turn=S.turnNo;DASK.no.clear();}
  const ok=coopOn()&&!S.over&&S.phase==='move'&&(S.dph||'hero')==='hero'&&p&&p.ap&&(p.ap.act>0||scnActs(p).length>0||(p.cls==='orc'&&!!prisNear(p)))&&alive(p)&&isLocal(p)&&!p.cpu&&!lockedTurn()&&
    !busy&&!rolling&&$('modal').hidden&&$('mainmenu').hidden&&!(S.online&&(NET.sent||NET.queue.length));
  try{paintActIcons(p,ok&&!AIM);}catch(e){}   // t136: значки на поле (дверь, «поднять»)
  const c=ok?daskCand(p).find(x=>!DASK.no.has(x.key)):null;
  if(!c){if(!el.hidden){el.hidden=true;DASK.key='';}return;}
  if(DASK.key!==c.key||el.hidden){DASK.key=c.key;DASK.cur=c;$('daskQ').innerHTML=`${esc(c.q)}<small>${esc(c.sub)}</small>`;el.hidden=false;}
}
$('daskYes').onclick=()=>{const c=DASK.cur;$('dask').hidden=true;DASK.key='';if(!c)return;DASK.no.add(c.key);act('dact',c.d);};
$('daskNo').onclick=()=>{const c=DASK.cur;$('dask').hidden=true;DASK.key='';if(c)DASK.no.add(c.key);if(S)render();};
// инвентарь: «Передать» соратнику рядом и «Взять в руку»
function whyDesc(p){
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(S.phase!=='move'||!p.ap)return 'после броска d4';
  if(p.ap.act<1)return 'действие уже потрачено';
  return '';
}
function invGive(p,k,id){
  const al=descAllies(p);if(!al.length)return null;   // кнопка — только когда соратник стоит рядом
  const can=al.filter(q=>canTake(q,k));
  return {kind:'give',id:k+(id?':'+id:''),label:'Передать',why:whyDesc(p)||(can.length?'':'у соратника уже есть')};
}
async function invGiveDo(p,kid){
  const [k,id]=kid.split(':'),list=giveTo(p,k,id);if(!list.length)return;
  let q=list[0];
  if(list.length>1){const v=await modal({local:true,icon:'🎒',tone:'gold',title:'Кому передать?',sub:GIVE_N[k],text:'Передача — 1 действие.',
    buttons:[...list.map(x=>({label:x.name,cls:'primary',value:S.players.indexOf(x)})),{label:'Отмена',value:-1}]});
    q=S.players[v];if(!q)return;}
  act('dact',{k:'give',q:S.players.indexOf(q),it:k,id:id||null});
}
// фазы 2 и 3 — после того как сходили все искатели
async function descPhases(){
  const was=busy;busy=true;
  try{
    S.dph='mon';render();await wait(700);
    await monstersAct();
    if(S.over||!S.players.some(alive)||S.scnFail)return;
    follow();
    S.dph='env';render();await wait(800);
    await envPhase();
    if(!S.over&&S.players.some(alive))bleedTick();   // t237: таймер гибели 4 хода для упавших при 0 ♥
    if(!S.over&&S.players.some(alive))await pudTick();   // t203: лужи — огонь, высыхание
    if(!S.over&&S.players.some(alive))await scnTick();   // t169: цель уровня — конец раунда
  }finally{S.dph='hero';busy=was;if(!S.over){follow();render();}}
}
async function envPhase(){
  const deep=Math.min(4,S.depth-1);let news=0;
  // замеченные и не обезвреженные ловушки залов срабатывают 1 раз (повторных срабатываний больше нет)
  for(const k of Object.keys(S.rooms)){const rm=S.rooms[k];if(S.over||!S.players.some(alive))break;
    if(rm.trap==null||!rm.trapSeen||rm.trapDone)continue;news++;
    const [R,Cc]=k.split(',').map(Number);lookCell(R*RS+1,Cc*RS+1,2200);
    const who=roomTrapWho(rm);
    addLog(`Фаза злодеяния: ловушку «${TRAPS[rm.trap].n}» не обезвредили — она срабатывает! ${who.length?`Задевает: ${who.map(q=>q.name).join(', ')}.`:'В зале никого — сработала впустую.'}`);
    await roomTrapFire(rm,who,null);}
  if(S.over||!S.players.some(alive))return;
  let n=0;for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.rev&&(x.ev==='monster'||x.ev==='boss'))n++;}
  const ADJ=scnSpawnAdj();   // t169: гнёзда, артефакт у отряда, паломник
  if(n<3+S.depth+ADJ.cap&&RNG()<(DESC_ENV.spawn+deep*DESC_ENV.spawnDeep+ADJ.add)*ADJ.mul){
    let spots=[];const rms=[];
    // только в открытых залах, где сейчас нет ни одного героя (и павшего тоже); подходящих залов нет — никто не появляется
    for(const k of Object.keys(S.rooms)){const [R,Cc]=k.split(',').map(Number);
      if(S.players.some(q=>q.r!=null&&(alive(q)||q.mode==='dead')&&Math.floor(q.r/RS)===R&&Math.floor(q.c/RS)===Cc))continue;
      const cs=[];
      for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=R*RS+i,c=Cc*RS+j,x=cell(r,c);
        if(!x.rev||x.block||x.swall||x.ev||x.stairs||x.stairsHid||x.stash||x.so||isGate(r,c))continue;
        cs.push([r,c]);}
      if(!cs.length)continue;
      // t241: дистанция зала до отряда — по открытым проходам (heroPath), иначе по координатам залов
      let pd=Infinity;for(const [r,c] of cs){const h=heroPath(r,c,40);if(h&&h.dist<pd)pd=h.dist;}
      let md=Infinity;for(const q of S.players)if(alive(q)&&q.r!=null)md=Math.min(md,Math.abs(R-Math.floor(q.r/RS))+Math.abs(Cc-Math.floor(q.c/RS)));
      rms.push({cs,pd,md});}
    if(rms.length){   // t241: монстры появляются в ближайших к героям пустых залах
      const key=rms.some(m=>m.pd<Infinity)?'pd':'md',best=Math.min(...rms.map(m=>m[key]));
      for(const m of rms)if(m[key]===best)spots=spots.concat(m.cs);}
    if(spots.length){const [r,c]=spots[Math.floor(RNG()*spots.length)],x=cell(r,c),mi=pickMon(null);
      Object.assign(x,{ev:'monster',mon:mi,visited:false,awake:true,from:null});x.hpMax=monHp(mi);x.hp=x.hpMax;news++;sfx('monsterSpawn');
      lookCell(r,c,2200);
      addLog(`Фаза злодеяния: из темноты выползает ${MONSTERS[mi].n}.`);toast(`Из темноты выползает ${MONSTERS[mi].n}!`,2200);boardDirty=true;boardFull=true;render();await wait(900);}
  }
  if(!news)addLog('Фаза злодеяния: в подземелье тихо.');
  render();
}
/* ---------- t169: сценарии этажей «Спуска» ----------
   На каждом этаже сначала выполняется сценарий: пока он не выполнен, лестница вниз запечатана (босса у неё ещё нет).
   Выполнили — у лестницы, как и раньше, ждёт босс. Провал сценария заканчивает спуск так же, как гибель отряда.
   Этажи 1–10 — 10 сценариев по глубине (диапазоны 1–2 и 9–10 решает общий seed), дальше — по кругу с усилением.
   Вся случайность — общий RNG(): в сетевой игре у всех одинаково; действия идут через act('dact'). */
const SCN={
  clear:{n:'Зачистка',ic:'⚔',goal:'Победить 4 монстров на этаже',lose:'отряд пал',
    feat:'Найдите и победите 4 монстров на этаже — лёгкий заказ Таверны.'},
  scout:{n:'Разведка',ic:'🧭',goal:'Исследовать особые комнаты этажа',lose:'отряд пал',
    feat:'Найдите особые комнаты и перебейте всю стражу, что была в них при открытии. За зачистку выпадает Ключ исследования — только им (100%) открывается следующая особая комната; обычные ключи и отмычки там бессильны.'},
  caches:{n:'Сбор тайников',ic:'💎',goal:'Найти и вскрыть 3 особых тайника',lose:'отряд пал',
    feat:'Отыщите 3 особых тайника в разных залах этажа и вскройте их.'},
  boss:{n:'Заказ на главаря',ic:'👑',goal:'Найти и победить главаря этажа',lose:'отряд пал',
    feat:'В дальнем зале ждёт именной главарь со свитой. Победите его, чтобы закрыть контракт.'},
  raid:{n:'Рейд с возвратом',ic:'⚑',goal:'Забрать реликвию и вернуться ко входу',lose:'отряд пал',
    feat:'Дойдите до дальнего зала, заберите реликвию и вернитесь живым к выходу в стартовом зале. После взятия пойдут подкрепления!'},
  rifts:{n:'Закрытие разломов',ic:'🌀',goal:'Закрыть 3 проклятых разлома',lose:'отряд пал',
    feat:'Найдите 3 разлома и закройте их проверками Разума или Ловкости. Пока открыты, они мешают отряду.'},
  levers:{n:'Рычаги',ic:'⚙',goal:'Опустить оба рычага одновременно',lose:'герой пал, а лечения у отряда нет',
    feat:'Опустите 2 рычага (Сила 9) одновременно — без героя рычаг встаёт через 2 раунда.'},
  prisoner:{n:'Пленник',ic:'⛓',goal:'Освободить пленника и довести до входа',lose:'пленник погиб',
    feat:'Снимите кандалы (Ловкость 11) и ведите пленника (2 ♥) ко входу; бывает переодетым монстром.'},
  defend:{n:'Защита алтаря',ic:'✠',goal:'Продержаться 10 раундов, сохранив алтарь',lose:'алтарь разрушен',
    feat:'Защищайте алтарь у входа 10 раундов; он лечит героев рядом +1 ♥.'},
  destroy:{n:'Уничтожение алтаря',ic:'⛧',lim:8,goal:'Разрушить тёмный алтарь (удар или ритуал)',lose:'не успели за отведённые раунды',
    feat:'Любой удачный бросок по алтарю (удар Силой 10 или ритуал Разума 12) — −1 ♥. Шаманы и ведьмы лечат алтарь +1 ♥ за раунд — уберите их.'},
  hold:{n:'Удержание зала',ic:'◎',goal:'Простоять на круге ритуала 5 раундов',lose:'ритуал прерван 3 раза',
    feat:'Держите круг 5 раундов; пустой круг — ритуал заново.'},
  artifact:{n:'Артефакт',ic:'✦',lim:10,goal:'Найти артефакт в одном из 4 тайников и вынести ко входу',lose:'время вышло',
    feat:'Откройте тайники, найдите артефакт и вынесите ко входу.'},
  escort:{n:'Сопровождение',ic:'☥',goal:'Довести паломника до зала с лестницей',lose:'паломник погиб',
    feat:'Паломник (3 ♥) идёт за героем и манит монстров — доведите до лестницы.'},
  nests:{n:'Гнёзда',ic:'❂',goal:'Разорить 3 гнезда',lose:'отряд потерял больше половины здоровья',
    feat:'Разбейте 3 гнезда (Сила 10, −2 ♥).'},
  hunt:{n:'Охота на элиту',ic:'♞',goal:'Убить элитного монстра, пока он не ушёл',lose:'элита добралась до выхода',
    feat:'Перехватите элиту, пока она не дошла до выхода.'},
  escape:{n:'Побег с артефактом',ic:'⚑',lim:12,goal:'Открыть хранилище рычагом, взять артефакт и вынести ко входу',lose:'артефакт потерян или время вышло',
    feat:'Рычаг → хранилище → артефакт ко входу; за ним идёт страж.'},
  cursedHalls:{n:'Залы проклятых',ic:'🩸',goal:'Очистить проклятые залы обрядом (3 хода каждый)',lose:'отряд погиб',
    feat:'Ведунья/Чародейка проводит обряд 3 хода в каждом зале; удар по ней сбрасывает обряд.'}};
// t237: счётчик гибели упавших при 0 ♥ героев (4 хода до окончательной гибели)
function bleedTick(){if(!COOP()||!S||S.over)return;
  for(const q of S.players){
    if(q.mode==='dead'&&!q.permaDead){
      if(q.bleed==null)q.bleed=4;
      q.bleed--;
      if(q.bleed<=0){q.permaDead=true;q.bleed=0;addLog(`💀 ${q.name} погиб окончательно — помощь не успела за 4 хода!`);toast(`💀 ${q.name} погиб окончательно!`,3000);}
      else{addLog(`☠ ${q.name} истекает кровью: осталось ${q.bleed} ${plural(q.bleed,'ход','хода','ходов')} до гибели!`);}
    }
  }
  boardDirty=true;render();
}
// t237: «Залы проклятых» — только если в отряде есть Ведунья и/или Чародейка
const CURSED_UNDEAD=[3,6,11];   // Скелет-страж, Призрак, Зомби-латник
function hasCursedCasters(){return !!(S&&S.players&&S.players.some(q=>q.cls==='seer'||q.cls==='mage'));}
function isCursedRoom(r,c){const rm=typeof roomAt==='function'?roomAt(r,c):null;return !!(rm&&rm.cursed);}
function cursedCorners(R,Cc){const b0=R*RS,c0=Cc*RS;return [[b0,c0],[b0,c0+RS-1],[b0+RS-1,c0],[b0+RS-1,c0+RS-1]];}
function makeCursedRoom(R,Cc,rm){
  const b0=R*RS,c0=Cc*RS;
  // чистый зал 4×4 без внутренних глыб
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(b0+i,c0+j);if(x.block){x.block=false;x.cage=0;}}
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(b0+i,c0+j);const arr=x.arrows.filter(d=>{const r2=b0+i+D[d][0],c2=c0+j+D[d][1];return r2<b0||c2<c0||r2>=b0+RS||c2>=c0+RS;});
    if(i>0)arr.push('U');if(j<RS-1)arr.push('R');if(i<RS-1)arr.push('D');if(j>0)arr.push('L');x.arrows=[...new Set(arr)];}
  rm.cursed=true;rm.cursedProg=0;rm.ritualActive=false;rm.ritualBy=null;
  addLog('Отряд открыл Проклятый зал 4×4! Тёмно-красная мгла сгущается в углах — нужен обряд Ведуньи или Чародейки (3 хода).');
  toast('🩸 Найден Проклятый зал 4×4!',2800);
  boardDirty=true;boardFull=true;
}
function interruptCursedRitual(p){if(!COOP()||!S||!p)return false;
  const pi=S.players.indexOf(p);let hit=false;
  for(const k of Object.keys(S.rooms||{})){const rm=S.rooms[k];
    if(rm&&rm.cursed&&rm.ritualActive&&rm.ritualBy===pi){
      rm.ritualActive=false;rm.cursedProg=0;rm.ritualBy=null;p.cursedRitual=null;hit=true;
      addLog(`🩸 Обряд очищения прерван атакой по ${p.name}! Прогресс сброшен до 0 — нужно начинать заново.`);
      toast('🩸 Обряд прерван атакой! Сброс до 0.',3000);
      boardDirty=true;boardFull=true;}}
  return hit;
}
function spawnCursedUndead(R,Cc){
  const corners=cursedCorners(R,Cc).filter(([r,c])=>scnFreeCell(r,c));
  if(!corners.length)return 0;
  // перемешать углы
  for(let i=corners.length-1;i>0;i--){const j=Math.floor(RNG()*(i+1));[corners[i],corners[j]]=[corners[j],corners[i]];}
  const cnt=Math.min(corners.length,1+(RNG()<.45?1:0));let spawned=0;
  for(let i=0;i<cnt;i++){const [r,c]=corners[i],x=cell(r,c),mi=CURSED_UNDEAD[Math.floor(RNG()*CURSED_UNDEAD.length)];
    Object.assign(x,{ev:'monster',mon:mi,visited:false,awake:true,from:null,hp:monHp(mi),hpMax:monHp(mi)});
    addLog(`🩸 Из угла проклятого зала появляется ${MONSTERS[mi].n}!`);spawned++;}
  if(spawned){boardDirty=true;boardFull=true;}
  return spawned;
}

const SCN_MOD=[
  {id:'dark',n:'Тьма',ic:'☾',d:'видимость и выстрелы — 2 клетки'},
  {id:'curse',n:'Проклятая комната',ic:'☍',d:'в одном зале −1 к атаке; снимают Чародейка/Ведунья'},
  {id:'traps',n:'Подвижные ловушки',ic:'⚠',d:'скрытые ловушки переползают по залам'},
  {id:'hole',n:'Вторая лестница вниз',ic:'⇣',d:'лаз вниз без босса (после цели уровня), но каждый герой теряет 1 ♥'},
  {id:'merch',n:'Торговец',ic:'⚖',d:'во входном зале ждёт грибной торговец'},
  {id:'none',n:'Без модификатора',ic:'·',d:'обычный этаж'}];
const ROLE={warrior:['guard','warrior','orc'],scout:['ranger','archer'],mage:['mage','seer','alch'],priest:['alch']};
const ROLE_N={warrior:'воин',scout:'разведчик',mage:'маг',priest:'жрец'};
const roleB=(p,r)=>p&&ROLE[r].includes(p.cls)?1:0;
const scnK=()=>S&&S.depth>10?Math.floor((S.depth-9)/2):0;   // усиление после 10-го этажа — ступень каждые 2 этажа
const scnOpen=()=>!COOP()||!S.scn||S.scn.done;
const scnT=()=>S&&S.scn?SCN[S.scn.id]:null;
const scnMod=()=>S&&S.scn?SCN_MOD.find(m=>m.id===S.scn.mod):null;
const scnDark=()=>!!(COOP()&&S.scn&&S.scn.mod==='dark');
const startRoomI=()=>Math.floor(RNn()/2);
const inStart=(r,c)=>{const m=startRoomI();return Math.floor(r/RS)===m&&Math.floor(c/RS)===m;};
const scnSolid=x=>!!(x&&x.so&&x.so.k!=='exit');
const scnMovesTraps=()=>!!(S.scn&&(S.scn.mod==='traps'||S.depth>=5));
function scnPlan(){
  const f1=RNG()<.5?'levers':'prisoner',f2=f1==='prisoner'?'defend':(RNG()<.5?'prisoner':'defend');
  const miss=['levers','prisoner','defend'].find(x=>x!==f1&&x!==f2),esc9=RNG()<.5;
  const plan=[f1,f2,'destroy','hold','artifact','escort','nests','hunt',esc9?'escape':miss,esc9?miss:'escape'];
  if(hasCursedCasters()){const idx=2+Math.floor(RNG()*6);plan[idx]='cursedHalls';}
  return plan;}
function scnName(so){return {lever:'рычаг',prisoner:'пленник',altar:so&&so.good?'алтарь':'тёмный алтарь',circle:'круг ритуала',cache:'тайник',npc:'паломник',nest:'гнездо',pedestal:'хранилище',artifact:'артефакт',hole:'лаз вниз',exit:'выход'}[so&&so.k]||'цель';}
function scnCells(k){const out=[];for(const key of Object.keys(S.rooms||{})){const [R,Cc]=key.split(',').map(Number);
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=R*RS+i,c=Cc*RS+j,x=cell(r,c);if(k==='elite'||k==='fake'?x.tag===k&&x.ev==='monster':x.so&&x.so.k===k)out.push([r,c]);}}
  return out;}
// начало этажа (после coopStart): выбрать сценарий и модификатор d6, разложить то, что лежит во входном зале
function scnStart(){
  const d=S.depth,cyc=Math.floor((d-1)/10);
  S.scnPlan=S.scnPlan||{};if(!S.scnPlan[cyc])S.scnPlan[cyc]=scnPlan();
  let id=(S.tavern&&S.tavern.scnId&&SCN[S.tavern.scnId])?S.tavern.scnId:(S.forcedScn&&SCN[S.forcedScn]?S.forcedScn:S.scnPlan[cyc][(d-1)%10]);if(S.forcedScn)S.forcedScn=null;if(id==='cursedHalls'&&!hasCursedCasters())id='levers';const T=SCN[id],k=scnK(),bonus=!!S.scnBonus;S.scnBonus=0;S.scnFail=null;
  const mod=SCN_MOD[rnd(6)].id;
  const sc=S.scn={id,t:0,done:false,lim:T.lim?Math.max(Math.ceil(T.lim/2),T.lim-k)+(bonus?2:0):null,mod,clean:true,bonus,
    put:[],got:0,need:0,fails:0,prog:0,hp:{},ann:false,cn:0};
  S.players.forEach(q=>{q.art=0;});
  const m=startRoomI(),b0=m*RS,c0=m*RS,corner=[[b0,c0],[b0,c0+3],[b0+3,c0+3],[b0+3,c0]];
  const free=()=>{const i=corner.findIndex(([r,c])=>!cell(r,c).so&&!cell(r,c).ev&&!cell(r,c).block&&!S.players.some(q=>q.r===r&&q.c===c));return i<0?null:corner.splice(i,1)[0];};   // t247: не в стене кольца зала 6×6
  if(id==='clear'){sc.need=(S.tavern&&S.tavern.clearNeed)||4;sc.k0=S.kills||0;}
  else if(id==='scout'){sc.need=(S.tavern&&S.tavern.scoutNeed)||(S.depth<=2?5:6);scoutPlanMake();}   // t325: план особых комнат
  else if(id==='caches'){sc.need=3;sc.got=0;sc.put=[2,3,4].map(n=>({k:'cache',n,lootOnly:1}));}
  else if(id==='boss'){sc.bossIdx=(S.tavern&&S.tavern.bossIdx!=null)?S.tavern.bossIdx:(S.depth<=2?rnd(2):S.depth<=5?2+rnd(2):4+rnd(3));sc.bossPlaced=0;sc.put=[{k:'tvBoss',n:3,far:1}];}
  else if(id==='raid'){sc.put=[{k:'pedestal',n:4,far:1,raid:1}];}
  else if(id==='rifts'){sc.need=3;sc.got=0;sc.put=[2,3,4].map(n=>({k:'circle',n,rift:1}));}
  else if(id==='levers'){sc.need=2;sc.put=[{k:'lever',n:3},{k:'lever',n:4,far:1}];levColumn(m);}
  else if(id==='prisoner')sc.put=[{k:'prisoner',n:3,hp:2,fake:RNG()<1/6}];
  else if(id==='defend'){hallPlan(id);hallForm();sc.need=DEF_ROUNDS;sc.wacc=0;const h=S.hall;   // t191: большой зал вокруг стартового, алтарь 2×2 в центре; угол стартового зала у центра — под алтарь
    const j=corner.findIndex(([r,c])=>r>=h.main[0]&&r<=h.main[0]+1&&c>=h.main[1]&&c<=h.main[1]+1);if(j>=0)corner.splice(j,1);}
  else if(id==='destroy'){sc.put=[{k:'altar',n:2,hp:6+k}];sc.need=1;const h=hallPlan(id),rmS=S.rooms[rkey(m,m)];   // t191: зал рядом со стартовым, выход к нему из стартового зала — обязательно
    if(!rmS.exits.has(h.dir)){rmS.exits.add(h.dir);const [gr,gc]=roomGate(m,m,h.dir);cell(gr,gc).arrows.push(h.dir);}}
  else if(id==='hold'){sc.put=[{k:'circle',n:3}];sc.need=5;}
  else if(id==='artifact'){sc.put=[0,1,2,3].map(i=>({k:'cache',n:2+i}));sc.art=rnd(4);}
  else if(id==='escort'){const [r,c]=free();cell(r,c).so={k:'npc',hp:3+k,hpMax:3+k};sc.at=[r,c];}
  else if(id==='nests'){sc.need=3;sc.put=[2,4,6].map(n=>({k:'nest',n,hp:3+k}));}
  else if(id==='hunt')sc.put=[{k:'elite',n:4}];
  else if(id==='escape')sc.put=[{k:'lever',n:3,esc:1},{k:'pedestal',n:5}];
  else if(id==='cursedHalls'){sc.need=2;sc.cleansed=0;sc.put=[{k:'cursedRoom',n:2},{k:'cursedRoom',n:4}];}
  if(['prisoner','artifact','escape','hunt','raid'].includes(id)){const s=free()||[b0+1,c0+1];sc.home=s;if(!cell(s[0],s[1]).so)cell(s[0],s[1]).so={k:'exit'};}
  if(mod==='merch'){const s=free();if(s)cell(s[0],s[1]).ev='merchP';}
  if(mod==='hole')sc.put.push({k:'hole',n:3});
  if(mod==='curse')sc.curseN=2;
  if(bonus){const w=S.players.filter(q=>q.mode==='out').sort((a,b)=>a.hp-b.hp)[0];if(w){w.potions=(w.potions||0)+1;addLog(`Награда за этаж без потерь: ${w.name} получает зелье здоровья${sc.lim?', а на цель — +2 раунда':''}.`);}}
  S.players.forEach((q,i)=>{sc.hp[i]=q.hp;});
  addLog(`Цель уровня ${d}: ${T.n} — ${T.goal.toLowerCase()}. Модификатор d6: ${scnMod().n}.`);
}
// новый зал: выложить объекты сценария (по одному на зал; если залов дальше не будет — всё оставшееся сюда)
function scnRoom(R,Cc,rm,spots){
  const sc=S.scn;if(!sc||!COOP())return;
  const last=frontier()===0;
  if(sc.curseN&&!sc.curse&&rm.n>=sc.curseN){sc.curse=rkey(R,Cc);}
  const far=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));
  for(const it of sc.put.slice()){
    if(!spots.length)break;
    if(it.n>rm.n&&!last)continue;
    if(it.k==='prisoner'&&!last){const rd=roomDists()[rkey(R,Cc)]??0;if(rd<PRIS_FAR)continue;}   // t203: только в дальнем зале (ПРЕДЛОЖЕНИЕ: ≥5 залов от стартового; залов больше не будет — в самый дальний)
    if(it.k==='prisoner'&&last){const ds=roomDists(),ks=Object.keys(ds).sort((a,b)=>ds[b]-ds[a]);   // t203: залов больше не будет — в самый дальний из открытых
      for(const k of ks){const [R2,C2]=k.split(',').map(Number),cur=R2===R&&C2===Cc;
        const sp=cur?spots.filter(([a,b])=>!isGate(a,b)):roomCells(R2,C2).filter(([a,b])=>scnFreeCell(a,b)&&!isGate(a,b));if(!sp.length)continue;
        const [r,c]=sp[Math.floor(RNG()*sp.length)];if(cur)spots.splice(spots.findIndex(q=>q[0]===r&&q[1]===c),1);
        sc.put.splice(sc.put.indexOf(it),1);cell(r,c).so={k:'prisoner',hp:it.hp,hpMax:it.hp,free:0,fake:it.fake?1:0};sc.at=[r,c];boardDirty=true;boardFull=true;break;}
      continue;}
    if(it.k==='altar'&&S.hall&&!S.hall.done){if(!last)continue;S.hall=null;}   // t191: алтарь «Уничтожения» ждёт большой зал; если залов больше нет — обычная клетка
    if(it.far&&!last&&(!sc.lv1||(far(sc.lv1,[R,Cc])<2&&rm.n<it.n+4)))continue;
    if(it.k==='elite'&&!last&&far([R,Cc],[startRoomI(),startRoomI()])<2&&rm.n<it.n+3)continue;
    // клетку — не в проходе (объекты мешают монстрам ходить), если можно
    let pool=spots.map((s,i)=>i).filter(i=>!isGate(spots[i][0],spots[i][1]));if(!pool.length)pool=spots.map((s,i)=>i);
    const [r,c]=spots.splice(pool[Math.floor(RNG()*pool.length)],1)[0],x=cell(r,c);
    sc.put.splice(sc.put.indexOf(it),1);
    if(it.k==='lever'){x.so={k:'lever',on:0,t:0,esc:it.esc?1:0};if(!sc.lv1)sc.lv1=[R,Cc];}
    else if(it.k==='prisoner'){x.so={k:'prisoner',hp:it.hp,hpMax:it.hp,free:0,fake:it.fake?1:0};sc.at=[r,c];}
    else if(it.k==='altar'){x.so={k:'altar',hp:it.hp,hpMax:it.hp};sc.at=[r,c];}
    else if(it.k==='circle'){x.so={k:'circle',rift:it.rift?1:0};if(!it.rift)sc.at=[r,c];}
    else if(it.k==='cache'){x.so={k:'cache',open:0,art:it.lootOnly?0:(sc.cn===sc.art?1:0),lootOnly:it.lootOnly?1:0};sc.cn++;}
    else if(it.k==='nest')x.so={k:'nest',hp:it.hp,hpMax:it.hp};
    else if(it.k==='pedestal')x.so={k:'pedestal',art:1,raid:it.raid?1:0};
    else if(it.k==='tvBoss'){
      x.ev='boss';x.boss=sc.bossIdx||0;const b=bossOf(x);x.hp=b.hp;x.hpMax=b.hp;x.awake=true;x.visited=false;sc.bossPlaced=1;
      for(let k2=0;k2<2&&spots.length;k2++){const [mr,mc]=spots.splice(rnd(spots.length),1)[0],mx=cell(mr,mc),mi=pickMon(null);
        Object.assign(mx,{ev:'monster',mon:mi,visited:false,awake:true,from:null,hp:monHp(mi),hpMax:monHp(mi)});}
      addLog(`👑 В зале обнаружен главарь: ${b.n} (${b.hp} ♥) со свитой!`);toast(`👑 Главарь: ${b.n}!`,2600);
    }
    else if(it.k==='cursedRoom'){makeCursedRoom(R,Cc,rm);continue;}
    else if(it.k==='hole')x.so={k:'hole'};
    else if(it.k==='elite'){const hp=monHp(13)+3;Object.assign(x,{ev:'monster',mon:13,tag:'elite',hp,hpMax:hp,awake:true,visited:false,from:null,rest:1});
      addLog('Отряд напал на след элиты — Минотавр уходит к выходу!');toast('Элита замечена! Не дайте ей уйти к выходу.',2800);}
    if(!last)break;}
  if(sc.id==='scout')scnCheck();
}
// элита этажей 5 и 8 (и такие же этажи следующих кругов): один усиленный монстр (+3 ♥, +1 к сложности боя)
function scnEliteMon(x,rm){const sc=S.scn;if(!sc||sc.elit||![4,7].includes((S.depth-1)%10)||rm.n<3)return;
  x.elit=1;x.hpMax+=3;x.hp=x.hpMax;sc.elit=1;addLog(`В зале — элитный монстр: ${MONSTERS[x.mon].n}!`);}
const scnDcAdj=x=>x?(x.elit?1:0)+(x.acN>0&&x.acT>0?ACID_B*x.acN:0):0;   // t203: кислота — −2 к проверке атаки монстра за каждую клетку
const scnAtkB=p=>{const sc=S.scn;return COOP()&&sc&&sc.curse&&!sc.uncursed&&p&&p.r!=null&&roomAt(p.r,p.c)===S.rooms[sc.curse]?-1:0;};
// монстры тянутся не только к героям: к паломнику, освобождённому пленнику и алтарю (в «Защите алтаря»)
function scnBait(){const sc=S.scn,out=[];if(!COOP()||!sc||sc.done||!sc.at)return out;
  const [r,c]=sc.at,x=cell(r,c),so=x.so;if(!so)return out;
  if(so.k==='altar'&&so.big&&so.good){for(const [a,b] of [[r,c],[r,c+1],[r+1,c],[r+1,c+1]])out.push({bait:1,r:a,c:b,x,name:scnName(so)});}   // t191: алтарь 2×2 — цель со всех четырёх клеток, прочность общая
  else if(so.k==='npc'||(so.k==='prisoner'&&so.free&&!so.fake)||(so.k==='altar'&&so.good))out.push({bait:1,r,c,x,name:scnName(so)});
  return out;}
async function scnBaitHit(t,m,r,c){const so=t.x.so;if(!so||S.scnFail)return;faceMon(r,c,t.r,t.c);
  lookCell(r,c,1800);
  const ch=so.k==='altar'&&S.players.some(q=>alive(q)&&roleB(q,'warrior')&&cheb(q.r,q.c,t.r,t.c)<=1)?.3:.6;
  const hit=RNG()<ch,dmg=hit?Math.max(1,m.dmg||1):0;so.hp=Math.max(0,so.hp-dmg);   // t257: «Защита алтаря» — как до t254 (урон по алтарю = урон монстра)
  const nm=scnName(so),N0=nm[0].toUpperCase()+nm.slice(1);
  if(hit){sfx('monster');try{buzz(80);}catch(e){}}
  addLog(hit?`${m.n} бьёт: ${nm} −${dmg} ♥ (${so.hp} из ${so.hpMax}).`:`${m.n} бросается на цель (${nm}), но промахивается.`);
  toast(hit?`${N0}: −${dmg} ♥ (${so.hp}/${so.hpMax})`:`${m.n} промахнулся — ${nm} цел`,2000);
  boardDirty=true;boardFull=true;render();await wait(500);
  if(so.hp<=0){if(so.k==='altar')scnFail('алтарь разрушен');else{t.x.so=null;scnFail(so.k==='npc'?'паломник погиб':'пленник погиб');}}}
// путь по открытым проходам (4 стороны) до первой клетки-цели; pass — можно ли идти через клетку
function scnBfs(r,c,isGoal,pass){const prev=new Map([[r*N+c,-1]]),q=[[r,c,0]];
  for(let i=0;i<q.length;i++){const [a,b,d]=q[i];
    if(i>0&&isGoal(a,b)){let k=a*N+b;const route=[[a,b]];while(prev.get(k)!==r*N+c){k=prev.get(k);route.unshift([Math.floor(k/N),k%N]);}return {step:[Math.floor(k/N),k%N],dist:d,goal:[a,b],route};}
    for(const dd of ['U','R','D','L']){if(!passOpen(a,b,dd))continue;const a2=a+D[dd][0],b2=b+D[dd][1],k2=a2*N+b2;if(prev.has(k2))continue;
      if(!isGoal(a2,b2)&&!pass(a2,b2))continue;prev.set(k2,a*N+b);q.push([a2,b2,d+1]);}}
  return null;}
const scnFreeCell=(a,b)=>{const t=cell(a,b);return t.rev&&!t.ev&&!t.block&&!t.swall&&!t.so&&!t.stairs&&!S.players.some(q=>(alive(q)||q.mode==='dead')&&q.r===a&&q.c===b);};
// паломник / освобождённый пленник идёт за ближайшим героем
// t191: освобождённый пленник сам идёт к точке сопровождения (клетка sc.home в стартовом зале): 1 шаг в раунд, затем PRIS_REST раунда отдыха.
// Раньше он шёл за ближайшим героем по клеткам без событий и вещей — и вставал намертво, если на пути лежал сундук/след/вещь, которые герой спокойно проходит.
// Теперь путь — по открытым проходам в обход глыб, клеток со скелетом, монстров, ловушек, героев и объектов сценария; вещи на полу не мешают. Нет пути — ждёт (so.blk), обход ищется каждый раунд заново.
// Дошёл до точки — плавно растворяется (PRIS_FADE мс), затем цель засчитывается (sc.rescued).
const PRIS_REST=0,PRIS_FADE=1000,PRIS_ESC=3;   // t203: отдыха больше нет — шаг каждый раунд (с шансом пропуска PRIS_SKIP)
// t203: пленник — в самом дальнем зале (по проходам от стартового), идёт по 1 клетке в раунд, с шансом 20% пропускает ход («Мои раны не дают мне идти быстро!»).
// Чем ближе он к выходу, тем чаще из ближайшего прохода приходят монстры (ПРЕДЛОЖЕНИЕ: по третям пути 20% → 35% → 50% за раунд). Берсерк (орк) может нести его (−1 ♥).
const PRIS_FAR=5,PRIS_SKIP=.1,PRIS_SPD=2,PRIS_LAG='Узник переводит дух',   // t215: 2 клетки за ход, пропуск 10%
  PRIS_SAY='Мои раны не дают мне идти быстро!',PRIS_WAVE=[.2,.35,.5];
function sayAt(r,c,t,ms){try{toast(t,ms||2400);}catch(e){}}   // 2D: всплывающая строка; в 3D three3d.js рисует текст над фигуркой
// расстояния между залами по открытым проходам от стартового зала (BFS по залам)
function roomDists(){const m=startRoomI(),s0=rkey(m,m),dist={};if(!S.rooms[s0])return dist;dist[s0]=0;const q=[[m,m]];
  for(let i=0;i<q.length;i++){const [a,b]=q[i],k=rkey(a,b),rm=S.rooms[k];
    for(const d of rm.exits){const a2=a+RDIR[d][0],b2=b+RDIR[d][1],k2=rkey(a2,b2),nb=S.rooms[k2];if(!nb||dist[k2]!=null||!nb.exits.has(OPP[d]))continue;dist[k2]=dist[k]+1;q.push([a2,b2]);}}
  return dist;}
function prisLive(){const sc=S.scn;if(!COOP()||!sc||sc.id!=='prisoner'||sc.done||!sc.at)return null;const so=cell(sc.at[0],sc.at[1]).so;return so&&so.k==='prisoner'&&so.free&&!so.fake&&!so.fade?so:null;}
// треть пути (0, 1, 2): от длины пути в момент освобождения (sc.pd0) до оставшейся
function prisThird(){const sc=S.scn;if(!prisLive()||!sc.pd0)return -1;const pth=prisPath(sc.at[0],sc.at[1]),d=pth?pth.dist:sc.pd0,pr=1-d/sc.pd0;return pr<1/3?0:pr<2/3?1:2;}
async function prisWave(){const sc=S.scn,t=prisThird();if(t<0||RNG()>=PRIS_WAVE[t])return;
  const [r,c]=sc.at,gates=[];
  for(const k of Object.keys(S.rooms)){const [R,Cc]=k.split(',').map(Number);for(const [a,b] of roomCells(R,Cc))if(isGate(a,b)&&scnFreeCell(a,b)&&cheb(a,b,r,c)>=2)gates.push([a,b]);}
  if(!gates.length)return;gates.sort((A,B)=>cheb(A[0],A[1],r,c)-cheb(B[0],B[1],r,c));
  const s=scnSpawn([gates[0]],'wave',true);
  if(s){addLog(`Погоня: на след пленника выходит ${MONSTERS[s[2]].n} (${['первая','вторая','последняя'][t]} треть пути — ${Math.round(PRIS_WAVE[t]*100)}%).`);lookCell(s[0],s[1],1500);render();await wait(400);}}
// t203: Берсерк несёт пленника — пленник рядом (та же или соседняя клетка в зале), стоит 1 ♥, при 1 ♥ нельзя
function prisNear(p){const so=prisLive();if(!so||!p||p.r==null)return null;const [r,c]=S.scn.at;return nearP(p,r,c)?S.scn.at:null;}
function whyCarry(p){if(!p||p.cls!=='orc'||!alive(p))return 'нести пленника может только Берсерк';if(p.carry)return 'пленник уже на плечах';if(!prisNear(p))return 'пленник не рядом';
  if(p.hp<=1)return 'у Берсерка остался 1 ♥ — нести пленника нельзя';return '';}
async function prisCarryStep(p,pr0){const sc=S.scn,so=prisLive();if(!so){p.carry=0;return;}
  if(p.r===pr0[0]&&p.c===pr0[1])return;
  const [hr,hc]=prisHome(),home=p.r===hr&&p.c===hc,to=home?[hr,hc]:pr0,t=cell(to[0],to[1]),x=cell(sc.at[0],sc.at[1]);
  if(sc.at[0]===to[0]&&sc.at[1]===to[1])return;if(t.so&&t.so.k!=='exit')return;
  t.so=so;x.so=null;so.from=sc.at.slice();so.car=1;sc.at=to.slice();boardDirty=true;boardFull=true;
  if(home){so.car=0;p.carry=0;await prisArrive(t);}}
function prisCarryEnd(p){p.carry=0;const so=prisLive();if(so&&so.car){so.car=0;boardDirty=true;boardFull=true;addLog(`${p.name} опускает пленника на пол.`);}}   // PRIS_ESC (ПРЕДЛОЖЕНИЕ): шаг делает, только если живой герой не дальше 3 клеток — это сопровождение, в одиночку по залам он не бродит
const prisEscorted=(r,c)=>S.players.some(q=>alive(q)&&q.r!=null&&cheb(q.r,q.c,r,c)<=PRIS_ESC);
const prisHome=()=>S.scn&&S.scn.home||[startRoomI()*RS+1,startRoomI()*RS+1];
function prisPass(a,b,heroes){const t=cell(a,b);if(!t.rev||t.block||t.so||t.stairs||t.stairsHid)return false;if(t.ev&&(BAD[t.ev]||t.ev==='boss'))return false;
  if(heroes&&S.players.some(q=>(alive(q)||q.mode==='dead')&&q.r===a&&q.c===b))return false;return true;}
// t207: ловушку на клетке (и известную, и скрытую) пленник обходит, если есть обход; если обхода нет — идёт по ней
// (после t207 на единственном пути ловушек нет: prisTrapFix). Монстры перекрывают путь, как раньше.
function prisPassT(a,b,heroes){const t=cell(a,b);if(t.ev==='trap'){if(!t.rev||t.block||t.so||t.stairs||t.stairsHid)return false;
    return !(heroes&&S.players.some(q=>(alive(q)||q.mode==='dead')&&q.r===a&&q.c===b));}return prisPass(a,b,heroes);}
function prisPath(r,c){const [hr,hc]=prisHome(),goal=(a,b)=>a===hr&&b===hc;
  // t215: герои для узника не препятствие — путь без учёта героев
  return scnBfs(r,c,goal,(a,b)=>prisPass(a,b,false))||scnBfs(r,c,goal,(a,b)=>prisPassT(a,b,false));}
/* t207: «не ставь ловушки на единственный путь узника». Клетка-ловушка (x.ev==='trap') — «узкое место», если без неё
   от пленника (sc.at) до точки сопровождения (prisHome) не дойти. Проходимость — как у пленника, но без учёта монстров, вещей, ловушек и героев
   (глыбы, клетки со скелетом, объекты сценария и лестницы — непроходимы). Узкое место: ловушка переносится на другую подходящую клетку
   того же зала (не проход, не узкое место, пустая), иначе снимается. Порядок обхода — по залам и клеткам, без RNG(): у всех в сети одинаково.
   Вызывается после генерации каждого зала и после переползания ловушек (модификатор «Подвижные ловушки», этаж 5+). */
function prisWalk(a,b){const t=cell(a,b);return !!(t.rev&&!t.block&&!scnSolid(t)&&!t.stairs&&!t.stairsHid);}
function prisReach(sr,sc0,hr,hc,br,bc){if(sr===br&&sc0===bc)return false;const seen=new Set([sr*N+sc0]),q=[[sr,sc0]];
  for(let i=0;i<q.length;i++){const [a,b]=q[i];if(a===hr&&b===hc)return true;
    for(const d of ['U','R','D','L']){if(!passOpen(a,b,d))continue;const r2=a+D[d][0],c2=b+D[d][1],k=r2*N+c2;if(seen.has(k))continue;
      if(r2===br&&c2===bc)continue;if(!(r2===hr&&c2===hc)&&!prisWalk(r2,c2))continue;seen.add(k);q.push([r2,c2]);}}
  return false;}
function prisChoke(r,c){const sc=S.scn;if(!sc||!sc.at)return false;const [sr,s0]=sc.at,[hr,hc]=prisHome();if((r===sr&&c===s0)||(r===hr&&c===hc))return false;
  if(!prisReach(sr,s0,hr,hc,-1,-1))return false;   // до точки не дойти и без этой клетки — не из-за неё
  return !prisReach(sr,s0,hr,hc,r,c);}
function prisTrapFix(){const sc=S.scn;if(!COOP()||!sc||sc.id!=='prisoner'||!sc.at||sc.done)return;
  const rooms=Object.keys(S.rooms).sort();
  for(const key of rooms){const [R,Cc]=key.split(',').map(Number);
    for(const [r,c] of roomCells(R,Cc)){const x=cell(r,c);if(x.ev!=='trap'||!prisChoke(r,c))continue;
      const gates=new Set([...S.rooms[key].exits].map(d=>roomGate(R,Cc,d).join(',')));
      const to=roomCells(R,Cc).find(([a,b])=>{const y=cell(a,b);return (a!==r||b!==c)&&!gates.has(a+','+b)&&y.rev&&!y.block&&!y.ev&&!y.so&&!y.stairs&&!y.stairsHid&&!S.players.some(q=>q.r===a&&q.c===b)&&!prisChoke(a,b);});
      const info={trap:x.trap??null,visited:x.visited};
      Object.assign(x,{ev:null,trap:null,visited:false});
      if(to){Object.assign(cell(to[0],to[1]),{ev:'trap',trap:info.trap,visited:info.visited});(sc.trapMoved=sc.trapMoved||[]).push([r,c,to[0],to[1]]);}
      else (sc.trapDropped=sc.trapDropped||[]).push([r,c]);
      boardDirty=true;}}
  prisTrapPath();}
// t211: несколько ловушек вместе могут перекрыть все пути, хотя поодиночке ни одна не «узкое место» (3 карты из 150 в t207).
// Пока от пленника до точки нет пути в обход всех ловушек, которым он реально идёт (монстры и вещи для него непроходимы, как в prisPass),
// ловушки на кратчайшем пути через них
// переносятся (или снимаются) по одной, в порядке клеток пути. Без RNG().
function prisTrapFree(a,b){return prisPass(a,b,false)&&cell(a,b).ev!=='trap';}
function prisTrapPath(){const sc=S.scn,[sr,s0]=sc.at,[hr,hc]=prisHome();if(!scnBfs(sr,s0,(a,b)=>a===hr&&b===hc,(a,b)=>prisPassT(a,b,false)))return;
  for(let guard=0;guard<40;guard++){
    if(scnBfs(sr,s0,(a,b)=>a===hr&&b===hc,prisTrapFree))return;
    const pth=scnBfs(sr,s0,(a,b)=>a===hr&&b===hc,(a,b)=>prisPassT(a,b,false));if(!pth)return;
    const tr=pth.route.find(([a,b])=>cell(a,b).ev==='trap');if(!tr)return;
    const [r,c]=tr,key=rkey(Math.floor(r/RS),Math.floor(c/RS)),[R,Cc]=key.split(',').map(Number),x=cell(r,c);
    const gates=new Set(S.rooms[key]?[...S.rooms[key].exits].map(d=>roomGate(R,Cc,d).join(',')):[]);
    const info={trap:x.trap??null,visited:x.visited};
    Object.assign(x,{ev:null,trap:null,visited:false});
    const to=roomCells(R,Cc).find(([a,b])=>{const y=cell(a,b);return (a!==r||b!==c)&&!gates.has(a+','+b)&&y.rev&&!y.block&&!y.ev&&!y.so&&!y.stairs&&!y.stairsHid&&!S.players.some(q=>q.r===a&&q.c===b)&&!prisChoke(a,b);});
    if(to){Object.assign(cell(to[0],to[1]),{ev:'trap',trap:info.trap,visited:info.visited});
      const free=scnBfs(sr,s0,(a,b)=>a===hr&&b===hc,prisTrapFree),onWay=free&&free.route.some(([a,b])=>a===to[0]&&b===to[1]);
      if(!free||onWay){   // на новом месте ловушка снова легла бы на путь пленника — снимаем
        Object.assign(cell(to[0],to[1]),{ev:null,trap:null,visited:false});(sc.trapDropped=sc.trapDropped||[]).push([r,c]);}
      else (sc.trapMoved=sc.trapMoved||[]).push([r,c,to[0],to[1]]);}
    else (sc.trapDropped=sc.trapDropped||[]).push([r,c]);
    boardDirty=true;}}

async function scnFollow(){const sc=S.scn;if(!sc||sc.done||!sc.at)return;
  if(sc.id==='prisoner')return prisFollow();
  const kind=sc.id==='escort'?'npc':null;if(!kind)return;
  for(let s=0;s<3;s++){
    const [r,c]=sc.at,x=cell(r,c),so=x.so;if(!so||so.k!==kind)return;
    if(S.players.some(q=>alive(q)&&cheb(q.r,q.c,r,c)<=1&&roomAt(q.r,q.c)===roomAt(r,c)))break;
    const pth=scnBfs(r,c,(a,b)=>S.players.some(q=>alive(q)&&q.r===a&&q.c===b),scnFreeCell);if(!pth||pth.dist<=1)break;
    const [nr,nc]=pth.step;if(!scnFreeCell(nr,nc))break;
    cell(nr,nc).so=so;x.so=null;so.from=[r,c];sc.at=[nr,nc];boardDirty=true;boardFull=true;
    if(s===0)lookCell(nr,nc,1500);render();await wait(260);}
  scnCheck();}
async function prisFollow(){const sc=S.scn,[r,c]=sc.at,x=cell(r,c),so=x.so;
  if(!so||so.k!=='prisoner'||!so.free||so.fake||so.fade)return;
  const [hr,hc]=prisHome();
  if(r===hr&&c===hc){prisArrive(x);return;}
  if(so.rest>0){so.rest--;boardDirty=true;return;}
  const pth=prisPath(r,c);sc.pdist=pth?pth.dist:null;
  if(!prisEscorted(r,c)){if(!so.wt){so.wt=1;addLog('Пленник ждёт: рядом никого из героев (сопровождать надо в 3 клетках).');}boardDirty=true;return;}
  so.wt=0;
  if(!pth){if(!so.blk){so.blk=1;addLog('Путь пленнику перекрыт — он ждёт и ищет обход.');}boardDirty=true;return;}
  if(sc.pd0==null)sc.pd0=pth.dist;
  if(RNG()<PRIS_SKIP){so.lag=(so.lag||0)+1;addLog(`Узник пропускает ход: «${PRIS_LAG}».`);sayAt(r,c,PRIS_LAG,2800);boardDirty=true;return;}   // t215: 10%
  so.blk=0;
  for(let st=0;st<PRIS_SPD;st++){   // t215: до 2 клеток за ход; дошёл на первом шаге — стоп
    const [cr,cc]=sc.at,cx=cell(cr,cc),pp=st?prisPath(cr,cc):pth;if(!pp)break;
    const [nr,nc]=pp.step;
    cell(nr,nc).so=so;cx.so=null;so.from=[cr,cc];so.rest=PRIS_REST;sc.at=[nr,nc];sc.pdist=pp.dist-1;boardDirty=true;boardFull=true;
    lookCell(nr,nc,1500);render();await wait(260);
    if(nr===hr&&nc===hc){await prisArrive(cell(nr,nc));break;}
    if(!prisLive())break;}
  scnCheck();}
// дошёл ровно до точки: растворяется и исчезает, потом — победа
async function prisArrive(x){const sc=S.scn,so=x.so;if(!so||so.fade)return;
  so.fade=1;so.rest=0;boardDirty=true;boardFull=true;render();addLog('Пленник дошёл до точки сопровождения и растворяется в свете.');toast('Пленник спасён!',2200);
  await wait(PRIS_FADE+150);
  x.so={k:'exit'};sc.rescued=1;boardDirty=true;boardFull=true;render();scnCheck();}
// элита «Охоты» идёт к выходу (1 клетка за раунд), оставляя следы; путь закрыт героями — дерётся
async function scnElite(){const sc=S.scn;if(!sc||sc.id!=='hunt'||sc.done)return;
  const pos=scnCells('elite')[0];if(!pos)return;let [r,c]=pos;const x=cell(r,c),m=MONSTERS[x.mon];
  if(x.rest){x.rest=0;return;}
  if(x.frz>0)return;   // t171: скованная льдом элита стоит
  if(x.stunT>0){x.stunT--;addLog(`${m.n} оглушён и не ходит${x.stunT?'':' — в следующем раунде встанет'}.`);boardDirty=true;boardFull=true;return;}   // t247
  if(x.oilSk>0){x.oilSk=x.oilSk-1>0?x.oilSk-1:null;addLog(`${m.n} выбирается из масла — пропускает ход${x.oilSk?` (замедлен ещё на ${x.oilSk} х.)`:''}.`);boardDirty=true;return;}   // t211
  const home=sc.home||[startRoomI()*RS+1,startRoomI()*RS+1];
  const goal=(a,b)=>a===home[0]&&b===home[1];
  const pth=scnBfs(r,c,goal,(a,b)=>scnFreeCell(a,b)||(cell(a,b).so&&cell(a,b).so.k==='exit'&&!cell(a,b).ev));
  const [nr,nc]=pth?pth.step:[null,null];
  if(pth&&(scnFreeCell(nr,nc)||goal(nr,nc))&&!S.players.some(q=>(alive(q)||q.mode==='dead')&&q.r===nr&&q.c===nc)){
    lookCell(r,c,2000);await wait(MON_LOOK);
    const t=cell(nr,nc);Object.assign(t,{ev:'monster',mon:x.mon,awake:true,visited:false,hp:x.hp,hpMax:x.hpMax,from:[r,c],trap:null,tag:'elite',elit:null,brn:x.brn||null,brnBy:x.brnBy??null});
    Object.assign(x,{ev:null,mon:null,awake:false,hp:null,hpMax:null,tag:null,trk:sc.t+1,brn:null,brnBy:null});
    boardDirty=true;boardFull=true;render();await wait(MON_STEP);
    addLog(`${m.n}-элита уходит к выходу: до него ${Math.max(0,(pth.dist||1)-1)} кл.`);
    if(goal(nr,nc))scnFail('элита добралась до выхода');
    return;}
  const h=heroPath(r,c,1);
  if(h&&h.dist===1&&!h.hero.bait){const p=h.hero;lookCell(r,c,2500);addLog(`${m.n}-элита пробивается через ${p.name}!`);toast(`Элита атакует ${p.name}!`,2200);
    S.monFix=x.mon;S.monCell=[r,c];S.modalOwner=p;try{await resolve('monster',p);}finally{S.monFix=null;S.monCell=null;S.modalOwner=null;}}}
// t203: «Защита алтаря» — прочность алтаря вдвое меньше (было 8+k → ceil((8+k)/2)), 10 раундов (было 6), монстров на 30% больше,
// число волн — по размеру отряда (ПРЕДЛОЖЕНИЕ по прогонам ИИ: 1/2/3/4 героя — ×0.3/×0.45/×0.6/×1; при 4 героях ровно +30%). Волна = накопитель: база 1.5 монстра за раунд (прежнее «1 и 2 по очереди») × 1.3 × множитель.
const DEF_ROUNDS=10,DEF_MUL=1.3,DEF_BASE=1.5,DEF_SCALE=[0,.15,.45,.7,1];   // t207 (t210u): подобрано под ~40% побед ИИ на 1–4 героях
const DEF_HP=k=>Math.ceil((8+k)/2);
const defParty=()=>Math.max(1,Math.min(4,S.players.length));
const defPerRound=()=>DEF_BASE*DEF_MUL*DEF_SCALE[defParty()];
const defCap=()=>Math.max(3,Math.round((5+S.depth)*DEF_MUL*DEF_SCALE[defParty()]));   // ПРЕДЛОЖЕНИЕ: и одновременный предел монстров ×1.3 × множитель
// t257: целители ТЁМНОГО алтаря («Уничтожение алтаря») — Кобольд-шаман и Болотная ведьма: каждый, пока жив и действует, лечит алтарь +1 ♥ за раунд (не выше максимума); каждый 3-й призванный — один из них
const DST_MUL=1.15,DST_CAP=()=>Math.ceil((5+S.depth)*DST_MUL);   // t257: +15% монстров у тёмного алтаря (округление вверх)
const ALT_HEALERS=()=>MONSTERS.map((m,i)=>/Кобольд-шаман|Болотная ведьма/.test(m.n)?i:-1).filter(i=>i>=0);
function scnSpawn(spots,tag,awake,cap,forceMon){const sc=S.scn;
  let n=0;for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.rev&&(x.ev==='monster'||x.ev==='boss'))n++;}
  if(n>=(cap||5+S.depth)||!spots.length)return null;
  const [r,c]=spots[Math.floor(RNG()*spots.length)],x=cell(r,c),mi=forceMon!=null?forceMon:pickMon(null);
  Object.assign(x,{ev:'monster',mon:mi,visited:false,awake:!!awake,from:null,tag:tag||null});x.hpMax=monHp(mi);x.hp=x.hpMax;
  sfx('monsterSpawn');boardDirty=true;boardFull=true;return [r,c,mi];}
const roomCells=(R,Cc)=>{const o=[];for(let i=0;i<RS;i++)for(let j=0;j<RS;j++)o.push([R*RS+i,Cc*RS+j]);return o;};
// свободные клетки зала (без героев), кроме проходов
const roomFree=(r,c,gates)=>roomCells(Math.floor(r/RS),Math.floor(c/RS)).filter(([a,b])=>scnFreeCell(a,b)&&(gates||!isGate(a,b)));
function scnDrops(){const sc=S.scn;if(!sc)return;
  S.players.forEach(q=>{if(!q.art||q.mode!=='dead')return;q.art=0;
    let s=[q.r,q.c];if(cell(s[0],s[1]).so){const f=roomFree(q.r,q.c,true).sort((a,b)=>cheb(a[0],a[1],q.r,q.c)-cheb(b[0],b[1],q.r,q.c))[0];if(f)s=f;}
    cell(s[0],s[1]).so={k:'artifact',dropT:sc.t};boardDirty=true;boardFull=true;
    addLog(`${q.name} падает — артефакт выпал на пол!${sc.id==='escape'?' Подберите его до конца следующего раунда, иначе он пропадёт.':''}`);toast('Артефакт выпал! Подберите его.',2600);});}
function scnHealOk(){return S.players.some(q=>(q.potions||0)>0)||S.players.some(q=>alive(q)&&abilOk(q,'brew'));}
function scnHpShare(){let h=0,m=0;S.players.forEach(q=>{m+=maxHP(q);h+=alive(q)?Math.max(0,q.hp):0;});return m?h/m:1;}
// мгновенные проверки победы (после шага, действия, боя и в конце раунда)
function scnCheck(){const sc=S.scn;if(!COOP()||!sc||sc.done||S.over||S.scnFail)return;
  holdBreakNow();   // t254
  let win=false;
  if(sc.id==='clear')win=((S.kills||0)-(sc.k0||0))>=sc.need;
  else if(sc.id==='scout'){checkScoutRoomClear();win=sc.got>=sc.need;}   // t325: исследованы = зачищены особые комнаты
  else if(sc.id==='caches')win=sc.got>=sc.need;
  else if(sc.id==='boss')win=!!sc.bossPlaced&&!bossAlive();
  else if(sc.id==='raid')win=S.players.some(q=>q.art&&alive(q)&&inStart(q.r,q.c));
  else if(sc.id==='rifts')win=sc.got>=sc.need;
  else if(sc.id==='levers'){const lv=scnCells('lever');win=lv.length>=2&&lv.every(([r,c])=>cell(r,c).so.on);}
  else if(sc.id==='prisoner'){if(sc.fakeOn)win=!scnCells('fake').length;else win=!!sc.rescued;}   // t191: только когда пленник дошёл до точки и исчез
  else if(sc.id==='destroy'){const a=sc.at&&cell(sc.at[0],sc.at[1]).so;win=!!(sc.at&&(!a||a.hp<=0));   // t257: только разрушением алтаря
}
  else if(sc.id==='artifact'||sc.id==='escape')win=S.players.some(q=>q.art&&alive(q)&&inStart(q.r,q.c));
  else if(sc.id==='escort'){win=!!(S.stairs&&sc.at&&roomAt(sc.at[0],sc.at[1])===roomAt(S.stairs[0],S.stairs[1]));}
  else if(sc.id==='nests')win=sc.got>=3;
  else if(sc.id==='hunt')win=!!sc.eliteSeen&&!scnCells('elite').length;
  if(sc.id==='hunt'&&scnCells('elite').length)sc.eliteSeen=1;
  if(win)scnDone();}
// t180 (ПРЕДЛОЖЕНИЕ): второй проход из стартового зала ведёт прямо в логово босса, перед ним — колонна (клетка-проход стартового зала).
// Выход, который ещё не занят, — если есть; иначе один из имеющихся (соседний зал ещё не открыт, т.к. открыт только стартовый).
function levColumn(m){const rm=S.rooms[rkey(m,m)],dirs=['U','R','D','L'].filter(d=>roomIn(m+RDIR[d][0],m+RDIR[d][1]));
  const fresh=dirs.filter(d=>!rm.exits.has(d)),pool=fresh.length?fresh:dirs.filter(()=>rm.exits.size>2);
  if(!pool.length)return;const d=pool[Math.floor(RNG()*pool.length)],[gr,gc]=roomGate(m,m,d),x=cell(gr,gc);
  if(!rm.exits.has(d)){rm.exits.add(d);x.arrows.push(d);}
  S.levF={k:rkey(m+RDIR[d][0],m+RDIR[d][1]),d,col:[gr,gc],up:1};
  x.so={k:'column',up:1};x.ev=null;colWall(gr,gc,true);
  // из стартового зала должен остаться хотя бы один обычный выход
  if(![...rm.exits].some(e=>e!==d)){const f=dirs.filter(e=>e!==d);const e=f[Math.floor(RNG()*f.length)];rm.exits.add(e);cell(...roomGate(m,m,e)).arrows.push(e);}}
// колонна: клетка без проходов (как глыба) / колонна ушла — проходы как у обычной клетки зала
function colWall(r,c,up){const x=cell(r,c),R=Math.floor(r/RS),Cc=Math.floor(c/RS),b0=R*RS,c0=Cc*RS;
  if(up){x.arrows=[];for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1];if(inB(r2,c2)){const y=cell(r2,c2);y.arrows=y.arrows.filter(a=>a!==OPP[d]);}}return;}
  const L=S.levF,ar=[];
  for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1],inr=r2>=b0&&c2>=c0&&r2<b0+RS&&c2<c0+RS;
    if(inr){const y=cell(r2,c2);if(y.block)continue;ar.push(d);if(!y.arrows.includes(OPP[d]))y.arrows.push(OPP[d]);}
    else if(L&&d===L.d){ar.push(d);const y=inB(r2,c2)&&cell(r2,c2);if(y&&y.rev&&!y.arrows.includes(OPP[d]))y.arrows.push(OPP[d]);}}
  x.arrows=ar;}
function levColDown(){const L=levF();if(!L||!L.up)return;L.up=0;const [r,c]=L.col,x=cell(r,c);x.so=null;colWall(r,c,false);
  boardDirty=true;boardFull=true;sfx('door');
  addLog('Все рычаги опущены — каменная колонна с грохотом уходит в пол. Путь в логово босса открыт!');
  toast('⚙ Колонна опустилась — путь в логово босса открыт!',3400);
  try{if(window.colFx)colFx(r,c);}catch(e){}
  try{lookCell(r,c,2200);}catch(e){}}
function scnDone(){const sc=S.scn,T=SCN[sc.id];if(sc.done)return;sc.done=true;sfx('success');
  if(S.tavern&&window.TAVERN){addLog(`✓ Заказ «${T.n}» выполнен!`);toast(`✓ Заказ выполнен!`,2600);boardDirty=true;boardFull=true;render();setTimeout(()=>{if(TAVERN.onOrderDone)TAVERN.onOrderDone();else TAVERN.onRunEnd(true);},350);return;}   // t299: окно выбора «продолжить заход»
  if(sc.at&&sc.id==='destroy'){const x=cell(sc.at[0],sc.at[1]);if(x.so&&x.so.k==='altar'){if(x.so.big)for(const [a,b] of [[0,1],[1,0],[1,1]]){const y=cell(sc.at[0]+a,sc.at[1]+b);if(y.so&&y.so.k==='altarpart')y.so=null;}x.so=null;}}
  if(sc.id==='escort'||sc.id==='prisoner'){const x=sc.at&&cell(sc.at[0],sc.at[1]);if(x&&x.so&&(x.so.k==='npc'||x.so.k==='prisoner'))x.so.safe=1;}
  S.players.forEach(q=>{q.art=0;});
  if(levF()&&levF().up){addLog(`Цель уровня выполнена: «${T.n}».`);levColDown();scnBoss();render();return;}   // t180
  addLog(`Цель уровня выполнена: «${T.n}». Лестница вниз открыта${S.stairs?' — но у неё ждёт босс':''}.`);
  toast(`✓ ${T.n}: цель выполнена! Лестница вниз открыта.`,3200);
  scnBoss();boardDirty=true;boardFull=true;render();}
// t254: «Удержание зала» — герой сошёл с круга (шаг, отброс, телепорт, рывок, смерть) — ритуал прерывается сразу, в том же ходу
function holdBreakNow(){const sc=S&&S.scn;if(!COOP()||!sc||sc.id!=='hold'||!sc.at||sc.done||S.over||S.scnFail||!(sc.prog>0))return;
  const [cr,cc]=sc.at;if(S.players.some(q=>alive(q)&&q.r===cr&&q.c===cc))return;
  sc.prog=0;sc.fails++;sfx('fail');addLog(`⚠ Круг опустел — ритуал прерван сразу (${sc.fails} из 3) и начнётся заново.`);toast(`Ритуал прерван! (${sc.fails}/3)`,2400);
  if(sc.fails>=3)scnFail('ритуал прерван 3 раза');}
function scnFail(why){if(S.scnFail||S.over||!S.scn||S.scn.done)return;S.scnFail=why;sfx('fail');
  addLog(`Сценарий «${SCN[S.scn.id].n}» провален: ${why}.`);toast(`Провал: ${why}`,3000);}
// цель выполнена — у найденной лестницы встаёт босс (стоявшего на лестнице героя он отталкивает на соседнюю клетку)
function scnBoss(){const s=S.stairs;if(!s)return;const x=cell(s[0],s[1]);if(x.ev==='boss')return;
  S.players.forEach(q=>{if(q.r===s[0]&&q.c===s[1]&&(alive(q)||q.mode==='dead')){const f=roomFree(s[0],s[1],true).sort((a,b)=>cheb(a[0],a[1],s[0],s[1])-cheb(b[0],b[1],s[0],s[1]))[0];
    if(f){q.r=f[0];q.c=f[1];newLeg(q);q.trail=[[q.r,q.c]];}}});
  const bi=(S.depth-1)%BOSSES.length,bo=bossOf({boss:bi});
  Object.assign(x,{ev:'boss',boss:bi,hp:bo.hp,hpMax:bo.hp,awake:false,visited:false});S.bossUp=true;addLog(`Лестницу охраняет ${bo.n}!`);}
// t177: босс повержен — на месте его логова из-под пола поднимается лестница вниз
const bossAlive=()=>{for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.ev==='boss')return [r,c];}return null;};
function exitCheck(){if(!coopOn()||!S||!S.bossUp||S.exitOpen||!S.stairs||bossAlive())return;openExit();}
function openExit(){const [r,c]=S.stairs,x=cell(r,c);S.exitOpen=true;x.stairs=true;x.stairsHid=false;
  if(x.ev==='monster'||x.ev==='trap'){x.ev=null;x.mon=null;x.hp=null;x.hpMax=null;}
  boardDirty=true;boardFull=true;sfx('door');addLog('Босс повержен — в его логове с грохотом раскрывается лестница вниз!');toast('⇣ Лестница вниз открыта!',3000);
  try{if(window.exitFx)exitFx(r,c);}catch(e){}
  try{lookCell(r,c,2200);}catch(e){}}
// конец раунда (после фазы злодеяния)
async function scnTick(){const sc=S.scn;if(!COOP()||!sc||S.over)return;
  sc.t++;
  if(S.players.some(q=>q.mode==='dead'))sc.clean=false;
  await scnFollow();if(S.scnFail)return;
  if(sc.id==='prisoner'&&!sc.done)await prisWave();   // t203
  scnDrops();
  const T=SCN[sc.id];
  if(!sc.done){
    if(sc.id==='levers'||sc.id==='escape'){const solo=S.players.filter(alive).length<2;
      for(const [r,c] of scnCells('lever')){const so=cell(r,c).so;if(!so.on||so.esc)continue;
        const held=S.players.some(q=>alive(q)&&cheb(q.r,q.c,r,c)<=1&&roomAt(q.r,q.c)===roomAt(r,c));
        if(held)so.t=solo?5:2;else if(--so.t<=0){so.on=0;so.t=0;addLog('Рычаг со скрипом вернулся на место — рядом никого не было.');toast('Рычаг вернулся на место!',2400);boardDirty=true;boardFull=true;}}
      if(sc.id==='levers'&&S.players.some(q=>q.mode==='dead')&&!scnHealOk())scnFail('герой пал, а лечения у отряда нет');}
    if(sc.id==='cursedHalls'){
      for(const k of Object.keys(S.rooms||{})){const rm=S.rooms[k];if(!rm||!rm.cursed||!rm.ritualActive)continue;
        const [R,Cc]=k.split(',').map(Number),caster=S.players[rm.ritualBy];
        if(!caster||!alive(caster)||roomAt(caster.r,caster.c)!==rm){rm.ritualActive=false;rm.cursedProg=0;rm.ritualBy=null;if(caster)caster.cursedRitual=null;addLog('🩸 Обряд прерван: заклинатель покинул зал.');continue;}
        rm.cursedProg=(rm.cursedProg||0)+1;
        if(rm.cursedProg>=3){rm.cursed=false;rm.ritualActive=false;rm.ritualBy=null;caster.cursedRitual=null;sc.cleansed=(sc.cleansed||0)+1;sfx('success');
          addLog(`🩸 Обряд завершён (3/3)! Проклятие снято с зала (${sc.cleansed}/${sc.need}).`);toast(`✓ Зал очищен (${sc.cleansed}/${sc.need})!`,2800);boardDirty=true;boardFull=true;render();
          if(sc.cleansed>=sc.need)scnDone();}
        else{addLog(`🩸 Обряд очищения: ${rm.cursedProg}/3 — из углов поднимается нежить!`);spawnCursedUndead(R,Cc);render();}}
    }
    if(sc.id==='defend'&&sc.at){const so=cell(sc.at[0],sc.at[1]).so;
      S.players.forEach(q=>{if(alive(q)&&q.hp<maxHP(q)&&q.r>=sc.at[0]-1&&q.r<=sc.at[0]+(so&&so.big?2:1)&&q.c>=sc.at[1]-1&&q.c<=sc.at[1]+(so&&so.big?2:1)){q.hp++;addLog(`Алтарь лечит ${q.name}: +1 ♥.`);}});
      if(so&&so.hp>0&&sc.t<sc.need){const m=startRoomI(),rm=S.rooms[rkey(m,m)],gates=[];
        if(S.hall&&S.hall.done){for(const R of [S.hall.R0,S.hall.R0+1])for(const C2 of [S.hall.C0,S.hall.C0+1]){const q=S.rooms[rkey(R,C2)];if(q)for(const d of q.exits){if(inHall(R+RDIR[d][0],C2+RDIR[d][1]))continue;
          const R2=R+RDIR[d][0],Cn=C2+RDIR[d][1],nb=S.rooms[rkey(R2,Cn)],g=nb?roomGate(R2,Cn,OPP[d]):roomGate(R,C2,d);   // t247: волна появляется в прилегающей комнате у прохода и входит в зал оттуда
          if(scnFreeCell(g[0],g[1]))gates.push(g);}}}
        else for(const d of rm.exits){const g=roomGate(m,m,d);if(scnFreeCell(g[0],g[1]))gates.push(g);}
        sc.wacc=(sc.wacc||0)+defPerRound();const w=Math.floor(sc.wacc+1e-9);sc.wacc-=w;let k=0;   // t203
        for(let i=0;i<w;i++){const sp=gates.length?gates:roomFree(sc.at[0],sc.at[1],true).filter(([a,b])=>cheb(a,b,sc.at[0],sc.at[1])>=2);
          const s=scnSpawn(sp,'wave',true,defCap());if(!s)break;k++;const gi=gates.findIndex(g=>g[0]===s[0]&&g[1]===s[1]);if(gi>=0)gates.splice(gi,1);}
        if(k){addLog(`Волна: к алтарю идут монстры (${k}).`);toast(`Волна! К алтарю идут монстры: ${k}`,2000);render();await wait(500);}}
      if(so&&so.hp>0&&sc.t>=sc.need)scnDone();}
    if(sc.id==='destroy'&&sc.at){const so=cell(sc.at[0],sc.at[1]).so;if(so&&so.hp>0){const [R,Cc]=[Math.floor(sc.at[0]/RS),Math.floor(sc.at[1]/RS)];
      for(const [a,b] of roomCells(R,Cc)){const x=cell(a,b);if(x.ev==='monster'&&x.hp!=null&&x.hp<x.hpMax){x.hp++;boardDirty=true;}}
      {const hl=ALT_HEALERS();let healed=0,who=[];   // t257: шаманы и ведьмы лечат тёмный алтарь
        for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.rev&&x.ev==='monster'&&hl.includes(x.mon)&&x.awake&&!(x.frz>0)&&!x.iceFall&&!(x.stunT>0)&&so.hp<so.hpMax&&cheb(r,c,sc.at[0],sc.at[1])<=8){so.hp++;healed++;who.push(MONSTERS[x.mon].n);}}
        if(healed){addLog(`💚 ${[...new Set(who)].join(', ')} лечит${healed>1?'т':''} тёмный алтарь: +${healed} ♥ (${so.hp} из ${so.hpMax}).`);toast(`💚 Алтарь исцелён: +${healed} ♥ (${so.hp}/${so.hpMax})`,2200);boardDirty=true;boardFull=true;render();}}
      sc.wacc=(sc.wacc||0)+DST_MUL;const w=Math.floor(sc.wacc+1e-9);sc.wacc-=w;   // t257: 1 → 1,15 призыва за раунд (+15%)
      for(let i=0;i<w;i++){const hl=ALT_HEALERS();sc.wn=(sc.wn||0)+1;const s=scnSpawn(roomFree(sc.at[0],sc.at[1],false),null,true,DST_CAP(),sc.wn%3===0&&hl.length?hl[Math.floor(RNG()*hl.length)]:null);
        if(s){addLog(`Злодей призывает к тёмному алтарю: ${MONSTERS[s[2]].n}.`);lookCell(s[0],s[1],1800);render();await wait(500);}else break;}}}
    if(sc.id==='hold'&&sc.at){const [cr,cc]=sc.at,h=S.players.find(q=>alive(q)&&q.r===cr&&q.c===cc);
      if(h){const i=S.players.indexOf(h),hurt=h.hp<(sc.hp[i]??h.hp);
        if(!hurt||roleB(h,'warrior')){sc.prog++;addLog(`${h.name} держит круг ритуала: ${sc.prog} из ${sc.need}.`);}
        else addLog(`${h.name} ранен на круге — этот раунд ритуал не засчитал.`);}
      else if(sc.prog>0){sc.prog=0;sc.fails++;addLog(`Круг опустел — ритуал прерван (${sc.fails} из 3) и начнётся заново.`);toast(`Ритуал прерван! (${sc.fails}/3)`,2400);}
      if(sc.prog>=sc.need)scnDone();
      else if(sc.fails>=3)scnFail('ритуал прерван 3 раза');
      else if(sc.prog>0&&RNG()<.5){const s=scnSpawn(roomFree(cr,cc,true).filter(([a,b])=>isGate(a,b)),null,true);if(s){addLog(`На шум ритуала приходит ${MONSTERS[s[2]].n}.`);render();}}}
    if(sc.id==='nests'){for(const [r,c] of scnCells('nest')){if(RNG()<.3){const s=scnSpawn(roomFree(r,c,false).filter(([a,b])=>cheb(a,b,r,c)<=2),null,false);
        if(s){addLog(`Из гнезда выползает ${MONSTERS[s[2]].n}.`);render();}}}
      if(scnHpShare()<.5)scnFail('отряд потерял больше половины здоровья');}
    if(sc.id==='escape'||sc.id==='artifact'){for(const [r,c] of scnCells('artifact')){const so=cell(r,c).so;
      if(sc.id==='escape'&&so.dropT!=null&&sc.t-so.dropT>=2){cell(r,c).so=null;scnFail('артефакт потерян');}}}
    if(sc.id==='raid'&&sc.taken&&RNG()<.6){
      const ks=Object.keys(S.rooms||{}).filter(k=>{const [R,Cc]=k.split(',').map(Number);return !(R===startRoomI()&&Cc===startRoomI());});
      if(ks.length){const [R,Cc]=ks[rnd(ks.length)].split(',').map(Number);const sp=roomCells(R,Cc).filter(([a,b])=>scnFreeCell(a,b));
        const s=scnSpawn(sp,'raid',true,6+S.depth);if(s){addLog(`⚑ Погоня! На перехват выходит ${MONSTERS[s[2]].n}.`);render();}}
    }
    if(sc.id==='rifts'&&sc.t>0&&sc.t%2===0){
      const openR=scnCells('circle').filter(([r,c])=>cell(r,c).so&&cell(r,c).so.rift);
      if(openR.length){
        const [rr,rc]=openR[rnd(openR.length)];
        const nearH=S.players.find(q=>alive(q)&&cheb(q.r,q.c,rr,rc)<=2);
        if(nearH){nearH.jinxTurn=1;addLog(`🌀 Разлом обдаёт ${nearH.name} тёмной волной (следующая проверка ослаблена)!`);toast(`🌀 Разлом проклял ${nearH.name}!`,2000);}
        else{const s=scnSpawn(roomFree(rr,rc,false),null,true,5+S.depth);if(s){addLog(`🌀 Из разлома вырывается ${MONSTERS[s[2]].n}!`);render();}}
      }
    }
  }
  if(!S.scnFail&&!sc.done)scnCheck();
  if(!S.scnFail&&!sc.done&&sc.lim&&sc.t>=sc.lim)scnFail(T.lose==='не успели за отведённые раунды'||T.lose==='время вышло'?`не успели за ${sc.lim} ${plural(sc.lim,'раунд','раунда','раундов')}`:`прошло ${sc.lim} ${plural(sc.lim,'раунд','раунда','раундов')}`);
  if(scnMovesTraps())scnTrapsMove();
  S.players.forEach((q,i)=>{sc.hp[i]=q.hp;});
  boardDirty=true;render();}
// подвижные ловушки: скрытая (ещё не замеченная) ловушка переползает на соседнюю свободную клетку своего зала
function scnTrapsMove(){for(const key of Object.keys(S.rooms)){const [R,Cc]=key.split(',').map(Number);
  for(const [r,c] of roomCells(R,Cc)){const x=cell(r,c);if(x.ev!=='trap'||x.visited||x.moved===S.scn.t)continue;if(RNG()>=.5)continue;
    const nb=[];for(const d of ['U','R','D','L']){if(!passOpen(r,c,d))continue;const a=r+D[d][0],b=c+D[d][1];if(Math.floor(a/RS)===R&&Math.floor(b/RS)===Cc&&scnFreeCell(a,b))nb.push([a,b]);}
    if(!nb.length)continue;const [a,b]=nb[Math.floor(RNG()*nb.length)],t=cell(a,b);
    Object.assign(t,{ev:'trap',trap:x.trap??null,visited:false,moved:S.scn.t});Object.assign(x,{ev:null,trap:null});}}
  boardDirty=true;prisTrapFix();}   // t207
// множители фазы злодеяния: гнёзда, артефакт у отряда
function scnSpawnAdj(){const sc=S.scn;let add=0,mul=1,cap=0;if(!COOP()||!sc)return {add,mul,cap};
  if(sc.id==='nests'&&!sc.done)mul=Math.max(0,3-sc.got)/3;
  if((sc.id==='artifact'||sc.id==='escape'||sc.id==='raid')&&S.players.some(q=>q.art)){add=sc.id==='escape'?.2:.15;cap=1;}
  if(sc.id==='escort'&&!sc.done)add=.1;
  return {add,mul,cap};}
// действия сценария рядом с героем (та же клетка или соседняя в том же зале)
function scnActs(p){const sc=S.scn,out=[];if(!COOP()||!sc||!p||!alive(p)||!p.ap||p.r==null)return out;
  const seenAlt=new Set();
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){let r=p.r+dr,c=p.c+dc;if(!inB(r,c)||!nearP(p,r,c))continue;let so=cell(r,c).so;if(!so)continue;
    if(so.k==='altarpart'){[r,c]=so.ref;so=cell(r,c).so;if(!so||seenAlt.has(r+','+c))continue;seenAlt.add(r+','+c);}   // t191: рядом с любой клеткой алтаря 2×2 — действия над алтарём
    const A=(a,cost,q,sub)=>out.push({a,cost,q,sub,r,c,d:{k:'scn',a,r,c}});
    if(sc.done)continue;
    if(so.k==='lever'&&!so.on)A('lever','act','Опустить рычаг?',`Сила, сложность 9${roleB(p,'warrior')?' · воин +1':''} · действие`);
    if(so.k==='prisoner'&&!so.free)A('free','act','Снять кандалы с пленника?',`Ловкость, сложность 11${roleB(p,'priest')?' · жрец +1':''} · действие`);
    if(so.k==='altar'&&!so.good){A('ritual','act','Провести ритуал у алтаря?',`Разум, сложность 12${roleB(p,'mage')?' · маг +1':''} · успех −1 ♥ алтарю · ${so.hp}/${so.hpMax} · действие`);
      A('strike','atk','Ударить тёмный алтарь?',`Сила, сложность 10 · успех −1 ♥ · ${so.hp}/${so.hpMax} ♥${roleB(p,'mage')?' · маг +1':''} · атака`);}
    if(so.k==='nest')A('strike','atk','Разорить гнездо?',`Сила, сложность 10 · ${so.hp}/${so.hpMax} ♥ · атака`);
    if(so.k==='cache'&&!so.open)A('cache','act',so.lootOnly?'Открыть особый тайник?':'Открыть тайник?',so.lootOnly?'Цель заказа: собрать 3 тайника · действие':'Может быть, артефакт здесь · действие');
    if(so.k==='pedestal'&&so.art){const lv=so.raid||scnCells('lever').some(([a,b])=>cell(a,b).so.on);if(lv)A('take','act',so.raid?'Забрать реликвию?':'Взять артефакт?',so.raid?'После взятия пойдут подкрепления — бегите ко входу · действие':'За ним бросится страж · действие');}
    if(so.k==='circle'&&so.rift){const rdc=S.depth>=7?12:11;A('riftInt','act','Закрыть разлом (Разум)?',`Разум, сложность ${rdc}${roleB(p,'mage')?' · маг +1':''} · действие`);A('riftDex','act','Перерезать узлы разлома (Ловкость)?',`Ловкость, сложность ${rdc}${roleB(p,'scout')?' · разведчик +1':''} · действие`);}}
  if(sc.curse&&!sc.uncursed&&!p.ritual&&RITUAL_CLS.includes(p.cls)&&roomAt(p.r,p.c)===S.rooms[sc.curse])out.push({a:'uncurse',cost:'act',q:'Начать ритуал снятия проклятия?',sub:`${p.cls==='mage'?'Чародейка':'Ведунья'} пропустит ${RITUAL_T} хода — и проклятие спадёт · действие`,r:p.r,c:p.c,d:{k:'scn',a:'uncurse',r:p.r,c:p.c}});   // t203
  {const rm=roomAt(p.r,p.c);if(sc.id==='cursedHalls'&&!sc.done&&rm&&rm.cursed&&!rm.ritualActive&&(p.cls==='seer'||p.cls==='mage'))out.push({a:'cursedRitual',cost:'act',q:'Начать обряд очищения зала?',sub:'3 хода · по углам появляется нежить; атака по вам сбросит обряд до 0 · действие',r:p.r,c:p.c,d:{k:'scn',a:'cursedRitual',r:p.r,c:p.c}});}
  return out.filter(a=>a.cost==='atk'?p.ap.atk>0:p.ap.act>0);}
async function scnDo(p,a){const sc=S.scn,x=cell(a.r,a.c),so=x.so;
  const roll=(st,dc,role,title,text,res)=>modal({icon:SCN[sc.id].ic,tone:'gold',title,sub:`${a.cost==='atk'?'Атака':'Действие'} · ${p.name}`,text,
    roll:{st,pl:p,dc,bonus:(role?roleB(p,role):0)+curseB(p)+(a.cost==='atk'?scnAtkB(p):0),bonusText:[role&&roleB(p,role)?ROLE_N[role]+' +1':'',curseB(p)?penLabel(p):'',a.cost==='atk'&&scnAtkB(p)?'проклятый зал −1':''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:res}});
  if(a.a==='lever')await roll('str',9,'warrior','Рычаг','Ржавый рычаг поддаётся с трудом. Без героя рядом он через 2 раунда вернётся на место.',(r,win)=>{
    if(!win){addLog(`${p.name} тянет рычаг — заело.`);return 'Рычаг заело. Попробуй в следующем ходу.';}
    so.on=1;so.t=S.players.filter(alive).length<2?5:2;sfx('lever');boardDirty=true;boardFull=true;
    const n=scnCells('lever').filter(([a2,b2])=>cell(a2,b2).so.on).length;addLog(`${p.name} опускает рычаг (${so.esc?'хранилище открыто':n+' из 2'}).`);
    return so.esc?'Где-то с грохотом открылось хранилище артефакта.':`Рычаг опущен: ${n} из 2.${n<2?' Второй — в другом конце уровня. Не отходи, пока его не опустят!':''}`;});
  else if(a.a==='free')await roll('dex',11,'priest','Кандалы пленника','Старый замок на кандалах. Пленник едва держится на ногах.',(r,win)=>{
    if(!win){addLog(`${p.name} возится с кандалами — не выходит.`);return 'Замок не поддался.';}
    if(so.fake){const hp=monHp(9)+1;x.so=null;Object.assign(x,{ev:'monster',mon:9,tag:'fake',hp,hpMax:hp,awake:true,visited:false,from:null});sc.fakeOn=1;sc.at=null;sfx('monster');boardDirty=true;boardFull=true;
      addLog('Пленник оказался вампиром в чужом обличье!');return 'Кандалы падают — и «пленник» скалит клыки! Это вампир. Убейте самозванца, чтобы открыть лестницу.';}
    so.free=1;{const pp=prisPath(a.r,a.c);sc.pd0=pp?pp.dist:null;}sfx('shacklesBreak');boardDirty=true;boardFull=true;addLog(`${p.name} освобождает пленника. Ведите его ко входу!`);return 'Пленник свободен и пойдёт за ближайшим героем. Доведите его до входного зала.';});
  else if(a.a==='strike'){faceHero(p,a.r,a.c);const isA=so.k==='altar',role=isA?'mage':null;
    await roll('str',10+scnK(),role,isA?'Тёмный алтарь':'Гнездо',isA?'Бей в трещины камня. Любой успех: −1 ♥ алтарю (маг +1 к броску).':'Разорить кладку яиц. Успех: −2 ♥ гнезду, 20 — сразу.',(r,win)=>{
      if(!win)return 'Удар соскользнул.';const dmg=isA?1:(r===20?so.hp:2);   // t257: тёмный алтарь — любой успех −1 ♥
      so.hp=Math.max(0,so.hp-dmg);sfx('sword');boardDirty=true;boardFull=true;
      if(so.hp>0){addLog(`${p.name} бьёт: ${scnName(so)} −${dmg} ♥ (${so.hp}/${so.hpMax}).`);return `−${dmg} ♥. Осталось ${so.hp} из ${so.hpMax}.`;}
      if(!isA){x.so=null;sc.got++;addLog(`${p.name} разоряет гнездо (${sc.got} из 3).`);return `Гнездо разорено: ${sc.got} из 3.`;}
      addLog(`${p.name} раскалывает тёмный алтарь!`);return 'Алтарь раскололся!';});}
  else if(a.a==='ritual')await roll('int',12+scnK(),'mage','Ритуал у алтаря','Слова очищения, по одному слогу за раз. Любой успех: −1 ♥ алтарю.',(r,win)=>{
    if(!win)return 'Слова сбились — алтарь устоял.';so.hp=Math.max(0,so.hp-1);sfx('ritual');boardDirty=true;boardFull=true;
    if(so.hp>0){addLog(`${p.name} читает слова очищения: тёмный алтарь −1 ♥ (${so.hp}/${so.hpMax}).`);return `Алтарь −1 ♥. Осталось ${so.hp} из ${so.hpMax}.`;}
    addLog(`${p.name} очищает тёмный алтарь — он рассыпается!`);return 'Алтарь рассыпался!';});
  else if(a.a==='cursedRitual'){const rm=roomAt(p.r,p.c);if(rm&&rm.cursed&&!rm.ritualActive){rm.ritualActive=true;rm.ritualBy=S.players.indexOf(p);rm.cursedProg=0;p.cursedRitual=rkey(Math.floor(p.r/RS),Math.floor(p.c/RS));sfx('ritual');boardDirty=true;boardFull=true;render();
    addLog(`🩸 ${p.name} начинает обряд очищения проклятого зала (0/3)!`);toast(`🩸 ${p.name}: обряд очищения (0/3)`,2600);
    await modal({icon:'🩸',tone:'fire',title:'Обряд очищения зала',sub:`${p.cls==='mage'?'Чародейка':'Ведунья'} · ${p.name}`,text:`${p.name} начинает 3-ходовый обряд снятия проклятия с зала 4×4.\n\nКаждый ход с углов зала будут появляться скелеты, зомби и призраки. Защищайте заклинателя: если его атакуют, обряд сбросится до 0!`});}}
  else if(a.a==='uncurse'){p.ritual={room:sc.curse,hp:p.hp};p.stun=(p.stun||0)+RITUAL_T;sfx('ritual');boardDirty=true;render();   // t203/t284: ритуал — 2 пропущенных хода
    addLog(`${p.name} начинает ритуал снятия проклятия: ${RITUAL_T} хода пропуска.`);toast(`${p.name}: ритуал снятия проклятия (${RITUAL_T} хода)`,2600);
    await modal({icon:'☍',tone:'gold',title:'Ритуал снятия проклятия',sub:`${p.cls==='mage'?'Чародейка':'Ведунья'} · ${p.name}`,text:`${p.name} чертит круг и начинает читать очищающие слова. Следующие ${RITUAL_T} хода героиня пропускает — после них проклятие спадёт с зала.\n\nЕсли героиню ранят во время ритуала (она потеряет сердце), ритуал прервётся — его можно начать заново.`});}
  else if(a.a==='cache'){so.open=1;boardDirty=true;boardFull=true;
    if(S&&S.tavern&&S.tavern.tr)S.tavern.tr.chests++;
    if(so.lootOnly){sc.got++;const g=tvLootGold(between([60,100]));p.gold+=g;sfx('searchOk');addLog(`${p.name} вскрывает особый тайник (${sc.got}/${sc.need}): +${g} золотых.`);
      await modal({icon:'💎',tone:'good',title:`Тайник (${sc.got}/${sc.need})`,sub:p.name,text:`В тайнике найдены припасы и +${g} золотых.`});}
    else if(so.art){so.art=0;p.art=1;sfx('amulet');addLog(`${p.name} находит артефакт! Несите его ко входу.`);
      await modal({icon:'✦',tone:'good',title:'Артефакт!',sub:p.name,text:'В тайнике — древний артефакт. Несите его в центральный зал, к выходу. Пока он у отряда, злодей сильнее.'});}
    else{const t=scnCells('cache').find(([r,c])=>cell(r,c).so.art);let hint='Пусто. Нужный тайник — в зале, который ещё не открыт.';
      if(t){cell(t[0],t[1]).so.hint=1;const dr=t[0]-a.r,dc=t[1]-a.c;hint=`Пусто, но на стенке нацарапан знак: артефакт — ${Math.abs(dr)>Math.abs(dc)?(dr<0?'на севере':'на юге'):(dc<0?'на западе':'на востоке')}. Нужный тайник теперь светится.`;}
      addLog(`${p.name} открывает тайник: пусто.`);await modal({icon:'?',tone:'line',title:'Тайник пуст',sub:p.name,text:hint});}}
  else if(a.a==='riftInt'||a.a==='riftDex'){faceHero(p,a.r,a.c);const isInt=a.a==='riftInt',rdc=S.depth>=7?12:11;
    await roll(isInt?'int':'dex',rdc,isInt?'mage':'scout','Закрытие разлома',isInt?'Сплетаешь контрзаклинание, чтобы схлопнуть проклятый разлом.':'Ловко рассекаешь силовые узлы разлома.',(r,win)=>{
      if(!win)return 'Разлом устоял — энергия отбросила тебя назад.';
      x.so=null;sc.got++;sfx('ritual');boardDirty=true;boardFull=true;
      addLog(`🌀 ${p.name} закрывает разлом (${sc.got}/${sc.need})!`);
      return `Разлом закрыт (${sc.got} из ${sc.need})!`;});}
  else if(a.a==='take'){so.art=0;p.art=1;sc.taken=1;sfx('amulet');boardDirty=true;boardFull=true;
    const s=scnSpawn(roomFree(a.r,a.c,false).filter(([r2,c2])=>cheb(r2,c2,a.r,a.c)>=2),'guard',true);
    addLog(`${p.name} берёт артефакт!${s?` За ним бросается страж: ${MONSTERS[s[2]].n}.`:''}`);
    await modal({icon:'⚑',tone:'fire',title:'Артефакт взят',sub:p.name,text:`Хранилище дрожит.${s?` Страж — ${MONSTERS[s[2]].n} — бросается в погоню!`:''} Бегите ко входу.`});}
  boardDirty=true;scnCheck();}
// шаг героя: подобрать упавший артефакт, войти в проклятый зал, разведчик видит тайник с артефактом
function scnStep(p){const sc=S.scn;if(!COOP()||!sc||!alive(p))return;const x=cell(p.r,p.c);
  if(x.so&&x.so.k==='artifact'){x.so=null;p.art=1;sfx('amulet');addLog(`${p.name} подбирает артефакт.`);toast(`${p.name} подобрал артефакт!`,2200);boardDirty=true;boardFull=true;}
  if(sc.curse&&!sc.uncursed&&!sc.curseSeen&&roomAt(p.r,p.c)===S.rooms[sc.curse]){sc.curseSeen=1;addLog('Проклятый зал: здесь −1 к атаке. Снять проклятие могут только Чародейка и Ведунья (ритуал — 2 пропущенных хода).');toast('Проклятый зал: −1 к атаке. Снять проклятие могут Чародейка и Ведунья.',3200);}
  if(sc.id==='artifact'&&roleB(p,'scout')){const rm=roomAt(p.r,p.c);for(const [r,c] of scnCells('cache')){const so=cell(r,c).so;if(so.art&&!so.hint&&roomAt(r,c)===rm){so.hint=1;boardDirty=true;boardFull=true;addLog(`${p.name} (разведчик) замечает: артефакт — в этом тайнике!`);}}}
  scnCheck();}
async function scnHole(p){addLog(`${p.name} ныряет в лаз — отряд съезжает вниз, обдирая бока.`);
  S.players.forEach(q=>{if(alive(q)&&(q.hp>1||(ensureArm(q),q.arm>0)))damageHero(q,1);});toast('Лаз вниз: каждый герой теряет 1 ♥ (или единицу брони)',2400);await descend(p);}
// подсказки для ИИ: куда идти (несколько клеток — к ближайшей)
function scnGoals(p){const sc=S.scn,out=[];if(!COOP()||!sc)return null;
  const home=sc.home||[startRoomI()*RS+1,startRoomI()*RS+1];
  if(!sc.done){const C=k=>scnCells(k);
    if(sc.id==='levers'||sc.id==='escape'){const lv=C('lever');
      if(sc.id==='levers'){const on=lv.filter(([r,c])=>cell(r,c).so.on),off=lv.filter(([r,c])=>!cell(r,c).so.on);
        for(const [r,c] of on){const near=S.players.filter(q=>alive(q)&&cheb(q.r,q.c,r,c)<=1&&roomAt(q.r,q.c)===roomAt(r,c));if(near.length===1&&near[0]===p&&off.length)return [[p.r,p.c]];}
        if(off.length&&lv.length>=2)return off;
        if(off.length&&!on.length)out.push(...off);}
      else{const carrier=S.players.find(q=>q.art&&alive(q));
        if(p.art)return [home];
        const dropped=C('artifact');if(dropped.length)return dropped;
        if(carrier)return [home];
        if(lv.length&&!lv.some(([r,c])=>cell(r,c).so.on))out.push(...lv);
        else{const pd=C('pedestal').filter(([r,c])=>cell(r,c).so.art);if(pd.length)return pd;}}}
    else if(sc.id==='prisoner'){if(sc.fakeOn){const f=C('fake');if(f.length)return f;}
      else if(sc.at){const so=cell(sc.at[0],sc.at[1]).so;if(so&&so.free&&p&&p.carry)return [home];if(so&&so.free){if(!(p&&p.r!=null&&cheb(p.r,p.c,sc.at[0],sc.at[1])<=PRIS_ESC))return [sc.at];const pr=prisPath(sc.at[0],sc.at[1]),ah=pr&&pr.route?pr.route[Math.min(2,pr.route.length-1)]:home;return [ah];}if(so)return [sc.at];}}
    else if(sc.id==='defend'||sc.id==='destroy'||sc.id==='hold'){if(sc.at)return [sc.at];}
    else if(sc.id==='artifact'){if(p.art)return [home];const dr=C('artifact');if(dr.length)return dr;if(S.players.some(q=>q.art&&alive(q)))return [home];
      const cs=C('cache').filter(([r,c])=>!cell(r,c).so.open),hi=cs.filter(([r,c])=>cell(r,c).so.hint);if(hi.length)return hi;out.push(...cs);}
    else if(sc.id==='escort'){if(S.stairs){const so=sc.at&&cell(sc.at[0],sc.at[1]).so;return [S.stairs];}}
    else if(sc.id==='nests')out.push(...C('nest'));
    else if(sc.id==='caches')out.push(...C('cache').filter(([r,c])=>!cell(r,c).so.open));
    else if(sc.id==='boss'){const b=bossAlive();if(b)return [b];}
    else if(sc.id==='raid'){if(p.art)return [home];const dr=C('artifact');if(dr.length)return dr;if(S.players.some(q=>q.art&&alive(q)))return [home];const pd=C('pedestal').filter(([r,c])=>cell(r,c).so.art);if(pd.length)return pd;}
    else if(sc.id==='rifts')out.push(...C('circle').filter(([r,c])=>cell(r,c).so&&cell(r,c).so.rift));
    else if(sc.id==='hunt'){const e=C('elite');if(e.length)return e;}
    else if(sc.id==='scout'&&Array.isArray(sc.scoutPlan)){   // t325: к страже открытой незачищенной особой комнаты, иначе — к проходам в особые комнаты
      const live=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.ev==='monster'&&x.scoutRoom&&sc.scoutPlan.includes(x.scoutRoom))live.push([r,c]);}
      if(live.length)return live;
      const doors=[];
      for(const key of Object.keys(S.rooms)){const [R,Cc]=key.split(',').map(Number);
        for(const d of S.rooms[key].exits){const nk=rkey(R+RDIR[d][0],Cc+RDIR[d][1]);if(sc.scoutPlan.includes(nk)&&!S.rooms[nk])doors.push(roomGate(R,Cc,d));}}
      const open=doors.filter(([r,c])=>{const dd=null;void dd;return true;});
      if(open.length){const keys=sc.scoutKeys||0,anyOpen=!(sc.openedSpecial>0)||keys>0;
        if(anyOpen)return open;
        // ключа нет — сначала добить стражу (если она есть) или искать; идём к проходам в обычные залы, но и к особым дверям как ориентир
        return open;}
    }
    else if(sc.id==='cursedHalls'){for(const k of Object.keys(S.rooms||{})){const rm=S.rooms[k];if(rm&&rm.cursed){const [R,Cc]=k.split(',').map(Number);out.push([R*RS+1,Cc*RS+1]);}}}
    if(out.length)return out;}
  else{const b=bossAlive();if(b)return [b];if(S.exitOpen&&S.stairs)return [S.stairs];const h=scnCells('hole');if(h.length)return h;if(S.stairs)return [S.stairs];}   // t177: босс ходит — ИИ идёт к нему; лестница — только после его смерти
  // разведка: проходы в ещё не открытые залы
  for(const key of Object.keys(S.rooms)){const [R,Cc]=key.split(',').map(Number);
    for(const d of S.rooms[key].exits){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(isLevF(R2,C2)&&levF().up)continue;if(roomIn(R2,C2)&&!S.rooms[rkey(R2,C2)])out.push(roomGate(R,Cc,d));}}   // t180: за поднятой колонной — не идти
  return out.length?out:null;}
function scnGoalMap(p){const g=scnGoals(p);if(!g)return null;
  const dist=new Map(),q=[];for(const [r,c] of g){const k=r*N+c;if(!dist.has(k)){dist.set(k,0);q.push([r,c]);}}
  for(let i=0;i<q.length;i++){const [a,b]=q[i],d0=dist.get(a*N+b);
    for(const dd of ['U','R','D','L']){if(!passOpen(a,b,dd))continue;const a2=a+D[dd][0],b2=b+D[dd][1],k2=a2*N+b2;if(dist.has(k2)||cell(a2,b2).block)continue;dist.set(k2,d0+1);q.push([a2,b2]);}}
  return dist;}
// ИИ «Спуска»: рядом враг и есть атака — бьёт самого слабого; иначе шаг к ближайшей цели (BFS), у цели — стоит.
// undefined — подсказок нет, решает обычный выбор. Случайность — 1 RNG() на вариант, как в обычном выборе.
function cpuDescChoose(me,o){
  const foes=o.filter(q=>isFoe(cell(q.r,q.c)));
  if(foes.length&&me.ap&&me.ap.atk>0&&(me.hp>=2||!(me.potions>0)||foes.length===o.length)){foes.sort((a,b)=>(cell(a.r,a.c).hp??99)-(cell(b.r,b.c).hp??99));return foes[0];}
  const G=scnGoalMap(me);if(!G)return undefined;
  const opts=o.filter(q=>!isFoe(cell(q.r,q.c)));if(!opts.length)return null;
  const here=G.get(K(me.r,me.c))??99,seen=q=>me.seen?(me.seen.get(K(q.r,q.c))||0):0;
  const sc=opts.map(q=>{const d=G.get(K(q.r,q.c))??99,x=cell(q.r,q.c);return {q,d,v:d*3+seen(q)*.8+(q.back?.5:0)+(x.ev==='trap'&&x.visited?4:0)+RNG()};});
  if(here===99&&sc.every(z=>z.d===99))return undefined;
  sc.sort((a,b)=>a.v-b.v);
  if(here<=1&&sc[0].d>=here)return null;   // уже у цели — стоять (держать рычаг, круг, алтарь)
  return sc[0].q;}
// строка цели в верхнем блоке (HUD)
function scnProg(){const sc=S.scn;   // t177: строка прогресса — и в HUD, и в окне «!»
  let pr='';
  if(sc.done)pr=S.exitOpen?'✓ · босс повержен · к лестнице!':(()=>{const b=bossAlive();if(b){const x=cell(b[0],b[1]);return `✓ · босс ${bossOf(x).n} ${x.hp}/${x.hpMax}♥`;}return S.stairs?'✓ · к логову босса':'✓ · ищите логово босса';})()+(scnCells('hole').length&&!S.exitOpen?' · лаз ⇣':'');   // t177
  else{const lv=()=>scnCells('lever').filter(([r,c])=>cell(r,c).so.on).length;
    pr={clear:()=>`монстры ${Math.min((S.kills||0)-(sc.k0||0),sc.need)}/${sc.need}`,
      scout:()=>Array.isArray(sc.scoutPlan)?`особые комнаты ${Math.min(sc.got||0,sc.need)}/${sc.need} · 🗝 ключ: ${sc.scoutKeys||0}`:`залы ${Math.min(Object.keys(S.rooms||{}).length,sc.need)}/${sc.need}`,
      caches:()=>`тайники ${sc.got}/${sc.need}`,
      boss:()=>{const b=bossAlive();if(b){const x=cell(b[0],b[1]);return `главарь ${bossOf(x).n} ${x.hp}/${x.hpMax}♥`;}return sc.bossPlaced?'главарь повержен!':'найти логово главаря';},
      raid:()=>S.players.some(q=>q.art)?'реликвия → ко входу!':'забрать реликвию',
      rifts:()=>`разломы ${sc.got}/${sc.need}`,levers:()=>`рычаги ${lv()}/${Math.max(2,scnCells('lever').length)}${levF()?` · колонна ${levF().up?'поднята':'опущена ✓'}`:''}`,prisoner:()=>sc.fakeOn?'убить самозванца':sc.at&&cell(sc.at[0],sc.at[1]).so&&cell(sc.at[0],sc.at[1]).so.free?(()=>{const so=cell(sc.at[0],sc.at[1]).so;return `пленник ${so.hp}♥ → точка${sc.pdist!=null?' · '+sc.pdist+' кл.':''} · ${so.fade?'исчезает':so.blk?'путь перекрыт':!prisEscorted(sc.at[0],sc.at[1])?'ждёт героев (≤3 кл.)':so.rest>0?'отдых: ещё '+so.rest+' '+plural(so.rest,'раунд','раунда','раундов'):'шаг в конце раунда'}`;})():'найти пленника',
      defend:()=>{const so=sc.at&&cell(sc.at[0],sc.at[1]).so;return `алтарь ${so?so.hp:0}/${so?so.hpMax:0}♥ · ${Math.min(sc.t,sc.need)}/${sc.need}`;},
      destroy:()=>{const so=sc.at&&cell(sc.at[0],sc.at[1]).so;return so?`тёмный алтарь ${so.hp}/${so.hpMax}♥`:'найти алтарь';},
      hold:()=>sc.at?`круг ${sc.prog}/${sc.need} · срывов ${sc.fails}/3`:'найти круг',
      artifact:()=>S.players.some(q=>q.art)?'артефакт → вход':`тайники ${scnCells('cache').filter(([r,c])=>cell(r,c).so.open).length}/4`,
      escort:()=>{const so=sc.at&&cell(sc.at[0],sc.at[1]).so;return `паломник ${so?so.hp:0}♥ → лестница`;},
      nests:()=>`гнёзда ${sc.got}/3`,hunt:()=>scnCells('elite').length?'элита уходит!':sc.eliteSeen?'':'найти элиту',
      escape:()=>S.players.some(q=>q.art)?'артефакт → вход':scnCells('lever').some(([r,c])=>cell(r,c).so.on)?'взять артефакт':'найти рычаг',
      cursedHalls:()=>{const act=Object.values(S.rooms||{}).find(rm=>rm&&rm.cursed&&rm.ritualActive);return `залы ${sc.cleansed||0}/${sc.need||2}${act?` · обряд ${act.cursedProg||0}/3`:''}`;}}[sc.id]();
    if(sc.lim)pr+=` · раунд ${Math.min(sc.lim,sc.t+1)}/${sc.lim}`;}
  return pr;}
function scnHud(){const sc=S.scn,T=SCN[sc.id],mod=scnMod(),pr=scnProg();
  if(S.tavern&&S.tvFree)return `<b>✓ Заказ выполнен</b><span>🪙 ${S.players.reduce((a,q)=>a+(q.gold||0),0)}</span>`;   // t314: возврат — круглая кнопка img/btn-tavern.webp над ОД
  return `<i>${T.ic}</i><b>${S.depth} · ${T.n}</b><span>${pr}${mod&&mod.id!=='none'?` · ${mod.ic}`:''}</span>`;}
// t177: задание этажа — окно в начале этажа («Начать») и по кнопке «!» (с прогрессом)
function scnTaskText(prog){const sc=S.scn,T=SCN[sc.id],mod=scnMod(),L=[];
  // t243: короткий брифинг — суть в 3 строки
  L.push(T.feat);
  L.push(`Провал: ${T.lose}.${sc.lim?` Лимит: ${sc.lim} ${plural(sc.lim,'раунд','раунда','раундов')}.`:''}`);
  if(S.tavern&&S.tavern.order){
    const o=S.tavern.order;
    if(o.pack)L.push(`Стая: ${o.pack.ic} ${o.pack.n}.`);
    if(o.bonus)L.push(`Доп. цель (+30% 🪙): ${o.bonus.ic} ${o.bonus.n} — ${o.bonus.d}.`);
  }else L.push(`d6: ${mod.ic} ${mod.n}${mod.id!=='none'?' — '+mod.d:''}. Потом — босс у логова.`);
  if(prog){const b=bossAlive(),bx=b&&cell(b[0],b[1]);
    L.push('','— Прогресс —');
    L.push(`• Цель: ${sc.done?'выполнена ✓':scnProg()||'в процессе'}`);
    if(levF())L.push(`• Колонна у прохода в логово: ${levF().up?'поднята — проход закрыт':'опущена — проход открыт ✓'}`);   // t180
    if(sc.lim)L.push(`• Раунд: ${Math.min(sc.lim,sc.t+1)} из ${sc.lim}`);else L.push(`• Раунд: ${sc.t+1}`);
    L.push(`• Босс: ${S.exitOpen?'повержен ✓':bx?`${bossOf(bx).n} — ${bx.hp} из ${bx.hpMax} ♥${bx.awake?', идёт на отряд':', ждёт в логове'}`:sc.done?(S.stairs?'появится у логова':'логово ещё не найдено'):'появится после цели уровня'}`);
    L.push(`• Выход: ${S.exitOpen?'лестница вниз открыта ⇣':'закрыт'}${mod.id==='hole'?` · лаз: ${scnCells('hole').length?(sc.done?'открыт ⇣':'найден, откроется после цели'):'не найден'}`:''}`);
    if(S.scnFail)L.push(`• Провал: ${S.scnFail}`);}
  return L.join('\n');}
function scnTask(start){if(!S||!S.scn)return Promise.resolve();const T=SCN[S.scn.id];
  const hold=start&&!S.online;if(hold)TASK_HOLD=true;
  // t249: для тестов — в окне задания этажа выпадающий список «другое задание» (только без сети, до первого хода этажа)
  const testPick=start&&!S.online&&COOP();   // t253: на брифинге любого этажа Спуска (без сети), не только до первого раунда
  return modal({local:true,icon:T.ic,tone:'gold',title:`Уровень ${S.depth}: ${T.n}`,sub:start?'Задание этажа':`Задание и прогресс${S.scn.done?' · цель выполнена ✓':''}`,text:scnTaskText(!start),
    buttons:[{label:start?'Начать':'Понятно',cls:'primary',value:true},...(testPick?[{label:'🧪 Другое задание (тест)',value:'pick'}]:[])]}).then(async v=>{
      if(v!=='pick')return;
      const id=await scnTestPicker();if(!id||id===S.scn.id)return scnTask(true);
      scnTestApply(id);return scnTask(true);}).finally(()=>{if(hold)TASK_HOLD=false;});}
// t249: тестовый выбор задания этажа — выпадающий список (нативный select: на iPhone открывается системным списком)
function scnTestPicker(){
  const opts=Object.keys(SCN).map(k=>`<option value="${k}"${k===S.scn.id?' selected':''}>${SCN[k].ic} ${esc(SCN[k].n)}</option>`).join('');
  return new Promise(res=>{
    modal({local:true,onlyBtn:false,icon:'🧪',tone:'gold',title:'Задание для теста',sub:'Этаж будет построен заново',
      html:`<label class="tsel"><span>Задание этажа</span><select id="tsel" aria-label="Задание этажа">${opts}</select></label>`,
      buttons:[{label:'Применить',cls:'primary',onClick:()=>{const v=($('tsel')||{}).value;MODAL&&MODAL.close();res(v);}},{label:'Назад',cls:'mback',value:null}]}).then(v=>{if(v===null)res(null);});});}
function scnTestApply(id){
  const cyc=Math.floor((S.depth-1)/10);S.scnPlan=S.scnPlan||{};S.scnPlan[cyc]=(S.scnPlan[cyc]||scnPlan()).slice();S.scnPlan[cyc][(S.depth-1)%10]=id;
  S.cells=Array.from({length:N},()=>Array.from({length:N},blank));S.met={};coopStart();
  addLog(`🧪 Тест: задание этажа заменено — «${SCN[id].n}».`);buildPills();boardDirty=true;boardFull=true;render();follow();}
function scnInfoText(){const sc=S.scn,T=SCN[sc.id],mod=scnMod();
  return `Уровень ${S.depth}: «${T.n}»${sc.done?' — выполнено ✓':''}.\n\nЦель: ${T.goal}.${sc.lim?` Лимит: ${sc.lim} ${plural(sc.lim,'раунд','раунда','раундов')} (идёт ${Math.min(sc.lim,sc.t+1)}-й).`:''}\nПровал: ${T.lose}.\n${T.feat}\n\nМодификатор d6: ${mod.ic} ${mod.n} — ${mod.d}.${sc.bonus?'\nНаграда за прошлый этаж без потерь: зелье и +2 раунда к лимиту.':''}${scnK()?`\nКруг ${Math.floor((S.depth-1)/10)+1}: монстры +${12*scnK()}% к здоровью и урону, лимиты короче.`:''}\n\nЛестница вниз открывается после цели уровня, у неё ждёт босс.`;}
function scnInfo(){if(!S||!S.scn)return;scnTask(false);}   // t177: то же окно, что и у кнопки «!»
// объявление цели в начале этажа: тост с модификатором d6 (только экран, на ход игры не влияет)
function scnAnnounce(){const sc=S.scn;if(!sc||sc.ann||S.phase==='intro')return;
  // t177: живой игрок за этим экраном — окно задания с «Начать» (без сети ИИ и монстры ждут); все ИИ / автотесты — только тост
  if(!window.TASK_AUTO&&!S.over&&S.players.some(q=>!q.cpu&&isLocal(q))){if(!$('modal').hidden)return;sc.ann=true;scnTask(true);return;}   // окно занято — покажем, когда закроется
  sc.ann=true;const T=SCN[sc.id],mod=scnMod();
  toast(`${T.ic} ${T.n}: ${T.goal.toLowerCase()}. d6 — ${mod.ic} ${mod.n}${mod.id!=='none'?': '+mod.d:''}.`,4200);}

/* ---------- t325: «Разведка» — особые комнаты, зачистка и Ключ исследования ----------
   На старте сценария на сетке этажа (7×7 залов) заранее размечаются sc.need особых комнат (sc.scoutPlan), стартовый зал — никогда.
   Чем сложнее заказ (ярус/глубина/число комнат), тем дальше особые комнаты друг от друга (мин. расстояние между ними 2 / 3 / 4)
   и тем больше стражи в них (2–3 / 3–4 / 4–6). Каждая особая комната — «тупик» с единственным входом от своего «родителя»;
   от стартового зала к родителю каждой особой комнаты проложен путь по обычным залам (sc.scoutEdges) — проходы этого пути
   прорубаются при генерации залов, поэтому все особые комнаты достижимы и нет тупиков без выхода.
   Первая открытая особая комната — вход свободен; остальные двери заперты особым замком: открывает только Ключ исследования
   (100%), обычные ключи и отмычки бессильны. Зал исследован, когда убиты все монстры, бывшие в нём при открытии (метка scoutRoom).
   За зачистку (кроме последней) выпадает Ключ исследования. */
const scoutOn=()=>!!(COOP()&&S.scn&&S.scn.id==='scout'&&Array.isArray(S.scn.scoutPlan));
const scoutIsPlan=k=>scoutOn()&&S.scn.scoutPlan.includes(k);
const scoutMD=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
const scoutDiff=()=>{const o=S.tavern&&S.tavern.order,sc=S.scn||{};
  let lv=Math.max(1,Math.min(3,(o&&(o.tier||o.stars))||1));
  const d=S.depth||1;if(d>=7)lv=Math.max(lv,3);else if(d>=4)lv=Math.max(lv,2);
  if((sc.need||0)>=7)lv=Math.max(lv,3);else if((sc.need||0)>=6)lv=Math.max(lv,2);
  return lv;};
function scoutPlanMake(){
  const sc=S.scn,m=startRoomI(),n=RNn(),need=Math.max(1,sc.need||5),lv=sc.scoutLv=scoutDiff();
  sc.scoutKeys=sc.scoutKeys||0;sc.openedSpecial=sc.openedSpecial||0;
  const all=[];for(let R=0;R<n;R++)for(let C=0;C<n;C++){const k=rkey(R,C);if(R===m&&C===m)continue;if(S.rooms[k]&&!sc.scoutLegacy)continue;all.push([R,C]);}
  const sh=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(RNG()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const want=lv>=3?4:lv===2?3:2;let pick=[],gap=want;
  for(let g=want;g>=1&&pick.length<need;g--){gap=g;pick=[];sh(all);
    // сначала — подальше от старта на сложных уровнях
    const order=lv>=2?all.slice().sort((a,b)=>scoutMD(b,[m,m])-scoutMD(a,[m,m])):all;
    for(const c of order){if(pick.length>=need)break;if(pick.every(p=>scoutMD(p,c)>=g))pick.push(c);}}
  sc.scoutGap=gap;
  // вход в каждую особую: сосед-«родитель», не особый и не стартовый (если можно), ближе к старту
  const pk=pick.map(c=>rkey(c[0],c[1])),enter={},special=new Set(pk);
  const ord=pick.slice().sort((a,b)=>scoutMD(a,[m,m])-scoutMD(b,[m,m]));
  const paths={};
  const bfs=(t,block)=>{const s=[m,m],prev=new Map([[rkey(m,m),null]]),q=[s];
    for(let i=0;i<q.length;i++){const [a,b]=q[i];if(a===t[0]&&b===t[1]){const out=[];let k=rkey(a,b);while(k){out.unshift(k.split(',').map(Number));k=prev.get(k);}return out;}
      for(const d of ['U','R','D','L']){const a2=a+RDIR[d][0],b2=b+RDIR[d][1],k2=rkey(a2,b2);if(!roomIn(a2,b2)||prev.has(k2)||(block.has(k2)&&!(a2===t[0]&&b2===t[1])))continue;prev.set(k2,rkey(a,b));q.push([a2,b2]);}}
    return null;};
  for(const c of ord){
    const k=rkey(c[0],c[1]);
    const nbs=sh(['U','R','D','L'].map(d=>[c[0]+RDIR[d][0],c[1]+RDIR[d][1]]).filter(([a,b])=>roomIn(a,b)&&!special.has(rkey(a,b))));
    nbs.sort((a,b)=>scoutMD(a,[m,m])-scoutMD(b,[m,m]));
    let best=null;
    for(const p of nbs){const path=(p[0]===m&&p[1]===m)?[[m,m]]:bfs(p,special);if(path){best={p,path};break;}}
    if(!best){const p=nbs[0]||[m,m];best={p,path:bfs(p,new Set())||[[m,m]]};}   // запасной путь — сквозь другие особые (почти невозможно)
    enter[k]=rkey(best.p[0],best.p[1]);paths[k]=best.path.map(q=>rkey(q[0],q[1]));
  }
  sc.scoutPlan=pk;sc.scoutEnter=enter;sc.scoutPaths=paths;
  const edges=new Set();for(const k of pk){const pth=paths[k];for(let i=1;i<pth.length;i++)edges.add([pth[i-1],pth[i]].sort().join('|'));edges.add([enter[k],k].sort().join('|'));}
  sc.scoutEdges=[...edges];
  scoutStartFix();
  addLog('🧭 Разведка: на этаже спрятаны особые комнаты — '+pk.length+'. Исследованной считается комната, где перебита вся стража; за зачистку выпадает Ключ исследования для следующей особой двери.');
}
// связь между соседними залами: проход у обоих и стрелки на обеих клетках прохода
// клетка прохода могла стать глыбой, пока прохода ещё не было — освобождаем её и связываем с соседями внутри зала
function scoutOpenGate(R,Cc,d){const [gr,gc]=roomGate(R,Cc,d),gx=cell(gr,gc);if(!gx.block)return;
  gx.block=false;gx.cage=0;gx.wd=null;const b0=R*RS,c0=Cc*RS;
  for(const e of ['U','R','D','L']){const r2=gr+D[e][0],c2=gc+D[e][1];if(r2<b0||c2<c0||r2>=b0+RS||c2>=c0+RS)continue;const y=cell(r2,c2);if(y.block)continue;
    if(!gx.arrows.includes(e))gx.arrows.push(e);if(!y.arrows.includes(OPP[e]))y.arrows.push(OPP[e]);}}
function scoutLinkRooms(k1,k2){const [R,C]=k1.split(',').map(Number),[R2,C2]=k2.split(',').map(Number);
  const d=R2<R?'U':R2>R?'D':C2<C?'L':'R',rm=S.rooms[k1];if(!rm)return;
  rm.exits.add(d);scoutOpenGate(R,C,d);const [gr,gc]=roomGate(R,C,d),gx=cell(gr,gc);if(!gx.arrows.includes(d))gx.arrows.push(d);gx.jam=null;
  const nb=S.rooms[k2];if(nb){nb.exits.add(OPP[d]);scoutOpenGate(R2,C2,OPP[d]);const [hr,hc]=roomGate(R2,C2,OPP[d]),hx=cell(hr,hc);if(!hx.arrows.includes(OPP[d]))hx.arrows.push(OPP[d]);hx.jam=null;}}
function scoutCutExit(k1,d){const [R,C]=k1.split(',').map(Number),rm=S.rooms[k1];if(!rm)return;rm.exits.delete(d);
  const [gr,gc]=roomGate(R,C,d),gx=cell(gr,gc);gx.arrows=gx.arrows.filter(a=>a!==d);gx.jam=null;gx.locked=null;
  const R2=R+RDIR[d][0],C2=C+RDIR[d][1],nb=S.rooms[rkey(R2,C2)];
  if(nb){nb.exits.delete(OPP[d]);const [hr,hc]=roomGate(R2,C2,OPP[d]),hx=cell(hr,hc);hx.arrows=hx.arrows.filter(a=>a!==OPP[d]);}}
// стартовый зал уже создан до scnStart — правим его выходы после планирования
function scoutStartFix(){const m=startRoomI(),k=rkey(m,m),rm=S.rooms[k],sc=S.scn;if(!rm||!scoutOn())return;
  for(const e of sc.scoutEdges){const [a,b]=e.split('|');if(a===k)scoutLinkRooms(k,b);else if(b===k)scoutLinkRooms(k,a);}
  for(const d of [...rm.exits]){const nk=rkey(m+RDIR[d][0],m+RDIR[d][1]);
    if(scoutIsPlan(nk)&&sc.scoutEnter[nk]!==k)scoutCutExit(k,d);}
  for(const d of rm.exits){const nk=rkey(m+RDIR[d][0],m+RDIR[d][1]);if(scoutIsPlan(nk)){const [gr,gc]=roomGate(m,m,d);cell(gr,gc).locked=null;cell(gr,gc).jam=null;if(S.treasureRooms)delete S.treasureRooms[nk];}}
  if(!rm.exits.size){const f=['U','R','D','L'].filter(d=>roomIn(m+RDIR[d][0],m+RDIR[d][1])&&!scoutIsPlan(rkey(m+RDIR[d][0],m+RDIR[d][1])));if(f.length)scoutLinkRooms(k,rkey(m+RDIR[f[0]][0],m+RDIR[f[0]][1]));}
  boardDirty=true;boardFull=true;}
const scoutEdge=(a,b)=>S.scn.scoutEdges.includes([a,b].sort().join('|'));
// генерация зала: особая комната — тупик с одним входом; обычный зал — проходы планового пути, без лишних входов в особые
function scoutShapeRoom(R,Cc,rm,start){
  if(!scoutOn()||start)return;
  const sc=S.scn,k=rkey(R,Cc);
  const nbk=d=>rkey(R+RDIR[d][0],Cc+RDIR[d][1]);
  if(sc.scoutPlan.includes(k)){
    const par=sc.scoutEnter[k];
    for(const d of [...rm.exits]){if(nbk(d)!==par)scoutCutExit(k,d);}
    const [pR,pC]=par.split(',').map(Number),pd=pR<R?'U':pR>R?'D':pC<Cc?'L':'R';
    scoutLinkRooms(k,par);
    rm.stairs=false;if(S.stairs&&Math.floor(S.stairs[0]/RS)===R&&Math.floor(S.stairs[1]/RS)===Cc){const x=cell(S.stairs[0],S.stairs[1]);x.stairs=false;x.stairsHid=false;if(x.ev==='boss')Object.assign(x,{ev:null,boss:null,hp:null,hpMax:null});S.stairs=null;S.bossUp=false;}
    for(const d of rm.exits){const [gr,gc]=roomGate(R,Cc,d);cell(gr,gc).jam=null;cell(gr,gc).locked=null;}
    void pd;
    scoutFillRoom(R,Cc,rm);
    return;}
  for(const d of ['U','R','D','L']){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(!roomIn(R2,C2))continue;const nk=rkey(R2,C2);
    if(scoutEdge(k,nk))scoutLinkRooms(k,nk);if(sc.scoutPlan.includes(nk)){const [gr,gc]=roomGate(R,Cc,d);cell(gr,gc).locked=null;cell(gr,gc).jam=null;if(S.treasureRooms&&S.treasureRooms[nk]){delete S.treasureRooms[nk];S.lockedN=Math.max(0,(S.lockedN||0)-1);}}}
  for(const d of [...rm.exits]){const nk=nbk(d);
    if(sc.scoutPlan.includes(nk)&&sc.scoutEnter[nk]!==k)scoutCutExit(k,d);
    // запертая сокровищница не должна перекрывать плановый путь
    const [gr,gc]=roomGate(R,Cc,d);if(gc!=null&&cell(gr,gc).locked===d&&scoutEdge(k,nk)){cell(gr,gc).locked=null;if(S.treasureRooms)delete S.treasureRooms[nk];}}
  if(!rm.exits.size){const f=['U','R','D','L'].find(d=>roomIn(R+RDIR[d][0],Cc+RDIR[d][1])&&!sc.scoutPlan.includes(nbk(d)));if(f)scoutLinkRooms(k,nbk(f));}
}
function scoutFillRoom(R,Cc,rm){
  const sc=S.scn,k=rkey(R,Cc),lv=sc.scoutLv||1;
  rm.scoutSpecial=true;rm.scoutCleared=false;sc.openedSpecial=(sc.openedSpecial||0)+1;
  const want=lv>=3?4+Math.floor(RNG()*3):lv===2?3+(RNG()<.5?1:0):2+(RNG()<.5?1:0);
  const cells=roomCells(R,Cc);
  let have=cells.filter(([r,c])=>cell(r,c).ev==='monster').length;
  const free=cells.filter(([r,c])=>{const x=cell(r,c);return !x.block&&!x.ev&&!x.so&&!x.stairs&&!x.stairsHid&&!isGate(r,c)&&!S.players.some(q=>q.r===r&&q.c===c);});
  for(let i=free.length-1;i>0;i--){const j=Math.floor(RNG()*(i+1));[free[i],free[j]]=[free[j],free[i]];}
  while(have<want&&free.length){const [r,c]=free.pop(),x=cell(r,c),mi=pickMon(null);
    Object.assign(x,{ev:'monster',mon:mi,visited:false,awake:true,from:null,hp:monHp(mi),hpMax:monHp(mi)});have++;}
  let total=0;for(const [r,c] of cells){const x=cell(r,c);if(x.ev==='monster'){x.scoutRoom=k;x.awake=true;total++;}}
  rm.scoutTotal=total;
  addLog('🧭 Особая комната ('+(sc.got||0)+'/'+sc.need+' исследовано): её стережёт стража — '+total+' '+plural(total,'монстр','монстра','монстров')+'. Перебейте всех, чтобы исследовать комнату.');
  toast('🧭 Особая комната: стража — '+total+'. Перебейте всех!',2800);
  boardDirty=true;boardFull=true;}
// живые монстры, бывшие в особой комнате при открытии (даже если ушли из неё)
function scoutAliveN(k){let n=0;for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.ev==='monster'&&x.scoutRoom===k&&!(x.hp!=null&&x.hp<=0))n++;}return n;}
// старое сохранение «Разведки» (до t325, без плана особых комнат): строим план по ещё не открытым залам
function scoutLegacyPlan(){const sc=S&&S.scn;if(!COOP()||!sc||sc.id!=='scout'||Array.isArray(sc.scoutPlan)||sc.done)return;
  sc.scoutLegacy=1;sc.got=0;scoutPlanMake();delete sc.scoutLegacy;
  for(const k of sc.scoutPlan){const rm=S.rooms[k];if(rm&&!rm.scoutSpecial){const [R,Cc]=k.split(',').map(Number);scoutFillRoom(R,Cc,rm);}}}
function checkScoutRoomClear(){
  const sc=S&&S.scn;if(sc&&sc.id==='scout'&&!Array.isArray(sc.scoutPlan))scoutLegacyPlan();
  if(!scoutOn()||sc.done||S.over||S.scnFail)return;
  for(const k of sc.scoutPlan){const rm=S.rooms[k];if(!rm||!rm.scoutSpecial||rm.scoutCleared)continue;
    if(scoutAliveN(k)>0)continue;
    rm.scoutCleared=true;sc.got=(sc.got||0)+1;
    if(sc.got<sc.need){sc.scoutKeys=(sc.scoutKeys||0)+1;sfx('coins');
      const t='Особая комната зачищена ('+sc.got+'/'+sc.need+')! Выпал Ключ исследования — им можно со 100% шансом открыть следующую особую комнату.';
      addLog('🗝 '+t);toast('🗝 '+t,4200);}
    else{addLog('🧭 Особая комната зачищена ('+sc.got+'/'+sc.need+')! Все особые комнаты исследованы.');toast('🧭 Все особые комнаты исследованы!',3000);}
    boardDirty=true;boardFull=true;}
}
// дверь, перед которой стоит герой, ведёт в особую комнату?
function scoutDoorInfo(p){if(!scoutOn()||!p)return null;const dd=descDoor(p);if(!dd)return null;
  const k=rkey(Math.floor(dd.r/RS),Math.floor(dd.c/RS));if(!S.scn.scoutPlan.includes(k))return null;
  const sc=S.scn,first=!(sc.openedSpecial>0);
  return {dd,k,first,locked:!first,keys:sc.scoutKeys||0};}
