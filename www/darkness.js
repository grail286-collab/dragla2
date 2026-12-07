/* «Логово дракона 3D» — режим «Время тьмы» (t154).
   Отдельный модуль: движок (раунд из трёх фаз, часы угрозы, карты злодеяния), ИИ героев, 3D-комната и панели.
   Контент — в darkness_data.js. Подключение — блоки DARKNESS:BEGIN/END в index.html.
   Выключатель — DARKNESS_ENABLED в index.html (false: модуль ничего не делает, кнопки в меню нет).
   Удаление — DARKNESS_README.txt / remove_darkness.ps1. */
(function(){
const ENABLED=(typeof DARKNESS_ENABLED!=='undefined'?DARKNESS_ENABLED:(typeof window!=='undefined'&&window.DARKNESS_ENABLED));
if(!ENABLED||typeof window==='undefined'||!window.DARK_DATA)return;
// ===================== ДВИЖОК «Время тьмы» (без DOM; работает и в node для тестов) =====================
const DK=(function(){
const W=typeof window!=='undefined'?window:globalThis;
const D=()=>W.DARK_DATA;
const B=()=>D().balance;
// ---------- утилиты ----------
function rnd(G){let t=(G.rs=(G.rs+0x6D2B79F5)|0);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
function shuffle(G,a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd(G)*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const cheb=(r0,c0,r1,c1)=>Math.max(Math.abs(r0-r1),Math.abs(c0-c1));
const DIR8=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
const monDef=id=>D().monsters.find(m=>m.id===id);
const cardDef=id=>D().villainy.find(v=>v.id===id);
const heroDef=cls=>D().heroes[cls];
const itemDef=id=>D().items.find(x=>x.id===id);
// препятствия: блокируют ход (MOVE) и линию (LOS)
const MOVE_BLOCK=new Set(['#','R','A','L','B','P','K','g','|','F']);
const LOS_BLOCK=new Set(['#','R','A','g','|','F']);
function log(G,t){G.log.push(t);if(G.log.length>200)G.log.shift();G.ev.push({k:'log',t});}
function ev(G,o){G.ev.push(o);}
const R=G=>G.room;
function inB(G,r,c){const m=R(G);return r>=0&&c>=0&&r<m.h&&c<m.w;}
function cell(G,r,c){return inB(G,r,c)?R(G).cells[r*R(G).w+c]:null;}
function heroAt(G,r,c){return G.heroes.find(h=>h.r===r&&h.c===c&&h.inRoom)||null;}
function monAt(G,r,c){return R(G).mons.find(m=>m.hp>0&&m.r===r&&m.c===c)||null;}
const alive=h=>h&&!h.down&&h.inRoom;
const liveHeroes=G=>G.heroes.filter(alive);
const liveMons=G=>R(G).mons.filter(m=>m.hp>0);
function blockMove(G,r,c){const x=cell(G,r,c);return !x||MOVE_BLOCK.has(x.t)||x.barrier>0;}
function blockLos(G,r,c){const x=cell(G,r,c);return !x||LOS_BLOCK.has(x.t)||x.barrier>0;}
// ---------- линия видимости: как shotLine «Спуска» (supercover; угол — обе боковые клетки должны быть свободны) ----------
function figureAt(G,r,c,ex){const h=heroAt(G,r,c);if(h&&!h.down&&!ex.includes(h))return true;const m=monAt(G,r,c);return !!(m&&!ex.includes(m));}
function los(G,r0,c0,r1,c1,ex,wallsOnly){
  const blk=(r,c)=>blockLos(G,r,c)||(!wallsOnly&&figureAt(G,r,c,ex||[]));
  const dx=c1-c0,dy=r1-r0,nx=Math.abs(dx),ny=Math.abs(dy),sx=Math.sign(dx),sy=Math.sign(dy);
  let r=r0,c=c0,ix=0,iy=0;
  while(ix<nx||iy<ny){
    const a=(1+2*ix)*ny,b=(1+2*iy)*nx;
    if(a===b){if(blk(r,c+sx)||blk(r+sy,c))return false;r+=sy;c+=sx;ix++;iy++;}
    else if(a<b){c+=sx;ix++;}else{r+=sy;iy++;}
    if((r!==r1||c!==c1)&&blk(r,c))return false;}
  return true;}
// темнота: «Тьма» (карта) или Тёмный зал — видно на 2 клетки, кроме освещённых клеток
function lit(G,r,c){const m=R(G);if(!m.braziers)return false;return m.braziers.some(b=>{const x=cell(G,b[0],b[1]);return x&&x.lit&&cheb(b[0],b[1],r,c)<=2;});}
function isDark(G){const m=R(G);return m.darkRound===m.round||(m.tpl.modifiers||[]).includes('darkroom');}
function canSee(G,r0,c0,r1,c1,ex){
  // соседняя клетка: фигуры не мешают, по диагонали нельзя только через угол стены
  if(cheb(r0,c0,r1,c1)===1){if(r0!==r1&&c0!==c1&&(blockLos(G,r0,c1)||blockLos(G,r1,c0)))return false;return true;}
  if(isDark(G)&&cheb(r0,c0,r1,c1)>2&&!lit(G,r1,c1))return false;
  return los(G,r0,c0,r1,c1,ex);}
// ---------- статусы ----------
function addTag(u,k,v){u.tags[k]=Math.max(u.tags[k]||0,v);}
const hasTag=(u,k)=>(u.tags[k]||0)>0;
function rageOf(G,h){const rg=heroDef(h.cls).rage;if(!rg)return 0;return Math.min(rg.max,Math.floor((h.hpMax-h.hp)/rg.per));}
// ---------- часы угрозы ----------
function addThreat(G,n,why){
  if(!n)return;const b=B();const was=G.threat;G.threat=Math.max(0,Math.min(b.threat_max,G.threat+n));
  if(G.threat!==was)ev(G,{k:'threat',from:was,to:G.threat,why});
  if(G.threat>=b.threat_hunter&&R(G)&&R(G).tpl.kind!=='safe'&&!G.over)spawnHunter(G);}
function noise(G,n,why){const b=B(),m=R(G);const ok=Math.max(0,Math.min(n,b.noise_cap-m.noise));if(ok>0){m.noise+=ok;addThreat(G,ok,'шум: '+why);}else ev(G,{k:'info',t:'Шум за раунд уже +'+b.noise_cap+' — часы не растут'});}
function spawnHunter(G){
  const m=R(G),cellR=freeNear(G,m.rCell||m.door||[0,0]);
  if(cellR){const mm=mkMon(G,'reaper',cellR[0],cellR[1]);mm.hunter=true;pickIntent(G,mm);log(G,'Часы угрозы дошли до 15: из тьмы выходит Жнец-охотник!');ev(G,{k:'hunter',uid:mm.uid});}
  G.threat=B().threat_after_hunter;ev(G,{k:'threat',from:15,to:G.threat,why:'охотник вышел'});}
// ---------- создание партии ----------
function newRun(cfg){
  const G={rs:(cfg.seed>>>0)||((Math.random()*2**31)|0),seed:0,heroes:[],threat:0,tokens:0,gold:0,log:[],ev:[],over:null,node:0,round:0,stats:{rooms:[],fallbacks:0,turns:0,oneOD:0,rolls:0,maxStreak:0}};
  G.seed=G.rs;
  const hpB=(B().party_hp_bonus||[0,0,0,0,0])[Math.min(4,cfg.heroes.length)]||0;
  cfg.heroes.forEach((x,i)=>{const d=heroDef(x.cls);G.heroes.push({i,cls:x.cls,name:x.name||d.name,human:!!x.human,portrait:d.portrait,hp:d.hp+hpB,hpMax:d.hp+hpB,r:0,c:0,down:false,inRoom:true,tags:{},cd:{},items:[],potions:(d.interact.find(a=>a.id==='potion')||{}).charges||0,riteRevive:true,trail:false});});
  const pool=shuffle(G,D().special_pool.slice());
  // одиночке «Разделённая группа» не по силам основным решением — запасное остаётся
  G.forkChoices=[pool[0],pool[1]];G.specialB=pool[2];G.specialA=null;
  G.nodes=D().floor.slice();
  loadRoom(G,'start');
  return G;}
function nodeRoomKey(G,i){const k=G.nodes[i];if(k==='specialA')return G.specialA;if(k==='specialB')return G.specialB;return k;}
function mkMon(G,id,r,c){const d=monDef(id);const m={uid:++G.uidN||(G.uidN=1),id,hp:d.hp,hpMax:d.hp,r,c,tags:{},pat:0,intent:null,emp:0,rage:0,hunter:false};
  if(d.kind==='boss'){const n=liveHeroes(G).length||G.heroes.length;m.hp=m.hpMax=B().party_boss_hp[Math.min(4,Math.max(1,G.heroes.length))]||d.hp;}
  R(G).mons.push(m);return m;}
function loadRoom(G,key){
  const tpl=D().rooms[key],[w,h]=tpl.size;
  const m={key,tpl,w,h,cells:[],mons:[],round:1,noise:0,deck:[],discard:[],next:[],cur:[],streak:0,obj:{done:false,via:null,prog:0,failed:false},darkRound:-1,door:null,doors:{},rCell:null,braziers:null,levers:[],waterRows:0,entered:G.node};
  G.room=m;
  const starts=[],spawns=[];
  tpl.map.forEach((row,r)=>[...row].forEach((ch,c)=>{
    const x={t:ch,oil:0,fire:0,poison:0,acid:0,water:false,barrier:0,trap:false,snare:false,prog:0,lit:false,hp:0,hpMax:0,mark:''};
    if(ch==='S'){starts.push([r,c]);x.t='.';}
    else if(ch==='m'){spawns.push([r,c]);x.t='.';}
    else if(ch==='r'){m.rCell=[r,c];x.t='.';}
    else if(ch==='D'){m.door=[r,c];m.doors.D=[r,c];}
    else if(ch==='1'||ch==='2'){m.doors[ch]=[r,c];}
    else if(ch==='T'){x.t='.';x.trap=true;}
    else if(ch==='W'){x.t='.';x.water=true;}
    else if(ch==='C'){x.circle=true;x.t='.';}
    else if(ch==='B'){(m.braziers=m.braziers||[]).push([r,c]);}
    else if(ch==='L'){m.levers.push([r,c]);}
    m.cells.push(x);}));
  const st=tpl.starts||starts;
  // герои
  let si=0;G.heroes.forEach(hh=>{const p=st[si++%st.length];hh.r=p[0];hh.c=p[1];hh.inRoom=true;
    hh.tags={};hh.riposte=false;hh.intercept=false;hh.taunt=false;hh.trail=false;
    if(hh.down){/* павшие встают при выходе из прошлой комнаты */}
    if(hh.items.includes('ward'))hh.tags.shield=B().shield;});
  // предметы-последствия провала прошлой комнаты
  if(G.carry){G.heroes.forEach(hh=>{if(G.carry.curse)addTag(hh,'curse',G.carry.curse);if(G.carry.wet)addTag(hh,'wet',G.carry.wet);});G.carry=null;}
  // монстры: доля по размеру отряда (минимум 1)
  const list=[];tpl.enemies.forEach(e=>{for(let i=0;i<e.count;i++)list.push(e.type);});
  const share=B().party_monsters[Math.min(4,Math.max(1,G.heroes.length))]||1;
  let n=list.length?Math.max(1,Math.round(list.length*share)):0;
  if(tpl.kind==='boss'){n=Math.max(1,Math.min(list.length,1+Math.round((list.length-1)*share)));}
  list.forEach((id,i)=>{if(i<n&&spawns[i])mkMon(G,id,spawns[i][0],spawns[i][1]);});
  // объекты с прочностью (запасное решение «разбить» и кристаллы босса)
  const fb=tpl.fallback||{};
  if(fb.id==='smash'){const tg=fb.target;m.smash={hp:fb.hp,hpMax:fb.hp,target:tg};m.cells.forEach(x=>{if(x.t===tg){x.hp=fb.hp;x.hpMax=fb.hp;}});}
  if(tpl.crystal_hp){m.cells.forEach(x=>{if(x.t==='K'){x.hp=x.hpMax=tpl.crystal_hp;}});}
  // колода злодеяния
  m.deck=shuffle(G,(tpl.villainy_deck||[]).slice());
  if(tpl.kind==='safe'){m.obj.done=true;m.obj.via='main';}
  if(key==='rest')restRoom(G);
  log(G,`Комната: ${tpl.name}. ${tpl.text||''}`);
  ev(G,{k:'room',key});
  G.phase='hero';G.cur=-1;G.room.round=1;
  startRound(G,true);}
function restRoom(G){const b=B();G.heroes.forEach(h=>{if(h.down){h.down=false;h.hp=0;}h.hp=Math.min(h.hpMax,h.hp+b.rest_heal);h.cd={};});
  addThreat(G,b.rest_bonus,'привал');log(G,`Привал у костра: +${b.rest_heal} HP всем, перезарядки сброшены, часы угрозы ${b.rest_bonus}.`);}
// ---------- карты злодеяния ----------
function drawCard(G){
  const m=R(G),b=B();
  const neutral=()=>{const i=m.deck.findIndex(id=>!cardDef(id).punish);if(i>=0)return m.deck.splice(i,1)[0];return 'calm';};
  let id=null;
  if(m.streak>=2)id=neutral();
  else{
    if(!m.deck.length){m.deck=shuffle(G,m.discard.splice(0));}
    const i=m.deck.findIndex(x=>cardDef(x).min_threat<=G.threat);
    id=i>=0?m.deck.splice(i,1)[0]:'calm';}
  const d=cardDef(id);m.streak=d.punish?m.streak+1:0;G.stats.maxStreak=Math.max(G.stats.maxStreak,m.streak);
  const card={id,uid:++G.uidN||(G.uidN=1),cells:[],mon:null,lever:null};
  targetCard(G,card);
  return card;}
// при открытии карта сразу показывает, куда ударит (контригра: уйти, встать, убить)
function targetCard(G,card){
  const m=R(G),d=cardDef(card.id),H=liveHeroes(G);
  const nearHeroes=k=>{const cand=[];H.forEach(h=>{cand.push([h.r,h.c]);DIR8.forEach(([dr,dc])=>{const r=h.r+dr,c=h.c+dc;if(inB(G,r,c)&&!blockMove(G,r,c))cand.push([r,c]);});});
    const seen=new Set(),out=[];shuffle(G,cand.slice(H.length)).forEach(p=>{});
    // сначала клетки под героями, потом случайные соседние
    const heroCells=cand.slice(0,H.length),rest=shuffle(G,cand.slice(H.length));
    [...shuffle(G,heroCells),...rest].forEach(p=>{const k2=p[0]+','+p[1];if(!seen.has(k2)&&out.length<k){seen.add(k2);out.push(p);}});return out;};
  if(card.id==='collapse')card.cells=nearHeroes(3);
  if(card.id==='collapse_roof')card.cells=nearHeroes(4);
  if(card.id==='fire')card.cells=nearHeroes(3);
  if(card.id==='reinforce'||card.id==='circle_wave'){card.cells=m.rCell?[m.rCell]:[];}
  if(card.id==='empower'){const L=liveMons(G).sort((a,b)=>a.hp-b.hp);card.mon=L.length?L[0].uid:null;}
  if(card.id==='dark_wind'&&m.braziers){const lb=m.braziers.filter(b=>cell(G,b[0],b[1]).lit);const pick=(lb.length?lb:m.braziers)[Math.floor(rnd(G)*(lb.length||m.braziers.length))];card.cells=[pick];}
  if(card.id==='split_lock'&&m.levers.length){card.cells=[m.levers[Math.floor(rnd(G)*m.levers.length)]];}
  if(card.id==='altar_curse'||card.id==='altar_pulse'){const a=findT(G,'A');if(a)card.cells=[a];}
  if(card.id==='boss_shadow'){const k=m.cells.map((x,i)=>x.t==='K'&&x.hp>0?[Math.floor(i/m.w),i%m.w]:null).filter(Boolean);card.cells=k.slice(0,1);}
}
function findT(G,t){const m=R(G);const i=m.cells.findIndex(x=>x.t===t);return i<0?null:[Math.floor(i/m.w),i%m.w];}
function removeCards(G,objId){const m=R(G);const rm=id=>cardDef(id).removed_if===objId;
  const n0=m.deck.length+m.discard.length;m.deck=m.deck.filter(id=>!rm(id));m.discard=m.discard.filter(id=>!rm(id));
  let k=0;['next','cur'].forEach(f=>{m[f]=m[f].map(c=>{if(rm(c.id)){k++;return {id:'calm',uid:c.uid,cells:[],mon:null,cancelled:c.id};}return c;});});
  if(n0-m.deck.length-m.discard.length+k>0)log(G,'Цель выполнена — связанные карты злодеяния убраны из колоды.');}
// ---------- раунд ----------
function startRound(G,first){
  const m=R(G);m.noise=0;
  if(m.tpl.kind!=='safe'){
    if(first){m.cur=[];}else{m.cur=m.next;}
    const bc=(B().boss_cards||[2,2,2,2,2])[Math.min(4,G.heroes.length)];const n=m.tpl.kind==='boss'?bc:(G.threat>=B().threat_double?2:1);
    m.next=[];for(let i=0;i<n;i++)m.next.push(drawCard(G));
    liveMons(G).forEach(mm=>pickIntent(G,mm));
  }
  G.phase='hero';G.cur=-1;nextHero(G);}
function nextHero(G){
  for(let i=G.cur+1;i<G.heroes.length;i++){if(alive(G.heroes[i])){G.cur=i;beginTurn(G);return;}}
  G.cur=-1;
  if(R(G).tpl.kind==='safe'){R(G).round++;startRound(G);return;}
  G.phase='monsters';G.mi=0;G.mq=liveMons(G).map(m=>m.uid);}
function beginTurn(G){const h=G.heroes[G.cur];h.riposte=false;h.intercept=false;
  if(h.taunt){h.taunt=false;}
  G.turn={rolled:false,d4:0,od:0,inter:false,combat:false,disarm:null};ev(G,{k:'turn',i:h.i});}
function curHero(G){return G.phase==='hero'&&G.cur>=0?G.heroes[G.cur]:null;}
function roll(G,forced){
  const h=curHero(G);if(!h||G.turn.rolled)return 0;const d=heroDef(h.cls);
  const v=forced||1+Math.floor(rnd(G)*4);
  let od=Math.max(d.od_min||1,v+(d.od_bonus||0));
  if(hasTag(h,'rooted'))od=0;else if(hasTag(h,'slow'))od=Math.max(0,od-1);
  G.turn.rolled=true;G.turn.d4=v;G.turn.od=od;G.stats.rolls++;if(od===1)G.stats.oneOD++;
  if(v===1){const was=G.tokens;G.tokens=Math.min(B().tokens_max,G.tokens+1);if(G.tokens>was)log(G,`Выпала 1 — отряд получает жетон манёвра (${G.tokens}/${B().tokens_max}).`);}
  ev(G,{k:'roll',v,od,i:h.i});
  return v;}
function useToken(G){const h=curHero(G);if(!h||!G.turn.rolled||G.tokens<=0||hasTag(h,'rooted'))return false;G.tokens--;G.turn.od+=B().token_od;log(G,`${h.name} тратит жетон манёвра: +${B().token_od} ОД.`);ev(G,{k:'token',i:h.i});return true;}
// ---------- движение ----------
function passable(G,r,c,who){if(!inB(G,r,c))return false;if(blockMove(G,r,c)&&!(who&&who.ghost&&cell(G,r,c).t!=='|'&&inB(G,r,c)))return false;return true;}
function reach(G,h,maxD,opt){opt=opt||{};
  const dist=new Map(),prev=new Map(),key=(r,c)=>r*100+c;dist.set(key(h.r,h.c),0);const q=[[h.r,h.c]];
  const isMon=!!h.uid,ghost=isMon&&monDef(h.id).tags.includes('летает');
  while(q.length){const [r,c]=q.shift(),d=dist.get(key(r,c));if(d>=maxD)continue;
    const x=cell(G,r,c);if(!isMon&&x.trap&&!(r===h.r&&c===h.c))continue;   // в ловушке движение кончается
    if(isMon&&x.snare&&!(r===h.r&&c===h.c))continue;
    for(const [dr,dc] of DIR8){const nr=r+dr,nc=c+dc;if(!inB(G,nr,nc))continue;
      if(!ghost&&blockMove(G,nr,nc))continue;if(ghost&&cell(G,nr,nc).t==='|')continue;
      if(dr&&dc&&!ghost&&(blockMove(G,r,nc)||blockMove(G,nr,c)))continue;   // угол не срезать
      // фигуры: свои — проходимы, чужие — нет
      const hm=heroAt(G,nr,nc),mm=monAt(G,nr,nc);
      if(!isMon){if(mm)continue;if(hm&&hm.down&&false)continue;}
      else{if(hm&&!hm.down&&!ghost)continue;}
      const k=key(nr,nc);if(dist.has(k))continue;dist.set(k,d+1);prev.set(k,key(r,c));q.push([nr,nc]);}}
  // конечная клетка должна быть свободна
  const out=[];dist.forEach((d,k)=>{const r=Math.floor(k/100),c=k%100;if(r===h.r&&c===h.c){out.push({r,c,d});return;}
    if(heroAt(G,r,c)||monAt(G,r,c))return;if(blockMove(G,r,c))return;out.push({r,c,d});});
  out.prev=prev;out.from=key(h.r,h.c);return out;}
// t157: путь по клеткам (для пошаговой анимации) из карты предков поиска reach
function pathOf(rr,r,c){const out=[];let k=r*100+c,g=0;while(k!=null&&g++<300){out.push([Math.floor(k/100),k%100]);if(k===rr.from)return out.reverse();k=rr.prev.get(k);}return null;}
function move(G,r,c){
  const h=curHero(G);if(!h||!G.turn.rolled)return false;
  const rr=reach(G,h,G.turn.od),tgt=rr.find(p=>p.r===r&&p.c===c);if(!tgt||tgt.d===0)return false;
  const fr=[h.r,h.c],path=pathOf(rr,r,c);h.r=r;h.c=c;G.turn.od-=tgt.d;ev(G,{k:'move',i:h.i,from:fr,to:[r,c],path});
  const x=cell(G,r,c);
  if(x.trap){x.trap=false;G.turn.od=0;dmgHero(G,h,3,'ловушка');log(G,`${h.name} попадает в ловушку: 3 урона, движение кончилось.`);}
  return true;}
// ---------- урон ----------
function monDmgBase(G,m){const d=monDef(m.id);let v=d.damage+(d.kind==='boss'?((B().party_boss_dmg||[])[Math.min(4,G.heroes.length)]||0):0)+(m.emp>0?1:0)+(m.rage>0?2:0)+(G.threat>=B().threat_double?1:0);if(hasTag(m,'curse'))v-=B().curse;return Math.max(0,v);}
function dmgHero(G,h,n,why){if(!alive(h)||n<=0)return 0;
  const sh=Math.min(h.tags.shield||0,B().shield,n);if(sh>0){n-=sh;h.tags.shield=0;}
  h.hp=Math.max(0,h.hp-n);ev(G,{k:'dmg',t:'h',i:h.i,n,sh,why,r:h.r,c:h.c});
  if(h.hp<=0){h.down=true;h.tags={};h.riposte=h.intercept=h.taunt=false;log(G,`${h.name} падает без сил! Его можно поднять (взаимодействие рядом).`);ev(G,{k:'down',i:h.i});
    if(!liveHeroes(G).length){G.over='lose';G.phase='over';log(G,'Пали все герои. Тьма победила.');ev(G,{k:'over',r:'lose'});}}
  return n;}
function dmgMon(G,m,n,o){o=o||{};if(m.hp<=0)return 0;
  let sh=0;if(!o.pierce&&!o.raw){sh=Math.min(m.tags.shield||0,B().shield,n);if(sh>0){n-=sh;m.tags.shield=0;}}
  m.hp=Math.max(0,m.hp-n);ev(G,{k:'dmg',t:'m',uid:m.uid,n,sh,r:m.r,c:m.c});
  if(m.hp<=0)killMon(G,m);return n;}
function killMon(G,m){const d=monDef(m.id);log(G,`${d.name} повержен.`);ev(G,{k:'kill',uid:m.uid,r:m.r,c:m.c});
  if(d.kind==='boss'){G.stats.rooms.push({key:R(G).key,rounds:R(G).round,via:'boss',threatIn:null,threatOut:G.threat});G.over='win';G.phase='over';log(G,'Пустотник рассыпается прахом. Тьма отступает — победа!');ev(G,{k:'over',r:'win'});return;}
  checkObjective(G);}
// урон героя по монстру: базовый → Метка +2 → Проклятие +1 → Ярость → (вплотную −1) → Щит
function heroHit(G,h,m,base,o){o=o||{};
  let v=base;const parts=[];
  if(hasTag(m,'mark')){v+=B().mark;m.tags.mark=0;parts.push('Метка +2');}
  if(hasTag(m,'curse')){v+=B().curse;parts.push('Проклятие +1');}
  const rg=rageOf(G,h);if(rg&&!o.noRage){v+=rg;parts.push('Ярость +'+rg);}
  if(hasTag(h,'curse')){v-=B().curse;parts.push('проклят −1');}
  if(o.ranged&&cheb(h.r,h.c,m.r,m.c)<=1){v-=B().adjacent_ranged_pen;parts.push('вплотную −1');}
  if(o.fire&&monDef(m.id).id==='slime'){v+=2;parts.push('слизь горит +2');}
  v=Math.max(0,v);
  // предметы «условие → эффект»
  const x=cell(G,m.r,m.c);
  if(h.items.includes('brand')&&x.oil>0){x.fire=2;x.oil=0;parts.push('клеймо: Масло вспыхнуло');}
  const wasWet=hasTag(m,'wet');
  const dealt=dmgMon(G,m,v,{pierce:o.pierce});
  if(m.hp>0&&h.items.includes('frost')&&wasWet){m.tags.rooted=1;m.tags.wet=0;parts.push('оберег: обездвижен');}
  return {dealt,parts};}
// ---------- цели атак ----------
function smashable(G,r,c){const x=cell(G,r,c);return !!(x&&x.hp>0&&(x.t==='K'||(R(G).smash&&x.t===R(G).smash.target&&!R(G).obj.done)));}
function combatList(G,h){const d=heroDef(h.cls);const L=[{id:'attack',name:'Атака',cd:0,dmg:d.atk.dmg,range:d.atk.range,text:`${d.atk.dmg} урона, дальность ${d.atk.range}.`}];d.combat.forEach(s=>L.push(s));return L;}
function skillRange(G,h,s){const d=heroDef(h.cls);return s.range||d.atk.range;}
function combatTargets(G,h,sid){
  const d=heroDef(h.cls),s=combatList(G,h).find(x=>x.id===sid);if(!s)return [];
  const rg=skillRange(G,h,s),out=[];
  for(let r=h.r-rg;r<=h.r+rg;r++)for(let c=h.c-rg;c<=h.c+rg;c++){if(!inB(G,r,c)||(r===h.r&&c===h.c))continue;
    const m=monAt(G,r,c);
    if(s.id==='riposte')continue;
    if(s.area==='2x2'||s.area==='line3'){
      if(s.area==='line3'&&cheb(h.r,h.c,r,c)!==1)continue;   // Лёд — направление: соседняя клетка
      if(blockLos(G,r,c)&&!cell(G,r,c).t.match(/[BLPKg]/))continue;
      if(!canSee(G,h.r,h.c,r,c,[h,m].filter(Boolean)))continue;
      const cells=areaCells(G,h,s,r,c);if(!cells.some(p=>monAt(G,p[0],p[1])||smashable(G,p[0],p[1])||(cell(G,p[0],p[1]).t==='B'&&!cell(G,p[0],p[1]).lit)))continue;
      out.push({r,c,area:cells});continue;}
    if(m){if(canSee(G,h.r,h.c,r,c,[h,m]))out.push({r,c,uid:m.uid});continue;}
    if(smashable(G,r,c)&&canSee(G,h.r,h.c,r,c,[h]))out.push({r,c,obj:true});}
  return out;}
function areaCells(G,h,s,r,c){
  if(s.area==='2x2'){const out=[];const dr=r>=h.r?0:-1,dc=c>=h.c?0:-1;   // квадрат 2×2 «от» героя: клетка цели — ближний угол
    for(const [a,b] of [[0,0],[0,1],[1,0],[1,1]]){const rr=r+(dr?-a:a),cc=c+(dc?-b:b);if(inB(G,rr,cc))out.push([rr,cc]);}return out;}
  if(s.area==='line3'){const dr=Math.sign(r-h.r),dc=Math.sign(c-h.c),out=[];for(let k=1;k<=3;k++){const rr=h.r+dr*k,cc=h.c+dc*k;if(!inB(G,rr,cc)||blockLos(G,rr,cc))break;out.push([rr,cc]);}return out;}
  return [[r,c]];}
function cdLeft(h,id){return h.cd[id]||0;}
function canCombat(G,h,sid){if(!h||G.turn.combat||!G.turn.rolled)return false;const s=combatList(G,h).find(x=>x.id===sid);if(!s)return false;if(cdLeft(h,sid)>0)return false;
  if(sid==='riposte')return true;return combatTargets(G,h,sid).length>0;}
function setCd(G,h,s){const d=heroDef(h.cls);if(!s.cd)return;if(d.shared_cd){d.combat.forEach(x=>h.cd[x.id]=Math.max(h.cd[x.id]||0,s.cd));}else h.cd[s.id]=s.cd;}
function hitObj(G,h,r,c,n){const x=cell(G,r,c),m=R(G);if(!(x.hp>0))return;
  const grp=x.t==='g'?m.cells.filter(y=>y.t==='g'):[x];   // ворота — один объект из двух клеток
  grp.forEach(y=>{y.hp=Math.max(0,y.hp-n);});ev(G,{k:'dmg',t:'o',r,c,n});
  if(x.t!=='K')noise(G,1,'удар по '+({A:'алтарю',g:'воротам',P:'порталу'}[x.t]||'объекту'));
  if(x.hp<=0){
    if(x.t==='K'){x.t='.';log(G,'Кристалл разбит!');if(!m.cells.some(y=>y.t==='K'))removeCards(G,'crystals');}
    else{const t=x.t;grp.forEach(y=>{y.t='.';});log(G,({A:'Алтарь разбит',g:'Ворота сломаны',P:'Портал разбит'}[t]||'Разбито')+' — запасное решение сработало.');completeObj(G,'fallback');}}}
function doCombat(G,sid,r,c){
  const h=curHero(G);if(!h||!canCombat(G,h,sid))return false;const d=heroDef(h.cls),s=combatList(G,h).find(x=>x.id===sid);
  if(sid==='riposte'){h.riposte=true;G.turn.combat=true;setCd(G,h,s);log(G,`${h.name}: Щит-ответ — держит позицию.`);ev(G,{k:'skill',i:h.i,s:sid});return true;}
  const t=combatTargets(G,h,sid).find(p=>p.r===r&&p.c===c);if(!t)return false;
  G.turn.combat=true;setCd(G,h,s);ev(G,{k:'skill',i:h.i,s:sid,r,c,area:t.area});G.stats.turns++;
  const ranged=skillRange(G,h,s)>1;
  if(t.area){
    const fire=sid==='fire'||sid==='bomb';
    if(sid==='bomb')noise(G,1,'бомба');
    t.area.forEach(([rr,cc])=>{const x=cell(G,rr,cc),m=monAt(G,rr,cc);
      if(fire){if(x.oil>0){x.fire=2;x.oil=0;}if(x.t==='B'&&!x.lit){x.lit=true;log(G,'Жаровня вспыхнула!');checkObjective(G);}}
      if(m){heroHit(G,h,m,s.dmg,{fire,noRage:true});if(m.hp>0){
        if(fire){if(hasTag(m,'web')){m.tags.web=0;m.tags.rooted=0;dmgMon(G,m,1,{raw:true});}addTag(m,'burn',2);}
        if(sid==='ice'){if(hasTag(m,'wet')){m.tags.wet=0;m.tags.rooted=1;log(G,`${monDef(m.id).name}: Мокрый + Лёд — обездвижен.`);}else addTag(m,'slow',1);}}}
      else if(smashable(G,rr,cc))hitObj(G,h,rr,cc,s.dmg);});
    log(G,`${h.name}: ${s.name}.`);return true;}
  if(t.obj){hitObj(G,h,r,c,s.dmg||d.atk.dmg);log(G,`${h.name} бьёт по объекту.`);return true;}
  const m=monAt(G,r,c);
  if(sid==='hex'){addTag(m,'curse',s.rounds);log(G,`${h.name} проклинает: ${monDef(m.id).name} получает +1 урона и бьёт на 1 слабее.`);return true;}
  let base=s.dmg!=null?s.dmg:d.atk.dmg,o={ranged};
  if(sid==='pierce')o.pierce=true;
  if(sid==='ambush'){const seen=canSee(G,m.r,m.c,h.r,h.c,[m,h]);base=(hasTag(m,'rooted')||!seen)?s.dmg:d.atk.dmg;o.parts=base===s.dmg?'засада':'';}
  if(sid==='blood'){h.hp=Math.max(1,h.hp-s.self);ev(G,{k:'dmg',t:'h',i:h.i,n:s.self,why:'Кровавый удар'});}
  const res=heroHit(G,h,m,base,o);
  if(sid==='mark'&&m.hp>0){addTag(m,'mark',s.rounds);}
  if(sid==='breach'&&m.hp>0)push(G,m,h,s.push);
  if(sid==='bolt'){const wet=hasTag(m,'wet');const ch=liveMons(G).filter(x=>x!==m&&cheb(x.r,x.c,r,c)===1).sort((a,b)=>a.hp-b.hp)[0];
    if(ch){const cw=wet||hasTag(ch,'wet');heroHit(G,h,ch,s.chain+(cw?2:0),{noRage:true});}}
  log(G,`${h.name}: ${s.name} — ${res.dealt} урона${res.parts.length?' ('+res.parts.join(', ')+')':''}.`);
  return true;}
function push(G,m,h,n){const dr=Math.sign(m.r-h.r),dc=Math.sign(m.c-h.c);for(let k=0;k<n;k++){const r=m.r+dr,c=m.c+dc;if(!inB(G,r,c)||blockMove(G,r,c)||heroAt(G,r,c)||monAt(G,r,c))break;m.r=r;m.c=c;const x=cell(G,r,c);if(x.snare){x.snare=false;m.tags.rooted=1;dmgMon(G,m,2,{raw:true});break;}}ev(G,{k:'push',uid:m.uid,to:[m.r,m.c]});}
// ---------- взаимодействие ----------
function interList(G,h){const d=heroDef(h.cls);const L=d.interact.slice();return L;}
function adj(h,r,c){return cheb(h.r,h.c,r,c)<=1;}
// все доступные взаимодействия текущего героя: [{id,name,targets:[{r,c,...}],why}]
function interOptions(G,h){
  const out=[],m=R(G),d=heroDef(h.cls),o=m.tpl.objective;
  if(!h||G.turn.inter||!G.turn.rolled)return out;
  // поднять павшего
  const downs=G.heroes.filter(x=>x.down&&x.inRoom&&adj(h,x.r,x.c));
  if(downs.length)out.push({id:'raise',name:'Поднять',targets:downs.map(x=>({r:x.r,c:x.c,i:x.i})),text:'Союзник встаёт с 5 HP; ты теряешь боевое действие.'});
  // цель комнаты
  if(!m.obj.done&&o.action==='channel'){const tg=[];m.cells.forEach((x,i)=>{const r=Math.floor(i/m.w),c=i%m.w;if(x.t===o.target&&adj(h,r,c)){
      if(o.target==='B'&&x.lit)return;if(o.target==='L'&&(x.pulled===m.round||x.jam===m.round))return;tg.push({r,c});}});
    if(tg.length)out.push({id:'obj',name:objVerb(o.target),targets:tg,text:objHint(G,h)});}
  // ловушка
  const traps=[];DIR8.concat([[0,0]]).forEach(([dr,dc])=>{const x=cell(G,h.r+dr,h.c+dc);if(x&&x.trap)traps.push({r:h.r+dr,c:h.c+dc});});
  if(traps.length)out.push({id:'disarm',name:'Обезвредить',targets:traps,text:d.disarm?'Сразу.':'2 хода подряд.'});
  // умения взаимодействия
  d.interact.forEach(s=>{const why=cdLeft(h,s.id)>0?`перезарядка ${cdLeft(h,s.id)}`:'';const tg=why?[]:interTargets(G,h,s.id);out.push({id:s.id,name:s.name,targets:tg,why:why||(tg.length?'':'нет цели'),text:s.text,skill:true});});
  // предметы
  h.items.forEach((it,k)=>{const def=itemDef(it);if(def.use!=='consume')return;const tg=itemTargets(G,h,it);out.push({id:'item:'+k,name:def.name,targets:tg,why:tg.length?'':'нет цели',text:def.text,item:it});});
  // торговля — только в безопасных комнатах
  if(m.key==='rest'&&G.gold>=B().potion_price)out.push({id:'trade',name:`Купить зелье (${B().potion_price} зол.)`,targets:[{r:h.r,c:h.c}],text:'Зелье: +5 HP.'});
  return out;}
function objVerb(t){return {A:'Обряд у алтаря',L:'Повернуть рычаг',R:'Разобрать завал',B:'Зажечь жаровню'}[t]||'Цель';}
function objHint(G,h){const o=R(G).tpl.objective;return o.roles.includes(h.cls)?'Твоя роль: сразу.':`Нужно ${o.turns_required} взаимодействия.`;}
function interTargets(G,h,id){const m=R(G),out=[];const s=heroDef(h.cls).interact.find(x=>x.id===id);
  const free=(r,c)=>inB(G,r,c)&&!blockMove(G,r,c)&&!heroAt(G,r,c)&&!monAt(G,r,c);
  if(id==='barrier'){DIR8.forEach(([dr,dc])=>{const r=h.r+dr,c=h.c+dc;if(free(r,c)&&!cell(G,r,c).circle===false||free(r,c))out.push({r,c});});}
  if(id==='intercept'||id==='taunt'||id==='trail'){if(id==='trail'&&(h.trail||G.node>=G.nodes.length-1))return out;out.push({r:h.r,c:h.c});}
  if(id==='heal'){G.heroes.forEach(x=>{if(alive(x)&&cheb(h.r,h.c,x.r,x.c)<=s.radius&&(x.hp<x.hpMax||x.cls==='berserk'))out.push({r:x.r,c:x.c,i:x.i});});}
  if(id==='potion'){if(h.potions>0)G.heroes.forEach(x=>{if(alive(x)&&adj(h,x.r,x.c)&&x.hp<x.hpMax)out.push({r:x.r,c:x.c,i:x.i});});}
  if(id==='rite'){const a=findT(G,'A');if(a&&adj(h,a[0],a[1])&&!m.obj.done&&m.tpl.objective.target==='A')out.push({r:a[0],c:a[1],k:'altar'});
    G.heroes.forEach(x=>{if(!x.inRoom||!adj(h,x.r,x.c))return;if(x.down&&h.riteRevive)out.push({r:x.r,c:x.c,i:x.i,k:'revive'});else if(alive(x)&&hasTag(x,'curse'))out.push({r:x.r,c:x.c,i:x.i,k:'uncurse'});});}
  if(id==='flask'){for(let r=h.r-3;r<=h.r+3;r++)for(let c=h.c-3;c<=h.c+3;c++){if(inB(G,r,c)&&!(r===h.r&&c===h.c)&&!blockMove(G,r,c)&&los(G,h.r,h.c,r,c,[h],true))out.push({r,c});}}
  if(id==='snare'){DIR8.forEach(([dr,dc])=>{const r=h.r+dr,c=h.c+dc;if(free(r,c)&&!cell(G,r,c).snare)out.push({r,c});});}
  if(id==='leap'){for(let r=h.r-s.len;r<=h.r+s.len;r++)for(let c=h.c-s.len;c<=h.c+s.len;c++){if(free(r,c)&&!(r===h.r&&c===h.c)&&los(G,h.r,h.c,r,c,[],true))out.push({r,c});}}
  return out;}
function itemTargets(G,h,it){const out=[];
  if(it==='potion')G.heroes.forEach(x=>{if(alive(x)&&adj(h,x.r,x.c)&&x.hp<x.hpMax)out.push({r:x.r,c:x.c,i:x.i});});
  if(it==='oil')return interTargets(G,h,'flask');
  if(it==='silk')liveMons(G).forEach(m=>{if(cheb(h.r,h.c,m.r,m.c)<=3&&los(G,h.r,h.c,m.r,m.c,[h,m]))out.push({r:m.r,c:m.c,uid:m.uid});});
  return out;}
function lineFrom(G,h,r,c,n){const dr=Math.sign(r-h.r),dc=Math.sign(c-h.c),out=[[r,c]];for(let k=1;k<n;k++){const rr=r+dr*k,cc=c+dc*k;if(!inB(G,rr,cc)||blockMove(G,rr,cc))break;out.push([rr,cc]);}return out;}
function doInter(G,id,r,c,extra){
  const h=curHero(G);if(!h)return false;const opt=interOptions(G,h).find(o=>o.id===id);if(!opt||opt.why)return false;
  const t=opt.targets.find(p=>p.r===r&&p.c===c);if(!t)return false;
  const m=R(G),d=heroDef(h.cls),s=d.interact.find(x=>x.id===id),b=B();
  G.turn.inter=true;if(s&&s.cd)h.cd[id]=s.cd;ev(G,{k:'inter',i:h.i,id,r,c});
  if(id==='raise'){const x=G.heroes[t.i];x.down=false;x.hp=b.rise_hp;G.turn.combat=true;log(G,`${h.name} поднимает ${x.name} (5 HP) и теряет боевое действие.`);ev(G,{k:'rise',i:x.i});}
  else if(id==='obj'){const x=cell(G,r,c),o=m.tpl.objective;const step=o.roles.includes(h.cls)?o.turns_required:1;x.prog=Math.min(o.turns_required,(x.prog||0)+step);
    if(o.target==='L'){if(x.prog>=o.turns_required){x.pulled=m.round;x.prog=o.same_round?0:x.prog;log(G,`${h.name} поворачивает рычаг.`);}else log(G,`${h.name} налегает на рычаг (${x.prog}/${o.turns_required}).`);}
    else if(o.target==='R'){if(x.prog>=o.turns_required){x.t='.';log(G,`${h.name} разбирает завал.`);}else log(G,`${h.name} разбирает завал (${x.prog}/${o.turns_required}).`);}
    else if(o.target==='B'){x.lit=true;log(G,`${h.name} зажигает жаровню.`);}
    else if(o.target==='A'){if(x.prog>=o.turns_required){log(G,`${h.name} завершает обряд — алтарь погас.`);}else log(G,`${h.name} читает обряд у алтаря (${x.prog}/${o.turns_required}).`);}
    checkObjective(G);}
  else if(id==='disarm'){const x=cell(G,r,c);if(d.disarm){x.trap=false;log(G,`${h.name} обезвреживает ловушку.`);}
    else{if(x.dis&&x.dis.i===h.i&&x.dis.round===m.round-1){x.trap=false;x.dis=null;log(G,`${h.name} обезвреживает ловушку (2-й ход).`);}else{x.dis={i:h.i,round:m.round};log(G,`${h.name} возится с ловушкой (1/2) — нужен ещё ход подряд.`);}}}
  else if(id==='barrier'){const dr=r-h.r,dc=c-h.c;const cand=[[r+dc,c-dr],[r-dc,c+dr],[r+dr,c+dc]];cell(G,r,c).barrier=s.rounds+1;let k=1;
    for(const [rr,cc] of cand){if(k>=s.len)break;if(inB(G,rr,cc)&&!blockMove(G,rr,cc)&&!heroAt(G,rr,cc)&&!monAt(G,rr,cc)){cell(G,rr,cc).barrier=s.rounds+1;k++;}}
    log(G,`${h.name} ставит Барьер на ${s.rounds} раунда.`);}
  else if(id==='intercept'){h.intercept=true;log(G,`${h.name}: Перехват — примет следующую атаку по союзнику рядом.`);}
  else if(id==='taunt'){h.taunt=true;let n=0;liveMons(G).forEach(mm=>{if(cheb(mm.r,mm.c,h.r,h.c)<=s.radius&&mm.intent&&mm.intent.type==='attack'){mm.intent.target=h.i;n++;}});log(G,`${h.name}: Вызов! Враги рядом (${n}) целят в него.`);ev(G,{k:'intents'});}
  else if(id==='heal'){const x=G.heroes[t.i];if(x.cls==='berserk'){x.tags.shield=b.shield;log(G,`${h.name} лечит Берсерка — тот получает только Щит.`);}else{const was=x.hp;x.hp=Math.min(x.hpMax,x.hp+s.heal);log(G,`${h.name} исцеляет ${x.name}: +${x.hp-was} HP.`);ev(G,{k:'heal',i:x.i,n:x.hp-was});}noise(G,s.noise||1,'исцеление');}
  else if(id==='potion'){const x=G.heroes[t.i];h.potions--;const was=x.hp;x.hp=Math.min(x.hpMax,x.hp+s.heal);log(G,`${h.name} даёт зелье ${x.name}: +${x.hp-was} HP (осталось ${h.potions}).`);ev(G,{k:'heal',i:x.i,n:x.hp-was});}
  else if(id==='rite'){if(t.k==='altar'){cell(G,r,c).prog=m.tpl.objective.turns_required;log(G,`${h.name} проводит Обряд — алтарь погас.`);checkObjective(G);}
    else if(t.k==='revive'){const x=G.heroes[t.i];x.down=false;x.hp=b.rise_hp;h.riteRevive=false;log(G,`${h.name} Обрядом поднимает ${x.name} (раз за этаж, без потери атаки).`);ev(G,{k:'rise',i:x.i});}
    else {const x=G.heroes[t.i];x.tags.curse=0;log(G,`${h.name} снимает проклятие с ${x.name}.`);}}
  else if(id==='flask'||(id.startsWith('item:')&&opt.item==='oil')){const kind=id==='flask'?(extra||'oil'):'oil';const L=lineFrom(G,h,r,c,3);
    L.forEach(([rr,cc])=>{const x=cell(G,rr,cc);x[kind]=s?s.rounds:3;if(kind==='acid'){const mm=monAt(G,rr,cc);if(mm)mm.tags.shield=0;}});
    if(id.startsWith('item:'))h.items.splice(+id.slice(5),1);
    log(G,`${h.name}: ${({oil:'Масло',poison:'Яд',acid:'Кислота'})[kind]} на ${L.length} клетки.`);}
  else if(id==='snare'){cell(G,r,c).snare=true;log(G,`${h.name} ставит капкан.`);}
  else if(id==='trail'){h.trail=true;G.trailInfo=trailText(G);log(G,`${h.name} разведал тропу: ${G.trailInfo}`);ev(G,{k:'trail',t:G.trailInfo});}
  else if(id==='leap'){const fr=[h.r,h.c];h.r=r;h.c=c;ev(G,{k:'move',i:h.i,from:fr,to:[r,c],leap:true});log(G,`${h.name} прыгает.`);}
  else if(id.startsWith('item:')){const it=opt.item;h.items.splice(+id.slice(5),1);
    if(it==='potion'){const x=G.heroes[t.i];const was=x.hp;x.hp=Math.min(x.hpMax,x.hp+b.potion_heal);log(G,`${h.name}: зелье, +${x.hp-was} HP ${x.name}.`);}
    if(it==='silk'){const mm=monAt(G,r,c);mm.tags.web=2;mm.tags.rooted=2;log(G,`${h.name}: паучий шёлк — ${monDef(mm.id).name} в паутине.`);}}
  else if(id==='trade'){G.gold-=b.potion_price;h.items.push('potion');log(G,`${h.name} покупает зелье.`);}
  return true;}
function trailText(G){const k=nodeRoomKey(G,G.node+1)||(G.nodes[G.node+1]==='specialA'?null:null);
  if(G.nodes[G.node+1]==='specialA'){return 'дальше развилка: '+G.forkChoices.map(x=>D().rooms[x].name).join(' или ');}
  const t=D().rooms[k];if(!t)return 'дальше ничего';const en=t.enemies.map(e=>monDef(e.type).name+' ×'+e.count).join(', ');return `${t.name}: ${en||'без врагов'}. ${t.threat||''}`;}
// ---------- цель комнаты ----------
function checkObjective(G){const m=R(G),o=m.tpl.objective;if(m.obj.done)return;
  if(o.action==='kill_all'&&!liveMons(G).length)completeObj(G,'main');
  if(o.action==='channel'){const T=m.cells.filter(x=>x.t===o.target||(o.target==='R'&&false));
    if(o.target==='A'){const a=findT(G,'A');if(a&&cell(G,a[0],a[1]).prog>=o.turns_required)completeObj(G,'main');}
    if(o.target==='R'&&!m.cells.some(x=>x.t==='R'))completeObj(G,'main');
    if(o.target==='B'&&m.braziers.every(b=>cell(G,b[0],b[1]).lit))completeObj(G,'main');
    if(o.target==='L'&&m.levers.every(l=>cell(G,l[0],l[1]).pulled===m.round||(!o.same_round&&cell(G,l[0],l[1]).prog>=o.turns_required)))completeObj(G,'main');}
  if(m.tpl.fallback&&m.tpl.fallback.id==='kill'&&!liveMons(G).length&&!m.obj.done)completeObj(G,'fallback');}
function completeObj(G,via){const m=R(G);if(m.obj.done)return;m.obj.done=true;m.obj.via=via;const o=m.tpl.objective;
  if(via==='fallback')G.stats.fallbacks++;
  log(G,via==='main'?`Цель выполнена: ${m.tpl.name}.`:`Цель закрыта запасным решением (${m.tpl.fallback.cost})`);ev(G,{k:'obj',via});
  removeCards(G,o.id);
  if(o.target==='L'||m.key==='split'){m.cells.forEach(x=>{if(x.t==='g'){x.t='.';x.hp=0;}});log(G,'Ворота открылись.');}
  if(m.key==='flood'&&via==='main')log(G,'Шлюзы закрыты — вода больше не поднимается.');}
// ---------- фаза монстров ----------
function nearestHero(G,m){const H=liveHeroes(G);if(!H.length)return null;
  return H.slice().sort((a,b)=>cheb(m.r,m.c,a.r,a.c)-cheb(m.r,m.c,b.r,b.c)||a.hp-b.hp||a.i-b.i)[0];}
function pickIntent(G,m){const d=monDef(m.id);
  let type=d.pattern[m.pat%d.pattern.length];m.pat++;
  if(m.hunter)type='attack';
  const taunter=G.heroes.find(h=>alive(h)&&h.taunt&&cheb(h.r,h.c,m.r,m.c)<=heroDef('warrior').interact[0].radius);
  let tgt=taunter||nearestHero(G,m);
  if(type==='special'){
    if(d.id==='cultist'){const al=liveMons(G).filter(x=>x!==m&&cheb(x.r,x.c,m.r,m.c)<=3&&x.hp<x.hpMax);if(!al.length)type='attack';}
    if(d.id==='spider'){if(!tgt||cheb(tgt.r,tgt.c,m.r,m.c)>3+d.move)type='attack';}
  }
  if(type==='attack'&&tgt&&!taunter&&cheb(tgt.r,tgt.c,m.r,m.c)>d.move+d.range+1&&!m.hunter)type='shift';
  m.intent={type,target:tgt?tgt.i:-1,dmg:type==='attack'?monDmgBase(G,m):(d.id==='void'&&type==='special'?3:0)};
  if(type==='defend')m.intent.dmg=0;}
function monReach(G,m){const d=monDef(m.id);let mv=d.move+(m.rage>0?2:0);if(hasTag(m,'slow'))mv=Math.max(0,mv-1);if(hasTag(m,'rooted'))mv=0;return reach(G,m,mv);}
function canHit(G,m,r,c,h){const d=monDef(m.id);const dd=cheb(r,c,h.r,h.c);if(dd>d.range)return false;
  const ex=[m,h];const mr=m.r,mc=m.c;m.r=r;m.c=c;const ok=canSee(G,r,c,h.r,h.c,ex);m.r=mr;m.c=mc;return ok;}
function moveMonTo(G,m,p){if(p.r===m.r&&p.c===m.c)return;const fr=[m.r,m.c];const d=monDef(m.id);let path=null;try{path=pathOf(reach(G,m,40),p.r,p.c);}catch(x){}
  if(d.id==='slime'){cell(G,m.r,m.c).acid=3;}
  m.r=p.r;m.c=p.c;ev(G,{k:'move',uid:m.uid,from:fr,to:[p.r,p.c],path});
  const x=cell(G,p.r,p.c);if(x.snare){x.snare=false;m.tags.rooted=1;dmgMon(G,m,2,{raw:true});log(G,`${d.name} попадает в капкан!`);}
  if(d.id==='imp'&&x.oil>0){x.fire=2;x.oil=0;}}
function approach(G,m,h,keepRange){const P=monReach(G,m);const d=monDef(m.id);
  // клетка, откуда можно ударить; лучник держит дистанцию
  const hits=P.filter(p=>canHit(G,m,p.r,p.c,h));
  if(hits.length){hits.sort((a,b)=>{const pa=d.range>1&&cheb(a.r,a.c,h.r,h.c)<=1?1:0,pb=d.range>1&&cheb(b.r,b.c,h.r,h.c)<=1?1:0;return pa-pb||a.d-b.d;});moveMonTo(G,m,hits[0]);return true;}
  P.sort((a,b)=>cheb(a.r,a.c,h.r,h.c)-cheb(b.r,b.c,h.r,h.c)||a.d-b.d);if(P[0])moveMonTo(G,m,P[0]);return false;}
function monHit(G,m,h,dmg){let tgt=h;const d=monDef(m.id);
  // Перехват Стража
  if(tgt.cls!=='guardian'){const g=G.heroes.find(x=>alive(x)&&x.intercept&&x.cls==='guardian'&&cheb(x.r,x.c,tgt.r,tgt.c)<=2);if(g){g.intercept=false;log(G,`${g.name} перехватывает удар по ${tgt.name}.`);tgt=g;}}
  let v=dmg;
  if(d.id==='rat'&&liveMons(G).some(x=>x!==m&&cheb(x.r,x.c,tgt.r,tgt.c)<=1))v+=1;
  if(hasTag(tgt,'curse'))v+=B().curse;
  if(hasTag(tgt,'mark'))v+=0;
  if(d.range>1&&cheb(m.r,m.c,tgt.r,tgt.c)<=1)v-=B().adjacent_ranged_pen;
  if(tgt.riposte){v-=2;tgt.riposte=false;dmgMon(G,m,2,{raw:true});log(G,`${tgt.name}: Щит-ответ — −2 урона и 2 урона в ответ.`);}
  v=Math.max(0,v);
  const dealt=dmgHero(G,tgt,v,d.name);
  if(d.id==='vampire'&&dealt>0&&m.hp>0){m.hp=Math.min(m.hpMax,m.hp+dealt);}
  log(G,`${d.name} бьёт ${tgt.name}: ${dealt} урона.`);ev(G,{k:'atk',uid:m.uid,i:tgt.i});return dealt;}
function monsterStep(G){
  if(G.phase!=='monsters'||G.over)return false;
  while(G.mq.length){const uid=G.mq.shift();const m=R(G).mons.find(x=>x.uid===uid);if(!m||m.hp<=0)continue;actMon(G,m);
    if(hasTag(m,'rooted'))m.tags.rooted=Math.max(0,m.tags.rooted-1);if(hasTag(m,'slow'))m.tags.slow=0;
    if(m.rage>0)m.rage--;return true;}
  villainyPhase(G);return false;}
function actMon(G,m){const d=monDef(m.id),it=m.intent||{type:'shift'};let h=G.heroes[it.target];
  ev(G,{k:'mact',uid:m.uid,type:it.type});
  if(it.type==='defend'){m.tags.shield=B().shield;log(G,`${d.name} защищается (Щит 2).`);return;}
  if(it.type==='shift'){const t=nearestHero(G,m);if(t)approach(G,m,t);return;}
  if(it.type==='special'){
    if(d.id==='spider'){if(!alive(h))h=nearestHero(G,m);if(!h)return;if(cheb(m.r,m.c,h.r,h.c)>3)approach(G,m,h);
      if(cheb(m.r,m.c,h.r,h.c)<=3&&los(G,m.r,m.c,h.r,h.c,[m,h])){h.tags.web=1;h.tags.rooted=1;log(G,`${d.name} опутывает ${h.name} паутиной: обездвижен на ход.`);ev(G,{k:'web',i:h.i});}return;}
    if(d.id==='cultist'){const al=liveMons(G).filter(x=>x!==m&&cheb(x.r,x.c,m.r,m.c)<=3).sort((a,b)=>a.hp/a.hpMax-b.hp/b.hpMax)[0];if(al){al.hp=Math.min(al.hpMax,al.hp+3);al.tags.shield=B().shield;log(G,`${d.name}: Тёмная молитва — ${monDef(al.id).name} +3 HP и Щит.`);}return;}
    if(d.id==='void'){const t=nearestHero(G,m);if(t&&cheb(m.r,m.c,t.r,t.c)>2)approach(G,m,t);let n=0;liveHeroes(G).forEach(x=>{if(cheb(x.r,x.c,m.r,m.c)<=2){dmgHero(G,x,3+(hasTag(x,'curse')?1:0),'Волна пустоты');n++;}});log(G,`${d.name}: Волна пустоты задела ${n}.`);ev(G,{k:'wave',uid:m.uid});return;}
    return;}
  // атака: цель — та, что на иконке; ушла — идёт к ней и бьёт, только если дошёл
  if(!alive(h)){const t=nearestHero(G,m);if(t)approach(G,m,t);log(G,`${d.name} теряет цель.`);return;}
  if(!canHit(G,m,m.r,m.c,h))approach(G,m,h);
  if(canHit(G,m,m.r,m.c,h))monHit(G,m,h,monDmgBase(G,m));else log(G,`${d.name} не дотянулся до ${h.name}.`);}
// ---------- фаза злодеяния ----------
function villainyPhase(G){const m=R(G);G.phase='villainy';
  m.cur.forEach(c=>{resolveCard(G,c);m.discard.push(c.cancelled?c.cancelled:c.id);});
  m.cur=[];if(!G.over)endRound(G);}
function spawnAt(G,id,p){const q=freeNear(G,p);if(!q)return null;const mm=mkMon(G,id,q[0],q[1]);ev(G,{k:'spawn',uid:mm.uid});return mm;}
function freeNear(G,p){if(!p)return null;const ok=(r,c)=>inB(G,r,c)&&!blockMove(G,r,c)&&!heroAt(G,r,c)&&!monAt(G,r,c);if(ok(p[0],p[1]))return p;
  for(let rad=1;rad<4;rad++)for(let dr=-rad;dr<=rad;dr++)for(let dc=-rad;dc<=rad;dc++){if(ok(p[0]+dr,p[1]+dc))return [p[0]+dr,p[1]+dc];}return null;}
function resolveCard(G,card){const m=R(G),d=cardDef(card.id);if(card.id==='calm'){if(card.cancelled)log(G,`Злодеяние «${cardDef(card.cancelled).name}» отменено выполненной целью.`);else log(G,'Злодеяние: Затишье.');return;}
  log(G,`Злодеяние: ${d.name}. ${d.effect}`);ev(G,{k:'card',id:card.id,cells:card.cells});
  const unitsOn=cells=>cells.map(([r,c])=>heroAt(G,r,c)&&!heroAt(G,r,c).down?{h:heroAt(G,r,c)}:monAt(G,r,c)?{m:monAt(G,r,c)}:null).filter(Boolean);
  switch(card.id){
    case 'draft':m.cells.forEach(x=>{x.oil=0;x.fire=0;x.poison=0;});break;
    case 'reinforce':{const p=card.cells[0]||m.rCell;if(p&&heroAt(G,p[0],p[1])&&!heroAt(G,p[0],p[1]).down){log(G,'Герой держит клетку прорыва — подкрепление не вышло.');break;}spawnAt(G,m.tpl.reinforce||'rat',p||m.door);break;}
    case 'circle_wave':m.wave=2;break;
    case 'empower':{const mm=m.mons.find(x=>x.uid===card.mon&&x.hp>0);if(mm){mm.tags.shield=B().shield;mm.emp=2;}break;}
    case 'collapse':case 'collapse_roof':unitsOn(card.cells).forEach(u=>u.h?dmgHero(G,u.h,3,'обвал'):dmgMon(G,u.m,3,{raw:true}));break;
    case 'fire':card.cells.forEach(([r,c])=>{const x=cell(G,r,c);x.fire=3;x.oil=0;});break;
    case 'dark':m.darkRound=m.round+1;break;
    case 'curse':{const H=liveHeroes(G).sort((a,b)=>b.hp-a.hp);if(H[0]){addTag(H[0],'curse',3);log(G,`${H[0].name} проклят на 2 раунда.`);}break;}
    case 'abduct':liveHeroes(G).forEach(h=>{if(!liveHeroes(G).some(x=>x!==h&&cheb(x.r,x.c,h.r,h.c)<=2)){dmgHero(G,h,2,'похищение');if(alive(h)){h.tags.web=1;h.tags.rooted=1;}log(G,`Тени хватают ${h.name}: 2 урона и Паутина.`);}});break;
    case 'altar_pulse':{const a=findT(G,'A');if(a){liveMons(G).forEach(x=>{if(cheb(x.r,x.c,a[0],a[1])<=3)x.hp=Math.min(x.hpMax,x.hp+3);});spawnAt(G,'skeleton',[a[0]+1,a[1]]);}break;}
    case 'altar_curse':{const a=findT(G,'A');if(a)liveHeroes(G).forEach(h=>{if(cheb(h.r,h.c,a[0],a[1])<=1){addTag(h,'curse',3);log(G,`${h.name} проклят скверной.`);}});break;}
    case 'flood_surge':m.waterRows=Math.min(4,m.waterRows+1);applyWater(G);break;
    case 'dark_wind':{const p=card.cells[0];if(p){const x=cell(G,p[0],p[1]);if(x.lit&&!liveHeroes(G).some(h=>adj(h,p[0],p[1]))){x.lit=false;log(G,'Жаровня погасла.');}}break;}
    case 'split_lock':{const p=card.cells[0];if(p)cell(G,p[0],p[1]).jam=m.round+1;break;}
    case 'boss_rage':{const b=liveMons(G).find(x=>monDef(x.id).kind==='boss');if(b)b.rage=2;break;}
    case 'boss_shadow':{const p=card.cells[0];if(p&&cell(G,p[0],p[1]).t==='K')spawnAt(G,'skeleton',p);break;}
  }}
function applyWater(G){const m=R(G);for(let k=0;k<m.waterRows;k++){const r=m.h-1-k;for(let c=0;c<m.w;c++){const x=cell(G,r,c);if(!blockMove(G,r,c)||x.t==='L')x.water=true;}}}
// ---------- конец раунда ----------
function endRound(G){const m=R(G),b=B(),tpl=m.tpl;G.phase='end';
  // тики: огонь, яд, вода, кислота
  const units=[...liveHeroes(G).map(h=>({h})),...liveMons(G).map(x=>({m:x}))];
  units.forEach(u=>{const x=u.h||u.m,cl=cell(G,x.r,x.c);let n=0;const why=[];
    if(cl.fire>0){n+=2;why.push('огонь');}
    if(hasTag(x,'burn')){n+=1;why.push('горит');}
    if(cl.poison>0){addTag(x,'poison',2);}
    if(hasTag(x,'poison')){n+=1;why.push('яд');}
    if(cl.acid>0){x.tags.shield=0;n+=1;why.push('кислота');}
    if(cl.water){addTag(x,'wet',2);if(tpl.modifiers.includes('flood')){n+=1;why.push('ледяная вода');}}
    if(n>0){if(u.h)dmgHero(G,x,n,why.join('+'));else dmgMon(G,x,n,{raw:true});}});
  if(G.over)return;
  // особенности комнат
  if(tpl.modifiers.includes('altar_aura')&&!m.obj.done){const a=findT(G,'A');if(a)liveMons(G).forEach(x=>{if(cheb(x.r,x.c,a[0],a[1])<=2)x.tags.shield=b.shield;});}
  if(tpl.modifiers.includes('flood')){if(!m.obj.done&&m.round>=2){m.waterRows=Math.min(4,m.waterRows+1);applyWater(G);}
    if(!m.obj.done&&m.round>=tpl.fallback.round){m.cells.forEach(x=>x.water=false);m.waterRows=0;log(G,'Вода ушла сама — запасное решение «переждать».');completeObj(G,'fallback');}}
  if(tpl.modifiers.includes('troll')){}
  liveMons(G).forEach(x=>{if(x.id==='troll'&&!hasTag(x,'burn')&&!hasTag(x,'poison'))x.hp=Math.min(x.hpMax,x.hp+2);});
  if(tpl.objective.action==='hold'&&!m.obj.done){const inC=(r,c)=>cell(G,r,c).circle;const hh=liveHeroes(G).some(h=>inC(h.r,h.c)),mm=liveMons(G).some(x=>inC(x.r,x.c));
    if(hh){m.obj.prog++;log(G,`Круг удержан: ${m.obj.prog}/${tpl.objective.turns_required}.`);if(m.obj.prog>=tpl.objective.turns_required)completeObj(G,'main');}
    else log(G,'Круг пуст — раунд не засчитан.');}
  if(tpl.modifiers.includes('portal')&&!m.obj.done){const p=findT(G,'P');if(p){const n=m.wave||1;for(let i=0;i<n;i++){if(liveMons(G).filter(x=>x.id==='imp').length>=B().portal_max)break;spawnAt(G,'imp',[p[0]+1,p[1]]);}}m.wave=0;}
  if(tpl.modifiers.includes('crystals')){const bs=liveMons(G).find(x=>monDef(x.id).kind==='boss');if(bs&&m.cells.some(x=>x.t==='K'))bs.tags.shield=b.shield;}
  if(tpl.objective.action==='channel'&&tpl.objective.same_round&&!m.obj.done){checkObjective(G);if(!m.obj.done)m.levers.forEach(l=>{const x=cell(G,l[0],l[1]);if(x.pulled===m.round){x.pulled=-1;}});}
  // перезарядки −1, метки и клетки по таймеру
  G.heroes.forEach(h=>{for(const k in h.cd)if(h.cd[k]>0)h.cd[k]--;['mark','curse','burn','poison','wet'].forEach(k=>{if(h.tags[k]>0)h.tags[k]--;});});
  liveMons(G).forEach(x=>{['mark','curse','burn','poison','wet','web'].forEach(k=>{if(x.tags[k]>0)x.tags[k]--;});if(x.emp>0)x.emp--;});
  m.cells.forEach(x=>{['oil','fire','poison','acid','barrier'].forEach(k=>{if(x[k]>0)x[k]--;});});
  // часы: +1 за раунд
  addThreat(G,1,'раунд');
  if(G.over)return;
  m.round++;G.round++;startRound(G);}
// ---------- выход из комнаты ----------
function exitOptions(G,h){const m=R(G);if(!h||!alive(h))return [];const out=[];const x=cell(G,h.r,h.c);
  if(x.t==='D'||x.t==='1'||x.t==='2')out.push({via:x.t,done:m.obj.done});
  if(x.t==='X'&&!m.obj.done)out.push({via:'X',done:false,fallback:true});
  return out;}
function exitRoom(G,via){const h=curHero(G);if(!h)return false;const opt=exitOptions(G,h).find(o=>o.via===via);if(!opt)return false;
  const m=R(G),b=B(),tpl=m.tpl;
  if(via==='X'){liveHeroes(G).forEach(x=>dmgHero(G,x,tpl.fallback.dmg,'щель'));completeObj(G,'fallback');if(G.over)return true;}
  const rec={key:m.key,rounds:m.round,via:m.obj.done?m.obj.via:'fail',threatIn:null,threatOut:null};
  if(tpl.kind!=='safe'){
    if(m.obj.done){const was=G.threat;G.threat=Math.floor(G.threat/2);ev(G,{k:'threat',from:was,to:G.threat,why:'цель выполнена — часы пополам'});log(G,`Цель выполнена: часы угрозы ${was} → ${G.threat}.`);giveReward(G,tpl.reward);}
    else{addThreat(G,tpl.fail.threat||1,'провал цели');const was=G.threat;G.threat=Math.max(0,G.threat+b.exit_fail);ev(G,{k:'threat',from:was,to:G.threat,why:'выход после провала −2'});log(G,`Цель провалена: +1, затем −2 (часы ${G.threat}). ${tpl.fail.other||''}`);
      if(m.key==='altar')G.carry={curse:2};if(m.key==='flood')G.carry={wet:2};}
  }
  // павшие встают сами, но часы +self_rise_threat
  G.heroes.forEach(x=>{if(x.down){x.down=false;x.hp=b.rise_hp;addThreat(G,b.self_rise_threat,'павший встал сам');log(G,`${x.name} встаёт сам (5 HP), часы +${b.self_rise_threat}.`);}});
  rec.threatOut=G.threat;G.stats.rooms.push(rec);
  // следующий узел
  if(G.nodes[G.node]==='fork'){const pick=via==='2'?1:0;G.specialA=G.forkChoices[pick];const other=G.forkChoices[1-pick];if(G.specialB===G.specialA)G.specialB=other;}
  if(G.nodes[G.node+1]==='specialA'&&!G.specialA)G.specialA=G.forkChoices[0];
  G.node++;
  if(G.node>=G.nodes.length){G.over='win';G.phase='over';return true;}
  loadRoom(G,nodeRoomKey(G,G.node));return true;}
function giveReward(G,rw){if(!rw||!rw.pool)return;const p=D().reward_pools[rw.pool];if(!p)return;G.gold+=p.gold||0;
  const got=[];for(let i=0;i<(rw.count||0);i++){const it=p.items[Math.floor(rnd(G)*p.items.length)];if(!it)continue;const h=G.heroes.slice().sort((a,b)=>a.items.length-b.items.length||a.i-b.i)[0];h.items.push(it);got.push(`${itemDef(it).name} → ${h.name}`);}
  log(G,`Награда: ${p.gold||0} золота${got.length?'; '+got.join(', '):''}.`);ev(G,{k:'reward',got,gold:p.gold});}
function endTurn(G){const h=curHero(G);if(!h)return false;
  if(hasTag(h,'rooted'))h.tags.rooted=0;if(h.tags.web)h.tags.web=0;if(hasTag(h,'slow'))h.tags.slow=0;
  G.turn.od=0;ev(G,{k:'endturn',i:h.i});nextHero(G);return true;}
// полный прогон фаз монстров/злодеяния (для тестов и ИИ без анимации)
function runMonsters(G){let n=0;while(G.phase==='monsters'&&n<200){monsterStep(G);n++;}}
return {newRun,loadRoom,roll,useToken,reach,move,combatList,combatTargets,canCombat,doCombat,interOptions,doInter,exitOptions,exitRoom,endTurn,monsterStep,runMonsters,
  curHero,cell,heroAt,monAt,liveHeroes,liveMons,alive,monDef,cardDef,heroDef,itemDef,los,canSee,isDark,lit,cheb,areaCells,addThreat,noise,drawCard,startRound,endRound,checkObjective,completeObj,nodeRoomKey,cdLeft,rageOf,monDmgBase,
  blockMove,blockLos,inB,findT,DIR8,rnd,smashable,trailText,resolveCard,villainyPhase,pickIntent,heroHit,dmgHero,dmgMon,restRoom,mkMon};
})();

// ===================== ИИ героев «Времени тьмы» (союзники-компьютеры и автотесты) =====================
const DKAI=(function(E){
const D=()=>(typeof window!=='undefined'?window:globalThis).DARK_DATA;
const cheb=E.cheb;
// расстояние по полу без учёта фигур (BFS от набора клеток)
function distMap(G,goals,opt){opt=opt||{};const m=G.room,dist=new Int16Array(m.w*m.h).fill(999),q=[];
  goals.forEach(([r,c])=>{dist[r*m.w+c]=0;q.push([r,c]);});
  while(q.length){const [r,c]=q.shift(),d=dist[r*m.w+c];
    for(const [dr,dc] of E.DIR8){const nr=r+dr,nc=c+dc;if(!E.inB(G,nr,nc))continue;if(E.blockMove(G,nr,nc))continue;
      if(dr&&dc&&(E.blockMove(G,r,nc)||E.blockMove(G,nr,c)))continue;const k=nr*m.w+nc;if(dist[k]<=d+1)continue;dist[k]=d+1;q.push([nr,nc]);}}
  return (r,c)=>dist[r*m.w+c];}
function adjCells(G,r,c){const out=[];E.DIR8.forEach(([dr,dc])=>{const rr=r+dr,cc=c+dc;if(E.inB(G,rr,cc)&&!E.blockMove(G,rr,cc))out.push([rr,cc]);});return out;}
function cellsOf(G,t,f){const m=G.room,out=[];m.cells.forEach((x,i)=>{if(x.t===t&&(!f||f(x)))out.push([Math.floor(i/m.w),i%m.w]);});return out;}
// кто чем занят в цели комнаты
function assign(G){const m=G.room,o=m.tpl.objective,H=E.liveHeroes(G),job=new Map();if(m.obj.done)return job;
  if(o.action==='channel'){
    let T=cellsOf(G,o.target,x=>!(o.target==='B'&&x.lit));
    if(o.target==='A'){const seer=H.find(h=>h.cls==='seer');if(seer){job.set(seer.i,T);return job;}}
    const used=new Set();const per=o.target==='A'?2:1;
    const order=T.map(t=>({t,dm:distMap(G,adjCells(G,t[0],t[1]))}));
    for(let pass=0;pass<per;pass++)order.forEach(({t,dm})=>{let best=null,bv=1e9;H.forEach(h=>{if(used.has(h.i))return;const d=dm(h.r,h.c)-(o.roles.includes(h.cls)?3:0);if(d<bv&&d<500){bv=d;best=h;}});if(best){used.add(best.i);job.set(best.i,[t]);}});
  }
  if(o.action==='hold'){const C=cellsOf(G,'.',x=>x.circle);H.slice().sort((a,b)=>(b.hpMax+(o.roles.includes(b.cls)?10:0))-(a.hpMax+(o.roles.includes(a.cls)?10:0))).slice(0,Math.min(2,H.length)).forEach(h=>job.set(h.i,C));}
  return job;}
function fallbackMode(G){const m=G.room,fb=m.tpl.fallback||{};if(m.obj.done)return null;
  const H=E.liveHeroes(G);
  if(fb.id==='smash'){if(m.key==='split'&&(H.length<2||m.round>=5))return 'smash';if(m.key==='altar'&&m.round>=6)return 'smash';if(m.key==='circle'&&m.round>=6)return 'smash';if(m.key==='altar'&&!H.some(h=>h.cls==='seer')&&m.round>=3)return 'smash';}
  if(fb.id==='crack'&&m.round>=6&&H.every(h=>h.hp>4))return 'crack';
  return null;}
// оценка урона без изменения состояния
function predict(G,h,m,base,o){o=o||{};let v=base;const B=D().balance;
  if((m.tags.mark||0)>0)v+=B.mark;if((m.tags.curse||0)>0)v+=B.curse;if(!o.noRage)v+=E.rageOf(G,h);if((h.tags.curse||0)>0)v-=B.curse;
  if(o.ranged&&cheb(h.r,h.c,m.r,m.c)<=1)v-=1;if(!o.pierce)v-=Math.min(m.tags.shield||0,2);return Math.max(0,Math.min(m.hp,v));}
function monThreat(G,m){const d=E.monDef(m.id);return d.damage+(d.kind==='boss'?4:d.kind==='elite'?2:0);}
function combatValue(G,h,s,t){const d=E.heroDef(h.cls),ranged=(s.range||d.atk.range)>1,fb=fallbackMode(G);
  if(t.obj){const x=E.cell(G,t.r,t.c);if(x.t==='K')return 4*Math.min(x.hp,s.dmg||d.atk.dmg)+(x.hp<=(s.dmg||d.atk.dmg)?10:0);return fb==='smash'?2*(s.dmg||d.atk.dmg):0.3;}
  if(t.area){let v=0;t.area.forEach(([r,c])=>{const m=E.monAt(G,r,c);if(m){const dl=predict(G,h,m,s.dmg,{noRage:true});v+=dl+(dl>=m.hp?6+monThreat(G,m):0);if(s.id==='ice'&&(m.tags.wet||0)>0)v+=3;}
    const x=E.cell(G,r,c);if((s.id==='fire'||s.id==='bomb')&&x.t==='B'&&!x.lit)v+=12;if(!m&&E.smashable(G,r,c))v+=fb==='smash'||x.t==='K'?2*s.dmg:0.2;});if(s.id==='bomb')v-=1.5;return v;}
  const m=E.monAt(G,t.r,t.c);if(!m)return 0;
  if(s.id==='hex')return m.hp>4?2+E.monDmgBase(G,m)*.8:0.5;
  let base=s.dmg!=null?s.dmg:d.atk.dmg;
  if(s.id==='ambush'){const seen=E.canSee(G,m.r,m.c,h.r,h.c,[m,h]);if(!((m.tags.rooted||0)>0||!seen))base=d.atk.dmg;}
  if(s.id==='blood'&&h.hp<=8)return -5;
  let dl=predict(G,h,m,base,{ranged,pierce:s.id==='pierce'});
  let v=dl+(dl>=m.hp?6+monThreat(G,m):0);
  if(s.id!=='pierce'&&(m.tags.shield||0)>0)v+=Math.min(2,m.tags.shield,base)*0.8;   // снять щит — тоже польза для следующих
  if(m.intent&&m.intent.type==='attack')v+=0.3*dl;
  if(s.id==='mark'&&dl<m.hp)v+=1.5;
  if(s.id==='bolt'){const ch=E.liveMons(G).filter(x=>x!==m&&cheb(x.r,x.c,m.r,m.c)===1)[0];if(ch)v+=Math.min(ch.hp,s.chain+((m.tags.wet||ch.tags.wet)?2:0));}
  if(s.id==='blood')v-=2;
  return v;}
function bestCombat(G,h){let best=null;
  E.combatList(G,h).forEach(s=>{if(E.cdLeft(h,s.id)>0)return;
    if(s.id==='riposte'){const n=E.liveMons(G).filter(m=>m.intent&&m.intent.type==='attack'&&m.intent.target===h.i).length;const v=n?3.5*n:0.2;if(!best||v>best.v)best={s,t:{r:h.r,c:h.c},v};return;}
    E.combatTargets(G,h,s.id).forEach(t=>{const v=combatValue(G,h,s,t);if(!best||v>best.v)best={s,t,v};});});
  return best;}
function danger(G,h,r,c){let v=0;const m=G.room;
  E.liveMons(G).forEach(x=>{if(!x.intent)return;const d=E.monDef(x.id);
    if(x.intent.type==='attack'&&x.intent.target===h.i){const mv=(x.tags.rooted||0)>0?0:d.move+(x.rage>0?2:0);if(cheb(x.r,x.c,r,c)<=mv+d.range)v+=x.intent.dmg;}
    if(x.intent.type==='special'&&d.id==='void'&&cheb(x.r,x.c,r,c)<=2+d.move)v+=2;});
  m.cur.forEach(cd=>{if(['collapse','collapse_roof','fire'].includes(cd.id)&&cd.cells.some(p=>p[0]===r&&p[1]===c))v+=3;
    if(cd.id==='abduct'&&!E.liveHeroes(G).some(o=>o!==h&&cheb(o.r,o.c,r,c)<=2))v+=2.5;
    if(cd.id==='reinforce'&&cd.cells.some(p=>p[0]===r&&p[1]===c))v-=2.5;
    if(cd.id==='altar_curse'){const a=E.findT(G,'A');if(a&&cheb(a[0],a[1],r,c)<=1)v+=2;}});
  const x=E.cell(G,r,c);if(x.fire>0)v+=2;if(x.acid>0)v+=1;if(x.poison>0)v+=1;if(x.water&&m.tpl.modifiers.includes('flood'))v+=1;
  if(m.tpl.modifiers.includes('flood')&&!m.obj.done&&r>=m.h-1-m.waterRows)v+=0.8;
  if(x.trap)v+=3;
  return v;}
function interValue(G,h,o,t){const m=G.room,B=D().balance;
  switch(o.id){
    case 'raise':return G.turn.combat?0:50;
    case 'obj':{const x=E.cell(G,t.r,t.c),ob=m.tpl.objective;
      if(ob.target==='L'&&ob.same_round){const other=m.levers.find(l=>!(l[0]===t.r&&l[1]===t.c));const ox=E.cell(G,other[0],other[1]);
        if(ox.pulled===m.round)return 60;
        const later=E.liveHeroes(G).filter(q=>q.i>h.i&&cheb(q.r,q.c,other[0],other[1])<=2);return later.length?35:-1;}
      const step=ob.roles.includes(h.cls)?ob.turns_required:1;return 25+((x.prog||0)+step>=ob.turns_required?20:0);}
    case 'disarm':return 3;
    case 'heal':{const x=G.heroes[t.i];if(x.cls==='berserk')return (x.tags.shield||0)?0:(x.hp<x.hpMax*.6?4:0);const miss=x.hpMax-x.hp;if(miss<4)return 0;return Math.min(5,miss)*1.4+(x.hp<x.hpMax*.4?8:0)-2-(G.threat>=12?2:0);}
    case 'potion':{const x=G.heroes[t.i];const miss=x.hpMax-x.hp;if(miss<5)return 0;return Math.min(5,miss)*1.2+(x.hp<x.hpMax*.35?8:0)-1;}
    case 'rite':return t.k==='altar'?60:t.k==='revive'?55:4;
    case 'taunt':{if(h.hp<12)return 0;let n=0;E.liveMons(G).forEach(x=>{if(cheb(x.r,x.c,h.r,h.c)<=2&&x.intent&&x.intent.type==='attack'&&x.intent.target!==h.i){const tg=G.heroes[x.intent.target];if(tg&&tg.hp<tg.hpMax*.6||tg&&tg.hpMax<=18)n++;}});return n*4-1;}
    case 'intercept':{if(h.hp<10)return 0;let v=0;E.liveMons(G).forEach(x=>{if(x.intent&&x.intent.type==='attack'&&x.intent.target!==h.i){const tg=G.heroes[x.intent.target];if(tg&&E.alive(tg)&&cheb(tg.r,tg.c,h.r,h.c)<=2&&x.intent.dmg>=3)v=Math.max(v,x.intent.dmg);}});return v?v+1:0;}
    case 'flask':{let n=0;const dr=Math.sign(t.r-h.r),dc=Math.sign(t.c-h.c);for(let k=0;k<3;k++){const mm=E.monAt(G,t.r+dr*k,t.c+dc*k);if(mm)n++;}return n*1.6-0.5;}
    case 'snare':return 0;
    case 'trail':return 0.5;
    case 'trade':return 5;
    case 'barrier':return 0;
    case 'leap':return 0;
    default:if(o.item){if(o.item==='potion'){const x=G.heroes[t.i];const miss=x.hpMax-x.hp;return miss>=5?Math.min(5,miss)*1.1+(x.hp<x.hpMax*.35?8:0):0;}if(o.item==='silk'){const mm=E.monAt(G,t.r,t.c);return mm&&mm.intent&&mm.intent.type==='attack'?3:0.5;}if(o.item==='oil')return 0;}return 0;}}
function bestInter(G,h){let best=null;E.interOptions(G,h).forEach(o=>{if(o.why)return;o.targets.forEach(t=>{const v=interValue(G,h,o,t);if(v>0.4&&(!best||v>best.v))best={o,t,v};});});return best;}
// временно поставить героя на клетку и оценить
function at(G,h,r,c,f){const r0=h.r,c0=h.c;h.r=r;h.c=c;try{return f();}finally{h.r=r0;h.c=c0;}}
function doorChoice(G){const m=G.room;if(m.doors['1']&&m.doors['2']){const party=new Set(E.liveHeroes(G).map(h=>h.cls));
  const score=k=>{const o=D().rooms[k].objective;let v=0;(o.roles||[]).forEach(r=>{if(party.has(r))v+=2;});if(k==='split'&&party.size<2)v-=10;return v;};
  return score(G.forkChoices[1])>score(G.forkChoices[0])?'2':'1';}return 'D';}
// план хода (после броска)
function plan(G){const h=E.curHero(G),m=G.room,steps=[];if(!h)return steps;
  const od=G.turn.od,P=E.reach(G,h,od);const job=assign(G).get(h.i),fb=fallbackMode(G);
  // выход
  const flee=m.tpl.objective.action==='kill_all'&&!m.obj.done&&(E.liveMons(G).some(x=>x.hunter)||m.round>=9);
  const wantExit=m.obj.done||fb==='crack'||flee;
  if(wantExit){const via=fb==='crack'&&!m.obj.done?'X':doorChoice(G);const door=via==='X'?E.findT(G,'X'):m.doors[via]||m.door;
    const downs=G.heroes.filter(x=>x.down&&x.inRoom);
    if(door&&!(downs.length&&E.liveHeroes(G).length>1&&m.tpl.kind!=='safe'&&E.liveMons(G).length===0&&downs.some(x=>cheb(x.r,x.c,h.r,h.c)<=od+1))){
      const onDoor=P.find(p=>p.r===door[0]&&p.c===door[1]);
      const kill=E.liveMons(G).length&&m.tpl.objective.action==='kill_all'&&!m.obj.done&&!flee;
      if(!kill){
        if(onDoor){const pre=bestCombat(G,h);if(pre&&pre.v>4)steps.push({a:'combat',sid:pre.s.id,r:pre.t.r,c:pre.t.c});if(h.r!==door[0]||h.c!==door[1])steps.push({a:'move',r:door[0],c:door[1]});steps.push({a:'exit',via});return steps;}
        if(G.tokens>0&&E.reach(G,h,od+2).find(p=>p.r===door[0]&&p.c===door[1])){steps.push({a:'token'});steps.push({a:'move',r:door[0],c:door[1]});steps.push({a:'exit',via});return steps;}
        if(m.tpl.kind==='safe'){const ib=bestInter(G,h);if(ib&&ib.o.id==='trade')steps.push({a:'inter',id:'trade',r:h.r,c:h.c});}
        const dm=distMap(G,[door]);let best=null,bv=1e9;P.forEach(p=>{const v=dm(p.r,p.c)*2+danger(G,h,p.r,p.c);if(v<bv){bv=v;best=p;}});
        if(best)steps.push({a:'move',r:best.r,c:best.c});steps.push({a:'act'});steps.push({a:'end'});return steps;}}}
  // цели для подхода
  let goalDm=null;
  if(job&&job.length){const adj=[];job.forEach(t=>{if(E.blockMove(G,t[0],t[1]))adjCells(G,t[0],t[1]).forEach(a=>adj.push(a));else adj.push(t);});goalDm=distMap(G,adj);}
  else if(fb==='smash'){const T=cellsOf(G,m.smash.target);const adj=[];T.forEach(t=>adjCells(G,t[0],t[1]).forEach(a=>adj.push(a)));goalDm=distMap(G,adj);}
  const mons=E.liveMons(G);const d=E.heroDef(h.cls);
  let monDm=null;if(mons.length){const near=[];mons.forEach(x=>{for(let dr=-d.atk.range;dr<=d.atk.range;dr++)for(let dc=-d.atk.range;dc<=d.atk.range;dc++){const r=x.r+dr,c=x.c+dc;if(E.inB(G,r,c)&&!E.blockMove(G,r,c))near.push([r,c]);}});if(near.length)monDm=distMap(G,near);}
  let crystalDm=null;const K=cellsOf(G,'K');if(K.length){const near=[];K.forEach(k=>{for(let dr=-d.atk.range;dr<=d.atk.range;dr++)for(let dc=-d.atk.range;dc<=d.atk.range;dc++){const r=k[0]+dr,c=k[1]+dc;if(E.inB(G,r,c)&&!E.blockMove(G,r,c))near.push([r,c]);}});crystalDm=distMap(G,near);}
  let best=null;
  const evalAt=(p,leap)=>at(G,h,p.r,p.c,()=>{
    const bc=bestCombat(G,h),bi=leap?null:bestInter(G,h);
    const dw=0.45+0.9*(1-h.hp/h.hpMax);let v=(bc&&bc.v>0?bc.v:0)+(bi?bi.v:0)-danger(G,h,p.r,p.c)*dw;
    if(goalDm){const gd=goalDm(p.r,p.c);v+=Math.max(0,8-gd*1.6);}
    else if(monDm&&!(bc&&bc.v>0)){const md=monDm(p.r,p.c);v+=Math.max(0,4-md*1.0);}
    if(crystalDm&&(d.atk.range>1)){v+=Math.max(0,3-crystalDm(p.r,p.c)*.8);}
    if(d.atk.range>1){const adjM=mons.filter(x=>cheb(x.r,x.c,p.r,p.c)<=1).length;v-=adjM*0.4;}
    v-=p.d*0.05;
    return {v,bc,bi};});
  P.forEach(p=>{const r=evalAt(p);if(!best||r.v>best.v)best={p,...r};});
  // Берсерк: прыжок как движение (взаимодействие)
  if(h.cls==='berserk'&&E.cdLeft(h,'leap')===0&&!G.turn.inter){const L=E.interOptions(G,h).find(o=>o.id==='leap');if(L&&!L.why)L.targets.forEach(t=>{const r=evalAt({r:t.r,c:t.c,d:0},true);r.v-=0.5;if(r.bc&&r.bc.v>3&&(!best||r.v>best.v+1))best={p:{r:t.r,c:t.c},leap:true,...r};});}
  if(!best)return [{a:'end'}];
  if(best.leap)steps.push({a:'inter',id:'leap',r:best.p.r,c:best.p.c});
  else if(best.p.r!==h.r||best.p.c!==h.c)steps.push({a:'move',r:best.p.r,c:best.p.c});
  steps.push({a:'act'});steps.push({a:'retreat'});steps.push({a:'end'});
  return steps;}
// следующий шаг ИИ: {a:...}; ход строится заново, если шаг не удался
function next(G){const h=E.curHero(G);if(!h)return null;
  if(!G.turn.rolled){G.aiSteps=null;return {a:'roll'};}
  if(!G.aiSteps||G.aiFor!==h.i+'/'+G.room.round+'/'+G.node){G.aiSteps=plan(G);G.aiFor=h.i+'/'+G.room.round+'/'+G.node;}
  while(G.aiSteps.length){const s=G.aiSteps.shift();
    if(s.a==='act'){const acts=[];const bi=bestInter(G,h),bc=G.turn.combat?null:bestCombat(G,h);
      // поднять — до атаки нельзя (теряется боевое действие), поэтому сначала решаем, что важнее
      if(bi&&bi.o.id==='raise'){G.aiSteps.unshift({a:'act2'});return {a:'inter',id:'raise',r:bi.t.r,c:bi.t.c};}
      if(bc&&bc.v>0.3){G.aiSteps.unshift({a:'act2'});return {a:'combat',sid:bc.s.id,r:bc.t.r,c:bc.t.c};}
      if(bi){return {a:'inter',id:bi.o.id,r:bi.t.r,c:bi.t.c,extra:bi.o.id==='flask'?'poison':undefined};}
      continue;}
    if(s.a==='act2'){const bi=G.turn.inter?null:bestInter(G,h);if(bi)return {a:'inter',id:bi.o.id,r:bi.t.r,c:bi.t.c,extra:bi.o.id==='flask'?'poison':undefined};continue;}
    if(s.a==='retreat'){if(G.turn.od<=0)continue;
      const m=G.room;if(m.obj.done&&!(E.liveMons(G).length&&m.tpl.objective.action==='kill_all')){G.aiSteps=null;G.aiFor=null;const p2=plan(G);G.aiSteps=p2.filter(x=>x.a!=='act'&&x.a!=='retreat');G.aiFor=h.i+'/'+G.room.round+'/'+G.node;continue;}
      const P=E.reach(G,h,G.turn.od);let best=null,bv=danger(G,h,h.r,h.c)-0.01;const job=assign(G).get(h.i);
      if(job)continue;
      P.forEach(p=>{const v=danger(G,h,p.r,p.c)+(E.heroDef(h.cls).atk.range>1?E.liveMons(G).filter(x=>cheb(x.r,x.c,p.r,p.c)<=1).length*0.5:0);if(v<bv){bv=v;best=p;}});
      if(best&&(best.r!==h.r||best.c!==h.c))return {a:'move',r:best.r,c:best.c};continue;}
    return s;}
  return {a:'end'};}
function apply(G,s){switch(s.a){case 'roll':return !!E.roll(G);case 'move':return E.move(G,s.r,s.c);case 'combat':return E.doCombat(G,s.sid,s.r,s.c);
  case 'inter':return E.doInter(G,s.id,s.r,s.c,s.extra);case 'exit':return E.exitRoom(G,s.via);case 'token':return E.useToken(G);case 'end':return E.endTurn(G);}return false;}
// целиком ход ИИ (без анимации)
function turn(G){const h=E.curHero(G);let n=0;while(E.curHero(G)===h&&n<20&&!G.over){const s=next(G);if(!s)break;const ok=apply(G,s);if(!ok&&s.a!=='end'){G.aiSteps=[{a:'act'},{a:'end'}];}n++;}
  if(E.curHero(G)===h&&!G.over)E.endTurn(G);}
return {next,apply,turn,plan,assign,fallbackMode,danger};
})(DK);

// ===================== ИНТЕРФЕЙС «Времени тьмы»: выбор отряда, 3D-комната, панели =====================
const DKUI=(function(E,A){
if(typeof document==='undefined')return null;
const D=()=>window.DARK_DATA;
const $q=(s,el)=>(el||document).querySelector(s);
const escH=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SND=n=>{try{if(typeof sfx==='function')sfx(n);}catch(e){}};
const COL=['#f2c14e','#5ec8ff','#8fdc7a','#ff8a7a'];
const PORT=i=>`img/hero-${i+1}.webp`;
const TAGN={shield:'Щит',mark:'Метка',curse:'Проклятие',wet:'Мокрый',web:'Паутина',burn:'Огонь',poison:'Яд',rooted:'Обездвижен',slow:'Лёд'};
const TAGI={shield:'⛨',mark:'◎',curse:'☠',wet:'💧',web:'🕸',burn:'🔥',poison:'☣',rooted:'⛓',slow:'❄'};
const NODEI={start:'⌂',fight:'⚔',fork:'⇄',specialA:'✦',specialB:'✦',rest:'♨',boss:'☠'};
const NODEN={start:'Вход',fight:'Бой',fork:'Развилка',specialA:'Особая A',specialB:'Особая B',rest:'Привал',boss:'Босс'};
const CARDI={calm:'☾',reinforce:'⚑',empower:'⬆',hazard:'⚠',dark:'◐',curse:'☠',abduct:'✋',rage:'♨'};
let root=null,G=null,sel=null,timer=null,busy=false,fast=false,auto=false,info=null,lastLog=0,ended=false,introShown={};
let T3=null;   // 3D-сцена
// ---------- стили ----------
const CSS=`
#dk{position:fixed;inset:0;z-index:17;background:#03060f;color:var(--ink,#eef4ff);font-family:var(--body,inherit);overflow:hidden;user-select:none;-webkit-user-select:none;
  --st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px);--ah:86px;--rw:0px}
#dk[hidden]{display:none}
#dk .dks{position:absolute;inset:0;min-height:0;min-width:0}
#dk canvas.dkgl{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#dk canvas.dkgl.drag{cursor:grabbing}
#dk .dklab{position:absolute;inset:0;pointer-events:none;overflow:hidden}
/* верх: кнопка меню + один блок часов */
#dk .dkh{position:absolute;left:0;right:0;top:0;padding:calc(var(--st) + 6px) 6px 0;display:flex;flex-direction:column;gap:4px;pointer-events:none;z-index:3}
#dk .dkh>*{pointer-events:auto}
#dk .dkt{display:flex;align-items:center;gap:6px;align-self:flex-start;max-width:100%}
#dk .pan{background:linear-gradient(180deg,rgba(27,39,80,.92),rgba(8,14,34,.94));border:1px solid var(--line,#2b4380);border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.5),0 2px 8px rgba(0,0,0,.4)}
#dk .mbtn{min-height:44px;height:44px;width:46px;min-width:0;padding:0;flex:none;font-size:20px}
#dk .clock{flex:none;display:flex;align-items:center;gap:6px;padding:3px 10px 3px 4px;min-width:0}
#dk .clock svg{width:42px;height:42px;display:block;flex:none}
#dk .clock b{font:800 14px var(--body);white-space:nowrap}
#dk .clock small{display:block;font-size:10.5px;color:#93a6cc;line-height:1.15;white-space:nowrap}
#dk .clock.pulse{animation:dkp .6s 2}
@keyframes dkp{50%{transform:scale(1.06);filter:brightness(1.5)}}
#dk .tok{display:inline-flex;gap:1px;align-items:center;margin-left:4px;vertical-align:-1px}
#dk .tok i{font-style:normal;font-size:12px;color:#2b4380}
#dk .tok i.on{color:#ffd27a;text-shadow:0 0 6px rgba(255,206,110,.8)}
/* низ (t157): справа — 3D-кубик d4, под ним ряд действий (без подложки), под ними — карточки героев */
#dk .dkf{position:absolute;left:0;right:0;bottom:0;padding:0 6px calc(var(--sb) + 6px);display:flex;flex-direction:column;gap:4px;z-index:3;pointer-events:none}
#dk .dkf>*{pointer-events:none}
#dk .dkr{height:64px;display:flex;justify-content:flex-end;align-items:flex-end}
#dk .dka{display:flex;align-items:flex-end;min-height:var(--ah);min-width:0}
#dk .dka>*,#dk .dkr>*{pointer-events:auto}
#dk .acts{display:flex;flex-wrap:wrap;gap:4px;align-content:flex-end;justify-content:center;min-width:0;flex:1}
#dk .acts button{min-height:40px;min-width:0;padding:2px 8px;font-size:12px;line-height:1.05;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;
  background:rgba(10,18,40,.72)!important;border:1px solid rgba(120,150,220,.55)!important;border-image:none!important;border-radius:9px;box-shadow:0 2px 6px rgba(0,0,0,.45);color:#eef4ff;filter:none;text-shadow:0 1px 2px #000}
#dk .acts button small{font-size:9.5px;color:#b9c8ea;font-weight:600;white-space:nowrap}
#dk .acts button.cb{border-color:rgba(255,120,100,.7)!important}
#dk .acts button.ib{border-color:rgba(110,170,255,.7)!important}
#dk .acts button.prim{background:rgba(120,86,20,.85)!important;border-color:#ffd27a!important;color:#fff3cf}
#dk .acts button.on{border-color:#ffd27a!important;box-shadow:0 0 0 2px #ffd27a inset,0 0 10px rgba(255,206,110,.6)}
#dk .acts button:disabled{opacity:.42}
#dk.walk .dka button,#dk.walk .dkr button{pointer-events:none}
@media (min-width:700px){#dk{--ah:44px}}
#dk .acts button.done{opacity:.35}
#dk .acts button .cd{position:absolute;top:-5px;right:-4px;min-width:16px;height:16px;border-radius:8px;background:#e0523a;color:#fff;font-size:10px;display:grid;place-items:center;font-weight:800;border:1px solid #fff3}
#dk .acts .wait{font-size:12px;color:#cfe3ff;padding:6px 10px;border-radius:9px;background:rgba(6,12,28,.6);text-shadow:0 1px 2px #000}
#dk .sub{display:flex;gap:4px;width:100%}
#dk .sub button{min-height:32px;flex:1}
#dk .dkd4{flex:none;width:150px;height:64px;min-height:0;min-width:0;padding:0;position:relative;background:none!important;border:0!important;border-image:none!important;box-shadow:none!important;filter:none!important;opacity:1!important;display:block;color:#ffd27a}
#dk .dkd4 .dv{position:absolute;right:70px;left:0;top:50%;transform:translateY(-50%);text-align:right;font:800 13px var(--body);text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap}
#dk .dkd4 .dv small{display:block;font-size:9.5px;color:#cfe3ff;font-weight:700}
#dk .dkd4.go .dv{animation:dkp 1.2s infinite}
/* низ: компактные карточки героев */
body.dk-on .toast{top:calc(env(safe-area-inset-top,0px) + 64px);font-size:13px}   /* t157: тосты режима — под часами (низ занят кнопками) */
#dk .dkb{display:flex;gap:4px;justify-content:center}
#dk .ph{pointer-events:auto;flex:1;min-width:0;max-width:260px;display:flex;align-items:center;gap:4px;padding:2px 5px 2px 2px;border-radius:18px;background:rgba(6,12,28,.72);border:1px solid #2b4380;cursor:pointer}
#dk .ph.cur{border-color:#ffd27a;box-shadow:0 0 0 1px #ffd27a,0 0 10px rgba(255,206,110,.45)}
#dk .ph.down{filter:grayscale(1) brightness(.6)}
#dk .ph img{width:28px;height:28px;border-radius:50%;border:2px solid var(--pc);flex:none}
#dk .ph div{min-width:0;flex:1}
#dk .ph b{display:block;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.1}
#dk .ph small{font-size:10px;color:#cfe3ff}
#dk .bar{display:block;height:5px;border-radius:3px;background:#2a1418;overflow:hidden;margin-top:1px}
#dk .bar i{display:block;height:100%;background:linear-gradient(90deg,#e0523a,#ff9f6b)}
#dk .bar.g i{background:linear-gradient(90deg,#4caf50,#a5e88f)}
#dk .tags{display:flex;gap:3px;flex-wrap:wrap}
#dk .tags span{font-size:10.5px;padding:0 4px;border-radius:4px;background:#13224a;border:1px solid #2b4380;white-space:nowrap}
#dk .lab{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:1px;pointer-events:none;font-size:11px;font-weight:800;text-shadow:0 1px 2px #000}
#dk .lab .ic{display:flex;align-items:center;gap:2px;padding:1px 5px;border-radius:9px;background:rgba(20,6,8,.88);border:1px solid #e0523a;white-space:nowrap}
#dk .lab .ic img{width:15px;height:15px;border-radius:50%}
#dk .lab .ic.def{border-color:#7fb7ff;background:rgba(6,14,30,.88)}
#dk .lab .ic.sp{border-color:#c88bff}
#dk .lab .ic.sh{border-color:#93a6cc}
#dk .lab .hb{width:34px;height:4px;background:#2a1418;border-radius:2px;overflow:hidden;border:1px solid #0008}
#dk .lab .hb i{display:block;height:100%;background:#e0523a}
#dk .lab.h .hb i{background:#6fdc6f}
#dk .lab .tg{font-size:10px;letter-spacing:-1px}
#dk .fl{position:absolute;transform:translate(-50%,-50%);font:900 18px var(--body);color:#ff6b5a;text-shadow:0 2px 3px #000,0 0 6px #000;pointer-events:none;animation:dkfl 1.1s ease-out forwards}
#dk .fl.heal{color:#7dff8a}#dk .fl.sh{color:#9fc6ff}#dk .fl.o{color:#ffd27a}
@keyframes dkfl{0%{opacity:0;margin-top:6px}15%{opacity:1}100%{opacity:0;margin-top:-34px}}
#dk .banner{position:absolute;left:50%;top:40%;transform:translateX(-50%);padding:6px 18px;font:700 18px var(--display,serif);color:#ffd27a;background:rgba(4,8,20,.82);border:1px solid #ffd27a66;border-radius:10px;pointer-events:none;white-space:nowrap;animation:dkbn 1.6s forwards;z-index:4}
@keyframes dkbn{0%{opacity:0}15%{opacity:1}75%{opacity:1}100%{opacity:0}}
#dk .det{position:absolute;left:6px;right:6px;top:calc(var(--st) + 64px);padding:6px 30px 6px 8px;font-size:12px;line-height:1.3;max-width:420px;margin:0 auto;z-index:4}
#dk .det h4{margin:0 0 2px;color:#ffb38a;font-size:13px}
#dk .det .x{position:absolute;right:3px;top:3px;min-height:26px;height:26px;width:26px;min-width:0;padding:0}
/* выбор отряда */
#dk .setup{position:absolute;inset:0;overflow:auto;padding:calc(var(--st) + 12px) 12px 16px;display:flex;flex-direction:column;align-items:center;gap:10px;background:radial-gradient(ellipse at 50% 20%,#14234a,#03060f 80%);z-index:5}
#dk .setup h2{margin:4px 0 0;font:600 26px var(--display,serif);color:#ffd27a;text-align:center}
#dk .setup .sl{font-size:13px;color:#93a6cc;text-align:center;max-width:520px;margin:0}
#dk .seg{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
#dk .seg button{min-height:38px;font-size:13px;padding:6px 12px}
#dk .seg button.on{border-color:#ffd27a;box-shadow:0 0 0 2px #ffd27a inset;color:#ffd27a}
#dk .seg.cnt{flex-wrap:nowrap;width:min(560px,100%);gap:4px}
#dk .seg.cnt button{flex:1 1 0;min-width:0;padding:6px 2px;font-size:12.5px;white-space:nowrap}
#dk .slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:min(560px,100%)}
#dk .slot{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 3px;font-size:11.5px;text-align:center;cursor:pointer;border:1px solid #2b4380}
#dk .slot.on{border-color:#ffd27a;box-shadow:0 0 0 1px #ffd27a}
#dk .slot img{width:54px;height:54px;border-radius:50%;border:2px solid var(--pc)}
#dk .slot b{font-size:12.5px}
#dk .slot small{color:#93a6cc}
#dk .slot .who{font-size:10.5px;padding:1px 6px;border-radius:8px;background:#13224a;border:1px solid #2b4380}
#dk .pick{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:5px;width:min(560px,100%)}
#dk .pick button{padding:2px;min-height:0;min-width:0;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:#0b1430!important;border:1px solid #3a4f86!important;border-image:none!important;box-shadow:none;filter:none}
#dk .pick button img{width:100%;height:100%;border-radius:50%}
#dk .pick button.taken{opacity:.35}
#dk .pick button.on{box-shadow:0 0 0 2px #ffd27a}
#dk .hinfo{width:min(560px,100%);padding:8px 10px;font-size:12.5px;line-height:1.35}
#dk .hinfo b{color:#ffd27a}
#dk .hinfo ul{margin:4px 0 0;padding-left:16px}
#dk .go{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#dk .go button{min-width:150px}
/* t157/t158: игра в портрете; на широком экране (ПК) — тот же нижний расклад */
/* меню режима (в окне игры) */
.dkm{text-align:left;font-size:13px;line-height:1.35;display:flex;flex-direction:column;gap:8px}
.dkm h5{margin:2px 0 0;font:700 13px var(--body);color:#ffd27a;letter-spacing:.02em}
.dkm .blk{background:rgba(8,14,34,.55);border:1px solid #2b4380;border-radius:7px;padding:6px 8px}
.dkm .card h4,.dkm .obj h4{margin:0 0 2px;font:700 13px var(--body);color:#ffb38a;display:flex;gap:5px;align-items:baseline}
.dkm .card h4 span{font-size:10.5px;color:#93a6cc;font-weight:600;margin-left:auto;white-space:nowrap}
.dkm .card.calm h4{color:#9fd3ff}.dkm .obj h4{color:#ffd27a}.dkm .obj.done h4{color:#8fdc7a}
.dkm .card p{margin:0}.dkm .card .cp{color:#9fe0a0}.dkm .obj .pr{font-weight:700}.dkm .obj .fb{color:#93a6cc}
.dkm .cards{display:flex;flex-direction:column;gap:5px}
.dkm .int{display:flex;align-items:center;gap:6px;padding:1px 0}
.dkm .int img{width:24px;height:24px;border-radius:50%;object-fit:cover;border:1px solid #e0523a;flex:none}
.dkm .int .nmm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dkm .int .iv{flex:none;font-weight:800;display:flex;align-items:center;gap:3px}
.dkm .int .iv img{width:16px;height:16px;border:1px solid #fff}
.dkm .nodes{display:flex;gap:4px;flex-wrap:wrap}
.dkm .nodes span{display:flex;align-items:center;gap:3px;padding:1px 6px;border-radius:9px;border:1px solid #2b4380;font-size:11.5px;background:#0b1530;color:#93a6cc}
.dkm .nodes span.on{background:#ffd27a;color:#2a1d05;border-color:#ffe9b0}
.dkm .nodes span.ok{background:#22406f;color:#cfe3ff}
.dkm .hr{display:flex;gap:7px;align-items:flex-start;padding:3px 0;border-top:1px solid #1b2a52}
.dkm .hr:first-of-type{border-top:0}
.dkm .hr img{width:32px;height:32px;border-radius:50%;border:2px solid var(--pc);flex:none}
.dkm .hr small{color:#93a6cc}
.dkm .tags{display:flex;gap:3px;flex-wrap:wrap}.dkm .tags span{font-size:10.5px;padding:0 4px;border-radius:4px;background:#13224a;border:1px solid #2b4380}
#sheet>.dkm.mx{position:absolute!important;right:14px!important;top:14px!important;left:auto!important;bottom:auto!important;margin:0!important;min-height:34px;height:34px;width:34px;min-width:0;padding:0;font-size:16px;z-index:3}
.dkm-sw{touch-action:pan-y}
`;
function ensureRoot(){if(root)return root;const st=document.createElement('style');st.id='dkcss';st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('div');root.id='dk';root.hidden=true;root.innerHTML=`<div class="dks"><canvas class="dkgl" aria-label="Комната «Времени тьмы»: тап — клетка, перетаскивание — сдвиг поля, щипок или колесо — масштаб"></canvas><div class="dklab"></div></div><div class="dkh"><div class="dkt"></div></div><div class="dkf"><div class="dkr"></div><div class="dka"></div><div class="dkb"></div></div>`;
  document.body.appendChild(root);
  const cv=$q('canvas.dkgl',root);cv.addEventListener('pointerdown',onDown);cv.addEventListener('pointermove',onMove);cv.addEventListener('pointerup',onUp);cv.addEventListener('pointercancel',onCancel);cv.addEventListener('wheel',onWheel,{passive:false});
  addEventListener('resize',()=>{if(T3)T3.resized=true;});
  guardMenu();
  return root;}
// t156: «страховка меню» игры (ensureMenu по таймерам после загрузки) не должна открывать главное меню поверх режима
function guardMenu(){const f=window.ensureMenu;if(typeof f!=='function'||f._dk)return;const g=function(){if(root&&!root.hidden)return;return f.apply(this,arguments);};g._dk=1;window.ensureMenu=g;}
function layout(){if(!root||root.hidden)return;}
// ---------- выбор отряда ----------
function setup(){ensureRoot();root.hidden=false;document.body.classList.add('dk-on');
  let cfg={};try{cfg=JSON.parse(localStorage.getItem('dark-setup')||'{}');}catch(e){}
  let mode=cfg.mode==='hot'?'hot':'cpu',n=[1,2,3,4].includes(cfg.n)?cfg.n:4;let cls=Array.isArray(cfg.cls)&&cfg.cls.length===4?cfg.cls.slice():['warrior','archer','seer','sorcerer'];
  const order=D().hero_order;let slot=0;
  return new Promise(res=>{
    const el=document.createElement('div');el.className='setup';root.appendChild(el);
    const paint=()=>{
      // одинаковых героев в отряде нет
      const seen=new Set();for(let i=0;i<4;i++){if(seen.has(cls[i])){cls[i]=order.find(k=>!cls.slice(0,4).includes(k)||false)||cls[i];}seen.add(cls[i]);}
      const hd=E.heroDef(cls[slot]);
      el.innerHTML=`<h2>Время тьмы</h2><p class="sl">Тактический режим: раунд — герои, монстры, злодеяние. Монстры заранее показывают намерения, злодеяние предупреждает за раунд. В бою бросков нет — только d4 на движение.</p>
      <div class="seg" role="group" aria-label="Режим"><button type="button" data-mode="cpu" class="${mode==='cpu'?'on':''}">С союзниками-ИИ<br><small>ты ведёшь первого героя</small></button><button type="button" data-mode="hot" class="${mode==='hot'?'on':''}">На одном устройстве<br><small>все герои — люди</small></button></div>
      <div class="seg cnt" role="group" aria-label="Героев в отряде">${[1,2,3,4].map(k=>`<button type="button" data-n="${k}" class="${k===n?'on':''}">${k} ${k===1?'герой':k<5?'героя':'героев'}</button>`).join('')}</div>
      <div class="slots">${[0,1,2,3].map(i=>{const d=E.heroDef(cls[i]);return i<n?`<div class="slot pan ${i===slot?'on':''}" data-slot="${i}" style="--pc:${COL[i]}"><img alt="" src="${PORT(d.portrait)}"><b>${escH(d.name)}</b><small>${escH(d.role)} · ${d.hp} HP</small><span class="who">${mode==='hot'||i===0?'Человек':'ИИ'}</span></div>`:`<div class="slot pan" style="opacity:.25;--pc:#333"><small>—</small></div>`;}).join('')}</div>
      <div class="pick" role="group" aria-label="Выбор героя">${order.map(k=>{const d=E.heroDef(k);const tk=cls.slice(0,n).includes(k)&&cls[slot]!==k;return `<button type="button" data-k="${k}" class="${cls[slot]===k?'on':''} ${tk?'taken':''}" aria-label="${escH(d.name)}"><img alt="" src="${PORT(d.portrait)}"></button>`;}).join('')}</div>
      <div class="hinfo pan"><b>${escH(hd.name)}</b> — ${escH(hd.role)}. HP ${hd.hp}, ОД = d4 ${hd.od_bonus>0?'+'+hd.od_bonus:hd.od_bonus<0?'−'+(-hd.od_bonus):''}${hd.od_min?` (минимум ${hd.od_min})`:''}, атака ${hd.atk.dmg} урона на ${hd.atk.range} ${hd.atk.range===1?'клетку':'клетки'}.
        <ul>${hd.combat.map(s=>`<li><b>${escH(s.name)}</b> (бой, перезарядка ${s.cd}): ${escH(s.text)}</li>`).join('')}${hd.interact.map(s=>`<li><b>${escH(s.name)}</b> (взаимодействие${s.cd?', перезарядка '+s.cd:''}): ${escH(s.text)}</li>`).join('')}${hd.disarm?'<li>Обезвреживает ловушки сразу.</li>':''}${hd.rage?'<li>Ярость: +1 урона за каждые 5 потерянных HP (до +4).</li>':''}</ul></div>
      <div class="go"><button type="button" class="primary" data-go="1">В бой</button><button type="button" data-rules="1">Правила</button><button type="button" class="mback" data-back="1">← Назад</button></div>`;};
    paint();
    el.onclick=async e=>{const b=e.target.closest('button,.slot');if(!b)return;
      if(b.dataset.mode){mode=b.dataset.mode;paint();return;}
      if(b.dataset.n){n=+b.dataset.n;if(slot>=n)slot=0;paint();return;}
      if(b.dataset.slot){slot=+b.dataset.slot;paint();return;}
      if(b.dataset.k){const k=b.dataset.k,j=cls.indexOf(k);if(j>=0&&j!==slot)cls[j]=cls[slot];cls[slot]=k;paint();return;}
      if(b.dataset.rules){el.hidden=true;await rules(true);el.hidden=false;return;}
      if(b.dataset.back){el.remove();hide();res(null);return;}
      if(b.dataset.go){const heroes=cls.slice(0,n).map((k,i)=>({cls:k,human:mode==='hot'||i===0}));try{localStorage.setItem('dark-setup',JSON.stringify({mode,n,cls}));}catch(e){}el.remove();res({heroes,mode});}};
  });}
function rulesHtml(){const b=D().balance;return `<div style="text-align:left;font-size:14px;line-height:1.4">
<p><b>Раунд:</b> фаза героев → фаза монстров → фаза злодеяния. В начале раунда монстры показывают намерения (⚔ атака с целью и уроном, ➜ сдвиг, ⛨ защита, ✦ особое), а карта злодеяния открывается за раунд до срабатывания.</p>
<p><b>Ход героя:</b> брось 3D-кубик d4 (кнопка под часами): d4 + бонус = очки движения (ОД); ходить можно до и после действий. Одно взаимодействие (дверь, рычаг, поднять друга, умение) и одно боевое действие (атака или боевое умение). Выпала 1 — отряд получает жетон манёвра (+${b.token_od} ОД любому, до ${b.tokens_max}).</p>
<p><b>Бой без бросков:</b> атака попадает, если цель в дальности и на линии видимости. Метка +${b.mark}, Проклятие +${b.curse}, Щит поглощает ${b.shield}. Дальний выстрел вплотную −${b.adjacent_ranged_pen}.</p>
<p><b>Часы угрозы 0–${b.threat_max}:</b> +1 за раунд, за шум (бомба, исцеление, удары по объектам; не больше +${b.noise_cap} за раунд) и за провал цели. На ${b.threat_heavy} — тяжёлые карты и подкрепления, на ${b.threat_double} — две карты за раунд и монстры +1 урона, на ${b.threat_hunter} — охотник (потом часы ${b.threat_after_hunter}). Выход с выполненной целью — часы пополам вниз, без цели — +1 и ${b.exit_fail} (итого ${1+b.exit_fail}). Привал: ${b.rest_bonus}.</p>
<p><b>Павший</b> лежит; его поднимает соседний герой (${b.rise_hp} HP, поднявший теряет атаку). Не подняли до выхода — встанет сам, но часы +${b.self_rise_threat}. Пали все — поражение.</p>
<p><b>Поле:</b> перетаскивай пальцем, приближай щипком или колесом мыши. Тап по клетке — ход или цель. Кнопка ☰ — цель комнаты, карты злодеяния, намерения, этаж и отряд.</p>
<p><b>Этаж:</b> вход → бой → развилка → две особые комнаты → привал → босс. У особых комнат есть основное решение (по ролям) и запасное — дороже, но доступное любому.</p></div>`;}
function rules(force){try{if(!force&&localStorage.getItem('dark-rules')==='1')return Promise.resolve();localStorage.setItem('dark-rules','1');}catch(e){}
  return modal({local:true,icon:'☾',tone:'gold',title:'Время тьмы',sub:'Коротко о правилах',html:rulesHtml(),buttons:[{label:'Понятно',cls:'primary',value:1}]});}
function hide(){if(root)root.hidden=true;document.body.classList.remove('dk-on');}
// ---------- запуск партии ----------
async function start(cfg){ensureRoot();root.hidden=false;document.body.classList.add('dk-on');ended=false;introShown={};roomSeen=-1;clearTimeout(timer);
  try{if(typeof S!=='undefined'&&S&&!S.over&&typeof saveGame==='function')saveGame();}catch(e){}
  try{S=null;}catch(e){}   // поле «Спуска»/Арены прячется само (three3d рисует только при S)
  try{if(typeof playMusic==='function')playMusic('dungeon');}catch(e){}
  G=E.newRun({seed:cfg.seed||((Math.random()*2**31)|0),heroes:cfg.heroes.map(h=>({cls:h.cls,human:h.human&&!auto}))});
  window.DARK.G=G;sel=null;info=null;
  init3D();buildScene();render();
  await rules(false);
  await roomIntro();
  pump();}
function quit(){clearTimeout(timer);timer=null;G=null;window.DARK.G=null;if(T3){T3.stop=true;}clearLabels();hide();}
function clearLabels(){const l=root&&$q('.dklab',root);if(l)l.innerHTML='';if(T3&&T3.labels)T3.labels.clear();}
// ---------- цикл партии ----------
function delay(ms){return fast?0:ms;}
function pump(){clearTimeout(timer);if(!G||ended)return;
  drain();
  if(walking()){timer=setTimeout(pump,60);return;}
  if(G.over){finish();return;}
  if(G.phase==='hero'){const h=E.curHero(G);if(!h)return;
    if(!h.human||auto){busy=true;render();timer=setTimeout(aiStep,delay(G.turn.rolled?520:650));}else{busy=false;render();}}
  else if(G.phase==='monsters'){busy=true;render();timer=setTimeout(monStep,delay(440));}}
function aiStep(){if(!G||G.over){pump();return;}const h=E.curHero(G);if(!h){pump();return;}
  const s=A.next(G);if(!s){E.endTurn(G);pump();return;}
  const ok=A.apply(G,s);if(!ok&&s.a!=='end'){G.aiSteps=[{a:'act'},{a:'end'}];}
  if(s.a==='roll')SND('dice');if(s.a==='move')SND('step');
  afterAct();}
function monStep(){if(!G)return;const r0=G.room.round,n0=G.node;const more=E.monsterStep(G);
  drain();render();
  if(!more&&G.room.round!==r0&&G.node===n0&&!G.over){banner(`Раунд ${G.room.round}`);}
  timer=setTimeout(pump,delay(more?380:700));}
function afterAct(){const n0=G.node;drain();render();
  if(G.roomChanged){G.roomChanged=false;buildScene();render();roomIntro().then(pump);return;}
  pump();}
let roomSeen=-1;
async function roomIntro(){if(!G||G.over)return;if(roomSeen===G.node)return;roomSeen=G.node;const t=G.room.tpl;
  const rows=t.kind==='safe'?`<p>${escH(t.text)}</p>`:
   `<p>${escH(t.text)}</p><ul style="text-align:left;padding-left:18px;margin:6px 0">${t.threat?`<li><b>Угроза:</b> ${escH(t.threat)}</li>`:''}${t.constraint?`<li><b>Ограничение:</b> ${escH(t.constraint)}</li>`:''}${t.main?`<li><b>Основное решение:</b> ${escH(t.main)}</li>`:''}${t.alt?`<li><b>Запасное:</b> ${escH(t.alt)}</li>`:''}${t.fail&&t.kind!=='boss'?`<li><b>Провал:</b> +${t.fail.threat} к часам, затем ${D().balance.exit_fail}${t.fail.other?'; '+escH(t.fail.other):''}</li>`:''}${t.reward_text?`<li><b>Награда:</b> ${escH(t.reward_text)}</li>`:''}</ul>`;
  if(fast||auto)return;
  await modal({local:true,icon:NODEI[G.nodes[G.node]]||'☾',tone:'gold',title:t.name,sub:`Узел ${G.node+1} из 7 · ${NODEN[G.nodes[G.node]]}`,html:`<div style="font-size:14px;line-height:1.4">${rows}</div>`,buttons:[{label:'Вперёд',cls:'primary',value:1}]});}
function finish(){if(ended)return;ended=true;render();const win=G.over==='win';
  try{if(win&&typeof reviewMoment==='function')reviewMoment();}catch(e){}
  SND(win?'escape':'fail');
  const st=G.stats;const txt=`Комнат пройдено: ${st.rooms.length}. Запасных решений: ${st.fallbacks}. Часы угрозы: ${G.threat}. Золото: ${G.gold}.`;
  if(fast||auto){return;}
  modal({local:true,icon:win?'☀':'☾',tone:'gold',title:win?'Тьма отступила!':'Тьма победила',sub:win?'Пустотник повержен':'Пали все герои',text:txt,buttons:[{label:'Ещё раз',cls:'primary',value:'again'},{label:'В меню',value:'menu'}]}).then(v=>{
    const heroes=G.heroes.map(h=>({cls:h.cls,human:h.human}));quit();if(v==='again')start({heroes});else{try{newGame();}catch(e){}}});}
function banner(t){if(!root||fast)return;const b=document.createElement('div');b.className='banner';b.textContent=t;$q('.dks',root).appendChild(b);setTimeout(()=>b.remove(),1700);}
// события движка → звук, всплывающие числа, баннеры
function drain(){if(!G)return;const evs=G.ev.splice(0);evs.forEach(e=>{
  if(e.k==='move')walkQueue(e);
  if(e.k==='roll'){dieRoll(e.v);if(e.v===1&&!fast&&!auto){try{if(typeof toast==='function')toast('Выпала 1 — отряд получает жетон манёвра (+'+D().balance.token_od+' ОД)',2200);}catch(x){}}}
  if(e.k==='room'){G.roomChanged=true;SND('door');}
  if(e.k==='dmg'){floatAt(e.r,e.c,(e.n>0?'−'+e.n:'0')+(e.sh?` (⛨${e.sh})`:''),e.t==='o'?'o':e.n===0?'sh':'');}
  if(e.k==='heal')floatHero(e.i,'+'+e.n,'heal');
  if(e.k==='kill')SND('kill');
  if(e.k==='down')SND('fallM');
  if(e.k==='rise')SND('potion');
  if(e.k==='threat'&&e.to>e.from){const c=$q('.clock',root);if(c){c.classList.remove('pulse');void c.offsetWidth;c.classList.add('pulse');}}
  if(e.k==='hunter'){banner('Охотник вышел на след!');SND('monster');}
  if(e.k==='card'){banner('Злодеяние: '+E.cardDef(e.id).name);}
  if(e.k==='obj'){banner(e.via==='main'?'Цель выполнена':'Запасное решение');SND('success');}
  if(e.k==='skill'&&['fire','bomb'].includes(e.s))SND('useScroll');
  if(e.k==='skill'&&['attack','mark','pierce','bolt','ice','ambush'].includes(e.s))SND('shot');
  if(e.k==='spawn')SND('monster');
  if(e.k==='trail'&&!fast&&!auto)modal({local:true,icon:'👣',tone:'gold',title:'Тропа',text:e.t,buttons:[{label:'Ясно',cls:'primary',value:1}]});
  if(e.k==='reward'&&e.got&&e.got.length)SND('coins');
});}
// ---------- ввод ----------
// t156: один палец — двигать поле, два — масштаб, колесо — масштаб. Тап — если палец сдвинулся меньше TAP_PX.
const TAP_PX=10;const ptr=new Map();let gest=null;
function onDown(e){const cv=e.currentTarget;try{cv.setPointerCapture(e.pointerId);}catch(x){}
  ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptr.size===1)gest={moved:0,multi:false,x0:e.clientX,y0:e.clientY};
  else{gest=gest||{moved:0};gest.multi=true;const [a,b]=[...ptr.values()];gest.d0=Math.hypot(a.x-b.x,a.y-b.y)||1;gest.z0=CAM.zoom;}}
function onMove(e){const p=ptr.get(e.pointerId);if(!p||!gest)return;const nx=e.clientX,ny=e.clientY;
  if(ptr.size===1){gest.moved=Math.max(gest.moved,Math.hypot(nx-gest.x0,ny-gest.y0));
    if(gest.moved>=TAP_PX){e.currentTarget.classList.add('drag');panBy(p.x,p.y,nx,ny);}}
  p.x=nx;p.y=ny;
  if(ptr.size===2){const [a,b]=[...ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y)||1;setZoom(gest.z0*gest.d0/d);}}
function onUp(e){const had=ptr.has(e.pointerId);ptr.delete(e.pointerId);e.currentTarget.classList.remove('drag');if(!had||!gest)return;
  const g=gest;if(ptr.size===0)gest=null;
  if(g.multi||g.moved>=TAP_PX)return;
  const p=pick(e.clientX,e.clientY);if(p)tapCell(p[0],p[1]);}
function onCancel(e){ptr.delete(e.pointerId);if(ptr.size===0)gest=null;e.currentTarget.classList.remove('drag');}
function onWheel(e){e.preventDefault();setZoom(CAM.zoom*Math.exp(e.deltaY*.0015));}
function myTurn(){const h=G&&E.curHero(G);return !!(h&&h.human&&!auto&&!busy&&!G.over);}
function tapCell(r,c){if(!G)return;if(walking())return;
  const m=E.monAt(G,r,c);
  if(!myTurn()){if(m){info={uid:m.uid};render();}return;}
  const h=E.curHero(G);
  if(sel){const ok=applySel(r,c);if(ok)return;if(m){info={uid:m.uid};render();}return;}
  if(G.turn.rolled){const P=E.reach(G,h,G.turn.od).find(p=>p.r===r&&p.c===c&&p.d>0);if(P){E.move(G,r,c);SND('step');afterAct();return;}}
  if(m){info={uid:m.uid};render();return;}
  const hh=E.heroAt(G,r,c);if(hh){info={hero:hh.i};render();return;}
  info=null;render();}
function targetsOf(){const h=E.curHero(G);if(!h||!sel)return [];
  if(sel.kind==='combat')return E.combatTargets(G,h,sel.id);
  const o=E.interOptions(G,h).find(x=>x.id===sel.id);return o?o.targets:[];}
function applySel(r,c){const h=E.curHero(G);const t=targetsOf().find(p=>p.r===r&&p.c===c);if(!t)return false;
  const s=sel;sel=null;
  if(s.kind==='combat')E.doCombat(G,s.id,r,c);else E.doInter(G,s.id,r,c,s.extra);
  afterAct();return true;}
async function onAct(b){if(!myTurn()||walking())return;const h=E.curHero(G);const k=b.dataset.k,id=b.dataset.id;
  if(k==='roll'){E.roll(G);SND('dice');afterAct();return;}
  if(k==='token'){E.useToken(G);afterAct();return;}
  if(k==='end'){sel=null;E.endTurn(G);afterAct();return;}
  if(k==='exit'){const via=b.dataset.via;const m=G.room;
    if(!m.obj.done&&via!=='X'){const ok=await modal({local:true,icon:'⚠',tone:'gold',title:'Цель не выполнена',text:`Уйти сейчас — провал цели: +${m.tpl.fail.threat||1} к часам, затем ${D().balance.exit_fail}.${m.tpl.fail.other?' '+m.tpl.fail.other:''}`,buttons:[{label:'Уйти',cls:'danger',value:true},{label:'Остаться',cls:'primary',value:false}]});if(!ok)return;}
    if(via==='X'){const ok=await modal({local:true,icon:'⚠',tone:'gold',title:'Пролезть в щель?',text:`Каждый герой получит ${m.tpl.fallback.dmg} урона.`,buttons:[{label:'Пролезть',cls:'danger',value:true},{label:'Остаться',cls:'primary',value:false}]});if(!ok)return;}
    E.exitRoom(G,via);afterAct();return;}
  if(k==='flaskKind'){sel.extra=b.dataset.kind;render();return;}
  if(sel&&sel.id===id&&sel.kind===k){sel=null;render();return;}
  if(k==='combat'){if(id==='riposte'){E.doCombat(G,'riposte',h.r,h.c);afterAct();return;}sel={kind:'combat',id};render();return;}
  if(k==='inter'){const o=E.interOptions(G,h).find(x=>x.id===id);if(!o||o.why)return;
    if(o.targets.length===1&&['intercept','taunt','trail','trade'].includes(id)){E.doInter(G,id,o.targets[0].r,o.targets[0].c);afterAct();return;}
    sel={kind:'inter',id,extra:id==='flask'?'oil':undefined};render();return;}}
// ---------- панели ----------
function clockSvg(v,max){const b=D().balance,R=19;let segs='';for(let i=0;i<max;i++){const a0=-Math.PI/2+i/max*2*Math.PI+.05,a1=-Math.PI/2+(i+1)/max*2*Math.PI-.05;
    const col=i<v?(i>=b.threat_double?'#ff4d3a':i>=b.threat_heavy?'#ff9f43':'#5ec8ff'):'#1b2750';const x0=23+R*Math.cos(a0),y0=23+R*Math.sin(a0),x1=23+R*Math.cos(a1),y1=23+R*Math.sin(a1);
    segs+=`<path d="M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}" stroke="${col}" stroke-width="5" fill="none"/>`;}
  [b.threat_heavy,b.threat_double].forEach(t=>{const a=-Math.PI/2+t/max*2*Math.PI;segs+=`<line x1="${(23+14*Math.cos(a)).toFixed(2)}" y1="${(23+14*Math.sin(a)).toFixed(2)}" x2="${(23+23*Math.cos(a)).toFixed(2)}" y2="${(23+23*Math.sin(a)).toFixed(2)}" stroke="#ffd27a" stroke-width="1.5"/>`;});
  return `<svg viewBox="0 0 46 46" aria-hidden="true">${segs}<text x="23" y="28" text-anchor="middle" font-size="14" font-weight="800" fill="${v>=b.threat_double?'#ff6b5a':v>=b.threat_heavy?'#ffb36b':'#eef4ff'}">${v}</text></svg>`;}
function threatNote(v){const b=D().balance;if(v>=b.threat_double)return `2 карты, монстры +1 · на ${b.threat_hunter} охотник`;if(v>=b.threat_heavy)return `тяжёлые карты · на ${b.threat_double} — 2 карты`;return `на ${b.threat_heavy} — тяжёлые карты`;}
function cardHtml(c,when){const d=E.cardDef(c.id);const can=c.cancelled?` (отменена: ${escH(E.cardDef(c.cancelled).name)})`:'';
  const mon=c.mon&&G.room.mons.find(x=>x.uid===c.mon&&x.hp>0);
  return `<div class="card blk ${d.punish?'':'calm'}"><h4>${CARDI[d.type]||'☾'} ${escH(d.name)}<span>${when}</span></h4><p>${escH(d.warning_text)}${mon?' Цель: '+escH(E.monDef(mon.id).name)+'.':''}${can}</p>${d.punish?`<p class="cp">Контригра: ${escH(d.counterplay)}</p>`:''}</div>`;}
function objHtml(){const m=G.room,t=m.tpl,o=t.objective;if(t.kind==='safe')return `<div class="obj blk done"><h4>${escH(t.name)}</h4><div>${escH(t.text)}</div></div>`;
  let pr='';
  if(o.action==='kill_all')pr=`Врагов осталось: ${E.liveMons(G).length}`;
  if(o.action==='kill_target'){const b=m.mons.find(x=>x.id===o.target);pr=b?`Пустотник: ${b.hp}/${b.hpMax} HP${m.cells.some(x=>x.t==='K')?' · кристаллов: '+m.cells.filter(x=>x.t==='K').length:''}`:'';}
  if(o.action==='hold')pr=`Круг: ${m.obj.prog}/${o.turns_required}`;
  if(o.action==='channel'){if(o.target==='A'){const a=E.findT(G,'A');pr=`Обряд: ${a?E.cell(G,a[0],a[1]).prog:o.turns_required}/${o.turns_required}${m.smash&&a?` · алтарь ${E.cell(G,a[0],a[1]).hp}/${m.smash.hpMax} HP`:''}`;}
    if(o.target==='L')pr=`Рычаги: ${m.levers.filter(l=>{const x=E.cell(G,l[0],l[1]);return x.pulled===m.round||(!o.same_round&&x.prog>=o.turns_required);}).length}/${m.levers.length}${o.same_round?' (в одном раунде)':''}`;
    if(o.target==='R')pr=`Завал: осталось ${m.cells.filter(x=>x.t==='R').length}`;
    if(o.target==='B')pr=`Жаровни: ${m.braziers.filter(b=>E.cell(G,b[0],b[1]).lit).length}/${m.braziers.length}`;}
  if(m.key==='flood'&&!m.obj.done)pr+=` · вода: ${m.waterRows} ряд.`;
  const roles=(o.roles||[]).map(k=>E.heroDef(k).name).join(', ');
  return `<div class="obj blk ${m.obj.done?'done':''}"><h4>${m.obj.done?'✔ ':''}${escH(t.name)}</h4><div class="pr">${escH(pr)}</div>${m.obj.done?`<div>${m.obj.via==='fallback'?'Закрыта запасным решением.':'Цель выполнена.'} Идите к выходу.</div>`:`${roles?`<div>Роли: ${escH(roles)}</div>`:''}<div class="fb">Запасное: ${escH(t.fallback.cost)}</div>`}</div>`;}
function intentTxt(m){const it=m.intent;if(!it)return '';const d=E.monDef(m.id);
  if(it.type==='attack'){const h=G.heroes[it.target];return `⚔${it.dmg}${h?` <img alt="" src="${PORT(h.portrait)}" style="border-color:${COL[h.i]}">`:''}`;}
  if(it.type==='shift')return '➜';if(it.type==='defend')return '⛨';
  if(it.type==='special')return d.id==='spider'?'🕸':d.id==='cultist'?'✚':d.id==='void'?`✦${it.dmg}`:'✦';return '';}
function intentLong(m){const it=m.intent;if(!it)return '';const d=E.monDef(m.id),h=G.heroes[it.target];
  if(it.type==='attack')return `Атака: ${it.dmg} урона по ${h?h.name:'?'}${d.range>1?` (дальность ${d.range})`:''}`;
  if(it.type==='shift')return 'Сдвиг: идёт к ближайшему герою';if(it.type==='defend')return 'Защита: Щит 2';
  if(d.id==='spider')return `Особое: Паутина в ${h?h.name:'героя'} (обездвижит)`;if(d.id==='cultist')return 'Особое: Тёмная молитва (лечит союзника)';if(d.id==='void')return 'Особое: Волна пустоты — 3 урона всем в радиусе 2';return 'Особое';}
function tagsHtml(u){return Object.keys(u.tags||{}).filter(k=>u.tags[k]>0).map(k=>`<span>${TAGI[k]||''} ${TAGN[k]||k}${k==='shield'?' '+u.tags[k]:''}</span>`).join('');}
function render(){if(!root||!G)return;
  const m=G.room,t=m.tpl,h=E.curHero(G),b=D().balance;
  $q('.dkt',root).innerHTML=`<button type="button" class="mbtn" data-menu="1" aria-label="Меню режима: цель, карты злодеяния, этаж, отряд, правила">☰</button><div class="clock pan" title="Часы угрозы">${clockSvg(G.threat,b.threat_max)}<div><b>Угроза ${G.threat}/${b.threat_max}<span class="tok" title="Жетоны манёвра: ${G.tokens}">${Array.from({length:b.tokens_max},(_,i)=>`<i class="${i<G.tokens?'on':''}">◆</i>`).join('')}</span></b><small>${threatNote(G.threat)}</small><small>${escH(t.name)}${t.kind!=='safe'?' · раунд '+m.round:''}</small></div></div>`;
  // действия: кубик d4 и короткие кнопки (урон и перезарядка — прямо на кнопке)
  let a='',dieH='';
  if(G.phase==='hero'&&h){const mine=myTurn(),rolling=dieBusy();
    dieH=`<button type="button" class="dkd4 ${mine&&!G.turn.rolled?'go':''}" data-k="roll" ${mine&&!G.turn.rolled?'':'disabled'} aria-label="${G.turn.rolled?'Выпало '+G.turn.d4+', ОД '+G.turn.od:'Бросить d4'}"><span class="dv">${G.turn.rolled?(rolling?'':`${G.turn.od} ОД<small>d4: ${G.turn.d4}</small>`):mine?'Бросить<small>d4</small>':''}</span></button>`;a+=`<div class="acts">`;
    if(mine&&G.turn.rolled&&!rolling){
      E.combatList(G,h).forEach(s=>{const cd=E.cdLeft(h,s.id);const can=E.canCombat(G,h,s.id);const on=sel&&sel.id===s.id;
        const meta=on?'цель?':cd?`перезар. ${cd}`:[s.dmg!=null?s.dmg+' ур.':'',s.range>1?s.range+' кл.':''].filter(Boolean).join(' · ')||'бой';
        a+=`<button type="button" class="cb ${on?'on':''} ${G.turn.combat?'done':''}" data-k="combat" data-id="${s.id}" ${can?'':'disabled'} title="${escH(s.text||'')}">${escH(s.name)}<small>${escH(meta)}</small>${cd?`<span class="cd">${cd}</span>`:''}</button>`;});
      E.interOptions(G,h).forEach(o=>{const cd=o.skill?E.cdLeft(h,o.id):0;const on=sel&&sel.id===o.id;
        a+=`<button type="button" class="ib ${on?'on':''}" data-k="inter" data-id="${o.id}" ${o.why?'disabled':''} title="${escH(o.text||'')}">${escH(o.name)}<small>${on?'цель?':o.why?escH(o.why):'взаим.'}</small>${cd?`<span class="cd">${cd}</span>`:''}</button>`;});
      if(G.tokens>0)a+=`<button type="button" data-k="token" title="Жетон манёвра: +${b.token_od} ОД">Жетон<small>+${b.token_od} ОД (${G.tokens})</small></button>`;
      E.exitOptions(G,h).forEach(o=>{const nm=o.via==='X'?'Щель':o.via==='1'||o.via==='2'?D().rooms[G.forkChoices[+o.via-1]].name:'Выход';a+=`<button type="button" class="prim" data-k="exit" data-via="${o.via}">${escH(nm)}<small>${o.done?'цель есть':o.via==='X'?'запасное':'провал цели'}</small></button>`;});
      a+=`<button type="button" data-k="end">Конец хода<small>${G.turn.od?G.turn.od+' ОД сгорит':'готово'}</small></button>`;
      if(sel&&sel.id==='flask')a+=`<div class="sub">${[['oil','Масло'],['poison','Яд'],['acid','Кислота']].map(([k,n])=>`<button type="button" data-k="flaskKind" data-kind="${k}" class="${sel.extra===k?'on':''}">${n}</button>`).join('')}</div>`;}
    else if(!mine)a+=`<div class="wait">${h.human?'':'ИИ · '}${escH(h.name)}</div>`;
    a+='</div>';}
  else if(G.phase==='monsters'||G.phase==='villainy'||G.phase==='end')a+=`<div class="acts"><div class="wait">Ходят монстры…</div></div>`;
  $q('.dka',root).innerHTML=a;$q('.dkr',root).innerHTML=dieH;root.classList.toggle('walk',walking());
  // низ: герои с HP
  $q('.dkb',root).innerHTML=G.heroes.map(x=>`<div class="ph ${h===x?'cur':''} ${x.down?'down':''}" data-hero="${x.i}" style="--pc:${COL[x.i]}"><img alt="" src="${PORT(x.portrait)}"><div><b>${escH(x.name)}${x.human?'':' · ИИ'}</b><div class="bar g"><i style="width:${x.hp/x.hpMax*100}%"></i></div><small>${x.down?'пал':x.hp+'/'+x.hpMax}</small></div></div>`).join('');
  // подробности о выбранном монстре/герое
  let det=$q('.det',root);if(det)det.remove();
  if(info){let html='';if(info.uid){const x=m.mons.find(q=>q.uid===info.uid&&q.hp>0);if(x){const d=E.monDef(x.id);html=`<h4>${escH(d.name)} · ${x.hp}/${x.hpMax} HP · ход ${d.move} · урон ${d.damage}${d.range>1?' · дальность '+d.range:''}</h4><div>${escH(intentLong(x))}</div><div>${escH(d.special)}</div><div style="color:#9fe0a0">Против него: ${escH(d.counter)}</div><div class="tags">${tagsHtml(x)}</div>`;}else info=null;}
    if(info&&info.hero!=null){const x=G.heroes[info.hero],d=E.heroDef(x.cls);html=`<h4>${escH(x.name)} · ${x.hp}/${x.hpMax} HP</h4><div>${d.combat.map(s=>escH(s.name)+(E.cdLeft(x,s.id)?` (${E.cdLeft(x,s.id)})`:'')).join(', ')}${d.interact.length?' · '+d.interact.map(s=>escH(s.name)+(E.cdLeft(x,s.id)?` (${E.cdLeft(x,s.id)})`:'')).join(', '):''}</div><div class="tags">${tagsHtml(x)}</div>`;}
    if(html){det=document.createElement('div');det.className='det pan';det.innerHTML=html+'<button type="button" class="x" aria-label="Закрыть">✕</button>';$q('.dks',root).appendChild(det);det.querySelector('.x').onclick=()=>{info=null;render();};}}
  bindPanels();
  if(T3)sync3D();}
function bindPanels(){
  root.querySelectorAll('.dka button[data-k],.dkr button[data-k]').forEach(b=>b.onclick=()=>onAct(b));
  const mb=$q('[data-menu]',root);if(mb)mb.onclick=menu;
  root.querySelectorAll('.ph[data-hero]').forEach(x=>x.onclick=()=>{info={hero:+x.dataset.hero};render();});}
// меню режима: цель, злодеяние, намерения, этаж, отряд — в окне игры (✕, свайп вниз или «Продолжить»)
function menuHtml(){const m=G.room,t=m.tpl;let h='<div class="dkm">';
  h+=`<h5>Цель комнаты</h5>${objHtml()}`;
  if(t.kind!=='safe'){h+='<h5>Злодеяние</h5><div class="cards">';m.cur.forEach(c=>{h+=cardHtml(c,'в конце раунда');});if(!m.cur.length)h+=`<div class="card blk calm"><h4>☾ Затишье<span>в конце раунда</span></h4><p>Отряд только вошёл.</p></div>`;m.next.forEach(c=>{h+=cardHtml(c,'след. раунд');});h+='</div>';}
  const L=E.liveMons(G);
  if(L.length)h+=`<h5>Намерения монстров</h5><div class="blk">${L.map(x=>{const d=E.monDef(x.id);return `<div class="int"><img alt="" src="${d.img}"><span class="nmm">${escH(d.name)} · ${x.hp}/${x.hpMax}${x.tags.shield?' ⛨':''}</span><span class="iv">${intentTxt(x)}</span></div>`;}).join('')}</div>`;
  h+=`<h5>Этаж</h5><div class="nodes">${G.nodes.map((k,i)=>{const rk=E.nodeRoomKey(G,i);const nm=rk&&i<=G.node?D().rooms[rk].name:NODEN[k];return `<span class="${i===G.node?'on':i<G.node?'ok':''}">${NODEI[k]} ${escH(nm)}</span>`;}).join('')}</div>`;
  h+=`<h5>Отряд</h5><div class="blk">${G.heroes.map(x=>{const d=E.heroDef(x.cls);const sk=[...d.combat,...d.interact].map(s=>escH(s.name)+(E.cdLeft(x,s.id)?` (${E.cdLeft(x,s.id)})`:'')).join(', ');
    return `<div class="hr" style="--pc:${COL[x.i]}"><img alt="" src="${PORT(x.portrait)}"><div><b>${escH(x.name)}</b> <small>${escH(d.role)} · ${x.down?'пал':x.hp+'/'+x.hpMax+' HP'}${E.rageOf(G,x)?' · Ярость +'+E.rageOf(G,x):''}${x.cls==='alchemist'?' · зелий '+x.potions:''}${x.items.length?' · '+x.items.map(i=>escH(E.itemDef(i).name)).join(', '):''}</small><div><small>${sk}</small></div><div class="tags">${tagsHtml(x)}</div></div></div>`;}).join('')}</div>`;
  return h+'</div>';}
async function menu(){if(!G)return;
  const p=modal({local:true,icon:'☾',tone:'gold',title:G.room.tpl.name,sub:`Узел ${G.node+1} из 7${G.room.tpl.kind!=='safe'?' · раунд '+G.room.round:''} · угроза ${G.threat}/${D().balance.threat_max}`,html:menuHtml(),buttons:[{label:'Продолжить',cls:'primary',value:'go'},{label:'Правила',value:'rules'},{label:'Выйти в меню',cls:'danger',value:'quit'}]});
  const sh=document.getElementById('sheet');let x=null,sw=null;
  if(sh){if(getComputedStyle(sh).position==='static')sh.style.position='relative';
    x=document.createElement('button');x.type='button';x.className='dkm mx';x.setAttribute('aria-label','Закрыть');x.textContent='✕';x.onclick=()=>{if(typeof MODAL!=='undefined'&&MODAL)MODAL.close();};sh.appendChild(x);
    sw={y:0,x:0,t:0};sh.classList.add('dkm-sw');
    sh._dkd=e=>{const sb=sh.querySelector('.sbody');sw={y:e.clientY,x:e.clientX,t:performance.now(),top:!sb||sb.scrollTop<=2};};
    sh._dku=e=>{const dy=e.clientY-sw.y,dx=Math.abs(e.clientX-sw.x);if(sw.top&&dy>80&&dx<70&&performance.now()-sw.t<900&&typeof MODAL!=='undefined'&&MODAL)MODAL.close();};
    sh.addEventListener('pointerdown',sh._dkd);sh.addEventListener('pointerup',sh._dku);}
  const v=await p;
  if(sh){if(x)x.remove();sh.classList.remove('dkm-sw');sh.removeEventListener('pointerdown',sh._dkd);sh.removeEventListener('pointerup',sh._dku);}
  if(v==='rules'){await rules(true);return;}
  if(v==='quit'){quit();try{newGame();}catch(e){}}}
// ---------- 3D ----------
function init3D(){if(T3&&!T3.stop){return;}if(typeof THREE==='undefined')return;const cv=$q('canvas.dkgl',root);
  let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});}catch(e){console.warn('dk 3D',e);return;}
  const DPR=Math.min(devicePixelRatio||1,1.75);R.setPixelRatio(DPR);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.25;
  const SC=new THREE.Scene();SC.background=new THREE.Color(0x03060f);SC.fog=new THREE.Fog(0x03060f,14,30);
  const cam=new THREE.PerspectiveCamera(42,1,.1,100);
  SC.add(new THREE.HemisphereLight(0x8a92a8,0x1a120c,.55));const sun=new THREE.DirectionalLight(0xc0c8e8,.55);sun.position.set(-4,10,6);SC.add(sun);
  const TL=new THREE.TextureLoader();
  T3={R,SC,cam,TL,room:null,units:new Map(),labels:new Map(),hl:null,deco:null,stop:false,resized:true,models:{},floorTex:[],wallTex:[],ray:new THREE.Raycaster(),last:0,flames:[],lights:[]};
  // текстуры пола и стен из атласов игры
  const slice=(img,cols,rows,inset,out)=>{const res=[];const w=img.naturalWidth/cols,h=img.naturalHeight/rows;for(let i=0;i<cols*rows;i++){const c=document.createElement('canvas');c.width=c.height=out;const g=c.getContext('2d');const x=(i%cols)*w,y=Math.floor(i/cols)*h;g.drawImage(img,x+w*inset,y+h*inset,w*(1-2*inset),h*(1-2*inset),0,0,out,out);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;res.push(t);}return res;};
  const im1=new Image();im1.onload=()=>{T3.floorTex=slice(im1,4,3,.035,256);if(G)buildScene();};im1.src='img/floor_atlas.png';
  const im2=new Image();im2.onload=()=>{T3.wallTex=slice(im2,2,2,.02,256);if(G)buildScene();};im2.src='img/wall_atlas.png';
  const im3=new Image();im3.onload=()=>{T3.rockTex=slice(im3,4,4,.042,128);if(G)buildScene();};im3.src='img/big_wall_atlas.png';
  clearLabels();initDie();
  requestAnimationFrame(frame);}
function loadModel(name){if(!T3)return null;const M=T3.models;if(M[name])return M[name];
  const rec=M[name]={mesh:null,minY:-.5,wait:[]};
  const b64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer;};
  fetch('models/'+name+'.json').then(r=>r.json()).then(d=>{const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(b64(d.pos)),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(b64(d.nrm)),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(b64(d.uv)),2));
    const ib=b64(d.idx);g.setIndex(new THREE.BufferAttribute(d.idxType==='u16'?new Uint16Array(ib):d.idxType==='u8'?new Uint8Array(ib):new Uint32Array(ib),1));g.computeBoundingBox();rec.minY=g.boundingBox.min.y;
    const t=T3.TL.load('models/'+name+'.jpg',()=>{rec.mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:t,roughness:.85,metalness:0}));rec.wait.splice(0).forEach(f=>f());if(T3)T3.dirty=true;});t.encoding=THREE.sRGBEncoding;t.flipY=false;}).catch(e=>console.warn('dk model',name,e));
  return rec;}
const XZ=(r,c)=>[c-(G.room.w-1)/2,r-(G.room.h-1)/2];
function hsh(r,c,s){let x=Math.sin(r*127.1+c*311.7+s*74.7)*43758.5453;return x-Math.floor(x);}
function disposeGroup(g){g.traverse(o=>{if(o.geometry&&!o.geometry._keep)o.geometry.dispose();if(o.material&&!o.material._keep){[].concat(o.material).forEach(m=>m.dispose());}});}
function buildScene(){if(!T3||!G)return;const {SC}=T3,m=G.room;
  if(T3.room){SC.remove(T3.room);disposeGroup(T3.room);}T3.units.forEach(u=>SC.remove(u.g));T3.units.clear();T3.labels.forEach(l=>l.remove());T3.labels.clear();clearLabels();T3.flames=[];if(T3.camRoom!==G.node){T3.camRoom=G.node;CAM.zoom=1;CAM.px=0;CAM.pz=0;T3.resized=true;}
  const g=new THREE.Group();T3.room=g;SC.add(g);T3.roomKey=G.node;
  const ft=T3.floorTex,wt=T3.wallTex,rt=T3.rockTex;
  const floorGeo=new THREE.PlaneGeometry(.98,.98);floorGeo.rotateX(-Math.PI/2);
  const matCache={};const fm=i=>matCache['f'+i]||(matCache['f'+i]=new THREE.MeshStandardMaterial({map:ft[i]||null,color:ft[i]?0xbdb6ad:0x3a3f4a,roughness:.95}));
  const wm=i=>matCache['w'+i]||(matCache['w'+i]=new THREE.MeshStandardMaterial({map:wt[i]||null,color:wt[i]?0xb3aea8:0x4a4f5a,roughness:.9}));
  const rm=i=>matCache['r'+i]||(matCache['r'+i]=new THREE.MeshStandardMaterial({map:rt&&rt[i]||null,color:rt?0xa8a49e:0x555a66,roughness:.95}));
  // пол и плита-основание
  const base=new THREE.Mesh(new THREE.BoxGeometry(m.w+.6,.3,m.h+.6),new THREE.MeshStandardMaterial({color:0x14161c,roughness:1}));base.position.y=-.16;g.add(base);
  for(let r=0;r<m.h;r++)for(let c=0;c<m.w;c++){const [x,z]=XZ(r,c),k=E.cell(G,r,c);
    const f=new THREE.Mesh(floorGeo,fm(Math.floor(hsh(r,c,1)*12)%Math.max(1,ft.length||1)));f.position.set(x,0,z);f.rotation.y=Math.floor(hsh(r,c,2)*4)*Math.PI/2;g.add(f);
    addObstacle(g,k,r,c,x,z,wm,rm);}
  // стены по краю комнаты
  const WH=.75;
  for(let c=-1;c<=m.w;c++)for(const r of [-1,m.h]){const [x,z]=XZ(r,c);const b=new THREE.Mesh(new THREE.BoxGeometry(1,WH,1),wm(Math.floor(hsh(r,c,3)*4)%Math.max(1,wt.length||1)));b.position.set(x,WH/2,z);g.add(b);}
  for(let r=0;r<m.h;r++)for(const c of [-1,m.w]){const [x,z]=XZ(r,c);const b=new THREE.Mesh(new THREE.BoxGeometry(1,WH,1),wm(Math.floor(hsh(r,c,3)*4)%Math.max(1,wt.length||1)));b.position.set(x,WH/2,z);g.add(b);}
  // факелы по углам
  T3.lights.forEach(l=>SC.remove(l));T3.lights=[];
  [[-1,-1],[-1,m.w],[m.h,-1],[m.h,m.w]].forEach(([r,c],i)=>{const [x,z]=XZ(r,c);const L=new THREE.PointLight(0xffa860,1.1,m.w+3,1.6);L.position.set(x*.92,1.25,z*.92);SC.add(L);T3.lights.push(L);
    const fl=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshBasicMaterial({color:0xffc070}));fl.position.copy(L.position);g.add(fl);T3.flames.push({o:fl,L,ph:i*1.7});});
  // слой подсветок и клеточных эффектов
  T3.deco=new THREE.Group();g.add(T3.deco);T3.decoKey='';
  fitCam();T3.dirty=true;}
function addObstacle(g,k,r,c,x,z,wm,rm){const t=k.t;
  const box=(w,h,d,mat,y)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);b.position.set(x,y!=null?y:h/2,z);g.add(b);return b;};
  const emis=(col,int)=>new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:int||.6,roughness:.5});
  if(t==='#'){box(.82,.95,.82,rm(Math.floor(hsh(r,c,4)*16)));}
  else if(t==='|'){box(1,.95,1,wm(Math.floor(hsh(r,c,5)*4)));}
  else if(t==='R'){k.mesh=new THREE.Group();for(let i=0;i<4;i++){const s=new THREE.Mesh(new THREE.DodecahedronGeometry(.18+hsh(r,c,10+i)*.12,0),rm(i*3%16));s.position.set(x+(hsh(r,c,20+i)-.5)*.5,.15+i*.06,z+(hsh(r,c,30+i)-.5)*.5);s.rotation.set(i,i*2,i*3);k.mesh.add(s);}g.add(k.mesh);}
  else if(t==='A'){box(.8,.45,.8,new THREE.MeshStandardMaterial({color:0x2a1a22,roughness:.7}));const top=box(.62,.06,.62,emis(0xc0203a,.9),.48);k.glow=top;const L=new THREE.PointLight(0xff3050,.9,3.2,2);L.position.set(x,.9,z);g.add(L);k.light=L;}
  else if(t==='L'){box(.18,.5,.18,new THREE.MeshStandardMaterial({color:0x5a4a3a,roughness:.8}));const hd=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.45,6),new THREE.MeshStandardMaterial({color:0xb08a40,metalness:.6,roughness:.4}));hd.position.set(x,.55,z);hd.rotation.z=.6;g.add(hd);k.handle=hd;}
  else if(t==='B'){const bw=new THREE.Mesh(new THREE.CylinderGeometry(.28,.18,.3,10),new THREE.MeshStandardMaterial({color:0x3a3530,metalness:.4,roughness:.6}));bw.position.set(x,.35,z);g.add(bw);
    const leg=box(.1,.22,.1,new THREE.MeshStandardMaterial({color:0x2a2520}),.11);const fl=new THREE.Mesh(new THREE.ConeGeometry(.2,.45,8),new THREE.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:.9}));fl.position.set(x,.72,z);g.add(fl);
    const L=new THREE.PointLight(0xff9040,1.4,4.5,1.6);L.position.set(x,1,z);g.add(L);k.flame=fl;k.light=L;}
  else if(t==='P'){const p=new THREE.Mesh(new THREE.TorusGeometry(.36,.07,8,20),emis(0x9a40ff,1.1));p.position.set(x,.5,z);g.add(p);const d=new THREE.Mesh(new THREE.CircleGeometry(.32,20),new THREE.MeshBasicMaterial({color:0x40107a,transparent:true,opacity:.8,side:THREE.DoubleSide}));d.position.set(x,.5,z);g.add(d);k.mesh=p;const L=new THREE.PointLight(0xa050ff,1,3,2);L.position.set(x,.8,z);g.add(L);}
  else if(t==='K'){const p=new THREE.Mesh(new THREE.OctahedronGeometry(.3,0),emis(0x40e0ff,1));p.position.set(x,.55,z);g.add(p);k.mesh=p;const L=new THREE.PointLight(0x40d0ff,.9,3,2);L.position.set(x,.9,z);g.add(L);k.light=L;}
  else if(t==='g'){k.mesh=new THREE.Group();for(let i=-2;i<=2;i++){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.9,6),new THREE.MeshStandardMaterial({color:0x6a6a70,metalness:.7,roughness:.4}));bar.position.set(x+i*.18,.45,z);k.mesh.add(bar);}const cr=new THREE.Mesh(new THREE.BoxGeometry(.95,.08,.1),new THREE.MeshStandardMaterial({color:0x5a5a60,metalness:.7}));cr.position.set(x,.8,z);k.mesh.add(cr);g.add(k.mesh);}
  else if(t==='F'){for(let i=0;i<3;i++){const lg=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.6,6),new THREE.MeshStandardMaterial({color:0x4a3020}));lg.position.set(x,.08,z);lg.rotation.set(Math.PI/2,0,i*Math.PI/3);g.add(lg);}
    const fl=new THREE.Mesh(new THREE.ConeGeometry(.22,.55,8),new THREE.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:.9}));fl.position.set(x,.35,z);g.add(fl);const L=new THREE.PointLight(0xff9040,1.6,5,1.5);L.position.set(x,.9,z);g.add(L);T3.flames.push({o:fl,L,ph:3});}
  else if(t==='D'||t==='1'||t==='2'){const fr=new THREE.MeshStandardMaterial({color:0x6a5a48,roughness:.8});const [dx,dz]=edgeDir(r,c);
    const p1=new THREE.Mesh(new THREE.BoxGeometry(.14,.9,.14),fr),p2=p1.clone(),top=new THREE.Mesh(new THREE.BoxGeometry(dz?.14:.9,.14,dz?.9:.14),fr);
    p1.position.set(x+(dz?0:-.42)+dx*.4,.45,z+(dz?-.42:0)+dz*.4);p2.position.set(x+(dz?0:.42)+dx*.4,.45,z+(dz?.42:0)+dz*.4);top.position.set(x+dx*.4,.92,z+dz*.4);g.add(p1,p2,top);
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(.9,.9),new THREE.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.22}));glow.rotation.x=-Math.PI/2;glow.position.set(x,.012,z);g.add(glow);
    if(t!=='D'){const lab=glyph(t==='1'?'I':'II');lab.position.set(x+dx*.4,1.2,z+dz*.4);g.add(lab);}}
  else if(t==='X'){const cr=new THREE.Mesh(new THREE.PlaneGeometry(.8,.25),new THREE.MeshBasicMaterial({color:0x000000}));cr.rotation.x=-Math.PI/2;cr.rotation.z=.6;cr.position.set(x,.013,z);g.add(cr);const lab=glyph('X');lab.position.set(x,.6,z);lab.scale.setScalar(.35);g.add(lab);}
}
function edgeDir(r,c){const m=G.room;if(r===0)return [0,-1];if(r===m.h-1)return [0,1];if(c===0)return [-1,0];return [1,0];}
function glyph(ch,col){const cv=document.createElement('canvas');cv.width=cv.height=64;const g=cv.getContext('2d');g.font='bold 40px serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=col||'#ffd27a';g.strokeStyle='#000';g.lineWidth=5;g.strokeText(ch,32,34);g.fillText(ch,32,34);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false,transparent:true}));sp.scale.setScalar(.45);return sp;}
// t156: камера как в «Спуске» (наклон .95, поворот .55, обзор 55°/45°), но без вращения: сдвиг и масштаб с пределами.
// Комната вписывается в свободную от панелей часть экрана (смещение кадра камеры), поэтому кнопки её не закрывают.
const CAM={az:.55,el:.95,zoom:1,px:0,pz:0,fit:10,zmin:.38,zmax:1.2};
function camInsets(W,H){const cr=$q('canvas.dkgl',root).getBoundingClientRect(),R=s=>{const e=$q(s,root);return e&&e.offsetParent!==null?e.getBoundingClientRect():null;};
  const ins={l:6,r:6,t:6,b:6},hh=R('.dkh'),ff=R('.dkf');if(hh)ins.t=Math.max(ins.t,hh.bottom-cr.top+2);if(ff)ins.b=Math.max(ins.b,cr.bottom-ff.top+2);
  return ins;}
function fitCam(){if(!T3||!G)return;const cv=$q('canvas.dkgl',root);const W=cv.clientWidth||300,H=cv.clientHeight||300;T3.R.setSize(W,H,false);const cam=T3.cam;cam.aspect=W/H;cam.fov=W<H?55:45;
  const ins=camInsets(W,H),rw=Math.max(80,W-ins.l-ins.r),rh=Math.max(80,H-ins.t-ins.b),cx=ins.l+rw/2,cy=ins.t+rh/2;T3.ins=ins;
  cam.setViewOffset(W,H,-(cx-W/2),-(cy-H/2),W,H);
  const m=G.room,hx=m.w/2+.6,hz=m.h/2+.6,pts=[];[-hx,hx].forEach(x=>[-hz,hz].forEach(z=>[0,.9].forEach(y=>pts.push(new THREE.Vector3(x,y,z)))));const v=new THREE.Vector3();
  const fits=d=>{placeCam(0,0,d);cam.updateMatrixWorld(true);return pts.every(p=>{v.copy(p).project(cam);const px=(v.x+1)/2*W,py=(1-v.y)/2*H;return v.z<1&&px>=ins.l&&px<=W-ins.r&&py>=ins.t&&py<=H-ins.b;});};
  let lo=2,hi=120;for(let i=0;i<28;i++){const md=(lo+hi)/2;if(fits(md))hi=md;else lo=md;}CAM.fit=hi;
  applyCam();T3.resized=false;T3.dirty=true;}
function placeCam(px,pz,d){const cam=T3.cam;cam.position.set(px+Math.sin(CAM.az)*Math.cos(CAM.el)*d,Math.sin(CAM.el)*d,pz+Math.cos(CAM.az)*Math.cos(CAM.el)*d);cam.lookAt(px,0,pz);}
function applyCam(){if(!T3||!G)return;CAM.zoom=Math.min(CAM.zmax,Math.max(CAM.zmin,CAM.zoom||1));
  const k=Math.min(1,Math.max(.12,(CAM.zmax-CAM.zoom)/(CAM.zmax-CAM.zmin))),lx=G.room.w/2*k,lz=G.room.h/2*k;   // чем ближе, тем дальше можно сдвинуть; поле не уезжает
  CAM.px=Math.min(lx,Math.max(-lx,CAM.px));CAM.pz=Math.min(lz,Math.max(-lz,CAM.pz));
  placeCam(CAM.px,CAM.pz,CAM.fit*CAM.zoom);T3.cam.updateMatrixWorld(true);T3.dirty=true;}
function setZoom(z){CAM.zoom=z;applyCam();}
function groundAt(x,y){const cv=$q('canvas.dkgl',root),b=cv.getBoundingClientRect();T3.cam.updateMatrixWorld();T3.ray.setFromCamera(new THREE.Vector2((x-b.left)/b.width*2-1,-(y-b.top)/b.height*2+1),T3.cam);const p=new THREE.Vector3();return T3.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p)?p:null;}
function panBy(x0,y0,x1,y1){if(!T3||!G)return;const a=groundAt(x0,y0),b=groundAt(x1,y1);if(!a||!b)return;CAM.px+=a.x-b.x;CAM.pz+=a.z-b.z;applyCam();}
// ---------- 3D-кубик d4 (как кубики игры: тетраэдр с цифрами на гранях; рисуется в прямоугольник кнопки) ----------
function initDie(){if(!T3)return;const look={bg:'#e2b04a',fg:'#2a1d05',edge:0x8c6522,metal:.45};
  const numTex=n=>{const k=128,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');g.fillStyle=look.bg;g.fillRect(0,0,k,k);g.fillStyle=look.fg;g.font=`800 60px 'Alegreya Sans',sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n,k/2,k*.6);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;};
  const src=new THREE.TetrahedronGeometry(1.15,0),base=src.toNonIndexed(),pos=base.attributes.position,n=pos.count/3,grp=new THREE.Group(),faces=[];
  for(let f=0;f<n;f++){const a=new THREE.Vector3().fromBufferAttribute(pos,f*3),b=new THREE.Vector3().fromBufferAttribute(pos,f*3+1),c=new THREE.Vector3().fromBufferAttribute(pos,f*3+2);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray()],3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute([.05,.12,.95,.12,.5,.95],2));g.computeVertexNormals();
    grp.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:numTex(f+1),roughness:.35,metalness:look.metal,flatShading:true})));
    const nrm=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a)).normalize();
    const up=new THREE.Vector3().subVectors(c,a.clone().add(b).multiplyScalar(.5));up.addScaledVector(nrm,-up.dot(nrm)).normalize();
    const rt=new THREE.Vector3().crossVectors(up,nrm);faces.push(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt,up,nrm)).invert());}
  grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(src.clone().scale(1.005,1.005,1.005)),new THREE.LineBasicMaterial({color:look.edge})));
  const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xfff0d0,0x301018,1.05));const dl=new THREE.DirectionalLight(0xffffff,1.2);dl.position.set(2,4,4);sc.add(dl);sc.add(grp);
  const cam=new THREE.PerspectiveCamera(30,1,.1,20);cam.position.set(0,.45,3.75);cam.lookAt(0,0,0);
  T3.die={sc,cam,grp,faces,q:new THREE.Quaternion(),q0:new THREE.Quaternion(),qT:new THREE.Quaternion(),w:new THREE.Vector3(),mode:'idle',t0:0,val:0,y:0,k:1,tilt:new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12,0,0))};}
function dieBusy(){const d=T3&&T3.die;return !!(d&&(d.mode==='tumble'||d.mode==='settle'));}
function dieRoll(v){const d=T3&&T3.die;if(!d||!(v>=1&&v<=4))return;d.val=v;d.qT.copy(d.tilt).multiply(d.faces[v-1]);
  if(fast){d.q.copy(d.qT);d.mode='still';return;}
  d.mode='tumble';d.t0=performance.now();d.w.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(16+Math.random()*6);SND('dice');}
function stepDie(d,now){const t=now/1000;
  if(G&&G.phase==='hero'&&!G.turn.rolled&&d.mode!=='idle')d.mode='idle';
  if(d.mode==='idle'){d.q.setFromEuler(new THREE.Euler(.5+Math.sin(t*.9)*.15,t*.9,.2));d.y=Math.sin(t*2.2)*.05;d.k=1;}
  else if(d.mode==='tumble'){const ang=d.w.length()/40;if(ang>0)d.q.premultiply(new THREE.Quaternion().setFromAxisAngle(d.w.clone().normalize(),ang));d.w.multiplyScalar(.95);d.y=Math.abs(Math.sin((now-d.t0)/90))*.2;
    if(now-d.t0>620){d.q0.copy(d.q);d.mode='settle';d.t0=now;}}
  else if(d.mode==='settle'){const k=Math.min(1,(now-d.t0)/300),e=1-Math.pow(1-k,3);THREE.Quaternion.slerp(d.q0,d.qT,d.q,e);d.y=(1-e)*.12;d.k=1+Math.sin(k*Math.PI)*.12;if(k>=1){d.mode='still';render();}}
  else if(d.mode==='still'){d.q.copy(d.qT);d.y=0;d.k=1;}
  d.grp.quaternion.copy(d.q);d.grp.position.y=d.y;d.grp.scale.setScalar(d.k);}
function renderDie(now){const d=T3.die,b=root&&$q('.dkr .dkd4',root);if(!d||!b||!b.offsetParent)return;const cv=$q('canvas.dkgl',root),cr=cv.getBoundingClientRect(),r=b.getBoundingClientRect();
  const sz=Math.min(r.width,r.height);if(sz<24)return;const x=r.right-cr.left-sz,y=r.top-cr.top;
  stepDie(d,now);const R=T3.R,yb=cr.height-y-sz;R.setScissorTest(true);R.setViewport(x,yb,sz,sz);R.setScissor(x,yb,sz,sz);R.autoClear=false;R.clearDepth();R.render(d.sc,d.cam);R.autoClear=true;R.setScissorTest(false);R.setViewport(0,0,cr.width,cr.height);}
function pick(x,y){if(!T3||!G)return null;const cv=$q('canvas.dkgl',root),b=cv.getBoundingClientRect();const v=new THREE.Vector2((x-b.left)/b.width*2-1,-(y-b.top)/b.height*2+1);
  T3.cam.updateMatrixWorld();T3.ray.setFromCamera(v,T3.cam);const pl=new THREE.Plane(new THREE.Vector3(0,1,0),0),p=new THREE.Vector3();if(!T3.ray.ray.intersectPlane(pl,p))return null;
  const c=Math.round(p.x+(G.room.w-1)/2),r=Math.round(p.z+(G.room.h-1)/2);return E.inB(G,r,c)?[r,c]:null;}
const ringGeo=()=>{const g=new THREE.RingGeometry(.3,.42,24);g.rotateX(-Math.PI/2);return g;};
const tileGeo=()=>{const g=new THREE.PlaneGeometry(.92,.92);g.rotateX(-Math.PI/2);return g;};
function sync3D(){if(!T3||!G)return;if(T3.roomKey!==G.node)buildScene();const m=G.room;
  // объекты на клетках (рычаги, жаровни, завалы, ворота, кристаллы)
  m.cells.forEach((k,i)=>{if(k.mesh&&k.t==='.'&&k.mesh.visible){k.mesh.visible=false;if(k.light)k.light.visible=false;}
    if(k.flame){k.flame.visible=!!k.lit;k.light.visible=!!k.lit;}
    if(k.handle)k.handle.rotation.z=k.pulled===m.round||k.prog>0?-.6:.6;
    if(k.glow&&m.obj.done){k.glow.material.emissiveIntensity=.05;if(k.light)k.light.visible=false;}});
  // подсветки
  const h=E.curHero(G);const key=JSON.stringify([G.node,m.round,G.phase,G.cur,h&&[h.r,h.c,G.turn.od,G.turn.rolled,G.turn.combat,G.turn.inter],sel,info,m.cells.map(x=>[x.oil,x.fire,x.poison,x.acid,x.water,x.barrier,x.trap,x.snare,x.lit,x.t]),m.cur.map(c=>c.uid),m.next.map(c=>c.uid),G.heroes.map(x=>[x.r,x.c,x.down]),E.liveMons(G).map(x=>[x.uid,x.r,x.c])]);
  if(key!==T3.decoKey){T3.decoKey=key;const D3=T3.deco;while(D3.children.length){const o=D3.children.pop();if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();}
    const tile=(r,c,col,op,y)=>{const [x,z]=XZ(r,c);const t=new THREE.Mesh(tileGeo(),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false}));t.position.set(x,y||.02,z);D3.add(t);return t;};
    const ring=(r,c,col,op)=>{const [x,z]=XZ(r,c);const t=new THREE.Mesh(ringGeo(),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false}));t.position.set(x,.03,z);D3.add(t);return t;};
    m.cells.forEach((k,i)=>{const r=Math.floor(i/m.w),c=i%m.w;
      if(k.water)tile(r,c,0x2a6aff,.33,.015);if(k.oil)tile(r,c,0x3a2a10,.6,.016);if(k.fire){const t=tile(r,c,0xff6a20,.55,.017);t.userData.fire=1;}
      if(k.poison)tile(r,c,0x40c040,.4,.018);if(k.acid)tile(r,c,0xc8e040,.4,.019);if(k.circle)ring(r,c,0xffd27a,.35);
      if(k.trap){const t=tile(r,c,0xa02020,.45,.021);}
      if(k.snare&&G.heroes.length)tile(r,c,0x8a6a30,.35,.021);
      if(k.barrier>0){const [x,z]=XZ(r,c);const b=new THREE.Mesh(new THREE.BoxGeometry(.9,.7,.9),new THREE.MeshStandardMaterial({color:0x7a8aa0,transparent:true,opacity:.6}));b.position.set(x,.35,z);D3.add(b);}});
    if(isDarkRoom()){for(let r=0;r<m.h;r++)for(let c=0;c<m.w;c++){if(!E.lit(G,r,c))tile(r,c,0x000000,.42,.025);}}
    // карты злодеяния: отмеченные клетки (красные — в конце раунда, оранжевые — в следующем)
    m.cur.forEach(cd=>cd.cells.forEach(([r,c])=>{const t=tile(r,c,0xff2020,.42,.022);t.userData.pulse=1;}));
    m.next.forEach(cd=>cd.cells.forEach(([r,c])=>{tile(r,c,0xff9a20,.25,.022);}));
    if(G.phase==='hero'&&h){ring(h.r,h.c,0xffd27a,.95);
      if(myTurn()){
        if(sel){targetsOf().forEach(t=>{const tl=tile(t.r,t.c,sel.kind==='combat'?0xff4030:0x40c0ff,.38,.03);});}
        else if(G.turn.rolled&&G.turn.od>0)E.reach(G,h,G.turn.od).forEach(p=>{if(p.d>0)ring(p.r,p.c,0xffd27a,.55);});}}
    if(info&&info.uid){const x=m.mons.find(q=>q.uid===info.uid&&q.hp>0);if(x&&x.intent&&x.intent.type==='attack'){const t=G.heroes[x.intent.target];if(t&&E.alive(t))ring(t.r,t.c,0xff4030,.8);}}
    T3.dirty=true;}
  // фигуры
  const want=new Set();
  G.heroes.forEach(x=>{if(!x.inRoom)return;const id='h'+x.i;want.add(id);let u=T3.units.get(id);if(!u){u=mkUnit(id,E.heroDef(x.cls).model,true,x);T3.units.set(id,u);}u.r=x.r;u.c=x.c;u.down=x.down;});
  E.liveMons(G).forEach(x=>{const id='m'+x.uid;want.add(id);let u=T3.units.get(id);if(!u){const d=E.monDef(x.id);u=mkUnit(id,d.model,false,x,d);T3.units.set(id,u);}u.r=x.r;u.c=x.c;});
  T3.units.forEach((u,id)=>{if(!want.has(id)){u.dying=u.dying||performance.now();}});
  T3.dirty=true;}
// t157: ходьба как в «Спуске» — фигура идёт по клеткам фактического пути, по шагу за раз, лицом по ходу, с лёгким «подскоком».
// Пока кто-то идёт, ввод и ИИ ждут (pump откладывается), кнопки не нажимаются.
const STEP_MS=230;
function walkQueue(e){if(fast||!T3||!e.path||e.path.length<2)return;const id=e.uid!=null?'m'+e.uid:'h'+e.i;const u=T3.units.get(id);if(!u)return;
  const now=performance.now();const steps=e.path.slice(1).map(p=>[p[0],p[1]]);
  u.path=(u.path&&u.path.length?u.path:[]).concat(steps);
  let ms=0;for(let i=0;i<u.path.length;i++){const a=i?u.path[i-1]:[e.path[0][0],e.path[0][1]],b=u.path[i];ms+=STEP_MS*(a[0]!==b[0]&&a[1]!==b[1]?1.25:1);}
  T3.walkEnd=Math.max(T3.walkEnd||0,now+ms+700);   // страховка: вкладка скрыта / кадры не идут — не зависнуть
  if(root)root.classList.add('walk');}
function walking(){if(!T3||fast)return false;let w=false;T3.units.forEach(u=>{if((u.path&&u.path.length)||u.seg)w=true;});
  if(w&&performance.now()>(T3.walkEnd||0)){T3.units.forEach(u=>{u.path=null;u.seg=null;});w=false;}
  return w;}
function stepUnit(u,now){const g=u.g;
  if(!u.seg&&u.path&&u.path.length){const [r,c]=u.path.shift();const [x,z]=XZ(r,c);const diag=Math.abs(x-g.position.x)>.5&&Math.abs(z-g.position.z)>.5;
    u.seg={x0:g.position.x,z0:g.position.z,x,z,t0:now,dur:STEP_MS*(diag?1.25:1)};u.yaw=Math.atan2(x-g.position.x,z-g.position.z);SND('step');}
  if(u.seg){const S=u.seg,k=Math.min(1,(now-S.t0)/S.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    g.position.x=S.x0+(S.x-S.x0)*e;g.position.z=S.z0+(S.z-S.z0)*e;g.position.y=Math.sin(k*Math.PI)*.12;
    if(k>=1){g.position.y=0;u.seg=null;if(!(u.path&&u.path.length)&&!walking()&&root){root.classList.remove('walk');render();}}
    return true;}
  return false;}
function isDarkRoom(){return G&&(G.room.tpl.modifiers.includes('darkroom')||G.room.darkRound===G.room.round);}
function mkUnit(id,model,hero,x,d){const g=new THREE.Group();T3.SC.add(g);const [px,pz]=XZ(x.r,x.c);g.position.set(px,0,pz);
  const col=hero?new THREE.Color(COL[x.i]):new THREE.Color(0xe0523a);
  const rim=new THREE.Mesh(new THREE.RingGeometry(.3,.38,24),new THREE.MeshBasicMaterial({color:col,toneMapped:false}));rim.rotation.x=-Math.PI/2;rim.position.y=.03;g.add(rim);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.34,.36,.05,20),new THREE.MeshStandardMaterial({color:0x1a1c22,roughness:.8}));base.position.y=.025;g.add(base);
  const u={g,r:x.r,c:x.c,hero,yaw:hero?Math.PI:0,fig:null};
  // пока модель грузится — портрет
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:T3.TL.load(hero?PORT(x.portrait):d.img),depthTest:true}));sp.scale.setScalar(.6);sp.position.y=.5;g.add(sp);u.sp=sp;
  const rec=loadModel(model);const put=()=>{if(!rec.mesh)return;const s=hero?.73*(model==='hero_gnome_warrior'?.75:model==='hero_alchemist'?.9:1):(d.scale||.6);const mm=rec.mesh.clone();mm.scale.setScalar(s);mm.position.y=hero?.5*s+.05:-(rec.minY)*s+.05;
    const w=new THREE.Group();w.add(mm);g.add(w);u.fig=w;g.remove(sp);sp.material.map&&sp.material.map.dispose();sp.material.dispose();u.sp=null;
    if(d&&d.kind==='boss'){g.scale.setScalar(1.25);}};
  if(rec&&rec.mesh)put();else if(rec)rec.wait.push(put);
  return u;}
function frame(now){if(!T3||T3.stop){if(T3&&T3.stop){try{T3.R.dispose();}catch(e){}T3=null;}return;}requestAnimationFrame(frame);
  if(!root||root.hidden||!G||document.hidden)return;
  if(now-T3.last<30)return;const dt=Math.min(.1,(now-T3.last)/1000);T3.last=now;
  if(T3.resized)fitCam();
  let moving=false;
  T3.units.forEach((u,id)=>{const [x,z]=XZ(u.r,u.c);const g=u.g;const dx=x-g.position.x,dz=z-g.position.z;
    if(stepUnit(u,now)){moving=true;}
    else if(Math.hypot(dx,dz)>.01){moving=true;g.position.x+=dx*Math.min(1,dt*9);g.position.z+=dz*Math.min(1,dt*9);u.yaw=Math.atan2(dx,dz);}
    if(u.fig){let d=u.yaw-u.fig.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));u.fig.rotation.y+=d*Math.min(1,dt*8);u.fig.rotation.z=u.down?Math.PI/2*.9:0;u.fig.position.y=u.down?.12:0;}
    if(u.dying){const k=(now-u.dying)/450;g.scale.setScalar(Math.max(0.01,1-k));moving=true;if(k>=1){T3.SC.remove(g);disposeGroup(g);T3.units.delete(id);const l=T3.labels.get(id);if(l){l.remove();T3.labels.delete(id);}}}});
  T3.flames.forEach(f=>{const s=1+Math.sin(now/120+f.ph)*.12+Math.sin(now/53+f.ph)*.06;f.o.scale.setScalar(s);if(f.L)f.L.intensity=1.1*s;});
  if(T3.deco)T3.deco.children.forEach(o=>{if(o.userData.pulse)o.material.opacity=.3+.2*Math.sin(now/180);if(o.userData.fire)o.material.opacity=.45+.15*Math.sin(now/90);});
  G.room.cells.forEach(k=>{if(k.t==='K'&&k.mesh)k.mesh.rotation.y=now/700;if(k.t==='P'&&k.mesh)k.mesh.rotation.z=now/900;});
  T3.R.render(T3.SC,T3.cam);
  renderDie(now);
  labels();}
function labels(){const lay=$q('.dklab',root);if(!lay)return;const cv=$q('canvas.dkgl',root),W=cv.clientWidth,H=cv.clientHeight;const v=new THREE.Vector3();
  const seen=new Set();
  T3.units.forEach((u,id)=>{if(u.dying)return;seen.add(id);let el=T3.labels.get(id);if(!el){el=document.createElement('div');el.className='lab'+(u.hero?' h':'');lay.appendChild(el);T3.labels.set(id,el);}
    v.set(u.g.position.x,u.hero?1.05:1.0,u.g.position.z).project(T3.cam);const x=(v.x+1)/2*W,y=(1-v.y)/2*H;el.style.left=x+'px';el.style.top=y+'px';
    let html='';
    if(u.hero){const hh=G.heroes[+id.slice(1)];const tg=Object.keys(hh.tags).filter(k=>hh.tags[k]>0).map(k=>TAGI[k]).join('');html=`${tg?`<span class="tg">${tg}</span>`:''}<span class="hb"><i style="width:${hh.hp/hh.hpMax*100}%"></i></span>`;}
    else{const mm=G.room.mons.find(q=>q.uid===+id.slice(1));if(!mm)return;const it=mm.intent;const cls=it?it.type==='defend'?'def':it.type==='special'?'sp':it.type==='shift'?'sh':'':'sh';
      const tg=Object.keys(mm.tags).filter(k=>mm.tags[k]>0).map(k=>TAGI[k]).join('');
      html=`${it&&G.phase==='hero'||it&&G.phase==='monsters'?`<span class="ic ${cls}">${intentTxt(mm)}</span>`:''}${tg?`<span class="tg">${tg}</span>`:''}<span class="hb"><i style="width:${mm.hp/mm.hpMax*100}%"></i></span>`;}
    if(el._h!==html){el._h=html;el.innerHTML=html;}});
  T3.labels.forEach((el,id)=>{if(!seen.has(id)){el.remove();T3.labels.delete(id);}});}
function screenOf(r,c,hgt){if(!T3||!G)return null;T3.cam.updateMatrixWorld();const [x,z]=XZ(r,c);const v=new THREE.Vector3(x,hgt||.8,z).project(T3.cam);const cv=$q('canvas.dkgl',root);return {x:(v.x+1)/2*cv.clientWidth,y:(1-v.y)/2*cv.clientHeight};}
function floatAt(r,c,txt,cls){if(fast||!root||r==null)return;const p=screenOf(r,c,.9);if(!p)return;const el=document.createElement('div');el.className='fl '+(cls||'');el.textContent=txt;el.style.left=p.x+'px';el.style.top=p.y+'px';$q('.dks',root).appendChild(el);setTimeout(()=>el.remove(),1150);}
function floatHero(i,txt,cls){const h=G&&G.heroes[i];if(h)floatAt(h.r,h.c,txt,cls);}
return {setup,start,quit,render,pump,tapCell,onAct,set fast(v){fast=!!v;},get fast(){return fast;},set auto(v){auto=!!v;},get auto(){return auto;},pick,screenOf,get busy(){return busy;},get sel(){return sel;},menu,cam:()=>({...CAM,ins:T3&&T3.ins}),setZoom,panBy,die:()=>T3&&T3.die?{mode:T3.die.mode,val:T3.die.val}:null,walking:()=>walking(),unitXZ:id=>{const u=T3&&T3.units.get(id);return u?[u.g.position.x,u.g.position.z]:null;},XZ:(r,c)=>XZ(r,c)};
})(DK,DKAI);

window.DARK={on:true,E:DK,AI:DKAI,UI:DKUI,G:null,
  // кнопка в меню «Играть» (index.html вставляет её между маркерами DARKNESS)
  menuBtn(){return '<button type="button" class="mmtut" data-m="darkness"><i>\u263E</i><span><b>Время тьмы</b><small>Тактика: 1\u20134 героя, часы угрозы, босс</small></span><em>BETA</em></button>';},
  setup(){return DKUI?DKUI.setup():Promise.resolve(null);},
  start(cfg){if(DKUI)DKUI.start(cfg);}};
})();
