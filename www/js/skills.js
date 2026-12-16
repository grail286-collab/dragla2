/* t171 (ПРЕДЛОЖЕНИЕ): заклинания «Спуска».
   Чародейка — «Огненный шар»: 2–5 клеток по прямой видимости (как выстрел), Разум d20 против той же сложности, что у выстрела,
     урон как у выстрела; тратит атаку; перезарядка 2 хода (можно через ход).
     t174 (ПРЕДЛОЖЕНИЕ): перезарядка 3 хода; попадание поджигает цель — −1 ♥ в конце фазы монстров 2 раунда; лёд Ведуньи гасит пламя;
     боссу огонь не опускает здоровье ниже 1 (добить надо самим). Ближний бой у Чародейки без штрафа.
   Ведунья — «Ледяные оковы»: монстр или босс до 3 клеток по прямой видимости скован на 2 раунда (босс — на 1): не ходит и не бьёт,
     проигранный бой с ним не стоит сердец. Без броска; тратит действие; перезарядка 3 хода. */
const SPELL={mage:{k:'fire',n:'Огненный шар',w:'огненный шар',icon:'🔥',range:5,min:2,st:'int',b:0,cd:3,burn:2,cost:'atk',verb:'сплетает в ладонях пламя'},
  seer:{k:'freeze',n:'Ледяные оковы',w:'ледяные оковы',icon:'❄',range:3,min:1,cd:3,cost:'act',turns:2,bossTurns:1},
  // t174 (ПРЕДЛОЖЕНИЕ): Страж — щит на героя (и себя) до начала своего следующего хода; Воин-гном — боевой дух отряда
  guard:{k:'shield',n:'Щит стража',w:'щит',icon:'⛨',range:3,min:0,cd:2,cost:'act',heroes:true},
  warrior:{k:'morale',n:'Боевой дух',w:'боевой дух',icon:'⚑',self:true,cd:4,cost:'act',turns:2,b:2},
  // t180 (ПРЕДЛОЖЕНИЕ): Лучница, Следопыт, Алхимик, Берсерк
  archer:{k:'aim',n:'Прицельный выстрел',w:'прицельный выстрел',icon:'◎',range:5,min:2,b:4,cd:3,cost:'atk'},
  ranger:{k:'sense',n:'Чутьё следопыта',w:'чутьё',icon:'⌖',self:true,rad:4,cd:3,cost:'act'},
  alch:{k:'flask',n:'Целебная склянка',w:'склянка',icon:'⚗',range:3,min:0,cd:3,cost:'act',heroes:true,heal:1},
  orc:{k:'charge',n:'Натиск',w:'натиск',icon:'⇶',range:3,min:1,b:6,cd:3,cost:'atk',knock:3}};   /* t197u: бонус +6 (было +3); t195: knock — выживший отлетает на 3 клетки */
const SENSE_B=2;   // t180: обезвреживание рядом со Следопытом
const senseB=p=>coopOn()&&p&&p.r!=null&&S.players.some(q=>alive(q)&&q.cls==='ranger'&&q.mode==='out'&&q.r!=null&&cheb(q.r,q.c,p.r,p.c)<=1)?SENSE_B:0;
const ICON_OF={fire:'fire',freeze:'frost',shield:'shield',morale:'morale',aim:'aim',sense:'sense',flask:'flask',charge:'charge'};
// t180: «Натиск» — 8 направлений, до 3 клеток: путь по открытым проходам, через пустые клетки (ловушки — можно, сработают), в конце — монстр или босс
const STEP8=[[-1,0,'U'],[1,0,'D'],[0,-1,'L'],[0,1,'R'],[-1,-1,'U','L'],[-1,1,'U','R'],[1,-1,'D','L'],[1,1,'D','R']];
function stepOk(a,b,s){if(!s[3])return passOpen(a,b,s[2]);const [d1,d2]=[s[2],s[3]];return passOpen(a,b,d1)&&passOpen(a,b,d2)&&passOpen(a+D[d1][0],b+D[d1][1],d2)&&passOpen(a+D[d2][0],b+D[d2][1],d1);}
function chargeFree(p,r,c){const x=cell(r,c);if(!x||!x.rev||x.block||x.col||scnSolid(x)||x.ev==='monster'||x.ev==='boss')return false;
  return !S.players.some(q=>q!==p&&(alive(q)||q.mode==='dead')&&q.r===r&&q.c===c);}
function chargeTargets(p){const R=SPELL.orc,out=[];if(!p||p.r==null||!alive(p))return out;
  for(const s of STEP8){let a=p.r,b=p.c,path=[];for(let k=1;k<=R.range;k++){if(!stepOk(a,b,s))break;const r=a+s[0],c=b+s[1];if(!inB(r,c))break;const x=cell(r,c);
      if(isFoe(x)&&!(x.ev==='monster'&&x.mon===7&&!x.mimicOpen)){out.push({r,c,d:k,path:path.slice(),boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});break;}
      if(!chargeFree(p,r,c))break;path.push([r,c]);a=r;b=c;}}
  return out;}
const MORALE_B=2;
const spellOf=p=>{if(!coopOn()||!p)return null;const c=clsOf(p);return c&&SPELL[c.id]||null;};
function spellTargets(p){const R=spellOf(p);if(!R||!alive(p)||p.r==null||p.mode!=='out')return [];
  if(R.self)return [{r:p.r,c:p.c,d:0,self:true,m:{n:p.name}}];   // t174: боевой дух — без цели
  if(R.k==='aim')return shootTargets(p);   // t180: прицельный — те же цели, что у выстрела
  if(R.k==='charge')return chargeTargets(p);
  if(R.heroes)return S.players.map((q,i)=>({q,i})).filter(({q})=>alive(q)&&q.mode==='out'&&q.r!=null&&cheb(p.r,p.c,q.r,q.c)<=R.range&&shotLine(p,p.r,p.c,q.r,q.c,true))   // t174: щит — на героя до 3 клеток, видимость только через стены
    .map(({q,i})=>({r:q.r,c:q.c,d:cheb(p.r,p.c,q.r,q.c),hero:true,hi:i,m:{n:q===p?`${q.name} (сам)`:q.name}}));
  const RR=scnDark()?Math.min(2,R.range):R.range,out=[];
  for(let r=p.r-RR;r<=p.r+RR;r++)for(let c=p.c-RR;c<=p.c+RR;c++){if(!inB(r,c))continue;
    const d=cheb(p.r,p.c,r,c);if(d<R.min)continue;const x=cell(r,c);if(!isFoe(x))continue;if(R.k==='freeze'&&x.frz>0)continue;
    if(d===1&&R.k==='freeze'?nearP(p,r,c)||shotLine(p,p.r,p.c,r,c):shotLine(p,p.r,p.c,r,c))out.push({r,c,d,boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});}
  return out;}
function whySpell(p,core){const R=spellOf(p);if(!R)return 'умения нет';
  if(!core){if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';if(busy||rolling)return 'подожди';}
  if(S.phase!=='move'||!p.ap)return 'сначала брось d4';
  if(p.spCd>0)return `перезарядка: ещё ${p.spCd} ${plural(p.spCd,'ход','хода','ходов')}`;
  if(!(p.ap[R.cost]>0))return R.cost==='atk'?'атака в этом ходу уже потрачена':'действие в этом ходу уже потрачено';
  if(!spellTargets(p).length&&R.heroes)return `нет героя в пределах ${R.range} клеток`;
  if(!spellTargets(p).length&&R.k==='charge')return 'нет монстра на прямой линии до 3 клеток (стены и фигуры мешают рывку)';
  if(R.k==='aim'&&ammoOf(p)<=0)return ammoCl(p).no;   // t195
  if(!spellTargets(p).length&&R.k==='aim')return `нет цели в пределах ${rangedOf(p)?rangedOf(p).range:R.range} клеток — стены, монстры и герои закрывают линию`;
  if(!spellTargets(p).length)return `нет цели в пределах ${R.range} клеток${R.min>1?` (ближе ${R.min} — нельзя)`:''}: стены, монстры и герои закрывают линию`;
  return '';}
const canSpell=p=>!!(spellOf(p)&&!whySpell(p,true));
async function spellAct(d){
  const p=P(),R=spellOf(p);if(!coopOn()||S.phase!=='move'||busy||!R||R.k!==d.k||whySpell(p,true))return;
  const t=spellTargets(p).find(x=>x.r===d.r&&x.c===d.c);if(!t)return;
  busy=true;aimOff();p.ap[R.cost]--;p.spCd=R.cd;if(R.k==='aim')p.ammo--;   /* t195: прицельный тоже тратит стрелу/болт */
  try{if(R.k==='aim')await rangedShot(p,t,{...rangedOf(p),k:'aim',n:R.n,cd:R.cd,b:(rangedOf(p).b||0)+R.b,aim:1});
    else if(R.k==='sense')await senseCast(p,R);else if(R.k==='flask')await flaskCast(p,t,R);else if(R.k==='charge')await chargeCast(p,t,R);
    else if(R.k==='fire')await rangedShot(p,t,R);else if(R.k==='shield')await shieldCast(p,t,R);else if(R.k==='morale')await moraleCast(p,R);else await freezeCast(p,t,R);}catch(e){console.error(e);}
  descAfter(p);}
// t174: «Щит стража» — до начала следующего хода Стража герой не теряет сердец от атак, ловушек и огня
const shielded=p=>!!(p&&coopOn()&&p.shBy!=null);
async function shieldCast(p,t,R){const q=S.players[t.hi];if(!q)return;if(q!==p)faceHero(p,q.r,q.c);q.shBy=S.players.indexOf(p);sfx('success');boardDirty=true;render();
  addLog(`${p.name}: «${R.n}» — ${q===p?'на себя':q.name} до следующего хода Стража.`);
  await modal({icon:'⛨',tone:'good',iconImg:q.portrait!=null?PORTRAITS[q.portrait]:null,title:`${R.n}: ${q.name}`,sub:`Страж · ${p.name}`,
    text:`${p.name} ${q===p?'поднимает щит':'прикрывает соратника щитом'}. До начала следующего хода Стража ${q===p?'он':q.name} не теряет сердец: ни от ударов, ни от ловушек, ни от огня и стрел.\n\nПерезарядка: ${R.cd} хода.`});}
// t174: «Боевой дух» — весь отряд +2 ко всем проверкам на 2 хода
async function moraleCast(p,R){const who=S.players.filter(alive);who.forEach(q=>{q.mor=Math.max(q.mor||0,R.turns);});sfx('success');boardDirty=true;render();
  addLog(`${p.name}: «${R.n}» — отряд +${MORALE_B} ко всем проверкам на ${R.turns} хода.`);
  await modal({icon:'⚑',tone:'gold',title:R.n,sub:`Воин · ${p.name}`,
    text:`${p.name} бьёт топором о щит и ревёт боевой клич. Весь отряд (${who.map(q=>q.name).join(', ')}): +${MORALE_B} ко всем проверкам d20 на ${R.turns} хода.\n\nПерезарядка: ${R.cd} хода.`});}
// t180: «Чутьё следопыта» — скрытые ловушки на клетках в радиусе 4 становятся видны
async function senseCast(p,R){let n=0;
  for(let r=p.r-R.rad;r<=p.r+R.rad;r++)for(let c=p.c-R.rad;c<=p.c+R.rad;c++){if(!inB(r,c))continue;const x=cell(r,c);
    if(x.rev&&x.ev==='trap'&&!x.visited){x.visited=true;if(x.trap==null)x.trap=rnd(TRAPS.length);n++;}}
  sfx('success');boardDirty=true;boardFull=true;render();
  addLog(`${p.name}: «${R.n}» — ${n?`найдено ловушек: ${n}`:'скрытых ловушек рядом нет'}.`);
  await modal({icon:'⌖',tone:'good',iconImg:p.portrait!=null?PORTRAITS[p.portrait]:null,title:R.n,sub:`Следопыт · ${p.name}`,
    text:`${p.name} припадает к земле, слушает камень и замечает то, что другие пропустили.\n\n${n?`Раскрыто скрытых ловушек: ${n} (в ${R.rad} клетках).`:`В ${R.rad} клетках скрытых ловушек нет.`}\n\nПока Следопыт стоит рядом (соседняя клетка или та же), обезвреживание любой ловушки: +${SENSE_B}.\n\nПерезарядка: ${R.cd} хода.`});}
// t180: «Целебная склянка» — яд и горение долой, +1 ♥ (не выше максимума)
async function flaskCast(p,t,R){const q=S.players[t.hi];if(!q)return;const was=[];
  if(q.poison>0||q.psnTurn){q.poison=0;q.psnTurn=false;was.push('яд');}
  if(q.burn>0||q.burnTurn){q.burn=0;q.burnTurn=false;was.push('горение');}
  const h0=q.hp;q.hp=Math.max(q.hp,Math.min(maxHP(q),q.hp+R.heal));sfx('potion');boardDirty=true;render();
  const tx=`${was.length?`снято: ${was.join(' и ')}; `:''}${q.hp>h0?`+${q.hp-h0} ♥ (${q.hp} из ${maxHP(q)})`:'сердца и так полные'}`;
  addLog(`${p.name}: «${R.n}» — ${q===p?'себе':q.name}: ${tx}.`);
  await modal({icon:'⚗',tone:'good',iconImg:q.portrait!=null?PORTRAITS[q.portrait]:null,title:`${R.n}: ${q.name}`,sub:`Алхимик · ${p.name}`,
    text:`${p.name} ${q===p?'залпом выпивает':'бросает соратнику'} склянку с мутным зельем.\n\n${q.name}: ${tx}.\n\nПерезарядка: ${R.cd} хода.`});}
// t180: «Натиск» — рывок по прямой (ловушки на пути срабатывают), затем бой с +3 к Силе
async function chargeCast(p,t,R){const rm0=roomAt(p.r,p.c);addLog(`${p.name}: «${R.n}» — рывок к цели: ${t.m.n}!`);sfx('monster');
  for(const [r,c] of t.path){p.r=r;p.c=c;newLeg(p);p.trail=[[r,c]];boardDirty=true;render();await wait(160);
    const x=cell(r,c);if(x.ev==='trap'){x.visited=true;await wait(120);await descCellTrap(p,x);if(!alive(p)||p.stun>0)return;}}
  try{follow();}catch(e){}
  if(roomAt(p.r,p.c)!==rm0)try{await roomTrapCheck(p);}catch(e){}
  if(!alive(p))return;
  const x=cell(t.r,t.c);if(!isFoe(x))return;const boss=x.ev==='boss',hp0=p.hp,mhp0=x.hp;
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
function knockFreeCell(r,c){const y=cell(r,c);return !!y&&!!y.rev&&!y.block&&!y.col&&!scnSolid(y)&&!y.ev&&!y.stairs&&!y.stairsHid&&!S.players.some(q=>q.r===r&&q.c===c&&(alive(q)||q.mode==='dead'));}
function knockCells(fr,fc,dr,dc,max){const s=STEP8.find(q=>q[0]===dr&&q[1]===dc),out=[];if(!s)return out;let a=fr,b=fc;
  for(let k=0;k<max;k++){if(!stepOk(a,b,s))break;const r=a+dr,c=b+dc;if(!inB(r,c)||!knockFreeCell(r,c))break;out.push([r,c]);a=r;b=c;}
  return out;}
async function chargeKnock(p,t,R){const x=cell(t.r,t.c);if(!isFoe(x)||(x.ev==='monster'&&x.mon===7&&!x.mimicOpen))return;
  const boss=x.ev==='boss',nm=boss?bossOf(x).n:MONSTERS[x.mon].n,dr=Math.sign(t.r-p.r),dc=Math.sign(t.c-p.c);if(!dr&&!dc)return;
  const cs=knockCells(t.r,t.c,dr,dc,boss?KNOCK_BOSS:R.knock),n=cs.length;sfx('wall');buzz(90);
  if(!n){addLog(`${p.name}: «${R.n}» — ${nm} упирается и не может отлететь.`);toast(`${nm}: отлететь некуда`,1600);return;}
  const [r1,c1]=cs[n-1],y=cell(r1,c1);
  Object.assign(y,{ev:x.ev,mon:x.mon,boss:x.boss,hp:x.hp,hpMax:x.hpMax,awake:true,visited:false,from:[t.r,t.c],fly:1,trap:null,tag:x.tag||null,elit:x.elit||null,frz:x.frz||null,brn:x.brn||null,brnBy:x.brnBy??null,bt:x.bt||0,mimicOpen:!!x.mimicOpen});
  Object.assign(x,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,tag:null,elit:null,frz:null,brn:null,brnBy:null,bt:null,mimicOpen:false});
  addLog(`${p.name}: «${R.n}» — ${nm} отлетает на ${n} ${plural(n,'клетку','клетки','клеток')}.`);toast(`${nm} отброшен на ${n} кл.`,1800);
  boardDirty=true;boardFull=true;render();try{lookCell(r1,c1,1200);}catch(e){}await wait(700);}
async function freezeCast(p,t,R){const x=cell(t.r,t.c),boss=x.ev==='boss',n=boss?R.bossTurns:R.turns;faceHero(p,t.r,t.c);faceMon(t.r,t.c,p.r,p.c);
  if(!boss&&x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}
  if(x.brn){x.brn=null;x.brnBy=null;addLog(`${t.m.n}: лёд погасил пламя.`);}   // t174: заморозка тушит поджог
  x.frz=n;x.awake=true;sfx('success');boardDirty=true;boardFull=true;render();
  addLog(`${p.name}: «${R.n}» — ${t.m.n} скован льдом на ${n} ${plural(n,'раунд','раунда','раундов')}.`);
  if(window.shotFx)try{shotFx(p.r,p.c,t.r,t.c,true,'ice');}catch(e){}
  await modal({icon:'❄',tone:'good',title:`${R.n}: ${t.m.n}`,sub:`Ведунья · ${p.name}`,
    text:`Иней ползёт по камню, и ${t.m.n.toLowerCase()} замирает в ледяной корке на ${n} ${plural(n,'раунд','раунда','раундов')}: не ходит и не бьёт. Проигранный бой с ним не стоит сердец — самое время бить.\n\nПерезарядка: ${R.cd} хода.`});}
// прицеливание — только на этом устройстве (в состояние партии не входит)
let AIM=null,aimRaf=0;
function aimOn(mode){const p=P(),SP=mode==='skill'?spellOf(p):mode==='shoot'?null:!rangedOf(p)&&spellOf(p);   // t180: mode — 'shoot' (дальний бой) / 'skill' (умение)
  if(mode==='skill'&&!SP){toast('У этого героя нет умения.',2000);return;}
  if(SP){const w=whySpell(p);if(w){toast(`${SP.n}: ${w}.`,2600);return;}   // t171: заклинание Чародейки / Ведуньи — тот же прицел
    if(SP.self){act('shoot',{r:p.r,c:p.c,k:SP.k});return;}   // t174: боевой дух — сразу, без прицела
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
function aimPaint(){const L=$('aimLayer');if(!L)return;
  if(!AIM){L.innerHTML='';L.hidden=true;return;}
  L.hidden=false;L.innerHTML=AIM.list.map((t,i)=>`<div class="aimt${t.boss?' boss':''}" role="button" tabindex="0" data-i="${i}" aria-label="Выстрелить: ${esc(t.m.n)}"><i></i><span>${esc(t.m.n)}</span></div>`).join('');
  L.querySelectorAll('.aimt').forEach(b=>b.onclick=e=>{e.stopPropagation();aimShoot(AIM&&AIM.list[+b.dataset.i]);});
  if(!aimRaf)aimRaf=requestAnimationFrame(aimPlace);}
function aimShoot(t){if(!t)return;const k=AIM&&AIM.k;aimOff();act('shoot',k?{r:t.r,c:t.c,k}:{r:t.r,c:t.c});}   // t171: k — заклинание (тот же a:'shoot')
window.aimTap=(r,c)=>{if(!AIM)return false;const t=AIM.list.find(x=>x.r===r&&x.c===c);if(t)aimShoot(t);else aimOff();render();return true;};
function cellScreenPos(r,c,h){if(window.cellScreen&&document.body.classList.contains('three'))return cellScreen(r,c,h);
  const b=$('board');if(!b)return null;const q=b.getBoundingClientRect();return{x:q.left+(c+.5)*q.width/N,y:q.top+(r+.5)*q.height/N};}
function aimPlace(){aimRaf=0;if(!AIM)return;const L=$('aimLayer'),bx=$('box').getBoundingClientRect();
  [...L.children].forEach((el,i)=>{const t=AIM.list[i];const q=t&&cellScreenPos(t.r,t.c,t.boss?2.1:1.6);
    const ok=!!q&&q.x>=bx.left-4&&q.x<=bx.right+4&&q.y>=bx.top-4&&q.y<=bx.bottom+4;el.style.display=ok?'':'none';if(ok){el.style.left=q.x+'px';el.style.top=q.y+'px';}});
  aimRaf=requestAnimationFrame(aimPlace);}
function weaponB(p,m={}){
  let w=m.undead&&p.silver?{b:5,t:'серебряный клинок'}:p.sword&&!m.noSword?{b:2,t:'меч'}:{b:0,t:''};
  // «Спуск»: с двумя клинками в руке только один — тот, что экипирован (смена оружия — действие)
  if(coopOn()&&p&&p.sword&&p.silver)w=wpnOf(p)==='silver'?(m.undead?{b:5,t:'серебряный клинок'}:{b:0,t:''}):(!m.noSword?{b:2,t:'меч'}:{b:0,t:''});
  if(p&&p.burnTurn){w.b-=3;w.t=w.t?w.t+', ожог −3':'ожог −3';}   // ожог Огненного вождя: −3 к d20 только в бою
  if(rangedOf(p)){w.b-=MELEE_PEN;w.t=w.t?w.t+`, ближний бой −${MELEE_PEN}`:`ближний бой −${MELEE_PEN}`;}   // t133: лучница и следопыт в «Спуске» — стрелки, вплотную им тяжело
  return w;
}
// модификаторы броска d4 (скорость, ожог, трупный яд) — те же, что в rollD4 и в листе персонажа
function d4Mods(p){const haste=p&&p.haste>0?1:0,burn=p&&p.burnTurn?1:0,rot=p&&p.rot>0?1:0;return{haste,burn,rot,total:haste+burn-rot};}
// щит один раз принимает удар проигранного боя и раскалывается
function shieldSave(p){
  if(p.aegisNow){const g=S.players[p.aegisNow-1]||p;p.aegisNow=0;p.aegisHit=true;sfx('shield');buzz(90);addLog(`${g.name}: «Плащ-щит» принял удар${g!==p?` за ${p.name}`:''}.`);return true;}
  if(!p.shield)return false;p.shield=false;sfx('shield');buzz(90);addLog(`${p.name}: щит принял удар и раскололся.`);return true;}
const bonusT=(...a)=>a.filter(Boolean).join(', ');
