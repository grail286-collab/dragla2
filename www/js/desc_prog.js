/* t356: уровни героев в «Спуске» за пройденные этажи.
   Уровень = 1 + число пройденных этажей (не выше 12), хранится как S.depth — он уже сохраняется и одинаков у всех в сети.
   Дерево навыков: S.descSkills = {портрет: [id узлов]} — часть состояния партии (сохранение + синхронные действия сети).
   Очки: по одному на уровнях 2, 4, 6, 8, 10, 12 (каждые 2 этажа). В новом забеге S создаётся заново — прогресс сбрасывается. */
function descProgOn(){return !!(typeof S!=='undefined'&&S&&S.rules==='descent'&&!S.tavern);}
// Эффекты узлов дерева умений работают в Таверне и в обычном «Спуске» (в Арене — нет)
function skillFxOn(){return !!(typeof S!=='undefined'&&S&&(S.tavern||S.rules==='descent'));}
function descHeroLvl(){return Math.min(12,Math.max(1,(S&&S.depth)||1));}
function descClsId(p){const c=p&&typeof clsOf==='function'?clsOf(p):null;return c?c.id:(p&&p.cls)||null;}
function descSkillsOf(p){
  if(!p||!window.SKILL_TREE)return [];
  const cid=descClsId(p);if(!cid)return [];
  const map=(S&&S.descSkills)||{};
  const raw=(p.portrait!=null&&Array.isArray(map[p.portrait]))?map[p.portrait]:[];
  return SKILL_TREE.ensureBase(cid,raw);
}
function descFreePts(p){const cid=descClsId(p);if(!cid||!window.SKILL_TREE)return 0;return SKILL_TREE.freePts(cid,descHeroLvl(),descSkillsOf(p));}
function descLearn(p,sid){
  if(!descProgOn()||!p||!window.SKILL_TREE)return false;
  const cid=descClsId(p),node=SKILL_TREE.byId(cid,sid);if(!node)return false;
  const list=descSkillsOf(p);
  if(!SKILL_TREE.canLearn(cid,descHeroLvl(),list,node).ok)return false;
  if(!S.descSkills||typeof S.descSkills!=='object')S.descSkills={};
  S.descSkills[p.portrait]=list.concat([sid]);
  addLog('🌟 '+p.name+' изучает умение «'+node.name+'».');
  if(typeof saveGame==='function')saveGame();
  return true;
}
// ИИ тратит очки сам: первый доступный узел по порядку дерева (одинаково у всех в сети)
function descCpuSpend(){
  if(!descProgOn()||!window.SKILL_TREE)return;
  S.players.forEach(q=>{
    if(!q||!q.cpu)return;
    const cid=descClsId(q);let guard=0;
    while(cid&&guard++<9){
      const list=descSkillsOf(q),n=SKILL_TREE.learnableNodes(cid,descHeroLvl(),list)[0];
      if(!n)break;
      if(!S.descSkills||typeof S.descSkills!=='object')S.descSkills={};
      S.descSkills[q.portrait]=list.concat([n.id]);
    }
  });
}
// После спуска на новый этаж
function descLevelUp(){
  if(!descProgOn())return;
  const lv=descHeroLvl(),prev=lv-1;
  if(lv<=prev||S.depth>12)return;
  descCpuSpend();
  const opened=[];
  S.players.forEach(q=>{const c=clsOf(q);if(!c)return;const it=(typeof passiveList==='function'?passiveList(q):[]).find(x=>x.lvl===lv);if(it)opened.push(c.cls+' — «'+it.n+'»');});
  const pts=window.SKILL_TREE&&SKILL_TREE.PTS_LVLS.includes(lv);
  if(!opened.length&&!pts)return;
  const parts=['Уровень '+lv+'!'];
  if(opened.length)parts.push('Открыт навык: '+opened.join(', ')+'.');
  if(pts)parts.push('+1 очко навыков');
  const txt=parts.join(' ');
  addLog('⬆ '+txt);
  toast(txt,opened.length?6500:4200);
}

// ---------- окно дерева навыков (та же разметка и стили, что в Таверне) ----------
let DS_IDX=null,DS_SEL=null;
function descSkillPopEl(){
  let el=document.getElementById('descSkPop');
  if(!el){el=document.createElement('div');el.id='descSkPop';el.className='tavern tvpop descskpop';el.hidden=true;document.body.appendChild(el);
    el.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(e.target===el||(b&&b.dataset.pop==='close')){closeDescSkillPop();return;}
      if(!b)return;
      const p=S&&S.players[DS_IDX];if(!p)return;
      if(b.dataset.dskprev){DS_SEL=b.dataset.dskprev;paintDescSkillPop();return;}
      if(b.dataset.dpicksk){
        if(S.online&&(!isLocal(p)||P()!==p)){toast('Изучать умения можно только в свой ход.',2200);return;}
        if(!S.online&&P()!==p&&!isLocal(p)){toast('Это умение другого героя.',2200);return;}
        if(S.online){act('dskill',{i:DS_IDX,id:b.dataset.dpicksk});DS_SEL=b.dataset.dpicksk;return;}
        if(descLearn(p,b.dataset.dpicksk)){DS_SEL=b.dataset.dpicksk;if(typeof sfx==='function')sfx('success');paintDescSkillPop();if(typeof paintCharSheet==='function'&&CS_IDX!=null)paintCharSheet();}
        return;
      }
    });
  }
  return el;
}
function closeDescSkillPop(){const el=document.getElementById('descSkPop');if(el){el.hidden=true;el.innerHTML='';}DS_IDX=null;}
function openDescSkillPop(i,previewId){
  if(!descProgOn()||!window.SKILL_TREE)return;
  DS_IDX=i;DS_SEL=previewId||null;paintDescSkillPop();
}
function paintDescSkillPop(){
  const p=S&&S.players[DS_IDX];if(!p||!window.SKILL_TREE){closeDescSkillPop();return;}
  const ST=window.SKILL_TREE,c=clsOf(p),nodes=ST.forHero(c.id),lv=descHeroLvl();
  const list=descSkillsOf(p),chosen=new Set(list);
  const pts=ST.freePts(c.id,lv,list);
  const learnable=ST.learnableNodes(c.id,lv,list);
  let sel=DS_SEL?nodes.find(x=>x.id===DS_SEL):null;
  if(!sel&&learnable.length)sel=learnable[0];
  if(!sel)sel=nodes.find(x=>chosen.has(x.id))||nodes[0];
  const canSpend=isLocal(p)&&(!S.online||P()===p);
  const rowsHtml=[1,2,3].map(t=>{
    const reqLvl=ST.TIER_LVLS[t-1],unlocked=lv>=reqLvl;
    const tNodes=nodes.filter(x=>x.tier===t),tPicked=tNodes.filter(x=>chosen.has(x.id)).length;
    const tHasAvail=tNodes.some(x=>ST.canLearn(c.id,lv,list,x).ok);
    const stLbl=!unlocked?'🔒 Откроется на ур. '+reqLvl:tHasAvail?'Доступно · '+tPicked+'/3':'Изучено '+tPicked+'/3';
    const arrowRow=t>1?'<div class="tvskarrows">'+[0,1,2].map(col=>{const prev=nodes.find(x=>x.tier===t-1&&x.col===col);return '<span class="tvskarr '+(prev&&chosen.has(prev.id)?'on':'')+'">↓</span>';}).join('')+'</div>':'';
    return arrowRow+'<div class="tvskrow '+(tHasAvail?'ready':'')+'"><div class="tvskrowhd"><b>Ступень '+['I','II','III'][t-1]+' · ур. '+reqLvl+'+</b><span>'+stLbl+'</span></div><div class="tvskgrid">'+
      tNodes.map(sk=>{const isPicked=chosen.has(sk.id),chk=ST.canLearn(c.id,lv,list,sk),isSel=sel&&sel.id===sk.id;
        const cls=isPicked?'picked':chk.ok?'avail':chk.reason==='pts'?'dim':'locked';
        return '<button type="button" class="tvsknode col-'+sk.col+' '+cls+' '+(isSel?'sel':'')+'" data-dskprev="'+sk.id+'"><div class="tvskicw"><img src="'+sk.icon+'" alt="">'+
          (isPicked?'<i class="tvskchk">✓</i>':(chk.reason==='lvl'||chk.reason==='req'||chk.reason==='both')?'<i class="tvsklk">🔒</i>':'')+'</div><b>'+esc(sk.name)+'</b><small>'+esc(sk.short)+'</small></button>';
      }).join('')+'</div></div>';
  }).join('');
  let detHtml='';
  if(sel){
    const reqLvl=ST.TIER_LVLS[sel.tier-1],req=ST.reqNode(c.id,sel),chk=ST.canLearn(c.id,lv,list,sel),isPicked=chosen.has(sel.id);
    let reqLine=req?'<div class="tvskreq '+(lv>=reqLvl&&chosen.has(req.id)?'ok':'')+'">← Требуется: ур. '+reqLvl+' и «'+esc(req.name)+'»</div>':'';
    let actHtml='';
    if(chk.ok&&canSpend)actHtml='<button type="button" class="primary tvskpickbtn" data-dpicksk="'+sel.id+'">✓ Изучить умение (1 очко)</button>';
    else if(chk.ok)actHtml='<div class="tvskstate">Можно изучить в свой ход этого героя</div>';
    else if(isPicked)actHtml='<div class="tvskstate ok">'+(sel.base?'✓ Стартовое умение (открыто с 1 ур.)':'✓ Умение изучено')+'</div>';
    else if(chk.reason==='both')actHtml='<div class="tvskstate">Требуется: ур. '+reqLvl+' и «'+esc(req.name)+'»</div>';
    else if(chk.reason==='lvl')actHtml='<div class="tvskstate">Требуется: ур. '+reqLvl+' (сейчас ур. '+lv+')</div>';
    else if(chk.reason==='req')actHtml='<div class="tvskstate">Требуется: «'+esc(req.name)+'»</div>';
    else actHtml='<div class="tvskstate">'+(chk.nextLvl?'Нет свободных очков (следующее на ур. '+chk.nextLvl+')':'Все очки умений распределены')+'</div>';
    detHtml='<div class="tvskdet"><div class="tvskdethd"><img src="'+sel.icon+'" alt=""><div><b>'+esc(sel.name)+'</b><small>Ступень '+['I','II','III'][sel.tier-1]+' · ур. '+reqLvl+'+'+(sel.base?' · <em class="tvbase">базовое</em>':'')+'</small></div></div>'+reqLine+'<p>'+esc(sel.desc)+'</p>'+actHtml+'</div>';
  }
  const el=descSkillPopEl();
  el.innerHTML='<div class="tvpopbox frame wide"><div class="tvskwrap"><div class="tvpophd"><div class="tvinvh"><img src="'+PORTRAITS[p.portrait]+'" alt=""><div><b>'+esc(c.cls)+' · Навыки</b> <span class="tvlvl">Ур.'+lv+'</span>'+
    '<small class="tvskmeta">Свободных очков: <b>'+pts+'</b> · Изучено: '+list.length+'/9</small><small class="tvskpts">Очки на ур.: '+ST.PTS_LVLS.join(', ')+' · уровень растёт за пройденные этажи</small></div></div>'+
    '<button type="button" class="tvibtn" data-pop="close" aria-label="Закрыть">✕</button></div><div class="tvskbody">'+rowsHtml+'</div>'+
    (typeof passiveTreeHtml==='function'?passiveTreeHtml(c.id,lv):'')+detHtml+'<button type="button" class="tvpopx" data-pop="close">Готово</button></div></div>';
  el.hidden=false;
}
// После сетевого действия изучения — обновить открытое окно
function descSkillLearned(){const el=document.getElementById('descSkPop');if(el&&!el.hidden)paintDescSkillPop();if(typeof CS_IDX!=='undefined'&&CS_IDX!=null&&typeof paintCharSheet==='function')paintCharSheet();}

function descProgSheetHtml(p){
  if(!descProgOn()||!p)return '';
  const lv=descHeroLvl(),pts=descFreePts(p),list=descSkillsOf(p),i=S.players.indexOf(p);
  return '<section class="cssec dprog"><h3>Уровень '+lv+' <small>· этаж '+S.depth+'</small></h3><button type="button" class="dskbtn'+(pts?' glow':'')+'" data-dskills="'+i+'">🌟 Навыки ('+list.length+'/9)'+(pts?' · +'+pts+' очк.':'')+'</button></section>';
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dskills]');if(!b)return;e.stopPropagation();openDescSkillPop(+b.dataset.dskills);},true);

// ---------- умения из дерева в бою «Спуска»: классическое умение класса остаётся, изученные узлы добавляются ----------
function descExtraSpecs(p){
  if(!descProgOn()||!p||!window.TV_SKILLS||!window.SKILL_TREE)return [];
  const cid=descClsId(p),base=SKILL_TREE.baseNode(cid),ids=new Set(descSkillsOf(p));
  const byGrp=new Map();
  SKILL_TREE.forHero(cid).forEach(n=>{
    if(!ids.has(n.id)||(base&&n.id===base.id))return;
    const sp=TV_SKILLS.specOf(n);if(!sp)return;
    const prev=byGrp.get(n.group);if(!prev||n.tier>prev.node.tier)byGrp.set(n.group,sp);
  });
  return [...byGrp.values()];
}
function descSkillMenu(p){
  let el=$('potMenu');
  if(!el){el=document.createElement('div');el.id='potMenu';el.className='potmenu';el.hidden=true;document.body.appendChild(el);}
  const SP=spellOf(p),w=whySpell(p);
  const btns=[];
  if(SP&&SP.menu){
    if(SP.k==='shield'){
      const G={shield:{n:'Щит стража',d:'до 3 кл.:<br>защита ♥, КД 3'},wall:{n:'Щит-баррикада',d:'проход 1×1 (3 ♥):<br>КД 5, убрать 0 ОД'}};
      Object.keys(G).forEach(k=>btns.push('<button type="button" class="potb'+(w?' potb-dim':'')+'" data-dpot="'+k+'"><i class="poti poti-'+k+'" aria-hidden="true"></i><b>'+esc(G[k].n)+'</b><small>'+G[k].d+'</small></button>'));
      if(typeof guardWallOf==='function'&&guardWallOf(p))btns.push('<button type="button" class="potb potb-dis" data-dpot="dismantle"><i class="poti poti-dis" aria-hidden="true">✕</i><b>Убрать щит</b><small>0 ОД</small></button>');
    }else{
      const POTS={heal:{n:'Лечение',d:'+1 ♥ и снимает<br>все недуги'},oil:{n:'Масло',d:'лужа 2×2:<br>пропуск хода'},acid:{n:'Кислота',d:'лужа 2×2: −1 ♥<br>и −2 к проверкам'}};
      Object.keys(POTS).forEach(k=>btns.push('<button type="button" class="potb" data-dpot="'+k+'"><i class="poti poti-'+k+'" aria-hidden="true"></i><b>'+esc(POTS[k].n)+'</b><small>'+POTS[k].d+'</small></button>'));
    }
  }else if(SP){
    btns.push('<button type="button" class="potb tvskb'+(w?' potb-dim':'')+'" data-dclassic="1"><span class="tvskmtxt"><b>'+esc(SP.n)+'</b><small>умение класса'+(w?' · '+esc(w):'')+'</small></span></button>');
  }
  descExtraSpecs(p).forEach(sp=>{
    const n=sp.node,ww=TV_SKILLS.whySpec(p,sp);
    const onceTag=sp.once?(p.tvUsed&&p.tvUsed[sp.once]?' · исп.':' · 1/партия'):' · КД '+sp.cd;
    btns.push('<button type="button" class="potb tvskb'+(ww?' potb-dim':'')+'" data-dtvsk="'+n.id+'" title="'+esc(n.name)+': '+esc(n.desc)+'"><img class="tvskmic" src="'+n.icon+'" alt=""><span class="tvskmtxt"><b>'+esc(n.name)+'</b><small>'+esc(n.short)+onceTag+(ww?' · '+esc(ww):'')+'</small></span></button>');
  });
  el.classList.add('tvskmenu');
  el.innerHTML=btns.join('');
  el.querySelectorAll('button').forEach(b=>b.onclick=e=>{
    e.stopPropagation();el.hidden=true;
    if(b.dataset.dpot){if(b.dataset.dpot==='dismantle')act('dismantle',{});else aimPot(b.dataset.dpot);return;}
    if(b.dataset.dclassic){
      const ww=whySpell(p);if(ww){toast(SP.n+': '+ww+'.',2600);return;}
      if(SP.self){act('shoot',{r:p.r,c:p.c,k:SP.k});return;}
      if(SP.cells){AIM={turn:S.turnNo,list:[],k:SP.k,cells:true};aimFrame(true);aimPaint();render();return;}
      AIM={turn:S.turnNo,list:spellTargets(p),k:SP.k};aimFrame(true);aimPaint();render();return;
    }
    if(b.dataset.dtvsk){
      const sp=descExtraSpecs(p).find(x=>x.id===b.dataset.dtvsk);if(!sp)return;
      const ww=TV_SKILLS.whySpec(p,sp);if(ww){toast(sp.node.name+': '+ww+'.',2400);return;}
      TV_SKILLS.armSkill(p,sp);
    }
  });
  const kb=$('rpSkill');
  if(kb){const q=kb.getBoundingClientRect();let bot=Math.round(innerHeight-q.top+8);const ch=$('apchip');if(ch&&!ch.hidden){const c=ch.getBoundingClientRect();bot=Math.max(bot,Math.round(innerHeight-c.top+10));}el.style.bottom=bot+'px';}
  el.__turn=S.turnNo;el.__cur=S.cur;el.hidden=false;if(typeof potMenuWatch==='function')potMenuWatch();
}
