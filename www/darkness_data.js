/* «Время тьмы» — весь контент режима (t154). Правьте числа и тексты здесь, движок — в darkness.js.
   Схемы — из ТЗ: комната / карта злодеяния / монстр. Дополнительные поля (name, img, model, map…) нужны для показа.
   Удаление режима: см. DARKNESS_README.txt (файл удаляется скриптом вместе с darkness.js). */
// при DARKNESS_ENABLED=false файл ничего не определяет
if(typeof DARKNESS_ENABLED==='undefined'||DARKNESS_ENABLED)window.DARK_DATA={
version:'t154',

// ---------- БАЛАНС (стартовые значения ТЗ + принятые ПРЕДЛОЖЕНИЯ t153) ----------
balance:{
  threat_max:10,            // часы угрозы 0–10 (t156; было 0–15)
  threat_heavy:3,           // тяжёлые карты и подкрепление
  threat_double:7,         // вторая карта за раунд + усиление монстров (+1 урона)
  threat_hunter:10,         // охотник; после появления часы = 7
  threat_after_hunter:7,
  noise_cap:2,              // не больше +2 шума за раунд
  exit_done:'half',         // цель выполнена: часы делятся пополам вниз
  exit_fail:-2,             // провалена: −2 после +1 за провал (итого −1)
  rest_bonus:-3,            // привал: ещё −3
  self_rise_threat:1,       // павший встал сам в конце комнаты: +1 к часам
  rise_hp:5,                // поднятый встаёт с 5 HP
  tokens_max:3, token_od:2, // жетоны манёвра
  shield:2,                 // Щит поглощает до 2
  mark:2, curse:1,          // Метка +2, Проклятие +1 / −1
  adjacent_ranged_pen:1,    // дальняя атака вплотную: −1 урона
  rest_heal:8,              // привал: +8 HP всем
  potion_heal:5, potion_price:10,
  portal_max:3,             // Оборона круга: не больше 3 бесов из портала одновременно
  // масштаб под размер отряда (ТЗ считает на 4 героя) — ПРЕДЛОЖЕНИЕ
  party_monsters:[0,0.3,0.4,0.7,1],  // доля монстров комнаты для 1–4 героев (минимум 1)
  party_boss_hp:[0,14,14,22,32],boss_cards:[0,1,1,1,1],party_hp_bonus:[0,10,10,4,0],party_boss_dmg:[0,-1,-1,-1,0]
},

// ---------- ГЕРОИ (отдельный набор умений только для этого режима; портреты 1–8 те же) ----------
// od_bonus / hp / базовая атака / боевые умения (cd — перезарядка, раунды) / умения взаимодействия
heroes:{
  guardian:{name:'Страж',portrait:0,model:'hero_guardian',od_bonus:-1,od_min:2,hp:22,atk:{dmg:2,range:1},role:'Танк',
    combat:[{id:'riposte',name:'Щит-ответ',cd:2,dmg:2,text:'До своего хода: первая атака по Стражу −2 урона, атакующий получает 2. Держит позицию: не сдвинуть.'}],
    interact:[{id:'barrier',name:'Барьер',cd:3,len:2,rounds:2,text:'Стена из 2 клеток рядом с собой на 2 раунда: не пройти и не прострелить.'},
              {id:'intercept',name:'Перехват',cd:2,radius:2,text:'До своего хода: следующую атаку по союзнику в радиусе 2 принимает Страж.'}]},
  archer:{name:'Лучница',portrait:1,model:'hero_archer',od_bonus:0,hp:15,atk:{dmg:3,range:5},role:'Стрелок',
    combat:[{id:'mark',name:'Метка',cd:2,dmg:2,rounds:3,text:'2 урона и Метка на 3 раунда: следующая атака по цели +2.'},
            {id:'pierce',name:'Пробивающий',cd:2,dmg:3,text:'3 урона, игнорирует Щит.'}],
    interact:[]},
  sorcerer:{name:'Чародейка',portrait:2,model:'hero_sorcerer',od_bonus:0,hp:13,atk:{dmg:2,range:4},role:'Маг',shared_cd:true,
    combat:[{id:'fire',name:'Огонь',cd:3,dmg:3,range:4,area:'2x2',text:'3 урона по площади 2×2, тег Огонь (Масло вспыхнет, Паутина сгорит).'},
            {id:'ice',name:'Лёд',cd:2,dmg:2,range:4,area:'line3',text:'2 урона по линии из 3 клеток от себя, тег Лёд (Мокрый → обездвижен).'},
            {id:'bolt',name:'Молния',cd:2,dmg:4,range:4,chain:2,text:'4 урона по цели и 2 соседнему врагу (Мокрый: +2 по цепи).'}],
    interact:[]},
  seer:{name:'Ведунья',portrait:3,model:'hero_snow_vedmak',od_bonus:0,hp:15,atk:{dmg:2,range:3},role:'Целитель',
    combat:[{id:'hex',name:'Проклятие',cd:2,rounds:2,text:'Цель на 2 раунда получает +1 урона и бьёт на 1 слабее.'}],
    interact:[{id:'heal',name:'Исцеление',cd:2,heal:5,radius:3,noise:1,text:'Союзник в радиусе 3: +5 HP (Берсерку — только Щит). Шум +1.'},
              {id:'rite',name:'Обряд',cd:0,text:'Рядом: отключить алтарь, снять проклятие; раз за этаж — поднять павшего (5 HP) без потери атаки.'}]},
  alchemist:{name:'Алхимик',portrait:4,model:'hero_alchemist',od_bonus:0,hp:15,atk:{dmg:2,range:3},role:'Мастер',
    combat:[{id:'bomb',name:'Бомба',cd:3,dmg:3,range:3,area:'2x2',noise:1,text:'3 урона по 2×2 (Масло вспыхнет). Шум +1.'}],
    interact:[{id:'flask',name:'Склянка',cd:2,len:3,rounds:3,text:'Масло, Яд или Кислота на 3 клетки в ряд на 3 раунда.'},
              {id:'potion',name:'Зелье',cd:0,charges:3,heal:5,text:'Союзник рядом: +5 HP (3 заряда на этаж).'}],
    disarm:true},
  pathfinder:{name:'Следопыт',portrait:5,model:'hero_pathfinder',od_bonus:1,hp:17,atk:{dmg:2,range:2},role:'Разведчик',
    combat:[{id:'ambush',name:'Из засады',cd:2,dmg:4,range:2,text:'4 урона по обездвиженному или не видящему Следопыта врагу (иначе 2).'}],
    interact:[{id:'snare',name:'Ловушка',cd:3,dmg:2,text:'Капкан на соседнюю клетку: монстр, вступивший в неё, получает 2 урона и обездвижен.'},
              {id:'trail',name:'Тропа',cd:0,text:'Раз в комнату: показать, что ждёт в следующей комнате (монстры, цель).'}],
    disarm:true},
  warrior:{name:'Воин',portrait:6,model:'hero_gnome_warrior',od_bonus:0,hp:20,atk:{dmg:3,range:1},role:'Боец',
    combat:[{id:'breach',name:'Разрыв строя',cd:2,dmg:3,push:2,text:'3 урона и отбросить на 2 клетки.'}],
    interact:[{id:'taunt',name:'Вызов',cd:3,radius:2,text:'Враги в радиусе 2 целят в Воина до его следующего хода.'}]},
  berserk:{name:'Берсерк',portrait:7,model:'hero_orc_veteran',od_bonus:1,hp:17,atk:{dmg:3,range:1},role:'Боец',
    combat:[{id:'blood',name:'Кровавый удар',cd:3,dmg:8,self:3,text:'−3 HP себе, 8 урона.'}],
    interact:[{id:'leap',name:'Прыжок',cd:2,len:4,text:'Прыжок до 4 клеток через фигуры и ловушки (не через стены).'}],
    rage:{per:5,max:4}}
},
hero_order:['guardian','archer','sorcerer','seer','alchemist','pathfinder','warrior','berserk'],   // = портреты hero-1…hero-8

// ---------- МОНСТРЫ (схема ТЗ + показ) ----------
// kind: normal 6–8 HP, tough 12, elite 18, boss 40. Урон 2–5.
monsters:[
  {id:'rat',name:'Крыса-трупоед',hp:6,move:4,intent_default:'attack',damage:2,range:1,special:'Стая: +1 урона, если рядом с целью стоит ещё монстр.',tags:['зверь'],counter:'Разведите стаю: Разрыв строя, Барьер, бить по одной.',img:'img/mon-rat.jpg',model:'mon_rat',scale:.5,kind:'normal',pattern:['attack']},
  {id:'skeleton',name:'Скелет-страж',hp:7,move:3,intent_default:'attack',damage:3,range:1,special:'Каждый третий ход — Защита (Щит 2).',tags:['нежить'],counter:'Пробивающий выстрел и Кислота снимают щит.',img:'img/mon-skeleton.jpg',model:'mon_skeleton',scale:.75,kind:'normal',pattern:['attack','attack','defend']},
  {id:'cultist',name:'Культист',hp:7,move:3,intent_default:'attack',damage:2,range:3,special:'Особое: Тёмная молитва — союзник в радиусе 3 получает +3 HP и Щит.',tags:['человек'],counter:'Бить первым; Проклятие −1 к его урону; встать вплотную (дальний удар −1).',img:'img/mon-cultist.jpg',model:'mon_cultist',scale:.62,kind:'normal',pattern:['attack','special','attack']},
  {id:'goblin',name:'Гоблин-стрелок',hp:6,move:3,intent_default:'attack',damage:2,range:4,special:'Стреляет на 4 клетки; вплотную бьёт на 1 слабее.',tags:['гоблин'],counter:'Подойти вплотную или закрыть линию Барьером.',img:'img/mon-goblin.jpg',model:'mon_goblin',scale:.62,kind:'normal',pattern:['attack']},
  {id:'spider',name:'Пещерный паук',hp:7,move:3,intent_default:'special',damage:2,range:1,special:'Особое: Паутина на 3 клетки — цель обездвижена на свой следующий ход.',tags:['зверь'],counter:'Огонь сжигает паутину (1 урон); держитесь дальше 3 клеток.',img:'img/mon-spider.jpg',model:'mon_spider',scale:.62,kind:'normal',pattern:['special','attack','attack']},
  {id:'slime',name:'Едкий слизень',hp:8,move:2,intent_default:'attack',damage:3,range:1,special:'Оставляет Кислоту на клетке, откуда ушёл. Огонь по слизню +2.',tags:['слизь'],counter:'Огонь; не стоять в кислоте (снимает Щит, 1 урон).',img:'img/mon-slime.jpg',model:'mon_slime',scale:.55,kind:'normal',pattern:['attack']},
  {id:'imp',name:'Бес из портала',hp:6,move:4,intent_default:'attack',damage:2,range:1,special:'Поджигает Масло под собой.',tags:['демон'],counter:'Разбить портал; не лить масло рядом.',img:'img/mon-imp.jpg',model:'mon_imp',scale:.62,kind:'normal',pattern:['attack']},
  {id:'ghost',name:'Призрак',hp:6,move:4,intent_default:'attack',damage:3,range:1,special:'Проходит сквозь препятствия и фигуры.',tags:['нежить','летает'],counter:'Свет жаровен; Метка; Молния.',img:'img/mon-ghost.jpg',model:'mon_ghost',scale:.72,kind:'normal',pattern:['attack']},
  {id:'zombie',name:'Упырь',hp:12,move:2,intent_default:'attack',damage:4,range:1,special:'Медленный, но крепкий.',tags:['нежить'],counter:'Не подпускать: Лёд, Барьер, отход.',img:'img/mon-zombie.jpg',model:'mon_zombie',scale:.72,kind:'tough',pattern:['attack']},
  {id:'troll',name:'Пещерный тролль',hp:12,move:3,intent_default:'attack',damage:4,range:1,special:'Регенерация 2 в конце раунда, если не горит и не отравлен.',tags:['великан'],counter:'Огонь или Яд останавливают регенерацию.',img:'img/mon-troll.jpg',model:'mon_troll',scale:.85,kind:'tough',pattern:['attack','attack','defend']},
  {id:'vampire',name:'Вампир',hp:18,move:3,intent_default:'attack',damage:4,range:1,special:'Пьёт кровь: лечится на нанесённый урон.',tags:['нежить'],counter:'Проклятие (−1 к урону), Вызов Стража/Воина.',img:'img/mon-vampire.jpg',model:'mon_vampire',scale:.78,kind:'elite',pattern:['attack']},
  {id:'reaper',name:'Жнец (охотник)',hp:18,move:5,intent_default:'attack',damage:5,range:1,special:'Охотник: всегда бежит к ближайшему герою.',tags:['охотник'],counter:'Барьер, Лёд, Вызов Воина; быстрее закончить комнату.',img:'img/hunter-reaper-ava.jpg',model:'hunter_reaper',scale:.9,kind:'elite',pattern:['attack']},
  {id:'void',name:'Пустотник',hp:40,move:3,intent_default:'attack',damage:5,range:2,special:'Особое: Волна пустоты — 3 урона всем героям в радиусе 2. Пока цел хоть один кристалл — в конце раунда Щит 2.',tags:['босс'],counter:'Разбить кристаллы с дальней дистанции; разойтись перед Волной.',img:'img/mon-void.jpg',model:'mon_void',scale:1.0,kind:'boss',pattern:['attack','special','attack','defend']}
],

// ---------- КАРТЫ ЗЛОДЕЯНИЯ (схема ТЗ) ----------
// punish:false — нейтральная карта (после 2 наказаний подряд тянется нейтральная или Затишье)
villainy:[
  {id:'calm',name:'Затишье',type:'calm',min_threat:0,punish:false,effect:'Ничего не происходит.',warning_text:'Тьма затаилась.',counterplay:'Время закончить цель или подлечиться.',removed_if:''},
  {id:'draft',name:'Сквозняк',type:'calm',min_threat:0,punish:false,effect:'Масло, Огонь и Яд на полу исчезают.',warning_text:'По залу тянет холодом — разлитое и горящее погаснет.',counterplay:'Используйте Масло и Огонь в этом раунде.',removed_if:''},
  {id:'reinforce',name:'Подкрепление',type:'reinforce',min_threat:3,punish:true,effect:'В клетке прорыва появляется монстр комнаты.',warning_text:'Из прорыва (красная клетка) выйдет ещё один враг.',counterplay:'Встаньте на клетку прорыва — враг не выйдет.',removed_if:''},
  {id:'empower',name:'Усиление',type:'empower',min_threat:0,punish:true,effect:'Отмеченный монстр получает Щит 2 и +1 к урону на раунд.',warning_text:'Тьма питает отмеченного монстра.',counterplay:'Убейте его в этом раунде.',removed_if:''},
  {id:'collapse',name:'Обвал',type:'hazard',min_threat:0,punish:true,effect:'3 урона героям и монстрам на 3 отмеченных клетках.',warning_text:'С потолка сыплются камни: отмеченные клетки.',counterplay:'Уйдите с отмеченных клеток, заманите туда врагов.',removed_if:''},
  {id:'fire',name:'Пламя',type:'hazard',min_threat:0,punish:true,effect:'3 отмеченные клетки горят 2 раунда (2 урона в конце раунда).',warning_text:'Трещины в полу раскаляются.',counterplay:'Не стойте в огне; Масло рядом с ними вспыхнет.',removed_if:''},
  {id:'dark',name:'Тьма',type:'dark',min_threat:0,punish:true,effect:'Следующий раунд видно только на 2 клетки.',warning_text:'Факелы гаснут на раунд: дальние атаки только на 2 клетки.',counterplay:'Сблизьтесь; Следопыт бьёт из засады по не видящим.',removed_if:''},
  {id:'curse',name:'Проклятие',type:'curse',min_threat:3,punish:true,effect:'Герой с наибольшим HP получает Проклятие на 2 раунда.',warning_text:'Самый здоровый герой будет проклят.',counterplay:'Обряд Ведуньи снимает; лечите других — проклятие уйдёт им.',removed_if:''},
  {id:'abduct',name:'Похищение',type:'abduct',min_threat:3,punish:true,effect:'Герой без союзника в радиусе 2: 2 урона и Паутина.',warning_text:'Тени утащат того, кто стоит один.',counterplay:'Держитесь парами.',removed_if:''},
  {id:'altar_pulse',name:'Пульс алтаря',type:'empower',min_threat:0,punish:true,effect:'Монстры в радиусе 3 от алтаря лечатся на 3, у алтаря встаёт скелет.',warning_text:'Алтарь бьётся, как сердце.',counterplay:'Завершите Обряд — карта уйдёт из колоды.',removed_if:'rite'},
  {id:'altar_curse',name:'Скверна',type:'curse',min_threat:0,punish:true,effect:'Герои рядом с алтарём получают Проклятие на 2 раунда.',warning_text:'Скверна растекается от алтаря на 1 клетку.',counterplay:'Отойдите от алтаря или закончите Обряд.',removed_if:'rite'},
  {id:'flood_surge',name:'Прилив',type:'hazard',min_threat:0,punish:true,effect:'Вода поднимается ещё на ряд.',warning_text:'Вода прибывает быстрее.',counterplay:'Поверните рычаги — карта уйдёт.',removed_if:'locks'},
  {id:'collapse_roof',name:'Свод трещит',type:'hazard',min_threat:0,punish:true,effect:'4 отмеченные клетки: 3 урона.',warning_text:'Свод над отмеченными клетками рухнет.',counterplay:'Расчистите завал — карта уйдёт.',removed_if:'clear'},
  {id:'dark_wind',name:'Ледяной сквозняк',type:'dark',min_threat:0,punish:true,effect:'Гаснет отмеченная жаровня (если рядом с ней нет героя).',warning_text:'Ветер задует отмеченную жаровню.',counterplay:'Встаньте рядом с жаровней — не погаснет.',removed_if:'light'},
  {id:'split_lock',name:'Заклинивший рычаг',type:'hazard',min_threat:0,punish:true,effect:'Отмеченный рычаг заклинит на следующий раунд.',warning_text:'Механизм скрипит: отмеченный рычаг заклинит.',counterplay:'Тяните оба рычага в этом раунде или ломайте ворота.',removed_if:'gate'},
  {id:'circle_wave',name:'Волна из портала',type:'reinforce',min_threat:0,punish:true,effect:'Из портала выходят 2 беса вместо одного.',warning_text:'Портал вспыхивает: выйдут двое.',counterplay:'Займите клетки у портала или разбейте его.',removed_if:'hold'},
  {id:'boss_rage',name:'Ярость босса',type:'rage',min_threat:0,punish:true,effect:'Следующий ход босса: +2 урона и +2 к движению.',warning_text:'Пустотник копит ярость.',counterplay:'Вызов Воина, Щит-ответ Стража; разойтись.',removed_if:''},
  {id:'boss_shadow',name:'Тень кристалла',type:'reinforce',min_threat:0,punish:true,effect:'У целого кристалла встаёт скелет.',warning_text:'Кристалл рождает тень.',counterplay:'Разбейте кристаллы — карта уйдёт.',removed_if:'crystals'}
],

// ---------- ПРЕДМЕТЫ: «условие → эффект» на тегах ----------
items:[
  {id:'oil',name:'Фляга масла',use:'consume',text:'Взаимодействие: Масло на 3 клетки в ряд.'},
  {id:'potion',name:'Зелье',use:'consume',text:'Взаимодействие: +5 HP себе или соседу.'},
  {id:'brand',name:'Огненное клеймо',use:'passive',text:'Атака по цели на Масле → клетка горит.'},
  {id:'frost',name:'Ледяной оберег',use:'passive',text:'Атака по Мокрой цели → Лёд (обездвижен).'},
  {id:'ward',name:'Оберег стража',use:'passive',text:'В начале каждой комнаты → Щит 2.'},
  {id:'silk',name:'Паучий шёлк',use:'consume',text:'Взаимодействие: Паутина на врага в радиусе 3.'}
],
reward_pools:{
  basic:{items:['potion','oil','silk'],gold:10},
  rare:{items:['brand','frost','ward','potion'],gold:15},
  boss:{items:[],gold:30}
},

// ---------- ЭТАЖ: 7 узлов ----------
// старт → бой → развилка (выбор особой A из двух) → особая A → особая B → привал → босс
floor:['start','fight','fork','specialA','specialB','rest','boss'],
special_pool:['altar','flood','collapse','dark','split','circle'],

// ---------- КОМНАТЫ (схема ТЗ + карта) ----------
// Карта: . пол  # колонна  D выход  1/2 двери развилки  S старт героя  m монстр (по порядку enemies)
//        r прорыв (подкрепление, охотник)  A алтарь  L рычаг  B жаровня  R завал  X щель  C круг  P портал
//        K кристалл  W вода  T ловушка  g ворота  | стена  F костёр
rooms:{
  start:{id:'start',name:'Вход во тьму',kind:'safe',tags:['безопасно'],size:[6,6],enemies:[],modifiers:['safe'],
    objective:{id:'enter',action:'none',turns_required:0,roles:[]},fallback:{id:'',cost:''},fail:{threat:0,other:''},villainy_deck:[],reward:{pool:'',count:0},
    map:['..D...','.#..#.','#....#','..##..','r.....','SS..SS'],
    text:'Отряд спускается во Тьму. Осмотритесь и выходите через дверь.'},
  fight:{id:'fight',name:'Сторожевой зал',kind:'fight',tags:['бой'],size:[6,6],enemies:[{type:'skeleton',count:2},{type:'rat',count:2}],modifiers:[],
    objective:{id:'clear',action:'kill_all',turns_required:0,roles:['warrior','guardian','archer','sorcerer']},
    fallback:{id:'run',cost:'Уйти, не добив стражу: провал цели (+1 к часам, затем −2).'},fail:{threat:1,other:''},
    villainy_deck:['empower','collapse','dark','reinforce'],reward:{pool:'basic',count:1},reinforce:'rat',
    map:['m.D.rm','.#...#','...#..','#.m..m','..#.#.','SS..SS'],
    text:'Стража Тьмы. Цель: перебить всех врагов.',
    threat:'4 монстра бьют с двух сторон.',constraint:'Тесный зал 6×6, колонны режут линию выстрела.',
    main:'Воин/Страж держат проход (Вызов, Щит-ответ), Лучница и Чародейка добивают.',alt:'Прорваться к двери — провал цели.',reward_text:'1 предмет и золото.'},
  fork:{id:'fork',name:'Развилка',kind:'fight',tags:['бой','развилка'],size:[6,6],enemies:[{type:'goblin',count:2},{type:'spider',count:1},{type:'zombie',count:1}],modifiers:['fork'],
    objective:{id:'clear',action:'kill_all',turns_required:0,roles:['archer','pathfinder','warrior']},
    fallback:{id:'run',cost:'Уйти, не добив врагов: провал цели.'},fail:{threat:1,other:''},
    villainy_deck:['empower','fire','abduct','reinforce'],reward:{pool:'basic',count:1},reinforce:'goblin',
    map:['1.m.r2','.#..#m','m..#..','..m...','#.#..#','SS..SS'],
    text:'Две двери — два пути. Над каждой видно, какая особая комната за ней.',
    threat:'Стрелки-гоблины и паук держат отряд на расстоянии, упырь давит.',constraint:'Цели на разных краях зала.',
    main:'Следопыт и Лучница снимают стрелков, Воин держит упыря.',alt:'Прорваться к любой двери — провал цели.',reward_text:'1 предмет; выбор следующей особой комнаты.'},
  altar:{id:'altar',name:'Осквернённый алтарь',kind:'special',tags:['особая','алтарь'],size:[7,7],enemies:[{type:'cultist',count:2},{type:'skeleton',count:2}],modifiers:['altar_aura'],
    objective:{id:'rite',action:'channel',target:'A',turns_required:3,roles:['seer']},
    fallback:{id:'smash',cost:'Разбить алтарь: 12 урона, каждый удар по нему — шум +1.',hp:12,target:'A'},
    fail:{threat:1,other:'Проклятие на всех героев на первые 2 раунда следующей комнаты.'},
    villainy_deck:['collapse','curse','reinforce','altar_pulse','altar_curse'],reward:{pool:'rare',count:2},reinforce:'skeleton',
    map:['..m.m..','.#.A..#','.....m.','m.#.#..','#..r...','SS.#.#.','SS....D'],
    text:'Пока алтарь горит, монстры в радиусе 2 от него в конце раунда получают Щит 2.',
    threat:'Аура алтаря: Щит 2 монстрам рядом с ним каждый раунд.',constraint:'Обряд проводят, стоя вплотную к алтарю.',
    main:'Ведунья — Обряд за 1 взаимодействие; остальные — 3 взаимодействия подряд у алтаря. Страж/Воин прикрывают (Вызов, Перехват).',
    alt:'Разбить алтарь (12 урона, каждый удар шумит +1) — любой герой.',reward_text:'2 редких предмета.'},
  flood:{id:'flood',name:'Затопление',kind:'special',tags:['особая','вода'],size:[7,7],enemies:[{type:'slime',count:2},{type:'rat',count:2}],modifiers:['flood'],
    objective:{id:'locks',action:'channel',target:'L',turns_required:2,roles:['alchemist','pathfinder']},
    fallback:{id:'endure',cost:'Переждать: вода сама уйдёт в конце 7-го раунда (часы растут, вода жжёт).',round:7},
    fail:{threat:1,other:'Все герои Мокрые в начале следующей комнаты.'},
    villainy_deck:['empower','abduct','dark','flood_surge'],reward:{pool:'rare',count:2},reinforce:'rat',
    map:['.....D.','.L.#..m','m....#.','..#.m..','.#...Lr','SS.#..m','SS..#..'],
    text:'С конца 2-го раунда вода поднимается снизу на ряд за раунд (до 4 рядов). Вода: Мокрый и 1 урон в конце раунда.',
    threat:'Ледяная вода поднимается снизу: 1 урон и Мокрый в конце раунда.',constraint:'Два рычага в разных концах зала.',
    main:'Алхимик или Следопыт поворачивают рычаг за 1 взаимодействие (остальные за 2). Чародейка: Мокрые враги + Лёд/Молния.',
    alt:'Переждать до конца 7-го раунда (часы растут, вода ранит).',reward_text:'2 редких предмета.'},
  collapse:{id:'collapse',name:'Обвал',kind:'special',tags:['особая','обвал'],size:[7,7],enemies:[{type:'zombie',count:1},{type:'rat',count:2},{type:'goblin',count:1}],modifiers:['traps'],
    objective:{id:'clear',action:'channel',target:'R',turns_required:2,roles:['warrior','berserk','guardian']},
    fallback:{id:'crack',cost:'Пролезть в щель (X): каждый герой получает 3 урона при выходе.',dmg:3,target:'X'},
    fail:{threat:1,other:''},
    villainy_deck:['fire','reinforce','empower','collapse_roof'],reward:{pool:'rare',count:2},reinforce:'rat',
    map:['X...#RD','..m.#RR','.#.....','...#.m.','m..T..#','SS..#r.','SS...m.'],
    text:'Выход завален. Завал разбирают, стоя рядом. Ловушки (T) видны: обезвредить — Следопыт и Алхимик сразу, остальные 2 хода подряд.',
    threat:'Свод рушится, в полу ловушки.',constraint:'Выход завален тремя глыбами.',
    main:'Воин, Берсерк или Страж убирают глыбу за 1 взаимодействие (остальные за 2). Следопыт/Алхимик снимают ловушки.',
    alt:'Пролезть в щель в углу: 3 урона каждому герою.',reward_text:'2 редких предмета.'},
  dark:{id:'dark',name:'Тёмный зал',kind:'special',tags:['особая','тьма'],size:[7,7],enemies:[{type:'ghost',count:2},{type:'skeleton',count:1},{type:'spider',count:1}],modifiers:['darkroom'],
    objective:{id:'light',action:'channel',target:'B',turns_required:1,roles:['sorcerer','alchemist']},
    fallback:{id:'kill',cost:'Перебить всех в темноте (видно только на 2 клетки).'},
    fail:{threat:1,other:''},
    villainy_deck:['abduct','reinforce','collapse','dark_wind'],reward:{pool:'rare',count:2},reinforce:'ghost',
    map:['...D...','.B.#.B.','m.....m','..#.#..','#..m.r#','SS...B.','SS..#.m'],
    text:'Здесь темно: видно на 2 клетки, кроме клеток в радиусе 2 от горящей жаровни. Зажгите 3 жаровни.',
    threat:'Тьма: видно только на 2 клетки, призраки проходят сквозь колонны.',constraint:'Три жаровни в разных углах.',
    main:'Чародейка (Огонь) и Алхимик (Бомба) зажигают жаровню выстрелом издалека; остальные — взаимодействием рядом.',
    alt:'Перебить всех в темноте.',reward_text:'2 редких предмета.'},
  split:{id:'split',name:'Разделённая группа',kind:'special',tags:['особая','раздел'],size:[9,6],enemies:[{type:'cultist',count:1},{type:'rat',count:1},{type:'goblin',count:1},{type:'skeleton',count:1}],modifiers:['split'],
    objective:{id:'gate',action:'channel',target:'L',turns_required:1,roles:[],same_round:true},
    fallback:{id:'smash',cost:'Сломать ворота: 14 урона, каждый удар — шум +1.',hp:14,target:'g'},
    fail:{threat:1,other:''},
    villainy_deck:['empower','collapse','curse','split_lock'],reward:{pool:'rare',count:2},reinforce:'rat',
    starts:[[5,2],[5,6],[5,3],[5,5]],
    map:['..m#D#m..','L...g...L','.m..g..m.','....|....','r...|....','..SS|SS..'],
    text:'Отряд разделён стеной. Ворота к выходу открываются, только если оба рычага повернуть в одном раунде.',
    threat:'Половины не могут помочь друг другу: линию и проход режет стена.',constraint:'Оба рычага — в одном раунде.',
    main:'По герою в каждой половине; Следопыт и Лучница сильны в одиночку, Страж/Воин держат свою половину.',
    alt:'Сломать ворота (14 урона, шум) — любой герой.',reward_text:'2 редких предмета.'},
  circle:{id:'circle',name:'Оборона круга',kind:'special',tags:['особая','оборона'],size:[7,7],enemies:[{type:'imp',count:1},{type:'skeleton',count:1}],modifiers:['portal'],
    objective:{id:'hold',action:'hold',target:'C',turns_required:4,roles:['guardian','warrior','seer']},
    fallback:{id:'smash',cost:'Разбить портал: 14 урона, каждый удар — шум +1.',hp:14,target:'P'},
    fail:{threat:1,other:''},
    villainy_deck:['collapse','fire','curse','circle_wave'],reward:{pool:'rare',count:2},reinforce:'imp',
    map:['#..P..#','.m.#.m.','..CCC..','#.CCC.#','..CCC..','.#...#.','SS.D.SS'],
    text:'Держите круг: в конце 4 раундов в круге должен стоять хотя бы один герой. Портал выпускает беса каждый раунд.',
    threat:'Портал выпускает беса в конце каждого раунда.',constraint:'Круг нельзя оставлять пустым.',
    main:'Страж (Барьер, Щит-ответ) и Воин (Вызов) стоят в круге, Ведунья лечит, стрелки бьют бесов.',
    alt:'Разбить портал (14 урона, шум) — любой герой.',reward_text:'2 редких предмета.'},
  rest:{id:'rest',name:'Привал',kind:'safe',tags:['безопасно','привал'],size:[6,6],enemies:[],modifiers:['safe','rest'],
    objective:{id:'rest',action:'none',turns_required:0,roles:[]},fallback:{id:'',cost:''},fail:{threat:0,other:''},villainy_deck:[],reward:{pool:'',count:0},
    map:['..D...','.#..#.','......','..F..#','#....#','SS..SS'],
    text:'Костёр: +8 HP всем, павшие встают, перезарядки сброшены, часы угрозы −3. Можно купить зелье (10 золота).'},
  boss:{id:'boss',name:'Охота на босса: Пустотник',kind:'boss',tags:['босс'],size:[8,8],enemies:[{type:'void',count:1},{type:'skeleton',count:2}],modifiers:['crystals'],
    objective:{id:'boss',action:'kill_target',target:'void',turns_required:0,roles:['archer','sorcerer','warrior']},
    fallback:{id:'brute',cost:'Бить босса сквозь щит кристаллов (дольше, часы растут).'},
    fail:{threat:0,other:'Поражение, если пали все.'},
    villainy_deck:['collapse','empower','fire','boss_rage','boss_shadow'],reward:{pool:'boss',count:0},reinforce:'skeleton',
    map:['........','K#....#K','...m....','m.#..#.m','........','.#.##.#.','...r....','SS....SS'],
    text:'Пока цел хоть один кристалл (K, 6 HP), Пустотник в конце раунда получает Щит 2. Карт злодеяния — по 2 за раунд.',
    threat:'Босс 40 HP, Волна пустоты по площади, 2 карты злодеяния за раунд.',constraint:'Кристаллы дают боссу Щит 2 каждый раунд.',
    main:'Лучница и Чародейка разбивают кристаллы издалека, Воин/Страж держат босса, Ведунья лечит.',
    alt:'Бить сквозь щит (Пробивающий, Кислота) — дольше.',reward_text:'Победа в режиме.',crystal_hp:6}
}
};
