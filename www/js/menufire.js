/* ===== Главное меню: живое пламя позади арки (menu_fire) + синяя палитра и живые факелы (fx2) =====
   Отдельный <canvas class="mmfire"> под аркой (z-index ниже .mmin с img/menu-arch.png).
   WebGL-шейдер: языки огня поднимаются от силуэта арки (маска из альфы menu-arch.png),
   рвутся шумом fbm, угольки-искры, мягкий пульсирующий отсвет. Низкое внутреннее разрешение,
   лимит FPS, пауза когда меню скрыто/вкладка скрыта, контекст WebGL освобождается через 4 с после
   закрытия меню. Нет WebGL → статичный 2D-отсвет. prefers-reduced-motion → медленнее, без искр.
   ВСЕ НАСТРОЙКИ — в объекте MMFIRE ниже. */
(function(){
const MMFIRE={
  height:.36,      // высота языков над силуэтом (доля высоты арки)
  intensity:1.0,   // яркость огня (0.6 — спокойнее, 1.3 — ярче)
  speed:1.0,       // скорость подъёма пламени
  sway:1.0,        // колыхание по горизонтали
  sparks:1.0,      // количество/яркость угольков (0 — выкл.)
  glow:1.0,        // отсвет позади арки
  side:1.0,        // насколько пламя выходит по бокам силуэта
  palette:'blue',  // цвет фонового пламени: 'blue' — синий магический огонь, 'fire' — обычный оранжевый
  torches:true,    // живое пламя на факелах арки
  torchPalette:'fire', // цвет факелов: 'fire' (оранжевый), 'blue', 'green'
  torchSize:1.15,  // размер пламени факелов
  torchGlow:1.0,   // тёплый отсвет факелов на камне
  torchSparks:1.0, // искорки над факелами (0 — выкл.)
  titleDim:.75,     // насколько приглушать огонь за названием на телефоне (0..1)
  scale:.4,        // внутреннее разрешение канваса относительно экрана
  maxPix:200000,   // потолок пикселей канваса
  fps:40,          // лимит кадров
  reduced:{speed:.35,sparks:0,fps:20}  // при prefers-reduced-motion
};
window.MMFIRE=MMFIRE;
// палитры фонового огня: c0..c3 — от кончиков к основанию, glow — отсвет, spark — угольки
const PALS={
  fire:{c0:[.45,.03,.01],c1:[1,.32,.02],c2:[1,.74,.24],c3:[1,.95,.75],glow:[.55,.13,.02],spark:[1,.55,.15]},
  blue:{c0:[.17,.03,.42],c1:[.07,.3,1],c2:[.22,.78,1],c3:[.86,.97,1],glow:[.07,.2,.7],spark:[.45,.8,1]}
};
// палитры факелов: ядро, середина, край, кончик (r,g,b), отсвет
const TPALS={
  fire:{core:[255,246,210],mid:[255,176,48],edge:[255,90,16],tip:[150,24,0],glow:[255,140,50]},
  blue:{core:[230,248,255],mid:[90,190,255],edge:[30,90,255],tip:[40,10,140],glow:[90,160,255]},
  green:{core:[235,255,220],mid:[120,255,120],edge:[30,190,70],tip:[0,70,30],glow:[110,255,140]}
};
window.MMFIRE_PALETTES={fire:PALS,torch:TPALS};
try{const q=new URLSearchParams(location.search).get('mmfirescale');if(q)MMFIRE.scale=+q,MMFIRE.maxPix=4e6;}catch(e){}
const menu=document.getElementById('mainmenu');if(!menu)return;
const ARCH_W=824,ARCH_H=996,HMAX=.7,LOWY0=.22,LOWY1=.62,LOWK=.45;  // LOWK — сила огня у низа столбов (0..1)
// домен маски в координатах арки (0..1): поля сбоку и сверху, куда поднимается огонь
const MX0=-.3,MX1=1.3,MY0=-.5,MY1=1.04,TW=160,TH=Math.round(TW*(MY1-MY0)*ARCH_H/((MX1-MX0)*ARCH_W));
let cv=null,gl=null,prog=null,tex=null,U={},maskData=null,raf=0,last=0,t0=performance.now(),tAcc=0,running=false,releaseT=0,mode='';
let hEff=.3,arch=[0,0,1,1],dim=[0,0,0,0],W=0,H=0,sc=1,ftimes=[];
const reduced=()=>matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function canvasEl(){
  if(cv&&cv.isConnected)return cv;
  cv=menu.querySelector('canvas.mmfire');
  if(!cv){cv=document.createElement('canvas');cv.className='mmfire';cv.setAttribute('aria-hidden','true');menu.insertBefore(cv,menu.firstChild);}
  return cv;
}
// маска: R — силуэт (чуть размыт и расширен), G — широкое размытие для отсвета
function buildMask(img){
  const c=document.createElement('canvas');c.width=TW;c.height=TH;const x=c.getContext('2d');
  const ax=(0-MX0)/(MX1-MX0)*TW,ay=(0-MY0)/(MY1-MY0)*TH,aw=TW/(MX1-MX0),ah=TH/(MY1-MY0);
  x.drawImage(img,ax,ay,aw,ah);
  const d=x.getImageData(0,0,TW,TH).data,n=TW*TH,A=new Float32Array(n);
  for(let i=0;i<n;i++)A[i]=d[i*4+3]/255;
  const blur=(src,r)=>{let a=src.slice(),b=new Float32Array(n);
    for(let pass=0;pass<3;pass++){
      for(let y=0;y<TH;y++){let s=0;for(let x2=-r;x2<=r;x2++)s+=a[y*TW+Math.min(TW-1,Math.max(0,x2))];
        for(let x2=0;x2<TW;x2++){b[y*TW+x2]=s/(2*r+1);s+=a[y*TW+Math.min(TW-1,x2+r+1)]-a[y*TW+Math.max(0,x2-r)];}}
      for(let x2=0;x2<TW;x2++){let s=0;for(let y=-r;y<=r;y++)s+=b[Math.min(TH-1,Math.max(0,y))*TW+x2];
        for(let y=0;y<TH;y++){a[y*TW+x2]=s/(2*r+1);s+=b[Math.min(TH-1,y+r+1)*TW+x2]-b[Math.max(0,y-r)*TW+x2];}}
    }return a;};
  const S=blur(A,1),G=blur(A,9),out=new Uint8Array(n*4);
  // B: «высота над силуэтом» — расстояние вниз по столбцу до ближайшего камня (0..HMAX высоты арки), 1 = у самого камня
  const HM=Math.round(TH/(MY1-MY0)*HMAX),D=new Float32Array(n);
  // сила источника зависит от высоты камня в арке: верх (голова, шипы, плечи) горит сильно, низ столбов — слабо, чтобы не было «стен» огня по бокам
  const wY=v=>{const u=Math.min(1,Math.max(0,(v-LOWY0)/(LOWY1-LOWY0)));return 1-u*u*(3-2*u)*(1-LOWK);};
  for(let x2=0;x2<TW;x2++){let dist=1e9,w=0;for(let y=TH-1;y>=0;y--){const i=y*TW+x2;if(A[i]>.5){dist=0;w=wY(y/TH*(MY1-MY0)+MY0);}else dist++;D[i]=Math.max(0,1-dist/HM)*w;}}
  const B=blur(D,1);
  for(let i=0;i<n;i++){out[i*4]=Math.min(255,Math.round(Math.min(1,S[i]*1.6)*255));out[i*4+1]=Math.round(Math.min(1,G[i]*1.25)*255);out[i*4+2]=Math.round(B[i]*255);out[i*4+3]=255;}
  return out;
}
const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS=`precision mediump float;
uniform sampler2D uM;uniform vec2 uRes;uniform vec4 uArch;uniform vec4 uDim;uniform float uT,uH,uI,uSw,uSp,uGl,uSide,uDimK;uniform vec3 uC0,uC1,uC2,uC3,uGc,uSc;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*nz(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
vec2 tm(vec2 a){return vec2((a.x-(${MX0.toFixed(3)}))/${(MX1-MX0).toFixed(3)},(a.y-(${MY0.toFixed(3)}))/${(MY1-MY0).toFixed(3)});}
vec4 mk(vec2 a){vec2 m=tm(a);if(m.x<0.||m.x>1.||m.y<0.||m.y>1.)return vec4(0.);return texture2D(uM,m);}
vec3 ramp(float f){
  vec3 c=mix(vec3(0.),uC0,smoothstep(0.,.3,f));
  c=mix(c,uC1,smoothstep(.25,.6,f));
  c=mix(c,uC2,smoothstep(.62,.92,f));
  c=mix(c,uC3,smoothstep(.92,1.1,f));return c;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 a=(px-uArch.xy)/uArch.zw;
  vec2 s=vec2(a.x,a.y*1.2087);
  float t=uT;
  // крупное колыхание + вытянутые вверх «языки»
  float n1=fbm(s*vec2(3.,1.6)+vec2(0.,t*.9));
  float n2=fbm(s*vec2(10.,2.3)+vec2(5.2,t*2.2));
  float n3=fbm(s*vec2(21.,4.8)+vec2(1.3,t*3.8));
  vec2 wp=vec2((n1-.5)*.16*uSw,max(0.,n2-.5)*.05);
  // высота над силуэтом из канала B (гладко, одна выборка), с колыханием по горизонтали
  float hb=1.-mk(a).b;   // 0 у камня .. 1 на высоте HMAX
  vec2 q=a+vec2(wp.x*(.2+hb*.9)+(n3-.5)*.03*uSide*hb,wp.y);
  float acc=clamp(1.-(1.-mk(q).b)*${HMAX.toFixed(2)}/uH,0.,1.);
  float acc0=clamp(1.-hb*${HMAX.toFixed(2)}/uH,0.,1.);
  // сбоку от силуэта колыхание «заносит» выборку в камень — ограничиваем, чтобы были лишь языки, а не стена
  acc=min(acc,acc0+.24*uSide*smoothstep(.45,.75,n2)*(.4+.9*n3));
  // языки: чем выше над силуэтом (h), тем реже шум «дотягивает» пламя
  float hh=1.-acc;
  float n=.6*n2+.55*n3-.08;
  float v=n-hh*.8;
  float f=smoothstep(.0,.14,v)*pow(max(0.,1.-hh),1.35)*(.6+.7*n3)*1.3*uI;
  f*=step(a.y,1.)*smoothstep(1.02,.94,a.y);
  vec3 col=ramp(clamp(f*.92,0.,.98));
  // отсвет позади арки (мерцает)
  float fl=.75+.18*sin(t*6.3)+.12*nz(vec2(t*3.,1.3))+.08*sin(t*17.);
  float g=mk(a+vec2(0.,.04)).g;
  col+=uGc*g*g*uGl*fl*.9;
  col+=uGc*.36*smoothstep(.9,0.,length((a-vec2(.5,.25))*vec2(1.,1.4)))*uGl*fl*.35;
  // угольки
  float sp=0.;
  for(int k=0;k<3;k++){
    float fk=float(k);
    vec2 gp=s*vec2(11.+fk*5.,7.+fk*3.)+vec2(fk*13.1,t*(1.6+fk*.7));
    vec2 id=floor(gp),fp=fract(gp);
    float r=h1(id+fk*17.3);
    if(r>.8){
      vec2 c=vec2(.2+.6*h1(id+3.1),.2+.6*h1(id+7.7));
      c.x+=.18*sin(t*2.+r*40.);
      float dd=length((fp-c)*vec2(1.,.7));
      float life=fract(r*91.+t*.3);
      sp+=smoothstep(.13,0.,dd)*(1.-life)*1.4/(1.+fk*.6);
    }
  }
  float zone=smoothstep(.04,.25,mk(a+vec2(0.,.12)).g)*smoothstep(1.05,.55,a.y)*(1.-mk(a).r*.9);
  col+=uSc*sp*zone*uSp;
  // приглушить огонь за названием
  vec2 dc=(px-uDim.xy)/max(uDim.zw,vec2(1.));
  float dm=smoothstep(1.,.2,length(dc*vec2(1.,1.1)));
  col*=1.-dm*uDimK;
  gl_FragColor=vec4(col,1.);
}`;
function initGL(){
  const c=canvasEl();
  try{gl=c.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});}catch(e){gl=null;}
  if(!gl)return false;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
  try{
    prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
  }catch(e){console.warn('mmfire shader',e);gl=null;return false;}
  gl.useProgram(prog);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  ['uM','uRes','uArch','uDim','uT','uH','uI','uSw','uSp','uGl','uSide','uDimK','uC0','uC1','uC2','uC3','uGc','uSc'].forEach(k=>U[k]=gl.getUniformLocation(prog,k));
  tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,TW,TH,0,gl.RGBA,gl.UNSIGNED_BYTE,maskData);
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;},{once:true});
  mode='gl';return true;
}
function release(){
  stop();
  if(gl){const ext=gl.getExtension('WEBGL_lose_context');try{ext&&ext.loseContext();}catch(e){}}
  gl=null;prog=null;tex=null;
  if(cv){cv.remove();cv=null;}mode='';
  torchRelease();
}
// ---------- живые факелы на арке ----------
// координаты основания пламени (верх чаши) в пикселях img/menu-arch.png 824×996
const TORCHES=[{x:118,y:445},{x:707,y:447}],TBOX={w:150,h:210,up:165};   // область канваса вокруг факела
let tCv=[],tParts=[],tSprites=null,tSpriteKey='',tK=1,tTime=0;
function torchSprites(){
  const P=TPALS[MMFIRE.torchPalette]||TPALS.fire,key=MMFIRE.torchPalette;
  if(tSprites&&tSpriteKey===key)return tSprites;
  const mk=(c,c2)=>{const o=document.createElement('canvas');o.width=o.height=64;const x=o.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,`rgba(${c},1)`);g.addColorStop(.35,`rgba(${c2},.55)`);g.addColorStop(1,`rgba(${c2},0)`);x.fillStyle=g;x.fillRect(0,0,64,64);return o;};
  const j=a=>a.join(',');
  tSprites={core:mk(j(P.core),j(P.mid)),mid:mk(j(P.mid),j(P.edge)),edge:mk(j(P.edge),j(P.tip)),tip:mk(j(P.tip),j(P.tip)),glow:P.glow,spark:mk(j(P.core),j(P.mid))};
  tSpriteKey=key;return tSprites;
}
function torchLayout(r,ax,ay,aw,ah){
  const mm=menu.querySelector('.mmin');
  if(!MMFIRE.torches||!mm){torchRelease();return;}
  const k=aw/ARCH_W,dpr=Math.min(2,window.devicePixelRatio||1),q=Math.min(1.5,dpr*.85);
  TORCHES.forEach((T,i)=>{
    let c=tCv[i];
    if(!c||!c.isConnected){c=document.createElement('canvas');c.className='mmtorch';c.setAttribute('aria-hidden','true');mm.insertBefore(c,mm.firstChild);tCv[i]=c;}
    const w=TBOX.w*k,h=TBOX.h*k,l=ax-r.left+(T.x-TBOX.w/2)*k,t=ay-r.top+(T.y-TBOX.up)*k;
    c.style.cssText=`left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`;
    const cw=Math.max(8,Math.round(w*q)),ch=Math.max(8,Math.round(h*q));if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch;}
  });
  tK=(tCv[0]?tCv[0].width:1)/TBOX.w;
  menu.classList.add('mmlive');
}
function torchRelease(){tCv.forEach(c=>c&&c.remove());tCv=[];tParts=[];menu.classList.remove('mmlive');}
const rnd=(a,b)=>a+Math.random()*(b-a);
function torchSpawn(i,dt){
  const S=MMFIRE.torchSize,n=dt*95;let m=Math.floor(n)+(Math.random()<n%1?1:0);
  while(m--)tParts.push({i,x:rnd(-10,10)*S,y:rnd(-3,1),vx:rnd(-4,4),vy:-rnd(100,150)*S,l:0,L:rnd(.4,.72),s:rnd(11,17)*S,ph:rnd(0,6.28),sp:0});
  if(MMFIRE.torchSparks>0&&Math.random()<dt*3.2*MMFIRE.torchSparks)tParts.push({i,x:rnd(-4,4),y:-8,vx:rnd(-14,14),vy:-rnd(50,90),l:0,L:rnd(.8,1.5),s:rnd(1.6,2.6),ph:rnd(0,6.28),sp:1});
}
function torchWarm(){tParts=[];for(let k=0;k<45;k++)torchTick(1/30,true);torchTick(1/30);}
function torchTick(dt,noDraw){
  if(!MMFIRE.torches||!tCv.length)return;
  tTime+=dt;
  for(let i=0;i<TORCHES.length;i++)torchSpawn(i,dt);
  const wind=Math.sin(tTime*1.3)*6+Math.sin(tTime*3.7)*3;
  for(const p of tParts){p.l+=dt;const f=p.l/p.L;
    p.vx+=(wind*.8-p.x*2.2)*dt+(p.sp?Math.sin(tTime*5+p.ph)*20*dt:0);
    p.x+=(p.vx+Math.sin(tTime*10+p.ph+p.y*.08)*26*(p.sp?0:f))*dt;p.y+=p.vy*dt;p.vy*=p.sp?.995:.99;}
  tParts=tParts.filter(p=>p.l<p.L);
  if(noDraw)return;
  const SP=torchSprites(),K=tK;
  TORCHES.forEach((T,i)=>{
    const c=tCv[i];if(!c)return;const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);
    const ox=TBOX.w/2*K,oy=TBOX.up*K;
    x.globalCompositeOperation='lighter';
    // мерцающий отсвет на камне
    const fl=.8+.14*Math.sin(tTime*11+i*2)+.1*Math.sin(tTime*23.7+i)+.06*Math.random();
    const gr=x.createRadialGradient(ox,oy-22*K,0,ox,oy-22*K,72*K*MMFIRE.torchSize),G=SP.glow;
    gr.addColorStop(0,`rgba(${G},${(.5*fl*MMFIRE.torchGlow).toFixed(3)})`);gr.addColorStop(.45,`rgba(${G},${(.16*fl*MMFIRE.torchGlow).toFixed(3)})`);gr.addColorStop(1,`rgba(${G},0)`);
    x.fillStyle=gr;x.fillRect(0,0,c.width,c.height);
    for(const p of tParts){if(p.i!==i)continue;const f=p.l/p.L;
      if(p.sp){const a=(1-f)*.95;x.globalAlpha=a;const s=p.s*K*2.2;x.drawImage(SP.spark,ox+p.x*K-s/2,oy+p.y*K-s/2,s,s);continue;}
      const spr=f<.22?SP.core:f<.5?SP.mid:f<.78?SP.edge:SP.tip;
      const s=p.s*K*(1.2-f*.8)*2,a=Math.pow(1-f,1.2)*(f<.08?f*12.5:1)*.85;
      x.globalAlpha=a;x.drawImage(spr,ox+p.x*K-s*.47,oy+p.y*K-s*.8,s*.94,s*1.6);}
    // яркое ядро у фитиля
    x.globalAlpha=.9*fl;const cs=18*K*MMFIRE.torchSize;x.drawImage(SP.core,ox-cs/2,oy-cs*.95,cs,cs*1.3);
    x.globalAlpha=1;x.globalCompositeOperation='source-over';
  });
}
// прямоугольник арки в CSS-пикселях экрана [x,y,w,h] (его же использует экран выбора героя, fx3)
function archRect(mm,r){
  mm=mm||menu.querySelector('.mmin');r=r||mm.getBoundingClientRect();
  const cs=getComputedStyle(mm),bs=(cs.backgroundSize||'').split(' ');let ax,ay,aw,ah;
  if(bs[0]==='auto'){ah=parseFloat(bs[1])||r.height;aw=ah*ARCH_W/ARCH_H;ax=r.left;ay=r.top;}
  else{aw=r.width;ah=aw*ARCH_H/ARCH_W;ax=r.left+(r.width-aw)/2;ay=r.top+(parseFloat(cs.backgroundPositionY)||0);}
  return [ax,ay,aw,ah];
}
function layout(){
  const c=canvasEl(),mm=menu.querySelector('.mmin');if(!mm)return;
  const vw=menu.clientWidth||innerWidth,vh=menu.clientHeight||innerHeight;
  sc=Math.min(MMFIRE.scale,Math.sqrt(MMFIRE.maxPix/(vw*vh)));
  W=Math.max(2,Math.round(vw*sc));H=Math.max(2,Math.round(vh*sc));
  if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
  const r=mm.getBoundingClientRect(),[ax,ay,aw,ah]=archRect(mm,r);
  arch=[ax*sc,ay*sc,aw*sc,ah*sc];
  // кончики должны успеть раствориться до верхнего края экрана
  hEff=Math.max(.16,Math.min(MMFIRE.height,Math.max(0,ay)/ah*1.25+.05));
  const hero=menu.classList.contains('mmhero'),sub=menu.classList.contains('mmsub'),ti=menu.querySelector(hero?'.mmhname':'.mmtitle'),tr=ti&&ti.getBoundingClientRect();
  // приглушаем только если название вынесено над аркой; в подменю телефона над аркой стоят и заголовок подменю
  if(tr&&tr.width&&tr.bottom<ay+ah*.12){const sl=hero?null:menu.querySelector('.mmslogan'),sr=sl&&sl.getBoundingClientRect(),hd=sub?menu.querySelector('.mmhead'):null,hr=hd&&hd.getBoundingClientRect();
    let bottom=sr&&sr.height?Math.max(tr.bottom,sr.bottom):tr.bottom;if(hr&&hr.height&&hr.top<ay+ah*.05)bottom=Math.max(bottom,hr.bottom);
    dim=[(tr.left+tr.right)/2*sc,(tr.top+bottom)/2*sc,(tr.width*.42+24)*sc,((bottom-tr.top)/2+16)*sc];}
  else dim=[0,0,0,0];
  if(mode==='2d')draw2d();
  torchLayout(r,ax,ay,aw,ah);
}
function draw2d(){
  const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,H);
  const [ax,ay,aw,ah]=arch,g=x.createRadialGradient(ax+aw/2,ay+ah*.2,aw*.05,ax+aw/2,ay+ah*.25,aw*.75);
  const P=PALS[MMFIRE.palette]||PALS.blue,cc=(c,a)=>`rgba(${c.map(v=>Math.round(Math.min(1,v)*255)).join(',')},${a})`;
  g.addColorStop(0,cc(P.c2,.55));g.addColorStop(.4,cc(P.c1,.35));g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,W,H);
}
function render(t){
  if(!gl)return;const red=reduced(),R=MMFIRE.reduced;
  gl.viewport(0,0,W,H);
  gl.uniform1i(U.uM,0);gl.uniform2f(U.uRes,W,H);gl.uniform4f(U.uArch,...arch);gl.uniform4f(U.uDim,...dim);
  gl.uniform1f(U.uT,t);gl.uniform1f(U.uH,hEff);gl.uniform1f(U.uI,MMFIRE.intensity);gl.uniform1f(U.uSw,MMFIRE.sway);
  gl.uniform1f(U.uSp,red?R.sparks:MMFIRE.sparks);gl.uniform1f(U.uGl,MMFIRE.glow);gl.uniform1f(U.uSide,MMFIRE.side);gl.uniform1f(U.uDimK,MMFIRE.titleDim);
  const P=PALS[MMFIRE.palette]||PALS.blue;
  gl.uniform3fv(U.uC0,P.c0);gl.uniform3fv(U.uC1,P.c1);gl.uniform3fv(U.uC2,P.c2);gl.uniform3fv(U.uC3,P.c3);gl.uniform3fv(U.uGc,P.glow);gl.uniform3fv(U.uSc,P.spark);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
function frame(now){
  raf=0;if(!running)return;
  const red=reduced(),fps=red?MMFIRE.reduced.fps:MMFIRE.fps;
  if(now-last>=1000/fps-2){
    const dt=Math.min(.1,(now-last)/1000);last=now;
    tAcc+=dt*MMFIRE.speed*(red?MMFIRE.reduced.speed:1);
    const a=performance.now();render(tAcc);torchTick(dt*(red?MMFIRE.reduced.speed:1)*MMFIRE.speed);ftimes.push(performance.now()-a);if(ftimes.length>120)ftimes.shift();
  }
  raf=requestAnimationFrame(frame);
}
function start(){
  if(running)return;
  if(!maskData){loadMask();return;}
  canvasEl();
  if(!mode){if(!initGL()){mode='2d';}}
  layout();
  if(mode==='2d'){draw2d();if(!MMFIRE.torches)return;}
  running=true;last=performance.now();raf=requestAnimationFrame(frame);
}
function stop(){running=false;if(raf)cancelAnimationFrame(raf);raf=0;}
let loading=false;
function loadMask(){
  if(loading)return;loading=true;
  const img=new Image();img.onload=()=>{try{maskData=buildMask(img);}catch(e){console.warn('mmfire mask',e);mode='2d';maskData=new Uint8Array(4);}loading=false;sync();};
  img.onerror=()=>{loading=false;mode='2d';maskData=new Uint8Array(4);sync();};
  img.src='img/menu-arch.png';
}
function visible(){return !menu.hidden&&!document.hidden;}
function sync(){
  clearTimeout(releaseT);
  if(visible())start();
  else{stop();if(menu.hidden)releaseT=setTimeout(()=>{if(menu.hidden)release();},4000);}
}
new MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',sync);
let rz=0;const onRz=()=>{if(rz)return;rz=requestAnimationFrame(()=>{rz=0;if(!menu.hidden&&mode){layout();if(mode==='gl'&&!running)render(tAcc);}});};
addEventListener('resize',onRz);menu.addEventListener('scroll',onRz,{passive:true});
if(window.ResizeObserver){const mm=menu.querySelector('.mmin');mm&&new ResizeObserver(onRz).observe(mm);}
// отладка/запись видео: __mmFire.pause(), __mmFire.draw(t), __mmFire.stats()
window.__mmFire={archRect:()=>archRect(),pause:stop,resume:()=>{sync();},draw:t=>{layout();const dt=Math.max(0,Math.min(.1,t-tAcc));if(!tParts.length||t<tAcc)torchWarm();else torchTick(dt);tAcc=t;render(t);if(gl){const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}},
  stats:()=>{const a=ftimes.slice().sort((x,y)=>x-y);return{mode,W,H,running,n:a.length,med:a[a.length>>1]||0,p95:a[Math.floor(a.length*.95)]||0};},
  get mode(){return mode;}};
sync();
// fx2: список кнопок прокручивается внутри проёма — при смене подменю в начало, снизу мягкое затухание, если есть ещё кнопки
(function(){const mid=menu.querySelector('.mmmid');if(!mid)return;
  const upd=()=>mid.classList.toggle('mmmore',mid.scrollHeight-mid.clientHeight-mid.scrollTop>4);
  mid.addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);
  const bt=mid.querySelector('.mmbtns');bt&&new MutationObserver(()=>{mid.scrollTop=0;upd();}).observe(bt,{childList:true});
  new MutationObserver(()=>{if(!menu.hidden)requestAnimationFrame(upd);}).observe(menu,{attributes:true,attributeFilter:['hidden']});upd();})();
})();

/* t215: новогоднее оформление меню и экрана выбора героя (флаг XMAS_THEME в js/core.js):
   снег на камнях арки (img/menu-snow.png, тот же прямоугольник, что у арки) и гирлянда из 9 тёплых огоньков
   вдоль свода проёма. Слой pointer-events:none, под кнопками не мешает. Мерцание — CSS-анимация opacity. */
(function(){
  if(typeof XMAS_THEME==='undefined'||!XMAS_THEME)return;
  const menu=document.getElementById('mainmenu');if(!menu)return;
  document.documentElement.classList.add('xmas');
  const lay=document.createElement('div');lay.className='xmassnow';lay.setAttribute('aria-hidden','true');
  const img=document.createElement('img');img.src='img/menu-snow.png';img.alt='';lay.appendChild(img);
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('class','xmasgarl');svg.setAttribute('viewBox','0 0 824 996');svg.setAttribute('preserveAspectRatio','none');
  // свод проёма: дуга от левой опоры к правой (координаты картинки арки 824×996)
  const P0=[196,318],P1=[412,176],P2=[628,318],N=9,pts=[];
  for(let i=0;i<N;i++){const t=(i+.5)/N,u=1-t;pts.push([u*u*P0[0]+2*u*t*P1[0]+t*t*P2[0],u*u*P0[1]+2*u*t*P1[1]+t*t*P2[1]]);}
  let d=`M${P0[0]},${P0[1]} Q${P1[0]},${P1[1]} ${P2[0]},${P2[1]}`;
  const wire=document.createElementNS(NS,'path');wire.setAttribute('d',d);wire.setAttribute('class','xmaswire');svg.appendChild(wire);
  pts.forEach(([x,y],i)=>{const g=document.createElementNS(NS,'g');g.setAttribute('class','xmasbulb b'+(i%3)+' c'+(i%5));g.style.animationDelay=(i*.37).toFixed(2)+'s';   // t311: разноцветные лампочки
    const halo=document.createElementNS(NS,'circle');halo.setAttribute('cx',x);halo.setAttribute('cy',y+12);halo.setAttribute('r',17);halo.setAttribute('class','xmashalo');
    const b=document.createElementNS(NS,'ellipse');b.setAttribute('cx',x);b.setAttribute('cy',y+12);b.setAttribute('rx',6);b.setAttribute('ry',8);b.setAttribute('class','xmaslight');
    g.appendChild(halo);g.appendChild(b);svg.appendChild(g);});
  lay.appendChild(svg);
  const mmin=menu.querySelector('.mmin');
  // t309: слой снега — ВНУТРИ .mmin (у .mmin свой stacking context: position:relative + z-index:2).
  // Раньше (t226) слой лежал перед .mmin на z-index:1, а .mmin подняли на z-index:2 ради кнопок — и арка (фон .mmin) закрыла снег и гирлянду.
  // Внутри .mmin z-index:-1 кладёт снег над фоном-аркой и живыми факелами (.mmtorch, тоже z-index:-1, но раньше в DOM), но под кнопками.
  lay.style.zIndex='-1';
  if(mmin)mmin.insertBefore(lay,mmin.firstChild);else menu.appendChild(lay);
  // t226: мягкие падающие снежинки в меню (автопауза при скрытии меню)
  const flk=document.createElement('canvas');flk.className='xmasflakes';flk.setAttribute('aria-hidden','true');
  menu.appendChild(flk);
  const fx=flk.getContext('2d');
  if(fx){
    const red=window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    let fw=0,fh=0,fd=1,flakes=[],rafId=0,lastT=0;
    const mk=(randY)=>({
      x:Math.random()*(fw||390),
      y:randY?Math.random()*(fh||844):-10-Math.random()*40,
      r:1.1+Math.random()*2.3,
      vy:18+Math.random()*34,
      vx:(Math.random()-.5)*14,
      ph:Math.random()*Math.PI*2,
      sw:0.6+Math.random()*1.4,
      sp:0.5+Math.random()*1.1,
      al:0.32+Math.random()*0.52
    });
    const fit=()=>{
      fw=innerWidth||390;fh=innerHeight||844;fd=Math.min(devicePixelRatio||1,2);
      flk.width=Math.round(fw*fd);flk.height=Math.round(fh*fd);
      fx.setTransform(fd,0,0,fd,0,0);
      const want=Math.max(36,Math.min(64,Math.round(fw*fh/9000)));
      while(flakes.length<want)flakes.push(mk(true));
      if(flakes.length>want)flakes.length=want;
    };
    const draw=(t)=>{
      rafId=0;
      if(menu.hidden||document.hidden)return;
      const dt=lastT?Math.min(.05,(t-lastT)/1000):.016;lastT=t;
      fx.clearRect(0,0,fw,fh);
      for(let i=0;i<flakes.length;i++){
        const p=flakes[i];
        p.y+=p.vy*dt;
        p.ph+=p.sp*dt;
        p.x+=(p.vx+Math.sin(p.ph)*12*p.sw)*dt;
        if(p.y>fh+10){Object.assign(p,mk(false));}
        else if(p.x<-10)p.x=fw+8;
        else if(p.x>fw+10)p.x=-8;
        fx.beginPath();
        fx.fillStyle=`rgba(235,245,255,${p.al.toFixed(2)})`;
        fx.arc(p.x,p.y,p.r,0,Math.PI*2);
        fx.fill();
      }
      if(!red)rafId=requestAnimationFrame(draw);
    };
    const kick=()=>{if(menu.hidden||document.hidden){if(rafId){cancelAnimationFrame(rafId);rafId=0;}return;}lastT=0;if(!rafId)rafId=requestAnimationFrame(draw);};
    fit();addEventListener('resize',()=>{fit();kick();});
    document.addEventListener('visibilitychange',kick);
    new MutationObserver(kick).observe(menu,{attributes:true,attributeFilter:['hidden']});
    kick();
  }
  const place=()=>{if(menu.hidden)return;const mm=menu.querySelector('.mmin');if(!mm)return;
    const r=menu.getBoundingClientRect();if(!window.__mmFire||!__mmFire.archRect)return;const [ax,ay,aw,ah]=__mmFire.archRect();
    // t309: координаты арки — от окна; внутри .mmin переводим их в координаты .mmin (учёт рамки и прокрутки меню)
    let ox=0,oy=0;if(lay.parentElement===mm){const q=mm.getBoundingClientRect();ox=q.left+mm.clientLeft-mm.scrollLeft;oy=q.top+mm.clientTop-mm.scrollTop;}
    lay.style.left=(ax-ox)+'px';lay.style.top=(ay-oy)+'px';lay.style.width=aw+'px';lay.style.height=ah+'px';};
  new ResizeObserver(place).observe(menu);addEventListener('resize',place);menu.addEventListener('scroll',place);
  new MutationObserver(place).observe(menu,{attributes:true,attributeFilter:['hidden','class']});
  new MutationObserver(place).observe(menu.querySelector('.mmin'),{attributes:true,attributeFilter:['class','style']});
  place();setTimeout(place,300);setTimeout(place,1500);
  window.__xmasMenu=()=>({on:true,snow:!!lay.querySelector('img').naturalWidth,bulbs:svg.querySelectorAll('.xmasbulb').length,rect:[lay.style.left,lay.style.top,lay.style.width,lay.style.height]});
})();
