/* ---------- «Спуск»: кооператив по залам 4×4 ----------
   Поле 21×21 — сетка 7×7 залов. Зал огорожен стеной, как обычная клетка; выходы — в середине сторон (С/В/Ю/З).
   Зал открывается целиком, когда в него входят (или его показывает карта): до 2 монстров и вещь или ловушка,
   которая срабатывает на весь отряд — каждый проходит проверку по очереди. (t171: теперь — на сработавшего и соседей, см. TRAP_ONE.) Лестница вниз — в центре одного из залов. */
const DESC_BEST='dragon-descent-best',RS=4,DESC_N=28;
const DITEMS=[['gold',3],['cache',1],['chest',1.6],['potion',2.4],['haste',1.1],['amulet',1],['sword',.9],['shield',.8],['scroll',1.4],['silver',.5],['merchP',.5],['merchW',.4],['ammo',.7]];   /* t195: стрелы/болты — только если в отряде есть Лучница или Следопыт */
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
function frontier(){let n=0;for(const k in S.rooms){const [R,Cc]=k.split(',').map(Number);for(const d of S.rooms[k].exits){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(isLevF(R2,C2))continue;const [gr,gc]=roomGate(R,Cc,d);if(cell(gr,gc).locked===d)continue;if(roomIn(R2,C2)&&!S.rooms[rkey(R2,C2)])n++;}}return n;}
// t247: комнату можно сделать запертой сокровищницей, только если ни один другой зал не имеет выхода в неё (единственный проход — за запертой дверью)
function treasureSealable(R2,C2,back){for(const dd of ['U','R','D','L']){if(dd===back)continue;const nb=S.rooms[rkey(R2+RDIR[dd][0],C2+RDIR[dd][1])];if(nb&&nb.exits.has(OPP[dd]))return false;}return true;}
function genRoom(R,Cc,from,start){
  const rm={exits:new Set(),trap:null,trapDone:false,n:Object.keys(S.rooms).length+1};
  const fin=isLevF(R,Cc),treas=!!(S.treasureRooms&&S.treasureRooms[rkey(R,Cc)]);   // t180; t237: боковая комната-сокровищница за запертой дверью
  if(fin){rm.exits.add(OPP[S.levF.d]);rm.stairs=true;from=OPP[S.levF.d];}
  if(from)rm.exits.add(from);
  for(const d of ['U','R','D','L']){if(fin||treas)break;if(d===from)continue;const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(!roomIn(R2,C2))continue;if(isLevF(R2,C2))continue;
    const nb=S.rooms[rkey(R2,C2)];if(nb){if(nb.exits.has(OPP[d]))rm.exits.add(d);continue;}
    if(S.treasureRooms&&S.treasureRooms[rkey(R2,C2)])continue;   // t247: запертая сокровищница — единственный вход только через свою дверь
    if(RNG()<(start?.75:.5))rm.exits.add(d);}
  S.rooms[rkey(R,Cc)]=rm;
  const free=()=>(fin||treas)?[]:['U','R','D','L'].filter(d=>!rm.exits.has(d)&&roomIn(R+RDIR[d][0],Cc+RDIR[d][1])&&!S.rooms[rkey(R+RDIR[d][0],Cc+RDIR[d][1])]&&!isLevF(R+RDIR[d][0],Cc+RDIR[d][1])&&!(S.treasureRooms&&S.treasureRooms[rkey(R+RDIR[d][0],Cc+RDIR[d][1])]));   // t247: не к сокровищнице
  if(!from&&!start){
    const nbs=['U','R','D','L'].filter(d=>{const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];if(!roomIn(R2,C2))return false;const nb=S.rooms[rkey(R2,C2)];
      if(!nb||isLevF(R2,C2)||nb.treasure||(S.treasureRooms&&S.treasureRooms[rkey(R2,C2)]))return false;const [gr,gc]=roomGate(R2,C2,OPP[d]);return !cell(gr,gc).block;});   // t247: к сокровищнице не прорубаем
    if(nbs.length&&![...rm.exits].some(d=>S.rooms[rkey(R+RDIR[d][0],Cc+RDIR[d][1])])){
      const d=nbs[Math.floor(RNG()*nbs.length)],R2=R+RDIR[d][0],C2=Cc+RDIR[d][1],nb=S.rooms[rkey(R2,C2)];
      rm.exits.add(d);nb.exits.add(OPP[d]);const [gr,gc]=roomGate(R2,C2,OPP[d]);const gx=cell(gr,gc);if(!gx.arrows.includes(OPP[d]))gx.arrows.push(OPP[d]);}
    if(!rm.exits.size){const f=free();if(f.length)rm.exits.add(f[Math.floor(RNG()*f.length)]);}}
  if(start&&rm.exits.size<2){const f=free();while(rm.exits.size<2&&f.length)rm.exits.add(f.splice(Math.floor(RNG()*f.length),1)[0]);}
  // лестница: после 6 залов — с шансом, после 11 — наверняка; и если дальше идти некуда
  if(!S.stairs&&!start&&!treas&&!levF()&&((rm.n>=6&&RNG()<.22)||rm.n>=11))rm.stairs=true;
  if(!S.stairs&&!rm.stairs&&frontier()===0){const f=free();if(f.length)rm.exits.add(f[Math.floor(RNG()*f.length)]);else if(!levF())rm.stairs=true;}
  // клетки зала: внутри всё открыто, наружу — только выходы
  const b0=R*RS,c0=Cc*RS;
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const x=cell(b0+i,c0+j);Object.assign(x,{rev:true,visited:false,ev:null,mon:null,arrows:[],block:false});
    if(i>0)x.arrows.push('U');if(j<RS-1)x.arrows.push('R');if(i<RS-1)x.arrows.push('D');if(j>0)x.arrows.push('L');}
  for(const d of rm.exits){const [gr,gc]=roomGate(R,Cc,d);cell(gr,gc).arrows.push(d);}
  // t171: заклинившие двери; t237: запертые двери в боковые сокровищницы (никогда не перекрывают основной маршрут)
  for(const d of rm.exits){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1],[gr,gc]=roomGate(R,Cc,d);
    if(S.rooms[rkey(R2,C2)]){const [hr,hc]=roomGate(R2,C2,OPP[d]);cell(hr,hc).jam=null;cell(hr,hc).locked=null;continue;}
    if(!start&&!treas&&!rm.stairs&&roomIn(R2,C2)&&!isLevF(R2,C2)&&!inHall(R2,C2)&&treasureSealable(R2,C2,OPP[d])&&(S.lockedN||0)<2&&frontier()>=2&&!(S.scn&&S.scn.id==='scout'&&Array.isArray(S.scn.scoutPlan))&&RNG()<.18){
      cell(gr,gc).locked=d;S.lockedN=(S.lockedN||0)+1;S.treasureRooms=S.treasureRooms||{};S.treasureRooms[rkey(R2,C2)]=true;continue;}
    if(!start&&!treas&&roomIn(R2,C2)&&RNG()<JAM.p)cell(gr,gc).jam=d;}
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
  if(start){if(typeof scoutShapeRoom==='function')scoutShapeRoom(R,Cc,rm,true);return rm;}   // t325: стартовый зал — план особых комнат появится в scnStart
  // монстры, вещь или ловушка
  const entry=from?roomGate(R,Cc,from):null,spots=[];
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const r=b0+i,c=c0+j;if(entry&&entry[0]===r&&entry[1]===c)continue;if(cell(r,c).stairs||cell(r,c).stairsHid||cell(r,c).block)continue;spots.push([r,c]);}
  const take=()=>spots.splice(Math.floor(RNG()*spots.length),1)[0];
  if(treas){rm.treasure=true;for(const ev of ['chest','potion','medkit','gold']){if(spots.length){const [tr,tc]=take();cell(tr,tc).ev=ev;}}addLog('Отряд открыл сокровищницу за запертой дверью!');return rm;}
  scnRoom(R,Cc,rm,spots);   // t169: объекты сценария (рычаг, алтарь, пленник, тайник, гнездо…)
  if(rm.stairs&&scnOpen()){const [sr,sc]=S.stairs,x=cell(sr,sc),bi=(S.depth-1)%BOSSES.length,bo=bossOf({boss:bi});
    Object.assign(x,{ev:'boss',boss:bi,hp:bo.hp,hpMax:bo.hp,awake:false,visited:false});S.bossUp=true;addLog(`Лестницу охраняет ${bo.n}!`);}
  const deep=Math.min(4,S.depth-1),v=RNG(),nm=rm.stairs?(v<.5?0:1):v<.28-deep*.04?0:v<.7-deep*.06?1:2;
  for(let k=0;k<nm&&spots.length;k++){const [r,c]=take(),x=cell(r,c);x.ev='monster';x.mon=pickMon(null);x.hpMax=monHp(x.mon);x.hp=x.hpMax;scnEliteMon(x,rm);}
  const w=RNG();
  if(w<.3+deep*.04+.03*scnK()+(S.scn&&S.scn.id==='escape'?.15:0))rm.trap=Math.floor(RNG()*TRAPS.length);
  else if(w<.85&&spots.length){const [r,c]=take();let pool=ammoParty()?DITEMS:DITEMS.filter(x=>x[0]!=='ammo');if(S&&S.tavern)pool=pool.filter(x=>x[0]!=='sword'&&x[0]!=='silver');cell(r,c).ev=pickW(pool);}
  if(spots.length&&RNG()<.16+deep*.03){const [r,c]=take();cell(r,c).ev='trap';}   // скрытая ловушка на клетке: проверка — только у наступившего
  if(S.hall&&!S.hall.done&&inHall(R,Cc))hallForm();   // t191: первый зал большого зала алтаря открылся — открываются все четыре
  if(typeof prisTrapFix==='function')prisTrapFix();   // t207: ловушка не на единственном пути пленника
  if(typeof scoutShapeRoom==='function')scoutShapeRoom(R,Cc,rm,false);   // t325: «Разведка» — особые комнаты, их двери и стража
  return rm;
}
/* t186: обстановка залов «Спуска» — ПРЕДЛОЖЕНИЕ (числа ниже).
   • Клетка со скелетом — одна из «глыб» зала (x.block, 0–2 на зал): генерация глыб уже проверяет связность зала и не ставит их
     на проходы и место лестницы; часть глыб (DECO_CAGE_P) выглядит клеткой (x.cage=1). Непроходима, как глыба/колонна.
   • У стен: шкаф (только середина стены, задней стенкой к стене), бочки (в углу), ящики, разбитая бочка, хлам — x.wd={k,s}.
     Только вид: проходимы, к стене прижаты, на клетки прохода (двери) и лестницы не ставятся.
   • Без RNG(): хеш клетки + этаж + номер зала — у всех игроков сети одинаково, ход генерации (монстры, вещи) не меняется. */
// t237: обыск реквизита (ящики, шкафы, бочки) при шаге на клетку (1 раз на объект)
function lootPropRoll(k,p,v,v2){
  if(k==='crates'){
    if(v<.10){p.medkit=(p.medkit||0)+MK_CH;return{found:1,item:'medkit',txt:'Набор первой помощи 🩹 (2/2)'};}
    if(v<.15){p.lockpick=(p.lockpick||0)+1;return{found:1,item:'lockpick',txt:'Воровские отмычки 🗝'};}
    return{found:0};
  }
  if(k==='cab'){
    if(v<.10){p.medkit=(p.medkit||0)+MK_CH;return{found:1,item:'medkit',txt:'Набор первой помощи 🩹 (2/2)'};}
    if(v<.25){p.potions=(p.potions||0)+1;return{found:1,item:'potion',txt:'Зелье здоровья ✚'};}
    if(v<.28){p.lockKey=(p.lockKey||0)+1;return{found:1,item:'lockKey',txt:'Ключ от двери 🔑'};}
    return{found:0};
  }
  if(k==='barrel'||k==='barrel2'){
    if(v<.05){
      const hasRanged=!!(typeof ammoCl==='function'&&ammoCl(p))||(typeof ammoParty==='function'&&ammoParty());
      if(hasRanged&&(v2??RNG())<.5){
        const tid=ammoCl(p)?p.cls:(S.players.find(q=>ammoCl(q))||{}).cls;
        if(tid&&typeof ammoGive==='function'){ammoGive(p,tid,3);return{found:1,item:'ammo',txt:`${AMMO[tid].n} ×3 ${AMMO[tid].ic}`};}
      }
      const g=15+Math.floor((v2??RNG())*16);p.gold=(p.gold||0)+g;return{found:1,item:'gold',txt:`${g} золотых 💰`};
    }
    return{found:0};
  }
  return null;
}
function lootProp(p){const x=cell(p.r,p.c);if(!x||!x.wd||x.wd.searched)return null;
  const k=x.wd.k;if(!['crates','cab','barrel','barrel2'].includes(k))return null;
  x.wd.searched=true;
  const nm={crates:'ящики',cab:'шкаф',barrel:'бочку',barrel2:'бочки'}[k];
  const res=lootPropRoll(k,p,RNG(),RNG());
  if(res&&res.found){sfx('searchOk');addLog(`${p.name} обыскивает ${nm}: найдено — ${res.txt}!`);toast(`Обыск: ${res.txt}!`,2400);boardDirty=true;render();}
  else{addLog(`${p.name} обыскивает ${nm}: пусто.`);}
  return res;
}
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
/* t191: ЗАЛ АЛТАРЯ («Защита алтаря», «Уничтожение алтаря») — ПРЕДЛОЖЕНИЕ.
   Сетка залов 4×4 остаётся, поэтому большой зал — это 2×2 соседних зала (8×8 клеток) со снятыми внутренними стенами: больше, чем 6×6.
   Алтарь — 2×2 клетки ровно по центру зала (на стыке четырёх залов), модель масштабирована под 2×2, клетки непроходимы.
   «Защита»: зал — стартовый зал + 3 соседних (алтарь у угла стартового зала, отряд стоит рядом). «Уничтожение»: зал рядом со стартовым
   (из стартового зала в него всегда есть выход), открывается целиком, как только в него вошли. Остальные залы — обычные 4×4.
   Без RNG(): положение зала — хеш этажа, поэтому ход генерации у всех игроков сети один и тот же. S.hall = {R0,C0,id,main:[r,c],done,dir}. */
const inHall=(R,Cc)=>{const h=S.hall;return !!(h&&R>=h.R0&&R<=h.R0+1&&Cc>=h.C0&&Cc<=h.C0+1);};
const inHallC=(r,c)=>inHall(Math.floor(r/RS),Math.floor(c/RS));
const sameHall=(r,c,r2,c2)=>!!S.hall&&inHallC(r,c)&&inHallC(r2,c2);
function hallPlan(id){const m=startRoomI(),h=k=>hsh(S.depth,7,k+770);let R0,C0,dir=null;
  if(id==='defend'){R0=m-(h(1)<.5?1:0);C0=m-(h(2)<.5?1:0);}
  else{dir=['U','R','D','L'][Math.floor(h(3)*4)];const [dr,dc]=RDIR[dir],s=h(4)<.5?-1:1,pr=dc?s:0,pc=dr?s:0,A=[m+dr,m+dc],B2=[A[0]+pr,A[1]+pc];
    R0=Math.min(A[0],B2[0],A[0]+dr,B2[0]+dr);C0=Math.min(A[1],B2[1],A[1]+dc,B2[1]+dc);}
  S.hall={R0,C0,id,main:[R0*RS+RS-1,C0*RS+RS-1],done:false,dir};return S.hall;}
// остальные три зала и снятие стен между ними
function hallForm(){const h=S.hall;if(!h||h.done)return;h.done=true;
  const rooms=[[h.R0,h.C0],[h.R0,h.C0+1],[h.R0+1,h.C0],[h.R0+1,h.C0+1]];
  for(const [R,Cc] of rooms)if(!S.rooms[rkey(R,Cc)])genRoom(R,Cc,null,false);
  const hc=[];for(const [R,Cc] of rooms)for(let i=0;i<RS;i++)for(let j=0;j<RS;j++)hc.push([R*RS+i,Cc*RS+j]);
  const [mr,mc]=h.main,altar=new Set([[mr,mc],[mr,mc+1],[mr+1,mc],[mr+1,mc+1]].map(a=>a.join(',')));
  for(const [r,c] of hc){const x=cell(r,c);   // середина зала — чистая: без глыб, клеток со скелетом, вещей и монстров
    if(Math.abs(r-(mr+.5))<=2&&Math.abs(c-(mc+.5))<=2){x.block=false;x.cage=0;x.wd=null;if(x.ev!=='boss'&&!x.stairsHid&&!x.stairs){x.ev=null;x.mon=null;x.hp=null;x.hpMax=null;}}
    if(altar.has(r+','+c)){x.ev=null;x.mon=null;x.hp=null;x.hpMax=null;}}
  for(const [r,c] of hc){const x=cell(r,c);if(x.block){x.arrows=[];continue;}   // стены внутри зала сняты: открыт каждый переход между клетками зала
    const keep=x.arrows.filter(d=>!inHallC(r+D[d][0],c+D[d][1]));const out=[...keep];
    for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1];if(inB(r2,c2)&&inHallC(r2,c2)&&!cell(r2,c2).block&&!out.includes(d))out.push(d);}
    x.arrows=out;if(x.jam&&inHallC(r+D[x.jam][0],c+D[x.jam][1]))x.jam=null;
    if(x.wd&&inHallC(r+D[x.wd.s][0],c+D[x.wd.s][1]))x.wd=null;}   // обстановка у снятой стены не нужна
  for(const [R,Cc] of rooms){const rm=S.rooms[rkey(R,Cc)];for(const d of ['U','R','D','L'])if(inHall(R+RDIR[d][0],Cc+RDIR[d][1]))rm.exits.add(d);}
  // монстров в большом зале не больше 3 (по хешу клетки); в «Защите» — ни одного, пока не пошли волны
  const mons=hc.filter(([r,c])=>cell(r,c).ev==='monster').sort((a,b)=>hsh(a[0],a[1],781)-hsh(b[0],b[1],781));
  mons.forEach(([r,c],i)=>{if(h.id==='defend'||i>=(h.id==='destroy'?4:3)){const x=cell(r,c);Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false});}});
  if(h.id==='defend')for(const [R,Cc] of rooms)S.rooms[rkey(R,Cc)].trap=null;
  if(S.scn&&h.id==='destroy')S.scn.put=S.scn.put.filter(it=>it.k!=='altar');
  if(h.id==='defend')hallShrink6();   // t247: зал «Защиты алтаря» — 6×6, прилегающие залы открыты
  const k=scnK();const hp=h.id==='defend'?DEF_HP(k):6+k,good=h.id==='defend';
  const main=cell(mr,mc);main.so={k:'altar',good:good?1:0,hp,hpMax:hp,big:1};if(!good)delete main.so.good;
  for(const a of [[mr,mc+1],[mr+1,mc],[mr+1,mc+1]])cell(a[0],a[1]).so={k:'altarpart',ref:[mr,mc]};
  S.scn.at=[mr,mc];boardDirty=true;
  addLog(good?'Алтарь стоит в центре большого зала 6×6.':'Отряд вошёл в большой зал 8×8: тёмный алтарь — в самом центре.');}
/* t247: «Защита алтаря» — зал 6×6. Берём внутреннюю часть большого зала 8×8 (смещение 1…6), крайнее кольцо клеток становится стеной (глыбы),
   кроме проходов наружу (клетка прохода остаётся дверью в кольце). Прилегающие к залу комнаты открываются сразу и соединяются с ним:
   из них идут волны монстров (и просыпаются те, что там уже стояли). Минимум 4 прохода наружу. Без RNG(), кроме генерации самих соседних залов. */
function hallShrink6(){const h=S.hall;if(!h)return;
  const rooms=[[h.R0,h.C0],[h.R0,h.C0+1],[h.R0+1,h.C0],[h.R0+1,h.C0+1]],r0=h.R0*RS,c0=h.C0*RS,W=RS*2;
  // 1. не меньше 4 проходов наружу (детерминированно по хешу)
  const faces=[];for(const [R,Cc] of rooms)for(const d of ['U','R','D','L']){const R2=R+RDIR[d][0],C2=Cc+RDIR[d][1];
    if(inHall(R2,C2)||!roomIn(R2,C2)||isLevF(R2,C2))continue;faces.push({R,Cc,d,R2,C2,o:hsh(R*7+Cc,d.charCodeAt(0),791)});}
  faces.sort((a,b)=>a.o-b.o);
  const have=faces.filter(f=>S.rooms[rkey(f.R,f.Cc)].exits.has(f.d));
  for(const f of faces){if(have.length>=4)break;if(have.includes(f))continue;
    if(S.rooms[rkey(f.R2,f.C2)]){continue;}   // уже открытый сосед — не трогаем
    const rm=S.rooms[rkey(f.R,f.Cc)];rm.exits.add(f.d);const [gr,gc]=roomGate(f.R,f.Cc,f.d),gx=cell(gr,gc);if(!gx.arrows.includes(f.d))gx.arrows.push(f.d);have.push(f);}
  // запертые двери сокровищниц на проходах зала снимаем (до очистки клеток): соседний зал открыт как обычный
  for(const f of have){const gx=cell(...roomGate(f.R,f.Cc,f.d));if(gx.locked||(S.treasureRooms&&S.treasureRooms[rkey(f.R2,f.C2)])){if(S.treasureRooms&&S.treasureRooms[rkey(f.R2,f.C2)]){delete S.treasureRooms[rkey(f.R2,f.C2)];S.lockedN=Math.max(0,(S.lockedN||0)-1);}gx.locked=null;}gx.jam=null;}
  // 2. кольцо 8×8 → стена, кроме дверей наружу
  const gates=new Set(have.map(f=>roomGate(f.R,f.Cc,f.d).join(',')));
  const inward=new Set();for(const f of have){const [gr,gc]=roomGate(f.R,f.Cc,f.d);inward.add((gr-RDIR[f.d][0])+','+(gc-RDIR[f.d][1]));}
  for(let i=0;i<W;i++)for(let j=0;j<W;j++){const r=r0+i,c=c0+j,x=cell(r,c),ring=i===0||j===0||i===W-1||j===W-1,k=r+','+c;
    if(x.stairs||x.stairsHid)continue;
    if(ring&&!gates.has(k)){Object.assign(x,{block:true,cage:0,wd:null,ev:null,mon:null,hp:null,hpMax:null,awake:false,so:null,trap:null,jam:null,locked:null,arrows:[]});}
    else if(gates.has(k)||inward.has(k)){Object.assign(x,{block:false,cage:0,ev:null,mon:null,hp:null,hpMax:null,awake:false,jam:null,locked:null});if(gates.has(k))x.wd=null;}}
  for(let i=0;i<W;i++)for(let j=0;j<W;j++){const r=r0+i,c=c0+j,x=cell(r,c);if(x.block)continue;
    x.arrows=x.arrows.filter(d=>{const r2=r+D[d][0],c2=c+D[d][1];if(!inB(r2,c2))return false;const y=cell(r2,c2);return !(inHallC(r2,c2)&&y.block);});}
  for(const f of have){const [gr,gc]=roomGate(f.R,f.Cc,f.d),ir=gr-RDIR[f.d][0],ic=gc-RDIR[f.d][1],g=cell(gr,gc),n=cell(ir,ic),bk=OPP[f.d];
    if(!g.arrows.includes(bk))g.arrows.push(bk);if(!n.arrows.includes(f.d))n.arrows.push(f.d);}   // проход ↔ клетка за ним всегда связаны
  // 2б. глыбы-обстановка внутри зала не должны отрезать проходы: прорубаем кратчайший путь (в обход центра — там алтарь 2×2)
  {const hero=S.players[0],cen=(r,c)=>r-r0>=3&&r-r0<=4&&c-c0>=3&&c-c0<=4,inH=(r,c)=>r-r0>=1&&r-r0<=W-2&&c-c0>=1&&c-c0<=W-2;
   const link=(r,c,d)=>{const x=cell(r,c),y=cell(r+D[d][0],c+D[d][1]);if(!x.arrows.includes(d))x.arrows.push(d);if(!y.arrows.includes(OPP[d]))y.arrows.push(OPP[d]);};
   const reachSet=()=>{const seen=new Set([hero.r*N+hero.c]),q=[[hero.r,hero.c]];while(q.length){const [r,c]=q.pop();for(const d of ['U','R','D','L']){if(!passOpen(r,c,d))continue;const a2=r+D[d][0],b2=c+D[d][1],k=a2*N+b2;if(seen.has(k))continue;if(cell(a2,b2).block)continue;seen.add(k);q.push([a2,b2]);}}return seen;};
   for(const f of have){const [gr,gc]=roomGate(f.R,f.Cc,f.d),ir=gr-RDIR[f.d][0],ic=gc-RDIR[f.d][1];let rs=reachSet();if(rs.has(ir*N+ic))continue;
     const prev=new Map([[ir*N+ic,null]]),q=[[ir,ic]];let end=null;
     while(q.length&&!end){const [r,c]=q.shift();for(const d of ['U','R','D','L']){const a2=r+D[d][0],b2=c+D[d][1],k=a2*N+b2;if(prev.has(k)||!inH(a2,b2)||cen(a2,b2))continue;const t=cell(a2,b2);if(t.stairs||t.stairsHid)continue;prev.set(k,[r,c,d]);if(rs.has(k)){end=[a2,b2];break;}q.push([a2,b2]);}}
     if(!end)continue;let cur=end;
     while(prev.get(cur[0]*N+cur[1])){const [pr,pc,d]=prev.get(cur[0]*N+cur[1]);const t=cell(cur[0],cur[1]);t.block=false;t.cage=0;t.ev=null;const s0=cell(pr,pc);s0.block=false;s0.cage=0;link(pr,pc,d);cur=[pr,pc];}}}
  // 3. открыть и соединить прилегающие комнаты
  for(const f of have){const [gr,gc]=roomGate(f.R,f.Cc,f.d),gx=cell(gr,gc);
    if(!S.rooms[rkey(f.R2,f.C2)])genRoom(f.R2,f.C2,OPP[f.d],false);
    const nb=S.rooms[rkey(f.R2,f.C2)];if(!nb)continue;
    if(!nb.exits.has(OPP[f.d])){nb.exits.add(OPP[f.d]);const [hr,hc]=roomGate(f.R2,f.C2,OPP[f.d]),hx=cell(hr,hc);if(!hx.arrows.includes(OPP[f.d]))hx.arrows.push(OPP[f.d]);}
    const [hr,hc]=roomGate(f.R2,f.C2,OPP[f.d]),hx=cell(hr,hc);hx.jam=null;hx.locked=null;
    for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const y=cell(f.R2*RS+i,f.C2*RS+j);if(y.ev==='monster'){y.awake=true;y.visited=false;}}   // монстры соседних залов идут к алтарю
  }
  h.gates=have.map(f=>({R:f.R,Cc:f.Cc,d:f.d,R2:f.R2,C2:f.C2}));boardDirty=true;boardFull=true;}
function revealRoomAt(r,c,from){if(!inB(r,c))return;const R=Math.floor(r/RS),Cc=Math.floor(c/RS);if(S.rooms[rkey(R,Cc)]){if(typeof passiveRevealHidden==='function')passiveRevealHidden(r,c);return;}
  // откуда вошли: если клетка — середина стороны, вход с этой стороны
  let f=null;if(from)for(const d of ['U','R','D','L']){const [gr,gc]=roomGate(R,Cc,d);if(gr===r&&gc===c&&d===from)f=d;}
  genRoom(R,Cc,f||null,false);boardDirty=true;if(S&&S.phase&&S.phase!=='intro'&&typeof sfx==='function')sfx('roomOpen');}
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
const TRAP_ONE=new Set([0,1,3,4,10]),TRAP_GAS=5,TRAP_NET=0,TRAP_SAND=8;   // t335: 4 = Яма с кольями — только на первого наступившего
const POISON_T=2,POISON_B=-10;
const trapNear=(r,c,p)=>S.players.filter(q=>q!==p&&alive(q)&&q.r!=null&&(cheb(q.r,q.c,r,c)<=1||(p&&p.r!=null&&cheb(q.r,q.c,p.r,p.c)<=1)));
// кого бьёт ловушка: сработавший герой + (кроме точечных) соседи
function trapWho(ti,p,r,c){const who=[p];if(!TRAP_ONE.has(ti))trapNear(r??p.r,c??p.c,p).forEach(q=>{if(!who.includes(q))who.push(q);});return who.filter(q=>q&&alive(q));}
async function trapHit(q,ti){S.trapFix=ti;S.modalOwner=q;try{await resolve('trap',q);}finally{S.trapFix=null;S.modalOwner=null;}}
async function trapHitAll(who,ti,lead){const tr=TRAPS[ti];
  if(who.length>1)addLog(`«${tr.n}» задевает и соседей: ${who.filter(q=>q!==lead).map(q=>q.name).join(', ')}.`);
  for(const q of who){if(S.over)break;if(alive(q))await trapHit(q,ti);}}
// газ: увернуться нельзя
function poisonHarm(p,tr){const parts=[];if(tr.dmg&&shielded(p))parts.push('щит Стража: сердца целы');else if(tr.dmg){const _r=damageHero(p,tr.dmg);buzz(120*tr.dmg);parts.push(dmgHeroTxt(_r));}   // t290
  if(typeof passivePoisonImmune==='function'&&passivePoisonImmune(p))parts.push('«Иммунитет» — яд не действует');else if(warded(p))parts.push('камень судьбы уберёг от яда');else{p.poison=POISON_T;parts.push(`отравление на ${POISON_T} хода: d4 всегда 1, ${POISON_B} ко всем проверкам`);}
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
  S.rooms={};S.pud=[];S.hall=null;S.stairs=null;S.exitOpen=false;S.bossUp=false;S.taskSeen=null;S.levF=null;S.lockedN=0;S.treasureRooms={};   // t177, t180, t237
  const m=Math.floor(RNn()/2),b0=m*RS,c0=m*RS,spots=[[b0+2,c0+1],[b0+2,c0+2],[b0+1,c0+1],[b0+1,c0+2]];
  S.players.forEach((q,i)=>{if(S.depth===1&&!q._t237Init){q.medkit=MK_CH;q.lockKey=q.lockKey||0;q.lockpick=q.lockpick||0;q.bleed=0;q.permaDead=false;q._t237Init=1;}if(q.mode==='dead'&&!q.permaDead){q.mode='out';q.hp=1;q.bleed=0;}if(q.mode!=='out')return;
    q.home=spots[i%4];q.r=q.home[0];q.c=q.home[1];q.trail=[[q.r,q.c]];q.stun=0;q.iceFall=false;q.cursedRitual=null;newLeg(q);ammoOf(q);});
  genRoom(m,m,null,true);
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++)cell(b0+i,c0+j).visited=true;
  scnStart();   // t169: сценарий этажа и модификатор d6
}
