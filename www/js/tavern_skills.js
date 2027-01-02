/* ========== БОЕВЫЕ ЭФФЕКТЫ ДЕРЕВА УМЕНИЙ ТАВЕРНЫ (t282, Этап 2) ==========
   Работает СТРОГО в режиме «Таверна» (когда S && S.tavern).
   Обычный «Спуск» и «Арена дракона» (!S.tavern) не затрагиваются.
   Полная реализация всех 8 героев × 9 узлов (72 узла) из js/skilltree.js:
   - Гейтинг панели умений по открытым узлам S.tavern.skills (1 ур. Алхимика = только «Лечение I» 1×1)
   - Позиционные зоны 1×1, 1×2 (с поворотом ↻), 2×2
   - Все активные способности, одноразовые ульты («раз за партию»), пассивки и статусы */
(function(){
  const ROM = ['','I','II','III'];
  const DIRS4 = [['U',-1,0],['D',1,0],['L',0,-1],['R',0,1]];

  function active(){ return !!(typeof S!=='undefined' && S && (S.tavern || S.rules==='descent') && window.SKILL_TREE); }   // t356: и обычный «Спуск»
  function clsIdOf(p){
    if(!p) return null;
    if(p.cls) return p.cls;
    const c = typeof clsOf==='function' ? clsOf(p) : null;
    return c ? c.id : null;
  }

  // Список открытых id узлов героя в Таверне (с гарантией базового узла 1 ур.)
  function heroSkillIds(p){
    const cid = clsIdOf(p);
    if(!cid || !window.SKILL_TREE) return [];
    const map = (S && S.tavern) ? (S.tavern.skills || {}) : ((S && S.descSkills) || {});   // t356: в «Спуске» — дерево забега
    const raw = (p.portrait!=null && Array.isArray(map[p.portrait])) ? map[p.portrait] : [];
    return window.SKILL_TREE.ensureBase(cid, raw);
  }
  function heroNodes(p){
    const cid = clsIdOf(p);
    if(!cid) return [];
    const ids = new Set(heroSkillIds(p));
    return window.SKILL_TREE.forHero(cid).filter(n => ids.has(n.id));
  }
  // Максимальная открытая ступень (0..3) по group
  function groupTier(p, grp){
    let best = 0;
    for(const n of heroNodes(p)){
      if(n.group === grp && n.tier > best) best = n.tier;
    }
    return best;
  }
  function hasNode(p, id){ return heroSkillIds(p).includes(id); }

  // Спецификация каждого из 72 узлов (активка или пассивка, зона, КД, стоимость ОД, раз за партию)
  const PASSIVE_GROUPS = new Set([]);   // t321: пассивных умений больше нет — «Рваные раны», «Огненная аура», «Защитник» стали активными стойками
  const ONCE_IDS = new Set(['mage_hearth_1','mage_wpn_2','mage_phoenix_3','seer_cocoon_1','seer_wpn_2','seer_vow_3']);

  function specOf(n){
    if(!n) return null;
    const id = n.id, g = n.group, t = n.tier;
    if(g==='bleed') return {id, kind:'orc_bleed', self:true, cost:'act', cd:4, turns:3, node:n};   // t321: активная стойка
    if(g==='aura')  return {id, kind:'mage_aura', self:true, cost:'act', cd:4, turns:3, node:n};   // t321
    if(g==='def')   return {id, kind:'grd_def',   self:true, cost:'act', cd:4, turns:3, node:n};   // t321
    // Алхимик
    if(g==='heal')  return {id, kind:'alch_heal', zone:t===1?'1x1':t===2?'1x2':'2x2', range:3, cost:'act', cd:4, cells:true, node:n};
    if(g==='oil')   return {id, kind:'alch_oil',  zone:t===1?'1x1':t===2?'1x2':'2x2', range:3, cost:'act', cd:4, cells:true, potMat:'oil', node:n};
    if(g==='acid')  return {id, kind:'alch_acid', zone:t===1?'1x1':t===2?'1x2':'2x2', range:3, cost:'act', cd:4, cells:true, potMat:'acid', node:n};
    // Лучница
    if(g==='aim')    return {id, kind:'arch_aim',    range:5, min:2, cost:'atk', cd:4, ammo:true, roll:true, pct:[0,0.30,0.50,0.80][t], node:n};   // t287
    if(g==='pierce') return {id, kind:'arch_pierce', range:5, min:2, cost:'atk', cd:4, ammo:true, roll:true, pct:[0,0.30,0.60,1.00][t], node:n};   // t294: самостоятельная активка, свой d20, КД как у «Прицельного»
    if(g==='volley') return {id, kind:'arch_volley', zone:'2x2', range:5, cost:'atk', cd:4, ammo:true, cells:true, roll:true, through:t>=2, node:n};   // t287: I — 2×2, d20; II+ — сквозь цели (кроме стен)
    if(g==='elem')   return {id, kind:'arch_smart',  range:5, min:2, cost:'atk', cd:4, ammo:true, node:n};   // t287: «Умная стрела» вместо «Выстрела стихий»
    // Берсерк
    if(g==='charge') return {id, kind:'orc_charge', range:3, cost:'atk', cd:4, roll:true, alwaysOn:t===3, knock:t, stun:[0,2,3,3][t], node:n};   // t287: d20; оглушение 2/3/3
    if(g==='rage')   return {id, kind:'orc_rage',   range:1, cost:'atk', cd:4, pct:[0,0.40,0.66,1.00][t], bossHalf:true, minHp:2, node:n};   // t287: I — 40%
    // Чародейка
    if(g==='fire')    return {id, kind:'mage_fire',    range:5, min:2, cost:'atk', cd:3, burn:t, node:n};
    if(g==='hearth')  return {id, kind:'mage_hearth',  zone:'2x2', range:3, cost:'act', cd:0, once:'hearth', cells:true, node:n};
    if(id==='mage_wpn_2') return {id, kind:'mage_wpn', self:true, cost:'act', cd:0, once:'fireWpn', turns:2, node:n};
    if(g==='phoenix') return {id, kind:'mage_phoenix', range:3, heroes:true, cost:'act', cd:0, once:'phoenix', turns:3, node:n};
    // Ведунья
    if(g==='frost')   return {id, kind:'seer_frost',   range:3, min:1, cost:'act', cd:3, turns:t, push:t>=2, frostDeb:t===2?2:t===3?4:0, node:n};
    if(g==='spikes')  return {id, kind:'seer_spikes',  zone:t<=2?'1x2':'2x2', range:4, cost:'atk', cd:4, pct:t===1?0.25:0.50, cells:true, node:n};
    if(g==='cocoon')  return {id, kind:'seer_cocoon',  range:3, heroes:true, cost:'act', cd:0, once:'cocoon', turns:2, node:n};
    if(id==='seer_wpn_2') return {id, kind:'seer_wpn', self:true, cost:'act', cd:0, once:'iceWpn', turns:2, node:n};
    if(g==='vow')     return {id, kind:'seer_vow',     self:true, cost:'act', cd:0, once:'winterVow', turns:2, bonus:6, node:n};
    // Страж
    if(g==='shield')  return {id, kind:'grd_shield', range:3, heroes:true, cost:'act', cd:3, turns:t, node:n};
    if(g==='wall')    return {id, kind:'grd_wall',   range:3, cost:'act', cd:5, hp:t===1?2:3, thorns:t===3?1:0, cells:true, potMat:'wall', node:n};
    // Следопыт
    if(g==='step')    return {id, kind:'rng_step',  range:t===1?3:t===2?4:5, sameRoom:t===1, cost:'act', cd:4, cells:true, node:n};
    if(g==='door')    return {id, kind:'rng_door',  cost:'act', cd:4, cells:true, node:n};
    if(g==='steal')   return {id, kind:'rng_steal', range:1, cost:'act', cd:4, node:n};
    if(g==='back')    return {id, kind:'rng_back',  range:1, cost:'atk', cd:3, pct:t===2?0.50:1.00, bossHalf:true, needStealth:true, node:n};
    if(g==='pois')    return {id, kind:'rng_pois',  range:5, min:2, cost:'atk', cd:4, ammo:true, poisT:2, tier:t, node:n};
    // Воин
    if(g==='horn')    return {id, kind:'war_horn',  self:true, cost:'act', cd:5, bonus:t===1?2:t===2?3:4, turns:t===1?2:3, node:n};   // t287: 2/3/3 х.
    if(g==='whirl')   return {id, kind:'war_whirl', self:true, cost:'atk', cd:4, roll:t<3, pct:t===1?0.33:t===2?0.60:0.80, push:t===3?1:0, node:n};   // t287: d20 + 33%/60%; III — 80% и отброс на 1
    if(g==='punch')   return {id, kind:'war_punch', range:1, cost:'act', cd:4, stun:t, node:n};
    return null;
  }

  // Активные и пассивные умения героя (дедупликация по group с выбором максимальной ступени!)
  function activeSpecs(p){
    const nodes = heroNodes(p);
    const byGrp = new Map();
    for(const n of nodes){
      const sp = specOf(n);
      if(!sp || sp.passive) continue;
      const prev = byGrp.get(n.group);
      if(!prev || n.tier > prev.node.tier) byGrp.set(n.group, sp);
    }
    return [...byGrp.values()].sort((a,b)=>a.node.col - b.node.col || a.node.tier - b.node.tier);
  }
  function passiveNodes(p){
    const byGrp = new Map();
    for(const n of heroNodes(p)){
      if(!PASSIVE_GROUPS.has(n.group)) continue;
      const prev = byGrp.get(n.group);
      if(!prev || n.tier > prev.tier) byGrp.set(n.group, n);
    }
    return [...byGrp.values()];
  }

  // Расчёт клеток зоны 1×1, 1×2 (h/v), 2×2
  function zoneCells(r, c, zone, orient, from){
    const ok = (a,b) => inB(a,b) && cell(a,b) && cell(a,b).rev && !cell(a,b).block && !cell(a,b).col;
    if(zone==='1x1') return ok(r,c) ? [[r,c]] : [];
    if(zone==='1x2'){
      const out = ok(r,c) ? [[r,c]] : [];
      const [dr, dc] = orient==='v' ? [1,0] : [0,1];
      if(ok(r+dr, c+dc)) out.push([r+dr, c+dc]);
      else if(ok(r-dr, c-dc)) out.push([r-dr, c-dc]);
      return out;
    }
    // 2×2
    const fr = from ? from[0] : r, fc = from ? from[1] : c;
    const sr = r >= fr ? 1 : -1, sc = c >= fc ? 1 : -1;
    const cand = [[r,c],[r,c+sc],[r+sr,c],[r+sr,c+sc]];
    const out = cand.filter(([a,b])=>ok(a,b));
    if(out.length<2){
      for(const [a,b] of [[r,c-sc],[r-sr,c],[r-sr,c-sc]]) if(ok(a,b) && out.length<4) out.push([a,b]);
    }
    return out;
  }

  // Проверка доступности конкретного умения
  function whySpec(p, sp){
    if(!p || !sp) return 'недоступно';
    if(!alive(p) || p.mode!=='out') return 'герой не на поле';
    if(S.phase!=='move' || !p.ap) return 'сначала брось d4';
    if(sp.once && p.tvUsed && p.tvUsed[sp.once]) return 'уже использовано в этой партии';
    if(!sp.once && (p.spCd|0)>0) return `перезарядка: ещё ${p.spCd} ${plural(p.spCd,'ход','хода','ходов')}`;
    if(sp.cost==='atk' && p.ap.atk<1) return 'атака уже потрачена';
    if(sp.cost==='act' && p.ap.act<1) return 'действие уже потрачено';
    if(sp.ammo && typeof ammoOf==='function' && ammoOf(p)<=0) return 'нет стрел/болтов';
    if(sp.minHp && p.hp < sp.minHp) return 'нельзя при 1 ♥';
    if(sp.needStealth && !(p.stealthed>0)) return 'нужен «Тайный шаг» в этом ходу';
    if(sp.kind==='war_whirl'){
      const foes = adjFoes(p);
      if(!foes.length) return 'нет врагов на соседних клетках';
    }
    if(!sp.self && !targets(p, sp).length) return 'нет подходящей цели рядом';
    return '';
  }

  function adjFoes(p){
    const out = [];
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(!dr&&!dc) continue;
      const r=p.r+dr, c=p.c+dc;
      if(!inB(r,c)) continue;
      const x=cell(r,c);
      if(isFoe(x) && !(x.ev==='monster'&&x.mon===7&&!x.mimicOpen)){
        out.push({r,c,d:1,boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});
      }
    }
    return out;
  }

  // Поиск клеток для «Тайный проём»: стена к соседней УЖЕ ИЗВЕДАННОЙ комнате
  function secretDoorTargets(p){
    const out = [], seen = new Set();
    const prm = roomAt(p.r, p.c);
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      const r=p.r+dr, c=p.c+dc;
      if(!inB(r,c)) continue;
      const a = cell(r,c);
      if(!a || !a.rev || a.block || roomAt(r,c)!==prm) continue;
      for(const [d, rr, cc] of DIRS4){
        const r2=r+rr, c2=c+cc;
        if(!inB(r2,c2)) continue;
        const b = cell(r2,c2);
        if(!b || !b.rev || b.block) continue;
        if(roomAt(r2,c2)===prm) continue;
        if(passOpen(r,c,d)) continue;
        const key = `${r2},${c2}`;
        if(seen.has(key)) continue;
        seen.add(key);
        out.push({r:r2, c:c2, fromR:r, fromC:c, dir:d, cellT:true, m:{n:'Тайный проём'}});
      }
    }
    return out;
  }

  // Допустимые цели для узла sp
  function targets(p, sp){
    if(!p || !sp || !alive(p) || p.r==null || p.mode!=='out') return [];
    if(sp.self) return [{r:p.r, c:p.c, d:0, self:true, m:{n:p.name}}];
    if(sp.heroes){
      return S.players.map((q,i)=>({q,i}))
        .filter(({q})=>alive(q)&&q.mode==='out'&&q.r!=null&&cheb(p.r,p.c,q.r,q.c)<=sp.range&&shotLine(p,p.r,p.c,q.r,q.c,true))
        .map(({q,i})=>({r:q.r,c:q.c,d:cheb(p.r,p.c,q.r,q.c),hero:true,hi:i,m:{n:q===p?`${q.name} (сам)`:q.name}}));
    }
    if(sp.kind==='grd_wall') return typeof wallTargets==='function' ? wallTargets(p) : [];
    if(sp.kind==='orc_charge') return typeof chargeTargets==='function' ? chargeTargets(p) : [];
    if(sp.kind==='rng_door') return secretDoorTargets(p);
    if(sp.kind==='rng_steal') return adjFoes(p).filter(t=>!cell(t.r,t.c).stolen);
    if(sp.kind==='orc_rage' || sp.kind==='rng_back' || sp.kind==='war_punch') return adjFoes(p);
    if(sp.kind==='rng_step'){
      const out=[], prm=roomAt(p.r,p.c);
      for(let r=p.r-sp.range;r<=p.r+sp.range;r++)for(let c=p.c-sp.range;c<=p.c+sp.range;c++){
        if(!inB(r,c)) continue;
        const d=cheb(p.r,p.c,r,c); if(d<1||d>sp.range) continue;
        const x=cell(r,c);
        if(!x||!x.rev||x.block||x.col||x.swall||scnSolid(x)||isFoe(x)) continue;
        if(sp.sameRoom && roomAt(r,c)!==prm) continue;
        if(S.players.some(q=>q.r===r&&q.c===c&&(alive(q)||q.mode==='dead'))) continue;
        out.push({r,c,d,cellT:true,m:{n:'клетка'}});
      }
      return out;
    }
    if(sp.cells){
      // Клеточные зоны: Алхимик (heal/oil/acid), Град стрел, Ледяные шипы, Очаг
      const rng = sp.range || 3, out = [];
      for(let r=p.r-rng;r<=p.r+rng;r++)for(let c=p.c-rng;c<=p.c+rng;c++){
        if(!inB(r,c)) continue;
        const d=cheb(p.r,p.c,r,c); if(d>rng) continue;
        const x=cell(r,c);
        if(!x||!x.rev||x.block||x.col) continue;
        if(d>0 && !shotLine(p,p.r,p.c,r,c,true)) continue;   // стены закрывают линию, фигуры — нет (Град стрел II: «игнорирует препятствия кроме стен»)
        const foe = isFoe(x);
        out.push({r,c,d,cellT:true,foe,boss:x.ev==='boss',m:{n:foe?(x.ev==='boss'?bossOf(x).n:MONSTERS[x.mon].n):'клетка'}});
      }
      return out;
    }
    // Дальнобойные цели по прямой видимости (aim, elem, fire, frost, pois)
    const RR = scnDark() ? Math.min(2, sp.range) : sp.range, minR = sp.min || 1, out = [];
    for(let r=p.r-RR;r<=p.r+RR;r++)for(let c=p.c-RR;c<=p.c+RR;c++){
      if(!inB(r,c)) continue;
      const d=cheb(p.r,p.c,r,c); const minUse=(minR>1&&d===1&&typeof hasPassive==='function'&&hasPassive(p,'point')&&String(sp.kind||'').startsWith('arch_'))?1:minR; if(d<minUse || d>RR) continue;
      const x=cell(r,c);
      if(!isFoe(x)){
        if(sp.kind==='mage_fire' && pudOilAt(r,c) && shotLine(p,p.r,p.c,r,c)) out.push({r,c,d,pud:true,m:{n:'масляная лужа'}});
        continue;
      }
      if(sp.kind==='seer_frost' && x.frz>0) continue;
      if(d===1 && sp.kind==='seer_frost' ? (nearP(p,r,c)||shotLine(p,p.r,p.c,r,c)) : shotLine(p,p.r,p.c,r,c)){
        out.push({r,c,d,boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});
      }
    }
    return out;
  }

  // Нанести прямой урон монстру (с корректной смертью и золотом)
  function hurtMon(p, r, c, dmg, reason){
    const x = cell(r,c);
    if(!x || !isFoe(x)) return {dmg:0, killed:false, name:''};
    const boss = x.ev==='boss', m = boss ? bossOf(x) : MONSTERS[x.mon];
    if(!boss && x.hpMax==null){ x.hpMax = monHp(x.mon); x.hp = x.hpMax; }
    if(dmg>0&&typeof window.hitFx==='function')try{window.hitFx({r,c});}catch(e){}
    const d = Math.max(1, Math.round(dmg));
    x.hp = Math.max(0, (x.hp||1) - d);
    x.awake = true; x.visited = false;
    let killed = false;
    if(x.hp <= 0){
      killed = true;
      if(p&&typeof passiveOnKill==='function')passiveOnKill(p,r,c,/Огнен/.test(String(reason||'')));
      S.kills = (S.kills||0) + 1;
      const g = tvLootGold(between(m.loot||[15,30]));
      if(p && alive(p)) p.gold += g;
      if(typeof sfx==='function') sfx('kill');
      if(boss){
        Object.assign(x,{ev:null,boss:null,hp:null,hpMax:null,awake:false,visited:true,frz:null,brn:null,brnBy:null,bld:null,pois:null,stunT:null,frostDeb:null});
        if(x.stairsHid){ x.stairsHid=false; x.stairs=true; }
        addLog(`${p?p.name:'Отряд'}: ${reason} — босс ${m.n} повержен! (+${g} 🪙)`);
      }else{
        Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,mimicOpen:false,tag:null,elit:null,frz:null,brn:null,brnBy:null,bld:null,pois:null,stunT:null,frostDeb:null});
        if(typeof monFxClear==='function') monFxClear(x);
        addLog(`${p?p.name:'Отряд'}: ${reason} — ${m.n} повержен! (+${g} 🪙)`);
      }
    }else{
      addLog(`${p?p.name:'Отряд'}: ${reason} — ${m.n} получает −${d} ♥ (${x.hp}/${x.hpMax}).`);
    }
    boardDirty = true; boardFull = true;
    return {dmg:d, killed, name:m.n, hp:x.hp, hpMax:x.hpMax};
  }

  function dealMonPct(p, r, c, pct, bossHalf, reason){
    const x = cell(r,c);
    if(!x || !isFoe(x)) return {dmg:0, killed:false, name:''};
    const boss = x.ev==='boss';
    if(!boss && x.hpMax==null){ x.hpMax = monHp(x.mon); x.hp = x.hpMax; }
    const eff = (boss && bossHalf) ? pct * 0.5 : pct;
    const dmg = Math.max(1, Math.ceil((x.hpMax || 1) * eff));
    return hurtMon(p, r, c, dmg, reason);
  }

  // Снятие всех негативных эффектов с героя
  function cleanseHero(q){
    q.poison=0; q.sick=0; q.rot=0; q.burn=0; q.burnTurn=false; q.brn=0; q.jinx=0; q.jinxTurn=false; q.hold=null;
  }

  // ---------- UI меню умений Таверны (#potMenu) ----------
  function openMenu(p){
    let el = $('potMenu');
    if(!el){ el = document.createElement('div'); el.id='potMenu'; el.className='potmenu'; el.hidden=true; document.body.appendChild(el); }
    if(!el.hidden){ el.hidden=true; return; }
    const specs = activeSpecs(p);
    const passives = passiveNodes(p);
    const hasW = clsIdOf(p)==='guard' && typeof guardWallOf==='function' && !!guardWallOf(p);

    const btns = specs.map(sp => {
      const n = sp.node;
      const w = whySpec(p, sp);
      const zoneTag = (sp.zone && !n.short.includes('×')) ? ` · ${sp.zone.replace('x','×')}` : '';
      const onceTag = sp.once ? (p.tvUsed&&p.tvUsed[sp.once] ? ' · исп.' : ' · 1/партия') : ` · КД ${sp.cd}`;
      return `<button type="button" class="potb tvskb${w?' potb-dim':''}" data-tvsk="${n.id}" title="${esc(n.name)}: ${esc(n.desc)}">
        <img class="tvskmic" src="${n.icon}" alt="">
        <span class="tvskmtxt"><b>${esc(n.name)}</b><small>${esc(n.short)}${zoneTag}${onceTag}${w?` · ${esc(w)}`:''}</small></span>
      </button>`;
    });
    if(hasW){
      btns.push(`<button type="button" class="potb potb-dis tvskb" data-tvsk="__dismantle" title="Убрать щит-баррикаду (0 ОД)">
        <i class="poti poti-dis" aria-hidden="true">✕</i>
        <span class="tvskmtxt"><b>Убрать баррикаду</b><small>0 ОД · открыть проход</small></span>
      </button>`);
    }
    const passHtml = passives.length
      ? `<div class="tvskpass">Пассивно: ${passives.map(n=>`<span>${esc(n.name)} (${esc(n.short)})</span>`).join(' · ')}</div>`
      : '';
    el.classList.add('tvskmenu');
    el.innerHTML = btns.join('') + passHtml;
    el.querySelectorAll('button[data-tvsk]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      el.hidden = true;
      const sid = b.dataset.tvsk;
      if(sid==='__dismantle'){ if(typeof dismantleWall==='function') dismantleWall(); return; }
      const sp = specs.find(x => x.id === sid);
      if(!sp) return;
      const w = whySpec(p, sp);
      if(w){ toast(`${sp.node.name}: ${w}.`, 2400); return; }
      armSkill(p, sp);
    });
    const kb = $('rpSkill');
    if(kb){
      const q = kb.getBoundingClientRect();
      let bot = Math.round(innerHeight - q.top + 8);
      const ch = $('apchip');
      if(ch && !ch.hidden){ const c = ch.getBoundingClientRect(); bot = Math.max(bot, Math.round(innerHeight - c.top + 10)); }
      el.style.bottom = bot + 'px';
    }
    el.__turn = S.turnNo; el.__cur = S.cur; el.hidden = false;
  }

  // t308: единые функции расчёта клеток AoE (общие для предпросмотра и реального cast)
  function smartChain(p, r, c){
    const dr = Math.sign(r - p.r), dc = Math.sign(c - p.c);
    const chain = [];
    if(isFoe(cell(r,c))) chain.push([r,c]);
    let gap = 0;
    for(let step=1; step<=6 && chain.length<3 && (dr||dc); step++){
      const nr = r + dr*step, nc = c + dc*step;
      if(!inB(nr,nc)) break;
      const nx = cell(nr,nc);
      if(!nx || !nx.rev || nx.block || nx.swall) break;
      if(isFoe(nx)){
        if(chain.length && gap>0) break;
        chain.push([nr,nc]); gap = 0;
      }else gap++;
    }
    return chain;
  }
  function whirlCells(p){
    const out = [];
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(!dr&&!dc) continue;
      const r=p.r+dr, c=p.c+dc;
      if(!inB(r,c)) continue;
      const x=cell(r,c);
      if(x && x.rev && !x.block && !x.col) out.push([r,c]);
    }
    return out;
  }
  function isAoeSpec(sp){
    if(!sp) return false;
    return !!(sp.zone || sp.kind==='war_whirl' || sp.kind==='arch_pierce' || sp.kind==='arch_smart');
  }
  function previewInfo(A, r, c){
    const sp = A && A.tvSpec, p = P();
    if(!sp || !p) return null;
    const orient = (A && A.orient) || 'h';
    let cells = [], zoneLabel = '', friendly = false, warnAlly = false;
    if(sp.zone){
      cells = zoneCells(r, c, sp.zone, orient, [p.r, p.c]);
      zoneLabel = sp.zone.replace('x','×');
      friendly = (sp.kind==='alch_heal' || sp.kind==='mage_hearth');
    }else if(sp.kind==='war_whirl'){
      cells = whirlCells(p);
      zoneLabel = '3×3 вокруг';
    }else if(sp.kind==='arch_pierce'){
      cells = [[r,c]];
      const sec = pierceSecond(p, r, c);
      if(sec){
        const dr = Math.sign(sec[0]-r), dc = Math.sign(sec[1]-c);
        for(let sr=r+dr, sc=c+dc; ; sr+=dr, sc+=dc){
          cells.push([sr,sc]);
          if(sr===sec[0] && sc===sec[1]) break;
        }
      }
      zoneLabel = 'линия';
    }else if(sp.kind==='arch_smart'){
      cells = smartChain(p, r, c);
      zoneLabel = 'цепь до 3';
    }else return null;
    const foes = cells.filter(([a,b])=>isFoe(cell(a,b)));
    const allies = cells.filter(([a,b])=>S.players.some(q=>alive(q)&&q.mode==='out'&&q.r===a&&q.c===b));
    return {cells, foes, allies, friendly, warnAlly, title: sp.node.name, zoneLabel, kind: sp.potMat || sp.kind};
  }

  // Запуск прицеливания или мгновенного применения
  function armSkill(p, sp){
    if(sp.kind === 'war_whirl'){
      AIM = {
        turn: S.turnNo,
        list: [],
        k: 'tv',
        pot: sp.kind,
        tv: sp.id,
        tvSpec: sp,
        orient: 'h',
        cells: false,
        preview: {r: p.r, c: p.c}
      };
      aimFrame(true);
      aimPaint();
      render();
      return;
    }
    if(sp.self){
      act('shoot', {r:p.r, c:p.c, k:'tv', tv:sp.id});
      return;
    }
    const ts = targets(p, sp);
    if(!ts.length){ toast(`${sp.node.name}: нет подходящей цели.`, 2200); return; }
    const list = sp.cells ? (sp.kind==='alch_heal'||sp.kind==='mage_hearth'||sp.kind==='grd_wall'||sp.kind==='rng_step'||sp.kind==='rng_door' ? [] : ts.filter(t=>t.foe)) : ts;
    AIM = {
      turn: S.turnNo,
      list,
      k: 'tv',
      pot: sp.potMat || sp.kind,
      tv: sp.id,
      tvSpec: sp,
      orient: 'h',
      cells: !!sp.cells
    };
    aimFrame(true);
    aimPaint();
    const zTxt = sp.zone ? ` (зона ${sp.zone.replace('x','×')})` : '';
    const hint = isAoeSpec(sp) ? 'выберите клетку для предпросмотра области, затем нажмите «Применить».' : `выберите ${sp.cells?'клетку на поле':'цель'}.`;
    toast(`${sp.node.name}${zTxt}: ${hint}`, 2600);
    render();
  }

  // Дополнительная кнопка поворота 1×2 в #aimLayer (пока клетка ещё не выбрана)
  function paintAimExtra(L){
    if(!AIM || !AIM.tvSpec) return;
    const sp = AIM.tvSpec;
    if(sp.zone === '1x2'){
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aimrot';
      btn.textContent = `↻ Зона 1×2 (${AIM.orient==='h'?'гориз.':'верт.'})`;
      btn.onclick = e => {
        e.stopPropagation();
        AIM.orient = AIM.orient==='h' ? 'v' : 'h';
        btn.textContent = `↻ Зона 1×2 (${AIM.orient==='h'?'гориз.':'верт.'})`;
        toast(`Ориентация зоны 1×2: ${AIM.orient==='h'?'горизонтально':'вертикально'}.`, 1400);
      };
      L.appendChild(btn);
    }else if(sp.zone === '2x2'){
      const tag = document.createElement('div');
      tag.className = 'aimrot info';
      tag.textContent = `${sp.node.name} · зона 2×2`;
      L.appendChild(tag);
    }
  }

  function aimTap(r, c){
    if(!AIM || !AIM.tvSpec) return false;
    const p = P(), sp = AIM.tvSpec;
    if(sp.kind === 'war_whirl'){
      return true;
    }
    const ts = targets(p, sp);
    const t = ts.find(x => x.r===r && x.c===c);
    if(t){
      if(isAoeSpec(sp)){
        if(typeof aimSetPreview==='function') aimSetPreview(t.r, t.c);
        return true;
      }
      const orient = AIM.orient || 'h';
      aimOff();
      act('shoot', {r:t.r, c:t.c, k:'tv', tv:sp.id, orient});
      render();
      return true;
    }
    if(sp.kind==='rng_step' || (!isAoeSpec(sp) && p && p.r===r && p.c===c)){
      aimOff(); render();
      toast('Выбор цели отменён — ход и перезарядка не потрачены.', 1800);
      return true;
    }
    toast(`${sp.node.name}: выберите подсвеченную клетку или нажмите «✕ Отмена».`, 2000);
    return true;
  }

  // t287: проверка d20 как при обычной стрельбе / ближнем бою (сложность и бонусы — те же формулы, что в combat.js)
  async function d20(p, r, c, ranged, title, info){
    const x = cell(r,c); if(!x) return true;
    const boss = x.ev==='boss', m = boss ? bossOf(x) : (x.ev==='monster' ? MONSTERS[x.mon] : null);
    if(!m) return true;
    const R = ranged ? (typeof rangedOf==='function' ? rangedOf(p) : null) : null;
    const dc0 = m.dc-3+Math.min(4,Math.floor((S.depth-1)/2))+scnDcAdj(x);
    const mods = combatMods(p, x);
    const dc = Math.max(4, ranged ? dc0 : dc0) - (mods.dcRed||0) + (typeof balDc==='function'?balDc():0);
    const luck = p.luck>0?3:0, cuB = typeof curseB==='function'?curseB(p):0, burn = (p.burnTurn&&!(typeof passiveNoPain==='function'&&passiveNoPain(p)))?-3:0, sB = typeof scnAtkB==='function'?scnAtkB(p):0;
    let wb = {b:0,t:''};
    if(ranged){ if(R) wb = {b:R.b||0, t:R.b?`${R.w} +${R.b}`:''}; }
    else { const w0 = weaponB(p, m), chB = p.chargeB||0; wb = {b:w0.b+chB, t:w0.t}; }
    const _psT = typeof passiveAtk==='function'?passiveAtk(p, x):{b:0};
    const b = wb.b + luck + cuB + burn + sB + (mods.atkB||0) + (_psT.b||0);
    const bt = [wb.t, luck?'амулет':'', cuB&&typeof penLabel==='function'?penLabel(p):'', burn?'ожог −3':'', sB?'проклятый зал −1':'', ...(mods.tags||[])].filter(Boolean).join(', ');
    let win = false;
    await modal({icon: ranged?'🏹':'⇶', iconImg: p.portrait!=null?PORTRAITS[p.portrait]:null, tone:'fire', title:`${title}: ${m.n}`, sub:`${p.name} · ${ranged?'Проверка на попадание':'Проверка'} d20`,
      text:`Сложность ${dc}. Успех — умение срабатывает, провал — нет.${fxHint(p)}`,
      roll:{st: ranged ? ((R&&R.st)||'dex') : 'str', pl:p, dc, combat:1, bonus:b, bonusText:bt, forced:p.jinxTurn?1:0, minRoll:(info&&info.minRoll)||1, outcome:(rr,w,tot)=>{
        if(p.luck>0) p.luck--;
        win = !!w; if(w) sfx('success');
        if(info){ info.r = rr; info.tot = tot; info.b = b; info.dc = dc; }   // t294
        addLog(`${p.name}: «${title}» — d20 ${w?'успех':'провал'} (${m.n}).`);
        return w ? 'Успех!' : 'Провал.';
      }}});
    return win;
  }
  // t287: перенос монстра на 1 клетку (отбрасывание)
  function shoveStep(x, cr, cc, dr, dc){
    const nr = cr + dr, nc = cc + dc;
    if(!inB(nr,nc)) return null;
    const nx = cell(nr,nc);
    if(!nx || !nx.rev || nx.block || nx.col || nx.swall || isFoe(nx) || S.players.some(q=>q.r===nr&&q.c===nc&&(alive(q)||q.mode==='dead'))) return null;
    const _from = x.from || [cr, cc];   // t311: сохраняем исходную клетку для плавного перелёта при отталкивании
    Object.assign(nx,{ev:x.ev,mon:x.mon,boss:x.boss,hp:x.hp,hpMax:x.hpMax,awake:true,visited:false,from:_from,fly:1,frz:x.frz,brn:x.brn,brnBy:x.brnBy,bld:x.bld,pois:x.pois,stunT:x.stunT,frostDeb:x.frostDeb,oilSk:x.oilSk,ccImm:x.ccImm,bldBy:x.bldBy,poisBy:x.poisBy,tvSlow:x.tvSlow,scoutRoom:x.scoutRoom||null});   // t298/t311; t325
    Object.assign(x,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,from:null,fly:null,frz:null,brn:null,brnBy:null,bld:null,pois:null,stunT:null,frostDeb:null,oilSk:null,ccImm:null,bldBy:null,poisBy:null,tvSlow:null});
    nx._flank=x._flank||null;x._flank=null;   // t346
    return [nr,nc];
  }

  // ---------- Выполнение всех 72 узлов (cast) ----------
  async function cast(p, d){
    const cid = clsIdOf(p);
    const node = window.SKILL_TREE.byId(cid, d.tv);
    const sp = specOf(node);
    if(!sp) return;
    const w = whySpec(p, sp);
    if(w){ toast(`${node.name}: ${w}.`, 2200); return; }

    busy = true;
    try{
      aimOff();
      if(sp.cost==='atk') p.ap.atk = Math.max(0, p.ap.atk - 1);
      else if(sp.cost==='act') p.ap.act = Math.max(0, p.ap.act - 1);
      if(sp.ammo && typeof p.ammo==='number') p.ammo = Math.max(0, p.ammo - 1);
      if(sp.once){
        p.tvUsed = p.tvUsed || {};
        p.tvUsed[sp.once] = 1;
      }else if(sp.cd > 0){
        p.spCd = (p.cdRed || p.fxCd) ? Math.max(p.fxCd ? 1 : 2, sp.cd - (p.cdRed||0) - (p.fxCd||0)) : sp.cd; if(typeof passiveCd==='function')p.spCd=passiveCd(p,p.spCd);   // t298: −КД от посоха, мин. 1
      }

      const orient = d.orient || 'h';
      const r = d.r, c = d.c;

      // ===== 1. АЛХИМИК =====
      if(sp.kind === 'alch_heal'){
        const cells = zoneCells(r, c, sp.zone, orient, [p.r, p.c]);
        const healed = [];
        for(const q of S.players){
          if(!alive(q) || q.mode!=='out') continue;
          if(cells.some(([a,b])=>a===q.r && b===q.c)){
            cleanseHero(q);
            const before = q.hp;
            q.hp = Math.min(maxHP(q), q.hp + 1);
            healed.push(`${q.name}${q.hp>before?' (+1 ♥)':''}`);
          }
        }
        if(typeof sfx==='function') sfx('potion');
        if(node.tier===3){   // t287: Лечение III — живительное облако на 3 хода
          S.tvHeal = {cells, t:3};
          for(const q of S.players) if(alive(q) && q.mode==='out' && cells.some(([a,b])=>a===q.r&&b===q.c)) q._tvHealTurn = S.round;
          addLog(`${p.name}: «${node.name}» — живительное облако 2×2 на 3 хода: герои в нём восстанавливают 1 ♥ каждый ход.`);
        }
        addLog(`${p.name}: «${node.name}» (${sp.zone.replace('x','×')}): ${healed.length?healed.join(', ')+' — исцелены и очищены':'союзников в зоне нет'}.`);
        toast(`🧪 ${node.name}: ${healed.length?healed.join(', '):'облако лечения'}`, 2200);
      }
      else if(sp.kind === 'alch_oil' || sp.kind === 'alch_acid'){
        const k = sp.kind==='alch_oil' ? 'oil' : 'acid';
        const cells = zoneCells(r, c, sp.zone, orient, [p.r, p.c]);
        if(typeof pudAdd==='function') pudAdd(k, cells, S.players.indexOf(p));
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, k); else if(typeof sfx==='function') sfx('alchFlask');
        // t287: масло замедляет на 2 хода (III — на 3); кислота — каждый ход −1 ♥ (III — −2 ♥)
        const oilT = node.tier===3 ? 3 : 2, acidD = node.tier===3 ? 2 : 1;
        const pu = (S.pud||[]).find(u=>u.k===k && u.cells.some(([a,b])=>cells.some(([e,f])=>e===a&&f===b)));
        if(pu){ if(k==='oil') pu.tvSlow = oilT; else pu.tvDmg = acidD; }
        for(const [cr,cc] of cells){
          const x = cell(cr,cc);
          if(!isFoe(x)) continue;
          if(k==='oil'){
            if(!(typeof fireImmune==='function' && fireImmune(x))){ x.oilSk = Math.max(x.oilSk||0, oilT); }
          }else{
            if(x.ev!=='boss' && x.hpMax==null){ x.hpMax=monHp(x.mon); x.hp=x.hpMax; }
            if(!(x.ev==='boss' && x.hp<=1)) hurtMon(p, cr, cc, acidD, node.name);
            const y = cell(cr,cc);
            if(isFoe(y)){ y._acidHit = S.round; if(y.ev!=='boss'){ y.acN=(y.acN||0)+1; y.acT=3; } }
          }
        }
        addLog(`${p.name}: «${node.name}» (${sp.zone.replace('x','×')}, ${cells.length} кл.): ${k==='oil'?`замедление на ${oilT} х.`:`−${acidD} ♥ каждый ход, пока противник в кислоте`}.`);
        toast(`🧪 ${node.name} (${cells.length} кл.): ${k==='oil'?`замедление ${oilT} х.`:`−${acidD} ♥/ход`}`, 2200);
      }

      // ===== 2. ЛУЧНИЦА =====
      else if(sp.kind === 'arch_aim'){
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'aim'); else if(typeof sfx==='function') sfx('shotBow');
        const ok = await d20(p, r, c, true, node.name, {minRoll:6});   // t287/t335: прицельный выстрел — минимум 6 на d20
        let res = {dmg:0};
        if(ok){
          res = dealMonPct(p, r, c, sp.pct, false, node.name);
            }
        if(window.shotFx) try{ shotFx(p.r, p.c, r, c, ok, 'arrow'); }catch(e){}
        toast(ok ? `◎ ${node.name}: −${res.dmg} ♥ (${Math.round(sp.pct*100)}%)` : `◎ ${node.name}: промах`, 2200);
      }
      else if(sp.kind === 'arch_pierce'){
        // t294: «Сквозной выстрел I–III» — свой d20 как при обычной стрельбе; 1-й враг — обычный урон выстрела, 2-й на линии за ним — 30/60/100%
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'pierce'); else if(typeof sfx==='function') sfx('shotBow');
        const x = cell(r, c), boss = x.ev==='boss', m = boss ? bossOf(x) : MONSTERS[x.mon];
        if(!boss && x.hpMax==null){ x.hpMax = monHp(x.mon); x.hp = x.hpMax; }
        x.awake = true;
        const info = {};
        const ok = await d20(p, r, c, true, node.name, info);
        if(window.shotFx) try{ shotFx(p.r, p.c, r, c, ok, 'arrow'); }catch(e){}
        if(!ok){
          const dr0 = Math.sign(r - p.r), dc0 = Math.sign(c - p.c);
          for(let step=1; step<=4 && (dr0||dc0); step++){
            const nr=r+dr0*step, nc=c+dc0*step; if(!inB(nr,nc)) break;
            const nx=cell(nr,nc); if(!nx||!nx.rev||nx.block||nx.swall) break;
            if(isFoe(nx)){ nx.awake = true; nx.visited = false; break; }
          }
          addLog(`${p.name}: «${node.name}» — промах, ${m.n} заметил стрелка.`);
          toast(`➶ ${node.name}: промах`, 2200);
        }else{
          const rr = info.r, T = info.tot!=null ? info.tot : (rr + (info.b||0)), dc = info.dc;
          let firstDmg = rr===20 ? (x.hp||1) : Math.max(1, 1 + Math.floor(Math.max(0, T-dc)/heroDmgStep(p)) - (m.armor||0));
          firstDmg = weaponDmg(p, m, firstDmg, rr===20, x.hp);   // t298: пассивы оружия
          const second = pierceSecond(p, r, c);
          const r1 = hurtMon(p, r, c, firstDmg, node.name);
          const wfxTxt = weaponHit(p, r, c, {T, dc, roll: rr, dmg: r1.dmg});   // t298: эффекты оружия по 1-й цели
          let s2 = '';
          if(second){
            const d2 = Math.max(1, Math.round(r1.dmg * sp.pct));
            const r2 = hurtMon(p, second[0], second[1], d2, `${node.name} (${Math.round(sp.pct*100)}%)`);
            if(window.shotFx) try{ shotFx(r, c, second[0], second[1], true, 'arrow'); }catch(e){}
            s2 = `; 2-я цель ${r2.name} −${r2.dmg} ♥${r2.killed?' (повержен)':''}`;
          }
          addLog(`${p.name}: «${node.name}» — ${r1.name} −${r1.dmg} ♥${rr===20?' (20 — наповал)':''}${r1.killed?' (повержен)':''}${s2}${second?'':'; 2-й цели на линии нет'}.${wfxTxt?' Эффект оружия:'+wfxTxt:''}`);
          toast(`➶ ${node.name}: −${r1.dmg} ♥${second?`, 2-я цель −${Math.max(1, Math.round(r1.dmg*sp.pct))} ♥`:''}`, 2400);
        }
        boardDirty = true; boardFull = true;
      }
      else if(sp.kind === 'arch_volley'){
        const cells = zoneCells(r, c, sp.zone, orient, [p.r, p.c]);
        const foes = cells.filter(([cr,cc])=>isFoe(cell(cr,cc)));
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'volley'); else if(typeof sfx==='function') sfx('shotBow');
        let ok = true;
        if(foes.length){   // t287: проверка d20 как при обычной стрельбе
          foes.sort((a,b)=>cheb(p.r,p.c,a[0],a[1])-cheb(p.r,p.c,b[0],b[1]));
          ok = await d20(p, foes[0][0], foes[0][1], true, node.name);
        }
        let hits = 0;
        if(ok) for(const [cr,cc] of foes){
          hits++;
          dealMonPct(p, cr, cc, 0.25, false, node.name);
          if(window.shotFx) try{ shotFx(p.r, p.c, cr, cc, true, 'arrow'); }catch(e){}
        }
        toast(ok ? `🏹 ${node.name} (${sp.zone.replace('x','×')}): поражено врагов — ${hits}` : `🏹 ${node.name}: промах`, 2200);
      }
      else if(sp.kind === 'arch_smart'){
        // t287: «Умная стрела» — без d20, до 3 монстров на линии: первый убит наповал, второй рядом — 80%, третий — 60%
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'smart'); else if(typeof sfx==='function') sfx('shotBow');
        const chain = smartChain(p, r, c);
        if(window.shotFx) try{ shotFx(p.r, p.c, r, c, true, 'arrow'); }catch(e){}
        const parts = [];
        chain.forEach(([cr,cc], i) => {
          const x = cell(cr,cc);
          if(!isFoe(x)) return;
          if(i===0){
            if(x.ev!=='boss' && x.hpMax==null){ x.hpMax = monHp(x.mon); x.hp = x.hpMax; }
            const nm = monName(x);
            hurtMon(p, cr, cc, Math.max(1, x.hp||1), `${node.name}: наповал`);
            parts.push(`${nm} — наповал`);
          }else{
            const pct = i===1 ? 0.80 : 0.60;
            const res = dealMonPct(p, cr, cc, pct, false, `${node.name} (${Math.round(pct*100)}%)`);
            parts.push(`${res.name} −${res.dmg} ♥ (${Math.round(pct*100)}%)`);
          }
          if(i>0 && window.shotFx) try{ shotFx(p.r, p.c, cr, cc, true, 'arrow'); }catch(e){}
        });
        addLog(`${p.name}: «${node.name}» — ${parts.length?parts.join('; '):'цели нет'}.`);
        toast(`🏹 ${node.name}: ${parts.length?parts.join('; '):'нет цели'}`, 2600);
      }

      // ===== 3. БЕРСЕРК =====
      else if(sp.kind === 'orc_charge'){
        const t = (typeof chargeTargets==='function' ? chargeTargets(p) : []).find(x=>x.r===r&&x.c===c);
        if(t && t.path && t.path.length){
          const last = t.path[t.path.length-1];
          p.r = last[0]; p.c = last[1];
          if(p.trail) p.trail.push([p.r, p.c]);
        }
        const x = cell(r,c);
        let ok = true;
        if(isFoe(x)){ if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'charge'); else if(typeof sfx==='function') sfx('orcRoar'); ok = await d20(p, r, c, false, node.name); }   // t287: проверка d20
        const effect = ok || sp.alwaysOn;   // Натиск III действует даже при провале
        if(!isFoe(x)){
          addLog(`${p.name}: «${node.name}» — цель уже повержена.`);
        }else if(!effect){
          toast(`⇶ ${node.name}: провал — цель устояла.`, 2200);
        }else{
        const res = hurtMon(p, r, c, 1, node.name);
        if(isFoe(x)){
          x.stunT = Math.max(x.stunT||0, sp.stun);
          // Отбрасываем на sp.knock клеток в направлении от Берсерка (t311: пошагово через shoveStep + плавный перелёт)
          const dr = Math.sign(r - p.r), dc = Math.sign(c - p.c);
          let cr = r, cc = c, curX = x;
          for(let step=0; step<sp.knock; step++){
            const mv = shoveStep(curX, cr, cc, dr, dc);
            if(!mv) break;
            cr = mv[0]; cc = mv[1]; curX = cell(cr, cc);
          }
          addLog(`${p.name}: «${node.name}» — враг отброшен и оглушён на ${sp.stun} х.${node.tier===1?' (оглушён, не падает)':''}`);
        }
        toast(`⇶ ${node.name}: −${res.dmg} ♥, оглушение ${sp.stun} х.`, 2300);
        }
      }
      else if(sp.kind === 'orc_rage'){
        p.hp = Math.max(1, p.hp - 1);
        const res = dealMonPct(p, r, c, sp.pct, true, `${node.name} (−1 ♥ себе)`);
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'rage'); else if(typeof sfx==='function') sfx('orcRoar');
        toast(`🩸 ${node.name}: −${res.dmg} ♥ врагу!`, 2400);
      }

      // ===== 4. ЧАРОДЕЙКА =====
      else if(sp.kind === 'mage_fire'){
        const x = cell(r,c);
        if(typeof pudOilAt==='function' && pudOilAt(r,c) && !isFoe(x)){
          if(typeof pudIgnite==='function') pudIgnite(r,c,p);
        }else{
          const res = hurtMon(p, r, c, 1, node.name);
          if(isFoe(x) && !(typeof fireImmune==='function' && fireImmune(x))){
            x.brn = Math.max(x.brn||0, sp.burn);
            x.brnBy = S.players.indexOf(p);
          }
          if(typeof pudIgnite==='function') pudIgnite(r,c,p);
          if(window.shotFx) try{ shotFx(p.r, p.c, r, c, true, 'fire'); }catch(e){}
          toast(`🔥 ${node.name}: −${res.dmg} ♥, горение ${sp.burn} х.`, 2200);
        }
      }
      else if(sp.kind === 'mage_hearth'){
        const cells = zoneCells(r, c, '2x2', 'h', [p.r, p.c]);
        S.hearth = {cells, t:3, by:S.players.indexOf(p)};
        for(const q of S.players){
          if(alive(q) && q.mode==='out' && cells.some(([a,b])=>a===q.r&&b===q.c)){
            cleanseHero(q);
            q.hp = Math.min(maxHP(q), q.hp + 1);
            q._hearthTurn = S.round;
          }
        }
        if(typeof sfx==='function') sfx('potion');
        addLog(`${p.name}: «${node.name}» — поле 2×2 на 3 хода (лечение +1 ♥ и снятие эффектов).`);
        toast(`🔥 ${node.name}: поле 2×2 на 3 хода!`, 2400);
      }
      // t321: бывшие пассивки — активные стойки на 3 хода
      else if(sp.kind === 'orc_bleed'){
        p.bleedStance = sp.turns;
        if(typeof sfx==='function') sfx('sword');
        addLog(`🩸 ${p.name}: «${node.name}» — стойка на ${sp.turns} х.: успешные удары в ближнем бою вызывают кровотечение.`);
        toast(`🩸 ${node.name}: стойка на ${sp.turns} х.`, 2400);
      }
      else if(sp.kind === 'mage_aura'){
        p.auraStance = sp.turns;
        if(typeof sfx==='function') sfx('success');
        addLog(`🔥 ${p.name}: «${node.name}» — аура на ${sp.turns} х.: монстр, ранивший её в ближнем бою, получает ответный урон.`);
        toast(`🔥 ${node.name}: аура на ${sp.turns} х.`, 2400);
      }
      else if(sp.kind === 'grd_def'){
        p.defStance = sp.turns;
        if(typeof sfx==='function') sfx('shield');
        addLog(`🛡 ${p.name}: «${node.name}» — стойка на ${sp.turns} х.: если рядом ранят соратника, Страж отвечает ударом.`);
        toast(`🛡 ${node.name}: стойка на ${sp.turns} х.`, 2400);
      }
      else if(sp.kind === 'mage_wpn'){
        for(const q of S.players) if(alive(q)) q.fireWpn = sp.turns;
        if(typeof sfx==='function') sfx('success');
        addLog(`${p.name}: «${node.name}» — оружие всех соратников пылает огнём (${sp.turns} х.)!`);
        toast(`⚔🔥 ${node.name}: поджог от атак на ${sp.turns} х.!`, 2400);
      }
      else if(sp.kind === 'mage_phoenix'){
        const q = S.players.find(h=>alive(h)&&h.r===r&&h.c===c) || p;
        q.phoenix = sp.turns;
        if(typeof sfx==='function') sfx('success');
        addLog(`${p.name}: «${node.name}» — метка на ${q.name} (${sp.turns} х.: воскрешение с 2 ♥).`);
        toast(`🦅 ${node.name}: метка на ${q.name} (${sp.turns} х.)`, 2400);
      }

      // ===== 5. ВЕДУНЬЯ =====
      else if(sp.kind === 'seer_frost'){
        const x = cell(r,c);
        if(isFoe(x)){
          x.frz = Math.max(x.frz||0, sp.turns);
          if(sp.frostDeb) x.frostDeb = Math.max(x.frostDeb||0, sp.frostDeb);
          if(sp.push){
            const dr = Math.sign(r - p.r), dc = Math.sign(c - p.c);
            const nr = r + dr, nc = c + dc;
            if(inB(nr,nc)){
              const nx = cell(nr,nc);
              if(nx && nx.rev && !nx.block && !nx.col && !nx.swall && !isFoe(nx) && !S.players.some(q=>q.r===nr&&q.c===nc&&(alive(q)||q.mode==='dead'))){
                Object.assign(nx,{ev:x.ev,mon:x.mon,boss:x.boss,hp:x.hp,hpMax:x.hpMax,awake:true,visited:false,frz:x.frz,brn:x.brn,brnBy:x.brnBy,bld:x.bld,pois:x.pois,stunT:x.stunT,frostDeb:x.frostDeb,scoutRoom:x.scoutRoom||null});
                Object.assign(x,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,frz:null,brn:null,brnBy:null,bld:null,pois:null,stunT:null,frostDeb:null});
                nx._flank=x._flank||null;x._flank=null;   // t346
              }
            }
          }
          if(window.shotFx) try{ shotFx(p.r, p.c, r, c, true, 'ice'); }catch(e){}
          if(typeof sfx==='function') sfx('success');
          addLog(`${p.name}: «${node.name}» — заморозка ${sp.turns} х.${sp.frostDeb?`, обморожение −${sp.frostDeb} к Сл.`:''}.`);
          toast(`❄ ${node.name}: заморозка ${sp.turns} х.`, 2300);
        }
      }
      else if(sp.kind === 'seer_spikes'){
        const cells = zoneCells(r, c, sp.zone, orient, [p.r, p.c]);
        let hits = 0;
        for(const [cr,cc] of cells){
          if(!isFoe(cell(cr,cc))) continue;
          hits++;
          dealMonPct(p, cr, cc, sp.pct, false, node.name);
          if(window.shotFx) try{ shotFx(p.r, p.c, cr, cc, true, 'ice'); }catch(e){}
        }
        if(typeof sfx==='function') sfx('success');
        toast(`❄ ${node.name} (${sp.zone.replace('x','×')}): поражено врагов — ${hits}`, 2300);
      }
      else if(sp.kind === 'seer_cocoon'){
        const q = S.players.find(h=>alive(h)&&h.r===r&&h.c===c) || p;
        q.cocoon = sp.turns;
        if(typeof sfx==='function') sfx('success');
        addLog(`${p.name}: «${node.name}» — ${q.name} неуязвим в коконе льда на ${sp.turns} х.!`);
        toast(`🧊 ${node.name}: ${q.name} защищён (${sp.turns} х.)`, 2400);
      }
      else if(sp.kind === 'seer_wpn'){
        for(const q of S.players) if(alive(q)) q.iceWpn = sp.turns;
        if(typeof sfx==='function') sfx('success');
        addLog(`${p.name}: «${node.name}» — оружие соратников покрыто инеем (${sp.turns} х.)!`);
        toast(`⚔❄ ${node.name}: заморозка от атак на ${sp.turns} х.!`, 2400);
      }
      else if(sp.kind === 'seer_vow'){
        const prm = roomAt(p.r, p.c);
        const who = S.players.filter(q=>alive(q) && roomAt(q.r, q.c)===prm);
        for(const q of who){ q.vowT = sp.turns; q.vowB = sp.bonus; }
        if(typeof sfx==='function') sfx('success');
        addLog(`${p.name}: «${node.name}» — +${sp.bonus} к атаке в зале на ${sp.turns} раунда (${who.map(x=>x.name).join(', ')})!`);
        toast(`❄ ${node.name}: +${sp.bonus} к атаке (${sp.turns} р.)!`, 2400);
      }

      // ===== 6. СТРАЖ =====
      else if(sp.kind === 'grd_shield'){
        const q = S.players.find(h=>alive(h)&&h.r===r&&h.c===c) || p;
        q.shTurns = sp.turns;
        q.shUsedTurn = false;
        if(typeof sfx==='function') sfx('shield');
        addLog(`${p.name}: «${node.name}» — ${q.name} получает щит (1 блок/ход на ${sp.turns} х.).`);
        toast(`🛡 ${node.name}: ${q.name} (${sp.turns} х.)`, 2200);
      }
      else if(sp.kind === 'grd_wall'){
        const x = cell(r,c);
        const dir = typeof wallDir==='function' ? wallDir(p, r, c) : 'U';
        x.swall = {hp:sp.hp, maxHp:sp.hp, by:S.players.indexOf(p), dir, thorns:sp.thorns||0};
        if(typeof sfx==='function') sfx('wall');
        addLog(`${p.name}: «${node.name}» (${sp.hp} ♥${sp.thorns?', шипы −1 ♥/ход':''}).`);
        toast(`🧱 ${node.name} (${sp.hp} ♥${sp.thorns?' + шипы':''})`, 2300);
      }

      // ===== 7. СЛЕДОПЫТ =====
      else if(sp.kind === 'rng_step'){
        const r0 = p.r, c0 = p.c;
        p.r = r; p.c = c; p.stealthed = 1;
        if(p.trail) p.trail.push([r, c]);
        if(window.sneakFx) try{ sneakFx(S.players.indexOf(p), r0, c0, r, c); }catch(e){}
        if(typeof sfx==='function') sfx('rangerSkill');
        addLog(`${p.name}: «${node.name}» — скрытное перемещение (доступен «Удар в спину»).`);
        toast(`👣 ${node.name}: герой в тени!`, 2200);
      }
      else if(sp.kind === 'rng_door'){
        const t = secretDoorTargets(p).find(x=>x.r===r&&x.c===c);
        if(t){
          const a = cell(t.fromR, t.fromC), b = cell(t.r, t.c);
          if(!a.arrows.includes(t.dir)) a.arrows.push(t.dir);
          if(!b.arrows.includes(OPP[t.dir])) b.arrows.push(OPP[t.dir]);
          if(typeof sfx==='function') sfx('roomOpen');
          addLog(`${p.name}: «${node.name}» — пробит тайный проход в соседнюю комнату!`);
          toast(`🚪 ${node.name}: проход открыт!`, 2400);
        }
      }
      else if(sp.kind === 'rng_steal'){
        const x = cell(r,c);
        if(isFoe(x)){
          x.stolen = 1;
          const roll = RNG();
          let got = '';
          if(roll < 0.45){ const g = tvLootGold(between([25,65])); p.gold += g; got = `+${g} 🪙`; }
          else if(roll < 0.72){ p.potions = (p.potions||0)+1; got = 'Зелье здоровья ✚'; }
          else if(roll < 0.88){ p.lockpick = (p.lockpick||0)+1; got = 'Отмычка 🗝'; }
          else if(!p.sword){ p.sword = true; got = 'Меч ⚔'; }
          else{ const g = tvLootGold(between([40,75])); p.gold += g; got = `+${g} 🪙`; }
          if(typeof sfx==='function') sfx('rangerSkill');
          addLog(`${p.name}: «${node.name}» — добыча: ${got}!`);
          toast(`💰 ${node.name}: ${got}`, 2400);
        }
      }
      else if(sp.kind === 'rng_back'){
        p.stealthed = 0;
        const res = dealMonPct(p, r, c, sp.pct, true, node.name);
        if(typeof sfx==='function') sfx('rangerSkill');
        toast(`🗡 ${node.name}: −${res.dmg} ♥!`, 2400);
      }
      else if(sp.kind === 'rng_pois'){
        const x = cell(r,c);
        const dmg = sp.tier >= 3 ? 2 : 1;
        const res = hurtMon(p, r, c, dmg, node.name);
        if(isFoe(x)){ x.pois = sp.poisT; x.poisBy = S.players.indexOf(p); }
        if(window.shotFx) try{ shotFx(p.r, p.c, r, c, true, 'arrow'); }catch(e){}
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'pois'); else if(typeof sfx==='function') sfx('shotXbow');
        addLog(`${p.name}: «${node.name}» — яд на ${sp.poisT} х. (−1 ♥/ход, 30% пропуск хода).`);
        toast(`☠ ${node.name}: яд на ${sp.poisT} х.`, 2300);
      }

      // ===== 8. ВОИН =====
      else if(sp.kind === 'war_horn'){
        const prm = roomAt(p.r, p.c);
        const who = S.players.filter(q=>alive(q) && roomAt(q.r, q.c)===prm);
        for(const q of who){ q.mor = Math.max(q.mor||0, sp.turns); q.moraleB = Math.max(q.moraleB||2, sp.bonus); }
        if(typeof sfx==='function') sfx('dwarfHorn');
        addLog(`${p.name}: «${node.name}» — +${sp.bonus} к боевым проверкам на ${sp.turns} х. (${who.map(x=>x.name).join(', ')}).`);
        toast(`📯 ${node.name}: +${sp.bonus} к бою (${sp.turns} х.)!`, 2400);
      }
      else if(sp.kind === 'war_whirl'){
        let foes = adjFoes(p);
        if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'whirl'); else if(typeof sfx==='function') sfx('kill');
        let ok = true;
        if(sp.roll && foes.length) ok = await d20(p, foes[0].r, foes[0].c, false, node.name);   // t287: d20 для I–II
        if(!ok){ toast(`🌪 ${node.name}: провал.`, 2200); }
        else{
          foes = adjFoes(p);
          for(const f of foes) dealMonPct(p, f.r, f.c, sp.pct, false, node.name);
          let pushed = 0;
          if(sp.push){   // t287: Вихрь III отталкивает монстров от героя на 1 клетку
            for(const f of foes){
              const x = cell(f.r, f.c);
              if(!isFoe(x)) continue;
              let dr = Math.sign(f.r - p.r), dc = Math.sign(f.c - p.c);
              const mv = shoveStep(x, f.r, f.c, dr, dc);
              if(mv) pushed++;
            }
          }
          toast(`🌪 ${node.name}: поражено врагов вокруг — ${foes.length}${sp.push?`, отброшено — ${pushed}`:''}!`, 2400);
        }
      }
      else if(sp.kind === 'war_punch'){
        const x = cell(r,c);
        if(isFoe(x)){
          x.stunT = Math.max(x.stunT||0, sp.stun);
          if(typeof playHeroAtkSfx==='function') playHeroAtkSfx(p, 'punch'); else if(typeof sfx==='function') sfx('success');   // t309: «гном_удар_под_дых»
          addLog(`${p.name}: «${node.name}» — враг оглушён на ${sp.stun} х.!`);
          toast(`👊 ${node.name}: оглушение ${sp.stun} х.!`, 2200);
        }
      }

      boardDirty = true; boardFull = true; render();
    }catch(e){
      console.error('TV_SKILLS cast error:', e);
    }finally{
      busy = false;
    }
    if(typeof descAfter==='function') descAfter(p);
  }

  // ---------- Боевые хуки (пассивки, баффы, статусы, тики) ----------

  // Поглощение урона Коконом стужи или Щитом I–III
  function blockDmg(p){
    if(!active() || !p) return '';
    if((p.cocoon||0) > 0) return 'Кокон стужи полностью поглотил удар';
    if((p.shTurns||0) > 0 && !p.shUsedTurn){
      p.shUsedTurn = true;
      return 'Щит Стража отклонил удар в этом ходу';
    }
    return '';
  }

  // Феникс-хранитель: воскрешение с 2 ♥ при гибели
  async function phoenixSave(p){
    if(!active() || !p || !((p.phoenix||0) > 0)) return false;
    p.phoenix = 0;
    p.mode = 'out';
    p.hp = Math.min(2, maxHP(p));
    p.bleed = 0; p.stun = 0; p.permaDead = false;
    if(typeof sfx==='function') sfx('potion');
    addLog(`🦅 Феникс-хранитель воскрешает ${p.name} с ${p.hp} ♥!`);
    toast(`🦅 Феникс воскресил ${p.name} (${p.hp} ♥)!`, 2800);
    boardDirty = true; render();
    return true;
  }

  // Модификатор атаки/сложности в бою (Зимняя клятва, Боевой горн I-III, Обморожение монстра)
  function combatMods(p, mx){
    if(!active()) return {atkB:0, dcRed:0, tags:[]};
    let atkB = 0, dcRed = 0;
    const tags = [];
    if(p && (p.vowT||0) > 0 && p.vowB){ atkB += p.vowB; tags.push(`зимняя клятва +${p.vowB}`); }
    if(p && (p.mor||0) > 0 && p.moraleB && p.moraleB > 2){ atkB += (p.moraleB - 2); tags.push(`горн +${p.moraleB}`); }
    if(mx && (mx.frostDeb||0) > 0){ dcRed += mx.frostDeb; tags.push(`обморожен −${mx.frostDeb}`); }
    return {atkB, dcRed, tags};
  }

  // После успешной атаки героя в ближнем бою: Рваные раны, Огненное оружие, Ледяное оружие
  function onMeleeHit(p, mx){
    if(!active() || !p || !mx || !isFoe(mx) || (mx.hp||0)<=0) return;
    // Берсерк: Рваные раны I–III
    const bt = (p.bleedStance||0) > 0 ? groupTier(p, 'bleed') : 0;   // t321: только пока активна стойка
    if(bt > 0){
      const _mm=mx.mon!=null?MONSTERS[mx.mon]:null;
      if(_mm&&_mm.undead){addLog('🩸 Нежить невосприимчива к кровотечению.');}
      else{
        const bdur = [0, 2, 3, 3][bt];   // t287: 2/3/3 хода
        mx.bld = Math.max(mx.bld||0, bdur);
        mx.bldBy = S.players.indexOf(p);
        addLog(`🩸 Рваные раны (${ROM[bt]}): враг истекает кровью (${bdur} х.).`);
      }
    }
    // Огненное оружие
    if((p.fireWpn||0) > 0 && !(typeof fireImmune==='function' && fireImmune(mx))){
      mx.brn = Math.max(mx.brn||0, 2);
      mx.brnBy = S.players.indexOf(p);
      addLog(`🔥 Огненное оружие: враг подожжён на 2 х.`);
    }
    // Ледяное оружие
    if((p.iceWpn||0) > 0){
      mx.frz = Math.max(mx.frz||0, 2);
      addLog(`❄ Ледяное оружие: враг заморожен на 2 х.`);
    }
  }

  // После того как монстр ранил героя в ближнем бою: Огненная аура Чародейки + Защитник Стража
  function onMeleeHurt(p, mx, mc, isRangedMon){
    if(!active() || !p || !mx || !isFoe(mx) || (mx.hp||0)<=0 || !mc) return;
    const [mr, mc2] = mc;
    // Чародейка: Огненная аура I–III (не на дальнобойных монстров)
    if(!isRangedMon){
      const at = (p.auraStance||0) > 0 ? groupTier(p, 'aura') : 0;   // t321
      if(at > 0){
        const pct = [0, 0.10, 0.20, 0.30][at];
        dealMonPct(p, mr, mc2, pct, false, `Огненная аура ${ROM[at]}`);
      }
    }
    // Страж рядом с раненым соратником: Защитник I–III
    if(isFoe(mx) && (mx.hp||0) > 0){
      for(const g of S.players){
        if(!alive(g) || g===p || g.mode!=='out') continue;
        const dt = (g.defStance||0) > 0 ? groupTier(g, 'def') : 0;   // t321
        if(dt > 0 && cheb(g.r, g.c, p.r, p.c) <= 1){
          const pct = [0, 0.15, 0.30, 0.50][dt];
          dealMonPct(g, mr, mc2, pct, false, `${g.name}: Защитник ${ROM[dt]}`);
          break;
        }
      }
    }
  }


  // ===== t298: эффекты оружия Таверны (поле fx) =====
  function wfx(p){ return (active() && p && p.wpnFx) ? p.wpnFx : null; }
  function monLabel(x){ return x.ev==='boss' ? bossOf(x).n : (x.mon!=null ? MONSTERS[x.mon].n : 'враг'); }
  function fxHint(p){
    const fx = wfx(p); if(!fx || !window.TAVERN || !TAVERN.fxParts) return '';
    const parts = TAVERN.fxParts(fx); if(!parts.length) return '';
    return `\nЭффект оружия: ${parts.join(' · ')}`;
  }
  // пассивные: игнор брони врага, +урон по нежити
  function weaponDmg(p, m, dmg, crit, hpBefore){
    const fx = wfx(p); if(!fx || !(dmg>0)) return dmg;
    let d = dmg; const notes = [];
    if(!crit){
      if((fx.t==='pierceArm') && (m && m.armor>0)){ d += m.armor; notes.push('🌑 игнор брони'); }
      if(fx.t==='undead' && m && m.undead){ d += fx.bonus||1; notes.push(`☀️ +${fx.bonus||1} по нежити`); }
    }
    if(hpBefore!=null) d = Math.min(d, hpBefore);
    if(notes.length && d!==dmg){ addLog(`${p.name}: оружие — ${notes.join(', ')} (урон ${dmg} → ${d}).`); }
    return d;
  }
  function ccBlocked(x){ return (x.frz>0) || (x.stunT>0) || (x.ccImm>0); }
  function tryFreeze(x, turns, out){
    if(ccBlocked(x)){ out.push('❄️ иммунитет к контролю'); return false; }
    x.frz = Math.max(x.frz||0, turns); out.push(`❄️ Заморозка (${turns} х.)`); return true;
  }
  function tryStun(x, turns, out){
    if(ccBlocked(x)){ out.push('💫 иммунитет к контролю'); return false; }
    x.stunT = Math.max(x.stunT||0, turns); out.push(`💫 Оглушение (${turns} х.)`); return true;
  }
  function doKnock(p, r, c, dist, out){
    let x = cell(r,c); if(!isFoe(x)) return [r,c];
    if(x.ev==='boss'){ out.push('💨 босса не отбросить'); return [r,c]; }
    const dr = Math.sign(r - p.r), dc = Math.sign(c - p.c);
    if(!dr && !dc) return [r,c];
    let moved = 0, cr = r, cc = c;
    for(let k=0;k<(dist||1);k++){
      const nx = shoveStep(x, cr, cc, dr, dc); if(!nx) break;
      cr = nx[0]; cc = nx[1]; x = cell(cr,cc); moved++;
    }
    out.push(moved ? `💨 Отбрасывание на ${moved} кл.` : '💨 некуда отбросить');
    return [cr, cc];
  }
  function applyBurn(p, x, turns, out){
    if(typeof fireImmune==='function' && fireImmune(x)){ out.push('🔥 не горит'); return; }
    x.brn = Math.max(x.brn||0, turns); x.brnBy = S.players.indexOf(p);
    out.push(`🔥 Горение (${turns} х.)`);
  }
  // После попадания обычной атакой/выстрелом (и «Сквозным выстрелом» по 1-й цели)
  function weaponHit(p, r, c, info){
    const fx = wfx(p); if(!fx) return '';
    info = info || {};
    const over = (info.T!=null && info.dc!=null) ? info.T - info.dc : 0;
    const crit = info.roll === 20;
    const proc = (need)=> crit || over >= need;
    let x = cell(r,c);
    const out = [];
    const aliveFoe = ()=> isFoe(x) && (x.hp||0) > 0;
    const pi = S.players.indexOf(p);
    const t = fx.t;
    // эффекты на себе — даже если цель убита
    if(t==='guard' && proc(fx.over)){
      const mx = p.armMax||1;
      if((p.arm||0) < mx){ p.arm = Math.min(mx, (p.arm||0)+1); out.push('🛡 +1 броня'); }
    }
    if(t==='heal' && proc(fx.over)){
      const mh = maxHP(p);
      if(p.hp < mh){ p.hp = Math.min(mh, p.hp + (fx.dmg||1)); out.push(`♥ +${fx.dmg||1} исцеление`); }
    }
    if(aliveFoe()){
      if(t==='burn' && proc(fx.over)) applyBurn(p, x, fx.turns, out);
      if(t==='archmage' && proc(fx.over)) applyBurn(p, x, fx.burnTurns, out);
      if(t==='dualElem'){
        if(proc(fx.over)) applyBurn(p, x, fx.burnTurns, out);
        if(proc(fx.freezeOver)) tryFreeze(x, fx.freezeTurns, out);
      }
      if(t==='poison' && proc(fx.over)){ x.pois = Math.max(x.pois||0, fx.turns); x.poisBy = pi; out.push(`🧪 Яд (${fx.turns} х.)`); }
      if(t==='bleed' && proc(fx.over)){ const _mm=x.mon!=null?MONSTERS[x.mon]:null; if(_mm&&_mm.undead){out.push('🩸 Нежить не кровоточит');} else { x.bld = Math.max(x.bld||0, fx.turns); x.bldBy = pi; out.push(`🩸 Кровотечение (${fx.turns} х.)`); } }
      if(t==='slow' && proc(fx.over)){ x.tvSlow = Math.max(x.tvSlow||0, fx.turns); out.push(`🐌 Замедление (${fx.turns} х.)`); }
      if(t==='freeze' && proc(fx.over)) tryFreeze(x, fx.turns, out);
      if(t==='stun' && proc(fx.over)) tryStun(x, fx.turns, out);
      if(t==='knock' && proc(fx.over)) doKnock(p, r, c, fx.dist, out);
      if(t==='stunKnock' && proc(fx.over)){
        tryStun(x, fx.turns, out);
        doKnock(p, r, c, fx.dist, out);
      }
    }
    if(t==='ricochet' && proc(fx.over)){
      let best = null, bd = 1e9;
      for(let rr=r-(fx.range||2); rr<=r+(fx.range||2); rr++)for(let cc=c-(fx.range||2); cc<=c+(fx.range||2); cc++){
        if(!inB(rr,cc) || (rr===r && cc===c)) continue;
        const y = cell(rr,cc); if(!isFoe(y) || (y.hp||0)<=0) continue;
        const d = cheb(r,c,rr,cc); if(d > (fx.range||2)) continue;
        if(d < bd){ bd = d; best = [rr,cc]; }
      }
      if(best){ hurtMon(p, best[0], best[1], fx.dmg||1, 'Рикошет'); out.push(`✨ Рикошет −${fx.dmg||1} ♥`); }
    }
    if(!out.length) return '';
    const txt = out.join(', ');
    addLog(`${p.name}: эффект оружия — ${txt}.`);
    toast(txt, 2400);
    boardDirty = true; boardFull = true;
    return ' ' + txt + '.';
  }
  // Замедление от «Звёздного жезла»: монстр пропускает следующий ход (отдельное поле, масло не трогаем)
  function slowSkip(x, name){
    if(!(x && x.tvSlow>0)) return false;
    x.tvSlow = x.tvSlow-1>0 ? x.tvSlow-1 : null;
    addLog(`${name} замедлен и пропускает ход.`);
    boardDirty = true; boardFull = true;
    return true;
  }
  // Иммунитет к контролю: после окончания frz/stunT — 1 ход; снимается в конце следующей фазы монстров
  function ccEnd(x){
    if(!x || !S || !S.tavern) return;
    x.ccImm = 1; x._ccFresh = 1;
  }
  function ccImmTick(){
    if(!S || !S.tavern) return;
    for(let r=0;r<N;r++)for(let c=0;c<N;c++){
      const x = cell(r,c); if(!x || !(x.ccImm>0)) continue;
      if(x._ccFresh){ x._ccFresh = 0; continue; }
      x.ccImm = x.ccImm-1>0 ? x.ccImm-1 : null;
    }
  }

  // t294: 2-й враг на линии за целью (та же логика, что была у пассивного пробития)
  function pierceSecond(p, r, c){
    const dr = Math.sign(r - p.r), dc = Math.sign(c - p.c);
    if(!dr && !dc) return null;
    for(let step=1; step<=4; step++){
      const nr = r + dr*step, nc = c + dc*step;
      if(!inB(nr, nc)) break;
      const nx = cell(nr, nc);
      if(!nx || !nx.rev || nx.block || nx.swall) break;
      if(isFoe(nx)) return [nr, nc];
    }
    return null;
  }

  // После попадания из лука: Лучница — Сквозной выстрел I–III (+1 враг на линии за целью)
  function onRangedHit(p, t, baseDmg){
    if(!active() || !p || !t || !baseDmg) return;
    return;   // t294: обычный выстрел больше не пробивает 2-го врага — «Сквозной выстрел» стал активным умением
    const pt = groupTier(p, 'pierce');
    if(pt <= 0) return;
    const pct = [0, 0.30, 0.60, 1.00][pt];   // t287: 30/60/100% урона, полученного первым противником
    const dr = Math.sign(t.r - p.r), dc = Math.sign(t.c - p.c);
    if(!dr && !dc) return;
    for(let step=1; step<=4; step++){
      const nr = t.r + dr*step, nc = t.c + dc*step;
      if(!inB(nr, nc)) break;
      const nx = cell(nr, nc);
      if(!nx || !nx.rev || nx.block || nx.swall) break;
      if(isFoe(nx)){
        const dmg = Math.max(1, Math.ceil(baseDmg * pct));
        hurtMon(p, nr, nc, dmg, `Сквозной выстрел ${ROM[pt]}`);
        break;
      }
    }
  }

  // Тик в конце фазы монстров: кровотечение, яд, оглушение, шипы Баррикады III, Согревающий очаг
  function monEndTick(){
    if(!active()) return;
    for(let r=0;r<N;r++)for(let c=0;c<N;c++){
      const x = cell(r,c);
      if(!x) continue;
      // Шипы Баррикады III
      if(x.swall && x.swall.thorns){
        const owner = S.players[x.swall.by] || null;
        for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
          if(!dr&&!dc) continue;
          const nr=r+dr, nc=c+dc;
          if(inB(nr,nc) && isFoe(cell(nr,nc))){
            hurtMon(owner, nr, nc, x.swall.thorns, 'Шипы баррикады');
          }
        }
      }
      if(!isFoe(x)){
        x.bld=null; x.pois=null; x.stunT=null; x.frostDeb=null;
        continue;
      }
      if((x.bld||0) > 0){
        x.bld--;
        hurtMon(S.players[x.bldBy]||null, r, c, 1, 'Кровотечение');
      }
      if(isFoe(x) && (x.pois||0) > 0){
        x.pois--;
        hurtMon(S.players[x.poisBy]||null, r, c, 1, 'Отравленная стрела');
      }
      if(isFoe(x) && !(x.frz>0)) x.frostDeb = null;
    }
    ccImmTick();   // t298
    if(S.hearth){
      S.hearth.t--;
      if(S.hearth.t <= 0){ S.hearth = null; addLog('🔥 Согревающий очаг погас.'); }
    }
    if(S.tvHeal){   // t287: живительное облако Алхимика (Лечение III)
      S.tvHeal.t--;
      if(S.tvHeal.t <= 0){ S.tvHeal = null; addLog('🧪 Живительное облако рассеялось.'); }
    }
    boardDirty = true;
  }

  // Начало хода героя: тик баффов героя + лечение от очага
  function onHeroTurnStart(p){
    if(!active() || !p) return;
    p.stealthed = 0;
    p.shUsedTurn = false;
    if((p.shTurns||0) > 0){ p.shTurns--; if(!p.shTurns) addLog(`${p.name}: Щит Стража спал.`); }
    if((p.cocoon||0) > 0){ p.cocoon--; if(!p.cocoon) addLog(`${p.name}: Кокон стужи растаял.`); }
    if((p.fireWpn||0) > 0) p.fireWpn--;
    if((p.iceWpn||0) > 0) p.iceWpn--;
    if((p.phoenix||0) > 0) p.phoenix--;
    if((p.vowT||0) > 0){ p.vowT--; if(!p.vowT) p.vowB = 0; }
    for(const [k,nm] of [['bleedStance','Рваные раны'],['auraStance','Огненная аура'],['defStance','Защитник']]){   // t321
      if((p[k]||0) > 0){ p[k]--; if(!p[k]) addLog(`${p.name}: «${nm}» — стойка закончилась.`); }
    }
    if(!(p.mor > 0)) p.moraleB = 0;
    onHeroStep(p);
    tvHealTick(p);
  }

  // t287: герой в живительном облаке восстанавливает 1 ♥ в начале своего хода
  function tvHealTick(p){
    if(!active() || !p || !alive(p) || p.mode!=='out' || !S.tvHeal) return;
    if(p._tvHealTurn === S.round) return;
    if(S.tvHeal.cells.some(([a,b])=>a===p.r && b===p.c)){
      p._tvHealTurn = S.round;
      const before = p.hp;
      p.hp = Math.min(maxHP(p), p.hp + 1);
      if(p.hp>before){ if(typeof sfx==='function') sfx('potion'); addLog(`🧪 Живительное облако: ${p.name} восстановил +1 ♥.`); }
    }
  }

  // При входе в Согревающий очаг
  function onHeroStep(p){
    if(!active() || !p || !alive(p) || !S.hearth) return;
    if(p._hearthTurn === S.round) return;
    if(S.hearth.cells.some(([a,b])=>a===p.r && b===p.c)){
      p._hearthTurn = S.round;
      cleanseHero(p);
      const before = p.hp;
      p.hp = Math.min(maxHP(p), p.hp + 1);
      if(typeof sfx==='function') sfx('potion');
      addLog(`🔥 Согревающий очаг: ${p.name} очищен${p.hp>before?' и восстановил +1 ♥':''}.`);
    }
  }

  window.TV_SKILLS = {
    active,
    heroSkillIds,
    heroNodes,
    groupTier,
    hasNode,
    specOf,
    armSkill,
    whySpec,
    activeSpecs,
    passiveNodes,
    zoneCells,
    whySpec,
    targets,
    isAoeSpec,
    previewInfo,
    smartChain,
    whirlCells,
    openMenu,
    armSkill,
    paintAimExtra,
    aimTap,
    cast,
    blockDmg,
    phoenixSave,
    combatMods,
    onMeleeHit,
    onMeleeHurt,
    onRangedHit,
    weaponDmg, weaponHit, fxHint, slowSkip, ccEnd, ccImmTick,
    monEndTick,
    onHeroTurnStart,
    onHeroStep,
    tvHealTick
  };
})();
