
/* ---------- режим «Охотники»: твари бездны выходят на охоту за искателями ----------
   С 4-го раунда каждые 4 раунда появляется охотник (всего трое). Раз в раунд каждый идёт к своей цели сквозь тьму
   (по любым клеткам, кроме бездны и логова). Встал на клетку героя — в начале его хода бой d20.
   Победа — охотник уходит на 3 раунда, поражение — −1 ♥ и часть золота, охотник уходит на 2 раунда.
   Затаиться — пропуск хода, охотники теряют след до следующего хода героя. Плащ-невидимка — 3 хода невидимости. */
const HUNTERS={
  eye:{n:'Тысячеглаз',sense:'gold',dc:14,steps:2,steal:0.4,col:'#c77dff',img:'img/hunter-eye.jpg',ava:'img/hunter-eye-ava.jpg',
    d:'Парящая тварь с сотней глаз. Она видит блеск золота сквозь камень и не отстанет от самого богатого искателя.'},
  hound:{n:'Адская гончая',fem:1,sense:'blood',dc:13,steps:3,steal:0.2,col:'#ff6a2a',img:'img/hunter-hound.jpg',ava:'img/hunter-hound-ava.jpg',
    d:'Огнедышащий пёс бездны. Он быстрее всех и чует кровь — гонится за самым израненным героем.'},
  reaper:{n:'Жнец бездны',sense:'weak',dc:15,steps:2,steal:0.3,col:'#5ee07e',img:'img/hunter-reaper.jpg',ava:'img/hunter-reaper-ava.jpg',
    d:'Безмолвный жнец с ржавой косой. Он выбирает того, у кого больше добычи и меньше сил, — богатого и раненого сразу.'}};
const HUNT_ORDER=['eye','hound','reaper'],HUNT_FIRST=4,HUNT_EVERY=4,HUNT_AWAY=3;
const SENSE_T={gold:'чует золото и идёт за самым богатым',blood:'чует кровь и идёт за самым раненым (пока все целы — за самым богатым)',weak:'чует слабость и идёт за тем, кто богат и изранен'};
const HUNT_AVA={};Object.entries(HUNTERS).forEach(([k,h])=>{const im=new Image();im.src=h.ava;HUNT_AVA[k]=im;});
const md=(a,b,c,d)=>Math.abs(a-c)+Math.abs(b-d);
const huntOn=()=>!!(S&&S.rules==='hunt');
const huntActive=()=>huntOn()?(S.hunters||[]).filter(h=>!h.away):[];
const huntPrey=q=>alive(q)&&(q.mode==='out'||q.mode==='back')&&!q.hidden&&!(q.invis>0);
const huntersHere=p=>huntOn()&&!(p.invis>0)?huntActive().filter(h=>h.r===p.r&&h.c===p.c):[];
function huntTarget(h){
  const sense=HUNTERS[h.k].sense,list=S.players.map((q,i)=>[q,i]).filter(([q])=>huntPrey(q));
  if(!list.length)return -1;
  // кто подошёл к охотнику на 2 клетки и ближе — сам стал добычей, кого бы охотник ни искал
  const near=list.filter(([q])=>md(h.r,h.c,q.r,q.c)<=2);
  if(near.length){near.sort((a,b)=>md(h.r,h.c,a[0].r,a[0].c)-md(h.r,h.c,b[0].r,b[0].c)||(a[1]===h.tgt?-1:b[1]===h.tgt?1:0)||a[1]-b[1]);
    const i=near[0][1];if(i!==h.tgt&&h.tgt!=null)addLog(`${HUNTERS[h.k].n} ${HUNTERS[h.k].fem?'учуяла':'учуял'} рядом ${S.players[i].name} — новая добыча!`);return i;}
  const val=q=>sense==='gold'?q.gold:sense==='blood'?(maxHP(q)-q.hp)*1000+q.gold:q.gold/50+(maxHP(q)-q.hp)*2;
  list.sort((a,b)=>val(b[0])-val(a[0])||md(h.r,h.c,a[0].r,a[0].c)-md(h.r,h.c,b[0].r,b[0].c)||a[1]-b[1]);
  return list[0][1];
}
// откуда выползает охотник: как можно дальше от героев (дальше 7 клеток — уже всё равно), не на краю
function huntSpot(self){
  const heroes=S.players.filter(q=>alive(q)&&q.mode!=='room'),taken=new Set((S.hunters||[]).filter(h=>h!==self&&!h.away).map(h=>K(h.r,h.c)));
  let best=[],bd=-1;
  for(let r=1;r<N-1;r++)for(let c=1;c<N-1;c++){if(!walkable(r,c)||taken.has(K(r,c)))continue;
    const v=Math.min(7,heroes.length?Math.min(...heroes.map(q=>md(r,c,q.r,q.c))):7);
    if(v>bd){bd=v;best=[];}if(v===bd)best.push([r,c]);}
  return best.length?best[rnd(best.length)]:[1,1];
}
function huntMove(h){
  h.tgt=huntTarget(h);
  const t=h.tgt>=0?S.players[h.tgt]:null,steps=t?HUNTERS[h.k].steps:1;
  const occ=(r,c)=>S.hunters.some(o=>o!==h&&!o.away&&o.r===r&&o.c===c);
  let prev=null;
  for(let i=0;i<steps;i++){
    if(t&&h.r===t.r&&h.c===t.c)break;
    const nb=['U','R','D','L'].map(d=>[h.r+D[d][0],h.c+D[d][1]]).filter(([a,b])=>walkable(a,b)&&!occ(a,b)&&!(prev&&a===prev[0]&&b===prev[1]));
    if(!nb.length)break;
    let pick;
    if(t){const cur=md(h.r,h.c,t.r,t.c),sc=nb.map(([a,b])=>md(a,b,t.r,t.c)+RNG()*0.5),j=sc.indexOf(Math.min(...sc));
      if(md(nb[j][0],nb[j][1],t.r,t.c)>cur)break;pick=nb[j];}
    else pick=nb[rnd(nb.length)];   // цели нет — бродит
    prev=[h.r,h.c];h.r=pick[0];h.c=pick[1];
  }
}
function huntRound(){
  S.hunters=S.hunters||[];S.huntNews=S.huntNews||[];
  for(const h of S.hunters){
    if(h.away){if(--h.away===0){[h.r,h.c]=huntSpot(h);h.tgt=huntTarget(h);S.huntNews.push({k:h.k});}continue;}
    huntMove(h);
  }
  if(S.hunters.length<HUNT_ORDER.length&&S.round>=(S.huntNext??HUNT_FIRST)){
    const k=HUNT_ORDER[S.hunters.length],h={id:S.hunters.length,k,r:0,c:0,tgt:-1,away:0};[h.r,h.c]=huntSpot(h);h.tgt=huntTarget(h);
    S.hunters.push(h);S.huntNext=S.round+HUNT_EVERY;delete ambNext['h'+h.id];S.huntNews.push({k,first:true});
    addLog(`${HUNTERS[k].n} ${HUNTERS[k].fem?'вышла':'вышел'} на охоту.`);
  }
  boardFull=true;
}
async function huntEvents(p){
  while(S.huntNews&&S.huntNews.length){
    const n=S.huntNews.shift(),hd=HUNTERS[n.k],h=S.hunters.find(x=>x.k===n.k);
    sfx('hunt');buzz([120,60,160]);render();
    if(h&&!h.away&&!introOn){if(!zoom){zoom=1;size();}const sz=W/N;box.scrollTo({left:h.c*sz+sz/2-box.clientWidth/2,top:h.r*sz+sz/2-box.clientHeight/2,behavior:'smooth'});lookFx={r:h.r,c:h.c,t:performance.now()};}
    await modal({icon:'☠',tone:'fire',img:hd.img,title:n.first?hd.n:`${hd.n} ${hd.fem?'вернулась':'вернулся'}`,sub:n.first?'Охотник вышел на охоту':'Охота продолжается',
      text:n.first?`${hd.d}\n\n${hd.n} ${SENSE_T[hd.sense]}. Догонит — бой: d20, нужно ${hd.dc} и больше.\n\nСпастись можно: затаиться (пропуск хода — охотник потеряет след) или накинуть плащ-невидимку. В логове дракона охотники не достанут.\n\nНе подходи близко: кто окажется в 2 клетках от охотника, сам станет его добычей.`
        :`${hd.n} снова ${hd.fem?'выползла':'выполз'} из тьмы и ${SENSE_T[hd.sense]}.`});
  }
  if(!alive(p)||!(p.mode==='out'||p.mode==='back'))return;
  for(const h of huntersHere(p)){await hunterFight(p,h,true);if(!alive(p))return;}
}
async function hunterFight(p,h,caught){
  const hd=HUNTERS[h.k];sfx('monster');
  const wb=weaponB(p),lb=p.luck>0?3:0,cb=curseB(p);
  await modal({icon:'☠',tone:'fire',img:hd.img,title:caught?`${hd.n} ${hd.fem?'настигла':'настиг'} тебя!`:hd.n,sub:'Охотник · бой',
    text:`${caught?'Охотник выследил тебя в темноте.':'Ты столкнулся с охотником лицом к лицу.'} Отбейся — и он уйдёт во тьму на ${HUNT_AWAY} ${plural(HUNT_AWAY,'раунд','раунда','раундов')}.\n\nПри поражении: −1 ♥ и потеря ${Math.round(hd.steal*100)}% золота.${p.shield?' Щит примет удар.':''}`,
    roll:rollOpts([p,'spi',true,1],hd.dc,wb.b+lb+cb,bonusT(wb.t,lb?'амулет':'',cb?penLabel(p):''),(r,win)=>{
      let t;
      if(win){sfx('kill');h.away=HUNT_AWAY;t=`Ты отбился! ${hd.n} уползает во тьму — вернётся через ${HUNT_AWAY} ${plural(HUNT_AWAY,'раунд','раунда','раундов')}.`;}
      else{h.away=2;t=shieldSave(p)?`${hd.n} бьёт — щит принял удар и раскололся. Охотник отступает во тьму.`:`${hd.n}: ${harm(p,{dmg:1,steal:hd.steal})}. Насытившись, охотник уходит во тьму на 2 раунда.`;}
      boardFull=true;addLog(`${p.name} и ${hd.n}: ${t}`);return t;})});
  if(p.hp<=0&&p.mode!=='dead')await die(p,`${hd.n} ${hd.fem?'добила':'добил'} героя. Он выбывает из игры.`,'☠','Погиб от охотника',hd.img);
}
// можно ли затаиться: no — не нужно/негде, twice — прятался в прошлом ходу, near — охотник уже рядом
function canHide(p){
  if(!huntOn()||!huntActive().length||!(p.mode==='out'||p.mode==='back'))return'no';
  if(p.hidAt!=null&&p.hidAt>=S.round-1)return'twice';
  if(huntActive().some(h=>md(h.r,h.c,p.r,p.c)<=1))return'near';
  return'ok';
}
async function askHide(){
  const p=P();if(!S||S.phase!=='roll'||rolling||!isLocal(p)||p.cpu||lockedTurn())return;
  const c=canHide(p);
  if(c==='near'){toast('Охотник уже рядом — спрятаться не выйдет. Беги или дерись!',3200);return;}
  if(c==='twice'){toast('Ты прятался в прошлый ход — твари чуют твой след. Сейчас не спрятаться.',3200);return;}
  if(c!=='ok')return;
  const v=await modal({local:true,icon:'☁',iconImg:'img/ic-hood.webp',iconCls:'ic',tone:'sleep',title:'Затаиться?',sub:p.name,
    text:'Ты замрёшь в тени и пропустишь ход. До твоего следующего хода охотники не видят тебя и выберут другую цель.\n\nПрятаться два хода подряд нельзя, а если охотник уже рядом — поздно.',
    buttons:[{label:'Затаиться',cls:'primary',value:true},{label:'Отмена',value:false}]});
  if(v&&S&&S.phase==='roll'&&P()===p&&!rolling)act('hide');
}
function hideTurn(){
  if(S.phase!=='roll'||rolling)return;
  const p=P();if(canHide(p)!=='ok')return;
  $('rollpop').hidden=true;p.hidden=true;p.hidAt=S.round;
  for(const h of huntActive())if(h.tgt===S.cur)h.tgt=-1;
  addLog(`${p.name} затаился в тени — охотники потеряли след.`);toast(`${p.name} затаился в тени`,1800);
  S.phase='event';render();nextTurn();
}

// t335: зелье скорости (таверна/спуск): +2 к очкам движения на 2 хода, можно в начале и в конце хода
function useHaste(){
  const p=P();
  if(rolling||!(p.hasteP>0))return;
  if(COOP()){
    if(S.phase!=='roll'&&S.phase!=='move')return;
    p.hasteP--;
    if(S.phase==='move'){
      p.haste=Math.max(p.haste||0,1);
      p.moves=(p.moves||0)+2;
      if(p.ap)p.ap.mv0=(p.ap.mv0||0)+2;
      sfx('speed');
      addLog(`${p.name} выпил зелье скорости: +2 очка движения сейчас и +2 на следующий ход.`);
      if(isLocal(p))toast('⚡ Зелье скорости: +2 очка движения!',2400);
      S.msg=hereMsg(p);render();
      return;
    }
    p.haste=2;sfx('speed');
    addLog(`${p.name} выпил зелье скорости: 2 хода +2 к очкам движения.`);
    if(isLocal(p))toast('⚡ Зелье скорости: 2 хода +2 к движению',2400);
    render();showRollPop(p);
    return;
  }
  if(S.phase!=='roll'||p.haste>0)return;
  p.hasteP--;p.haste=3;sfx('speed');addLog(`${p.name} выпил зелье скорости: 3 хода +1 шаг к броску d4.`);
  if(isLocal(p))toast('Зелье скорости: 3 хода +1 шаг к броску d4',2600);
  render();showRollPop(p);
}
// t335: 5 новых зелий
function useNewPotion(id){
  const p=P();
  if(!p||!alive(p)||rolling||(S.phase!=='roll'&&S.phase!=='move'))return;
  if(id==='antidote'){
    if(!(p.potAntidote>0))return;
    p.potAntidote--;p.poison=0;p.psnTurn=false;p.rot=0;
    sfx('potion');addLog(`${p.name} выпил Противоядие — эффект яда снят!`);
    toast('🧪 Противоядие: яд снят!',2200);
  }else if(id==='bull'){
    if(!(p.potBull>0))return;
    p.potBull--;p.bullStr=3;
    sfx('potion');addLog(`${p.name} выпил Бычью силу: 3 хода бонус к проверкам Силы (+9 / +6 / +3).`);
    toast('🐂 Бычья сила: +9 к Силе в этот ход!',2400);
  }else if(id==='phase'){
    if(!(p.potPhase>0))return;
    p.potPhase--;p.phaseWall=1;
    sfx('teleport');addLog(`${p.name} выпил Зелье прохождения сквозь стены: может пройти сквозь стену в уже открытую комнату.`);
    toast('👻 Можно пройти сквозь стену в открытую комнату!',2400);
    S.msg=hereMsg(p);
  }else if(id==='invis'){
    if(!(p.potInvis>0))return;
    p.potInvis--;p.invis=2;
    sfx('despell');addLog(`${p.name} выпил Зелье невидимости: 2 хода монстры не атакуют и проходят мимо.`);
    toast('🌫 Невидимость на 2 хода!',2400);
  }else if(id==='fearless'){
    if(!(p.potFearless>0))return;
    p.potFearless--;p.fearless=1;
    sfx('potion');addLog(`${p.name} выпил Зелье бесстрашия: +20 к атаке против нежити и потустороннего на 1 ход!`);
    toast('🛡 Бесстрашие: +20 к атаке против нежити!',2400);
  }
  boardDirty=true;render();
}
window.useNewPotion=useNewPotion;

function useGhost(){
  const p=P();if(S.phase!=='roll'||rolling||!(p.ghostP>0)||p.ghost||!(p.mode==='out'||p.mode==='back'))return;
  p.ghostP--;p.ghost=1;sfx('potion');addLog(`${p.name} выпил зелье призрачного шага: этот ход — сквозь стены.`);
  if(isLocal(p))toast('Зелье призрачного шага: этот ход проходишь сквозь стены',2600);
  boardFull=true;render();showRollPop(p);
}
function useCloak(){
  const p=P();if(S.phase!=='roll'||rolling||!(p.cloak>0)||p.invis>0)return;
  p.cloak--;p.invis=3;for(const h of huntActive())if(h.tgt===S.cur)h.tgt=-1;
  sfx('teleport');addLog(`${p.name} накинул плащ-невидимку: 3 хода охотники его не видят.`);
  if(isLocal(p))toast('Плащ-невидимка: 3 хода охотники тебя не видят',2600);
  render();showRollPop(p);
}
// компьютер: плащ, если охотник близко; затаиться, если охотник в 2–4 клетках, а в мешке есть что терять
async function cpuHunt(me,wait){
  if(!huntOn()||!(me.mode==='out'||me.mode==='back'))return false;
  const near=huntActive().filter(h=>h.tgt===S.cur).map(h=>md(h.r,h.c,me.r,me.c)).sort((a,b)=>a-b)[0];
  if(near==null)return false;
  if(near<=5&&me.cloak>0&&!(me.invis>0)){toast(`${me.name} накидывает плащ-невидимку.`,1800);useCloak();$('rollpop').hidden=true;await wait(900);return false;}
  if(near>=2&&near<=4&&canHide(me)==='ok'&&(me.gold>=80||me.hp<=1)&&RNG()<0.7){hideTurn();return true;}
  return false;
}
// охотники на поле: круглый портрет с цветным свечением, плавный шаг; внизу справа — портрет того, за кем идёт
const HTOK=new Map();
function drawHunters(t,s){
  for(const h of S.hunters||[]){
    if(h.away){HTOK.delete(h.id);continue;}
    let a=HTOK.get(h.id);
    if(!a||a.g!==S){a={g:S,r0:h.r,c0:h.c,r:h.r,c:h.c,t0:0};HTOK.set(h.id,a);}
    const at=()=>{const k=a.t0?Math.min(1,(t-a.t0)/650):1,e=1-Math.pow(1-k,3);return[a.r0+(a.r-a.r0)*e,a.c0+(a.c-a.c0)*e,k];};
    if(a.r!==h.r||a.c!==h.c){const [pr,pc]=at();if(Math.hypot(h.r-pr,h.c-pc)>4.5){a.r0=h.r;a.c0=h.c;a.t0=0;}else{a.r0=pr;a.c0=pc;a.t0=t;}a.r=h.r;a.c=h.c;}
    const [rr,cc,k]=at();if(k<1)tokUntil=Math.max(tokUntil,Date.now()+60);a.vr=rr;a.vc=cc;
    const x=cc*s+s/2,y=rr*s+s/2,R=s*0.37,hd=HUNTERS[h.k],pulse=0.5+0.5*Math.sin(t/260+h.id*2);
    // свечение (shadowBlur) уходит далеко за круг — стирать в следующем кадре с запасом, иначе остаются дуги-следы
    const gl=s*(0.22+0.22*pulse),ex=R+gl*2.2+4;
    fxMark(x-ex,y-ex,ex*2,ex*2);
    ctx.save();ctx.shadowColor=hd.col;ctx.shadowBlur=gl;ctx.fillStyle='#050308';ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.fill();ctx.restore();
    const im=HUNT_AVA[h.k];
    if(im&&im.complete&&im.naturalWidth){ctx.save();ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.clip();ctx.drawImage(im,x-R*1.12,y-R*1.12,R*2.24,R*2.24);ctx.restore();}
    ctx.strokeStyle=hd.col;ctx.lineWidth=Math.max(2,s*0.06);ctx.globalAlpha=0.65+0.35*pulse;ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.stroke();ctx.globalAlpha=1;
    const q=h.tgt>=0?S.players[h.tgt]:null;
    if(q&&huntPrey(q)){
      const r2=R*0.44,x2=x+R*0.8,y2=y+R*0.8,im2=PORTRAIT_IMG[q.portrait];
      ctx.fillStyle='#1a0505';ctx.beginPath();ctx.arc(x2,y2,r2+Math.max(1.5,s*0.03),0,7);ctx.fill();
      if(im2&&im2.complete&&im2.naturalWidth){ctx.save();ctx.beginPath();ctx.arc(x2,y2,r2,0,7);ctx.clip();ctx.drawImage(im2,x2-r2,y2-r2,r2*2,r2*2);ctx.restore();}
      ctx.strokeStyle='#ff4a36';ctx.lineWidth=Math.max(1.5,s*0.035);ctx.beginPath();ctx.arc(x2,y2,r2,0,7);ctx.stroke();
    }
  }
  huntEdge();
}
// охотники за краем видимой части карты: аватар у края экрана карты, стрелка — откуда идёт; клик — камера к охотнику
var hedgeKey='';
function huntEdge(){
  const el=$('hedge');if(!el)return;
  const list=[];
  if(S&&huntOn()&&!S.over&&!introOn&&S.phase!=='intro'){
    const br=box.getBoundingClientRect(),sr=$('stage').getBoundingClientRect(),s=W/N;
    const L=br.left+box.clientLeft,T=br.top+box.clientTop,Rr=L+box.clientWidth,B=T+box.clientHeight,m=27;
    if(box.clientWidth>m*3&&box.clientHeight>m*3)for(const h of huntActive()){
      const a=HTOK.get(h.id),r=a&&a.vr!=null?a.vr:h.r,c=a&&a.vc!=null?a.vc:h.c;
      const x=sr.left+c*s+s/2,y=sr.top+r*s+s/2;
      if(x>=L+s*0.3&&x<=Rr-s*0.3&&y>=T+s*0.3&&y<=B-s*0.3)continue;   // охотник виден на поле
      const cx=(L+Rr)/2,cy=(T+B)/2,dx=x-cx,dy=y-cy,hw=(Rr-L)/2-m,hh=(B-T)/2-m;
      const k=Math.min(Math.abs(dx)>0.01?hw/Math.abs(dx):1e9,Math.abs(dy)>0.01?hh/Math.abs(dy):1e9,1);
      list.push({h,x:Math.round(cx+dx*k),y:Math.round(cy+dy*k),a:Math.round(Math.atan2(dy,dx)*180/Math.PI),d:Math.round(Math.hypot(x-cx,y-cy)/s)});
    }
  }
  const key=list.map(o=>[o.h.id,o.x,o.y,o.a].join(',')).join('|');if(key===hedgeKey)return;hedgeKey=key;
  const have=new Map([...el.children].map(b=>[+b.dataset.id,b]));
  for(const o of list){
    let b=have.get(o.h.id);have.delete(o.h.id);const hd=HUNTERS[o.h.k];
    if(!b){b=document.createElement('button');b.type='button';b.dataset.id=o.h.id;b.style.setProperty('--hc',hd.col);
      b.setAttribute('aria-label',`${hd.n}: показать на карте`);b.title=hd.n;b.innerHTML=`<img src="${hd.ava}" alt=""><i></i>`;
      b.onclick=e=>{e.stopPropagation();lookHunter(+b.dataset.id);};el.appendChild(b);}
    b.style.left=o.x+'px';b.style.top=o.y+'px';b.style.setProperty('--ha',o.a+'deg');
  }
  have.forEach(b=>b.remove());
}
var hedgeRaf=0;function hedgeSoon(){if(!hedgeRaf)hedgeRaf=requestAnimationFrame(()=>{hedgeRaf=0;huntEdge();});}
function lookHunter(id){
  if(!S||introOn)return;const h=(S.hunters||[]).find(x=>x.id===id);if(!h||h.away)return;
  if(!zoom){zoom=true;size();}
  const s=W/N;box.scrollTo({left:h.c*s+s/2-box.clientWidth/2,top:h.r*s+s/2-box.clientHeight/2,behavior:'smooth'});
  lookFx={r:h.r,c:h.c,t:performance.now()};
}
