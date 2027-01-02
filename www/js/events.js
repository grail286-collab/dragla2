// что может утащить кобольд: [поле героя, название в винительном падеже]
// кобольд-вор с добычей удирает: в начале каждого хода обворованного героя делает 1 шаг прочь от него.
// Не догнали за KOBOLD_TURNS ходов — скрылся навсегда; добежал до края подземелья — сбежал раньше.
const KOBOLD_TURNS=4;
function koboldTick(p){
  const idx=S.players.indexOf(p);let moved=false;
  const list=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++){const st=cell(r,c).stash;if(st&&st.kind==='kobold'&&st.owner===idx)list.push([r,c,st]);}
  for(const [r,c,st] of list){
    const gone=t=>{cell(r,c).stash=null;boardFull=true;moved=true;addLog(t);toast(t,3200);};
    if(!alive(p)){gone('Кобольд-вор скрылся в темноте с добычей.');continue;}
    st.left=(st.left??KOBOLD_TURNS)-1;
    if(st.left<=0){gone(`Кобольд-вор скрылся навсегда — ${st.text} не вернуть.`);if(st.quest)S.kLost=true;continue;}
    // в миссии кобольд устал: удирает через ход и только когда герой подобрался близко
    if(st.slow&&(st.left%2||Math.abs(r-p.r)+Math.abs(c-p.c)>3)){boardFull=true;moved=true;continue;}
    const far=([a,b])=>Math.abs(a-p.r)+Math.abs(b-p.c);
    const opts=['U','R','D','L'].map(d=>[r+D[d][0],c+D[d][1]]).filter(([a,b])=>walkable(a,b)&&!cell(a,b).stash&&!S.players.some(q=>alive(q)&&q.r===a&&q.c===b)&&!(st.quest&&edgeDist(a,b)<2));
    if(!opts.length){boardFull=true;continue;}
    const best=Math.max(...opts.map(far)),top=opts.filter(o=>far(o)===best),[a,b]=top[rnd(top.length)];
    cell(r,c).stash=null;
    if(onEdge(a,b)){gone(`Кобольд-вор добежал до края подземелья и сбежал — ${st.text} не вернуть.`);if(st.quest)S.kLost=true;continue;}
    cell(a,b).stash=st;boardFull=true;moved=true;
  }
  if(moved)render();
}
const STEALABLE=[['potions','зелье здоровья'],['bombs','сонную бомбу'],['sword','старый меч'],['silver','серебряный клинок'],['shield','щит'],['pick','кирку'],['rope','верёвку'],['luck','амулет удачи'],['hasteP','зелье скорости'],['key','медный ключ']];
function koboldSteal(p){
  const have=STEALABLE.filter(([k])=>typeof p[k]==='number'?p[k]>0:!!p[k]);
  if(!have.length){const g=Math.ceil(p.gold*0.2);p.gold-=g;return{gold:g,text:g?`${g} ${plural(g,'золотой','золотых','золотых')}`:'пустой мешок'};}
  const [k,n]=have[rnd(have.length)];let v;
  if(typeof p[k]==='number'){if(k==='luck'||k==='haste'){v=p[k];p[k]=0;}else{v=1;p[k]--;}}else{v=true;p[k]=false;}
  return{item:k,val:v,text:n};
}
function giveBack(p,st){
  if(st.gold)p.gold+=st.gold;
  if(st.item){if(typeof st.val==='number')p[st.item]=(p[st.item]||0)+st.val;else if(p[st.item])p.gold+=20;else p[st.item]=true;}
}
// куда удирает кобольд: соседняя клетка без другого тайника
function koboldSpot(p){
  const sp=['U','R','D','L'].map(d=>[p.r+D[d][0],p.c+D[d][1]]).filter(([r,c])=>walkable(r,c)&&!cell(r,c).stash);
  return sp.length?sp[rnd(sp.length)]:null;
}
// pp — герой или [герой, характеристика, можно ли закрыть «Плащом-щитом»]
const rollOpts=(pp,dc,b,bt,outcome)=>{const [p,st,guard,combat]=Array.isArray(pp)?pp:[pp];return{st,pl:p,guard:!!guard,combat:!!combat,dc,bonus:b,bonusText:bt,forced:p.jinxTurn?1:0,outcome:(r,win,tot)=>{if(p.luck>0)p.luck--;return outcome(r,win,tot);}};};
async function koboldFight(p){
  sfx('monster');
  const wb=weaponB(p),lb=p.luck>0?3:0,cb=curseB(p);let stolen=null;
  await modal({icon:'☠',tone:'fire',img:'img/mon-kobold.jpg',title:'Кобольд-вор',sub:'Монстр · бой',
    text:'Зелёный пройдоха волочёт мешок больше себя и уже приглядывается к твоему снаряжению.\n\nПри поражении он не ранит, а утащит предмет и удерёт на соседнюю клетку. Догонишь — вернёшь.',
    roll:rollOpts([p,'int',false,1],12,wb.b+lb+cb,bonusT(wb.t,lb?'амулет':'',cb?penLabel(p):''),(r,win)=>{
      let t;
      if(win){sfx('kill');const g=tvLootGold(between([15,30]));p.gold+=g;t=`Кобольд повержен! В его мешке ${g} золотых.`+trophy(p,3);}
      else{stolen=koboldSteal(p);t=`Кобольд выхватил ${stolen.text} и удрал!`;}
      addLog(`Кобольд-вор (${p.name}): ${t}`);return t;})});
  if(stolen){const sp=koboldSpot(p);
    if(sp){cell(sp[0],sp[1]).stash={kind:'kobold',...stolen,from:p.name,owner:S.players.indexOf(p),left:KOBOLD_TURNS};boardFull=true;render();
      toast(`Кобольд удирает! Догони его за ${KOBOLD_TURNS} ${plural(KOBOLD_TURNS,'ход','хода','ходов')}, пока он не добежал до края.`,4000);addLog('Кобольд-вор удирает с добычей.');}
    else addLog('Кобольд юркнул в щель — добыча пропала.');}
}
async function koboldChase(p,x,st){
  sfx('monster');
  const wb=weaponB(p),lb=p.luck>0?3:0,cb=curseB(p);
  await modal({icon:'☠',tone:'gold',img:'img/mon-kobold.jpg',title:'Кобольд загнан в угол',sub:'Погоня',
    text:`Вот он, воришка! Прижимает к себе ${st.text}${st.from&&st.from!==p.name?` — добычу, отнятую у героя ${st.from}`:''}.\n\n${st.quest?'Победа — забираешь всё себе. Провал — кобольд вывернется и отскочит на соседнюю клетку.':'Победа — забираешь всё себе. Провал — кобольд юркнёт в щель навсегда.'}`,
    roll:rollOpts([p,'dex',false,1],10,wb.b+lb+cb,bonusT(wb.t,lb?'амулет':'',cb?penLabel(p):''),(r,win)=>{
      let t;x.stash=null;boardFull=true;
      if(st.quest){
        if(win)S.kCaught=true;
        else{const sp=koboldSpot(p);if(sp){cell(sp[0],sp[1]).stash=st;t='Кобольд вывернулся из рук и отскочил в сторону! Лови его!';addLog(`Погоня за кобольдом (${p.name}): ${t}`);return t;}S.kLost=true;}}
      if(win){sfx('coins');giveBack(p,st);const g=tvLootGold(between([10,20]));p.gold+=g;t=`Попался! Ты забираешь ${st.text} и ещё ${g} золотых из его мешка.`;}
      else t='Кобольд юркнул в щель и исчез вместе с добычей.';
      addLog(`Погоня за кобольдом (${p.name}): ${t}`);return t;})});
}
// гонг культиста: дракон проснётся раньше (режим «Пробуждение») или риск в логове растёт у всех
function gong(){
  if(S.rules==='wake'&&!S.awake){
    const L=wakeLen(),was=S.round;S.round=Math.min(S.round+2,L-1);
    if(was<Math.ceil(L*0.75)&&S.round>=Math.ceil(L*0.75))S.stageNews=2;else if(was<Math.ceil(L*0.5)&&S.round>=Math.ceil(L*0.5))S.stageNews=1;
    return'Гул гонга катится по подземелью — дракон проснётся на 2 раунда раньше.';}
  S.gong=(S.gong||0)+5;return'Гул гонга катится по подземелью — сон дракона тревожнее: риск в логове +5% для всех.';
}
async function cultistFight(p){
  sfx('monster');
  const wb=weaponB(p),lb=p.luck>0?3:0,cb=curseB(p),aw=!!S.awake;
  const pen=aw?'−1 ♥ — проклятие культиста':S.rules==='wake'?'он ударит в гонг, и дракон проснётся на 2 раунда раньше':'он ударит в гонг, и риск в логове вырастет на 5% для всех';
  await modal({icon:'☠',tone:'fire',img:'img/mon-cultist.jpg',title:'Культист дракона',sub:'Монстр · бой',
    text:`Фанатик в лохмотьях с драконьей меткой поднимает светящийся посох. Он хочет, чтобы хозяин проснулся.\n\nПри поражении: ${pen}.`,
    roll:rollOpts([p,'int',aw,1],13,wb.b+lb+cb,bonusT(wb.t,lb?'амулет':'',cb?penLabel(p):''),(r,win)=>{
      let t;
      if(win){sfx('kill');const g=tvLootGold(between([40,60]));p.gold+=g;t=`Культист повержен! В его сумке ${g} золотых.`+trophy(p,4);
        if(RNG()<0.3){const id=randomScroll();p.scrolls=p.scrolls||[];p.scrolls.push(id);t+=` И свиток «${SCROLLS[id].n}».`;}}
      else if(aw)t=shieldSave(p)?'Проклятие ударило в щит — он раскололся, но ты цел.':`Культист проклинает тебя: ${harm(p,{dmg:1})}.`;
      else{sfx('trap');quakeShake(1);t=gong();}
      addLog(`Культист (${p.name}): ${t}`);return t;})});
}
async function whelpMeet(p){
  sfx('monster');
  const can=p.gold>=30,wake=S.rules==='wake';
  const rage=wake?(S.awake?'мать-дракон в ярости — пламя сразу расползётся на кольцо дальше':'мать-дракон проснётся сразу'):'мать-дракон придёт в ярость: риск в логове +15% для всех до конца партии';
  const v=await modal({icon:'🐉',tone:'gold',img:'img/mon-whelp.jpg',title:'Детёныш дракона',sub:'Встреча',
    text:`Посреди коридора сидит дракончик и сердито пыхтит дымом. Он маленький — но где-то рядом его мама.\n\nСразиться (d20, нужно 12): победа даст +60 золотых, но ${rage}. Проиграешь — −1 ♥.\n${can?'Откупиться: 30 золотых — и дракончик довольно уползёт.':'Откупиться нечем. Можно прогнать его (d20, нужно 10, провал — −1 ♥).'}`,
    buttons:[can?{label:'Откупиться — 30 золотых',cls:'primary',value:'pay'}:{label:'Прогнать · нужно 10 на d20',cls:'primary',value:'shoo'},{label:'Сразиться · нужно 12 на d20',cls:'danger',value:'fight'}],
    cpuPick:()=>can?'pay':'shoo'});
  if(v==='pay'){p.gold-=30;sfx('coins');addLog(`${p.name} откупился от детёныша дракона: −30 золотых.`);render();
    await modal({icon:'🐉',tone:'good',img:'img/mon-whelp.jpg',title:'Дракончик доволен',sub:'Детёныш дракона',text:'Дракончик сгрёб монеты, довольно чихнул искрами и уполз в темноту. −30 золотых.'});return;}
  const fight=v==='fight',wb=fight?weaponB(p):{b:0,t:''},lb=p.luck>0?3:0,cb=curseB(p);let won=false;
  await modal({icon:'🐉',tone:'fire',img:'img/mon-whelp.jpg',title:fight?'Бой с дракончиком':'Прогнать дракончика',sub:'Детёныш дракона',
    text:fight?'Дракончик мал, но зубаст.':'Топнуть, крикнуть, замахнуться — авось убежит.',
    roll:rollOpts([p,fight?'str':'dex',true,fight],fight?12:10,wb.b+lb+cb,bonusT(wb.t,lb?'амулет':'',cb?penLabel(p):''),(r,win)=>{
      let t;won=win;
      if(win&&fight){sfx('kill');const g=tvLootGold(60);p.gold+=g;t=`Дракончик повержен: +${g} золотых. Но из глубины подземелья уже доносится страшный рёв…`+trophy(p,6);}
      else if(win)t='Дракончик фыркнул и убежал.';
      else t=shieldSave(p)?'Дракончик вцепился в щит — щит раскололся, но ты цел.':`Дракончик кусается и удирает: ${harm(p,{dmg:1})}.`;
      addLog(`Детёныш дракона (${p.name}): ${t}`);return t;})});
  if(won&&fight){
    if(wake&&!S.awake){S.awake=true;S.fire=2;S.round=Math.max(S.round,wakeLen());S.wakeNews=true;boardDirty=true;boardFull=true;addLog('Мать-дракон проснулась от рёва детёныша!');await wakeNews();}
    else if(wake){S.fire=Math.min(C,S.fire+1);boardDirty=true;boardFull=true;sfx('wakeup');quakeShake(2);addLog('Мать-дракон в ярости: пламя расползлось дальше.');
      await modal({icon:'🔥',tone:'fire',img:'img/dragon_fire.jpg',title:'Ярость матери',sub:'Детёныш дракона',text:'Рёв сотрясает своды — пламя разом расползается на кольцо дальше. Беги!'});}
    else{S.rage=15;sfx('wakeup');quakeShake(2);addLog('Мать-дракон в ярости: риск в логове +15% для всех.');
      await modal({icon:'🐉',tone:'fire',img:'img/dragon-sleep.jpg',title:'Ярость матери',sub:'Детёныш дракона',text:'Из логова доносится глухое рычание. Мать-дракон почуяла беду и спит вполглаза: до конца партии риск в логове +15% для всех героев.'});}
  }
}
/* ---------- братья-грибы: бродячие торговцы ----------
   Мухомор торгует зельями и свитками, Боровик — оружием и снаряжением. Братья хвалят друг друга.
   Сонных бомб у них нет. Верёвка Боровика гнилая: рвётся над пропастью в 70% переходов. */
const SHOP={
  P:{who:'Мухомор',title:'Мухомор-зельевар',img:'img/merchant-potions.jpg',bro:'Боровик',
    hi:['«Пс-с-с, искатель! Зелья, свитки — свежайшие, сам настаивал на плесени!»','«Капельку здоровья? Свиток на удачу? Мухомор плохого не держит… почти.»'],
    ad:['Нужна сталь — ищи моего брата Боровика: у него мечи острее моих зубов.','Брат Боровик торгует железом где-то в тоннелях. Скажи, что от Мухомора — он не сделает скидку, но улыбнётся!']},
  W:{who:'Боровик',title:'Боровик-старьёвщик',img:'img/merchant-arms.jpg',bro:'Мухомор',
    hi:['«Железо, щиты, кирки! Всё с мертвецов… то есть почти новое!»','«Хе-хе… Подходи, не бойся. Снаряжение для смелых — недорого.»'],
    ad:['А зелья бери у брата Мухомора — его отвар даже мёртвого на ноги поставит. Ну, иногда.','Брат Мухомор варит зелья где-то неподалёку. Хвали его варево — он любит лесть.']},
};
function shopItems(p,kind,scr){
  if(kind==='P')return[
    {k:'potion',n:'Зелье здоровья ✚',d:'+1 ♥ в любой ход',price:40,ok:()=>true,buy:()=>{p.potions++;}},
    ...(coopOn()?[{k:'medkit',n:'Набор первой помощи 🩹',d:'поднимает упавшего союзника (0 ♥). 2 использования',price:50,ok:()=>true,buy:()=>{p.medkit=(p.medkit||0)+MK_CH;}}]:[]),
    {k:'haste',n:'Зелье скорости »',d:'3 хода +1 шаг (пить из инвентаря)',price:35,ok:()=>true,buy:()=>{p.hasteP=(p.hasteP||0)+1;}},
    ...scr.map((id,i)=>({k:'s'+i,n:`${/^Свиток/.test(SCROLLS[id].n)?SCROLLS[id].n:'Свиток «'+SCROLLS[id].n+'»'} §`,d:SCROLLS[id].d.split(/\.\s/)[0].replace(/\.$/,''),price:45,iconImg:SCROLL_IMG,ok:()=>!scr.bought||!scr.bought.includes(i),buy:()=>{p.scrolls=p.scrolls||[];p.scrolls.push(id);(scr.bought=scr.bought||[]).push(i);}}))];
  return[
    {k:'sword',n:'Старый меч †',d:'+2 в бою',price:55,ok:()=>!p.sword,buy:()=>{p.sword=true;}},
    {k:'shield',n:'Щит ⛨',d:'примет один удар',price:45,ok:()=>!p.shield,buy:()=>{p.shield=true;}},
    {k:'silver',n:'Серебряный клинок †',d:'+5 против нежити',price:60,ok:()=>!p.silver,buy:()=>{p.silver=true;}},
    {k:'pick',n:'Кирка ⚒',d:'пробьёт стену из тупика',price:35,ok:()=>!p.pick,buy:()=>{p.pick=true;}},
    {k:'amulet',n:'Амулет удачи ☘',d:'+3 к трём проверкам',price:40,ok:()=>!(p.luck>0),buy:()=>{p.luck=3;}},
    {k:'mantle',n:'Огнестойкая мантия ♨',d:'спасёт от пламени дракона в логове',price:300,ok:()=>!p.mantle,buy:()=>{p.mantle=true;}},
    {k:'rope',n:'Верёвка «почти новая» ➰',d:'гнилая: рвётся в 70% случаев',price:25,ok:()=>!p.rope,buy:()=>{p.rope=true;p.ropeWorn=true;}},
    // t195 (ПРЕДЛОЖЕНИЕ): 5 стрел / 5 болтов за 10 золотых; покупает любой герой, боеприпасы получает стрелок отряда (с наименьшим запасом); товара нет, если нужного стрелка в отряде нет или его колчан полон
    ...['archer','ranger'].map(id=>({k:'ammo_'+id,n:`${AMMO[id].n} ×${AMMO_PACK} ${AMMO[id].ic}`,d:`+${AMMO_PACK} ${AMMO[id].gen} ${id==='archer'?'Лучнице':'Следопыту'}${ammoTarget(p,id)&&ammoTarget(p,id)!==p?' ('+ammoTarget(p,id).name+')':''}`,price:AMMO_PRICE,
      ok:()=>{if(!coopOn())return false;const q=ammoTarget(p,id);return !!q&&ammoOf(q)<AMMO[id].max;},buy:()=>{const q=ammoGive(p,id,AMMO_PACK);if(q&&q!==p)addLog(`${q.name} получает: ${AMMO[id].n.toLowerCase()} ×${AMMO_PACK}.`);}}))].filter(it=>!coopOn()||!['rope','mantle','pick'].includes(it.k)).filter(it=>coopOn()||!/^ammo_/.test(it.k));
}
async function merchant(p,kind){
  const M=SHOP[kind];sfx('shroom');
  const scr=kind==='P'?(()=>{const a=randomScroll();let b=randomScroll();for(let i=0;i<4&&b===a;i++)b=randomScroll();return a===b?[a]:[a,b];})():[];
  const items=shopItems(p,kind,scr);
  addLog(`${p.name} встретил торговца: ${M.title}.`);
  let spent=0;
  const cpuPick=(can)=>{const has=k=>can.some(it=>it.k===k);
    if(kind==='P'&&has('medkit')&&!(p.medkit>0)&&p.gold>=90)return'medkit';
    if(kind==='P'&&has('potion')&&p.potions<1&&p.gold>=90)return'potion';
    if(kind==='W'&&has('ammo_archer')&&p.gold>=30&&(ammoTarget(p,'archer').ammo||0)<=5)return'ammo_archer';   // t195
    if(kind==='W'&&has('ammo_ranger')&&p.gold>=30&&(ammoTarget(p,'ranger').ammo||0)<=4)return'ammo_ranger';
    if(kind==='W'&&has('sword')&&p.gold>=140)return'sword';
    if(kind==='W'&&has('shield')&&p.gold>=200)return'shield';
    if(kind==='W'&&has('mantle')&&p.gold>=520)return'mantle';
    return'leave';};
  for(;;){
    // t247: список — только кнопки с названиями; пояснение предмета — во втором окне («Купить» / «Назад»)
    const av=items.filter(it=>it.ok()),can=av.filter(it=>p.gold>=it.price);
    const v=await modal({icon:'⚖',tone:'gold',img:M.img,title:M.title,sub:`💰 ${p.gold}`,text:av.length?'':'Товар кончился!',
      buttons:[...av.map(it=>({label:`${it.n.replace(/ [^ ]+$/,'')} — ${it.price}`,cls:p.gold>=it.price?'':'dim',value:it.k,...(it.iconImg?{iconImg:it.iconImg}:{})})),{label:spent?'Спасибо, хватит':'Уйти',cls:'primary',value:'leave'}],
      cpuPick:()=>cpuPick(can)});
    const it=items.find(x=>x.k===v);
    if(!it||v==='leave')break;
    const ok=p.gold>=it.price&&it.ok();
    const w=await modal({icon:'⚖',...(it.iconImg?{iconImg:it.iconImg,iconCls:'ic'}:{}),tone:'gold',title:it.n.replace(/ [^ ]+$/,''),sub:`${it.price} 💰 · в мешке ${p.gold}`,text:it.d.charAt(0).toUpperCase()+it.d.slice(1)+(p.gold<it.price?'\n\nНе хватает золота.':''),
      buttons:[{label:`Купить — ${it.price}`,cls:ok?'primary':'dim',value:ok?'buy':'noGold'},{label:'Назад',value:'back'}],
      cpuPick:()=>v===cpuPick(can)?'buy':'back'});
    if(w!=='buy')continue;
    p.gold-=it.price;spent+=it.price;it.buy();sfx('coins');
    addLog(`${p.name} купил у ${M.who}а: ${it.n.replace(/ [^ ]+$/,'')} за ${it.price} золотых.`);render();
    if(it.k==='rope'&&!p.cpu)toast('Боровик клянётся, что верёвка «почти новая». Пахнет плесенью…',3600);
  }
  if(spent)addLog(`${M.who}: «Заходи ещё! И передай привет брату ${M.bro}у!»`);
}
/* ---------- мешок погибшего героя ----------
   Погибший в подземелье оставляет мешок на клетке. Вошедший на неё: 50% — мешок цел (крысы погрызли: 50–100% золота),
   20% — пусто, 30% — зомби павшего героя (проклятие дракона; после пробуждения — 50%). Зомби: d20 против 14, нежить. */
async function stashAt(p){
  const x=cell(p.r,p.c),st=x.stash;if(!st||!alive(p))return;
  if(st.kind==='kobold'){await koboldChase(p,x,st);return;}
  const zc=S.awake?0.5:0.3,v=st.zombie?0:RNG(),port=st.portrait!=null?PORTRAITS[st.portrait]:null;
  if(v<zc){
    sfx('monster');
    const wb=weaponB(p,{undead:1}),lb=p.luck>0?3:0,cb=curseB(p);
    await modal({icon:'☠',iconImg:port,iconCls:'zombie',tone:'fire',img:'img/dead_hero_on_map.jpg',title:`Зомби ${st.name}`,sub:'Проклятие дракона',
      text:`${st.zombie?`Зомби ${st.name} всё ещё сторожит свой мешок.`:`Ты тянешься к мешку — и мёртвые пальцы хватают тебя за руку. Проклятие дракона подняло павшего: перед тобой зомби ${st.name}!`}\n\nПобеда — весь мешок твой: ${st.gold} золотых. Поражение — −1 ♥, а зомби останется на клетке.${p.shield?' Щит примет удар.':''}`,
      roll:rollOpts([p,'spi',true,1],14,wb.b+lb+cb,bonusT(wb.t,lb?'амулет':'',cb?penLabel(p):''),(r,win)=>{
        let t;
        if(win){sfx('coins');p.gold+=st.gold;x.stash=null;boardFull=true;t=`Зомби рассыпался прахом. Мешок твой: +${st.gold} золотых.`;}
        else{st.zombie=true;boardFull=true;t=shieldSave(p)?'Зомби обрушил удар на щит — щит раскололся, но ты цел. Зомби остался сторожить мешок.':`Зомби отбросил тебя: ${harm(p,{dmg:1})}. Мешок он не отдаст.`;}
        addLog(`Зомби ${st.name} (${p.name}): ${t}`);return t;})});
    render();
    if(p.hp<=0&&p.mode!=='dead')await die(p,'Зомби оказался сильнее. Герой выбывает из игры.','☠','Погиб');
    return;
  }
  x.stash=null;boardFull=true;
  if(v<zc+0.2){addLog(`${p.name}: мешок героя ${st.name} пуст.`);render();
    await modal({icon:'☠',tone:'line',img:'img/dead_hero_on_map.jpg',title:'Пустой мешок',sub:`Здесь погиб ${st.name}`,text:'Ты развязываешь мешок… пусто. Кто-то побывал здесь раньше — вокруг следы крысиных лап.'});return;}
  const g=Math.max(1,Math.round(st.gold*(0.5+RNG()*0.5)));p.gold+=g;sfx('coins');addLog(`${p.name} подобрал мешок героя ${st.name}: +${g} золотых.`);render();
  await modal({icon:'$',tone:'gold',img:'img/dead_hero_on_map.jpg',title:'Мешок павшего героя',sub:`Здесь погиб ${st.name}`,
    text:`Среди костей лежит мешок героя ${st.name}. Крысы успели погрызть его, но кое-что осталось: +${g} золотых.`});
}
// огнестойкая мантия: герой переживает пламя пробуждённого дракона — 1 ♥ и половина золота
function mantleSave(q){
  const lost=Math.floor(q.gold*0.5);q.gold-=lost;q.hp=1;q.mantle=false;q.saved=true;buzz([200,80,200]);sfx('fireOut');
  addLog(`${q.name}: огнестойкая мантия спасла от пламени дракона (1 ♥, −${lost} золотых). Мантия сгорела.`);return lost;
}
/* ---------- t127: реклама ВК в партии ----------
   Всё, что меняет состояние партии (второй шанс, зелье за ролик), идёт через синхронные окна партии (в сети — одинаково на всех телефонах):
   окно принадлежит павшему/ходящему игроку, ролик смотрит только он, исход («награда» / «не вышло») уходит остальным обычным нажатием кнопки.
   Решение «показывать ли предложение» в сети не зависит от того, есть ли реклама у кого-то на телефоне (иначе партии разошлись бы). */
const adKey=()=>coopOn()?(S.depth||1):0;                       // «Спуск»: лимит считается на этаж; остальные режимы — на партию
const adLeft=(p,k)=>!(p.adu&&p.adu[k]===adKey());
const adMark=(p,k)=>{p.adu=p.adu||{};p.adu[k]=adKey();};
const adHere=()=>!!(S&&!S.over&&!S.training&&!(S.mission&&/^L\d/.test(S.mission)));   // не обучение и не уроки
const adBreakOK=()=>!!(S&&!S.training&&!(S.mission&&/^L\d/.test(S.mission)));
const adSleep=ms=>new Promise(r=>setTimeout(r,ms));
window.__adCtx=()=>({inGame:!!(S&&!S.over),menuFlow:!!window.__menuDlg});
// музыка, атмосфера и звуки игры — на паузу на время ролика
window.__adAudio=on=>{
  try{
    if(on){if(musicTrack)try{musicTrack.pause();}catch(e){}try{if(window.ambPause)ambPause(true);}catch(e){}if(AC)try{AC.suspend();}catch(e){}}
    else{try{if(window.ambPause)ambPause(false);}catch(e){}if(AC)try{AC.resume();}catch(e){}
      if(musicOn&&musicTrack){const pr=musicTrack.play();if(pr&&pr.catch)pr.catch(()=>{});}}
  }catch(e){}
};
// полноэкранная реклама между экранами: общий кулдаун 30 с, не на заставке/обучении; ошибка рекламы игру не ломает
async function adBreak(reason){
  try{if(!window.AD||!AD.on()||!adBreakOK())return false;return await AD.interstitial(reason);}catch(e){return false;}
}
// окно-предложение: «посмотреть ролик за награду». → 'ok' (награда положена) | 'fail' (ролик не вышел) | 'no' (отказ) | null
async function adOffer(o){
  const p=o.p,mine=isLocal(p)&&!p.cpu;
  const pr=modal({owner:p,icon:o.icon,tone:o.tone||'gold',img:o.img,title:o.title,sub:p.name,text:o.text,
    cpuPick:()=>MODAL&&MODAL.stage>1?'fail':'no',   // компьютер/ушедший игрок за ролик не платит
    buttons:[{label:o.yes,cls:'primary',value:'ad',onClick:()=>adRun(p,mine)},{label:o.no,value:'no'}]});
  if(S.online&&mine&&!(window.AD&&AD.canReward())){const b=$('mbtns').querySelector('button');if(b)b.hidden=true;}   // у этого игрока рекламы нет — только «отказ»
  return await pr;
}
// нажали «смотреть» (на всех телефонах одновременно): вторая стадия окна; ролик идёт только у хозяина окна
function adRun(p,mine){
  const m=MODAL;if(!m||!m.setBtns)return;
  m.setBtns([{label:'⏳ Идёт ролик…',value:'wait'},{label:'Награда получена',cls:'primary',value:'ok'},{label:'Не вышло',value:'fail'}]);
  const bs=[...$('mbtns').querySelectorAll('button')];if(bs[0])bs[0].disabled=true;if(bs[1])bs[1].hidden=true;if(bs[2])bs[2].hidden=true;
  $('mtext').textContent=mine?'Смотри ролик до конца — награда выдастся сама.':`${p.name} смотрит ролик… остальные ждут (не дольше ${Math.round(AD.cfg.rewardCapMs/1000)} с).`;
  m.dl=Date.now()+AD.cfg.rewardCapMs+8000;   // в сети: страховка от зависшего ролика (см. интервал ниже)
  if(!mine)return;
  (async()=>{const r=await AD.rewarded();await adSleep(60);const b=$('mbtns').querySelectorAll('button')[r.ok?1:2];if(MODAL===m&&b)b.click();})();
}
// сетевая страховка: хозяин окна пропал посреди ролика — через ~100 с все телефоны одинаково «нажимают» за него «не вышло»
setInterval(()=>{
  try{
    if(!S||!S.online||S.over||!MODAL||!MODAL.sync||!MODAL.dl||!MODAL.owner)return;
    const o=MODAL.owner,mine=isLocal(o);if(Date.now()<MODAL.dl+(mine?0:6000))return;
    const st=timerState();if(!st||!st.who)return;
    if(MODAL.dlSent===st.key)return;MODAL.dlSent=st.key;
    netSend({t:'input',d:{a:'timeout',k:st.key,s:S.players.indexOf(o),turn:S.turnNo,n:Math.random().toString(36).slice(2,10)+Date.now().toString(36)}});
  }catch(e){}
},1000);
// «Второй шанс»: вместо обычного окна гибели — то же окно с кнопкой «ролик → встать с 1 ♥». false — не предлагали; 'ok' — встал; 'no' — отказ/не вышло (окно уже показано)
async function adSecond(p,text,icon,title,img){
  try{
    if(p.cpu||!adHere()||!adLeft(p,'sc'))return false;
    if(S.online){if(S.players[S.cur]!==p)return false;}                       // сеть: только на своём ходу — владелец окна тот же, что и раньше
    else if(!(window.AD&&AD.on()&&AD.canReward()))return false;               // офлайн: только если ролик доступен
    const coop=coopOn();
    const v=await adOffer({p,icon,tone:'fire',img,title,
      text:(text?text+'\n\n':'')+'✚ Второй шанс: посмотри короткий ролик — и герой встанет с 1 ♥ (золото и вещи останутся при нём). Один раз '+(coop?'на этаж.':'за партию.'),
      yes:'▶ Ролик → встать с 1 ♥',no:coop?'Остаться без сил':'Принять судьбу'});
    if(v==='ok'){p.hp=1;p.stun=0;adMark(p,'sc');sfx('potion');buzz([120,60,120]);addLog(`${p.name}: второй шанс — герой встаёт с 1 ♥.`);render();toast(`${p.name} встаёт с 1 ♥`,3000);return 'ok';}
    if(v==='fail')toast('Ролик не вышел — второй шанс не выдан.',3200);
    return 'no';
  }catch(e){console.warn('adSecond',e);return false;}
}
// «Зелье за рекламу»: зелий 0 — на серой кнопке значок ▶. Раз за партию (в «Спуске» — раз на этаж) на героя
const adPotDet=p=>!!p&&alive(p)&&!p.cpu&&!(p.potions>0)&&adLeft(p,'pot')&&adHere();
const adPotAvail=p=>adPotDet(p)&&isLocal(p)&&!!(window.AD&&AD.canReward());
async function adPotion(){
  const p=P();if(!adPotDet(p)||busy)return;
  const pop=$('rollpop'),wasRoll=S.phase==='roll';if(pop)pop.hidden=true;
  busy=true;
  try{
    const v=await adOffer({p,icon:'✚',tone:'good',img:'img/item-potion.jpg',title:'Зелье за рекламу',
      text:'Зелий здоровья нет. Награда: +1 зелье ✚ — оно сразу окажется в сумке. Посмотри короткий ролик. Один раз '+(coopOn()?'на этаж.':'за партию.'),
      yes:'▶ Ролик → +1 зелье ✚',no:'Не нужно'});
    if(v==='ok'){p.potions=(p.potions||0)+1;adMark(p,'pot');sfx('potion');addLog(`${p.name}: зелье за ролик (+1 ✚).`);}
    else if(v==='fail')toast('Ролик не вышел — зелье не выдано.',3200);
  }finally{busy=false;}
  if(S.over)return;
  render();
  if(S.phase==='roll'&&wasRoll&&P()===p)showRollPop(p);
}
// «Подарок дня» в главном меню: ролик → награда в следующей партии (против ИИ / на одном устройстве), раз в сутки
const AD_GIFT={potion:'зелье здоровья ✚ (+1)',scroll:'случайный свиток § (+1)',gold:()=>`${AD.cfg.dailyGold} золотых`};
const adGiftName=k=>typeof AD_GIFT[k]==='function'?AD_GIFT[k]():AD_GIFT[k];
async function dailyGift(){
  const D=AD.daily;
  if(D.claimedToday()){const l=D.load();
    await modal({local:true,icon:'🎁',tone:'gold',title:'Подарок дня',text:`Сегодняшний подарок уже получен${l.pending?': '+adGiftName(l.pending.kind)+' ждёт тебя в следующей партии':''}. Новый — завтра.`,buttons:[{label:'Хорошо',cls:'primary',value:true}]});return;}
  const k=D.kind();
  const v=await modal({local:true,icon:'🎁',tone:'gold',title:'Подарок дня',sub:'Раз в сутки',
    text:`Награда: ${adGiftName(k)} — в твоей следующей партии (против компьютера или на одном устройстве).\n\nПосмотри короткий ролик — и подарок твой.`,
    buttons:[{label:'▶ Смотреть ролик',cls:'primary',value:'go'},{label:'Позже',value:null}]});
  if(v!=='go')return;
  const r=await AD.rewarded();
  if(r.ok){const l=D.load();l.claimed=D.day();l.pending={kind:k};D.save(l);sfx('potion');toast(`Подарок дня получен: ${adGiftName(k)} — в следующей партии.`,4200);}
  else toast('Ролик не вышел — подарок не выдан. Попробуй позже.',3500);
}
function dailyApply(){
  try{
    const g=window.AD&&AD.daily.take&&AD.daily.take();if(!g)return;
    const p=S.players.find(q=>!q.cpu)||S.players[0];if(!p)return;
    if(g.kind==='potion')p.potions=(p.potions||0)+1;
    else if(g.kind==='scroll')p.scrolls.push(startScroll());
    else p.gold+=AD.cfg.dailyGold;
    const t={potion:'+1 зелье здоровья ✚',scroll:'+1 случайный свиток §',gold:`+${AD.cfg.dailyGold} золотых`}[g.kind];
    addLog(`🎁 Подарок дня для ${p.name}: ${t}.`);S.gift=t;
    setTimeout(()=>{if(S&&!S.over)toast(`🎁 Подарок дня: ${t}`,4200);},4500);
  }catch(e){}
}
addEventListener('adready',()=>{try{if(window.__mmPaint)__mmPaint();if(S&&!S.over&&S.cur>=0&&!busy)render();}catch(e){}});

async function die(p,text,icon,title,img){
  if(S&&skillFxOn()&&window.TV_SKILLS&&await TV_SKILLS.phoenixSave(p))return;
  buzz([200,80,300]);
  const sc=await adSecond(p,text,icon,title,img);   // t127: «Второй шанс» за ролик (только павший живой игрок)
  if(sc==='ok')return;
  if(coopOn()&&(p.mode==='out'||p.mode==='back')){   // t237: 0 ♥ — 4 хода до окончательной гибели; поднять можно только наступив на клетку с Набором первой помощи
    p.hp=0;p.mode='dead';p.stun=0;p.iceFall=false;p.bleed=4;p.permaDead=false;
    if(typeof interruptCursedRitual==='function')interruptCursedRitual(p);
    addLog(`${p.name}: без сил (0 ♥) — осталось 4 хода до гибели! Поднять может союзник, наступив на клетку с Набором первой помощи.`);render();
    if(sc!=='no')await modal({icon:'🩹',tone:'fire',img,title:'Без сил (4 хода)',sub:p.name,text:`Сердца кончились — ${p.name} падает без сил. У отряда есть 4 хода, чтобы спасти его, иначе он погибнет окончательно.\n\nПоднять героя может союзник, наступив на его клетку (расходуется 1 Набор первой помощи 🩹).`});
    return;}
  // погиб в подземелье — мешок остаётся на клетке (в логове золото забирает дракон, в бездне — бездна)
  if((p.mode==='out'||p.mode==='back')&&p.gold>0&&walkable(p.r,p.c)){
    const x=cell(p.r,p.c),old=x.stash&&x.stash.kind==='dead'?x.stash.gold:0;
    x.stash={kind:'dead',gold:p.gold+old,name:p.name,portrait:p.portrait,zombie:!!(x.stash&&x.stash.zombie)};boardFull=true;
    text=text.replace(/,? золото потеряно/,'')+`\n\nМешок с ${p.gold} ${plural(p.gold,'золотым','золотыми','золотыми')} остался лежать на месте гибели. Его может найти другой герой — если проклятие дракона не поднимет павшего.`;
  }
  p.hp=Math.max(0,p.hp);p.mode='dead';p.gold=0;p.stun=0;addLog(`${p.name}: ${title.toLowerCase()}.`);render();
  if(sc!=='no')await modal({icon,tone:'fire',img,title,sub:p.name,text});
}
