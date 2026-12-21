// Запуск и «Новая игра»: главное меню → (арена: правила → тип партии) → настройка. «Назад» в настройке возвращает к типу партии.
async function askNames(){
  playMusic('intro');
  for(;;){
    const m=window.tavernJump?'tavern':campJump?'camp':lessonJump?'lessons':await mainMenu(arenaPartyJump?'party':arenaJump?'arena':'');window.tavernJump=false;campJump=false;lessonJump=false;arenaJump=false;arenaPartyJump=false;
    if(m==='resume')return{mode:'resume'};
    if(m==='train')return{mode:'train'};
    if(m==='camp'){const id=await campaignMenu();if(id)return{mode:'mission',id};continue;}
    if(m==='lessons'){const id=await lessonMenu();if(id)return{mode:'lesson',id};continue;}
    if(m==='tavern'){if(window.TAVERN){const run=await TAVERN.open();if(run)return{mode:'tavern',run};}continue;}   // t260: режим «Таверна»
    // DARKNESS:BEGIN «Время тьмы» (t154): своя настройка отряда; «← Назад» — в главное меню
    if(m==='darkness'){if(window.DARK&&DARK.on){const r=await DARK.setup();if(r)return{mode:'darkness',cfg:r};}continue;}
    // DARKNESS:END
    const cfg=await setupGame(m,m==='descent'?null:arenaRules);
    if(cfg)return cfg;
    if(m!=='descent'){arenaJump=true;arenaPartyJump=true;}   // «← Назад» из настройки — к выбору типа партии (правила уже выбраны)
  }
}
async function setupGame(startMode,presetRules){
  let saved=SEATS.map(x=>''),count=4,mapSize='small',port=DEF_PORTRAIT.slice(),mode='hot',cpuN=1,code='',rules='free';
  try{const v=JSON.parse(localStorage.getItem('dragon-setup')||'null');
    if(v&&Array.isArray(v.names)&&v.names.length===4)saved=v.names;if(v&&[2,3,4].includes(v.count))count=v.count;if(v&&v.count==='cpu')mode='cpu';
    if(v&&MAP_SIZES[v.map])mapSize=v.map;if(v&&Array.isArray(v.portraits)&&v.portraits.length===4&&v.portraits.every(x=>x>=0&&x<PORTRAITS.length))port=v.portraits;
    if(v&&MODES.some(m=>m[0]===v.mode))mode=v.mode;if(v&&[1,2,3].includes(v.cpuN))cpuN=v.cpuN;if(v&&RULES_SET[v.rules])rules=v.rules;}catch(e){}
  if(presetRules&&RULES_SET[presetRules]&&presetRules!=='descent')rules=presetRules;
  const coop=startMode==='descent';
  if(coop){mode=mode==='net'?'net':'hot';rules='descent';mapSize='small';if(count<1)count=1;}else if(rules==='descent')rules='free';
  if(startMode&&!coop)mode=startMode;
  const MT=coop?['Спуск','Отряд из 1–4 героев · ходите по очереди']:{cpu:['Против ИИ','Ты и 1–3 соперника-компьютера'],hot:['На одном устройстве','2–4 игрока передают телефон по очереди'],net:['Игра по сети','У каждого свой телефон']}[mode];
  const field=i=>`<div class="nm" data-seat="${i}" style="--pc:var(${SEATS[i].color})">
    <button type="button" class="pt" id="pt${i}" aria-label="Выбрать портрет"><img alt="" src="${PORTRAITS[port[i]]}"></button>
    <span class="nmside" id="side${i}">${SEATS[i].side}</span><input id="nm${i}" aria-label="Имя героя: ${SEATS[i].side}" maxlength="14" autocomplete="off" placeholder="${SEATS[i].def}" value="${esc(saved[i]||'')}"></div>
    <div class="pk" id="pk${i}" data-seat="${i}" hidden>${PORTRAITS.map((src,k)=>`<button type="button" data-k="${k}" aria-label="Портрет ${k+1}"><img alt="" src="${src}"></button>`).join('')}</div>`;
  const pr=modal({local:true,icon:'🐉',tone:'gold',title:MT[0],sub:MT[1],
    html:`<div class="cnt modes" role="group" aria-label="Режим игры" hidden><span>Режим</span>${MODES.map(([k,t,d])=>`<button type="button" data-mode="${k}">${t}<small>${d}</small></button>`).join('')}</div>
      <div class="cnt hot" role="group" aria-label="Число игроков"><span>${coop?'Героев в отряде':'Игроков'}</span>${(coop?[1,2,3,4]:[2,3,4]).map(n=>`<button type="button" data-n="${n}">${n}</button>`).join('')}</div>
      <div class="cnt cpus" role="group" aria-label="Соперники-компьютеры"><span>Соперников-ИИ</span>${[1,2,3].map(n=>`<button type="button" data-c="${n}">${n}</button>`).join('')}</div>
      <div class="cpuhint" id="cpuhint" hidden></div>
      <div class="cnt maps" role="group" aria-label="Размер карты"><span>Карта</span>${[['large','Большая','41×41'],['medium','Средняя','31×31'],['small','Малая','21×21']].map(([k,t,d])=>`<button type="button" data-map="${k}">${t}<small>${d}</small></button>`).join('')}</div>
      <div class="cnt rules" role="group" aria-label="Правила партии"><span>Правила</span>${Object.entries(RULES_SET).filter(([k])=>k!=='descent').map(([k,x])=>`<button type="button" data-rules="${k}">${x.t}<small>${x.d}</small></button>`).join('')}</div>
      <div class="nms">${SEATS.map((x,i)=>field(i)).join('')}
        <div class="nm code" id="joinrow" hidden><span class="nmside">Код</span><input id="joincode" aria-label="Код комнаты" maxlength="4" autocomplete="off" inputmode="numeric" pattern="[0-9]*" placeholder="Код комнаты друга" value=""></div></div>`,
    buttons:[{label:'В подземелье',cls:'primary',value:'go'},{label:'Открытые комнаты',cls:'primary',value:'browse'},{label:'Создать комнату',value:'create'},{label:'Войти по коду',value:'join'},{label:'← Назад',cls:'mback',value:'back'}],noFocus:true});
  const btn=v=>document.querySelector(`#mbtns button[data-v="${v}"]`);
  const shown=()=>[...document.querySelectorAll('.nm[data-seat]')].filter(l=>!l.hidden).map(l=>+l.dataset.seat);
  const refresh=()=>{
    document.querySelectorAll('.modes button').forEach(b=>{b.classList.toggle('on',b.dataset.mode===mode);if(coop)b.hidden=b.dataset.mode==='cpu';});
    if(coop)document.querySelector('.cnt.modes').hidden=false;
    document.querySelectorAll('.hot button').forEach(b=>b.classList.toggle('on',+b.dataset.n===count));
    document.querySelectorAll('.cpus button').forEach(b=>b.classList.toggle('on',+b.dataset.c===cpuN));
    document.querySelector('.cnt.hot').hidden=mode!=='hot';
    document.querySelector('.cnt.cpus').hidden=mode!=='cpu';
    document.querySelector('.cnt.maps').hidden=mode==='net'||coop;
    document.querySelector('.cnt.rules').hidden=true;   // правила арены выбираются до этого окна; в «Спуске» их тоже нет
    document.querySelectorAll('.rules button').forEach(b=>b.classList.toggle('on',b.dataset.rules===rules));
    const show=mode==='hot'?SEATS_FOR[count]:[0];
    document.querySelectorAll('.nm[data-seat]').forEach(l=>{l.hidden=!show.includes(+l.dataset.seat);});
    uniqPorts(show);   // два героя с одним портретом не выйдут: у открывшегося места занятый портрет меняется на свободный
    $('side0').textContent=mode==='hot'?SEATS[0].side:'Ты';
    $('joinrow').hidden=mode!=='net';
    document.querySelectorAll('.pk').forEach(x=>x.hidden=true);
    const h=$('cpuhint');h.hidden=mode==='hot'&&!coop;
    h.textContent=coop?'Кооператив: найдите лестницу вниз — встал на неё один, спускается весь отряд. Павшие встают в строй на следующем уровне. Чем глубже, тем злее монстры.':mode==='cpu'?`Ты играешь за Юг. ${cpuN===1?'С севера идёт компьютер.':`Против тебя ${cpuN} компьютера.`}`:
      'Выбери открытую комнату из списка, создай свою или войди по коду друга. Каждый играет на своём телефоне.';
    btn('go').hidden=mode==='net';btn('browse').hidden=mode!=='net';btn('create').hidden=mode!=='net';btn('join').hidden=mode!=='net';
    paintPorts();};
  document.querySelectorAll('.modes button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;refresh();});
  document.querySelectorAll('.hot button').forEach(b=>b.onclick=()=>{count=+b.dataset.n;refresh();});
  document.querySelectorAll('.cpus button').forEach(b=>b.onclick=()=>{cpuN=+b.dataset.c;refresh();});
  document.querySelectorAll('.rules button').forEach(b=>b.onclick=()=>{rules=b.dataset.rules;refresh();});
  // одинаковых героев в отряде нет: у места с повтором — первый свободный портрет
  const uniqPorts=list=>{const used=new Set();list.forEach(i=>{if(used.has(port[i])){const k=PORTRAITS.findIndex((x,k)=>!used.has(k)&&!list.some(j=>port[j]===k));if(k>=0)port[i]=k;}used.add(port[i]);});};
  // выбор портрета: нажми на портрет — откроется ряд из 8; занятый другим героем меняется местами
  const paintPorts=()=>{for(let i=0;i<4;i++){$('pt'+i).querySelector('img').src=PORTRAITS[port[i]];
    $('pk'+i).querySelectorAll('button').forEach(b=>{const k=+b.dataset.k;b.classList.toggle('on',k===port[i]);b.classList.toggle('taken',k!==port[i]&&shown().some(j=>j!==i&&port[j]===k));});}};
  for(let i=0;i<4;i++){
    // fx3: выбор героя — отдельный экран (арка, пламя, 3D-модель, ряд лиц); правила прежние: занятый другим местом герой меняется местами
    $('pt'+i).onclick=async()=>{
      const k=await pickHero({current:port[i],seat:i,swap:true,taken:()=>shown().filter(j=>j!==i).map(j=>port[j]),takenBy:k=>{const j=shown().find(j=>j!==i&&port[j]===k);return j==null?'':SEATS[j].side;}});
      if(k==null)return;
      const j=shown().find(j=>j!==i&&port[j]===k);
      if(j!=null)port[j]=port[i];port[i]=k;paintPorts();};
  }
  const setMap=m=>{mapSize=m;document.querySelectorAll('.maps button').forEach(b=>b.classList.toggle('on',b.dataset.map===m));};
  document.querySelectorAll('.maps button').forEach(b=>b.onclick=()=>setMap(b.dataset.map));
  setMap(mapSize);refresh();
  $('joincode').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,4);};
  // «Войти по коду» без кода — подсказать и не закрывать окно
  btn('join').onclick=(f=>()=>{const c=$('joincode').value.trim();if(c.length!==4){$('joincode').focus();$('joinrow').classList.add('shake');setTimeout(()=>$('joinrow').classList.remove('shake'),500);return;}f();})(MODAL.acts[3]);
  const v=await pr;
  if(v==='back'||v==null)return null;
  const all=SEATS.map((x,i)=>($('nm'+i).value||'').trim().replace(/\s+/g,' ').slice(0,14));
  code=$('joincode').value.trim();
  if(!coop)try{localStorage.setItem('dragon-setup',JSON.stringify({names:all,count,map:mapSize,portraits:port,mode,cpuN,rules}));}catch(e){}
  if(mode==='net')return{mode,rules:coop?'descent':rules,action:v==='join'?'join':v==='browse'?'browse':'create',code,name:all[0]||'Герой',portrait:port[0]};
  if(mode==='cpu'){
    const seats=SEATS_FOR[1+cpuN],free=shuffle(PORTRAITS.map((x,k)=>k).filter(k=>k!==port[0])),cn=cpuNames(free.slice(0,cpuN));
    return{mode,map:mapSize,rules,players:seats.map((seat,k)=>k===0?{seat,name:CPU_NAMES.includes(all[0])?all[0]+' 2':(all[0]||SEATS[0].def),portrait:port[0]}:{seat,name:cn[k-1],cpu:true,portrait:free[k-1]})};
  }
  const used=new Set();uniqPorts(SEATS_FOR[count]);
  return{mode,map:mapSize,rules,players:SEATS_FOR[count].map(i=>{
    let n=all[i]||SEATS[i].def;let k=2,base=n;while(used.has(n))n=`${base} ${k++}`;used.add(n);return{seat:i,name:n,portrait:port[i]};})};
}
// Главное меню: логотип, название, слоган, режимы игры, «Продолжить» (если есть сохранённая партия)
let arenaJump=false,arenaPartyJump=false,arenaRules=null;   // возврат в правила / тип партии; выбранные правила арены
function mainMenu(startSub){
  return new Promise(res=>{
    const el=$('mainmenu'),st=loadSave();
    document.body.classList.remove('ai-turn');   // t114: в меню серых рамок/кнопок хода ИИ не бывает
    const desc={cpu:'Ты против 1–3 компьютеров',hot:'2–4 игрока по очереди',net:'Каждый на своём телефоне'};
    const ico={cpu:'⚔',hot:'⛨',net:'⚑'};
    let sub=startSub||'';   // '' — главный экран, 'play' — куда идти, 'arena' — правила арены, 'party' — тип партии
    if(!arenaRules||!RULES_SET[arenaRules]||arenaRules==='descent'){
      try{const v=JSON.parse(localStorage.getItem('dragon-setup')||'null');if(v&&RULES_SET[v.rules]&&v.rules!=='descent')arenaRules=v.rules;}catch(e){}
      if(!arenaRules||!RULES_SET[arenaRules]||arenaRules==='descent')arenaRules='free';
    }
    // телефон вертикально: название, слоган и заголовок подменю — стопкой над аркой; подгоняем масштаб под высоту зоны пламени над аркой
    const fitSub=()=>{
      const mm=el.querySelector('.mmin');if(!mm)return;
      const clear=()=>{el.classList.remove('mmnosl','mmnosd');['--mmk','--yt','--ys','--yh'].forEach(v=>el.style.removeProperty(v));};
      const ph=matchMedia('(orientation:portrait) and (max-width:600px)').matches;
      if(!el.classList.contains('mmsub')||!ph||el.hidden){clear();return;}
      const t=mm.querySelector('.mmtitle'),s=mm.querySelector('.mmslogan'),h=mm.querySelector('.mmhead');if(!t||!s||!h)return;
      clear();
      const tt=parseFloat(getComputedStyle(mm).getPropertyValue('--tt'))||104,top=mm.getBoundingClientRect().top,GAP=2,EDGE=8;
      const lay=k=>{el.style.setProperty('--mmk',k);const ht=t.offsetHeight,hs=s.offsetHeight,hh=h.offsetHeight,hy=tt-GAP-hh,sy=el.classList.contains('mmnosl')?hy:hy-hs,ty=sy-ht;return {hy,sy,ty};};
      let k=1,p=lay(1);
      while(p.ty<EDGE-top&&k>.72){k=Math.max(.72,+(k-.05).toFixed(2));p=lay(k);}
      if(p.ty<EDGE-top){el.classList.add('mmnosd');p=lay(k);}   // всё равно тесно: сначала прячем описание правил,
      if(p.ty<EDGE-top){el.classList.add('mmnosl');p=lay(k);}   // затем слоган
      el.style.setProperty('--yh',p.hy+'px');el.style.setProperty('--ys',p.sy+'px');el.style.setProperty('--yt',p.ty+'px');
      requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));   // огонь меню перерисует затемнение под текстом
    };
    const paint=()=>{
      const fresh=!tutDone();   // новичок: обучение — первой и главной кнопкой
      const cs=campStars(),cTot=CAMP_ACT.length*3,camp=campLoad();
      const ruleBtn=([k,x])=>`<button type="button" class="${k===arenaRules?'primary':''}" data-m="rule" data-rules="${k}"><span><b>${x.t}</b><small>${x.d}</small></span></button>`;
      const partyRule=RULES_SET[arenaRules]||RULES_SET.free;
      el.classList.toggle('mmsub',sub!=='');   // подменю: название игры и слоган — над аркой, ниже них заголовок подменю
      // t117: на экране «Тип партии» вместо «Логово дракона» сверху — название выбранного режима арены золотом (слоган скрыт); на других экранах всё как было
      {const tt=el.querySelector('.mmtitle');tt.textContent=sub==='party'?partyRule.t:'Логово дракона';el.classList.toggle('mmrt',sub==='party');}
      el.querySelector('.mmbtns').innerHTML=sub==='arena'?
        `<div class="mmhead"><b>Арена дракона</b><small>Выбери правила партии</small></div>`+
        Object.entries(RULES_SET).filter(([k])=>k!=='descent').map(ruleBtn).join('')+
        `<button type="button" class="mmback" data-m="toplay">← Назад</button>`:
        sub==='party'?
        `<div class="mmhead"><b>Тип партии</b><small class="mmruled">${partyRule.d}</small></div>`+
        MODES.map(([k,t,d])=>`<button type="button" class="${k==='cpu'?'primary':''}" data-m="${k}"><i>${ico[k]}</i><span><b>${k==='hot'?'На одном устройстве':t}</b><small>${desc[k]}</small></span></button>`).join('')+
        `<button type="button" class="mmback" data-m="torules">← Назад</button>`:
        (st&&sub!=='play'?`<button type="button" class="primary mmres" data-m="resume"><b>${st.mission?(/^L\d/.test(st.mission)?'Продолжить урок':'Продолжить миссию'):'Продолжить экспедицию'}</b><small>${st.mission?esc(missionById(st.mission)?.t||''):st.players.map(p=>esc(p.name)).join(', ')}</small></button>`:'')+
        (sub==='play'?
          `<div class="mmhead"><b>Играть</b><small>Выбери, куда отправится отряд</small></div>`+
          `<button type="button" class="mmtut primary" data-m="camp"><i>♜</i><span><b>Приключение</b><small>Акт I · Тайный вход · ★ ${cs} из ${cTot}</small></span>${camp.seen?'':'<em>Новое</em>'}</button>`+
          `<button type="button" class="mmtut" data-m="descent"><i>⇣</i><span><b>Спуск</b><small>Вместе: 1–4 героя ищут путь вглубь</small></span><em>BETA</em></button>`+
          // DARKNESS:BEGIN кнопка режима «Время тьмы» (t154)
          (window.DARK&&DARK.on?DARK.menuBtn():'')+
          // DARKNESS:END
          `<button type="button" data-m="arena"><i>⚔</i><span><b>Арена дракона</b><small>Против ИИ, вдвоём или по сети</small></span></button>`+
          `<button type="button" class="mmback" data-m="back">← Назад</button>`:
        `<button type="button" class="mmtut" data-m="tutor"><i>✦</i><span><b>Обучение</b><small>${lesDoneN()?`Уроки: пройдено ${lesDoneN()} из ${LESSONS.length}`:`${LESSONS.length} уроков — от простого к сложному`}</small></span>${fresh?'<em>Новичку</em>':''}</button>`+
        `<button type="button" class="${!st?'primary':''}" data-m="play"><i>⚔</i><span><b>Играть</b><small>Приключение, Спуск или Арена дракона</small></span></button>`+
        `<button type="button" class="mmtut" data-m="tavern"><i>🍺</i><span><b>Таверна</b><small>Заказы, прокачка отряда и лавка</small></span><em>Новое</em></button>`);
      // правила, громкость, сообщество и выход — только на самом первом экране меню; в подменю их нет
      const top=sub==='';
      el.querySelector('.mmsmall').innerHTML=top?`<button type="button" data-a="rules">Правила</button><button type="button" data-a="vol">${musicOn||soundOn?'🔊':'🔇'} Громкость</button>${window.AD&&AD.canReward()&&!AD.daily.claimedToday()?'<button type="button" class="gift" data-a="gift" aria-label="Подарок дня за ролик">🎁 Подарок</button>':''}`:'';
      el.querySelector('.mmsmall').hidden=!top;
      el.querySelector('.mmquit').hidden=!top;
      el.querySelector('.mmpriv').hidden=!top;
      el.querySelector('.mmvk').hidden=!top||!!window.YA;   // в Яндекс Играх внешние ссылки запрещены правилами каталога
      window.__fitSub=fitSub;fitSub();requestAnimationFrame(fitSub);setTimeout(fitSub,350);
    };
    paint();
    window.__mmPaint=()=>{if(!el.hidden&&sub==='')paint();};   // t127: реклама стала доступна — показать «Подарок»
    el.hidden=false;$('rollpop').hidden=true;
    el.onclick=async e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.m){
        if(b.dataset.m==='arena'){sub='arena';paint();return;}
        if(b.dataset.m==='play'){sub='play';paint();return;}
        if(b.dataset.m==='toplay'){sub='play';paint();return;}
        if(b.dataset.m==='torules'){sub='arena';paint();return;}
        if(b.dataset.m==='rule'){arenaRules=b.dataset.rules;sub='party';paint();return;}
        if(b.dataset.m==='back'){sub='';paint();return;}
        if(b.dataset.m==='tutor'){el.hidden=true;el.onclick=null;res('lessons');return;}   // обучение — экран уроков
        if(b.dataset.m==='resume'){el.hidden=true;el.onclick=null;res('resume');return;}
        el.hidden=true;el.onclick=null;res(b.dataset.m);return;}
      const a=b.dataset.a;
      if(a==='exit'){el.hidden=true;const ok=await modal({local:true,icon:'⏻',tone:'gold',title:'Выйти из игры?',text:loadSave()?'Экспедиция сохранена — её можно будет продолжить.':'До встречи в подземелье!',buttons:[{label:'Остаться',cls:'primary',value:false},{label:'Выйти',cls:'danger',value:true}]});el.hidden=false;if(ok)appExit();return;}
      if(a==='privacy'){el.hidden=true;await modal({local:true,icon:'⚿',tone:'gold',title:'Ваши данные',sub:'Политика конфиденциальности',html:PRIVACY});el.hidden=false;}
      if(a==='gift'){el.hidden=true;window.__menuDlg=true;try{await dailyGift();}finally{window.__menuDlg=false;}el.hidden=false;}
      if(a==='rules'){el.hidden=true;window.__menuDlg=true;try{await modal({local:true,icon:'?',tone:'gold',title:'Правила',html:RULES});}finally{window.__menuDlg=false;}el.hidden=false;}
      if(a==='vol'){el.hidden=true;window.__menuDlg=true;try{await volumeDlg();}finally{window.__menuDlg=false;}el.hidden=false;}
      if(a==='vk'){openCommunity();return;}
      paint();
    };
  });
}
// сообщество игры ВКонтакте: в VK Mini App — вступить в группу, в Android — открыть в браузере
const VK_GROUP=242478621,VK_URL='https://vk.ru/club'+VK_GROUP;
function openCommunity(){
  try{
    if(window.IN_VK&&window.vkBridge){vkBridge.send('VKWebAppJoinGroup',{group_id:VK_GROUP}).then(()=>toast('Добро пожаловать в логово! 🐉',3000)).catch(()=>{});return;}
    if(window.Android&&Android.openUrl){Android.openUrl(VK_URL);return;}
    window.open(VK_URL,'_blank','noopener');
  }catch(e){}
}
// отзыв в RuStore (только Android): после удачных моментов — не чаще раза в неделю и не больше 3 раз
const REVIEW_KEY='dragon-review';
function reviewMoment(){
  try{
    if(!(window.Android&&Android.requestReview))return;
    const v=JSON.parse(localStorage.getItem(REVIEW_KEY)||'{"good":0,"asked":0,"last":0}');
    v.good=(v.good||0)+1;
    const now=Date.now(),ok=v.good>=2&&(v.asked||0)<3&&now-(v.last||0)>7*864e5;
    if(ok){v.asked=(v.asked||0)+1;v.last=now;setTimeout(()=>{try{Android.requestReview();}catch(e){}},600);}
    localStorage.setItem(REVIEW_KEY,JSON.stringify(v));
  }catch(e){}
}
// выйти из приложения можно там, где платформа это умеет: Android и ВКонтакте
const canExit=()=>!!((window.Android&&Android.exit)||(window.IN_VK&&window.vkBridge));
// Выход: Android — закрыть приложение; ВКонтакте — VKWebAppClose; в браузере — попытка закрыть вкладку,
// а если браузер не даёт (вкладку открыл не скрипт) — экран прощания с кнопкой «Вернуться в игру»
function appExit(){
  if(S&&!S.over)saveGame();
  try{if(window.Android&&Android.exit){Android.exit();return;}
    if(window.IN_VK&&window.vkBridge){vkBridge.send('VKWebAppClose',{status:'success'}).catch(()=>byeScreen());return;}}catch(e){}
  try{window.close();}catch(e){}
  setTimeout(()=>{if(!window.closed)byeScreen();},300);
}
function byeScreen(){
  if($('bye'))return;stopMusic&&stopMusic();
  const d=document.createElement('div');d.className='bye';d.id='bye';
  d.innerHTML='<b>До встречи в подземелье!</b><p>Игру можно закрыть — просто закрой эту вкладку.</p><button type="button" class="primary">Вернуться в игру</button>';
  d.querySelector('button').onclick=()=>{d.remove();playMusic('intro');};
  document.body.appendChild(d);
}
function resumeSave(){
  const st=loadSave();if(!st){newGame();return;}
  playMusic(st.rules==='descent'?'descent':st.awake?'wake':'dungeon');busy=false;setMapSize(st.N||st.cells.length);S=st;zoom=coopOn()?3:2;size();S.over=false;buildPills();addLog('Партия продолжена.');
  if(alive(P()))startTurn();else nextTurn();
}
async function newGame(){
  busy=false;
  const cfg=await askNames();
  if(cfg.mode==='resume'){resumeSave();return;}
  if(cfg.mode==='train'){startTraining();return;}
  if(cfg.mode==='mission'){startMission(cfg.id);return;}
  if(cfg.mode==='lesson'){startLesson(cfg.id);return;}
  if(cfg.mode==='tavern'&&window.TAVERN){TAVERN.startRun(cfg.run);return;}   // t260
  // DARKNESS:BEGIN «Время тьмы» (t154)
  if(cfg.mode==='darkness'){DARK.start(cfg.cfg);return;}
  // DARKNESS:END
  if(cfg.mode==='net'){
    const st=await netLobby(cfg);
    if(!st){if(cfg.rules!=='descent'){arenaJump=true;arenaPartyJump=true;if(cfg.rules&&RULES_SET[cfg.rules])arenaRules=cfg.rules;}newGame();return;}
    startGame(st.players,st.map,{seed:st.seed,online:true,rules:st.rules,timer:st.timer});return;
  }
  startGame(cfg.players,cfg.map,{rules:cfg.rules});
}
/* ---------- обучение ----------
   Уроки-слайды (главное меню и меню ☰) с маленькими интерактивами: бросок d4, шаги по плиткам, проверка d20.
   В партии — подсказки «в нужный момент»: каждая показывается один раз на этом устройстве. */
const TUT_KEY='dragon-tut',TIPS_KEY='dragon-tips',TIPS_SEEN='dragon-tips-seen';
const tutDone=()=>{try{return localStorage.getItem(TUT_KEY)==='done';}catch(e){return false;}};
const TUT=[
  {k:'Цель игры',t:'Спустись в логово дракона',
    v:`<img class="tpic" src="img/title.jpg" alt=""><div class="tchips"><span class="tchip y">Набери золота</span><span class="tchip g">Выберись живым</span><span class="tchip f">Не разбуди</span></div>`,
    p:`<p>В центре подземелья на горе сокровищ спит дракон. Доберись до логова, набери золота и <b>выберись живым</b> к любому краю карты.</p><p>Побеждает выживший герой с самой большой добычей. Погиб — золото пропало вместе с ним.</p>`},
  {k:'Твой ход',t:'Брось d4 и шагай',
    v:`<div class="tdice"><div class="rp-die" id="tD4" role="button" aria-label="Бросить d4"><b>?</b><small>d4</small></div><div class="tsteps" id="tSteps"></div></div>`,
    p:`<p>Каждый ход начинается с броска кубика <b>d4</b>: выпавшее число — столько шагов сделает герой.</p><p>Попробуй — нажми на кубик.</p>`,
    init:el=>{const d=el.querySelector('#tD4'),s=el.querySelector('#tSteps');let busy=false;
      d.onclick=async()=>{if(busy)return;busy=true;d.classList.add('rolling');s.innerHTML='';sfx('dice');
        for(let i=0;i<8;i++){d.querySelector('b').textContent=1+Math.floor(Math.random()*4);await wait(50+i*12);}
        const v=1+Math.floor(Math.random()*4);d.classList.remove('rolling');d.querySelector('b').textContent=v;
        for(let i=0;i<v;i++){const f=document.createElement('i');f.textContent=i+1;f.style.animationDelay=i*90+'ms';s.appendChild(f);}
        el.querySelector('.thint').textContent=`Выпало ${v} — герой сделает ${v} ${plural(v,'шаг','шага','шагов')}.`;busy=false;};}},
  {k:'Плитки',t:'Стрелки — это выходы',
    v:`<div class="tvisc tvis"><div class="tgrid" id="tGrid"></div><div class="tlegend"><span><b>◯</b> золотой круг — можно шагнуть</span><span style="color:var(--fire)">✕ нет хода</span><span style="color:var(--sleep)">↩ назад</span></div></div>`,
    p:`<ul><li>Клетки в <b>золотом круге</b> — куда можно шагнуть. Нажми на любую из них.</li><li>Стрелки на плитке — её выходы. В открытую плитку войти можно, только если у неё есть выход в твою сторону.</li><li>Новые плитки открываются, когда на них вступаешь, — там находки, монстры и ловушки.</li></ul>`,
    init:el=>{
      // 3×3: сверху открытая плитка с выходом вниз, справа неизведанная, слева плитка без выхода вправо, снизу свой след
      const G=el.querySelector('#tGrid'),A={U:'▲',D:'▼',L:'◀',R:'▶'};
      const T=[[{},{o:1,a:'UD',go:1},{}],[{o:1,a:'UD',x:1},{o:1,a:'URL',me:1},{f:1,go:1}],[{},{o:1,a:'UD',bk:1},{}]];
      G.innerHTML=T.flat().map((t,i)=>`<div class="tt ${t.o?'open':''} ${t.f?'fog':''} ${t.go?'go':''} ${t.bk?'bk':''}" data-i="${i}">${(t.a||'').split('').map(k=>`<b class="${k}">${A[k]}</b>`).join('')}${t.x?'<span class="x">✕</span>':''}${t.f?'<span class="q">?</span>':''}${t.bk?'<span class="bkm">↩</span>':''}</div>`).join('');
      const h=document.createElement('img');h.className='thero';h.src=PORTRAITS[0];h.alt='';G.appendChild(h);
      const put=i=>{const c=G.children[i];h.style.left=c.offsetLeft+c.offsetWidth*.14+'px';h.style.top=c.offsetTop+c.offsetWidth*.14+'px';};
      put(4);let at=4;
      const hint=el.querySelector('.thint');
      G.onclick=e=>{const c=e.target.closest('.tt');if(!c)return;const i=+c.dataset.i,t=T[Math.floor(i/3)][i%3];
        if(at!==4){h.style.transition='none';put(4);void h.offsetWidth;h.style.transition='';at=4;}
        if(t.go||t.bk){put(i);at=i;sfx('step');hint.textContent=t.f?'Новая плитка открылась — что под ней, узнаешь, только вступив.':t.bk?'Шаг назад по своему следу.':'Шаг вверх: у плитки есть выход вниз — к тебе.';setTimeout(()=>{if(at===i){put(4);at=4;}},1500);}
        else if(t.x)hint.textContent='Нельзя: у этой плитки нет выхода в твою сторону.';
        else hint.textContent='Туда не ведёт ни один выход.';};}},
  {k:'Находки',t:'Золото, зелья, предметы',
    v:`<div class="tvisc tvis"><div class="tcards">${[['gold','Золото'],['chest','Сундук'],['potion','Зелье ♥'],['scroll','Свиток']].map(([k,t])=>`<figure><img src="img/item-${k}.jpg" alt=""><b>${t}</b></figure>`).join('')}</div>
      <div class="thexes"><div class="hex g"><span>✚</span></div><div class="hex s"><span>✹</span></div><div class="hex y"><span>†</span></div><div class="hex g"><span>☘</span></div><div class="hex g"><span>»</span></div><div class="hex y"><span>➰</span></div></div></div>`,
    p:`<p>Под неизведанными плитками прячутся золото, сундуки, зелья и редкие вещи. Найденные предметы лежат в рюкзаке <b>🎒</b> внизу — он светится, когда там появилось что-то новое. Там же: † меч +2 в бою, ☘ амулет +3 к проверкам, » зелье скорости, ➰ верёвка, ✹ сонная бомба.</p>
      <p>Редкое снаряжение: ⛨ щит примет один удар, ⚒ кирка пробьёт стену из тупика, серебряный клинок даст +5 против нежити. Кнопка с <b>зельем</b> внизу — выпить зелье здоровья, <b>🎒</b> — рюкзак и свитки, лупа — масштаб поля.</p>`},
  {k:'Опасности',t:'Монстры и ловушки',
    v:`<div class="tvisc tvis"><div class="tduo"><img src="img/mon-troll.jpg" alt=""><img src="img/trap-spikes.jpg" alt=""></div>
      <div class="tcheck"><div class="die idle" id="tD20" role="button" aria-label="Бросить d20">d20</div><div class="dc" id="tDC">Нужно <b>12</b> или больше<br>Бонус +2 (старый меч)</div></div></div>`,
    p:`<p>Бой и ловушка решаются броском <b>d20</b>: нужно выбросить не меньше сложности, бонусы предметов прибавятся сами. Провал стоит сердца ♥ — кончились сердца, герой выбывает.</p><p>Нажми на кубик и проверь удачу.</p>`,
    init:el=>{const d=el.querySelector('#tD20'),dc=el.querySelector('#tDC');
      d.onclick=()=>{const r=1+Math.floor(Math.random()*20),tot=r+2,ok=tot>=12;
        sfx('dice');d.classList.remove('spin','idle');void d.offsetWidth;d.classList.add('spin');d.textContent=r;
        setTimeout(()=>{if(!ok)sfx('fail');dc.innerHTML=`${r} + 2 = <b>${tot}</b> против 12<br>${ok?'<span class="g">Успех — тролль повержен!</span>':'<span class="f">Провал — −1 ♥</span>'}`;},550);};}},
  {k:'Логово',t:'Пропасть и сокровища',
    v:`<img class="tpic" src="img/lair.jpg" alt=""><div class="tchips"><span class="tchip s">Прыжок: d20 ≥ 15</span><span class="tchip y">Вход: +100 золотых</span><span class="tchip f">Риск 10% → 20% → 30%</span></div>`,
    p:`<ul><li>Логово окружено бездной. Прыгай с края обрыва — нужно <b>15 и выше</b> на d20. С верёвкой — без проверки.</li><li>В логове сразу <b>+100 золотых</b>. Каждый поиск даёт сокровища, но риск разбудить дракона растёт.</li><li>Разбудишь дракона — он сожжёт <b>всех героев в логове</b>. Сонная бомба даёт поиски без риска. Главное — вовремя уйти!</li></ul>`},
  {k:'Обратный путь',t:'Выберись с добычей',
    v:`<div class="tvisc tvis"><div class="tduo"><img src="img/item-treasure.jpg" alt=""><img src="img/duel.jpg" alt=""></div></div>`,
    p:`<ul><li>Путь к логову рассыпается — назад придётся искать новую дорогу.</li><li>Погибший оставляет мешок с золотом. Подберёшь — разбогатеешь, но проклятие дракона может поднять павшего зомби.</li><li>Дойди до <b>любой клетки на краю</b> подземелья — и ты спасён вместе с золотом.</li><li>Встал на клетку соперника — схватка d20 против d20: победитель забирает <b>четверть</b> его мешка.</li></ul>`},
  {k:'Правила партии',t:'Четыре режима',
    v:`<div class="tmodes"><div><img src="img/dragon-sleep.jpg" alt=""><p><b>Свободное исследо&shy;вание</b>Без спешки</p></div><div><img src="img/dragon-awake.jpg" alt=""><div class="wk"><i></i></div><p><b>Пробуждение дракона</b>Гонка со временем</p></div><div><img src="img/hunter-eye.jpg" alt=""><p><b>Охотники</b>Твари идут по следу</p></div><div><img src="img/mon-minotaur.jpg" alt=""><p><b>Охота на монстров</b>Трофеи за победы</p></div></div>`,
    p:`<p><b>Свободное исследование</b> — ходи сколько угодно.</p><p><b>Пробуждение дракона</b> — шкала сна растёт каждый раунд. На ¾ подземелье трясёт: обвалы, провалы, лава. На 100% дракон просыпается и пламя ползёт от логова — беги к краю! Первый выбравшийся получает +25% добычи.</p><p><b>Охотники</b> — с 4-го раунда твари бездны охотятся на самого богатого и самого раненого. Затаись или найди плащ-невидимку!</p><p><b>Охота на монстров</b> — плитки за выходами открываются заранее, монстров и вещи видно издалека. За каждую победу — трофей: когда выберешься, гильдия купит трофеи по 20 золотых за очко.</p>`},
  {k:'Готово',t:'Ты готов к экспедиции',
    v:`<img src="img/logo.png" alt="" style="width:clamp(110px,18vh,170px);border-radius:22%;box-shadow:0 0 0 2px var(--gold),0 0 0 5px var(--panel-lo),0 0 40px rgba(236,198,106,.35)">`,
    p:`<p>В первых партиях тебе помогут <b>подсказки</b> — они появятся в нужный момент. Выключить и включить их можно в меню ☰.</p><p>Начни с тренировочной партии: малая карта, один соперник-компьютер, без спешки.</p>`,end:true}
];
let tutorOn=null;
// ctx: 'menu' — из главного меню (в конце «Тренировочная партия»), 'game' — из меню партии
function tutorial(ctx){
  return new Promise(res=>{
    const el=$('tutor');let i=0,dir=1;
    const close=v=>{el.hidden=true;tutorOn=null;el.onpointerdown=el.onpointerup=null;res(v);};
    tutorOn=()=>close(null);
    const show=()=>{
      const s=TUT[i];
      $('tStep').textContent=`Шаг ${i+1} из ${TUT.length}`;$('tBar').style.width=(i+1)/TUT.length*100+'%';
      $('tSlide').className='tslide'+(dir<0?' back':'');void $('tSlide').offsetWidth;
      const hint={1:'Нажми на кубик',2:'Нажми на клетку в круге',4:'Нажми на d20'}[i]||'';
      $('tSlide').innerHTML=`<div class="tvis">${s.v}</div><div class="tkick">${s.k}</div><h2 class="ttitle">${s.t}</h2><div class="ttext">${s.p}</div>${hint?`<div class="thint">${hint}</div>`:''}`;
      // последний урок: вместо «Дальше» — что делать после обучения
      $('tNav').hidden=!!s.end;$('tEnd').hidden=!s.end;
      $('tEnd').innerHTML=!s.end?'':ctx==='menu'?`<button type="button" class="primary" data-e="train">Тренировочная партия</button><div class="row"><button type="button" class="tprev" data-e="prev">← Назад</button><button type="button" data-e="menu">В главное меню</button></div>`
        :`<div class="row"><button type="button" class="tprev" data-e="prev">← Назад</button><button type="button" class="primary" data-e="menu">${ctx==='lessons'?'К урокам':'Вернуться к игре'}</button></div>`;
      $('tSlide').scrollTop=0;
      // для урока с плитками героя ставим после раскладки
      if(s.init)requestAnimationFrame(()=>s.init($('tSlide')));
      $('tPrev').style.visibility=i?'visible':'hidden';
      if(s.end){try{localStorage.setItem(TUT_KEY,'done');}catch(e){}}
      $('tEnd').querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>b.dataset.e==='prev'?go(-1):close(b.dataset.e));
    };
    const go=d=>{const n=i+d;if(n<0||n>=TUT.length)return;dir=d;i=n;sfx('step');show();};
    $('tPrev').onclick=()=>go(-1);$('tNext').onclick=()=>go(1);
    $('tSkip').onclick=()=>close(null);
    // перелистывание свайпом
    let sx=null,sy=0;
    el.onpointerdown=e=>{if(e.target.closest('.tgrid,.rp-die,.die,button'))return;sx=e.clientX;sy=e.clientY;};
    el.onpointerup=e=>{if(sx==null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)go(dx<0?1:-1);};
    el.hidden=false;show();
  });
}
// Тренировочная партия: малая карта, один компьютер, свободное исследование, подсказки заново
function startTraining(){
  let name='',portrait=0;
  try{const v=JSON.parse(localStorage.getItem('dragon-setup')||'null');if(v&&Array.isArray(v.names))name=(v.names[0]||'').trim();if(v&&Array.isArray(v.portraits))portrait=v.portraits[0]|0;}catch(e){}
  if(!name||CPU_NAMES.includes(name))name=name?name+' 2':'Герой';
  tipsSeen=new Set();tipsOn=true;saveTips();
  const cp=portrait===6?1:6;
  startGame([{seat:0,name,portrait},{seat:2,name:cpuNames([cp])[0],cpu:true,portrait:cp}],'small',{rules:'free',gift:false});S.training=true;
}
/* ---------- обучение: уроки-партии ----------
   Семь коротких партий от простого к сложному. Каждая — обычная игра со своей целью (как миссия приключения),
   подсказками по ходу и экраном «Урок пройден». Прогресс — на устройстве; открыты все уроки сразу. */
const LES_KEY='dragon-lessons';
let lessonJump=false;   // после урока «К урокам» — сразу на экран уроков, минуя главное меню
const lesLoad=()=>{try{const v=JSON.parse(localStorage.getItem(LES_KEY)||'null');if(v&&typeof v==='object'&&v.done)return v;}catch(e){}return{done:{}};};
const lesSave=v=>{try{localStorage.setItem(LES_KEY,JSON.stringify(v));}catch(e){}};
const lesDoneN=()=>{const v=lesLoad();return LESSONS.filter(l=>v.done[l.id]).length;};
const revN=()=>{let n=0;for(const row of S.cells)for(const x of row)if(x.rev)n++;return n;};
const LES_ITEMS=['potion','haste','amulet','sword','scroll','map','shield','rope','bomb'];
const lesItems=()=>LES_ITEMS.reduce((t,k)=>t+((S.evN||{})[k]||0),0);
const lesOpened=()=>Math.max(0,revN()-(S.les0||0));
const toLair=p=>p.mode==='out'?'иди к логову в центре':p.mode==='room'?'выбирайся из логова':`до края ${edgeDist(p.r,p.c)} ${plural(edgeDist(p.r,p.c),'клетка','клетки','клеток')}`;
const LESSONS=[
  {id:'L1',lesson:1,t:'Первые шаги',img:'img/story-corridor.jpg',goal:'Открой 6 новых плиток',learn:'Кубик d4 и ходьба по плиткам',
    story:'Учебное подземелье: ни монстров, ни ловушек — только тёмные коридоры. Освойся с кубиком и ходьбой.',
    steps:['Нажми на кубик <b>d4</b> — выпадет число шагов.','Нажимай на клетки в <b>золотой рамке</b> — герой идёт туда.','Каждая новая плитка открывает выходы-стрелки.'],
    evP:0,ev:[],setup:()=>{S.les0=revN();},
    check:()=>lesOpened()>=6?{win:true}:null,
    stars:[{t:'Открой 6 новых плиток',prog:()=>`открыто ${Math.min(6,lesOpened())} из 6`}],
    chip:()=>` · плиток ${Math.min(6,lesOpened())}/6`,
    hints:[['l1roll','Твой ход начинается с броска. Нажми на <b>кубик d4</b> — выпавшее число покажет, сколько шагов сделает герой.',(p,ph)=>ph==='roll','roll'],
      ['l1move','Клетки в <b>золотой рамке</b> — куда можно шагнуть. Нажми на одну — герой пойдёт. Шагов столько, сколько выпало на d4.',(p,ph)=>ph==='move'],
      ['l1arrows','Стрелки на плитке — её <b>выходы</b>. В открытую плитку можно войти, только если у неё есть выход в твою сторону. ↩ — шаг назад по своему следу.',(p,ph)=>ph==='move'&&lesOpened()>=2]],
    done:'Ты умеешь бросать d4 и ходить по плиткам. Дальше — находки!'},
  {id:'L2',lesson:2,t:'Золото и сундуки',img:'img/item-chest.jpg',goal:'Собери 80 золотых',learn:'Находки: кошели и сундуки',
    story:'В этих коридорах путники теряли кошели, а кто-то оставил сундуки. Монстров по-прежнему нет.',
    steps:['Находки прячутся в новых плитках — открывай их больше.','Кошель — 15–40 золотых, сундук — 50–90.','Золото копится в мешке: счётчик на карточке героя вверху.'],
    evP:.55,ev:[['gold',3],['chest',2]],
    check:p=>p.gold>=80?{win:true}:null,
    stars:[{t:'Собери 80 золотых',prog:(S,p)=>`в мешке ${p.gold} из 80`}],
    chip:(S,p)=>` · ${p.gold}/80 зол.`,
    hints:[['l2find','Находки прячутся в <b>новых плитках</b>. Открывай больше плиток — чаще попадутся кошели и сундуки.',(p,ph)=>ph==='roll','roll'],
      ['l2bag','Золото в мешке! Сколько его — видно на <b>карточке героя</b> вверху (она подсвечена). Нажми на карточку — камера покажет героя на поле.',p=>p.gold>0]],
    done:'Золото найдено. В настоящей игре побеждает тот, кто вынесет из подземелья больше всех.'},
  {id:'L3',lesson:3,t:'Ловушка',img:'img/trap-spikes.jpg',goal:'Пройди через ловушку',learn:'Ловушки и проверка d20',
    story:'Плиты в этом коридоре подозрительно шатаются. Где-то спрятана ловушка — найди её и останься в живых.',
    steps:['Наступил на ловушку — бросай <b>d20</b>.','Выпало не меньше сложности — увернулся.','Провал — потеряешь ♥ (или пропустишь ход).'],
    evP:.5,ev:[['trap',4],['gold',1]],trap:1,
    check:p=>(S.evN||{}).trap&&alive(p)?{win:true}:null,
    stars:[{t:'Пройди через ловушку',prog:()=>'ищи ловушку в новых плитках'}],
    hints:[['l3look','Ловушки прячутся в <b>новых плитках</b>. Ищи — и будь готов бросить d20.',(p,ph)=>ph==='roll','roll']],
    done:'Ловушка позади. Проверка d20: выпало не меньше сложности — успех. Амулет удачи ☘ прибавляет +3.'},
  {id:'L4',lesson:4,t:'Первый бой',img:'img/mon-rat.jpg',goal:'Победи монстра',learn:'Бой с монстром, меч и сердца',
    story:'В коридорах шуршит гигантская крыса. У тебя старый меч и зелье — самое время для первого боя.',
    steps:['Монстр прячется в новой плитке.','Бой — бросок <b>d20</b> против сложности монстра. Меч † даёт +2.','Победа — трофей-золото. Поражение — −1 ♥, но можно искать снова.'],
    evP:.5,ev:[['monster',4],['gold',1]],mon:0,setup:p=>{p.sword=true;p.potions=1;},
    check:()=>S.kills>0?{win:true}:null,
    stars:[{t:'Победи монстра',prog:()=>'ищи монстра в новых плитках'}],
    hints:[['l4look','Где-то бродит <b>гигантская крыса</b>. Бой — бросок d20 против её сложности, старый меч † прибавит +2.',(p,ph)=>ph==='roll','roll'],
      ['l4hurt','Крыса ранила героя: −1 ♥. Сердца — на карточке вверху. Кнопка с зельем внизу вылечит. Ищи крысу снова!',p=>p.hp<maxHP(p)]],
    done:'Первая победа! Чем ближе к логову, тем сильнее монстры. Сердца кончатся — герой выбывает вместе с золотом.'},
  {id:'L5',lesson:5,t:'Зелья и вещи',img:'img/item-potion.jpg',goal:'Вылечись зельем и найди 2 вещи',learn:'Зелья, предметы и инвентарь',
    story:'Ты ранен после прошлой вылазки, но в сумке есть зелье здоровья. А в коридорах разбросаны полезные вещи.',
    steps:['Нажми кнопку с зельем внизу — оно вернёт 1 ♥.','Найди 2 вещи: меч, амулет, зелья, свитки, карту…','Вещи — в рюкзаке 🎒 внизу: он светится, когда появилось что-то новое.'],
    evP:.55,ev:[['potion',1.6],['haste',1.2],['amulet',1.2],['sword',1.2],['scroll',1.4],['map',.8],['gold',1]],
    setup:p=>{p.hp=Math.max(1,maxHP(p)-1);p.potions=1;},
    check:()=>S.drank&&lesItems()>=2?{win:true}:null,
    stars:[{t:'Вылечись зельем и найди 2 вещи',prog:()=>`${S.drank?'зелье ✓':'выпей зелье ✚'} · вещей ${Math.min(2,lesItems())} из 2`}],
    chip:()=>` · ${S.drank?'✚ ✓':'✚ —'} · вещи ${Math.min(2,lesItems())}/2`,
    hints:[['l5potion','Герой ранен. Нажми кнопку с зельем внизу — оно вернёт 1 ♥. Пить можно в свой ход, до броска или во время шагов.',p=>!S.drank&&p.potions>0],
      ['l5inv','Найденные вещи — в рюкзаке: он светится, когда есть что-то новое. Нажми 🎒.',()=>lesItems()>=1]],
    done:'Ты знаешь, как лечиться и где лежат вещи. Свитки из сумки используют до броска или во время шагов.'},
  {id:'L6',lesson:6,t:'Логово дракона',img:'img/lair.jpg',goal:'Побывай в логове и выберись к краю',learn:'Логово, добыча и путь назад',
    story:'Пора к главной цели. В центре подземелья спит дракон на горе золота. Доберись до логова, возьми добычу и вернись к краю карты.',
    steps:['Логово — в центре. С верёвкой ➰ пропасть у логова не страшна.','В логове каждый поиск даёт золото, но риск разбудить дракона растёт.','С добычей дойди до <b>любой клетки на краю</b> — это выход.'],
    evP:.25,ev:[['gold',2],['potion',1.5],['amulet',1]],setup:p=>{p.rope=true;p.ropeWorn=false;},
    check:p=>p.mode==='home'?{win:true}:null,
    stars:[{t:'Побывай в логове и выберись к краю',prog:(S,p)=>toLair(p)}],
    hints:[['l6go','Логово — в <b>центре</b> карты. Иди к нему: шаги к центру открывают плитки с выходами в нужную сторону.',(p,ph)=>ph==='roll','roll'],
      ['l6back','Добыча в мешке! Теперь дойди до <b>любой клетки на краю</b> подземелья — там выход.',p=>p.mode==='back']],
    done:'Ты побывал в логове и вынес добычу. Помни: чем дольше ищешь в логове, тем вероятнее дракон проснётся.'},
  {id:'L7',lesson:7,t:'Настоящая партия',img:'img/dragon-sleep.jpg',goal:'Выберись живым с добычей',learn:'Короткая партия против компьютера',
    story:'Экзамен. Всё по-настоящему: соперник-компьютер, монстры, ловушки, находки и шкала сна дракона. Добудь золото и выберись живым.',
    steps:['Шкала вверху — сон дракона: на 100% он проснётся.','Проснувшийся дракон выпускает пламя — беги к краю.','Цель — выбраться живым с золотом.'],
    rules:'wake',cpu:1,
    check:p=>p.mode==='home'?(p.gold>0?{win:true}:{win:false,why:'Ты выбрался, но без золота.'}):null,
    stars:[{t:'Выберись живым с добычей',prog:(S,p)=>toLair(p)}],
    hints:[['l7start','Теперь всё по-настоящему: соперник-компьютер, монстры и ловушки. Шкала вверху — <b>сон дракона</b>. Не мешкай!',(p,ph)=>ph==='roll','roll']],
    done:'Обучение пройдено! Ты готов к Приключению, Спуску и Арене дракона.'},
];
/* Подсветка в уроках: элемент управления, о котором говорит подсказка, пульсирует жёлтым (как кубик-напоминание).
   Снимается, когда элементом воспользовались (нажатие или условие until), при новой подсказке и в конце урока.
   cells — клетки поля, которые подсвечиваются жёлтыми кольцами (3D) или рамкой (2D). Вне уроков не работает. */
let LHL=null;
function lesHlClear(){if(!LHL)return;LHL.els.forEach(e=>{e.classList.remove('lhl');e.removeEventListener('click',lesHlClear,true);});LHL=null;boardDirty=true;}
function lesHlSet(key,hl){
  lesHlClear();
  if(!hl||!S||!S.mission)return;
  const els=[];(hl.sel||[]).forEach(q=>document.querySelectorAll(q).forEach(e=>{e.classList.add('lhl');e.addEventListener('click',lesHlClear,true);els.push(e);}));
  LHL={key,els,cells:hl.cells||null,until:hl.until||null,t0:S.turnNo,mission:S.mission};boardDirty=true;
}
function lesHlTick(){if(LHL&&(!S||S.over||S.mission!==LHL.mission||(LHL.until&&LHL.until(LHL))))lesHlClear();}
const lesMyMove=()=>S&&!S.over&&S.phase==='move'&&!busy&&P()===S.players[0]&&$('modal').hidden;
const lesOpt=f=>()=>lesMyMove()?options(P()).filter(f||(()=>true)).map(o=>[o.r,o.c]):[];
const lesBest=k=>()=>{if(!lesMyMove())return[];const o=options(P());if(!o.length)return[];const m=Math.min(...o.map(k));return o.filter(z=>k(z)===m).map(z=>[z.r,z.c]);};
window.lessonCells=()=>{if(!LHL||!LHL.cells||!S||S.over)return[];try{return LHL.cells()||[];}catch(e){return[];}};
const nextTurnOf=n=>L=>S.turnNo>L.t0+(n||0);
const LES_HL={
  L1:{l1roll:{sel:['#movedie'],until:()=>S.phase!=='roll'||rolling},
      l1move:{cells:lesOpt(o=>!o.back),until:nextTurnOf(0)},
      l1arrows:{cells:lesOpt(),until:nextTurnOf(0)}},
  L2:{l2find:{cells:lesOpt(o=>!cell(o.r,o.c).rev),until:nextTurnOf(1)},
      l2bag:{sel:['#pill0'],until:nextTurnOf(1)}},
  L3:{l3look:{cells:lesOpt(o=>!cell(o.r,o.c).rev),until:()=>(S.evN||{}).trap>0}},
  L4:{l4look:{cells:lesOpt(o=>!cell(o.r,o.c).rev),until:()=>(S.evN||{}).monster>0},
      l4hurt:{sel:['#bPotion'],until:()=>S.drank>0||P().hp>=maxHP(P())}},
  L5:{l5potion:{sel:['#bPotion'],until:()=>S.drank>0},
      l5inv:{sel:['#bScroll'],until:()=>!$('charsheet').hidden}},
  L6:{l6go:{cells:lesBest(z=>dist(z.r,z.c)),until:()=>S.players[0].mode!=='out'},
      l6back:{cells:lesBest(z=>edgeDist(z.r,z.c)),until:()=>S.players[0].mode==='home'}},
  L7:{l7start:{sel:['#movedie','#wake'],until:nextTurnOf(0)}},
};
LESSONS.forEach(l=>{l.hl=LES_HL[l.id]||null;});
const lessonById=id=>LESSONS.find(l=>l.id===id);
const lesDots=st=>`<div class="lesdots">${LESSONS.map((l,i)=>`<i class="${st.done[l.id]?'ok':''}">${st.done[l.id]?'✓':i+1}</i>`).join('')}</div>`;
// экран уроков: список с отметками, рекомендованный следующий подсвечен; все уроки открыты
async function lessonMenu(){
  for(;;){
    const st=lesLoad(),next=LESSONS.findIndex(l=>!st.done[l.id]),n=lesDoneN();
    const list=LESSONS.map((l,i)=>{const d=!!st.done[l.id];
      return`<button type="button" class="cm les ${d?'done':''} ${i===next?'next':''}" data-id="${l.id}"><div class="no">${d?'✓':i+1}</div><span><b>${l.t}</b><small>${l.learn}</small></span><div class="st">${d?'<em class="ok">пройден</em>':i===next?'<em>дальше</em>':''}</div></button>`;}).join('');
    const pick=await modal({local:true,icon:'✦',tone:'gold',title:'Обучение',sub:'Уроки от простого к сложному',
      html:`<div class="camp">${list}</div><div class="camptot">Пройдено уроков: <b>${n}</b> из ${LESSONS.length}${n===LESSONS.length?' · ты готов к подземелью!':''}</div>`,
      buttons:[{label:'Правила в картинках',value:'slides'},{label:'← В главное меню',cls:'mback',value:null}],noFocus:true,
      onOpen:done=>{$('mtext').querySelectorAll('.cm.les').forEach(b=>b.onclick=()=>done(b.dataset.id));}});
    if(pick==='slides'){await tutorial('lessons');continue;}
    if(!pick)return null;
    if(await lessonBrief(pick))return pick;
  }
}
function lessonBrief(id){
  const L=lessonById(id),i=LESSONS.indexOf(L);
  return modal({local:true,icon:String(i+1),tone:'gold',img:L.img,title:L.t,sub:`Урок ${i+1} из ${LESSONS.length} · ${L.learn}`,
    html:`<div class="brief"><p>${L.story}</p><div class="goal">◎ Задача: <b>${L.goal}</b></div><ol class="lsteps">${L.steps.map(x=>`<li>${x}</li>`).join('')}</ol></div>`,
    buttons:[{label:'Начать урок',cls:'primary',value:true},{label:'← К урокам',cls:'mback',value:false}]});
}
function startLesson(id){
  const L=lessonById(id);if(!L){newGame();return;}
  const h=heroCfg(),cp=h.portrait===6?1:6;
  const pl=[{seat:0,name:h.name,portrait:h.portrait}];
  if(L.cpu)pl.push({seat:2,name:cpuNames([cp])[0],cpu:true,portrait:cp});
  startGame(pl,'small',{rules:L.rules||'free',gift:false});
  Object.assign(S,{mission:id,evW:L.ev||null,evP:L.evP,evN:{},kills:0,drank:0,lseen:[],kCaught:false,kLost:false,hurt:false,mst:null,
    lesMon:L.mon??null,lesTrap:L.trap??null});
  if(L.setup)L.setup(S.players[0]);
  lesHlClear();
  addLog(`Урок ${L.lesson} «${L.t}»: ${L.goal.toLowerCase()}.`);
  toast(`Урок ${L.lesson}: ${L.goal}`,3500);
  boardFull=true;render();
}
async function lessonEnd(r,L){
  const p=S.players[0],i=LESSONS.indexOf(L),nx=LESSONS[i+1];
  S.over=true;S.phase='over';busy=false;$('rollpop').hidden=true;stopHeart();clearSave();coachHide();lesHlClear();
  render();
  let v;
  if(r.win){
    const st=lesLoad();st.done[L.id]=1;lesSave(st);try{localStorage.setItem(TUT_KEY,'done');}catch(e){}
    sfx('escape');addLog(`Урок «${L.t}» пройден.`);
    v=await modal({local:true,icon:'✓',tone:'good',img:L.img,title:'Урок пройден!',sub:`Урок ${i+1} из ${LESSONS.length} · ${L.t}`,
      html:`<div class="brief"><p>${L.done}</p></div>${lesDots(st)}`,
      buttons:[...(nx?[{label:'Следующий урок',cls:'primary',value:'next'}]:[]),{label:'К урокам',value:'list'},{label:'В меню',value:'menu',cls:nx?'':'primary'}]});
  }else{
    sfx('allLose');
    v=await modal({local:true,icon:'↻',tone:'fire',img:L.img,title:'Урок не пройден',sub:`Урок ${i+1} · ${L.t}`,
      text:`${r.why}\n\nНичего страшного — подземелье каждый раз новое. Попробуй ещё раз.`,
      buttons:[{label:'Ещё раз',cls:'primary',value:'again'},{label:'К урокам',value:'list'},{label:'В меню',value:'menu'}]});
  }
  if(v==='next'&&nx){if(await lessonBrief(nx.id)){startLesson(nx.id);return;}v='list';}
  if(v==='again'){startLesson(L.id);return;}
  if(v==='list')lessonJump=true;
  newGame();
}
/* ---------- приключение: Акт I «Тайный вход» ----------
   Миссия — обычная партия с особой подготовкой, своей целью и тремя звёздами.
   Первая звезда — за прохождение, ещё две — за дополнительные условия. Прогресс хранится на устройстве. */
const CAMP_KEY='dragon-camp';
let campJump=false;   // после миссии «К миссиям» — сразу на экран акта, минуя главное меню
const campLoad=()=>{try{const v=JSON.parse(localStorage.getItem(CAMP_KEY)||'null');if(v&&typeof v==='object'&&v.stars)return v;}catch(e){}return{stars:{},seen:false,intro:false,actDone:false};};
const campSave=v=>{try{localStorage.setItem(CAMP_KEY,JSON.stringify(v));}catch(e){}};
const campStars=()=>{const v=campLoad();return CAMP_ACT.reduce((t,m)=>t+(v.stars[m.id]||0),0);};
const evOnly=(keep,over={})=>EVENTS.filter(([k])=>keep.includes(k)).map(([k,w])=>[k,over[k]??w]);
const evWithout=(drop,over={})=>EVENTS.filter(([k])=>!drop.includes(k)).map(([k,w])=>[k,over[k]??w]);
// состояние звезды во время миссии: ok — выполнено или пока держится, fail — упущена, wait — ещё не набрано
function starState(x,p){
  if(x.turns){const v=`ход ${Math.max(1,S.turnNo)} из ${x.turns}`;return S.turnNo<=x.turns?{s:'ok',v,keep:1}:{s:'fail',v};}
  if(x.hp)return S.hurt?{s:'fail',v:'герой ранен'}:{s:'ok',v:'сердца целы',keep:1};
  if(x.gold)return{s:p.gold>=x.gold?'ok':'wait',v:`${p.gold} из ${x.gold}`};
  if(x.nobomb)return S.bombsUsed?{s:'fail',v:'бомба потрачена'}:{s:'ok',v:'бомба не тронута',keep:1};
  return{s:'wait',v:x.prog?x.prog(S,p):''};
}
// каждый кадр отрисовки: следим за звёздами и сообщаем, когда звезда получена или упущена
function missionTrack(){
  const m=missionById(S.mission),p=S.players[0];if(!m||S.over||!p)return;
  if(p.hp<MAXHP&&p.mode!=='dead')S.hurt=true;
  const now=m.stars.map(x=>starState(x,p).s),was=S.mst;S.mst=now;
  if(!was)return;
  now.forEach((st,k)=>{if(!k||st===was[k])return;
    if(st==='ok'&&was[k]==='wait'){sfx('success');toast(`★ Задание выполнено: ${m.stars[k].t.toLowerCase()}`,3200);}
    if(st==='fail'&&was[k]==='ok')toast(`✗ Звезда упущена: ${m.stars[k].t.toLowerCase()}`,3200);});
}
function missionInfo(){
  const m=missionById(S.mission),p=S.players[0];if(!m)return;
  const rows=m.stars.map((x,k)=>{const st=starState(x,p),ic=st.s==='fail'?'✗':k===0?'◎':st.s==='ok'?'★':'☆';
    return`<div class="mrow ${st.s}${k?'':' main'}"><i>${ic}</i><span>${x.t}${st.v?`<small>${st.v}${st.keep&&st.s==='ok'?' — держится':''}</small>`:''}</span></div>`;}).join('');
  modal({local:true,icon:'◎',tone:'gold',title:m.t,sub:'Задания миссии',html:`<div class="mrows">${rows}</div><p class="mnote">★ — звезда твоя (или пока держится), ☆ — ещё не набрано, ✗ — упущена. Первая звезда — за главную цель.</p>`,buttons:[{label:'Продолжить',cls:'primary'}]});
}
const CAMP_ACT=[
  {id:'a1m1',t:'Обвал',img:'img/story-collapse.jpg',goal:'Доберись до логова дракона',
    story:'Тайный ход нашёлся там, где шептались в таверне. Но стоило шагнуть внутрь — своды загрохотали, и вход завалило камнями. Назад дороги нет. Впереди — тёмный лабиринт, а в его сердце спит дракон.',
    tip:'Бросай d4 и шагай по стрелкам плиток. У тебя есть верёвка с крюком — с ней пропасть у логова не страшна.',
    ev:evOnly(['gold','chest','potion','haste','amulet','sword','map','scroll','monster','trap'],{monster:2.4,trap:2}),
    setup:p=>{p.rope=true;p.ropeWorn=false;},
    check:p=>p.mode==='room'?{win:true}:null,
    stars:[{t:'Доберись до логова',prog:(S,p)=>p.mode==='room'?'у цели':`до логова ${Math.max(1,ring(p.r,p.c)-2)} ${plural(Math.max(1,ring(p.r,p.c)-2),'кольцо','кольца','колец')}`},{t:'Не дольше 12 ходов',turns:12},{t:'Не потеряй ни одного ♥',hp:1}]},
  {id:'a1m2',t:'Шорох в темноте',img:'img/story-corridor.jpg',goal:'Побывай в логове и выберись живым',
    story:'Из темноты доносится шорох, скрежет когтей и чьё-то дыхание. Тоннели кишат тварями. Добудь сокровища дракона и выберись к краю подземелья живым.',
    tip:'Бой решает бросок d20: меч и амулет прибавляют к броску. Береги сердца — в запасе два зелья здоровья.',
    ev:evWithout(['demon','whelp','cultist','kobold','door','key','stone','rat'],{monster:5.5,trap:3,sword:1.4,potion:2.8}),
    setup:p=>{p.potions=2;},
    check:p=>p.mode==='home'?{win:true}:null,
    stars:[{t:'Выберись живым с добычей',prog:(S,p)=>p.mode==='out'?'сначала — в логово':p.mode==='room'?'выбирайся из логова':`до края ${edgeDist(p.r,p.c)} ${plural(edgeDist(p.r,p.c),'клетка','клетки','клеток')}`},{t:'Вынеси 200 золотых и больше',gold:200},{t:'Не дольше 30 ходов',turns:30}]},
  {id:'a1m3',t:'Маленький воришка',img:'img/story-kobold.jpg',goal:'Поймай кобольда-вора',
    story:'На привале что-то звякнуло — и твоя верёвка исчезла! Зелёный кобольд с фонариком улепётывает в темноту. Без верёвки через пропасть у логова не перебраться…',
    tip:'Огонёк фонарика выдаёт вора даже во тьме. Кобольд шустрый: удирает каждый ход. Упрёшься в тупик — пробей стену киркой. У тебя 12 ходов.',
    ev:evOnly(['gold','chest','potion','haste','amulet','sword','map','scroll','shield','pick','monster','trap'],{monster:2,trap:1.8,haste:1.8,pick:0.9}),
    setup:p=>{p.rope=false;p.pick=true;const sp=[[N-4,2],[N-4,1],[N-3,3],[N-5,2]].find(([r,c])=>walkable(r,c));
      if(sp)cell(sp[0],sp[1]).stash={kind:'kobold',item:'rope',val:true,text:'верёвку',from:p.name,owner:0,left:13,quest:true};},
    check:()=>S.kCaught?{win:true}:S.kLost?{win:false,why:'Кобольд скрылся вместе с верёвкой.'}:null,
    chip:()=>{let l=null;for(const row of S.cells)for(const x of row)if(x.stash&&x.stash.quest)l=x.stash.left;return l!=null?` · уйдёт через ${Math.max(1,l-1)}`:'';},
    stars:[{t:'Поймай кобольда',prog:()=>{let l=null;for(const row of S.cells)for(const x of row)if(x.stash&&x.stash.quest)l=x.stash.left;return l!=null?`скроется через ${Math.max(1,l-1)} ${plural(Math.max(1,l-1),'ход','хода','ходов')}`:'';}},{t:'Не дольше 7 ходов',turns:7},{t:'Не потеряй ни одного ♥',hp:1}]},
  {id:'a1m4',t:'Спящий страж',img:'img/story-hoard.jpg',goal:'Вынеси 250 золотых',
    story:'Вот оно — логово. Дракон спит на горе золота, и каждый звон монеты может его разбудить. Набей мешок — но знай меру.',
    tip:'В логове каждый поиск даёт золото, но риск разбудить дракона растёт. Сонная бомба усыпит его на несколько поисков.',
    ev:evWithout(['whelp']),
    setup:p=>{p.bombs=1;},
    check:p=>p.mode==='home'?(p.gold>=250?{win:true}:{win:false,why:`Ты выбрался, но добычи мало: ${p.gold} из 250 золотых.`}):null,
    stars:[{t:'Вынеси 250 золотых',prog:(S,p)=>`в мешке ${p.gold} из 250`},{t:'Вынеси 350 золотых и больше',gold:350},{t:'Обойдись без сонной бомбы',nobomb:1}]},
  {id:'a1m5',t:'Бегство',img:'img/dragon-awake.jpg',goal:'Выберись из подземелья живым',rules:'wake',
    story:'Последний мешок — и дракон открыл глаза. Логово заливает пламя, огонь ползёт по тоннелям всё дальше. Хватай добычу и беги к краю подземелья!',
    tip:'Каждый раунд пламя расползается на кольцо клеток дальше. Кто в начале хода стоит в огне — теряет ♥. Верёвка с тобой.',
    ev:evWithout(['whelp','cultist']),
    setup:p=>{p.mode='room';p.r=C+1;p.c=C;p.trail=[];newLeg(p);p.gold=150;p.rope=true;p.ropeWorn=false;
      S.awake=true;S.fire=0;S.round=wakeLen();S.fireEvery=1;playMusic('wake');addLog('Дракон проснулся! Беги из логова.');},
    check:p=>p.mode==='home'?{win:true}:null,
    stars:[{t:'Выберись живым',prog:(S,p)=>p.mode==='out'?'сначала — в логово':p.mode==='room'?'выбирайся из логова':`до края ${edgeDist(p.r,p.c)} ${plural(edgeDist(p.r,p.c),'клетка','клетки','клеток')}`},{t:'Не потеряй ни одного ♥',hp:1},{t:'Не дольше 9 ходов',turns:9}]},
];
const missionById=id=>CAMP_ACT.find(m=>m.id===id)||LESSONS.find(m=>m.id===id);   // уроки обучения тоже идут как миссии
const campOpen=(v,i)=>i===0||(v.stars[CAMP_ACT[i-1].id]||0)>0;
function heroCfg(){
  let name='',portrait=0;
  try{const v=JSON.parse(localStorage.getItem('dragon-setup')||'null');if(v&&Array.isArray(v.names))name=(v.names[0]||'').trim();if(v&&Array.isArray(v.portraits))portrait=v.portraits[0]|0;}catch(e){}
  return{name:name||'Искатель',portrait};
}
const starRow=n=>'★'.repeat(n)+`<i>${'★'.repeat(3-n)}</i>`;
// экран акта: список миссий со звёздами → брифинг → id миссии (или null — назад в меню)
async function campaignMenu(){
  const v=campLoad();
  if(!v.intro){
    await modal({local:true,icon:'♜',tone:'gold',img:'img/story-tavern.jpg',title:'Акт I · Тайный вход',sub:'Приключение',
      text:'В таверне «Ржавый котёл» за соседним столом шептались: в горах есть тайный вход в подземелье дракона — старый, забытый всеми.\n\nНочью, не сказав никому ни слова, ты отправился туда.',
      buttons:[{label:'В путь',cls:'primary'}]});
    v.intro=true;campSave(v);
  }
  if(!v.seen){v.seen=true;campSave(v);}
  for(;;){
    const st=campLoad(),next=CAMP_ACT.findIndex((m,i)=>campOpen(st,i)&&!st.stars[m.id]);
    const list=CAMP_ACT.map((m,i)=>{const open=campOpen(st,i),n=st.stars[m.id]||0;
      return`<button type="button" class="cm mis ${open?'':'lock'} ${i===next?'next':''}" data-id="${m.id}" ${open?'':'disabled'}><div class="no">${open?i+1:'🔒'}</div><span><b>${m.t}</b><small>${open?m.goal:'Пройди предыдущую миссию'}</small></span><div class="st">${open?starRow(n):''}</div></button>`;}).join('');
    const tot=campStars();
    const pick=await modal({local:true,icon:'♜',tone:'gold',img:'img/story-entrance.jpg',title:'Акт I · Тайный вход',sub:'Приключение',
      html:`<div class="camp">${list}</div><div class="camptot">Звёзд: <b>★ ${tot}</b> из ${CAMP_ACT.length*3}${st.actDone?' · акт пройден':''}</div>`,
      buttons:[{label:'← В главное меню',cls:'mback',value:null}],noFocus:true,
      onOpen:done=>{$('mtext').querySelectorAll('.cm:not(.lock)').forEach(b=>b.onclick=()=>done(b.dataset.id));}});
    if(!pick)return null;
    if(await missionBrief(pick))return pick;
  }
}
function missionBrief(id){
  const m=missionById(id),i=CAMP_ACT.indexOf(m),have=campLoad().stars[id]||0;
  return modal({local:true,icon:String(i+1),tone:'gold',img:m.img,title:m.t,sub:`Акт I · миссия ${i+1} из ${CAMP_ACT.length}`,
    html:`<div class="brief"><p>${m.story}</p><div class="goal">◎ <b>${m.goal}</b><small>${m.tip}</small></div>
      <div class="stars3">${m.stars.map((x,k)=>`<div class="${k<have?'':'no'}"><i>★</i>${x.t}</div>`).join('')}</div></div>`,
    buttons:[{label:'В подземелье',cls:'primary',value:true},{label:'← К миссиям',cls:'mback',value:false}]});
}
function startMission(id){
  const m=missionById(id);if(!m){newGame();return;}
  const h=heroCfg();
  startGame([{seat:0,name:h.name,portrait:h.portrait}],'small',{rules:m.rules||'free',gift:false});
  S.mission=id;S.evW=m.ev||null;S.kCaught=false;S.kLost=false;S.hurt=false;S.mst=null;
  const p=S.players[0];
  m.setup(p);
  addLog(`Миссия «${m.t}»: ${m.goal.toLowerCase()}.`);
  boardFull=true;render();
}
function missionCheck(){
  if(!S||!S.mission)return null;
  const m=missionById(S.mission),p=S.players[0];
  if(!m)return null;
  const r=m.check(p);if(r)return r;
  if(p.mode==='dead')return{win:false,why:'Герой погиб.'};
  if(p.mode==='home')return{win:false,why:'Цель миссии не выполнена.'};
  return null;
}
async function missionEnd(r){
  if(S.over)return;
  {const L=missionById(S.mission);if(L&&L.lesson)return lessonEnd(r,L);}
  const m=missionById(S.mission),p=S.players[0],i=CAMP_ACT.indexOf(m);
  S.over=true;S.phase='over';busy=false;$('rollpop').hidden=true;stopHeart();clearSave();
  render();
  let v;
  if(r.win){
    const got=m.stars.map((x,k)=>k===0||starState(x,p).s==='ok'),n=got.filter(Boolean).length;
    const st=campLoad(),was=st.stars[m.id]||0;st.stars[m.id]=Math.max(was,n);
    const last=i===CAMP_ACT.length-1,firstDone=last&&!st.actDone;if(last)st.actDone=true;campSave(st);
    sfx('escape');addLog(`Миссия «${m.t}» пройдена: ${'★'.repeat(n)}.`);
    const nx=CAMP_ACT[i+1];
    v=await modal({local:true,icon:'★',tone:'good',img:'img/story-win.jpg',title:'Миссия пройдена!',sub:m.t,
      html:`<div class="bigstars">${starRow(n)}</div><div class="stars3">${m.stars.map((x,k)=>`<div class="${got[k]?'':'no'}"><i>${got[k]?'★':'☆'}</i>${x.t}</div>`).join('')}</div>
        <p style="margin:10px 0 0;opacity:.8">Ходов: ${S.turnNo} · золота: ${p.gold}${n<3?' · можно переиграть ради всех звёзд':''}</p>`,
      buttons:[...(nx?[{label:`Дальше: «${nx.t}»`,cls:'primary',value:'next'}]:[]),{label:'Переиграть',value:'again'},{label:'К миссиям',value:'map',cls:nx?'':'primary'}]});
    if(firstDone){
      await modal({local:true,icon:'♛',tone:'gold',img:'img/story-win.jpg',title:'Акт I пройден!',sub:'Тайный вход',
        text:`Ты вырвался из подземелья живым, с мешком драконьего золота. Позади — обвал, твари во тьме, вороватый кобольд и разъярённый дракон.\n\nНо в тоннелях ты видел знаки культа: кто-то хочет, чтобы дракон проснулся навсегда…\n\nАкт II «Культ дракона» — скоро.`,
        buttons:[{label:'К миссиям',cls:'primary',value:'map'}]});
      v='map';
    }
    if(n>=2)reviewMoment();
    if(v==='next'&&nx){if(await missionBrief(nx.id)){startMission(nx.id);return;}v='map';}
  }else{
    sfx('allLose');
    v=await modal({local:true,icon:'☠',tone:'fire',img:'img/story-lose.jpg',title:'Миссия провалена',sub:m.t,
      text:`${r.why}\n\nПодземелье каждый раз новое — попробуй ещё раз.`,
      buttons:[{label:'Ещё раз',cls:'primary',value:'again'},{label:'К миссиям',value:'map'}]});
  }
  if(v==='again'){startMission(m.id);return;}
  campJump=true;await adBreak('end');newGame();
}
/* подсказки в партии */
let tipsOn=true,tipsSeen=new Set();
try{tipsOn=localStorage.getItem(TIPS_KEY)!=='off';tipsSeen=new Set(JSON.parse(localStorage.getItem(TIPS_SEEN)||'[]'));}catch(e){}
function saveTips(){try{localStorage.setItem(TIPS_KEY,tipsOn?'on':'off');localStorage.setItem(TIPS_SEEN,JSON.stringify([...tipsSeen]));}catch(e){}}
const TIPS={
  roll:'Твой ход начинается с броска. Нажми на <b>кубик d4</b> — выпавшее число покажет, сколько шагов сделает герой.',
  move:'Клетки в <b>золотой рамке</b> — куда можно шагнуть, нажми на одну. Стрелки на плитке — её выходы, ↩ — назад. Новые плитки скрывают находки, монстров и ловушки.',
  jump:'Впереди <b>бездонная пропасть</b>. Нажми на клетку со знаком ⤴, чтобы прыгнуть к логову: d20, нужно 15+ (амулет даёт +3). Сорвёшься — бездна унесёт к краю подземелья.',
  hp:'Сердца героя ♥ — на его карточке вверху. Кончатся — герой выбывает вместе с золотом.',
  potion:'У тебя есть зелье, а сердце потеряно. Нажми кнопку с зельем внизу, чтобы выпить зелье и вылечиться.',
  items:'Найденные предметы лежат в рюкзаке <b>🎒</b> внизу (он светится, когда есть новое): † меч +2 в бою, ☘ амулет +3 к проверкам, » +1 шаг, ➰ верёвка через пропасть, ✹ сонная бомба для логова.',
  scroll:'Кнопка <b>§</b> — сумка свитков. Один свиток за ход — до броска или во время шагов: одни помогают тебе, другие мешают соперникам.',
  back:'Добыча в мешке! Теперь дойди до <b>любой клетки на краю</b> подземелья. Путь к логову рассыпался — ищи новую дорогу.',
  rival:'Рядом соперник с золотом. Встань на его клетку — схватка <b>d20 против d20</b>: победитель забирает четверть чужого мешка.',
  wake:'Шкала вверху — <b>сон дракона</b>. Она растёт каждый раунд: на ¾ подземелье трясёт, на 100% дракон просыпается. Не мешкай!',
  fire:'<b>Дракон проснулся!</b> Пламя каждый раунд расползается от логова на одно кольцо. Беги к любому краю — первый выбравшийся получает +25% добычи.',
  stash:'Рядом <b>мешок павшего героя</b>. Зайди на клетку: золото, пустота — или зомби павшего (проклятие дракона). Серебряный клинок даёт +5 против нежити.',
  pick:'Тупик — но у тебя <b>кирка</b>. Клетки со знаком ⚒ — сквозь стену. Кирка сломается после удара.',
  d20:'Проверка <b>d20</b>: нажми «Бросить d20». Нужно выбросить не меньше сложности — бонусы предметов прибавятся сами.',
  lair:'Ты в логове: <b>+100 золотых</b>. Каждый поиск приносит сокровища, но риск разбудить дракона растёт. Разбудишь дракона — он сожжёт всех, кто в логове. Сонная бомба даёт поиски без риска. Вовремя уйди!'
};
let coachCur=null,coachHid=0,coachTimer=0;
function coachHide(){if(!coachCur)return;coachCur=null;$('coach').hidden=true;coachHid=Date.now();}
function coachShow(key,still,html,hl){
  if(!html){tipsSeen.add(key);saveTips();}
  if(html)lesHlSet(key,hl);   // урок: элемент, о котором подсказка, пульсирует жёлтым
  coachCur={key,still};
  $('coachText').innerHTML=html||TIPS[key];
  const c=$('coach');c.hidden=false;
  coachPlace();
}
// не закрывать героя: подсказка сверху поля, если герой в нижней половине, иначе снизу;
// fx3: сверху — под головой дракона и баннером фазы, чтобы не закрывать их
function coachPlace(){
  const c=$('coach');if(c.hidden)return;
  const br=box.getBoundingClientRect(),cv=$('board').getBoundingClientRect(),p=P();if(!p)return;
  const hy=cv.top+(p.r+.5)*cv.height/N,mid=br.top+br.height/2;
  let tp=br.top+8;try{const ps=getComputedStyle(box.parentElement,'::before'),hb=(parseFloat(ps.top)||0)+(parseFloat(ps.height)||0);if(hb>0)tp=br.top+hb+6;}catch(e){}
  const ph=$('dphase');if(ph&&!ph.hidden)tp=Math.max(tp,box.parentElement.getBoundingClientRect().top+ph.offsetTop+ph.offsetHeight+8);   // без учёта анимации «всплытия» баннера
  c.style.top=(hy>mid?tp:Math.max(tp,br.bottom-c.offsetHeight-8))+'px';
}
// Какую подсказку показать сейчас: вызывается из render()
function coachCheck(){
  lesHlTick();
  if(!S)return;
  const p=S.players[S.cur];
  if(coachCur&&(!p||S.over||!coachCur.still()))coachHide();
  const LES=S.mission&&!S.over?missionById(S.mission):null,lesH=LES&&LES.lesson&&LES.hints?LES.hints:null;
  if(!(tipsOn||lesH)||coachCur||S.over||!p||!isLocal(p)||!alive(p)||introOn||!$('modal').hidden||!$('tutor').hidden)return;
  if(!['roll','move'].includes(S.phase))return;
  if(Date.now()-coachHid<1200){clearTimeout(coachTimer);coachTimer=setTimeout(()=>{if(S)coachCheck();},1300);return;}
  const turn=S.turnNo,ph=S.phase,onTurn=()=>S.turnNo===turn&&P()===p&&['roll','move'].includes(S.phase);
  // урок обучения: свои подсказки по ходу партии — каждая один раз за урок, даже если подсказки выключены
  if(lesH){S.lseen=S.lseen||[];for(const [k,html,cond,ph2] of lesH){if(S.lseen.includes(k))continue;
    if(cond(p,ph)){S.lseen.push(k);coachShow(k,ph2==='roll'?()=>S.phase==='roll'&&P()===p:onTurn,html,LES.hl&&LES.hl[k]);return;}}}
  if(!tipsOn||(lesH&&LES.lesson<7))return;   // в первых уроках — только подсказки урока, без лишнего
  const want=[
    ['fire',()=>S.awake,onTurn],
    ['roll',()=>ph==='roll'&&!rolling,()=>S.phase==='roll'&&P()===p],
    ['jump',()=>ph==='move'&&options(p).some(o=>o.jump),onTurn],
    ['pick',()=>ph==='move'&&options(p).some(o=>o.pick),onTurn],
    ['stash',()=>ph==='move'&&S.cells.some((row,r)=>row.some((x,c)=>x.stash&&x.stash.kind==='dead'&&Math.abs(r-p.r)+Math.abs(c-p.c)<=4)),onTurn],
    ['move',()=>ph==='move'&&p.moves>0,onTurn],
    ['back',()=>p.mode==='back',onTurn],
    ['potion',()=>(ph==='move'||ph==='roll')&&p.potions>0&&p.hp<maxHP(p),onTurn],
    ['hp',()=>p.hp<maxHP(p),onTurn],
    ['rival',()=>ph==='move'&&!!nearRival(p),onTurn],
    ['items',()=>!!(p.sword||p.luck||p.haste||p.hasteP||p.rope||p.bombs),onTurn],
    ['scroll',()=>ph==='roll'&&(p.scrolls||[]).length&&S.turnNo>S.players.length,()=>S.phase==='roll'&&P()===p],
    ['wake',()=>S.rules==='wake'&&!S.awake&&S.turnNo>S.players.length,onTurn]];
  for(const [k,cond,still] of want){if(tipsSeen.has(k))continue;if(cond()){coachShow(k,still);return;}}
}
$('coachOk').onclick=()=>coachHide();
$('coachOff').onclick=()=>{tipsOn=false;saveTips();coachHide();toast('Подсказки выключены. Включить — в меню ☰.',3000);};
// подсказка внутри игрового окна (проверка d20, логово) — один раз, только тому, кто ходит с этого телефона
function modalTip(key,owner){
  const el=$('mtip');
  if(!key||!tipsOn||tipsSeen.has(key)||(owner&&!isLocal(owner))){el.hidden=true;return;}
  tipsSeen.add(key);saveTips();el.innerHTML=`<span>${TIPS[key]}</span>`;el.hidden=false;
}
// Новая партия. names: [{seat,name,portrait,cpu,owner}], map: 'small'|'medium'|'large'
function startGame(names,map,opt={}){
  busy=false;rolling=false;
  modalSeq=0;MODAL=null;   // номера окон считаются заново в каждой партии — у всех телефонов одинаково
  if(opt.seed)seedRNG(opt.seed);else RNG=Math.random;
  setMapSize(opt.rules==='descent'?DESC_N:(MAP_SIZES[map]||MAP_SIZES.small));
  playMusic(opt.rules==='descent'?'descent':'dungeon');   // t205: свой трек «Спуска»
  S={N,cells:Array.from({length:N},()=>Array.from({length:N},blank)),
    players:names.map(x=>{const q=mkP(x.name,x.name,SEATS[x.seat].color,SEATS[x.seat].home());q.cpu=!!x.cpu;q.portrait=x.portrait??x.seat;q.seat=x.seat;if(x.owner)q.net=x.owner;return q;}),
    cur:-1,phase:'move',log:[],msg:'',over:false,first:true,turnNo:0};
  {const used=new Set();S.players.forEach(q=>{if(used.has(q.portrait)){const k=PORTRAITS.findIndex((x,k)=>!used.has(k)&&!S.players.some(o=>o.portrait===k));if(k>=0)q.portrait=k;}used.add(q.portrait);});}   // одинаковых героев нет
  S.online=!!opt.online;
  S.rules=RULES_SET[opt.rules]?opt.rules:'free';
  if(opt.tavern)S.tavern=opt.tavern;
  if(COOP()){S.depth=(opt.tavern&&opt.tavern.depth)||1;}   /* t181: стартового меча в «Спуске» больше нет (было: S.players.forEach(q=>{q.sword=true;}) — +2 в бою с монстрами); меч можно найти или купить */
  if(S.rules==='trophy')S.evW=EVENTS.map(([k,w])=>[k,k==='monster'?w*2.2:k==='trap'?w*.6:w]);
  if(S.rules==='hunt'){S.evW=[...EVENTS,['cloak',0.7]];S.hunters=[];S.huntNews=[];S.huntNext=HUNT_FIRST;}S.timer=S.online?(+opt.timer||0):0;
  S.round=0;S.fire=0;S.awake=false;S.bombsUsed=0;S.homeN=0;S.calm=0;S.gong=0;S.rage=0;
  S.vsCpu=!S.online&&S.players.some(q=>q.cpu);boardFull=true;
  S.players.forEach(q=>q.scrolls.push(startScroll()));   // каждый начинает с одним случайным свитком (в Арене — без «Сердца некроманта» и «Призыва зверя»)
  S.players.forEach(q=>{const c=clsOf(q);q.cls=c?c.id:null;q.abD=null;if(c&&c.ab==='quickread')q.scrolls.push(startScroll());});   // классы: чародейка берёт лишний свиток
  if(!S.online&&opt.gift!==false)dailyApply();   // t127: «подарок дня» из рекламы — в начале следующей партии (не в сети, не в обучении и миссиях)
  if(COOP()){coopStart();if(S.tavern&&window.TAVERN)TAVERN.applyHeroBonuses();}
  else S.players.forEach(p=>{reveal(p.r,p.c);{const x=cell(p.r,p.c),inD=p.r===0?'D':p.r===N-1?'U':p.c===0?'R':'L';if(!x.arrows.includes(inD))x.arrows=['U','R','D','L'].filter(k=>k===inD||x.arrows.includes(k));}cell(p.r,p.c).visited=true;p.trail.push([p.r,p.c]);});
  S.players.forEach(p=>revealAhead(p.r,p.c,'out'));
  if(COOP())addLog('Спуск, уровень 1. Отряд стоит в зале 4×4, без оружия: меч (+2 в бою) можно найти или купить у торговца. Проходы в соседние залы отмечены стрелками. В каждом новом зале — до двух монстров и вещь или ловушка на весь отряд. Монстры, заметив отряд, идут навстречу. Где-то впереди лестница вниз.');
  else if(S.rules==='trophy')addLog(`Охота на монстров: за выходами видно монстров и вещи. Побеждай — гильдия купит трофеи по ${TROPHY_GOLD} золотых за очко, когда выберешься.`);
  else addLog(S.rules==='hunt'?`Дракон спит, но во тьме ждут охотники: первый выйдет на охоту на ${HUNT_FIRST}-м раунде.`:S.rules==='wake'?`Дракон спит. Экспедиция началась: он проснётся через ${wakeLen()} раундов.`:'Дракон спит. Экспедиция началась.');
  buildPills();zoom=COOP()?3:2;size();   // партия начинается с самого крупного вида (в «Спуске» — вид 1 из 3)
  // на время облёта «текущим» считается последний герой: очередь начнётся с первого, а поле рисуется как обычно
  busy=true;S.cur=S.players.length-1;S.phase='intro';const g=S;
  S.players.forEach((q,i)=>pill(i));
  introCamera().then(()=>{busy=false;if(S===g&&!S.over&&S.phase==='intro'){S.cur=-1;nextTurn();}});
}
/* ---------- облёт камеры в начале партии ----------
   Всё поле сверху (куда идти) → плавное приближение к логову дракона → перелёт к герою игрока.
   Анимация — CSS-трансформацией поля; в конце поле переходит в обычный масштаб ровно с того же вида.
   Нажатие на экран пропускает облёт. */
let introOn=false,introSkipAt=0;
function introCamera(){
  return new Promise(done=>{
    const st=stage,bx=box,finalZoom=zoom;
    const mine=S.online?S.players.find(q=>q.net===NET.id):null;
    const hero=mine||S.players.find(q=>!q.cpu)||S.players[0];
    introOn=true;zoom=false;size();
    const s1=W/N,bw=bx.clientWidth,bh=bx.clientHeight;
    const pad=parseFloat(getComputedStyle(bx).paddingLeft)||0,offX=st.offsetLeft,offY=st.offsetTop;
    // вид в конце: как после обычного масштаба и follow() на героя
    let kEnd=1,txEnd=0,tyEnd=0;
    if(finalZoom){
      const fit=Math.floor(Math.min(bw,bh)/N)*N,zc=Math.max(28,Math.floor(Math.min(bw,bh)/21)*3),W2=Math.max(fit,Math.round(zc*N*(finalZoom===2?1.5:1))),s2=W2/N;
      kEnd=s2/s1;
      const axis=(cpos,client,off)=>{const inner=client-2*pad;
        const o2=pad+Math.max(0,(inner-W2)/2),max=Math.max(0,W2+2*pad-client);
        const sl=Math.min(max,Math.max(0,cpos*s2+s2/2-client/2));return{t:o2-sl-off,sl};};
      const ax=axis(hero.c,bw,offX),ay=axis(hero.r,bh,offY);txEnd=ax.t;tyEnd=ay.t;introCamera.sl=[ax.sl,ay.sl];
    }else{
      // поле и так целиком на экране — подсветим героя лёгким приближением и вернёмся
      kEnd=1;txEnd=0;tyEnd=0;
    }
    // вид на логово: в кадре около 7×7 клеток
    const kL=Math.min(4,Math.max(1.6,Math.min(bw,bh)/(7*s1))),lc=(C+0.5)*s1;
    const tL=[bw/2-offX-kL*lc,bh/2-offY-kL*lc];
    const KEY=[{t:0,k:1,x:0,y:0},{t:1300,k:1,x:0,y:0},{t:2900,k:kL,x:tL[0],y:tL[1]},{t:3800,k:kL,x:tL[0],y:tL[1]},{t:5300,k:kEnd,x:txEnd,y:tyEnd}];
    const T=KEY[KEY.length-1].t;
    const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
    const set=(k,x,y)=>{st.style.transform=`translate(${x}px,${y}px) scale(${k})`;};
    introOn=true;bx.style.overflow='hidden';st.style.transformOrigin='0 0';st.style.willChange='transform';
    // в «Спуске» логова нет — подсказка о его цели: найти лестницу вниз
    toast(COOP()?'Найдите лестницу вниз — встал на неё один, спускается весь отряд.':'Логово дракона — в центре подземелья. Набери золота и вернись живым!',3200);
    const t0=performance.now();let ended=false;
    const finish=()=>{if(ended)return;ended=true;introOn=false;introSkipAt=performance.now();
      document.removeEventListener('pointerdown',skip,true);
      st.style.transform='';st.style.willChange='';bx.style.overflow='';
      zoom=finalZoom;size();
      if(finalZoom&&introCamera.sl){bx.scrollLeft=introCamera.sl[0];bx.scrollTop=introCamera.sl[1];}
      done();};
    const skip=e=>{if(!$('modal').hidden)return;finish();};
    document.addEventListener('pointerdown',skip,true);
    const step=now=>{
      if(ended)return;
      const t=Math.min(T,now-t0);
      let i=0;while(i<KEY.length-2&&t>KEY[i+1].t)i++;
      const a=KEY[i],b=KEY[i+1],u=ease(Math.min(1,(t-a.t)/(b.t-a.t||1)));
      // масштаб — по логарифму, чтобы приближение шло равномерно
      const k=Math.exp(Math.log(a.k)+(Math.log(b.k)-Math.log(a.k))*u);
      // сдвиг пересчитываем через точку экрана, к которой летит камера, — без «рыскания»
      const ca=[(bw/2-offX-a.x)/a.k,(bh/2-offY-a.y)/a.k],cb=[(bw/2-offX-b.x)/b.k,(bh/2-offY-b.y)/b.k];
      const cx=ca[0]+(cb[0]-ca[0])*u,cy=ca[1]+(cb[1]-ca[1])*u;
      set(k,bw/2-offX-k*cx,bh/2-offY-k*cy);
      if(t>=T){finish();return;}
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
