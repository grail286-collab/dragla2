/* ---------- свитки ---------- */
// Свитки лежат в «сумке свитков» героя (p.scrolls). Читать можно в свой ход — до броска d4, во время шагов
// или в логове; один свиток за ход. После прочтения свиток исчезает.
const SCROLLS={

  revive:{n:'Свиток воскрешения',icon:'✚',tone:'good',t:'self',snd:'ultra',
    d:'Поднимает павшего героя (даже если истекли ходы) с 1 ♥.',
    self:p=>S.players.some(q=>q.mode==='dead')?'':'нет павших героев'},
  fury:{n:'Метка ярости',icon:'💢',tone:'fire',t:'self',snd:'useScroll',
    d:'Отмечает монстра на 2 хода: он атакует своих соратников на 2 ♥.',
    self:p=>findRevMons().length?'':'нет видимых монстров'},
  drain:{n:'Выкачивание жизни',icon:'🩸',tone:'fire',t:'self',snd:'useScroll',
    d:'Забирает 50% здоровья у видимого монстра и пополняет 1 ♥ герою.',
    self:p=>findRevMons().length?'':'нет видимых монстров'},
  refresh:{n:'Перезарядка умений',icon:'⚡',tone:'good',t:'self',snd:'despell',
    d:'Сбрасывает перезарядку всех умений этого героя.'},
  massrefresh:{n:'Массовая перезарядка',icon:'⚡',tone:'good',t:'self',snd:'despell',
    d:'Сбрасывает перезарядку всех умений у всех героев отряда.'},
  firetrap:{n:'Огненная ловушка',icon:'🔥',tone:'fire',t:'self',snd:'fireball',
    d:'На 2 хода создаёт огненную область 2×2 рядом с врагом (или героем), поджигая противников.'},
  acidrain:{n:'Кислотный дождь',icon:'☣',tone:'fire',t:'self',snd:'alchFlask',
    d:'Создаёт кислотную область 2×2: вступившие враги получают урон как от кислоты Алхимика.'},
  harmony:{n:'Гармония духа',icon:'✦',tone:'good',t:'self',snd:'despell',
    d:'Снимает с тебя все наложенные негативные эффекты (заговор, проклятие, рану, оцепенение) и даёт +1 ко всем броскам d20 на 2 хода. Сердце, отданное демону, не возвращает.'},
  teleport:{n:'Телепортация',icon:'✧',tone:'sleep',t:'self',snd:'teleport',
    d:'Переносит героя на выбранную клетку в радиусе 3 клеток. В логове дракона не действует.',
    self:p=>p.mode==='room'?'в логове дракона магия перемещения не действует':!tpSpots(p).length?'вокруг некуда переместиться':''},
  stone:{n:'Камень судьбы',icon:'◈',tone:'sleep',t:'self',snd:'despell',artifact:true,
    d:'Артефакт. 3 хода на тебя нельзя наложить негативный эффект: враждебные свитки, оцепенение, рану.'},
  evileye:{n:'Свиток сглаза',icon:'👁',tone:'fire',t:'one',
    d:'На выбранного героя срабатывает случайная ловушка. Проверка не бросается — она провалена.'},
  jinx:{n:'Заговор на неудачу',icon:'☾',tone:'sleep',t:'one',
    d:'Два следующих хода выбранного героя все его проверки d20 равны 1.'},
  massjinx:{n:'Массовый заговор на неудачу',icon:'☾',tone:'sleep',t:'all',
    d:'Два следующих хода у всех героев, кроме тебя, все проверки d20 равны 1.'},
  necro:{n:'Сердце некроманта',icon:'♥',tone:'fire',t:'one',
    get d(){return coopOn()?'Забирает 1 сердце у монстра или босса рядом с тобой (на соседней клетке, в том числе наискосок) и отдаёт тебе. На нежить не действует.':'Забирает 1 сердце у выбранного героя и отдаёт тебе. Последнее сердце забрать нельзя.';},
    ok:(c,q)=>q.hp>=2?'':'у него последнее сердце'},
  greed:{n:'Рука алчности',icon:'✋',tone:'gold',t:'one',
    d:'Кража на выбор: зелье здоровья, верёвка с крюком, сонная бомба, 25% монет или один из свитков.',
    ok:(c,q)=>greedLoot(q).length?'':'у него нечего украсть'},
  exile:{n:'Клеймо изгнанника',icon:'⚑',tone:'sleep',t:'one',
    d:'Выбранный герой, идущий к логову, переносится на случайную клетку внешней границы поля.',
    ok:(c,q)=>S.awake?'дракон проснулся — край его спасёт':q.mode==='out'?(edgeDist(q.r,q.c)<2?'он и так у края':''):(q.mode==='room'?'он в логове':'он уже несёт добычу к краю')},
  beast:{n:'Призыв зверя',icon:'☠',tone:'fire',t:'one',
    d:'На выбранного героя нападает случайный монстр. Проверка не бросается — бой проигран.'},
  paralysis:{n:'Свиток паралича',icon:'❄',tone:'sleep',t:'one',
    d:'Выбранный герой пропускает 2 хода.'},
};
const SCROLL_IDS=Object.keys(SCROLLS).filter(id=>!SCROLLS[id].artifact);   // камень судьбы — не свиток, случайно не выпадает
// t133: цель «Сердца некроманта» в «Спуске» — монстр или босс рядом (раньше искались только рядовые монстры, ev==='monster', и босс не находился)
const necroMon=x=>x.ev==='boss'?bossOf(x):MONSTERS[x.mon];
const necroCand=x=>!!(x&&x.rev&&((x.ev==='monster'&&!x.visited&&x.mon!=null&&(x.mon!==7||x.mimicOpen))||x.ev==='boss'));
function findRevMons(){const out=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(necroCand(x))out.push({r,c,x,m:necroMon(x)});}return out;}
function resetHeroCds(q){if(!q)return;q.spCd=0;q.wallCd=0;q.abD=null;if(q.tvCd)Object.keys(q.tvCd).forEach(k=>{q.tvCd[k]=0;});}
const COOP_SCROLLS=['harmony','teleport','necro','revive','fury','drain','refresh','massrefresh','firetrap','acidrain'];   // в «Спуске» — только свитки, которые не вредят своим
const randomScroll=()=>{const ids=coopOn()?COOP_SCROLLS:SCROLL_IDS;return ids[rnd(ids.length)];};
// стартовый свиток: в «Спуске» — как раньше; в режимах «Арены дракона» не выдаём «Сердце некроманта» и «Призыв зверя» (найти их позже можно, как и прежде)
const START_NO=['necro','beast'];
const startScroll=()=>{if(coopOn())return randomScroll();const ids=SCROLL_IDS.filter(id=>!START_NO.includes(id));return ids[rnd(ids.length)];};
function greedLoot(q){
  const l=[];
  if(q.potions>0)l.push(['potion','Зелье здоровья']);
  if(q.rope&&q.mode!=='room')l.push(['rope','Верёвку с крюком']);
  if(q.bombs>0)l.push(['bomb','Сонную бомбу']);
  if(q.gold>=4)l.push(['gold',`25% монет (${Math.floor(q.gold*0.25)})`]);
  if(q.scrolls&&q.scrolls.length)l.push(['scroll','Один из свитков']);
  return l;
}
const scrollTargets=(c,id)=>S.players.filter(q=>q!==c&&alive(q)).map(q=>({q,why:warded(q)?'его хранит камень судьбы':SCROLLS[id].ok?SCROLLS[id].ok(c,q):''}));
const canReadScroll=p=>!!(p&&alive(p)&&p.scrolls&&p.scrolls.length&&(p.scrollTurn!==S.turnNo||(p.qrTurn===S.turnNo))&&['roll','move','lair'].includes(S.phase)&&!busy&&!rolling);
const SCROLL_IMG='img/scroll_new.webp?v=t338';   // t338: единая прозрачная картинка всех свитков
const scrollImg=(px=28)=>`<img class="t338scroll" src="${SCROLL_IMG}" alt="" style="display:inline-block;width:${px}px;height:${px}px;object-fit:contain;vertical-align:middle">`;
function scrollBagHtml(p){
  const cnt={};p.scrolls.forEach(id=>cnt[id]=(cnt[id]||0)+1);
  return Object.keys(cnt).map(id=>`${SCROLLS[id].artifact?'':scrollImg()+' '}<b>${SCROLLS[id].n}</b>${cnt[id]>1?` ×${cnt[id]}`:''} — ${SCROLLS[id].d}`).join('<br><br>');
}
// окно сумки: выбор свитка, затем цели; возвращает true, если свиток прочитан
async function openScrollBag(){
  const p=P();
  if(!p.scrolls||!p.scrolls.length){await modal({icon:'§',iconImg:'img/scroll_new.webp?v=t338',iconCls:'ic',tone:'gold',title:'Сумка свитков',sub:p.name,text:'Сумка пуста. Свитки попадаются в подземелье.'});return false;}
  if(p.scrollTurn===S.turnNo&&!(p.qrTurn===S.turnNo)){await modal({icon:'§',iconImg:'img/scroll_new.webp?v=t338',iconCls:'ic',tone:'gold',title:'Сумка свитков',sub:p.name,html:`<p style="margin:0 0 10px">В этот ход ты уже читал свиток. Следующий — в свой следующий ход.</p><div class="scrolls">${scrollBagHtml(p)}</div>`});return false;}
  const ids=[...new Set(p.scrolls)];
  const v=await modal({icon:'§',iconImg:'img/scroll_new.webp?v=t338',iconCls:'ic',tone:'gold',title:'Сумка свитков',sub:`${p.name} · ${p.scrolls.length} шт.`,
    html:`<p style="margin:0 0 6px;color:var(--muted)">Один свиток за ход. После прочтения он исчезает.</p>`,
    buttons:[...ids.map(id=>{const k=p.scrolls.filter(x=>x===id).length;return SCROLLS[id].artifact?{label:`${SCROLLS[id].icon} ${SCROLLS[id].n}${k>1?` ×${k}`:''}`,value:id}:{label:`${SCROLLS[id].n}${k>1?` ×${k}`:''}`,value:id,iconImg:SCROLL_IMG};}),{label:'Закрыть',cls:'primary',value:null}]});
  if(!v)return false;
  return await castScroll(p,v);
}
async function castScroll(p,id,pickTarget,pickLoot){
  const sc=SCROLLS[id];
  let target=null;
  if(sc.t==='self'&&sc.self){const why=sc.self(p);
    if(why){if(!p.cpu)await modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:'Сейчас нельзя',text:`${sc.d}\n\nСейчас нельзя: ${why}.`});return false;}}
  if(coopOn()&&id==='necro'){   // цель — монстр на соседней клетке
    const near=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const r=p.r+dr,c=p.c+dc;if((dr||dc)&&inB(r,c)){const x=cell(r,c);if(necroCand(x))near.push([r,c,x]);}}
    const okM=near.filter(([,,x])=>!necroMon(x).undead);
    if(!okM.length){if(!p.cpu)await modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:'Нет подходящей цели',text:sc.d+'\n\n'+(near.length?'Рядом только нежить — её сердце давно не бьётся.':'Рядом нет монстров. Подойди вплотную, можно наискосок.')});return false;}
    const v=okM.length===1?0:await modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:'Выбери монстра',text:sc.d,
      buttons:[...okM.map(([r,c,x],i)=>({label:`${necroMon(x).n} (${x.hp??monHp(x.mon)} ♥)`,value:i,cls:'tgt'})),{label:'Отмена',value:-1}]});
    if(v===-1||v==null)return false;
    const [mr,mc,mx]=okM[v],m=necroMon(mx),wasBoss=mx.ev==='boss';
    p.scrolls.splice(p.scrolls.indexOf(id),1);if(p.scrollTurn===S.turnNo){abilUse(p);addLog(`${p.name}: «Быстрое чтение» — второй свиток за ход.`);}p.scrollTurn=S.turnNo;sfx(sc.snd||'useScroll');
    if(mx.hpMax==null){mx.hpMax=monHp(mx.mon);mx.hp=mx.hpMax;}
    mx.hp--;const healed=p.hp<MAXHP;if(healed)p.hp++;mx.awake=true;let t=`${m.n} теряет сердце: ${mx.hp} из ${mx.hpMax}.${healed?` ${p.name} получает +1 ♥.`:` У ${p.name} и так полное здоровье.`}`;
    if(mx.hp<=0){const g=tvLootGold(between(m.loot));p.gold+=g;Object.assign(mx,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,mimicOpen:false});sfx('kill');S.kills=(S.kills||0)+1;t=`${m.n} падает замертво — сердце вырвано. ${wasBoss?'Путь к лестнице свободен. ':''}${healed?`${p.name} получает +1 ♥. `:''}Добыча: +${g} золотых.`;}
    addLog(`${p.name}: «${sc.n}» на ${m.n.toLowerCase()} — ${t}`);boardDirty=true;render();
    await modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:`${p.name} → ${m.n}`,img:m.img,text:t});
    return true;}
  if(sc.t==='one'){
    const ts=scrollTargets(p,id),okT=ts.filter(x=>!x.why);
    if(!okT.length){
      if(!p.cpu)await modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:'Нет подходящей цели',text:sc.d+'\n\n'+(ts.length?ts.map(x=>`${x.q.name}: ${x.why}.`).join('\n'):'В подземелье нет других героев.')});
      return false;
    }
    if(pickTarget)target=pickTarget(okT.map(x=>x.q));
    else{
      const v=await modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:'Выбери цель',
        text:sc.d+(ts.some(x=>x.why)?'\n\n'+ts.filter(x=>x.why).map(x=>`${x.q.name} — нельзя: ${x.why}.`).join('\n'):''),
        buttons:[...okT.map(x=>({label:x.q.name,value:S.players.indexOf(x.q),cls:'tgt'})),{label:'Отмена',value:-1}]});
      if(v===-1||v==null)return false;
      target=S.players[v];
    }
  }
  p.scrolls.splice(p.scrolls.indexOf(id),1);if(p.scrollTurn===S.turnNo){abilUse(p);addLog(`${p.name}: «Быстрое чтение» — второй свиток за ход.`);}p.scrollTurn=S.turnNo;
  addLog(sc.artifact?`${p.name} использует «${sc.n}».`:`${p.name} читает «${sc.n}»${target?` на ${target.name}`:''}.`);
  sfx(sc.snd||'useScroll');
  await applyScroll(p,id,target,pickLoot);
  render();
  return true;
}
async function applyScroll(p,id,q,pickLoot){
  const sc=SCROLLS[id];
  const show=(o)=>modal({icon:sc.icon,...(sc.artifact?{}:{iconImg:SCROLL_IMG,iconCls:'ic'}),tone:sc.tone,title:sc.n,sub:q?`${p.name} → ${q.name}`:p.name,...o});
  switch(id){
    case'evileye':{
      const tr=TRAPS[rnd(TRAPS.length)];sfx('trap');sfx('fail');
      const t=harm(q,tr);addLog(`Сглаз: на ${q.name} сработала ловушка «${tr.n}»: ${t}.`);
      await show({img:tr.img,text:`Сглаз настигает героя ${q.name}: срабатывает ловушка «${tr.n}». ${tr.d}\n\nИтог: ${t}.`});
      if(q.hp<=0)await die(q,'Ловушка, наведённая сглазом, оказалась смертельной. Герой выбывает из игры.','💀','Погиб');
      break;}
    case'beast':{
      const m=MONSTERS[pickMon(null)];sfx('monster');sfx('fail');
      const t=harm(q,m);addLog(`Призыв зверя: ${m.n} напал на ${q.name}: ${t}.`);
      await show({img:m.img,text:`Из тьмы на героя ${q.name} бросается ${m.n.toLowerCase()}. ${m.d}\n\nБой проигран: ${t}.`});
      if(q.hp<=0)await die(q,'Призванный зверь оказался сильнее. Герой выбывает из игры.','💀','Погиб');
      break;}
    case'jinx':q.jinx=Math.max(q.jinx||0,2);addLog(`${q.name} проклят: 2 хода все проверки равны 1.`);
      await show({text:`Два следующих хода героя ${q.name} любая его проверка d20 даёт 1.`});break;

    case'revive':{
      const deadList=S.players.filter(x=>x.mode==='dead');
      if(!deadList.length){await show({text:'Нет павших героев.'});break;}
      let tgt=deadList[0];
      if(deadList.length>1){
        const idx=await show({text:'Кого воскресить?',buttons:deadList.map((x,i)=>({label:x.name,value:i}))});
        tgt=deadList[idx]||deadList[0];
      }
      tgt.mode='out';tgt.hp=1;tgt.permaDead=false;tgt.bleed=0;tgt.stun=0;tgt.iceFall=false;newLeg(tgt);tgt.trail=[[tgt.r,tgt.c]];
      sfx('ultra');addLog(`✚ ${p.name} воскресил ${tgt.name} Свитком воскрешения (1 ♥)!`);
      await show({text:`${tgt.name} возвращается в строй с 1 ♥!`});
      boardDirty=true;boardFull=true;break;}
    case'fury':{
      const mons=findRevMons().filter(o=>o.x.ev==='monster');
      const pool=mons.length?mons:findRevMons();
      if(!pool.length){await show({text:'Нет видимых монстров.'});break;}
      let pick=pool[0];
      if(pool.length>1){
        const idx=await show({text:'Выберите цель для «Метки ярости»:',buttons:pool.slice(0,6).map((o,i)=>({label:`${o.m.n} (${o.x.hp}/${o.x.hpMax})`,value:i}))});
        pick=pool[idx]||pool[0];
      }
      pick.x.fury=2;boardDirty=true;boardFull=true;
      addLog(`💢 ${p.name} наложил «Метку ярости» на ${pick.m.n} (2 х.)!`);
      await show({text:`${pick.m.n} впадает в безумие: 2 хода он будет атаковать своих соратников на 2 ♥!`});break;}
    case'drain':{
      const pool=findRevMons();
      if(!pool.length){await show({text:'Нет видимых монстров.'});break;}
      let pick=pool[0];
      if(pool.length>1){
        const idx=await show({text:'У какого монстра выкачать 50% здоровья?',buttons:pool.slice(0,6).map((o,i)=>({label:`${o.m.n} (${o.x.hp}/${o.x.hpMax})`,value:i}))});
        pick=pool[idx]||pool[0];
      }
      if(pick.x.hpMax==null)pick.x.hpMax=pick.x.ev==='boss'?pick.x.hp:monHp(pick.x.mon);
      const dmg=Math.max(1,Math.ceil((pick.x.hp||1)*0.5));
      pick.x.hp=Math.max(0,(pick.x.hp||1)-dmg);
      if(typeof window.hitFx==='function')try{window.hitFx({r:pick.r,c:pick.c});}catch(e){}
      p.hp=Math.min(maxHP(p),p.hp+1);sfx('potion');
      if(pick.x.hp<=0){
        S.kills=(S.kills||0)+1;sfx('kill');
        Object.assign(pick.x,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null,frz:null,brn:null,fury:null});
      }
      boardDirty=true;boardFull=true;
      addLog(`🩸 ${p.name} выкачал жизнь из ${pick.m.n}: −${dmg} ♥ монстру, +1 ♥ герою!`);
      await show({text:`${pick.m.n} теряет ${dmg} ♥ (50%), а ${p.name} восстанавливает +1 ♥!`});break;}
    case'refresh':{
      resetHeroCds(p);
      addLog(`⚡ ${p.name} перезарядил все свои умения!`);
      await show({text:`Все умения героя ${p.name} снова готовы к использованию!`});break;}
    case'massrefresh':{
      S.players.filter(alive).forEach(resetHeroCds);
      addLog(`⚡ ${p.name} перезарядил умения всех героев отряда!`);
      await show({text:'Все умения у всех героев отряда снова готовы к использованию!'});break;}
    case'firetrap':{
      const mons=findRevMons();
      const [cr,cc]=mons.length?[mons[0].r,mons[0].c]:[p.r,p.c];
      const pi=S.players.indexOf(p);let hitN=0;
      for(let dr=0;dr<=1;dr++)for(let dc=0;dc<=1;dc++){
        const rr=cr+dr,cc2=cc+dc;if(!inB(rr,cc2)||!walkable(rr,cc2))continue;
        const xx=cell(rr,cc2);if(!xx.rev||xx.block)continue;
        xx.fireZ=2;xx.fireBy=pi;
        if(isFoe(xx)&&!(typeof fireImmune==='function'&&fireImmune(xx))){xx.brn=Math.max(xx.brn||0,2);xx.brnBy=pi;hitN++;}
      }
      boardDirty=true;boardFull=true;
      addLog(`🔥 ${p.name} создал огненную ловушку 2×2 на 2 хода (подожжено врагов: ${hitN}).`);
      await show({text:`Вспыхивает огненная область 2×2 на 2 хода! Подожжено врагов: ${hitN}.`});break;}
    case'acidrain':{
      const mons=findRevMons();
      const [cr,cc]=mons.length?[mons[0].r,mons[0].c]:[p.r,p.c];
      const pi=S.players.indexOf(p);let hitN=0;
      for(let dr=0;dr<=1;dr++)for(let dc=0;dc<=1;dc++){
        const rr=cr+dr,cc2=cc+dc;if(!inB(rr,cc2)||!walkable(rr,cc2))continue;
        const xx=cell(rr,cc2);if(!xx.rev||xx.block)continue;
        xx.puddle={k:'acid',t:3,by:pi};
        if(isFoe(xx)){
          if(xx.ev!=='boss'){xx.acN=(xx.acN||0)+1;xx.acT=3;}
          if(xx.hpMax==null)xx.hpMax=xx.ev==='boss'?xx.hp:monHp(xx.mon);
          if(!(xx.ev==='boss'&&xx.hp<=1)){xx.hp=Math.max(0,(xx.hp||1)-1);if(typeof window.hitFx==='function')try{window.hitFx({r:rr,c:cc2});}catch(e){}}
          if(xx.hp<=0){S.kills=(S.kills||0)+1;Object.assign(xx,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null});}
          hitN++;
        }
      }
      boardDirty=true;boardFull=true;
      addLog(`☣ ${p.name} вызвал кислотный дождь 2×2 (задето врагов: ${hitN}).`);
      await show({text:`Кислотный дождь заливает область 2×2! Задето врагов: ${hitN}.`});break;}
    case'harmony':{
      const was=[p.jinx>0||p.jinxTurn?'заговор на неудачу':'',p.curse>0||p.curseTurn?'проклятие демона':'',p.wound>0||p.woundTurn?'рана после встречи':'',p.burn>0||p.burnTurn?'ожог':'',p.stun>0?'оцепенение':''].filter(Boolean);
      p.burn=0;p.burnTurn=false;p.jinx=0;p.jinxTurn=false;p.curse=0;p.curseTurn=false;p.wound=0;p.woundTurn=false;p.stun=0;p.bless=2;
      addLog(`Гармония духа: ${p.name} очищен${was.length?` (${was.join(', ')})`:''}, +1 к броскам на 2 хода.`);
      await show({text:`Тёплый свет окутывает героя.${was.length?` Сняты: ${was.join(', ')}.`:' Негативных эффектов не было.'}\n\nЭтот и следующий ход: +1 ко всем броскам d20.${p.lock>0?'\n\nСердце, отданное демону, остаётся в залоге.':''}`});break;}
    case'stone':p.ward=3;addLog(`${p.name} под защитой камня судьбы: 3 хода.`);
      await show({img:'img/item-stone.jpg',text:'Камень вспыхивает лиловым светом. Этот и следующие 2 хода на тебя нельзя наложить негативный эффект: враждебные свитки, оцепенение, рану после встречи.'});break;
    case'teleport':{
      const spots=tpSpots(p);
      const dest=p.cpu?cpuTpPick(p,spots):await pickTile(p,spots);
      await teleportTo(p,dest,show);break;}
    case'massjinx':{const vs=S.players.filter(x=>x!==p&&alive(x)&&!warded(x));vs.forEach(x=>x.jinx=Math.max(x.jinx||0,2));
      addLog(`Массовый заговор: ${vs.map(x=>x.name).join(', ')} — 2 хода проверки равны 1.`);
      await show({text:`Проклятие падает на всех соперников: ${vs.map(x=>x.name).join(', ')||'—'}. Два их следующих хода любая проверка d20 даёт 1.`});break;}
    case'necro':damageHero(q,1);p.hp=Math.min(MAXHP+2,p.hp+1);buzz(120);sfx('potion');
      addLog(`Сердце некроманта: ${q.name} −1 ♥, ${p.name} +1 ♥.`);
      await show({text:`Тёмная нить тянется от героя ${q.name}. У него −1 ♥, у тебя +1 ♥.`});break;
    case'greed':{
      const loot=greedLoot(q);let k;
      if(pickLoot)k=pickLoot(loot);
      else k=await show({text:`Что украсть у героя ${q.name}?`,buttons:loot.map(([key,label])=>({label,value:key}))});
      let t='';
      if(k==='potion'){q.potions--;p.potions++;t='зелье здоровья';}
      else if(k==='rope'){q.rope=false;p.rope=true;p.ropeWorn=!!q.ropeWorn;q.ropeWorn=false;t=p.ropeWorn?'гнилую верёвку торговца':'верёвку с крюком';}
      else if(k==='bomb'){q.bombs--;p.bombs++;t='сонную бомбу';}
      else if(k==='gold'){const g=Math.floor(q.gold*0.25);q.gold-=g;p.gold+=g;t=`${g} золотых`;sfx('coins');}
      else if(k==='scroll'){const s2=q.scrolls.splice(rnd(q.scrolls.length),1)[0];p.scrolls.push(s2);t=`свиток «${SCROLLS[s2].n}»`;}
      addLog(`Рука алчности: ${p.name} украл у ${q.name} ${t}.`);
      await show({text:`Призрачная рука выхватывает у героя ${q.name}: ${t}.`});break;}
    case'exile':{
      const spots=[];
      for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(onEdge(r,c)&&!S.players.some(x=>x!==q&&alive(x)&&x.r===r&&x.c===c))spots.push([r,c]);
      const [r,c]=spots[rnd(spots.length)];
      reveal(r,c,'out');const x=cell(r,c);x.ev=null;x.visited=true;
      const inD=r===0?'D':r===N-1?'U':c===0?'R':'L';if(!x.arrows.includes(inD))x.arrows=['U','R','D','L'].filter(k=>k===inD||x.arrows.includes(k));
      q.r=r;q.c=c;newLeg(q);q.trail.push([r,c]);boardFull=true;
      addLog(`Клеймо изгнанника: ${q.name} перенесён на край поля.`);
      await show({text:`Клеймо вспыхивает — и герой ${q.name} оказывается на самом краю подземелья.`});follow();break;}
    case'paralysis':q.stun+=2;addLog(`${q.name} парализован: пропуск 2 ходов.`);
      await show({text:`Ледяные оковы сковывают героя ${q.name}: он пропустит 2 хода.`});break;
  }
}
// ---------- телепортация ----------
// Пустотное тело: проигравшего переносит на случайную допустимую клетку в радиусе rad шагов (те же клетки, что у свитка «Телепортация»).
async function voidTeleport(p,m,rad){
  const spots=tpSpots(p).filter(([r,c])=>Math.abs(r-p.r)+Math.abs(c-p.c)<=rad);
  if(!spots.length){addLog(`${p.name}: пустоте некуда тебя выбросить.`);return;}
  const dest=spots[rnd(spots.length)],far=Math.abs(dest[0]-p.r)+Math.abs(dest[1]-p.c);
  sfx('teleport');
  const show=o=>modal({icon:'◌',tone:'sleep',img:m.img,title:'Пустота выплёвывает тебя',sub:m.n,
    text:`Чёрная дыра в груди твари втягивает тебя целиком. Мир гаснет, камни свистят у самого уха — и пустота с отвращением выплёвывает тебя на другую плитку, в ${far} ${plural(far,'клетке','клетках','клетках')} от места боя.`,buttons:o.buttons});
  await teleportTo(p,dest,show);
  addLog(`${m.n}: ${p.name} выброшен на клетку в ${far} ${plural(far,'шаге','шагах','шагах')}.`);
  if(!alive(p))p.moves=0;
}
// клетки в радиусе 3 (по шагам), куда можно встать: не логово и не пропасть
function tpSpots(p){
  const out=[];if(p.mode!=='out'&&p.mode!=='back')return out;
  for(let dr=-3;dr<=3;dr++)for(let dc=-3;dc<=3;dc++){const k=Math.abs(dr)+Math.abs(dc),r=p.r+dr,c=p.c+dc;if(k&&k<=3&&walkable(r,c)&&!(cell(r,c).block)&&(!coopOn()||descTpOk(r,c)))out.push([r,c]);}
  return out;
}
function cpuTpPick(p,spots){
  const g=([r,c])=>(p.mode==='out'&&!S.awake?dist(r,c):edgeDist(r,c))+RNG()*0.5;
  const sc=spots.map(g);return spots[sc.indexOf(Math.min(...sc))];
}
// игрок выбирает клетку на поле; в сетевой игре выбор приходит действием 'tp'
function pickTile(p,spots){
  return new Promise(res=>{
    S.tpPrev=S.phase;S.phase='tp';S.tp={spots,res};$('rollpop').hidden=true;
    S.msg=isLocal(p)?'Телепортация: нажми на подсвеченную клетку — до 3 клеток от героя.':`${p.name} выбирает, куда переместиться…`;
    if(isLocal(p)&&!p.cpu)toast('Телепортация: выбери клетку в радиусе 3',3500);
    render();follow();
  });
}
async function teleportTo(p,[r,c],show){
  if(S.phase==='tp'){S.phase=S.tpPrev||'move';S.tp=null;}
  reveal(r,c,p.mode);revealAhead(r,c,p.mode);const x=cell(r,c);
  p.r=r;p.c=c;newLeg(p);if(p.mode==='out')p.trail.push([r,c]);boardFull=true;
  addLog(`${p.name} телепортировался.`);render();follow();
  await show({img:'img/portal.jpg',text:'Портал вспыхивает лиловым светом — и герой выходит из него на новом месте.'})
  p.leaveNo=null;   // телепорт — новое попадание на край
  if(wantLeave(p)&&await askLeave(p)){await escapeHero(p,'Телепорт вынес героя прямо к выходу из подземелья');return;}
  for(const q of rivalsHere(p)){await wait(150);await duel(p,q);}
  for(const h of huntersHere(p)){if(!alive(p))break;await wait(150);await hunterFight(p,h,false);}
  if(x.stash&&alive(p))await stashAt(p);
  if(coopOn()&&alive(p))await roomTrapCheck(p);
  if(coopOn()&&alive(p)&&x.ev==='trap'){x.visited=true;await wait(180);await descCellTrap(p,x);}
  else if(coopOn()&&(x.ev==='merchP'||x.ev==='merchW'))x.visited=true;
  else if(!x.visited&&alive(p)){x.visited=true;if(x.ev){await wait(180);await resolve(x.ev,p);}}
  if(S.phase==='move')S.msg=hereMsg(p);render();
}
// компьютер: иногда читает свиток против лидера
async function cpuScroll(me){
  if(!canReadScroll(me)||RNG()>0.45)return;
  const lead=q=>q.gold+q.hp*20+(q.mode==='back'?150:0)+(q.mode==='room'?100:0);
  for(const id of shuffle([...new Set(me.scrolls)])){
    const sc=SCROLLS[id];
    if(sc.t==='all'){if(S.players.some(x=>x!==me&&alive(x))){await castScroll(me,id);return;}continue;}
    if(id==='necro'&&me.hp>=maxHP(me))continue;
    if(sc.t==='self'){
      if(sc.self&&sc.self(me))continue;
      if(id==='harmony'&&!(me.burn>0||me.burnTurn||me.jinx>0||me.jinxTurn||me.curse>0||me.curseTurn||me.wound>0||me.woundTurn||me.stun>0))continue;
      if(id==='stone'&&(warded(me)||!S.players.some(x=>x!==me&&alive(x)&&(x.scrolls||[]).some(k=>['one','all'].includes(SCROLLS[k].t)))))continue;
      if(id==='teleport'){const g=([r,c])=>me.mode==='out'?dist(r,c):edgeDist(r,c);if(g([me.r,me.c])-Math.min(...tpSpots(me).map(g))<2)continue;}
      await castScroll(me,id);return;
    }
    let ok=scrollTargets(me,id).filter(x=>!x.why).map(x=>x.q);
    // клеймо имеет смысл, только если отбросит соперника далеко назад: он глубоко в подземелье, ближе к логову, чем к краю
    if(id==='exile')ok=ok.filter(q=>edgeDist(q.r,q.c)>=4&&dist(q.r,q.c)<=edgeDist(q.r,q.c)+2);
    if(!ok.length)continue;
    const pick=id==='exile'?ts=>ts.filter(q=>ok.includes(q)).sort((a,b)=>edgeDist(b.r,b.c)-edgeDist(a.r,a.c)||lead(b)-lead(a))[0]:ts=>ts.filter(q=>ok.includes(q)).sort((a,b)=>lead(b)-lead(a))[0];
    await castScroll(me,id,pick,
      loot=>(loot.find(l=>l[0]==='gold'&&me.gold<200)||loot.find(l=>l[0]==='rope')||loot[0])[0]);
    return;
  }
}
// Зелье здоровья: 95% — +1 ♥; 3% — выдохлось; 1% — чудесное, все сердца; 1% — ложное, отрава: −1 ♥ и пропуск хода
async function drink(){
  const p=P();if(!p.potions||p.hp>=maxHP(p)||!alive(p))return;
  p.potions--;if(S&&S.tavern&&S.tavern.tr)S.tavern.tr.pot++;
  if(typeof passivePotionKeep==='function'&&passivePotionKeep(p)){p.potions++;addLog(p.name+': «Бережливость» — зелье не потрачено.');}
  const x=RNG()*100;
  if(x<95){sfx('potion');const _ph=typeof passivePotionHeal==='function'?passivePotionHeal(p):1;p.hp=Math.min(maxHP(p),p.hp+_ph);addLog(p.name+' выпил зелье: +'+_ph+' ♥.');render();return;}
  const was=busy;busy=true;
  try{
    if(x<98){sfx('fail');addLog(`${p.name} выпил зелье, но оно выдохлось.`);render();
      await modal({icon:'✚',tone:'line',img:'img/item-potion.jpg',title:'Зелье выдохлось',sub:p.name,text:'Ты делаешь глоток… и ничего. Кажется, зелье давно выдохлось. Флакон пуст.'});}
    else if(x<99){sfx('ultra');p.hp=maxHP(p);addLog(`${p.name} выпил чудесное зелье: все сердца восстановлены.`);render();
      await modal({icon:'✚',tone:'good',img:'img/ultra_potion.jpg',title:'Чудесное зелье!',sub:p.name,text:'По жилам разливается тепло, раны затягиваются на глазах. Все сердца восстановлены!'});}
    else{const _dt=dmgHeroTxt(damageHero(p,1));buzz([150,60,150]);sfx('poison');const wd=warded(p);if(!wd)p.stun+=1;
      addLog(`${p.name} выпил ложное зелье: отрава, ${_dt}${wd?'':', пропуск хода'}.`);render();
      await modal({icon:'☠',tone:'fire',img:'img/bad_potion.jpg',title:'Ложное зелье! Отрава!',sub:p.name,
        text:`Горький привкус, в глазах темнеет… Это была отрава! ${_dt}.${wd?'\n\nКамень судьбы уберёг от оцепенения.':'\n\nСледующий ход ты пропустишь — пока не придёшь в себя.'}`});
      if(p.hp<=0)await die(p,'Отрава оказалась смертельной. Герой выбывает из игры, золото потеряно.','☠','Отравился');}
  }finally{busy=was;}
}
async function drinkAct(){
  const p=P(),wasRoll=S.phase==='roll';if(wasRoll&&rolling)return;
  const hp0=p.hp;
  await drink();
  if(p.hp>hp0)S.drank=(S.drank||0)+1;
  if(p.mode==='dead'&&P()===p&&!S.over){busy=false;nextTurn();return;}
  if(wasRoll&&S.phase==='roll'&&P()===p&&!S.over){render();showRollPop(p);}   // выпил до броска — кубик по-прежнему ждёт
}
// сонная бомба усыпляет самого дракона: глубокий сон (S.calm поисков) — общий для всех героев в логове
const calmN=()=>S&&S.calm>0?S.calm:0;
function risk(p){if(calmN())return 0;const add=(S.rules==='wake'?[0,10,20,0][wakeStage()]:0)+(S.gong||0)+(S.rage||0);return Math.min(10*(p.searches+1)+add,90);}
// сонная бомба слабеет: дракон привыкает к зелью — 3, затем 2, затем 1 безопасный поиск
const bombPower=()=>[3,2,1][Math.min(S.bombsUsed||0,2)];
async function lairTurn(){
  const p=P();
  for(;;){
    const r=risk(p),b=[],aw=!!S.awake,bp=bombPower();
    if(!aw)b.push({label:r?`Искать сокровища · риск ${r}%`:'Искать · дракон крепко спит',cls:r?'danger':'sleep',value:'search'});
    if(!aw&&p.bombs&&!calmN())b.push({label:`Сонная бомба (${p.bombs}) · ${bp} ${plural(bp,'поиск','поиска','поисков')} без риска`,cls:'sleep',value:'bomb'});
    if(p.potions&&p.hp<maxHP(p))b.push({label:`Выпить зелье ✚ (${p.potions})`,cls:'heal',value:'potion'});
    if(!p.cpu&&canReadScroll(p))b.push({label:`Сумка свитков (${p.scrolls.length})`,value:'scroll',iconImg:SCROLL_IMG});
    if(abilOk(p,'brew'))b.push({label:'⚗ Котелок: сварить зелье',value:'brew'});
    b.push({label:`Уйти с ${p.gold} золотыми`,cls:'primary',value:'leave'});
    const state=calmN()?`Дракон в глубоком сне ещё ${calmN()} ${plural(calmN(),'поиск','поиска','поисков')} — для всех, кто в логове.`:p.searches?`Поисков: ${p.searches}. Дракон беспокойно ворочается.`:'Дракон спит, посапывая дымом.';
    startHeart(aw?90:r);
    const mates=S.players.filter(q=>q!==p&&alive(q)&&q.mode==='room');
    const crowd=!aw&&mates.length?`\n\nВ логове ${mates.length>1?'ещё герои':'ещё'}: ${mates.map(q=>q.name).join(', ')}. Разбудишь дракона — он сожжёт всех, кто в логове.`:'';
    const stage=S.rules==='wake'&&!aw?[``,`\n\nДракон ворочается во сне — риск выше обычного.`,`\n\nПодземелье дрожит — дракон вот-вот проснётся!`][wakeStage()]:'';
    const v=await modal({icon:'🐉',tone:aw?'fire':calmN()?'sleep':'gold',img:aw?'img/dragon-awake.jpg':'img/dragon-sleep.jpg',title:aw?'Дракон проснулся!':'Логово дракона',sub:p.name,tip:aw?null:'lair',
      text:aw?`В мешке ${p.gold} золотых. Дракон проснулся, логово в огне — искать сокровища больше нельзя. Каждый ход в пламени стоит 1 ♥. Беги!`:`В мешке ${p.gold} золотых. ${state}${r?`\n\nСердце колотится всё сильнее: риск разбудить дракона — ${r}%.`:''}${stage}${crowd}`,buttons:b,cpuPick:()=>cpuLair(p)});
    stopHeart();
    if(v==='potion'){await drink();if(p.mode==='dead'){nextTurn();return;}continue;}
    if(v==='brew'&&abilOk(p,'brew')){abilUse(p);p.potions=(p.potions||0)+1;sfx('potion');addLog(`${p.name}: «Котелок» — сварено зелье здоровья.`);render();continue;}
    if(v==='scroll'){await openScrollBag();if(p.mode==='dead'){nextTurn();return;}continue;}
    if(v==='bomb'){sfx('sleep');const n=bombPower();p.bombs--;S.calm=n;S.bombsUsed=(S.bombsUsed||0)+1;sleepFx=Date.now();
      const mates=S.players.filter(q=>q.mode==='room'&&alive(q));mates.forEach(q=>{q.searches=0;});
      addLog(`${p.name} усыпил дракона сонной бомбой: ${n} ${plural(n,'поиск','поиска','поисков')} без риска${mates.length>1?' — для всех героев в логове':''}.`);render();
      if(mates.length>1)toast(`Дракон спит глубоким сном: ${n} ${plural(n,'поиск','поиска','поисков')} без риска — для всех в логове.`,4000);
      if(n<3)toast(n===2?'Дракон привыкает к сонному зелью: бомба действует на 2 поиска.':'Дракон почти не чувствует сонного зелья: бомба действует на 1 поиск.',4000);
      continue;}
    if(v==='leave'){S.phase='exit';S.msg=p.cpu?'Компьютер выбирает выход из логова…':'Выбери край обрыва, куда прыгнешь через пропасть.';
      if(isLocal(p)&&!p.cpu)toast('Выбери край обрыва, куда прыгнешь через пропасть.',3500);
      render();follow();
      if(p.cpu){const turn=S.turnNo;setTimeout(()=>{if(S.turnNo===turn&&S.phase==='exit'&&P()===p){const e=cpuExit(p);doExit(e[0],e[1]);}},1300);}
      return;}
    if(v==='search'){
      if(S.calm>0)S.calm--;else p.searches++;
      if(RNG()*100<r){flash=Date.now();
        sfx('eaten');
        // разбуженный дракон сжигает всех героев, которые сейчас в логове
        const others0=S.players.filter(q=>q!==p&&alive(q)&&q.mode==='room');
        others0.filter(q=>q.mantle).forEach(q=>mantleSave(q));
        const others=others0.filter(q=>!q.saved);others0.forEach(q=>{delete q.saved;});
        if(p.mantle){const lost=mantleSave(p);delete p.saved;
          others.forEach(q=>{q.mode='dead';q.gold=0;q.stun=0;q.calm=0;addLog(`${q.name}: сгорел в пламени дракона.`);});render();
          await modal({icon:'♨',tone:'fire',img:'img/item-mantle.jpg',title:'Мантия выдержала!',sub:'Дракон проснулся',
            text:`Дракон взревел и залил логово пламенем — но огнестойкая мантия приняла огонь на себя и сгорела дотла. ${p.name} жив: остался 1 ♥, в пламени сгорело ${lost} ${plural(lost,'золотой','золотых','золотых')}.${others.length?`\n\nБез мантии ${others.length>1?'сгорели':'сгорел'}: ${others.map(q=>q.name).join(', ')}.`:''}\n\nДракон снова проваливается в сон. Второй раз так не повезёт — пора уходить.`});
        }else if(others.length){
          others.forEach(q=>{q.mode='dead';q.gold=0;q.stun=0;q.calm=0;addLog(`${q.name}: сгорел в пламени дракона.`);});
          const names=[p,...others].map(q=>q.name);
          await die(p,`Шум поисков разбудил дракона! Он взревел и залил логово пламенем — сгорели все герои в логове: ${names.slice(0,-1).join(', ')} и ${names[names.length-1]}. Они выбывают вместе с золотом.`,'🔥','Дракон проснулся','img/dragon_fire.jpg');
        }else await die(p,`Дракон открыл глаз… и проглотил героя вместе с мешком. ${p.name} выбывает из игры.`,'🔥','Дракон проснулся','img/dragon-awake.jpg');
      }else{
        const gem=RNG()<0.1,g=tvLootGold(gem?150:between([25,75]));p.gold+=g;sfx(gem?'chest':'coins');
        addLog(`${p.name} нашёл в логове ${g} золотых.`);render();
        await modal({icon:gem?'◆':'$',tone:'gold',img:gem?'img/item-gem.jpg':'img/item-treasure.jpg',title:gem?'Самоцвет!':'Сокровище',sub:'Поиск в логове',
          text:gem?`Сундучок, полный самоцветов: +150 золотых.`:`Среди костей нашёлся мешок с монетами: +${g} золотых.`});
      }
      nextTurn();return;
    }
  }
}
async function doExit(r,c){
  if(busy)return;busy=true;
  const p=P();
  const ok=await crossChasm(p,'out');
  if(!ok){busy=false;nextTurn();return;}
  sfx('step');reveal(r,c,'back');revealAhead(r,c,'back');p.r=r;p.c=c;p.mode='back';newLeg(p);
  addLog(`${p.name} уходит с ${p.gold} золотыми.`);
  S.phase='move';render();follow();
  const x=cell(r,c);if(x.stash&&alive(p))await stashAt(p);
  if(!x.visited&&alive(p)){x.visited=true;if(x.ev){await wait(180);await resolve(x.ev,p);}}
  busy=false;nextTurn();
}
function claimVictory(w){
  w.mode='home';w.claimed=true;
  addLog(`${w.name} забирает победу: ${w.gold} золотых.`);
  finish();
}
async function finish(){
  if(S.mission){if(!S.over)missionEnd(missionCheck()||{win:false,why:'Экспедиция окончена.'});return;}
  if(S.tavern&&window.TAVERN){$('rollpop').hidden=true;clearSave();S.over=true;S.phase='over';TAVERN.onRunEnd(!!S.tvOrderDone,false,!!S.tvOrderDone);return;}   // t260; t299: после выполненного заказа гибель — всё равно победа
  $('rollpop').hidden=true;
  clearSave();
  S.over=true;S.phase='over';
  const home=S.players.filter(p=>p.mode==='home');
  let title,text;
  if(COOP()){
    let best=0;try{best=+localStorage.getItem(DESC_BEST)||0;if(S.depth>best){best=S.depth;localStorage.setItem(DESC_BEST,best);}}catch(e){}
    const gold=S.players.reduce((a,q)=>a+q.gold,0);sfx('allLose');
    title=S.scnFail?'Цель уровня провалена':'Отряд пал';text=`${S.scnFail?`«${SCN[S.scn.id].n}»: ${S.scnFail}. `:''}Глубина: уровень ${S.depth}. Золото отряда: ${gold}. Рекорд на этом устройстве — уровень ${best}.`;   // t169: причина провала сценария
    S.msg=title+'. '+text;render();
    if(S.online){
      const v=await modal({local:true,icon:'⇣',tone:'gold',title,sub:'Спуск окончен',html:`<p style="margin:0 0 10px">${text}</p>`,
        buttons:[{label:'Ещё спуск — в комнату',cls:'primary',value:'room'},{label:'Выйти в меню',value:'menu'}]});
      if(v==='menu'||!NET.room){netLeave();await adBreak('end');newGame();return;}
      const st=await netLobby({action:'stay'});if(!st){newGame();return;}
      startGame(st.players,st.map,{seed:st.seed,online:true,rules:st.rules,timer:st.timer});return;}
    await modal({local:true,icon:'⇣',tone:'gold',title,sub:'Спуск окончен',html:`<p style="margin:0 0 10px">${text}</p>`,buttons:[{label:'Новая игра',cls:'primary'}]});
    await adBreak('end');newGame();return;}
  if(!home.length){sfx('allLose');title=S.players.some(alive)?'Экспедиция окончена':'Никто не выжил';
    text=S.players.some(alive)?'Никто из героев не выбрался из подземелья с добычей.':'Подземелье забрало всех героев.';}
  else{
    const best=Math.max(...home.map(p=>p.gold)),win=home.filter(p=>p.gold===best);
    if(win.length>1){title='Ничья';text=`${win.map(p=>p.name).join(', ')} вернулись с равной добычей: ${best} золотых.`;}
    else{title='Победа!';text=win[0].claimed?`${win[0].name} — единственный выживший и забирает ${win[0].gold} золотых.`:home.length===1?`${win[0].name} единственный вернулся живым.`:`${win[0].name} принёс больше золота.`;}
  }
  S.msg=title+'. '+text;render();
  const res=S.players.slice().sort((a,b)=>(b.mode==='home')-(a.mode==='home')||b.gold-a.gold).map(p=>`<div><span>${esc(p.name)}</span><b>${p.mode==='home'?`<span class="y">${p.gold} золотых</span>`:p.mode==='dead'?'<span class="f">погиб</span>':'<span class="m">остался в подземелье</span>'}</b></div>`).join('');
  if(S.online){
    const v=await modal({local:true,icon:'♛',tone:'gold',title,sub:'Экспедиция окончена',html:`<p style="margin:0 0 10px">${text}</p><div class="res">${res}</div>`,
      buttons:[{label:'Ещё партия — в комнату',cls:'primary',value:'room'},{label:'Выйти в меню',value:'menu'}]});
    if(v==='menu'||!NET.room){netLeave();await adBreak('end');newGame();return;}
    const st=await netLobby({action:'stay'});
    if(!st){newGame();return;}
    startGame(st.players,st.map,{seed:st.seed,online:true,rules:st.rules,timer:st.timer});return;
  }
  await modal({local:true,icon:'♛',tone:'gold',title,sub:'Экспедиция окончена',html:`<p style="margin:0 0 10px">${text}</p><div class="res">${res}</div>`,buttons:[{label:'Новая игра',cls:'primary'}]});
  {const best=home.length?Math.max(...home.map(q=>q.gold)):-1;if(home.some(q=>!q.cpu&&q.gold===best))reviewMoment();}
  await adBreak('end');newGame();
}
