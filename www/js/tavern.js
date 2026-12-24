/* ========== РЕЖИМ «ТАВЕРНА» (t260 / t265 / t268) ==========
   Автономный модуль кампании гильдии на одном устройстве (hot-seat 1–4 героя):
   - Доска на 3 заказа по ярусам сложности (Новичок 1★ / Ветеран 2★ / Чемпион 3★)
   - Отряд: 4 горизонтальных слота + окно инвентаря героя с раздачей из общего пула
   - Лавка: верхняя витрина + нижний общий пул группы (без выбора героев)
   - Связка со «Спуском» и автосохранение в localStorage (dl_tavern_v1) */
(function(){
  const KEY='dl_tavern_v1';
  const MAX_LVL=12;
  const XP_LVL=[0,80,180,310,470,660,890,1160,1480,1850,2280,2780];   // t279: уровни 1..12, спокойный темп XP
  // t286: комбо-система постепенного открытия героев (ТОЛЬКО в Таверне)
  // Индексы HERO_CLASSES: 0=guard, 1=archer, 2=mage, 3=seer, 4=alch, 5=ranger, 6=warrior, 7=orc
  const STARTER_HEROES=[0,1,4,6];   // Страж, Лучница, Алхимик, Воин
  const UNLOCK_ORDER=[
    {id:7,cls:'orc',rank:2,cost:80,role:'Ярость, натиск и сокрушительные удары в ближнем бою'},
    {id:5,cls:'ranger',rank:3,cost:100,role:'Скрытность, арбалет, яд и поиск тайных путей'},
    {id:2,cls:'mage',rank:4,cost:120,role:'Огненная магия, очаг исцеления и Феникс-хранитель'},
    {id:3,cls:'seer',rank:5,cost:140,role:'Ледяной контроль, шипы и зимние баффы отряда'}
  ];
  const UNLOCK_MAP=Object.fromEntries(UNLOCK_ORDER.map(u=>[u.id,u]));
  function isUnlocked(tv,hid){
    if(STARTER_HEROES.includes(hid))return true;
    return Array.isArray(tv&&tv.unlocked)&&tv.unlocked.includes(hid);
  }
  function ensureUnlocked(tv){
    const set=new Set(STARTER_HEROES);
    const hadArr=Array.isArray(tv.unlocked);
    if(hadArr)tv.unlocked.forEach(id=>{if(typeof id==='number'&&id>=0&&id<8)set.add(id);});
    const rk=rankOf(tv.rep||0).cur.r;
    for(const u of UNLOCK_ORDER){if(u.rank<=rk)set.add(u.id);}
    // мягкая миграция старых сохранений: герои в отряде или с прогрессом остаются открытыми
    (tv.party||[]).forEach(id=>{if(typeof id==='number'&&id>=0&&id<8)set.add(id);});
    (tv.heroes||[]).forEach(h=>{
      if(!h)return;
      const hasProgress=(h.xp>0)||(h.lvl>1)||(h.ups&&h.ups.length>0)||heroGearCount(h)>0||(Array.isArray(h.skills)&&h.skills.length>1);
      if(hasProgress)set.add(h.id);
    });
    tv.unlocked=[...set].sort((a,b)=>a-b);
    return tv.unlocked;
  }
  function sanitizeParty(tv){
    tv.party=normalizeParty(tv.party).map(id=>(id!=null&&isUnlocked(tv,id))?id:null);
  }
  function unlockHero(tv,hid){
    if(!Array.isArray(tv.unlocked))tv.unlocked=STARTER_HEROES.slice();
    if(tv.unlocked.includes(hid))return false;
    tv.unlocked.push(hid);tv.unlocked.sort((a,b)=>a-b);return true;
  }
  function syncRankUnlocks(tv){
    const rk=rankOf(tv.rep||0).cur.r,added=[];
    for(const u of UNLOCK_ORDER){if(u.rank<=rk&&!isUnlocked(tv,u.id)){if(unlockHero(tv,u.id))added.push(u);}}
    return added;
  }
  function unlockNextLocked(tv){
    ensureUnlocked(tv);
    const next=UNLOCK_ORDER.find(u=>!isUnlocked(tv,u.id));
    if(!next)return null;
    unlockHero(tv,next.id);
    return next;
  }
  function hireHero(hid,slotIdx){
    const tv=load(),u=UNLOCK_MAP[hid];
    if(!u)return{ok:false,why:'already'};
    if(isUnlocked(tv,hid))return{ok:false,why:'already'};
    if(tv.gold<u.cost)return{ok:false,why:'gold',need:u.cost,have:tv.gold};
    tv.gold-=u.cost;
    unlockHero(tv,hid);
    if(typeof slotIdx==='number'&&slotIdx>=0&&slotIdx<4&&slotOpen(tv,slotIdx)&&tv.party[slotIdx]==null&&!tv.party.includes(hid)){
      tv.party[slotIdx]=hid;
    }
    save();
    if(typeof sfx==='function')sfx('searchOk');
    paint();
    return{ok:true,hero:u};
  }

  const RANKS=[
    {r:1,n:'Новичок гильдии',rep:0,mul:1},
    {r:2,n:'Искатель',rep:100,mul:1.25},
    {r:3,n:'Ветеран',rep:250,mul:1.5},
    {r:4,n:'Мастер',rep:500,mul:1.75},
    {r:5,n:'Легенда гильдии',rep:900,mul:2}
  ];
  const HEAL_COST=30;
  const SLOT_N={weapon:'Оружие',armor:'Броня',amulet:'Амулет'};
  const RAR_N={1:'Обычный',2:'Необычный',3:'Редкий',4:'Эпический',5:'Легендарный'};
  const SHOP_CATS=[
    {id:'show',n:'Витрина'},   // t292
    {id:'cons',n:'Расходники'},
    {id:'sword',n:'Мечи'},
    {id:'axe',n:'Топоры'},
    {id:'bow',n:'Луки'},
    {id:'xbow',n:'Арбалеты'},
    {id:'staff',n:'Посохи'},
    {id:'armor',n:'Броня'},
    {id:'amulet',n:'Амулеты'}
  ];
  const CONS=[
    {id:'potion',n:'Зелье здоровья',ic:'✚',img:'img/gear/pot_3.webp',cost:15,rank:1,d:'+1 зелье в поход (восстанавливает 1 ♥)'},
    {id:'medkit',n:'Набор первой помощи',ic:'🩹',img:'img/gear/medkit.webp',cost:25,rank:1,d:'+2 заряда поднятия павших союзников'},
    {id:'haste',n:'Зелье скорости',ic:'»',img:'img/gear/pot_4.webp',cost:20,rank:1,d:'+1 зелье скорости в сумку на поход'},
    {id:'lockpick',n:'Отмычка',ic:'🗝',img:'img/gear/lockpick.webp',cost:20,rank:1,d:'+1 отмычка для закрытых дверей и сундуков'},
    {id:'luck',n:'Талисман удачи',ic:'☘',img:'img/gear/pot_9.webp',cost:35,rank:2,d:'+3 заряда удачи (+3 к проверкам d20)'}
  ];
  // t275: 7 категорий снаряжения × 9 предметов (63 предмета) с редкостью 1..5
  function mkGearRow(cat, slot, ic, specs){
    return specs.map((sp, idx) => ({
      id:`${cat}_${idx+1}`, cat, slot, ic,
      img:`img/gear/${cat}_${idx+1}.webp`,
      n:sp[0], rar:sp[1], rank:sp[2], cost:sp[3], b:sp[4], d:sp[5],
      ...(sp.length>6?{dmgStep:sp[6]}:{})   // t290: шаг доп. урона оружия из Excel
    }));
  }
  const GEAR=[
    ...mkGearRow('sword','weapon','⚔',[
      ['Железный клинок',1,1,65,{str:1},'+1 Сила · +1 ♥ / 5 очк.',5],
      ['Закалённый меч',1,1,80,{str:2},'+2 Сила · +1 ♥ / 4 очк.',4],
      ['Золочёный гладий',2,1,115,{str:2,spi:1},'+2 Сила, +1 Дух · +1 ♥ / 4 очк.',4],
      ['Рыцарский полуторник',2,2,140,{str:3,hp:1},'+3 Сила, +1 ♥ макс · +1 ♥ / 4 очк.',4],
      ['Ледяной рунный меч',3,2,185,{str:4,spi:1},'+4 Сила, +1 Дух · +1 ♥ / 3 очк.',3],
      ['Клинок рассвета',3,3,225,{str:4,spi:1,hp:1},'+4 Сила, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Меч пустоты',4,3,300,{str:4,dex:1,spi:1,hp:1},'+4 Сила, +1 Ловкость, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Пламенный фламберг',4,4,350,{str:5,dex:1,spi:1,hp:1},'+5 Сила, +1 Ловкость, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Меч Двух Стихий',5,5,480,{str:6,dex:1,spi:1,hp:1},'+6 Сила, +1 Ловкость, +1 Дух, +1 ♥ макс · +1 ♥ / 1 очк.',1]
    ]),
    ...mkGearRow('axe','weapon','🪓',[
      ['Железный топор',1,1,65,{str:1},'+1 Сила · +1 ♥ / 5 очк.',5],
      ['Секира дровосека',1,1,80,{str:2},'+2 Сила · +1 ♥ / 4 очк.',4],
      ['Кованая боевая секира',2,1,120,{str:2,hp:1},'+2 Сила, +1 ♥ макс · +1 ♥ / 4 очк.',4],
      ['Кровавый тесак',2,2,145,{str:3,spi:1},'+3 Сила, +1 Дух · +1 ♥ / 4 очк.',4],
      ['Секира вечной мерзлоты',3,2,190,{str:4,hp:1},'+4 Сила, +1 ♥ макс · +1 ♥ / 4 очк.',4],
      ['Магмовый колун',3,3,230,{str:4,spi:1,hp:1},'+4 Сила, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Ядовитая секира болот',4,3,305,{str:4,dex:1,spi:1,hp:1},'+4 Сила, +1 Ловкость, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Аметистовый крушитель',4,4,355,{str:6,spi:1,hp:1},'+6 Сила, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Рунная секира титана',5,5,495,{str:6,dex:1,spi:1,hp:1},'+6 Сила, +1 Ловкость, +1 Дух, +1 ♥ макс · +1 ♥ / 1 очк.',1]
    ]),
    ...mkGearRow('bow','weapon','➶',[
      ['Охотничий лук',1,1,65,{dex:1},'+1 Ловкость · +1 ♥ / 5 очк.',5],
      ['Изогнутый лук',1,1,80,{dex:2},'+2 Ловкость · +1 ♥ / 4 очк.',4],
      ['Лук лесной гадюки',2,1,115,{dex:2,int:1},'+2 Ловкость, +1 Разум · +1 ♥ / 4 очк.',4],
      ['Багровый боевой лук',2,2,140,{str:1,dex:3},'+1 Сила, +3 Ловкость · +1 ♥ / 4 очк.',4],
      ['Теневой лук',3,2,185,{dex:4,int:1},'+4 Ловкость, +1 Разум · +1 ♥ / 4 очк.',4],
      ['Солнечный длинный лук',3,3,225,{dex:4,int:1,spi:1},'+4 Ловкость, +1 Разум, +1 Дух · +1 ♥ / 2 очк.',2],
      ['Лук северного ветра',4,3,300,{dex:5,int:1,spi:1},'+5 Ловкость, +1 Разум, +1 Дух · +1 ♥ / 2 очк.',2],
      ['Огненный лук феникса',4,4,350,{dex:6,int:1,spi:1},'+6 Ловкость, +1 Разум, +1 Дух · +1 ♥ / 2 очк.',2],
      ['Звёздный лук дракона',5,5,485,{str:1,dex:6,int:1,spi:1},'+1 Сила, +6 Ловкость, +1 Разум, +1 Дух · +1 ♥ / 1 очк.',1]
    ]),
    ...mkGearRow('xbow','weapon','🏹',[
      ['Простой самострел',1,1,65,{dex:1},'+1 Ловкость · +1 ♥ / 5 очк.',5],
      ['Стальной арбалет',1,1,80,{dex:2},'+2 Ловкость · +1 ♥ / 4 очк.',4],
      ['Гвардейский арбалет',2,1,120,{str:1,dex:2},'+1 Сила, +2 Ловкость · +1 ♥ / 4 очк.',4],
      ['Кровавый арбалет',2,2,145,{dex:3,hp:1},'+3 Ловкость, +1 ♥ макс · +1 ♥ / 4 очк.',4],
      ['Морозный самострел',3,2,190,{str:1,dex:4},'+1 Сила, +4 Ловкость · +1 ♥ / 3 очк.',3],
      ['Золотой арбалет следопыта',3,3,230,{str:1,dex:4,int:1},'+1 Сила, +4 Ловкость, +1 Разум · +1 ♥ / 2 очк.',2],
      ['Арбалет сумрака',4,3,310,{str:1,dex:4,int:1,spi:1},'+1 Сила, +4 Ловкость, +1 Разум, +1 Дух · +1 ♥ / 2 очк.',2],
      ['Ядовитый арбалет',4,4,355,{str:1,dex:6,int:1},'+1 Сила, +6 Ловкость, +1 Разум · +1 ♥ / 2 очк.',2],
      ['Рунный осадный арбалет',5,5,500,{str:1,dex:6,int:1,spi:1},'+1 Сила, +6 Ловкость, +1 Разум, +1 Дух · +1 ♥ / 1 очк.',1]
    ]),
    ...mkGearRow('staff','weapon','✎',[
      ['Дубовый посох',1,1,65,{int:1},'+1 Разум · +1 ♥ / 5 очк.',5],
      ['Сапфировый посох рун',1,1,80,{int:2},'+2 Разум · +1 ♥ / 4 очк.',4],
      ['Рубиновый скипетр',2,1,115,{int:2,spi:1},'+2 Разум, +1 Дух · +1 ♥ / 4 очк.',4],
      ['Звёздный жезл',2,2,140,{int:3,hp:1},'+3 Разум, +1 ♥ макс · +1 ♥ / 3 очк.',3],
      ['Посох изумрудной рощи',3,2,185,{int:4,spi:1},'+4 Разум, +1 Дух · +1 ♥ / 3 очк.',3],
      ['Посох тайной магии',3,3,225,{int:4,spi:1,hp:1},'+4 Разум, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Кристалл вечной зимы',4,3,305,{dex:1,int:4,spi:1,hp:1},'+1 Ловкость, +4 Разум, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Факел пироманта',4,4,355,{int:6,spi:1,hp:1},'+6 Разум, +1 Дух, +1 ♥ макс · +1 ♥ / 2 очк.',2],
      ['Жезл Архимага',5,5,510,{dex:1,int:6,spi:1,hp:1},'+1 Ловкость, +6 Разум, +1 Дух, +1 ♥ макс · +1 ♥ / 1 очк.',1]
    ]),
    ...mkGearRow('armor','armor','⛨',[
      ['Кожаный доспех',1,1,70,{arm:2},'+2 Броня'],
      ['Кольчуга стража',1,1,85,{arm:3},'+3 Броня'],
      ['Стальные латы',2,1,125,{str:1,arm:3},'+1 Сила, +3 Броня'],
      ['Золочёная кираса',2,2,145,{str:1,spi:1,arm:3},'+1 Сила, +1 Дух, +3 Броня'],
      ['Багровая броня теней',3,2,195,{str:1,spi:1,arm:5},'+1 Сила, +1 Дух, +5 Броня'],
      ['Ледяные латы',3,3,230,{str:1,spi:1,arm:6},'+1 Сила, +1 Дух, +6 Броня'],
      ['Чешуя изумрудного змея',4,3,310,{str:1,dex:1,spi:1,arm:6},'+1 Сила, +1 Ловкость, +1 Дух, +6 Броня'],
      ['Доспех паладина',4,4,360,{str:1,dex:1,spi:1,arm:8},'+1 Сила, +1 Ловкость, +1 Дух, +8 Броня'],
      ['Обсидиановая броня бездны',5,5,520,{str:1,dex:1,spi:1,arm:10},'+1 Сила, +1 Ловкость, +1 Дух, +10 Броня']
    ]),
    ...mkGearRow('amulet','amulet','✦',[
      ['Золотой медальон',1,1,70,{spi:1},'+1 Дух'],
      ['Сердце дракона',1,1,85,{spi:1,hp:1},'+1 Дух, +1 ♥ макс'],
      ['Амулет мудрости',2,1,115,{int:1,spi:1,hp:1},'+1 Разум, +1 Дух, +1 ♥ макс'],
      ['Лист жизни',2,2,140,{int:1,spi:2,hp:1},'+1 Разум, +2 Дух, +1 ♥ макс'],
      ['Око пустоты',3,2,190,{int:2,spi:2,hp:1},'+2 Разум, +2 Дух, +1 ♥ макс'],
      ['Печать солнца',3,3,225,{int:2,spi:3,hp:1},'+2 Разум, +3 Дух, +1 ♥ макс'],
      ['Талисман некроманта',4,3,300,{int:2,spi:3,hp:2},'+2 Разум, +3 Дух, +2 ♥ макс'],
      ['Искра феникса',4,4,350,{dex:1,int:2,spi:3,hp:2},'+1 Ловкость, +2 Разум, +3 Дух, +2 ♥ макс'],
      ['Крылатый герб архимага',5,5,500,{dex:1,int:2,spi:4,hp:2},'+1 Ловкость, +2 Разум, +4 Дух, +2 ♥ макс']
    ])
  ];
  const LEGACY_GEAR_MAP={
    w_blade:'sword_2',w_bow:'bow_2',w_staff:'staff_2',
    a_mail:'armor_2',m_focus:'amulet_3',w_waraxe:'axe_3',
    a_cloak:'armor_5',m_heart:'amulet_2',w_runeblade:'sword_5',m_crown:'amulet_6'
  };
  const mapGearId=id=>LEGACY_GEAR_MAP[id]||id;
  const gearById=id=>GEAR.find(x=>x.id===mapGearId(id))||null;

  // ===== t298: доп. эффекты оружия (отдельное поле fx; b/cost/rar/rank/dmgStep не меняются) =====
  const WEAPON_FX={
    sword_3:{t:'guard',over:3}, sword_4:{t:'knock',over:3,dist:1}, sword_5:{t:'freeze',over:3,turns:1},
    sword_6:{t:'undead',bonus:1}, sword_7:{t:'pierceArm'}, sword_8:{t:'burn',over:2,turns:3,dmg:1},
    sword_9:{t:'dualElem',over:2,burnTurns:3,freezeOver:3,freezeTurns:1},
    axe_3:{t:'knock',over:3,dist:1}, axe_4:{t:'bleed',over:2,turns:2,dmg:1}, axe_5:{t:'freeze',over:3,turns:1},
    axe_6:{t:'burn',over:2,turns:3,dmg:1}, axe_7:{t:'poison',over:2,turns:3,dmg:1}, axe_8:{t:'stun',over:3,turns:1},
    axe_9:{t:'stunKnock',over:3,turns:1,dist:1},
    bow_3:{t:'poison',over:2,turns:2,dmg:1}, bow_4:{t:'bleed',over:2,turns:2,dmg:1}, bow_5:{t:'pierceArm'},
    bow_6:{t:'undead',bonus:1}, bow_7:{t:'freeze',over:3,turns:1}, bow_8:{t:'burn',over:2,turns:3,dmg:1},
    bow_9:{t:'ricochet',over:2,dmg:1,range:2},
    xbow_3:{t:'guard',over:3}, xbow_4:{t:'bleed',over:2,turns:2,dmg:1}, xbow_5:{t:'freeze',over:3,turns:1},
    xbow_6:{t:'undead',bonus:1}, xbow_7:{t:'pierceArm'}, xbow_8:{t:'poison',over:2,turns:3,dmg:1},
    xbow_9:{t:'stunKnock',over:3,turns:1,dist:1},
    staff_2:{t:'cdRed',cdRed:1}, staff_3:{t:'burn',over:2,turns:2,dmg:1}, staff_4:{t:'slow',over:2,turns:1},
    staff_5:{t:'heal',over:3,dmg:1}, staff_6:{t:'cdRed',cdRed:1}, staff_7:{t:'freeze',over:3,turns:1},
    staff_8:{t:'burn',over:2,turns:3,dmg:1}, staff_9:{t:'archmage',cdRed:1,over:2,burnTurns:3,dmg:1}
  };
  GEAR.forEach(g=>{if(WEAPON_FX[g.id])g.fx={...WEAPON_FX[g.id]};});
  function gearFx(g){return g&&g.fx?g.fx:null;}
  function fxParts(fx){
    if(!fx)return[];
    const o=n=>`(+${n} сверх сложн.)`;
    switch(fx.t){
      case'guard':return[`🛡 +1 броня ${o(fx.over)}`];
      case'knock':return[`💨 Отбрасывание на ${fx.dist} кл. ${o(fx.over)}`];
      case'freeze':return[`❄️ Заморозка ${fx.turns} х. ${o(fx.over)}`];
      case'undead':return[`☀️ +${fx.bonus} по нежити`];
      case'pierceArm':return['🌑 Игнор брони'];
      case'burn':return[`🔥 Горение ${fx.dmg}×${fx.turns} х. ${o(fx.over)}`];
      case'dualElem':return[`🔥 Горение 1×${fx.burnTurns} х. ${o(fx.over)}`,`❄️ + заморозка ${fx.freezeTurns} х. ${o(fx.freezeOver)}`];
      case'bleed':return[`🩸 Кровотечение ${fx.dmg}×${fx.turns} х. ${o(fx.over)}`];
      case'poison':return[`🧪 Яд ${fx.dmg}×${fx.turns} х. ${o(fx.over)}`];
      case'stun':return[`💫 Оглушение ${fx.turns} х. ${o(fx.over)}`];
      case'stunKnock':return[`💫 Оглушение ${fx.turns} х. + отбрасывание ${fx.dist} кл. ${o(fx.over)}`];
      case'ricochet':return[`✨ Рикошет −${fx.dmg} ♥ по соседнему врагу (${fx.range} кл.) ${o(fx.over)}`];
      case'cdRed':return[`⏱ −${fx.cdRed} КД умений`];
      case'slow':return[`🐌 Замедление ${fx.turns} х. ${o(fx.over)}`];
      case'heal':return[`♥ +${fx.dmg} исцеление себе ${o(fx.over)}`];
      case'archmage':return[`⏱ −${fx.cdRed} КД умений`,`🔥 Горение 1×${fx.burnTurns} х. ${o(fx.over)}`];
    }
    return[];
  }
  function gearFxHtml(g){const parts=fxParts(gearFx(g));return parts.length?`<span class="tvgfx">${parts.map(x=>`<i>${esc(x)}</i>`).join('')}</span>`:'';}
  function weaponFxOf(h){
    const w=h&&h.eq&&h.eq.weapon?gearById(h.eq.weapon):null;
    return (w&&w.fx&&canHeroUseGear(h,w).ok)?w.fx:null;
  }

  // ===== t292: классы оружия и требование уровня (только Таверна) =====
  const GEAR_CLS={axe:['warrior'],xbow:['ranger'],bow:['archer'],sword:['guard','orc'],staff:['mage','seer','alch']};
  const RAR_LVL={1:1,2:2,3:4,4:7,5:10};
  const SHOP_REROLL=15;
  function gearAllowedCls(g){return g&&GEAR_CLS[g.cat]?GEAR_CLS[g.cat].slice():null;}
  function gearMinLvl(g){return (g&&RAR_LVL[g.rar])||1;}
  function clsNameOf(cid){const c=(typeof HERO_CLASSES!=='undefined'?HERO_CLASSES:[]).find(x=>x&&x.id===cid);return c?c.cls:cid;}
  function gearClsLabel(g){const a=gearAllowedCls(g);return a?a.map(clsNameOf).join(', '):'Все классы';}
  function heroClsId(h){const c=h&&typeof HERO_CLASSES!=='undefined'?HERO_CLASSES[h.id]:null;return c?c.id:null;}
  function canHeroUseGear(hi,g){
    const h=(hi&&typeof hi==='object')?hi:((TV&&TV.heroes)?TV.heroes[hi]:null)||(load().heroes[hi]);
    if(typeof g==='string')g=gearById(g);
    const minLvl=gearMinLvl(g);
    if(!h||!g)return{ok:false,why:'нет предмета',clsOk:false,lvlOk:false,minLvl};
    const allow=gearAllowedCls(g);
    const clsOk=!allow||allow.includes(heroClsId(h));
    const lvlOk=(h.lvl||1)>=minLvl;
    let why='';
    if(!clsOk)why=`Только: ${gearClsLabel(g)}`;
    else if(!lvlOk)why=`Нужен ур. ${minLvl}`;
    return{ok:clsOk&&lvlOk,why,clsOk,lvlOk,minLvl};
  }
  // мягкая миграция: оружие чужого класса снимается в общий пул (tv.bag), ничего не удаляется
  function migrateGearCls(tv){
    const moved=[];
    for(const h of (tv.heroes||[])){
      if(!h||!h.eq||!h.eq.weapon)continue;
      const it=gearById(h.eq.weapon);if(!it)continue;
      const allow=gearAllowedCls(it);
      if(allow&&!allow.includes(heroClsId(h))){
        if(!Array.isArray(tv.bag))tv.bag=[];
        tv.bag.push(it.id);moved.push({hero:h.id,item:it.id});
        h.eq.weapon=null;
      }
    }
    if(moved.length)tv._migratedGear=(tv._migratedGear||[]).concat(moved);
    return moved;
  }
  // владение: в общем пуле или надето на героя
  function ownedGear(tv){
    const set=new Set(tv.bag||[]);
    for(const h of tv.heroes||[])for(const sl of ['weapon','armor','amulet'])if(h&&h.eq&&h.eq[sl])set.add(h.eq[sl]);
    return set;
  }
  function rollShopStock(tv){
    const rk=rankOf(tv.rep||0).cur.r,owned=ownedGear(tv);
    ensureUnlocked(tv);
    const openCls=new Set((tv.unlocked||[]).map(id=>HERO_CLASSES[id]&&HERO_CLASSES[id].id).filter(Boolean));
    const rnd=a=>a[Math.floor(Math.random()*a.length)];
    const wAll=GEAR.filter(g=>g.slot==='weapon'&&g.rank<=rk);
    const wOpen=wAll.filter(g=>{const a=gearAllowedCls(g);return !a||a.some(c=>openCls.has(c));});
    const chosen=[],cats=new Set();
    const take=(pool)=>{
      let c=pool.filter(g=>!chosen.includes(g.id)&&!owned.has(g.id)&&!cats.has(g.cat));
      if(!c.length)c=pool.filter(g=>!chosen.includes(g.id)&&!owned.has(g.id));
      if(!c.length)c=pool.filter(g=>!chosen.includes(g.id)&&!cats.has(g.cat));
      if(!c.length)c=pool.filter(g=>!chosen.includes(g.id));
      if(!c.length)return false;
      const g=rnd(c);chosen.push(g.id);cats.add(g.cat);return true;
    };
    let guard=0;
    while(chosen.length<4&&guard++<20){if(!take(wOpen))break;}
    guard=0;
    while(chosen.length<4&&guard++<20){if(!take(wAll))break;}
    const one=cat=>{
      const pool=GEAR.filter(g=>g.cat===cat&&g.rank<=rk);
      const un=pool.filter(g=>!owned.has(g.id));
      const src=un.length?un:pool;
      return src.length?rnd(src).id:null;
    };
    tv.shopStock=[...chosen,one('armor'),one('amulet')].filter(Boolean);
    tv.shopRank=rk;
    return tv.shopStock;
  }
  function ensureShopStock(tv){
    const rk=rankOf(tv.rep||0).cur.r,st=tv.shopStock;
    const ok=Array.isArray(st)&&st.length===6&&new Set(st).size===6&&st.every(id=>{const g=GEAR.find(x=>x.id===id);return g&&g.rank<=rk;})
      &&st.filter(id=>gearById(id).slot==='weapon').length===4
      &&st.filter(id=>gearById(id).cat==='armor').length===1
      &&st.filter(id=>gearById(id).cat==='amulet').length===1;
    if(!ok){rollShopStock(tv);return true;}
    return false;
  }
  const consById=id=>CONS.find(x=>x.id===id)||null;

  // t273: тематические стаи монстров (реальные id из MONSTERS в js/core.js)
  const PACKS=[
    {id:'rats',ic:'🐀',n:'Крысиные норы',mons:[0,1,2,4]},
    {id:'undead',ic:'🦴',n:'Склеп нежити',mons:[3,6,9,11,17]},
    {id:'cult',ic:'🔮',n:'Ковен культистов',mons:[5,8,12,16]},
    {id:'giants',ic:'🪨',n:'Логово великанов',mons:[2,10,13,0]},
    {id:'mire',ic:'🕷',n:'Топкое гнездо',mons:[1,4,5,12]}
  ];
  const ART_BY_SCN={
    scout:'img/story-entrance.jpg',levers:'img/story-entrance.jpg',hold:'img/story-entrance.jpg',
    clear:'img/story-corridor.jpg',raid:'img/story-hoard.jpg',prisoner:'img/story-lose.jpg',
    boss:'img/story-kobold.jpg',hunt:'img/story-kobold.jpg',nests:'img/story-kobold.jpg',
    caches:'img/story-hoard.jpg',artifact:'img/story-hoard.jpg',
    rifts:'img/story-collapse.jpg',destroy:'img/story-collapse.jpg',defend:'img/story-collapse.jpg',
    escort:'img/story-tavern.jpg'
  };
  function mkBonus(tierN){
    const lim=tierN===1?12:14;
    return pick([
      {id:'nodown',ic:'🛡',n:'Без падений',d:'Никто не упал до 0 ♥'},
      {id:'fast',ic:'⚡',n:'Быстрый рейд',d:`Уложиться в ≤${lim} раундов`,lim},
      {id:'chests',ic:'💎',n:'Кладоискатель',d:'Вскрыть ≥2 сундука'},
      {id:'nopot',ic:'🧪',n:'Без зелий',d:'Не пить зелья здоровья'}
    ]);
  }
  function checkBonus(b,tr,rounds){
    if(!b)return false;
    if(b.id==='nodown')return (tr.down||0)===0;
    if(b.id==='fast')return (rounds||0)<=(b.lim||12);
    if(b.id==='chests')return (tr.chests||0)>=2;
    if(b.id==='nopot')return (tr.pot||0)===0;
    return false;
  }

  // t265 / t273: ярусы контрактов (Новичок / Ветеран / Чемпион) с 5 новыми миссиями
  const TIERS={
    1:{tier:1,n:'Новичок',minLvl:1,maxLvl:4,depth:[1,2],gold:[35,55],xp:[35,50],rep:30,
       pool:[{scnId:'clear',n:'Зачистка подземелья',goal:'Победить 4 монстров на этаже',clearNeed:4},
             {scnId:'scout',n:'Разведка глубин',goal:'Осмотреть 5 залов этажа',scoutNeed:5},
             {scnId:'caches',n:'Сбор тайников',goal:'Найти и вскрыть 3 особых тайника'},
             {scnId:'boss',n:'Заказ на главаря',goal:'Победить главаря в дальнем зале',bossPool:[0,1]},
             {scnId:'levers',n:'Древние рычаги',goal:'Опустить 2 рычага одновременно'},
             {scnId:'prisoner',n:'Спасение пленника',goal:'Освободить пленника и вывести ко входу'}]},
    2:{tier:2,n:'Ветеран',minLvl:5,maxLvl:8,depth:[4,5],gold:[85,125],xp:[75,105],rep:60,
       pool:[{scnId:'scout',n:'Глубокая разведка',goal:'Осмотреть 6 залов на глубине',scoutNeed:6},
             {scnId:'caches',n:'Тайники ветерана',goal:'Вскрыть 3 особых тайника на глубине'},
             {scnId:'boss',n:'Охота на вожака',goal:'Одолеть главаря и его свиту',bossPool:[2,3]},
             {scnId:'raid',n:'Рейд с возвратом',goal:'Забрать реликвию и вернуться ко входу'},
             {scnId:'rifts',n:'Закрытие разломов',goal:'Закрыть 3 проклятых разлома'},
             {scnId:'nests',n:'Разорение гнёзд',goal:'Разбить 3 гнезда тварей на этаже'},
             {scnId:'artifact',n:'Потерянный артефакт',goal:'Найти артефакт в тайниках и вынести ко входу'},
             {scnId:'escort',n:'Сопровождение паломника',goal:'Довести паломника живым до лестницы'},
             {scnId:'clear',n:'Большая зачистка',goal:'Победить 6 монстров на глубине',clearNeed:6}]},
    3:{tier:3,n:'Чемпион',minLvl:9,maxLvl:12,depth:[7,8],gold:[160,220],xp:[130,175],rep:100,
       pool:[{scnId:'boss',n:'Контракт на повелителя',goal:'Повергнуть сильнейшего главаря этажа',bossPool:[4,5,6]},
             {scnId:'raid',n:'Отчаянный рейд',goal:'Вынести реликвию под натиском погони'},
             {scnId:'rifts',n:'Разломы бездны',goal:'Закрыть 3 разлома на большой глубине'},
             {scnId:'defend',n:'Защита алтаря',goal:'Удержать святой алтарь 10 раундов'},
             {scnId:'destroy',n:'Уничтожение тёмного алтаря',goal:'Разрушить тёмный алтарь (лечат шаманы и ведьмы)'},
             {scnId:'hold',n:'Удержание зала',goal:'Простоять на круге ритуала 5 раундов'},
             {scnId:'hunt',n:'Охота на элиту',goal:'Перехватить и убить элитного монстра'}]}
  };
  const POOLS={1:TIERS[1].pool,2:TIERS[2].pool,3:TIERS[3].pool};

  // t265: штраф за перекач. over = ур. героя − maxLvl заказа
  const xpMulFor=(lvl,o)=>{const ov=lvl-(o.maxLvl||MAX_LVL);return ov>=2?0.15:ov===1?0.5:1;};
  const goldPenFor=(lvl,o)=>{const ov=lvl-(o.maxLvl||MAX_LVL);return ov>=2?0.75:ov===1?0.40:0;};
  function orderMods(o,lvls){
    if(!o||!lvls.length)return{goldMul:1,xpMuls:[],over:0,under:[],maxXpPen:0};
    const pens=lvls.map(l=>goldPenFor(l,o)),goldMul=1-pens.reduce((a,b)=>a+b,0)/lvls.length;
    const xpMuls=lvls.map(l=>xpMulFor(l,o));
    return{goldMul,xpMuls,over:pens.filter(x=>x>0).length,under:lvls.filter(l=>l<(o.minLvl||1)),maxXpPen:Math.round((1-Math.min(...xpMuls))*100)};
  }

  function rankOf(rep){
    let cur=RANKS[0],next=RANKS[1]||null;
    for(let i=0;i<RANKS.length;i++){
      if(rep>=RANKS[i].rep){cur=RANKS[i];next=RANKS[i+1]||null;}
    }
    return{cur,next};
  }

  function rint(a,b){return a+Math.floor(Math.random()*(b-a+1));}
  function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}

  function mkOrder(tierN,item,mul,depth){
    const T=TIERS[tierN];
    const pk=pick(PACKS);
    return{id:`o_${tierN}_${Date.now().toString(36)}_${Math.floor(Math.random()*9999)}`,
      tier:tierN,stars:tierN,tierN:T.n,minLvl:T.minLvl,maxLvl:T.maxLvl,
      scnId:item.scnId,n:item.n,goal:item.goal,clearNeed:item.clearNeed||0,
      scoutNeed:item.scoutNeed||0,
      bossIdx:item.bossPool?pick(item.bossPool):null,
      pack:{id:pk.id,ic:pk.ic,n:pk.n},
      bonus:mkBonus(tierN),
      art:ART_BY_SCN[item.scnId]||'img/story-tavern.jpg',
      depth:depth!=null?depth:rint(T.depth[0],T.depth[1]),
      gold:Math.round(rint(T.gold[0],T.gold[1])*mul),xp:Math.round(rint(T.xp[0],T.xp[1])*mul),rep:Math.round(T.rep*mul)};
  }

  function genOrders(rep,firstBoard,heroes){
    const mul=rankOf(rep).cur.mul;
    const mx=Math.max(1,...((heroes||[]).map(h=>h.lvl||1)));
    if(mx<=4){
      const a=mkOrder(1,firstBoard?TIERS[1].pool[0]:pick(TIERS[1].pool),mul,1);
      const rest=TIERS[1].pool.filter(x=>x.scnId!==a.scnId);
      return[a,mkOrder(1,pick(rest),mul,2),mkOrder(2,pick(TIERS[2].pool),mul)];
    }
    return[mkOrder(1,pick(TIERS[1].pool),mul),mkOrder(2,pick(TIERS[2].pool),mul),mkOrder(3,pick(TIERS[3].pool),mul)];
  }

  function migrateOrder(o){
    if(!o)return o;
    const t=TIERS[Math.min(3,Math.max(1,o.tier||o.stars||1))];
    o.tier=t.tier;o.stars=t.tier;o.tierN=t.n;o.minLvl=t.minLvl;o.maxLvl=t.maxLvl;
    if(!o.depth)o.depth=t.depth[0];
    if(!o.pack){const pk=pick(PACKS);o.pack={id:pk.id,ic:pk.ic,n:pk.n};}
    if(!o.bonus)o.bonus=mkBonus(o.tier);
    if(!o.art)o.art=ART_BY_SCN[o.scnId]||'img/story-tavern.jpg';
    return o;
  }

  // t268: фиксированные 4 слота отряда [heroId|null, ...]
  function normalizeParty(arr){
    const out=[null,null,null,null],seen=new Set();
    if(!Array.isArray(arr))return[0,1,null,null];
    for(let i=0;i<4&&i<arr.length;i++){
      const id=arr[i];
      if(typeof id==='number'&&id>=0&&id<8&&!seen.has(id)){out[i]=id;seen.add(id);}
    }
    return out;
  }
  // ===== t294: постепенное открытие слотов отряда (только Таверна) =====
  // слот 1 — всегда; слот 2 — после 1-й победы; слот 3 — ранг 2; слот 4 — ранг 3. Купить слоты нельзя.
  const SLOT_LOCK_TXT=['','После 1-й победы','Ранг 2','Ранг 3'];
  function naturalSlotOpen(tv,i){
    if(i<=0)return true;
    const rk=rankOf(tv.rep||0).cur.r;
    if(i===1)return (tv.wins||0)>=1;
    if(i===2)return rk>=2;
    return rk>=3;
  }
  function naturalSlotLimit(tv){let n=0;for(let i=0;i<4;i++)if(naturalSlotOpen(tv,i))n++;return n;}
  // мягкая миграция: слоты, занятые героями в старом сохранении, не отбираются
  function migrateSlots(tv){
    if(typeof tv.slotKeep==='number')return false;
    let keep=1;
    (tv.party||[]).forEach((id,i)=>{if(id!=null&&i+1>keep)keep=i+1;});
    tv.slotKeep=keep;
    return true;
  }
  function slotOpen(tv,i){return naturalSlotOpen(tv,i)||i<(tv.slotKeep||1);}
  function slotLimit(tv){let n=0;for(let i=0;i<4;i++)if(slotOpen(tv,i))n++;return n;}
  function openSlotIdxs(tv){const o=[];for(let i=0;i<4;i++)if(slotOpen(tv,i))o.push(i);return o;}
  const SLOT_ORD=['первый','2-й','3-й','4-й'];

  function activeParty(tv){
    return(tv.party||[]).filter(id=>typeof id==='number'&&id>=0&&id<8);
  }
  function emptyCons(){return{potion:0,medkit:0,haste:0,lockpick:0,luck:0};}
  function heroGearCount(h){return['weapon','armor','amulet'].filter(s=>h&&h.eq&&h.eq[s]).length;}
  function poolConsCount(tv){return Object.values((tv&&tv.cons)||{}).reduce((a,b)=>a+(b||0),0);}
  function poolConsTxt(tv){return CONS.filter(it=>(tv.cons&&tv.cons[it.id]||0)>0).map(it=>`${it.ic}×${tv.cons[it.id]}`).join(', ');}

  function defaultState(){
    const heroes=[];
    for(let i=0;i<8;i++){
      const base=window.SKILL_TREE&&typeof HERO_CLASSES!=='undefined'&&HERO_CLASSES[i]?window.SKILL_TREE.ensureBase(HERO_CLASSES[i].id,[]):[];
      heroes.push({id:i,xp:0,lvl:1,ups:[],skills:base,injured:false,eq:{weapon:null,armor:null,amulet:null},bag:{}});
    }
    return{
      v:1,gold:50,rep:0,runs:0,wins:0,
      party:[0,null,null,null],slotKeep:1,unlocked:STARTER_HEROES.slice(),selectedOrder:0,   // t294: старт с 1 героем
      heroes,bag:[],
      cons:{potion:1,medkit:1,haste:0,lockpick:0,luck:0},
      orders:genOrders(0,true,heroes)
    };
  }

  let TV=null,TAB='orders',SHOP_FLT='show',OPEN_RES=null;   // t292: Лавка открывается на «Витрине»

  function load(){
    if(TV)return TV;
    try{
      const raw=localStorage.getItem(KEY);
      if(raw){
        const v=JSON.parse(raw);
        if(v&&v.v===1&&Array.isArray(v.heroes)&&v.heroes.length===8){
          const freshParty=Array.isArray(v.party)?v.party.filter(id=>id!=null).length:0;
          if(freshParty===0)v.party=[0,null,null,null];   // t294: пустой отряд — Страж в 1-м слоте
          v.party=normalizeParty(v.party);
          if(!Array.isArray(v.bag))v.bag=[];
          v.cons=Object.assign(emptyCons(),v.cons||{});
          let migBag=false;
          v.bag=v.bag.map(mapGearId).filter(id=>!!gearById(id));   // t275: миграция старых id предметов
          v.heroes.forEach(h=>{
            if(!Array.isArray(h.skills))h.skills=[];
            if(window.SKILL_TREE&&typeof HERO_CLASSES!=='undefined'&&HERO_CLASSES[h.id])h.skills=window.SKILL_TREE.ensureBase(HERO_CLASSES[h.id].id,h.skills);
            if(!h.eq||typeof h.eq!=='object')h.eq={weapon:null,armor:null,amulet:null};
            for(const sl of ['weapon','armor','amulet']){if(h.eq[sl])h.eq[sl]=mapGearId(h.eq[sl]);}
            // t270: переносим личные расходники из t268 обратно в общую сумку группы
            if(h.bag&&typeof h.bag==='object'){
              for(const [k,cnt] of Object.entries(h.bag)){
                if(cnt>0&&k in v.cons){v.cons[k]=(v.cons[k]||0)+cnt;migBag=true;}
              }
            }
            h.bag={};
          });
          if(migBag)try{localStorage.setItem(KEY,JSON.stringify(v));}catch(e){}
          if(!Array.isArray(v.orders)||v.orders.length!==3)v.orders=genOrders(v.rep||0,true,v.heroes);
          v.orders.forEach(migrateOrder);   // t265
          if(typeof v.selectedOrder!=='number'||v.selectedOrder<0||v.selectedOrder>2)v.selectedOrder=0;
          ensureUnlocked(v);sanitizeParty(v);
          TV=v;
          const slotsMig=migrateSlots(v);   // t294
          const moved=migrateGearCls(v);   // t292
          const rolled=ensureShopStock(v);   // t292
          if(moved.length||rolled||slotsMig)save();
          return TV;
        }
      }
    }catch(e){}
    TV=defaultState();rollShopStock(TV);save();return TV;
  }

  function save(){
    if(!TV)return;
    try{localStorage.setItem(KEY,JSON.stringify(TV));}catch(e){}
  }

  function heroBonuses(h){
    const st={str:0,dex:0,int:0,spi:0};let hp=0,cdRed=0,arm=0,dmgStep=0;
    for(const u of (h.ups||[])){
      if(u==='str'||u==='dex'||u==='int'||u==='spi')st[u]++;
      else if(u==='hp')hp++;
      else if(u==='cd')cdRed++;
    }
    for(const slot of ['weapon','armor','amulet']){
      const it=h.eq&&h.eq[slot]?gearById(h.eq[slot]):null;
      if(!it||!it.b)continue;
      if(!canHeroUseGear(h,it).ok)continue;   // t292: чужой класс или нужен выше уровень — бонус не действует
      for(const k of ['str','dex','int','spi'])if(it.b[k])st[k]+=it.b[k];
      if(it.b.hp)hp+=it.b.hp;
      if(slot==='armor'&&it.b.arm>0)arm=it.b.arm;   // t290: броня заменяет базовую 1
    }
    {const w=h.eq&&h.eq.weapon?gearById(h.eq.weapon):null; dmgStep=(w&&w.dmgStep>0&&canHeroUseGear(h,w).ok)?w.dmgStep:5;}   // t290: без оружия шаг 5
    const armMax=arm>0?arm:1;
    const maxHp=Math.max(1,(typeof MAXHP!=='undefined'?MAXHP:3)+hp-(h.injured?1:0));
    const baseHp=(typeof MAXHP!=='undefined'?MAXHP:3)+hp;
    const wfx=weaponFxOf(h),fxCd=(wfx&&wfx.cdRed>0)?wfx.cdRed:0;   // t298: −КД от посохов
    return{st,hp,hpBonus:hp-(h.injured?1:0),cdRed,fxCd,maxHp,baseHp,arm,armMax,dmgStep};
  }

  function canLvlUp(h){
    return h.lvl<MAX_LVL&&h.xp>=XP_LVL[h.lvl];
  }
  function ensureHeroSkills(h){
    if(!h)return[];
    if(!Array.isArray(h.skills))h.skills=[];
    if(window.SKILL_TREE&&typeof HERO_CLASSES!=='undefined'&&HERO_CLASSES[h.id]){
      h.skills=window.SKILL_TREE.ensureBase(HERO_CLASSES[h.id].id,h.skills);
    }
    return h.skills;
  }
  function skillPtsOf(h){
    if(!h||!window.SKILL_TREE||!HERO_CLASSES[h.id])return 0;
    return window.SKILL_TREE.freePts(HERO_CLASSES[h.id].id,h.lvl,ensureHeroSkills(h));
  }

  function baseSkillCd(heroId){
    const c=HERO_CLASSES[heroId];
    if(!c||typeof SPELL==='undefined'||!SPELL[c.id])return 4;
    return SPELL[c.id].cd||4;
  }

  function canTakeCdUp(h){
    return !(h.ups||[]).includes('cd')&&baseSkillCd(h.id)>2;
  }

  function fmtStat(v){return v>0?`+${v}`:v<0?`−${Math.abs(v)}`:'0';}

  // ---------- UI Таверны ----------
  function el(){return document.getElementById('tavern');}

  function paint(){
    const root=el();if(!root||root.hidden)return;
    const tv=load();
    const pIds=activeParty(tv);
    const rk=rankOf(tv.rep);
    const nextRep=rk.next?rk.next.rep:rk.cur.rep;
    const prevRep=rk.cur.rep;
    const pct=rk.next?Math.min(100,Math.round(((tv.rep-prevRep)/(nextRep-prevRep))*100)):100;

    const head=`<div class="tvhead">
      <div class="tvtop">
        <div class="tvtitle"><i>🍺</i><div><b>Таверна</b><small>Ранг ${rk.cur.r} · ${esc(rk.cur.n)}</small></div></div>
        <div class="tvgold" title="Золото гильдии">🪙 <b>${tv.gold}</b></div>
        <div class="tvhacts">
          <button type="button" class="tvibtn" data-a="reset" title="Сбросить кампанию" aria-label="Сбросить кампанию">↺</button>
          <button type="button" class="tvibtn" data-a="menu" title="В главное меню" aria-label="В главное меню">✕</button>
        </div>
      </div>
      <div class="tvrep">
        <div class="tvrepbar"><i style="width:${pct}%"></i></div>
        <span>${rk.next?`Репутация ${tv.rep}/${nextRep} · награды ×${rk.cur.mul}`:`Макс. ранг · награды ×${rk.cur.mul}`}</span>
      </div>
      <div class="tvtabs" role="tablist">
        <button type="button" role="tab" class="${TAB==='orders'?'on':''}" data-tab="orders"><img class="tvtabic" src="img/ui/tab-orders.webp" alt=""><span>Заказы</span></button>
        <button type="button" role="tab" class="${TAB==='party'?'on':''}" data-tab="party"><img class="tvtabic" src="img/ui/tab-party.webp" alt=""><span>Отряд</span><em>${pIds.length}/${slotLimit(tv)}</em>${tv.heroes.some(h=>canLvlUp(h)||skillPtsOf(h)>0)?'<i class="tvdot"></i>':''}</button>
        <button type="button" role="tab" class="${TAB==='shop'?'on':''}" data-tab="shop"><img class="tvtabic" src="img/ui/tab-shop.webp" alt=""><span>Лавка</span></button>
      </div>
    </div>`;

    let body='';
    if(TAB==='orders')body=paintOrders(tv);
    else if(TAB==='party')body=paintParty(tv);
    else body=paintShop(tv);

    const ord=tv.orders[tv.selectedOrder];
    const canGo=!!(ord&&pIds.length>=1&&pIds.length<=4);
    const foot=TAB==='orders'?`<div class="tvfoot">
      ${ord?modBadges(ord,tv).h:''}
      <div class="tvfinfo">${ord?`${'★'.repeat(ord.tier||ord.stars)} <b>${esc(ord.n)}</b>`:'Выберите заказ'} · отряд: ${pIds.map(i=>esc(HERO_CLASSES[i].cls)).join(', ')||'не выбран'}</div>
      <button type="button" class="primary tvgo" data-a="go" ${canGo?'':'disabled'}>В поход (${pIds.length}/4)</button>
    </div>`:'';

    const bodyCls=TAB==='shop'?'tvbody tvbody-shop':'tvbody';
    root.innerHTML=`<div class="tvin">${head}<div class="${bodyCls}">${body}</div>${foot}<div class="tvpop" id="tvPop" hidden></div></div>`;
  }

  function modBadges(o,tv){
    const lv=activeParty(tv).map(i=>tv.heroes[i].lvl),m=orderMods(o,lv);let h='';
    if(m.over)h+=`<div class="tvpen">Перекачан: золото −${Math.round((1-m.goldMul)*100)}%, опыт у сильных −${m.maxXpPen}%</div>`;
    if(m.under.length)h+=`<div class="tvdanger">⚠ Опасно: герои ниже ур. ${o.minLvl}</div>`;
    return{h,m};
  }

  function paintOrders(tv){
    const poolTxt=poolConsTxt(tv);
    const cards=tv.orders.map((o,idx)=>{
      const on=tv.selectedOrder===idx;
      const diffCls=o.tier===1?'d1':o.tier===2?'d2':'d3';
      const mb=on?modBadges(o,tv):{h:'',m:{goldMul:1,over:0}};
      const g=Math.round(o.gold*mb.m.goldMul);
      return `<button type="button" class="tvord t${o.tier} ${on?'on':''}" data-ord="${idx}">
        <div class="tvordhd">
          <span class="tvstars ${diffCls}">${'★'.repeat(o.tier)} ${esc(o.tierN||'')}</span>
          <span class="tvdepth">Рек. ур. ${o.minLvl}–${o.maxLvl} · Глубина ${o.depth}</span>
        </div>
        <div class="tvordname">${esc(o.n)}</div>
        <div class="tvordgoal">${esc(o.goal)}</div>
        <div class="tvordmeta">
          ${o.pack?`<span class="tvpack">${o.pack.ic} ${esc(o.pack.n)}</span>`:''}
          ${o.bonus?`<span class="tvbon">${o.bonus.ic} ${esc(o.bonus.n)} <b>+30% 🪙</b></span>`:''}
        </div>
        <div class="tvordrew">
          <span>🪙 ${mb.m.over?`<s>+${o.gold}</s> +${g}`:`+${o.gold}`} золота</span>
          <span>⭐ +${o.xp} опыта</span>
          <span>🏅 +${mb.m.over?Math.round(o.rep*mb.m.goldMul):o.rep} реп.</span>
        </div>${mb.h}
      </button>`;
    }).join('');
    const note=poolTxt
      ?`🎒 Общая сумка на поход: <b>${poolTxt}</b> (берёт любой герой отряда).`
      :'💡 Общая сумка расходников пуста — докупите припасы в «Лавке».';
    return `<div class="tvsec">Доска заказов · выберите контракт</div>
      <div class="tvords">${cards}</div>
      <div class="tvnote">${note}</div>`;
  }

  // t268: вкладка «Отряд» — 4 горизонтальных слота + кнопки «Инвентарь» + компактная сводка
  function paintParty(tv){
    const pIds=activeParty(tv);
    const slotsHtml=tv.party.map((hid,idx)=>{
      if(!slotOpen(tv,idx)){
        return `<div class="tvslotcol">
          <button type="button" class="tvslot locked" data-slotlock="${idx}" aria-disabled="true" aria-label="Слот ${idx+1} закрыт: ${esc(SLOT_LOCK_TXT[idx])}">
            <span class="tvlockic">🔒</span>
            <span class="tvlocktxt">${esc(SLOT_LOCK_TXT[idx])}</span>
          </button>
          <button type="button" class="tvinvbtn empty" disabled>🎒<span>—</span></button>
          <button type="button" class="tvskbtn empty" disabled>🌟<span>—</span></button>
        </div>`;
      }
      if(hid==null){
        return `<div class="tvslotcol">
          <button type="button" class="tvslot empty" data-slot="${idx}" aria-label="Выбрать героя в слот ${idx+1}">
            <span class="tvplus">+</span>
            <span class="tvslotadd">Выбрать</span>
          </button>
          <button type="button" class="tvinvbtn empty" disabled>🎒<span>—</span></button>
          <button type="button" class="tvskbtn empty" disabled>🌟<span>—</span></button>
        </div>`;
      }
      const h=tv.heroes[hid],c=HERO_CLASSES[h.id],b=heroBonuses(h);
      const lvlReady=canLvlUp(h),skPts=skillPtsOf(h);
      const nextXp=h.lvl<MAX_LVL?XP_LVL[h.lvl]:null,curXpBase=XP_LVL[h.lvl-1]||0;
      const xpPct=nextXp?Math.min(100,Math.max(0,Math.round(((h.xp-curXpBase)/(nextXp-curXpBase))*100))):100;
      const eqCnt=heroGearCount(h),skCnt=ensureHeroSkills(h).length;
      return `<div class="tvslotcol">
        <button type="button" class="tvslot on ${lvlReady||skPts?'lvlup':''}" data-slot="${idx}" aria-label="Слот ${idx+1}: ${esc(c.cls)}">
          <div class="tvslotav">
            <img src="${PORTRAITS[h.id]}" alt="">
            <span class="tvslotlvl">Ур.${h.lvl}</span>
            ${lvlReady?'<span class="tvslotup" title="Готов уровень">⬆</span>':skPts?'<span class="tvslotup sk" title="Доступен выбор навыка">🌟</span>':''}
            ${h.injured?'<span class="tvslotinj" title="Травма −1 ♥">🩹</span>':''}
          </div>
          <div class="tvslotnm">${esc(c.cls)}</div>
          <div class="tvslothp">♥ ${b.maxHp} ${armShield(null,b.armMax,'tv')}</div>
          <div class="tvxpbar"><i style="width:${xpPct}%"></i></div>
        </button>
        <button type="button" class="tvinvbtn" data-inv="${h.id}" aria-label="Инвентарь: ${esc(c.cls)}">
          <span class="tvbl">🎒 Инвентарь</span><em>${eqCnt}/3</em>
        </button>
        <button type="button" class="tvskbtn ${skPts?'glow':''}" data-skills="${h.id}" aria-label="Навыки: ${esc(c.cls)}">
          <span class="tvbl">🌟 Навыки</span><em>${skPts?`+${skPts}`:`${skCnt}/9`}</em>
        </button>
      </div>`;
    }).join('');

    // компактная сводка отряда, быстрые действия (уровень / лечение) и общий пул
    const lvlHeroes=tv.heroes.filter(canLvlUp);
    const skHeroes=tv.heroes.filter(h=>skillPtsOf(h)>0);
    const injHeroes=tv.heroes.filter(h=>h.injured);
    const quickHtml=(lvlHeroes.length||skHeroes.length||injHeroes.length)?`<div class="tvpacts">
      ${lvlHeroes.map(h=>`<button type="button" class="tvupbtn" data-lvl="${h.id}">⬆ ${esc(HERO_CLASSES[h.id].cls)} (ур. ${h.lvl+1})</button>`).join('')}
      ${skHeroes.map(h=>`<button type="button" class="tvupbtn sk" data-skills="${h.id}">🌟 ${esc(HERO_CLASSES[h.id].cls)}: навык!</button>`).join('')}
      ${injHeroes.map(h=>`<button type="button" class="tvhealbtn" data-heal="${h.id}" ${tv.gold<HEAL_COST?'disabled':''}>🩹 ${esc(HERO_CLASSES[h.id].cls)} (${HEAL_COST} 🪙)</button>`).join('')}
    </div>`:'';

    const partyRows=pIds.length?pIds.map(id=>{
      const h=tv.heroes[id],c=HERO_CLASSES[id],b=heroBonuses(h);
      const eqCnt=heroGearCount(h);
      const stTxt=['str','dex','int','spi'].map(k=>`${STATS[k].s} ${fmtStat((c.st[k]||0)+(b.st[k]||0))}`).join(' · ');
      return `<div class="tvpsrow">
        <b>${esc(c.cls)} <small>ур.${h.lvl}</small></b>
        <span>${stTxt} · ♥${b.maxHp} · ${armShield(null,b.armMax,'tv')} · +1♥/${b.dmgStep} очк.</span>
        <em>⚔${eqCnt}/3</em>
      </div>`;
    }).join(''):'<div class="tvpempty">Отряд пуст — нажмите на любой слот выше, чтобы выбрать героев.</div>';

    const gCnt=tv.bag.length,cTxt=poolConsTxt(tv);
    const poolSummary=(cTxt
      ?`<div class="tvpoolbar">🎒 Общая сумка на поход: <b>${cTxt}</b> <small>(общая для всех героев)</small></div>`
      :`<div class="tvpoolbar muted">🎒 Общая сумка расходников пуста — купите припасы в «Лавке».</div>`)
      +(gCnt?`<div class="tvpoolbar">⚔ Снаряжения в пуле: <b>${gCnt}</b> — наденьте через «Инвентарь» под героем.</div>`:'');

    const lockedList=UNLOCK_ORDER.filter(u=>!isUnlocked(tv,u.id));
    const lockedHtml=lockedList.length?`<div class="tvpsummary tvlockbox">
      <div class="tvpshead">Новые герои Таверны (открыто ${8-lockedList.length}/8) · тап — нанять</div>
      <div class="tvlockgrid">${lockedList.map(u=>{
        const c=HERO_CLASSES[u.id],can=tv.gold>=u.cost;
        return `<button type="button" class="tvlockcard ${can?'can':''}" data-hirepop="${u.id}">
          <span class="tvlockav"><img src="${PORTRAITS[u.id]}" alt=""><i>🔒</i></span>
          <span class="tvlockinf"><b>${esc(c.cls)}</b><small>Ранг ${u.rank} · ${u.cost} 🪙</small></span>
        </button>`;
      }).join('')}</div>
    </div>`:'';
    return `<div class="tvsec">Активный отряд (${pIds.length}/${slotLimit(tv)}) · тап на слот — выбрать героя</div>
      <div class="tvslots">${slotsHtml}</div>
      ${quickHtml}
      <div class="tvpsummary">
        <div class="tvpshead">Состав отряда · отдыхающие герои лечат травмы</div>
        ${partyRows}
      </div>
      ${lockedHtml}
      ${poolSummary}`;
  }

  // t275: вкладка «Лавка» — 8 фильтров-чипов, круглые .webp иконки, редкость 1..5, верх витрина / низ общий пул
  // t292: компактные метки требований предмета
  function gearReqHtml(it){
    const ml=gearMinLvl(it),cls=gearAllowedCls(it);
    return `<span class="tvreq">${ml>1?`<i class="tvreqlvl">Ур. ${ml}+</i>`:''}${cls?`<i class="tvreqcls">Для: ${esc(gearClsLabel(it))}</i>`:''}</span>`;
  }
  function gearCard(tv,it,rk,showcase){
    const lock=it.rank>rk;
    const inStock=(tv.shopStock||[]).includes(it.id);
    const inPool=tv.bag.filter(x=>x===it.id).length;
    const worn=tv.heroes.filter(h=>h.eq&&Object.values(h.eq).includes(it.id)).map(h=>HERO_CLASSES[h.id].cls);
    let btn;
    if(lock)btn=`<button type="button" class="tvbuy" disabled>Ранг ${it.rank}</button>`;
    else if(!inStock&&(inPool||worn.length))btn=`<button type="button" class="tvbuy tvnostock tvowned" disabled>Куплено</button>`;
    else if(!inStock)btn=`<button type="button" class="tvbuy tvnostock" disabled>Нет в наличии</button>`;
    else btn=`<button type="button" class="tvbuy" data-buyg="${it.id}" ${tv.gold<it.cost?'disabled':''}>${it.cost} 🪙</button>`;
    return `<div class="tvitem rar-row-${it.rar} ${lock?'lock':''} ${!lock&&!inStock?'nostock':''} ${showcase?'show':''}">
          <img class="tvgimg rar-${it.rar}" src="${it.img}" alt="">
          <div class="tvitinf">
            <b class="rar-t-${it.rar}">${esc(it.n)}</b>
            <em class="rar-b-${it.rar}">${RAR_N[it.rar]}</em>${showcase?` <em class="tvcatn">${esc(SLOT_N[it.slot]==='Оружие'?(SHOP_CATS.find(c=>c.id===it.cat)||{}).n||'':SLOT_N[it.slot])}</em>`:''}${inPool?` <em>×${inPool}</em>`:''}${worn.length?` <em class="tvworn">надет: ${esc(worn.join(', '))}</em>`:''}
            <small>${esc(it.d)}${lock?` · Ранг ${it.rank}`:''}</small>
            ${gearReqHtml(it)}
            ${gearFxHtml(it)}
          </div>
          ${btn}
        </div>`;
  }

  function paintShop(tv){
    const rk=rankOf(tv.rep).cur.r;
    if(ensureShopStock(tv))save();
    const chips=SHOP_CATS.map(c=>`<button type="button" class="${SHOP_FLT===c.id?'on':''}" data-sflt="${c.id}">${esc(c.n)}</button>`).join('');
    let vitrine='';
    if(SHOP_FLT==='show'){
      const stock=(tv.shopStock||[]).map(gearById).filter(Boolean);
      vitrine=`<div class="tvshowbar">
          <span class="tvshownote">Обновляется после каждого похода</span>
          <button type="button" class="tvbuy tvreroll" data-shopreroll="1" ${tv.gold<SHOP_REROLL?'disabled':''}>Обновить · ${SHOP_REROLL} 🪙</button>
        </div>
        <div class="tvlist">${stock.map(it=>gearCard(tv,it,rk,true)).join('')}</div>`;
    }else if(SHOP_FLT==='cons'){
      const consHtml=CONS.map(it=>{
        const lock=it.rank>rk,cnt=(tv.cons&&tv.cons[it.id])||0;
        return `<div class="tvitem ${lock?'lock':''}">
          <img class="tvgimg rar-1" src="${it.img}" alt="">
          <div class="tvitinf"><b>${esc(it.n)}</b>${cnt?` <em>в пуле: ×${cnt}</em>`:''}<small>${esc(it.d)}</small></div>
          <button type="button" class="tvbuy" data-buyc="${it.id}" ${lock||tv.gold<it.cost?'disabled':''}>${lock?`Ранг ${it.rank}`:`${it.cost} 🪙`}</button>
        </div>`;
      }).join('');
      vitrine=`<div class="tvlist">${consHtml}</div>`;
    }else{
      const list=GEAR.filter(g=>g.cat===SHOP_FLT);
      const gearHtml=list.map(it=>gearCard(tv,it,rk,false)).join('');
      vitrine=`<div class="tvlist">${gearHtml}</div>`;
    }

    const poolConsRows=CONS.filter(it=>(tv.cons[it.id]||0)>0).map(it=>{
      const cnt=tv.cons[it.id],sell=Math.floor(it.cost/2);
      return `<div class="tvpoolit">
        <img class="tvgimg sm rar-1" src="${it.img}" alt="">
        <div class="tvpoolinf"><b>${esc(it.n)} <em>×${cnt}</em></b><small>${esc(it.d)}</small></div>
        <button type="button" class="sell" data-sellc="${it.id}" title="Продать 1 шт.">+${sell} 🪙</button>
      </div>`;
    }).join('');
    const poolGearRows=tv.bag.map((id,idx)=>{
      const it=gearById(id);if(!it)return'';
      const sell=Math.floor(it.cost/2);
      return `<div class="tvpoolit">
        <img class="tvgimg sm rar-${it.rar}" src="${it.img}" alt="">
        <div class="tvpoolinf"><b class="rar-t-${it.rar}">${esc(it.n)}</b><small>${SLOT_N[it.slot]} · ${RAR_N[it.rar]} · ${esc(it.d)}</small>${gearFxHtml(it)}</div>
        <button type="button" class="sell" data-bagsell="${idx}" title="Продать предмет">+${sell} 🪙</button>
      </div>`;
    }).join('');
    const poolTotal=tv.bag.length+poolConsCount(tv);
    const poolBody=(poolConsRows||poolGearRows)
      ?`<div class="tvpoollist">${poolGearRows}${poolConsRows}</div>`
      :`<div class="tvpoolempty">Общий пул пока пуст. Купленные вещи появятся здесь — раздайте их героям в «Отряде».</div>`;

    return `<div class="tvshop-top">
        <div class="tvpane-hd"><span>Витрина лавки</span><em>Ранг ${rk}</em></div>
        <div class="tvcatbar">${chips}</div>
        <div class="tvshop-scroll">${vitrine}</div>
      </div>
      <div class="tvshop-bot">
        <div class="tvpane-hd">
          <span>Общий пул группы</span>
          <em>${poolTotal?`${poolTotal} шт.`:'пусто'}</em>
        </div>
        <div class="tvshop-scroll">${poolBody}</div>
      </div>`;
  }

  function showPop(html,wide){
    const p=document.getElementById('tvPop');if(!p)return;
    p.innerHTML=`<div class="tvpopbox frame ${wide?'wide':''}">${html}</div>`;
    p.hidden=false;
  }
  function hidePop(){const p=document.getElementById('tvPop');if(p){p.hidden=true;p.innerHTML='';}}

  // t268: окно выбора героя в слот (0..3)
  // t280: 3D-выбор героя для слота Таверны (переиспользует window.pickHero из js/heroselect.js)
  function openHirePop(hid,slotIdx){
    const tv=load(),u=UNLOCK_MAP[hid],c=HERO_CLASSES[hid];
    if(!u||!c||isUnlocked(tv,hid))return;
    const can=tv.gold>=u.cost;
    showPop(`<div class="tvpophd">
        <div class="tvpoptit">🔒 Нанять героя</div>
        <button type="button" class="tvibtn" data-pop="close" aria-label="Закрыть">✕</button>
      </div>
      <div class="tvhirebox">
        <img class="tvhireav" src="${PORTRAITS[hid]}" alt="">
        <div class="tvhireinf">
          <b>${esc(c.cls)}</b>
          <p class="tvhirerole">${esc(u.role)}</p>
          <p class="tvhirecond">Бесплатно на <b>Ранге ${u.rank}</b> или за спасение пленника.</p>
        </div>
      </div>
      <div class="tvpoprow">
        <button type="button" class="tvupbtn" data-hire="${hid}${slotIdx!=null?':'+slotIdx:''}" ${can?'':'disabled'}>${can?`Нанять за ${u.cost} 🪙`:`Нужно ${u.cost} 🪙`}</button>
        <button type="button" class="tvpopx" data-pop="close">Закрыть</button>
      </div>`,false);
  }

  async function openSlot3d(slotIdx){
    if(typeof window.pickHero!=='function'){openSlotPop(slotIdx);return;}
    const tv=load();
    const curHid=tv.party[slotIdx];
    const startId=(curHid!=null&&isUnlocked(tv,curHid))?curHid:(tv.heroes.find(h=>isUnlocked(tv,h.id)&&!tv.party.includes(h.id))||tv.heroes[0]).id;
    const k=await window.pickHero({
      current:startId,
      title:`Слот ${slotIdx+1} · Отряд Таверны`,
      confirm:curHid!=null?'Выбрать героя':'Взять в отряд',
      remove:curHid!=null,
      swap:true,
      taken:()=>tv.party.filter((id,i)=>id!=null&&i!==slotIdx),
      takenBy:hid=>{const j=tv.party.indexOf(hid);return j>=0&&j!==slotIdx?`Слот ${j+1}`:'';},
      badge:hid=>{const u=UNLOCK_MAP[hid];if(u&&!isUnlocked(tv,hid))return `🔒 Ранг ${u.rank} · ${u.cost} 🪙`;const h=tv.heroes[hid];return h?`Ур.${h.lvl}${h.injured?' · 🩹':''}`:'';},
      locked:hid=>{const u=UNLOCK_MAP[hid];if(!u||isUnlocked(tv,hid))return null;return{rank:u.rank,cost:u.cost,badge:`Ранг ${u.rank} · ${u.cost} 🪙`,note:`Закрыто · бесплатно на Ранге ${u.rank} или за спасение пленника.`};}
    });
    if(k==null)return;
    if(k&&typeof k==='object'&&typeof k.hire==='number'){
      openHirePop(k.hire,slotIdx);return;
    }
    if(k==='remove'){
      tv.party[slotIdx]=null;save();paint();return;
    }
    if(typeof k==='number'&&k>=0&&k<8){
      if(!isUnlocked(tv,k)){openHirePop(k,slotIdx);return;}
      const prevSlot=tv.party.indexOf(k);
      const displaced=tv.party[slotIdx];
      tv.party[slotIdx]=k;
      if(prevSlot>=0&&prevSlot!==slotIdx)tv.party[prevSlot]=displaced;
      save();paint();
    }
  }

  function openSlotPop(slotIdx){
    const tv=load(),curId=tv.party[slotIdx];
    const rows=tv.heroes.map(h=>{
      const c=HERO_CLASSES[h.id],b=heroBonuses(h);
      const locked=!isUnlocked(tv,h.id),u=UNLOCK_MAP[h.id];
      if(locked&&u){
        return `<div class="tvpickrow locked">
          <button type="button" class="tvpickmain" data-hirepop="${h.id}:${slotIdx}">
            <img src="${PORTRAITS[h.id]}" alt="">
            <div class="tvpickinf">
              <div class="tvpicknm"><b>🔒 ${esc(c.cls)}</b><span class="tvtag">Ранг ${u.rank} · ${u.cost} 🪙</span></div>
              <div class="tvpickst">Бесплатно на Ранге ${u.rank} или за спасение пленника</div>
            </div>
          </button>
        </div>`;
      }
      const inSlot=tv.party.indexOf(h.id);
      const isCur=inSlot===slotIdx;
      const lvlReady=canLvlUp(h);
      const nextXp=h.lvl<MAX_LVL?XP_LVL[h.lvl]:null;
      const stTxt=['str','dex','int'].map(k=>`${STATS[k].s} ${fmtStat((c.st[k]||0)+(b.st[k]||0))}`).join(' · ');
      return `<div class="tvpickrow ${isCur?'cur':inSlot>=0?'busy':''}">
        <button type="button" class="tvpickmain" data-setslot="${slotIdx}:${h.id}">
          <img src="${PORTRAITS[h.id]}" alt="">
          <div class="tvpickinf">
            <div class="tvpicknm">
              <b>${esc(c.cls)}</b>
              <span class="tvlvl">Ур.${h.lvl}</span>
              ${isCur?'<span class="tvtag cur">✓ Здесь</span>':inSlot>=0?`<span class="tvtag">Слот ${inSlot+1}</span>`:''}
              ${h.injured?'<span class="tvinj">🩹</span>':''}
            </div>
            <div class="tvpickst">${stTxt} · ♥${b.maxHp} · ${nextXp?`XP ${h.xp}/${nextXp}`:'Макс'}</div>
          </div>
        </button>
        ${lvlReady||h.injured?`<div class="tvpickacts">
          ${lvlReady?`<button type="button" class="tvupbtn sm" data-lvl="${h.id}">⬆ Ур.!</button>`:''}
          ${h.injured?`<button type="button" class="tvhealbtn sm" data-heal="${h.id}" data-reslot="${slotIdx}" ${tv.gold<HEAL_COST?'disabled':''}>🩹 ${HEAL_COST}🪙</button>`:''}
        </div>`:''}
      </div>`;
    }).join('');
    showPop(`<div class="tvpophd">
        <div class="tvpoptit">Слот ${slotIdx+1}: выбор героя</div>
        <button type="button" class="tvibtn" data-pop="close" aria-label="Закрыть">✕</button>
      </div>
      <div class="tvpopbtns tvpicklist">${rows}</div>
      <div class="${curId!=null?'tvpoprow':''}">
        ${curId!=null?`<button type="button" class="danger" data-unslot="${slotIdx}">Убрать из слота</button>`:''}
        <button type="button" class="tvpopx" data-pop="close">Закрыть</button>
      </div>`,true);
  }

  // t268: окно инвентаря героя (сверху герой + его слоты/расходники, снизу общий пул группы)
  function openInvPop(hid){
    const tv=load(),h=tv.heroes[hid];if(!h)return;
    const c=HERO_CLASSES[h.id],b=heroBonuses(h),lvlReady=canLvlUp(h);
    const cdNow=Math.max(b.fxCd?1:2,baseSkillCd(h.id)-b.cdRed-(b.fxCd||0));
    const stHtml=['str','dex','int','spi'].map(k=>{
      const v=(c.st[k]||0)+(b.st[k]||0);
      return `<span class="${b.st[k]>0?'up':''}">${STATS[k].s} <b>${fmtStat(v)}</b></span>`;
    }).join('');

    const skPts=skillPtsOf(h);
    const eqHtml=['weapon','armor','amulet'].map(sl=>{
      const id=h.eq&&h.eq[sl],it=id?gearById(id):null;
      return it
        ?`<button type="button" class="tvinvslot on rar-row-${it.rar}" data-invun="${h.id}:${sl}" title="Снять в общий пул">
            <div class="tvinvslhd"><img class="tvgimg xs rar-${it.rar}" src="${it.img}" alt=""><small>${SLOT_N[sl]}</small></div>
            <b class="rar-t-${it.rar}">${esc(it.n)}</b><em>${esc(it.d)} · ✕</em>${gearFxHtml(it)}
          </button>`
        :`<div class="tvinvslot"><small>${SLOT_N[sl]}</small><span>Пусто</span></div>`;
    }).join('');

    const poolGear=tv.bag.map((id,idx)=>({id,idx,it:gearById(id)})).filter(x=>x.it)
      .map(x=>({...x,use:canHeroUseGear(h,x.it)}))
      .sort((a,b)=>(b.use.ok-a.use.ok)||(a.idx-b.idx))
      .map(({idx,it,use})=>{
      const ml=gearMinLvl(it),cls=gearAllowedCls(it);
      return `<div class="tvinvrow ${use.ok?'':'tvlocked'}" ${use.ok?'':`title="${esc(use.why)}"`}>
        <img class="tvgimg sm rar-${it.rar}" src="${it.img}" alt="">
        <div class="tvpoolinf"><b class="rar-t-${it.rar}">${esc(it.n)}</b><small>${SLOT_N[it.slot]} · ${RAR_N[it.rar]} · ${esc(it.d)}</small>
          ${gearFxHtml(it)}
          <small class="tvreqline">${ml>1?`Ур. ${ml}+`:''}${ml>1&&cls?' · ':''}${cls?`Для: ${esc(gearClsLabel(it))}`:''}${use.ok?'':` · <b class="tvwhy">${esc(use.why)}</b>`}</small></div>
        ${use.ok?`<button type="button" class="tvinvact" data-inveq="${h.id}:${idx}">Надеть</button>`:`<button type="button" class="tvinvact tvno" disabled>Недоступно</button>`}
      </div>`;
    }).join('');

    showPop(`<div class="tvinvwrap">
      <div class="tvinv-top">
        <div class="tvpophd">
          <div class="tvinvh">
            <img src="${PORTRAITS[h.id]}" alt="">
            <div><b>${esc(c.cls)}</b> <span class="tvlvl">Ур.${h.lvl}</span>${h.injured?' <span class="tvinj">🩹 −1♥</span>':''}
            <small>♥ ${b.maxHp} · ${armShield(null,b.armMax,'tv')} ${b.armMax} · +1 ♥ / ${b.dmgStep} очк. · КД умения ${cdNow}</small></div>
          </div>
          <button type="button" class="tvibtn" data-pop="close" aria-label="Закрыть">✕</button>
        </div>
        <div class="tvhstats">${stHtml}</div>
        <div class="tvhbtns" style="margin-top:6px">
          <button type="button" class="tvskbtn inline ${skPts?'glow':''}" data-skills="${h.id}">🌟 Навыки (${ensureHeroSkills(h).length}/9)${skPts?` · +${skPts}`:''}</button>
          ${lvlReady?`<button type="button" class="tvupbtn" data-lvl="${h.id}">⬆ Уровень!</button>`:''}
          ${h.injured?`<button type="button" class="tvhealbtn" data-heal="${h.id}" data-reinv="${h.id}" ${tv.gold<HEAL_COST?'disabled':''}>🩹 Лечить (${HEAL_COST} 🪙)</button>`:''}
        </div>
        <div class="tvsubsec">Снаряжение героя (тап — снять в пул)</div>
        <div class="tvinv-eq">${eqHtml}</div>
      </div>
      <div class="tvinv-pool">
        <div class="tvsubsec">Снаряжение в общем пуле</div>
        <div class="tvinv-scroll">${poolGear||'<div class="tvpoolempty">В общем пуле нет снаряжения — купите в «Лавке».</div>'}</div>
      </div>
      <button type="button" class="tvpopx" data-pop="close">Готово</button>
    </div>`,true);
  }

  // t279: окно «Дерево умений» (Вариант 1: 1–12 ур., очки на 2/4/6/8/10/12, цепочка I→II→III по столбцам)
  function openSkillPop(hid, previewId){
    const tv=load(),h=tv.heroes[hid];if(!h||!window.SKILL_TREE)return;
    const ST=window.SKILL_TREE,c=HERO_CLASSES[h.id],nodes=ST.forHero(c.id);
    const list=ensureHeroSkills(h),chosen=new Set(list);
    const pts=ST.freePts(c.id,h.lvl,list);
    const learnable=ST.learnableNodes(c.id,h.lvl,list);
    const tiers=[1,2,3];

    let sel=previewId?nodes.find(x=>x.id===previewId):null;
    if(!sel&&learnable.length)sel=learnable[0];
    if(!sel)sel=nodes.find(x=>chosen.has(x.id))||nodes[0];

    const rowsHtml=tiers.map(t=>{
      const reqLvl=ST.TIER_LVLS[t-1];
      const unlocked=h.lvl>=reqLvl;
      const tNodes=nodes.filter(x=>x.tier===t);
      const tPicked=tNodes.filter(x=>chosen.has(x.id)).length;
      const tHasAvail=tNodes.some(x=>ST.canLearn(c.id,h.lvl,list,x).ok);
      const stLbl=!unlocked?`🔒 Откроется на ур. ${reqLvl}`:tHasAvail?`Доступно · ${tPicked}/3`:`Изучено ${tPicked}/3`;
      const arrowRow=t>1?`<div class="tvskarrows">${[0,1,2].map(col=>{
        const prev=nodes.find(x=>x.tier===t-1&&x.col===col);
        const on=prev&&chosen.has(prev.id);
        return `<span class="tvskarr ${on?'on':''}">↓</span>`;
      }).join('')}</div>`:'';
      return `${arrowRow}<div class="tvskrow ${tHasAvail?'ready':''}">
        <div class="tvskrowhd"><b>Ступень ${['I','II','III'][t-1]} · ур. ${reqLvl}+</b><span>${stLbl}</span></div>
        <div class="tvskgrid">${tNodes.map(sk=>{
          const isPicked=chosen.has(sk.id);
          const chk=ST.canLearn(c.id,h.lvl,list,sk);
          const isSel=sel&&sel.id===sk.id;
          const cls=isPicked?'picked':chk.ok?'avail':chk.reason==='pts'?'dim':'locked';
          return `<button type="button" class="tvsknode col-${sk.col} ${cls} ${isSel?'sel':''}" data-skprev="${h.id}:${sk.id}">
            <div class="tvskicw">
              <img src="${sk.icon}" alt="">
              ${isPicked?'<i class="tvskchk">✓</i>':(chk.reason==='lvl'||chk.reason==='req'||chk.reason==='both')?'<i class="tvsklk">🔒</i>':''}
            </div>
            <b>${esc(sk.name)}</b>
            <small>${esc(sk.short)}</small>
          </button>`;
        }).join('')}</div>
      </div>`;
    }).join('');

    let detHtml='';
    if(sel){
      const reqLvl=ST.TIER_LVLS[sel.tier-1];
      const req=ST.reqNode(c.id,sel);
      const chk=ST.canLearn(c.id,h.lvl,list,sel);
      const isPicked=chosen.has(sel.id);
      let reqLine='';
      if(req){
        const okBoth=h.lvl>=reqLvl&&chosen.has(req.id);
        reqLine=`<div class="tvskreq ${okBoth?'ok':''}">← Требуется: ур. ${reqLvl} и «${esc(req.name)}»</div>`;
      }
      let actHtml='';
      if(chk.ok){
        actHtml=`<button type="button" class="primary tvskpickbtn" data-picksk="${h.id}:${sel.id}">✓ Изучить умение (1 очко)</button>`;
      }else if(isPicked){
        actHtml=`<div class="tvskstate ok">${sel.base?'✓ Стартовое умение (открыто с 1 ур.)':'✓ Умение изучено'}</div>`;
      }else if(chk.reason==='both'){
        actHtml=`<div class="tvskstate">Требуется: ур. ${reqLvl} и «${esc(req.name)}»</div>`;
      }else if(chk.reason==='lvl'){
        actHtml=`<div class="tvskstate">Требуется: ур. ${reqLvl} (сейчас ур. ${h.lvl})</div>`;
      }else if(chk.reason==='req'){
        actHtml=`<div class="tvskstate">Требуется: «${esc(req.name)}»</div>`;
      }else{
        actHtml=`<div class="tvskstate">${chk.nextLvl?`Нет свободных очков (следующее на ур. ${chk.nextLvl})`:'Все очки умений распределены (7/9)'}</div>`;
      }
      detHtml=`<div class="tvskdet">
        <div class="tvskdethd">
          <img src="${sel.icon}" alt="">
          <div>
            <b>${esc(sel.name)}</b>
            <small>Ступень ${['I','II','III'][sel.tier-1]} · ур. ${reqLvl}+${sel.base?' · <em class="tvbase">базовое</em>':''}${sel.stage2?' · <em class="tvsoon">эффект скоро</em>':''}</small>
          </div>
        </div>
        ${reqLine}
        <p>${esc(sel.desc)}</p>
        ${actHtml}
      </div>`;
    }

    showPop(`<div class="tvskwrap">
      <div class="tvpophd">
        <div class="tvinvh">
          <img src="${PORTRAITS[h.id]}" alt="">
          <div><b>${esc(c.cls)} · Навыки</b> <span class="tvlvl">Ур.${h.lvl}</span>
          <small class="tvskmeta">Свободных очков: <b>${pts}</b> · Изучено: ${list.length}/9</small>
          <small class="tvskpts">Очки на ур.: ${ST.PTS_LVLS.join(', ')}</small></div>
        </div>
        <button type="button" class="tvibtn" data-pop="close" aria-label="Закрыть">✕</button>
      </div>
      <div class="tvskbody">${rowsHtml}</div>
      ${detHtml}
      <button type="button" class="tvpopx" data-pop="close">Готово</button>
    </div>`,true);
  }
  function openLvlPop(heroId){
    const tv=load(),h=tv.heroes[heroId];if(!h||!canLvlUp(h))return;
    const c=HERO_CLASSES[h.id],cdOk=canTakeCdUp(h);
    const opts=[
      {k:'str',t:'⚔ +1 Сила',d:'Бои ближнего боя и проверки Силы'},
      {k:'dex',t:'➶ +1 Ловкость',d:'Ловушки, выстрелы и проверки Ловкости'},
      {k:'int',t:'✎ +1 Разум',d:'Заклинания, ритуалы и проверки Разума'},
      {k:'hp',t:'♥ +1 к макс. здоровью',d:'Больше сердец в каждом походе'}
    ];
    if(cdOk)opts.push({k:'cd',t:'⚡ −1 к кулдауну умения',d:`КД станет ${baseSkillCd(h.id)-1} (макс. 1 раз на героя)`});
    showPop(`<div class="tvpoptit">⬆ ${esc(c.cls)}: уровень ${h.lvl+1}</div>
      <div class="tvpopsub">Выберите постоянное улучшение героя:</div>
      <div class="tvpopbtns">${opts.map(o=>`<button type="button" class="tvupopt" data-up="${h.id}:${o.k}"><b>${o.t}</b><small>${o.d}</small></button>`).join('')}</div>
      <button type="button" class="tvpopx" data-pop="close">Отмена</button>`);
  }

  function openResetPop(){
    showPop(`<div class="tvpoptit">↺ Сбросить кампанию?</div>
      <div class="tvpopsub">Золото, ранг гильдии, уровни всех героев и купленное снаряжение обнулятся.</div>
      <div class="tvpoprow"><button type="button" class="tvpopx" data-pop="close">Отмена</button><button type="button" class="danger" data-pop="doreset">Сбросить</button></div>`);
  }

  function bindEvents(){
    const root=el();if(!root||root._tvBound)return;root._tvBound=true;
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      const tv=load();
      if(b.dataset.pop==='close'){hidePop();return;}
      if(b.dataset.pop==='doreset'){TV=defaultState();save();hidePop();TAB='orders';paint();toast('Кампания Таверны сброшена.',2200);return;}
      if(b.dataset.up){
        const [hid,k]=b.dataset.up.split(':'),h=tv.heroes[+hid];
        if(h&&canLvlUp(h)){
          if(k==='cd'&&!canTakeCdUp(h))return;
          h.lvl++;h.ups.push(k);save();hidePop();paint();
          if(typeof sfx==='function')sfx('success');
          if(skillPtsOf(h)>0){
            toast(`${HERO_CLASSES[h.id].cls}: уровень ${h.lvl}! Выберите новое умение.`,2600);
            openSkillPop(h.id);
          }else{
            toast(`${HERO_CLASSES[h.id].cls} достиг уровня ${h.lvl}!`,2200);
          }
        }
        return;
      }
      if(b.dataset.tab){TAB=b.dataset.tab;if(TAB==='shop')SHOP_FLT='show';paint();return;}
      if(b.dataset.shopreroll){
        if(tv.gold<SHOP_REROLL){toast(`Нужно ${SHOP_REROLL} 🪙`,1800);return;}
        tv.gold-=SHOP_REROLL;rollShopStock(tv);save();paint();
        if(typeof sfx==='function')sfx('gold');
        toast(`Витрина обновлена (−${SHOP_REROLL} 🪙).`,2000);
        return;
      }
      if(b.dataset.sflt){SHOP_FLT=b.dataset.sflt;paint();return;}
      if(b.dataset.ord!=null){tv.selectedOrder=+b.dataset.ord;save();paint();return;}

      // t280: 3D-выбор героя в слот отряда (как в Спуске), fallback на openSlotPop
      if(b.dataset.slotlock!=null){const i=+b.dataset.slotlock;toast(`🔒 Слот ${i+1} закрыт: ${SLOT_LOCK_TXT[i]==='После 1-й победы'?'откроется после 1-й победы':'откроется на ранге гильдии '+SLOT_LOCK_TXT[i].replace('Ранг ','')}.`,2400);return;}
      if(b.dataset.slot!=null){if(!slotOpen(tv,+b.dataset.slot))return;openSlot3d(+b.dataset.slot);return;}
      if(b.dataset.hirepop){
        const parts=b.dataset.hirepop.split(':');
        openHirePop(+parts[0],parts[1]!=null?+parts[1]:null);
        return;
      }
      if(b.dataset.hire){
        const parts=b.dataset.hire.split(':'),hid=+parts[0],si=parts[1]!=null?+parts[1]:null;
        const res=hireHero(hid,si);
        if(res.ok){hidePop();toast(`🎉 Новый герой в Таверне: ${HERO_CLASSES[hid].cls}!`,2600);}
        else if(res.why==='gold'){toast(`Нужно ${res.need} 🪙 (есть ${res.have} 🪙)`,2200);}
        return;
      }
      if(b.dataset.setslot){
        const [si,hid]=b.dataset.setslot.split(':').map(Number);
        if(si>=0&&si<4&&hid>=0&&hid<8){
          if(!isUnlocked(tv,hid)){openHirePop(hid,si);return;}
          const prevSlot=tv.party.indexOf(hid);
          const displaced=tv.party[si];
          tv.party[si]=hid;
          if(prevSlot>=0&&prevSlot!==si)tv.party[prevSlot]=displaced;
          save();hidePop();paint();
        }
        return;
      }
      if(b.dataset.unslot!=null){
        const si=+b.dataset.unslot;
        if(si>=0&&si<4){tv.party[si]=null;save();hidePop();paint();}
        return;
      }

      // t268: инвентарь героя
      if(b.dataset.inv!=null){openInvPop(+b.dataset.inv);return;}
      if(b.dataset.inveq){
        const [hid,bi]=b.dataset.inveq.split(':').map(Number);
        const id=tv.bag[bi],it=gearById(id),h=tv.heroes[hid];
        if(it&&h){
          const use=canHeroUseGear(h,it);
          if(!use.ok){toast(`${it.n}: ${use.why}.`,2200);return;}
          tv.bag.splice(bi,1);
          const prev=h.eq[it.slot];if(prev)tv.bag.push(prev);
          h.eq[it.slot]=it.id;save();paint();openInvPop(hid);
          toast(`${HERO_CLASSES[h.id].cls} надевает: ${it.n}.`,1800);
        }
        return;
      }
      if(b.dataset.invun){
        const [hid,sl]=b.dataset.invun.split(':'),h=tv.heroes[+hid];
        if(h&&h.eq[sl]){tv.bag.push(h.eq[sl]);h.eq[sl]=null;save();paint();openInvPop(+hid);toast('Предмет возвращён в общий пул.',1600);}
        return;
      }


      if(b.dataset.skills!=null){openSkillPop(+b.dataset.skills);return;}
      if(b.dataset.skprev){const [hid,sid]=b.dataset.skprev.split(':');openSkillPop(+hid,sid);return;}
      if(b.dataset.picksk){
        const [hid,sid]=b.dataset.picksk.split(':'),h=tv.heroes[+hid];
        if(h&&window.SKILL_TREE){
          const c=HERO_CLASSES[h.id],sk=window.SKILL_TREE.byId(c.id,sid);
          const list=ensureHeroSkills(h);
          if(sk&&window.SKILL_TREE.canLearn(c.id,h.lvl,list,sk).ok){
            h.skills.push(sk.id);save();paint();openSkillPop(h.id,sk.id);
            if(typeof sfx==='function')sfx('success');
            toast(`${c.cls} изучает: ${sk.name}!`,2200);
          }
        }
        return;
      }
      if(b.dataset.lvl!=null){openLvlPop(+b.dataset.lvl);return;}
      if(b.dataset.heal!=null){
        const hid=+b.dataset.heal,h=tv.heroes[hid];
        if(h&&h.injured&&tv.gold>=HEAL_COST){
          tv.gold-=HEAL_COST;h.injured=false;save();paint();
          if(b.dataset.reinv!=null)openInvPop(+b.dataset.reinv);
          else if(b.dataset.reslot!=null)openSlotPop(+b.dataset.reslot);
          if(typeof sfx==='function')sfx('potion');
          toast(`${HERO_CLASSES[h.id].cls} вылечен!`,2000);
        }
        return;
      }

      // t268: Лавка — покупки и продажи в/из общего пула группы
      if(b.dataset.buyc){
        const it=consById(b.dataset.buyc),rk=rankOf(tv.rep).cur.r;
        if(it&&it.rank<=rk&&tv.gold>=it.cost){
          tv.gold-=it.cost;tv.cons[it.id]=(tv.cons[it.id]||0)+1;save();paint();
          if(typeof sfx==='function')sfx('gold');
          toast(`В общий пул: ${it.n}.`,1800);
        }
        return;
      }
      if(b.dataset.buyg){
        const it=gearById(b.dataset.buyg),rk=rankOf(tv.rep).cur.r;
        if(it&&it.rank<=rk&&tv.gold>=it.cost&&(tv.shopStock||[]).includes(it.id)){   // t292: только из витрины
          tv.gold-=it.cost;tv.bag.push(it.id);save();paint();
          if(typeof sfx==='function')sfx('gold');
          toast(`В общий пул: ${it.n}.`,1800);
        }
        return;
      }
      if(b.dataset.sellc){
        const cid=b.dataset.sellc,it=consById(cid);
        if(it&&(tv.cons[cid]||0)>0){
          const p=Math.floor(it.cost/2);tv.cons[cid]--;tv.gold+=p;save();paint();
          toast(`Продано: ${it.n} (+${p} 🪙).`,1800);
        }
        return;
      }
      if(b.dataset.bagsell!=null){
        const idx=+b.dataset.bagsell,id=tv.bag[idx],it=gearById(id);
        if(it){const p=Math.floor(it.cost/2);tv.bag.splice(idx,1);tv.gold+=p;save();paint();toast(`Продано: ${it.n} (+${p} 🪙).`,1800);}
        return;
      }

      if(b.dataset.a==='reset'){openResetPop();return;}
      if(b.dataset.a==='menu'){close(null);return;}
      if(b.dataset.a==='go'){
        const ord=tv.orders[tv.selectedOrder],pIds=activeParty(tv);
        if(!ord||!pIds.length)return;
        const und=pIds.filter(i=>tv.heroes[i].lvl<ord.minLvl);
        if(und.length&&!b.dataset.force){showPop(`<div class="tvpoptit">⚠ Опасный заказ</div>
          <div class="tvpopsub">«${esc(ord.n)}» рассчитан на ур. ${ord.minLvl}–${ord.maxLvl}, глубина ${ord.depth}. Ниже уровня: ${und.map(i=>esc(HERO_CLASSES[i].cls)+' ('+tv.heroes[i].lvl+')').join(', ')}. Отряд может погибнуть.</div>
          <div class="tvpoprow"><button type="button" class="tvpopx" data-pop="close">Отмена</button><button type="button" class="danger" data-a="go" data-force="1">Всё равно идти</button></div>`);return;}
        hidePop();close({order:ord,party:pIds});
        return;
      }
    });
  }

  function open(){
    load();bindEvents();
    const root=el();if(!root)return Promise.resolve(null);
    root.hidden=false;
    if(typeof $('rollpop')!=='undefined'&&$('rollpop'))$('rollpop').hidden=true;
    paint();
    if(TV&&Array.isArray(TV._migratedGear)&&TV._migratedGear.length){
      const names=TV._migratedGear.map(m=>{const it=gearById(m.item);return `${it?it.n:'предмет'} (${HERO_CLASSES[m.hero]?HERO_CLASSES[m.hero].cls:''})`;});
      delete TV._migratedGear;save();
      toast(`Снято в общий пул — не подходит классу: ${names.join(', ')}.`,4200);
    }
    return new Promise(res=>{OPEN_RES=res;});
  }

  function close(val){
    const root=el();if(root)root.hidden=true;
    hidePop();
    const r=OPEN_RES;OPEN_RES=null;
    if(r)r(val);
  }

  // ---------- Связка со «Спуском» ----------
  function startRun(run){
    const tv=load();
    const mk=typeof MK_CH!=='undefined'?MK_CH:2;
    // t270: общая сумка расходников отряда на весь поход
    const pool={
      potions:tv.cons.potion||0,
      medkit:(tv.cons.medkit||0)*mk,
      hasteP:tv.cons.haste||0,
      lockpick:tv.cons.lockpick||0,
      luck:(tv.cons.luck||0)*3
    };
    const seats=SEATS_FOR[run.party.length]||SEATS_FOR[1];
    const players=run.party.map((hid,idx)=>({
      seat:seats[idx],
      name:HERO_CLASSES[hid].cls,
      portrait:hid,
      cpu:false
    }));
    startGame(players,'small',{
      rules:'descent',
      gift:false,
      tavern:{
        order:run.order,
        scnId:run.order.scnId,
        clearNeed:run.order.clearNeed||4,
        scoutNeed:run.order.scoutNeed||0,
        bossIdx:run.order.bossIdx!=null?run.order.bossIdx:null,
        packMons:((PACKS.find(pk=>run.order.pack&&pk.id===run.order.pack.id)||{}).mons)||null,
        tr:{down:0,chests:0,pot:0},
        depth:run.order.depth||1,
        partyIds:run.party.slice(),
        lvls:run.party.map(h=>(tv.heroes[h]||{}).lvl||1),
        skills:Object.fromEntries(run.party.map(hid=>[hid,((tv.heroes[hid]||{}).skills||[]).slice()])),
        pool
      }
    });
  }

  function applyHeroBonuses(){
    if(!S||!S.tavern)return;
    const tv=load();
    const pool=S.tavern.pool||(S.tavern.pool={potions:0,medkit:0,hasteP:0,lockpick:0,luck:0});
    S.players.forEach(q=>{
      const h=tv.heroes[q.portrait];if(!h)return;
      const b=heroBonuses(h);
      q.stBonus={...b.st};
      q.hpBonus=b.hpBonus;
      q.cdRed=b.cdRed;
      q.wpnFx=weaponFxOf(h);   // t298: эффект надетого подходящего оружия (иначе null)
      q.fxCd=b.fxCd||0;
      q.armMax=b.arm>0?b.arm:1;q.arm=q.armMax;   // t290: броня полная на старте похода
      q.dmgStep=b.dmgStep>0?b.dmgStep:5;
      q.hp=maxHP(q);
      // t270: проксируем 5 типов расходников каждого героя на общую сумку отряда S.tavern.pool
      ['potions','medkit','hasteP','lockpick','luck'].forEach(k=>{
        Object.defineProperty(q,k,{
          configurable:true,
          enumerable:true,
          get(){return pool[k]||0;},
          set(v){pool[k]=Math.max(0,+v||0);}
        });
      });
    });
    const ord=S.tavern.order;
    if(ord)addLog(`🍺 Заказ Таверны (${'★'.repeat(ord.stars)}): «${ord.n}» — ${ord.goal}.`);
  }

  async function onRunEnd(win,retreat){
    if(!S||!S.tavern||S._tvEnded)return;
    S._tvEnded=true;S.over=true;S.phase='over';busy=false;rolling=false;
    if(typeof $('rollpop')!=='undefined'&&$('rollpop'))$('rollpop').hidden=true;
    clearSave();
    const tv=load(),ord=S.tavern.order,partyIds=S.tavern.partyIds||[];
    const treasure=S.players.reduce((a,q)=>a+(q.gold||0),0);
    const lvlOf=id=>{const k=partyIds.indexOf(id);return (S.tavern.lvls&&S.tavern.lvls[k])||(tv.heroes[id]||{}).lvl||1;};
    migrateOrder(ord);const mods=orderMods(ord,partyIds.map(lvlOf));   // t265
    const goldOrder=win?Math.round(ord.gold*mods.goldMul):0;
    const tr=S.tavern.tr||{down:0,chests:0,pot:0};
    if(S.players.some(q=>q.mode==='dead'||q.hp<=0))tr.down=Math.max(tr.down||0,1);
    const bonOk=win&&ord.bonus&&checkBonus(ord.bonus,tr,S.scn?S.scn.t:0);
    const goldBonus=bonOk?Math.round(goldOrder*0.3):0;
    const goldTreas=win?treasure:Math.floor(treasure*0.5);
    const goldTotal=goldOrder+goldBonus+goldTreas;
    const xpGain=win?ord.xp:Math.floor(ord.xp*0.3);
    const repGain=win?Math.round(ord.rep*mods.goldMul):0;
    const oldRank=rankOf(tv.rep).cur.r;
    migrateSlots(tv);
    const oldSlots=openSlotIdxs(tv);   // t294

    tv.gold+=goldTotal;tv.rep+=repGain;tv.runs=(tv.runs||0)+1;if(win)tv.wins=(tv.wins||0)+1;
    const newRank=rankOf(tv.rep).cur.r;
    const rankUnlocked=syncRankUnlocks(tv);
    const prisUnlocked=(win&&ord&&ord.scnId==='prisoner')?unlockNextLocked(tv):null;

    const injuredNames=[],healedNames=[],lvlNames=[],perHero=[];
    S.players.forEach(q=>{
      const h=tv.heroes[q.portrait];if(!h)return;
      const wasReady=canLvlUp(h);
      const lv=lvlOf(h.id),xm=xpMulFor(lv,ord),got=Math.round(xpGain*xm);h.xp+=got;
      perHero.push(`<div class="tvsumrow"><span>${esc(HERO_CLASSES[h.id].cls)} (ур. ${lv})${xm<1?` <em class="tvpenm">перекач −${Math.round((1-xm)*100)}%</em>`:''}</span><b>+${got} ⭐</b></div>`);
      if(!wasReady&&canLvlUp(h))lvlNames.push(HERO_CLASSES[h.id].cls);
      if(q.mode==='dead'||q.hp<=0){h.injured=true;injuredNames.push(HERO_CLASSES[h.id].cls);}
    });
    tv.heroes.forEach(h=>{
      if(!partyIds.includes(h.id)&&h.injured){h.injured=false;healedNames.push(HERO_CLASSES[h.id].cls);}
    });
    if(S.tavern.pool){
      const pl=S.tavern.pool,mk=typeof MK_CH!=='undefined'?MK_CH:2;
      tv.cons.potion=Math.max(0,pl.potions||0);
      tv.cons.medkit=Math.ceil(Math.max(0,pl.medkit||0)/mk);
      tv.cons.haste=Math.max(0,pl.hasteP||0);
      tv.cons.lockpick=Math.max(0,pl.lockpick||0);
      tv.cons.luck=Math.ceil(Math.max(0,pl.luck||0)/3);
    }
    tv.orders=genOrders(tv.rep,false,tv.heroes);
    tv.selectedOrder=0;
    rollShopStock(tv);   // t292: витрина обновляется после каждого похода (победа, поражение, отступление)
    save();

    if(typeof sfx==='function')sfx(win?'tavernWin':'tavernFail');
    const rk=rankOf(tv.rep);
    const lines=[
      `<div class="tvsumrow"><span>${win?'Награда за заказ':'Награда за заказ (провал)'}${win&&mods.goldMul<1?` <em class="tvpenm">перекач −${Math.round((1-mods.goldMul)*100)}%</em>`:''}</span><b>+${goldOrder} 🪙</b></div>`,
      ...(ord.bonus?[`<div class="tvsumrow"><span>Доп. цель: ${ord.bonus.ic} ${esc(ord.bonus.n)}${bonOk?' ✓':' (не вып.)'}</span><b>${bonOk?`+${goldBonus} 🪙`:'0 🪙'}</b></div>`]:[]),
      `<div class="tvsumrow"><span>Сокровища из подземелья${win?'':' (50%)'}</span><b>+${goldTreas} 🪙</b></div>`,
      `<div class="tvsumrow tot"><span>Итого золота</span><b>+${goldTotal} 🪙</b></div>`,
      `<div class="tvsumnote">Опыт по героям${win?'':' (30%)'}:</div>`,...perHero,
      `<div class="tvsumrow"><span>Ранг гильдии</span><b>${rk.cur.r} · ${esc(rk.cur.n)}${repGain?` (+${repGain})`:''}</b></div>`
    ];
    const newSlots=openSlotIdxs(tv).filter(i=>!oldSlots.includes(i));   // t294
    if(newSlots.length)lines.push(`<p class="tvsumnote good tvslotopen">🎉 ${newSlots.map(i=>`Открыт ${SLOT_ORD[i]} слот отряда`).join('! ')}! Поставьте туда героя во вкладке «Отряд».</p>`);
    if(newRank>oldRank)lines.push(`<p class="tvsumnote good">🎉 Новый ранг гильдии: ${newRank}! В Лавке открылись новые товары.</p>`);
    if(rankUnlocked.length)lines.push(`<p class="tvsumnote good">✨ Новый герой в Таверне: ${esc(rankUnlocked.map(u=>HERO_CLASSES[u.id].cls).join(', '))}!</p>`);
    if(prisUnlocked)lines.push(`<p class="tvsumnote good">🤝 Спасённый пленник присоединился к отряду: ${esc(HERO_CLASSES[prisUnlocked.id].cls)}!</p>`);
    if(lvlNames.length)lines.push(`<p class="tvsumnote good">⬆ Готовы к повышению уровня: ${esc(lvlNames.join(', '))}.</p>`);
    if(injuredNames.length)lines.push(`<p class="tvsumnote bad">🩹 Получили травму (−1 ♥): ${esc(injuredNames.join(', '))}. Вылечите в Таверне или дайте отдохнуть 1 поход.</p>`);
    if(healedNames.length)lines.push(`<p class="tvsumnote">💚 Отдохнули и выздоровели в Таверне: ${esc(healedNames.join(', '))}.</p>`);

    await modal({
      local:true,
      icon:win?'🏆':'🍺',
      tone:win?'gold':'fire',
      title:win?'Заказ выполнен!':(retreat?'Отступление в Таверну':'Поход окончен'),
      sub:`${'★'.repeat(ord.stars)} ${ord.n}`,
      html:`<div class="tvsum">${lines.join('')}</div>`,
      buttons:[{label:'Вернуться в Таверну',cls:'primary',value:'tavern'}]
    });

    if(typeof stopHeart==='function')stopHeart();
    if(typeof coachHide==='function')coachHide();
    if(typeof closeCharSheet==='function')closeCharSheet();
    window.tavernJump=true;
    newGame();
  }

  window.TAVERN={
    open,close,startRun,applyHeroBonuses,onRunEnd,
    getState:()=>load(),
    save,
    reset:()=>{TV=defaultState();rollShopStock(TV);save();paint();},
    slotLimit:()=>slotLimit(load()),slotOpen:i=>slotOpen(load(),i),naturalSlotLimit:()=>naturalSlotLimit(load()),
    heroBonuses,
    activeParty:()=>activeParty(load()),
    rollOrders:()=>{const tv=load();tv.orders=genOrders(tv.rep,false,tv.heroes);tv.selectedOrder=0;save();paint();return tv.orders;},   // t265
    orderMods,TIERS,PACKS,checkBonus,
    canLvlUp,
    MAX_LVL,
    XP_LVL,
    skillPtsOf,
    openSkillPop,
    CONS,
    GEAR,WEAPON_FX,gearFx,fxParts,weaponFxOf,
    gearAllowedCls,gearMinLvl,gearClsLabel,canHeroUseGear,rollShopStock,ensureShopStock,RAR_LVL,
    STARTER_HEROES,UNLOCK_ORDER,isUnlocked:hid=>isUnlocked(load(),hid),hireHero,openHirePop,syncRankUnlocks:()=>{const tv=load();const r=syncRankUnlocks(tv);save();return r;},unlockNextLocked:()=>{const tv=load();const r=unlockNextLocked(tv);save();return r;}
  };
})();
