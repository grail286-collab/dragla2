/* «Логово дракона 3D» — объёмное поле поверх той же игры.
   Правила, окна, панели и сеть — из основной игры; этот модуль только рисует поле в 3D
   и переводит касания по полю в те же действия, что и клик по 2D-клетке. */
(function(){
if(typeof THREE==='undefined'){console.warn('3D: three.js не загрузился — остаётся 2D');return;}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.add('three');
const st=document.createElement('style');
st.textContent=`body.three #stage{visibility:hidden} body.three #box{overflow:hidden!important}
#gl3d{position:fixed;z-index:3;display:block;touch-action:none;cursor:grab}
#gl3d:active{cursor:grabbing}`;
document.head.appendChild(st);
const cv=document.createElement('canvas');cv.id='gl3d';cv.setAttribute('aria-label','Объёмное поле подземелья');document.body.appendChild(cv);

// --- рендерер и сцена
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
let DPR=Math.min(devicePixelRatio,1.5);R.setPixelRatio(DPR);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.shadowMap.autoUpdate=false;let shadowDirty=true,lastShadow=0;   // тени пересчитываем только когда что-то сдвинулось
R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.3;
const SC=new THREE.Scene();SC.background=new THREE.Color(0x05080f);SC.fog=new THREE.FogExp2(0x05080f,0.022);
const cam=new THREE.PerspectiveCamera(45,1,0.1,200);
const hemi=new THREE.HemisphereLight(0x8a92a8,0x1a120c,.42);SC.add(hemi);
const moon=new THREE.DirectionalLight(0x9aa6c4,.3);moon.position.set(-8,14,6);moon.castShadow=false;SC.add(moon);SC.add(moon.target);

// --- текстуры из игры
const TL=new THREE.TextureLoader();
const tex=(u,srgb=true)=>{const t=TL.load(u);if(srgb)t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;};
// t135: одна текстура на картинку — портреты героев и охотников раньше загружались заново в каждой партии и не освобождались
const texCache={};const texC=(u,near)=>{const k=u+(near?'|n':'');let t=texCache[k];if(!t){t=texCache[k]=tex(u);if(near)t.magFilter=THREE.NearestFilter;}return t;};
// t135: освобождение 3D-объектов (фишки прошлой партии, поле прошлого этажа). Свои геометрии/материалы узнаём по id:
// всё, что создано после отметки id0. Общие модели (FIG), общие материалы и кэш-текстуры не трогаем.
const idMark=()=>({g:new THREE.BufferGeometry().id,m:new THREE.Material().id});
function figShared(){const s=new Set();for(const k in FIG){const f=FIG[k];if(!f)continue;for(const key in f){const v=f[key];if(v&&v.isObject3D)v.traverse(o=>{if(o.geometry)s.add(o.geometry);if(o.material)[].concat(o.material).forEach(m=>s.add(m));});}}return s;}
function freeObj(root,id0,keep){if(!root||!id0)return;try{keep=keep||figShared();root.traverse(o=>{
    if(o.geometry&&o.geometry.id>=id0.g&&!o.geometry._shared&&!keep.has(o.geometry))o.geometry.dispose();
    if(o.material)[].concat(o.material).forEach(m=>{if(m&&m.id>=id0.m&&!keep.has(m))m.dispose();});
    if(o.isLight&&o.shadow&&o.shadow.map){o.shadow.map.dispose();o.shadow.map=null;}});}catch(e){}}
window.__t135free={freeObj,idMark,texCache};
const texRock=tex('img/rock-black.jpg');texRock.wrapS=texRock.wrapT=THREE.RepeatWrapping;
/* Атлас пола: положить файл в img/floor_atlas.png
   Сетка FLOOR_ATLAS_COLS×FLOOR_ATLAS_ROWS (сейчас 4×3 = 12 плиток), порядок row-major (слева направо, сверху вниз).
   Плитки одинакового размера; тонкие тёмные швы между ними срезаются через FLOOR_ATLAS_INSET. Если файла нет — берётся прежний img/floor-tiles.jpg (6 плит). */

// ===== t335: разные атласы стен и пола при каждой генерации подземелья =====
const FLOOR_ATLAS_LIST=['img/floor_atlas.png','img/floor_atlas_1.webp','img/floor_atlas_2.webp','img/floor_atlas_3.webp','img/floor_atlas_4.webp'];
const WALL_ATLAS_LIST=['img/wall_atlas.png','img/wall_atlas_1.webp','img/wall_atlas_2.webp','img/wall_atlas_3.webp','img/wall_atlas_4.webp','img/wall_atlas_5.webp'];
const ATLAS_PAIRS=[[0,0],[1,1],[2,5],[3,2],[4,4],[1,3]];
const ATLAS_IMG_CACHE={};
let _curAtlasPair=-1,_genCounter=0;
function pickBoardAtlas(){
  _genCounter++;
  const seed=(typeof S!=='undefined'&&S?(S.seed|0)+((S.depth||1)*7919):0)+_genCounter*31;
  const idx=Math.abs(seed)%ATLAS_PAIRS.length;
  if(idx===_curAtlasPair)return;
  _curAtlasPair=idx;
  const [fi,wi]=ATLAS_PAIRS[idx];
  const fUrl=FLOOR_ATLAS_LIST[fi],wUrl=WALL_ATLAS_LIST[wi];
  const loadCached=(url,cb)=>{
    if(ATLAS_IMG_CACHE[url]&&ATLAS_IMG_CACHE[url].complete&&ATLAS_IMG_CACHE[url].naturalWidth){cb(ATLAS_IMG_CACHE[url]);return;}
    const im=new Image();im.onload=()=>{ATLAS_IMG_CACHE[url]=im;if(im.naturalWidth)cb(im);};im.src=url;
  };
  loadCached(fUrl,im=>applyFloorAtlas(im,'atlas'));
  loadCached(wUrl,im=>applyWallAtlas(im));
}
window.pickBoardAtlas=pickBoardAtlas;
const FLOOR_ATLAS_URL='img/floor_atlas.png';
const FLOOR_ATLAS_COLS=4,FLOOR_ATLAS_ROWS=3;
const FLOOR_ATLAS_INSET=0.035;  // доля стороны плитки, срезаемая с каждого края — убирает тёмные швы атласа и артефакты мипмапов
const FLOOR_LEGACY_URL='img/floor-tiles.jpg',FLOOR_LEGACY_COUNT=6,FLOOR_LEGACY_COLS=3;
const FLOOR_TILE_MAX=FLOOR_ATLAS_COLS*FLOOR_ATLAS_ROWS;
// Веса плиток в порядке row-major (0 — верхний левый, 11 — нижний правый; ряд = 4 плитки).
// Чем больше вес, тем чаще плитка. Чтобы «особые» (эмблема, череп, решётка) встречались реже,
// уменьшите их вес. Все 1 — равновероятно.
const FLOOR_TILE_WEIGHTS=[3,1,1,3, 3,1,1,3, 1,3,3,1]; // 3 — обычный камень, 1 — «особые»: рамка, дракон, ромб, решётка, череп, круг
let floorTileCount=FLOOR_LEGACY_COUNT;
const plateTex=[];
for(let i=0;i<FLOOR_TILE_MAX;i++){const t=new THREE.Texture();t.encoding=THREE.sRGBEncoding;t.anisotropy=4;plateTex.push(t);}
function pickFloorPlate(r,c){
  const n=floorTileCount,w=FLOOR_TILE_WEIGHTS;
  let sum=0;for(let i=0;i<n;i++)sum+=w[i]>0?w[i]:0;
  if(!(sum>0))return Math.floor(hsh(r,c,11)*n)%n;
  let t=hsh(r,c,11)*sum;
  for(let i=0;i<n;i++){const wi=w[i]>0?w[i]:0;if((t-=wi)<0)return i;}
  return n-1;
}
function sliceFloorTile(img,i,cols,rows,insetFrac,outSize){
  const tw=img.naturalWidth/cols,th=img.naturalHeight/rows,padX=insetFrac*tw,padY=insetFrac*th;
  const c=document.createElement('canvas');c.width=c.height=outSize;const g=c.getContext('2d');
  g.drawImage(img,(i%cols)*tw+padX,Math.floor(i/cols)*th+padY,Math.max(1,tw-2*padX),Math.max(1,th-2*padY),0,0,outSize,outSize);
  return c;
}
function stampFloor(r,c,i,x,z,isDead,burn){
  const plate=pickFloorPlate(r,c),rot=Math.floor(hsh(r,c,12)*4)%4;
  B.floors.forEach((f,j)=>{if(j!==plate)poolDel(f,i);});
  if(S.rules==='descent'){const lift=hsh(r,c,31)*.045;dm.position.set(x,TILE_Y+.001+lift,z);dm.rotation.set((hsh(r,c,32)-.5)*.05,rot*Math.PI/2,(hsh(r,c,33)-.5)*.05);}
  else{dm.position.set(x,TILE_Y+.001,z);dm.rotation.set(0,rot*Math.PI/2,0);}
  dm.scale.set(1,1,1);dm.updateMatrix();
  const fc=plateColor(r,c,isDead,burn);if(S.rules==='descent'&&typeof isCursedRoom==='function'&&isCursedRoom(r,c))fc.multiply(new THREE.Color(.72,.22,.22));poolSet(B.floors[plate],i,dm.matrix,fc);
}
function restampFloors(){
  if(!B||!S)return;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){
    const i=r*N+c,k=cell(r,c);
    if(!k||!k.rev||(k.block&&!(k.cage&&S.rules==='descent'))||inRoom(r,c)||inChasm(r,c))continue;
    const [x,z]=cellXZ(r,c);
    stampFloor(r,c,i,x,z,!!dead(r,c),!!burning(r,c));
  }
}
function applyFloorAtlas(img,mode){
  if(mode==='atlas'){
    floorTileCount=FLOOR_ATLAS_COLS*FLOOR_ATLAS_ROWS;
    for(let i=0;i<FLOOR_TILE_MAX;i++){
      plateTex[i].image=sliceFloorTile(img,i,FLOOR_ATLAS_COLS,FLOOR_ATLAS_ROWS,FLOOR_ATLAS_INSET,256);   // плитка атласа ~170px: 512 только раздувал память в 4 раза
      plateTex[i].needsUpdate=true;
    }
  }else{
    // прежний атлас 3×2 (6 плит), без врезки и с тёплой тонировкой — поле выглядит как раньше
    floorTileCount=FLOOR_LEGACY_COUNT;
    const ts=img.naturalWidth/FLOOR_LEGACY_COLS;
    for(let i=0;i<FLOOR_LEGACY_COUNT;i++){
      const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
      g.drawImage(img,(i%FLOOR_LEGACY_COLS)*ts,Math.floor(i/FLOOR_LEGACY_COLS)*ts,ts,ts,0,0,256,256);
      g.fillStyle='rgba(125,82,42,.26)';g.fillRect(0,0,256,256);
      plateTex[i].image=c;plateTex[i].needsUpdate=true;
    }
  }
  restampFloors();
}
function loadLegacyFloor(){
  const img=new Image();
  img.onload=()=>applyFloorAtlas(img,'legacy');
  img.onerror=()=>console.warn('3D: не загрузился ни атлас пола, ни запасной floor-tiles.jpg');
  img.src=FLOOR_LEGACY_URL;
}
const FLOOR_ATLAS=new Image();
FLOOR_ATLAS.onload=()=>{if(FLOOR_ATLAS.naturalWidth)applyFloorAtlas(FLOOR_ATLAS,'atlas');else loadLegacyFloor();};
FLOOR_ATLAS.onerror=loadLegacyFloor;
FLOOR_ATLAS.src=FLOOR_ATLAS_URL;
// hsh — общий с игрой (тот же узор плит, оттенков и факелов, что в 2D)

/* Атлас внутренних стен: положить файл в img/wall_atlas.png
   Сетка WALL_ATLAS_COLS×WALL_ATLAS_ROWS (сейчас 2×2), порядок row-major.
   Каждая плитка — вертикальная грань кладки с рядом-венцом кирпичей сверху.
   Тонкие тёмные швы срезаются через WALL_ATLAS_INSET; сверху чуть меньше (WALL_ATLAS_INSET_TOP), чтобы не срезать венец.
   Если файла нет — стороны стен остаются на прежнем img/rock-black.jpg. */
const WALL_ATLAS_URL='img/wall_atlas.png';
const WALL_ATLAS_COLS=2,WALL_ATLAS_ROWS=2;
const WALL_ATLAS_INSET=0.020;      // ~9px при плитке ~459 — убирает межплиточные швы и тёмную кромку
const WALL_ATLAS_INSET_TOP=0.014;  // меньше сверху, чтобы сохранился ряд-венец
const WALL_TILE_MAX=WALL_ATLAS_COLS*WALL_ATLAS_ROWS;
// Веса 2×2: 0 верх-лево (ровная кладка), 1 верх-право (булыжник/мох), 2 низ-лево, 3 низ-право (кладка).
// Чуть чаще обычную кладку, «особые» (мох, рваный камень) — реже. Все 1 — равновероятно.
const WALL_TILE_WEIGHTS=[2,1, 1,2];
let wallTileCount=1;   // 1, пока атлас не загрузился (запасная текстура скалы)
const wallTex=[];
for(let i=0;i<WALL_TILE_MAX;i++){const t=new THREE.Texture();t.encoding=THREE.sRGBEncoding;t.anisotropy=4;wallTex.push(t);}

/* Атлас внешней скалы и закрытых клеток: положить файл в img/big_wall_atlas.png
   Сетка BIG_WALL_ATLAS_COLS×BIG_WALL_ATLAS_ROWS (сейчас 4×4) грубого тёмного камня.
   Ряды разной высоты — режем по найденным тёмным швам, не равномерно по высоте/4.
   Используется для бортика поля (внешние стены) и закрытых/глухих клеток (InstancedMesh скалы).
   Если файла нет — скала и бортик остаются на прежних текстурах (rock-black.jpg / процедурный камень). */
const BIG_WALL_ATLAS_URL='img/big_wall_atlas.png';
const BIG_WALL_ATLAS_COLS=4,BIG_WALL_ATLAS_ROWS=4;
const BIG_WALL_ATLAS_INSET=0.042;  // ~7–8px при плитке ~189 — срезает швы (~7px) и тёмную кромку атласа
const BIG_WALL_TILE_MAX=BIG_WALL_ATLAS_COLS*BIG_WALL_ATLAS_ROWS;
// Веса 16 плиток row-major. Все 1 — равновероятно; уменьшите вес «особых» (мох), если они слишком частые.
const BIG_WALL_TILE_WEIGHTS=[1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1];
let bigWallTileCount=1;
const bigWallTex=[];
for(let i=0;i<BIG_WALL_TILE_MAX;i++){const t=new THREE.Texture();t.encoding=THREE.sRGBEncoding;t.anisotropy=4;bigWallTex.push(t);}

function pickWeighted(r,c,salt,n,weights){
  let sum=0;for(let i=0;i<n;i++)sum+=(weights[i]>0?weights[i]:0);
  if(!(sum>0))return Math.floor(hsh(r,c,salt)*n)%n;
  let t=hsh(r,c,salt)*sum;
  for(let i=0;i<n;i++){const wi=weights[i]>0?weights[i]:0;if((t-=wi)<0)return i;}
  return n-1;
}
function pickWallTile(r,c,salt){return pickWeighted(r,c,salt,wallTileCount,WALL_TILE_WEIGHTS);}
function pickBigWallTile(r,c,salt){return pickWeighted(r,c,salt,bigWallTileCount,BIG_WALL_TILE_WEIGHTS);}

// Ищем тёмные межплиточные швы около ожидаемых равномерных границ (окно ±16% шага),
// чтобы неровные ряды (у big_wall первый ряд выше) кроились по реальным зазорам.
function atlasGutters(img,cols,rows){
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
  const d=g.getImageData(0,0,w,h).data;
  const colLum=new Float64Array(w),rowLum=new Float64Array(h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,L=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
    colLum[x]+=L;rowLum[y]+=L;
  }
  for(let x=0;x<w;x++)colLum[x]/=h;for(let y=0;y<h;y++)rowLum[y]/=w;
  const splits=(lum,n,size)=>{
    const xs=[0],step=size/n,win=Math.max(8,Math.round(step*.16));
    for(let k=1;k<n;k++){
      const exp=Math.round(k*step);let best=exp,bv=lum[Math.max(0,Math.min(size-1,exp))];
      for(let p=Math.max(1,exp-win);p<=Math.min(size-2,exp+win);p++)if(lum[p]<bv){bv=lum[p];best=p;}
      if(best<=xs[xs.length-1]+8)best=xs[xs.length-1]+Math.max(8,Math.round(step*.5));
      xs.push(Math.min(size-1,best));
    }
    xs.push(size);return xs;
  };
  const xs=splits(colLum,cols,w),ys=splits(rowLum,rows,h);
  let ok=true;for(let i=1;i<xs.length;i++)if(!(xs[i]>xs[i-1]+16))ok=false;
  for(let i=1;i<ys.length;i++)if(!(ys[i]>ys[i-1]+16))ok=false;
  if(!ok){const ux=[0],uy=[0];for(let i=1;i<cols;i++)ux.push(Math.round(i*w/cols));ux.push(w);
    for(let i=1;i<rows;i++)uy.push(Math.round(i*h/rows));uy.push(h);return {xs:ux,ys:uy};}
  return {xs,ys};
}
function sliceAtlasTile(img,i,xs,ys,inset,outW,outH,insetTop){
  const cols=xs.length-1,c=i%cols,r=Math.floor(i/cols);
  const x0=xs[c],x1=xs[c+1],y0=ys[r],y1=ys[r+1],tw=x1-x0,th=y1-y0;
  const padX=inset*tw,padT=(insetTop!=null?insetTop:inset)*th,padB=inset*th;
  const cvs=document.createElement('canvas');cvs.width=outW;cvs.height=outH;
  cvs.getContext('2d').drawImage(img,x0+padX,y0+padT,Math.max(1,tw-2*padX),Math.max(1,th-padT-padB),0,0,outW,outH);
  return cvs;
}

function restampWalls(){
  if(!B||!S)return;
  B.cache.fill('');
  const now=typeof performance!=='undefined'?performance.now():0;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)syncCell(r,c,now);
}
function restampRocks(){
  if(!B||!S)return;
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){
    if(inRoom(r,c)||inChasm(r,c))continue;
    const i=r*N+c,k=cell(r,c);
    if(!k||!k.rev)rockAt(i,r,c,0);
    else if(k.block&&!(k.cage&&S.rules==='descent'))rockAt(i,r,c,0,true);
    else hideRock(i);
  }
}

function applyWallAtlas(img){
  const {xs,ys}=atlasGutters(img,WALL_ATLAS_COLS,WALL_ATLAS_ROWS);
  wallTileCount=WALL_ATLAS_COLS*WALL_ATLAS_ROWS;
  for(let i=0;i<WALL_TILE_MAX;i++){
    wallTex[i].image=sliceAtlasTile(img,i,xs,ys,WALL_ATLAS_INSET,512,512,WALL_ATLAS_INSET_TOP);
    wallTex[i].needsUpdate=true;
    wallSideMats[i].map=wallTex[i];
    wallSideMats[i].color.setHex(0xb3aea8);  // лёгкое приглушение, без «кислотности»
    wallSideMats[i].roughness=.9;
    wallSideMats[i].needsUpdate=true;
  }
  restampWalls();
}
function applyBigWallAtlas(img){
  const {xs,ys}=atlasGutters(img,BIG_WALL_ATLAS_COLS,BIG_WALL_ATLAS_ROWS);
  bigWallTileCount=BIG_WALL_ATLAS_COLS*BIG_WALL_ATLAS_ROWS;
  for(let i=0;i<BIG_WALL_TILE_MAX;i++){
    bigWallTex[i].image=sliceAtlasTile(img,i,xs,ys,BIG_WALL_ATLAS_INSET,256,256);   // плитка ~189px — 256 хватает без потери чёткости
    bigWallTex[i].needsUpdate=true;
    const col=0x8e8a86;
    rockSideMats[i].map=bigWallTex[i];rockSideMats[i].color.setHex(0xa8a49e);rockSideMats[i].roughness=.95;rockSideMats[i].needsUpdate=true;
    rockTopMats[i].map=bigWallTex[i];rockTopMats[i].color.setHex(0x9a9692);rockTopMats[i].roughness=.92;rockTopMats[i].needsUpdate=true;
    rimTileMats[i].map=bigWallTex[i];rimTileMats[i].color.setHex(0x7a7672);rimTileMats[i].roughness=.95;rimTileMats[i].needsUpdate=true;
  }
  // верх внутренних стен — одна плитка грубого камня (тонкая кромка, видна сверху)
  const topI=Math.min(13,BIG_WALL_TILE_MAX-1);
  wallTopMat.map=bigWallTex[topI];wallTopMat.color.setHex(0x7e7a76);wallTopMat.needsUpdate=true;
  restampRocks();
  if(B)stampRim(B.rims,B.rimN,B.rimEdges);
}

// --- материалы
const rockMat=new THREE.MeshStandardMaterial({map:texRock,color:0x6d6660,roughness:.95});
function stoneTex(seed,base,hi){
  const k=256,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');
  let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  g.fillStyle=base;g.fillRect(0,0,k,k);
  for(let i=0;i<2600;i++){const v=rnd();g.fillStyle=v<.5?'rgba(0,0,0,'+(.05+rnd()*.12)+')':'rgba(255,255,255,'+(.02+rnd()*.06)+')';g.fillRect(rnd()*k,rnd()*k,1+rnd()*4,1+rnd()*4);}
  g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=2;
  for(let i=0;i<3;i++){g.beginPath();let x=rnd()*k,y=rnd()*k;g.moveTo(x,y);for(let j=0;j<5;j++){x+=(rnd()-.5)*70;y+=(rnd()-.5)*70;g.lineTo(x,y);}g.stroke();}
  g.strokeStyle=hi;g.lineWidth=6;g.strokeRect(3,3,k-6,k-6);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;}
const blockSide=new THREE.MeshStandardMaterial({map:texRock,color:0x3a3633,roughness:.95});
const blockTop=new THREE.MeshStandardMaterial({map:stoneTex(4242,'#24242a','rgba(0,0,0,.7)'),color:0x9a9aa0,roughness:.92});
const blockMat=[blockSide,blockSide,blockTop,blockSide,blockSide,blockSide];
const rimMat=new THREE.MeshStandardMaterial({map:stoneTex(99,'#4a464c','rgba(0,0,0,.5)'),roughness:.95});
const rockTopMat=new THREE.MeshStandardMaterial({map:texRock,color:0x3e3a37,roughness:1});
// UV-крючок ставится ниже, после WALL_H/ROCK_H: сторона бокса кроится пропорционально W×H экземпляра, верх текстуры остаётся сверху.
function hookAspectUV(mat,geomH){
  mat.onBeforeCompile=shader=>{
    const H=geomH.toFixed(4);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
`#include <uv_vertex>
#ifdef USE_UV
#ifdef USE_INSTANCING
  vec3 iS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec3 fn=normal;
  float faceW,faceH;
  if(abs(fn.y)>0.5){faceW=iS.x;faceH=iS.z;}
  else{faceW=abs(fn.x)>0.5?iS.z:iS.x;faceH=iS.y*${H};}
  float aS=max(max(faceW,faceH),0.0001);
  vec2 u2=abs(fn.y)>0.5?vec2(uv.x*(faceW/aS),uv.y*(faceH/aS)):vec2(uv.x*(faceW/aS),1.0+(uv.y-1.0)*(faceH/aS));
  vUv=(uvTransform*vec3(u2,1.0)).xy;
#endif
#endif
`);
  };
}
const wallSideMats=[];
for(let i=0;i<WALL_TILE_MAX;i++){
  const m=new THREE.MeshStandardMaterial({map:i===0?texRock:wallTex[i],color:0x6d6660,roughness:.95});
  wallSideMats.push(m);
}
const wallTopMat=new THREE.MeshStandardMaterial({map:texRock,color:0x3e3a37,roughness:1});
const rockSideMats=[],rockTopMats=[],rimTileMats=[];
for(let i=0;i<BIG_WALL_TILE_MAX;i++){
  const sm=new THREE.MeshStandardMaterial({map:i===0?texRock:bigWallTex[i],color:0x3a3633,roughness:.95});
  const tm=new THREE.MeshStandardMaterial({map:i===0?blockTop.map:bigWallTex[i],color:i===0?0x9a9aa0:0x9a9692,roughness:.92});
  const rm=new THREE.MeshStandardMaterial({map:i===0?rimMat.map:bigWallTex[i],color:0xffffff,roughness:.95});
  rockSideMats.push(sm);rockTopMats.push(tm);rimTileMats.push(rm);
}
const floorMats=plateTex.map(t=>new THREE.MeshStandardMaterial({map:t,roughness:.85,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.1}));
const flameMat=new THREE.MeshBasicMaterial({color:0xff4a12,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});
const flameMat2=new THREE.MeshBasicMaterial({color:0xffb22e,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});
const glowMat=(()=>{const k=64,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');const gr=g.createRadialGradient(k/2,k/2,0,k/2,k/2,k/2);
  gr.addColorStop(0,'rgba(255,170,70,.55)');gr.addColorStop(1,'rgba(255,120,30,0)');g.fillStyle=gr;g.fillRect(0,0,k,k);
  return new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});})();
// цвет плиты: от тёмно-синего через зелёный к песочному, у каждой клетки своя яркость
// как в 2D-версии: тёплый камень, у каждой плитки своя затемнённость и редкий зеленоватый/синеватый налёт
// считаем в sRGB, как наложение слоёв в 2D, и переводим в линейное пространство рендера
const TINT_G=new THREE.Color(0x3c6e32),TINT_B=new THREE.Color(0x32508c);
const plateColor=(r,c,dead,burn)=>{const col=new THREE.Color(1,1,1);
  const dk=hsh(r,c,13);if(dk>.3)col.multiplyScalar(1-(dk-.3)/.7*.42);
  const tn=hsh(r,c,14);if(tn<.14)col.lerp(TINT_G,Math.min(.6,(.1+tn*.9)*1.6));else if(tn>.86)col.lerp(TINT_B,Math.min(.6,(.1+(1-tn)*.9)*1.6));
  if(S&&S.rules==='descent'&&S.depth>1)col.lerp(new THREE.Color(0xc0503a),Math.min(.55,(S.depth-1)*.11));   // глубже — пол краснее
  col.convertSRGBToLinear();if(dead)col.multiplyScalar(.4);if(burn)col.lerp(new THREE.Color(0xff5a20),.45);return col;};

// --- поле: строится заново для каждой партии
let B=null;   // {g, n, rocks[], walls[], rims[], floors[], cache[], torches[], flames, lair...}
const WALL_H=.286,TILE_Y=0,ROCK_H=.3,ROCK_W=.94;   // WALL_H было .22, +30% на внутренних стенах открытых плиток
hookAspectUV(rockMat,WALL_H);hookAspectUV(rockTopMat,WALL_H);hookAspectUV(wallTopMat,WALL_H);
wallSideMats.forEach(m=>hookAspectUV(m,WALL_H));
// у скалы и бортика UV запечены в геометрию (boxWithSideUV) — шейдерный крючок для них не нужен
const WALL_ATLAS=new Image();
WALL_ATLAS.onload=()=>{if(WALL_ATLAS.naturalWidth)applyWallAtlas(WALL_ATLAS);else console.warn('3D: wall_atlas.png пустой — внутренние стены остаются на запасной текстуре');};
WALL_ATLAS.onerror=()=>console.warn('3D: не загрузился img/wall_atlas.png — внутренние стены остаются на img/rock-black.jpg');
WALL_ATLAS.src=WALL_ATLAS_URL;
const BIG_WALL_ATLAS=new Image();
BIG_WALL_ATLAS.onload=()=>{if(BIG_WALL_ATLAS.naturalWidth)applyBigWallAtlas(BIG_WALL_ATLAS);else console.warn('3D: big_wall_atlas.png пустой — скала и бортик остаются на запасных текстурах');};
BIG_WALL_ATLAS.onerror=()=>console.warn('3D: не загрузился img/big_wall_atlas.png — скала и бортик остаются на запасных текстурах');
BIG_WALL_ATLAS.src=BIG_WALL_ATLAS_URL;
// UV боковых граней бокса: венец/верх текстуры остаётся сверху, по вертикали берётся доля, равная отношению высоты к ширине — без растяжения.
function boxWithSideUV(sx,sy,sz,v0,v1){
  const g=new THREE.BoxGeometry(sx,sy,sz),uv=g.attributes.uv,pos=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<pos.count;i++){
    const ny=n.getY(i);if(Math.abs(ny)>0.5)continue;   // верх/низ — как в BoxGeometry
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const vv=v0+(y/sy+0.5)*(v1-v0);
    if(Math.abs(n.getX(i))>0.5)uv.setXY(i,z/sz+0.5,vv);else uv.setXY(i,x/sx+0.5,vv);
  }
  uv.needsUpdate=true;g._shared=true;return g;
}
// --- компактные InstancedMesh: в буфере только реально видимые экземпляры (а не все слоты поля с нулевой матрицей).
// Ключ — номер слота (клетка / стена клетки), значение — индекс экземпляра; удаление — перестановкой последнего на место удалённого.
const _pm4=new THREE.Matrix4(),_pc3=new THREE.Color(),_rockCol=new THREE.Color();
function poolInit(m){m.count=0;m.visible=false;m.userData.slot=new Map();m.userData.key=[];m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);if(m.instanceColor)m.instanceColor.setUsage(THREE.DynamicDrawUsage);}
function poolTouch(m){m.visible=m.count>0;m.instanceMatrix.updateRange.offset=0;m.instanceMatrix.updateRange.count=m.count*16;m.instanceMatrix.needsUpdate=true;
  if(m.instanceColor){m.instanceColor.updateRange.offset=0;m.instanceColor.updateRange.count=m.count*3;m.instanceColor.needsUpdate=true;}}
function poolSet(m,key,mat,col){const u=m.userData;let i=u.slot.get(key);if(i===undefined){i=m.count++;u.slot.set(key,i);u.key[i]=key;}
  m.setMatrixAt(i,mat);if(col&&m.instanceColor)m.setColorAt(i,col);poolTouch(m);}
function poolDel(m,key){const u=m.userData,i=u.slot.get(key);if(i===undefined)return;const last=--m.count,lk=u.key[last];
  if(i!==last){m.getMatrixAt(last,_pm4);m.setMatrixAt(i,_pm4);if(m.instanceColor){m.getColorAt(last,_pc3);m.setColorAt(i,_pc3);}u.slot.set(lk,i);u.key[i]=lk;}
  u.slot.delete(key);u.key.length=last;poolTouch(m);}
function hideRock(i){if(!B||!B.rocks)return;B.rocks.forEach(m=>poolDel(m,i));}
// Бокс: 4 боковые грани — одна группа (материал 0), верх — вторая (материал 1), низ не рисуем (его никогда не видно).
// Было 6 групп = 6 вызовов отрисовки на каждую InstancedMesh (и столько же в каждом проходе теней).
function regroupBox(g){const idx=g.index.array,side=[],top=[];
  g.groups.forEach(q=>{const part=Array.from(idx.subarray(q.start,q.start+q.count));if(q.materialIndex===2)top.push(...part);else if(q.materialIndex!==3)side.push(...part);});
  g.setIndex(side.concat(top));g.clearGroups();g.addGroup(0,side.length,0);g.addGroup(side.length,top.length,1);return g;}
// Стены режем на куски WALL_CH×WALL_CH клеток: у каждого куска своя сфера охвата, и three.js отсекает далёкие куски —
// и в кадре, и в 6 проходах тени от факела героя (его свет бьёт всего на ~5 клеток).
let WALL_CH=6;   // ставится в build(): ~4×4 куска на любую карту (21 → по 6, 41 → по 11 клеток), чтобы вызовов отрисовки было немного и в обзоре
function wallMeshes(wi){const i=Math.floor(wi/16),r=Math.floor(i/N),c=i%N,nc=Math.ceil(N/WALL_CH);return B.wallsCh[Math.floor(r/WALL_CH)*nc+Math.floor(c/WALL_CH)];}
function hideWall(wi){if(!B||!B.wallsCh)return;wallMeshes(wi).forEach(m=>poolDel(m,wi));}
function rockAt(i,r,c,sink,tall){const [x,z]=cellXZ(r,c),k=sink||0,h=tall?WALL_H*2.25*(1+hsh(r,c,21)*.12):ROCK_H*(.7+hsh(r,c,21)*.75),wd=tall?1/ROCK_W:1;
  dm.position.set(x,h/2-.04-k*h*1.1,z);dm.rotation.set(0,Math.floor(hsh(r,c,22)*4)*Math.PI/2,0);dm.scale.set((1-k*.15)*wd,h/ROCK_H,(1-k*.15)*wd);dm.updateMatrix();
  const tile=pickBigWallTile(r,c,71);
  const v=.6+hsh(r,c,23)*.45;_rockCol.setRGB(v,v*.97,v*.93);
  B.rocks.forEach((m,j)=>{if(j!==tile)poolDel(m,i);});
  poolSet(B.rocks[tile],i,dm.matrix,_rockCol);}
function stampWall(wi,r,c,salt,px,pz,w,dd,f){
  if(S.rules==='descent')f*=2.25;   // в «Спуске» стены залов выше
  else f*=1.15;                      // в режимах «Арены дракона» стены на 15% выше
  const ms=wallMeshes(wi),ce=ms.center;
  dm.position.set(px-ce.x,TILE_Y+WALL_H*f/2,pz-ce.z);dm.rotation.set(0,0,0);dm.scale.set(w,f,dd);dm.updateMatrix();
  const tile=pickWallTile(r,c,salt);
  ms.forEach((m,j)=>{if(j!==tile)poolDel(m,wi);});
  const _spRm=S.rules==='descent'&&typeof roomAt==='function'&&!!(roomAt(r,c)&&roomAt(r,c).scoutSpecial);
  const wc=(S.rules==='descent'&&typeof isCursedRoom==='function'&&isCursedRoom(r,c))?new THREE.Color(.65,.18,.18):new THREE.Color(1,1,1);if(_spRm){wc.setRGB(1.18,0.46,0.46);}poolSet(ms[tile],wi,dm.matrix,wc);
}
function stampRim(rims,rimN,rimEdges){
  rims.forEach(m=>{if(!m.userData.slot)poolInit(m);});
  let j=0;
  for(let q=-1;q<N;q++)for(const [r,c] of [[-1,q],[q+1,-1],[N,q+1],[q,N]]){const [x,z]=cellXZ(r,c),h=(.4+hsh(r,c,41)*.5)*1.5,w=.82+hsh(r,c,42)*.26;
    dm.position.set(x+(hsh(r,c,43)-.5)*.14,h/2-.3,z+(hsh(r,c,44)-.5)*.14);dm.rotation.set((hsh(r,c,46)-.5)*.08,(hsh(r,c,45)-.5)*.3,(hsh(r,c,47)-.5)*.08);dm.scale.set(w,h,w);dm.updateMatrix();
    const tile=pickBigWallTile(r,c,81),v=.38+hsh(r,c,48)*.24,col=new THREE.Color(v,v,v*1.04);
    rims.forEach((m,t)=>{if(t!==tile)poolDel(m,j);else poolSet(m,j,dm.matrix,col);});
    j++;}
  rimEdges.forEach(([r,c,dr,dc],e)=>{const [x,z]=cellXZ(r,c),q=e*7+3,h=(.4+hsh(q,r,41)*.5)*1.5,w=.86+hsh(q,c,42)*.3,d=.36+hsh(q,c,49)*.16;
    dm.position.set(x+dc*.32+(hsh(q,r,43)-.5)*.1,h/2-.3,z+dr*.32+(hsh(q,r,44)-.5)*.1);dm.rotation.set((hsh(q,c,46)-.5)*.1,(hsh(q,c,45)-.5)*.3,(hsh(q,c,47)-.5)*.1);
    dm.scale.set(dr?w:d,h,dr?d:w);dm.updateMatrix();
    const tile=pickBigWallTile(q,c,81),v=.38+hsh(q,c,48)*.24,col=new THREE.Color(v,v,v*1.04);
    rims.forEach((m,t)=>{if(t!==tile)poolDel(m,j);else poolSet(m,j,dm.matrix,col);});
    j++;});
  xmasRimPend=true;}
let xmasRimPend=false;
// t215: новогоднее оформление поля (XMAS_THEME в js/core.js): снег по верху каменной рамки и припорошённые верхушки стен и колонн.
// Пол и клетки не трогаем. Статичные InstancedMesh без новых источников света и шейдеров.
const XMAS=()=>false;   // t226: снег убран из подземелья, оставлен только в меню
const xmasMat=new THREE.MeshLambertMaterial({color:0xeaf2ff});
let xmasRimM=null;
function xmasRim(){if(!XMAS()||!B&&false)return;
  const list=[];
  for(let q=-1;q<N;q++)for(const [r,c] of [[-1,q],[q+1,-1],[N,q+1],[q,N]]){const [x,z]=cellXZ(r,c),h=(.4+hsh(r,c,41)*.5)*1.5,w=.82+hsh(r,c,42)*.26;
    list.push([x+(hsh(r,c,43)-.5)*.14,h-.3,z+(hsh(r,c,44)-.5)*.14,w*1.02,w*1.02,(hsh(r,c,45)-.5)*.3]);}
  rimEdgesOf().forEach(([r,c,dr,dc],e)=>{const [x,z]=cellXZ(r,c),q=e*7+3,h=(.4+hsh(q,r,41)*.5)*1.5,w=.86+hsh(q,c,42)*.3,d=.36+hsh(q,c,49)*.16;
    list.push([x+dc*.32+(hsh(q,r,43)-.5)*.1,h-.3,z+dr*.32+(hsh(q,r,44)-.5)*.1,dr?w*1.02:d*1.06,dr?d*1.06:w*1.02,(hsh(q,c,45)-.5)*.3]);});
  const par=xmasRimM&&xmasRimM.parent;if(xmasRimM){xmasRimM.parent&&xmasRimM.parent.remove(xmasRimM);}
  const m=new THREE.InstancedMesh(rimGeoShared(),xmasMat,Math.max(1,list.length));
  list.forEach(([x,y,z,sx,sz,ry],i)=>{dm.position.set(x,y+.035,z);dm.rotation.set(0,ry,0);dm.scale.set(sx,.07,sz);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);});
  dm.rotation.set(0,0,0);m.instanceMatrix.needsUpdate=true;m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;
  xmasRimM=m;if(par)par.add(m);}
function rimEdgesOf(){const out=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(inChasm(r,c))for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){const r2=r+dr,c2=c+dc;if(inB(r2,c2)&&!inChasm(r2,c2)&&!inRoom(r2,c2))out.push([r,c,dr,dc]);}return out;}
let rimGeoX=null;function rimGeoShared(){return rimGeoX||(rimGeoX=new THREE.BoxGeometry(1,1,1));}
const dm=new THREE.Object3D();
function cellXZ(r,c){return [c-C,r-C];}
function build(){
  if(B){SC.remove(B.g);if(B.id0)freeObj(B.g,B.id0);else B.g.traverse(o=>{if(o.geometry&&!o.geometry._shared)o.geometry.dispose();});   // t135: и материалы тоже
    if(B.rockGeo)B.rockGeo.dispose();if(B.wallGeo)B.wallGeo.dispose();if(B.rimGeo)B.rimGeo.dispose();}
  const _bid0=idMark();   // t135: всё, что создано дальше, принадлежит этому полю
  const g=new THREE.Group();SC.add(g);
  const n=N*N;
  // скала закрытых клеток: по одной InstancedMesh на плитку атласа (общий материал нельзя развести по экземплярам)
  const rockSideV=1-Math.min(0.95,ROCK_H/ROCK_W);   // на боках — верхняя полоса текстуры по аспекту ROCK_H:ROCK_W
  const rockGeo=regroupBox(boxWithSideUV(ROCK_W,ROCK_H,ROCK_W,rockSideV,1));
  const rocks=[];
  for(let t=0;t<BIG_WALL_TILE_MAX;t++){
    const mat=[rockSideMats[t],rockTopMats[t]];
    const rock=new THREE.InstancedMesh(rockGeo,mat,n);
    rock.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);
    rock.castShadow=rock.receiveShadow=true;g.add(rock);rocks.push(rock);
  }
  const wallGeo=regroupBox(new THREE.BoxGeometry(1,WALL_H,1));wallGeo._shared=true;
  WALL_CH=Math.max(6,Math.ceil(N/4));
  const walls=[],wallsCh=[],wnc=Math.ceil(N/WALL_CH);
  for(let q=0;q<wnc*wnc;q++){
    const r0=Math.floor(q/wnc)*WALL_CH,c0=(q%wnc)*WALL_CH,r1=Math.min(N,r0+WALL_CH)-1,c1=Math.min(N,c0+WALL_CH)-1;
    const [x0,z0]=cellXZ(r0,c0),[x1,z1]=cellXZ(r1,c1),arr=[];arr.center={x:(x0+x1)/2,z:(z0+z1)/2};
    const geo=wallGeo.clone();geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.4,0),Math.hypot(x1-x0+1,z1-z0+1)/2+.6);   // своя сфера охвата куска
    for(let t=0;t<WALL_TILE_MAX;t++){
      const wmesh=new THREE.InstancedMesh(geo,[wallSideMats[t],wallTopMat],(r1-r0+1)*(c1-c0+1)*16);
      wmesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array((r1-r0+1)*(c1-c0+1)*16*3),3);
      wmesh.position.set(arr.center.x,0,arr.center.z);wmesh.castShadow=wmesh.receiveShadow=true;g.add(wmesh);arr.push(wmesh);walls.push(wmesh);
    }
    wallsCh.push(arr);
  }
  // в «Спуске» плиты пола — толстые и чуть разной высоты, со щелями между ними; в остальных режимах — ровная плоскость
  const fgeo=S.rules==='descent'?new THREE.BoxGeometry(.965,.09,.965).translate(0,-.045,0):new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const floors=floorMats.map(m=>{const im=new THREE.InstancedMesh(fgeo,m,n);im.receiveShadow=true;im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);g.add(im);return im;});
  const zero=new THREE.Matrix4().makeScale(0,0,0);
  floors.forEach(poolInit);walls.forEach(poolInit);rocks.forEach(poolInit);   // пустые: экземпляры добавляются по мере раскрытия
  // бортик подземелья: крупные неровные каменные блоки по внешнему краю (плитки big_wall)
  const rimEdges=[];   // кромка пропасти: стороны клеток пропасти, граничащие с подземельем
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(inChasm(r,c))for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){const r2=r+dr,c2=c+dc;if(inB(r2,c2)&&!inChasm(r2,c2)&&!inRoom(r2,c2))rimEdges.push([r,c,dr,dc]);}
  const rimN=4*(N+1)+rimEdges.length,rimGeo=new THREE.BoxGeometry(1,1,1);rimGeo._shared=true;  // бортик почти кубический, UV 0–1
  const rims=[];
  for(let t=0;t<BIG_WALL_TILE_MAX;t++){
    const rim=new THREE.InstancedMesh(rimGeo,rimTileMats[t],rimN);rim.castShadow=rim.receiveShadow=true;
    rim.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(rimN*3),3);
    g.add(rim);rims.push(rim);
  }
  if(XMAS()){xmasRim();if(xmasRimM)g.add(xmasRimM);}   // t215
  // временный B.zero, чтобы stampRim мог прятать чужие плитки до присваивания B
  const _prevB=B;B={zero};stampRim(rims,rimN,rimEdges);B=_prevB;
  // основание под всем полем
  const base=new THREE.Mesh(new THREE.BoxGeometry(N+2,.6,N+2),new THREE.MeshStandardMaterial({color:0x0b0a0c,roughness:1}));base.position.y=-.3;base.receiveShadow=true;g.add(base);
  // пропасть вокруг логова: чёрная яма с красным отсветом
  const pit=new THREE.Mesh(new THREE.BoxGeometry(5,.02,5),new THREE.MeshBasicMaterial({color:0x1a0503}));pit.position.y=-.29;g.add(pit);
  const pitWall=new THREE.MeshBasicMaterial({color:0x030204});
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(inChasm(r,c)){const [x,z]=cellXZ(r,c);const m=new THREE.Mesh(new THREE.BoxGeometry(1,.02,1),pitWall);m.position.set(x,.005,z);g.add(m);}
  const pitLight=new THREE.PointLight(0xff3a1a,.9,4.5,2);pitLight.position.set(0,-.1,0);g.add(pitLight);
  // помост логова, золото, дракон
  const lair=buildLair();g.add(lair.g);
  // огонь пробуждения: по два язычка на клетку, видимость по кольцу
  const fgeo1=new THREE.ConeGeometry(.08,.34,6),fgeo2=new THREE.ConeGeometry(.045,.22,6);
  const flames=[new THREE.InstancedMesh(fgeo1,flameMat,n),new THREE.InstancedMesh(fgeo2,flameMat2,n)];
  flames.forEach(f=>{f.frustumCulled=false;f.count=0;f.visible=false;g.add(f);});
  const sh=N/2+1;Object.assign(moon.shadow.camera,{left:-sh,right:sh,top:sh,bottom:-sh,near:1,far:40});moon.shadow.camera.updateProjectionMatrix();
  B={id0:_bid0,g,n,N,rocks,walls,wallsCh,rims,floors,zero,rim:rims[0],rimN,rimEdges,rockGeo,wallGeo,rimGeo,cache:new Array(n).fill(''),deco:[],arches:new Set(),archG:new Map(),torches:[],flames,fireN:-1,lair,pitLight,anim:[],G:S,cells:S.cells,monYaw:new Map()};
  pickBoardAtlas();
  if(S.rules==='descent'){lair.g.visible=false;}   // в «Спуске» логова нет — в центре просто провал
  {const need=['dragon',...new Set(S.players.map(heroKind))];if(S.awake)need.push('wake');if(S.rules==='hunt'&&(S.hunters||[]).length)need.push(...S.hunters.map(h=>h.k));
   const todo=need.filter(k=>!FIG[k].mesh);
   if(todo.length){let got=0;loader.show(todo.length);
     Promise.race([Promise.all(todo.map(k=>loadFig(k).then(()=>loader.step(++got)))),new Promise(r=>setTimeout(r,12000))]).then(()=>{loader.hide();bgLoad();});}
   else bgLoad();}
  for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(!inRoom(r,c)&&!inChasm(r,c))rockAt(r*N+c,r,c,0);
}
function buildLair(){
  const g=new THREE.Group();
  const plat=new THREE.Mesh(new THREE.BoxGeometry(2.96,.34,2.96),new THREE.MeshStandardMaterial({map:texRock,color:0x6a4a30,roughness:.9}));plat.position.y=.05;plat.receiveShadow=plat.castShadow=true;g.add(plat);
  const goldMat=new THREE.MeshStandardMaterial({color:0xffc54a,metalness:.95,roughness:.28,emissive:0x3a2200,emissiveIntensity:.6});
  const NC=420,coins=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.07,.018,10),goldMat,NC);coins.castShadow=true;
  let sd=7;const rr=()=>(sd=(sd*48271)%2147483647)/2147483647;
  for(let i=0;i<NC;i++){const a=rr()*6.283,d=Math.pow(rr(),.7)*1.15,h=Math.max(0,.55-d*.48)*rr()+.23;
    dm.position.set(Math.cos(a)*d,h,Math.sin(a)*d+.15);dm.rotation.set((rr()-.5)*1.4,rr()*3,(rr()-.5)*1.4);dm.scale.set(1,1,1);dm.updateMatrix();coins.setMatrixAt(i,dm.matrix);}
  g.add(coins);
  // дракон из простых форм
  const D=new THREE.Group();
  const scale=new THREE.MeshStandardMaterial({color:0x1d4a26,roughness:.5,metalness:.25,emissive:0x041208,emissiveIntensity:.6,flatShading:true});
  const belly=new THREE.MeshStandardMaterial({color:0xc7a35a,roughness:.7,flatShading:true});
  const body=new THREE.Mesh(new THREE.SphereGeometry(.62,10,8),scale);body.scale.set(1,.62,1.45);body.position.set(0,.55,-.1);D.add(body);
  const tum=new THREE.Mesh(new THREE.SphereGeometry(.5,10,8),belly);tum.scale.set(.85,.45,1.25);tum.position.set(0,.4,-.05);D.add(tum);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.14,.24,.9,8),scale);neck.position.set(.35,.62,.72);neck.rotation.set(1.15,0,-.6);D.add(neck);
  const head=new THREE.Group();head.position.set(.72,.45,1.05);D.add(head);
  head.add(new THREE.Mesh(new THREE.BoxGeometry(.32,.24,.4),scale));
  const snout=new THREE.Mesh(new THREE.BoxGeometry(.22,.15,.32),scale);snout.position.set(0,-.04,.32);head.add(snout);
  for(const s of [-1,1]){const horn=new THREE.Mesh(new THREE.ConeGeometry(.05,.32,6),belly);horn.position.set(s*.11,.17,-.16);horn.rotation.x=-1;head.add(horn);}
  const eyeMat=new THREE.MeshStandardMaterial({color:0x1a0800,emissive:0xff2a00,emissiveIntensity:0});
  const eyes=[-1,1].map(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),eyeMat);e.position.set(s*.13,.06,.12);e.scale.y=.25;head.add(e);return e;});
  head.rotation.y=-.5;
  for(let i=0;i<9;i++){const t=i/8,b=new THREE.Mesh(new THREE.SphereGeometry(.22*(1-t*.8),8,6),scale);b.position.set(-.3-Math.sin(t*2.6)*.9,.32-t*.12,-.8+Math.cos(t*2.6)*.2-t*.5);D.add(b);}
  const ws=new THREE.Shape();ws.moveTo(0,0);ws.lineTo(1.1,.35);ws.lineTo(.9,-.05);ws.lineTo(1,-.4);ws.lineTo(.55,-.25);ws.lineTo(.2,-.5);ws.lineTo(0,0);
  const wingMat=new THREE.MeshStandardMaterial({color:0x163a20,roughness:.6,side:THREE.DoubleSide,flatShading:true});
  const wings=[-1,1].map(s=>{const w=new THREE.Mesh(new THREE.ShapeGeometry(ws),wingMat);w.position.set(s*.3,.85,-.1);w.rotation.set(-Math.PI/2+.25,0,s>0?-.35:Math.PI+.35);D.add(w);return w;});
  D.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  D.position.set(-.25,.2,-.25);D.rotation.y=.35;g.add(D);
  const light=new THREE.PointLight(0xffb347,2.4,7,2);light.position.set(0,1.5,.2);g.add(light);
  const L={g,body,head,eyes,eyeMat,wings,light,D,coins,model:null};
  // 3D-модель спящего дракона на груде золота заменяет простую фигуру
  const put=()=>{const f=FIG.dragon,m=f.mesh.clone(),k=2.75;m.scale.setScalar(k);
    const w=new THREE.Group();w.add(m);w.position.set(0,.22+.195*k,0);w.rotation.y=-.6;g.add(w);L.model=w;D.visible=false;coins.visible=false;};
  if(FIG.dragon.mesh)put();else FIG.dragon.wait.push(put);
  // проснувшийся: стоит на золоте, раскрыв крылья, поворачивается к ходящему герою и дышит огнём
  const putW=()=>{const m=FIG.wake.mesh.clone(),k=2.75;m.scale.setScalar(k);
    const w=new THREE.Group();w.add(m);w.position.set(0,.22+.41*k,0);w.visible=false;g.add(w);
    const mouth=new THREE.Object3D();mouth.position.set(0,.17,.24);m.add(mouth);L.wake=w;L.mouth=mouth;L.yaw=0;};
  if(FIG.wake.mesh)putW();else FIG.wake.wait.push(putW);
  if(S.awake)loadFig('wake');
  return L;
}

// --- раскрытие клеток: скала уходит вниз, под ней — коридор с плитой пола и стенами
const SLOTS=[[-1,-1,'c'],[1,-1,'c'],[-1,1,'c'],[1,1,'c'],[0,-1,'U'],[0,1,'D'],[-1,0,'L'],[1,0,'R']];
function exitsOf(r,c,k){   // как liveArrows в игре: тупиковые обрубки не показываем
  const e=liveArrows(r,c,k);if(S.rules!=='descent')return e;
  // t186: клетка со скелетом (глыба-клетка) стоит в зале открыто: ни у неё, ни у соседей по залу стенок к ней нет
  let add=null;for(const d of ['U','R','D','L']){const r2=r+D[d][0],c2=c+D[d][1];if(!inB(r2,c2)||Math.floor(r2/RS)!==Math.floor(r/RS)||Math.floor(c2/RS)!==Math.floor(c/RS))continue;
    const y=cell(r2,c2);if((k.block&&k.cage&&y.rev)||(y.block&&y.cage&&!k.block))(add||(add=[])).push(d);}
  return add?[...new Set([...e,...add])]:e;
}
function syncCell(r,c,now){
  const i=r*N+c,k=cell(r,c);
  if(inRoom(r,c)||inChasm(r,c))return;
  const burn=burning(r,c),isDead=k.rev&&dead(r,c);
  const cage=k.block&&k.cage&&S.rules==='descent';   // t186
  const cur=S.rules==='descent'&&typeof isCursedRoom==='function'&&isCursedRoom(r,c);
  const spRm=S.rules==='descent'&&typeof roomAt==='function'&&!!(roomAt(r,c)&&roomAt(r,c).scoutSpecial);
  const sig=k.block&&!cage?'B':k.rev?('o'+exitsOf(r,c,k).join('')+(isDead?'d':'')+(burn?'b':'')+(cur?'C':'')+(spRm?'S':'')):'';
  if(sig===B.cache[i])return;
  const was=B.cache[i];B.cache[i]=sig;shadowDirty=true;
  const [x,z]=cellXZ(r,c);
  if(!k.rev){rockAt(i,r,c,0);return;}
  if(k.block&&!cage){rockAt(i,r,c,0,true);return;}   // в зале — глухая плита из камня (t186: кроме клетки со скелетом)
  // плита пола
  stampFloor(r,c,i,x,z,isDead,burn);
  // стены: углы всегда, стороны — где нет выхода
  const ex=new Set(exitsOf(r,c,k)),a=.17,o=.5-a/2,mid=1-a*2;
  // верх стены неровный: угловые столбы выше, стороны собраны из 3 блоков разной высоты и толщины
  SLOTS.forEach(([sx,sz,d],j)=>{
    if(d==='c'){if(S.rules==='descent'&&ex.has(sz<0?'U':'D')&&ex.has(sx<0?'L':'R')){hideWall(i*16+j);return;}   // в зале 3×3 внутри нет колонн
      stampWall(i*16+j,r,c,210+j,x+sx*o,z+sz*o,a*(1+hsh(r,c,110+j)*.12),a*(1+hsh(r,c,114+j)*.12),1.15+hsh(r,c,118+j)*.45);return;}
    const base=i*16+4+(j-4)*3;
    if(ex.has(d)){for(let q=0;q<3;q++)hideWall(base+q);return;}
    const ps=[0,1,2].map(q=>.6+hsh(r,c,130+j*3+q)),sum=ps[0]+ps[1]+ps[2],along=d==='U'||d==='D';let t=-mid/2;
    ps.forEach((pp,q)=>{const L=mid*pp/sum,cen=t+L/2;t+=L;const f=.8+hsh(r,c,150+j*3+q)*.6,th=a*(.88+hsh(r,c,170+j*3+q)*.3);
      if(along)stampWall(base+q,r,c,230+j*3+q,x+cen,z+sz*o,L*.97,th,f);else stampWall(base+q,r,c,230+j*3+q,x+sx*o,z+cen,th,L*.97,f);});});
  // скала «уходит» анимацией, если клетка открылась только что
  if(!was&&!reduce)B.anim.push({i,r,c,t0:now});else hideRock(i);
  // факел на глухой стене — как в игре (примерно каждая восьмая клетка)
  archesFor(r,c,ex);archVis(r,c);
  if(!was&&isTorch(r,c,k)){const sides=['U','D','L','R'].filter(d=>!ex.has(d));
    if(sides.length)addWallTorch(r,c,sides[Math.floor(hsh(r,c,98)*sides.length)]);}
}
const DV={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]};
// неподвижные группы: матрицы считаем один раз, а не каждый кадр
function freeze(g){g.updateMatrixWorld(true);g.traverse(o=>{o.matrixAutoUpdate=false;});}
// --- арки над проходами: целые и полуразрушенные, местами (узор постоянный для клетки)
const archMat=new THREE.MeshStandardMaterial({map:stoneTex(555,'#4b464a','rgba(22,20,26,.45)'),roughness:.9});
const archGeo=(()=>{const ex={depth:.16,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:1,curveSegments:14};
  const R0=.29,cy=.5;
  const whole=new THREE.Shape();whole.moveTo(-.47,0);whole.lineTo(-.47,.84);whole.lineTo(.47,.84);whole.lineTo(.47,0);whole.lineTo(R0,0);whole.lineTo(R0,cy);
  whole.absarc(0,cy,R0,0,Math.PI,false);whole.lineTo(-R0,0);whole.closePath();
  // обломок: левая опора и кусок свода с рваным краем
  const ru=new THREE.Shape();ru.moveTo(-.47,0);ru.lineTo(-.47,.7);ru.lineTo(-.43,.78);ru.lineTo(-.3,.85);ru.lineTo(-.17,.86);ru.lineTo(-.09,.9);ru.lineTo(-.04,.83);ru.lineTo(-.1,.79);
  for(let a=108;a<=180;a+=8){const t=a*Math.PI/180;ru.lineTo(Math.cos(t)*R0,cy+Math.sin(t)*R0);}
  ru.lineTo(-R0,0);ru.closePath();
  const f=sh=>{const g=new THREE.ExtrudeGeometry(sh,ex);g.translate(0,0,-.08);g._shared=true;return g;};
  return {whole:f(whole),ruin:f(ru)};})();
const stumpGeo=new THREE.BoxGeometry(.18,.24,.15);stumpGeo.translate(0,.12,0);stumpGeo._shared=true;
const rubbleGeo=new THREE.DodecahedronGeometry(.06);rubbleGeo._shared=true;
// можно ли пройти между соседними клетками по выходам плиток (как options() в игре)
function edgeOpen(r1,c1,r2,c2){const a=cell(r1,c1),b=cell(r2,c2),d=r2>r1?'D':r2<r1?'U':c2>c1?'R':'L',o=OPP[d];
  if(a.rev&&b.rev)return a.arrows.includes(d)&&b.arrows.includes(o);
  if(a.rev)return a.arrows.includes(d);if(b.rev)return b.arrows.includes(o);return false;}
// арка видна, только пока проход открыт: если сосед открылся без встречного выхода — на месте прохода стена, арку прячем
function archVis(r,c){[[r,c,'D'],[r,c,'R'],[r-1,c,'D'],[r,c-1,'R']].forEach(([a,b,d])=>{const A=B.archG.get(a+','+b+d);if(!A)return;
  const v=edgeOpen(a,b,d==='D'?a+1:a,d==='R'?b+1:b);if(A.visible!==v){A.visible=v;shadowDirty=true;}});}
function addArch(r,c,d){   // d — 'D' или 'R': арка на границе с соседом снизу/справа
  const key=r+','+c+d;if(B.arches.has(key))return;
  const desc=S.rules==='descent';
  if(!desc)return;   // в режимах «Арены дракона» арок нет — только в «Спуске»
  const v=desc?0:hsh(r,c,d==='D'?90:91);if(v>=.13)return;B.arches.add(key);   // в «Спуске» — целая арка над каждым выходом из залаlet G=null;
  const [x,z]=cellXZ(r,c),g=new THREE.Group();
  // модели арок: целая, полуразрушенная, низкая развалина; в «Спуске» над проходами чаще целые
  const pick=desc?hsh(r,c,95):(v<.06?0:.6+hsh(r,c,95)*.4),am=FIG[pick<.6?'arch_whole':pick<.85?'arch_half':'arch_low'];
  if(am&&am.mesh){const m=am.mesh.clone(),w=am.key==='arch_low'?.96:.86,k=(desc?1.05:.95)/w;m.scale.setScalar(k);m.position.y=-(am.minY??-.48)*k-.02;
    if(hsh(r,c,96)<.5)m.rotation.y=Math.PI;m.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;}});g.add(m);
    if(d==='D')g.position.set(x,0,z+.5);else{g.position.set(x+.5,0,z);g.rotation.y=Math.PI/2;}
    freeze(g);B.g.add(g);B.archG.set(key,g);return;}
  const ruin=v>=.06;
  const m=new THREE.Mesh(ruin?archGeo.ruin:archGeo.whole,archMat);m.castShadow=m.receiveShadow=true;
  if(ruin&&hsh(r,c,92)<.5)m.scale.x=-1;   // обломок то слева, то справа
  g.add(m);
  if(ruin){const sx=m.scale.x<0?-1:1;
    const st=new THREE.Mesh(stumpGeo,archMat);st.position.set(sx*.38,0,0);st.rotation.set(0,0,sx*-.12);st.scale.y=.6+hsh(r,c,93)*.7;st.castShadow=true;g.add(st);
    for(let i=0;i<4;i++){const b=new THREE.Mesh(rubbleGeo,archMat);b.position.set(sx*(.05+hsh(r,c,94+i)*.3),.04,(hsh(r,c,98+i)-.5)*.6);b.scale.setScalar(.7+hsh(r,c,102+i)*.9);b.rotation.set(i,i*2,0);b.castShadow=true;g.add(b);}}
  if(d==='D')g.position.set(x,0,z+.5);else{g.position.set(x+.5,0,z);g.rotation.y=Math.PI/2;}
  freeze(g);
  B.g.add(g);B.archG.set(key,g);
}
function archesFor(r,c,ex){   // проход есть у этой клетки, сосед — обычная клетка подземелья
  const gate=(r2,c2)=>S.rules!=='descent'||((Math.floor(r/RS)!==Math.floor(r2/RS)||Math.floor(c/RS)!==Math.floor(c2/RS))&&!sameHall(r,c,r2,c2));   // в «Спуске» арки только между залами
  const ok=(r2,c2)=>inB(r2,c2)&&walkable(r2,c2)&&!inRoom(r2,c2)&&!inChasm(r2,c2)&&gate(r2,c2);
  if(ex.has('D')&&ok(r+1,c))addArch(r,c,'D');if(ex.has('R')&&ok(r,c+1))addArch(r,c,'R');
  if(ex.has('U')&&ok(r-1,c))addArch(r-1,c,'D');if(ex.has('L')&&ok(r,c-1))addArch(r,c-1,'R');
}
function addWallTorch(r,c,d){
  const [x,z]=cellXZ(r,c),[dx,dz]=DV[d],o=.5-.17;
  const t=new THREE.Group();
  const stick=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,.2,6),new THREE.MeshStandardMaterial({color:0x3a2412,roughness:.9}));stick.rotation.x=-.5;stick.position.set(0,.3,0);t.add(stick);
  const f1=new THREE.Mesh(new THREE.ConeGeometry(.045,.13,7),flameMat);f1.position.set(0,.41,.05);t.add(f1);
  const f2=new THREE.Mesh(new THREE.ConeGeometry(.024,.08,7),flameMat2);f2.position.set(0,.395,.05);t.add(f2);
  const gl=new THREE.Sprite(glowMat);gl.scale.setScalar(.5);gl.position.set(0,.41,.05);t.add(gl);
  t.scale.setScalar(.72);t.position.set(x+dx*o,.05,z+dz*o);t.rotation.y=Math.atan2(-dx,-dz);B.g.add(t);
  B.torches.push({t,f1,ph:hsh(r,c,5)*9,pos:new THREE.Vector3(x+dx*o*.7,.4,z+dz*o*.7)});
}
// --- что лежит на клетке: знак события, мешок павшего героя, кобольд, следы тряски
const glyphTex={};
function glyphSprite(ch,col){const key=ch+col;if(!glyphTex[key]){const k=96,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');
    g.fillStyle='rgba(10,8,6,.85)';g.beginPath();g.arc(k/2,k/2,k*.42,0,7);g.fill();g.strokeStyle=col;g.lineWidth=k*.06;g.stroke();
    g.fillStyle=col;g.font=`800 ${k*.46}px 'Alegreya Sans',sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(ch,k/2,k/2+2);
    glyphTex[key]=new THREE.CanvasTexture(c);}
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glyphTex[key],depthWrite:false}));sp.scale.setScalar(.34);return sp;}
const KOB_TEX=tex('img/kobold-map.png'),DEAD_TEX=tex('img/dead_hero_on_map.jpg');
// --- что видно на ещё не посещённой открытой плитке: монстры и вещи (ловушки, торговцы, демон, двери — сюрприз)
// модель: [ключ, высота на поле]; монстры стоят лицом к игроку, вещи парят и медленно вращаются
const EV3={chest:['mon_mimic',.5],potion:['it_potion',.36],haste:['it_haste',.36],ghost:['it_elixir',.42],   /* зелье призрачного шага */amulet:['it_amulet',.34],sword:['it_sword',.5],silver:['it_silver',.5],
  map:['it_map',.36],bomb:['it_bomb',.36],rope:['it_rope',.3],stone:['it_stone',.34],key:['it_key',.4],pick:['it_pick',.5],gold:['it_gold',.4],cache:['it_gold',.46],shield:['it_shield',.42],scroll:['it_scroll',.4],kobold:['kobold',.6]};
const EVIMG={cultist:'',whelp:'',ghost:'img/item-ghost.jpg',mantle:'img/item-mantle.jpg',cultist:'img/mon-cultist.jpg',whelp:'img/mon-whelp.jpg'};
// модели монстров по порядку MONSTERS: крыса, слизень, гоблин, скелет, паук, шаман, призрак, мимик (= сундук), бес, вампир, тролль, зомби, ведьма, минотавр
const MON3={2:['mon_goblin',.62],11:['mon_zombie',.72],12:['mon_witch',.72],'cultist':['mon_cultist',.62],'whelp':['mon_whelp',.6],0:['mon_rat',.5],6:['mon_ghost',.72],8:['mon_imp',.62],10:['mon_troll',.85],1:['mon_slime',.55],3:['mon_skeleton',.75],4:['mon_spider',.62],5:['mon_shaman',.62],7:['mon_mimic',.5],9:['mon_vampire',.78],13:['mon_minotaur',.85],
  14:['mon_firechief',.78],15:['mon_void',.8],
  16:['mon_imp_fire',.72],17:['mon_skel_archer',.78]};   // t186: свои модели стрелков (фигурки на подставке; прежде — подкрашенные mon_imp / mon_skeleton). Бес: выс. ~.64 клетки, лучник ~.78   // свои модели: гоблин-воришка, Огненный вождь, Пустотное тело (3-й элемент, если есть, — цвет подкраски)
// подкрашенная копия фигурки (готовится один раз на цвет и кешируется в FIG)
const frzFig=f=>f.tFrz||(f.tFrz=(()=>{const g=f.mesh.clone(true);g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.setHex(0xa8dcff);if(o.material.emissive){o.material.emissive.setHex(0x2f7fff);o.material.emissiveIntensity=.6;}}});return g;})());   // t171
const brnFig=f=>f.tBrn||(f.tBrn=(()=>{const g=f.mesh.clone(true);g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.setHex(0xffa060);if(o.material.emissive){o.material.emissive.setHex(0xff4a00);o.material.emissiveIntensity=.65;}}});return g;})());   // t174: горит
const tintFig=(f,col)=>f['t'+col]||(f['t'+col]=(()=>{const g=f.mesh.clone(true);g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.setHex(col);o.material.emissive.setHex(col);o.material.emissiveIntensity=.18;}});return g;})());
const ITEM_EV=new Set(Object.keys(EV3).concat(['shield','scroll','ghost','mantle','gold','cache','ammo']).filter(k=>k!=='kobold'));
const st0=k=>!!k.stash;
const decoReset=()=>{if(B)B.deco.forEach(d=>{if(d)d.sig='';});};
const ensureFig=key=>FIG[key]||(FIG[key]={url:'models/'+key,mesh:null,wait:[decoReset]});
const evTexC={};
function evIcon(src,ring){const key=src+ring;if(!evTexC[key]){const k=128,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d'),im=new Image();
    const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;evTexC[key]=t;
    im.onload=()=>{g.save();g.beginPath();g.arc(k/2,k/2,k*.44,0,7);g.clip();g.drawImage(im,0,0,k,k);g.restore();g.strokeStyle=ring;g.lineWidth=k*.06;g.beginPath();g.arc(k/2,k/2,k*.44,0,7);g.stroke();t.needsUpdate=true;};im.src=src;}
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:evTexC[key]}));sp.scale.setScalar(.42);return sp;}
const monBaseGeo=new THREE.CylinderGeometry(.27,.31,.08,24);monBaseGeo._shared=true;
const monBaseMat=new THREE.MeshStandardMaterial({color:0x140a12,metalness:.5,roughness:.5});
const monRimGeo=new THREE.TorusGeometry(.275,.014,6,32);monRimGeo._shared=true;
const bossRimMat=new THREE.MeshBasicMaterial({color:0xffc94a,toneMapped:false});
// модели боссов: пока — увеличенные модели обычных монстров; когда будут свои, достаточно поменять ключ (models/<ключ>.json/.jpg)
const BOSS3=[['mon_troll',1.1],['mon_rat',.95],['mon_skeleton',1.05],['mon_spider',1.05],['mon_imp',1.0],['mon_firechief',1.0],['mon_minotaur',1.15]];
const monRimMat=new THREE.MeshBasicMaterial({color:0xe0523a,toneMapped:false});
const coinGeo=new THREE.CylinderGeometry(.045,.045,.012,10);coinGeo._shared=true;
const ammoShaft=new THREE.CylinderGeometry(.007,.007,.4,5),ammoHead=new THREE.ConeGeometry(.02,.07,5),ammoFeather=new THREE.BoxGeometry(.09,.002,.035),ammoTie=new THREE.CylinderGeometry(.03,.03,.02,8);
[ammoShaft,ammoHead,ammoFeather,ammoTie].forEach(g=>g._shared=true);
const ammoWood=new THREE.MeshStandardMaterial({color:0x9a6a3a,roughness:.8}),ammoIron=new THREE.MeshStandardMaterial({color:0xc8ced6,metalness:.8,roughness:.3}),ammoFeatherM=new THREE.MeshStandardMaterial({color:0xd8402c,roughness:.9,side:THREE.DoubleSide}),ammoRope=new THREE.MeshStandardMaterial({color:0xd8c28a,roughness:.9});   // t195
const coinMat=new THREE.MeshStandardMaterial({color:0xf2c14e,metalness:.75,roughness:.3,emissive:0x3a2600});
const itemGlow=(()=>{const k=64,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d'),gr=g.createRadialGradient(k/2,k/2,0,k/2,k/2,k/2);
  gr.addColorStop(0,'rgba(255,214,120,.55)');gr.addColorStop(1,'rgba(255,214,120,0)');g.fillStyle=gr;g.fillRect(0,0,k,k);
  return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});})();
const glowDisc=new THREE.PlaneGeometry(.7,.7);glowDisc.rotateX(-Math.PI/2);glowDisc._shared=true;
const stairMat=new THREE.MeshStandardMaterial({map:texRock,color:0x9a9088,roughness:.9});
const stairHole=new THREE.MeshBasicMaterial({color:0x000000});
const stairGlowMat=new THREE.MeshBasicMaterial({color:0x7fc8ff,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
function addStairs(g,guarded,sealed){
  const hole=new THREE.Mesh(new THREE.PlaneGeometry(.62,.62),stairHole);hole.rotation.x=-Math.PI/2;hole.position.y=.012;g.add(hole);
  for(let i=0;i<5;i++){const st=new THREE.Mesh(new THREE.BoxGeometry(.6,.05,.12),stairMat);st.position.set(0,.006-i*.05,-.24+i*.12);st.receiveShadow=true;g.add(st);}
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.4,.025,6,4),new THREE.MeshStandardMaterial({color:0x6b6560,roughness:.9}));rim.rotation.set(Math.PI/2,0,Math.PI/4);rim.scale.set(1.08,1.08,1);rim.position.y=.03;g.add(rim);
  if(sealed){const lk=glyphSprite('⊘','#ff6a4a');lk.position.y=.62;lk.scale.setScalar(.42);g.add(lk);guarded=true;}   // t169: запечатана до цели уровня
  if(!guarded){const glow=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,1.4,20,1,true),stairGlowMat);glow.position.y=.6;g.add(glow);}   // пока жив босс — сияния нет
  const lt=new THREE.PointLight(0x8fd0ff,1.2,2.4,2);lt.position.y=.4;g.add(lt);
  const sign=glyphSprite('⇣','#8fd0ff');sign.position.y=guarded?1.75:1.0;sign.scale.setScalar(.4);g.add(sign);
}
// полоска здоровья над монстром: красные деления, потерянные — тёмные
const hpTexC={};
function hpBar(hp,max){const key=hp+'/'+max;if(!hpTexC[key]){const W=128,H=20,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
    g.fillStyle='rgba(8,6,10,.85)';g.fillRect(0,0,W,H);const pad=3,w=(W-pad*2-(max-1)*2)/max;
    for(let i=0;i<max;i++){g.fillStyle=i<hp?(hp/max>.5?'#e0523a':'#ff8a3a'):'#3a2226';g.fillRect(pad+i*(w+2),pad,w,H-pad*2);}
    g.strokeStyle='#e0523a';g.lineWidth=2;g.strokeRect(1,1,W-2,H-2);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;hpTexC[key]=t;}
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:hpTexC[key],depthTest:false,toneMapped:false}));sp.scale.set(.46,.072,1);sp.renderOrder=5;return sp;}
function addEvent(g,k,r,c){
  const ev=k.ev;let spec=ev==='boss'?BOSS3[k.boss||0]:ev==='monster'?MON3[k.mon]:MON3[ev]||EV3[ev];
  const spinner=ITEM_EV.has(ev)||(ev==='monster'&&k.mon===7&&!k.mimicOpen);   // t133: раскрытый мимик — монстр на подставке, с полоской здоровья   // сундук и мимик выглядят одинаково — оба вращаются, как вещи
  const item=spinner,mon=!spinner&&(ev==='monster'||ev==='boss'||BAD[ev]),boss=ev==='boss';
  if(item){const d=new THREE.Mesh(glowDisc,itemGlow);d.position.y=.015;g.add(d);}
  let lift=0,host=g;
  if(mon&&spec){host=new THREE.Group();g.add(host);   // монстр с подставкой — отдельной группой: её можно сдвинуть, когда монстр идёт
    const b=new THREE.Mesh(monBaseGeo,monBaseMat),rim=new THREE.Mesh(monRimGeo,boss?bossRimMat:monRimMat);if(boss){b.scale.set(1.45,1,1.45);rim.scale.set(1.45,1.45,1);}b.position.y=.04;rim.rotation.x=Math.PI/2;rim.position.y=.08;b.castShadow=b.receiveShadow=true;host.add(b,rim);lift=.08;
    if(k.from){const [fx,fz]=cellXZ(k.from[0],k.from[1]),[tx,tz]=cellXZ(r,c),distC=Math.max(1,Math.hypot(r-k.from[0],c-k.from[1]));
      host.position.set(fx-tx,0,fz-tz);g.userData.slide={o:host,t0:performance.now(),ms:k.fly?Math.round(280+Math.min(2,distC-1)*70):450,hop:k.fly?(.34+Math.min(.14,(distC-1)*.06)):.12,fly:!!k.fly};
      B.monYaw.set(r*N+c,Math.atan2(tx-fx,tz-fz)+(k.fly?Math.PI:0));k.from=null;k.fly=null;}}
  if(ev==='ammo'){   /* t195: связка стрел/болтов — модель из примитивов (общие геометрии и материалы), парит и вращается как другие вещи */
    const w=new THREE.Group();
    for(let q=0;q<6;q++){const a=(q-2.5)*.045,y=((q%2)?.035:0),arrow=new THREE.Group();
      const sh=new THREE.Mesh(ammoShaft,ammoWood);sh.rotation.z=Math.PI/2;arrow.add(sh);
      const hd=new THREE.Mesh(ammoHead,ammoIron);hd.rotation.z=-Math.PI/2;hd.position.x=.2;arrow.add(hd);
      const fl=new THREE.Mesh(ammoFeather,ammoFeatherM);fl.position.x=-.15;arrow.add(fl);
      arrow.position.set(0,y,a);arrow.rotation.y=(q-2.5)*.04;w.add(arrow);}
    const tie=new THREE.Mesh(ammoTie,ammoRope);tie.rotation.z=Math.PI/2;tie.position.x=-.03;tie.position.y=.02;w.add(tie);
    w.scale.setScalar(1.15);w.rotation.x=.35;w.position.y=.22;g.userData.spin=w;w.rotation.y=hsh(r,c,63)*6;g.add(w);return;}
  if(spec){const f=ensureFig(spec[0]);if(!f.mesh){loadFig(spec[0]);return;}
    const fz=mon&&k.frz>0,tc=spec[2];   // t171: скованный льдом — голубой, ледяной блеск
    const bn=mon&&!fz&&k.brn>0;   // t174: горит — огненно-оранжевый
    const m=(fz?frzFig(f):bn?brnFig(f):tc?tintFig(f,tc):f.mesh).clone(),h=spec[1];m.scale.setScalar(h);m.position.y=-(f.minY??-.5)*h+lift;
    const w=new THREE.Group();w.add(m);
    if(item){w.position.y=.08;g.userData.spin=w;w.rotation.y=hsh(r,c,63)*6;}
    else{const i=r*N+c;let y=B.monYaw.get(i);
      if(y==null){const q=P&&P();if(q&&q.r!=null){const [hx,hz]=cellXZ(q.r,q.c),[mx,mz]=cellXZ(r,c);y=Math.atan2(hx-mx,hz-mz);}else y=hsh(r,c,64)*Math.PI*2;B.monYaw.set(i,y);}
      w.rotation.y=y;if(mon&&(k.iceFall||k.stunT>0)){w.rotation.x=Math.PI/2.15;w.position.y=.14;}g.userData.monW=w;}   // смотрит на героя, открывшего плитку, и больше не крутится; t235: упал на льду
    host.add(w);
    if(mon&&k.hpMax){const bar=hpBar(k.hp,k.hpMax);bar.position.y=lift-(f.minY??-.5)*h*2+.2;host.add(bar);
      const mef=[k.bld>0?['🩸','#ff4d6d']:null,k.pois>0?['☠','#7dff6a']:null,((k.acN>0&&k.acT>0)||k.acid>0)?['☣','#9dff5a']:null,k.fury>0?['💢','#ff6b35']:null].filter(Boolean);
      mef.forEach((e,j)=>{const sp=glyphSprite(e[0],e[1]);sp.position.set((j-(mef.length-1)/2)*.26,bar.position.y+.24,0);sp.scale.setScalar(.26);host.add(sp);});}
    return;}
  if(ev==='gold'||ev==='cache'){const n=ev==='cache'?14:9;for(let q=0;q<n;q++){const cm=new THREE.Mesh(coinGeo,coinMat);const a=hsh(r,c,300+q)*6.28,rr=hsh(r,c,320+q)*.16;
      cm.position.set(Math.cos(a)*rr,.008+q*.006*(rr<.08?1:.2),Math.sin(a)*rr);cm.rotation.set((hsh(r,c,340+q)-.5)*.5,0,(hsh(r,c,360+q)-.5)*.5);cm.castShadow=true;g.add(cm);}return;}
  const src=ev==='monster'?MONSTERS[k.mon]&&MONSTERS[k.mon].img:EVIMG[ev];
  if(src){const sp=evIcon(src,ev==='monster'||BAD[ev]?'#e0523a':'#ecc66a');sp.position.y=.42;g.add(sp);}
}
// грибной торговец зельями (Мухомор): в «Спуске» виден в открытом зале сразу, в других режимах — когда его уже нашли
function addMerchant(g,r,c){const f=FIG.merchP;if(!f.mesh){loadFig('merchP');return;}
  const h=.66,m=f.mesh.clone();m.scale.setScalar(h);m.position.y=-(f.minY??-.5)*h;const w=new THREE.Group();w.add(m);
  const i=r*N+c;let y=B.monYaw.get(i);
  if(y==null){const q=P&&P();if(q&&q.r!=null){const [hx,hz]=cellXZ(q.r,q.c),[mx,mz]=cellXZ(r,c);y=Math.atan2(hx-mx,hz-mz);}else y=hsh(r,c,64)*Math.PI*2;B.monYaw.set(i,y);}
  w.rotation.y=y;g.add(w);}
function decoSig(k){const st=k.stash;return (k.rev?'':'h')+(k.stairs?'S':'')+(S.rules==='trophy'||S.rules==='descent'?'T':'')+(k.ev?(k.visited?'v':'u')+k.ev+(k.mon??'')+(k.hp!=null?'h'+k.hp+'/'+k.hpMax:'')+(k.mimicOpen?'M':''):'')+'|'+(st?st.kind+(st.zombie?'z':'')+(st.left!=null?st.left:''):'')+'|'+(k.scar||'')+scnSig3(k)+(k.cage?'|C':'')+(k.wd?'|W'+k.wd.k+k.wd.s:'');}
// --- t169: объекты сценариев «Спуска» — из готовых моделей и простых форм, с подписью-значком
function scnSig3(k){const o=k.so;return (o?'|S'+o.k+(o.on?1:0)+(o.big?'B':'')+(o.free?'f':'')+(o.fade?'F':'')+(o.blk?'b':'')+(o.open?'o':'')+(o.hint?'h':'')+(o.art?'a':'')+(o.safe?'s':'')+(o.car?'C':'')+(o.hp!=null?o.hp+'/'+o.hpMax:''):'')
  +(k.stairsHid?'|H':'')+(k.frz>0?'|F'+k.frz:'')+(k.brn>0?'|B'+k.brn:'')+(k.acN>0&&k.acT>0?'|A'+k.acN:'')+(k.bld>0?'|BL'+k.bld:'')+(k.pois>0?'|PS'+k.pois:'')+(k.fury>0?'|FU'+k.fury:'')+(k.oilSk?'|O':'')+(k.iceFall?'|IF':'')+(k.stunT>0?'|ST'+k.stunT:'')+(k.swall?'|SW'+k.swall.hp+(k.swall.dir||''):'')+(k.jam?'|J'+k.jam:'')+(k.locked?'|LK'+k.locked:'')   // t171, t235, t237
  +(k.tag?'|t'+k.tag:'')+(k.elit?'E':'')+(k.trk!=null&&S.scn&&S.scn.t-k.trk<4?'|k'+k.trk:'')+(k.stairs&&S.rules==='descent'&&typeof scnOpen==='function'&&!scnOpen()?'|L':'');}
const brnMat=new THREE.MeshBasicMaterial({color:0xff7a1a,transparent:true,opacity:.9,toneMapped:false}),brnMat2=new THREE.MeshBasicMaterial({color:0xffd04a,transparent:true,opacity:.9,toneMapped:false});   // t174: язычки пламени
const frzMat=new THREE.MeshBasicMaterial({color:0x9fdcff,transparent:true,opacity:.75,toneMapped:false});   // t171
const jamWood=new THREE.MeshStandardMaterial({color:0x6b4628,roughness:.9,flatShading:true});
// t244: переносной деревянный щит-баррикада (мантелет) Стража на колёсиках с подпоркой (1×1, 3 ♥, ориентация по проходу)
const swWoodA=new THREE.MeshStandardMaterial({color:0x5c4c3a,roughness:.88,metalness:.06,flatShading:true});
const swWoodB=new THREE.MeshStandardMaterial({color:0x4a3b2c,roughness:.92,metalness:.05,flatShading:true});
const swWoodDmg=new THREE.MeshStandardMaterial({color:0x33271c,roughness:.95,metalness:.05,flatShading:true});
const swBeamM=new THREE.MeshStandardMaterial({color:0x4f3822,roughness:.84,metalness:.06,flatShading:true});
const swIronM=new THREE.MeshStandardMaterial({color:0x3b4148,roughness:.42,metalness:.72,flatShading:true});
const swSteelM=new THREE.MeshStandardMaterial({color:0x8c95a0,roughness:.34,metalness:.82,flatShading:true});
const swCrackM=new THREE.MeshBasicMaterial({color:0x1c140e});
const SW_YAW={D:0,U:Math.PI,R:Math.PI/2,L:-Math.PI/2};
function addStoneWall(g,sw){
  const wg=new THREE.Group(),dmg=(sw.maxHp||3)-(sw.hp||0);
  // 1. Вертикальный щит из 5 досок с небольшим наклоном назад к подпорке
  const sh=new THREE.Group();sh.position.set(0,.04,.16);sh.rotation.x=-.15;
  for(let i=-2;i<=2;i++){
    const mat=dmg>=2?swWoodDmg:(dmg>=1&&i%2===0)?swWoodDmg:(i%2===0?swWoodA:swWoodB);
    const pl=new THREE.Mesh(scnGeo('swPlank',()=>new THREE.BoxGeometry(.126,.74,.052)),mat);
    pl.position.set(i*.132,.37,0);pl.castShadow=true;pl.receiveShadow=true;sh.add(pl);}
  // две горизонтальные поперечины сзади с металлическими заклёпками
  for(const py of [.58,.36]){
    const cb=new THREE.Mesh(scnGeo('swBar',()=>new THREE.BoxGeometry(.69,.056,.038)),swBeamM);
    cb.position.set(0,py,-.042);cb.castShadow=true;sh.add(cb);
    for(const rx of [-.25,-.125,0,.125,.25]){
      const rv=new THREE.Mesh(scnGeo('swRiv',()=>new THREE.BoxGeometry(.022,.022,.014)),swSteelM);
      rv.position.set(rx,py,-.064);sh.add(rv);}}
  // две металлические пластины-ручки со скобами на тыльной стороне
  for(const hx of [-.135,.135]){
    const hp=new THREE.Mesh(scnGeo('swPlate',()=>new THREE.BoxGeometry(.088,.165,.014)),swSteelM);
    hp.position.set(hx,.47,-.032);sh.add(hp);
    const hb=new THREE.Mesh(scnGeo('swGrip',()=>new THREE.BoxGeometry(.016,.09,.016)),swIronM);
    hb.position.set(hx,.47,-.058);sh.add(hb);
    for(const gy of [.43,.51]){
      const gp=new THREE.Mesh(scnGeo('swPeg',()=>new THREE.BoxGeometry(.016,.016,.024)),swIronM);
      gp.position.set(hx,gy,-.046);sh.add(gp);}}
  // две стальные полосы с заклёпками на лицевой стороне (к проходу/монстрам)
  for(const fy of [.56,.22]){
    const fs=new THREE.Mesh(scnGeo('swFStrap',()=>new THREE.BoxGeometry(.68,.044,.012)),swIronM);
    fs.position.set(0,fy,.031);sh.add(fs);
    for(const rx of [-.24,0,.24]){
      const rv=new THREE.Mesh(scnGeo('swFRiv',()=>new THREE.BoxGeometry(.022,.022,.012)),swSteelM);
      rv.position.set(rx,fy,.039);sh.add(rv);}}
  // t246: лицевая сторона (+Z, к проходу) — железная окантовка по краям, центральное ребро и шипы-бляхи: читается как боевой щит
  for(const ex of [-.335,.335]){const ed=new THREE.Mesh(scnGeo('swEdge',()=>new THREE.BoxGeometry(.034,.74,.02)),swIronM);ed.position.set(ex,.37,.034);sh.add(ed);}
  {const tp=new THREE.Mesh(scnGeo('swTop',()=>new THREE.BoxGeometry(.7,.04,.03)),swIronM);tp.position.set(0,.735,.03);sh.add(tp);
   const rb=new THREE.Mesh(scnGeo('swRib',()=>new THREE.BoxGeometry(.05,.62,.026)),swSteelM);rb.position.set(0,.39,.042);sh.add(rb);
   for(const by of [.39]){const bs=new THREE.Mesh(scnGeo('swBoss',()=>new THREE.CylinderGeometry(.06,.07,.035,10)),swSteelM);bs.rotation.x=Math.PI/2;bs.position.set(0,by,.058);sh.add(bs);}}
  // трещины при повреждениях
  if(dmg>=1){
    for(const side of [-1,1]){
      const cr=new THREE.Mesh(scnGeo('swCr1',()=>new THREE.BoxGeometry(.028,.32,.014)),swCrackM);
      cr.position.set(.1,.44,side*.036);cr.rotation.z=.32;sh.add(cr);
      if(dmg>=2){const cr2=new THREE.Mesh(scnGeo('swCr2',()=>new THREE.BoxGeometry(.034,.4,.014)),swCrackM);
        cr2.position.set(-.13,.38,side*.036);cr2.rotation.z=-.4;sh.add(cr2);}}}
  wg.add(sh);
  // 2. Два деревянных колёсика с металлическим ободом и осью
  const axle=new THREE.Mesh(scnGeo('swAxle',()=>new THREE.CylinderGeometry(.016,.016,.4,8)),swIronM);
  axle.rotation.z=Math.PI/2;axle.position.set(0,.09,.06);wg.add(axle);
  for(const wx of [-.165,.165]){
    const wh=new THREE.Mesh(scnGeo('swWh',()=>new THREE.CylinderGeometry(.085,.085,.038,14)),swBeamM);
    wh.rotation.z=Math.PI/2;wh.position.set(wx,.09,.06);wh.castShadow=true;wg.add(wh);
    const rim=new THREE.Mesh(scnGeo('swRim',()=>new THREE.CylinderGeometry(.093,.093,.028,14)),swIronM);
    rim.rotation.z=Math.PI/2;rim.position.set(wx,.09,.06);wg.add(rim);}
  // 3. Нижняя балка-упор с поперечной рукоятью и наклонная деревянная подпорка
  const beam=new THREE.Mesh(scnGeo('swBeam',()=>new THREE.BoxGeometry(.054,.05,.46)),swBeamM);
  beam.position.set(0,.072,-.16);beam.castShadow=true;beam.receiveShadow=true;wg.add(beam);
  const hdl=new THREE.Mesh(scnGeo('swHdl',()=>new THREE.CylinderGeometry(.019,.019,.18,8)),swBeamM);
  hdl.rotation.z=Math.PI/2;hdl.position.set(0,.072,-.36);hdl.castShadow=true;wg.add(hdl);
  const strut=new THREE.Mesh(scnGeo('swStrut',()=>new THREE.BoxGeometry(.046,.046,.39)),swBeamM);
  strut.position.set(0,.205,-.07);strut.rotation.x=-.78;   // t246: верх подпорки упирается в тыл щита, низ — в балкуstrut.castShadow=true;wg.add(strut);
  // ориентация поперёк прохода (лицом к sw.dir, подпоркой внутрь комнаты)
  wg.rotation.y=SW_YAW[sw.dir]??0;
  if(dmg>=2)wg.rotation.z=.055;
  g.add(wg);
  const bar=hpBar(sw.hp,sw.maxHp||3);bar.position.y=1.04;g.add(bar);
}

const scnStone=new THREE.MeshStandardMaterial({color:0x7d776f,roughness:.95,flatShading:true});
const scnDarkStone=new THREE.MeshStandardMaterial({color:0x3a2a34,roughness:.8,emissive:0x2a0010,flatShading:true});
const scnGoldM=new THREE.MeshBasicMaterial({color:0xecc66a,toneMapped:false});
const scnRedM=new THREE.MeshBasicMaterial({color:0xff5a3a,toneMapped:false});
const scnGreenM=new THREE.MeshBasicMaterial({color:0x7dff8a,toneMapped:false});
function scnFig(key){const f=FIG[key]||ensureFig(key);if(!f.mesh){if(!f.wait.includes(decoReset))f.wait.push(decoReset);loadFig(key);return null;}return f;}
// t191: поворот к противнику при атаке (герой — цель поворота T.hdT, плавно догоняет; монстр — u.monT, догоняет в цикле декора)
faceHero=function(p,r,c){try{if(!S||p==null||p.r==null||r==null)return;const T=tokens.get(S.players.indexOf(p));if(!T)return;const [x,z]=cellXZ(r,c),dx=x-T.x,dz=z-T.z;if(Math.hypot(dx,dz)<.05)return;T.hdT=Math.atan2(dx,dz);if(T.hd==null)T.hd=T.hdT;}catch(e){}}
// t203: строка над фигуркой (пленник: «Мои раны не дают мне идти быстро!»). Только визуал, в состояние не пишется
const SAYS=[];
function sayTex(t){const W=640,H=170,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.font='700 40px sans-serif';const words=t.split(' '),lines=[''];words.forEach(w=>{const L=lines[lines.length-1];if(g.measureText((L?L+' ':'')+w).width>W-60&&L)lines.push(w);else lines[lines.length-1]=(L?L+' ':'')+w;});
  const lh=48,h=lines.length*lh+34,y0=(H-h)/2;g.fillStyle='rgba(24,16,8,.88)';g.strokeStyle='#e0b060';g.lineWidth=5;
  const rr=(x,y,w,hh,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+hh,r);g.arcTo(x+w,y+hh,x,y+hh,r);g.arcTo(x,y+hh,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();};
  rr(8,y0,W-16,h,26);g.fill();g.stroke();g.fillStyle='#ffe9c0';g.textAlign='center';g.textBaseline='middle';lines.forEach((L,i)=>g.fillText(L,W/2,y0+17+lh/2+i*lh));
  const tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;return tx;}
sayAt=function(r,c,t,ms){try{if(!B||r==null)return;const m=new THREE.SpriteMaterial({map:sayTex(t),transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const sp=new THREE.Sprite(m);sp.scale.set(2.3,.61,1);sp.renderOrder=999;const [x,z]=cellXZ(r,c);sp.position.set(x,1.3,z);SC.add(sp);SAYS.push({sp,t0:performance.now(),ms:ms||2600});activeUntil=performance.now()+400;}catch(e){}};
function sayTick(now){for(let i=SAYS.length-1;i>=0;i--){const s=SAYS[i],k=(now-s.t0)/s.ms;
  if(k>=1){SC.remove(s.sp);s.sp.material.map.dispose();s.sp.material.dispose();SAYS.splice(i,1);continue;}
  s.sp.position.y=1.3+k*.25;s.sp.material.opacity=k<.8?1:1-(k-.8)/.2;activeUntil=Math.max(activeUntil,now+120);}}
window.__says=()=>SAYS.length;
faceMon=function(r,c,r2,c2){try{if(!B||r==null||r2==null||(r===r2&&c===c2))return;const d=B.deco[r*N+c];if(!d||!d.g.userData.monW)return;const [x1,z1]=cellXZ(r,c),[x2,z2]=cellXZ(r2,c2);d.g.userData.monT=Math.atan2(x2-x1,z2-z1);B.monYaw.set(r*N+c,d.g.userData.monT);}catch(e){}}
const PRIS_FADE_MS=1000;   // = PRIS_FADE (scenario.js)
function scnPut(g,key,h,tint,yaw){const f=scnFig(key);if(!f)return null;const m=(tint?tintFig(f,tint):f.mesh).clone();m.scale.setScalar(h);m.position.y=-(f.minY??-.5)*h;
  const w=new THREE.Group();w.add(m);w.rotation.y=yaw||0;g.add(w);return w;}
// t169: геометрии объектов сценария — общие (кеш по размеру), чтобы при пересборке декора не копились в видеопамяти
const scnGeoC={};const scnGeo=(key,mk)=>scnGeoC[key]||(scnGeoC[key]=(()=>{const g=mk();g._shared=true;return g;})());
function scnRing(g,mat,rad){const rr=rad||.3,t=new THREE.Mesh(scnGeo('ring'+rr,()=>new THREE.TorusGeometry(rr,.022,8,36)),mat);t.rotation.x=Math.PI/2;t.position.y=.03;g.add(t);return t;}
function scnLabel(g,ch,col,y){const sp=glyphSprite(ch,col);sp.position.y=y;sp.scale.setScalar(.3);g.add(sp);return sp;}
// t180: каменная колонна у прохода в логово босса (этаж «Рычаги»)
function colModel(g){const sh=new THREE.Mesh(scnGeo('colShaft',()=>new THREE.CylinderGeometry(.2,.23,1.25,14)),scnStone);sh.position.y=.7;sh.castShadow=true;g.add(sh);
  const bs=new THREE.Mesh(scnGeo('colBase',()=>new THREE.BoxGeometry(.56,.14,.56)),scnStone);bs.position.y=.07;bs.castShadow=true;g.add(bs);
  const cp=new THREE.Mesh(scnGeo('colCap',()=>new THREE.BoxGeometry(.5,.12,.5)),scnStone);cp.position.y=1.38;cp.castShadow=true;g.add(cp);
  for(let i=0;i<3;i++){const rg=new THREE.Mesh(scnGeo('colRing',()=>new THREE.TorusGeometry(.215,.022,6,20)),ironMat);rg.rotation.x=Math.PI/2;rg.position.y=.35+i*.4;g.add(rg);}
  return g;}
function addScn(g,k,r,c){const o=k.so,yaw=hsh(r,c,91)*6.28;
  if(o.k==='column'){colModel(g);scnLabel(g,'⚙',o.up===0?'#7dff8a':'#ecc66a',1.75);return;}
  if(o.k==='lever'){const base=new THREE.Mesh(G_PLANK,ironMat);base.scale.set(.22,.06,.16);base.position.y=.03;g.add(base);
    const arm=new THREE.Group(),st=new THREE.Mesh(G_BAR,woodMat);st.scale.set(.35,1.6,.35);st.position.y=.16;arm.add(st);
    const knob=new THREE.Mesh(G_PEB,o.on?scnGreenM:scnRedM);knob.scale.setScalar(.045);knob.position.y=.33;arm.add(knob);
    arm.rotation.z=o.on?-.75:.75;arm.position.y=.05;g.add(arm);scnRing(g,o.on?scnGreenM:scnGoldM,.28);scnLabel(g,'⚙',o.on?'#7dff8a':'#ecc66a',.72);}
  else if(o.k==='altarpart')return;   // t191: три остальные клетки алтаря 2×2 — только пол, модель стоит на главной клетке
  else if(o.k==='altar'){   // t186: модели — золотой алтарь («Защита алтаря») и проклятый алтарь-столб («Уничтожение алтаря»); пока грузятся — прежний камень
    // t191: большой алтарь (o.big) занимает 2×2 клетки: главная клетка — левая верхняя, модель — в центре стыка (+.5,+.5), масштаб ALT_BIG
    const kk=o.big?ALT_BIG:1,GG=o.big?new THREE.Group():g;if(o.big){GG.position.set(.5,0,.5);g.add(GG);}
    const AK=o.good?ALTAR3.good:ALTAR3.dark,w=scnPut(GG,AK[0],AK[1]*kk,null,o.good?yaw:(yaw-yaw%(Math.PI/2)));
    if(!w){const b=new THREE.Mesh(G_PLANK,o.good?scnStone:scnDarkStone);b.scale.set(.42*kk,.26*kk,.3*kk);b.position.y=.13*kk;b.castShadow=true;GG.add(b);
      const top=new THREE.Mesh(G_PLANK,o.good?scnStone:scnDarkStone);top.scale.set(.5*kk,.05*kk,.38*kk);top.position.y=.285*kk;GG.add(top);}
    const fl=new THREE.PointLight(o.good?0x8fd0ff:0xff3a3a,.9*kk,1.8*kk,2);fl.position.y=.5*kk;GG.add(fl);
    const d=new THREE.Mesh(glowDisc,itemGlow);d.position.y=.015;d.scale.setScalar(kk);GG.add(d);
    scnLabel(GG,o.good?'✠':'⛧',o.good?'#8fd0ff':'#ff5a3a',AK[2]*kk+.22);const bar=hpBar(o.hp,o.hpMax);bar.position.y=AK[2]*kk;GG.add(bar);}
  else if(o.k==='prisoner'||o.k==='npc'){const w=scnPut(g,o.k==='npc'?'pathfinder':'gnome_warrior',o.k==='npc'?.62:.5,o.k==='npc'?0xb8d4ff:0x9a9aa6,yaw);
    if(o.k==='prisoner')g.userData.pris=1;   // t215: узник может стоять на одной клетке с героем — кадр разводит модели
    if(o.k==='prisoner'&&o.car&&w){g.userData.car=1;g.userData.carW=w;o.from=null;}   // t203: на плечах Берсерка — модель рисуется у него, кадр двигает её за фишкой
    if(o.k==='prisoner'&&o.from){const [fx,fz]=cellXZ(o.from[0],o.from[1]),[tx,tz]=cellXZ(r,c);if(w){w.position.set(fx-tx,0,fz-tz);w.rotation.y=Math.atan2(tx-fx,tz-fz);g.userData.slide={o:w,t0:performance.now()};}o.from=null;}   // t191: пленник идёт плавно и смотрит по ходу
    if(o.k==='prisoner'&&o.fade){const ms=[];if(w)w.traverse(q=>{if(q.isMesh){q.material=q.material.clone();q.material.transparent=true;q.material.depthWrite=false;ms.push(q.material);}});g.userData.fade={t0:performance.now(),ms};return;}   // t191: дошёл до точки — растворяется (без кольца, метки и полоски)
    if(o.k==='prisoner'&&!o.free){scnRing(g,ironMat,.2);const ch=new THREE.Mesh(scnGeo('chain',()=>new THREE.TorusGeometry(.08,.015,6,14)),ironMat);ch.position.set(.12,.08,0);g.add(ch);}
    else if(!o.car)scnRing(g,scnGoldM,.26);
    scnLabel(g,o.k==='npc'?'☥':'⛓',o.free||o.k==='npc'?'#ecc66a':'#c0c0c8',o.k==='npc'?1.0:.85);
    if(o.free||o.k==='npc'){const bar=hpBar(o.hp,o.hpMax);bar.position.y=o.k==='npc'?.82:.68;g.add(bar);}}
  else if(o.k==='circle'){scnRing(g,scnGoldM,.36);scnRing(g,scnGoldM,.24);const lt=new THREE.PointLight(0xffd27a,.8,1.6,2);lt.position.y=.3;g.add(lt);scnLabel(g,'◎','#ecc66a',.5);}
  else if(o.k==='cache'){if(!o.open){const w=scnPut(g,'mon_mimic',.42,o.hint?0xffe08a:null,yaw);if(o.hint){const d=new THREE.Mesh(glowDisc,itemGlow);d.position.y=.015;g.add(d);}}
    else pileOpen(g);scnLabel(g,o.open?'·':'?',o.hint?'#ffe08a':o.open?'#777':'#ecc66a',.7);}
  else if(o.k==='nest'){for(let q=0;q<6;q++){const m=new THREE.Mesh(G_PEB,pebMat);const a=q/6*6.28,rr=.13;m.scale.setScalar(.06);m.position.set(Math.cos(a)*rr,.04,Math.sin(a)*rr);g.add(m);}
    scnPut(g,'mon_spider',.38,0x6a8a4a,yaw);scnLabel(g,'❂','#b6ff7a',.7);const bar=hpBar(o.hp,o.hpMax);bar.position.y=.52;g.add(bar);}
  else if(o.k==='pedestal'){const b=new THREE.Mesh(G_BAR,scnStone);b.scale.set(1.6,1.4,1.6);b.position.y=.14;g.add(b);
    if(o.art){const w=scnPut(g,'it_stone',.32,0xffd27a,0);if(w){w.position.y=.3;g.userData.spin=w;}const d=new THREE.Mesh(glowDisc,itemGlow);d.position.y=.3;g.add(d);}
    scnLabel(g,'⚑',o.art?'#ffd27a':'#777',.85);}
  else if(o.k==='artifact'){const w=scnPut(g,'it_stone',.32,0xffd27a,0);if(w){w.position.y=.06;g.userData.spin=w;}const d=new THREE.Mesh(glowDisc,itemGlow);d.position.y=.015;g.add(d);scnLabel(g,'✦','#ffd27a',.6);}
  else if(o.k==='hole'){const h=new THREE.Mesh(scnGeo('hole',()=>new THREE.CircleGeometry(.24,24)),new THREE.MeshBasicMaterial({color:0x000000}));h.rotation.x=-Math.PI/2;h.position.y=.012;g.add(h);scnRing(g,scnStone,.25);scnLabel(g,'⇣','#8fd0ff',.5);}
  else if(o.k==='exit'){scnRing(g,new THREE.MeshBasicMaterial({color:0x8fd0ff,toneMapped:false}),.3);scnLabel(g,'⇡','#8fd0ff',.45);}
}
// t186: модели алтарей: [ключ модели, масштаб (самая длинная сторона), высота полоски здоровья]
const ALT_BIG=2.2;   // t191: масштаб модели алтаря 2×2 относительно одной клетки
const ALTAR3={good:['altar_good',.6,.72],dark:['altar_dark',.92,1.08]};
// t186: обстановка «Спуска»: клетка со скелетом на глыбе-клетке; у стен — шкаф, бочки, ящики, разбитая бочка, хлам.
// [ключ, масштаб, глубина модели вдоль стены (доля масштаба)]. Внутренняя грань стены — .33 от центра клетки.
const DECO3={cage:['deco_cage',.8],cab:['deco_cabinet',.8,.236],barrel:['deco_barrel',.34,.78],barrel2:['deco_barrel',.3,.78],crates:['deco_crates',.42,.71],brk:['deco_barrel_broken',.42,.8],junk:['deco_junk',.44,.98]};
const WALL_IN=.33,SIDE_V={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]},SIDE_YAW={U:0,D:Math.PI,L:Math.PI/2,R:-Math.PI/2};   // перед модели — +Z; спиной к стене
function addDecoT186(g,k,r,c){
  if(k.cage){const sp=DECO3.cage;scnPut(g,sp[0],sp[1],null,hsh(r,c,940)<.5?.3:-.4);return;}
  const w=k.wd;if(!w||!DECO3[w.k])return;const sp=DECO3[w.k],[vx,vz]=SIDE_V[w.s],yaw=SIDE_YAW[w.s];
  if(w.k==='cab'){const d=sp[1]*sp[2],o=scnPut(g,sp[0],sp[1],null,yaw);if(o)o.position.set(vx*(WALL_IN-d/2-.01),0,vz*(WALL_IN-d/2-.01));return;}
  // угол: к стене w.s и к той стене, у которой стоит клетка (край зала)
  const i=((r%RS)+RS)%RS,j=((c%RS)+RS)%RS,ux=vx||(j===0?-1:j===RS-1?1:0),uz=vz||(i===0?-1:i===RS-1?1:0);
  const put=(key,h,px,pz,ya)=>{const o=scnPut(g,key,h,null,ya);if(o)o.position.set(px,0,pz);return o;};
  const rr=sp[1]*sp[2]/2,ed=WALL_IN-rr-.02;
  if(w.k==='barrel'){put(sp[0],sp[1],ux*ed,uz*ed,hsh(r,c,941)*6.28);return;}
  if(w.k==='barrel2'){put(sp[0],sp[1],ux*ed,uz*ed,hsh(r,c,941)*6.28);
    const ax=vx?0:-ux,az=vz?0:-uz;put(sp[0],sp[1]*.9,ux*ed+(vx?0:1)*ax*rr*2.1,uz*ed+(vz?0:1)*az*rr*2.1,hsh(r,c,942)*6.28);return;}
  const along=hsh(r,c,943)-.5,px=vx?vx*ed:along*.3,pz=vz?vz*ed:along*.3;
  put(sp[0],sp[1],px,pz,yaw+(w.k==='crates'?Math.PI/2:0)+(hsh(r,c,944)-.5)*.3);   // ящики — длинной стороной вдоль стены
}
function pileOpen(g){const b=new THREE.Mesh(G_PLANK,woodDark);b.scale.set(.26,.08,.18);b.position.y=.04;g.add(b);}
function addTracks(g,r,c){for(let q=0;q<2;q++){const m=new THREE.Mesh(scnGeo('track',()=>new THREE.CircleGeometry(.05,10)),new THREE.MeshBasicMaterial({color:0x2a1206,transparent:true,opacity:.75,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.scale.y=1.6;m.position.set(q?.07:-.07,.013,q?.08:-.08);g.add(m);}
  const sp=glyphSprite('∴','#c87a4a');sp.position.set(.25,.25,.25);sp.scale.setScalar(.2);g.add(sp);}
// --- мусор на полу: камни, бочки, доски (место и набор постоянны для клетки, как декор в 2D)
const woodMat=new THREE.MeshStandardMaterial({color:0x6b4a2a,roughness:.85});
const woodDark=new THREE.MeshStandardMaterial({color:0x4a3220,roughness:.9});
const ironMat=new THREE.MeshStandardMaterial({color:0x2a2a2e,metalness:.6,roughness:.5});
const pebMat=new THREE.MeshStandardMaterial({color:0x6e6862,roughness:.95,flatShading:true});
const G_PEB=new THREE.DodecahedronGeometry(1,0),G_BAR=new THREE.CylinderGeometry(.085,.085,.2,12),G_BAND=new THREE.TorusGeometry(.087,.009,5,16),G_PLANK=new THREE.BoxGeometry(1,1,1);
[G_PEB,G_BAR,G_BAND,G_PLANK].forEach(g=>g._shared=true);
function addJunk(g,r,c){
  const v=hsh(r,c,70);
  const px=(hsh(r,c,73)<.5?-1:1)*(.12+hsh(r,c,76)*.08),pz=(hsh(r,c,74)<.5?-1:1)*(.12+hsh(r,c,77)*.08);
  const pile=(n,cx,cz,sp,big)=>{for(let q=0;q<n;q++){const m=new THREE.Mesh(G_PEB,pebMat),rr=(big?.035:.018)+hsh(r,c,200+q)*(big?.04:.02);
      m.scale.set(rr,rr*(.6+hsh(r,c,210+q)*.5),rr*(.8+hsh(r,c,220+q)*.4));m.position.set(cx+(hsh(r,c,230+q)-.5)*sp,rr*.5,cz+(hsh(r,c,240+q)-.5)*sp);
      m.rotation.set(q,hsh(r,c,250+q)*6,q*.7);const t=.75+hsh(r,c,260+q)*.4;m.material=pebMat;m.castShadow=big;g.add(m);}};
  if(v<.32){const kind=hsh(r,c,71);
    if(kind<.42)pile(3+Math.floor(hsh(r,c,72)*4),px,pz,.16,true);                       // куски камня
    else if(kind<.72){const n=2+Math.floor(hsh(r,c,78)*2),a0=hsh(r,c,79)*Math.PI;            // доски
      for(let q=0;q<n;q++){const m=new THREE.Mesh(G_PLANK,q%2?woodDark:woodMat);m.scale.set(.26+hsh(r,c,80+q)*.12,.014,.05);
        m.position.set(px+(hsh(r,c,84+q)-.5)*.08,.008+q*.012,pz+(hsh(r,c,88+q)-.5)*.08);m.rotation.set(0,a0+(hsh(r,c,92+q)-.5)*1.2,(hsh(r,c,96+q)-.5)*.12);m.castShadow=true;g.add(m);}}
    else{const b=new THREE.Group(),body=new THREE.Mesh(G_BAR,woodMat);body.castShadow=true;b.add(body);           // бочка: стоит или лежит
      for(const y of [-.065,.065]){const bd=new THREE.Mesh(G_BAND,ironMat);bd.rotation.x=Math.PI/2;bd.position.y=y;b.add(bd);}
      if(hsh(r,c,81)<.35){b.rotation.set(0,hsh(r,c,82)*6,Math.PI/2);b.position.set(px,.085,pz);}else{b.position.set(px,.1,pz);b.rotation.y=hsh(r,c,83)*6;}
      g.add(b);if(hsh(r,c,85)<.4){const b2=b.clone();b2.position.x+=.18*(px<0?1:-1);b2.rotation.y+=1;g.add(b2);}}}
  else if(v<.55)pile(2+Math.floor(hsh(r,c,72)*3),-px,-pz,.2,false);                      // мелкая каменная крошка
}

// t215: снег на верхушках внутренних стен и колонн — по одной «шапке» на блок стены, повторяет раскладку syncCell
let xmasWallM=null,xmasWallN=0;const xmasWallIdx=new Map();
function xmasWalls(){if(!XMAS()||!B)return;
  if(!xmasWallM||xmasWallM.parent!==B.g){if(xmasWallM&&xmasWallM.parent)xmasWallM.parent.remove(xmasWallM);
    xmasWallN=N*N*16;xmasWallM=new THREE.InstancedMesh(rimGeoShared(),xmasMat,xmasWallN);xmasWallM.frustumCulled=false;xmasWallM.castShadow=false;
    const z=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<xmasWallN;i++)xmasWallM.setMatrixAt(i,z);B.g.add(xmasWallM);xmasWallIdx.clear();}
  const hide=wi=>{dm.position.set(0,-99,0);dm.rotation.set(0,0,0);dm.scale.set(0,0,0);dm.updateMatrix();xmasWallM.setMatrixAt(wi,dm.matrix);};
  const put=(wi,px,pz,w,dd,f)=>{if(S.rules==='descent')f*=2.25;else f*=1.15;
    dm.position.set(px,TILE_Y+WALL_H*f+.025,pz);dm.rotation.set(0,0,0);dm.scale.set(w*1.08,.05,dd*1.08);dm.updateMatrix();xmasWallM.setMatrixAt(wi,dm.matrix);};
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const i=r*N+c,k=cell(r,c),[x,z]=cellXZ(r,c);
    const cage=k.block&&k.cage&&S.rules==='descent';
    const on=!(inRoom(r,c)||inChasm(r,c))&&k.rev&&!(k.block&&!cage);
    if(!on){for(let j=0;j<16;j++)hide(i*16+j);continue;}
    const ex=new Set(exitsOf(r,c,k)),a=.17,o=.5-a/2,mid=1-a*2;
    SLOTS.forEach(([sx,sz,d],j)=>{
      if(d==='c'){if(S.rules==='descent'&&ex.has(sz<0?'U':'D')&&ex.has(sx<0?'L':'R')){hide(i*16+j);return;}
        put(i*16+j,x+sx*o,z+sz*o,a*(1+hsh(r,c,110+j)*.12),a*(1+hsh(r,c,114+j)*.12),1.15+hsh(r,c,118+j)*.45);return;}
      const base=i*16+4+(j-4)*3;
      if(ex.has(d)){for(let q=0;q<3;q++)hide(base+q);return;}
      const ps=[0,1,2].map(q=>.6+hsh(r,c,130+j*3+q)),sum=ps[0]+ps[1]+ps[2],along=d==='U'||d==='D';let t=-mid/2;
      ps.forEach((pp,q)=>{const L=mid*pp/sum,cen=t+L/2;t+=L;const f=.8+hsh(r,c,150+j*3+q)*.6,th=a*(.88+hsh(r,c,170+j*3+q)*.3);
        if(along)put(base+q,x+cen,z+sz*o,L*.97,th,f);else put(base+q,x+sx*o,z+cen,th,L*.97,f);});});}
  xmasWallM.instanceMatrix.needsUpdate=true;}
window.__xmas3d=()=>({on:XMAS(),rim:!!(xmasRimM&&xmasRimM.parent),rimN:xmasRimM?xmasRimM.count:0,walls:!!(xmasWallM&&xmasWallM.parent)});

function syncDeco(r,c){
  const i=r*N+c,k=cell(r,c);if(k.block&&!(k.cage&&S.rules==='descent'))return;
  const thief=k.stash&&k.stash.kind==='kobold';
  if(!k.rev&&!thief){if(B.deco[i]){B.g.remove(B.deco[i].g);B.deco[i]=null;shadowDirty=true;}return;}   // вор ушёл с неоткрытой клетки
  const sig=decoSig(k);if((B.deco[i]||{}).sig===sig)return;
  if(B.deco[i])B.g.remove(B.deco[i].g);
  const g=new THREE.Group(),[x,z]=cellXZ(r,c);g.position.set(x,0,z);
  if(!k.rev)g.position.y=blockTopY(r,c);else if(S.rules==='descent'&&(k.cage||k.wd))addDecoT186(g,k,r,c);else addJunk(g,r,c);
  if((S.rules==='trophy'||S.rules==='descent')&&k.ev&&!k.visited&&!st0(k))addEvent(g,k,r,c);
  if(k.stairs)addStairs(g,k.ev==='boss',S.rules==='descent'&&typeof scnOpen==='function'&&!scnOpen());
  if(k.stairsHid&&k.rev&&S.rules==='descent'){const t=new THREE.Mesh(scnGeo('lairRing',()=>new THREE.TorusGeometry(.34,.03,6,4)),scnDarkStone);t.rotation.set(Math.PI/2,0,Math.PI/4);t.position.y=.02;g.add(t);   // t177: логово босса — здесь откроется лестница
    if(k.ev!=='boss'){const sp=glyphSprite('⇣','#9a8a70');sp.position.y=.3;sp.scale.setScalar(.26);sp.material.opacity=.7;sp.material.transparent=true;g.add(sp);}}
  if(k.so&&k.rev)addScn(g,k,r,c);   // t169: объекты сценария
  if(k.swall&&k.rev)addStoneWall(g,k.swall);   // t235: каменная стена Стража
  if(k.trk!=null&&k.rev&&S.scn&&S.scn.t-k.trk<4)addTracks(g,r,c);
  if(k.ev==='monster'&&(k.elit||k.tag==='elite')&&k.rev&&!k.visited){const sp=glyphSprite('★','#ffcf4a');sp.position.set(0,1.25,0);sp.scale.setScalar(.3);g.add(sp);}
  if(k.rev&&k.ev==='monster'&&!k.visited&&(k.mon===16||k.mon===17)){const sp=glyphSprite(k.mon===16?'🔥':'➶',k.mon===16?'#ffb060':'#d8e4ff');sp.position.set(-.24,1.05,0);sp.scale.setScalar(.34);g.add(sp);}   // t174: стрелки «Спуска» — значок над головой
  if(k.brn>0&&!(k.frz>0)&&k.rev&&(k.ev==='monster'||k.ev==='boss')){const sp=glyphSprite('🔥','#ffb060');sp.position.set(.22,k.ev==='boss'?1.6:1.15,0);sp.scale.setScalar(.42);g.add(sp);   // t174: поджог
    for(let q=0;q<5;q++){const fl=new THREE.Mesh(scnGeo('brnCone',()=>new THREE.ConeGeometry(.08,.36,7)),q%2?brnMat2:brnMat);const a=q/5*Math.PI*2+hsh(r,c,77);fl.position.set(Math.cos(a)*.34,.24,Math.sin(a)*.34);fl.scale.y=.7+.5*hsh(r,c,80+q);g.add(fl);}
    const ring=new THREE.Mesh(scnGeo('brnRing',()=>new THREE.TorusGeometry(.36,.035,6,28)),brnMat);ring.rotation.x=Math.PI/2;ring.position.y=.1;g.add(ring);}
  if(k.rev&&k.ev==='monster'&&k.acN>0&&k.acT>0){const sp=glyphSprite('☣','#9dff5a');sp.position.set(-.24,1.32,0);sp.scale.setScalar(.36);g.add(sp);}   // t203: кислота — штраф к атаке
  if(k.rev&&k.ev==='monster'&&k.oilSk){const sp=glyphSprite('🛢','#e0b060');sp.position.set(.24,1.32,0);sp.scale.setScalar(.36);g.add(sp);}   // t203: поскользнулся в масле
  if(k.stunT>0&&k.rev&&(k.ev==='monster'||k.ev==='boss')){const sp=glyphSprite('💫','#ffe27a');sp.position.set(.22,.85,0);sp.scale.setScalar(.46);g.add(sp);}   // t247: оглушён
  else if(k.iceFall&&!(k.frz>0)&&k.rev&&(k.ev==='monster'||k.ev==='boss')){const sp=glyphSprite('❄','#9ae8ff');sp.position.set(.22,.85,0);sp.scale.setScalar(.42);g.add(sp);}   // t235: упал на льду
  if(k.frz>0&&k.rev&&(k.ev==='monster'||k.ev==='boss')){const sp=glyphSprite('❄','#d8f2ff');sp.position.set(.22,k.ev==='boss'?1.6:1.15,0);sp.scale.setScalar(.42);g.add(sp);   // t171: «Ледяные оковы»
    const ice=new THREE.Mesh(scnGeo('frzRing',()=>new THREE.TorusGeometry(.36,.035,6,28)),frzMat);ice.rotation.x=Math.PI/2;ice.position.y=.1;g.add(ice);}
  if(k.rev&&S.rules==='descent'&&S.scn&&S.scn.id==='scout'&&Array.isArray(S.scn.scoutPlan)){
    const _R=Math.floor(r/RS),_C=Math.floor(c/RS),_rk=_R+','+_C;
    for(const _d of ['U','D','L','R']){
      const _dd={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]}[_d],nr=r+_dd[0],nc=c+_dd[1];
      if(!inB(nr,nc))continue;
      const nR=Math.floor(nr/RS),nC=Math.floor(nc/RS),nrk=nR+','+nC;
      if(nrk===_rk)continue;
      const isSpEdge=S.scn.scoutPlan.includes(nrk)&&!S.scn.scoutPlan.includes(_rk);
      const hasEx=(typeof roomAt==='function'&&roomAt(r,c)&&roomAt(r,c).exits&&roomAt(r,c).exits.has(_d))||k.locked===_d;
      if(isSpEdge&&hasEx){
        const bg=new THREE.Group();bg.position.set(_dd[1]*.48,0,_dd[0]*.48);if(_d==='L'||_d==='R')bg.rotation.y=Math.PI/2;
        const bMat=new THREE.MeshBasicMaterial({color:0x38bdf8,transparent:true,opacity:.85,toneMapped:false});
        const fTop=new THREE.Mesh(scnGeo('spTop',()=>new THREE.BoxGeometry(.76,.08,.12)),bMat);fTop.position.y=.86;bg.add(fTop);
        const fL=new THREE.Mesh(scnGeo('spSide',()=>new THREE.BoxGeometry(.08,.86,.12)),bMat);fL.position.set(-.34,.43,0);bg.add(fL);
        const fR=fL.clone();fR.position.x=.34;bg.add(fR);
        const fFl=new THREE.Mesh(scnGeo('spFl',()=>new THREE.PlaneGeometry(.76,.22)),new THREE.MeshBasicMaterial({color:0x2563eb,transparent:true,opacity:.55,side:THREE.DoubleSide,toneMapped:false}));fFl.rotation.x=-Math.PI/2;fFl.position.y=.025;bg.add(fFl);
        g.add(bg);
      }
    }
  }
  if(k.locked&&k.rev&&S.rules==='descent'){const dd={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]}[k.locked];if(dd){   // t237: запертая дверь — окованная железом дверь с золотым замком 🔒
    const lg=new THREE.Group();lg.position.set(dd[1]*.47,0,dd[0]*.47);lg.rotation.y=dd[0]?0:Math.PI/2;
    const panel=new THREE.Mesh(scnGeo('lkDoor',()=>new THREE.BoxGeometry(.64,.82,.08)),scnDarkStone);panel.position.y=.41;panel.castShadow=true;lg.add(panel);
    const lock=new THREE.Mesh(scnGeo('lkPlate',()=>new THREE.BoxGeometry(.18,.22,.11)),new THREE.MeshStandardMaterial({color:0xf2c94c,metalness:.7,roughness:.3}));lock.position.set(0,.42,0);lg.add(lock);
    const sp=glyphSprite('🔒','#ffe070');sp.position.set(0,.98,0);sp.scale.setScalar(.36);lg.add(sp);g.add(lg);}}
  if(k.jam&&k.rev&&S.rules==='descent'){const dd={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]}[k.jam];if(dd){   // t171: заклинившая дверь — доски крест-накрест и цепь
    const jg=new THREE.Group();jg.position.set(dd[1]*.47,0,dd[0]*.47);jg.rotation.y=dd[0]?0:Math.PI/2;
    for(const a of [.62,-.62]){const b=new THREE.Mesh(scnGeo('jamPlank',()=>new THREE.BoxGeometry(.62,.07,.035)),jamWood);b.position.y=.36;b.rotation.z=a;b.castShadow=true;jg.add(b);}
    const sp=glyphSprite('⛓','#ff9a5a');sp.position.set(0,.78,0);sp.scale.setScalar(.3);jg.add(sp);g.add(jg);}}
  if(k.ev==='merchP'&&k.rev&&(S.rules==='descent'||k.visited))addMerchant(g,r,c);
  if(k.visited&&k.ev){const sp=glyphSprite(GLYPH[k.ev]||'•',BAD[k.ev]?'#ff7a3d':k.ev==='bomb'?'#8fc4ff':'#ecc66a');sp.position.set(-.27,.32,-.27);g.add(sp);}
  const st=k.stash;
  if(st&&!FIG[st.kind==='kobold'?'kobold':'dead'].mesh)loadFig(st.kind==='kobold'?'kobold':'dead');
  if(st&&st.kind==='kobold'){
    if(FIG.kobold.mesh){const k=.62,w=new THREE.Group(),m=FIG.kobold.mesh.clone();m.scale.setScalar(k);m.position.y=.398*k+.005;w.add(m);
      g.add(w);g.userData.kob=w;   // кобольд с мешком; в кадре поворачивается лицом к игроку
      const lt=new THREE.PointLight(0xffd27a,.8,1.8,2);lt.position.set(0,.55,.15);g.add(lt);}   // фонарик вора — его видно в темноте, как в 2D
    else{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:KOB_TEX}));sp.scale.setScalar(.6);sp.position.y=.45;g.add(sp);}
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.3,.025,8,32),new THREE.MeshBasicMaterial({color:0xecc66a,toneMapped:false}));ring.rotation.x=Math.PI/2;ring.position.y=.04;g.add(ring);
    if(st.left!=null){const n=glyphSprite(String(st.left),'#ff7a3d');n.position.set(.28,.8,0);n.scale.setScalar(.28);g.add(n);}}
  else if(st&&FIG.dead.mesh){   // павший герой: мешок с золотом, череп и догорающий факел
    const k=.6,w=new THREE.Group(),m=FIG.dead.mesh.clone();m.scale.setScalar(k);m.position.y=.375*k+.005;w.add(m);
    const gl=new THREE.Sprite(glowMat);gl.scale.setScalar(.3);gl.position.set(-.44*k,.33*k+.375*k,-.11*k);w.add(gl);
    w.rotation.y=hsh(r,c,61)*Math.PI*2;g.add(w);
  }
  else if(st){const m=new THREE.Mesh(new THREE.BoxGeometry(.5,.04,.5),new THREE.MeshStandardMaterial({map:DEAD_TEX,roughness:.8,emissive:0x221100}));m.position.y=.03;m.castShadow=true;g.add(m);}
  if(st&&st.kind!=='kobold'){
    if(st.zombie){const zz=glyphSprite('☠','#7dff8a');zz.position.set(.22,.6,-.22);g.add(zz);}}
  if(k.scar==='lava'){const l=new THREE.Mesh(new THREE.CircleGeometry(.24,24),new THREE.MeshBasicMaterial({color:0xff7a20,toneMapped:false}));l.rotation.x=-Math.PI/2;l.position.set(.2,.012,.2);g.add(l);}
  else if(k.scar==='hole'){const h=new THREE.Mesh(new THREE.CircleGeometry(.2,24),new THREE.MeshBasicMaterial({color:0x000000}));h.rotation.x=-Math.PI/2;h.scale.y=.6;h.position.set(.2,.012,.22);g.add(h);}
  else if(k.scar){const sm=new THREE.MeshStandardMaterial({color:0x8d97a8,roughness:.9});[[.16,.22,.09],[.32,.16,.07],[.28,.34,.06]].forEach(([a,b,rr])=>{const s2=new THREE.Mesh(new THREE.DodecahedronGeometry(rr),sm);s2.position.set(a,rr,b);s2.castShadow=true;g.add(s2);});}
  if(!g.userData.kob&&!g.userData.face&&!g.userData.spin&&!g.userData.slide)freeze(g);B.g.add(g);B.deco[i]={g,sig};shadowDirty=true;
}
// --- белые стрелки «>» у края открытой плитки: выход ведёт в ещё не открытую клетку (как в 2D)
const arrGeo=(()=>{const w=.14,sh=new THREE.Shape();sh.moveTo(w,0);sh.lineTo(-.6*w,.95*w);sh.lineTo(-.15*w,0);sh.lineTo(-.6*w,-.95*w);sh.closePath();
  const g=new THREE.ShapeGeometry(sh);g.rotateX(-Math.PI/2);g._shared=true;return g;})();
const arrMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,toneMapped:false,depthWrite:false});
const arrShMat=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.6,depthWrite:false});
const ADIR={U:[-1,0],D:[1,0],L:[0,-1],R:[0,1]};
let arrSig='',arrT=0;
const glowTopTex=(()=>{const k=128,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');
  for(let i=0;i<12;i++){g.strokeStyle=`rgba(90,255,140,${(.42*(1-i/12)**2.4).toFixed(3)})`;g.lineWidth=2;g.strokeRect(1+i*2,1+i*2,k-2-i*4,k-2-i*4);}
  g.fillStyle='rgba(90,255,140,.025)';g.fillRect(0,0,k,k);return new THREE.CanvasTexture(c);})();
const glowTopMat=new THREE.MeshBasicMaterial({map:glowTopTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
const glowSideMat=new THREE.MeshBasicMaterial({color:0x3dff7a,transparent:true,opacity:.18,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
const glowBossTopTex=(()=>{const k=128,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');
  for(let i=0;i<12;i++){g.strokeStyle=`rgba(255,60,60,${(.52*(1-i/12)**2.2).toFixed(3)})`;g.lineWidth=2;g.strokeRect(1+i*2,1+i*2,k-2-i*4,k-2-i*4);}
  g.fillStyle='rgba(255,50,50,.05)';g.fillRect(0,0,k,k);return new THREE.CanvasTexture(c);})();
const glowBossTopMat=new THREE.MeshBasicMaterial({map:glowBossTopTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
const glowBossSideMat=new THREE.MeshBasicMaterial({color:0xff2a2a,transparent:true,opacity:.26,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
function isBossGateCell(r,c){
  if(!S||S.rules!=='descent')return false;
  const R=Math.floor(r/RS),Cc=Math.floor(c/RS);
  if(typeof isLevF==='function'&&isLevF(R,Cc)&&!S.exitOpen)return true;
  if(S.stairs&&!S.exitOpen&&Math.floor(S.stairs[0]/RS)===R&&Math.floor(S.stairs[1]/RS)===Cc)return true;
  for(let i=0;i<RS;i++)for(let j=0;j<RS;j++){const rr=R*RS+i,cc=Cc*RS+j;if(inB(rr,cc)&&cell(rr,cc).ev==='boss')return true;}
  return false;
}
const glowTopGeo=new THREE.PlaneGeometry(ROCK_W*1.02,ROCK_W*1.02);glowTopGeo.rotateX(-Math.PI/2);glowTopGeo._shared=true;
const glowBoxGeo=new THREE.BoxGeometry(ROCK_W*1.06,1,ROCK_W*1.06);glowBoxGeo._shared=true;
const blockTopY=(r,c)=>ROCK_H*(.7+hsh(r,c,21)*.75)-.04;
function syncArrows(now){
  if(now-arrT<250)return;arrT=now;
  if(!B.arr){const n=N*N*4;B.arr=[new THREE.InstancedMesh(arrGeo,arrShMat,n),new THREE.InstancedMesh(arrGeo,arrMat,n)];B.arr.forEach(m=>{m.frustumCulled=false;m.renderOrder=2;B.g.add(m);});arrSig='';}
  const list=[];
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const k=cell(r,c);if(!k.rev||!walkable(r,c)||inRoom(r,c))continue;
    liveArrows(r,c,k).forEach(d=>{const [dr,dc]=ADIR[d]||[0,0],nr=r+dr,nc=c+dc;if(!walkable(nr,nc)||cell(nr,nc).rev||inRoom(nr,nc))return;list.push([r,c,dr,dc]);});}
  const sig=list.join(';')+'|'+(S&&S.exitOpen?1:0)+'|'+(S&&S.bossUp?1:0);if(sig===arrSig)return;arrSig=sig;
  // клетки, куда можно шагнуть с открытых плиток, — светятся зелёным (а переход в комнату с боссом — красным, t234)
  if(!B.glow){const n=N*N;B.glow=[new THREE.InstancedMesh(glowTopGeo,glowTopMat,n),new THREE.InstancedMesh(glowBoxGeo,glowSideMat,n)];B.glow.forEach(m=>{m.frustumCulled=false;m.renderOrder=3;B.g.add(m);});}
  if(!B.glowBoss){const n=N*N;B.glowBoss=[new THREE.InstancedMesh(glowTopGeo,glowBossTopMat,n),new THREE.InstancedMesh(glowBoxGeo,glowBossSideMat,n)];B.glowBoss.forEach(m=>{m.frustumCulled=false;m.renderOrder=3;B.g.add(m);});}
  const seen=new Set(),tg=[],tb=[];list.forEach(([r,c,dr,dc])=>{const nr=r+dr,nc=c+dc,k2=nr*N+nc;if(!seen.has(k2)){seen.add(k2);(isBossGateCell(nr,nc)?tb:tg).push([nr,nc]);}});
  const putGlow=(pair,arr)=>{pair[0].count=pair[1].count=arr.length;arr.forEach(([r,c],j)=>{const [x,z]=cellXZ(r,c),h=blockTopY(r,c);dm.rotation.set(0,0,0);
    dm.position.set(x,h+.006,z);dm.scale.set(1,1,1);dm.updateMatrix();pair[0].setMatrixAt(j,dm.matrix);
    dm.position.set(x,(h-.04)/2,z);dm.scale.set(1,h+.06,1);dm.updateMatrix();pair[1].setMatrixAt(j,dm.matrix);});
    pair.forEach(m=>m.instanceMatrix.needsUpdate=true);};
  putGlow(B.glow,tg);putGlow(B.glowBoss,tb);
  const [sm,am]=B.arr;sm.count=am.count=list.length;
  list.forEach(([r,c,dr,dc],j)=>{const [x,z]=cellXZ(r,c),a=Math.atan2(-dr,dc);
    dm.rotation.set(0,a,0);dm.scale.set(1,1,1);
    dm.position.set(x+dc*.38+.012,.02,z+dr*.38+.018);dm.updateMatrix();sm.setMatrixAt(j,dm.matrix);
    dm.position.set(x+dc*.38,.025,z+dr*.38);dm.updateMatrix();am.setMatrixAt(j,dm.matrix);});
  sm.instanceMatrix.needsUpdate=am.instanceMatrix.needsUpdate=true;
}
// пул света для настенных факелов: горят ближайшие к камере
const TL_POOL=[];for(let i=0;i<8;i++){const l=new THREE.PointLight(0xff8a2c,0,2.2,1.6);SC.add(l);TL_POOL.push(l);}

// огонь пробуждения
// t203: лужи Алхимика — масло (тёмное, полупрозрачное), кислота (зелёная), горящее масло (оранжевое + языки пламени)
let pudSig=null,pudG=null;const pudFl=[];
const ritMat=new THREE.MeshBasicMaterial({color:0xc890ff,transparent:true,opacity:.85,toneMapped:false});   // t203: круг ритуала снятия проклятия
const pudMat={oil:new THREE.MeshBasicMaterial({color:0x3a2608,transparent:true,opacity:.66,depthWrite:false}),acid:new THREE.MeshBasicMaterial({color:0x86ff3c,transparent:true,opacity:.42,depthWrite:false,toneMapped:false}),
  ice:new THREE.MeshBasicMaterial({color:0x7fdfff,transparent:true,opacity:.62,depthWrite:false,toneMapped:false}),iceSheen:new THREE.MeshBasicMaterial({color:0xe8fbff,transparent:true,opacity:.36,depthWrite:false,toneMapped:false}),
  fire:new THREE.MeshBasicMaterial({color:0xff6a1a,transparent:true,opacity:.6,depthWrite:false,toneMapped:false}),sheen:new THREE.MeshBasicMaterial({color:0xd8b070,transparent:true,opacity:.18,depthWrite:false})};
function syncPud(t,now){const L=(S&&S.rules==='descent'&&S.pud)||[];const sig=JSON.stringify(L.map(u=>[u.k,u.fire>0?1:0,u.cells]));
  if(sig!==pudSig){pudSig=sig;if(pudG){SC.remove(pudG);pudG.traverse(o=>{if(o.geometry&&o.userData.own)o.geometry.dispose();});}pudG=new THREE.Group();pudFl.length=0;
    const disc=scnGeo('pudDisc',()=>new THREE.CircleGeometry(.5,22)),cone=scnGeo('brnCone',()=>new THREE.ConeGeometry(.08,.36,7));
    L.forEach((u,ui)=>u.cells.forEach(([r,c],j)=>{const [x,z]=cellXZ(r,c),h=hsh(r,c,301+ui);
      const m=new THREE.Mesh(disc,u.fire>0?pudMat.fire:pudMat[u.k]);m.rotation.x=-Math.PI/2;m.position.set(x+(h-.5)*.08,.078+ui*.001,z+(hsh(r,c,302)-.5)*.08);m.scale.set(1.02+h*.12,.96+hsh(r,c,303)*.14,1);m.renderOrder=2;pudG.add(m);
      if(u.k==='oil'&&!(u.fire>0)){const s2=new THREE.Mesh(disc,pudMat.sheen);s2.rotation.x=-Math.PI/2;s2.position.set(x+.12,.082,z-.1);s2.scale.setScalar(.35);pudG.add(s2);}
      if(u.k==='ice'){const s2=new THREE.Mesh(disc,pudMat.iceSheen);s2.rotation.x=-Math.PI/2;s2.position.set(x+.1,.083,z-.08);s2.scale.setScalar(.42);pudG.add(s2);}
      if(u.fire>0)for(let q=0;q<3;q++){const f=new THREE.Mesh(cone,q%2?brnMat2:brnMat);const a=q/3*Math.PI*2+h*6;f.position.set(x+Math.cos(a)*.22,.2,z+Math.sin(a)*.22);f.userData.ph=h*9+q;pudG.add(f);pudFl.push(f);}}));
    SC.add(pudG);}
  if(pudFl.length){pudFl.forEach(f=>{f.scale.y=.65+.45*Math.abs(Math.sin(t*9+f.userData.ph));});activeUntil=Math.max(activeUntil,now+120);}}
// t203: клетки, куда можно бросить бутыль / перейти «Скрытым перемещением» — подсветка на время прицеливания
const aimCellGeo=new THREE.PlaneGeometry(.88,.88);aimCellGeo.rotateX(-Math.PI/2);const aimCellMats={oil:new THREE.MeshBasicMaterial({color:0xe0b060,transparent:true,opacity:.22,depthWrite:false,toneMapped:false}),
  acid:new THREE.MeshBasicMaterial({color:0x9dff5a,transparent:true,opacity:.2,depthWrite:false,toneMapped:false}),sneak:new THREE.MeshBasicMaterial({color:0x7fc8ff,transparent:true,opacity:.38,depthWrite:false,toneMapped:false}),wall:new THREE.MeshBasicMaterial({color:0xffd060,transparent:true,opacity:.6,depthWrite:false,depthTest:false,toneMapped:false})};
const aimCells=[];let aimCellsFor=null;
function syncAimCells(){const A=typeof AIM!=='undefined'?AIM:null;const on=!!(A&&A.cells&&S&&S.rules==='descent');
  if(!on){if(aimCellsFor){aimCellsFor=null;aimCells.forEach(m=>m.visible=false);}return;}
  if(aimCellsFor===A)return;aimCellsFor=A;let L=[];try{L=spellTargets(P(),A.pot);}catch(e){}const mat=aimCellMats[A.pot||A.k]||aimCellMats.sneak;
  while(aimCells.length<L.length){const m=new THREE.Mesh(aimCellGeo,mat);m.renderOrder=3;m.visible=false;SC.add(m);aimCells.push(m);}
  aimCells.forEach((m,i)=>{const q=L[i];m.visible=!!q;if(q){const [x,z]=cellXZ(q.r,q.c);m.material=mat;m.renderOrder=A.pot==='wall'?20:3;m.position.set(x,A.pot==='wall'?.09:.072,z);}});}
// t308: единый предпросмотр области AoE на 3D-доске (тап на телефоне + hover на ПК до фиксации, до 16 клеток)
const pudPrevMat={
  oil:new THREE.MeshBasicMaterial({color:0xffcf55,transparent:true,opacity:.56,depthWrite:false,toneMapped:false}),
  acid:new THREE.MeshBasicMaterial({color:0x9dff52,transparent:true,opacity:.56,depthWrite:false,toneMapped:false}),
  heal:new THREE.MeshBasicMaterial({color:0x52ff9d,transparent:true,opacity:.54,depthWrite:false,toneMapped:false}),
  ice:new THREE.MeshBasicMaterial({color:0x78dcff,transparent:true,opacity:.56,depthWrite:false,toneMapped:false}),
  atk:new THREE.MeshBasicMaterial({color:0xff9838,transparent:true,opacity:.56,depthWrite:false,toneMapped:false}),
  foe:new THREE.MeshBasicMaterial({color:0xff3b30,transparent:true,opacity:.72,depthWrite:false,toneMapped:false}),
  allyWarn:new THREE.MeshBasicMaterial({color:0xffe042,transparent:true,opacity:.72,depthWrite:false,toneMapped:false})
};
const aoeRingGeo=new THREE.RingGeometry(.31,.45,24);aoeRingGeo.rotateX(-Math.PI/2);
const pudPrev=[],aoeRings=[];let pudHov=null,aoeLastCells=[];
for(let i=0;i<16;i++){
  const m=new THREE.Mesh(aimCellGeo,pudPrevMat.atk);m.visible=false;m.renderOrder=5;m.position.y=.082;SC.add(m);pudPrev.push(m);
  const g=new THREE.Mesh(aoeRingGeo,pudPrevMat.foe);g.visible=false;g.renderOrder=6;g.position.y=.088;SC.add(g);aoeRings.push(g);
}
function aoeMatOf(info){
  if(!info)return pudPrevMat.atk;
  if(info.friendly)return pudPrevMat.heal;
  if(info.kind==='oil')return pudPrevMat.oil;
  if(info.kind==='acid')return pudPrevMat.acid;
  if(info.kind==='seer_spikes')return pudPrevMat.ice;
  return pudPrevMat.atk;
}
function pudPrevSync(){
  const A=typeof AIM!=='undefined'?AIM:null;
  let info=null;
  if(A&&S&&!S.over&&S.rules==='descent'&&typeof isAoeAim==='function'&&isAoeAim(A)&&typeof aoePreviewInfo==='function'){
    try{
      if(A.preview){info=aoePreviewInfo(A,A.preview.r,A.preview.c);}
      else if(pudHov){
        const p=P();
        const valid=A.cells?spellTargets(p,A.pot).some(t=>t.r===pudHov[0]&&t.c===pudHov[1]):A.list.some(t=>t.r===pudHov[0]&&t.c===pudHov[1]);
        if(valid)info=aoePreviewInfo(A,pudHov[0],pudHov[1]);
      }
    }catch(e){}
  }
  const L=(info&&info.cells)||[];
  aoeLastCells=L.map(q=>[q[0],q[1]]);
  const baseMat=aoeMatOf(info);
  const foeSet=new Set(((info&&info.foes)||[]).map(q=>q[0]+','+q[1]));
  const allySet=new Set(((info&&info.allies)||[]).map(q=>q[0]+','+q[1]));
  pudPrev.forEach((m,i)=>{
    const q=L[i],g=aoeRings[i];
    m.visible=!!q;
    if(!q){g.visible=false;return;}
    const [x,z]=cellXZ(q[0],q[1]),key=q[0]+','+q[1];
    const hasFoe=foeSet.has(key),hasAlly=allySet.has(key);
    m.material=(hasFoe&&!info.friendly)?pudPrevMat.foe:(hasAlly&&info.warnAlly)?pudPrevMat.allyWarn:baseMat;
    m.position.set(x,.082,z);
    const ringOn=info.friendly?hasAlly:(hasFoe||(hasAlly&&info.warnAlly));
    g.visible=ringOn;
    if(ringOn){g.material=info.friendly?pudPrevMat.heal:(hasAlly&&info.warnAlly)?pudPrevMat.allyWarn:pudPrevMat.foe;g.position.set(x,.09,z);}
  });
}
cv.addEventListener('pointermove',e=>{if(e.pointerType&&e.pointerType!=='mouse')return;const A=typeof AIM!=='undefined'?AIM:null;if(!A||A.preview||!(typeof isAoeAim==='function'&&isAoeAim(A))){if(pudHov){pudHov=null;pudPrevSync();}return;}
  const b=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:-(e.clientY-b.top)/b.height*2+1},cam);
  if(!ray.ray.intersectPlane(plane,hit))return;const c=Math.round(hit.x)+C,r=Math.round(hit.z)+C;pudHov=inB(r,c)?[r,c]:null;pudPrevSync();activeUntil=performance.now()+200;});
cv.addEventListener('pointerleave',()=>{pudHov=null;pudPrevSync();});
window.__pudPrev=()=>pudPrev.filter(m=>m.visible).length;
window.__aoePrev=()=>({count:pudPrev.filter(m=>m.visible).length,rings:aoeRings.filter(m=>m.visible).length,cells:aoeLastCells.slice()});
// t203: «Скрытое перемещение» — дымка на старой и новой клетке, фишка переносится сразу (без скольжения)
window.sneakFx=function(i,r0,c0,r1,c1){if(!S)return;const T=tokens.get(i);if(T)T.x=null;const t0=performance.now(),T_=650,ps=[];
  for(const [r,c] of [[r0,c0],[r1,c1]]){const [x,z]=cellXZ(r,c);const m=new THREE.Mesh(scnGeo('snkRing',()=>new THREE.RingGeometry(.15,.42,28)),new THREE.MeshBasicMaterial({color:0x9fd4ff,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
    m.rotation.x=-Math.PI/2;m.position.set(x,.1,z);SC.add(m);ps.push(m);}
  const st=()=>{const k=Math.min(1,(performance.now()-t0)/T_);ps.forEach(m=>{m.scale.setScalar(1+k*1.6);m.material.opacity=.8*(1-k);});activeUntil=performance.now()+120;
    if(k<1)requestAnimationFrame(st);else ps.forEach(m=>{SC.remove(m);m.material.dispose();});};st();};
window.__aimCells=()=>aimCells.filter(m=>m.visible).length;
window.__pud=()=>({sig:pudSig,meshes:pudG?pudG.children.length:0,flames:pudFl.length});
function syncFire(){
  const f=S.awake?S.fire:-1;if(f===B.fireN)return;B.fireN=f;B.burnCells=[];let fk=0;   // язычков ровно столько, сколько горящих клеток
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const i=r*N+c;
    if(f>=0&&!inRoom(r,c)&&!inChasm(r,c)&&ring(r,c)<=f){const [x,z]=cellXZ(r,c);
      dm.rotation.set(0,0,0);dm.scale.set(1,1,1);
      dm.position.set(x+(hsh(r,c,31)-.5)*.5,.2,z+(hsh(r,c,32)-.5)*.5);dm.updateMatrix();B.flames[0].setMatrixAt(fk,dm.matrix);
      dm.position.set(x+(hsh(r,c,33)-.5)*.5,.13,z+(hsh(r,c,34)-.5)*.5);dm.updateMatrix();B.flames[1].setMatrixAt(fk++,dm.matrix);
      B.cache[i]=B.cache[i]+'?';B.burnCells.push([r,c]);   // перекрасить плиту в огненный тон
    }}
  B.flames.forEach(m=>{m.count=fk;m.visible=fk>0;});
  B.flames.forEach(m=>m.instanceMatrix.needsUpdate=true);
}

// --- 3D-фигурки героев (glTF). Пока загружаются — стоит обычный портрет
const FIG={
           archer:{url:'models/hero_archer',torch:[0.284,0.415,0.109],mesh:null,wait:[]},
           sorcerer:{url:'models/hero_sorcerer',torch:[0.295,0.407,0.143],mesh:null,wait:[]},
           snow_vedmak:{url:'models/hero_snow_vedmak',torch:[0.205,0.422,0.152],mesh:null,wait:[]},
           guardian:{url:'models/hero_guardian',torch:[0.33,0.39,0.149],mesh:null,wait:[]},
           alchemist:{url:'models/hero_alchemist',torch:[0.299,0.358,0.191],mesh:null,wait:[]},
           pathfinder:{url:'models/hero_pathfinder',torch:[-0.103,0.42,0.261],mesh:null,wait:[]},
           gnome_warrior:{url:'models/hero_gnome_warrior',torch:[-0.34,0.411,0.135],mesh:null,wait:[]},
           orc_veteran:{url:'models/hero_orc_veteran',torch:[-0.343,0.305,0.135],mesh:null,wait:[]},
           dragon:{url:'models/sleepy_dragon',mesh:null,wait:[]},
           wake:{url:'models/wakeup_dragon',mesh:null,wait:[]},
           arch_whole:{key:'arch_whole',url:'models/arch_whole',v:'t225',mesh:null,wait:[]},arch_half:{key:'arch_half',url:'models/arch_half',v:'t225',mesh:null,wait:[]},arch_low:{key:'arch_low',url:'models/arch_low',v:'t225',mesh:null,wait:[]},
           dead:{url:'models/dead_hero',mesh:null,wait:[()=>{if(B)B.deco.forEach(d=>{if(d)d.sig='';});}]},
           merchP:{url:'models/merch_mushroom',mesh:null,wait:[decoReset]},   // Мухомор-зельевар (грибной торговец зельями)
           kobold:{url:'models/kobold',mesh:null,wait:[()=>{if(B)B.deco.forEach(d=>{if(d)d.sig='';});}]},
           eye:{url:'models/hunter_eye',mesh:null,wait:[]},hound:{url:'models/hunter_hound',mesh:null,wait:[]},reaper:{url:'models/hunter_reaper',mesh:null,wait:[]}};
// размеры моделей охотников: масштаб, высота центра над подставкой, парит ли
const HFIG={reaper:{k:.9,y:.477},eye:{k:.62,y:.477+.35,fly:1},hound:{k:.95,y:.236}};
// t121: все модели героев нормированы на высоту 1, поэтому гном и алхимик были вровень с орком. Относительный рост (орк = 1):
// гном — коротышка (75%), алхимик — обычный человек, чуть ниже орка (90%). Остальные герои без изменений.
const HERO_K={gnome_warrior:.75,alchemist:.9};
const heroK=k=>HERO_K[k]||1;
const FIG_S=.73;   // масштаб; torch — пламя факела в руке (в координатах модели)   // масштаб и пламя факела в руке (в координатах модели)
// модель — простой JSON с массивами вершин (base64) и отдельная JPG-текстура:
// так она грузится и в артефакте, где запросы к data:/blob: адресам запрещены
const b64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer;};
// модели грузятся по мере надобности: loadFig(ключ) — один раз, дальше берётся готовая
function loadFig(key){const f=FIG[key];if(!f)return Promise.resolve();if(f.p)return f.p;
  f.p=fetch(f.url+'.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}).then(d=>new Promise(res=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(b64(d.pos)),3));
  g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(b64(d.nrm)),3));
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(b64(d.uv)),2));
  const ib=b64(d.idx);g.setIndex(new THREE.BufferAttribute(d.idxType==='u16'?new Uint16Array(ib):d.idxType==='u8'?new Uint8Array(ib):new Uint32Array(ib),1));
  g.computeBoundingBox();f.minY=g.boundingBox.min.y;
  const done=()=>{const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:t,roughness:.85,metalness:0}));m.castShadow=m.receiveShadow=true;
    f.mesh=new THREE.Group();f.mesh.add(m);f.wait.splice(0).forEach(cb=>cb());res();};
  const t=TL.load(f.url+'.jpg'+(f.v?'?v='+f.v:''),done,undefined,done);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;t.flipY=false;   // готова, когда пришла и текстура
  })).catch(e=>{console.warn('3D-фигурка не загрузилась',f.url,e);});
  return f.p;}
const HERO_FIG=['guardian','archer','sorcerer','snow_vedmak','alchemist','pathfinder','gnome_warrior','orc_veteran'];   // фигурки по портрету = по классу: Страж, Лучница, Чародейка, Ведунья, Алхимик, Следопыт, Воин, Берсерк
const heroKind=p=>HERO_FIG[(p.portrait??0)%8];
// после старта партии — фоном, по одной: павший, проснувшийся дракон, охотники (только в режиме охоты), кобольд
function bgLoad(){const q=['dead','wake',...(S&&S.rules==='hunt'?['hound','eye','reaper']:[]),'kobold'];
  const next=()=>{const k=q.shift();if(!k)return;loadFig(k).then(()=>setTimeout(next,300));};setTimeout(next,1500);}
function attachFigure(T,kind){const f=FIG[kind];if(!f)return;loadFig(kind);
  const go=()=>{const FS=FIG_S*heroK(kind);const m=f.mesh.clone();m.scale.setScalar(FS);m.position.y=.5*FS+.0132;   // ступни на одной и той же высоте у всех (как было у орка)
      // фигурка стоит прямо на плитке: лишняя подставка и ободок убраны
    if(T.base){T.g.remove(T.base);T.base.geometry.dispose();T.base.material.dispose();T.base=null;}if(T.rim){T.g.remove(T.rim);T.rim.geometry.dispose();T.rim.material.dispose();T.rim=null;}   // t135: и освобождаем
    const fig=new THREE.Group();fig.add(m);T.g.add(fig);T.fig=fig;
    T.torch.visible=false;                                   // у фигурки свой факел в руке
    const tp=new THREE.Vector3(...f.torch).multiplyScalar(FS);tp.y+=m.position.y;
    const gl=new THREE.Sprite(glowMat);gl.scale.setScalar(.45);gl.position.copy(tp);fig.add(gl);T.fo=gl;T.foBase=.45;
    T.lt.position.copy(tp);T.lt.position.y+=.08;fig.add(T.lt);
    T.stand.scale.setScalar(.5);T.stand.position.y=1.16-(FIG_S-FS);   // портрет — маленький, над головой, выше фигурки
    const sh=new THREE.Shape();sh.moveTo(-.13,-.33);sh.lineTo(.13,-.33);sh.lineTo(0,-.55);sh.closePath();   // треугольник вниз — указывает на героя
    const ar=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshBasicMaterial({color:T.colr,toneMapped:false}));ar.position.z=.004;T.stand.add(ar);T.ptr=ar;};
  if(f.mesh)go();else f.wait.push(go);}
// --- многогранник-кубик с цифрами на гранях: d4 (тетраэдр) или d20 (икосаэдр)
const DICE_LOOK={d20:{bg:'#7a1f2b',fg:'#ffe2a0',edge:0xffcf6a,metal:.3},d4:{bg:'#e2b04a',fg:'#2a1d05',edge:0x8c6522,metal:.45}};
function numTex(n,look,big){const k=128,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d');
  g.fillStyle=look.bg;g.fillRect(0,0,k,k);g.fillStyle=look.fg;g.font=`800 ${big?60:n>9?46:54}px 'Alegreya Sans',sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(n,k/2,k*.6);
  if(n===6||n===9){g.fillRect(k*.36,k*.82,k*.28,5);}const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;return t;}
function makePoly(kind){const look=DICE_LOOK[kind],src=kind==='d4'?new THREE.TetrahedronGeometry(1.15,0):new THREE.IcosahedronGeometry(1,0);
  const base=src.toNonIndexed(),pos=base.attributes.position,n=pos.count/3,grp=new THREE.Group(),faces=[];
  for(let f=0;f<n;f++){const a=new THREE.Vector3().fromBufferAttribute(pos,f*3),b=new THREE.Vector3().fromBufferAttribute(pos,f*3+1),c=new THREE.Vector3().fromBufferAttribute(pos,f*3+2);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray()],3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute([.05,.12,.95,.12,.5,.95],2));g.computeVertexNormals();
    grp.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:numTex(f+1,look,kind==='d4'),roughness:.35,metalness:look.metal,flatShading:true})));
    // ориентация, при которой грань с цифрой f+1 смотрит на зрителя и цифра стоит прямо
    const nrm=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a)).normalize();
    const up=new THREE.Vector3().subVectors(c,a.clone().add(b).multiplyScalar(.5));up.addScaledVector(nrm,-up.dot(nrm)).normalize();
    const rt=new THREE.Vector3().crossVectors(up,nrm);faces.push(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt,up,nrm)).invert());}
  grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(src.clone().scale(1.005,1.005,1.005)),new THREE.LineBasicMaterial({color:look.edge})));
  return {grp,faces};}

// --- 3D-кубики броска: d4 в окне хода и d20 в проверках — вместо плоских картинок
// Несколько кубиков сразу (у крысюка и в схватке героев их два): один общий рендерер рисует каждый кубик
// по очереди и копирует картинку в его собственный холст. Если WebGL нет — остаются плоские 2D-кубики.
const dice3d=(()=>{let R3=null,sc,cam3,cvs,dice={},slots=[],rs=0;
  const css=`body.three .rp-die::before,body.three .rp-die::after{display:none}body.three .rp-die>b,body.three .rp-die>small{visibility:hidden}
    body.three .rp-die.rolling,body.three .rollcard.ready .rp-die,body.three .rollpop.done .rp-die,body.three .tdice .rp-die.rolling{animation:none}
    body.three .die.d3{background:none!important;color:transparent!important;text-shadow:none!important;position:relative;animation:none!important}
    .dice3d{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:2}`;
  function init(){if(R3)return true;try{const s2=document.createElement('style');s2.textContent=css;document.head.appendChild(s2);
      cvs=document.createElement('canvas');
      R3=new THREE.WebGLRenderer({canvas:cvs,alpha:true,antialias:true});R3.setPixelRatio(1);R3.outputEncoding=THREE.sRGBEncoding;
      sc=new THREE.Scene();cam3=new THREE.PerspectiveCamera(30,1,.1,20);cam3.position.set(0,.55,4.6);cam3.lookAt(0,0,0);
      sc.add(new THREE.HemisphereLight(0xfff0d0,0x301018,1.05));const dl=new THREE.DirectionalLight(0xffffff,1.2);dl.position.set(2,4,4);sc.add(dl);
      ['d4','d20'].forEach(k=>{const d=makePoly(k);d.grp.visible=false;sc.add(d.grp);dice[k]=d;});return true;}catch(e){R3=null;return false;}}
  const tilt=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12,0,0)),eul=new THREE.Euler(),qa=new THREE.Quaternion(),va=new THREE.Vector3();
  function mkSlot(h){const c=document.createElement('canvas');c.className='dice3d';const px=Math.round(h.size*Math.min(devicePixelRatio||1,2));
    c.width=c.height=px;c.style.width=c.style.height=h.size+'px';
    const s={el:h.el,kind:h.kind,dist:h.dist,px,cvs:c,ctx:c.getContext('2d'),q:new THREE.Quaternion(),y:0,k:1,mode:'idle',t0:0,
      q0:new THREE.Quaternion(),qT:new THREE.Quaternion(),w:new THREE.Vector3(),val:0,d4Rolling:false,ph:slots.length*1.7};
    if(h.kind==='d20')h.el.classList.add('d3');h.el.appendChild(c);return s;}
  function roll(s,val){const d=dice[s.kind];s.mode='tumble';s.t0=performance.now();s.val=val;
    s.w.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(16+Math.random()*6);
    if(val>=1&&val<=d.faces.length)s.qT.copy(tilt).multiply(d.faces[val-1]);}
  function settle(s,val){const d=dice[s.kind];if(!(val>=1&&val<=d.faces.length))return;s.qT.copy(tilt).multiply(d.faces[val-1]);s.q0.copy(s.q);s.mode='settle';s.t0=performance.now();}
  // какие поля с кубиками сейчас на экране (окно хода — d4; проверки, бой, кости с крысюком — d20)
  function findHosts(){const out=[],pop=document.getElementById('rollpop');
    if(pop&&!pop.hidden){const el=document.getElementById('rpDie');if(el&&el.offsetParent)out.push({el,kind:'d4',size:90,dist:4.5});}
    {const t4=document.getElementById('tD4');if(t4&&t4.offsetParent)out.push({el:t4,kind:'d4',size:90,dist:4.5});}   // t133: d4 в обучении (шаг 2) — раньше 2D-кубик прятался стилями 3D, а 3D для него не рисовался
    for(const el of document.querySelectorAll('.die')){if(out.length>=4)break;if(el.offsetParent&&el.getBoundingClientRect().width>0)out.push({el,kind:'d20',size:80,dist:4.9});}
    return out;}
  function step(s,now){const t=now/1000;
    if(s.kind==='d4'){const rl=s.el.classList.contains('rolling'),v=parseInt((s.el.querySelector('b')||document.getElementById('rpVal')||{}).textContent);
      if(rl&&!s.d4Rolling)roll(s);if(!rl&&s.d4Rolling&&v>=1)settle(s,v);
      if(!rl&&!(v>=1)&&s.mode!=='idle')s.mode='idle';s.d4Rolling=rl;}
    if(s.mode==='idle'){eul.set(.5+Math.sin(t*.9+s.ph)*.15,t*.9+s.ph,.2);s.q.setFromEuler(eul);s.y=Math.sin(t*2.2+s.ph)*.05;s.k=1;}
    else if(s.mode==='tumble'){const ang=s.w.length()/60;if(ang>0){qa.setFromAxisAngle(va.copy(s.w).normalize(),ang);s.q.premultiply(qa);}
      s.w.multiplyScalar(.985);s.y=Math.abs(Math.sin((now-s.t0)/90))*.18;
      if(s.kind==='d20'&&now-s.t0>520)settle(s,s.val);}
    else if(s.mode==='settle'){const k=Math.min(1,(now-s.t0)/300),e=1-Math.pow(1-k,3);THREE.Quaternion.slerp(s.q0,s.qT,s.q,e);
      s.y=(1-e)*.12;s.k=1+Math.sin(k*Math.PI)*.12;if(k>=1)s.mode='still';}}
  function draw(s){const d=dice[s.kind].grp;Object.keys(dice).forEach(k=>dice[k].grp.visible=k===s.kind);
    d.quaternion.copy(s.q);d.position.y=s.y;d.scale.setScalar(s.k);
    if(rs!==s.px){R3.setSize(s.px,s.px,false);rs=s.px;}
    cam3.position.set(0,s.dist*.12,s.dist);cam3.lookAt(0,0,0);R3.render(sc,cam3);
    s.ctx.clearRect(0,0,s.px,s.px);s.ctx.drawImage(cvs,0,0,s.px,s.px);}
  function tick(){requestAnimationFrame(tick);if(!R3)return;
    const hs=findHosts();
    slots=slots.filter(s=>{if(hs.some(h=>h.el===s.el&&h.kind===s.kind))return true;s.el.classList.remove('d3');s.cvs.remove();return false;});
    if(!hs.length)return;
    const now=performance.now();
    for(const h of hs){let s=slots.find(x=>x.el===h.el);
      if(!s){s=mkSlot(h);slots.push(s);
        if(s.kind==='d20'){const v=parseInt(h.el.textContent);
          // кубик только что появился уже с результатом (окно итогов): с анимацией броска, если он «крутится»
          if(v>=1){if(h.el.classList.contains('spin')&&!h.el.__r3){h.el.__r3=1;roll(s,v);}else settle(s,v);}}}
      else if(s.cvs.parentNode!==h.el)h.el.appendChild(s.cvs);   // игра переписала текст кубика — холст вернуть
      step(s,now);draw(s);}}
  // d20: игра добавляет класс spin и сразу пишет выпавшее число — ловим это
  new MutationObserver(ms=>{for(const m of ms){const el=m.target;if(el.classList&&el.classList.contains('die')&&el.classList.contains('spin')&&init()){
      const v=parseInt(el.textContent),s=slots.find(x=>x.el===el);el.__r3=1;if(s&&v>=1)roll(s,v);}}})
    .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
  if(init())requestAnimationFrame(tick);
  return {roll:(kind,v)=>{const s=slots.find(x=>x.kind===kind);if(s)roll(s,v);},slots:()=>slots.map(s=>({kind:s.kind,mode:s.mode,val:s.val,el:s.el}))};})();
// --- экран загрузки: вращающийся золотой d20 и полоска
const loader=(()=>{let el=null,r2=null,sc2,cam2,die,raf=0,total=1;
  const css=`#ld3d{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
    background:radial-gradient(ellipse at 50% 45%,#1e1628,#05060c 75%);transition:opacity .4s;font-family:'Alegreya Sans',sans-serif;color:#ecdcb4}
    #ld3d canvas{width:170px;height:170px}#ld3d .t{font-family:'Forum',serif;font-size:22px;letter-spacing:.06em;color:#f3d38a}
    #ld3d .bar{width:min(220px,60vw);height:6px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden}#ld3d .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c8902e,#ffd77a);transition:width .3s}
    #ld3d .s{font-size:14px;color:#c9b88f}`;
  const makeDie=()=>makePoly('d20').grp;
  function loop(){raf=requestAnimationFrame(loop);const t=performance.now()/1000;die.rotation.set(t*1.3,t*1.9,t*.7);r2.render(sc2,cam2);}
  return {show(n,txt){total=n;if(el){if(txt)el.querySelector('.s').textContent=txt;return;}
      const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
      el=document.createElement('div');el.id='ld3d';el.innerHTML='<canvas></canvas><div class="t">Логово дракона</div><div class="bar"><i></i></div><div class="s">'+(txt||'Расставляем фигурки…')+'</div>';document.body.appendChild(el);
      try{r2=new THREE.WebGLRenderer({canvas:el.querySelector('canvas'),alpha:true,antialias:true});r2.setPixelRatio(Math.min(devicePixelRatio,2));r2.setSize(170,170,false);r2.outputEncoding=THREE.sRGBEncoding;
        sc2=new THREE.Scene();cam2=new THREE.PerspectiveCamera(35,1,.1,20);cam2.position.z=4.4;
        sc2.add(new THREE.HemisphereLight(0xffe8c0,0x301018,1.1));const dl=new THREE.DirectionalLight(0xffffff,1.1);dl.position.set(2,3,4);sc2.add(dl);
        die=makeDie();sc2.add(die);loop();}catch(e){}},
    step(k){if(el)el.querySelector('.bar i').style.width=Math.round(k/total*100)+'%';},
    hide(){if(!el)return;const e=el;el=null;e.querySelector('.bar i').style.width='100%';e.style.opacity='0';
      setTimeout(()=>{cancelAnimationFrame(raf);try{r2.dispose();r2.forceContextLoss();}catch(x){}e.remove();},450);}};})();
// --- огонь дракона: поток частиц из пасти + искры над горящими клетками
const FX_N=320,fxPos=new Float32Array(FX_N*3),fxCol=new Float32Array(FX_N*3),fxV=new Float32Array(FX_N*3),fxL=new Float32Array(FX_N),fxM=new Float32Array(FX_N),fxK=new Uint8Array(FX_N);
const fxGeo=new THREE.BufferGeometry();fxGeo.setAttribute('position',new THREE.BufferAttribute(fxPos,3));fxGeo.setAttribute('color',new THREE.BufferAttribute(fxCol,3));
const fxTex=(()=>{const k=64,c=document.createElement('canvas');c.width=c.height=k;const g=c.getContext('2d'),gr=g.createRadialGradient(k/2,k/2,0,k/2,k/2,k/2);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,k,k);return new THREE.CanvasTexture(c);})();
const fxPts=new THREE.Points(fxGeo,new THREE.PointsMaterial({size:.42,map:fxTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
fxPts.frustumCulled=false;SC.add(fxPts);
const breathLight=new THREE.PointLight(0xff7a20,0,7,1.6);SC.add(breathLight);
let fxIdle=0,fxNext=0,breathTill=0,breathT0=0,lastFire=-1,fxI=0;const tmpV=new THREE.Vector3(),tmpD=new THREE.Vector3();
function fxSpawn(x,y,z,vx,vy,vz,life,kind){const i=fxI;fxI=(fxI+1)%FX_N;fxPos[i*3]=x;fxPos[i*3+1]=y;fxPos[i*3+2]=z;fxV[i*3]=vx;fxV[i*3+1]=vy;fxV[i*3+2]=vz;fxL[i]=life;fxM[i]=life;fxK[i]=kind;}
function fireFx(now,dt,aw){
  const L=B.lair;
  // когда дышать: раз в 5–7 секунд, и сразу — когда огонь пробуждения расползается на новое кольцо
  const f=aw?S.fire:-1;
  if(aw&&L.wake){if(f>lastFire&&lastFire>=0){breathT0=now;breathTill=now+2600;}
    else if(now>fxNext&&now>breathTill){breathT0=now;breathTill=now+1700;fxNext=now+5000+Math.random()*2500;}}
  lastFire=f;
  const breathing=aw&&L.wake&&now<breathTill;
  if(breathing){L.mouth.getWorldPosition(tmpV);
    const yaw=L.yaw,dir=tmpD.set(Math.sin(yaw),-.32,Math.cos(yaw)).normalize(),k=Math.min(1,(now-breathT0)/250,(breathTill-now)/300);
    const n=Math.round(150*dt*k+Math.random());
    for(let q=0;q<n;q++){const sp=3.2+Math.random()*1.8,j=.55;
      fxSpawn(tmpV.x,tmpV.y,tmpV.z,(dir.x+(Math.random()-.5)*j)*sp,(dir.y+(Math.random()-.5)*j*.6)*sp,(dir.z+(Math.random()-.5)*j)*sp,.55+Math.random()*.45,0);}
    breathLight.position.copy(tmpV).addScaledVector(dir,1.4);breathLight.intensity=4.5*k*(.85+Math.random()*.3);}
  else breathLight.intensity*=.85;
  // искры и языки над горящими клетками
  if(B.burnCells&&B.burnCells.length){const m=Math.min(8,B.burnCells.length*.04+1)*dt*12;
    for(let q=0;q<m;q++)if(Math.random()<.7){const [r,c]=B.burnCells[Math.floor(Math.random()*B.burnCells.length)],[x,z]=cellXZ(r,c);
      fxSpawn(x+(Math.random()-.5)*.7,.1,z+(Math.random()-.5)*.7,(Math.random()-.5)*.2,.5+Math.random()*.7,(Math.random()-.5)*.2,.8+Math.random()*1.1,1);}}
  // движение и цвет: белый → жёлтый → оранжевый → тёмно-красный и гаснет
  if(!breathing&&!(B.burnCells&&B.burnCells.length)&&now-fxIdle>1300)return;if(breathing||(B.burnCells&&B.burnCells.length))fxIdle=now;
  for(let i=0;i<FX_N;i++){if(fxL[i]<=0){fxCol[i*3]=fxCol[i*3+1]=fxCol[i*3+2]=0;continue;}
    fxL[i]-=dt;const a=Math.max(0,fxL[i]/fxM[i]),o=1-a,dr=fxK[i]?.99:.965;
    fxV[i*3]*=dr;fxV[i*3+2]*=dr;fxV[i*3+1]=fxV[i*3+1]*dr+(fxK[i]?.15:1.6)*dt;
    fxPos[i*3]+=fxV[i*3]*dt;fxPos[i*3+1]=Math.max(.04,fxPos[i*3+1]+fxV[i*3+1]*dt);fxPos[i*3+2]+=fxV[i*3+2]*dt;
    const e=fxK[i]?a*.7:a;
    fxCol[i*3]=e*(o<.2?1:1-o*.3);fxCol[i*3+1]=e*(o<.2?.85:Math.max(.08,.6-o*.7));fxCol[i*3+2]=e*(o<.15?.55:.08);}
  fxGeo.attributes.position.needsUpdate=true;fxGeo.attributes.color.needsUpdate=true;
}
// --- фишки героев: подставка в цвет игрока, портрет, факел в руке
const tokens=new Map();
// для автотестов: сколько фишек героев сейчас на сцене
window.dbg3d={cam:()=>({dist,distMul,min:CAM_MIN,max:camMax(),whole:wholeDist(),tgt:[tgt.x,tgt.z],az:tAz,el:tEl,pos:cam.position.toArray(),d:Math.hypot(cam.position.x-tgt.x,cam.position.y,cam.position.z-tgt.z)}),arches:()=>B?B.archG.size:-1,dice:()=>dice3d.slots(),heroes:()=>[...tokens.values()].filter(T=>SC.children.includes(T.g)).length,tokens:()=>tokens.size,groups:()=>[...tokens.values()].map(T=>T.g),inScene:g=>SC.children.includes(g)};
function heroToken(p){
  const id0=idMark();   // t135
  const g=new THREE.Group(),colr=new THREE.Color(pcol(p));
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.28,.32,.09,24),new THREE.MeshStandardMaterial({color:0x1b1f2e,metalness:.6,roughness:.4}));base.position.y=.05;base.castShadow=true;g.add(base);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.29,.028,8,32),new THREE.MeshStandardMaterial({color:colr,emissive:colr,emissiveIntensity:.7,metalness:.8,roughness:.3}));rim.rotation.x=Math.PI/2;rim.position.y=.1;g.add(rim);   // подставка + цветной ободок — только запасной вариант, пока фигурка героя не загрузилась (с фигуркой убираются)
  const pt=texC(PORTRAITS[p.portrait]||PORTRAITS[0],true);
  const stand=new THREE.Group();
  const back=new THREE.Mesh(new THREE.CircleGeometry(.29,32),new THREE.MeshStandardMaterial({color:colr,metalness:.7,roughness:.3,side:THREE.DoubleSide}));back.position.z=-.005;
  stand.add(back,new THREE.Mesh(new THREE.CircleGeometry(.25,32),new THREE.MeshBasicMaterial({map:pt})));stand.position.y=.48;g.add(stand);
  const torch=new THREE.Group();torch.position.set(.28,0,.05);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.018,.024,.4,6),new THREE.MeshStandardMaterial({color:0x4a2c14,roughness:.9}));pole.position.y=.4;pole.rotation.z=-.18;torch.add(pole);
  const fo=new THREE.Mesh(new THREE.ConeGeometry(.055,.17,7),flameMat);fo.position.set(.04,.66,0);torch.add(fo);
  const fi=new THREE.Mesh(new THREE.ConeGeometry(.03,.1,7),flameMat2);fi.position.set(.04,.645,0);torch.add(fi);
  const gl=new THREE.Sprite(glowMat);gl.scale.setScalar(.75);gl.position.set(.04,.66,0);torch.add(gl);g.add(torch);
  const lt=new THREE.PointLight(0xff9a48,2,4.6,1.6);lt.position.set(.28,1,.05);lt.shadow.mapSize.set(384,384);lt.shadow.bias=-.004;g.add(lt);
  const halo=new THREE.Mesh(new THREE.RingGeometry(.34,.42,40),new THREE.MeshBasicMaterial({color:0xecc66a,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));halo.rotation.x=-Math.PI/2;halo.position.y=.03;g.add(halo);
  SC.add(g);
  const T={id0,g,stand,lt,fo,halo,torch,colr,base,rim,ph:Math.random()*9,x:null,z:null};
  attachFigure(T,heroKind(p));   // портрет 8 — орк Грок
  return T;
}
// t186: герои на одной клетке — по углам: 1 — центр, 2 — по диагонали, 3–4 — углы. Смещение CROWD_O от центра клетки (клетка = 1).
const CROWD_O=.25,CROWD_SLOTS={2:[[-1,-1],[1,1]],3:[[-1,-1],[1,-1],[-1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]]};
function crowdOffsets(){const m=new Map(),by=new Map();
  S.players.forEach((p,i)=>{const down=((p.mode==='dead'&&!p.permaDead)||p.iceFall)&&S.rules==='descent'&&p.r!=null;if(p.mode==='room'||p.mode==='home'||(p.mode==='dead'&&!down)||p.r==null)return;
    const k=p.r+','+p.c;if(!by.has(k))by.set(k,[]);by.get(k).push(i);});
  by.forEach(ids=>{if(ids.length<2)return;const sl=CROWD_SLOTS[Math.min(4,ids.length)];ids.forEach((i,j)=>{const q=sl[j%sl.length];m.set(i,[q[0]*CROWD_O,q[1]*CROWD_O]);});});
  return m;}
window.__bleed=()=>[...tokens.entries()].map(([i,T])=>({i,v:T.blV||0,spr:!!(T.bl&&T.bl.parent===T.g)}));   // t248: проверка счётчика над павшим
window.__crowd=()=>[...tokens.entries()].map(([i,T])=>({i,x:T.g.position.x,z:T.g.position.z}));
function roomSpot(i){const a=i/4*Math.PI*2+.6;return [Math.cos(a)*.95,Math.sin(a)*.95];}

// --- охотники
const hTok=new Map();
function hunterToken(h){
  const id0=idMark();   // t135
  const d=HUNTERS[h.k],g=new THREE.Group(),col=new THREE.Color(d.col);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.1,24),new THREE.MeshStandardMaterial({color:0x140a12,metalness:.5,roughness:.5}));base.position.y=.05;g.add(base);
  const t=texC(d.ava);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(.28,32),new THREE.MeshBasicMaterial({map:t}));
  const back=new THREE.Mesh(new THREE.CircleGeometry(.32,32),new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide}));back.position.z=-.005;
  const stand=new THREE.Group();stand.add(back,disc);stand.position.y=.5;g.add(stand);
  const l=new THREE.PointLight(col,1.2,2.6,2);l.position.y=.6;g.add(l);
  SC.add(g);const T={id0,g,stand,l,x:null,z:null,fly:0};
  const f=FIG[h.k],hf=HFIG[h.k];
  if(f&&hf){const go=()=>{const m=f.mesh.clone();m.scale.setScalar(hf.k);m.position.y=.1+hf.y*hf.k;const fig=new THREE.Group();fig.add(m);g.add(fig);T.fig=fig;T.fly=hf.fly?1:0;
      stand.scale.setScalar(.5);stand.position.y=hf.fly?1.45:(h.k==='hound'?.85:1.4);l.position.y=.9;
      const sh=new THREE.Shape();sh.moveTo(-.13,-.36);sh.lineTo(.13,-.36);sh.lineTo(0,-.58);sh.closePath();
      const ar=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshBasicMaterial({color:col,toneMapped:false}));ar.position.z=.004;stand.add(ar);};
    if(f.mesh)go();else{f.wait.push(go);loadFig(h.k);}}
  return T;
}

// --- метки возможных ходов
const markGeo=new THREE.RingGeometry(.22,.32,32);markGeo.rotateX(-Math.PI/2);
const markMat=new THREE.MeshBasicMaterial({color:0xecc66a,transparent:true,opacity:.85,depthWrite:false,toneMapped:false});
// t234: шаг в зал с живым боссом (герой ещё не в этом зале) — красная метка вместо обычной
const markBossMat=new THREE.MeshBasicMaterial({color:0xff2a2a,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});
function bossStepCell(r,c){if(!S||S.rules!=='descent'||!S.rooms||typeof RS==='undefined')return false;const p=P();if(!p)return false;
  const R=Math.floor(r/RS),Cc=Math.floor(c/RS);if(Math.floor(p.r/RS)===R&&Math.floor(p.c/RS)===Cc)return false;
  for(let rr=R*RS;rr<R*RS+RS;rr++)for(let cc=Cc*RS;cc<Cc*RS+RS;cc++){if(!inB(rr,cc))continue;const x=cell(rr,cc);if(x.ev==='boss'&&(x.hp==null||x.hp>0))return true;}
  return false;}
window.bossStepCell=bossStepCell;window.__marks=()=>marks.filter(m=>m.visible).map(m=>({boss:!!m.userData.boss,color:'#'+m.material.color.getHexString()}));
const marks=[];for(let i=0;i<16;i++){const m=new THREE.Mesh(markGeo,markMat);m.visible=false;m.renderOrder=4;SC.add(m);marks.push(m);}
// урок обучения: клетки из подсказки — расходящееся жёлтое кольцо (как пульс кубика-напоминания)
const lesGeo=new THREE.RingGeometry(.36,.47,40);lesGeo.rotateX(-Math.PI/2);
const lesMat=new THREE.MeshBasicMaterial({color:0xffd23a,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});
const lesMarks=[];for(let i=0;i<12;i++){const m=new THREE.Mesh(lesGeo,lesMat);m.visible=false;m.renderOrder=5;SC.add(m);lesMarks.push(m);}
function targets(){
  if(!S||S.over||!$('modal').hidden||lockedTurn())return [];
  if(typeof AIM!=='undefined'&&AIM&&AIM.cells)return [];   // t203: при прицеливании по клеткам (бутыль, скрытое перемещение) метки шагов не мешают
  if(S.phase==='tp'&&S.tp)return S.tp.spots;
  if(S.phase==='exit')return EXITS;
  if(S.phase==='move'&&!busy){return options(P()).map(o=>[o.r,o.c]);}
  return [];
}

// --- камера: следует за ходящим героем; палец — вращать, щипок/колесо — приблизить
let az=.55,el=.95,dist=9,tgt=new THREE.Vector3(),userUntil=0,focusI=-1,focusUntil=0;
let tAz=az,tEl=el,distMul=1;
// обзор: всё поле целиком помещается по ширине холста
const fitDist=()=>{const h=Math.tan(cam.fov*Math.PI/360),w=h*cam.aspect;return (N*.72)/Math.min(w,h)+N*.15;};
// t114: «всё подземелье»: расстояние, при котором ВСЕ углы поля (с запасом по высоте стен) попадают в кадр при угле обзора (az 0, el 1.2).
// Считается по границам поля и пропорциям холста (телефон вертикально/боком, десктоп), поэтому подходит всем экранам.
let wdKey='',wdVal=0;
const wholeDist=()=>{const key=cam.aspect.toFixed(3)+'|'+cam.fov+'|'+N+'|'+C;if(key===wdKey&&wdVal)return wdVal;
  const lo=-C-.5,hi=N-1-C+.5,tc=new THREE.PerspectiveCamera(cam.fov,cam.aspect,.1,500),el0=1.2,v=new THREE.Vector3();
  const pts=[[lo,0,lo],[hi,0,lo],[lo,.9,lo],[hi,.9,lo],[lo,0,hi],[hi,0,hi],[lo,.9,hi],[hi,.9,hi]];
  const fits=d=>{tc.position.set(0,Math.sin(el0)*d,Math.cos(el0)*d);tc.lookAt(0,0,0);tc.updateMatrixWorld(true);tc.updateProjectionMatrix();
    return pts.every(p=>{v.set(p[0],p[1],p[2]).project(tc);return Math.abs(v.x)<=.95&&Math.abs(v.y)<=.95&&v.z<1;});};
  let a=2,b=400;for(let i=0;i<32;i++){const m=(a+b)/2;if(fits(m))b=m;else a=m;}
  wdKey=key;wdVal=b;return b;};
// пределы расстояния камеры: ближе — 3,4; дальше — «всё подземелье» + небольшой запас. Щипок, колесо и кнопка масштаба не выводят камеру за них.
const CAM_MIN=3.4,CAM_MARGIN=1.08;
const camMax=()=>wholeDist()*CAM_MARGIN;
const DESC_Z={3:6.2,2:9.6,1:13.5};   // t181: «Спуск» — три вида лупы: 1 ближний (zoom 3), 2 дальше (2), 3 ещё дальше (1)
const zoomDist=()=>(S&&S.rules==='descent'&&DESC_Z[zoom])||(zoom===0||zoom===false?wholeDist():zoom===1?12:zoom===3?4.6:7.5);   // t133: 3 — самый близкий вид
const clampMul=m=>{const base=zoomDist(),lo=CAM_MIN/base,hi=Math.max(lo,camMax()/base);return Math.min(hi,Math.max(lo,isFinite(m)?m:1));};
let ovw=false;
const ptr=new Map();let pinch0=0,dm0=1,moved=0,downAt=0;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY});moved=0;downAt=performance.now();
  if(ptr.size===2){const [a,b]=[...ptr.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);dm0=distMul;}});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;moved+=Math.abs(dx)+Math.abs(dy);
  if(ptr.size===1&&moved>8){if(DESC_CAM()){descPan(p.x,p.y,e.clientX,e.clientY);}   // t180: «Спуск» — палец двигает поле (как в «Тьме»), без поворота
    else{tAz-=dx*.006;tEl=Math.min(1.45,Math.max(.35,tEl+dy*.005));userUntil=performance.now()+6000;}}
  p.x=e.clientX;p.y=e.clientY;
  if(ptr.size===2){const [a,b]=[...ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);distMul=clampMul(dm0*pinch0/Math.max(1,d));moved=99;}});
// t203: пока палец/мышь на поле (и 600 мс после отпускания) автоматические перелёты камеры (follow/lookCell от ходов ИИ, сети, монстров) не перехватывают сдвиг —
// раньше они каждые ~100 мс сбрасывали panXZ, кадр тянул камеру назад к герою, а следующий pointermove — снова к пальцу: «перетягивание» = дёрганье
let holdUntil=0;const camHeld=()=>ptr.size>0||performance.now()<holdUntil;window.__camHeld=camHeld;
const up=e=>{const p=ptr.get(e.pointerId);ptr.delete(e.pointerId);if(ptr.size===0&&p&&moved>8)holdUntil=performance.now()+600;
  if(p&&moved<10&&performance.now()-downAt<600)tap(e.clientX,e.clientY);};
cv.addEventListener('pointerup',up);
// t180: камера «Спуска» как в режиме «Тьма»: угол обзора не меняется, одним пальцем/мышью — сдвиг поля (точка под пальцем остаётся под пальцем),
// щипок/колесо — масштаб. Камера сама держит ходящего героя; после сдвига вручную — 8 с держит выбранное место (или до хода героя: follow()).
const DESC_CAM=()=>!!(S&&S.rules==='descent');
let panXZ=null,panCur=-1;const panPl=new THREE.Plane(new THREE.Vector3(0,1,0),0),panA=new THREE.Vector3(),panB=new THREE.Vector3(),panR=new THREE.Raycaster();
function groundXY(x,y,out){const b=cv.getBoundingClientRect();cam.updateMatrixWorld();panR.setFromCamera({x:(x-b.left)/b.width*2-1,y:-(y-b.top)/b.height*2+1},cam);return panR.ray.intersectPlane(panPl,out);}
function descPan(x0,y0,x1,y1){if(!groundXY(x0,y0,panA)||!groundXY(x1,y1,panB))return;const lo=-C-.5,hi=N-1-C+.5;
  const bx=panXZ?panXZ[0]:tgt.x,bz=panXZ?panXZ[1]:tgt.z;
  panXZ=[Math.min(hi,Math.max(lo,bx+panA.x-panB.x)),Math.min(hi,Math.max(lo,bz+panA.z-panB.z))];
  tgt.x=panXZ[0];tgt.z=panXZ[1];cam.position.set(tgt.x+Math.sin(az)*Math.cos(el)*dist,Math.sin(el)*dist,tgt.z+Math.cos(az)*Math.cos(el)*dist);cam.lookAt(tgt.x,0,tgt.z);
  userUntil=performance.now()+8000;focusUntil=0;activeUntil=performance.now()+400;}
window.__descPan=descPan;cv.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);if(ptr.size===0)holdUntil=performance.now()+600;});
// любое касание/колесо — сразу полный FPS (жесты камеры не должны идти рывками)
let activeUntil=0;const wake3d=()=>{activeUntil=performance.now()+600;};
['pointerdown','pointermove','pointerup','wheel'].forEach(ev=>cv.addEventListener(ev,wake3d,{passive:true}));
addEventListener('keydown',wake3d);
cv.addEventListener('wheel',e=>{e.preventDefault();distMul=clampMul(distMul*(1+Math.sign(e.deltaY)*.1));},{passive:false});
// t114: кнопка-лупа: три ФИКСИРОВАННЫХ вида (крупно на герое → дальше → всё подземелье); ручной зум, поворот и наклон сбрасываются
window.camPreset=function(z){const whole=z===0||z===false;
  distMul=1;tAz=whole?0:.55;tEl=whole?1.2:z===3?.85:.95;userUntil=0;
  if(peekBack){peekBack.distMul=1;peekBack.tAz=tAz;peekBack.tEl=tEl;}   // «подглядывание» не вернёт старый ручной зум
  activeUntil=performance.now()+800;};
// пилюля героя — камера к нему
// ms — сколько держать героя в кадре; потом камера возвращается к прежнему виду (поворот, наклон, приближение)
let peekBack=null,focusXZ=null;
lookAt=function(i,ms){if(!S)return;const now=performance.now();
  if(!peekBack||now>=focusUntil)peekBack={tAz,tEl,distMul};
  focusI=i;focusXZ=null;focusUntil=now+(ms||3500);userUntil=0;activeUntil=now+400;};
// охотник за краем экрана — камера к нему на 5 секунд
lookHunter=function(id){if(!S)return;const h=(S.hunters||[]).find(x=>x.id===id);if(!h||h.away)return;const now=performance.now();
  if(!peekBack||now>=focusUntil)peekBack={tAz,tEl,distMul};
  focusI=-2;focusXZ=cellXZ(h.r,h.c);focusUntil=now+5000;userUntil=0;activeUntil=now+400;};
follow=function(){if(camHeld()&&panXZ)return;focusI=-1;focusXZ=null;userUntil=0;if(panXZ){panXZ=null;activeUntil=performance.now()+900;}};   // t180: после ручного сдвига — плавно назад к герою
// «Спуск»: камера к клетке (монстр идёт к отряду) на ms, потом возвращается к ходящему герою
lookCell=function(r,c,ms){if(!S||(camHeld()&&panXZ))return;const now=performance.now();
  if(!peekBack||now>=focusUntil)peekBack={tAz,tEl,distMul};
  focusI=-2;focusXZ=cellXZ(r,c);focusUntil=now+(ms||2000);userUntil=0;activeUntil=now+(ms||2000);};

// касание: луч до плоскости пола -> клетка -> то же, что клик по 2D-клетке
const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.05),hit=new THREE.Vector3();
function tap(x,y){
  if(!S||!$('modal').hidden||lockedTurn())return;
  const b=cv.getBoundingClientRect();ray.setFromCamera({x:(x-b.left)/b.width*2-1,y:-(y-b.top)/b.height*2+1},cam);
  if(!ray.ray.intersectPlane(plane,hit))return;
  const c=Math.round(hit.x)+C,r=Math.round(hit.z)+C;if(!inB(r,c))return;
  if(window.aimTap&&aimTap(r,c))return;   // t133: прицеливание дальнего боя
  if(S.phase==='tp'){if(S.tp&&S.tp.spots.some(([a,b2])=>a===r&&b2===c))act('tp',{r,c});return;}
  if(busy)return;
  if(S.phase==='roll'){if(typeof hintRollDie==='function')hintRollDie();return;}
  if(S.phase==='exit'){if(EXITS.some(([a,b2])=>a===r&&b2===c))act('exit',{r,c});return;}
  if(S.phase!=='move')return;
  if(typeof canDismantle==='function'&&canDismantle(P(),r,c)){act('dismantle',{r,c});return;}
  if(typeof canMine==='function'&&canMine(P(),r,c)){act('mine',{r,c});return;}   // t244: клик по своему щиту-баррикаде демонтирует его (0 ОД)
  const o=options(P()).find(o=>(o.r===r&&o.c===c)||(o.jump&&inRoom(r,c)));
  if(o)act('move',{r:o.r,c:o.c,j:o.jump?1:0});
}

// t133: экранные координаты точки над клеткой (прицелы дальнего боя)
const csV=new THREE.Vector3();
window.cellScreen=function(r,c,h){const [x,z]=cellXZ(r,c);csV.set(x,h||.9,z).project(cam);if(csV.z>1)return null;const b=cv.getBoundingClientRect();return{x:b.left+(csV.x+1)/2*b.width,y:b.top+(1-csV.y)/2*b.height};};
// t133: полёт стрелы/болта от стрелка к цели (промах — пролетает мимо)
const arrowMat=new THREE.MeshBasicMaterial({color:0xfff0b8}),arrowTip=new THREE.MeshBasicMaterial({color:0xbfe4ff});
window.shotFx=function(r0,c0,r1,c1,hit,kind){if(!S)return;const [x0,z0]=cellXZ(r0,c0);let [x1,z1]=cellXZ(r1,c1);
  if(!hit){const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1;x1+=(-dz/l)*.45+dx/l*.6;z1+=(dx/l)*.45+dz/l*.6;}
  let g,sh,tp;
  if(kind==='fire'||kind==='ice'||kind==='oil'||kind==='acid'){   // t171: огненный шар Чародейки / иней Ведуньи; t203: бутыли Алхимика
    const C1={fire:0xff7a22,ice:0xaee4ff,oil:0x5a3a10,acid:0x7dff3a}[kind],C2={fire:0xffb040,ice:0xdff4ff,oil:0xc89040,acid:0xc8ff9a}[kind];
    g=new THREE.Group();sh=new THREE.Mesh(new THREE.SphereGeometry(kind==='fire'?.09:.07,10,8),new THREE.MeshBasicMaterial({color:C1,toneMapped:false}));
    tp=new THREE.Mesh(new THREE.SphereGeometry(kind==='fire'?.15:.12,10,8),new THREE.MeshBasicMaterial({color:C2,transparent:true,opacity:.35,toneMapped:false}));g.add(sh,tp);SC.add(g);}
  else{g=new THREE.Group();sh=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,.42,6),arrowMat);tp=new THREE.Mesh(new THREE.ConeGeometry(.034,.09,6),arrowTip);
  sh.rotation.z=Math.PI/2;tp.rotation.z=-Math.PI/2;tp.position.x=.25;g.add(sh,tp);g.rotation.y=Math.atan2(-(z1-z0),x1-x0);SC.add(g);}
  const t0=performance.now(),T=Math.max(260,Math.hypot(x1-x0,z1-z0)*80);
  const st=()=>{const k=Math.min(1,(performance.now()-t0)/T);g.position.set(x0+(x1-x0)*k,.42+Math.sin(k*Math.PI)*.22,z0+(z1-z0)*k);activeUntil=performance.now()+120;
    if(k<1)requestAnimationFrame(st);else setTimeout(()=>{SC.remove(g);sh.geometry.dispose();tp.geometry.dispose();if(kind){sh.material.dispose();tp.material.dispose();}},hit?60:400);};st();};
// t177: лестница вниз появляется после смерти босса — столб золотого света и расходящееся кольцо
window.exitFx=function(r,c){if(!S)return;const [x,z]=cellXZ(r,c),g=new THREE.Group();g.position.set(x,0,z);
  const colM=new THREE.MeshBasicMaterial({color:0xffd86a,transparent:true,opacity:.0,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  const col=new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,2.6,24,1,true),colM);col.position.y=1.3;g.add(col);
  const rgM=new THREE.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.9,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  const rg=new THREE.Mesh(new THREE.RingGeometry(.3,.4,40),rgM);rg.rotation.x=-Math.PI/2;rg.position.y=.04;g.add(rg);
  const lt=new THREE.PointLight(0xffc860,0,5,1.6);lt.position.y=1;g.add(lt);SC.add(g);
  const t0=performance.now(),T=1800;
  const st=()=>{const k=Math.min(1,(performance.now()-t0)/T),e=Math.sin(k*Math.PI);colM.opacity=.55*e;lt.intensity=4*e;rg.scale.setScalar(1+k*3.2);rgM.opacity=.9*(1-k);col.scale.set(1-k*.4,1,1-k*.4);activeUntil=performance.now()+120;
    if(k<1)requestAnimationFrame(st);else{SC.remove(g);col.geometry.dispose();rg.geometry.dispose();colM.dispose();rgM.dispose();}};st();};
// t180: колонна уходит в пол — тряска, опускание и облако пыли
window.colFx=function(r,c){if(!S)return;const [x,z]=cellXZ(r,c),g=new THREE.Group();g.position.set(x,0,z);const m=colModel(new THREE.Group());g.add(m);
  const dM=new THREE.MeshBasicMaterial({color:0xb8a88c,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide});
  const dust=new THREE.Mesh(new THREE.RingGeometry(.2,.55,32),dM);dust.rotation.x=-Math.PI/2;dust.position.y=.05;g.add(dust);SC.add(g);
  const t0=performance.now(),T=1600;
  const st=()=>{const k=Math.min(1,(performance.now()-t0)/T),e=k*k*(3-2*k);m.position.y=-1.5*e;m.position.x=Math.sin(k*90)*.025*(1-k);m.position.z=Math.cos(k*77)*.025*(1-k);
    dust.scale.setScalar(1+k*2.4);dM.opacity=.7*(1-k);activeUntil=performance.now()+120;
    if(k<1)requestAnimationFrame(st);else{SC.remove(g);dust.geometry.dispose();dM.dispose();}};st();};
// 2D-поле больше не рисуем — экономим батарею
drawFrame=function(){};drawDark=function(){};
// «Охотники»: как в 2D — охотник за краем видимой части поля показан аватаром у края окна игры,
// стрелка смотрит туда, откуда он идёт, число — сколько до него клеток от героя, чей ход. Нажатие — камера к охотнику.
const hv=new THREE.Vector3();let hedgeAt=0;
huntEdge=function(){
  const el=document.getElementById('hedge');if(!el)return;
  const list=[];
  if(S&&typeof huntOn==='function'&&huntOn()&&!S.over&&!introOn&&S.phase!=='intro'&&cv.style.display!=='none'){
    const b=cv.getBoundingClientRect(),m=27,cur=P();
    if(b.width>m*3&&b.height>m*3)for(const h of huntActive()){
      const T=hTok.get(h.id);const [x0,z0]=cellXZ(h.r,h.c);
      // в координатах камеры: перед камерой — обычная проекция (дальняя плоскость не мешает), за спиной — только направление
      hv.set(T&&T.x!=null?T.x:x0,.35,T&&T.z!=null?T.z:z0).applyMatrix4(cam.matrixWorldInverse);
      const behind=hv.z>-.05;let nx,ny;
      if(behind){const l=Math.hypot(hv.x,hv.y)||1;nx=hv.x/l*9;ny=-hv.y/l*9;}
      else{const w=-hv.z;nx=hv.x*cam.projectionMatrix.elements[0]/w;ny=-hv.y*cam.projectionMatrix.elements[5]/w;}
      const inside=!behind&&Math.abs(nx)<=.9&&Math.abs(ny)<=.9;if(inside)continue;   // охотник виден на поле
      const cx=b.left+b.width/2,cy=b.top+b.height/2,dx=nx*b.width/2,dy=ny*b.height/2,hw=b.width/2-m,hh=b.height/2-m;
      const k=Math.min(Math.abs(dx)>.01?hw/Math.abs(dx):1e9,Math.abs(dy)>.01?hh/Math.abs(dy):1e9);
      const d=cur&&cur.r!=null&&(cur.mode==='out'||cur.mode==='back')?Math.abs(cur.r-h.r)+Math.abs(cur.c-h.c):null;
      list.push({h,x:Math.round(cx+dx*k),y:Math.round(cy+dy*k),a:Math.round(Math.atan2(dy,dx)*180/Math.PI),d});
    }
  }
  const have=new Map([...el.children].map(x=>[+x.dataset.id,x]));
  for(const o of list){
    let bt=have.get(o.h.id);have.delete(o.h.id);const hd=HUNTERS[o.h.k];
    if(!bt){bt=document.createElement('button');bt.type='button';bt.dataset.id=o.h.id;bt.style.setProperty('--hc',hd.col);
      bt.setAttribute('aria-label',`${hd.n}: показать на поле`);bt.title=hd.n;bt.innerHTML=`<img src="${hd.ava}" alt=""><i></i><b hidden></b>`;
      bt.onclick=e=>{e.stopPropagation();lookHunter(+bt.dataset.id);};el.appendChild(bt);}
    bt.style.left=o.x+'px';bt.style.top=o.y+'px';bt.style.setProperty('--ha',o.a+'deg');
    const db=bt.querySelector('b');if(db){db.hidden=o.d==null;if(o.d!=null)db.textContent=o.d;}
  }
  have.forEach(x=>x.remove());
};

// --- размер: холст 3D лежит ровно поверх области поля
let rectKey='';
function place(){
  const box=document.getElementById('box');if(!box)return;
  const b=box.getBoundingClientRect(),k=[b.left,b.top,b.width,b.height].map(Math.round).join(',');
  if(k===rectKey)return;rectKey=k;
  // холст — внутри рамки поля (рамка 1px + внутренняя линия 4px), чтобы контур рамки был виден со всех сторон
  const IN=5,w=Math.max(1,b.width-IN*2),h=Math.max(1,b.height-IN*2);
  Object.assign(cv.style,{left:(b.left+IN)+'px',top:(b.top+IN)+'px',width:w+'px',height:h+'px',borderRadius:'2px'});
  R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?55:45;cam.updateProjectionMatrix();
}
addEventListener('resize',()=>{rectKey='';});
window.__replace3d=()=>{rectKey='';lastPlace=0;try{place();}catch(e){}};   // t234: после поворота телефона — пересчитать холст и камеру
window.__heroStands=()=>[...tokens].map(([i,T])=>({i,v:T.stand.visible}));
// t203: рамка поля поменяла размер (табличка героев, строка цели) — холст подстраивается в следующем же кадре, а не через 400 мс (иначе поле «прыгает»)
try{const bx0=document.getElementById('box');if(bx0)new ResizeObserver(()=>{rectKey='';lastPlace=0;}).observe(bx0);}catch(e){}

// курс на логово (центр поля): только в режимах, где оно есть. Визуал, в состояние игры не пишется.
function faceLairYaw(x,z){if(!S||S.rules==='descent')return null;const dx=-x,dz=-z;return Math.hypot(dx,dz)<.2?null:Math.atan2(dx,dz);}
// --- кадр
const clock=new THREE.Clock();let lastPlace=0,lastCells=0,fpsAcc=0,fpsN=0,perfLevel=0;
let lastRender=0,prevRendered=false,camPrev=new THREE.Vector3(),camMovedAt=0;
function frame(){
  requestAnimationFrame(frame);
  if(document.hidden){prevRendered=false;return;}
  const now=performance.now();
  // в простое — ~30 FPS: кадр пропускаем, если с прошлого прошло меньше ~28 мс и ничего не движется
  if(S&&B&&now>activeUntil&&now-lastRender<28){prevRendered=false;return;}
  const consecutive=prevRendered,interval=now-lastRender;lastRender=now;prevRendered=true;
  const dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime;
  if(now-lastPlace>400){place();lastPlace=now;}
  cv.style.display=S?'block':'none';
  if(!S)return;
  if(!B||B.G!==S||B.N!==N||B.cells!==S.cells)build();
  // клетки: проверяем по кусочку поля за кадр, чтобы не тормозить
  if(XMAS()&&(now-lastCells>120||B.anim.length))xmasWalls();   // t215
  if(now-lastCells>120||B.anim.length){lastCells=now;for(let r=0;r<N;r++)for(let c=0;c<N;c++){syncCell(r,c,now);if(!inRoom(r,c)&&!inChasm(r,c))syncDeco(r,c);}}
  syncFire();syncArrows(now);syncPud(t,now);syncAimCells();pudPrevSync();   // t203: лужи, подсветка клеток прицела
  // анимация раскрытия: скала опускается
  if(B.anim.length)shadowDirty=true;
  B.anim=B.anim.filter(a=>{const k=Math.min(1,(now-a.t0)/450);
    if(k>=1){hideRock(a.i);return false;}
    rockAt(a.i,a.r,a.c,k);return true;});
  // герои: фишки прошлой партии убираем (новая игра с меньшим числом героев не должна показывать «лишних»)
  tokens.forEach((T,i)=>{if(T.G!==S||i>=S.players.length){SC.remove(T.g);freeObj(T.g,T.id0);tokens.delete(i);}});   // t135: и освобождаем
  const cur=P();
  const crowd=crowdOffsets();   // t186: несколько героев на одной клетке — по углам клетки
  S.players.forEach((p,i)=>{
    let T=tokens.get(i);if(!T||T.G!==S){if(T){SC.remove(T.g);freeObj(T.g,T.id0);}T=heroToken(p);T.G=S;tokens.set(i,T);}
    const down=((p.mode==='dead'&&!p.permaDead)||p.iceFall)&&S.rules==='descent'&&p.r!=null;   // «Спуск»: герой без сил или упавший на льду лежит на поле
    const vis=(p.mode!=='dead'||down)&&p.mode!=='home';T.g.visible=vis;if(!vis)return;
    {const want=(p.mode==='dead'&&!p.permaDead&&S.rules==='descent'&&p.bleed>0)?p.bleed:0;   // t248: над павшим героем — сколько ходов осталось до гибели
     if(T.bl&&T.blV!==want){T.g.remove(T.bl);T.bl.material.dispose();T.bl=null;}
     if(want&&!T.bl){T.bl=glyphSprite(String(want),'#ff5a4a');T.bl.position.set(0,1.0,0);T.bl.scale.set(.52,.52,1);T.bl.material.depthTest=false;T.bl.renderOrder=20;T.g.add(T.bl);}
     T.blV=want;}
    let x,z;if(p.mode==='room'){[x,z]=roomSpot(i);}else{[x,z]=cellXZ(p.r,p.c);}
    const bx=x,bz=z,co=crowd.get(i);if(co){x+=co[0];z+=co[1];}
    else if(p.r!=null&&p.mode!=='room'&&cell(p.r,p.c).so&&cell(p.r,p.c).so.k==='prisoner'&&cell(p.r,p.c).so.free){x-=CROWD_O*1.1;z+=CROWD_O*1.1;}   // t215: герой один на клетке с узником — в противоположный угол   // t186: x,z — с поправкой на угол клетки; bx,bz — центр клетки (для поворота)
    if(T.x===null||Math.hypot(x-T.x,z-T.z)>3){T.x=x;T.z=z;T.bx=bx;T.bz=bz;
      // старт / телепорт: в режимах с логовом смотрит на его центр (в «Спуске» логова нет — как раньше)
      if(T.hd==null){const yw=faceLairYaw(x,z);if(yw!=null)T.hd=T.hdT=yw;}}
    if(T.bx==null){T.bx=bx;T.bz=bz;}
    {const dx=bx-T.bx,dz=bz-T.bz;if(Math.hypot(dx,dz)>.03)T.hdT=Math.atan2(dx,dz);   // дальше смотрит туда, куда идёт (t186: по центрам клеток — перестановка по углам не разворачивает)
     if(T.hd==null)T.hd=T.hdT??0;if(T.hdT!=null){let d=T.hdT-T.hd;d=Math.atan2(Math.sin(d),Math.cos(d));T.hd+=d*Math.min(1,dt*10);}}
    const k=reduce?1:Math.min(1,dt*9);if(Math.abs(x-T.x)+Math.abs(z-T.z)>.002)shadowDirty=true;T.x+=(x-T.x)*k;T.z+=(z-T.z)*k;T.bx+=(bx-T.bx)*k;T.bz+=(bz-T.bz)*k;
    if(T.lt.castShadow!==(p===cur))shadowDirty=true;
    if(p.mode==='out'||p.mode==='back'){if(T.pr!=null&&(T.pr!==p.r||T.pc!==p.c))T.wall=Math.abs(T.pr-p.r)+Math.abs(T.pc-p.c)===1&&!edgeOpen(T.pr,T.pc,p.r,p.c);T.pr=p.r;T.pc=p.c;}
    const dd=Math.hypot(x-T.x,z-T.z),hop=T.wall?Math.min(.6,dd*1.6):Math.min(.25,dd*.6);if(dd<.01)T.wall=false;
    let _rx=0,_rz=0;
    if(T._hit){const u=(now-T._hit.t0)/T._hit.ms;if(u>=1)T._hit=null;else{const k2=Math.sin(u*Math.PI)*.22,y2=T.hd||0;_rx=-Math.sin(y2)*k2;_rz=-Math.cos(y2)*k2;activeUntil=Math.max(activeUntil,now+300);}}
    T.g.position.set(T.x+_rx,.02+hop,T.z+_rz);
    {const invOn=!!(p.invis>0);if(T._invis!==invOn&&T.fig){T._invis=invOn;T.fig.traverse(o=>{if(o.isMesh&&o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(invOn){if(m._oOp==null)m._oOp=m.opacity;if(m._oTr==null)m._oTr=m.transparent;m.transparent=true;m.opacity=.38;}else{if(m._oOp!=null)m.opacity=m._oOp;if(m._oTr!=null)m.transparent=m._oTr;}m.needsUpdate=true;});}});}}
    {const sh=typeof shielded==='function'&&shielded(p)&&p.mode!=='dead',mo=S.rules==='descent'&&(p.mor>0||p.morTurn)&&p.mode!=='dead';   // t174: щит Стража — золотой купол; боевой дух — флажок
     if(sh&&!T.shd){T.shd=new THREE.Mesh(new THREE.SphereGeometry(.42,24,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshBasicMaterial({color:0xffd86a,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
       const rr=new THREE.Mesh(new THREE.TorusGeometry(.42,.04,6,36),new THREE.MeshBasicMaterial({color:0xffe28a,toneMapped:false}));rr.rotation.x=Math.PI/2;T.shd.add(rr);
       const gs=glyphSprite('⛨','#ffe28a');gs.position.set(.3,.62,0);gs.scale.set(.36,.24,1);T.shd.add(gs);T.shd.scale.y=1.5;T.g.add(T.shd);}
     if(T.shd){T.shd.visible=!!sh;if(sh)T.shd.material.opacity=.26+.1*Math.sin(performance.now()/300);}
     if(mo&&!T.mor){T.mor=glyphSprite('⚑','#ffb347');T.mor.position.set(-.3,1.0,0);T.mor.scale.setScalar(.28);T.g.add(T.mor);}
     if(T.mor)T.mor.visible=!!mo;
     {const ef=S.rules==='descent'&&p.mode!=='dead'?[(p.bleed>0||p.bleedT>0)?['🩸','#ff4d6d']:null,(p.sick>0||p.sickTurn)?['✱','#c8e64a']:null,(p.poison>0||p.psnTurn||p.rot>0)?['☠','#7dff6a']:null,(p.acid>0||p.acidTurn)?['☣','#9dff5a']:null,p.oil&&p.stun>0?['🛢','#e0b060']:null,p.ritual?['☍','#d8b0ff']:null].filter(Boolean):[];   // t203: болезнь, отравление, кислота, масло — значки над фигуркой
      const key=ef.map(e=>e[0]).join('');if(T.fxKey!==key){T.fxKey=key;if(T.fxG){T.g.remove(T.fxG);}T.fxG=new THREE.Group();ef.forEach((e,j)=>{const sp=glyphSprite(e[0],e[1]);sp.position.set((j-(ef.length-1)/2)*.28,1.28,0);sp.scale.setScalar(.27);T.fxG.add(sp);});if(p.ritual){const rg=new THREE.Mesh(scnGeo('ritRing',()=>new THREE.TorusGeometry(.4,.03,6,32)),ritMat);rg.rotation.x=Math.PI/2;rg.position.y=.06;T.fxG.add(rg);const rg2=new THREE.Mesh(scnGeo('ritRing2',()=>new THREE.TorusGeometry(.3,.018,6,6)),ritMat);rg2.rotation.x=Math.PI/2;rg2.position.y=.07;T.fxG.add(rg2);}T.g.add(T.fxG);}}}
    const f=flick(now,i*3.3+1)/.78;T.lt.intensity=(p===cur?2.6:1.3)*f;T.lt.distance=p===cur?4.8:3.2;if(T.foBase)T.fo.scale.setScalar(T.foBase*f);else T.fo.scale.set(1,f*1.1,1);
    T.lt.castShadow=p===cur;
    T.halo.material.opacity=p===cur?.55+Math.sin(t*4)*.25:0;
    const face=Math.atan2(cam.position.x-T.g.position.x,cam.position.z-T.g.position.z);T.stand.quaternion.copy(cam.quaternion);   // портрет всегда лицом к игроку, как в 2D
    T.stand.visible=S.rules!=='descent'||p===cur;   // t234: в «Спуске» портрет — только над тем, чей ход
    if(T.fig){T.fig.rotation.y=T.hd??face;T.fig.rotation.x=down?-1.35:0;}
    if(down){T.lt.intensity*=.25;T.halo.material.opacity=0;}
  });
  // где сейчас свет героя с тенью: рядом с ним вращающиеся предметы и дышащий дракон требуют редкого пересчёта тени
  let curLt=null,rareShadow=false;{const T=tokens.get(S.cur);if(T&&T.g.visible)curLt=T.g.position;}
  if(curLt&&S.rules!=='descent'&&curLt.x*curLt.x+curLt.z*curLt.z<6.5*6.5)rareShadow=true;   // логово в центре поля, свет бьёт на ~4.8
  // охотники
  const act0=(S.hunters||[]).filter(h=>!h.away);
  hTok.forEach((T,id)=>{if(!act0.some(h=>h.id===id)||T.G!==S){SC.remove(T.g);freeObj(T.g,T.id0);hTok.delete(id);}});
  act0.forEach(h=>{let T=hTok.get(h.id);if(!T){T=hunterToken(h);T.G=S;hTok.set(h.id,T);}
    const [x,z]=cellXZ(h.r,h.c);if(T.x===null){T.x=x;T.z=z;}const k=Math.min(1,dt*5);
    {const dx=x-T.x,dz=z-T.z;if(Math.hypot(dx,dz)>.03){T.hdT=Math.atan2(dx,dz);shadowDirty=true;}if(T.hd==null)T.hd=T.hdT??0;if(T.hdT!=null){let d=T.hdT-T.hd;d=Math.atan2(Math.sin(d),Math.cos(d));T.hd+=d*Math.min(1,dt*8);}}
    T.x+=(x-T.x)*k;T.z+=(z-T.z)*k;
    {const top=walkable(h.r,h.c)&&!cell(h.r,h.c).rev?blockTopY(h.r,h.c):.02;T.y=T.y==null?top:T.y+(top-T.y)*Math.min(1,dt*6);}   // по скале — поверху
    T.g.position.set(T.x,T.y,T.z);T.stand.quaternion.copy(cam.quaternion);
    if(T.fig){T.fig.rotation.y=T.hd||0;if(T.fly)T.fig.position.y=Math.sin(t*2+h.id)*.06;}else T.g.position.y=T.y+Math.sin(t*2+h.id)*.04;});
  B.deco.forEach(d=>{if(!d||!d.g.userData.fade)return;const fd=d.g.userData.fade,k=fd.hold!=null?fd.hold:Math.max(0,1-(performance.now()-fd.t0)/PRIS_FADE_MS);/* fd.hold — только для снимков */fd.ms.forEach(m=>{m.opacity=k;});shadowDirty=true;});   // t191: растворение пленника
  B.deco.forEach(d=>{if(!d)return;const u=d.g.userData;if(u.monW&&u.monT!=null){let dd=u.monT-u.monW.rotation.y;dd=Math.atan2(Math.sin(dd),Math.cos(dd));if(Math.abs(dd)>.01){u.monW.rotation.y+=dd*Math.min(1,dt*10);shadowDirty=true;}else u.monT=null;}});   // t191
  B.deco.forEach((d,di)=>{if(!d||!d.g.userData.pris)return;   // t215: узник на клетке с героем — сдвиг в угол клетки, как у героев (t186)
    const r=Math.floor(di/N),c=di%N,[x,z]=cellXZ(r,c),hs=S.players.filter(q=>q.r===r&&q.c===c&&(alive(q)||q.mode==='dead'));
    const off=hs.length?.27:0,tx=x+(off?CROWD_O*1.1:0),tz=z+(off?-CROWD_O*1.1:0);
    if(Math.abs(d.g.position.x-tx)>.002||Math.abs(d.g.position.z-tz)>.002){d.g.position.x+=(tx-d.g.position.x)*.35;d.g.position.z+=(tz-d.g.position.z)*.35;shadowDirty=true;activeUntil=Math.max(activeUntil,now+300);}});
  B.deco.forEach(d=>{if(!d||!d.g.userData.car)return;const u=d.g.userData,qi=S.players.findIndex(q=>q.carry),T=qi>=0?tokens.get(qi):null;   // t203: пленник на плечах Берсерка
    if(T&&u.carW){u.carW.position.set(T.g.position.x-d.g.position.x,T.g.position.y+.5,T.g.position.z-d.g.position.z);u.carW.rotation.set(0,(T.hd||0)+Math.PI/2,1.3);u.carW.matrixAutoUpdate=true;u.carW.updateMatrix();u.carW.updateMatrixWorld(true);shadowDirty=true;}});
  B.deco.forEach(d=>{if(!d||!d.g||!d.g.userData._hit)return;const h=d.g.userData._hit,u=(now-h.t0)/h.ms;if(u>=1){d.g.position.x=h.bx;d.g.position.z=h.bz;d.g.userData._hit=null;}else{const k2=Math.sin(u*Math.PI)*.22;d.g.position.x=h.bx-Math.sin(h.yaw)*k2;d.g.position.z=h.bz-Math.cos(h.yaw)*k2;activeUntil=Math.max(activeUntil,now+300);}});
  sayTick(now);
  B.deco.forEach(d=>{if(!d)return;const u=d.g.userData,w=u.kob||u.face;if(w)w.rotation.y=Math.atan2(cam.position.x-d.g.position.x,cam.position.z-d.g.position.z)-.35;
    if(u.slide){const k=Math.min(1,(performance.now()-u.slide.t0)/(u.slide.ms||450)),e=1-Math.pow(1-k,3),o=u.slide.o;   // t311: шаг или плавное отлетание монстра
      if(!u.slide.p0)u.slide.p0=o.position.clone();o.position.copy(u.slide.p0).multiplyScalar(1-e);o.position.y=Math.sin(k*Math.PI)*(u.slide.hop||.12);
      activeUntil=Math.max(activeUntil,now+350);if(k>=1){o.position.set(0,0,0);u.slide=null;}shadowDirty=true;}
    if(u.spin){if(curLt&&d.g.position.distanceToSquared(curLt)<25)rareShadow=true;u.spin.rotation.y+=dt*.9;u.spin.position.y=.08+Math.sin(t*2+d.g.position.x)*.03;}});
  // метки ходов
  const tg=targets();marks.forEach((m,i)=>{const q=tg[i];m.visible=!!q;if(q){const bz=S.phase==='move'&&bossStepCell(q[0],q[1]);m.material=bz?markBossMat:markMat;m.userData.boss=bz;const [x,z]=cellXZ(q[0],q[1]);m.position.set(x,inRoom(q[0],q[1])?.24:cell(q[0],q[1]).rev?(S.rules==='descent'?.07:.03):blockTopY(q[0],q[1])+.025,z);m.scale.setScalar(1+Math.sin(t*5)*.08);}});
  markMat.opacity=.6+Math.sin(t*5)*.25;markBossMat.opacity=.75+Math.sin(t*5)*.2;
  {const lc=window.lessonCells?window.lessonCells():[],k=(t/1.25)%1;
    lesMarks.forEach((m,i)=>{const q=lc[i];m.visible=!!q;if(q){const [x,z]=cellXZ(q[0],q[1]);m.position.set(x,(inRoom(q[0],q[1])?.24:cell(q[0],q[1]).rev?(S.rules==='descent'?.07:.03):blockTopY(q[0],q[1])+.025)+.012,z);m.scale.setScalar(1+k*.45);}});
    lesMat.opacity=.95*(1-k);}
  glowTopMat.opacity=.7+Math.sin(t*2.4)*.3;glowSideMat.opacity=.05+Math.sin(t*2.4)*.03;
  // дракон: во сне дышит, проснувшись — смотрит и машет крыльями
  const L=B.lair,aw=!!S.awake;
  const br=aw?Math.sin(t*6)*.04:Math.sin(t*1.4)*.03;L.body.scale.set(1+br,.62+br,1.45+br*.5);
  if(L.model){const sleep=!aw||!L.wake;L.model.visible=sleep;if(sleep)L.model.scale.set(1+br*.25,1+br*.6,1+br*.25);}   // дракон дышит во сне
  if(L.wake){L.wake.visible=aw;
    if(aw){const q=S.players[S.cur];let want=L.yaw;
      if(q&&(q.mode==='out'||q.mode==='back')){const [hx,hz]=cellXZ(q.r,q.c);want=Math.atan2(hx,hz);}
      let d=want-L.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));L.yaw+=d*Math.min(1,dt*2.5);if(Math.abs(d)>.01)shadowDirty=true;
      L.wake.rotation.y=L.yaw;L.wake.scale.set(1+br*.15,1+br*.3,1+br*.15);}}
  fireFx(now,dt,aw);
  L.head.rotation.y=aw?-.2+Math.sin(t*2)*.4:-.5;L.head.position.y=aw?.85+Math.sin(t*3)*.05:.45;
  L.eyeMat.emissiveIntensity=aw?3:0;L.eyes.forEach(e=>e.scale.y=aw?1:.25);
  L.wings.forEach((w,i)=>{w.rotation.z=(i?-1:1)*(aw?.9+Math.sin(t*8)*.5:.35)+(i?0:Math.PI);});
  L.light.color.setHex(aw?0xff5a22:0xffb347);L.light.intensity=(aw?3.4:2.4)+Math.sin(t*3)*.15;
  B.pitLight.intensity=S.rules==='descent'?0:.9+Math.sin(t*1.7)*.3;
  B.flames.forEach((f,j)=>{f.scale.y=1+Math.sin(t*12+j)*.12;});
  // настенные факелы: пламя мерцает, свет — у шести ближайших к центру кадра
  B.torches.forEach(o=>{const f=.85+Math.sin(t*9+o.ph)*.1+Math.sin(t*23+o.ph)*.06;o.f1.scale.set(1,f*1.1,1);o.d=o.pos.distanceToSquared(tgt);});
  const near=B.torches.slice().sort((a,b)=>a.d-b.d).slice(0,TL_POOL.length);
  TL_POOL.forEach((l,i)=>{const o=near[i];if(!o){l.intensity=0;return;}l.position.copy(o.pos);l.intensity=1.2*flick(now,o.ph*7)/.78;});
  // камера
  let fx,fz;
  const peeking=(focusI>=0||focusXZ)&&now<focusUntil;
  if(!peeking&&peekBack){tAz=peekBack.tAz;tEl=peekBack.tEl;distMul=peekBack.distMul;peekBack=null;focusI=-1;focusXZ=null;}
  const fp=peeking&&focusI>=0?S.players[focusI]:cur;
  if(peeking&&focusXZ){[fx,fz]=focusXZ;}
  else if((zoom===0||zoom===false)&&!peeking){fx=0;fz=0;}
  else if(fp){if(fp.mode==='room'||fp.r==null){fx=0;fz=0;}else{[fx,fz]=cellXZ(fp.r,fp.c);}}
  const held=camHeld();if(held&&panXZ)userUntil=Math.max(userUntil,now+8000);   // t203: держим сдвиг, пока палец на поле
  if(now>userUntil){/* камера сама держит ходящего героя */panXZ=null;}
  const dc=DESC_CAM();if(dc&&S.cur!==panCur){panCur=S.cur;if(!held)panXZ=null;}   // новый ход — камера снова к ходящему
  if(dc&&panXZ&&!peeking){fx=panXZ[0];fz=panXZ[1];}   // t180: сдвинутое вручную место
  tgt.x+=((fx||0)-tgt.x)*Math.min(1,dt*3);tgt.z+=((fz||0)-tgt.z)*Math.min(1,dt*3);
  const ov=(zoom===0||zoom===false)&&!peeking;
  if(ov!==ovw){ovw=ov;if(ov){tAz=dc?.55:0;tEl=1.2;}else{tAz=.55;tEl=.95;}}
  if(dc){tAz=.55;if(ptr.size===0&&!ov&&!peeking)tEl=zoom===3?.85:.95;}   // t180: в «Спуске» камера не крутится
  // как в 2D: в обзоре тьма мягче, вблизи — гуще, и свет факелов виден ярче
  hemi.intensity+=((ov?.8:.42)-hemi.intensity)*.08;
  {const ka=1-Math.pow(.9,dt*60);az+=(tAz-az)*ka;el+=(tEl-el)*ka;}   // t203: сглаживание по времени, а не по числу кадров (при 30/60/120 FPS одинаково)
  distMul=clampMul(distMul);   // t114: что бы ни накопилось (щипок, колесо, возврат после «подглядывания») — камера не уйдёт за пределы
  const want=Math.min(camMax()*(dc?1.18:1),Math.max(CAM_MIN,(peeking&&(zoom===0||zoom===false)?12:zoomDist()*(dc&&ov?1.18:1))*distMul));   // t180: обзор под углом .55 — чуть дальше, чтобы углы поля влезли
  dist+=(want-dist)*Math.min(1,dt*4);
  cam.position.set(tgt.x+Math.sin(az)*Math.cos(el)*dist,Math.sin(el)*dist,tgt.z+Math.cos(az)*Math.cos(el)*dist);cam.lookAt(tgt.x,0,tgt.z);
  moon.position.set(tgt.x-8,14,tgt.z+6);moon.target.position.set(tgt.x,0,tgt.z);
  // камера сдвинулась (пан/зум/вращение/следование) — полный FPS; фигурки «лицом к игроку» поворачиваются — тень пересчитаем один раз, когда камера остановится
  const camMoved=cam.position.distanceToSquared(camPrev)>1e-6;camPrev.copy(cam.position);if(camMoved)camMovedAt=now;
  const hasSlide=!!(B&&B.deco&&B.deco.some(d=>d&&d.g.userData.slide));
  const moving=shadowDirty||camMoved||B.anim.length>0||hasSlide||ptr.size>0||!!S.awake||(typeof busy!=='undefined'&&busy)||now<focusUntil;
  if(moving)activeUntil=Math.max(activeUntil,now+300);
  // тени: только при реальных изменениях; редкий пересчёт (1.5 с) — лишь когда рядом со светом героя дышит дракон или крутится предмет
  if(shadowDirty||(rareShadow&&now-lastShadow>1500)||(camMovedAt>lastShadow&&now-camMovedAt>200)){R.shadowMap.needsUpdate=true;shadowDirty=false;lastShadow=now;}
  R.render(SC,cam);
  if(S.rules==='hunt'&&now-hedgeAt>120){hedgeAt=now;huntEdge();}
  // если телефон не тянет (кадр дольше ~30 мс два секунды подряд) — сначала меньше пикселей, потом без теней
  // автодеградация: при полном FPS — интервал между подряд идущими кадрами (отражает и GPU), в простое — время работы кадра;
  // пропуски кадров троттлинга в замер не попадают, ложного срабатывания нет
  const work=performance.now()-now,sample=Math.min(50,consecutive?Math.max(interval,work):work);   // как раньше dt: один долгий кадр (сборка поля) не валит среднее
  fpsAcc+=sample/1000;fpsN++;if(fpsAcc>2||fpsN>=60){const ms=fpsAcc/fpsN*1000;fpsAcc=0;fpsN=0;
    if(ms>30&&perfLevel<2){perfLevel++;if(perfLevel===1){DPR=1;R.setPixelRatio(1);rectKey='';}else{R.shadowMap.enabled=false;SC.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true);});}}}
}
requestAnimationFrame(frame);
// для автотестов: где на экране метка хода
window.__heroFig={load:loadFig,get:k=>FIG[k],kind:heroKind,scale:heroK};   // fx3: экран выбора героя берёт модели отсюда
window.__3d={R,cam,cv,loader,B:()=>B,FIG:()=>FIG,tokens:()=>tokens,edgeOpen,info:()=>({arches:B?B.arches.size:-1,calls:R.info.render.calls,tri:R.info.render.triangles,rect:cv.style.cssText,cam:cam.position.toArray().map(v=>+v.toFixed(2))}),
  markerScreen(i){const m=marks[i];if(!m||!m.visible)return null;const v=m.position.clone().project(cam),b=cv.getBoundingClientRect();return {x:b.left+(v.x+1)/2*b.width,y:b.top+(1-v.y)/2*b.height};},
  look(x,z,o={}){tgt.x=x;tgt.z=z;if(o.az!=null)tAz=az=o.az;if(o.el!=null)tEl=el=o.el;if(o.distMul!=null)distMul=o.distMul;if(o.zoom!=null)zoom=o.zoom;if(o.peek){focusXZ=[x,z];focusI=-2;focusUntil=performance.now()+(o.ms||1e7);userUntil=0;}else{userUntil=performance.now()+1e7;focusUntil=0;focusI=-1;}}};

// --- при запуске всё грузится в память: картинки, звуки и 3D-модели; пока идёт загрузка — вращается d20
(function preloadAll(){
  const list=(window.ASSETS||[]).slice();if(!list.length)return;
  const figKeys=new Set(Object.keys(FIG));Object.values(EV3).concat(Object.values(MON3)).forEach(([k])=>{ensureFig(k);figKeys.add(k);});
  const total=list.length+figKeys.size;let done=0;
  loader.show(total,'Загружаем подземелье…');
  const tick=()=>{loader.step(++done);const s2=document.querySelector('#ld3d .s');if(s2)s2.textContent=`Загружаем подземелье… ${Math.round(done/total*100)}%`;};
  window.__IMGS=[];
  const one=async u=>{try{
      if(/\.(jpe?g|png|webp)$/i.test(u)&&!u.startsWith('models/')){const im=new Image();im.src=u;window.__IMGS.push(im);await (im.decode?im.decode():new Promise(r=>{im.onload=im.onerror=r;})).catch(()=>{});}
      else{const r=await fetch(u);await r.arrayBuffer();}
    }catch(e){}tick();};
  const q=list.slice();
  const worker=async()=>{while(q.length)await one(q.shift());};
  Promise.all(Array.from({length:6},worker)).then(()=>{
    // звуки — сразу готовые объекты Audio (файлы уже в кеше браузера)
    try{if(!(window.AudioContext||window.webkitAudioContext))Object.keys(SFX).forEach(k=>{if(!sfxCache[k]){sfxCache[k]=new Audio(SFX[k]);sfxCache[k].preload='auto';}});}catch(e){}   // t135: с Web Audio звуки играют из памяти (sbuf)
    return Promise.all([...figKeys].map(k=>loadFig(k).then(tick,tick)));
  }).then(()=>loader.hide());
})();

// t311: плавный перелёт монстра при отталкивании (если клетка уже перестроена или будет перестроена в syncDeco)
window.monKnockAnim=function(fromR,fromC,toR,toC){
  try{
    if(fromR===toR&&fromC===toC)return false;
    const k=typeof cell==='function'&&cell(toR,toC);
    if(k){k.from=[fromR,fromC];k.fly=1;}
    if(B&&B.deco){
      const d=B.deco[toR*N+toC];
      if(d&&d.g&&d.g.children&&d.g.children.length){
        const host=d.g.children.find(ch=>ch&&ch.isGroup&&ch.children&&ch.children.length>=2)||d.g.children[0];
        if(host&&k&&k.from){
          const [fx,fz]=cellXZ(fromR,fromC),[tx,tz]=cellXZ(toR,toC),distC=Math.max(1,Math.hypot(toR-fromR,toC-fromC));
          host.position.set(fx-tx,0,fz-tz);
          d.g.userData.slide={o:host,t0:performance.now(),ms:Math.round(280+Math.min(2,distC-1)*70),hop:.34+Math.min(.14,(distC-1)*.06),fly:true};
          k.from=null;k.fly=null;shadowDirty=true;activeUntil=Math.max(activeUntil,performance.now()+600);
        }
      }
    }
    return true;
  }catch(e){return false;}
};
window.__monSlideInfo=function(r,c){
  if(!B||!B.deco)return null;
  const d=B.deco[r*N+c];if(!d)return null;
  const sl=d.g.userData.slide;
  const host=sl?sl.o:(d.g.children.find(ch=>ch&&ch.isGroup&&ch.children&&ch.children.length>=2)||d.g.children[0]);
  return {active:!!sl,ms:sl?sl.ms:0,fly:sl?!!sl.fly:false,pos:host?[+host.position.x.toFixed(3),+host.position.y.toFixed(3),+host.position.z.toFixed(3)]:null};
};

})();
// t226: снежная рамка поля (.xmasframe) убрана — снег только в меню


// ===== t335: отдача фигурки назад-вперёд при получении урона =====
window.hitFx=function(who){
  try{
    if(!who||!B)return;
    const now=performance.now();
    if(who.hero&&typeof S!=='undefined'&&S&&S.players){
      const i=S.players.indexOf(who.hero),T=i>=0&&tokens.get(i);
      if(T){T._hit={t0:now,ms:260};activeUntil=Math.max(activeUntil,now+350);}
      return;
    }
    if(who.r!=null&&who.c!=null&&B.deco){
      const d=B.deco[who.r*N+who.c];
      if(d&&d.g){d.g.userData._hit={t0:now,ms:260,bx:d.g.position.x,bz:d.g.position.z,yaw:B.monYaw.get(who.r*N+who.c)||0};activeUntil=Math.max(activeUntil,now+350);}
    }
  }catch(e){}
};
