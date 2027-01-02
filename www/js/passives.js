// ===== t347: пассивные навыки героев, открываются сами на уровнях 3, 6 и 9 =====
// Уровень героя есть только в походе Таверны (S.tavern.lvls). В «Спуске» и «Арене дракона» уровней нет — там пассивки закрыты.
const PASSIVES={
  archer:[
    {lvl:3,k:'point',n:'Стрельба в упор',d:'Может стрелять из лука по цели на соседней клетке, не переходя в ближний бой.'},
    {lvl:6,k:'allies',n:'Через своих',d:'Стрелы пролетают над героями: свои не закрывают линию выстрела.'},
    {lvl:9,k:'lob',n:'Навесной выстрел',d:'Стрелы перелетают через монстров, препятствия и стены на линии выстрела.'}],
  guard:[
    {lvl:3,k:'tough',n:'Стойкость',d:'+1 к броне.'},
    {lvl:6,k:'riposte',n:'Ответный удар',d:'Монстр, промахнувшийся по Стражу, получает 1 ♥ урона.'},
    {lvl:9,k:'unbroken',n:'Несокрушимый',d:'Один раз за поход переживает смертельный удар с 1 ♥.'}],
  warrior:[
    {lvl:3,k:'hardhead',n:'Крепкий лоб',d:'Оглушение и пропуск хода длятся на 1 ход меньше.'},
    {lvl:6,k:'miner',n:'Рудокоп',d:'Может разбить соседнюю глыбу или щит-баррикаду: клик по ней, тратит действие.'},
    {lvl:9,k:'breath',n:'Второе дыхание',d:'Убив монстра, восстанавливает 1 ♥. Перезарядка 3 хода.'}],
  orc:[
    {lvl:3,k:'blood',n:'Жажда крови',d:'+1 к атаке, пока ранен (здоровье ниже максимума).'},
    {lvl:6,k:'nopain',n:'Не чувствует боли',d:'Не получает штрафов от яда и ожога.'},
    {lvl:9,k:'laststand',n:'Последний бой',d:'+3 к атаке, когда остался 1 ♥.'}],
  mage:[
    {lvl:3,k:'focus',n:'Сосредоточение',d:'Перезарядка первого умения за поход на 1 ход короче.'},
    {lvl:6,k:'fireproof',n:'Огнеупорность',d:'Не получает урона от огня.'},
    {lvl:9,k:'flamegift',n:'Пламенный дар',d:'Монстр, убитый её огнём, поджигает соседних монстров.'}],
  seer:[
    {lvl:3,k:'premon',n:'Предчувствие',d:'Видит ловушки на соседних клетках.'},
    {lvl:6,k:'coldblood',n:'Холодная кровь',d:'Соседние монстры атакуют на 1 слабее.'},
    {lvl:9,k:'icecloak',n:'Ледяной покров',d:'Первый удар по ней в каждом бою замораживает нападавшего.'}],
  alch:[
    {lvl:3,k:'potions',n:'Знаток зелий',d:'Зелья здоровья лечат на 1 ♥ больше.'},
    {lvl:6,k:'immune',n:'Иммунитет',d:'Не может быть отравлен.'},
    {lvl:9,k:'thrift',n:'Бережливость',d:'25% шанс, что выпитое зелье не потратится.'}],
  ranger:[
    {lvl:3,k:'quiet',n:'Тихий шаг',d:'+1 к движению вне боя, пока не видно монстров.'},
    {lvl:6,k:'sense',n:'Чутьё',d:'Чует монстров в соседних закрытых залах.'},
    {lvl:9,k:'hunter',n:'Охотник',d:'+2 к атаке по раненому монстру.'}]
};
function heroLevel(p){
  if(!p||typeof S==='undefined'||!S)return 1;
  // t356: в «Спуске» уровень героя = 1 + пройденные этажи (не выше 12); в Арене уровней нет
  if(!S.tavern)return (S.rules==='descent'&&typeof descHeroLvl==='function')?descHeroLvl():1;
  if(p.tvLvl>0)return p.tvLvl;
  const ids=S.tavern.partyIds,lv=S.tavern.lvls;
  if(Array.isArray(ids)&&Array.isArray(lv)){const k=ids.indexOf(p.portrait);if(k>=0&&lv[k]>0)return lv[k];}
  return 1;
}
function passiveList(p){const c=p&&typeof clsOf==='function'?clsOf(p):null;return c&&PASSIVES[c.id]||[];}
function hasPassive(p,k){const it=passiveList(p).find(x=>x.k===k);return !!it&&heroLevel(p)>=it.lvl;}
function passiveCls(id){return PASSIVES[id]||[];}

function passiveArmor(p){
  if(!p)return;
  const want=hasPassive(p,'tough');
  if(want&&!p.psArm){p.armMax=(p.armMax||1)+1;p.arm=(p.arm==null?p.armMax-1:p.arm)+1;p.psArm=1;}
  else if(!want&&p.psArm){p.armMax=Math.max(1,(p.armMax||1)-1);p.arm=Math.min(p.arm==null?p.armMax:p.arm,p.armMax);p.psArm=0;}
}
function passiveLethal(p){
  if(!p||p.psUndying||!hasPassive(p,'unbroken'))return false;
  p.psUndying=1;p.hp=1;
  if(p.mode==='dead')p.mode='out';
  addLog('🛡 '+p.name+': «Несокрушимый» — смертельный удар пережит, остаётся 1 ♥.');
  toast('🛡 '+p.name+': «Несокрушимый» — 1 ♥!',2400);
  return true;
}
function passiveStun(p){
  if(!p||!hasPassive(p,'hardhead'))return;
  const s=p.stun||0;
  if(s>(p.psStunSeen||0)&&s>0){p.stun=s-1;}
  p.psStunSeen=p.stun||0;
}
function passiveAtk(p,mx){
  let b=0;const t=[];
  if(!p)return{b,t};
  if(hasPassive(p,'blood')&&p.hp<maxHP(p)){b+=1;t.push('жажда крови +1');}
  if(hasPassive(p,'laststand')&&p.hp<=1){b+=3;t.push('последний бой +3');}
  if(mx&&hasPassive(p,'hunter')&&mx.hp!=null&&mx.hpMax!=null&&mx.hp<mx.hpMax){b+=2;t.push('охотник +2');}
  return{b,t};
}
function passiveCold(attR,attC){
  if(!S||!S.players||attR==null)return 0;
  return S.players.some(q=>alive(q)&&hasPassive(q,'coldblood')&&q.r!=null&&Math.max(Math.abs(q.r-attR),Math.abs(q.c-attC))===1)?1:0;
}
function passiveNoPain(p){return hasPassive(p,'nopain');}
function passiveAfterMonHit(p,mx,mc,hit){
  if(!p||!mx||!mc||!isFoe(mx))return;
  if(!hit&&hasPassive(p,'riposte')){
    mx.hp=Math.max(0,(mx.hp==null?1:mx.hp)-1);
    addLog('⚔ '+p.name+': «Ответный удар» — монстр промахнулся и получает −1 ♥ ('+mx.hp+'/'+mx.hpMax+').');
    toast('⚔ Ответный удар: −1 ♥',1800);
  }
  if(hit&&hasPassive(p,'icecloak')&&!p.psIceUsed&&alive(p)){
    p.psIceUsed=1;mx.frz=Math.max(mx.frz||0,1);
    addLog('❄ '+p.name+': «Ледяной покров» — нападавший скован льдом на 1 раунд.');
    toast('❄ Ледяной покров: враг заморожен',2000);
  }
}
function passiveOnKill(p,r,c,fire){
  if(!p)return;
  if(hasPassive(p,'breath')&&!(p.psBreath>0)){
    if(alive(p)&&p.hp<maxHP(p)){p.hp=Math.min(maxHP(p),p.hp+1);addLog('❤ '+p.name+': «Второе дыхание» — +1 ♥ ('+p.hp+'/'+maxHP(p)+').');toast('❤ Второе дыхание: +1 ♥',1800);}
    p.psBreath=3;
  }
  if(fire&&r!=null&&hasPassive(p,'flamegift')){
    let n=0;
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const rr=r+dr,cc=c+dc;if(!inB(rr,cc))continue;const x=cell(rr,cc);
      if(isFoe(x)&&!(typeof fireImmune==='function'&&fireImmune(x))&&!(x.frz>0)){x.brn=Math.max(x.brn||0,2);x.brnBy=S.players.indexOf(p);n++;}}
    if(n){addLog('🔥 '+p.name+': «Пламенный дар» — соседние монстры загораются ('+n+').');boardDirty=true;boardFull=true;}
  }
}
function passiveCd(p,cd){
  if(!p||!(cd>0)||p.psFocus||!hasPassive(p,'focus'))return cd;
  p.psFocus=1;addLog(p.name+': «Сосредоточение» — перезарядка первого умения короче на 1 ход.');
  return Math.max(0,cd-1);
}
function passivePotionHeal(p){return hasPassive(p,'potions')?2:1;}
function passivePotionKeep(p){return hasPassive(p,'thrift')&&RNG()<0.25;}
function passiveFireImmune(p){return hasPassive(p,'fireproof');}
function passivePoisonImmune(p){return hasPassive(p,'immune');}
function passiveSeesMonster(p){
  if(!p||p.r==null)return false;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(!x.rev||!isFoe(x))continue;
    if(Math.max(Math.abs(r-p.r),Math.abs(c-p.c))<=1)return true;
    if(typeof shotLine==='function'&&shotLine(p,p.r,p.c,r,c,true))return true;}
  return false;
}
function passiveMoveBonus(p){return hasPassive(p,'quiet')&&!passiveSeesMonster(p)?1:0;}
function passiveScan(p){
  if(!p||!coopOn()||p.r==null||!alive(p))return;
  if(hasPassive(p,'premon')){
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const r=p.r+dr,c=p.c+dc;if(!inB(r,c))continue;const x=cell(r,c);
      if(x.rev&&x.ev==='trap'&&!x.visited){x.visited=true;if(x.trap==null)x.trap=rnd(TRAPS.length);boardDirty=true;
        addLog('⚠ '+p.name+': «Предчувствие» — рядом ловушка «'+TRAPS[x.trap].n+'».');}}
    const rm=typeof roomAt==='function'?roomAt(p.r,p.c):null;
    if(rm&&rm.trap!=null&&!rm.trapSeen&&!rm.trapDone){rm.trapSeen=true;addLog('⚠ '+p.name+': «Предчувствие» — в зале ловушка.');}
  }
  if(hasPassive(p,'sense')&&S.rooms){
    const R=Math.floor(p.r/RS),Cc=Math.floor(p.c/RS);
    for(const d of ['U','R','D','L']){
      const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(!roomIn(R2,C2))continue;
      const k=rkey(R2,C2);if(S.rooms[k])continue;
      S.senseRooms=S.senseRooms||{};
      const rnd0=RNG;let a=(Math.imul(R2+1,73856093)^Math.imul(C2+1,19349663)^Math.imul((S.depth||1),83492791))>>>0;
      RNG=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
      try{genRoom(R2,C2,OPP[d],false);}finally{RNG=rnd0;}
      for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(R2*RS+i,C2*RS+j);const mon=x.ev==='monster'||x.ev==='boss';x.rev=!!mon;x.psHide=mon?0:1;if(mon)x.psSense=1;}
      S.senseRooms[k]=1;
      let n=0;for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(R2*RS+i,C2*RS+j);if(x.ev==='monster'||x.ev==='boss'){x.psSense=1;n++;}}
      S.senseTold=S.senseTold||{};
      const mark=k+'|'+S.players.indexOf(p);
      if(!S.senseTold[mark]){S.senseTold[mark]=1;addLog('👁 '+p.name+': «Чутьё» — в соседнем закрытом зале '+(n?'монстров: '+n:'монстров нет')+'.');if(n)toast('👁 Чутьё: в соседнем зале монстров — '+n,2200);}
    }
    boardDirty=true;
  }
}
function passiveRevealHidden(r,c){
  if(!S||!S.rooms||!S.senseRooms)return false;
  const R=Math.floor(r/RS),Cc=Math.floor(c/RS),k=rkey(R,Cc);
  if(!S.rooms[k])return false;
  let hidden=false;for(let i=0;i<RS&&!hidden;i++)for(let j=0;j<RS;j++)if(cell(R*RS+i,Cc*RS+j).psHide){hidden=true;break;}
  if(!hidden)return false;
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(R*RS+i,Cc*RS+j);x.rev=true;x.psHide=null;}
  return true;
}
function minerTarget(p,r,c){
  if(!p||!hasPassive(p,'miner')||!coopOn()||!inB(r,c)||p.r==null)return false;
  if(Math.max(Math.abs(r-p.r),Math.abs(c-p.c))!==1)return false;
  const x=cell(r,c);return !!(x&&(x.block||x.swall));
}
function canMine(p,r,c){return !!(S&&!S.over&&S.phase==='move'&&(S.dph||'hero')==='hero'&&!busy&&p&&p===P()&&alive(p)&&p.ap&&p.ap.act>0&&minerTarget(p,r,c));}
function mineRock(r,c){
  const p=P();if(!canMine(p,r,c))return false;
  const x=cell(r,c);p.ap.act--;
  if(x.block){x.block=false;x.cage=0;x.arrows=[];
    for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1];if(!inB(r2,c2))continue;const y=cell(r2,c2);if(y.block)continue;
      if(!x.arrows.includes(d))x.arrows.push(d);if(!y.arrows.includes(OPP[d]))y.arrows.push(OPP[d]);}
  }else x.swall=null;
  x.rev=true;
  sfx('wall');addLog('⛏ '+p.name+': «Рудокоп» — препятствие разбито, проход открыт.');toast('⛏ Рудокоп: проход открыт',2000);
  boardDirty=true;boardFull=true;render();if(typeof descAfter==='function')descAfter(p);return true;
}
function passiveTurnStart(p){
  if(!p)return;
  if(p.psBreath>0)p.psBreath--;
  let near=false;if(p.r!=null){
    for(let r=0;r<N&&!near;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.rev&&isFoe(x)&&Math.max(Math.abs(r-p.r),Math.abs(c-p.c))<=4){near=true;break;}}}
  if(!near)p.psIceUsed=0;
  passiveArmor(p);
  passiveScan(p);
}
function passiveTickAll(){
  if(!S||!S.players)return;
  S.players.forEach(q=>{passiveStun(q);if(passivePoisonImmune(q)&&(q.poison>0||q.psnTurn)){q.poison=0;q.psnTurn=false;}passiveArmor(q);});
}
function passiveSheetHtml(p){
  const list=passiveList(p);if(!list.length)return '';
  const lv=heroLevel(p);
  const rows=list.map(it=>{const on=lv>=it.lvl;return '<li class="psv'+(on?' on':' off')+'"><b>'+esc(it.n)+'</b> <small>'+(on?'открыт':'ур. '+it.lvl)+'</small><span>'+esc(it.d)+'</span></li>';}).join('');
  const note=S&&S.tavern?'':(typeof descProgOn==='function'&&descProgOn())?'<p class="psnote">Уровень растёт за каждый пройденный этаж «Спуска».</p>':'<p class="psnote">Уровни героев есть в походах Таверны.</p>';
  return '<section class="cssec pspass"><h3>Пассивные навыки · ур. '+lv+'</h3>'+note+'<ul>'+rows+'</ul></section>';
}
function passiveTreeHtml(clsId,lvl){
  const list=passiveCls(clsId);if(!list.length)return '';
  const rows=list.map(it=>{const on=(lvl||1)>=it.lvl;return '<li class="psv'+(on?' on':' off')+'"><b>'+esc(it.n)+'</b> <small>'+(on?'открыт':'ур. '+it.lvl)+'</small><span>'+esc(it.d)+'</span></li>';}).join('');
  return '<div class="pspass tvps"><h3>Пассивные навыки · ур. '+(lvl||1)+'</h3><ul>'+rows+'</ul></div>';
}
window.PASSIVES=PASSIVES;window.hasPassive=hasPassive;window.heroLevel=heroLevel;
