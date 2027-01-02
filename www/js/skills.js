/* t171 (ПРЕДЛОЖЕНИЕ): заклинания «Спуска».
   Чародейка — «Огненный шар»: 2–5 клеток по прямой видимости (как выстрел), Разум d20 против той же сложности, что у выстрела,
     урон как у выстрела; тратит атаку; перезарядка 3 хода (можно через ход).
     t174 (ПРЕДЛОЖЕНИЕ): перезарядка 4 хода (t254: 3 хода у Огненного шара и Ледяных оков); попадание поджигает цель — −1 ♥ в конце фазы монстров 2 раунда; лёд Ведуньи гасит пламя;
     боссу огонь не опускает здоровье ниже 1 (добить надо самим). Ближний бой у Чародейки без штрафа.
   Ведунья — «Ледяные оковы»: монстр или босс до 3 клеток по прямой видимости скован на 2 раунда (босс — на 1): не ходит и не бьёт,
     проигранный бой с ним не стоит сердец. Без броска; тратит действие; перезарядка 4 хода. */
const SPELL={mage:{k:'fire',n:'Огненный шар',w:'огненный шар',icon:'🔥',range:5,min:2,st:'int',b:0,cd:3,burn:2,cost:'atk',verb:'сплетает в ладонях пламя'},
  seer:{k:'freeze',n:'Ледяные оковы',w:'ледяные оковы',icon:'❄',range:3,min:1,cd:3,cost:'act',turns:2,bossTurns:1},
  // t174 (ПРЕДЛОЖЕНИЕ): Страж — щит на героя (и себя) до начала своего следующего хода; Воин-гном — боевой дух отряда
  guard:{k:'shield',n:'Страж',w:'щит / баррикада',icon:'⛨',range:3,min:0,cd:3,cost:'act',heroes:true,menu:1,wallRange:3,wallHp:3,wallCd:5},   /* t244: Щит стража (КД 3) / Щит-баррикада (3 ♥, КД 5, демонтаж 0 ОД) */
  warrior:{k:'morale',n:'Боевой дух',w:'боевой дух',icon:'⚑',self:true,cd:5,cost:'act',turns:2,b:2},
  // t180 (ПРЕДЛОЖЕНИЕ): Лучница, Следопыт, Алхимик, Берсерк
  archer:{k:'aim',n:'Прицельный выстрел',w:'прицельный выстрел',icon:'◎',range:5,min:2,b:4,cd:4,cost:'atk'},
  ranger:{k:'sneak',n:'Скрытое перемещение',w:'скрытое перемещение',icon:'⇝',range:3,min:1,cd:4,cost:'act',cells:1},   /* t203: вместо «Чутья» — перенос на выбранную клетку до 4 (как телепорт) */
  alch:{k:'flask',n:'Зелья алхимика',w:'зелье',icon:'⚗',range:3,min:0,cd:4,cost:'act',heroes:true,heal:1,menu:1},   /* t203: выбор из 3 зелий (лечение / масло / кислота), общая перезарядка 4 */
  orc:{k:'charge',n:'Натиск',w:'натиск',icon:'⇶',range:3,min:1,b:6,cd:4,cost:'atk',knock:3}};   /* t197u: бонус +6 (было +3); t195: knock — выживший отлетает на 3 клетки */
const SENSE_B=2;   // t180: обезвреживание рядом со Следопытом
const senseB=p=>coopOn()&&p&&p.r!=null&&S.players.some(q=>alive(q)&&q.cls==='ranger'&&q.mode==='out'&&q.r!=null&&cheb(q.r,q.c,p.r,p.c)<=1)?SENSE_B:0;
const ICON_OF={fire:'fire',freeze:'frost',shield:'shield',morale:'morale',aim:'aim',sense:'sense',sneak:'sense',flask:'flask',charge:'charge'};   // t203: временный значок «Скрытого перемещения» — от «Чутья»
// t180: «Натиск» — 8 направлений, до 3 клеток: путь по открытым проходам, через пустые клетки (ловушки — можно, сработают), в конце — монстр или босс
const STEP8=[[-1,0,'U'],[1,0,'D'],[0,-1,'L'],[0,1,'R'],[-1,-1,'U','L'],[-1,1,'U','R'],[1,-1,'D','L'],[1,1,'D','R']];
function stepOk(a,b,s){if(!s[3])return passOpen(a,b,s[2]);const [d1,d2]=[s[2],s[3]];return passOpen(a,b,d1)&&passOpen(a,b,d2)&&passOpen(a+D[d1][0],b+D[d1][1],d2)&&passOpen(a+D[d2][0],b+D[d2][1],d1);}
function chargeFree(p,r,c){const x=cell(r,c);if(!x||!x.rev||x.block||x.col||x.swall||scnSolid(x)||x.ev==='monster'||x.ev==='boss')return false;
  return !S.players.some(q=>q!==p&&(alive(q)||q.mode==='dead')&&q.r===r&&q.c===c);}
function chargeTargets(p){const R=SPELL.orc,out=[];if(!p||p.r==null||!alive(p))return out;
  for(const s of STEP8){let a=p.r,b=p.c,path=[];for(let k=1;k<=R.range;k++){if(!stepOk(a,b,s))break;const r=a+s[0],c=b+s[1];if(!inB(r,c))break;const x=cell(r,c);
      if(isFoe(x)&&!(x.ev==='monster'&&x.mon===7&&!x.mimicOpen)){out.push({r,c,d:k,path:path.slice(),boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});break;}
      if(!chargeFree(p,r,c))break;path.push([r,c]);a=r;b=c;}}
  return out;}
const MORALE_B=2;
const spellOf=p=>{if(!coopOn()||!p)return null;const c=clsOf(p);return c&&SPELL[c.id]||null;};
function spellTargets(p,pot){if(S&&skillFxOn()&&window.TV_SKILLS&&AIM&&AIM.tvSpec)return TV_SKILLS.targets(p,AIM.tvSpec);const R=spellOf(p);if(!R||!alive(p)||p.r==null||p.mode!=='out')return [];
  if(R.self)return [{r:p.r,c:p.c,d:0,self:true,m:{n:p.name}}];   // t174: боевой дух — без цели
  if(R.k==='aim')return shootTargets(p);   // t180: прицельный — те же цели, что у выстрела
  if(R.k==='charge')return chargeTargets(p);
  if(R.k==='sneak')return sneakTargets(p);   // t203
  if(R.k==='shield')return pot==='wall'?wallTargets(p):S.players.map((q,i)=>({q,i})).filter(({q})=>alive(q)&&q.mode==='out'&&q.r!=null&&cheb(p.r,p.c,q.r,q.c)<=R.range&&shotLine(p,p.r,p.c,q.r,q.c,true)).map(({q,i})=>({r:q.r,c:q.c,d:cheb(p.r,p.c,q.r,q.c),hero:true,hi:i,m:{n:q===p?`${q.name} (сам)`:q.name}}));   // t235: Страж — щит или стена
  if(R.menu)return potTargets(p,pot||'heal');   // t203: Алхимик — цели зависят от выбранного зелья
  if(R.heroes)return S.players.map((q,i)=>({q,i})).filter(({q})=>alive(q)&&q.mode==='out'&&q.r!=null&&cheb(p.r,p.c,q.r,q.c)<=R.range&&shotLine(p,p.r,p.c,q.r,q.c,true))   // t174: щит — на героя до 3 клеток, видимость только через стены
    .map(({q,i})=>({r:q.r,c:q.c,d:cheb(p.r,p.c,q.r,q.c),hero:true,hi:i,m:{n:q===p?`${q.name} (сам)`:q.name}}));
  const RR=scnDark()?Math.min(2,R.range):R.range,out=[];
  for(let r=p.r-RR;r<=p.r+RR;r++)for(let c=p.c-RR;c<=p.c+RR;c++){if(!inB(r,c))continue;
    const d=cheb(p.r,p.c,r,c);if(d<R.min)continue;const x=cell(r,c);if(!isFoe(x)){if(R.k==='fire'&&pudOilAt(r,c)&&!S.players.some(q=>q.r===r&&q.c===c&&alive(q))&&shotLine(p,p.r,p.c,r,c))out.push({r,c,d,pud:true,m:{n:'масляная лужа'}});else if(R.k==='freeze'&&pudOilAt(r,c)&&(d===1?nearP(p,r,c)||shotLine(p,p.r,p.c,r,c):shotLine(p,p.r,p.c,r,c)))out.push({r,c,d,pud:true,m:{n:'масляная лужа'}});continue;}   // t203: огненный шар поджигает масло; t235: Ведунья замораживает масло
    if(R.k==='freeze'&&x.frz>0&&!pudOilAt(r,c))continue;
    if(d===1&&R.k==='freeze'?nearP(p,r,c)||shotLine(p,p.r,p.c,r,c):shotLine(p,p.r,p.c,r,c))out.push({r,c,d,boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});}
  return out;}
function whySpell(p,core){const R=spellOf(p);if(!R)return 'умения нет';
  if(!core){if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';if(busy||rolling)return 'подожди';}
  if(S.phase!=='move'||!p.ap)return 'сначала брось d4';
  if(p.spCd>0)return `перезарядка: ещё ${p.spCd} ${plural(p.spCd,'ход','хода','ходов')}`;
  if(!(p.ap[R.cost]>0))return R.cost==='atk'?'атака в этом ходу уже потрачена':'действие в этом ходу уже потрачено';
  if(!spellTargets(p).length&&R.heroes&&!R.menu)return `нет героя в пределах ${R.range} клеток`;
  if(!spellTargets(p).length&&R.k==='sneak')return `нет свободной открытой клетки в пределах ${R.range}`;
  if(!spellTargets(p).length&&R.k==='charge')return 'нет монстра на прямой линии до 3 клеток (стены и фигуры мешают рывку)';
  if(R.k==='aim'&&ammoOf(p)<=0)return ammoCl(p).no;   // t195
  if(!spellTargets(p).length&&R.k==='aim')return `нет цели в пределах ${rangedOf(p)?rangedOf(p).range:R.range} клеток — стены, монстры и герои закрывают линию`;
  if(!spellTargets(p).length)return `нет цели в пределах ${R.range} клеток${R.min>1?` (ближе ${R.min} — нельзя)`:''}: стены, монстры и герои закрывают линию`;
  return '';}
const canSpell=p=>!!(spellOf(p)&&!whySpell(p,true));
async function spellAct(d){if(d&&d.tv&&S&&skillFxOn()&&window.TV_SKILLS)return TV_SKILLS.cast(P(),d);
  const p=P(),R=spellOf(p);if(!coopOn()||S.phase!=='move'||busy||!R||R.k!==d.k||whySpell(p,true))return;
  if(R.k==='flask'&&d.pot&&!POT[d.pot])return;if(R.k==='shield'&&d.pot&&!GUARD_ACT[d.pot])return;
  const t=spellTargets(p,d.pot).find(x=>x.r===d.r&&x.c===d.c);if(!t)return;
  busy=true;aimOff();p.ap[R.cost]--;{const _cd=(R.k==='shield'&&d.pot==='wall')?(R.wallCd||5):R.cd;p.spCd=p.cdRed?Math.max(2,_cd-p.cdRed):_cd;if(typeof passiveCd==='function')p.spCd=passiveCd(p,p.spCd);}if(R.k==='aim')p.ammo--;   /* t195: прицельный тоже тратит стрелу/болт */
  try{if(R.k==='aim')await rangedShot(p,t,{...rangedOf(p),k:'aim',n:R.n,cd:R.cd,b:(rangedOf(p).b||0)+R.b,aim:1});
    else if(R.k==='sense')await senseCast(p,R);else if(R.k==='sneak')await sneakCast(p,t,R);else if(R.k==='flask'){if(d.pot==='oil'||d.pot==='acid')await throwCast(p,t,d.pot,R);else await flaskCast(p,t,R);}else if(R.k==='charge')await chargeCast(p,t,R);
    else if(R.k==='fire'){if(t.pud)await igniteCast(p,t,R);else{await rangedShot(p,t,R);if(pudIgnite(t.r,t.c,p))await wait(500);}}else if(R.k==='shield'){if(d.pot==='wall')await wallCast(p,t,R);else await shieldCast(p,t,R);}else if(R.k==='morale')await moraleCast(p,R);else await freezeCast(p,t,R);}catch(e){console.error(e);}
  descAfter(p);}
// t174: «Щит стража» — до начала следующего хода Стража герой не теряет сердец от атак, ловушек и огня
const shielded=p=>!!(p&&coopOn()&&p.shBy!=null);
async function shieldCast(p,t,R){const q=S.players[t.hi];if(!q)return;if(q!==p)faceHero(p,q.r,q.c);q.shBy=S.players.indexOf(p);sfx('success');boardDirty=true;render();
  addLog(`${p.name}: «${R.n}» — ${q===p?'на себя':q.name} до следующего хода Стража.`);
  await modal({icon:'⛨',tone:'good',iconImg:q.portrait!=null?PORTRAITS[q.portrait]:null,title:`${R.n}: ${q.name}`,sub:`Страж · ${p.name}`,
    text:`${p.name} ${q===p?'поднимает щит':'прикрывает соратника щитом'}. До начала следующего хода Стража ${q===p?'он':q.name} не теряет сердец: ни от ударов, ни от ловушек, ни от огня и стрел.\n\nПерезарядка: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
// t174: «Боевой дух» — +2 ко всем проверкам на 2 хода. t234: только гном и союзники в том же зале (Спуск: зал RS×RS);
//   вне Спуска (нет S.rooms) — союзники не дальше 4 клеток (манхэттен).
function moraleZone(p,q){if(q===p)return true;if(S.rooms&&typeof RS!=='undefined'){return Math.floor(q.r/RS)===Math.floor(p.r/RS)&&Math.floor(q.c/RS)===Math.floor(p.c/RS);}
  return Math.abs(q.r-p.r)+Math.abs(q.c-p.c)<=4;}
async function moraleCast(p,R){const who=S.players.filter(q=>alive(q)&&moraleZone(p,q));who.forEach(q=>{q.mor=Math.max(q.mor||0,R.turns);});sfx('dwarfHorn');boardDirty=true;render();
  const oth=who.filter(q=>q!==p),names=oth.map(q=>q.name).join(', ');
  addLog(oth.length?`${p.name}: «${R.n}» — в зале вдохновлены ${p.name}, ${names}: +${MORALE_B} ко всем проверкам на ${R.turns} хода.`:`${p.name}: «${R.n}» — в зале никого из отряда, вдохновлён только он сам: +${MORALE_B} ко всем проверкам на ${R.turns} хода.`);
  await modal({icon:'⚑',tone:'gold',title:R.n,sub:`Воин · ${p.name}`,
    text:`${p.name} бьёт топором о щит и ревёт боевой клич. ${oth.length?`Клич слышат все в этом зале: ${p.name}, ${names}`:`В зале больше никого из отряда — вдохновлён только ${p.name}`}: +${MORALE_B} ко всем проверкам d20 на ${R.turns} хода.\n\nДействует только в пределах одного зала.\nПерезарядка: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
// t180: «Чутьё следопыта» — скрытые ловушки на клетках в радиусе 4 становятся видны
async function senseCast(p,R){let n=0;
  for(let r=p.r-R.rad;r<=p.r+R.rad;r++)for(let c=p.c-R.rad;c<=p.c+R.rad;c++){if(!inB(r,c))continue;const x=cell(r,c);
    if(x.rev&&x.ev==='trap'&&!x.visited){x.visited=true;if(x.trap==null)x.trap=rnd(TRAPS.length);n++;}}
  sfx('rangerSkill');boardDirty=true;boardFull=true;render();
  addLog(`${p.name}: «${R.n}» — ${n?`найдено ловушек: ${n}`:'скрытых ловушек рядом нет'}.`);
  await modal({icon:'⌖',tone:'good',iconImg:p.portrait!=null?PORTRAITS[p.portrait]:null,title:R.n,sub:`Следопыт · ${p.name}`,
    text:`${p.name} припадает к земле, слушает камень и замечает то, что другие пропустили.\n\n${n?`Раскрыто скрытых ловушек: ${n} (в ${R.rad} клетках).`:`В ${R.rad} клетках скрытых ловушек нет.`}\n\nПока Следопыт стоит рядом (соседняя клетка или та же), обезвреживание любой ловушки: +${SENSE_B}.\n\nПерезарядка: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
// t180: «Целебная склянка» — яд и горение долой, +1 ♥ (не выше максимума)
async function flaskCast(p,t,R){
  if(t.pris){const so=prisLive();if(!so)return;const h0=so.hp;so.hp=Math.min(so.hpMax,so.hp+R.heal);faceHero(p,t.r,t.c);sfx('potion');boardDirty=true;boardFull=true;render();   // t203: лечение и для пленника
    const tx=so.hp>h0?`+${so.hp-h0} ♥ (${so.hp} из ${so.hpMax})`:'сердца и так полные';addLog(`${p.name}: «${POT.heal.n}» — пленник: ${tx}.`);
    await modal({icon:'✚',tone:'good',title:`${POT.heal.n}: пленник`,sub:`Алхимик · ${p.name}`,text:`${p.name} бросает пленнику склянку с целебным зельем.\n\nПленник: ${tx}.\n\nПерезарядка зелий: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});return;}
  const q=S.players[t.hi];if(!q)return;const was=cureAll(q);
  const h0=q.hp;q.hp=Math.max(q.hp,Math.min(maxHP(q),q.hp+R.heal));sfx('potion');boardDirty=true;render();
  const tx=`${was.length?`снято: ${was.join(', ')}; `:''}${q.hp>h0?`+${q.hp-h0} ♥ (${q.hp} из ${maxHP(q)})`:'сердца и так полные'}`;
  addLog(`${p.name}: «${R.n}» — ${q===p?'себе':q.name}: ${tx}.`);
  await modal({icon:'⚗',tone:'good',iconImg:q.portrait!=null?PORTRAITS[q.portrait]:null,title:`${R.n}: ${q.name}`,sub:`Алхимик · ${p.name}`,
    text:`${p.name} ${q===p?'залпом выпивает':'бросает соратнику'} склянку с целебным зельем — оно снимает все недуги и отрицательные эффекты.\n\n${q.name}: ${tx}.\n\nПерезарядка зелий: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
// t180: «Натиск» — рывок по прямой (ловушки на пути срабатывают), затем бой с +3 к Силе
async function chargeCast(p,t,R){const rm0=roomAt(p.r,p.c);addLog(`${p.name}: «${R.n}» — рывок к цели: ${t.m.n}!`);if(typeof playHeroAtkSfx==='function')playHeroAtkSfx(p,'charge');else sfx('orcRoar');
  for(const [r,c] of t.path){p.r=r;p.c=c;newLeg(p);p.trail=[[r,c]];boardDirty=true;render();await wait(160);
    const x=cell(r,c);if(x.ev==='trap'){x.visited=true;await wait(120);await descCellTrap(p,x);if(!alive(p)||p.stun>0)return;}}
  try{follow();}catch(e){}
  if(roomAt(p.r,p.c)!==rm0)try{await roomTrapCheck(p);}catch(e){}
  if(!alive(p))return;
  const x=cell(t.r,t.c);if(!isFoe(x))return;const boss=x.ev==='boss',hp0=p.hp,mhp0=x.hp!=null?x.hp:(boss?null:monHp(x.mon));   // t254: у монстра без заранее выданных ♥ (hp==null) отброс/оглушение раньше не срабатывали
  p.chargeB=R.b;S.modalOwner=p;
  try{if(boss){S.monObj=bossOf(x);S.monCell=[t.r,t.c];await resolve('monster',p);}else{S.monFix=x.mon;S.monCell=[t.r,t.c];await resolve('monster',p);}}
  finally{p.chargeB=0;S.monObj=null;S.monFix=null;S.monCell=null;S.modalOwner=null;}
  if(boss)try{bossHitFx(bossOf(x),p,hp0,t.r,t.c);}catch(e){}
  if(alive(p)&&isFoe(cell(t.r,t.c))&&mhp0!=null&&cell(t.r,t.c).hp<mhp0)try{await chargeKnock(p,t,R);}catch(e){console.error(e);}   /* t195: удар достиг цели, но враг выжил — отлетает */
  if(alive(p))descSpot(p);}
/* t195 (ПРЕДЛОЖЕНИЕ): отброс после «Натиска». Если удар попал (−♥), но враг жив — он отлетает от Орка по линии удара на KNOCK_N клеток
   (босс — на KNOCK_BOSS; мимик, стоящий как сундук, не отлетает). Летит клетка за клеткой и останавливается перед препятствием:
   стеной/проёмом без прохода, глыбой (в т. ч. «клеткой со скелетом»), колонной, алтарём/пленником/приманкой (x.so), вещью/ловушкой/торговцем,
   другим монстром или боссом, героем (живым или павшим), лестницей, непросмотренной клеткой. Нет места ни на одну клетку — остаётся на месте. */
const KNOCK_BOSS=1;
function knockFreeCell(r,c){const y=cell(r,c);return !!y&&!!y.rev&&!y.block&&!y.col&&!y.swall&&!scnSolid(y)&&!y.ev&&!y.stairs&&!y.stairsHid&&!S.players.some(q=>q.r===r&&q.c===c&&(alive(q)||q.mode==='dead'));}
function knockCells(fr,fc,dr,dc,max){const s=STEP8.find(q=>q[0]===dr&&q[1]===dc),out=[];if(!s)return out;let a=fr,b=fc;
  for(let k=0;k<max;k++){if(!stepOk(a,b,s))break;const r=a+dr,c=b+dc;if(!inB(r,c)||!knockFreeCell(r,c))break;out.push([r,c]);a=r;b=c;}
  return out;}
async function chargeKnock(p,t,R){const x=cell(t.r,t.c);if(!isFoe(x)||(x.ev==='monster'&&x.mon===7&&!x.mimicOpen))return;
  const boss=x.ev==='boss',nm=boss?bossOf(x).n:MONSTERS[x.mon].n,dr=Math.sign(t.r-p.r),dc=Math.sign(t.c-p.c);if(!dr&&!dc)return;
  const cs=knockCells(t.r,t.c,dr,dc,boss?KNOCK_BOSS:R.knock),n=cs.length;sfx('wall');buzz(90);
  if(!n){x.stunT=KNOCK_STUN;x.awake=true;   // t254: отбросить некуда (стена/край/занято) — враг всё равно оглушён и падает на месте
    addLog(`${p.name}: «${R.n}» — ${nm} упирается и не может отлететь, но оглушён на ${KNOCK_STUN} хода: лежит, не ходит и не отвечает на атаки.`);toast(`${nm} оглушён (отлететь некуда)`,2000);boardDirty=true;boardFull=true;render();await wait(500);return;}
  const [r1,c1]=cs[n-1],y=cell(r1,c1);
  Object.assign(y,{ev:x.ev,mon:x.mon,boss:x.boss,hp:x.hp,hpMax:x.hpMax,awake:true,visited:false,from:[t.r,t.c],fly:1,trap:null,tag:x.tag||null,elit:x.elit||null,frz:x.frz||null,brn:x.brn||null,brnBy:x.brnBy??null,bt:x.bt||0,mimicOpen:!!x.mimicOpen});
  Object.assign(x,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,tag:null,elit:null,frz:null,brn:null,brnBy:null,bt:null,mimicOpen:false});monFxMove(x,y);
  y.stunT=KNOCK_STUN;y.oilSk=null;   // t247: оглушён — фигурка падает, 2 хода не ходит и не отвечает на провал атаки
  addLog(`${p.name}: «${R.n}» — ${nm} отлетает на ${n} ${plural(n,'клетку','клетки','клеток')} и оглушён на ${KNOCK_STUN} хода: лежит, не ходит и не отвечает на атаки.`);toast(`${nm} отброшен на ${n} кл. и оглушён`,2000);
  boardDirty=true;boardFull=true;render();try{lookCell(r1,c1,1200);}catch(e){}await wait(700);}
async function freezeCast(p,t,R){faceHero(p,t.r,t.c);
  if(t.pud){if(window.shotFx)try{shotFx(p.r,p.c,t.r,t.c,true,'ice');}catch(e){}await wait(300);
    pudFreeze(t.r,t.c,p);sfx('success');
    addLog(`${p.name}: «${R.n}» — масляная лужа схватывается голубым льдом на ${PUD_ICE_T} хода.`);
    await modal({icon:'❄',tone:'good',title:`${R.n}: ледяная лужа`,sub:`Ведунья · ${p.name}`,
      text:`Мороз пробегает по маслу — лужа превращается в скользкий голубой лёд на ${PUD_ICE_T} хода. Враги на льду падают и не могут встать, пока лёд не растает; герой, ступив на лёд, тоже падает (союзник может поднять его, наступив на клетку).\n\nПерезарядка: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});return;}
  const x=cell(t.r,t.c),boss=x.ev==='boss',n=boss?R.bossTurns:R.turns;faceMon(t.r,t.c,p.r,p.c);
  if(!boss&&x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}
  if(x.brn){x.brn=null;x.brnBy=null;addLog(`${t.m.n}: лёд погасил пламя.`);}   // t174: заморозка тушит поджог
  x.frz=n;x.awake=true;
  const frozePud=pudFreeze(t.r,t.c,p);   // t235: если враг стоит на масле — замораживаем и лужу
  // t235: отталкивание в упор (ортогонально, dist === 1, без стены/закрытой двери)
  let pushed=false,fr=t.r,fc=t.c;
  const dr=t.r-p.r,dc=t.c-p.c;
  if(Math.abs(dr)+Math.abs(dc)===1){
    const dir=dr===-1?'U':dr===1?'D':dc===-1?'L':'R',nr=t.r+dr,nc=t.c+dc;
    if(passOpen(p.r,p.c,dir)&&inB(nr,nc)&&passOpen(t.r,t.c,dir)&&knockFreeCell(nr,nc)){
      const y=cell(nr,nc);
      Object.assign(y,{ev:x.ev,mon:x.mon,boss:x.boss,hp:x.hp,hpMax:x.hpMax,awake:true,visited:false,from:[t.r,t.c],fly:1,trap:null,tag:x.tag||null,elit:x.elit||null,frz:x.frz||null,brn:x.brn||null,brnBy:x.brnBy??null,bt:x.bt||0,mimicOpen:!!x.mimicOpen});
      Object.assign(x,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,tag:null,elit:null,frz:null,brn:null,brnBy:null,bt:null,mimicOpen:false});
      monFxMove(x,y);if(pudIceAt(nr,nc)){y.iceFall=1;}else{y.iceFall=null;}
      pushed=true;fr=nr;fc=nc;}}
  sfx('success');boardDirty=true;boardFull=true;render();
  addLog(`${p.name}: «${R.n}» — ${t.m.n} скован льдом на ${n} ${plural(n,'раунд','раунда','раундов')}${pushed?' и оттолкнут на 1 клетку назад':''}${frozePud?'; лужа масла под ним заледенела':''}.`);
  if(window.shotFx)try{shotFx(p.r,p.c,fr,fc,true,'ice');}catch(e){}
  await modal({icon:'❄',tone:'good',title:`${R.n}: ${t.m.n}`,sub:`Ведунья · ${p.name}`,
    text:`Иней ползёт по камню, и ${t.m.n.toLowerCase()} замирает в ледяной корке на ${n} ${plural(n,'раунд','раунда','раундов')}: не ходит и не бьёт.${pushed?' Удар холода в упор отталкивает врага на 1 клетку назад.':''}${frozePud?` Лужа масла под ним превратилась в лёд на ${PUD_ICE_T} хода.`:''} Проигранный бой с ним не стоит сердец — самое время бить.\n\nПерезарядка: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
// прицеливание — только на этом устройстве (в состояние партии не входит)
let AIM=null,aimRaf=0;
function aimOn(mode){const p=P(),SP=mode==='skill'?spellOf(p):mode==='shoot'?null:!rangedOf(p)&&spellOf(p);   // t180: mode — 'shoot' (дальний бой) / 'skill' (умение)
  if(mode==='skill'&&!SP){toast('У этого героя нет умения.',2000);return;}
  if(SP){if(S&&S.tavern&&window.TV_SKILLS){TV_SKILLS.openMenu(p);return;}
    if(typeof descProgOn==='function'&&descProgOn()&&descExtraSpecs(p).length){if(typeof potMenuOpen==='function'&&potMenuOpen()){potMenuClose();return;}descSkillMenu(p);return;}   // t356: изученные узлы дерева
    const w=whySpell(p);if(w){if(SP.k==='shield'&&canDismantle(p)){potMenu(p);return;}toast(`${SP.n}: ${w}.`,2600);return;}   // t244: Страж может открыть меню для демонтажа щита даже на КД
    if(SP.self){act('shoot',{r:p.r,c:p.c,k:SP.k});return;}   // t174: боевой дух — сразу, без прицела
    if(SP.menu){potMenu(p);return;}   // t203: Алхимик — выбор из трёх зелий
    if(SP.cells){AIM={turn:S.turnNo,list:[],k:SP.k,cells:true};aimFrame(true);aimPaint();toast(`${SP.n}: нажми на свободную открытую клетку в пределах ${SP.range} клеток (подсвечены).`,2800);render();return;}   // t203: Следопыт — клетка
    if(SP.heroes){AIM={turn:S.turnNo,list:spellTargets(p),k:SP.k};aimFrame(true);aimPaint();toast(`${SP.n}: нажми на прицел над героем (до ${SP.range} клеток, можно на себя).`,2600);render();return;}
    AIM={turn:S.turnNo,list:spellTargets(p),k:SP.k};aimFrame(true);aimPaint();
    toast(SP.k==='charge'?`${SP.n}: выбери монстра на прямой линии (до ${SP.range} клеток) — рывок и удар +${SP.b}.`:SP.k==='aim'?`${SP.n}: выбери цель (${rangedOf(p).w}, до ${rangedOf(p).range} клеток, +${SP.b} к Ловкости).`:`${SP.n}: нажми на прицел над монстром (${SP.min>1?SP.min+'–':'до '}${SP.range} клеток).`,2600);render();return;}
  const w=whyShoot(p);if(w){toast(`Дальний бой: ${w}.`,2600);return;}
  AIM={turn:S.turnNo,list:shootTargets(p)};aimFrame(true);aimPaint();toast(`Выбери цель: нажми на прицел над монстром (${rangedOf(p).w}, до ${rangedOf(p).range} клеток).`,2600);render();}
function aimOff(){if(!AIM)return;const z=AIM.z;AIM=null;aimPaint();aimFrame(false,z);}
// пока выбираешь цель — камера отъезжает и смотрит на стрелка и цели (на телефоне в крупном виде они за краем экрана); потом вид возвращается
function aimFrame(on,z0){try{const p=P();
  if(on){let r=p.r,c=p.c;AIM.list.forEach(t=>{r+=t.r;c+=t.c;});r/=AIM.list.length+1;c/=AIM.list.length+1;AIM.z=zoom;
    if(zoom>=2){zoom=1;if(window.camPreset)camPreset(1);size();}lookCell(r,c,600000);}
  else{lookCell(p.r,p.c,1);if(z0!=null&&zoom!==z0){zoom=z0;if(window.camPreset)camPreset(zoom);size();}}}catch(e){}}
// t308: единый 2-шаговый предпросмотр области для ВСЕХ атак по площади (AoE)
function isAoeAim(A){
  if(!A)return false;
  if(A.tvSpec&&window.TV_SKILLS&&TV_SKILLS.isAoeSpec)return TV_SKILLS.isAoeSpec(A.tvSpec);
  return !!(A.k==='flask'&&(A.pot==='oil'||A.pot==='acid'));
}
function aoePreviewInfo(A,r,c){
  if(!A||r==null||c==null)return null;
  if(A.tvSpec&&window.TV_SKILLS&&TV_SKILLS.previewInfo)return TV_SKILLS.previewInfo(A,r,c);
  if(A.k==='flask'&&(A.pot==='oil'||A.pot==='acid')){
    const p=P();if(!p)return null;
    const cells=pudCells(r,c,[p.r,p.c]);
    const foes=cells.filter(([a,b])=>isFoe(cell(a,b)));
    const allies=cells.filter(([a,b])=>S.players.some(q=>alive(q)&&q.mode==='out'&&q.r===a&&q.c===b));
    return{cells,foes,allies,friendly:false,warnAlly:allies.length>0,title:(POT[A.pot]&&POT[A.pot].n)||'Бутыль',zoneLabel:'2×2',kind:A.pot};
  }
  return null;
}
window.isAoeAim=isAoeAim;window.aoePreviewInfo=aoePreviewInfo;
function aimSetPreview(r,c){
  if(!AIM)return;
  AIM.preview={r,c};
  aimPaint();
  if(window.render)render();
}
function aimConfirm(){
  if(!AIM||!AIM.preview)return;
  const {r,c}=AIM.preview;
  aimShoot({r,c});
}
window.aimSetPreview=aimSetPreview;window.aimConfirm=aimConfirm;
function aimPaint(){const L=$('aimLayer');if(!L)return;
  if(!AIM){L.innerHTML='';L.hidden=true;return;}
  L.hidden=false;
  const aoe=isAoeAim(AIM),pv=aoe&&AIM.preview?aoePreviewInfo(AIM,AIM.preview.r,AIM.preview.c):null;
  L.innerHTML=AIM.list.map((t,i)=>{
    const sel=!!(AIM.preview&&AIM.preview.r===t.r&&AIM.preview.c===t.c);
    return `<div class="aimt${t.boss?' boss':''}${sel?' sel':''}" role="button" tabindex="0" data-i="${i}" aria-label="Выбрать: ${esc(t.m.n)}"><i></i><span>${esc(t.m.n)}</span></div>`;
  }).join('');
  if(pv){
    const cnt=pv.friendly?pv.allies.length:pv.foes.length;
    const cntTxt=pv.friendly?(cnt?`Союзников: <b>${cnt}</b>`:'Нет союзников'):(cnt?`Заденет врагов: <b>${cnt}</b>`:'Нет целей');
    const warnHtml=pv.warnAlly?`<span class="aoewarn">⚠ Заденет союзника!</span>`:'';
    const rotHtml=(AIM.tvSpec&&AIM.tvSpec.zone==='1x2')?`<button type="button" class="aoerot" aria-label="Повернуть зону 1×2">↻ ${AIM.orient==='h'?'Гориз.':'Верт.'}</button>`:'';
    L.insertAdjacentHTML('beforeend',
      `<div class="aoebar" role="dialog" aria-label="Подтверждение области">
        <div class="aoehd"><span class="aoename">${esc(pv.title)}</span>${pv.zoneLabel?`<span class="aoezone">${esc(pv.zoneLabel)}</span>`:''}<span class="aoecnt">${cntTxt}</span>${warnHtml}</div>
        <div class="aoebtns">${rotHtml}<button type="button" class="aoeok" data-aoe="ok">✓ Применить</button><button type="button" class="aoeno" data-aoe="no">✕ Отмена</button></div>
      </div>`);
    L.querySelector('.aoeok').onclick=e=>{e.stopPropagation();aimConfirm();};
    L.querySelector('.aoeno').onclick=e=>{e.stopPropagation();aimOff();render();toast('Выбор области отменён — ход и перезарядка не потрачены.',1800);};
    const rb=L.querySelector('.aoerot');
    if(rb)rb.onclick=e=>{e.stopPropagation();AIM.orient=AIM.orient==='h'?'v':'h';aimPaint();render();};
  }else{
    L.insertAdjacentHTML('beforeend','<button type="button" class="aimcancel" aria-label="Отмена выбора цели">✕ Отмена</button>');   // t254: явная отмена выбора цели/клетки
    L.querySelector('.aimcancel').onclick=e=>{e.stopPropagation();aimOff();render();toast('Выбор цели отменён — ход и перезарядка не потрачены.',1800);};
    if(AIM&&AIM.tvSpec&&window.TV_SKILLS)TV_SKILLS.paintAimExtra(L);
  }
  L.querySelectorAll('.aimt').forEach(b=>b.onclick=e=>{
    e.stopPropagation();const t=AIM&&AIM.list[+b.dataset.i];if(!t)return;
    if(isAoeAim(AIM))aimSetPreview(t.r,t.c);else aimShoot(t);
  });
  if(!aimRaf)aimRaf=requestAnimationFrame(aimPlace);}
function aimShoot(t){if(!t)return;if(AIM&&AIM.tv){const tv=AIM.tv,orient=AIM.orient||'h';aimOff();act('shoot',{r:t.r,c:t.c,k:'tv',tv,orient});return;}const k=AIM&&AIM.k,pot=AIM&&AIM.pot;aimOff();act('shoot',k?(pot?{r:t.r,c:t.c,k,pot}:{r:t.r,c:t.c,k}):{r:t.r,c:t.c});}   // t171: k — заклинание (тот же a:'shoot')
window.aimTap=(r,c)=>{if(!AIM)return false;if(AIM.tvSpec&&window.TV_SKILLS)return TV_SKILLS.aimTap(r,c);if(AIM.cells){const t=spellTargets(P(),AIM.pot).find(x=>x.r===r&&x.c===c);
    if(t){if(isAoeAim(AIM)){aimSetPreview(t.r,t.c);return true;}aimShoot(t);render();return true;}
    const p=P();if(AIM.k==='sneak'||(p&&p.r===r&&p.c===c&&!isAoeAim(AIM))){aimOff();render();toast('Выбор клетки отменён — ход и перезарядка не потрачены.',1800);return true;}   // t258: Следопыт — тап мимо подсвеченных клеток (или по себе) отменяет «Скрытое перемещение»
    toast(AIM.pot==='wall'?'Щит-баррикада ставится на свободную клетку в зале, в проходе или напротив него (до 3 кл.). Отмена — «✕ Отмена» или тап по своему герою.':`Слишком далеко или закрытая клетка: бросок — до ${PUD_R} клеток. Отмена — «✕ Отмена».`,2200);render();return true;}   // t203: бутыль — на любую клетку
  const t=AIM.list.find(x=>x.r===r&&x.c===c);if(t){if(isAoeAim(AIM))aimSetPreview(t.r,t.c);else aimShoot(t);}else aimOff();render();return true;};
function cellScreenPos(r,c,h){if(window.cellScreen&&document.body.classList.contains('three'))return cellScreen(r,c,h);
  const b=$('board');if(!b)return null;const q=b.getBoundingClientRect();return{x:q.left+(c+.5)*q.width/N,y:q.top+(r+.5)*q.height/N};}
function aimPlace(){aimRaf=0;if(!AIM)return;const L=$('aimLayer'),bx=$('box').getBoundingClientRect();
  [...L.querySelectorAll('.aimt')].forEach((el)=>{const t=AIM.list[+el.dataset.i];const q=t&&cellScreenPos(t.r,t.c,t.boss?2.1:1.6);
    const ok=!!q&&q.x>=bx.left-4&&q.x<=bx.right+4&&q.y>=bx.top-4&&q.y<=bx.bottom+4;el.style.display=ok?'':'none';if(ok){el.style.left=q.x+'px';el.style.top=q.y+'px';}});
  aimRaf=requestAnimationFrame(aimPlace);}
function weaponB(p,m={}){
  let w=m.undead&&p.silver?{b:5,t:'серебряный клинок'}:p.sword&&!m.noSword?{b:2,t:'меч'}:{b:0,t:''};
  // «Спуск»: с двумя клинками в руке только один — тот, что экипирован (смена оружия — действие)
  if(coopOn()&&p&&p.sword&&p.silver)w=wpnOf(p)==='silver'?(m.undead?{b:5,t:'серебряный клинок'}:{b:0,t:''}):(!m.noSword?{b:2,t:'меч'}:{b:0,t:''});
  if(p&&p.burnTurn&&!(typeof passiveNoPain==='function'&&passiveNoPain(p))){w.b-=3;w.t=w.t?w.t+', ожог −3':'ожог −3';}   // ожог Огненного вождя: −3 к d20 только в бою
  if(rangedOf(p)){w.b-=MELEE_PEN;w.t=w.t?w.t+`, ближний бой −${MELEE_PEN}`:`ближний бой −${MELEE_PEN}`;}   // t133: лучница и следопыт в «Спуске» — стрелки, вплотную им тяжело
  return w;
}
// модификаторы броска d4 (скорость, ожог, трупный яд) — те же, что в rollD4 и в листе персонажа
function d4Mods(p){const haste=p&&p.haste>0?(COOP()?2:1):0,burn=p&&p.burnTurn?1:0,rot=p&&p.rot>0?1:0;return{haste,burn,rot,total:haste+burn-rot};}
// щит один раз принимает удар проигранного боя и раскалывается
function shieldSave(p){
  if(p.aegisNow){const g=S.players[p.aegisNow-1]||p;p.aegisNow=0;p.aegisHit=true;sfx('shield');buzz(90);addLog(`${g.name}: «Плащ-щит» принял удар${g!==p?` за ${p.name}`:''}.`);return true;}
  if(!p.shield)return false;p.shield=false;sfx('shield');buzz(90);addLog(`${p.name}: щит принял удар и раскололся.`);return true;}
const bonusT=(...a)=>a.filter(Boolean).join(', ');

/* ===== t203: Алхимик — три зелья, лужи масла и кислоты, болезни монстров =====
   Лечение: союзник или пленник до 3 клеток — +1 ♥ и снимает ВСЕ недуги (яд, ожог, болезнь шамана, отравление ведьмы, кислота, масло, проклятие, рана, заговор, трупный яд).
   Масло: бросок на клетку до 6 клеток — лужа 2×2 (только проходимые клетки того же зала). Наступил — пропуск хода (и монстр, и герой).
     Огненный шар Чародейки по клетке лужи поджигает всю лужу: кто стоит в огне (герой или монстр) — −1 ♥ в конце раунда. Горящая лужа — 3 раунда, обычная — 5.
   Кислота: лужа 2×2 до 6 клеток. Монстр наступил — −1 ♥, клетка очищается, −2 к его проверке атаки за каждую такую клетку (накапливается; ПРЕДЛОЖЕНИЕ: 3 раунда).
     Герой наступил — −1 ♥ и −2 ко всем проверкам (ПРЕДЛОЖЕНИЕ: 3 хода, снимается лечением; клетка не очищается). ПРЕДЛОЖЕНИЕ: кислотная лужа высыхает за 5 раундов. */
const POT={heal:{n:'Лечение',ic:'✚',d:'союзник или пленник до 3 клеток: +1 ♥ и снимает все недуги'},
  oil:{n:'Бутыль с маслом',ic:'🛢',d:'лужа 2×2 до 6 клеток: наступивший пропускает ход; огненный шар её поджигает'},
  acid:{n:'Бутыль с кислотой',ic:'🧪',d:'лужа 2×2 до 6 клеток: монстр −1 ♥ и −2 к атаке, герой −1 ♥ и −2 ко всем проверкам'}};
const PUD_R=6,PUD_OIL_T=5,PUD_FIRE_T=3,PUD_ACID_T=5,PUD_ICE_T=2,ACID_MON_T=3,ACID_HERO_T=3,ACID_B=-2,SICK_T=6,SICK_B=-3;
function potTargets(p,pot){const R=SPELL.alch;
  if(pot==='heal'){const out=S.players.map((q,i)=>({q,i})).filter(({q})=>alive(q)&&q.mode==='out'&&q.r!=null&&cheb(p.r,p.c,q.r,q.c)<=R.range&&shotLine(p,p.r,p.c,q.r,q.c,true))
      .map(({q,i})=>({r:q.r,c:q.c,d:cheb(p.r,p.c,q.r,q.c),hero:true,hi:i,m:{n:q===p?`${q.name} (сам)`:q.name}}));
    if(typeof prisLive==='function'&&prisLive()){const [r,c]=S.scn.at,d=cheb(p.r,p.c,r,c);if(d<=R.range&&shotLine(p,p.r,p.c,r,c,true))out.push({r,c,d,pris:true,m:{n:'Пленник'}});}
    return out;}
  const out=[];for(let r=p.r-PUD_R;r<=p.r+PUD_R;r++)for(let c=p.c-PUD_R;c<=p.c+PUD_R;c++){if(!inB(r,c))continue;const x=cell(r,c);if(!x.rev||x.block||x.col)continue;
    out.push({r,c,d:cheb(p.r,p.c,r,c),cellT:true,foe:isFoe(x),m:{n:isFoe(x)?(x.ev==='boss'?bossOf(x).n:MONSTERS[x.mon].n):'клетка'}});}
  return out;}
// лужи — в состоянии партии (S.pud): {k:'oil'|'acid', cells:[[r,c]…], t: раундов до высыхания, fire: раундов горения, by: кто бросил}
function pudAt(r,c){for(const u of (S.pud||[]))if(u.cells.some(q=>q[0]===r&&q[1]===c))return u;return null;}
const pudOilAt=(r,c)=>{const u=pudAt(r,c);return u&&u.k==='oil'&&!u.fire?u:null;};
const pudIceAt=(r,c)=>{const u=pudAt(r,c);return u&&u.k==='ice'?u:null;};
function pudFreeze(r,c,p){const u=pudOilAt(r,c);if(!u)return false;u.k='ice';u.t=PUD_ICE_T;u.fire=0;u.by=p?S.players.indexOf(p):u.by;sfx('oilFreeze');
  for(const [cr,cc] of u.cells){const x=cell(cr,cc);if(isFoe(x)){x.iceFall=1;x.oilSk=null;addLog(`${monName(x)} поскользнулся на льду и упал!`);}}
  boardDirty=true;boardFull=true;render();return true;}
// t207 (t208u/t209u): лужа 2×2 вместо 3×3. Выбранная клетка + 3 клетки, дополняющие квадрат В СТОРОНУ ОТ бросающего (from=[r,c]) — решение Дмитрия.
// Если бросающий на одной линии с целью (та же строка/столбец) — сторона по второй оси: +1, а у края поля или зала — −1 (детерминированно).
function pudCells(r,c,from){const out=[],rm=roomAt(r,c);const fr=from?from[0]:r,fc=from?from[1]:c;
  const fits=(a,b)=>inB(a,b)&&roomAt(a,b)===rm;
  let dr=-Math.sign(fr-r),dc=-Math.sign(fc-c);   // от бросающего
  if(!dr)dr=fits(r+1,c)?1:-1;if(!dc)dc=fits(r,c+1)?1:-1;
  if(!fits(r+dr,c))dr=-dr;if(!fits(r,c+dc))dc=-dc;
  const sq=(er,ec)=>[[r,c],[r+er,c],[r,c+ec],[r+er,c+ec]].filter(([a,b])=>{if(!inB(a,b))return false;const x=cell(a,b);return !!(x.rev&&!x.block&&!x.col&&!x.swall);});   // t212u: соседний зал тоже годится — иначе у края зала лужа была бы меньше 4 клеток
  out.push(...sq(dr,dc));
  // t212u: ровно 4 клетки. Если квадрат «от бросающего» упёрся в глыбу/закрытую клетку — берём другой квадрат 2×2 с выбранной клеткой,
  // где все 4 клетки проходимы: сначала тот, что ближе к стороне «от бросающего» (скалярное произведение), при равенстве — порядок [[dr,dc],[dr,-dc],[-dr,dc],[-dr,-dc]]. Без RNG().
  if(out.length<4){let best=null,bs=-Infinity;
    for(const [er,ec] of [[dr,dc],[dr,-dc],[-dr,dc],[-dr,-dc]]){const q=sq(er,ec);if(q.length<4)continue;const sc=er*dr+ec*dc;if(sc>bs){bs=sc;best=q;}}
    if(best)return best;}
  return out;}
function pudAdd(k,cells,by){const L=(S.pud||[]).map(u=>({...u,cells:u.cells.filter(q=>!cells.some(z=>z[0]===q[0]&&z[1]===q[1]))})).filter(u=>u.cells.length);
  L.push({k,cells,t:k==='oil'?PUD_OIL_T:PUD_ACID_T,fire:0,by});S.pud=L;boardDirty=true;boardFull=true;}
function pudIgnite(r,c,p){const u=pudOilAt(r,c);if(!u)return false;u.fire=PUD_FIRE_T;u.by=S.players.indexOf(p);sfx('oilIgnite');boardDirty=true;boardFull=true;render();
  pudBurnAll(u,p);   // t211: кто стоит в луже в момент поджога — загорается
  addLog(`Масляная лужа вспыхивает! Горит ${PUD_FIRE_T} раунда: кто в огне — −1 ♥ в конце раунда.`);toast('🔥 Масляная лужа горит!',2200);return true;}
async function igniteCast(p,t,R){faceHero(p,t.r,t.c);sfx('fireball');if(window.shotFx)try{shotFx(p.r,p.c,t.r,t.c,true,'fire');}catch(e){}await wait(400);pudIgnite(t.r,t.c,p);
  addLog(`${p.name}: «${R.n}» — в масляную лужу.`);await modal({icon:'🔥',tone:'fire',title:`${R.n}: масляная лужа`,sub:`Чародейка · ${p.name}`,text:`Огненный шар падает в масло — лужа вспыхивает целиком и горит ${PUD_FIRE_T} раунда. Кто стоит в огне — герой или монстр — теряет 1 ♥ в конце каждого раунда.\n\nПерезарядка: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
async function throwCast(p,t,pot,R){faceHero(p,t.r,t.c);const cells=pudCells(t.r,t.c,[p.r,p.c]);if(!cells.length)return;sfx('alchFlask');
  if(window.shotFx)try{shotFx(p.r,p.c,t.r,t.c,true,pot);}catch(e){}await wait(450);
  pudAdd(pot,cells,S.players.indexOf(p));sfx('potion');render();
  await pudLand(pot,cells,p);   // t211: масло/кислота, упавшие на клетку с монстром или героем
  const P0=POT[pot];addLog(`${p.name}: «${P0.n}» — ${pot==='oil'?'масляная':'кислотная'} лужа (${cells.length} кл.).`);
  await modal({icon:P0.ic,tone:pot==='oil'?'gold':'good',title:P0.n,sub:`Алхимик · ${p.name}`,text:pot==='oil'
    ?`Бутыль разбивается — по полу растекается масло (${cells.length} кл.). Кто наступит — монстр или герой — поскользнётся и пропустит ход.\n\nОгненный шар Чародейки подожжёт лужу: огонь горит ${PUD_FIRE_T} раунда, −1 ♥ каждому, кто в нём стоит. Без огня лужа высохнет за ${PUD_OIL_T} раундов.\n\nПерезарядка зелий: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`
    :`Бутыль разбивается — шипит кислота (${cells.length} кл.). Монстр, наступив, теряет 1 ♥ и получает ${ACID_B} к проверке атаки за каждую клетку кислоты (бой с ним легче), клетка очищается.\n\nГерою кислота тоже опасна: −1 ♥ и ${ACID_B} ко всем проверкам на ${ACID_HERO_T} хода. Лужа высохнет за ${PUD_ACID_T} раундов.\n\nПерезарядка зелий: ${R.cd} ${plural(R.cd,'ход','хода','ходов')}.`});}
// снять все недуги (лечение Алхимика)
function cureAll(q){const was=[];
  if(q.poison>0||q.psnTurn){q.poison=0;q.psnTurn=false;was.push('яд');}
  if(q.burn>0||q.burnTurn){q.burn=0;q.burnTurn=false;was.push('ожог');}
  if(q.brn>0){q.brn=0;was.push('горение');}   // t211
  if(q.sick>0||q.sickTurn){q.sick=0;q.sickTurn=false;was.push('болезнь');}
  if(q.acid>0||q.acidTurn){q.acid=0;q.acidTurn=false;was.push('кислота');}
  if(q.oil){if(q.stun>0)q.stun--;q.oil=0;was.push('масло');}
  if(q.curse>0||q.curseTurn){q.curse=0;q.curseTurn=false;was.push('проклятие');}
  if(q.wound>0||q.woundTurn){q.wound=0;q.woundTurn=false;was.push('рана');}
  if(q.jinx>0||q.jinxTurn){q.jinx=0;q.jinxTurn=false;was.push('заговор');}
  if(q.rot>0){q.rot=0;was.push('трупный яд');}
  return was;}
// шаг героя на лужу
async function pudStepHero(p){const u=pudAt(p.r,p.c);if(!u||!alive(p))return;
  if(u.k==='ice'){p.iceFall=true;p.moves=0;sfx('wall');try{buzz(70);}catch(e){}
    addLog(`${p.name} поскользнулся на льду и упал! Союзник может поднять его, наступив на эту клетку.`);toast(`${p.name} упал на льду!`,2400);boardDirty=true;boardFull=true;render();return;}
  if(u.k==='oil'&&u.fire){heroBurn(p);return;}   // t211: горящее масло — статус «горит»
  if(u.k==='oil'&&!u.fire){if(warded(p)){addLog(`${p.name} ступает в масло — камень судьбы уберёг.`);return;}p.stun=(p.stun||0)+1;p.oil=1;sfx('wall');try{buzz(60);}catch(e){}
    addLog(`${p.name} поскользнулся в масле — пропуск хода.`);toast(`${p.name} поскользнулся в масле: пропуск хода`,2200);boardDirty=true;return;}
  if(u.k==='acid'){const t=harm(p,{dmg:1});p.acid=ACID_HERO_T;addLog(`${p.name} ступает в кислоту: ${t}, ${ACID_B} ко всем проверкам на ${ACID_HERO_T} хода.`);toast(`${p.name}: кислота −1 ♥, ${ACID_B} к проверкам`,2200);sfx('acidStep');boardDirty=true;
    if(p.hp<=0&&p.mode!=='dead')await die(p,'','🧪','Без сил');}}
// t203: поля монстра, которые идут вместе с ним при шаге/отбросе: acN — клетки кислоты, acT — сколько раундов ещё штраф, oilSk — пропуск хода (масло), cst — шаман/ведьма уже насылали порчу
const MON_FX=['acN','acT','oilSk','cst','iceFall','_acidHit','stunT','scoutRoom','_flank'];   // t325: метка стражи особой комнаты идёт вместе с монстром   // t247: stunT — оглушение «Натиска» (ходов без хода)
const KNOCK_STUN=2;   // t247: после отброса враг лежит и пропускает 2 фазы монстров
function monFxMove(x,t){MON_FX.forEach(k=>{t[k]=x[k]||null;x[k]=null;});}
function monFxClear(x){MON_FX.forEach(k=>{x[k]=null;});}
// шаг монстра на лужу; true — монстр должен остановиться (масло или погиб)
function pudStepMon(r,c){const u=pudAt(r,c),x=cell(r,c);if(!u||!isFoe(x))return false;
  if(u.k==='ice'){x.iceFall=1;x.oilSk=null;const nm=monName(x);addLog(`${nm} ступает на лёд и падает!`);toast(`${nm} упал на льду!`,1800);boardDirty=true;boardFull=true;return true;}
  if(x.ev==='boss')return false;const n=MONSTERS[x.mon].n;
  if(u.k==='oil'&&u.fire){if(!fireImmune(x)){x.brn=FIRE_BURN;x.brnBy=u.by??null;boardDirty=true;boardFull=true;}return false;}   // t211
  if(u.k==='oil'&&!u.fire){if(fireImmune(x))return false;x.oilSk=(S&&skillFxOn()&&u.tvSlow>1)?Math.max(x.oilSk||0,u.tvSlow):1;addLog(`${n} поскользнулся в масле — пропускает ход.`);toast(`${n} поскользнулся в масле!`,1600);boardDirty=true;boardFull=true;return true;}
  if(u.k==='acid'){   // t239: лужа сохнет по таймеру, огненные тоже получают урон
    if(x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}x.hp-=(S&&skillFxOn()&&u.tvDmg>1)?u.tvDmg:1;x._acidHit=S.round;x.acN=(x.acN||0)+1;x.acT=ACID_MON_T;boardDirty=true;boardFull=true;sfx('acidStep');
    addLog(`${n} ступает в кислоту: −1 ♥ (${Math.max(0,x.hp)} из ${x.hpMax}), ${ACID_B*x.acN} к атаке.`);
    if(x.hp<=0){const p=S.players[u.by],g=between(MONSTERS[x.mon].loot);if(p&&alive(p))p.gold+=g;S.kills=(S.kills||0)+1;sfx('kill');addLog(`${n} растворился в кислоте!${p&&alive(p)?` ${p.name}: +${g} золотых.`:''}`);
      Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null,frz:null,brn:null,brnBy:null});monFxClear(x);return true;}}
  return false;}
// конец раунда: огонь жжёт, лужи сохнут, штраф кислоты у монстров проходит
// t239: кто стоит в кислоте в конце раунда (в т. ч. пропустил ход) — −1 ♥; кто уже обжёгся в этом раунде — без повтора
function acidTick(){for(const u of S.pud||[]){if(u.k!=='acid')continue;
  for(const [r,c] of u.cells){const x=cell(r,c);if(!isFoe(x))continue;
    if(x._acidHit===S.round)continue;x._acidHit=S.round;
    const boss=x.ev==='boss',n=monName(x);
    if(!boss&&x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}
    const ad=(S&&skillFxOn()&&u.tvDmg>1)?u.tvDmg:1;   // t287: Кислота III в Таверне — −2 ♥ за ход
    if(boss){if(x.hp<=1){addLog(`${n} стоит в кислоте, но держится на последнем сердце.`);continue;}x.hp=Math.max(1,x.hp-ad);addLog(`${n} стоит в кислоте: −${ad} ♥ (${x.hp} из ${x.hpMax}).`);continue;}
    x.hp-=ad;x.acN=Math.max(1,x.acN||0);x.acT=ACID_MON_T;sfx('poison');
    addLog(`${n} стоит в кислоте: −${ad} ♥ (${Math.max(0,x.hp)} из ${x.hpMax}).`);
    if(x.hp<=0){const p=S.players[u.by],g=between(MONSTERS[x.mon].loot);if(p&&alive(p))p.gold+=g;S.kills=(S.kills||0)+1;sfx('kill');addLog(`${n} растворился в кислоте!${p&&alive(p)?` ${p.name}: +${g} золотых.`:''}`);
      Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null,frz:null,brn:null,brnBy:null});monFxClear(x);}}}
  boardDirty=true;boardFull=true;}
async function pudTick(){acidTick();const L=S.pud||[],dead=[];
  for(const u of L){if(u.fire>0){   // t211: урон теперь через статус «горит» (pudBurnTick), а не −1 ♥ всем в луже
      u.fire--;if(u.fire<=0){u.cells=[];addLog('Масляная лужа догорела.');}}
    else{u.t--;if(u.t<=0){if(u.k==='ice'){for(const [cr,cc] of u.cells){const x=cell(cr,cc);if(x&&x.iceFall)x.iceFall=null;}addLog('Замороженная лужа растаяла.');}u.cells=[];}}}
  S.pud=L.filter(u=>u.cells.length);
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(!isFoe(x)){if(x.acN||x.acT||x.oilSk||x.cst)monFxClear(x);continue;}if(x.acT>0){x.acT--;if(!x.acT)x.acN=null;}}
  await pudBurnTick();   // t211
  boardDirty=true;boardFull=true;render();
  for(const q of dead)if(q.hp<=0&&q.mode!=='dead')await die(q,'','🔥','Сгорел в огне');}
// t203: шаман и ведьма — при первом контакте с героем (бой), разово, 20%: болезнь (−3 ко всем проверкам 6 ходов) / отравление (как газ)
const HEX_P=.2,MON_SHAMAN=MONSTERS.findIndex(m=>/шаман/i.test(m.n)),MON_WITCH=MONSTERS.findIndex(m=>/ведьм/i.test(m.n));
function monHexContact(p,mx,mi){if(!COOP()||!p||!alive(p)||!mx||mx.ev!=='monster'||mx.cst)return;if(mi!==MON_SHAMAN&&mi!==MON_WITCH)return;
  mx.cst=1;if(RNG()>=HEX_P)return;const m=MONSTERS[mi];
  if(warded(p)){addLog(`${m.n} насылает порчу на ${p.name} — камень судьбы уберёг.`);return;}
  if(mi===MON_SHAMAN){p.sick=SICK_T;addLog(`${m.n} насылает болезнь на ${p.name}: ${SICK_B} ко всем проверкам на ${SICK_T} ходов (или до лечения).`);toast(`${p.name}: болезнь ${SICK_B} (${SICK_T} ходов)`,2600);sfx('shamanCurse');}
  else if(typeof passivePoisonImmune==='function'&&passivePoisonImmune(p)){addLog(p.name+': «Иммунитет» — яд ведьмы не действует.');}
  else{p.poison=POISON_T;addLog(`${m.n} отравляет ${p.name}: ${POISON_T} хода d4 всегда 1 и ${POISON_B} ко всем проверкам (как газ).`);toast(`${p.name}: отравление ведьмы`,2600);sfx('witchHex');}
  boardDirty=true;}
// меню зелий Алхимика (только на этом телефоне; выбор уходит в act('shoot',{k:'flask',pot,…}))
// t244: Страж — Щит стража / переносной Щит-баррикада (3 ♥, КД 5, ставится в проходах, демонтируется в любой момент за 0 ОД)
const GUARD_ACT={
  shield:{n:'Щит стража',ic:'⛨',d:'герой до 3 кл. не теряет ♥ до хода Стража (КД 3)'},
  wall:{n:'Щит-баррикада',ic:'🛡',d:'преграда 1×1 (3 ♥) в проходе/зале, убрать 0 ОД (КД 5)'}};
// t246: соседняя клетка через открытый проход (арку) из зала rm — «напротив прохода» в соседнем зале
function wallAcross(rm,r,c){for(const d of ['U','D','L','R']){const a=r-D[d][0],b=c-D[d][1];if(!inB(a,b)||roomAt(a,b)!==rm)continue;
  if(passOpen(a,b,d)&&isGate(a,b))return d;}return null;}
function wallTargets(p){const R=SPELL.guard,rng=R.wallRange||3,rm=roomAt(p.r,p.c),out=[];
  for(let r=p.r-rng;r<=p.r+rng;r++)for(let c=p.c-rng;c<=p.c+rng;c++){if(!inB(r,c))continue;
    const d=cheb(p.r,p.c,r,c);if(d<1||d>rng)continue;
    const x=cell(r,c);if(!x||!x.rev||x.block||x.col||x.swall||x.so||scnSolid(x)||isFoe(x)||x.ev||x.stairs||x.stairsHid)continue;
    if(S.players.some(q=>q.r===r&&q.c===c&&(alive(q)||q.mode==='dead')))continue;
    const same=!rm||roomAt(r,c)===rm;
    // t246: свой зал — по прямой видимости; клетка за открытой аркой в соседнем зале — тоже можно
    if(same?!shotLine(p,p.r,p.c,r,c,true):!wallAcross(rm,r,c))continue;
    out.push({r,c,d,cellT:true,m:{n:'клетка'}});}
  return out;}
// t246: лицом (стальной оковкой) К ПРОХОДУ, подпоркой — внутрь зала Стража
function gateExit(r,c){const R=Math.floor(r/RS),Cc=Math.floor(c/RS),rm=S.rooms&&S.rooms[rkey(R,Cc)];if(!rm||!rm.exits)return null;
  for(const d of rm.exits){const [gr,gc]=roomGate(R,Cc,d);if(gr===r&&gc===c)return d;}return null;}
function wallDir(p,r,c){
  const prm=roomAt(p.r,p.c),crm=roomAt(r,c);
  const g=gateExit(r,c);
  if(g){if(crm===prm||!prm)return g;return OPP[g];}   // свой проход — лицом наружу; проход чужого зала (через арку) — лицом вглубь того зала
  if(prm&&crm!==prm){const a=wallAcross(prm,r,c);if(a)return a;}   // за аркой в соседнем зале — лицом от Стража
  for(const d of ['U','D','L','R'])for(const k of [1,2]){const gr=r+D[d][0]*k,gc=c+D[d][1]*k;if(!inB(gr,gc)||roomAt(gr,gc)!==crm)break;
    if(gateExit(gr,gc)===d)return d;}   // напротив прохода в 1–2 клетках — лицом к нему
  const x=cell(r,c);for(const d of (x.arrows||[])){const nr=r+D[d][0],nc=c+D[d][1];if(inB(nr,nc)&&roomAt(nr,nc)!==crm)return d;}
  const blk=d=>!passOpen(r,c,d)||cell(r+D[d][0],c+D[d][1]).block||cell(r+D[d][0],c+D[d][1]).col;
  if(blk('L')&&blk('R')&&(!blk('U')||!blk('D'))){if(r<p.r)return 'U';if(r>p.r)return 'D';return !blk('U')?'U':'D';}
  if(blk('U')&&blk('D')&&(!blk('L')||!blk('R'))){if(c<p.c)return 'L';if(c>p.c)return 'R';return !blk('L')?'L':'R';}
  const dr=r-p.r,dc=c-p.c;return Math.abs(dr)>=Math.abs(dc)?(dr<0?'U':'D'):(dc<0?'L':'R');}
function guardWallsOf(p){const out=[];if(!S||!p)return out;const idx=S.players.indexOf(p);if(idx<0)return out;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x&&x.swall&&x.swall.by===idx)out.push({r,c,x});}return out;}
const guardWallOf=p=>guardWallsOf(p)[0]||null;
function canDismantle(p,r,c){if(!S||S.over||!coopOn()||S.phase!=='move'||(S.dph||'hero')!=='hero'||busy)return false;
  if(!p||p!==P()||!alive(p)||spellOf(p)?.k!=='shield')return false;
  if(r!=null&&c!=null){const x=inB(r,c)&&cell(r,c);return !!(x&&x.swall&&x.swall.by===S.players.indexOf(p));}
  return !!guardWallOf(p);}
function dismantleWall(r,c){const p=P();if(!canDismantle(p,r,c))return false;
  const targets=(r!=null&&c!=null)?[{r,c,x:cell(r,c)}]:guardWallsOf(p);if(!targets.length)return false;
  for(const t of targets)t.x.swall=null;
  sfx('wall');try{buzz(40);}catch(e){}
  addLog(`${p.name} демонтирует щит-баррикаду — проход открыт.`);
  toast('🛡 Щит-баррикада убран — проход открыт!',2000);
  boardDirty=true;boardFull=true;render();return true;}
async function wallCast(p,t,R){const x=cell(t.r,t.c),hp=R.wallHp||3,dir=wallDir(p,t.r,t.c);faceHero(p,t.r,t.c);
  x.swall={hp,maxHp:hp,by:S.players.indexOf(p),dir};sfx('wall');try{buzz(70);}catch(e){}
  boardDirty=true;boardFull=true;render();
  addLog(`${p.name}: «Щит-баррикада» (${hp}/${hp} ♥) — перекрывает проход.`);
  await modal({icon:'🛡',tone:'good',title:'Щит-баррикада',sub:`Страж · ${p.name}`,
    text:`${p.name} выставляет переносной осадный щит 1×1 (${hp} ♥). Враги не пройдут сквозь него: обойдут или будут ломать. Страж может демонтировать щит в любой момент (0 ОД) — кликом по щиту или через кнопку умения.\n\nПерезарядка: ${R.wallCd||5} ${plural(R.wallCd||5,'ход','хода','ходов')}.`});}
function potMenu(p){let el=$('potMenu');if(!el){el=document.createElement('div');el.id='potMenu';el.className='potmenu';el.hidden=true;document.body.appendChild(el);}
  if(!el.hidden){el.hidden=true;return;}   // t218: повторное нажатие на кнопку алхимика закрывает выбор
  const SP=spellOf(p);
  if(SP&&SP.k==='shield'){   // t244: Страж — Щит / Щит-баррикада (+ Убрать щит, если уже стоит)
    const w=whySpell(p),hasW=!!guardWallOf(p);
    const G={shield:{n:'Щит стража',d:'до 3 кл.:<br>защита ♥, КД 3'},wall:{n:'Щит-баррикада',d:'проход 1×1 (3 ♥):<br>КД 5, убрать 0 ОД'}};
    const btns=Object.entries(GUARD_ACT).map(([k,o])=>`<button type="button" class="potb${w?' potb-dim':''}" data-pot="${k}" title="${esc(o.n)}: ${esc(o.d)}"><i class="poti poti-${k}" aria-hidden="true"></i><b>${esc(G[k].n)}</b><small>${G[k].d}</small></button>`);
    if(hasW)btns.push(`<button type="button" class="potb potb-dis" data-pot="dismantle" title="Убрать щит-баррикаду (бесплатно, 0 ОД)"><i class="poti poti-dis" aria-hidden="true">✕</i><b>Убрать щит</b><small>0 ОД, сразу:<br>открыть проход</small></button>`);
    el.innerHTML=btns.join('');
  }else{
    const POTS={heal:{n:'Лечение',d:'+1 ♥ и снимает<br>все недуги'},oil:{n:'Масло',d:'лужа 2×2:<br>пропуск хода'},acid:{n:'Кислота',d:'лужа 2×2: −1 ♥<br>и −2 к проверкам'}};   // t218: краткие подписи
    el.innerHTML=Object.entries(POT).map(([k,o])=>`<button type="button" class="potb" data-pot="${k}" title="${esc(o.n)}: ${esc(o.d)}"><i class="poti poti-${k}" aria-hidden="true"></i><b>${esc(POTS[k].n)}</b><small>${POTS[k].d}</small></button>`).join('');   /* t218: без крестика */
  }
  el.querySelectorAll('.potb').forEach(b=>b.onclick=e=>{e.stopPropagation();el.hidden=true;if(b.dataset.pot==='dismantle')act('dismantle',{});else aimPot(b.dataset.pot);});
  el.__turn=S?S.turnNo:null;el.__cur=S?S.cur:null;
  const kb=$('rpSkill');if(kb){const q=kb.getBoundingClientRect();let bot=Math.round(innerHeight-q.top+8);const ch=$('apchip');if(ch&&!ch.hidden){const c=ch.getBoundingClientRect();bot=Math.max(bot,Math.round(innerHeight-c.top+10));}el.style.bottom=bot+'px';}   /* t218: выше плашки «ОД» */
  el.hidden=false;potMenuWatch();}
// t218: закрыть выбор зелий (меню, окна, лист героя, смена хода…)
function potMenuClose(){const el=$('potMenu');if(el&&!el.hidden)el.hidden=true;}
function potMenuOpen(){const el=$('potMenu');return !!el&&!el.hidden;}
let potMenuRaf=0;
function potMenuWatch(){if(potMenuRaf)return;const tick=()=>{potMenuRaf=0;const el=$('potMenu');if(!el||el.hidden)return;
  const vis=id=>{const e=$(id);return !!e&&!e.hidden;};
  const p=S?P():null;
  if(!S||S.over||vis('modal')||vis('charsheet')||vis('tutor')||vis('mainmenu')||(typeof introOn!=='undefined'&&introOn)||!coopOn()||S.phase!=='move'||(S.dph||'hero')!=='hero'||
     el.__turn!==S.turnNo||el.__cur!==S.cur||!p||p.cpu||!isLocal(p)||lockedTurn()||$('rpSkill').hidden){el.hidden=true;return;}
  potMenuRaf=requestAnimationFrame(tick);};potMenuRaf=requestAnimationFrame(tick);}
document.addEventListener('pointerdown',e=>{const el=$('potMenu');if(!el||el.hidden)return;const t=e.target;if(el.contains(t)||(t.closest&&t.closest('#rpSkill')))return;el.hidden=true;},true);   // t218: нажатие мимо (другие кнопки, поле) закрывает выбор
function aimPot(pot){potMenuClose();const p=P(),SP=spellOf(p);if(!SP||!SP.menu)return;const w=whySpell(p);if(w){toast(`${SP.n}: ${w}.`,2600);return;}
  const all=spellTargets(p,pot);
  if(SP.k==='shield'){   // t235: Страж
    if(pot==='wall'){if(!all.length){toast('Щит-баррикада: нет свободной клетки в проходе или зале (до 3 кл.).',2600);return;}
      AIM={turn:S.turnNo,list:[],k:'shield',pot:'wall',cells:true};aimFrame(true);aimPaint();
      toast('Щит-баррикада: нажми на подсвеченную клетку в проходе, напротив него или в зале (до 3 кл., 3 ♥, КД 5).',2800);render();return;}
    if(!all.length){toast(`Щит стража: нет героя в пределах ${SP.range} клеток.`,2600);return;}
    AIM={turn:S.turnNo,list:all,k:'shield',pot:'shield'};aimFrame(true);aimPaint();
    toast(`Щит стража: нажми на прицел над героем (до ${SP.range} клеток, можно на себя).`,2600);render();return;}
  if(pot==='heal'&&!all.length){toast(`${POT.heal.n}: нет союзника или пленника в пределах ${SP.range} клеток.`,2600);return;}
  AIM={turn:S.turnNo,list:pot==='heal'?all:all.filter(t=>t.foe),k:'flask',pot,cells:pot!=='heal'};aimFrame(true);aimPaint();
  toast(pot==='heal'?`${POT.heal.n}: нажми на прицел над героем или пленником (до ${SP.range} клеток).`:`${POT[pot].n}: выбери клетку (до ${PUD_R} кл.) для предпросмотра зоны 2×2, затем нажми «Применить».`,2800);render();}

/* t203: Следопыт — «Скрытое перемещение» (вместо «Чутья следопыта»). ПРЕДЛОЖЕНИЕ: до 4 клеток (по Чебышёву); t217: до 3 клеток, как телепорт — стены и фигуры не мешают;
   только открытые свободные клетки: без монстра, героя, глыбы, колонны, объекта сценария, вещи/ловушки, лестницы. Действие, перезарядка 4. Свободных ударов нет.
   Пассивный бонус +2 к обезвреживанию рядом со Следопытом остаётся. Лужа на клетке приземления срабатывает, как при шаге. */
function sneakOk(p,r,c){const x=cell(r,c);if(!x||!x.rev||x.block||x.col||x.swall||scnSolid(x)||x.ev||x.stairs||x.stairsHid)return false;return !S.players.some(q=>q!==p&&(alive(q)||q.mode==='dead')&&q.r===r&&q.c===c);}
function sneakTargets(p){const R=SPELL.ranger,out=[];for(let r=p.r-R.range;r<=p.r+R.range;r++)for(let c=p.c-R.range;c<=p.c+R.range;c++){if(!inB(r,c)||(r===p.r&&c===p.c))continue;
  if(sneakOk(p,r,c))out.push({r,c,d:cheb(p.r,p.c,r,c),cellT:true,m:{n:'клетка'}});}return out;}
async function sneakCast(p,t,R){const r0=p.r,c0=p.c,rm0=roomAt(r0,c0);sfx('rangerSkill');
  if(window.sneakFx)try{sneakFx(S.players.indexOf(p),r0,c0,t.r,t.c);}catch(e){}
  p.r=t.r;p.c=t.c;newLeg(p);p.trail=[[t.r,t.c]];boardDirty=true;boardFull=true;render();try{follow();}catch(e){}
  addLog(`${p.name}: «${R.n}» — бесшумно переходит на ${cheb(r0,c0,t.r,t.c)} кл.`);await wait(450);
  if(roomAt(p.r,p.c)!==rm0)try{await roomTrapCheck(p);}catch(e){}
  if(alive(p)){try{descSpot(p);}catch(e){}try{scnStep(p);}catch(e){}if(S.pud&&S.pud.length)await pudStepHero(p);}}

/* ===== t211: лужи алхимика — эффекты в момент падения и горение =====
   1. Масло легло на клетку с монстром или героем — он пропускает свой следующий ход (друзья тоже).
   2. Кислота легла на клетку с монстром или героем — он сразу теряет здоровье: урон кислоты за шаг = 1 ♥ (ACID_LAND).
   3. Горящее масло: кто стоит в нём при поджоге, заходит или остаётся — статус «горит», как от «Огненного шара» Чародейки
      (монстр: x.brn = 2, −1 ♥ в конце фазы монстров; повторно не складывается, а обновляется). У героя такого статуса не было
      (огненный шар героев не бьёт) — герою тот же статус: p.brn = 2, −1 ♥ в конце фазы монстров (ПРЕДЛОЖЕНИЕ: та же механика).
      Прежний урон −1 ♥ в конце раунда всем, кто стоит в горящей луже, заменён статусом, чтобы урон не удваивался.
   4. Огненные монстры: признака иммунитета к файерболу в коде нет — взяты монстры «огненной» темы (ПРЕДЛОЖЕНИЕ):
      Огненный бес (8), Бес-огнеметатель (16), боссы «Повелитель огня» (4) и «Огненный вождь» (5). На них не действуют
      ни масло, ни кислота, ни горение (толкование: «это не действует» — про все эффекты). */
const ACID_LAND=1,FIRE_BURN=(SPELL.mage&&SPELL.mage.burn)||2;
const FIRE_MONS=new Set([8,14,16]),FIRE_BOSSES=new Set([4,5]);
function fireImmune(x){if(!x)return false;if(x.ev==='boss')return FIRE_BOSSES.has(x.boss||0);return x.ev==='monster'&&FIRE_MONS.has(x.mon);}
const monName=x=>x.ev==='boss'?bossOf(x).n:MONSTERS[x.mon].n;
async function pudLand(pot,cells,p){const by=S.players.indexOf(p),dead=[];
  for(const [r,c] of cells){const x=cell(r,c);
    for(const q of S.players){if(!alive(q)||q.mode!=='out'||q.r!==r||q.c!==c)continue;
      if(pot==='oil'){const u=pudAt(r,c);if(u&&u.k==='oil'&&u.fire){heroBurn(q);continue;}   // масло легло в горящую лужу
        if(warded(q)){addLog(`${q.name}: масло — камень судьбы уберёг.`);continue;}
        if(!q.oil&&!(q.stun>0))q.stun=(q.stun||0)+1;q.oil=1;   // уже пропускает ход — повторно не складывается
        addLog(`${q.name}: масло упало под ноги — скользко, пропуск хода.`);toast(`${q.name}: Скользко — пропуск хода`,2400);}
      else{const t=harm(q,{dmg:ACID_LAND});q.acid=ACID_HERO_T;addLog(`${q.name}: кислота попала на него: ${t}, ${ACID_B} ко всем проверкам на ${ACID_HERO_T} хода.`);toast(`${q.name}: кислота −${ACID_LAND} ♥`,2200);
        if(q.hp<=0&&q.mode!=='dead')dead.push(q);}}
    if(!isFoe(x))continue;const n=monName(x);
    x.awake=true;   // t239: бутыль разбудила монстра — он идёт к героям
    if(pot==='oil'&&fireImmune(x)){addLog(`${n}: огненный — масло на него не действует.`);continue;}   // t239: кислота жжёт и огненных
    if(pot==='oil'){x.oilSk=1;addLog(`${n}: масло упало под ноги — пропустит ход.`);}
    else{const boss=x.ev==='boss';
      if(!boss&&x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}
      if(boss&&x.hp<=1){addLog(`${n}: кислота попала на него, но босс держится на последнем сердце.`);continue;}
      x.hp-=ACID_LAND;x._acidHit=S.round;if(!boss){x.acN=(x.acN||0)+1;x.acT=ACID_MON_T;}
      addLog(`${n}: кислота попала на него: −${ACID_LAND} ♥ (${Math.max(0,x.hp)} из ${x.hpMax}).`);
      if(!boss&&x.hp<=0){const g=between(MONSTERS[x.mon].loot);if(p&&alive(p))p.gold+=g;S.kills=(S.kills||0)+1;addLog(`${n} растворился в кислоте!`);
        Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null,frz:null,brn:null,brnBy:null});monFxClear(x);}}}
  boardDirty=true;boardFull=true;render();
  for(const q of dead)if(q.hp<=0&&q.mode!=='dead')await die(q,'','🧪','Без сил');}
function heroBurn(q){if(!alive(q)||q.mode!=='out')return;if(warded(q))return;if(typeof passiveFireImmune==='function'&&passiveFireImmune(q)){addLog(q.name+': «Огнеупорность» — огонь не берёт.');return;}const had=q.brn>0;q.brn=FIRE_BURN;
  addLog(`${q.name} ${had?'снова ':''}горит (горящее масло): −1 ♥ в конце фазы монстров, ${FIRE_BURN} раунда.`);toast(`🔥 ${q.name} горит!`,2000);boardDirty=true;}
function pudBurnAll(u,p){for(const [r,c] of u.cells){const x=cell(r,c);
  for(const q of S.players)if(q.r===r&&q.c===c)heroBurn(q);
  if(isFoe(x)&&!fireImmune(x)&&!(x.frz>0)){x.brn=FIRE_BURN;x.brnBy=S.players.indexOf(p);}}
  boardDirty=true;boardFull=true;}
// остаётся в горящем масле — статус обновляется каждый раунд; горение героя
async function pudBurnTick(){const dead=[];
  for(const u of (S.pud||[])){if(!(u.k==='oil'&&u.fire>0))continue;for(const [r,c] of u.cells){const x=cell(r,c);
    for(const q of S.players)if(q.r===r&&q.c===c&&alive(q)&&q.mode==='out'&&!warded(q))q.brn=FIRE_BURN;
    if(isFoe(x)&&!fireImmune(x)&&!(x.frz>0)){x.brn=FIRE_BURN;x.brnBy=u.by??null;}}}
  for(const q of S.players){if(!(q.brn>0))continue;if(!alive(q)||q.mode!=='out'){q.brn=0;continue;}if(typeof passiveFireImmune==='function'&&passiveFireImmune(q)){q.brn=0;continue;}
    const t=harm(q,{dmg:1});q.brn--;addLog(`${q.name} горит: ${t}.`);boardDirty=true;
    if(q.hp<=0&&q.mode!=='dead')dead.push(q);else if(!q.brn)addLog(`${q.name}: пламя погасло.`);}
  for(const q of dead)if(q.hp<=0&&q.mode!=='dead')await die(q,'','🔥','Сгорел');}
