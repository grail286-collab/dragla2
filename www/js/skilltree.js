/* ========== ДЕРЕВО УМЕНИЙ ГЕРОЕВ (t279, Вариант 1: 1–12 ур., цепочка I→II→III) ==========
   8 героев × 3 ступени (ур. 1+ / ур. 5+ / ур. 9+) × 3 ветки (col 0, 1, 2).
   • Первое умение Ступени I (col:0, base:true) открыто бесплатно с 1 уровня.
   • Очки умений выдаются на уровнях 2, 4, 6, 8, 10, 12 (итого 6 очков + 1 базовое = 7/9 узлов).
   • Ступень II требует ур. 5+ и открытый узел Ступени I в том же столбце;
     Ступень III требует ур. 9+ и открытый узел Ступени II в том же столбце. */
(function(){
  const TIER_LVLS = [1, 5, 9];
  const PTS_LVLS  = [2, 4, 6, 8, 10, 12];

  const SKILL_TREE = {
    alch: [
      // Ступень 1 (ур. 3)
      {id:'alch_heal_1', tier:1, col:0, base:true, group:'heal', name:'Лечение I', short:'Пл. 1×1',
       desc:'Лечение по площади 1×1: восстанавливает 1 ♥ и снимает негативные эффекты.',
       icon:'img/ic-alch-heal.webp', stage2:false},
      {id:'alch_oil_1', tier:1, col:1, group:'oil', name:'Масло I', short:'Пл. 1×1 · замедл. 2 х.',
       desc:'Масло по площади 1×1: замедляет противника на 2 хода (он пропускает ход); горит от огня.',
       icon:'img/ic-alch-oil.webp', stage2:false},
      {id:'alch_acid_1', tier:1, col:2, group:'acid', name:'Кислота I', short:'Пл. 1×1 · −1 ♥/ход',
       desc:'Кислота по площади 1×1: каждый ход отнимает у противника 1 ♥, пока он в луже.',
       icon:'img/ic-alch-acid.webp', stage2:false},
      // Ступень 2 (ур. 6)
      {id:'alch_heal_2', tier:2, col:0, group:'heal', name:'Лечение II', short:'Пл. 1×2',
       desc:'Лечение по площади 1×2: лечит союзников сразу на двух соседних клетках.',
       icon:'img/ic-alch-heal.webp', stage2:false},
      {id:'alch_oil_2', tier:2, col:1, group:'oil', name:'Масло II', short:'Пл. 1×2 · замедл. 2 х.',
       desc:'Масло по площади 1×2: разливает лужу на две соседние клетки и замедляет противника на 2 хода.',
       icon:'img/ic-alch-oil.webp', stage2:false},
      {id:'alch_acid_2', tier:2, col:2, group:'acid', name:'Кислота II', short:'Пл. 1×2 · −1 ♥/ход',
       desc:'Кислота по площади 1×2: каждый ход отнимает у противника 1 ♥, пока он в луже.',
       icon:'img/ic-alch-acid.webp', stage2:false},
      // Ступень 3 (ур. 9)
      {id:'alch_heal_3', tier:3, col:0, group:'heal', name:'Лечение III', short:'Пл. 2×2 · облако 3 х.',
       desc:'Лечение по площади 2×2: исцеляет и очищает союзников и образует живительное облако на 3 хода — герои в облаке каждый ход восстанавливают 1 ♥.',
       icon:'img/ic-alch-heal.webp', stage2:false},
      {id:'alch_oil_3', tier:3, col:1, group:'oil', name:'Масло III', short:'Пл. 2×2 · замедл. 3 х.',
       desc:'Масло по площади 2×2: широкая лужа на 4 клетки, замедляет противника на 3 хода.',
       icon:'img/ic-alch-oil.webp', stage2:false},
      {id:'alch_acid_3', tier:3, col:2, group:'acid', name:'Кислота III', short:'Пл. 2×2 · −2 ♥/ход',
       desc:'Кислота по площади 2×2: каждый ход отнимает у противника 2 ♥, пока он в луже.',
       icon:'img/ic-alch-acid.webp', stage2:false}
    ],

    archer: [
      {id:'arch_aim_1', tier:1, col:0, base:true, group:'aim', name:'Прицельный выстрел I', short:'d20 · 30% HP',
       desc:'Прицельный выстрел 1: проверка на попадание d20 (как при обычной стрельбе); в случае успеха — урон 30% от всего здоровья цели.',
       icon:'img/ic-aim.webp', stage2:false},
      {id:'arch_pierce_1', tier:1, col:1, group:'pierce', name:'Сквозной выстрел I', short:'Актив · d20 · 2-я цель 30%',
       desc:'Активное умение «Сквозной выстрел I»: тратит атаку и 1 стрелу, собственная проверка d20 как при обычной стрельбе (перезарядка 4 хода). При попадании первый противник получает обычный урон выстрела, а 2-й противник на линии за ним — 30% урона, полученного первым. При промахе урона нет.',
       icon:'img/skills/pierce.webp', stage2:false},
      {id:'arch_volley_1', tier:1, col:2, group:'volley', name:'Град стрел I', short:'Пл. 2×2 · d20',
       desc:'Град стрел 1 по площади 2×2: проверка d20 как при обычной стрельбе; при успехе все враги в зоне получают 25% здоровья.',
       icon:'img/skills/volley.webp', stage2:false},
      {id:'arch_aim_2', tier:2, col:0, group:'aim', name:'Прицельный выстрел II', short:'d20 · 50% HP',
       desc:'Прицельный выстрел 2: проверка на попадание d20; в случае успеха — урон 50% от всего здоровья цели.',
       icon:'img/ic-aim.webp', stage2:false},
      {id:'arch_pierce_2', tier:2, col:1, group:'pierce', name:'Сквозной выстрел II', short:'Актив · d20 · 2-я цель 60%',
       desc:'Активное умение «Сквозной выстрел II»: тратит атаку и 1 стрелу, собственная проверка d20 как при обычной стрельбе (перезарядка 4 хода). При попадании первый противник получает обычный урон выстрела, а 2-й противник на линии за ним — 60% урона, полученного первым. При промахе урона нет.',
       icon:'img/skills/pierce.webp', stage2:false},
      {id:'arch_volley_2', tier:2, col:2, group:'volley', name:'Град стрел II', short:'Пл. 2×2 · d20 · сквозь цели',
       desc:'Град стрел 2 по площади 2×2: проверка d20 как при обычной стрельбе; игнорирует препятствия на линии огня, кроме стен.',
       icon:'img/skills/volley.webp', stage2:false},
      {id:'arch_aim_3', tier:3, col:0, group:'aim', name:'Прицельный выстрел III', short:'d20 · 80% HP',
       desc:'Прицельный выстрел 3: проверка на попадание d20; в случае успеха — урон 80% от всего здоровья цели.',
       icon:'img/ic-aim.webp', stage2:false},
      {id:'arch_pierce_3', tier:3, col:1, group:'pierce', name:'Сквозной выстрел III', short:'Актив · d20 · 2-я цель 100%',
       desc:'Активное умение «Сквозной выстрел III»: тратит атаку и 1 стрелу, собственная проверка d20 как при обычной стрельбе (перезарядка 4 хода). При попадании первый противник получает обычный урон выстрела, а 2-й противник на линии за ним — 100% урона, полученного первым. При промахе урона нет.',
       icon:'img/skills/pierce.webp', stage2:false},
      {id:'arch_elem_3', tier:3, col:2, group:'elem', name:'Умная стрела', short:'Без d20 · до 3 целей',
       desc:'Умная стрела: без проверки d20, поражает до 3 монстров. Первого монстра на линии убивает наповал; второй рядом получает 80%, третий — 60% здоровья.',
       icon:'img/skills/volley.webp', stage2:false}
    ],

    orc: [
      {id:'orc_charge_1', tier:1, col:0, base:true, group:'charge', name:'Натиск I', short:'d20 · 1 кл · огл. 2 х.',
       desc:'Натиск 1: проверка d20; при успехе пинок цели на 1 клетку, цель оглушена (не падает), пропускает 2 хода и в бою не может ответить.',
       icon:'img/ic-charge.webp', stage2:false},
      {id:'orc_bleed_1', tier:1, col:1, group:'bleed', name:'Рваные раны I', short:'Активно · стойка 3 х.',
       desc:'Активное умение (действие, КД 4): стойка на 3 хода — успешные атаки в ближнем бою заставляют врага истекать кровью (−1 ♥ в течение 2 ходов).',
       icon:'img/skills/bleed.webp', stage2:false},
      {id:'orc_rage_1', tier:1, col:2, group:'rage', name:'Кровавая ярость I', short:'−1 ♥ → 40% HP',
       desc:'Кровавая ярость 1: герой тратит 1 ♥ и гарантированно сносит 40% здоровья врага (боссу — в 2 раза меньше). Не работает при 1 ♥.',
       icon:'img/skills/bloodrage.webp', stage2:false},
      {id:'orc_charge_2', tier:2, col:0, group:'charge', name:'Натиск II', short:'d20 · 2 кл · огл. 3 х.',
       desc:'Натиск 2: проверка d20; при успехе пинок цели на 2 клетки, цель оглушена, пропускает 3 хода и в бою не может ответить.',
       icon:'img/ic-charge.webp', stage2:false},
      {id:'orc_bleed_2', tier:2, col:1, group:'bleed', name:'Рваные раны II', short:'Активно · стойка 3 х.',
       desc:'Активное умение (действие, КД 4): стойка на 3 хода — успешные атаки в ближнем бою заставляют врага истекать кровью (−1 ♥ в течение 3 ходов).',
       icon:'img/skills/bleed.webp', stage2:false},
      {id:'orc_rage_2', tier:2, col:2, group:'rage', name:'Кровавая ярость II', short:'−1 ♥ → 66% HP',
       desc:'Кровавая ярость 2: герой тратит 1 ♥ и гарантированно сносит 66% здоровья врага (боссу — в 2 раза меньше). Не работает при 1 ♥.',
       icon:'img/skills/bloodrage.webp', stage2:false},
      {id:'orc_charge_3', tier:3, col:0, group:'charge', name:'Натиск III', short:'d20 · 3 кл · огл. 3 х.',
       desc:'Натиск 3: проверка d20; даже в случае провала — пинок цели на 3 клетки, цель оглушена и лежит, пропускает 3 хода и в бою не может ответить.',
       icon:'img/ic-charge.webp', stage2:false},
      {id:'orc_bleed_3', tier:3, col:1, group:'bleed', name:'Рваные раны III', short:'Активно · стойка 3 х.',
       desc:'Активное умение (действие, КД 4): стойка на 3 хода — успешные атаки в ближнем бою заставляют врага истекать кровью (−1 ♥ в течение 3 ходов).',
       icon:'img/skills/bleed.webp', stage2:false},
      {id:'orc_rage_3', tier:3, col:2, group:'rage', name:'Кровавая ярость III', short:'−1 ♥ → 100% HP',
       desc:'Кровавая ярость 3: герой тратит 1 ♥ и гарантированно сносит 100% здоровья врага (боссу — в 2 раза меньше). Не работает при 1 ♥.',
       icon:'img/skills/bloodrage.webp', stage2:false}
    ],

    mage: [
      {id:'mage_fire_1', tier:1, col:0, base:true, group:'fire', name:'Огненный шар I', short:'Ожог 1 х.',
       desc:'Огненный шар 1: наносит урон и воспламеняет монстра на 1 ход.',
       icon:'img/ic-fire.webp', stage2:false},
      {id:'mage_aura_1', tier:1, col:1, group:'aura', name:'Огненная аура I', short:'Активно · аура 3 х.',
       desc:'Активное умение (действие, КД 4): огненная аура на 3 хода — получив урон в ближнем бою, наносит атакующему монстру 10% от его здоровья (не действует на стрелков).',
       icon:'img/skills/fireaura.webp', stage2:false},
      {id:'mage_hearth_1', tier:1, col:2, group:'hearth', name:'Согревающий очаг', short:'2×2 · 1 раз',
       desc:'Создаёт поле 2×2 на 3 хода: вступившие герои снимают все негативные эффекты и восстанавливают 1 ♥. Раз за поход.',
       icon:'img/skills/hearth.webp', stage2:false},
      {id:'mage_fire_2', tier:2, col:0, group:'fire', name:'Огненный шар II', short:'Ожог 2 х.',
       desc:'Огненный шар 2: наносит урон и воспламеняет монстра на 2 хода.',
       icon:'img/ic-fire.webp', stage2:false},
      {id:'mage_aura_2', tier:2, col:1, group:'aura', name:'Огненная аура II', short:'Активно · аура 3 х.',
       desc:'Активное умение (действие, КД 4): огненная аура на 3 хода — получив урон в ближнем бою, наносит атакующему монстру 20% от его здоровья (не действует на стрелков).',
       icon:'img/skills/fireaura.webp', stage2:false},
      {id:'mage_wpn_2', tier:2, col:2, group:'wpn', name:'Огненное оружие', short:'Отряд 2 х. · 1 раз',
       desc:'Зажигает оружие соратников на 2 хода: успешные атаки поджигают врагов на 2 хода. Раз за поход.',
       icon:'img/skills/fireweapon.webp', stage2:false},
      {id:'mage_fire_3', tier:3, col:0, group:'fire', name:'Огненный шар III', short:'Ожог 3 х.',
       desc:'Огненный шар 3: наносит урон и воспламеняет монстра на 3 хода.',
       icon:'img/ic-fire.webp', stage2:false},
      {id:'mage_aura_3', tier:3, col:1, group:'aura', name:'Огненная аура III', short:'Активно · аура 3 х.',
       desc:'Активное умение (действие, КД 4): огненная аура на 3 хода — получив урон в ближнем бою, наносит атакующему монстру 30% от его здоровья (не действует на стрелков).',
       icon:'img/skills/fireaura.webp', stage2:false},
      {id:'mage_phoenix_3', tier:3, col:2, group:'phoenix', name:'Феникс-хранитель', short:'Воскрес. 2 ♥',
       desc:'Помечает соратника на 3 хода: если он гибнет, тут же воскресает с 2 ♥. Раз за поход.',
       icon:'img/skills/phoenix.webp', stage2:false}
    ],

    seer: [
      {id:'seer_frost_1', tier:1, col:0, base:true, group:'frost', name:'Заморозка I', short:'Лёд 1 х.',
       desc:'Заморозка 1: замораживает противника на 1 ход, он не может ответить при атаке.',
       icon:'img/ic-frost.webp', stage2:false},
      {id:'seer_spikes_1', tier:1, col:1, group:'spikes', name:'Ледяные шипы I', short:'1×2 · 25% HP',
       desc:'Ледяные шипы по площади 1×2: наносят гарантированный урон 25% от здоровья противника.',
       icon:'img/skills/icespikes.webp', stage2:false},
      {id:'seer_cocoon_1', tier:1, col:2, group:'cocoon', name:'Кокон стужи', short:'Иммун. 2 х.',
       desc:'На 2 хода покрывает союзника ледяным коконом — противники не могут пробить его. Раз за поход.',
       icon:'img/skills/cocoon.webp', stage2:false},
      {id:'seer_frost_2', tier:2, col:0, group:'frost', name:'Заморозка II', short:'Толчок · −2 DC',
       desc:'Отталкивает на 1 клетку и замораживает на 2 хода; накладывает обморожение (сложность атаки −2).',
       icon:'img/ic-frost.webp', stage2:false},
      {id:'seer_spikes_2', tier:2, col:1, group:'spikes', name:'Ледяные шипы II', short:'1×2 · 50% HP',
       desc:'Ледяные шипы по площади 1×2: наносят гарантированный урон 50% от здоровья противника.',
       icon:'img/skills/icespikes.webp', stage2:false},
      {id:'seer_wpn_2', tier:2, col:2, group:'wpn', name:'Ледяное оружие', short:'Отряд 2 х. · 1 раз',
       desc:'Охлаждает оружие соратников льдом на 2 хода: успешные атаки замораживают врагов на 2 хода. Раз за поход.',
       icon:'img/skills/wintervow.webp', stage2:false},
      {id:'seer_frost_3', tier:3, col:0, group:'frost', name:'Заморозка III', short:'Толчок · −4 DC',
       desc:'Отталкивает на 1 клетку и замораживает на 3 хода; накладывает обморожение (сложность атаки −4).',
       icon:'img/ic-frost.webp', stage2:false},
      {id:'seer_spikes_3', tier:3, col:1, group:'spikes', name:'Ледяные шипы III', short:'2×2 · 50% HP',
       desc:'Ледяные шипы по площади 2×2: наносят гарантированный урон 50% от здоровья противника.',
       icon:'img/skills/icespikes.webp', stage2:false},
      {id:'seer_vow_3', tier:3, col:2, group:'vow', name:'Зимняя клятва', short:'+6 к атаке · 2 р.',
       desc:'Усиливает на 2 раунда всех соратников в пределах комнаты: +6 к проверкам атаки. Раз за поход.',
       icon:'img/skills/wintervow.webp', stage2:false}
    ],

    guard: [
      {id:'grd_shield_1', tier:1, col:0, base:true, group:'shield', name:'Щит I', short:'Блок 1 х.',
       desc:'Щит 1: накладывает защиту на соратника или себя — отклоняет один раз за ход любой урон в течение 1 хода.',
       icon:'img/ic-shield.webp', stage2:false},
      {id:'grd_wall_1', tier:1, col:1, group:'wall', name:'Баррикада I', short:'Стена 2 ♥',
       desc:'Баррикада 1: устанавливает препятствие со здоровьем 2 ед.',
       icon:'img/ic-wall.webp?v=t338', stage2:false},
      {id:'grd_def_1', tier:1, col:2, group:'def', name:'Защитник I', short:'Активно · стойка 3 х.',
       desc:'Активное умение (действие, КД 4): стойка на 3 хода — если Страж рядом с соратником, атакованным монстром, наносит ответный урон 15% здоровья монстра.',
       icon:'img/skills/defender.webp', stage2:false},
      {id:'grd_shield_2', tier:2, col:0, group:'shield', name:'Щит II', short:'Блок 2 х.',
       desc:'Щит 2: накладывает защиту на соратника или себя — отклоняет один раз за ход любой урон в течение 2 ходов.',
       icon:'img/ic-shield.webp', stage2:false},
      {id:'grd_wall_2', tier:2, col:1, group:'wall', name:'Баррикада II', short:'Стена 3 ♥',
       desc:'Баррикада 2: устанавливает препятствие со здоровьем 3 ед.',
       icon:'img/ic-wall.webp?v=t338', stage2:false},
      {id:'grd_def_2', tier:2, col:2, group:'def', name:'Защитник II', short:'Активно · стойка 3 х.',
       desc:'Активное умение (действие, КД 4): стойка на 3 хода — если Страж рядом с атакованным соратником, наносит ответный урон 30% здоровья монстра.',
       icon:'img/skills/defender.webp', stage2:false},
      {id:'grd_shield_3', tier:3, col:0, group:'shield', name:'Щит III', short:'Блок 3 х.',
       desc:'Щит 3: накладывает защиту на соратника или себя — отклоняет один раз за ход любой урон в течение 3 ходов.',
       icon:'img/ic-shield.webp', stage2:false},
      {id:'grd_wall_3', tier:3, col:1, group:'wall', name:'Баррикада III', short:'3 ♥ + шипы',
       desc:'Баррикада 3: препятствие со здоровьем 3 ед., которое атакует стоящего рядом противника на 1 ♥ в ход.',
       icon:'img/ic-wall.webp?v=t338', stage2:false},
      {id:'grd_def_3', tier:3, col:2, group:'def', name:'Защитник III', short:'Активно · стойка 3 х.',
       desc:'Активное умение (действие, КД 4): стойка на 3 хода — если Страж рядом с атакованным соратником, наносит ответный урон 50% здоровья монстра.',
       icon:'img/skills/defender.webp', stage2:false}
    ],

    ranger: [
      {id:'rng_step_1', tier:1, col:0, base:true, group:'step', name:'Тайный шаг I', short:'3 кл. в зале',
       desc:'Тайный шаг 1: герой перемещается тайком внутри комнаты на 3 клетки.',
       icon:'img/ic-hood.webp', stage2:false},
      {id:'rng_door_1', tier:1, col:1, group:'door', name:'Тайный проём', short:'Ход в зал',
       desc:'Может открыть проём в соседнюю уже изведанную комнату.',
       icon:'img/skills/secret_door.webp', stage2:false},
      {id:'rng_steal_1', tier:1, col:2, group:'steal', name:'Обворовать монстра', short:'Лут / золото',
       desc:'Обворовать монстра: случайно выпадает предмет, оружие или золото.',
       icon:'img/skills/pickpocket.webp', stage2:false},
      {id:'rng_step_2', tier:2, col:0, group:'step', name:'Тайный шаг II', short:'4 кл. (везде)',
       desc:'Тайный шаг 2: герой перемещается тайком внутри и за пределы комнаты на 4 клетки.',
       icon:'img/ic-hood.webp', stage2:false},
      {id:'rng_back_2', tier:2, col:1, group:'back', name:'Удар в спину I', short:'50% HP из тени',
       desc:'Удар в спину 1 (работает с Тайным шагом): наносит 50% урона противнику, боссу — в 2 раза меньше.',
       icon:'img/skills/backstab.webp', stage2:false},
      {id:'rng_pois_2', tier:2, col:2, group:'pois', name:'Отравленная стрела I', short:'Яд 2 х. · 30%',
       desc:'Дальнобойный выстрел, отравляющий цель на 2 хода (−1 ♥ в ход); с шансом 30% цель пропускает ход.',
       icon:'img/ic-xbow.webp', stage2:false},
      {id:'rng_step_3', tier:3, col:0, group:'step', name:'Тайный шаг III', short:'5 кл. (везде)',
       desc:'Тайный шаг 3: герой перемещается тайком внутри и за пределы комнаты на 5 клеток.',
       icon:'img/ic-hood.webp', stage2:false},
      {id:'rng_pois_3', tier:3, col:1, group:'pois', name:'Отравленная стрела II', short:'Яд 2 х. · 30%+',
       desc:'Усиленная отравленная стрела: дальнобойный урон и яд на 2 хода (−1 ♥ в ход), 30% шанс паралича хода.',
       icon:'img/ic-xbow.webp', stage2:false},
      {id:'rng_back_3', tier:3, col:2, group:'back', name:'Удар в спину II', short:'100% HP из тени',
       desc:'Удар в спину 2 (работает с Тайным шагом): наносит 100% урона противнику, боссу — в 2 раза меньше.',
       icon:'img/skills/backstab.webp', stage2:false}
    ],

    warrior: [
      {id:'war_horn_1', tier:1, col:0, base:true, group:'horn', name:'Боевой горн I', short:'+2 бой · 2 х.',
       desc:'Боевой горн 1: поднимает боевой дух соратников (+2 к боевым проверкам) на 2 хода.',
       icon:'img/ic-morale.webp', stage2:false},
      {id:'war_whirl_1', tier:1, col:1, group:'whirl', name:'Каменный вихрь I', short:'d20 · вокруг 33%',
       desc:'Каменный вихрь 1: проверка d20; в случае успеха противники на соседних клетках с героем получают урон 33% здоровья.',
       icon:'img/skills/whirlwind.webp', stage2:false},
      {id:'war_punch_1', tier:1, col:2, group:'punch', name:'Удар под дых I', short:'Огл. 1 х.',
       desc:'Удар под дых 1: оглушает противника на 1 ход.',
       icon:'img/skills/gutpunch.webp', stage2:false},
      {id:'war_horn_2', tier:2, col:0, group:'horn', name:'Боевой горн II', short:'+3 бой · 3 х.',
       desc:'Боевой горн 2: поднимает боевой дух соратников (+3 к боевым проверкам) на 3 хода.',
       icon:'img/ic-morale.webp', stage2:false},
      {id:'war_whirl_2', tier:2, col:1, group:'whirl', name:'Каменный вихрь II', short:'d20 · вокруг 60%',
       desc:'Каменный вихрь 2: проверка d20; в случае успеха противники на соседних клетках с героем получают урон 60% здоровья.',
       icon:'img/skills/whirlwind.webp', stage2:false},
      {id:'war_punch_2', tier:2, col:2, group:'punch', name:'Удар под дых II', short:'Огл. 2 х.',
       desc:'Удар под дых 2: оглушает противника на 2 хода.',
       icon:'img/skills/gutpunch.webp', stage2:false},
      {id:'war_horn_3', tier:3, col:0, group:'horn', name:'Боевой горн III', short:'+4 бой · 3 х.',
       desc:'Боевой горн 3: поднимает боевой дух соратников (+4 к боевым проверкам) на 3 хода.',
       icon:'img/ic-morale.webp', stage2:false},
      {id:'war_whirl_3', tier:3, col:1, group:'whirl', name:'Каменный вихрь III', short:'Вокруг 80% · отброс',
       desc:'Каменный вихрь 3: противники на соседних клетках с героем получают урон 80% здоровья; вихрь отталкивает монстров от героя на 1 клетку.',
       icon:'img/skills/whirlwind.webp', stage2:false},
      {id:'war_punch_3', tier:3, col:2, group:'punch', name:'Удар под дых III', short:'Огл. 3 х.',
       desc:'Удар под дых 3: оглушает противника на 3 хода.',
       icon:'img/skills/gutpunch.webp', stage2:false}
    ]
  };

  function forHero(clsId){ return SKILL_TREE[clsId] || []; }
  function byId(clsId, skillId){ return forHero(clsId).find(s=>s.id===skillId) || null; }
  function baseNode(clsId){ return forHero(clsId).find(s=>s.base) || forHero(clsId)[0] || null; }
  function ensureBase(clsId, chosen){
    const out = [];
    const seen = new Set();
    const b = baseNode(clsId);
    if(b){ out.push(b.id); seen.add(b.id); }
    for(const id of (chosen || [])){
      if(!seen.has(id) && byId(clsId, id)){ out.push(id); seen.add(id); }
    }
    return out;
  }
  function reqNode(clsId, node){
    if(!node || node.tier <= 1) return null;
    return forHero(clsId).find(s => s.tier === node.tier - 1 && s.col === node.col) || null;
  }
  function totalPts(lvl){ return PTS_LVLS.filter(x => lvl >= x).length; }
  function spentPts(clsId, chosen){
    const b = baseNode(clsId);
    const seen = new Set();
    let cnt = 0;
    for(const id of (chosen || [])){
      if(seen.has(id)) continue;
      seen.add(id);
      const n = byId(clsId, id);
      if(n && (!b || n.id !== b.id)) cnt++;
    }
    return cnt;
  }
  function freePts(clsId, lvl, chosen){
    return Math.max(0, totalPts(lvl) - spentPts(clsId, chosen));
  }
  function nextPtLvl(lvl){
    return PTS_LVLS.find(x => x > lvl) || null;
  }
  function canLearn(clsId, lvl, chosen, node){
    if(!node) return {ok:false, reason:'none'};
    const list = ensureBase(clsId, chosen);
    const set = new Set(list);
    if(set.has(node.id)) return {ok:false, reason:'learned'};
    const reqLvl = TIER_LVLS[node.tier - 1] || 1;
    const req = reqNode(clsId, node);
    const hasLvl = lvl >= reqLvl;
    const hasReq = !req || set.has(req.id);
    if(!hasLvl || !hasReq) return {ok:false, reason:(!hasLvl && !hasReq)?'both':(!hasLvl?'lvl':'req'), reqLvl, req, hasLvl, hasReq};
    if(freePts(clsId, lvl, list) <= 0) return {ok:false, reason:'pts', nextLvl:nextPtLvl(lvl)};
    return {ok:true, reason:'ok', reqLvl, req};
  }
  function learnableNodes(clsId, lvl, chosen){
    return forHero(clsId).filter(n => canLearn(clsId, lvl, chosen, n).ok);
  }
  function unlockedTiers(lvl){ return TIER_LVLS.filter(x => lvl >= x).length; }

  window.SKILL_TREE = {
    TIER_LVLS,
    PTS_LVLS,
    LVLS: TIER_LVLS,
    DATA: SKILL_TREE,
    forHero,
    byId,
    baseNode,
    ensureBase,
    reqNode,
    totalPts,
    spentPts,
    freePts,
    nextPtLvl,
    canLearn,
    learnableNodes,
    unlockedTiers
  };
})();
