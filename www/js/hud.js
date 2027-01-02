
/* ---------- панели ---------- */

/* ---------- лист персонажа ----------
   Отдельный оверлей (#charsheet), не #modal: его можно открыть на ходе ИИ или чужого игрока,
   он не уходит в сеть и не ломает боевое окно. Если #modal уже открыт — лист не показываем.
   Осталось ходов у эффекта с флагом *Turn: счётчик + текущий ход, если он уже начался. */
const fxLeft=(n,on)=> (n||0)+(on?1:0);
const signed=n=>n>0?'+'+n:String(n);
let CS_IDX=null,CS_MODE='sheet';
function charSheetBlocked(){return !S||!!introOn||!$('modal').hidden||!$('tutor').hidden;}
function closeCharSheet(){const el=$('charsheet');if(el&&!el.hidden){el.hidden=true;CS_IDX=null;CS_MODE='sheet';}document.body.classList.remove('cs-open');}
function invHero(){
  if(!S||!S.players)return null;
  if(S.online)return S.players.find(q=>isLocal(q)&&alive(q))||S.players.find(q=>isLocal(q))||null;
  if(S.vsCpu)return S.players.find(q=>!q.cpu)||null;
  return P();
}
function invCanAct(p){return !!(p&&S&&!S.over&&alive(p)&&isLocal(p)&&P()===p&&!lockedTurn());}
// карточка героя вверху: камера показывает, где он, 5 секунд — и возвращается туда, где была
const PEEK_MS=5000;let peekTimer=null;
function onHeroCard(i){
  if(!S||introOn)return;
  closeCharSheet();
  const q=S.players[i];if(!q)return;
  if(q.mode!=='dead'&&q.mode!=='home')toast(q.mode==='room'?`${q.name} — в логове дракона`:`${q.name} здесь`,1600);
  peekHero(i);
}
function peekHero(i){
  // 2D: запоминаем прокрутку и масштаб; в 3D lookAt сам вернёт камеру (three3d.js)
  if(!peekTimer)peekHero.back={zoom,l:box.scrollLeft,t:box.scrollTop};
  clearTimeout(peekTimer);
  lookAt(i,PEEK_MS);
  peekTimer=setTimeout(()=>{peekTimer=null;const b=peekHero.back;peekHero.back=null;if(!S||!b||window.__3d)return;
    if(zoom!==b.zoom){zoom=b.zoom;size();}box.scrollTo({left:b.l,top:b.t,behavior:'smooth'});},PEEK_MS);
}
// окно листа стоит ниже карточек героев: отступ = низ ряда карточек + запас (рамка и голова вылезают над окном, это учтено в CSS)
function csTop(){const cs=$('charsheet');if(!cs||cs.hidden)return;const topEl=$('top');
  cs.style.setProperty('--cs-top',((topEl?Math.ceil(topEl.getBoundingClientRect().bottom):0)+6)+'px');}
window.addEventListener('resize',csTop);window.addEventListener('orientationchange',()=>setTimeout(csTop,250));
function showSheetOverlay(){
  document.body.classList.add('cs-open');
  const t=$('toast');if(t)t.hidden=true;
  $('charsheet').hidden=false;csTop();
  setTimeout(()=>{const b=$('csClose');b&&b.focus({preventScroll:true});},30);
}
function openCharSheet(i){
  if(charSheetBlocked())return;
  const p=S.players[i];if(!p)return;
  if(typeof potMenuClose==='function')potMenuClose();   // t218
  CS_MODE='sheet';CS_IDX=i;lookAt(i);paintCharSheet();showSheetOverlay();if(invHero()===p)invSeen(i);
}
// ---- «новое в рюкзаке»: флаг только на этом клиенте (в сеть и в сохранение не попадает), у каждого игрока за столом свой ----
const INVNEW={S:null,seen:{},flag:{}};
function invSig(p){const o={potions:p.potions||0,medkit:p.medkit||0,lockKey:p.lockKey||0,lockpick:p.lockpick||0,bombs:p.bombs||0,sword:p.sword?1:0,silver:p.silver?1:0,shield:p.shield?1:0,luck:p.luck||0,hasteP:p.hasteP||0,potAntidote:p.potAntidote||0,potBull:p.potBull||0,potPhase:p.potPhase||0,potInvis:p.potInvis||0,potFearless:p.potFearless||0,
  rope:p.rope?1:0,pick:p.pick?1:0,key:p.key||0,cloak:p.cloak||0,ghostP:p.ghostP||0,mantle:p.mantle?1:0};
  (p.scrolls||[]).forEach(id=>{o['s_'+id]=(o['s_'+id]||0)+1;});return o;}
function invWatch(){
  if(!S||!S.players)return;
  if(INVNEW.S!==S){INVNEW.S=S;INVNEW.seen={};INVNEW.flag={};}
  S.players.forEach((q,i)=>{
    if(!q||q.cpu||!isLocal(q))return;
    const cur=invSig(q),old=INVNEW.seen[i];INVNEW.seen[i]=cur;
    if(!old)return;   // первый снимок — стартовые вещи «новыми» не считаются
    for(const k in cur){if(cur[k]>(old[k]||0)){INVNEW.flag[i]=true;break;}}
  });
}
function invSeen(i){if(i>=0&&INVNEW.flag[i]){INVNEW.flag[i]=false;const b=$('bScroll');if(b)b.classList.remove('newitem');}}
// короткая подсказка в начале хода (таблички «Ходит …» внизу больше нет)
let TURNK='',TURNS=null;
function turnToast(){
  if(!S||S.over||S.mission||S.phase!=='roll'||(S.dph&&S.dph!=='hero'))return;
  if(TURNS!==S){TURNS=S;TURNK='';}
  const k=S.turnNo+':'+S.cur;if(k===TURNK)return;TURNK=k;
  const q=P();if(!q||!alive(q)||q.cpu||!isLocal(q)||introOn)return;
  if(S.players.filter(x=>isLocal(x)&&!x.cpu).length>1)return;   // за одним устройством уже есть окно «Ход: …»
  toast('Твой ход',1300);
}
function openInventory(){
  if(charSheetBlocked())return;
  const p=invHero();if(!p)return;
  const i=S.players.indexOf(p);
  if(CS_MODE==='inv'&&CS_IDX===i&&$('charsheet')&&!$('charsheet').hidden){closeCharSheet();return;}
  CS_MODE='inv';CS_IDX=i;lookAt(i);paintCharSheet();showSheetOverlay();invSeen(i);
}
function whyScroll(p,id){
  if(!S||S.over||!alive(p))return 'сейчас нельзя';
  if(!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(!['roll','move'].includes(S.phase)){
    if(S.phase==='lair')return 'в логове — из окна поиска';
    if(S.phase==='exit')return 'сейчас выбирай край';
    if(S.phase==='tp')return 'сейчас выбери клетку';
    return 'сейчас нельзя';
  }
  if(p.scrollTurn===S.turnNo&&p.qrTurn!==S.turnNo)return 'уже читал в этот ход';   // t321: второй свиток — только после активного «Быстрого чтения»
  const sc=SCROLLS[id];if(!sc)return 'сейчас нельзя';
  if(sc.t==='self'&&sc.self){const w=sc.self(p);if(w)return w;}
  if(coopOn()&&id==='necro'){
    const near=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const r=p.r+dr,c=p.c+dc;if((dr||dc)&&inB(r,c)){const x=cell(r,c);if(necroCand(x))near.push(x);}}
    const okM=near.filter(x=>!necroMon(x).undead);
    if(!okM.length)return near.length?'рядом только нежить':'рядом нет монстров';
  }else if(sc.t==='one'){
    const ts=scrollTargets(p,id);
    if(!ts.length)return 'нет других героев';
    if(!ts.some(x=>!x.why))return 'нет подходящей цели';
  }
  return '';
}
function whyPotion(p){
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(p.hp>=maxHP(p))return 'здоровье полное';
  if(S.phase==='roll'&&rolling)return 'подожди';
  if(!['roll','move','exit'].includes(S.phase))return 'сейчас нельзя';
  return '';
}
function whyCloak(p){
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(COOP()){if(S.phase!=='roll'&&S.phase!=='move')return 'только в свой ход';}else if(S.phase!=='roll')return 'только перед броском d4';
  if((p.invis||0)>0)return 'уже невидим';
  return '';
}
function whyGhost(p){
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(S.phase!=='roll')return 'только перед броском d4';
  if(p.ghost)return 'уже действует';
  if(!(p.mode==='out'||p.mode==='back'))return 'не на плите подземелья';
  return '';
}
function whyHaste(p){
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(S.phase!=='roll')return 'только перед броском d4';
  if(p.haste>0)return 'уже действует';
  return '';
}
function invDo(kind,id){
  if(CS_MODE!=='inv')return;
  const p=S&&S.players[CS_IDX];if(!invCanAct(p))return;
  closeCharSheet();
  if(kind==='potion')act('potion');
  else if(kind==='cloak')act('cloak');
  else if(kind==='ghost')act('ghost');
  else if(kind==='haste')act('haste');
  else if(kind==='newpot'&&id)act('newpot',{id});
  else if(kind==='scroll'&&id)act('bag',{id});
  else if(kind==='wpn')act('dact',{k:'wpn'});
  else if(kind==='give')invGiveDo(p,id);
  else if(kind==='abil')act('abil');
}
function csRow(ico,cls,name,desc,cnt,act){
  const mid=cnt==null||cnt===''?'':`<span class="cscnt">${/^\d+\/\d/.test(String(cnt))?'':'×'}${cnt}</span>`;
  let right=mid;
  const acts=(Array.isArray(act)?act:[act]).filter(Boolean);act=acts[0]||null;
  if(acts.length){
    const why=acts.map(a=>a.why||'').find(Boolean)||'';
    right=`<div class="csacts">${mid}${acts.map(a=>`<button type="button" class="csact"${a.why?' disabled':''} data-kind="${a.kind}" data-id="${esc(a.id||'')}"${a.why?` title="${esc(a.why)}"`:''}>${esc(a.label)}</button>`).join('')}${why?`<span class="cswhy">${esc(why)}</span>`:''}</div>`;
  }
  return `<div class="csrow${act?' hasact':''}"><span class="csico ${cls||''}">${ico}</span><div><b>${esc(name)}</b><small>${esc(desc)}</small></div>${right}</div>`;
}
function csSec(title,rows){return rows&&rows.length?`<section class="cssec"><h3>${title}</h3>${rows.join('')}</section>`:'';}
function csTurns(n){return n?`${n} ${plural(n,'ход','хода','ходов')}`:'';}
function d20FightLine(p){
  if(p.jinxTurn)return {line:'Сейчас к d20 в бою: заговор на неудачу — выпадет 1, бонусы не действуют.', notes:[]};
  const w=weaponB(p,{}),cb=curseB(p),luck=p.luck>0?3:0,tot=w.b+cb+luck;
  const parts=[];
  if(p.sword)parts.push('меч +2');
  if(p.burnTurn)parts.push('ожог −3');
  if(luck)parts.push('амулет +3');
  if(p.curseTurn)parts.push('проклятие −3');
  if(p.woundTurn)parts.push('рана −3');
  if(p.bless>0)parts.push('гармония +1');
  const line=parts.length?`Сейчас к d20 в бою: ${parts.join(', ')} = итого ${signed(tot)}`:`Сейчас к d20 в бою: без модификаторов, итого 0`;
  const notes=[];
  if(p.silver)notes.push('Серебряный клинок: +5 против нежити (вместо меча).');
  if(p.luck>0)notes.push('Амулет также даёт +3 к прыжку через пропасть и к ловушкам (тратится на проверку).');
  if(clsOf(p))notes.push('Характеристика прибавляется по виду проверки: Сила — бой и встреча, Ловкость — ловушки, обвалы и пропасть, Разум — хитрые монстры, замок и кости, Дух — нежить и охотники.');
  return {line,notes};
}
function d4BonusLine(p){
  const d=d4Mods(p),parts=[];
  if(d.haste)parts.push('скорость +1');
  if(d.burn)parts.push('ожог +1');
  if(d.rot)parts.push('яд −1');
  return parts.length?`К d4: ${parts.join(', ')} = итого ${signed(d.total)}`:'К d4: без модификаторов, итого 0';
}
function paintCharSheet(){
  const p=S&&S.players[CS_IDX];if(!p){closeCharSheet();return;}
  const crest=$('csCrest');
  crest.style.setProperty('--pc',css(p.color));
  crest.innerHTML=p.portrait!=null?`<img alt="" src="${PORTRAITS[p.portrait]}">`:esc((p.name||'?').slice(0,1).toUpperCase());
  {const c=clsOf(p);$('csTitle').textContent=p.name+(c&&c.cls.toLowerCase()!==String(p.name).trim().toLowerCase()?' · '+c.cls:'')+(p.cpu?' · ИИ':'');}   // имя = класс (по умолчанию «Страж») — одно слово
  const st={out:COOP()?'ищет лестницу вниз':'идёт к логову',room:'в логове дракона',back:'возвращается с добычей',home:'выбрался из подземелья',dead:COOP()?'без сил — его можно поднять':'погиб'}[p.mode]||'';
  const inv=CS_MODE==='inv';
  $('csSub').textContent=inv?(S.tavern?'Инвентарь · Общая сумка':'Инвентарь'):'Лист персонажа';   // в инвентаре — без «куда идёт герой»
  const hp=Math.max(0,p.hp),cap=Math.max(maxHP(p),hp);
  const tro=S.rules==='trophy'?`<span class="tro" title="Трофеи охотника">⚔ трофеи <b>${p.tro||0}</b></span>`:'';
  const bag=p.mode==='dead'&&!COOP()?'<span>мешок потерян</span>':`<span class="coin" title="Золото в мешке"><b>${p.gold}</b></span>`;
  const armH=typeof armorBadge==='function'?armorBadge(p):'';
  // t335: вверху только золото, жизни и броня (без «ищет лестницу» и «3 из 3»)
  $('csStats').innerHTML=`${bag}<span class="hp">${hpMarks(p)}</span>${armH}${tro}`;
  const gear=[],cons=[],scs=[],arts=[],fx=[];
  const dco=coopOn()&&inv,two=dco&&p.sword&&p.silver,inHand=two?wpnOf(p):null;
  const gv=k=>dco&&!(S.tavern&&['potion','medkit','haste','lockpick','luck'].includes(k))?invGive(p,k):null,wp=k=>two&&inHand!==k?{kind:'wpn',id:k,label:'Взять в руку',why:whyDesc(p)}:null;
  if(p.sword)gear.push(csRow('†','g','Старый меч'+(inHand==='sword'?' · в руке':''),'+2 в бою (сталь не берёт призраков и им подобных)',null,[wp('sword'),gv('sword')]));
  if(p.silver)gear.push(csRow('†','s','Серебряный клинок'+(inHand==='silver'?' · в руке':''),two?'+5 против нежити, 0 против живых — когда в руке':'+5 против нежити вместо меча',null,[wp('silver'),gv('silver')]));
  if(p.shield)gear.push(csRow('⛨','y','Щит с драконом','Один раз примет удар в бою и расколется',null,gv('shield')));
  if(p.luck>0)gear.push(csRow('☘','g','Амулет удачи','+3 к проверкам в бою, ловушках и к прыжку через пропасть',p.luck,gv('luck')));
  if(coopOn()&&ammoCl(p)){const A=ammoCl(p),n=ammoOf(p);gear.unshift(csRow(A.ic,n>0?'g':'f',A.n,n>0?`Каждый дальний выстрел тратит одну. Купить — у Боровика (${AMMO_PACK} шт. за ${AMMO_PRICE} зол.), найти — в вещах на полу`:'Кончились — купи у Боровика или найди в зале',n));}   // t195
  if(p.mantle)gear.push(csRow('♨','g','Огнестойкая мантия','Спасёт от пламени дракона в логове: останется 1 ♥, часть золота сгорит'));
  if(p.rope)gear.push(csRow('➰',p.ropeWorn?'f':'y',p.ropeWorn?'Гнилая верёвка':'Верёвка с крюком',p.ropeWorn?'Переход через пропасть без проверки, но рвётся в 70% случаев':'Переход через пропасть без проверки'));
  if(p.pick)gear.push(csRow('⚒','y','Кирка','Один раз пробьёт стену из тупика'));
  if(p.key>0)gear.push(csRow('⚷','y','Медный ключ','Откроет потайную дверь без проверки',p.key));
  if(p.lockKey>0)gear.push(csRow('🔑','y','Ключ от двери','Открывает запертую дверь со 100% шансом (расходуется)',p.lockKey,gv('lockKey')));
  if(p.lockpick>0)gear.push(csRow('🗝','y','Воровские отмычки','Взлом запертой двери (Следопыт — 80%, остальные — 45%)',p.lockpick,gv('lockpick')));
  const actOn=inv;  // действия только в инвентаре текущего локального героя; чужой лист — только чтение
  if(p.potions>0)cons.push(csRow('✚','g','Зелье здоровья','Восстанавливает 1 ♥ (редко выдыхается или оказывается отравой)',p.potions,[actOn?{kind:'potion',label:'Выпить',why:whyPotion(p)}:null,gv('potion')]));
  if(p.medkit>0)cons.push(csRow('🩹','g','Набор первой помощи','Поднимает упавшего союзника (0 ♥): кнопка помощи над ним, действие. Набор рассчитан на 2 использования',mkLabel(p),gv('medkit')));
  if(p.bombs>0)cons.push(csRow('✹','s','Сонная бомба','В логове усыпляет дракона на несколько поисков без риска',p.bombs));
  if(p.hasteP>0)cons.push(csRow('»','g','Зелье скорости',COOP()?'2 хода +2 к очкам движения (можно в начале и в конце хода)':'Перед броском: 3 хода +1 шаг к броску d4',p.hasteP,[actOn?{kind:'haste',label:'Выпить',why:whyHaste(p)}:null,gv('haste')]));
  const whyPot=()=>!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn()?'не твой ход':(busy||rolling?'подожди':(S.phase!=='roll'&&S.phase!=='move'?'только в свой ход':''));
  if(p.potAntidote>0)cons.push(csRow('🧪','g','Противоядие','Снимает эффект яда (отравление, трупный яд)',p.potAntidote,actOn?{kind:'newpot',id:'antidote',label:'Выпить',why:whyPot()}:null));
  if(p.potBull>0)cons.push(csRow('🐂','g','Бычья сила','3 хода к проверкам Силы: +9 / +6 / +3',p.potBull,actOn?{kind:'newpot',id:'bull',label:'Выпить',why:whyPot()}:null));
  if(p.potPhase>0)cons.push(csRow('👻','s','Прохождение сквозь стены','Можно пройти сквозь стену в уже открытую комнату (1 ход)',p.potPhase,actOn?{kind:'newpot',id:'phase',label:'Выпить',why:whyPot()}:null));
  if(p.potInvis>0)cons.push(csRow('🌫','s','Зелье невидимости','2 хода монстры не атакуют и проходят мимо, фигурка призрачная',p.potInvis,actOn?{kind:'newpot',id:'invis',label:'Выпить',why:whyPot()}:null));
  if(p.potFearless>0)cons.push(csRow('🛡','y','Зелье бесстрашия','+20 к очкам атаки против нежити и потустороннего на 1 ход',p.potFearless,actOn?{kind:'newpot',id:'fearless',label:'Выпить',why:whyPot()}:null));
  if(p.cloak>0)cons.push(csRow('❖','s','Плащ-невидимка','Накинуть перед броском: 3 хода охотники тебя не видят',p.cloak,actOn?{kind:'cloak',label:'Накинуть',why:whyCloak(p)}:null));
  if(p.ghostP>0)cons.push(csRow('≋','s','Зелье призрачного шага','Перед броском: этот ход проходишь сквозь стены',p.ghostP,actOn?{kind:'ghost',label:'Выпить',why:whyGhost(p)}:null));
  const bagSc=p.scrolls||[];
  const scCnt={};bagSc.forEach(id=>scCnt[id]=(scCnt[id]||0)+1);
  Object.keys(scCnt).forEach(id=>{
    const sc=SCROLLS[id];if(!sc)return;
    const act=[actOn?{kind:'scroll',id,label:sc.artifact?'Использовать':'Прочитать',why:whyScroll(p,id)}:null,dco?invGive(p,'scroll',id):null];
    const row=csRow(sc.artifact?sc.icon:scrollImg(30),sc.tone==='fire'?'f':sc.tone==='good'?'g':sc.tone==='gold'?'y':'s',sc.n,sc.d,scCnt[id],act);
    if(sc.artifact)arts.push(row);else scs.push(row);
  });
  const pushFx=(ico,cls,name,turns,desc,later)=>{fx.push(csRow(ico,cls,name,turns?`${csTurns(turns)} · ${later?'со следующего хода, ':''}${desc}`:desc));};
  if(shielded(p))pushFx('⛨','g','Щит стража',0,'до начала хода Стража сердца не теряются');   // t174
  if(p.mor>0||p.morTurn)pushFx('⚑','g','Боевой дух',(p.mor||0)+(p.morTurn?1:0),`+${MORALE_B} ко всем проверкам d20`);
  const jx=fxLeft(p.jinx,p.jinxTurn);if(jx)pushFx('☾','f','Заговор на неудачу',jx,'все проверки d20 равны 1',p.jinx>0&&!p.jinxTurn);
  if(p.stun>0)pushFx(heldBy(p)?heldBy(p).ic:'⏸','f',heldBy(p)?(p.hold==='net'?'В сети':'В зыбучем песке'):'Оцепенение',p.stun,heldBy(p)?`пропускает ход; соседний соратник может помочь (${heldBy(p).stn} ${heldBy(p).dc}, действие)`:'пропускает ход');
  if(p.ritual)pushFx('☍','g','Ритуал снятия проклятия',p.stun||0,'пропуск хода; ранят — ритуал прервётся');   // t203
  if(p.sick>0||p.sickTurn)pushFx('✱','f','Болезнь (шаман)',(p.sick||0)+(p.sickTurn?1:0),'−3 ко всем проверкам d20; снимает лечение Алхимика');   // t203
  if(p.acid>0||p.acidTurn)pushFx('☣','f','Кислота',(p.acid||0)+(p.acidTurn?1:0),'−2 ко всем проверкам d20; снимает лечение Алхимика');
  if(p.oil&&p.stun>0)pushFx('🛢','f','Скользко — пропуск хода',1,'масло: пропуск следующего хода; снимает лечение Алхимика');   // t211
  if(p.iceFall)pushFx('❄','f','Упал на льду',0,'поскользнулся на льду; союзник может поднять, наступив на эту клетку');   // t235
  if(p.mode==='dead'&&!p.permaDead&&p.bleed>0)pushFx('☠','f','При смерти',p.bleed,'поднимите, наступив на клетку с Набором первой помощи 🩹, иначе погибнет окончательно');   // t237
  if(p.permaDead)pushFx('💀','f','Погиб окончательно',0,'поднять уже нельзя');   // t237
  if(p.brn>0)pushFx('🔥','f','Горит',p.brn,'горящее масло: −1 ♥ в конце каждого раунда; снимает лечение Алхимика');   // t211
  if(p.poison>0||p.psnTurn)pushFx('☠','f','Отравление газом',(p.poison||0)+(p.psnTurn?1:0),`d4 всегда 1, ${POISON_B} ко всем проверкам d20`);   // t171
  const wd=fxLeft(p.wound,p.woundTurn);if(wd)pushFx('✖','f','Рана после встречи',wd,'−3 ко всем проверкам d20 (итог не ниже 1)',p.wound>0&&!p.woundTurn);
  if(p.lock>0)pushFx('⛧♥','f','Сердце у демона',p.lock,'максимум сердец снижен, зельем эту клетку не вылечить');
  const cu=fxLeft(p.curse,p.curseTurn);if(cu)pushFx('⛧','f','Проклятие демона',cu,'−3 ко всем проверкам d20 (итог не ниже 1)',p.curse>0&&!p.curseTurn);
  const br=fxLeft(p.burn,p.burnTurn);if(br)pushFx('🔥','f','Ожог',br,'−3 к d20 в бою, +1 к броску d4',p.burn>0&&!p.burnTurn);
  if(p.rot>0)pushFx('☣','f','Трупный яд',p.rot,'−1 шаг к броску d4');
  if(p.bless>0)pushFx('✦','g','Гармония духа',p.bless,'+1 ко всем броскам d20');
  if(p.ward>0)pushFx('◈','s','Камень судьбы',p.ward,'на тебя нельзя наложить негативный эффект');
  if(p.invis>0)pushFx('✧','s','Невидимка',p.invis,'охотники тебя не видят и проходят мимо');
  if(p.hidden)pushFx('☁','s','Затаился',0,'охотники потеряли след до следующего хода');
  if(p.ghost)pushFx('≋','s','Призрачный шаг',0,'этот ход проходишь сквозь стены');
  if(p.haste>0)pushFx('»','g','Скорость',p.haste,'+1 шаг к броску d4');
  if(huntOn()&&alive(p)&&huntActive().some(h=>S.players[h.tgt]===p)){
    const hs=huntActive().filter(h=>S.players[h.tgt]===p).map(h=>HUNTERS[h.k].n).join(', ');
    pushFx('☠','f','Цель охотника',0,hs+' идёт по твоему следу');
  }
  if(inv&&fx.length){
    const chips=fx.map(r=>{const m=r.match(/<b>([^<]+)<\/b>/);return m?'<i>'+m[1]+'</i>':'';}).filter(Boolean).join('');
    if(chips)$('csStats').insertAdjacentHTML('beforeend','<span class="csfx">'+chips+'</span>');
  }
  let extra='';
  if(p.mode==='room'&&!COOP())extra+=`<p class="csbonus note" style="margin-top:8px">Поисков в логове: ${p.searches||0}. Риск разбудить дракона сейчас ${risk(p)}%.</p>`;
  const d20=d20FightLine(p),d4=d4BonusLine(p);
  const bonus=`<div class="csbonus">${esc(d20.line)}<div style="margin-top:6px">${esc(d4)}</div>${d20.notes.map(t=>`<div class="note">${esc(t)}</div>`).join('')}${extra}</div>`;
  const modList=[];
  if(p.haste>0)modList.push({t:`Движение +2 (Зелье скорости, ${p.haste} х.)`,c:'pos'});
  if(p.bullStr>0){const bv=p.bullStr>=3?9:p.bullStr===2?6:3;modList.push({t:`Сила +${bv} (Бычья сила, ${p.bullStr} х.)`,c:'pos'});}
  if(p.phaseWall>0)modList.push({t:`Сквозь стены (Зелье, ${p.phaseWall} х.)`,c:'pos'});
  if(p.invis>0)modList.push({t:`Невидимость (${p.invis} х.)`,c:'pos'});
  if(p.fearless>0)modList.push({t:`Атака +20 против нежити (Зелье бесстрашия, ${p.fearless} х.)`,c:'pos'});
  if(p.sword)modList.push({t:'Атака +2 (Старый меч)',c:'pos'});
  if(p.silver)modList.push({t:'Атака +5 против нежити (Серебряный клинок)',c:'pos'});
  if(p.luck>0)modList.push({t:`Проверки +3 (Амулет удачи, ${p.luck})`,c:'pos'});
  if(p.bless>0)modList.push({t:`Проверки +1 (Гармония духа, ${p.bless} х.)`,c:'pos'});
  if(p.mor>0||p.morTurn)modList.push({t:'Проверки +2 (Боевой дух)',c:'pos'});
  if(p.burn>0||p.burnTurn)modList.push({t:'Атака −3, Движение +1 (Ожог)',c:'neg'});
  if(p.rot>0)modList.push({t:`Движение −1 (Трупный яд, ${p.rot} х.)`,c:'neg'});
  if(p.curse>0)modList.push({t:`Проверки −3 (Проклятие, ${p.curse} х.)`,c:'neg'});
  if(p.sick>0||p.sickTurn)modList.push({t:'Проверки −3 (Болезнь)',c:'neg'});
  if(p.acid>0||p.acidTurn)modList.push({t:'Проверки −2 (Кислота)',c:'neg'});
  if(p.poison>0||p.psnTurn)modList.push({t:'Отравление (−1 ♥ в ход)',c:'neg'});
  if(typeof heavyArmorPenalty==='function'){const hp0=heavyArmorPenalty(p);if(hp0.mv)modList.push({t:`Движение ${hp0.mv} (Тяжёлые доспехи)`,c:'neg'});if(hp0.stat)modList.push({t:`Сила и Ловкость ${hp0.stat} (Тяжёлые доспехи)`,c:'neg'});}
  const modsHtml=modList.length?`<div class="csmods"><h4>Модификаторы</h4><ul>${modList.map(m=>`<li class="${m.c}">${esc(m.t)}</li>`).join('')}</ul></div>`:'';
  const body=[csSec('Статусы',fx),csSec('Снаряжение',gear),csSec('Расходники',cons),csSec('Свитки',scs),csSec('Артефакты',arts)].join('')+modsHtml;
  const empty=!fx.length&&!gear.length&&!cons.length&&!scs.length&&!arts.length;
  let clsH='';
  {const c=clsOf(p);if(c){const ok=abilOk(p),acts=c.kind==='active'&&inv?{kind:'abil',label:'Применить',why:ok?whyAbil(p):''}:null;
    const when=c.kind==='prompt'?(ABIL_STAT[c.ab]?(c.ab==='rage'||c.ab==='second'?` · кнопка появится в окне проверки: ${STATS[ABIL_STAT[c.ab]].n}; в любой боевой проверке — на любой характеристике`:` · кнопка появится в окне проверки: ${STATS[ABIL_STAT[c.ab]].n}`):' · кнопка появится в окне проверки'):c.kind==='passive'?' · действует сама':'';
    clsH=`<section class="cssec csclass"><h3>Класс: ${esc(c.cls)}</h3><div class="csstats">${STAT_KEYS.map(k=>{const v=c.st[k];return`<span class="cst${v>=2?' hi':v<0?' lo':''}" title="${STATS[k].n}"><i>${STATS[k].i}</i>${STATS[k].s}<b>${signed(v)}</b></span>`;}).join('')}</div>`+
      csRow(c.ai,ok?'y':'f',`${c.an} · ${ok?'готова':coopOn()?'потрачена на этом этаже':'использована'}`,`${abilDesc(c)} (${abilFreq()})${when}`,null,ok?acts:null)+(rangedOf(p)?csRow(rangedOf(p).icon,'y',`Дальний бой: ${rangedOf(p).w}`,`До ${rangedOf(p).range} клеток по прямой, сквозь стены и чужие фигуры не стреляет. d20 + Ловкость${rangedOf(p).b?` + ${rangedOf(p).b} (арбалет)`:''}; тратит атаку хода. Ближний бой −${MELEE_PEN}.`,null,null):'')+`</section>`;}}
  const psH=typeof passiveSheetHtml==='function'?passiveSheetHtml(p):'';
  const dpH=typeof descProgSheetHtml==='function'?descProgSheetHtml(p):'';   // t356: уровень и навыки в «Спуске»
  $('csbody').innerHTML=clsH+dpH+psH+(empty?`<p class="csempty">Сумка пуста — пока ничего нет.</p>`:'')+body+bonus;
}

function buildPills(){
  const t=$('top');t.className='top n'+S.players.length;
  t.innerHTML=S.players.map((p,i)=>`<div class="pill frame" id="pill${i}" role="button" tabindex="0" title="Показать героя на поле"></div>`).join('');
  S.players.forEach((p,i)=>{const el=$('pill'+i);el.onclick=()=>onHeroCard(i);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onHeroCard(i);}};});
}
// камера к герою: на поле крупно, с короткой вспышкой вокруг фишки
let lookFx=null;
function lookAt(i){
  if(!S||introOn)return;const q=S.players[i];if(!q)return;
  let r=q.r,c=q.c;if(q.mode==='room'){r=C;c=C;}
  if(q.mode==='dead'||q.mode==='home'){toast(q.mode==='dead'?(COOP()?`${q.name} без сил — подними его (действие)`:`${q.name} погиб`):`${q.name} уже выбрался из подземелья`,1800);if(q.mode==='home'&&!onEdge(q.r,q.c))return;}
  if(!zoom){zoom=true;size();}
  const s=W/N;box.scrollTo({left:c*s+s/2-box.clientWidth/2,top:r*s+s/2-box.clientHeight/2,behavior:'smooth'});
  lookFx={r,c,t:performance.now()};
}
function pill(i){
  const p=S.players[i],el=$('pill'+i);if(!el)return;
  el.style.setProperty('--pc',css(p.color));
  el.classList.toggle('active',S.cur===i&&!S.over&&alive(p)&&S.phase!=='intro');
  el.classList.toggle('out',p.mode==='dead');
  const st0={out:COOP()?(heldBy(p)?`${heldBy(p).ic} ${p.hold==='net'?'в сети':'в песке'}`:p.poison>0||p.psnTurn?'☠ отравлен':'ищет лестницу'):'к логову',room:'в логове',back:'назад к краю',home:'спасён',dead:COOP()?'без сил':'погиб'},st=st0[p.mode];
  // значки статусов и предметов убраны: они есть в листе персонажа и инвентаре
  const html=`<div class="crest">${p.portrait!=null?`<img alt="" src="${PORTRAITS[p.portrait]}">`:esc((p.name||'?').slice(0,1).toUpperCase())}</div>
    <div class="pl1"><span class="pname">${esc(p.short)}</span>${p.cpu?'<span class="ai">ИИ</span>':''}${COOP()&&alive(p)?(heldBy(p)?`<span class="pfx" title="${p.hold==='net'?'В сети':'В песке'}">${heldBy(p).ic}</span>`:'')+(p.poison>0||p.psnTurn?'<span class="pfx" title="Отравлен газом">☠</span>':'')+(p.sick>0||p.sickTurn?'<span class="pfx" title="Болезнь: −3 ко всем проверкам">✱</span>':'')+(p.acid>0||p.acidTurn?'<span class="pfx" title="Кислота: −2 ко всем проверкам">☣</span>':'')+(shielded(p)?'<span class="pfx sh" title="Щит стража">⛨</span>':'')+(p.mor>0||p.morTurn?'<span class="pfx mo" title="Боевой дух +2">⚑</span>':'')+(p.iceFall?'<span class="pfx" title="Упал на льду — союзник может поднять">❄</span>':''):(COOP()&&p.mode==='dead'?(p.permaDead?'<span class="pfx" title="Погиб окончательно">💀</span>':p.bleed>0?`<span class="pfx" title="Без сил: погибнет через ${p.bleed} ход(а)">☠${p.bleed}</span>`:''):'')}${S&&S.rules==='trophy'?`<span class="tro" title="Трофеи охотника">⚔<b>${p.tro||0}</b></span>`:''}</div>
    <div class="pl2"><span class="coin"><b>${p.gold}</b></span><span class="st">${st}</span><span class="hp">${hpMarks(p)}</span></div>`;
  if(el.__h!==html){el.__h=html;
    // t135: портрет (первый элемент) не трогаем, если он тот же — меняем только строки с именем, золотом и сердцами
    const ci=html.indexOf('</div>')+6,crest=html.slice(0,ci);
    if(el.__c===crest&&el.firstElementChild){while(el.lastChild&&el.lastChild!==el.firstElementChild)el.removeChild(el.lastChild);el.insertAdjacentHTML('beforeend',html.slice(ci));}
    else{el.__c=crest;el.innerHTML=html;}}   // плашка не пересобирается, если ничего не поменялось (портрет не мигает, нет лишней вёрстки)
}
function renderWake(){
  const w=$('wake'),on=!!(S&&S.rules==='wake');
  w.hidden=!on;
  if(on){
    const L=wakeLen(),st=wakeStage(),left=Math.max(0,L-(S.round||0));
    const pct=Math.max(0,S.awake?Math.min(100,(S.fire-2)/Math.max(1,C-2)*100):Math.min(100,(S.round||0)/L*100));
    const lab=['Сон дракона','Дракон ворочается','Подземелье дрожит','Дракон проснулся'][st];
    const fr=(C-S.fire)*(S.fireEvery||1);
    const tail=S.awake?(S.fire>=C?'огонь у края!':`до края ${fr} ${plural(fr,'раунд','раунда','раундов')}`):`${left} ${plural(left,'раунд','раунда','раундов')}`;
    w.className='wake st'+st;
    w.innerHTML=`<span class="wl">${lab}</span><span class="wbar" title="Раунд ${S.round||0} из ${L}"><i style="width:${pct.toFixed(1)}%"></i>${S.awake?'':'<b style="left:50%"></b><b style="left:75%"></b>'}</span><span class="wn">${tail}</span>`;
  }
  const g=$('mgoal'),M=S&&S.mission?missionById(S.mission):null;
  if(COOP()&&S.rooms){$('box').classList.toggle('scnDark',scnDark()&&!S.over);}
  {const tb=$('bQuest'),on=!!(COOP()&&S.rooms&&S.scn&&!S.over);if(tb.hidden===on)tb.hidden=!on;$('srow').classList.toggle('dsc',on);document.querySelector('.bottom .tools').classList.toggle('five',on);
    if(on){const dn=!!(S.scn.done&&S.exitOpen);tb.classList.toggle('done',dn);const tt=dn?'Задание и прогресс: выход открыт ✓':'Задание этажа и прогресс';if(tb.title!==tt)tb.title=tb.ariaLabel=tt;}}   // t177: «!»; t181: в нижней панели
  if(COOP()&&S.rooms&&S.scn){g.hidden=false;const h=scnHud();if(g.__h!==h){g.innerHTML=h;g.__h=h;}srowSync();return;}   // t169: цель уровня и раунды
  if(COOP()&&S.rooms){g.hidden=false;const n=Object.keys(S.rooms).length;g.innerHTML=`<i>⇣</i><b>Спуск · уровень ${S.depth}</b><span>${S.exitOpen?'лестница вниз открыта!':bossAlive()?(()=>{const b=bossAlive(),x=cell(b[0],b[1]);return `босс ${bossOf(x).n} · ${x.hp}/${x.hpMax} ♥`;})():`открыто залов: ${n}`}</span>`;srowSync();return;}
  g.hidden=!M||S.over;
  if(M&&!S.over){missionTrack();const extra=M.chip?M.chip(S,S.players[0]):'';
    const ms=(S.mst||[]).map((st,k)=>`<i class="${k?st:'wait'}">${st==='fail'?'✗':'★'}</i>`).join('');
    const html=`<i>◎</i><b>${M.goal}</b><span>· ход ${Math.max(1,S.turnNo)}${extra}</span><em class="mst">${ms}</em>`;
    if(g.__h!==html){g.innerHTML=html;g.__h=html;}}
  srowSync();
}
function srowSync(){const r=$('srow'),h=$('wake').hidden&&$('tmr').hidden&&$('mgoal').hidden;if(r.hidden!==h){r.hidden=h;if(S)size();}}
let lastFire=null;
function shortHere(p){
  const o=options(p);
  const bits=[`${p.moves} ${plural(p.moves,'шаг','шага','шагов')}`];
  if(p.ghost)bits.push('сквозь стены');
  if(o[0]&&o[0].lost)bits.push('выходы закрыты — ищи открытые плиты');
  else if(o.some(x=>x.pick))bits.push('кирка: ⚒ сквозь стену');
  else if(o.length===1&&o[0].back)bits.push('тупик, назад ↩');
  if(o.some(x=>x.jump))bits.push('пропасть: прыжок, нужно 15+');
  const nr=nearRival(p);
  if(nr)bits.push(`рядом ${nr.q.short}`);
  return bits.join(' · ');
}
function bannerHint(){return '';}
function choiceToast(p){
  if(!p||!isLocal(p)||p.cpu)return;
  const o=options(p),bits=[];
  if(p.ghost)bits.push('Зелье призрачного шага: проходи сквозь стены.');
  if(o[0]&&o[0].lost)bits.push('Выходы закрыты — ищи открытые плиты.');
  else if(o.some(x=>x.pick))bits.push('Тупик: клетки с ⚒ — кирка пробьёт стену.');
  else if(o.length===1&&o[0].back)bits.push('Тупик. Возвращайся назад.');
  if(o.some(x=>x.jump))bits.push('Перед тобой пропасть: прыжок к логову, нужно 15+.');
  if(bits.length)toast(bits.join(' '),4000);
}
function hintRollDie(){
  if(!S||S.phase!=='roll'||rolling)return;
  const p=P();if(!p||!isLocal(p)||p.cpu||lockedTurn())return;
  if(performance.now()-introSkipAt<450)return;
  const btn=$('movedie');
  if(btn){btn.classList.remove('nudge');void btn.offsetWidth;btn.classList.add('nudge');
    const done=e=>{if(!e||e.animationName==='dieNudge')btn.classList.remove('nudge');};
    btn.addEventListener('animationend',done,{once:true});}
  const el=$('rollhint');if(!el)return;
  el.hidden=false;el.textContent='Тапните по кубику';
  el.classList.remove('on');void el.offsetWidth;el.classList.add('on');
  clearTimeout(hintRollDie.t);
  hintRollDie.t=setTimeout(()=>{el.hidden=true;el.classList.remove('on');},1600);
}
function paintMovedie(p){
  const hud=$('diehud'),btn=$('movedie'),die=$('mdDie'),val=$('mdVal');
  if(!hud||!btn)return;
  const show=!!(S&&!introOn&&$('mainmenu').hidden&&!S.over&&p);
  hud.hidden=!show;
  const tvb=$('tvRetBtn');if(tvb){const ton=!!(show&&S&&S.tavern&&S.tvFree&&!S._tvEnded&&!S.over);   /* t319: только после «Продолжить заход» */tvb.hidden=!ton;if(ton)tvb.classList.toggle('done',!!(S.tvFree||S.tvOrderDone));}
  if(!show)return;
  btn.style.setProperty('--pc',p?pcol(p):css('--gold'));
  const ready=S.phase==='roll'&&isLocal(p)&&!p.cpu&&!lockedTurn()&&!rolling;
  btn.classList.toggle('ready',ready);
  if(S.phase!=='roll'||rolling){['rpSkip','rpHide','rpCloak','rpGhost'].forEach(id=>{const e=$(id);if(e)e.hidden=true;});
    const rh=$('rollhint');if(rh)rh.hidden=true;btn.classList.remove('nudge');}
  if(!rolling){
    die.classList.remove('rolling');btn.classList.remove('rolling');
    if(S.phase==='roll')val.textContent='?';
    else if(S.phase==='move'||(p.moves<=0&&S.phase!=='intro'))val.textContent=p.moves>0?p.moves:'X';   // t138: «X» во всех режимах, пока ход ещё этого героя (в т.ч. пауза после последнего шага)
    else if(S.roll)val.textContent=S.roll;
    else val.textContent='?';
  }
  if(window.DIE3D&&DIE3D.ok&&!rolling)DIE3D.show(val.textContent,ready?'ready':'idle');
  btn.setAttribute('aria-label',ready?'Бросить кубик d4':(S.phase==='move'?`Осталось шагов: ${p.moves}`:'Кубик движения d4'));
}
function paintWho(){
  // табличка «Ходит …» убрана: ход показывает подсвеченная карточка героя вверху и короткая подсказка в начале хода (см. turnToast)
  if(!S)return;
  paintMovedie(P());
}
function render(){
  try{if(typeof checkFlankAnnounce==='function')checkFlankAnnounce();}catch(e){console.error(e);}   // t346: тиски и окружение после любого изменения поля
  try{if(typeof holdBreakNow==='function')holdBreakNow();}catch(e){}   // t254: ритуал в круге прерывается сразу, как только круг опустел
  try{if(typeof checkScoutRoomClear==='function'&&S&&S.scn&&S.scn.id==='scout'&&!S.scn.done){checkScoutRoomClear();if(S.scn.got>=S.scn.need)scnCheck();}}catch(e){}   // t325: зачистка особой комнаты — при любой гибели её стражи
  hedgeSoon();
  if(S&&S.bossUp&&!S.exitOpen)exitCheck();   // t177: босс пал — открыть лестницу
  TG=null;boardDirty=true;
  if(S.awake&&lastFire!=null&&S.fire>lastFire)sfx('fireOut');lastFire=S.awake?S.fire:null;   // пламя расползлось на кольцо
  renderWake();
  S.players.forEach((p,i)=>pill(i));
  const p=P();
  paintWho();paintAP();
  const bp=$('bPotion');
  $('nPotion').textContent=p.potions>0?p.potions:'';
  bp.classList.toggle('nopot',!(p.potions>0));   // нет зелий — кнопка чёрно-белая; появилось — цвет возвращается
  const adp=adPotAvail(p);bp.classList.toggle('adp',adp);   // t127: зелий нет, но есть ролик за зелье — на серой кнопке значок ▶
  if(adp)$('nPotion').textContent='▶';
  $('bMenu').disabled=false;   // t133: меню доступно и в ход компьютера / других игроков (ход ИИ на это время встаёт на паузу)
  if(CS_IDX!=null&&$('charsheet')&&!$('charsheet').hidden)paintCharSheet();
  coachCheck();
  document.body.classList.toggle('cpu-turn',lockedTurn());
  document.body.classList.toggle('ai-turn',isCpuTurn());   // t114: ход компьютера — серые зелье/рюкзак и серые рамки окон; чужой ход живого игрока по сети серым не красим
  invWatch();turnToast();
  {const h=invHero()||p,bs=$('bScroll');bs.disabled=!h||!!introOn||isCpuTurn();bs.classList.toggle('newitem',!!(h&&INVNEW.flag[S.players.indexOf(h)]));}
  bp.disabled=busy||rolling||!isLocal(p)||!alive(p)||!['roll','move','exit'].includes(S.phase)||(adp?false:(!p.potions||p.hp>=maxHP(p)));
}
$('bPotion').onclick=()=>{const p=S&&P();if(p&&adPotAvail(p)){act('adpot');return;}act('potion');};
$('csClose').onclick=()=>closeCharSheet();
$('charsheet').addEventListener('click',e=>{if(e.target===$('charsheet'))closeCharSheet();});
$('csheet').addEventListener('click',e=>e.stopPropagation());
$('bQuest').onclick=e=>{e.stopPropagation();if(S&&COOP()&&S.scn&&$('modal').hidden)scnTask(false);};
$('mgoal').onclick=()=>{if(S&&S.mission&&!S.over&&$('modal').hidden)missionInfo();else if(S&&COOP()&&S.scn&&!S.over&&$('modal').hidden)scnInfo();};
$('bScroll').onclick=()=>{if(!S||introOn||isCpuTurn())return;openInventory();};
$('csbody').addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('.csact');if(!b||b.disabled)return;
  invDo(b.dataset.kind,b.dataset.id);
});
// активная способность класса (Котелок, Тропа следопыта): когда её можно применить
function abilPhase(p){
  const c=clsOf(p);if(!c||c.kind!=='active'||!alive(p))return 'сейчас нельзя';
  if(c.ab==='brew')return ['roll','move','exit'].includes(S.phase)?'':'сейчас нельзя';
  if(c.ab==='quickread'){   // t321: «Быстрое чтение» — активное
    if(!['roll','move'].includes(S.phase))return 'сейчас нельзя';
    if(p.qrTurn===S.turnNo)return 'уже применено в этот ход';
    return '';}
  if(c.ab==='scout'){
    if(coopOn())return S.phase==='move'&&p.ap&&(S.dph||'hero')==='hero'?'':'после броска d4';
    if(p.mode==='room')return 'в логове не нужно';
    return ['roll','move'].includes(S.phase)?'':'сейчас нельзя';}
  return 'сейчас нельзя';
}
function whyAbil(p){
  const c=clsOf(p);if(!c||c.kind!=='active')return 'сейчас нельзя';
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';
  if(!abilOk(p))return coopOn()?'уже на этом этаже':'уже использована';
  return abilPhase(p);
}
async function useAbility(){
  const p=P(),c=clsOf(p);if(busy||!c||c.kind!=='active'||!abilOk(p)||abilPhase(p))return;
  const pop=$('rollpop'),wasRoll=S.phase==='roll';if(pop)pop.hidden=true;
  if(typeof closeCharSheet==='function')closeCharSheet();
  busy=true;try{
    if(c.ab!=='quickread')abilUse(p);const sub=`${c.cls} · ${p.name}`;
    if(c.ab==='quickread'){   // t321
      p.qrTurn=S.turnNo;
      if(p.scrollTurn===S.turnNo)abilUse(p);   // второй свиток в этот ход уже разрешён — способность потрачена
      try{sfx('scroll');}catch(e){}
      addLog(`${p.name}: «${c.an}» — можно прочитать второй свиток в этот ход.`);render();
      await modal({icon:'§',iconImg:'img/btn-quickread.webp',iconCls:'ic',tone:'gold',title:c.an,sub,text:'Чародейка быстро пробегает свиток глазами: в этот ход можно прочитать ещё один свиток. Способность — раз за этаж.'});
    }
    else if(c.ab==='brew'){p.potions=(p.potions||0)+1;sfx('potion');addLog(`${p.name}: «${c.an}» — сварено зелье здоровья.`);render();
      await modal({icon:'⚗',tone:'good',img:'img/item-potion.jpg',title:c.an,sub,text:'Пара склянок, щепоть грибной пыли — и в сумке новое зелье здоровья ✚. Выпить его можно кнопкой с зельем внизу.'});}
    else if(c.ab==='scout'&&!coopOn()){
      for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)if(walkable(p.r+dr,p.c+dc))reveal(p.r+dr,p.c+dc,p.mode);
      boardFull=true;sfx('map');addLog(`${p.name}: «${c.an}» — открыты плиты вокруг.`);render();
      await modal({icon:'◎',tone:'good',img:'img/item-map.jpg',title:c.an,sub,text:'Следопыт читает следы и сквозняки: плиты на 2 клетки вокруг открыты на поле, как по обрывку карты.'});}
    else if(c.ab==='scout'){
      const fx=typeof useNoD4==='function'&&useNoD4();   // t319: без кубика — ещё личный запас ходов
      const v=p.psnTurn?1:fx?heroMoves(p):1+rnd(4);p.moves+=v;if(!fx)sfx('dice');addLog(`${p.name}: «${c.an}» — ${fx?'ещё личный запас ходов':'лишний бросок d4'}: ${v}.`);render();
      await modal({icon:'◎',tone:'good',title:c.an,sub,text:`${fx?'Ещё личный запас ходов':'Лишний бросок d4'}: ${v}. Ещё ${v} ${plural(v,'шаг','шага','шагов')} в этот ход.`});}
  }finally{busy=false;}
  if(S.over)return;
  if(S.phase==='roll'&&wasRoll)showRollPop(p);
  if(S.phase==='move')S.msg=hereMsg(p);
  render();
}
async function useScrollBag(d={}){
  const p=P();if(!alive(p)||!['roll','move'].includes(S.phase))return;
  const pop=$('rollpop'),wasRoll=S.phase==='roll';if(pop)pop.hidden=true;
  if(typeof closeCharSheet==='function')closeCharSheet();
  busy=true;try{
    if(d.id){if(!(p.scrolls||[]).includes(d.id)||(p.scrollTurn===S.turnNo&&p.qrTurn!==S.turnNo))return;   // t321
    await castScroll(p,d.id);}
    else await openScrollBag();
  }finally{busy=false;}
  if(p.mode==='dead'||p.mode==='home'){nextTurn();return;}
  if(S.phase==='roll'&&wasRoll)showRollPop(p);
  render();
};
$('rollcard').onclick=()=>{if(S&&!lockedTurn())act('roll');};
$('movedie').onclick=()=>{if(S&&!lockedTurn())act('roll');};
$('rpShoot').onclick=e=>{e.stopPropagation();if(!S||!coopOn())return;if(typeof potMenuClose==='function')potMenuClose();if(AIM){const was=!AIM.k;aimOff();render();if(was)return;}
  const h=skillHero(P());if(h&&h!==P()){toast('Дальний бой: не твой ход.',2000);return;}aimOn('shoot');};
$('rpSkill').onclick=e=>{e.stopPropagation();if(!S||!coopOn())return;
  if(typeof potMenuOpen==='function'&&potMenuOpen()){potMenuClose();if(AIM)aimOff();render();return;}   // t218: повторное нажатие закрывает выбор зелий
  if(AIM){const was=!!AIM.k;aimOff();render();if(was){toast('Выбор цели отменён — ход и перезарядка не потрачены.',1800);return;}}   // t254: эта строка была затёрта комментарием — повторное нажатие умения не отменяло прицел
  const h=skillHero(P());if(h&&h!==P()){const R=spellOf(h);toast(`${R?R.n:'Умение'}: ${h.spCd>0?`перезарядка — ещё ${h.spCd} ${plural(h.spCd,'ход','хода','ходов')}`:'не твой ход'}.`,2200);return;}aimOn('skill');};
$('rpSkip').onclick=()=>{if(S&&coopOn()&&S.phase==='move'){act('dend');return;}askSkip();};
$('rpHide').onclick=()=>askHide();
$('rpCloak').onclick=()=>act('cloak');$('rpGhost').onclick=()=>act('ghost');
// кнопка-лупа по кругу, четыре фиксированных вида: крупно на герое (zoom=2, с него начинается партия) → дальше (1) → всё подземелье (0) → t133: самый близкий (3) → снова крупно (2).
// Ручной зум (щипок/колесо) при нажатии сбрасывается: camPreset() в three3d.js возвращает камеру в штатный вид.
// t181: в «Спуске» — 3 вида по кругу: 1 ближний (zoom 3) → 2 дальше (2) → 3 ещё дальше (1) → снова 1; расстояния — DESC_Z в three3d.js
$('bZoom').onclick=()=>{if(introOn)return;zoom=coopOn()?(zoom===3?2:zoom===2?1:3):zoom===3?2:zoom===1?0:!zoom?3:1;
  if(window.camPreset)camPreset(zoom);size();follow();};
