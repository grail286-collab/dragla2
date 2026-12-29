/* ===== t127: реклама ВКонтакте (VK Bridge) =====
   VK Bridge НЕ принимает id рекламного блока: формат выбирается параметром ad_format ('reward' / 'interstitial'), баннер — VKWebAppShowBannerAd.
   Рекламные места настраиваются в кабинете VK (раздел «Реклама»/монетизация игры), а id ниже хранятся здесь для справки и сверки с кабинетом.
   Вне ВКонтакте (браузер, Android, локально) реклама молча выключена. Для проверки: ?adsdebug=1 (фейковые ролик и баннер),
   ?adsdebug=fail (ролик «не вышел»), ?adsdebug=noads (рекламы нет). Ошибка рекламы никогда не ломает игру: награда выдаётся только при успехе. */
window.ADS_CONFIG=window.ADS_CONFIG||{
  ids:{reward:2101728,interstitial:2101731,banner:2128610},   // id блоков из кабинета (VK Bridge их не передаёт)
  interstitialCooldownMs:30000,   // общий кулдаун между полноэкранными роликами
  interstitialCapMs:12000,        // дольше ждать полноэкранный ролик не будем — игра идёт дальше
  rewardCapMs:90000,              // ролик за вознаграждение: по истечении считаем «не вышло»
  checkCapMs:3500,                // ожидание ответа VKWebAppCheckNativeAds
  bannerLocation:'bottom',bannerLayout:'resize',   // resize: окно игры уменьшается на высоту баннера — кнопки не перекрываются
  dailyGold:50,
  fakeBannerH:56
};
(function(){
const CFG=window.ADS_CONFIG;
let dbg='';try{dbg=new URLSearchParams(location.search).get('adsdebug')||'';}catch(e){}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const race=(p,ms,def)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(def),ms))]);
const br=()=>window.vkBridge&&typeof window.vkBridge.send==='function'?window.vkBridge:null;
const inVK=()=>!!(window.IN_VK&&br());
const AD={cfg:CFG,debug:dbg,
  ready:{reward:false,interstitial:false},last:0,lastTry:0,showing:false,log:[],
  inVK,
  on(){return inVK()||!!dbg;},
  note(s){this.log.push(Date.now()+' '+s);if(this.log.length>60)this.log.shift();},
  /* ---------- проверка и предзагрузка ---------- */
  async check(fmt){
    const was=this.ready[fmt];
    if(dbg){this.ready[fmt]=dbg!=='noads';}
    else if(!inVK())return false;
    else{try{const r=await race(br().send('VKWebAppCheckNativeAds',{ad_format:fmt}),CFG.checkCapMs,null);
      this.ready[fmt]=!!(r&&r.result);}catch(e){this.ready[fmt]=false;}}
    if(was!==this.ready[fmt]){try{dispatchEvent(new Event('adready'));}catch(e){}}
    return this.ready[fmt];
  },
  canReward(){return this.on()&&this.ready.reward;},
  /* ---------- звук на время ролика ---------- */
  hold(on){window.__adHold=!!on;try{if(window.__adAudio)window.__adAudio(!!on);}catch(e){}},
  /* ---------- ролик-заглушка для ?adsdebug=1 ---------- */
  fake(kind,ms,okRes){
    return new Promise(res=>{
      const el=document.createElement('div');el.className='adfake';el.setAttribute('role','dialog');
      el.innerHTML=`<div class="adf"><small>${kind==='reward'?'Видео за вознаграждение':'Полноэкранная реклама'} · тестовый режим</small><b>Тестовый ролик</b><p>id блока ${kind==='reward'?CFG.ids.reward:CFG.ids.interstitial}</p><div class="adbar"><i></i></div><span class="adt"></span></div>`;
      document.body.appendChild(el);const bar=el.querySelector('i'),t=el.querySelector('.adt');const t0=Date.now();
      const tick=setInterval(()=>{const k=Math.min(1,(Date.now()-t0)/ms);bar.style.width=(k*100)+'%';t.textContent=Math.max(0,Math.ceil((ms-(Date.now()-t0))/1000))+' с';
        if(k>=1){clearInterval(tick);el.remove();res(okRes);}},80);
    });
  },
  /* ---------- полноэкранная реклама (только между экранами, не чаще кулдауна) ---------- */
  async interstitial(reason,o={}){
    try{
      if(!this.on()||this.showing)return false;
      if(!window.SPLASH_DONE&&document.getElementById('splash'))return false;
      if(document.hidden)return false;
      const now=Date.now();
      if(now-this.last<CFG.interstitialCooldownMs||now-this.lastTry<4000){this.note('int skip cooldown '+reason);return false;}
      this.lastTry=now;
      if(!(await this.check('interstitial'))){this.note('int none '+reason);return false;}
      this.showing=true;this.hold(true);let ok=false;
      try{
        if(dbg)ok=await this.fake('interstitial',dbg==='fail'?300:1200,dbg!=='fail');
        else{const r=await race(br().send('VKWebAppShowNativeAds',{ad_format:'interstitial'}),CFG.interstitialCapMs,null);ok=!!(r&&r.result);}
      }catch(e){ok=false;}
      if(ok)this.last=Date.now();
      this.note('int '+(ok?'shown ':'fail ')+reason);
      return ok;
    }catch(e){return false;}
    finally{this.showing=false;this.hold(false);setTimeout(()=>this.check('interstitial'),1500);}
  },
  /* ---------- видео за вознаграждение (только по нажатию игрока) → {ok,why} ---------- */
  async rewarded(){
    try{
      if(!this.on())return{ok:false,why:'off'};
      if(this.showing)return{ok:false,why:'busy'};
      if(!(await this.check('reward')))return{ok:false,why:'noads'};
      this.showing=true;this.hold(true);let ok=false;
      try{
        if(dbg)ok=await this.fake('reward',dbg==='fail'?400:2200,dbg!=='fail');
        else{const r=await race(br().send('VKWebAppShowNativeAds',{ad_format:'reward'}),CFG.rewardCapMs,null);ok=!!(r&&r.result);}
      }catch(e){ok=false;}
      if(ok){this.last=Date.now();this.ready.reward=false;}   // после ролика — пауза и для полноэкранной рекламы
      this.note('reward '+(ok?'ok':'fail'));
      return{ok,why:ok?'':'fail'};
    }catch(e){return{ok:false,why:'err'};}
    finally{this.showing=false;this.hold(false);setTimeout(()=>this.check('reward'),1500);}
  },
  /* ---------- баннер снизу главного меню ---------- */
  banner:{shown:false,h:0,fake:null,busy:false,
    async show(){
      if(this.shown||!AD.on())return;this.shown=true;
      if(dbg){const el=document.createElement('div');el.id='adBanner';el.innerHTML=`<small>Реклама · тестовый баннер · id ${CFG.ids.banner}</small>`;document.body.appendChild(el);this.fake=el;this.h=CFG.fakeBannerH;
        document.documentElement.style.setProperty('--adb',this.h+'px');document.documentElement.classList.add('adb');dispatchEvent(new Event('resize'));AD.note('banner show (fake)');return;}
      try{const r=await br().send('VKWebAppShowBannerAd',{banner_location:CFG.bannerLocation,layout_type:CFG.bannerLayout});
        if(!(r&&r.result))this.shown=false;else this.h=r.banner_height|0;AD.note('banner show '+(r&&r.result));}catch(e){this.shown=false;AD.note('banner fail');}
    },
    hide(){
      if(!this.shown)return;this.shown=false;this.h=0;
      if(this.fake){this.fake.remove();this.fake=null;document.documentElement.style.removeProperty('--adb');document.documentElement.classList.remove('adb');dispatchEvent(new Event('resize'));AD.note('banner hide (fake)');return;}
      try{br().send('VKWebAppHideBannerAd').catch(()=>{});}catch(e){}AD.note('banner hide');
    }},
  /* ---------- «подарок дня»: хранится на устройстве и (в VK) в VK Storage ---------- */
  daily:{
    KEY:'dragon-daily',
    day(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');},
    kind(){const d=new Date(),n=Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return['potion','scroll','gold'][n%3];},
    load(){try{const v=JSON.parse(localStorage.getItem(this.KEY)||'null');if(v&&typeof v==='object')return v;}catch(e){}return{claimed:'',pending:null,t:0};},
    save(v){v.t=Date.now();try{localStorage.setItem(this.KEY,JSON.stringify(v));}catch(e){}
      if(inVK()){try{br().send('VKWebAppStorageSet',{key:'dl_daily',value:JSON.stringify(v)}).catch(()=>{});}catch(e){}}},
    claimedToday(){return this.load().claimed===this.day();},
    async sync(){   // подтянуть значение из VK Storage (на хостинге VK localStorage сбрасывается при обновлении адреса)
      if(!inVK())return;
      try{const r=await race(br().send('VKWebAppStorageGet',{keys:['dl_daily']}),4000,null);const s=r&&r.keys&&r.keys[0]&&r.keys[0].value;
        if(s){const v=JSON.parse(s),l=this.load();if(v&&(v.t||0)>(l.t||0)){try{localStorage.setItem(this.KEY,JSON.stringify(v));}catch(e){}}}}catch(e){}
    },
    take(){const v=this.load();const p=v.pending;if(!p)return null;v.pending=null;this.save(v);return p;}
  }
};
window.AD=AD;
/* ---------- баннер: виден только пока открыто главное меню (и окна из него) ---------- */
let bT=0;
function wantBanner(){
  if(!AD.on())return false;
  if(!window.SPLASH_DONE&&document.getElementById('splash'))return false;
  const mm=document.getElementById('mainmenu'),md=document.getElementById('modal');
  if(mm&&!mm.hidden)return true;
  const inGame=window.__adCtx&&window.__adCtx().inGame;
  return !!(md&&!md.hidden&&!inGame&&window.__adCtx&&window.__adCtx().menuFlow);
}
function bannerSync(){
  const w=wantBanner();
  if(w&&!AD.banner.shown){clearTimeout(bT);bT=setTimeout(()=>{if(wantBanner())AD.banner.show();},w?250:0);}
  else if(!w&&AD.banner.shown){clearTimeout(bT);AD.banner.hide();}
}
function init(){
  const mm=document.getElementById('mainmenu'),md=document.getElementById('modal');
  try{const mo=new MutationObserver(bannerSync);mm&&mo.observe(mm,{attributes:true,attributeFilter:['hidden']});md&&mo.observe(md,{attributes:true,attributeFilter:['hidden']});}catch(e){}
  setInterval(bannerSync,700);
  if(AD.on()){
    AD.daily.sync();
    setTimeout(()=>{AD.check('reward');AD.check('interstitial');},2500);   // предзагрузка
    setInterval(()=>{if(!AD.ready.reward)AD.check('reward');if(!AD.ready.interstitial)AD.check('interstitial');},20000);
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
