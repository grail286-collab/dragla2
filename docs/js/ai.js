
/* ---------- компьютер ---------- */
const isCpuTurn=()=>!!(S&&!S.over&&S.players[S.cur]&&S.players[S.cur].cpu);
// t171: ИИ и заклинания. Огонь — по самому раненому; заморозка — по монстру/боссу, который рядом с героями (до 2 клеток), сильнейшему.
// t174: кому сейчас грозит удар (монстр рядом или стрелок достаёт)
function heroThreat(q){if(!alive(q)||q.r==null)return 0;let t=0;
  for(let r=q.r-5;r<=q.r+5;r++)for(let c=q.c-5;c<=q.c+5;c++){if(!inB(r,c))continue;const x=cell(r,c);if(!isFoe(x)||x.frz>0||x.iceFall)continue;const d=cheb(q.r,q.c,r,c);
    if(d<=1&&(x.awake||x.ev==='boss'))t+=x.ev==='boss'?3:2;
    else{const m=x.ev==='monster'&&MONSTERS[x.mon];if(m&&m.ranged&&d>=m.ranged.min&&d<=m.ranged.range&&shotLine(null,r,c,q.r,q.c))t+=1;}}
  return t;}
function cpuSpell(p){const R=spellOf(p);if(!R||!canSpell(p))return null;const ts=spellTargets(p);if(!ts.length)return null;
  if(R.k==='morale'){const zq=S.players.filter(q=>alive(q)&&(typeof moraleZone!=='function'||moraleZone(p,q))),foes=zq.some(q=>heroThreat(q)>0),done=zq.some(q=>q.mor>0||q.morTurn);   /* t234: только зал воина */return foes&&!done?{r:p.r,c:p.c,k:'morale'}:null;}
  if(R.k==='shield'){const c=ts.filter(t=>!shielded(S.players[t.hi])).map(t=>({t,q:S.players[t.hi],th:heroThreat(S.players[t.hi])})).filter(o=>o.th>0);
    if(c.length){c.sort((a,b)=>(a.q.hp-b.q.hp)||(b.th-a.th));return {r:c[0].t.r,c:c[0].t.c,k:'shield',pot:'shield'};}
    const wt=spellTargets(p,'wall');if(wt.length){const foes=[];for(let r=p.r-4;r<=p.r+4;r++)for(let c=p.c-4;c<=p.c+4;c++)if(inB(r,c)&&isFoe(cell(r,c))&&cell(r,c).awake&&!cell(r,c).frz&&!cell(r,c).iceFall)foes.push([r,c]);
      if(foes.length){const w=wt.find(t=>foes.some(([fr,fc])=>cheb(t.r,t.c,fr,fc)===1));if(w)return {r:w.r,c:w.c,k:'shield',pot:'wall'};}}return null;}
  // t180: ИИ — прицельный по самому раненому; чутьё — если рядом есть скрытые ловушки; склянка — раненому/отравленному/горящему; натиск — по самому слабому
  if(R.k==='aim'){ts.sort((a,b)=>((cell(a.r,a.c).hp??99)-(cell(b.r,b.c).hp??99))||a.d-b.d);return {r:ts[0].r,c:ts[0].c,k:'aim'};}
  if(R.k==='sneak')return cpuSneak(p,ts);   // t203
  if(R.k==='sense'){let n=0;for(let r=p.r-R.rad;r<=p.r+R.rad;r++)for(let c=p.c-R.rad;c<=p.c+R.rad;c++){if(!inB(r,c))continue;const x=cell(r,c);if(x.rev&&x.ev==='trap'&&!x.visited)n++;}return n?{r:p.r,c:p.c,k:'sense'}:null;}
  if(R.k==='flask'){   // t203: лечение раненому/больному (и пленнику), иначе — бутыль под ноги идущему к отряду монстру
    const ail=q=>(q.poison>0)+(q.burn>0)+(q.sick>0)+(q.acid>0)+(!!q.oil)+(q.curse>0)+(q.wound>0)+(q.jinx>0);
    const c=ts.filter(t=>t.hero).map(t=>({t,q:S.players[t.hi]})).filter(o=>o.q.hp<maxHP(o.q)||ail(o.q));
    if(c.length){c.sort((a,b)=>(a.q.hp-b.q.hp)||(ail(b.q)-ail(a.q)));return {r:c[0].t.r,c:c[0].t.c,k:'flask',pot:'heal'};}
    const pr=ts.find(t=>t.pris),so=pr&&prisLive();if(so&&so.hp<so.hpMax)return {r:pr.r,c:pr.c,k:'flask',pot:'heal'};
    return cpuThrow(p);}
  if(R.k==='charge'){if(p.hp<=1&&!ts.some(t=>(cell(t.r,t.c).hp??9)<=1))return null;ts.sort((a,b)=>((cell(a.r,a.c).hp??99)-(cell(b.r,b.c).hp??99))||a.d-b.d);return {r:ts[0].r,c:ts[0].c,k:'charge'};}
  if(R.k==='fire'){const pen=t=>{const x=cell(t.r,t.c);if(t.pud)return 999;return (x.brn?50:0)+(x.frz>0?30:0)-(pudOilAt(t.r,t.c)?40:0);};ts.sort((a,b)=>pen(a)-pen(b)||(cell(a.r,a.c).hp??99)-(cell(b.r,b.c).hp??99)||a.d-b.d);   /* t174: горящего и скованного — в последнюю очередь */return {r:ts[0].r,c:ts[0].c,k:'fire'};}
  const near=t=>S.players.some(q=>alive(q)&&q.r!=null&&cheb(q.r,q.c,t.r,t.c)<=2),thr=ts.filter(t=>!t.pud&&near(t)&&(t.boss||cell(t.r,t.c).awake));
  if(!thr.length)return null;thr.sort((a,b)=>(b.boss-a.boss)||((cell(b.r,b.c).hp??0)-(cell(a.r,a.c).hp??0)));return {r:thr[0].r,c:thr[0].c,k:'freeze'};}
// t203 (ПРЕДЛОЖЕНИЕ): ИИ-Следопыт — «Скрытое перемещение», если на 1 ♥ рядом монстр (уйти подальше) или шагов ≤1 и перенос сокращает путь к цели уровня на ≥3 клетки
function cpuSneak(p,ts){const foes=[];for(let r=p.r-5;r<=p.r+5;r++)for(let c=p.c-5;c<=p.c+5;c++)if(inB(r,c)&&isFoe(cell(r,c))&&cell(r,c).rev)foes.push([r,c]);
  const near=(r,c)=>foes.reduce((m,f)=>Math.min(m,cheb(r,c,f[0],f[1])),99);
  if(p.hp<=1&&near(p.r,p.c)<=1){const t=ts.slice().sort((a,b)=>near(b.r,b.c)-near(a.r,a.c))[0];return t&&near(t.r,t.c)>=3?{r:t.r,c:t.c,k:'sneak'}:null;}
  if((p.moves||0)>1)return null;const g=typeof scnGoals==='function'?scnGoals(p):null;if(!g||!g.length)return null;
  const isG=(a,b)=>g.some(q=>q[0]===a&&q[1]===b),pass=(a,b)=>{const x=cell(a,b);return x.rev&&!x.block;};
  const d0=scnBfs(p.r,p.c,isG,pass);if(!d0)return null;let best=null;
  for(const t of ts){if(near(t.r,t.c)<=1)continue;const d=isG(t.r,t.c)?{dist:0}:scnBfs(t.r,t.c,isG,pass);if(d&&(!best||d.dist<best.d))best={t,d:d.dist};}
  return best&&d0.dist-best.d>=3?{r:best.t.r,c:best.t.c,k:'sneak'}:null;}
// t203 (ПРЕДЛОЖЕНИЕ): ИИ-Алхимик бросает бутыль на клетку, куда сейчас шагнёт бодрствующий монстр (не ближе 2 клеток к героям),
// так, чтобы лужа не задевала героев и не ложилась на старую. Масло — если жива Чародейка (поджечь) или монстров рядом ≥2; иначе кислота.
function cpuThrow(p){const heroes=S.players.filter(q=>alive(q)&&q.mode==='out'&&q.r!=null);let best=null;
  for(let r=p.r-PUD_R-1;r<=p.r+PUD_R+1;r++)for(let c=p.c-PUD_R-1;c<=p.c+PUD_R+1;c++){if(!inB(r,c))continue;const x=cell(r,c);if(!x.rev||x.ev!=='monster'||!x.awake||x.frz>0||x.oilSk)continue;
    if(heroes.some(h=>cheb(h.r,h.c,r,c)<2))continue;const hp=heroPath(r,c,40,true)||heroPath(r,c,40,false);if(!hp||hp.dist<2)continue;const [sr,sc]=hp.step;
    if(cheb(p.r,p.c,sr,sc)>PUD_R||!cell(sr,sc).rev)continue;const cs=pudCells(sr,sc,[p.r,p.c]);if(cs.some(([a,b])=>heroes.some(h=>h.r===a&&h.c===b)||pudAt(a,b)))continue;
    let n=0;for(const [a,b] of cs){const y=cell(a,b);if(y.ev==='monster')n++;}for(let a=sr-2;a<=sr+2;a++)for(let b=sc-2;b<=sc+2;b++)if(inB(a,b)&&cell(a,b).ev==='monster'&&cell(a,b).awake)n++;
    const sc0=n*10-hp.dist;if(!best||sc0>best.s)best={s:sc0,r:sr,c:sc,n};}
  if(!best)return null;const mage=S.players.some(q=>alive(q)&&q.cls==='mage'&&q.mode==='out');
  return {r:best.r,c:best.c,k:'flask',pot:mage||best.n>=3?'oil':'acid'};}
function cpuChoose(me){
  const o=options(me);if(!o.length)return null;
  if(coopOn()&&S.scn){const c=cpuDescChoose(me,o);if(c!==undefined)return c;}   // t169: в «Спуске» ИИ идёт к цели уровня
  if(o.length===1)return o[0];
  const flee=me.mode==='back'||S.awake;   // дракон проснулся — бежать к краю, а не в логово
  const goal=q=>q.jump?(flee?99:-99):!flee?dist(q.r,q.c):edgeDist(q.r,q.c);
  const seen=q=>me.seen?(me.seen.get(K(q.r,q.c))||0):0;
  // дракон проснулся: край важнее всего, шаг к логову и в пламя (или в кольцо, куда оно придёт) — штраф
  const fire=q=>!S.awake||q.jump?0:edgeDist(q.r,q.c)*1.5+(ring(q.r,q.c)<ring(me.r,me.c)?4:0)+(ring(q.r,q.c)<=S.fire+1?8:0);
  // мешок погибшего манит здорового героя, раненый его обходит; за кобольдом с добычей стоит сбегать
  const loot=q=>{if(q.jump)return 0;const st=cell(q.r,q.c).stash;if(!st)return 0;if(st.kind==='kobold')return -3;return me.hp>=2&&!S.awake?-4:3;};
  const hunt=q=>{if(q.jump||!huntOn()||me.invis>0)return 0;let v=0;for(const h of huntActive()){const d=md(h.r,h.c,q.r,q.c);v+=d===0?7:d===1?3:d===2&&h.tgt===S.cur?1.5:0;}return v;};
  const score=q=>goal(q)+fire(q)+loot(q)+hunt(q)+(q.pick?2:0)+(q.jump?0:(cell(q.r,q.c).rev?0.6:0)+(dead(q.r,q.c)?6:0))+seen(q)*(S.awake?1.2:2.5)+(q.back?1.5:0)+RNG()*(S.awake?0.6:1.6);
  const sc=o.map(score);   // каждая оценка считается ровно один раз
  return o[sc.indexOf(Math.min(...sc))];
}
// людей на поле не осталось (выбрались или погибли) — компьютеры доигрывают быстрее
const cpuPace=()=>S&&!S.online&&!S.players.some(q=>!q.cpu&&alive(q))?0.3:1;
async function cpuTurn(){
  const me=P(),turn=S.turnNo;
  const mine=()=>!S.over&&S.turnNo===turn&&P()===me;
  const wait=async ms=>{await new Promise(r=>setTimeout(r,ms*cpuPace()));while((MENU_HOLD||TASK_HOLD)&&S&&!S.online)await new Promise(r=>setTimeout(r,200));};   // t133 (t177: и окно задания этажа): открыто меню — ИИ ждёт
  await wait(1000);
  if(!mine())return;
  if(abilOk(me,'brew')&&!me.potions&&me.hp<maxHP(me)&&!abilPhase(me)){toast(`${me.name}: «Котелок» — варит зелье.`,1800);await useAbility();await wait(700);if(!mine())return;}
  if(me.potions&&me.hp===1&&['roll','move'].includes(S.phase)){toast(`${me.name} пьёт зелье здоровья.`,1800);await drink();if(me.mode==='dead'){nextTurn();return;}render();await wait(900);if(!mine())return;}
  if(S.phase==='roll'){$('rollpop').hidden=true;await cpuScroll(me);if(!mine())return;if(me.mode==='dead'||me.mode==='home'){nextTurn();return;}
    if(me.scrollTurn===S.turnNo&&clsOf(me)&&clsOf(me).ab==='quickread'&&abilOk(me)&&(me.scrolls||[]).length){me.qrTurn=S.turnNo;}   // t321: ИИ сам применяет активное «Быстрое чтение»
    if(me.scrollTurn===S.turnNo&&me.qrTurn===S.turnNo&&(me.scrolls||[]).length){await cpuScroll(me);if(!mine())return;if(me.mode==='dead'||me.mode==='home'){nextTurn();return;}}
    if(!coopOn()&&abilOk(me,'scout')&&me.mode==='out'&&S.turnNo>=S.players.length*2&&!abilPhase(me)){await useAbility();await wait(600);if(!mine())return;}
    if(await cpuHunt(me,wait)||!mine())return;
    if(me.ghostP>0&&!me.ghost&&(me.mode==='out'||me.mode==='back')){const o=options(me);
      if(!o.length||o.every(x=>x.back||x.lost)){toast(`${me.name} пьёт зелье призрачного шага.`,1800);useGhost();$('rollpop').hidden=true;await wait(900);if(!mine())return;}}
    if(me.hasteP>0&&!(me.haste>0)){toast(`${me.name} пьёт зелье скорости.`,1800);useHaste();$('rollpop').hidden=true;await wait(700);if(!mine())return;}
    showRollPop(me);await wait(700);await rollD4();await wait(700);}
  while(mine()&&S.phase==='move'&&!busy){
    if(coopOn()&&me.ap&&(me.ap.act>0||me.ap.atk>0)){const k=cpuDescPick(me);if(k){await descAction(k.k,k);await wait(700);continue;}}
    if(coopOn()&&me.moves<=0&&abilOk(me,'scout')&&!abilPhase(me)){await useAbility();await wait(600);if(!mine())break;continue;}   // следопыт: лишний d4, когда шаги кончились
    if(coopOn()&&canSpell(me)){const sp=cpuSpell(me);if(sp){await spellAct(sp);if(!mine())break;await wait(700);continue;}}   // t171: огонь / заморозка
    if(coopOn()&&canShoot(me)){const ts=shootTargets(me).sort((a,b)=>(cell(a.r,a.c).hp??99)-(cell(b.r,b.c).hp??99)||a.d-b.d);await shootAct({r:ts[0].r,c:ts[0].c});if(!mine())break;await wait(700);continue;}   // t133: стрелок-ИИ стреляет до шагов
    const o=cpuChoose(me);if(!o)break;
    await move(o);
    if(!mine()||S.phase!=='move')break;
    await wait(800);
  }
  if(mine()&&coopOn()&&S.phase==='move'&&!busy)descEndTurn();   // «Спуск»: шагов не осталось — компьютер завершает ход
}
function cpuLair(p){
  if(abilOk(p,'brew')&&!p.potions&&p.hp<maxHP(p))return'brew';
  if(S.awake)return p.potions&&p.hp<maxHP(p)&&p.hp<=1?'potion':'leave';
  const r=risk(p);
  if(p.potions&&p.hp<maxHP(p)&&p.hp<=1)return'potion';
  if(p.bombs&&!calmN()&&p.searches>=1)return'bomb';
  if(r===0)return'search';
  const limit=p.hp>=2?20:10;
  return r<=limit?'search':'leave';
}
function cpuExit(p){
  const home=p.home;
  const sc=EXITS.map(e=>Math.abs(e[0]-home[0])+Math.abs(e[1]-home[1])+RNG()*2);
  return EXITS[sc.indexOf(Math.min(...sc))];
}
