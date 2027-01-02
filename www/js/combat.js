// над полем — фаза раунда; у кубика — очки действий и «Пропустить ход» / «Завершить ход»; внизу экрана — вопросы «Да / Нет»
let dphKey='';
function paintAP(){
  if(!S)return;
  const ph=$('dphase'),chip=$('apchip'),sk=$('rpSkip');
  const on=coopOn()&&!S.over&&S.phase!=='intro'&&$('mainmenu').hidden;
  const p=P();
  if(!on){if(ACTI.key)paintActIcons(p,false);$('rpShoot').hidden=true;$('rpSkill').hidden=true;if(AIM)aimOff();if(!ph.hidden)ph.hidden=true;dphKey='';chip.hidden=true;$('dask').hidden=true;if(sk.textContent!=='Пропустить ход'){sk.textContent='Пропустить ход';sk.dataset.ic='skip';sk.title='Пропустить ход';sk.classList.remove('hot');}return;}
  if(S.scn&&!S.scn.ann)scnAnnounce();   // t169
  const k=S.dph||'hero';
  if(dphKey!==k){dphKey=k;ph.className='dphase '+k;ph.innerHTML=`${DPH[k]} <i>${['hero','mon','env'].map(x=>x===k?'●':'○').join('')}</i>`;ph.hidden=false;void ph.offsetWidth;ph.classList.add('pop');try{if(coachCur)coachPlace();}catch(e){}}
  const mv=k==='hero'&&S.phase==='move'&&p&&p.ap;
  if(mv){const a=p.ap,mvC=+p.moves||0,atk=+a.atk||0,act=+a.act||0,mv0=Number.isFinite(+a.mv0)?+a.mv0:Math.max(1,mvC),cur=mvC+atk+act,mx=Math.max(cur,mv0+2),h=`ОД <b>${cur}</b>/${mx} · шаги <b>${mvC}</b> · <span class="${atk?'':'used'}">⚔${atk}</span> · <span class="${act?'':'used'}">✋${act}</span>`;
    if(chip.innerHTML!==h)chip.innerHTML=h;chip.hidden=false;}
  else chip.hidden=true;
  const mine=mv&&isLocal(p)&&!p.cpu&&!lockedTurn();
  if(mv){sk.textContent='Завершить ход';sk.dataset.ic='check';sk.title='Завершить ход';sk.hidden=!mine;sk.classList.toggle('hot',!!mine&&!descLeft(p));}
  else{if(sk.textContent!=='Пропустить ход'){sk.textContent='Пропустить ход';sk.dataset.ic='skip';sk.title='Пропустить ход';sk.classList.remove('hot');}}
  paintSkillBtns(p,k,mv,mine);   // t180: «Дальний бой» и умение — отдельные кнопки, видны всегда
  paintAsk(p);
}
// t180: кнопки «Дальний бой» (rpShoot) и умения (rpSkill). Видны всегда, пока в «Спуске» есть свой (не ИИ) герой;
// нельзя нажать сейчас — .dim (полупрозрачная), перезарядка — .cd (ч/б) + data-cd (жёлтая цифра). Клик по неактивной — тост с причиной.
function skillHero(p){if(p&&isLocal(p)&&!p.cpu&&alive(p))return p;return S.players.find(q=>isLocal(q)&&!q.cpu&&alive(q))||null;}
function paintSkillBtns(p,k,mv,mine){const sb=$('rpShoot'),kb=$('rpSkill'),h=skillHero(p),R=h&&rangedOf(h),SP=h&&spellOf(h);
  if(AIM&&(!mine||AIM.turn!==S.turnNo||busy||!!MODAL||(AIM.k?!SP:!R)))aimOff();
  const why0=!h?'':k!=='hero'?(k==='mon'?'сейчас ходят монстры':'сейчас ход подземелья'):h!==p?'не твой ход':'';
  const set=(b,show,ic,on,w,cd,tx,title)=>{b.hidden=!show;if(!show)return;b.disabled=false;if(b.dataset.ic!==ic)b.dataset.ic=ic;
    b.classList.toggle('on',on);b.classList.toggle('cd',!on&&cd>0);b.classList.toggle('dim',!on&&!(cd>0)&&!!w);
    if(cd>0){if(b.dataset.cd!==String(cd))b.dataset.cd=cd;}else if(b.dataset.cd)delete b.dataset.cd;
    if(b.textContent!==tx)b.textContent=tx;if(b.title!==title)b.title=title;b.setAttribute('aria-disabled',w||cd>0?'true':'false');};
  {const am=R?ammoOf(h):null,w=R?(am<=0?ammoCl(h).no:why0||whyShoot(h)):'',on=!!AIM&&!AIM.k;   // t195: остаток — цифра на кнопке (data-am), при 0 — серая/«нет стрел»
    set(sb,!!R,R&&R.icon==='➹'?'xbow':'bow',on,w,0,on?'✕ Отменить выстрел':`${R?R.icon:''} Дальний бой${am!=null?' · '+am:''}`,on?'Отменить прицеливание':w?`Дальний бой: ${w}${am>0?` (${ammoText(h,am)})`:''}`:R?`Выстрелить: ${R.w}, до ${R.range} клеток · осталось ${ammoText(h,am)}`:'');
    if(R&&am!=null){if(sb.dataset.am!==String(am))sb.dataset.am=am;sb.classList.toggle('am0',am<=0);sb.classList.toggle('amlow',am>0&&am<=3);}else{delete sb.dataset.am;sb.classList.remove('am0','amlow');}}
  {const cd=SP?(h.spCd|0):0,w=SP?(why0||whySpell(h)):'',on=!!AIM&&!!AIM.k;
    const info=!SP?'':SP.k==='sneak'?`перенос на клетку до ${SP.range}`:SP.self?(SP.k==='sense'?`скрытые ловушки в ${SP.rad} клетках`:SP.k==='morale'?'на себя и отряд в этом зале':'на весь отряд'):SP.menu?(SP.k==='shield'?'щит / баррикада':'лечение / масло / кислота'):SP.heroes?`герой до ${SP.range} клеток или сам`:SP.k==='charge'?`рывок до ${SP.range} клеток по прямой и удар +${SP.b}`:SP.k==='aim'?`+${SP.b} к Ловкости, попадание −2 ♥`:`${SP.min>1?SP.min+'–':'до '}${SP.range} клеток`;
    set(kb,!!SP,SP?ICON_OF[SP.k]||'fire':'fire',on,w,cd,on?'✕ Отменить':SP?`${SP.icon} ${SP.n}`:'',
      on?'Отменить прицеливание':!SP?'':(SP.k==='shield'&&typeof canDismantle==='function'&&canDismantle(h)&&(cd>0||w))?`${SP.n}: можно убрать щит-баррикаду (0 ОД)`:cd>0?`${SP.n}: перезарядка — ещё ${cd} ${plural(cd,'ход','хода','ходов')}`:w?`${SP.n}: ${w}`:`${SP.n}: ${info} · перезарядка ${SP.cd}`);}}
/* ---------- встреча героев на одной клетке: d20 против d20, победитель забирает 25% мешка ---------- */
const pairKey=(a,b)=>{const i=S.players.indexOf(a),j=S.players.indexOf(b);return i<j?i+'-'+j:j+'-'+i;};
function rivalsHere(p){if(COOP())return [];S.met=S.met||{};return S.players.filter(q=>q!==p&&alive(q)&&q.r===p.r&&q.c===p.c&&!S.met[pairKey(p,q)]);}
const duelRoll=(p,st='str',ex=0)=>{if(p.jinxTurn)return{r:1,t:1,pen:0,lab:''};const r=1+rnd(20),sb=statB(p,st),pen=curseB(p)+sb.b+ex;return{r,pen,t:Math.max(1,r+pen),lab:bonusT(sb.t,ex?'Ярость +3':'',curseB(p)?penLabel(p):'')};};
async function duel(a,b){
  S.met=S.met||{};S.met[pairKey(a,b)]=true;
  sfx('monster');
  const dieH=(q,v,win,dg)=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px">
    <div style="width:46px;height:46px;border-radius:50%;overflow:hidden;border:2px solid ${css(q.color)}">${q.portrait!=null?`<img alt="" src="${PORTRAITS[q.portrait]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>
    <b style="font-size:14px">${esc(q.short)}</b><span style="font-size:13px;color:var(--muted)">${q.gold} зол.${dg?` <b class="${dg>0?'g':'f'}">${dg>0?'+':'−'}${Math.abs(dg)}</b>`:''}</span>
    ${v?`<div class="die spin">${v.r}</div><span style="font-size:13px;text-align:center">${v.pen?`${v.r} ${v.pen>0?'+':'−'} ${Math.abs(v.pen)} = <b>${v.t}</b>`:''}${v.lab?`<br><small style="color:var(--muted)">${esc(v.lab)}</small>`:''}</span>${win==null?'':`<span class="${win?'g':'f'}" style="font-weight:800">${win?'Победа':'Поражение'}</span>`}`:`<div class="die idle">d20</div>`}</div>`;
  await modal({icon:'⚔',tone:'gold',img:'img/duel.jpg',title:'Встреча в подземелье',sub:`${a.short} и ${b.short}`,
    html:`<p style="margin:0 0 10px">Два героя столкнулись в тесном проходе. Добыча соперника — твоя цель! Бросок d20 против d20: победитель забирает 25% мешка проигравшего. Такая встреча бывает раз за игру.</p><div style="display:flex;gap:10px;align-items:flex-start">${dieH(a)}<div style="align-self:center;font:22px var(--display);color:var(--gold)">vs</div>${dieH(b)}</div>`,
    buttons:[{label:'Бросить кости',cls:'primary'}]});
  // t131: «Ярость» берсерка (+3 к проверке Силы) — во встрече героев тоже: объявляется до броска, каждый берсерк решает сам
  const rageX={};
  for(const [q,o] of [[a,b],[b,a]]){
    if(!abilOk(q,'rage')||q.jinxTurn)continue;
    const v=await modal({owner:q,icon:'✊',tone:'gold',img:'img/duel.jpg',title:'Ярость?',sub:`${q.short} и ${o.short}`,
      text:`${q.name}: встреча — проверка Силы (d20 против d20). «Ярость» даст +3 к броску (${abilFreq()}). Объявить нужно до броска.`,
      buttons:[{label:'Ярость: +3 и бросить',cls:'primary',value:'rage'},{label:'Без ярости',value:'no'}],cpuPick:()=>o.gold>=20||q.gold>=20?'rage':'no'});
    if(v==='rage'){abilUse(q);rageX[S.players.indexOf(q)]=3;addLog(`${q.name}: «Ярость» — +3 к броску во встрече.`);}
  }
  const rx=q=>rageX[S.players.indexOf(q)]||0;
  sfx('dice');let ra,rb,guard=0;do{ra=duelRoll(a,'str',rx(a));rb=duelRoll(b,'str',rx(b));}while(ra.t===rb.t&&++guard<20);
  if(ra.t===rb.t){ra.t++;}
  {const l0=ra.t>rb.t?b:a;   // «Второй удар» воина: проигравший может перебросить свой d20 (решает он сам)
   if(abilOk(l0,'second')&&!l0.jinxTurn){const lr=l0===a?ra:rb,wr=l0===a?rb:ra;
    const v=await modal({owner:l0,icon:'⚔',tone:'gold',img:'img/duel.jpg',title:'Второй удар?',sub:`${l0.short} проигрывает встречу`,
      text:`${l0.name}: ${lr.t} против ${wr.t}. Воин может перебросить свой d20 (${abilFreq()}).`,
      buttons:[{label:'Второй удар: перебросить',cls:'primary',value:'rr'},{label:'Принять',value:'no'}],cpuPick:()=>'rr'});
    if(v==='rr'){abilUse(l0);let n,g2=0;do{n=duelRoll(l0,'str',rx(l0));}while(n.t===wr.t&&++g2<20);if(n.t===wr.t)n.t--;
      if(l0===a)ra=n;else rb=n;addLog(`${l0.name}: «Второй удар» — переброс во встрече: ${n.t}.`);}}}
  const w=ra.t>rb.t?a:b,l=w===a?b:a,loot=Math.floor(l.gold*0.25);
  w.gold+=loot;l.gold-=loot;
  if(!warded(l)){l.stun+=1;l.wound=1;}
  addLog(`Встреча: ${a.short} ${ra.t} против ${b.short} ${rb.t}. ${w.name} забирает ${loot} золотых; ${l.name} ранен: пропуск хода и −3 на 1 ход.`);
  sfx(loot?'coins':'kill');buzz(120);render();
  await modal({icon:'⚔',tone:'gold',img:'img/duel.jpg',title:`${w.short} побеждает!`,sub:'Встреча в подземелье',
    html:`<div style="display:flex;gap:10px;align-items:flex-start">${dieH(a,ra,w===a,w===a?loot:-loot)}<div style="align-self:center;font:22px var(--display);color:var(--gold)">vs</div>${dieH(b,rb,w===b,w===b?loot:-loot)}</div>
      <p style="margin:12px 0 0">${loot?`${esc(w.name)} отбирает у соперника <b>${loot}</b> ${plural(loot,'золотой','золотых','золотых')} — четверть его мешка.`:`У ${esc(l.name)} пустой мешок — отбирать нечего.`} ${warded(l)?`${esc(l.name)} хранит камень судьбы — без ран и пропуска хода.`:`${esc(l.name)} ранен: пропускает ход, а затем ещё 1 ход −3 ко всем проверкам (итог не ниже 1).`}</p>`});
}
function nearRival(p){
  S.met=S.met||{};let best=null;
  S.players.forEach(q=>{if(q===p||!alive(q)||q.gold<=0||S.met[pairKey(p,q)])return;
    const d=Math.abs(q.r-p.r)+Math.abs(q.c-p.c);if(d<=4&&(!best||q.gold>best.q.gold))best={q,d};});
  return best;
}
/* ---------- режим «Пробуждение дракона» ----------
   Шкала сна растёт каждый раунд (круг ходов). 50% — дракон ворочается: риск в логове +10%.
   75% — подземелье дрожит: в начале хода героя может настичь обвал, провал пола или выплеск лавы (бросок d20),
   риск в логове +20%. 100% — дракон просыпается: от логова каждый раунд на одно кольцо расползается пламя,
   герой в огне в начале хода теряет 1 ♥, искать в логове нельзя. Первый вышедший — +25% добычи, второй — +10%. */
const WAKE_LEN={21:25,31:35,41:45};
const wakeLen=()=>WAKE_LEN[N]||Math.round(N*1.2);
function wakeStage(){
  if(!S||S.rules!=='wake')return 0;
  if(S.awake)return 3;
  const k=(S.round||0)/wakeLen();return k>=0.75?2:k>=0.5?1:0;
}
const burning=(r,c)=>!!(S&&S.awake&&ring(r,c)<=S.fire);
const heroRing=p=>p.mode==='room'?0:ring(p.r,p.c);
function advanceRound(){
  S.round=(S.round||0)+1;
  if(S.rules==='hunt'){huntRound();return;}
  if(S.rules!=='wake')return;
  if(S.awake){if(S.fireEvery&&S.round%S.fireEvery)return;if(S.fire<C)S.fire++;boardDirty=true;return;}
  const L=wakeLen();
  if(S.round>=L){S.awake=true;S.fire=2;S.wakeNews=true;boardDirty=true;addLog('Дракон проснулся! Пламя расползается от логова.');return;}
  if(S.round===Math.ceil(L*0.5)){S.stageNews=1;addLog('Дракон ворочается во сне: риск в логове вырос.');}
  if(S.round===Math.ceil(L*0.75)){S.stageNews=2;addLog('Подземелье дрожит: обвалы, провалы и лава.');}
}
function quakeShake(k){
  if(Date.now()-ambLastStone>6000){ambLastStone=Date.now();ambOne('stone',0.9+0.3*(k||0));}
  try{const a=4+k*6;document.body.animate([{transform:'translate(0,0)'},{transform:`translate(${a}px,${-a*0.6}px)`},{transform:`translate(${-a}px,${a*0.5}px)`},
    {transform:`translate(${a*0.6}px,${a*0.4}px)`},{transform:`translate(${-a*0.4}px,${-a*0.3}px)`},{transform:'translate(0,0)'}],{duration:520,easing:'ease-out'});}catch(e){}
}
const QUAKE_CHANCE=0.35;
const QUAKES=[
  {k:'rocks',n:'Обвал',img:'img/earthquake_fall.jpg',icon:'⚠',dc:12,d:'Своды трещат, сверху летят камни. Отскочи!',pen:'−1 ♥'},
  {k:'hole',n:'Провал пола',img:'img/earthquake_pit.jpg',icon:'⚠',dc:13,d:'Плиты под ногами трескаются и уходят в темноту. Прыгай!',pen:'−1 ♥, и весь этот ход ты выбираешься из провала'},
  {k:'lava',n:'Выплеск лавы',img:'img/earthquake_lava.jpg',icon:'🌋',dc:14,d:'Из трещины в полу с шипением плещет раскалённая лава. Беги!',pen:'−1 ♥ и сгорит 15% золота'},
];
async function quake(p){
  const q=QUAKES[rnd(QUAKES.length)],lb=p.luck>0?3:0,cb=curseB(p);
  sfx('trap');buzz([120,60,160]);quakeShake(1);
  cell(p.r,p.c).scar=q.k;boardDirty=true;
  await modal({icon:q.icon,tone:'fire',img:q.img,title:q.n,sub:'Подземелье дрожит',text:`${q.d}\n\nПри провале: ${q.pen}.`,
    roll:{st:'dex',pl:p,dc:q.dc,bonus:lb+cb,bonusText:[lb?'амулет':'',cb?penLabel(p):''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
      if(p.luck>0)p.luck--;
      let t;
      if(win){sfx('success');t=q.k==='lava'?'Ты отпрыгнул от раскалённой струи!':q.k==='hole'?'Прыжок — и ты на твёрдом камне!':'Ловко увернулся от камней!';}
      else{const _dt=dmgHeroTxt(damageHero(p,1));buzz(150);   // t290
        if(q.k==='rocks')t=`Камни задели героя: ${_dt}.`;
        else if(q.k==='hole'){if(warded(p)){t=`Пол ушёл из-под ног: ${_dt}. Камень судьбы помог выбраться сразу.`;}else{p.skipNow=true;t=`Пол ушёл из-под ног: ${_dt}. Весь ход ты выбираешься из провала.`;}}
        else{const l=p.gold>0?Math.ceil(p.gold*0.15):0;p.gold-=l;t=`Лава обожгла героя: ${_dt}${l?`, сгорело ${l} ${plural(l,'золотой','золотых','золотых')}`:''}.`;}}
      addLog(`${q.n} (${p.name}): ${t}`);return t;}}});
  render();
  if(p.hp<=0)await die(p,'Подземелье обрушилось на героя. Он выбывает из игры, золото потеряно.','💀','Погиб');
}
async function wakeNews(){
  if(!S.wakeNews)return;
  S.wakeNews=false;flash=Date.now();sfx('wakeup');ambOne('fast',1.2);playMusic('wake');buzz([200,80,300]);quakeShake(2);render();
  await modal({icon:'🔥',tone:'fire',img:'img/dragon-awake.jpg',title:'Дракон проснулся!',sub:'Пробуждение дракона',
    text:'Земля содрогается, из логова вырываются рёв и пламя. Огонь расползается от логова — каждый раунд на одно кольцо клеток дальше.\n\nКто в начале своего хода стоит в огне, теряет 1 ♥. Искать сокровища в логове больше нельзя. Беги к краю подземелья!'});
}
async function wakeEvents(p){
  await wakeNews();
  if(S.stageNews===2){S.stageNews=0;sfx('trap');quakeShake(1);
    await modal({icon:'⚠',tone:'fire',img:'img/earthquake_fall.jpg',title:'Подземелье дрожит',sub:'Дракон вот-вот проснётся',
      text:'Сон дракона тревожен: своды трещат, пол проваливается, из трещин плещет лава. В начале хода героя в подземелье может настичь обвал, провал или лава — спасёт ловкость (бросок d20).\n\nВ логове риск разбудить дракона ещё выше. Пора выбираться!'});}
  if(S.stageNews===1){S.stageNews=0;toast('Дракон ворочается во сне: риск в логове вырос на 10%.',4500);}
  if(!alive(p))return;
  // герой уже стоит на краю, когда дракон проснулся, — он у выхода: выбирается сразу, до огня
  if(canEscape(p)){await escapeHero(p,'Герой стоял у самого выхода и выбрался из подземелья, пока пламя не добралось до него,');return;}
  if(S.awake&&heroRing(p)<=S.fire&&!(S.mission&&p.mode==='room')){
    const _dt=dmgHeroTxt(damageHero(p,1));buzz(150);sfx('trap');addLog(`${p.name} в пламени дракона: ${_dt}.`);render();   // t290
    await modal({icon:'🔥',tone:'fire',img:'img/dragon_fire.jpg',title:'Пламя дракона',sub:p.name,
      text:`Огонь лижет стены вокруг — ты в пламени дракона. ${_dt}.${p.hp>0?'\n\nБеги к краю подземелья, пока огонь не догнал!':''}`});
    if(p.hp<=0)await die(p,'Пламя дракона настигло героя. Он выбывает из игры, золото потеряно.','🔥','Сгорел в пламени дракона','img/dragon_fire.jpg');
    return;
  }
  if(!S.awake&&wakeStage()===2&&(p.mode==='out'||p.mode==='back')&&RNG()<QUAKE_CHANCE)await quake(p);
}
/* ---------- сердцебиение в логове: громче и чаще с ростом риска, дрожь экрана и лёгкая вибрация ---------- */
let heartTimer=null,heartCtx=null;
function heartBeatSound(vol){
  if(!soundOn)return;
  try{heartCtx=heartCtx||new (window.AudioContext||window.webkitAudioContext)();if(heartCtx.state==='suspended')heartCtx.resume();
    const t0=heartCtx.currentTime;
    [[0,1],[0.19,0.7]].forEach(([dt,k])=>{
      const o=heartCtx.createOscillator(),g=heartCtx.createGain(),f=heartCtx.createBiquadFilter();
      o.type='triangle';o.frequency.setValueAtTime(95,t0+dt);o.frequency.exponentialRampToValueAtTime(42,t0+dt+0.13);
      f.type='lowpass';f.frequency.value=320;
      g.gain.setValueAtTime(0.0001,t0+dt);g.gain.exponentialRampToValueAtTime(Math.max(0.002,vol*k*sfxVol/100),t0+dt+0.015);g.gain.exponentialRampToValueAtTime(0.0001,t0+dt+0.17);
      o.connect(f);f.connect(g);g.connect(heartCtx.destination);o.start(t0+dt);o.stop(t0+dt+0.2);});
  }catch(e){}
}
function pulse(ms,strength){
  try{
    if(window.IN_VK&&window.vkBridge){vkBridge.send('VKWebAppTapticImpactOccurred',{style:strength>0.66?'heavy':strength>0.33?'medium':'light'}).catch(()=>{});return;}
    if(window.Android&&Android.vibrate)Android.vibrate(ms);else if(navigator.vibrate)navigator.vibrate(ms);
  }catch(e){}
}
function startHeart(risk){
  stopHeart();if(!risk)return;
  const k=Math.min(1,risk/90),bpm=62+k*78,period=60000/bpm,amp=0.6+k*5.5,vol=0.12+k*0.75;
  const beat=()=>{
    heartBeatSound(vol);
    pulse(Math.round(12+k*28),k);
    // экран больше не трясётся в такт сердцу — только звук и лёгкая вибрация
  };
  beat();heartTimer=setInterval(beat,period);
}
function stopHeart(){if(heartTimer){clearInterval(heartTimer);heartTimer=null;}}

// ===== t335: тактический манёвр «Тиски» / «Окружён»; t346: только через открытые проходы =====
function flankEdge(r,c,d){
  if(!S||!S.cells||!inB(r,c)||!inB(r+D[d][0],c+D[d][1]))return false;
  const a=cell(r,c),b=cell(r+D[d][0],c+D[d][1]);
  if(!a||!b||!Array.isArray(a.arrows)||!Array.isArray(b.arrows))return false;
  if(a.block||b.block||a.swall||b.swall||a.col||b.col)return false;
  if(a.locked===d||a.jam===d||b.locked===OPP[d]||b.jam===OPP[d])return false;
  return !!passOpen(r,c,d);
}
function flankAdjacent(r,c,hr,hc){
  if(r==null||c==null||hr==null||hc==null)return false;
  const dr=hr-r,dc=hc-c;
  if(Math.max(Math.abs(dr),Math.abs(dc))!==1)return false;
  const v=dr<0?'U':dr>0?'D':null,h=dc<0?'L':dc>0?'R':null;
  if(!v)return flankEdge(r,c,h);
  if(!h)return flankEdge(r,c,v);
  // по диагонали — как при движении героя: все четыре прохода вокруг угла открыты
  return flankEdge(r,c,v)&&flankEdge(r,c,h)&&flankEdge(r+dr,c,h)&&flankEdge(r,c+dc,v);
}
// обычный удар ближнего боя временно переносит героя на клетку монстра;
// на время этого удара герой остаётся участником тисков со своей исходной клетки
function flankPos(q){
  const l=q&&q._flankLunge;
  if(l&&q.r===l.tr&&q.c===l.tc)return [l.r,l.c];
  return [q.r,q.c];
}
function flankHero(q){return !!q&&alive(q)&&q.r!=null&&q.c!=null;}   // невидимый герой физически остаётся в окружении
function flankInfo(r,c){
  const none={state:null,label:'',dcRed:0,cnt:0};
  if(!S||!S.players||!S.cells||r==null||c==null||!COOP()||!inB(r,c))return none;
  const live=[];
  for(const q of S.players){
    if(!flankHero(q))continue;
    const [hr,hc]=flankPos(q);
    if(flankAdjacent(r,c,hr,hc))live.push([hr-r,hc-c]);
  }
  const has=(dr,dc)=>live.some(q=>q[0]===dr&&q[1]===dc);
  const u=has(-1,0),d=has(1,0),l=has(0,-1),ri=has(0,1);
  const ul=has(-1,-1),ur=has(-1,1),dl=has(1,-1),dr2=has(1,1);
  const cnt=live.length;
  if(u&&d&&l&&ri)return{state:'surrounded',label:'Окружён!',dcRed:cnt*2,cnt};
  if((u&&d)||(l&&ri)||(ul&&dr2)||(ur&&dl))return{state:'pincer',label:'Взят в тиски!',dcRed:cnt*2,cnt};
  return{state:null,label:'',dcRed:0,cnt};
}
// бонус получает только атакующий, который сам стоит рядом с монстром и участвует в манёвре
function flankAttack(p,r,c,melee){
  const none={state:null,label:'',dcRed:0,cnt:0};
  if(!S||!COOP()||!flankHero(p))return none;
  const [hr,hc]=melee?flankPos(p):[p.r,p.c];
  if(!flankAdjacent(r,c,hr,hc))return none;
  return flankInfo(r,c);
}
function flankFoe(x){return isFoe(x)&&!(x.hp!=null&&x.hp<=0);}
function checkFlankAnnounce(p){
  if(!S||!S.players||!Array.isArray(S.cells)||!COOP())return;
  const msgs=[];
  for(let r=0;r<S.cells.length;r++){
    const row=S.cells[r];if(!row)continue;
    for(let c=0;c<row.length;c++){
      const x=row[c];if(!x)continue;
      if(!flankFoe(x)){if(x._flank)x._flank=null;continue;}
      const fi=flankInfo(r,c);
      if(!fi.state){if(x._flank)x._flank=null;continue;}
      if(x._flank===fi.state)continue;
      x._flank=fi.state;
      if(S.over)continue;
      const m=x.ev==='boss'?bossOf(x):MONSTERS[x.mon];
      const mn=m?m.n:'Монстр';
      msgs.push('⚔ '+mn+': '+fi.label+' (−'+fi.dcRed+' к сложности)');
      addLog('⚔ Тактический манёвр — '+mn+': '+fi.label+' (проверка атаки для героев рядом −'+fi.dcRed+').');
    }
  }
  if(msgs.length)toast(msgs.length>1?msgs.slice(0,2).join(' · ')+(msgs.length>2?' · ещё '+(msgs.length-2):''):msgs[0],2400);
}
window.flankInfo=flankInfo;window.checkFlankAnnounce=checkFlankAnnounce;
function harm(p,h){if(typeof interruptCursedRitual==='function'&&h&&h.dmg)interruptCursedRitual(p);
  if(h.dmg)buzz(120*h.dmg);
  const parts=[];
  const _tvBlk=(h.dmg&&S&&skillFxOn()&&window.TV_SKILLS)?TV_SKILLS.blockDmg(p):'';
  if(_tvBlk)parts.push(_tvBlk);
  else if(h.dmg&&shielded(p))parts.push('щит Стража принял удар — сердца целы');   // t174
  else if(h.dmg){const _r=damageHero(p,h.dmg);if(typeof window.hitFx==='function')try{window.hitFx({hero:p});}catch(e){}if(p.hp<=0&&S&&S.tavern&&S.tavern.tr)S.tavern.tr.down++;parts.push(dmgHeroTxt(_r));}   // t290: сначала броня
  if(h.steal&&p.gold>0){const l=Math.ceil(p.gold*h.steal);p.gold-=l;parts.push(`−${l} золотых`);}
  if(h.skip){if(warded(p))parts.push('камень судьбы уберёг от оцепенения');else{p.stun+=h.skip;parts.push(h.skip>1?`пропуск ${h.skip} ходов`:'пропуск хода');}}
  if(h.hex){   // ведьма утаскивает случайный предмет из сумки; если брать нечего — горсть золота
    const pool=[];
    if(p.potions>0)pool.push(['potions','зелье здоровья']);if(p.bombs>0)pool.push(['bombs','сонную бомбу']);
    if(p.luck>0)pool.push(['luck','амулет удачи']);if(p.hasteP>0)pool.push(['hasteP','зелье скорости']);
    if(p.ghostP>0)pool.push(['ghostP','зелье призрачного шага']);if(p.cloak>0)pool.push(['cloak','плащ-невидимку']);
    if(p.scrolls&&p.scrolls.length)pool.push(['scrolls','свиток']);if(p.sword)pool.push(['sword','старый меч']);
    if(pool.length){const [k,n]=pool[rnd(pool.length)];
      if(k==='scrolls')p.scrolls.splice(rnd(p.scrolls.length),1);else if(k==='sword')p.sword=false;else if(k==='luck'||k==='haste')p[k]=0;else p[k]--;
      parts.push(`ведьма утащила ${n}`);}
    else if(p.gold>0){const l=Math.ceil(p.gold*0.15);p.gold-=l;parts.push(`ведьма стащила ${l} золотых`);}
  }
  if(h.rot){if(warded(p))parts.push('камень судьбы уберёг от трупного яда');else{p.rot=Math.max(p.rot||0,h.rot);parts.push(`трупный яд: ${h.rot} хода −1 шаг`);}}
  if(h.burn){if(warded(p))parts.push('камень судьбы уберёг от ожога');else{p.burn=Math.max(p.burn||0,h.burn);parts.push(`ожог на ${h.burn} хода: −3 к d20 в бою, но +1 к d4 — горящий герой бежит быстрее`);}}
  if(h.voidTp){if(warded(p))parts.push('камень судьбы удержал тебя на месте');else{p.voidTp=h.voidTp;parts.push(`пустота перенесёт тебя на клетку в радиусе ${h.voidTp}`);}}
  return parts.join(', ');
}
const AMMO_CACHE=.3;   // t195: шанс, что «схрон» окажется со стрелами/болтами (если в отряде есть стрелок)
// t195 (ПРЕДЛОЖЕНИЕ): находка боеприпасов 1–15 шт. Свой стрелок нужного типа берёт сам; иначе (другой герой) — отряд делится: сразу уходят стрелку отряда (без сумки и передачи — новой механики нет)
async function ammoFind(p,cache){
  const have=['archer','ranger'].filter(id=>ammoShooters(id).length),own=ammoCl(p)&&clsOf(p).id,id=own&&have.includes(own)?own:have.length?have[rnd(have.length)]:null,n=between(AMMO_FIND);
  const mod=(icon,img,title,text)=>modal({icon,tone:'good',img,title,sub:cache?'Чей-то схрон':'Находка',text,buttons:[{label:'Забрать',cls:'primary'}]});
  if(!id){const g=tvLootGold(n*2);p.gold+=g;addLog(`${p.name}: ${n} стрел/болтов некому отдать — проданы: +${g} золотых.`);sfx('coins');await mod('➶','img/shot-bow.jpg','Стрелы и болты',`Связка стрел и болтов, но стрелка в отряде не осталось. Продашь торговцу: +${g} золотых.`);return;}
  const A=AMMO[id],q=ammoGive(p,id,n),who=id==='archer'?'Лучнице':'Следопыту',what=ammoText(q,n);
  sfx('sword');
  if(q===p){addLog(`${p.name} нашёл ${A.gen==='стрел'?'стрелы':'болты'}: +${what}.`);
    await mod(A.ic,A.img,A.n,`${cache?'За камнем у стены — чей-то запас: ':''}${what}. В ${id==='archer'?'колчане':'сумке с болтами'} теперь ${q.ammo}.`);}
  else{addLog(`${p.name} нашёл ${A.gen==='стрел'?'стрелы':'болты'} (${what}) — отряд передаёт ${who} ${q.name}.`);
    await mod(A.ic,A.img,A.n,`${p.name} нашёл ${what}. Это не для его оружия, поэтому отряд делится: ${what} уходят ${who} ${q.name}. У неё/него теперь ${q.ammo}.`.replace('У неё/него',id==='archer'?'У неё':'У него'));}
  render();}
async function resolve(ev,p){
  const good=(icon,title,text)=>{addLog(text);sfx(ev==='chest'?'searchOk':FIND_SFX[ev]);return modal({icon,tone:'good',img:ev==='key'?'img/key.jpg':ev==='scroll'?SCROLL_IMG:`img/item-${ev}.jpg`,title,sub:'Находка',text,buttons:[{label:'Забрать',cls:'primary'}]});};
  const luckB=()=>p.luck>0?3:0,cuB=curseB(p);
  switch(ev){
    case'gold':{const g=tvLootGold(between([15,40]));p.gold+=g;await good('$','Кошель',`В луже лежит потёртый кошель: +${g} золотых.`);break;}
    case'chest':{const g=tvLootGold(between([50,90]));p.gold+=g;if(S&&S.tavern&&S.tavern.tr)S.tavern.tr.chests++;await good('◆','Сундук',`Замок поддался. Внутри ${g} золотых!`);break;}
    case'potion':p.potions++;await good('✚','Зелье здоровья','Зелёный флакон восстановит 1 сердце. Пить можно в любой свой ход. Но кто знает, что за лавка его продала…');break;
    case'medkit':p.medkit=(p.medkit||0)+MK_CH;await good('🩹','Набор первой помощи','Набор рассчитан на 2 использования (2/2). Позволяет поднять упавшего при 0 ♥ союзника: кнопка помощи над ним, действие.');break;
    case'haste':p.hasteP=(p.hasteP||0)+1;await good('»','Зелье скорости','Флакон убран в сумку. Выпей его в инвентаре перед броском d4 — 3 хода подряд +1 шаг к броску.');break;
    case'key':p.key=(p.key||0)+1;await good('⚷','Медный ключ','Позеленевший медный ключ с тяжёлой бородкой. Он открывает потайную дверь — без всякой проверки. Потайные двери редки, береги ключ.');break;
    case'door':await secretDoor(p);break;
    case'rat':await ratDice(p);break;
    case'stone':{p.scrolls=p.scrolls||[];p.scrolls.push('stone');
      await good('◈','Камень судьбы','Древний камень мерцает в темноте. Когда используешь его из сумки свитков, 3 хода на тебя нельзя наложить негативный эффект: сглаз, паралич, заговор, рану, оцепенение.');break;}
    case'scroll':{const id=randomScroll();p.scrolls=p.scrolls||[];p.scrolls.push(id);
      await good('§','Свиток',`Ты нашёл «${SCROLLS[id].n}». ${SCROLLS[id].d} Свиток лежит в сумке свитков.`);break;}
    case'rope':if(!p.rope||p.ropeWorn){p.rope=true;p.ropeWorn=false;await good('➰','Верёвка с крюком','Редкая находка! С ней бездонная пропасть у логова не страшна: переход туда и обратно без проверки.');}
      else{const g=tvLootGold(25);p.gold+=g;await good('➰','Ещё одна верёвка',`Лишняя верёвка пригодится торговцу: +${g} золотых.`);}break;
    case'amulet':p.luck=3;await good('☘','Амулет удачи','+3 к трём следующим проверкам в бою и в ловушках.');break;
    case'sword':if(S&&S.tavern){const g=tvLootGold(between([20,40]));p.gold+=g;await good('$','Тайник с золотом',`Вместо старого клинка в нише нашёлся кошель: +${g} золотых.`);break;}
      if(!p.sword){p.sword=true;await good('†','Старый меч','Зазубренный, но крепкий: +2 в бою с монстрами.');}
      else{const g=tvLootGold(20);p.gold+=g;await good('†','Ещё один меч',`Второй меч не нужен. Продашь потом: +${g} золотых.`);}break;
    case'shield':if(!p.shield){p.shield=true;await good('⛨','Щит с драконом','Окованный щит с чёрным драконом. Один раз примет удар в проигранном бою — и расколется.');}
      else{const g=tvLootGold(20);p.gold+=g;await good('⛨','Ещё один щит',`Два щита не унести. Продашь потом: +${g} золотых.`);}break;
    case'pick':if(!p.pick){p.pick=true;await good('⚒','Кирка','Ржавая, но крепкая. Если упрёшься в тупик, кирка один раз пробьёт стену в соседнюю клетку — и сломается.');}
      else{const g=tvLootGold(20);p.gold+=g;await good('⚒','Ещё одна кирка',`Вторая кирка тяжела. Продашь потом: +${g} золотых.`);}break;
    case'silver':if(S&&S.tavern){const g=tvLootGold(between([25,45]));p.gold+=g;await good('$','Тайник с серебром',`Горсть серебряных монет: +${g} золотых.`);break;}
      if(!p.silver){p.silver=true;await good('†','Серебряный клинок','Клинок светится в темноте: +5 в бою с нежитью — скелетами, призраками, вампирами и зомби.');}
      else{const g=tvLootGold(30);p.gold+=g;await good('†','Ещё один клинок',`Серебро всегда в цене: +${g} золотых.`);}break;
    case'kobold':await koboldFight(p,luckB(),cuB);break;
    case'cultist':await cultistFight(p,luckB(),cuB);break;
    case'whelp':await whelpMeet(p,luckB(),cuB);break;
    case'merchP':await merchant(p,'P');break;
    case'merchW':await merchant(p,'W');break;
    case'ammo':await ammoFind(p);break;   // t195
    case'cache':{if(coopOn()&&ammoParty()&&RNG()<AMMO_CACHE){await ammoFind(p,true);break;}   /* t195: в схроне — иногда стрелы/болты вместо золота */
      const g=tvLootGold(between([40,90]));p.gold+=g;
      await good('$','Чей-то схрон',[`Под расшатанной плитой — россыпь монет. Кто-то прятал их здесь и не вернулся: +${g} золотых.`,`За камнем у стены блестит чей-то тайник: +${g} золотых. Хозяину они уже не понадобятся.`,`Монеты рассыпаны по полу, будто кто-то бросил кошель и бежал. Чей-то схрон: +${g} золотых.`][rnd(3)]);break;}
    case'ghost':p.ghostP=(p.ghostP||0)+1;await good('≋','Зелье призрачного шага','Редкая находка! Мутное янтарное зелье: выпей его перед броском кубика — и весь этот ход ты проходишь сквозь стены, в любую соседнюю клетку.');break;
    case'mantle':if(!p.mantle){p.mantle=true;await good('♨','Огнестойкая мантия','Редчайшая находка! Мантия, расшитая огненными рунами. Если поиск в логове разбудит дракона, мантия выдержит его пламя: ты останешься жив с 1 ♥, но потеряешь половину золота. Мантия сгорит.');}
      else{const g=tvLootGold(60);p.gold+=g;await good('♨','Ещё одна мантия',`Вторая мантия не нужна — торговцы дадут за неё хорошую цену: +${g} золотых.`);}break;
    case'cloak':p.cloak=(p.cloak||0)+1;await good('❖','Плащ-невидимка','Невесомая ткань, сотканная из тумана. Накинь её перед броском кубика — 3 хода охотники не видят тебя и проходят мимо.');addLog(`${p.name} нашёл плащ-невидимку.`);break;
    case'bomb':p.bombs++;sfx('sleep');await modal({icon:'✹',tone:'sleep',img:'img/item-bomb.jpg',title:'Сонная бомба',sub:'Редкий артефакт',text:'Склянка с булькающим сонным зельем. Брось её в логове — дракон крепко уснёт, и поиски пройдут без риска. Но дракон привыкает к зелью: первая бомба в партии даёт 3 безопасных поиска, вторая — 2, дальше — по 1.',buttons:[{label:'Забрать',cls:'primary'}]});addLog(`${p.name} нашёл сонную бомбу.`);break;
    case'map':{for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)if(walkable(p.r+dr,p.c+dc))reveal(p.r+dr,p.c+dc,p.mode);
      render();await good('◎','Обрывок карты','На карте видны стрелки соседних плит. Они открыты на поле.');break;}
    case'demon':{
      sfx('trap');
      const deadly=p.hp<=1,owed=p.lock>0;
      const v=await modal({icon:'⛧',tone:'fire',img:'img/demon-deal.jpg',title:'Сделка с демоном',sub:'Искушение',
        text:`Из трещины в полу поднимается багровый дым, и в нём — ухмыляющийся демон.\n«Я щедр, смертный. Выбирай: золото за каплю твоей крови или древняя реликвия за маленькое проклятие».\n\nЗолото: +150 золотых, но демон забирает одно сердце на 10 ходов — пока срок не выйдет, его не вылечить ни зельем, ни магией${deadly?'. У тебя последнее сердце!':'.'}${owed?' Одно сердце у демона уже в залоге — второго он не возьмёт.':''}\nРеликвия: редкий предмет, но 3 хода −3 ко всем броскам d20.`,
        buttons:[...(owed?[]:[{label:'Золото: +150, сердце на 10 ходов',cls:'danger',value:'gold'}]),{label:'Реликвия, но 3 хода проклятия',cls:'sleep',value:'relic'},{label:'Отказаться',value:'no'}],
        cpuPick:()=>p.hp>=3&&!owed?'gold':p.hp>=2?'relic':'no'});
      if(v==='gold'){const g=tvLootGold(150);p.gold+=g;p.hp-=1;p.lock=10;buzz(150);sfx('coins');addLog(`${p.name} отдал демону сердце на 10 ходов: +${g} золотых.`);render();
        await modal({icon:'⛧',tone:'fire',img:'img/demon-deal.jpg',title:'Сделка заключена',sub:'Демон хохочет',text:'Острый коготь касается груди — одно сердце гаснет и уходит в залог демону. В мешок со звоном сыплется золото: +150 золотых.\n\n10 твоих ходов это сердце не вылечить ни зельем, ни магией. Когда срок выйдет, демон вернёт его.'});}
      else if(v==='relic'){
        const pool=['bomb','amulet','scrolls','stone'];if(!p.rope)pool.push('rope','rope');
        const k=pool[rnd(pool.length)];let t;
        if(k==='bomb'){p.bombs++;t='Сонная бомба: брось её в логове — поиски пройдут без риска.';}
        else if(k==='amulet'){p.luck=(p.luck||0)+3;t='Амулет удачи: +3 к трём следующим проверкам.';}
        else if(k==='rope'){p.rope=true;p.ropeWorn=false;t='Верёвка с крюком: пропасть у логова — без проверки.';}
        else if(k==='stone'){p.scrolls=p.scrolls||[];p.scrolls.push('stone');sfx('stone');t='Камень судьбы: пока он действует, на тебя нельзя наложить негативный эффект. Лежит в сумке свитков.';}
        else{p.scrolls=p.scrolls||[];const a=randomScroll(),b2=randomScroll();p.scrolls.push(a,b2);sfx('findScroll');t=`Два свитка: «${SCROLLS[a].n}» и «${SCROLLS[b2].n}».`;}
        p.curse=3;sfx('amulet');addLog(`${p.name} взял реликвию демона и проклятие на 3 хода.`);render();
        await modal({icon:'⛧',tone:'sleep',img:'img/demon-curse.jpg',title:'Реликвия демона',sub:'Проклятие на 3 хода',text:`${t}\n\nНо на тебе метка демона: следующие 3 хода −3 ко всем броскам d20 — в бою, в ловушках, у пропасти и во встречах с героями.`});}
      else{addLog(`${p.name} отказался от сделки с демоном.`);
        await modal({icon:'⛧',tone:'line',title:'Ты отказался',sub:'Демон исчезает',text:'«Мы ещё встретимся», — шипит демон и растворяется в дыму.'});}
      break;}
    case'monster':{
      const mk=cell(p.r,p.c);let m=S.monObj?S.monObj:S.monFix!=null?MONSTERS[S.monFix]:S.lesMon!=null?MONSTERS[S.lesMon]:mk.mon!=null?MONSTERS[mk.mon]:MONSTERS[pickMon(p.r,p.c)];
      const coop=COOP(),mc=S.monCell||[p.r,p.c],mx=cell(mc[0],mc[1]);if(p.r!=null){faceHero(p,mc[0],mc[1]);faceMon(mc[0],mc[1],p.r,p.c);}   /* t191: лицом к противнику */
      const mimicAmbush=!!(coop&&!S.monObj&&mx.ev==='monster'&&mx.mon===7&&!mx.mimicOpen);
      const heroAtk=!!(coop&&!S._monAmbush&&!mimicAmbush&&(S.dph||'hero')!=='mon');   // t308: герой атакует сам — отдельное окно атаки героя
      if(heroAtk){if(!p.chargeB&&typeof playHeroAtkSfx==='function')playHeroAtkSfx(p,'melee');}else sfx('monster');
      if(coop&&!S.monObj&&mx.ev==='monster'&&mx.mon===7)mx.mimicOpen=true;   // t133: мимик себя выдал — дальше он виден как монстр
      if(coop&&mx.hpMax==null){mx.hpMax=monHp(MONSTERS.indexOf(m));mx.hp=mx.hpMax;}
      if(coop&&!S.monObj&&(mx.elit||mx.tag==='elite'))m={...m,n:`${m.n} (элита)`};   // t169
      if(coop&&scnK()&&m.dmg&&RNG()<.12*scnK())m={...m,dmg:m.dmg+1};   // t169: после 10-го этажа удар монстра иногда сильнее
      const hpLine=coop?`\n\nЗдоровье: ${'♥'.repeat(mx.hp)}${'♡'.repeat(mx.hpMax-mx.hp)} (${mx.hp} из ${mx.hpMax}). Удар: 1 ♥ и ещё по 1 ${dmgStepTxt(heroDmgStep(p))} сверх сложности; 20 на кубике — сразу наповал.`+(coop&&S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.fxHint?TV_SKILLS.fxHint(p):''):'';   // t298
      const hpLineDef=coop?`\n\nЗдоровье: ${'♥'.repeat(mx.hp)}${'♡'.repeat(mx.hpMax-mx.hp)} (${mx.hp} из ${mx.hpMax})`:'';   // t335: в окне защиты только здоровье
      const _tvM=(coop&&S&&skillFxOn()&&window.TV_SKILLS)?TV_SKILLS.combatMods(p,mx):{atkB:0,dcRed:0,tags:[]};
      const _fl=coop&&heroAtk?flankAttack(p,mc[0],mc[1],true):{state:null,label:'',dcRed:0};
      const dc=Math.max(4,(COOP()?m.dc-3+Math.min(4,Math.floor((S.depth-1)/2))+scnDcAdj(mx):m.dc+Math.round(2*(1-dist(p.r,p.c)/(N-1))))-_tvM.dcRed-_fl.dcRed+(typeof balDc==='function'?balDc():0));
      const _fear=(p.fearless>0&&(m.undead||m.voidTp))?20:0;
      const sB=coop?scnAtkB(p):0,wb=weaponB(p,m),chB=coop&&p.chargeB?p.chargeB:0,_ps=typeof passiveAtk==='function'?passiveAtk(p,mx):{b:0,t:[]},_cold=typeof passiveCold==='function'?passiveCold(mc[0],mc[1]):0,b=wb.b+luckB()+cuB+sB+chB+_tvM.atkB+_fear+_ps.b+_cold;   // t180/t335
      const bt=[wb.t,luckB()?'амулет':'',cuB?penLabel(p):'',sB?'проклятый зал −1':'',chB?'натиск +'+chB:'',_fear?'бесстрашие +20':'',_fl.dcRed?`${_fl.label} −${_fl.dcRed}`:'',..._tvM.tags,..._ps.t,_cold?'холодная кровь +1':''].filter(Boolean).join(', ');
      const pen=[m.dmg?`−${m.dmg} ♥`:'',m.steal?`потеря ${m.steal*100}% золота`:'',m.skip?'пропуск хода':'',m.rot?`трупный яд — ${m.rot} хода на 1 шаг меньше`:'',m.hex?'ведьма утащит предмет из сумки':'',m.burn?`ожог на ${m.burn} хода (−3 к d20 в бою, +1 к d4)`:'',m.voidTp?`телепорт на случайную клетку в радиусе ${m.voidTp}`:''].filter(Boolean).join(', ');
      if(typeof interruptCursedRitual==='function'&&S.monCell&&S.dph==='mon')interruptCursedRitual(p);
      // t308: когда атакует герой — окно атаки героя (без картинки монстра, с портретом героя); когда нападает монстр — прежнее окно защиты
      const _mOpt=heroAtk
        ? {icon:'⚔',iconImg:p.portrait!=null?PORTRAITS[p.portrait]:null,tone:'fire',title:`${p.chargeB?'Натиск':'Атака'}: ${m.n}`,sub:`${p.name} · ${p.chargeB?'Натиск':'Ближний бой'}`,
           text:`${m.noSword&&p.sword&&!wb.b?'Меч здесь бесполезен. ':''}${m.undead&&p.silver?'Серебро жжёт нежить! ':''}При промахе: ${pen}.${p.shield?' Щит примет удар.':''}${hpLine}`}
        : {icon:'☠',iconImg2:p.portrait!=null?PORTRAITS[p.portrait]:null,tone:'fire',img:m.img,title:m.n,sub:`Нападает на: ${p.name}`,
           text:`${m.noSword&&p.sword&&!wb.b?'Меч здесь бесполезен. ':''}${m.undead&&p.silver?'Серебро жжёт нежить! ':''}При поражении: ${pen}.${p.shield?' Щит примет удар.':''}${hpLineDef}`};
      const _psHp0=p.hp;
      await modal({..._mOpt,
        roll:{st:monStat(m),pl:p,guard:!!m.dmg,combat:1,dc,bonus:b,bonusText:bt,forced:p.jinxTurn?1:0,outcome:(r,win,tot)=>{
          let _wfxT='';   // t298
          if(p.luck>0)p.luck--;
          let t;
          if(win)p._psWin=1;else p._psWin=0;
          if(win&&coop){const T=tot!=null?tot:r+b;let dmg=r===20?mx.hp:Math.max(1,1+Math.floor(Math.max(0,T-dc)/heroDmgStep(p))-(m.armor||0));const _hpB=mx.hp;if(S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.weaponDmg)dmg=TV_SKILLS.weaponDmg(p,m,dmg,r===20,mx.hp);mx.hp=Math.max(0,mx.hp-dmg);if(dmg>0&&typeof window.hitFx==='function')try{window.hitFx({r:mc[0],c:mc[1]});}catch(e){}_wfxT=(S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.weaponHit)?TV_SKILLS.weaponHit(p,mc[0],mc[1],{T,dc,roll:r,dmg}):'';if(S&&skillFxOn()&&window.TV_SKILLS)TV_SKILLS.onMeleeHit(p,mx);   // t131+t282
            if(mx.hp>0){sfx('success');t=`Удар: −${dmg} ♥ монстру. ${m.n} ещё держится — ${mx.hp} из ${mx.hpMax}. Добейте его!`+(_wfxT||'');addLog(`${p.name} ранил: ${m.n} (${mx.hp}/${mx.hpMax}).`);return t;}}
          if(win){sfx('kill');S.kills=(S.kills||0)+1;const g=tvLootGold(between(m.loot));p.gold+=g;t=`${coop?(m.boss?'Босс повержен! В его логове раскрывается лестница вниз. ':'Монстр повержен! '):'Победа! '}Трофей: +${g} золотых.`+trophy(p,m.dc-8)+(coop&&typeof _wfxT==='string'?_wfxT:'');
            if(m.brew){p.potions++;t+=' В котле ведьмы нашлось зелье здоровья ✚.';}
            if(m.win)t+=' '+m.win;}
          else if(coop&&(mx.frz>0||mx.iceFall||mx.stunT>0)){p._psNoAtk=1;t=mx.iceFall?`${m.n} лежит на льду и не может ответить — сердца целы.`:mx.stunT>0?`${m.n} оглушён и не может ответить — сердца целы.`:`${m.n} скован льдом и не может ответить — сердца целы.`;}   // t171, t235
          else if(shieldSave(p)){t=`${m.n} бьёт изо всех сил — щит принял удар и раскололся. Ты цел!`;}
          else{const _hp0=p.hp;t=`${m.n} ${m.how||'ранил героя'}: ${harm(p,m)}.`;if(coop&&S&&skillFxOn()&&window.TV_SKILLS&&p.hp<_hp0)TV_SKILLS.onMeleeHurt(p,mx,mc,false);}
          addLog(`${m.n}: ${t}`);return t;}}});
      if(coop&&typeof passiveAfterMonHit==='function'&&!heroAtk){
        const hurt=p.hp<_psHp0;
        const missed=!!p._psWin&&!p._psNoAtk&&!hurt;
        if(hurt||missed)passiveAfterMonHit(p,mx,mc,hurt);
      }
      delete p._psWin;delete p._psNoAtk;
      if(coop&&mx&&mx.hp<=0&&typeof passiveOnKill==='function')passiveOnKill(p,mc[0],mc[1],false);
      if(p.voidTp){const rad=p.voidTp;p.voidTp=0;if(!coop&&p.hp>0&&alive(p))await voidTeleport(p,m,rad);}
      if(coop&&!S.monObj&&mx.hp>0)try{monHexContact(p,mx,mx.mon);}catch(e){}   // t203: шаман/ведьма — порча при первом контакте
      if(coop){
        if(mx.hp<=0){Object.assign(mx,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null,frz:null,brn:null,brnBy:null});monFxClear(mx);}
        else{mx.awake=true;mx.visited=false;   // живой монстр продолжает ходить (раньше после поражения героя клетка оставалась «посещённой» и монстр замирал)
          if(mc[0]===p.r&&mc[1]===p.c&&(alive(p)||p.mode==='dead')){   // герой наступил на живого монстра — его отбрасывает назад, ход окончен
            const back=p.stack.pop();if(back){p.r=back[0];p.c=back[1];if(p.trail.length>1)p.trail.pop();}
            mx.visited=false;if(!p.ap)p.moves=0;addLog(`${p.name} отступает. ${m.n} остаётся на месте.`);}}
        if(p._flankLunge){delete p._flankLunge;checkFlankAnnounce();}
        boardDirty=true;}
      break;}
    case'boss':{const x=cell(p.r,p.c),br=p.r,bc=p.c;S.monObj=bossOf(x);S.monCell=[p.r,p.c];const hp0=p.hp;
      try{await resolve('monster',p);}finally{S.monObj=null;S.monCell=null;}
      bossHitFx(bossOf(x),p,hp0,br,bc);break;}
    case'trap':{
      if(coopOn()&&S.trapFix===TRAP_GAS){const tr=TRAPS[TRAP_GAS];sfx('trap');const t=poisonHarm(p,tr);addLog(`${tr.n}: ${p.name} — ${t}.`);   // t171: газ — без проверки
        await modal({icon:'☠',tone:'fire',img:tr.img,title:tr.n,sub:`Ловушка · ${p.name}`,text:`${tr.d}\n\nОт газа не увернуться: ${t}.`});break;}
      const tr=S.trapFix!=null?TRAPS[S.trapFix]:S.lesTrap!=null?TRAPS[S.lesTrap]:TRAPS[rnd(TRAPS.length)],b=luckB()+cuB;sfx('trap');
      const pen=[tr.dmg?`−${tr.dmg} ♥`:'',tr.steal?`сгорит ${tr.steal*100}% золота`:'',tr.skip?(tr.skip>1?`пропуск ${tr.skip} ходов`:'пропуск хода'):''].filter(Boolean).join(', ');
      await modal({icon:'⚠',tone:'fire',img:tr.img,title:tr.n,sub:S.trapFix!=null?`Ловушка · проверка: ${p.name}`:'Ловушка · ловкость',text:`${tr.d}\n\nПри провале: ${pen}.`,
        roll:{st:'dex',pl:p,dc:tr.dc,bonus:b,bonusText:[luckB()?'амулет':'',cuB?penLabel(p):''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
          if(p.luck>0)p.luck--;
          if(win)sfx('success');
          const t=win?'Ловко увернулся!':`Не повезло: ${harm(p,tr)}.`;
          if(!win)trapHold(p,S.trapFix);   // t171: в сети / в песке — соседний соратник может помочь
          addLog(`${tr.n}: ${t}`);return t;}}});
      break;}
  }
  if(S.mission){S.evN=S.evN||{};S.evN[ev]=(S.evN[ev]||0)+1;}   // уроки: что уже встретилось (считаем после находки — вещь уже в сумке)
  render();
  if(p.hp<=0&&p.mode!=='dead')await die(p,'Сердца кончились. Герой погиб в подземелье и выбывает из игры, золото потеряно.','💀','Погиб');
}
/* ---------- потайная дверь, медный ключ, хитрый крысюк ---------- */
async function secretDoor(p){
  const hasKey=(p.key||0)>0;
  const v=await modal({icon:'⌂',tone:'gold',img:'img/secret_door.jpg',title:'Потайная дверь',sub:'Тайник',
    text:`За плющом в стене — низкая окованная дверь с тяжёлым замком. Что за ней, неизвестно.\n\n${hasKey?'Твой медный ключ подходит к замку!':(doorStrong(p)?'Ключа у тебя нет, но тебе замок не помеха: ты вскроешь его без проверки.':'Ключа у тебя нет. Вскрыть такой замок трудно: нужно 19 или больше на d20.')}`,
    buttons:[hasKey?{label:'Открыть медным ключом',cls:'primary',value:'key'}:{label:doorStrong(p)?'Вскрыть замок · без проверки':'Вскрыть замок · нужно 19 на d20',cls:'primary',value:'pick'},{label:'Пройти мимо',value:'no'}],
    cpuPick:()=>hasKey?'key':'pick'});
  let open=false;
  if(v==='key'){p.key--;open=true;sfx('door');addLog(`${p.name} открыл потайную дверь медным ключом.`);}
  else if(v==='pick'&&doorStrong(p)){open=true;sfx('door');   // t217: орк и гном вскрывают замок потайной двери без проверки
    const who=p.cls==='orc'?'Берсерк':'Воин';addLog(`Потайная дверь (${p.name}, ${who}): замок вскрыт без проверки.`);
    await modal({icon:'⌂',tone:'good',img:'img/secret_door.jpg',title:'Потайная дверь',sub:p.name,text:`${who} наваливается на дверь — замок с хрустом поддаётся. Без проверки.`});}
  else if(v==='pick'){
    const lb=p.luck>0?3:0,cb=curseB(p);
    await modal({icon:'⌂',tone:'gold',img:'img/secret_door.jpg',title:'Вскрыть замок',sub:'Потайная дверь',text:'Ржавый механизм упрямится. Нужны ловкие пальцы и немного везения.',
      roll:{st:'int',pl:p,dc:19,bonus:lb+cb,bonusText:[lb?'амулет':'',cb?penLabel(p):''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,outcome:(r,win)=>{
        if(p.luck>0)p.luck--;open=win;
        if(win)sfx('door');
        const t=win?'Щёлк! Замок поддался.':'Замок не поддался — дверь так и осталась закрытой.';
        addLog(`Потайная дверь (${p.name}): ${t}`);return t;}}});
  }else addLog(`${p.name} прошёл мимо потайной двери.`);
  if(open){if(v==='key')await wait(900);await secretRoom(p);}
}
async function secretRoom(p){
  const x=RNG()*100;
  const show=(icon,tone,img,title,text)=>modal({icon,tone,img,title,sub:'Тайник',text,buttons:[{label:'Дальше',cls:'primary'}]});
  if(x<18){addLog(`${p.name}: тайник пуст.`);
    await show('⌂','line','img/secret_door.jpg','Ничего нет?','Дверь со скрипом открылась… Пыль, паутина и пустые полки. Ничего нет? Похоже, кто-то побывал здесь раньше.');return;}
  if(x<36){const g=tvLootGold(150);p.gold+=g;if(S&&S.tavern&&S.tavern.tr)S.tavern.tr.chests++;sfx('chest');addLog(`${p.name} нашёл в тайнике самоцветы: +${g} золотых.`);render();
    await show('◆','gold','img/item-gem.jpg','Самоцветы!','В тайнике стоит сундучок, полный самоцветов, — как в логове дракона: +150 золотых.');return;}
  if(x<62){const g=tvLootGold(between([100,150]));p.gold+=g;if(S&&S.tavern&&S.tavern.tr)S.tavern.tr.chests++;sfx('coins');addLog(`${p.name} нашёл в тайнике ${g} золотых.`);render();
    await show('$','gold','img/item-treasure.jpg','Тайный клад',`За дверью — забытый клад: +${g} золотых.`);return;}
  if(x<76){
    const pool=['bomb','amulet','stone','key'];if(!p.rope)pool.push('rope');
    const k=pool[rnd(pool.length)];let t,img;
    if(k==='bomb'){p.bombs++;sfx('sleep');img='img/item-bomb.jpg';t='Сонная бомба: брось её в логове — поиски пройдут без риска.';}
    else if(k==='amulet'){p.luck=(p.luck||0)+3;sfx('amulet');img='img/item-amulet.jpg';t='Амулет удачи: +3 к трём следующим проверкам.';}
    else if(k==='rope'){p.rope=true;p.ropeWorn=false;sfx('success');img='img/item-rope.jpg';t='Верёвка с крюком: пропасть у логова — без проверки.';}
    else if(k==='key'){p.key=(p.key||0)+1;sfx('key');img='img/key.jpg';t='Ещё один медный ключ — к следующей потайной двери.';}
    else{p.scrolls=p.scrolls||[];p.scrolls.push('stone');sfx('stone');img='img/item-stone.jpg';t='Камень судьбы: пока он действует, на тебя нельзя наложить негативный эффект. Лежит в сумке свитков.';}
    addLog(`${p.name} нашёл в тайнике редкий предмет.`);render();
    await show('✦','good',img,'Редкая находка',t);return;}
  if(x<90){const id=randomScroll();p.scrolls=p.scrolls||[];p.scrolls.push(id);sfx('findScroll');addLog(`${p.name} нашёл в тайнике свиток «${SCROLLS[id].n}».`);render();
    await show('§','good','img/scroll_new.webp?v=t338','Свиток',`На полке лежит свиток «${SCROLLS[id].n}». ${SCROLLS[id].d} Он в сумке свитков.`);return;}
  sfx('monster');addLog(`${p.name}: в тайнике сидел монстр!`);
  await show('☠','fire','img/secret_door.jpg','Засада!','Из темноты тайника на тебя бросается его страж!');
  S._monAmbush=true;try{await resolve('monster',p);}finally{S._monAmbush=false;}
}
const RAT_RUN=0.3;   // проиграв, крысюк может удрать с обеими ставками
async function ratDice(p){
  sfx('ratDeal');
  const stakes=[20,50,100].filter(x=>p.gold>=x);
  if(!stakes.length){addLog(`${p.name}: крысюк не играет с пустым мешком.`);
    await modal({icon:'⚄',tone:'gold',img:'img/ratman.jpg',title:'Хитрый крысюк',sub:'Игра в кости',text:'Крысюк в лохмотьях трясёт на лапе кость: «Сыграем, путник?» — но заглядывает в твой мешок и фыркает: «Без монет не играю!» И исчезает в щели.'});return;}
  const v=await modal({icon:'⚄',tone:'gold',img:'img/ratman.jpg',title:'Хитрый крысюк',sub:'Игра в кости',
    text:`Из-за камня выглядывает крысюк в лохмотьях и подбрасывает на лапе кость.\n«Сыграем, путник? Бросаем по d20 — у кого больше, тот забирает ставку». Глаза у него так и бегают…\n\nВ мешке: ${p.gold} золотых.`,
    buttons:[...stakes.map((x,i)=>({label:`Ставка ${x} золотых`,cls:i===0?'primary':'',value:String(x)})),{label:'Отказаться',value:'no'}],
    cpuPick:()=>p.gold>=100?'50':p.gold>=40?'20':'no'});
  if(!v||v==='no'){addLog(`${p.name} не стал играть с крысюком.`);
    await modal({icon:'⚄',tone:'line',img:'img/ratman.jpg',title:'Не сегодня',sub:'Хитрый крысюк',text:'Крысюк пожимает плечами: «Как знаешь…» — и шмыгает в щель.'});return;}
  const st=+v;
  const face=(src,name,val,win)=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px">
    <div style="width:46px;height:46px;border-radius:50%;overflow:hidden;border:2px solid var(--gold)"><img alt="" src="${src}" style="width:100%;height:100%;object-fit:cover"></div>
    <b style="font-size:14px">${esc(name)}</b>${val?`<div class="die spin">${val.r}</div><span style="font-size:13px;text-align:center">${val.pen?`${val.r} ${val.pen>0?'+':'−'} ${Math.abs(val.pen)} = <b>${val.t}</b>`:''}${val.lab?`<br><small style="color:var(--muted)">${esc(val.lab)}</small>`:''}</span><span class="${win?'g':'f'}" style="font-weight:800">${win?'Больше':'Меньше'}</span>`:'<div class="die idle">d20</div>'}</div>`;
  const pimg=p.portrait!=null?PORTRAITS[p.portrait]:'img/title.jpg';
  await modal({icon:'⚄',tone:'gold',img:'img/ratman.jpg',title:`Ставка: ${st} золотых`,sub:'Игра в кости',
    html:`<div style="display:flex;gap:10px;align-items:flex-start">${face(pimg,p.short)}<div style="align-self:center;font:22px var(--display);color:var(--gold)">vs</div>${face('img/ratman.jpg','Крысюк')}</div>`,
    buttons:[{label:'Бросить кости',cls:'primary'}]});
  let a,b,guard=0;do{a=duelRoll(p,'int');b=1+rnd(20);}while(a.t===b&&++guard<20);
  if(a.t===b)a.t++;
  const win=a.t>b,run=win&&RNG()<RAT_RUN;
  let t;
  if(win&&!run){const g=tvLootGold(st);p.gold+=g;sfx('ratLose');t=`Крысюк проиграл! Ворча, он отсчитывает монеты: +${g} золотых.`;}
  else if(run){p.gold-=st;sfx('ratAway');t=`Ты выиграл! Но пока ты тянулся за выигрышем, крысюк сгрёб обе ставки и юркнул в щель. −${st} золотых.`;}
  else{p.gold-=st;sfx('fail');t=`Крысюк хихикает и сгребает твою ставку: −${st} золотых.`;}
  addLog(`Кости с крысюком (${p.name}): ${a.t} против ${b}. ${t}`);render();
  await modal({icon:'⚄',tone:win&&!run?'good':'fire',img:'img/ratman.jpg',title:win&&!run?'Ты выиграл!':run?'Крысюк удрал!':'Ты проиграл',sub:'Игра в кости',
    html:`<div style="display:flex;gap:10px;align-items:flex-start">${face(pimg,p.short,a,win)}<div style="align-self:center;font:22px var(--display);color:var(--gold)">vs</div>${face('img/ratman.jpg','Крысюк',{r:b,t:b,pen:0},!win)}</div><p style="margin:12px 0 0">${t}</p>`});
}
/* ---------- оружие, щит, новые монстры ---------- */
// бонус оружия в бою: серебряный клинок +5 против нежити, старый меч +2 (кроме тех, кого сталь не берёт)
/* ---------- t133: дальний бой в «Спуске» (лучница — лук, следопыт — арбалет) ----------
   В свой ход, вместо атаки в ближнем бою: кнопка «Дальний бой» → прицелы над монстрами, по которым можно выстрелить → выбор цели.
   Дальность — по клеткам, как шаги наискосок (расстояние Чебышёва): от 2 (соседняя клетка — уже ближний бой) до range.
   Линия стрелы — прямая из центра клетки стрелка в центр клетки цели: проходит только через открытые клетки и проёмы без стен;
   если прямая идёт точно через угол клетки — открыты должны быть все четыре стенки вокруг этого угла и обе боковые клетки свободны.
   Стрелу останавливают стена, завал, другой монстр (в т. ч. босс, раскрытый мимик), другой живой герой и грибной торговец.
   Бросок d20 + Ловкость + те же бафы/дебафы, что в бою (амулет, проклятие, ожог −3, заговор на неудачу); арбалет +1.
   Попадание: урон как в ближнем бою; промах — ответного удара нет. Выстрел тратит атаку хода. Ближний бой этих героев в «Спуске» −2. */
const RANGED={archer:{w:'лук',range:5,b:0,icon:'➶',img:'img/shot-bow.jpg',verb:'натягивает тетиву'},ranger:{w:'арбалет',range:4,b:1,icon:'➹',img:'img/shot-xbow.jpg',verb:'вскидывает арбалет'}};
const MELEE_PEN=2;
/* t195 (ПРЕДЛОЖЕНИЕ): боеприпасы. Лучница — 15 стрел, Следопыт — 10 болтов; каждый дальний выстрел (и «Прицельный») тратит 1 шт.;
   в лавке Боровика 5 шт. за 10 золотых (не больше max у стрелка); находка «стрелы/болты» — 1–15 шт. Чародейку (огненный шар) это не касается. */
const AMMO={archer:{start:15,max:30,one:'стрела',gen:'стрел',no:'нет стрел',n:'Стрелы',ic:'➶',img:'img/shot-bow.jpg'},
  ranger:{start:10,max:20,one:'болт',gen:'болтов',no:'нет болтов',n:'Болты',ic:'➹',img:'img/shot-xbow.jpg'}};
const AMMO_PACK=5,AMMO_PRICE=10,AMMO_FIND=[1,15];
const ammoCl=p=>{if(!coopOn()||!p)return null;const c=clsOf(p);return c&&AMMO[c.id]||null;};
const ammoOf=p=>{const A=ammoCl(p);if(!A)return null;if(p.ammo==null)p.ammo=A.start;return p.ammo;};   // null — у героя нет боеприпасов (не стрелок)
const ammoText=(p,n)=>{const A=ammoCl(p);return A?`${n} ${plural(n,A.one,A.gen==='стрел'?'стрелы':'болта',A.gen)}`:`${n}`;};
const ammoShooters=id=>coopOn()&&S?S.players.filter(q=>alive(q)&&clsOf(q)&&clsOf(q).id===id):[];
const ammoParty=()=>ammoShooters('archer').length>0||ammoShooters('ranger').length>0;
// кому достанутся боеприпасы типа id (archer — стрелы, ranger — болты): сам герой, если он такой стрелок, иначе стрелок отряда с наименьшим запасом
function ammoTarget(p,id){const c=p&&clsOf(p);if(c&&c.id===id&&alive(p)){ammoOf(p);return p;}const l=ammoShooters(id);if(!l.length)return null;l.forEach(q=>ammoOf(q));return l.slice().sort((a,b)=>a.ammo-b.ammo)[0];}
function ammoGive(p,id,n){const q=ammoTarget(p,id);if(!q)return null;ammoOf(q);q.ammo+=n;return q;}
const rangedOf=p=>{if(!coopOn())return null;const c=clsOf(p);return c&&RANGED[c.id]||null;};
// стоит ли на клетке то, что останавливает стрелу (кроме самого стрелка)
function shotPass(p,r,c,d){if(p&&typeof hasPassive==='function'&&hasPassive(p,'lob'))return inB(r+D[d][0],c+D[d][1]);return passOpen(r,c,d);}
function shotBlock(p,r,c){const x=cell(r,c);if(!x)return true;
  const lob=!!(p&&typeof hasPassive==='function'&&hasPassive(p,'lob'));
  const allies=!!(p&&typeof hasPassive==='function'&&hasPassive(p,'allies'));
  if(!lob&&(!x.rev||x.block||x.swall))return true;
  if(!lob&&((x.ev==='monster'&&x.mon!=null&&!(x.mon===7&&!x.mimicOpen))||x.ev==='boss'||x.ev==='merchP'||x.ev==='merchW'))return true;   // нераскрытый мимик выглядит как сундук — стрелу не держит
  if(allies)return false;
  return S.players.some(q=>q!==p&&alive(q)&&q.r===r&&q.c===c);}
// прямая видимость: обход клеток вдоль отрезка (supercover), шаг через стену или угол стены — нельзя
function shotLine(p,r0,c0,r1,c1,wo){   // t174: wo — видимость только через стены (герои и монстры не мешают)
  const blk=wo?(r,c)=>{const x=cell(r,c);return !x||!x.rev||x.block;}:(r,c)=>shotBlock(p,r,c);
  const po=wo?passOpen:((rr,cc,dd)=>shotPass(p,rr,cc,dd));
  const dx=c1-c0,dy=r1-r0,nx=Math.abs(dx),ny=Math.abs(dy),sx=Math.sign(dx),sy=Math.sign(dy),hs=sx>0?'R':'L',vs=sy>0?'D':'U';
  let r=r0,c=c0,ix=0,iy=0;
  while(ix<nx||iy<ny){
    const a=(1+2*ix)*ny,b=(1+2*iy)*nx;
    if(a===b){   // прямая проходит точно через угол клетки
      /* t321: раньше требовались все четыре прохода вокруг угла — выстрел по диагонали срывался, если стена лишь касается угла
         (например, стена сбоку от лучницы), хотя линия шла через открытые клетки. Теперь угол закрыт, только если стена
         перекрывает обе стороны: закрыты оба выхода из текущей клетки или оба входа в диагональную. Фигура на одной из боковых
         клеток по-прежнему закрывает линию только если закрыты обе боковые клетки (сквозь одну фигуру по касательной стрела проходит). */
      const oA=po(r,c,hs),oB=po(r,c,vs),oC=po(r,c+sx,vs),oD=po(r+sy,c,hs);
      if((!oA&&!oB)||(!oC&&!oD))return false;
      if(!oA&&!oD)return false;   // стена вдоль стороны c+sx насквозь
      if(!oB&&!oC)return false;   // стена вдоль стороны r+sy насквозь
      if(blk(r,c+sx)&&blk(r+sy,c))return false;
      r+=sy;c+=sx;ix++;iy++;}
    else if(a<b){if(!po(r,c,hs))return false;c+=sx;ix++;}
    else{if(!po(r,c,vs))return false;r+=sy;iy++;}
    if((r!==r1||c!==c1)&&blk(r,c))return false;}
  return true;}
function shootTargets(p){const R=rangedOf(p);if(!R||!p||!alive(p)||p.r==null||p.mode!=='out')return [];
  const RR=scnDark()?Math.min(2,R.range):R.range;   // t169: «Тьма» — не дальше 2 клеток
  const out=[];for(let r=p.r-RR;r<=p.r+RR;r++)for(let c=p.c-RR;c<=p.c+RR;c++){if(!inB(r,c))continue;
    const d=cheb(p.r,p.c,r,c);if(d<2&&!(d===1&&typeof hasPassive==='function'&&hasPassive(p,'point')))continue;const x=cell(r,c);if(!isFoe(x))continue;
    if(shotLine(p,p.r,p.c,r,c))out.push({r,c,d,boss:x.ev==='boss',m:x.ev==='boss'?bossOf(x):MONSTERS[x.mon]});}
  return out;}
const canShoot=p=>!!(rangedOf(p)&&p&&p.ap&&p.ap.atk>0&&ammoOf(p)>0&&shootTargets(p).length);   // t195: и боеприпасы
function whyShoot(p){const R=rangedOf(p);if(!R)return 'только у лучницы и следопыта в «Спуске»';
  if(!S||S.over||!alive(p)||!isLocal(p)||P()!==p||lockedTurn())return 'не твой ход';
  if(busy||rolling)return 'подожди';if(S.phase!=='move'||!p.ap)return 'сначала брось d4';
  if(!(p.ap.atk>0))return 'атака в этом ходу уже потрачена';
  if(ammoOf(p)<=0)return ammoCl(p).no;   // t195
  if(!shootTargets(p).length)return `нет цели в пределах ${R.range} клеток — стены, монстры и герои закрывают линию выстрела`;
  return '';}
// выстрел (действие партии a:'shoot' — в сети у всех одинаково)
async function shootAct(d){
  const p=P();if(!coopOn()||S.phase!=='move'||busy||!p||!p.ap||!(p.ap.atk>0))return;
  const t=shootTargets(p).find(x=>x.r===d.r&&x.c===d.c);if(!t)return;
  if(!(ammoOf(p)>0))return;
  busy=true;aimOff();p.ap.atk--;p.ammo--;   /* t195: выстрел тратит 1 стрелу/болт */
  try{await rangedShot(p,t);}catch(e){console.error(e);}
  descAfter(p);}
async function rangedShot(p,t,R0){
  const R=R0||rangedOf(p),x=cell(t.r,t.c),boss=x.ev==='boss',m=t.m,fire=R.k==='fire';   // t171: R0 — «Огненный шар» Чародейки
  if(!boss&&x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}
  x.awake=true;if(typeof playHeroAtkSfx==='function')playHeroAtkSfx(p,fire?'fire':(R.aim?'aim':'ranged'));else sfx(fire?'fireball':(p.cls==='ranger'?'shotXbow':'shotBow'));faceHero(p,t.r,t.c);faceMon(t.r,t.c,p.r,p.c);   /* t191/t284/t308 */
  const dc=m.dc-3+Math.min(4,Math.floor((S.depth-1)/2))+scnDcAdj(x)+(typeof balDc==='function'?balDc():0),luck=p.luck>0?3:0,cuB=curseB(p),burn=(p.burnTurn&&!(typeof passiveNoPain==='function'&&passiveNoPain(p)))?-3:0,sB=scnAtkB(p),_psR=typeof passiveAtk==='function'?passiveAtk(p,x):{b:0,t:[]},b=R.b+luck+cuB+burn+sB+_psR.b;
  const bt=[R.b?`${R.w} +${R.b}`:'',luck?'амулет':'',cuB?penLabel(p):'',burn?'ожог −3':'',sB?'проклятый зал −1':''].filter(Boolean).join(', ');
  const hpLine=`\n\nЗдоровье: ${'♥'.repeat(x.hp)}${'♡'.repeat(Math.max(0,x.hpMax-x.hp))} (${x.hp} из ${x.hpMax}). Попадание: 1 ♥ и ещё по 1 ${dmgStepTxt(heroDmgStep(p))} сверх сложности; 20 на кубике — наповал.`+(S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.fxHint&&!fire?TV_SKILLS.fxHint(p):'');   // t298
  let hit=false;
  const _flR=flankAttack(p,t.r,t.c,false);   // t346: дальний выстрел не получает бонус тисков
  await modal({icon:R.icon,iconImg:p.portrait!=null?PORTRAITS[p.portrait]:null,tone:'fire',title:fire?`${R.n}: ${m.n}`:`Выстрел: ${m.n}`,sub:`${p.name} · ${fire?'Заклинание · Разум':'Дальний бой'} · ${R.w} · ${t.d} ${plural(t.d,'клетка','клетки','клеток')}`,
    text:`${fire?`Попадание поджигает цель: −1 ♥ в фазе монстров ${R.burn} раунда. Перезарядка: ${R.cd} хода.`:''}${hpLine}`,
    roll:{st:R.st||'dex',pl:p,dc:Math.max(4,dc-(_flR.dcRed||0)),combat:1,bonus:b+(p.fearless>0&&(m.undead||m.voidTp)?20:0),bonusText:[bt,p.fearless>0&&(m.undead||m.voidTp)?'бесстрашие +20':'',_flR.dcRed?`${_flR.label} −${_flR.dcRed}`:''].filter(Boolean).join(', '),forced:p.jinxTurn?1:0,minRoll:R.aim?6:1,outcome:(r,win,tot)=>{
      if(p.luck>0)p.luck--;
      let s;
      if(!win){s=`Промах. ${m.n} заметил ${fire?'чародейку':'стрелка'}.`;addLog(`${p.name}: ${fire?'огненный шар':'выстрел'} мимо — ${m.n}.`);return s;}
      hit=true;const T=tot!=null?tot:r+b;let dmg=r===20?x.hp:Math.max(1,1+Math.floor(Math.max(0,T-dc)/heroDmgStep(p))-(m.armor||0))+(R.aim?1:0);if(!fire&&S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.weaponDmg)dmg=TV_SKILLS.weaponDmg(p,m,dmg,r===20,x.hp);x.hp=Math.max(0,x.hp-dmg);if(dmg>0&&typeof window.hitFx==='function')try{window.hitFx({r:t.r,c:t.c});}catch(e){}const _wfxT=(!fire&&S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.weaponHit)?TV_SKILLS.weaponHit(p,t.r,t.c,{T,dc,roll:r,dmg}):'';   // t298/* t294: пробитие 2-й цели больше не срабатывает от обычного выстрела */   // t180: прицельный — на 1 ♥ больше (минимум 2)
      const wasFrz=!!(x.frz>0);
      if(fire&&wasFrz)x.frz=null;   // t235: огненный шар по замороженному — наносит урон, снимает заморозку, НЕ поджигает
      const brn=x.hp>0&&fire&&R.burn&&!wasFrz&&!(typeof fireImmune==='function'&&fireImmune(x));   // t211: огненные монстры не горят; t235: оттаивающий не загорается
      if(brn){x.brn=R.burn;x.brnBy=S.players.indexOf(p);}
      if(x.hp>0){sfx('success');s=`${fire?(wasFrz?'Огненный шар растопил лёд':'Пламя охватило цель'):'Попадание'}: −${dmg} ♥. ${m.n} ещё держится — ${x.hp} из ${x.hpMax}.${brn?` ${m.n} горит: −1 ♥ в фазе монстров ${R.burn} раунда.`:fire&&wasFrz?' Монстр оттаял и не загорелся.':''}`+(_wfxT||'');addLog(`${p.name} ${fire?(wasFrz?'растопил огненным шаром':'обжёг огнём'):'подстрелил'}: ${m.n} (${x.hp}/${x.hpMax})${fire&&wasFrz?' — заморозка снята, поджога нет':''}.`);return s;}
      sfx('kill');S.kills=(S.kills||0)+1;const g=tvLootGold(between(m.loot));p.gold+=g;
      s=`${boss?'Босс повержен! В его логове раскрывается лестница вниз. ':'Монстр повержен! '}Трофей: +${g} золотых.`+(_wfxT||'');
      if(m.brew){p.potions++;s+=' В котле ведьмы нашлось зелье здоровья ✚.';}if(m.win)s+=' '+m.win;
      addLog(`${m.n}: ${s}`);return s;}}});
  if(window.shotFx)try{shotFx(p.r,p.c,t.r,t.c,hit,fire?'fire':null);}catch(e){}
  if(x.hp<=0){if(typeof passiveOnKill==='function')passiveOnKill(p,t.r,t.c,!!fire);Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,mimicOpen:false,tag:null,elit:null,frz:null,brn:null,brnBy:null});if(typeof monFxClear==='function')monFxClear(x);}
  boardDirty=true;boardFull=true;render();}
