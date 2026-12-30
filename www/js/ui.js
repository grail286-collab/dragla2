function addLog(t){S.log.unshift(t);if(S.log.length>60)S.log.pop();try{if(CHAT.open&&CHAT.logMode)chatPaint();}catch(e){}}

/* ---------- всплывающие окна ---------- */
let modalPrimary=null;
// MODAL — открытое окно. В сетевой партии окна «синхронные»: у всех телефонов одно и то же окно
// с номером seq; нажимает только хозяин окна (owner), остальные получают его выбор по сети.
// Окна меню, правил и журнала — «местные» (o.local): их видит только этот телефон.
let MODAL=null,modalSeq=0;
// t133: меню, открытое в ход компьютера (одиночная игра), ставит ход ИИ на паузу: игровые окна ждут, пока меню закроют
let MENU_HOLD=false,TASK_HOLD=false;   // t177: TASK_HOLD — открыто окно задания этажа (без сети ИИ ждёт)
// t138: запрет горизонтального сдвига страницы и любых окон (свайп на iOS). Вертикальная прокрутка и панорама поля / карусель героев — как были.
(function lockHScroll(){
  const ids=['modal','charsheet','tutor','mainmenu','chat','dask','coach','ld3d','bye','rollpop'];
  const shown=()=>ids.some(id=>{const e=document.getElementById(id);return e&&!e.hidden;});
  const allowH=el=>{
    for(;el&&el!==document.documentElement;el=el.parentElement){
      if(!el||!el.tagName)continue;
      if(el.tagName==='INPUT'&&el.type==='range')return true;
      if(el.tagName==='CANVAS'||(el.classList&&el.classList.contains('board')))return !shown();
      try{const ox=getComputedStyle(el).overflowX;if((ox==='auto'||ox==='scroll')&&el.scrollWidth>el.clientWidth+1)return true;}catch(e){}
    }
    return false;
  };
  let x0=0,y0=0;
  document.addEventListener('touchstart',e=>{const t=e.touches&&e.touches[0];if(t){x0=t.clientX;y0=t.clientY;}},{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{
    if(!e.touches||e.touches.length!==1)return;
    const dx=e.touches[0].clientX-x0,dy=e.touches[0].clientY-y0;
    if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(dy)*1.15)return;
    if(allowH(e.target))return;
    e.preventDefault();
    pin();
  },{passive:false,capture:true});
  const pin=()=>{
    if(window.scrollX||document.documentElement.scrollLeft||document.body.scrollLeft)window.scrollTo(0,window.scrollY||0);
    ids.forEach(id=>{const e=document.getElementById(id);if(e&&e.scrollLeft)e.scrollLeft=0;});
  };
  window.addEventListener('scroll',pin,{passive:true});
  if(window.visualViewport)visualViewport.addEventListener('scroll',pin,{passive:true});
})();
// t234: поворот телефона и возврат — сбрасываем прокрутку документа и пересчитываем раскладку (0/100/300/600 мс:
// iOS Safari меняет размеры окна в несколько шагов). Иначе окно «уезжало вверх», а кнопки и 3D-холст съезжали.
(function(){
  let tm=[];
  const fix=()=>{try{if(window.scrollX||window.scrollY)window.scrollTo(0,0);document.documentElement.scrollTop=0;document.body.scrollTop=0;document.documentElement.scrollLeft=0;document.body.scrollLeft=0;}catch(e){}
    try{const vh=(window.visualViewport?visualViewport.height:innerHeight)*.01;document.documentElement.style.setProperty('--vh',vh+'px');}catch(e){}
    try{if(typeof csTop==='function')csTop();}catch(e){}
    try{if(typeof hedgeSoon==='function')hedgeSoon();}catch(e){}
    try{if(window.__replace3d)window.__replace3d();}catch(e){}};
  const kick=()=>{tm.forEach(clearTimeout);tm=[0,100,300,600].map(ms=>setTimeout(fix,ms));};
  window.addEventListener('orientationchange',kick);window.addEventListener('resize',kick);
  if(window.visualViewport)visualViewport.addEventListener('resize',kick);
  window.__orientFix=fix;
})();
function modal(o){
  if((MENU_HOLD||TASK_HOLD)&&!o.local&&S&&!S.online)return new Promise(res=>{const t=setInterval(()=>{if(!MENU_HOLD&&!TASK_HOLD){clearInterval(t);modal(o).then(res);}},150);});
  return new Promise(res=>{
    if(typeof closeCharSheet==='function')closeCharSheet();
    if(typeof potMenuClose==='function')potMenuClose();   // t218: выбор зелий алхимика не висит поверх окон
    const sync=!!(S&&S.online&&!o.local);
    if(sync&&MODAL&&MODAL.local)MODAL.close();          // игровое окно вытесняет открытое меню
    if(S)render();
    const m=$('modal'),sheet=$('sheet');
    sheet.style.setProperty('--tone',o.tone?css('--'+o.tone):css('--line'));sheet.dataset.tone=o.tone||'';sheet.classList.toggle('loc',!!o.local);
    const im=$('mimg');im.classList.toggle('tall',!!o.imgTall);if(o.img){im.src=o.img;im.alt=o.title||'';im.hidden=false;}else{im.hidden=true;im.removeAttribute('src');}
    $('micon').textContent=o.icon||'';
    if(o.iconImg){$('micon').innerHTML=`<img alt="" src="${o.iconImg}">`;}
    $('micon').classList.toggle('pic',!!o.iconImg);
    $('micon').classList.toggle('zombie',o.iconCls==='zombie');$('micon').classList.toggle('ic',o.iconCls==='ic');
    // t249: режим «только кнопка» задаётся самим окном (раньше класс вешали снаружи и он «протекал» в следующие окна: пропадал текст брифинга)
    sheet.classList.toggle('onlybtn',!!o.onlyBtn);
    {const i2=$('micon2');if(o.iconImg2){i2.innerHTML=`<img alt="" src="${o.iconImg2}">`;i2.hidden=false;}else{i2.innerHTML='';i2.hidden=true;}}   // t251: второй (правый) аватар в строке заголовка
    $('mtitle').textContent=o.title||'';
    $('msub').textContent=o.sub||'';
    $('mtext').classList.toggle('pre',o.html==null);
    if(o.html!=null)$('mtext').innerHTML=o.html;else $('mtext').textContent=o.text||'';
    const owner=o.owner||(S&&!o.local&&!S.over?(S.modalOwner&&alive(S.modalOwner)?S.modalOwner:S.players[S.cur]):null);
    modalTip(o.tip||(o.roll&&!o.local?'d20':null),owner);
    const me={local:!sync,sync,seq:sync?++modalSeq:0,stage:0,acts:[],owner,close:()=>done(null)};
    MODAL=me;
    const done=v=>{if(MODAL===me){m.hidden=true;modalPrimary=null;MODAL=null;}res(v);};
    const setBtns=list=>{
      me.stage++;me.acts=[];me.anim=false;
      const b=$('mbtns');b.innerHTML='';
      const cpuOwned=!!(owner&&owner.cpu&&!o.local),remote=sync&&owner&&!owner.cpu&&!isLocal(owner);
      list.forEach((x,i)=>{const el=document.createElement('button');el.textContent=x.label;el.className=x.cls||'';
        if(x.iconImg){const bi=document.createElement('img');bi.src=x.iconImg;bi.alt='';bi.className='t338scroll';bi.style.cssText='display:inline-block;width:28px;height:28px;object-fit:contain;vertical-align:middle;margin-right:6px';el.prepend(bi);}el.dataset.v=x.value??'';
        const run=()=>{if(MODAL!==me&&!me.local)return;x.onClick?x.onClick(el):done(x.value);};me.acts.push(run);
        el.onclick=()=>{
          if(!sync)return run();
          if(!owner||owner.cpu||!isLocal(owner)||NET.sent)return;         // за компьютер и чужого героя не нажать
          NET.sent=true;b.querySelectorAll('button').forEach(z=>z.disabled=true);
          netInput({a:'btn',m:me.seq,st:me.stage,i});};
        if(remote){el.disabled=true;el.classList.add('remote');}
        b.appendChild(el);});
      if(remote){const w=document.createElement('div');w.className='waitnote';w.textContent=`Выбирает ${owner.name}…`;b.appendChild(w);}
      modalPrimary=b.querySelector('.primary')||b.querySelector('button');
      if(!o.noFocus&&!cpuOwned&&!remote)setTimeout(()=>modalPrimary&&modalPrimary.focus({preventScroll:true}),30);
      // ход компьютера: окно нажимается само (в сетевой партии — на каждом телефоне одинаково)
      me.auto=(delay)=>{
        b.querySelectorAll('button').forEach(x=>x.classList.add('auto'));
        const btns=[...b.querySelectorAll('button')];
        const want=o.cpuPick?o.cpuPick():null;
        const target=(want!=null&&btns.find(x=>x.dataset.v===String(want)))||modalPrimary;
        target&&target.classList.add('pick');
        const st=me.stage,idx=btns.indexOf(target);
        setTimeout(()=>{if(me.stage===st&&target&&target.isConnected&&!m.hidden&&idx>=0)me.acts[idx]();},(delay??(o.roll&&list.length===1&&list[0].label.startsWith('Бросить')?1200:2100))*(cpuOwned?cpuPace():1));
      };
      if(cpuOwned&&!o.human)me.auto();
    };
    me.setBtns=setBtns;   // t127: окну с рекламой нужна вторая стадия кнопок
    const roll=$('mroll');
    if(o.roll){
      let {dc,bonus,bonusText,outcome,forced,minRoll}=o.roll;bonus=bonus||0;minRoll=minRoll||1;
      // характеристика героя (o.roll.st) прибавляется здесь — одним местом для всех проверок d20; подпись видна в окне («+2 Сила»)
      const pl=o.roll.pl||owner,sk=o.roll.st,sb=sk&&pl?statB(pl,sk):{b:0,t:''},cl=pl?clsOf(pl):null;
      if(sb.b){bonus+=sb.b;bonusText=bonusT(bonusText,sb.t);}
      // t137: умение подходит к проверке, если это «родная» характеристика; «Ярость» (орк) и «Второй удар» (гном) в боевой проверке (o.roll.combat) — при любой
      const stOk=ab=>sk===ABIL_STAT[ab]||(!!o.roll.combat&&(ab==='rage'||ab==='second'));
      let cpuWant='roll',rerolled=false;o.cpuPick=()=>cpuWant;   // выбор компьютера в окне броска
      const chance=b=>Math.max(0,Math.min(1,(21-(dc-b))/20));
      const bLine=(b,t)=>(b||t)?`<br>${b>0?'Бонус +':b<0?'Штраф −':'Бонус +'}${Math.abs(b)} (${t})`:'';   // t135: строка видна и когда бонус и штраф сошлись в ноль (ловкость +2 и ближний бой −2)
      // t131: почему способности нет в этом окне: не та характеристика, уже потрачена, заговор на неудачу
      const hintLine=post=>{
        const need=cl&&ABIL_STAT[cl.ab];if(!need||!sk||!STATS[sk])return '';
        if(!stOk(cl.ab))return post?'':`«${cl.an}» — только на проверках: ${STATS[need].n} (сейчас: ${STATS[sk].n})`;
        if(!abilOk(pl))return `«${cl.an}» уже использована ${coopOn()?'на этом этаже':'в этой партии'}`;
        if(forced)return `«${cl.an}» не действует: заговор на неудачу`;
        return '';};
      roll.hidden=false;$('die').textContent='d20';$('die').classList.add('idle');
      {const h=hintLine(false);$('dc').innerHTML=(forced?`Нужно <b>${dc}</b> или больше<br><span class="f">Заговор на неудачу: выпадет 1</span>`:`Нужно <b>${dc}</b> или больше${bLine(bonus,bonusText)}`)+(h?`<span class="abh">${h}</span>`:'');}
      const finish=(r,win,tot)=>{   // итог: последствия считает вызывающий код (один раз); tot — итоговый бросок со всеми бонусами, ярость и характеристика входят
        let t=outcome(r,win,tot);
        if(pl&&pl.aegisHit){t=String(t).replace(/щит принял удар и раскололся/g,'плащ-щит принял удар').replace(/(в|на) щит — (щит|он) раскололся/g,'$1 плащ-щит');pl.aegisHit=false;}
        if(pl)pl.aegisNow=0;
        $('mtext').textContent=t;render();cpuWant=null;
        setBtns([{label:'Дальше',cls:'primary',value:r}]);
      };
      const afterFail=r=>{
        const g=o.roll.guard?aegisGuard(pl):null;
        if(!g){finish(r,false);return;}
        cpuWant='aeg';
        setBtns([{label:`${g===pl?'':g.short+': '}Плащ-щит — отменить урон`,cls:'primary',value:'aeg',onClick:()=>{abilUse(g);pl.aegisNow=S.players.indexOf(g)+1;finish(r,false);}},
          {label:'Принять удар',value:'no',onClick:()=>finish(r,false)}]);
      };
      const throwDie=(b,t,cb)=>{
        me.anim=true;sfx('dice');$('mbtns').querySelectorAll('button').forEach(x=>x.disabled=true);
        const r=forced||Math.max(minRoll,1+rnd(20)),tot=forced?forced:Math.max(1,r+b),die=$('die');
        die.classList.remove('spin','idle');void die.offsetWidth;die.classList.add('spin');die.textContent=r;
        setTimeout(()=>{
          if(tot<dc)sfx('fail');
          $('dc').innerHTML=`${b&&!forced?`${r} ${b>0?'+':'−'} ${Math.abs(b)}${t?` (${t})`:''} = `:''}<b>${tot}</b> против ${dc}<br>${tot>=dc?'<span class="g">Успех</span>':'<span class="f">Провал</span>'}`;
          cb(r,tot,b,t);
        },550);
      };
      const afterThrow=(r,tot,b,t)=>{
        if(tot>=dc){finish(r,true,tot);return;}
        const rr=!forced&&!rerolled&&cl&&abilOk(pl)&&((cl.ab==='surestep'&&stOk('surestep'))||(cl.ab==='second'&&stOk('second')));
        if(!rr){if(!rerolled&&cl&&(cl.ab==='surestep'||cl.ab==='second')){const h=hintLine(true);if(h)$('dc').innerHTML+=`<span class="abh">${h}</span>`;}afterFail(r);return;}
        cpuWant='rr';
        setBtns([{label:`${cl.an}: перебросить`,cls:'primary',value:'rr',onClick:()=>{rerolled=true;abilUse(pl);addLog(`${pl.name}: «${cl.an}» — переброс.`);throwDie(b,t,afterThrow);}},
          {label:'Принять провал',value:'no',onClick:()=>afterFail(r)}]);
      };
      const pre=[{label:'Бросить d20',cls:'primary',value:'roll',onClick:el=>{if(el.__rolled)return;el.__rolled=true;throwDie(bonus,bonusText,afterThrow);}}];
      if(!forced&&cl&&abilOk(pl)){
        if(cl.ab==='rage'&&stOk('rage')){
          pre.push({label:'Ярость: +3 и бросить',value:'rage',onClick:el=>{if(el.__rolled)return;el.__rolled=true;abilUse(pl);addLog(`${pl.name}: «Ярость» — +3 к броску.`);
            throwDie(bonus+3,bonusT(bonusText,'Ярость +3'),afterThrow);}});
          if(chance(bonus)<.5)cpuWant='rage';}
        if(cl.ab==='frost'&&stOk('frost')){
          pre.push({label:'Иней: автоуспех',value:'frost',onClick:el=>{if(el.__rolled)return;el.__rolled=true;abilUse(pl);addLog(`${pl.name}: «Иней» — проверка Духа пройдена без броска.`);
            sfx('success');const die=$('die');die.classList.remove('spin','idle');die.textContent='❄';
            $('dc').innerHTML=`Иней: проверка Духа пройдена<br><span class="g">Успех</span>`;
            finish(Math.max(1,Math.min(20,dc-bonus)),true,dc);}});   // наименьший успешный бросок — без лишнего урона в «Спуске»
          if(chance(bonus)<.55)cpuWant='frost';}
      }
      setBtns(pre);
    }else{roll.hidden=true;setBtns(o.buttons||[{label:'Дальше',cls:'primary',value:true}]);}
    m.hidden=false;
    if(o.onOpen)o.onOpen(done,me);
  });
}
