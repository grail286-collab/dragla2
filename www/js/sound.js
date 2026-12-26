/* ---------- звуки ---------- */
const SFX={shot:'sfx/wind_fast.mp3',shroom:'sfx/mushroom.mp3',shield:'sfx/armor_shield.mp3',wall:'sfx/break_the_wall.mp3',poison:'sfx/bad_potion.mp3',wakeup:'sfx/dragon_wakeup.mp3',key:'sfx/key_pick.mp3',door:'sfx/door_creak_slow.mp3',ratDeal:'sfx/ratman_deal.mp3',ratLose:'sfx/ratman_lose.mp3',ratAway:'sfx/ratmanaway.mp3',ultra:'sfx/ultra_health.mp3',
  findScroll:'sfx/find_the_scroll.mp3',useScroll:'sfx/scroll_use.mp3',despell:'sfx/despell.mp3',teleport:'sfx/teleport.mp3',
  fallM:'sfx/hero_man_fall.mp3',fallW:'sfx/hero_woman_fall.mp3',stone:'sfx/stone_of_destiny.mp3',
  potion:'sfx/potion_of_health.mp3',speed:'sfx/potion_of_speed.mp3',amulet:'sfx/amulet_of_luck.mp3',
  coins:'sfx/bag_of_coins.mp3',chest:'sfx/chest.mp3',sword:'sfx/old_sword.mp3',sleep:'sfx/sleep_bomb.mp3',
  escape:'sfx/hero_escape_from_dungeon.mp3',fail:'sfx/test_fail.mp3',success:'sfx/test_succes.mp3',
  monster:'sfx/find_the_monster.mp3',trap:'sfx/find_the_trap.mp3',kill:'sfx/kill_the_monster.mp3',step:'sfx/step_of_hero.mp3',
  map:'sfx/map.mp3',hunt:'sfx/hunter_begin_hunt.mp3',btn:'sfx/button.mp3',dice:'sfx/dice_down.mp3',fireOut:'sfx/fire_out.mp3',lair:'sfx/meet_the_dragonlair.mp3',allLose:'sfx/then_all_lose.mp3',eaten:'sfx/eat_by_the_dragon.mp3',
  // t284: 25 новых звуковых эффектов (ASCII-имена в sfx/)
  lockedDoor:'sfx/locked_door.mp3',alchFlask:'sfx/alch_flask.mp3',oilFreeze:'sfx/oil_freeze.mp3',acidStep:'sfx/acid_step.mp3',
  roomOpen1:'sfx/room_open_1.mp3',roomOpen2:'sfx/room_open_2.mp3',searchOk:'sfx/search_ok.mp3',
  fireball1:'sfx/fireball_1.mp3',fireball2:'sfx/fireball_2.mp3',bossWake:'sfx/boss_wake.mp3',monsterSpawn:'sfx/monster_spawn.mp3',
  ritual1:'sfx/ritual_1.mp3',ritual2:'sfx/ritual_2.mp3',orcRoar:'sfx/orc_roar.mp3',lever:'sfx/lever.mp3',
  shacklesBreak:'sfx/shackles_break.mp3',rangerSkill:'sfx/ranger_skill.mp3',shamanCurse:'sfx/shaman_curse.mp3',witchHex:'sfx/witch_hex.mp3',
  oilIgnite:'sfx/oil_ignite.mp3',shotXbow:'sfx/shot_xbow.mp3',shotBow:'sfx/shot_bow.mp3',dwarfHorn:'sfx/dwarf_horn.mp3',
  tavernWin:'sfx/tavern_win.mp3',tavernFail:'sfx/tavern_fail.mp3',
  // t309: звуки атак героев от пользователя (оригинальные русские имена файлов в sfx/, URL кодируется через encodeURI)
  atkAlchMelee:encodeURI('sfx/алхимик_обычный_удар.mp3'),atkSeerMelee:encodeURI('sfx/ведунья_обычный_удар.mp3'),
  atkDwarfWhirl:encodeURI('sfx/гном_каменный_вихрь.mp3'),atkDwarfMelee:encodeURI('sfx/гном_обычный_удар.mp3'),atkDwarfPunch:encodeURI('sfx/гном_удар_под_дых.mp3'),
  atkArcherVolley:encodeURI('sfx/лучница_град_стрел.mp3'),atkArcherMelee:encodeURI('sfx/лучница_обычный_удар.mp3'),atkArcherAim:encodeURI('sfx/лучница_прицельный_выстрел.mp3'),
  atkOrcRage:encodeURI('sfx/орк_кровавая_ярость.mp3'),atkOrcMelee:encodeURI('sfx/орк_обычный_удар.mp3'),atkOrcBleed:encodeURI('sfx/орк_рваные_раны.mp3'),
  atkRangerMelee:encodeURI('sfx/следопыт_обычный_удар.mp3'),atkGuardMelee:encodeURI('sfx/страж_обычный_удар.mp3'),atkMageMelee:encodeURI('sfx/чародейка_обычный_удар.mp3')};
const SFX_GROUP={roomOpen:['roomOpen1','roomOpen2'],fireball:['fireball1','fireball2'],ritual:['ritual1','ritual2']};
const SFX_ALIAS={locked_door:'lockedDoor',alch_flask:'alchFlask',oil_freeze:'oilFreeze',acid_step:'acidStep',room_open:'roomOpen',room_open_1:'roomOpen1',room_open_2:'roomOpen2',search_ok:'searchOk',fireball_1:'fireball1',fireball_2:'fireball2',boss_wake:'bossWake',monster_spawn:'monsterSpawn',ritual_1:'ritual1',ritual_2:'ritual2',orc_roar:'orcRoar',shackles_break:'shacklesBreak',ranger_skill:'rangerSkill',shaman_curse:'shamanCurse',witch_hex:'witchHex',oil_ignite:'oilIgnite',shot_xbow:'shotXbow',shot_bow:'shotBow',dwarf_horn:'dwarfHorn',tavern_win:'tavernWin',tavern_fail:'tavernFail'};
const _sfxLast={};
// звук, который играет при появлении окна находки
const FIND_SFX={ammo:'sword',cache:'coins',ghost:'potion',mantle:'shield',cloak:'teleport',shield:'shield',pick:'sword',silver:'sword',key:'key',scroll:'findScroll',stone:'stone',map:'map',gold:'coins',chest:'chest',potion:'potion',haste:'speed',amulet:'amulet',sword:'sword',bomb:'sleep'};
// громкость 0–100; 0 = выключено (старые настройки «вкл/выкл» переносятся)
function loadVol(k,old){try{const v=localStorage.getItem(k);if(v!=null&&!isNaN(+v))return Math.max(0,Math.min(100,+v));if(localStorage.getItem(old)==='off')return 0;}catch(e){}return 80;}
let sfxVol=loadVol('dragon-sfx-vol','dragon-sound'),soundOn=sfxVol>0;
const sfxCache={};
// Громкость через Web Audio (GainNode): на iPhone/iPad свойство audio.volume браузер игнорирует, звук всегда на 100%.
let AC=null,gSfx=null,gMus=null;
function acInit(){if(AC)return AC;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;AC=new C();
  gSfx=AC.createGain();gMus=AC.createGain();gSfx.connect(AC.destination);gMus.connect(AC.destination);acGains();}catch(e){AC=null;}return AC;}
function acGains(){if(!AC)return;try{gSfx.gain.value=sfxVol/100;gMus.gain.value=musicVol/100;}catch(e){}}
function acWake(){acInit();if(AC&&AC.state!=='running'&&!window.__adHold){try{AC.resume();}catch(e){}}if(AC)sbufWarm();}
['pointerdown','touchend','keydown'].forEach(t=>document.addEventListener(t,acWake,true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)acWake();});
// звук через свой усилитель: v — громкость этого звука (0..1) до общей громкости раздела
function aVol(a,kind,v){
  if(AC&&!a.__g){try{const src=AC.createMediaElementSource(a),g=AC.createGain();src.connect(g);g.connect(kind==='music'?gMus:gSfx);a.__g=g;}catch(e){a.__g=null;}}
  if(a.__g){a.__g.gain.value=v;a.volume=1;}
  else a.volume=Math.max(0,Math.min(1,v*(kind==='music'?musicVol:sfxVol)/100));}
/* t135: короткие звуки — через Web Audio. Файл скачивается и раскодируется ОДИН раз, дальше играет из памяти.
   Раньше каждый звук был элементом <audio>: на iPhone Safari при каждом проигрывании заново подкачивал файл,
   а одиночные звуки атмосферы создавали новый <audio> + узел Web Audio, которые никогда не освобождались — со временем игра тормозила. */
const SBUF={},SBUF_P={};
function sbufLoad(src){
  if(!AC||SBUF[src]!=null)return SBUF_P[src]||Promise.resolve(SBUF[src]);
  if(!SBUF_P[src])SBUF_P[src]=fetch(src).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();})
    .then(ab=>new Promise((ok,no)=>{try{const pr=AC.decodeAudioData(ab,ok,no);if(pr&&pr.then)pr.then(ok,no);}catch(e){no(e);}}))
    .then(b=>{SBUF[src]=b;return b;}).catch(()=>{SBUF[src]=false;return false;});
  return SBUF_P[src];}
// true — звук взят Web Audio (играет сейчас или как только раскодируется); false — играть старым способом
function sbufPlay(src,v){
  if(!AC||!gSfx||SBUF[src]===false)return false;
  const go=b=>{try{if(AC.state!=='running'&&!window.__adHold){try{AC.resume();}catch(e){}}
    const s=AC.createBufferSource(),g=AC.createGain();s.buffer=b;g.gain.value=v;s.connect(g);g.connect(gSfx);
    s.onended=()=>{try{s.disconnect();g.disconnect();}catch(e){}};s.start(0);}catch(e){}};
  const b=SBUF[src];if(b){go(b);return true;}
  const t0=performance.now();sbufLoad(src).then(b=>{if(b&&performance.now()-t0<900&&soundOn&&!window.__adHold)go(b);});return true;}
// частые звуки раскодируем сразу после первого касания (когда появляется AudioContext), остальные — при первом проигрывании
function sbufWarm(){if(!AC||sbufWarm.done)return;sbufWarm.done=true;
  const q=['btn','dice','step','monster','trap','coins','success','fail','kill','chest'].map(k=>SFX[k]).filter(Boolean);
  const next=()=>{const u=q.shift();if(u)sbufLoad(u).then(()=>setTimeout(next,60));};next();}
function sfx(name){
  let k=SFX_ALIAS[name]||name;
  if(SFX_GROUP[k]){const g=SFX_GROUP[k];k=g[Math.floor(Math.random()*g.length)];}
  if(typeof window.__sfxHook==='function'){try{window.__sfxHook(k,name);}catch(e){}}
  if(!soundOn||!SFX[k]||window.__adHold)return;   // t127: на время ролика звуки игры молчат
  const now=Date.now();if(_sfxLast[k]&&now-_sfxLast[k]<120)return;_sfxLast[k]=now;   // t284: без спама за один тик
  if(sbufPlay(SFX[k],1))return;   // t135
  try{let a=sfxCache[k];if(!a){a=sfxCache[k]=new Audio(SFX[k]);a.preload='auto';}
    aVol(a,'sfx',1);a.currentTime=0;const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{});}catch(e){}
}
window.playSfx=sfx;window.SFX=SFX;
// t308: единая карта звуков атак героев (по классу и типу атаки).
// t309: подключены звуки атак от пользователя. «*_обычный_удар» = рукопашная атака без умения (melee).
// Умения, для которых своего файла не прислали, сохраняют прежние звуки t284 (shotBow, orcRoar, shotXbow, rangerSkill, fireball, alchFlask).
// Новый звук добавляется одной строкой здесь — боевое ядро править не нужно.
const HERO_ATK_SFX={
  archer:{melee:'atkArcherMelee',ranged:'shotBow',aim:'atkArcherAim',pierce:'shotBow',volley:'atkArcherVolley',smart:'shotBow'},
  orc:{melee:'atkOrcMelee',charge:'orcRoar',rage:'atkOrcRage',bleed:'atkOrcBleed'},
  ranger:{melee:'atkRangerMelee',ranged:'shotXbow',pois:'shotXbow',back:'rangerSkill',sneak:'rangerSkill'},
  mage:{melee:'atkMageMelee',fire:'fireball'},
  seer:{melee:'atkSeerMelee',frost:null,spikes:null},
  guard:{melee:'atkGuardMelee'},
  warrior:{melee:'atkDwarfMelee',whirl:'atkDwarfWhirl',punch:'atkDwarfPunch',horn:'dwarfHorn'},   // Воин — гном
  alch:{melee:'atkAlchMelee',oil:'alchFlask',acid:'alchFlask'}
};
// t309: «Рваные раны» Берсерка — пассивка: срабатывает при его успешной рукопашной атаке. Если она изучена,
// обычный удар орка звучит как «орк_рваные_раны», иначе — «орк_обычный_удар».
function orcBleedOn(hero){
  try{if(typeof S==='undefined'||!S||!S.tavern||!S.tavern.skills||!hero||hero.portrait==null)return false;
    const ids=S.tavern.skills[hero.portrait];return Array.isArray(ids)&&ids.some(id=>/^orc_bleed_/.test(id));}catch(e){return false;}
}
function playHeroAtkSfx(hero,atkKey){
  let key=atkKey||'melee';
  const cls=hero&&(hero.cls||(typeof clsOf==='function'&&clsOf(hero)&&clsOf(hero).id))||null;
  if(cls==='orc'&&key==='melee'&&orcBleedOn(hero))key='bleed';
  const map=cls&&HERO_ATK_SFX[cls];
  const k=(map&&(key in map?map[key]:map.melee))||null;
  if(typeof window.__heroAtkSfxHook==='function'){try{window.__heroAtkSfxHook(cls,key,k);}catch(e){}}
  if(k)sfx(k);
  return k;
}
window.HERO_ATK_SFX=HERO_ATK_SFX;window.playHeroAtkSfx=playHeroAtkSfx;
// звуки: самые частые — сразу, остальные — фоном по одному, чтобы не забивать сеть на старте
{const first=['btn','dice','step','monster','trap','coins','success','fail','kill','chest'];
 const pre=k=>{if(window.AudioContext||window.webkitAudioContext)return;   // t135: с Web Audio элементы <audio> заранее не нужны
   if(sfxCache[k]||!SFX[k])return;try{sfxCache[k]=new Audio(SFX[k]);sfxCache[k].preload='auto';}catch(e){}};
 first.forEach(pre);const rest=Object.keys(SFX).filter(k=>!first.includes(k));
 const next=()=>{const k=rest.shift();if(!k)return;pre(k);setTimeout(next,350);};setTimeout(next,4000);}
// щелчок на любую кнопку интерфейса; броски кубиков звучат своим звуком, поэтому их пропускаем
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('button,[role="button"],.cm');
  if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return;
  if(b.id==='rollcard'||/^Бросить/.test(b.getAttribute('aria-label')||'')||/^\s*Бросить/.test(b.textContent||''))return;
  sfx('btn');
},true);

/* ---------- музыка: вступление на экране выбора игроков, подземелье — фоном по кругу ---------- */
const MUSIC={tavern:{src:'sfx/tavern_music.mp3',vol:0.45},wake:{src:'sfx/dragon_not_wait.mp3',vol:0.4},intro:{src:'sfx/intro_music.mp3',vol:0.7},   // t309: музыка Таверны
  dungeon:{src:['sfx/dungeon_back_music1.mp3','sfx/dungeon_back_music2.mp3'],vol:0.35},descent:{src:'sfx/descent_music.mp3',vol:0.35}};   // t205: «Спуск» — только свой трек, по кругу (vol как у dungeon — ПРЕДЛОЖЕНИЕ)
let musicVol=loadVol('dragon-music-vol','dragon-music'),musicOn=musicVol>0;
let musicTrack=null,musicWant=null;const musicEl={};
// t309: плавное появление/затухание музыки (через собственный GainNode элемента; без Web Audio — через volume)
const MUS_FADE=700;
function musLevel(a){return a&&a.__g?a.__g.gain.value:a?a.volume:0;}
function musSet(a,v){if(!a)return;v=Math.max(0,Math.min(1,v));if(a.__g)a.__g.gain.value=v;else a.volume=v;}
function musFade(a,from,to,ms,done){
  if(!a)return;clearInterval(a.__fade);const t0=performance.now();musSet(a,from);
  a.__fade=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);musSet(a,from+(to-from)*k);
    if(k>=1){clearInterval(a.__fade);a.__fade=null;if(done)done();}},40);
}
function musPauseLater(a,ms){clearTimeout(a.__pauseT);a.__pauseT=setTimeout(()=>{a.__pauseT=null;if(a!==musicTrack){try{a.pause();}catch(e){}}},ms+60);}
function splashUp(){const sp=document.getElementById('splash');return !!(sp&&!window.SPLASH_DONE);}
function playMusic(name){
  if(name==='wake'&&typeof S!=='undefined'&&S&&S.rules==='descent')name='descent';   // t205: в «Спуске» другие фоновые треки не включаются
  musicWant=name;
  if(!musicOn)return;
  if(name==='intro'&&splashUp())return;   // интро-музыка — сразу после заставки студии, не под логотипом
  if(musicTrack&&musicTrack.__name===name&&!musicTrack.paused)return;
  const fade=name==='tavern'||(musicTrack&&musicTrack.__name==='tavern');   // t309: вход/выход из Таверны — с плавным переходом
  const prev=musicTrack;
  if(fade&&prev&&!prev.paused){musicTrack=null;musFade(prev,musLevel(prev),0,MUS_FADE);musPauseLater(prev,MUS_FADE);}
  else stopMusic(true);
  try{const src0=MUSIC[name].src,src=Array.isArray(src0)?src0[Math.floor(Math.random()*src0.length)]:src0;
    let a=musicEl[src];if(!a){a=musicEl[src]=new Audio(src);a.loop=true;}else if(a.paused){try{a.currentTime=0;}catch(e){}}   // t135: элемент на файл — один, повторно
    clearTimeout(a.__pauseT);a.__pauseT=null;clearInterval(a.__fade);a.__fade=null;
    aVol(a,'music',MUSIC[name].vol);a.__name=name;musicTrack=a;
    const full=musLevel(a);
    if(fade)musSet(a,0);
    const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{});   // до первого касания браузер не даст — повтор при pointerdown (ниже)
    if(fade)musFade(a,0,full,MUS_FADE);}catch(e){}
}
// t309: музыка Таверны — пока открыт экран #tavern. Следим за атрибутом hidden, поэтому ловим любой вход/выход
// (кнопка «Таверна» в меню, «×»/«В меню», уход в поход, возврат из похода через tavernJump, перезагрузка с продолжением).
let musBeforeTavern=null,tavernMusOn=false;
function tavernShown(){const t=document.getElementById('tavern');return !!(t&&!t.hidden);}
function tavernMusicSync(){
  const on=tavernShown();
  if(on&&!tavernMusOn){tavernMusOn=true;musBeforeTavern=(musicWant&&musicWant!=='tavern')?musicWant:'intro';playMusic('tavern');}
  else if(!on&&tavernMusOn){tavernMusOn=false;
    // если игра уже включила свою музыку (поход «Спуска» и т.п.) — не трогаем; иначе возвращаем прежнюю (меню)
    setTimeout(()=>{if(tavernShown())return;if(musicWant==='tavern'||musicWant==null)playMusic(musBeforeTavern||'intro');},0);}
}
{const t=document.getElementById('tavern');
 if(t&&window.MutationObserver)new MutationObserver(tavernMusicSync).observe(t,{attributes:true,attributeFilter:['hidden']});
 if(t)tavernMusicSync();}
window.__tavernMusic=()=>({on:tavernMusOn,want:musicWant,before:musBeforeTavern,track:musicTrack&&musicTrack.__name,paused:musicTrack?musicTrack.paused:null,
  loop:musicTrack?musicTrack.loop:null,src:musicTrack?(musicTrack.currentSrc||musicTrack.src):null,musicVol,musicOn,
  els:Object.keys(musicEl).length,audioTags:document.querySelectorAll('audio').length,tavernEls:Object.values(musicEl).filter(a=>/tavern_music/.test(a.src)).length});
function setVol(kind,v){
  setTimeout(()=>{try{ambTick();}catch(e){}},0);
  v=Math.max(0,Math.min(100,Math.round(v)));
  if(kind==='music'){musicVol=v;musicOn=v>0;try{localStorage.setItem('dragon-music-vol',v);}catch(e){}
    if(!musicOn)stopMusic(true);
    else if(musicTrack){acGains();try{aVol(musicTrack,'music',MUSIC[musicTrack.__name].vol);}catch(e){}}
    else if(musicWant)playMusic(musicWant);}
  else{sfxVol=v;soundOn=v>0;try{localStorage.setItem('dragon-sfx-vol',v);}catch(e){}}
  acGains();
}
// t270: единое окно «Настройки» — громкость (музыка/звуки), автобросок d4 и подсказки для всех режимов
async function settingsDlg(){
  const row=(k,ico,t,v)=>`<div class="volrow"><label for="vol-${k}"><i>${ico}</i>${t}</label><button type="button" class="volmute" data-k="${k}" aria-label="Выключить">${v>0?'🔊':'🔇'}</button><input type="range" id="vol-${k}" data-k="${k}" min="0" max="100" step="5" value="${v}"><output id="volv-${k}">${v>0?v+'%':'выкл'}</output></div>`;
  const p=modal({local:true,icon:'⚙',tone:'gold',title:'Настройки',html:row('music','🎵','Музыка',musicVol)+row('sfx','🔔','Звуки',sfxVol),buttons:[{label:'Готово',cls:'primary',value:true}]});
  const box0=$('mtext');
  if(box0&&typeof autoD4!=='undefined'){
    const d=document.createElement('div');d.className='autorow';
    d.innerHTML=`<label for="autoD4"><i>🎲</i>Автобросок кубика d4</label><button type="button" class="autotgl" id="autoD4" role="switch" aria-checked="${autoD4}">${autoD4?'Вкл':'Выкл'}</button><small>В начале твоего хода кубик d4 на шаги бросается сам</small>`;
    box0.appendChild(d);const b=d.querySelector('#autoD4');b.classList.toggle('on',autoD4);
    b.onclick=()=>{setAutoD4(!autoD4);b.textContent=autoD4?'Вкл':'Выкл';b.setAttribute('aria-checked',String(autoD4));b.classList.toggle('on',autoD4);try{sfx('coins');}catch(e){}};
  }
  if(box0&&typeof noD4!=='undefined'){
    const d=document.createElement('div');d.className='autorow';
    const mvTxt=(typeof HERO_CLASSES!=='undefined'?HERO_CLASSES:[]).map(c=>`${c.cls} ${c.mv||3}`).join(' · ');
    d.innerHTML=`<label for="noD4"><i>🚶</i>Ходы без кубика</label><button type="button" class="autotgl" id="noD4" role="switch" aria-checked="${noD4}">${noD4?'Вкл':'Выкл'}</button><small>Герои ходят на личный запас ходов без броска кубика${mvTxt?`<br>${mvTxt}`:''}</small>`;
    box0.appendChild(d);const b=d.querySelector('#noD4');b.classList.toggle('on',noD4);
    b.onclick=()=>{setNoD4(!noD4);b.textContent=noD4?'Вкл':'Выкл';b.setAttribute('aria-checked',String(noD4));b.classList.toggle('on',noD4);try{sfx('coins');}catch(e){}};
  }
  if(box0&&typeof tipsOn!=='undefined'){
    const d=document.createElement('div');d.className='autorow';
    d.innerHTML=`<label for="tipsTgl"><i>💡</i>Подсказки</label><button type="button" class="autotgl" id="tipsTgl" role="switch" aria-checked="${tipsOn}">${tipsOn?'Вкл':'Выкл'}</button><small>Игровые подсказки во всех режимах (Таверна, Спуск, Арена)</small>`;
    box0.appendChild(d);const b=d.querySelector('#tipsTgl');b.classList.toggle('on',tipsOn);
    b.onclick=()=>{tipsOn=!tipsOn;if(tipsOn&&typeof tipsSeen!=='undefined')tipsSeen=new Set();else if(typeof coachHide==='function')coachHide();if(typeof saveTips==='function')saveTips();b.textContent=tipsOn?'Вкл':'Выкл';b.setAttribute('aria-checked',String(tipsOn));b.classList.toggle('on',tipsOn);try{sfx('coins');}catch(e){}};
  }
  const box=$('mtext'),last={music:musicVol||60,sfx:sfxVol||80};let tSfx=0;
  const show=(k,v)=>{const r=box.querySelector('#vol-'+k),o=box.querySelector('#volv-'+k),b=box.querySelector(`.volmute[data-k="${k}"]`);
    if(r){r.value=v;r.style.setProperty('--p',v+'%');}if(o)o.textContent=v>0?v+'%':'выкл';if(b)b.textContent=v>0?'🔊':'🔇';};
  const apply=(k,v,ping)=>{setVol(k,v);show(k,v);if(v>0)last[k]=v;
    if(ping&&k==='sfx'&&v>0){const now=Date.now();if(now-tSfx>180){tSfx=now;sfx('coins');}}};
  box.querySelectorAll('input[type=range]').forEach(r=>{r.style.setProperty('--p',r.value+'%');
    r.oninput=()=>apply(r.dataset.k,+r.value,false);r.onchange=()=>apply(r.dataset.k,+r.value,true);});
  box.querySelectorAll('.volmute').forEach(b=>b.onclick=()=>{const k=b.dataset.k,cur=k==='music'?musicVol:sfxVol;apply(k,cur>0?0:last[k],true);});
  return p;
}
const volumeDlg=settingsDlg;
function stopMusic(keepWish){if(musicTrack){clearInterval(musicTrack.__fade);musicTrack.__fade=null;try{musicTrack.pause();}catch(e){}musicTrack=null;}if(!keepWish)musicWant=null;}
// браузер не даёт играть музыку до первого касания — запускаем при первом нажатии
window.addEventListener('splashdone',()=>{if(musicOn&&musicWant==='intro')playMusic('intro');});
document.addEventListener('pointerdown',()=>{if(musicOn&&musicWant&&(!musicTrack||musicTrack.paused))playMusic(musicWant);},true);
document.addEventListener('keydown',()=>{if(musicOn&&musicWant&&(!musicTrack||musicTrack.paused))playMusic(musicWant);},true);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(musicTrack)try{musicTrack.pause();}catch(e){}}
  else if(musicOn&&musicTrack){const pr=musicTrack.play();if(pr&&pr.catch)pr.catch(()=>{});}
});
/* ---------- атмосфера подземелья: ветер в тоннелях, капли, порывы и осыпи ----------
   Фон — две петли (ветер пещеры и капли), поверх — редкие одиночные звуки. Всё на громкости «Звуки». */
const AMB_LOOP={cave:['sfx/wind_cave.mp3',0.42],drops:['sfx/water_drops.mp3',0.7]};
const AMB_ONE={hEye:['sfx/hunter_eye.mp3',0.6],hHound:['sfx/hunter_hound.mp3',0.6],hReaper:['sfx/hunter_reaper.mp3',0.6],haunt:['sfx/wind_haunted.mp3',0.5],fast:['sfx/wind_fast.mp3',0.5],stone:['sfx/stone_fall.mp3',0.42]};
const ambA={},ambNext={haunt:0,fast:0,stone:0};let ambHold=false,ambLastStone=0;
window.ambPause=v=>{ambHold=!!v;ambTick();};
function ambOn(){return soundOn&&!ambHold&&!document.hidden&&S&&!S.over&&S.phase!=='intro'&&$('mainmenu').hidden;}
const ambEl={};   // t135: одиночные звуки атмосферы — из памяти (Web Audio); без него — один элемент <audio> на звук, а не новый каждый раз
function ambOne(k,mul=1){if(!ambOn())return;try{const [src,v]=AMB_ONE[k],vol=Math.min(1,v*mul);if(sbufPlay(src,vol))return;
  let a=ambEl[k];if(!a)a=ambEl[k]=new Audio(src);aVol(a,'sfx',vol);try{a.currentTime=0;}catch(e){}const pr=a.play();pr&&pr.catch(()=>{});}catch(e){}}
function ambTick(){
  const on=ambOn();
  for(const k in AMB_LOOP){let a=ambA[k];
    if(on){if(!a){a=ambA[k]=new Audio(AMB_LOOP[k][0]);a.loop=true;}
      aVol(a,'sfx',Math.min(1,AMB_LOOP[k][1]*(S.awake?0.55:1)));
      if(a.paused){const pr=a.play();pr&&pr.catch(()=>{});}}
    else if(a&&!a.paused)try{a.pause();}catch(e){}}
  if(!on)return;
  const now=Date.now(),p=S.players[S.cur],deep=p&&(p.mode==='room'||(alive(p)&&ring(p.r,p.c)<=5));
  // зловещий порыв — чаще в глубине и когда дракон ворочается
  if(now>ambNext.haunt){if(ambNext.haunt)ambOne('haunt');ambNext.haunt=now+(deep||(S.rules==='wake'&&wakeStage()>=1)?28000:55000)+Math.random()*25000;}
  // проснулся дракон — по тоннелям гуляет горячий ветер
  if(S.awake&&now>ambNext.fast){if(ambNext.fast)ambOne('fast');ambNext.fast=now+12000+Math.random()*12000;}
  if(now>ambNext.stone){if(ambNext.stone){ambOne('stone',0.8);ambLastStone=now;}ambNext.stone=now+75000+Math.random()*60000;}
  // охотники: у каждого свой голос раз в 15–20 с; чем ближе к герою, чей ход, тем громче; голоса не накладываются
  if(huntOn())for(const h of S.hunters||[]){
    const key='h'+h.id;
    if(h.away){delete ambNext[key];continue;}
    if(ambNext[key]==null){ambNext[key]=now+15000+Math.random()*5000;continue;}
    if(now<ambNext[key])continue;
    if(now-(ambNext.hLast||0)<4500){ambNext[key]=now+1500+Math.random()*2500;continue;}
    const d=p&&alive(p)&&p.mode!=='room'?md(h.r,h.c,p.r,p.c):12;
    ambOne({eye:'hEye',hound:'hHound',reaper:'hReaper'}[h.k],0.4+0.6*Math.max(0,1-d/12));
    ambNext.hLast=now;ambNext[key]=now+15000+Math.random()*5000;
  }
}
setInterval(ambTick,1000);
document.addEventListener('visibilitychange',ambTick);
