// монстры «Спуска»: заметив героя (в своём зале или не дальше 5 шагов), идут к ближайшему по 1 клетке за раунд.
// Дошёл до героя — нападает сам. Мимик притворяется сундуком и не двигается.
// боссы «Спуска»: страж лестницы в конце каждого уровня; 7 по кругу (огр — 1-й этаж), каждый следующий круг — сильнее (+3 ♥, +2 к сложности)
const BOSSES=[
  {n:'Огр-вышибала',img:'img/mon-troll.jpg',dc:13,hp:5,dmg:1,push:1,loot:[50,80],d:'Пещерный огр с дубиной, сторож первой лестницы. Бьёт наотмашь: раненого героя отшвыривает на клетку назад.'},
  {n:'Король крыс',img:'img/mon-rat.jpg',dc:14,hp:5,dmg:1,loot:[60,90],summon:1,d:'Огромная крыса в короне из костей. Каждые два раунда зовёт на помощь крысу из щелей.'},
  {n:'Костяной лорд',img:'img/mon-skeleton.jpg',dc:15,hp:6,dmg:1,undead:1,regen:1,loot:[70,100],d:'Скелет в истлевшей мантии. Каждые два раунда собирает себя по кусочку: +1 ♥.'},
  {n:'Королева пауков',img:'img/mon-spider.jpg',dc:15,hp:6,dmg:1,stunHit:1,loot:[70,100],d:'Паучиха размером с телегу. Её яд сковывает: раненый ею герой пропускает ход.'},
  {n:'Повелитель огня',img:'img/mon-imp.jpg',dc:16,hp:6,dmg:2,loot:[80,120],d:'Пылающий демон. Бьёт сильно: −2 ♥ за удар.'},
  {n:'Огненный вождь',img:'img/mon-firechief.jpg',dc:16,hp:7,dmg:1,burn:3,loot:[85,130],how:'ткнул в тебя пылающим факелом',win:'Факел вождя шипит и гаснет, а маска-череп с треском раскалывается надвое.',d:'Рогатый вождь в маске из черепа, страж лестницы. Перья на его плечах тлеют, а факел в руке ревёт, как живой. Проиграешь бой — огонь перекинется на тебя: ожог на 3 хода (−3 к d20 в бою, +1 к броску d4).'},
  {n:'Вожак минотавров',img:'img/mon-minotaur.jpg',dc:17,hp:8,dmg:1,armor:1,loot:[90,140],d:'Минотавр в латах. Броня гасит удары: каждый удар героя на 1 слабее (но не меньше 1).'}];
function bossOf(x){const b=BOSSES[x.boss||0],tier=Math.floor((S.depth-1)/BOSSES.length);
  return {...b,boss:true,n:tier?`${b.n} ${['','II','III','IV','V'][Math.min(4,tier)]}`:b.n,hp:Math.ceil((b.hp+tier*3)*(1+.12*scnK())),dc:b.dc+tier*2};}
// здоровье монстра «Спуска»: от силы монстра и глубины; быстрые (крыса, паук, бес, вампир) ходят на 2 клетки
const MON_HP_PLUS=1;   // t181 (ПРЕДЛОЖЕНИЕ): +1 ♥ всем монстрам «Спуска», включая стрелков, элиту и самозванца; боссы (bossOf().hp) не тронуты
function monHp(i){const m=MONSTERS[i]||{dc:12},h=(m.dc<=10?2:m.dc<=12?3:m.dc<=14?4:5)+Math.floor((S.depth-1)/2);return (scnK()?Math.ceil(h*(1+.12*scnK())):h)+MON_HP_PLUS;}   // t169: после 10-го этажа +12% за каждые 2 этажа; t181: каждому монстру (не боссу) +1 ♥
const MSPD={0:2,4:2,8:2,9:2};
const passOpen=(r,c,d)=>{const a=cell(r,c),r2=r+D[d][0],c2=c+D[d][1];if(!inB(r2,c2))return false;const b=cell(r2,c2);return a.rev&&b.rev&&a.arrows.includes(d)&&b.arrows.includes(OPP[d]);};
// clear — путь в обход занятых клеток (вещь, ловушка, торговец, другой монстр, лестница, павший герой):
// раньше путь шёл «сквозь» вещь, а шаг на неё запрещён — монстр вставал перед вещью и замирал навсегда
function monFree(r,c){const t=cell(r,c);return !t.ev&&!t.stairs&&!t.stairsHid&&!t.block&&!t.swall&&!scnSolid(t)&&!S.players.some(q=>q.mode==='dead'&&q.r===r&&q.c===c);}
async function hitStoneWall(r,c,wr,wc,who){const t=cell(wr,wc);if(!t||!t.swall)return;faceMon(r,c,wr,wc);lookCell(wr,wc,2500);await wait(MON_LOOK);const dmg=Math.max(1,who.dmg||1);t.swall.hp=Math.max(0,t.swall.hp-dmg);sfx('wall');if(t.swall.hp<=0){t.swall=null;addLog(`${who.n} разбивает щит-баррикаду в щепки!`);toast(`🛡 ${who.n} сломал щит-баррикаду!`,2000);}else{addLog(`${who.n} бьёт по щиту-баррикаде: −${dmg} ♥ (осталось ${t.swall.hp}/${t.swall.maxHp}).`);toast(`🛡 Баррикада: ${t.swall.hp}/${t.swall.maxHp} ♥`,1800);}boardDirty=true;boardFull=true;render();await wait(MON_STEP);}
function heroPath(r,c,limit,clear,only){   // шаг к ближайшему живому герою по открытым проходам (t169: и к «приманке» сценария; only — только к ней)
  const heroes=new Map();if(!only)S.players.forEach(q=>{if(alive(q)&&!(q.invis>0))heroes.set(q.r*N+q.c,q);});if(COOP())scnBait().forEach(t=>heroes.set(t.r*N+t.c,t));
  const prev=new Map([[r*N+c,null]]),q=[[r,c,0]];
  const bad=(a2,b2)=>clear&&!heroes.has(a2*N+b2)&&!monFree(a2,b2);
  for(let i=0;i<q.length;i++){const [a,b,dd]=q[i];const h=heroes.get(a*N+b);
    if(h&&i>0){let k=a*N+b;while(prev.get(k)!==r*N+c)k=prev.get(k);return {step:[Math.floor(k/N),k%N],hero:h,dist:dd};}
    if(dd>=limit)continue;
    for(const d of ['U','R','D','L']){if(!passOpen(a,b,d))continue;const a2=a+D[d][0],b2=b+D[d][1],k2=a2*N+b2;if(prev.has(k2)||bad(a2,b2))continue;prev.set(k2,a*N+b);q.push([a2,b2,dd+1]);}
    for(const [d1,d2] of [['U','L'],['U','R'],['D','L'],['D','R']]){   // по диагонали — как герои: обе клетки сбоку свободны, угол не срезать
      if(!passOpen(a,b,d1)||!passOpen(a,b,d2)||!passOpen(a+D[d1][0],b+D[d1][1],d2)||!passOpen(a+D[d2][0],b+D[d2][1],d1))continue;
      const a2=a+D[d1][0]+D[d2][0],b2=b+D[d1][1]+D[d2][1],k2=a2*N+b2;if(prev.has(k2)||bad(a2,b2))continue;prev.set(k2,a*N+b);q.push([a2,b2,dd+1]);}}
  return null;}
function bossHitFx(b,h,hp0,br,bc){if(b.stunHit&&alive(h)&&h.hp<hp0){h.stun=Math.max(h.stun||0,1);addLog(`Яд сковал героя ${h.name}: он пропустит ход.`);}
  // огр: раненого героя отбрасывает на 1 клетку от босса (по открытому проходу, на свободную клетку; без случайности)
  if(b.push&&alive(h)&&h.hp<hp0&&br!=null){const d0=cheb(h.r,h.c,br,bc);
    const ways=[['U'],['R'],['D'],['L'],['U','L'],['U','R'],['D','L'],['D','R']];
    for(const w of ways){const [d1,d2]=w;
      if(!passOpen(h.r,h.c,d1))continue;
      if(d2&&(!passOpen(h.r,h.c,d2)||!passOpen(h.r+D[d1][0],h.c+D[d1][1],d2)||!passOpen(h.r+D[d2][0],h.c+D[d2][1],d1)))continue;
      const r=h.r+D[d1][0]+(d2?D[d2][0]:0),c=h.c+D[d1][1]+(d2?D[d2][1]:0),t=cell(r,c);
      if(cheb(r,c,br,bc)<=d0||t.ev||t.stairs||t.block||t.swall||S.players.some(q=>q!==h&&q.r===r&&q.c===c))continue;
      h.r=r;h.c=c;newLeg(h);boardDirty=true;addLog(`${b.n} отшвыривает героя ${h.name} назад.`);break;}}}
// t177 (ПРЕДЛОЖЕНИЕ): босс «Спуска» ходит, как монстры: до BOSS_SPD клеток за фазу к ближайшему герою (может покинуть логово),
// по открытым проходам, не сквозь стены; герой рядом — бьёт (удар тратит оставшийся шаг, как у быстрых монстров). Скованный льдом стоит.
const BOSS_SPD=2,BOSS_SENSE=12;   // t177: босс чует отряд за 12 шагов по открытым проходам (в «Тьме» — за 3) и выходит навстречу
async function bossesAct(){
  const list=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.rev&&x.ev==='boss')list.push([r,c]);}
  for(let [r,c] of list){let x=cell(r,c);if(!x.rev||x.ev!=='boss')continue;
    const b=bossOf(x),rm=roomAt(r,c);
    if(!x.awake){if(!S.players.some(q=>alive(q)&&roomAt(q.r,q.c)===rm)&&!(coopOn()&&heroPath(r,c,scnDark()?3:BOSS_SENSE)))continue;x.awake=true;x.bt=0;sfx('bossWake');addLog(`${b.n} поднимается навстречу отряду!`);toast(`${b.n} пробудился!`,2200);continue;}
    if(x.frz>0){addLog(`${b.n} скован льдом.`);continue;}   // t171: «Ледяные оковы»
    if(x.stunT>0){x.stunT--;if(!x.stunT&&S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.ccEnd)TV_SKILLS.ccEnd(x);addLog(`${b.n} оглушён и пропускает ход.`);continue;}
    if(x.stunT>0){x.stunT--;addLog(`${b.n} оглушён и не ходит${x.stunT?'':' — в следующем раунде встанет'}.`);boardDirty=true;boardFull=true;continue;}   // t247: «Натиск» орка
    if(x.iceFall){addLog(`${b.n} лежит на льду и не может встать.`);continue;}   // t235: упал на ледяной луже
    if(S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.slowSkip&&TV_SKILLS.slowSkip(x,b.n))continue;
    if(x.oilSk>0){x.oilSk=x.oilSk-1>0?x.oilSk-1:null;addLog(`${b.n} выбирается из масла — пропускает ход${x.oilSk?` (замедлен ещё на ${x.oilSk} х.)`:''}.`);boardDirty=true;continue;}   // t211
    x.bt=(x.bt||0)+1;
    if(b.regen&&x.hp<x.hpMax&&x.bt%2===0){x.hp++;   // t169 (ПРЕДЛОЖЕНИЕ): +1 ♥ раз в 2 раунда — раньше на 10-м этаже отряд не мог пробить реген
      addLog(`${b.n} собирает себя: ${x.hp} из ${x.hpMax} ♥.`);}
    if(b.summon&&x.bt%2===0){const sp=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const r2=r+dr,c2=c+dc;if(!(dr||dc)||!inB(r2,c2))continue;const t=cell(r2,c2);
        if(t.rev&&!t.block&&!t.swall&&!t.ev&&!t.so&&!t.stairs&&roomAt(r2,c2)===rm&&!S.players.some(q=>alive(q)&&q.r===r2&&q.c===c2))sp.push(t);}
      if(sp.length){const t=sp[Math.floor(RNG()*sp.length)];Object.assign(t,{ev:'monster',mon:0,visited:false,awake:true,hp:monHp(0),hpMax:monHp(0)});sfx('monsterSpawn');addLog(`${b.n} зовёт крысу из щели!`);}}
    for(let st=0;st<(coopOn()?BOSS_SPD:1);st++){
    const pth=heroPath(r,c,1);
    if(pth&&pth.dist===1&&pth.hero.bait){await scnBaitHit(pth.hero,b,r,c);if(S.scnFail){boardDirty=true;render();return;}break;}
    if(!(pth&&pth.dist===1)){if(!coopOn())break;   // t177: шаг к герою
      const go=heroPath(r,c,40,true)||heroPath(r,c,40,false);if(!go||go.dist<=1)break;
      const [nr,nc]=go.step,t=cell(nr,nc);
      if(t.swall){await hitStoneWall(r,c,nr,nc,b);break;}
      if(t.ev||t.stairs||t.stairsHid||t.block||scnSolid(t)||S.players.some(q=>q.r===nr&&q.c===nc&&(alive(q)||q.mode==='dead')))break;
      if(st===0){lookCell(r,c,2500);await wait(MON_LOOK);addLog(`${b.n} идёт на отряд.`);}
      Object.assign(t,{ev:'boss',boss:x.boss,hp:x.hp,hpMax:x.hpMax,awake:true,visited:false,bt:x.bt,from:[r,c],frz:null,brn:x.brn||null,brnBy:x.brnBy??null,trap:null});
      Object.assign(x,{ev:null,boss:null,hp:null,hpMax:null,awake:false,bt:null,frz:null,brn:null,brnBy:null});
      monFxMove(x,t);if(S&&skillFxOn()){['bld','bldBy','pois','poisBy','frostDeb','ccImm','_ccFresh','tvSlow'].forEach(k=>{if(x[k]!=null)t[k]=x[k];x[k]=null;});}r=nr;c=nc;x=t;boardDirty=true;render();lookCell(r,c,2500);await wait(MON_STEP);if(pudStepMon(r,c))break;continue;}
    {const h=pth.hero,hp0=h.hp;addLog(`${b.n} бьёт героя ${h.name}!`);toast(`${b.n} атакует ${h.name}!`,2200);
      S.monObj=b;S.monCell=[r,c];S.modalOwner=h;try{await resolve('monster',h);}finally{S.monObj=null;S.monCell=null;S.modalOwner=null;}bossHitFx(b,h,hp0,r,c);}
    break;}
  }
  boardDirty=true;render();}
// t174: стрелки «Спуска» (бес-огнеметатель, скелет-лучник): цель — герой в 2–4 / 2–5 клетках на прямой видимости (герои и монстры заслоняют)
function monShotTarget(r,c,m){const R=m.ranged,RR=scnDark()?Math.min(2,R.range):R.range;
  const L=S.players.filter(q=>alive(q)&&!(q.invis>0)&&q.mode==='out'&&q.r!=null).map(q=>({q,d:cheb(r,c,q.r,q.c)})).filter(o=>o.d>=R.min&&o.d<=RR&&shotLine(null,r,c,o.q.r,o.q.c));
  L.sort((a,b)=>(a.q.hp-b.q.hp)||(a.d-b.d));return L[0]?L[0].q:null;}
// t177 (ПРЕДЛОЖЕНИЕ): позиция стрелка — клетка в пределах MON_SHIFT шагов по открытым проходам (через свободные клетки),
// откуда виден герой на дистанции 2..дальность. Лучше: не рядом с героем, без ловушки, цель слабее/ближе, путь короче.
const MON_SHIFT=2;
function monFirePos(r0,c0,m){const R=m.ranged,RR=scnDark()?Math.min(2,R.range):R.range;
  const heroes=S.players.filter(q=>alive(q)&&!(q.invis>0)&&q.mode==='out'&&q.r!=null);if(!heroes.length)return null;
  const prev=new Map([[r0*N+c0,null]]),q=[[r0,c0,0]],cand=[];
  const free=(a,b)=>monFree(a,b)&&!heroes.some(h=>h.r===a&&h.c===b)&&!(cell(a,b).rev===false);
  for(let i=0;i<q.length;i++){const [a,b,dd]=q[i];if(i>0)cand.push([a,b,dd]);if(dd>=MON_SHIFT)continue;
    const nb=[];for(const d of ['U','R','D','L'])if(passOpen(a,b,d))nb.push([a+D[d][0],b+D[d][1]]);
    for(const [d1,d2] of [['U','L'],['U','R'],['D','L'],['D','R']])if(passOpen(a,b,d1)&&passOpen(a,b,d2)&&passOpen(a+D[d1][0],b+D[d1][1],d2)&&passOpen(a+D[d2][0],b+D[d2][1],d1))nb.push([a+D[d1][0]+D[d2][0],b+D[d1][1]+D[d2][1]]);
    for(const [a2,b2] of nb){const k=a2*N+b2;if(!inB(a2,b2)||prev.has(k)||!free(a2,b2))continue;prev.set(k,a*N+b);q.push([a2,b2,dd+1]);}}
  const x0=cell(r0,c0),sv={ev:x0.ev};x0.ev=null;   // своя клетка не заслоняет линию
  let best=null;
  try{for(const [a,b,dd] of cand){
    const T=heroes.map(h=>({h,d:cheb(a,b,h.r,h.c)})).filter(o=>o.d>=R.min&&o.d<=RR&&shotLine(null,a,b,o.h.r,o.h.c));if(!T.length)continue;
    T.sort((u,v)=>(u.h.hp-v.h.hp)||(u.d-v.d));const t=T[0],adj=heroes.some(h=>cheb(a,b,h.r,h.c)<=1),x=cell(a,b);
    const sc=(adj?20:0)+(x.ev==='trap'||(roomAt(a,b)&&roomAt(a,b).trap&&!roomAt(a,b).trapDone)?6:0)+t.h.hp*2+t.d*.3+dd*.5;
    if(!best||sc<best.sc)best={a,b,dd,sc,t:t.h};}}
  finally{x0.ev=sv.ev;}
  if(!best)return null;
  const path=[];let k=best.a*N+best.b;while(k!==r0*N+c0){path.unshift([Math.floor(k/N),k%N]);k=prev.get(k);}
  return {path,tg:best.t};}
async function monShoot(r,c,m,q){faceMon(r,c,q.r,q.c);faceHero(q,r,c);if(typeof interruptCursedRitual==='function')interruptCursedRitual(q);const R=m.ranged,b=(q.luck>0?3:0)+curseB(q)+roleB(q,'scout')+(typeof passiveCold==='function'?passiveCold(r,c):0);let hit=false;
  lookCell(r,c,2500);await wait(MON_LOOK);addLog(`${m.n} ${R.verb} в ${q.name}!`);toast(`${m.n}: ${R.w} в ${q.name}!`,2200);sfx('shot');
  S.modalOwner=q;
  try{await modal({icon:R.fx==='fire'?'🔥':'➶',iconImg2:q.portrait!=null?PORTRAITS[q.portrait]:null,tone:'fire',img:m.img,title:`${m.n}: ${R.w}`,sub:`Дальняя атака · ${q.name} уворачивается`,
    text:`${m.n} ${R.verb} издалека в ${q.name}.\n\nУвернуться — Ловкость d20 против ${R.dc}. Провал: −${R.dmg} ♥${shielded(q)?' (но щит Стража примет удар)':''}.`,
    roll:{st:'dex',pl:q,dc:R.dc+(typeof balDc==='function'?balDc():0),bonus:b,bonusText:[q.luck>0?'амулет':'',curseB(q)?penLabel(q):'',roleB(q,'scout')?'разведчик +1':''].filter(Boolean).join(', '),forced:q.jinxTurn?1:0,outcome:(rr,win)=>{
      if(q.luck>0)q.luck--;let t;if(win){sfx('success');t=`Увернулся — ${R.w} пролетела мимо!`;}else if(R.fx==='fire'&&typeof passiveFireImmune==='function'&&passiveFireImmune(q)){t='Огнеупорность: огонь не причиняет вреда.';}
      else{hit=true;t=`Попадание: ${harm(q,{dmg:R.dmg})}.`;}
      addLog(`${m.n} → ${q.name}: ${t}`);return t;}}});}
  finally{S.modalOwner=null;}
  if(typeof passiveAfterMonHit==='function')passiveAfterMonHit(q,cell(r,c),[r,c],hit);
  if(window.shotFx)try{shotFx(r,c,q.r,q.c,hit,R.fx);}catch(e){}
  boardDirty=true;render();
  if(q.hp<=0&&q.mode!=='dead')await die(q,'','☠','Без сил');}
const MON_STEP=430,MON_LOOK=280;   // шаг монстра на экране (анимация шага в 3D — 450 мс) и пауза, пока камера доедет
// t191: поворот к противнику при атаке — 3D (three3d.js) переопределяет; faceHero(герой, r, c) — герой смотрит на клетку, faceMon(r, c, r2, c2) — монстр в клетке (r,c) смотрит на (r2,c2)
function faceHero(p,r,c){}
function faceMon(r,c,r2,c2){}
function lookCell(r,c,ms){}        // 3D (three3d.js) переопределяет: камера к клетке на ms
async function monstersAct(){
  await bossesAct();
  const list=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.rev&&x.ev==='monster'&&!x.visited&&x.mon!==7&&x.tag!=='elite'&&!(x.frz>0)){if(S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.slowSkip&&TV_SKILLS.slowSkip(x,MONSTERS[x.mon].n))continue;if(x.stunT>0){x.stunT--;if(!x.stunT&&S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.ccEnd)TV_SKILLS.ccEnd(x);addLog(`${MONSTERS[x.mon].n} оглушён и не ходит${x.stunT?'':' — в следующем раунде встанет'}.`);boardDirty=true;boardFull=true;continue;}if(x.iceFall){addLog(`${MONSTERS[x.mon].n} лежит на льду и не может встать.`);continue;}if(x.oilSk>0){x.oilSk=x.oilSk-1>0?x.oilSk-1:null;addLog(`${MONSTERS[x.mon].n} выбирается из масла — пропускает ход${x.oilSk?` (замедлен ещё на ${x.oilSk} х.)`:''}.`);boardDirty=true;continue;}if(x.pois>0&&RNG()<0.3){addLog(`${MONSTERS[x.mon].n} ослаблен ядом — пропускает ход.`);continue;}list.push([r,c]);}}   // t203: масло; t235: лёд
  for(let [r,c] of list){
    let x=cell(r,c);if(x.ev!=='monster'||x.visited)continue;
    const mi=x.mon,m=MONSTERS[mi],rm=roomAt(r,c);
    if(x.hpMax==null){x.hpMax=monHp(mi);x.hp=x.hpMax;}
    if(!x.awake){const sees=scnDark()?heroPath(r,c,2):S.players.some(q=>alive(q)&&roomAt(q.r,q.c)===rm)||heroPath(r,c,5);if(!sees)continue;x.awake=true;addLog(`${m.n} заметил отряд и идёт навстречу!`);}
    if(x.fury>0){
      x.fury--;
      let bestA=null,bestD=99;
      for(let ar=0;ar<N;ar++)for(let ac=0;ac<N;ac++){if(ar===r&&ac===c)continue;const ax=cell(ar,ac);if(ax.rev&&isFoe(ax)){const dd=cheb(r,c,ar,ac);if(dd<bestD){bestD=dd;bestA=[ar,ac,ax];}}}
      if(bestA){
        const [ar,ac,ax]=bestA,an=ax.ev==='boss'?bossOf(ax).n:MONSTERS[ax.mon].n;
        if(ax.hpMax==null)ax.hpMax=ax.ev==='boss'?ax.hp:monHp(ax.mon);
        ax.hp=Math.max(0,(ax.hp||1)-2);
        if(typeof window.hitFx==='function')try{window.hitFx({r:ar,c:ac});}catch(e){}
        sfx('monster');
        addLog(`💢 ${m.n} под «Меткой ярости» атакует союзника (${an}): −2 ♥ (${ax.hp}/${ax.hpMax})!`);
        toast(`💢 ${m.n} бьёт ${an}: −2 ♥!`,2000);
        if(ax.hp<=0){
          S.kills=(S.kills||0)+1;sfx('kill');addLog(`💢 ${an} повержен своим соратником!`);
          Object.assign(ax,{ev:null,mon:null,boss:null,hp:null,hpMax:null,awake:false,visited:true,tag:null,elit:null,frz:null,brn:null,fury:null});
        }
        boardDirty=true;boardFull=true;render();await wait(320);
      }else{addLog(`💢 ${m.n} в ярости озирается — рядом нет соратников.`);}
      continue;
    }
    for(let st=0;st<(MSPD[mi]||1);st++){
      if(st===0&&m.ranged){const adj=heroPath(r,c,1),near=!!(adj&&adj.dist===1);
        if(near&&adj.hero.bait&&!monShotTarget(r,c,m)){await scnBaitHit(adj.hero,m,r,c);break;}   // t191: стрелок у алтаря/пленника бьёт его, а не отступает вхолостую   // t174: стрелок бьёт издалека
        let tg=near?null:monShotTarget(r,c,m);if(tg){await monShoot(r,c,m,tg);break;}
        const fp=monFirePos(r,c,m);   // t177: нет выстрела (или герой вплотную) — выйти на выгодную позицию и выстрелить
        if(fp){if(fp.path.length){lookCell(r,c,2500);await wait(MON_LOOK);addLog(`${m.n} ${near?'отступает':'выходит на позицию'} для выстрела.`);toast(`${m.n} ${near?'отступает':'выходит на позицию'}!`,1600);}
          for(const [nr,nc] of fp.path){const t=cell(nr,nc);
            Object.assign(t,{ev:'monster',mon:mi,awake:true,visited:false,hp:x.hp,hpMax:x.hpMax,from:[r,c],trap:null,tag:x.tag||null,elit:x.elit||null,frz:null,brn:x.brn||null,brnBy:x.brnBy??null});Object.assign(x,{ev:null,mon:null,awake:false,hp:null,hpMax:null,tag:null,elit:null,frz:null,brn:null,brnBy:null});
            monFxMove(x,t);if(S&&skillFxOn()){['bld','bldBy','pois','poisBy','frostDeb','ccImm','_ccFresh','tvSlow'].forEach(k=>{if(x[k]!=null)t[k]=x[k];x[k]=null;});}r=nr;c=nc;x=t;boardDirty=true;render();lookCell(r,c,2500);await wait(MON_STEP);if(pudStepMon(r,c))break;}   // t203
          if(x.ev!=='monster'||x.oilSk)break;
          tg=monShotTarget(r,c,m);if(tg)await monShoot(r,c,m,tg);break;}}
      let pth=null;if(x.tag==='wave'){const nb=heroPath(r,c,1);pth=nb&&nb.dist===1?nb:(heroPath(r,c,40,true,true)||heroPath(r,c,40,false,true));}   // t169: волна идёт к алтарю
      pth=pth||heroPath(r,c,40,true)||heroPath(r,c,40,false);if(!pth)break;
      if(pth.dist===1&&pth.hero.bait){await scnBaitHit(pth.hero,m,r,c);break;}   // сначала в обход препятствий; если обхода нет — напрямик
      if(pth.dist===1){   // герой рядом — нападение; монстр остаётся на своей клетке
        const h=pth.hero;lookCell(r,c,2500);addLog(`${m.n} нападает на ${h.name}!`);toast(`${m.n} нападает на ${h.name}!`,2200);
        S.monFix=mi;S.monCell=[r,c];S.modalOwner=h;
        try{await resolve('monster',h);}finally{S.monFix=null;S.monCell=null;S.modalOwner=null;}
        break;}
      const [nr,nc]=pth.step,t=cell(nr,nc);
      if(t.swall){await hitStoneWall(r,c,nr,nc,m);break;}
      if(t.ev==='monster'||t.ev==='boss'||t.stairs||t.block||scnSolid(t)||S.players.some(q=>q.r===nr&&q.c===nc&&(alive(q)||q.mode==='dead')))break;   // дорогу загораживает другой монстр (обойти негде)
      const under=t.ev?{ev:t.ev,visited:t.visited,trap:t.trap}:null;   // обхода нет, на пути вещь/ловушка/торговец — монстр отпихивает её на свою клетку
      if(st===0){lookCell(r,c,2500);await wait(MON_LOOK);}   // камера к монстру, потом он идёт шаг за шагом (ожидание — только показ, на ход партии не влияет)
      Object.assign(t,{ev:'monster',mon:mi,awake:true,visited:false,hp:x.hp,hpMax:x.hpMax,from:[r,c],trap:null,tag:x.tag||null,elit:x.elit||null,frz:null,brn:x.brn||null,brnBy:x.brnBy??null});Object.assign(x,{ev:null,mon:null,awake:false,hp:null,hpMax:null,tag:null,elit:null,frz:null,brn:null,brnBy:null});
      monFxMove(x,t);if(S&&skillFxOn()){['bld','bldBy','pois','poisBy','frostDeb','ccImm','_ccFresh','tvSlow'].forEach(k=>{if(x[k]!=null)t[k]=x[k];x[k]=null;});}   // t203: кислота/масло/порча идут вместе с монстром
      if(under){Object.assign(x,under,{from:null});boardFull=true;}
      r=nr;c=nc;x=t;boardDirty=true;render();lookCell(r,c,2500);await wait(MON_STEP);
      if(pudStepMon(r,c))break;   // t203: масло — стоп, кислота — −1 ♥
    }
    if(S.scnFail)break;
  }
  if(!S.scnFail)await scnElite();   // t169: элита «Охоты» идёт к выходу
  burnTick();   // t174: поджог «Огненного шара»
  frzTick();
  if(S&&skillFxOn()&&window.TV_SKILLS)TV_SKILLS.monEndTick();
  boardDirty=true;render();
}
// t171: лёд тает — раунд монстров прошёл
// t174: горящий монстр теряет 1 ♥ в конце фазы монстров; лёд гасит пламя; босса огонь не добивает (остаётся 1 ♥)
function burnTick(){for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(x.fireZ>0){if(isFoe(x)&&!(typeof fireImmune==='function'&&fireImmune(x))){x.brn=Math.max(x.brn||0,2);x.brnBy=x.fireBy??0;}x.fireZ--;if(x.fireZ<=0){x.fireZ=null;x.fireBy=null;}boardDirty=true;}}
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(!x.brn)continue;
  if(!isFoe(x)){x.brn=null;x.brnBy=null;continue;}
  if(typeof fireImmune==='function'&&fireImmune(x)){x.brn=null;x.brnBy=null;continue;}   // t215: огненные монстры не горят — любой источник
  const boss=x.ev==='boss',n=boss?bossOf(x).n:MONSTERS[x.mon].n;
  if(x.frz>0&&!x.elemCombo){x.brn=null;x.brnBy=null;addLog(`${n}: лёд погасил пламя.`);boardDirty=true;continue;}if(x.elemCombo)x.elemCombo=0;
  if(!boss&&x.hpMax==null){x.hpMax=monHp(x.mon);x.hp=x.hpMax;}
  x.brn--;boardDirty=true;boardFull=true;
  if(boss&&x.hp<=1){addLog(`${n} горит, но держится на последнем сердце.`);}
  else{x.hp--;addLog(`${n} горит: −1 ♥ (${Math.max(0,x.hp)} из ${x.hpMax}).`);}
  if(x.hp<=0){const p=S.players[x.brnBy],g=tvLootGold(between(MONSTERS[x.mon].loot));if(p&&alive(p))p.gold+=g;S.kills=(S.kills||0)+1;sfx('kill');if(p&&typeof passiveOnKill==='function')passiveOnKill(p,r,c,true);
    addLog(`${n} сгорел дотла!${p&&alive(p)?` ${p.name}: +${g} золотых.`:''}`);toast(`🔥 ${n} сгорел!`,1800);
    Object.assign(x,{ev:null,mon:null,hp:null,hpMax:null,awake:false,visited:true,mimicOpen:false,tag:null,elit:null,frz:null,brn:null,brnBy:null});continue;}
  if(x.brn<=0){x.brn=null;x.brnBy=null;addLog(`${n}: пламя погасло.`);}}}
function frzTick(){for(let r=0;r<N;r++)for(let c=0;c<N;c++){const x=cell(r,c);if(!x.frz)continue;
  if(!isFoe(x)){x.frz=null;continue;}x.frz--;if(x.frz<=0){x.frz=null;if(S&&skillFxOn()&&window.TV_SKILLS&&TV_SKILLS.ccEnd)TV_SKILLS.ccEnd(x);sfx('shacklesBreak');addLog(`${x.ev==='boss'?bossOf(x).n:MONSTERS[x.mon].n}: лёд растаял.`);}boardDirty=true;}}
