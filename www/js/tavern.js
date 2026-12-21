/* ========== РЕЖИМ «ТАВЕРНА» (t260) ==========
   Автономный модуль кампании гильдии на одном устройстве (hot-seat 1–4 героя):
   - Доска на 3 заказа разной сложности (1★ / 2★ / 3★), обновляется после каждого похода
   - Ростер всех 8 героев: выбор отряда 1–4, опыт (XP), уровни 1–5 с выбором бонуса, мягкие травмы (−1 ♥)
   - Лавка: расходники на поход + постоянное снаряжение (Оружие, Броня, Амулет) с открытием по рангу гильдии
   - Связка со «Спуском» и автосохранение в localStorage (dl_tavern_v1) */
(function(){
  const KEY='dl_tavern_v1';
  const XP_LVL=[0,100,250,450,700];   // пороги для уровней 1→2, 2→3, 3→4, 4→5
  const RANKS=[
    {r:1,n:'Новичок гильдии',rep:0,mul:1},
    {r:2,n:'Искатель',rep:100,mul:1.25},
    {r:3,n:'Ветеран',rep:250,mul:1.5},
    {r:4,n:'Мастер',rep:500,mul:1.75},
    {r:5,n:'Легенда гильдии',rep:900,mul:2}
  ];
  const HEAL_COST=30;
  const SLOT_N={weapon:'Оружие',armor:'Броня',amulet:'Амулет'};
  const CONS=[
    {id:'potion',n:'Зелье здоровья',ic:'✚',cost:15,rank:1,d:'+1 зелье в поход (восстанавливает 1 ♥)'},
    {id:'medkit',n:'Набор первой помощи',ic:'🩹',cost:25,rank:1,d:'+2 заряда поднятия павших союзников'},
    {id:'haste',n:'Зелье скорости',ic:'»',cost:20,rank:1,d:'+1 зелье скорости в сумку на поход'},
    {id:'lockpick',n:'Отмычка',ic:'🗝',cost:20,rank:1,d:'+1 отмычка для закрытых дверей и сундуков'},
    {id:'luck',n:'Талисман удачи',ic:'☘',cost:35,rank:2,d:'+3 заряда удачи (+3 к проверкам d20)'}
  ];
  const GEAR=[
    {id:'w_blade',slot:'weapon',n:'Закалённый клинок',ic:'⚔',cost:40,rank:1,b:{str:1},d:'+1 Сила'},
    {id:'w_bow',slot:'weapon',n:'Изогнутый лук',ic:'➶',cost:40,rank:1,b:{dex:1},d:'+1 Ловкость'},
    {id:'w_staff',slot:'weapon',n:'Посох рун',ic:'✎',cost:40,rank:1,b:{int:1},d:'+1 Разум'},
    {id:'a_mail',slot:'armor',n:'Кольчуга стража',ic:'⛨',cost:45,rank:1,b:{hp:1},d:'+1 ♥ макс'},
    {id:'m_focus',slot:'amulet',n:'Амулет мудрости',ic:'✦',cost:45,rank:1,b:{int:1},d:'+1 Разум'},
    {id:'w_waraxe',slot:'weapon',n:'Боевой топор',ic:'🪓',cost:90,rank:2,b:{str:1,hp:1},d:'+1 Сила, +1 ♥ макс'},
    {id:'a_cloak',slot:'armor',n:'Плащ теней',ic:'🧥',cost:85,rank:2,b:{dex:1,hp:1},d:'+1 Ловкость, +1 ♥ макс'},
    {id:'m_heart',slot:'amulet',n:'Сердце дракона',ic:'❤',cost:95,rank:2,b:{hp:1,spi:1},d:'+1 ♥ макс, +1 Дух'},
    {id:'w_runeblade',slot:'weapon',n:'Рунный меч',ic:'🗡',cost:140,rank:3,b:{str:2},d:'+2 Сила'},
    {id:'m_crown',slot:'amulet',n:'Печать архимага',ic:'♛',cost:140,rank:3,b:{int:2},d:'+2 Разум'}
  ];
  const gearById=id=>GEAR.find(x=>x.id===id)||null;
  const consById=id=>CONS.find(x=>x.id===id)||null;

  // t265: ярусы контрактов (как в Darkest Dungeon): Новичок / Ветеран / Чемпион
  const TIERS={
    1:{tier:1,n:'Новичок',minLvl:1,maxLvl:2,depth:[1,2],gold:[35,55],xp:[55,75],rep:30,
       pool:[{scnId:'clear',n:'Зачистка подземелья',goal:'Победить 4 монстров на этаже',clearNeed:4},
             {scnId:'levers',n:'Древние рычаги',goal:'Опустить 2 рычага одновременно'},
             {scnId:'prisoner',n:'Спасение пленника',goal:'Освободить пленника и вывести ко входу'}]},
    2:{tier:2,n:'Ветеран',minLvl:3,maxLvl:4,depth:[4,5],gold:[85,125],xp:[110,150],rep:60,
       pool:[{scnId:'nests',n:'Разорение гнёзд',goal:'Разбить 3 гнезда тварей на этаже'},
             {scnId:'artifact',n:'Потерянный артефакт',goal:'Найти артефакт в тайниках и вынести ко входу'},
             {scnId:'escort',n:'Сопровождение паломника',goal:'Довести паломника живым до лестницы'},
             {scnId:'clear',n:'Большая зачистка',goal:'Победить 6 монстров на глубине',clearNeed:6}]},
    3:{tier:3,n:'Чемпион',minLvl:4,maxLvl:5,depth:[7,8],gold:[160,220],xp:[190,250],rep:100,
       pool:[{scnId:'defend',n:'Защита алтаря',goal:'Удержать святой алтарь 10 раундов'},
             {scnId:'destroy',n:'Уничтожение тёмного алтаря',goal:'Разрушить тёмный алтарь (лечат шаманы и ведьмы)'},
             {scnId:'hold',n:'Удержание зала',goal:'Простоять на круге ритуала 5 раундов'},
             {scnId:'hunt',n:'Охота на элиту',goal:'Перехватить и убить элитного монстра'}]}
  };
  const POOLS={1:TIERS[1].pool,2:TIERS[2].pool,3:TIERS[3].pool};
  // t265: штраф за перекач. over = ур. героя − maxLvl заказа
  const xpMulFor=(lvl,o)=>{const ov=lvl-(o.maxLvl||5);return ov>=2?0.15:ov===1?0.5:1;};
  const goldPenFor=(lvl,o)=>{const ov=lvl-(o.maxLvl||5);return ov>=2?0.75:ov===1?0.40:0;};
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
  const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
  const rint=(a,b)=>a+Math.floor(Math.random()*(b-a+1));

  function mkOrder(tierN,item,mul,depth){
    const T=TIERS[tierN];
    return{id:`o_${tierN}_${Date.now().toString(36)}_${Math.floor(Math.random()*9999)}`,
      tier:tierN,stars:tierN,tierN:T.n,minLvl:T.minLvl,maxLvl:T.maxLvl,
      scnId:item.scnId,n:item.n,goal:item.goal,clearNeed:item.clearNeed||0,
      depth:depth!=null?depth:rint(T.depth[0],T.depth[1]),
      gold:Math.round(rint(T.gold[0],T.gold[1])*mul),xp:Math.round(rint(T.xp[0],T.xp[1])*mul),rep:Math.round(T.rep*mul)};
  }
  // t265: умная доска под ростер (по макс. уровню героев)
  function genOrders(rep,firstBoard,heroes){
    const mul=rankOf(rep).cur.mul;
    const mx=Math.max(1,...((heroes||[]).map(h=>h.lvl||1)));
    if(mx<=2){
      const a=mkOrder(1,firstBoard?TIERS[1].pool[0]:pick(TIERS[1].pool),mul,1);
      const rest=TIERS[1].pool.filter(x=>x.scnId!==a.scnId);
      return[a,mkOrder(1,pick(rest),mul,2),mkOrder(2,pick(TIERS[2].pool),mul)];
    }
    return[mkOrder(1,pick(TIERS[1].pool),mul),mkOrder(2,pick(TIERS[2].pool),mul),mkOrder(3,pick(TIERS[3].pool),mul)];
  }
  // t265: мягкая миграция старых заказов (без tier/minLvl/maxLvl)
  function migrateOrder(o){
    if(!o||o.tier&&o.minLvl&&o.maxLvl)return o;
    const t=TIERS[Math.min(3,Math.max(1,o.tier||o.stars||1))];
    o.tier=t.tier;o.stars=t.tier;o.tierN=t.n;o.minLvl=t.minLvl;o.maxLvl=t.maxLvl;
    if(!o.depth)o.depth=t.depth[0];
    return o;
  }

  function defaultState(){
    const heroes=[];
    for(let i=0;i<8;i++)heroes.push({id:i,xp:0,lvl:1,ups:[],injured:false,eq:{weapon:null,armor:null,amulet:null}});
    return{
      v:1,gold:50,rep:0,runs:0,wins:0,
      party:[0,2],selectedOrder:0,shopHero:0,
      heroes,bag:[],
      cons:{potion:0,medkit:0,haste:0,lockpick:0,luck:0},
      orders:genOrders(0,true,heroes)
    };
  }

  let TV=null,TAB='orders',OPEN_RES=null;

  function load(){
    if(TV)return TV;
    try{
      const raw=localStorage.getItem(KEY);
      if(raw){
        const v=JSON.parse(raw);
        if(v&&v.v===1&&Array.isArray(v.heroes)&&v.heroes.length===8){
          if(!Array.isArray(v.party))v.party=[0];
          if(!Array.isArray(v.bag))v.bag=[];
          if(!v.cons)v.cons={potion:0,medkit:0,haste:0,lockpick:0,luck:0};
          if(!Array.isArray(v.orders)||v.orders.length!==3)v.orders=genOrders(v.rep||0,true,v.heroes);
          v.orders.forEach(migrateOrder);   // t265
          if(typeof v.selectedOrder!=='number'||v.selectedOrder<0||v.selectedOrder>2)v.selectedOrder=0;
          if(typeof v.shopHero!=='number'||v.shopHero<0||v.shopHero>7)v.shopHero=v.party[0]||0;
          TV=v;return TV;
        }
      }
    }catch(e){}
    TV=defaultState();save();return TV;
  }

  function save(){
    if(!TV)return;
    try{localStorage.setItem(KEY,JSON.stringify(TV));}catch(e){}
  }

  function heroBonuses(h){
    const st={str:0,dex:0,int:0,spi:0};let hp=0,cdRed=0;
    for(const u of (h.ups||[])){
      if(u==='str'||u==='dex'||u==='int'||u==='spi')st[u]++;
      else if(u==='hp')hp++;
      else if(u==='cd')cdRed++;
    }
    for(const slot of ['weapon','armor','amulet']){
      const it=h.eq&&h.eq[slot]?gearById(h.eq[slot]):null;
      if(!it||!it.b)continue;
      for(const k of ['str','dex','int','spi'])if(it.b[k])st[k]+=it.b[k];
      if(it.b.hp)hp+=it.b.hp;
    }
    const maxHp=Math.max(1,(typeof MAXHP!=='undefined'?MAXHP:3)+hp-(h.injured?1:0));
    const baseHp=(typeof MAXHP!=='undefined'?MAXHP:3)+hp;
    return{st,hp,hpBonus:hp-(h.injured?1:0),cdRed,maxHp,baseHp};
  }

  function canLvlUp(h){
    return h.lvl<5&&h.xp>=XP_LVL[h.lvl];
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
        <button type="button" role="tab" class="${TAB==='orders'?'on':''}" data-tab="orders">📜 Заказы</button>
        <button type="button" role="tab" class="${TAB==='party'?'on':''}" data-tab="party">⚔ Отряд <em>${tv.party.length}/4</em>${tv.heroes.some(canLvlUp)?'<i class="tvdot"></i>':''}</button>
        <button type="button" role="tab" class="${TAB==='shop'?'on':''}" data-tab="shop">🛒 Лавка</button>
      </div>
    </div>`;

    let body='';
    if(TAB==='orders')body=paintOrders(tv);
    else if(TAB==='party')body=paintParty(tv);
    else body=paintShop(tv);

    const ord=tv.orders[tv.selectedOrder];
    const canGo=!!(ord&&tv.party.length>=1&&tv.party.length<=4);
    const foot=TAB==='orders'?`<div class="tvfoot">
      ${ord?modBadges(ord,tv).h:''}
      <div class="tvfinfo">${ord?`${'★'.repeat(ord.tier||ord.stars)} <b>${esc(ord.n)}</b>`:'Выберите заказ'} · отряд: ${tv.party.map(i=>esc(HERO_CLASSES[i].cls)).join(', ')||'не выбран'}</div>
      <button type="button" class="primary tvgo" data-a="go" ${canGo?'':'disabled'}>В поход (${tv.party.length}/4)</button>
    </div>`:'';

    root.innerHTML=`<div class="tvin">${head}<div class="tvbody">${body}</div>${foot}<div class="tvpop" id="tvPop" hidden></div></div>`;
  }

  function modBadges(o,tv){
    const lv=tv.party.map(i=>tv.heroes[i].lvl),m=orderMods(o,lv);let h='';
    if(m.over)h+=`<div class="tvpen">Перекачан: золото −${Math.round((1-m.goldMul)*100)}%, опыт у сильных −${m.maxXpPen}%</div>`;
    if(m.under.length)h+=`<div class="tvdanger">⚠ Опасно: герои ниже ур. ${o.minLvl}</div>`;
    return{h,m};
  }
  function paintOrders(tv){
    const consCount=Object.values(tv.cons||{}).reduce((a,b)=>a+(b||0),0);
    const cards=tv.orders.map((o,idx)=>{
      const on=tv.selectedOrder===idx;
      const diffCls=o.tier===1?'d1':o.tier===2?'d2':'d3';
      const mb=on?modBadges(o,tv):{h:'',m:{goldMul:1,over:0}};
      const g=Math.round(o.gold*mb.m.goldMul);
      return `<button type="button" class="tvord t${o.tier} ${on?'on':''}" data-ord="${idx}">
        <div class="tvordtop">
          <span class="tvstars ${diffCls}">${'★'.repeat(o.tier)} ${esc(o.tierN||'')}</span>
          <span class="tvdepth">Рек. ур. ${o.minLvl}–${o.maxLvl} · Глубина ${o.depth}</span>
        </div>
        <div class="tvordname">${esc(o.n)}</div>
        <div class="tvordgoal">${esc(o.goal)}</div>
        <div class="tvordrew">
          <span>🪙 ${mb.m.over?`<s>+${o.gold}</s> +${g}`:`+${o.gold}`} золота</span>
          <span>⭐ +${o.xp} опыта</span>
          <span>🏅 +${mb.m.over?Math.round(o.rep*mb.m.goldMul):o.rep} реп.</span>
        </div>${mb.h}
      </button>`;
    }).join('');
    return `<div class="tvsec">Доска заказов · выберите контракт</div>
      <div class="tvords">${cards}</div>
      <div class="tvnote">${consCount?`🎒 Расходников на поход: <b>${consCount}</b> (раздаются отряду на старте).`:'💡 Перед походом можно выбрать героев в «Отряде» и докупить припасы в «Лавке».'}</div>`;
  }

  function paintParty(tv){
    const cards=tv.heroes.map(h=>{
      const c=HERO_CLASSES[h.id],b=heroBonuses(h),inP=tv.party.includes(h.id);
      const lvlReady=canLvlUp(h);
      const nextXp=h.lvl<5?XP_LVL[h.lvl]:null;
      const curXpBase=XP_LVL[h.lvl-1]||0;
      const xpPct=nextXp?Math.min(100,Math.max(0,Math.round(((h.xp-curXpBase)/(nextXp-curXpBase))*100))):100;
      const stHtml=['str','dex','int','spi'].map(k=>{
        const v=(c.st[k]||0)+(b.st[k]||0);
        return `<span class="${b.st[k]>0?'up':''}">${STATS[k].s} <b>${fmtStat(v)}</b></span>`;
      }).join('');
      const cdNow=Math.max(2,baseSkillCd(h.id)-b.cdRed);
      const eqHtml=['weapon','armor','amulet'].map(sl=>{
        const id=h.eq&&h.eq[sl],it=id?gearById(id):null;
        return it?`<span class="tveq on" data-unequip="${h.id}:${sl}" title="Снять в склад">${it.ic} ${esc(it.n)} <b>✕</b></span>`
          :`<span class="tveq">${SLOT_N[sl]}: —</span>`;
      }).join('');
      return `<div class="tvhero ${inP?'in':''} ${lvlReady?'lvlup':''}">
        <div class="tvhrow">
          <img class="tvhpic" src="${PORTRAITS[h.id]}" alt="">
          <div class="tvhinfo">
            <div class="tvhnm"><b>${esc(c.cls)}</b><span class="tvlvl">Ур. ${h.lvl}${h.lvl>=5?' ★':''}</span>${h.injured?'<span class="tvinj">🩹 −1 ♥</span>':''}</div>
            <div class="tvhhp">♥ ${b.maxHp}${h.injured?` <small>(без травмы ${b.baseHp})</small>`:''} · КД умения ${cdNow}</div>
            <div class="tvxpbar"><i style="width:${xpPct}%"></i></div>
            <div class="tvxptxt">${nextXp?`Опыт ${h.xp}/${nextXp}`:`Макс. уровень (${h.xp} XP)`}</div>
          </div>
          <button type="button" class="tvpick ${inP?'on':''}" data-pick="${h.id}" aria-label="${inP?'Убрать из отряда':'Взять в отряд'}">${inP?'✓ В отряде':'+ В отряд'}</button>
        </div>
        <div class="tvhstats">${stHtml}</div>
        <div class="tvheq">${eqHtml}</div>
        <div class="tvhbtns">
          ${lvlReady?`<button type="button" class="tvupbtn" data-lvl="${h.id}">⬆ Уровень!</button>`:''}
          ${h.injured?`<button type="button" class="tvhealbtn" data-heal="${h.id}" ${tv.gold<HEAL_COST?'disabled':''}>🩹 Лечить (${HEAL_COST} 🪙)</button>`:''}
        </div>
      </div>`;
    }).join('');
    const bagHtml=tv.bag.length?`<div class="tvsec">Склад снаряжения (можно надеть или продать)</div>
      <div class="tvbag">${tv.bag.map((id,idx)=>{const it=gearById(id);if(!it)return'';
        return `<div class="tvbagit"><span>${it.ic} <b>${esc(it.n)}</b> <small>(${SLOT_N[it.slot]} · ${esc(it.d)})</small></span>
          <div><button type="button" data-bageq="${idx}">Надеть</button><button type="button" class="sell" data-bagsell="${idx}">+${Math.floor(it.cost/2)} 🪙</button></div></div>`;
      }).join('')}</div>`:'';
    return `<div class="tvsec">Активный отряд: ${tv.party.length} из 4 · отдыхающие герои лечат травмы</div>
      <div class="tvheroes">${cards}</div>${bagHtml}`;
  }

  function paintShop(tv){
    const rk=rankOf(tv.rep).cur.r;
    const sh=tv.heroes[tv.shopHero]||tv.heroes[0];
    const heroStrip=tv.heroes.map(h=>{
      const on=h.id===sh.id,inP=tv.party.includes(h.id);
      return `<button type="button" class="tvsh ${on?'on':''} ${inP?'inp':''}" data-sh="${h.id}" title="${esc(HERO_CLASSES[h.id].cls)}">
        <img src="${PORTRAITS[h.id]}" alt=""><span>${esc(HERO_CLASSES[h.id].cls.slice(0,6))}</span>
      </button>`;
    }).join('');
    const consHtml=CONS.map(it=>{
      const lock=it.rank>rk,cnt=(tv.cons&&tv.cons[it.id])||0;
      return `<div class="tvitem ${lock?'lock':''}">
        <div class="tvitic">${it.ic}</div>
        <div class="tvitinf"><b>${esc(it.n)}</b>${cnt?` <em>в сумке: ${cnt}</em>`:''}<small>${esc(it.d)}</small></div>
        <button type="button" class="tvbuy" data-buyc="${it.id}" ${lock||tv.gold<it.cost?'disabled':''}>${lock?`Ранг ${it.rank}`:`${it.cost} 🪙`}</button>
      </div>`;
    }).join('');
    const gearHtml=GEAR.map(it=>{
      const lock=it.rank>rk;
      const curId=sh.eq&&sh.eq[it.slot],same=curId===it.id;
      return `<div class="tvitem ${lock?'lock':''}">
        <div class="tvitic">${it.ic}</div>
        <div class="tvitinf"><b>${esc(it.n)}</b> <em>${SLOT_N[it.slot]}</em><small>${esc(it.d)}${same?' · уже надето':''}</small></div>
        <button type="button" class="tvbuy" data-buyg="${it.id}" ${lock||same||tv.gold<it.cost?'disabled':''}>${lock?`Ранг ${it.rank}`:same?'Надето':`${it.cost} 🪙`}</button>
      </div>`;
    }).join('');
    return `<div class="tvsec">Расходники на следующий поход (раздаются отряду)</div>
      <div class="tvlist">${consHtml}</div>
      <div class="tvsec">Постоянное снаряжение · кому надеть: <b>${esc(HERO_CLASSES[sh.id].cls)}</b></div>
      <div class="tvshstrip">${heroStrip}</div>
      <div class="tvlist">${gearHtml}</div>`;
  }

  function showPop(html){
    const p=document.getElementById('tvPop');if(!p)return;
    p.innerHTML=`<div class="tvpopbox frame">${html}</div>`;
    p.hidden=false;
  }
  function hidePop(){const p=document.getElementById('tvPop');if(p){p.hidden=true;p.innerHTML='';}}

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

  function openBagEqPop(bagIdx){
    const tv=load(),id=tv.bag[bagIdx],it=gearById(id);if(!it)return;
    showPop(`<div class="tvpoptit">${it.ic} ${esc(it.n)}</div>
      <div class="tvpopsub">Кому надеть в слот «${SLOT_N[it.slot]}» (${esc(it.d)})?</div>
      <div class="tvpopbtns">${tv.heroes.map(h=>`<button type="button" class="tvupopt" data-doeq="${bagIdx}:${h.id}"><b>${esc(HERO_CLASSES[h.id].cls)}</b><small>${h.eq[it.slot]?`сейчас: ${esc(gearById(h.eq[it.slot]).n)}`:'слот свободен'}</small></button>`).join('')}</div>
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
      const b=e.target.closest('button, .tveq.on');if(!b)return;
      const tv=load();
      if(b.dataset.pop==='close'){hidePop();return;}
      if(b.dataset.pop==='doreset'){TV=defaultState();save();hidePop();TAB='orders';paint();toast('Кампания Таверны сброшена.',2200);return;}
      if(b.dataset.up){
        const [hid,k]=b.dataset.up.split(':'),h=tv.heroes[+hid];
        if(h&&canLvlUp(h)){
          if(k==='cd'&&!canTakeCdUp(h))return;
          h.lvl++;h.ups.push(k);save();hidePop();paint();
          if(typeof sfx==='function')sfx('success');
          toast(`${HERO_CLASSES[h.id].cls} достиг уровня ${h.lvl}!`,2200);
        }
        return;
      }
      if(b.dataset.doeq){
        const [bi,hid]=b.dataset.doeq.split(':').map(Number);
        const id=tv.bag[bi],it=gearById(id),h=tv.heroes[hid];
        if(it&&h){
          tv.bag.splice(bi,1);
          const prev=h.eq[it.slot];if(prev)tv.bag.push(prev);
          h.eq[it.slot]=it.id;save();hidePop();paint();
          toast(`${HERO_CLASSES[h.id].cls} надевает: ${it.n}.`,2000);
        }
        return;
      }
      if(b.dataset.tab){TAB=b.dataset.tab;paint();return;}
      if(b.dataset.ord!=null){tv.selectedOrder=+b.dataset.ord;save();paint();return;}
      if(b.dataset.pick!=null){
        const id=+b.dataset.pick,i=tv.party.indexOf(id);
        if(i>=0){tv.party.splice(i,1);}
        else if(tv.party.length<4){tv.party.push(id);}
        else{toast('В отряде уже максимум — 4 героя.',2000);return;}
        save();paint();return;
      }
      if(b.dataset.lvl!=null){openLvlPop(+b.dataset.lvl);return;}
      if(b.dataset.heal!=null){
        const h=tv.heroes[+b.dataset.heal];
        if(h&&h.injured&&tv.gold>=HEAL_COST){
          tv.gold-=HEAL_COST;h.injured=false;save();paint();
          if(typeof sfx==='function')sfx('potion');
          toast(`${HERO_CLASSES[h.id].cls} вылечен!`,2000);
        }
        return;
      }
      if(b.dataset.unequip){
        const [hid,sl]=b.dataset.unequip.split(':'),h=tv.heroes[+hid];
        if(h&&h.eq[sl]){tv.bag.push(h.eq[sl]);h.eq[sl]=null;save();paint();toast('Предмет убран на склад.',1800);}
        return;
      }
      if(b.dataset.bageq!=null){openBagEqPop(+b.dataset.bageq);return;}
      if(b.dataset.bagsell!=null){
        const idx=+b.dataset.bagsell,id=tv.bag[idx],it=gearById(id);
        if(it){const p=Math.floor(it.cost/2);tv.bag.splice(idx,1);tv.gold+=p;save();paint();toast(`Продано: ${it.n} (+${p} 🪙).`,2000);}
        return;
      }
      if(b.dataset.sh!=null){tv.shopHero=+b.dataset.sh;save();paint();return;}
      if(b.dataset.buyc){
        const it=consById(b.dataset.buyc),rk=rankOf(tv.rep).cur.r;
        if(it&&it.rank<=rk&&tv.gold>=it.cost){
          tv.gold-=it.cost;tv.cons[it.id]=(tv.cons[it.id]||0)+1;save();paint();
          if(typeof sfx==='function')sfx('gold');
          toast(`Куплено: ${it.n} (на следующий поход).`,2000);
        }
        return;
      }
      if(b.dataset.buyg){
        const it=gearById(b.dataset.buyg),rk=rankOf(tv.rep).cur.r,h=tv.heroes[tv.shopHero]||tv.heroes[0];
        if(it&&it.rank<=rk&&tv.gold>=it.cost&&h&&h.eq[it.slot]!==it.id){
          tv.gold-=it.cost;
          const prev=h.eq[it.slot];if(prev)tv.bag.push(prev);
          h.eq[it.slot]=it.id;save();paint();
          if(typeof sfx==='function')sfx('gold');
          toast(`${HERO_CLASSES[h.id].cls} получает: ${it.n}!`,2200);
        }
        return;
      }
      if(b.dataset.a==='reset'){openResetPop();return;}
      if(b.dataset.a==='menu'){close(null);return;}
      if(b.dataset.a==='go'){
        const ord=tv.orders[tv.selectedOrder];
        if(!ord||!tv.party.length)return;
        const und=tv.party.filter(i=>tv.heroes[i].lvl<ord.minLvl);
        if(und.length&&!b.dataset.force){showPop(`<div class="tvpoptit">⚠ Опасный заказ</div>
          <div class="tvpopsub">«${esc(ord.n)}» рассчитан на ур. ${ord.minLvl}–${ord.maxLvl}, глубина ${ord.depth}. Ниже уровня: ${und.map(i=>esc(HERO_CLASSES[i].cls)+' ('+tv.heroes[i].lvl+')').join(', ')}. Отряд может погибнуть.</div>
          <div class="tvpoprow"><button type="button" class="tvpopx" data-pop="close">Отмена</button><button type="button" class="danger" data-a="go" data-force="1">Всё равно идти</button></div>`);return;}
        hidePop();close({order:ord,party:tv.party.slice()});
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
    const cons={...tv.cons};
    tv.cons={potion:0,medkit:0,haste:0,lockpick:0,luck:0};
    save();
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
        depth:run.order.depth||1,
        partyIds:run.party.slice(),
        lvls:run.party.map(h=>(tv.heroes[h]||{}).lvl||1),
        cons
      }
    });
  }

  function applyHeroBonuses(){
    if(!S||!S.tavern)return;
    const tv=load();
    const cons=S.tavern.cons||{};
    S.players.forEach(q=>{
      const h=tv.heroes[q.portrait];if(!h)return;
      const b=heroBonuses(h);
      q.stBonus={...b.st};
      q.hpBonus=b.hpBonus;
      q.cdRed=b.cdRed;
      q.hp=maxHP(q);
    });
    // распределяем купленные расходники по героям отряда по кругу
    const give=(n,fn)=>{for(let i=0;i<(n||0);i++)fn(S.players[i%S.players.length]);};
    give(cons.potion,q=>{q.potions=(q.potions||0)+1;});
    give(cons.medkit,q=>{q.medkit=(q.medkit||0)+MK_CH;});
    give(cons.haste,q=>{q.hasteP=(q.hasteP||0)+1;});
    give(cons.lockpick,q=>{q.lockpick=(q.lockpick||0)+1;});
    give(cons.luck,q=>{q.luck=(q.luck||0)+3;});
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
    const goldTreas=win?treasure:Math.floor(treasure*0.5);
    const goldTotal=goldOrder+goldTreas;
    const xpGain=win?ord.xp:Math.floor(ord.xp*0.3);
    const repGain=win?Math.round(ord.rep*mods.goldMul):0;
    const oldRank=rankOf(tv.rep).cur.r;

    tv.gold+=goldTotal;tv.rep+=repGain;tv.runs=(tv.runs||0)+1;if(win)tv.wins=(tv.wins||0)+1;
    const newRank=rankOf(tv.rep).cur.r;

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
    tv.orders=genOrders(tv.rep,false,tv.heroes);
    tv.selectedOrder=0;
    save();

    if(typeof sfx==='function')sfx(win?'success':'allLose');
    const rk=rankOf(tv.rep);
    const lines=[
      `<div class="tvsumrow"><span>${win?'Награда за заказ':'Награда за заказ (провал)'}${win&&mods.goldMul<1?` <em class="tvpenm">перекач −${Math.round((1-mods.goldMul)*100)}%</em>`:''}</span><b>+${goldOrder} 🪙</b></div>`,
      `<div class="tvsumrow"><span>Сокровища из подземелья${win?'':' (50%)'}</span><b>+${goldTreas} 🪙</b></div>`,
      `<div class="tvsumrow tot"><span>Итого золота</span><b>+${goldTotal} 🪙</b></div>`,
      `<div class="tvsumnote">Опыт по героям${win?'':' (30%)'}:</div>`,...perHero,
      `<div class="tvsumrow"><span>Ранг гильдии</span><b>${rk.cur.r} · ${esc(rk.cur.n)}${repGain?` (+${repGain})`:''}</b></div>`
    ];
    if(newRank>oldRank)lines.push(`<p class="tvsumnote good">🎉 Новый ранг гильдии: ${newRank}! В Лавке открылись новые товары.</p>`);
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
    reset:()=>{TV=defaultState();save();paint();},
    heroBonuses,
    rollOrders:()=>{const tv=load();tv.orders=genOrders(tv.rep,false,tv.heroes);tv.selectedOrder=0;save();paint();return tv.orders;},   // t265
    orderMods,TIERS,
    canLvlUp,
    XP_LVL,
    CONS,
    GEAR
  };
})();
