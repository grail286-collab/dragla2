/* ---------- «Спуск»: кооператив по залам 4×4 ----------
   Поле 21×21 — сетка 7×7 залов. Зал огорожен стеной, как обычная клетка; выходы — в середине сторон (С/В/Ю/З).
   Зал открывается целиком, когда в него входят (или его показывает карта): до 2 монстров и вещь или ловушка,
   которая срабатывает на весь отряд — каждый проходит проверку по очереди. (t171: теперь — на сработавшего и соседей, см. TRAP_ONE.) Лестница вниз — в центре одного из залов. */
const DESC_BEST='dragon-descent-best',RS=4,DESC_N=28;
const DITEMS=[['gold',3],['cache',1],['chest',1.6],['potion',2.4],['haste',1.1],['amulet',1],['sword',.9],['shield',.8],['scroll',1.4],['silver',.5],['merchP',.5],['merchW',.4]];
const rkey=(R,Cc)=>R+','+Cc;
const roomAt=(r,c)=>S.rooms&&S.rooms[rkey(Math.floor(r/RS),Math.floor(c/RS))];
const RDIR={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]};
// проход между залами — на 2-й или 3-й клетке стены; у общей стены соседних залов он один и тот же
function gateK(R,Cc,d){const id=d==='U'?(R-1)*7+Cc:d==='D'?R*7+Cc:d==='L'?100+R*7+Cc-1:100+R*7+Cc;return 1+((id*37+11)%5>1?1:0);}
function roomGate(R,Cc,d){const b0=R*RS,c0=Cc*RS,k=gateK(R,Cc,d);return d==='U'?[b0,c0+k]:d==='D'?[b0+RS-1,c0+k]:d==='L'?[b0+k,c0]:[b0+k,c0+RS-1];}
const RNn=()=>Math.floor(N/RS);
const roomIn=(R,Cc)=>R>=0&&Cc>=0&&R<RNn()&&Cc<RNn();
// сколько выходов ведёт в ещё не открытые залы
// t180: этаж «Рычаги» — финальный зал (логово босса) за колонной у второго выхода из стартового зала; других путей в него нет
const levF=()=>coopOn()&&S.levF||null;
const isLevF=(R,Cc)=>{const L=levF();return !!(L&&L.k===rkey(R,Cc));};
function frontier(){let n=0;for(const k in S.rooms){const [R,Cc]=k.split(',').map(Number);for(const d of S.rooms[k].exits){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(isLevF(R2,C2))continue;if(roomIn(R2,C2)&&!S.rooms[rkey(R2,C2)])n++;}}return n;}
function genRoom(R,Cc,from,start){
  const rm={exits:new Set(),trap:null,trapDone:false,n:Object.keys(S.rooms).length+1};
  const fin=isLevF(R,Cc);   // t180: финальный зал этажа «Рычаги» — один выход (к колонне) и лестница
  if(fin){rm.exits.add(OPP[S.levF.d]);rm.stairs=true;from=OPP[S.levF.d];}
  if(from)rm.exits.add(from);
  for(const d of ['U','R','D','L']){if(fin)break;if(d===from)continue;const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(!roomIn(R2,C2))continue;if(isLevF(R2,C2))continue;
    const nb=S.rooms[rkey(R2,C2)];if(nb){if(nb.exits.has(OPP[d]))rm.exits.add(d);continue;}
    if(RNG()<(start?.75:.5))rm.exits.add(d);}
  S.rooms[rkey(R,Cc)]=rm;
  const free=()=>fin?[]:['U','R','D','L'].filter(d=>!rm.exits.has(d)&&roomIn(R+RDIR[d][0],Cc+RDIR[d][1])&&!S.rooms[rkey(R+RDIR[d][0],Cc+RDIR[d][1])]&&!isLevF(R+RDIR[d][0],Cc+RDIR[d][1]));
  if(!from&&!start){
    const nbs=['U','R','D','L'].filter(d=>{const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(!roomIn(R2,C2))return false;const nb=S.rooms[rkey(R2,C2)];
      if(!nb||isLevF(R2,C2))return false;const [gr,gc]=roomGate(R2,C2,OPP[d]);return !cell(gr,gc).block;});
    if(nbs.length&&![...rm.exits].some(d=>S.rooms[rkey(R+RDIR[d][0],Cc+RDIR[d][1])])){
      const d=nbs[Math.floor(RNG()*nbs.length)],R2=R+RDIR[d][0],C2=Cc+RDIR[d][1],nb=S.rooms[rkey(R2,C2)];
      rm.exits.add(d);nb.exits.add(OPP[d]);const [gr,gc]=roomGate(R2,C2,OPP[d]);const gx=cell(gr,gc);if(!gx.arrows.includes(OPP[d]))gx.arrows.push(OPP[d]);}
    if(!rm.exits.size){const f=free();if(f.length)rm.exits.add(f[Math.floor(RNG()*f.length)]);}}
  if(start&&rm.exits.size<2){const f=free();while(rm.exits.size<2&&f.length)rm.exits.add(f.splice(Math.floor(RNG()*f.length),1)[0]);}
  // лестница: после 6 залов — с шансом, после 11 — наверняка; и если дальше идти некуда
  if(!S.stairs&&!start&&!levF()&&((rm.n>=6&&RNG()<.22)||rm.n>=11))rm.stairs=true;
  if(!S.stairs&&!rm.stairs&&frontier()===0){const f=free();if(f.length)rm.exits.add(f[Math.floor(RNG()*f.length)]);else if(!levF())rm.stairs=true;}
  // клетки зала: внутри всё открыто, наружу — только выходы
  const b0=R*RS,c0=Cc*RS;
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(b0+i,c0+j);Object.assign(x,{rev:true,visited:false,ev:null,mon:null,arrows:[],block:false});
    if(i>0)x.arrows.push('U');if(j<RS-1)x.arrows.push('R');if(i<RS-1)x.arrows.push('D');if(j>0)x.arrows.push('L');}
  for(const d of rm.exits){const [gr,gc]=roomGate(R,Cc,d);cell(gr,gc).arrows.push(d);}
  // t171: заклинившие двери — около 25% проходов в ещё не открытые залы (в стартовом зале — нет); открыть только силой
  for(const d of rm.exits){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1],[gr,gc]=roomGate(R,Cc,d);
    if(S.rooms[rkey(R2,C2)]){const [hr,hc]=roomGate(R2,C2,OPP[d]);cell(hr,hc).jam=null;continue;}   // зал открыли с этой стороны — дверь соседа больше не нужна
    if(!start&&roomIn(R2,C2)&&RNG()<JAM.p)cell(gr,gc).jam=d;}
  if(!start){const want=RNG()<.3?0:RNG()<.6?1:2,gates=new Set([...rm.exits].map(d=>roomGate(R,Cc,d).join(',')));
    const cand=[];for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=b0+i,c=c0+j;if(gates.has(r+','+c)||(rm.stairs&&i===1&&j===2))continue;cand.push([r,c]);}
    const blocked=new Set();
    const ok=()=>{const free=[];for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=b0+i,c=c0+j;if(!blocked.has(r+','+c))free.push([r,c]);}
      const seen=new Set([free[0].join(',')]),q=[free[0]];
      while(q.length){const [r,c]=q.pop();for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1],k2=r2+','+c2;
        if(r2<b0||c2<c0||r2>=b0+RS||c2>=c0+RS||blocked.has(k2)||seen.has(k2))continue;seen.add(k2);q.push([r2,c2]);}}
      return seen.size===free.length;};
    for(let t=0;t<12&&blocked.size<want&&cand.length;t++){const [r,c]=cand.splice(Math.floor(RNG()*cand.length),1)[0],k=r+','+c;blocked.add(k);if(!ok())blocked.delete(k);}
    for(const k of blocked){const [r,c]=k.split(',').map(Number),x=cell(r,c);x.block=true;x.arrows=[];
      for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1];if(inB(r2,c2)){const y=cell(r2,c2);y.arrows=y.arrows.filter(a=>a!==OPP[d]);}}}}
  if(rm.stairs){const x=cell(b0+1,c0+2);S.stairs=[b0+1,c0+2];   // t177: лестница вниз появится, только когда падёт босс
    if(S.exitOpen)x.stairs=true;else x.stairsHid=true;
    addLog(scnOpen()?`Отряд нашёл логово стража лестницы! Лестница вниз появится, когда падёт босс.`:`Отряд нашёл логово стража лестницы. Сначала цель уровня, потом босс — и только тогда появится лестница вниз.`);}
  decoRoom(R,Cc,rm,start);   // t186: обстановка зала (клетка со скелетом, шкаф, бочки, ящики, хлам)
  if(start)return rm;
  // монстры, вещь или ловушка
  const entry=from?roomGate(R,Cc,from):null,spots=[];
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=b0+i,c=c0+j;if(entry&&entry[0]===r&&entry[1]===c)continue;if(cell(r,c).stairs||cell(r,c).stairsHid||cell(r,c).block)continue;spots.push([r,c]);}
  const take=()=>spots.splice(Math.floor(RNG()*spots.length),1)[0];
  scnRoom(R,Cc,rm,spots);   // t169: объекты сценария (рычаг, алтарь, пленник, тайник, гнездо…)
  if(rm.stairs&&scnOpen()){const [sr,sc]=S.stairs,x=cell(sr,sc),bi=(S.depth-1)%BOSSES.length,bo=bossOf({boss:bi});
    Object.assign(x,{ev:'boss',boss:bi,hp:bo.hp,hpMax:bo.hp,awake:false,visited:false});S.bossUp=true;addLog(`Лестницу охраняет ${bo.n}!`);}
  const deep=Math.min(4,S.depth-1),v=RNG(),nm=rm.stairs?(v<.5?0:1):v<.28-deep*.04?0:v<.7-deep*.06?1:2;
  for(let k=0;k<nm&&spots.length;k++){const [r,c]=take(),x=cell(r,c);x.ev='monster';x.mon=pickMon(null);x.hpMax=monHp(x.mon);x.hp=x.hpMax;scnEliteMon(x,rm);}
  const w=RNG();
  if(w<.3+deep*.04+.03*scnK()+(S.scn&&S.scn.id==='escape'?.15:0))rm.trap=Math.floor(RNG()*TRAPS.length);
  else if(w<.85&&spots.length){const [r,c]=take();cell(r,c).ev=pickW(DITEMS);}
  if(spots.length&&RNG()<.16+deep*.03){const [r,c]=take();cell(r,c).ev='trap';}   // скрытая ловушка на клетке: проверка — только у наступившего
  return rm;
}
/* t186: обстановка залов «Спуска» — ПРЕДЛОЖЕНИЕ (числа ниже).
   • Клетка со скелетом — одна из «глыб» зала (x.block, 0–2 на зал): генерация глыб уже проверяет связность зала и не ставит их
     на проходы и место лестницы; часть глыб (DECO_CAGE_P) выглядит клеткой (x.cage=1). Непроходима, как глыба/колонна.
   • У стен: шкаф (только середина стены, задней стенкой к стене), бочки (в углу), ящики, разбитая бочка, хлам — x.wd={k,s}.
     Только вид: проходимы, к стене прижаты, на клетки прохода (двери) и лестницы не ставятся.
   • Без RNG(): хеш клетки + этаж + номер зала — у всех игроков сети одинаково, ход генерации (монстры, вещи) не меняется. */
const DECO_CAGE_P=.45,DECO_WALL=[1,3],DECO_START=1;
function decoRoom(R,Cc,rm,start){
  const b0=R*RS,c0=Cc*RS,h=(r,c,k)=>hsh(r,c,k+S.depth*131+rm.n*17);
  const gates=new Set([...rm.exits].map(d=>roomGate(R,Cc,d).join(',')));
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=b0+i,c=c0+j,x=cell(r,c);x.wd=null;x.cage=x.block&&!start&&h(r,c,901)<DECO_CAGE_P?1:0;}
  const slots=[];
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=b0+i,c=c0+j,x=cell(r,c);
    if(gates.has(r+','+c)||x.block||(rm.stairs&&i===1&&j===2))continue;
    const sides=[];if(i===0)sides.push('U');if(i===RS-1)sides.push('D');if(j===0)sides.push('L');if(j===RS-1)sides.push('R');
    for(const sd of sides)slots.push({r,c,s:sd,corner:sides.length>1,o:h(r,c,910+'UDLR'.indexOf(sd))});}
  slots.sort((a,b)=>a.o-b.o);
  let n=start?DECO_START:DECO_WALL[0]+Math.floor(h(b0,c0,920)*(DECO_WALL[1]-DECO_WALL[0]+1)),cab=false;const used=new Set();
  for(const sl of slots){if(n<=0)break;const key=sl.r+','+sl.c;if(used.has(key))continue;const v=h(sl.r,sl.c,930);let k;
    if(sl.corner)k=v<.45?'barrel':v<.7?'barrel2':'crates';
    else if(!cab&&v<.45){k='cab';cab=true;}
    else k=v<.6?'crates':v<.8?'brk':'junk';
    cell(sl.r,sl.c).wd={k,s:sl.s};used.add(key);n--;}
}
function revealRoomAt(r,c,from){if(!inB(r,c))return;const R=Math.floor(r/RS),Cc=Math.floor(c/RS);if(S.rooms[rkey(R,Cc)])return;
  // откуда вошли: если клетка — середина стороны, вход с этой стороны
  let f=null;if(from)for(const d of ['U','R','D','L']){const [gr,gc]=roomGate(R,Cc,d);if(gr===r&&gc===c&&d===from)f=d;}
  genRoom(R,Cc,f||null,false);boardDirty=true;}
// Ловушки «Спуска» срабатывают не больше 1 раза. Обезвредить можно только 4 вида (TRAP_DIS): сеть под потолком,
// шипы из стены, отравленные дротики, ядовитый газ. Остальные обезвредить нельзя.
// Ловушка зала: когда в зал первым входит кто-то из отряда —
//  · необезвреживаемая срабатывает сразу (проверку проходит весь отряд) и больше не опасна;
//  · обезвреживаемую герой замечает: до конца раунда её можно обезвредить (действие, вопрос «Обезвредить ловушку?»).
//    Не обезвредили — она срабатывает 1 раз в фазе злодеяния этого раунда (проверка — весь отряд). Провал обезвреживания —
//    срабатывает сразу на того, кто разбирал, и больше не опасна.
const TRAP_DIS=new Set([0,1,2,5]);   // индексы в TRAPS: сеть под потолком, шипы из стены, отравленные дротики, ядовитый газ
const trapDis=i=>TRAP_DIS.has(i);
/* t171: ловушки «Спуска» бьют не одного, а всех героев на соседних клетках (8 клеток вокруг ловушки и вокруг сработавшего героя).
   Только того, кто сработал, бьют 4 «точечные»: сеть под потолком, шипы из стены, падающая решётка, лезвие-маятник.
   Ловушка зала: сразу — сработавший и его соседи; замеченная (не обезвредили) в фазе злодеяния — все, кто был в этом зале в этом раунде
   (точечная — тот, кто её заметил). Ядовитый газ (не обезвредили) — без проверки: −1 ♥ и отравление на 2 хода (d4 всегда 1, −10 ко всем проверкам). */
const TRAP_ONE=new Set([0,1,3,10]),TRAP_GAS=5,TRAP_NET=0,TRAP_SAND=8;
const POISON_T=2,POISON_B=-10;
const trapNear=(r,c,p)=>S.players.filter(q=>q!==p&&alive(q)&&q.r!=null&&(cheb(q.r,q.c,r,c)<=1||(p&&p.r!=null&&cheb(q.r,q.c,p.r,p.c)<=1)));
// кого бьёт ловушка: сработавший герой + (кроме точечных) соседи
function trapWho(ti,p,r,c){const who=[p];if(!TRAP_ONE.has(ti))trapNear(r??p.r,c??p.c,p).forEach(q=>{if(!who.includes(q))who.push(q);});return who.filter(q=>q&&alive(q));}
async function trapHit(q,ti){S.trapFix=ti;S.modalOwner=q;try{await resolve('trap',q);}finally{S.trapFix=null;S.modalOwner=null;}}
async function trapHitAll(who,ti,lead){const tr=TRAPS[ti];
  if(who.length>1)addLog(`«${tr.n}» задевает и соседей: ${who.filter(q=>q!==lead).map(q=>q.name).join(', ')}.`);
  for(const q of who){if(S.over)break;if(alive(q))await trapHit(q,ti);}}
// газ: увернуться нельзя
function poisonHarm(p,tr){const parts=[];if(tr.dmg&&shielded(p))parts.push('щит Стража: сердца целы');else if(tr.dmg){p.hp-=tr.dmg;buzz(120*tr.dmg);parts.push(`−${tr.dmg} ♥`);}
  if(warded(p))parts.push('камень судьбы уберёг от яда');else{p.poison=POISON_T;parts.push(`отравление на ${POISON_T} хода: d4 всегда 1, ${POISON_B} ко всем проверкам`);}
  boardDirty=true;return parts.join(', ');}
// сеть и зыбучий песок держат героя: соседний соратник может помочь (действие)
function trapHold(p,ti){if(!coopOn()||!(p.stun>0))return;if(ti===TRAP_NET)p.hold='net';else if(ti===TRAP_SAND)p.hold='sand';}
const HOLD={net:{n:'сеть',st:'dex',dc:10,role:'scout',ic:'🕸',q:'выпутаться из сети',stn:'Ловкость'},sand:{n:'зыбучий песок',st:'str',dc:12,role:'warrior',ic:'⏳',q:'выбраться из песка',stn:'Сила'}};
const heldBy=q=>q&&alive(q)&&q.stun>0&&HOLD[q.hold]?HOLD[q.hold]:null;
const descHelp=p=>descAllies(p).filter(q=>heldBy(q));
async function roomTrapCheck(p){const rm=roomAt(p.r,p.c);if(!rm||rm.trap==null||rm.trapDone)return;
  const pi=S.players.indexOf(p);
  if(rm.trapSeen){rm.who=rm.who||[];if(!rm.who.includes(pi))rm.who.push(pi);return;}   // t171: кто побывал в зале с замеченной ловушкой
  const tr=TRAPS[rm.trap];
  if(trapDis(rm.trap)){rm.trapSeen=true;rm.seer=pi;rm.who=[pi];sfx('trap');
    addLog(`${p.name} входит в зал и замечает ловушку «${tr.n}». Её можно обезвредить до конца раунда (действие), иначе в фазе злодеяния она сработает.`);
    if(isLocal(p)&&!p.cpu)toast(`Ловушка «${tr.n}»! Обезвредь её до фазы злодеяния (действие).`,3200);render();return;}
  rm.trapDone=true;
  const who=trapWho(rm.trap,p);
  addLog(`${p.name} входит в зал — срабатывает ловушка «${tr.n}». ${TRAP_ONE.has(rm.trap)?'Она бьёт только вошедшего.':who.length>1?'Проверка — у вошедшего и у соседей рядом.':'Рядом никого — проверка только у вошедшего.'}`);
  await roomTrapFire(rm,who,p);}
// t171: раньше проверку проходил весь отряд (даже на другом конце этажа); теперь — только те, кого ловушка задевает
async function roomTrapFire(rm,who,lead){rm.trapDone=true;await trapHitAll(who||[],rm.trap,lead);}
function roomTrapWho(rm){const inRoom=S.players.filter(q=>alive(q)&&roomAt(q.r,q.c)===rm);
  const been=(rm.who||[]).map(i=>S.players[i]).filter(q=>q&&alive(q));
  const all=[...new Set([...been,...inRoom])];
  if(TRAP_ONE.has(rm.trap)){const s=S.players[rm.seer];return s&&alive(s)?[s]:all.slice(0,1);}
  return all;}
// начало уровня: отряд в центральном зале
function coopStart(){
  S.rooms={};S.stairs=null;S.exitOpen=false;S.bossUp=false;S.taskSeen=null;S.levF=null;   // t177; t180: колонна этажа «Рычаги»
  const m=Math.floor(RNn()/2),b0=m*RS,c0=m*RS,spots=[[b0+2,c0+1],[b0+2,c0+2],[b0+1,c0+1],[b0+1,c0+2]];
  S.players.forEach((q,i)=>{if(q.mode==='dead'){q.mode='out';q.hp=1;}if(q.mode!=='out')return;
    q.home=spots[i%4];q.r=q.home[0];q.c=q.home[1];q.trail=[[q.r,q.c]];q.stun=0;newLeg(q);});
  genRoom(m,m,null,true);
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++)cell(b0+i,c0+j).visited=true;
  scnStart();   // t169: сценарий этажа и модификатор d6
}
