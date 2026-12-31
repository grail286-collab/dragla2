
/* ---------- поле ---------- */
const cv=$('board'),fxc=$('fx'),dkc=$('dark'),stage=$('stage'),box=$('box');
box.addEventListener('scroll',hedgeSoon,{passive:true});addEventListener('resize',hedgeSoon);
const bgx=cv.getContext('2d',{alpha:false}),fxx=fxc.getContext('2d'),dkx=dkc.getContext('2d');
// вид поля: «подземелье» (коридоры, скала, свет факелов) или «классика» (плитки со стрелками)
let VIEW='dungeon';try{const v=localStorage.getItem('dragon-view');if(v==='classic'||v==='dungeon')VIEW=v;}catch(e){}
const DUN=()=>VIEW==='dungeon';
let ctx=bgx;
let W=630;
function size(){
  const bw=box.clientWidth,bh=box.clientHeight;
  const fit=Math.floor(Math.min(bw,bh)/N)*N;
  const zc=Math.max(28,Math.floor(Math.min(bw,bh)/21)*3);   // клетка в крупном виде — одинаковая на всех картах
  if(zoom===null)zoom=2;
  W=zoom?Math.max(fit,Math.round(zc*N*(zoom>=2?1.5:1))):fit;
  // плотность пикселей: не больше 2 и не больше ~2000 px по стороне — иначе на телефоне холст огромный
  const dpr=introOn?Math.max(1,Math.min(6,2600/W)):Math.max(1,Math.min(window.devicePixelRatio||1,2,(zoom>=2?1900:1500)/W));   // при облёте поле рисуется крупнее — приближение остаётся чётким
  const zb=$('bZoom'),big=zoom>=2||zoom===true;zb.classList.toggle('big',!!big);
  if(S&&coopOn()&&!introOn){const zm=zoom===3?1:zoom===2?2:3;zb.dataset.z=zm;zb.title=zb.ariaLabel=`Масштаб: вид ${zm} из 3 (${['ближний','дальше','ещё дальше'][zm-1]}) — нажми, чтобы сменить`;}
  else{delete zb.dataset.z;zb.title=zb.ariaLabel=(zoom===3?'Отдалить (сейчас самый близкий вид)':big?'Отдалить':zoom===1?'Показать всё подземелье':'Самый близкий вид');}
  $('bZoom').disabled=false;
  // размер не поменялся (всплыло окно, спряталась полоска сна дракона) — холсты не пересоздаём: это самая дорогая операция
  const key=W+'|'+dpr+'|'+N;if(key===size.key){darkSig='';boardDirty=true;boardFull=true;fxRects=[[0,0,W,W]];return;}size.key=key;
  stage.style.width=W+'px';stage.style.height=W+'px';
  darkSig='';
  for(const [c,x] of [[cv,bgx],[dkc,dkx],[fxc,fxx]]){c.style.width=W+'px';c.style.height=W+'px';c.width=Math.round(W*dpr);c.height=Math.round(W*dpr);x.setTransform(dpr,0,0,dpr,0,0);}
  boardDirty=true;boardFull=true;fxRects=[[0,0,W,W]];
}
function follow(){
  if(!S)return;
  const p=P(),s=W/N;
  let r=p.r,c=p.c;if(p.mode==='room'||S.phase==='exit'){r=C;c=C;}
  box.scrollTo({left:c*s+s/2-box.clientWidth/2,top:r*s+s/2-box.clientHeight/2,behavior:'smooth'});
}
function arrow(x,y,s,k,col,lw){
  arrowShape(x,y,s,k,'rgba(4,8,20,.85)',lw+Math.max(2,s*0.06),true);
  arrowShape(x,y,s,k,col,lw,false);
}
function arrowShape(x,y,s,k,col,lw,outline){
  const [dr,dc]=D[k],L=s*0.32,h=s*0.15;
  ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=lw;ctx.lineCap='round';ctx.lineJoin='round';
  const ex=x+dc*L,ey=y+dr*L;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
  ctx.beginPath();ctx.moveTo(ex+dc*h*0.4,ey+dr*h*0.4);
  ctx.lineTo(ex-dc*h+dr*h*0.7,ey-dr*h+dc*h*0.7);ctx.lineTo(ex-dc*h-dr*h*0.7,ey-dr*h-dc*h*0.7);ctx.closePath();ctx.fill();if(outline)ctx.stroke();
}
let COL=null,TG=null;const PCOL={};const pcol=q=>PCOL[q.color]||(PCOL[q.color]=css(q.color));
/* ---------- игровая сетка: скруглённые ячейки с тонкой рамкой и ромбиками на стыках ---------- */
const GRID={bg:'#060d1d',
  fog:{fill:['#111d36','#0c1529'],edge:'#2a3f63',hi:'rgba(140,175,225,.10)'},
  open:{fill:['#1f3a66','#162b4f'],edge:'#5d7fb3',hi:'rgba(190,215,255,.22)'},
  dead:{fill:['#0a1222','#070d1a'],edge:'#1e2d49',hi:'rgba(140,175,225,.05)'},
  joint:'#3b5583',jointHi:'#7f9cc9'};
function rrect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
// ячейка рисуется один раз в спрайт и потом просто копируется — это в разы быстрее
const CELL_SPRITES={};
function gridCell(x,y,s,kind){
  const dpr=bgx.getTransform().a,key=kind+'|'+s+'|'+dpr;
  let sp=CELL_SPRITES[key];
  if(!sp){
    sp=document.createElement('canvas');sp.width=Math.ceil(s*dpr);sp.height=Math.ceil(s*dpr);
    const keep=ctx;ctx=sp.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
    gridCellPaint(0,0,s,kind);ctx=keep;CELL_SPRITES[key]=sp;
  }
  ctx.drawImage(sp,x,y,s,s);
}
// разведанная плитка — каменная кладка (пиксель-арт), тупик — та же кладка, но затемнённая
const DECOR=new Image();
DECOR.onload=()=>{for(const k in CELL_SPRITES)delete CELL_SPRITES[k];boardDirty=true;boardFull=true;};
DECOR.src='img/decor.png';
const FLOOR=new Image();
FLOOR.onload=()=>{for(const k in CELL_SPRITES)delete CELL_SPRITES[k];boardDirty=true;boardFull=true;};
FLOOR.src='img/floor-tiles.jpg';
const STONE=new Image();
STONE.onload=()=>{for(const k in CELL_SPRITES)delete CELL_SPRITES[k];boardDirty=true;boardFull=true;};
STONE.src='img/tile-stone.png';
function gridCellPaint(x,y,s,kind){
  if((kind==='open'||kind==='dead')&&STONE.complete&&STONE.naturalWidth){
    const pad=Math.max(0.5,s*0.02);
    ctx.imageSmoothingEnabled=s<STONE.naturalWidth*0.75;   // пиксели не размываем при увеличении
    ctx.drawImage(STONE,x+pad,y+pad,s-pad*2,s-pad*2);
    if(kind==='dead'){ctx.fillStyle='rgba(2,5,14,.62)';rrect(x+pad,y+pad,s-pad*2,s-pad*2,Math.max(2,s*0.12));ctx.fill();}
    return;
  }
  const g=GRID[kind],pad=Math.max(1,s*0.045),r=Math.max(2,s*0.14);
  const gr=ctx.createLinearGradient(0,y,0,y+s);gr.addColorStop(0,g.fill[0]);gr.addColorStop(1,g.fill[1]);
  rrect(x+pad,y+pad,s-pad*2,s-pad*2,r);ctx.fillStyle=gr;ctx.fill();
  ctx.lineWidth=Math.max(1,s*0.03);ctx.strokeStyle=g.edge;ctx.stroke();
  // внутренний блик по верхней кромке
  rrect(x+pad*2,y+pad*2,s-pad*4,s-pad*4,Math.max(1,r-pad));ctx.lineWidth=1;ctx.strokeStyle=g.hi;ctx.stroke();
}
function jointAt(r,c,s){
  const near=[[r-1,c-1],[r-1,c],[r,c-1],[r,c]];
  if(near.some(([a,b])=>inB(a,b)&&(inRoom(a,b)||inChasm(a,b))))return;
  const d=Math.max(1.5,s*0.07),x=c*s,y=r*s;
  ctx.beginPath();ctx.moveTo(x,y-d);ctx.lineTo(x+d,y);ctx.lineTo(x,y+d);ctx.lineTo(x-d,y);ctx.closePath();
  ctx.fillStyle=near.some(([a,b])=>walkable(a,b)&&cell(a,b).rev)?GRID.jointHi:GRID.joint;ctx.fill();
}
// одна клетка статичного слоя: фон, ячейка, стрелки, значок события, ромбики на её углах, пунктир контура
// ---------- вид «подземелье» ----------
// постоянный «случайный» узор клетки: одинаков при каждой перерисовке и на всех телефонах
const hsh=(r,c,k=0)=>{let h=(r*73856093)^(c*19349663)^(k*83492791);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
// прямоугольники коридора: середина плитки и рукава к выходам (не выходят за клетку)
function dunRects(x,y,s,arrows,grow){
  const a=0.17*s-grow,b=0.83*s+grow,cl=([X,Y,w,h])=>{const x0=Math.max(X,x),y0=Math.max(Y,y),x1=Math.min(X+w,x+s),y1=Math.min(Y+h,y+s);return[x0,y0,x1-x0,y1-y0];};
  const out=[[x+a,y+a,b-a,b-a]];
  arrows.forEach(d=>{if(d==='U')out.push([x+a,y,b-a,a]);if(d==='D')out.push([x+a,y+b,b-a,s-b]);if(d==='L')out.push([x,y+a,a,b-a]);if(d==='R')out.push([x+b,y+a,s-b,b-a]);});
  return out.map(cl);
}
// основание стены — неровная кладка из блоков разной длины и глубины вдоль края пола
function masonry([x0,y0,x1,y1,sd],s,seed){
  const horiz=sd==='T'||sd==='B',len=horiz?Math.abs(x1-x0):Math.abs(y1-y0),st=horiz?Math.min(x0,x1):Math.min(y0,y1);
  const dir=sd==='T'||sd==='L'?1:-1;   // куда от линии стены «внутрь» пола
  let t=0,j=0;ctx.lineWidth=Math.max(1,s*0.012);
  while(t<len-0.5){
    let L=Math.min(len-t,s*(0.1+hsh(seed,j,1)*0.14));if(len-t-L<s*0.05)L=len-t;const dp=s*(0.035+hsh(seed,j,2)*0.07);
    const a=st+t;let rx,ry,rw,rh;
    if(horiz){rx=a;rw=L;rh=dp;ry=dir>0?y0:y0-dp;}else{ry=a;rh=L;rw=dp;rx=dir>0?x0:x0-dp;}
    const tone=62+Math.floor(hsh(seed,j,3)*26);
    ctx.fillStyle=`rgb(${tone+8},${tone},${tone-8})`;ctx.fillRect(rx,ry,rw,rh);
    ctx.fillStyle='rgba(0,0,0,.18)';if(horiz)ctx.fillRect(rx,dir>0?ry:ry+rh*0.5,rw,rh*0.5);else ctx.fillRect(dir>0?rx:rx+rw*0.5,ry,rw*0.5,rh);
    // светлая грань блока со стороны пола и тёмные швы между блоками
    ctx.fillStyle='rgba(205,185,150,.45)';
    if(horiz)ctx.fillRect(rx,dir>0?ry+rh-Math.max(1,s*0.01):ry,rw,Math.max(1,s*0.01));else ctx.fillRect(dir>0?rx+rw-Math.max(1,s*0.01):rx,ry,Math.max(1,s*0.01),rh);
    ctx.fillStyle='rgba(0,0,0,.7)';
    if(horiz)ctx.fillRect(rx+rw-Math.max(1,s*0.01),ry,Math.max(1,s*0.01),rh);else ctx.fillRect(rx,ry+rh-Math.max(1,s*0.01),rw,Math.max(1,s*0.01));
    t+=L;j++;
  }
}
// стены коридора на плитке: отрезки [x0,y0,x1,y1,сторона], сторона — где стена относительно пола (T сверху, B снизу, L слева, R справа)
function wallEdges(x,y,s,arrows){
  const a=0.17*s,b=0.83*s,A=new Set(arrows),e=[];
  if(!A.has('U'))e.push([x+a,y+a,x+b,y+a,'T']);if(!A.has('D'))e.push([x+a,y+b,x+b,y+b,'B']);
  if(!A.has('L'))e.push([x+a,y+a,x+a,y+b,'L']);if(!A.has('R'))e.push([x+b,y+a,x+b,y+b,'R']);
  if(A.has('U'))e.push([x+a,y,x+a,y+a,'L'],[x+b,y,x+b,y+a,'R']);
  if(A.has('D'))e.push([x+a,y+b,x+a,y+s,'L'],[x+b,y+b,x+b,y+s,'R']);
  if(A.has('L'))e.push([x,y+a,x+a,y+a,'T'],[x,y+b,x+a,y+b,'B']);
  if(A.has('R'))e.push([x+b,y+a,x+s,y+a,'T'],[x+b,y+b,x+s,y+b,'B']);
  return e;
}
const isTorch=(r,c,k)=>k.rev&&k.arrows.length<4&&hsh(r,c,99)<0.12;
// скала — бесшовная текстура сланца на всё поле (узор привязан к полю, стыков между клетками нет)
const ROCK_IMG=new Image();ROCK_IMG.onload=()=>{rockPat=null;if(typeof boardDirty!=='undefined'){boardDirty=true;boardFull=true;}};ROCK_IMG.src='img/rock-black.jpg';
let rockPat=null,rockKey='';
function rockFill(s){
  if(!(ROCK_IMG.complete&&ROCK_IMG.naturalWidth))return'#26221f';
  const key=s+'|'+(ctx===bgx);
  if(!rockPat||rockKey!==key){rockPat=ctx.createPattern(ROCK_IMG,'repeat');rockKey=key;
    const k=s*10/ROCK_IMG.naturalWidth;try{rockPat.setTransform(new DOMMatrix().scale(k,k));}catch(e){}}
  return rockPat;
}
function paintRock(x,y,s,r,c){
  ctx.fillStyle=rockFill(s);ctx.fillRect(x,y,s,s);
  ctx.fillStyle='rgba(4,3,3,.35)';ctx.fillRect(x,y,s,s);   // почти чёрная порода
}
// выходы, которые реально ведут дальше: в открытую соседнюю клетку — только если и у неё есть выход навстречу
// (иначе на поле был бы «обрубок» коридора, упирающийся в стену соседа, — выглядит как проход, а пройти нельзя)
function liveArrows(r,c,k){return k.arrows.filter(d=>{const nr=r+D[d][0],nc=c+D[d][1];if(!inB(nr,nc))return false;if(!walkable(nr,nc))return true;const t=cell(nr,nc);return !t.rev||t.arrows.includes(OPP[d]);});}
function paintDunCell(r,c,s,k0,here){
  const x=c*s,y=r*s;
  paintRock(x,y,s,r,c);
  if(!k0.rev)return;
  const k={...k0,arrows:liveArrows(r,c,k0)};
  ctx.fillStyle='rgba(5,4,4,.85)';dunRects(x,y,s,k.arrows,s*0.07).forEach(q=>ctx.fillRect(...q));   // тёмная кромка стены, без светлого контура
  const fl=dunRects(x,y,s,k.arrows,0);
  ctx.save();ctx.beginPath();fl.forEach(q=>ctx.rect(...q));ctx.clip();
  // пол: одна из 6 каменных плит атласа, случайно повёрнутая (вид каждой клетки постоянен)
  if(FLOOR.complete&&FLOOR.naturalWidth){const i=Math.floor(hsh(r,c,11)*6)%6,rot=Math.floor(hsh(r,c,12)*4)%4,ts=FLOOR.naturalWidth/3;
    ctx.save();ctx.translate(x+s/2,y+s/2);ctx.rotate(rot*Math.PI/2);ctx.imageSmoothingEnabled=true;
    ctx.drawImage(FLOOR,(i%3)*ts,Math.floor(i/3)*ts,ts,ts,-s/2,-s/2,s,s);ctx.restore();}
  else if(STONE.complete&&STONE.naturalWidth){ctx.imageSmoothingEnabled=s<STONE.naturalWidth*0.75;ctx.drawImage(STONE,x-s*0.1,y-s*0.1,s*1.2,s*1.2);}
  else{ctx.fillStyle='#5a5048';ctx.fillRect(x,y,s,s);}
  ctx.fillStyle='rgba(125,82,42,.26)';ctx.fillRect(x,y,s,s);
  // у каждой плиты своя яркость (от обычной до тёмной) и изредка свой оттенок камня — зеленее (мох, сырость) или синее (холодный сланец)
  {const dk=hsh(r,c,13);if(dk>0.3){ctx.fillStyle=`rgba(8,6,4,${((dk-0.3)/0.7*0.42).toFixed(3)})`;ctx.fillRect(x,y,s,s);}
   const tn=hsh(r,c,14);
   if(tn<0.14){ctx.fillStyle=`rgba(60,110,50,${(0.1+tn*0.9).toFixed(3)})`;ctx.fillRect(x,y,s,s);}
   else if(tn>0.86){ctx.fillStyle=`rgba(50,80,140,${(0.1+(1-tn)*0.9).toFixed(3)})`;ctx.fillRect(x,y,s,s);}}
  // объёмные стены: мягкая тень от стены на полу (сверху и слева — гуще: свет падает снизу-справа от факела героя)
  const we=wallEdges(x,y,s,k.arrows),aw=s*0.2;
  if(s>=12)we.forEach((e,i)=>masonry(e,s,r*131+c*17+i));
  we.forEach(([x0,y0,x1,y1,sd])=>{const v=sd==='T'||sd==='B',nx=sd==='L'?1:sd==='R'?-1:0,ny=sd==='T'?1:sd==='B'?-1:0;
    const gx0=v?x0:x0,gy0=v?y0:y0,g=ctx.createLinearGradient(gx0,gy0,gx0+nx*aw,gy0+ny*aw),a=sd==='T'||sd==='L'?0.66:0.4;
    g.addColorStop(0,`rgba(0,0,0,${a})`);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;
    if(v)ctx.fillRect(Math.min(x0,x1),sd==='T'?y0:y0-aw,Math.abs(x1-x0),aw);else ctx.fillRect(sd==='L'?x0:x0-aw,Math.min(y0,y1),aw,Math.abs(y1-y0));});
  ctx.restore();
  // кромка стены на стороне скалы: мягкий отсвет на верхнем и левом гребне — стена кажется выше пола
  const o=s*0.07,bw=s*0.1;
  we.forEach(([x0,y0,x1,y1,sd])=>{if(sd!=='T'&&sd!=='L')return;
    if(sd==='T'){const g=ctx.createLinearGradient(0,y0-o,0,y0-o-bw);g.addColorStop(0,'rgba(170,140,104,.3)');g.addColorStop(1,'rgba(170,140,104,0)');ctx.fillStyle=g;ctx.fillRect(Math.min(x0,x1)-o,y0-o-bw,Math.abs(x1-x0)+2*o,bw);}
    else{const g=ctx.createLinearGradient(x0-o,0,x0-o-bw,0);g.addColorStop(0,'rgba(170,140,104,.24)');g.addColorStop(1,'rgba(170,140,104,0)');ctx.fillStyle=g;ctx.fillRect(x0-o-bw,Math.min(y0,y1)-o,bw,Math.abs(y1-y0)+2*o);}});
  if(s>=16){ctx.lineCap='round';
    // декор: кости, череп, мох, лужа, камни, бочка, доски — местами; набор зависит от глубины
    const v=hsh(r,c,70),rg=ring(r,c);
    if(v<0.32&&DECOR.complete&&DECOR.naturalWidth){
      const set=rg>=6?[2,2,3,3,4,6,5]:rg>=4?[0,1,4,5,6,3,0]:[1,0,4,1,0,6];
      const id=set[Math.floor(hsh(r,c,71)*set.length)%set.length],sz=s*(id===5?0.4:0.46)*(0.85+hsh(r,c,72)*0.3);
      const px=x+s*(0.5+(hsh(r,c,73)<0.5?-1:1)*0.14),py=y+s*(0.5+(hsh(r,c,74)<0.5?-1:1)*0.14);
      ctx.save();ctx.globalAlpha=0.92;ctx.imageSmoothingEnabled=true;
      if(id!==5&&hsh(r,c,75)<0.5){ctx.translate(px,py);ctx.scale(-1,1);ctx.translate(-px,-py);}   // зеркалим для разнообразия (бочку — нет)
      ctx.drawImage(DECOR,id*128,0,128,128,px-sz/2,py-sz/2,sz,sz);ctx.restore();}
    if(k.arrows.length===1){ctx.strokeStyle='rgba(220,220,230,.35)';ctx.lineWidth=1;const cx=x+s*0.8,cy=y+s*0.2;for(let i=1;i<=3;i++){ctx.beginPath();ctx.arc(cx,cy,s*0.08*i,1.57,3.14);ctx.stroke();}ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx-s*0.24,cy+s*0.24);ctx.stroke();}}
  if(s>=14&&isTorch(r,c,k)){const d=['U','L','R','D'].find(q=>!k.arrows.includes(q)),o=s*0.33,tx=x+s/2+(d==='L'?-o:d==='R'?o:0),ty=y+s/2+(d==='U'?-o:d==='D'?o:0);
    ctx.fillStyle='#5a3a1a';ctx.fillRect(tx-s*0.03,ty-s*0.02,s*0.06,s*0.15);
    const f=ctx.createRadialGradient(tx,ty-s*0.04,0,tx,ty-s*0.04,s*0.11);f.addColorStop(0,'#fff6c0');f.addColorStop(.4,'#ffb030');f.addColorStop(1,'rgba(255,80,0,0)');ctx.fillStyle=f;ctx.beginPath();ctx.arc(tx,ty-s*0.04,s*0.11,0,7);ctx.fill();}
  // на плитке героя — маленькие золотые стрелки у выходов
  if(here)k.arrows.forEach(d=>{const [dr,dc]=D[d],cx=x+s/2+dc*s*0.36,cy=y+s/2+dr*s*0.36,w=s*0.09;ctx.fillStyle=COL.gold;ctx.beginPath();
    ctx.moveTo(cx+dc*w,cy+dr*w);ctx.lineTo(cx-dc*w*0.3+dr*w,cy-dr*w*0.3+dc*w);ctx.lineTo(cx-dc*w*0.3-dr*w,cy-dr*w*0.3-dc*w);ctx.closePath();ctx.fill();});
}
function paintCell(r,c,s,clip){
  const x=c*s,y=r*s,k=cell(r,c),col=COL;
  if(clip){ctx.save();ctx.beginPath();ctx.rect(x,y,s,s);ctx.clip();}
  if(DUN()){
    paintDunCell(r,c,s,k,alive(P())&&P().r===r&&P().c===c);
    if(k.visited&&k.ev){const ex=x+s*0.22,ey=y+s*0.22;ctx.fillStyle='rgba(10,8,6,.85)';ctx.beginPath();ctx.arc(ex,ey,s*0.17,0,7);ctx.fill();
      ctx.strokeStyle=BAD[k.ev]?col.fire:col.gold;ctx.lineWidth=Math.max(1,s*0.03);ctx.stroke();
      ctx.fillStyle=BAD[k.ev]?col.fire:k.ev==='bomb'?col.sleep:col.gold;ctx.font=`800 ${s*0.22}px ${col.body}`;ctx.fillText(GLYPH[k.ev],ex,ey+1);}
    if(k.scar)paintScar(x,y,s,k.scar);
    if(k.stash)paintStash(x,y,s,k.stash);
    if(burning(r,c)){const g=ctx.createRadialGradient(x+s/2,y+s*0.6,s*0.05,x+s/2,y+s/2,s*0.75);
      g.addColorStop(0,'rgba(255,190,70,.62)');g.addColorStop(.6,'rgba(250,110,35,.5)');g.addColorStop(1,'rgba(205,40,20,.5)');ctx.fillStyle=g;ctx.fillRect(x,y,s,s);}
    if(clip){contour(s);ctx.restore();}
    return;
  }
  ctx.fillStyle=GRID.bg;ctx.fillRect(x,y,s,s);
  const isDead=dead(r,c);
  gridCell(x,y,s,!k.rev?'fog':isDead?'dead':'open');
  if(isDead){ctx.strokeStyle=col.muted;ctx.lineWidth=Math.max(1.2,s*0.045);ctx.globalAlpha=.45;
    const m=s*0.62,e=s*0.86;ctx.beginPath();ctx.moveTo(x+m,y+m);ctx.lineTo(x+e,y+e);ctx.moveTo(x+e,y+m);ctx.lineTo(x+m,y+e);ctx.stroke();ctx.globalAlpha=1;}
  if(k.rev){const here=alive(P())&&P().r===r&&P().c===c,ac=here?col.gold:col.ink;
    k.arrows.forEach(d=>arrow(x+s/2,y+s/2,s,d,ac,Math.max(1.6,s*0.075)));
    ctx.fillStyle='rgba(4,8,20,.85)';ctx.beginPath();ctx.arc(x+s/2,y+s/2,Math.max(1.6,s*0.075)+Math.max(1,s*0.03),0,7);ctx.fill();
    ctx.fillStyle=ac;ctx.beginPath();ctx.arc(x+s/2,y+s/2,Math.max(1.6,s*0.075),0,7);ctx.fill();}
  if(k.visited&&k.ev){ctx.fillStyle=BAD[k.ev]?col.fire:k.ev==='bomb'?col.sleep:col.good;ctx.font=`800 ${s*0.3}px ${col.body}`;ctx.fillText(GLYPH[k.ev],x+s*0.2,y+s*0.22);}
  if(k.scar)paintScar(x,y,s,k.scar);
  if(k.stash)paintStash(x,y,s,k.stash);
  if(burning(r,c)){const g=ctx.createRadialGradient(x+s/2,y+s*0.6,s*0.05,x+s/2,y+s/2,s*0.75);
    g.addColorStop(0,'rgba(255,190,70,.62)');g.addColorStop(.6,'rgba(250,110,35,.5)');g.addColorStop(1,'rgba(205,40,20,.5)');ctx.fillStyle=g;ctx.fillRect(x,y,s,s);}
  if(clip){
    jointAt(r,c,s);jointAt(r,c+1,s);jointAt(r+1,c,s);jointAt(r+1,c+1,s);
    contour(s);ctx.restore();
  }
}
// мешок погибшего героя (зомби — зелёная рамка) и кобольд с добычей
const DEAD_IMG=new Image(),KOBOLD_IMG=new Image();
DEAD_IMG.onload=KOBOLD_IMG.onload=()=>{if(typeof boardDirty!=='undefined'){boardDirty=true;boardFull=true;}};
DEAD_IMG.src='img/dead_hero_on_map.jpg';KOBOLD_IMG.src='img/kobold-map.png';
function paintStash(x,y,s,st){
  if(st.kind==='kobold'){   // кобольд с добычей — круглый портрет в золотом кольце
    const cx=x+s/2,cy=y+s/2,R=s*0.4;
    ctx.fillStyle='rgba(4,8,20,.85)';ctx.beginPath();ctx.arc(cx,cy,R+Math.max(1.5,s*0.04),0,7);ctx.fill();
    if(KOBOLD_IMG.complete&&KOBOLD_IMG.naturalWidth){ctx.imageSmoothingEnabled=true;ctx.drawImage(KOBOLD_IMG,cx-R,cy-R,R*2,R*2);}
    ctx.strokeStyle=COL.gold;ctx.lineWidth=Math.max(1.5,s*0.05);ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke();
    if(st.left!=null&&s>=14){const bx=x+s*0.8,by=y+s*0.2,br=s*0.15;ctx.fillStyle=COL.fire;ctx.beginPath();ctx.arc(bx,by,br,0,7);ctx.fill();
      ctx.fillStyle='#fff';ctx.font=`800 ${s*0.2}px ${COL.body}`;ctx.fillText(String(st.left),bx,by+1);}
    return;}
  const im=DEAD_IMG,pad=s*0.12,w=s-pad*2;
  ctx.save();rrect(x+pad,y+pad,w,w,Math.max(2,s*0.14));ctx.clip();
  if(im.complete&&im.naturalWidth){ctx.imageSmoothingEnabled=true;ctx.drawImage(im,x+pad,y+pad,w,w);}
  else{ctx.fillStyle='#2a1d0a';ctx.fillRect(x+pad,y+pad,w,w);}
  ctx.restore();
  rrect(x+pad,y+pad,w,w,Math.max(2,s*0.14));ctx.lineWidth=Math.max(1.5,s*0.05);
  ctx.strokeStyle=st.kind==='kobold'?COL.gold:st.zombie?COL.good:'rgba(236,198,106,.75)';ctx.stroke();
  if(st.zombie){ctx.fillStyle=COL.good;ctx.font=`800 ${s*0.32}px ${COL.body}`;ctx.fillText('☠',x+s*0.8,y+s*0.22);}
}
// следы тряски: лава, камни обвала, провал
function paintScar(x,y,s,kind){
  if(kind==='lava'){const g=ctx.createRadialGradient(x+s*0.72,y+s*0.72,0,x+s*0.72,y+s*0.72,s*0.3);
    g.addColorStop(0,'rgba(255,214,90,.95)');g.addColorStop(.5,'rgba(255,110,30,.8)');g.addColorStop(1,'rgba(160,30,10,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x+s*0.72,y+s*0.72,s*0.3,0,7);ctx.fill();return;}
  if(kind==='hole'){ctx.fillStyle='rgba(0,0,0,.85)';ctx.beginPath();ctx.ellipse(x+s*0.72,y+s*0.74,s*0.2,s*0.12,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(234,90,68,.6)';ctx.lineWidth=Math.max(1,s*0.03);ctx.stroke();return;}
  ctx.fillStyle='#8d97a8';ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=Math.max(0.8,s*0.02);
  [[0.66,0.72,0.09],[0.82,0.66,0.07],[0.78,0.84,0.06]].forEach(([a,b,r])=>{ctx.beginPath();ctx.arc(x+s*a,y+s*b,s*r,0,7);ctx.fill();ctx.stroke();});
}
function contour(s){
  if(DUN())return;   // в «подземелье» граница — скальная кромка на слое света (drawDark)
  ctx.strokeStyle=COL.gold;ctx.globalAlpha=.4;ctx.lineWidth=1.5;ctx.setLineDash([5,5]);
  ctx.strokeRect(s+0.75,s+0.75,W-2*s-1.5,W-2*s-1.5);ctx.setLineDash([]);ctx.globalAlpha=1;
}
// бездонная пропасть 5×5 вокруг логова и само логово
const LAIR_IMG=new Image();LAIR_IMG.onload=()=>{if(typeof boardDirty!=='undefined'){boardDirty=true;boardFull=true;}};LAIR_IMG.src='img/lair.jpg';
const LAIR_AWAKE=new Image();LAIR_AWAKE.onload=LAIR_IMG.onload;LAIR_AWAKE.src='img/lair-awake.jpg';   // дракон проснулся
function paintLair(s){
  const col=COL,t=Date.now();
  const px=(C-2)*s,ps=5*s,cx=px+ps/2;
  const g=ctx.createRadialGradient(cx,cx,s*1.2,cx,cx,ps*0.72);
  g.addColorStop(0,'#000');g.addColorStop(.55,'#01030a');g.addColorStop(1,'#0a1630');
  if(DUN()){
    // бездна: тёмно-коричневая, к логову уходит в черноту; по краю — та же скальная кромка, что у границы подземелья
    const gb=ctx.createRadialGradient(cx,cx,s*1.3,cx,cx,ps*0.72);
    gb.addColorStop(0,'#070402');gb.addColorStop(.5,'#1a0e07');gb.addColorStop(1,'#3a2414');
    ctx.fillStyle=gb;ctx.fillRect(px,px,ps,ps);
    for(let i=1;i<=3;i++){ctx.strokeStyle=`rgba(10,5,2,${0.35+i*0.12})`;ctx.lineWidth=Math.max(1,s*0.12);
      rrect(px+s*(0.15+i*0.24),px+s*(0.15+i*0.24),ps-s*(0.3+i*0.48),ps-s*(0.3+i*0.48),s*0.25);ctx.stroke();}
    rockRim(ctx,s,px+s*0.1,px+ps-s*0.1,3,0.12,0.42);
  }else{
  ctx.fillStyle=GRID.bg;ctx.fillRect(px,px,ps,ps);
  ctx.fillStyle=g;rrect(px+s*0.08,px+s*0.08,ps-s*0.16,ps-s*0.16,s*0.35);ctx.fill();
  // кромки обрыва и туман в глубине
  ctx.strokeStyle='rgba(125,156,204,.55)';ctx.lineWidth=Math.max(1,s*0.04);ctx.setLineDash([s*0.18,s*0.12]);
  rrect(px+s*0.1,px+s*0.1,ps-s*0.2,ps-s*0.2,s*0.35);ctx.stroke();ctx.setLineDash([]);
  for(let i=1;i<=3;i++){ctx.strokeStyle=`rgba(80,120,190,${0.10/i})`;ctx.lineWidth=Math.max(1,s*0.06);
    rrect(px+s*(0.1+i*0.22),px+s*(0.1+i*0.22),ps-s*(0.2+i*0.44),ps-s*(0.2+i*0.44),s*0.3);ctx.stroke();}
  }
  // логово-остров
  const rx=(C-1)*s,rs=3*s,hot=lairHot(t),calm=calmN()>0&&S.players.some(q=>q.mode==='room');
  if(S.awake){ctx.fillStyle='rgba(200,50,20,.38)';rrect(px+s*0.08,px+s*0.08,ps-s*0.16,ps-s*0.16,s*0.35);ctx.fill();}
  ctx.fillStyle=hot?col.fire:col.lair;rrect(rx+2,rx+2,rs-4,rs-4,s*0.2);ctx.fill();
  const LI=S.awake&&LAIR_AWAKE.complete&&LAIR_AWAKE.naturalWidth?LAIR_AWAKE:LAIR_IMG;
  if(LI.complete&&LI.naturalWidth){
    ctx.save();rrect(rx+2,rx+2,rs-4,rs-4,s*0.2);ctx.clip();
    ctx.imageSmoothingEnabled=true;ctx.drawImage(LI,rx+2,rx+2,rs-4,rs-4);
    if(t-flash<1800){ctx.fillStyle='rgba(234,90,68,.45)';ctx.fillRect(rx,rx,rs,rs);}   // дракон проснулся — логово вспыхивает
    ctx.restore();
  }else{ctx.font=`${rs*0.48}px serif`;ctx.fillText('🐉',rx+rs/2,rx+rs/2);}
  rrect(rx+2,rx+2,rs-4,rs-4,s*0.2);ctx.strokeStyle=calm?col.sleep:col.gold;ctx.lineWidth=Math.max(2,s*0.06);ctx.stroke();
  lairState=hot+'|'+calm;
}
let cellSig=null,sigSize=0;
function sigOf(r,c){
  const k=cell(r,c),sk=k.stash?'S'+k.stash.kind+(k.stash.zombie?1:0)+(k.stash.left??''):'';if(!k.rev)return'f'+(burning(r,c)?'B':'')+sk;
  const here=alive(P())&&P().r===r&&P().c===c;
  // от соседей зависят ромбики на углах — учитываем, открыты ли соседи
  let nb='';for(const [a,b] of [[r-1,c-1],[r-1,c],[r-1,c+1],[r,c-1],[r,c+1],[r+1,c-1],[r+1,c],[r+1,c+1]])nb+=walkable(a,b)&&cell(a,b).rev?1:0;
  for(const d of ['U','R','D','L']){const a=r+D[d][0],b=c+D[d][1];nb+=walkable(a,b)&&cell(a,b).rev&&cell(a,b).arrows.includes(OPP[d])?'+':'-';}
  return k.arrows.join('')+(dead(r,c)?'x':'')+(here?'h':'')+(k.visited&&k.ev?k.ev:'')+(k.scar||'')+(burning(r,c)?'B':'')+sk+nb;
}
function drawStatic(full){
  ctx=bgx;
  if(!S)return;
  const s=W/N;
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(full||!cellSig||sigSize!==W||cellSig.length!==N*N){
    if(DUN()){ctx.fillStyle=rockFill(s);ctx.fillRect(0,0,W,W);ctx.fillStyle='rgba(4,3,3,.35)';ctx.fillRect(0,0,W,W);}else{ctx.fillStyle=GRID.bg;ctx.fillRect(0,0,W,W);}
    cellSig=new Array(N*N);sigSize=W;
    for(let r=0;r<N;r++)for(let c=0;c<N;c++){if(!walkable(r,c))continue;paintCell(r,c,s,false);cellSig[K(r,c)]=sigOf(r,c);}
    if(!DUN())for(let r=1;r<N;r++)for(let c=1;c<N;c++)jointAt(r,c,s);
    contour(s);paintLair(s);return;
  }
  // перерисовать только изменившиеся клетки
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){
    if(!walkable(r,c))continue;
    const sg=sigOf(r,c),k=K(r,c);
    if(cellSig[k]!==sg){cellSig[k]=sg;paintCell(r,c,s,true);}
  }
  const ls=lairHot(Date.now())+'|'+(calmN()>0&&S.players.some(q=>q.mode==='room'));
  if(ls!==lairState)paintLair(s);
}
// слой тьмы и света (только вид «подземелье»): пересчитывается, лишь когда что-то сдвинулось
let darkSig='';
let DARK_TORCH=[];
// текущая (анимированная) клетка фишки без сдвига анимации
function tokCur(i,q){const a=TOK.get(i);if(!a||a.g!==S||q.mode==='room')return[q.r,q.c];const t=Date.now(),k=a.t0?Math.min(1,(t-a.t0)/a.d):1,e=1-Math.pow(1-k,3);return[a.r0+(a.r-a.r0)*e,a.c0+(a.c-a.c0)*e];}
// мерцание: огонь «дышит» — несколько синусов с разной частотой, без RNG партии
const flick=(t,seed)=>0.78+0.12*Math.sin(t*0.0093+seed*1.7)+0.07*Math.sin(t*0.023+seed*3.1)+0.05*Math.sin(t*0.051+seed*0.7);
function drawFlicker(t){
  if(!DUN()||!S||S.phase==='intro')return;
  const s=W/N,g=fxx,vx=box.scrollLeft-s*3,vy=box.scrollTop-s*3,vw=box.clientWidth+s*6,vh=box.clientHeight+s*6;
  const seen=(x,y)=>x>vx&&x<vx+vw&&y>vy&&y<vy+vh;
  g.save();g.globalCompositeOperation='lighter';
  const glowAt=(x,y,R,col,f)=>{const r=R*(0.94+0.08*f);const h=g.createRadialGradient(x,y,0,x,y,r);h.addColorStop(0,col.replace('A',(0.2*f).toFixed(3)));h.addColorStop(.5,col.replace('A',(0.09*f).toFixed(3)));h.addColorStop(1,col.replace('A','0'));
    g.fillStyle=h;g.beginPath();g.arc(x,y,r,0,7);g.fill();fxMark(x-r-2,y-r-2,2*r+4,2*r+4);};
  DARK_TORCH.forEach(([r,c],i)=>{const x=c*s+s/2,y=r*s+s/2;if(seen(x,y))glowAt(x,y,s*1.5,'rgba(255,140,50,A)',flick(t,r*7+c));});
  const p=S.players[S.cur];
  if(p&&(p.mode==='out'||p.mode==='back')){const a=tokCur(S.cur,p),x=a[1]*s+s/2,y=a[0]*s+s/2;if(seen(x,y))glowAt(x,y,s*2.6,'rgba(255,160,80,A)',flick(t,3.3));}
  g.restore();
}
function drawDark(){
  const on=DUN()&&S&&S.phase!=='intro';
  let rev=0;if(on)for(const row of S.cells)for(const x of row)if(x.rev)rev++;
  const kob=[];if(on)for(let r=0;r<N;r++)for(let c=0;c<N;c++){const st=S.cells[r][c].stash;if(st&&st.kind==='kobold')kob.push([r,c]);}
  // свет героя едет вместе с фишкой: позиция из плавного шага, округлённая до 1/6 клетки (иначе тьма перерисовывалась бы каждый кадр)
  const hp=on?S.players.map((q,i)=>{const a=tokCur(i,q);return[Math.round(a[0]*6)/6,Math.round(a[1]*6)/6];}):[];
  const sig=on?[W,N,zoom,rev,S.cur,S.fire,S.awake,S.players.map((q,i)=>q.mode+hp[i].join(',')).join('|'),kob.join('|')].join(';'):'off';
  if(sig===darkSig)return;darkSig=sig;
  const g=dkx;g.clearRect(0,0,W,W);DARK_TORCH=[];if(!on)return;
  const s=W/N,p=S.players[S.cur];
  // тьма тёплая, а не чёрная: на краю света тона уходят в бурый
  g.globalCompositeOperation='source-over';g.fillStyle=`rgba(9,5,3,${zoom?0.82:0.62})`;g.fillRect(0,0,W,W);
  g.globalCompositeOperation='destination-out';
  const hole=(x,y,R,a)=>{const h=g.createRadialGradient(x,y,0,x,y,R);h.addColorStop(0,`rgba(0,0,0,${a})`);h.addColorStop(.55,`rgba(0,0,0,${a*0.75})`);h.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=h;g.beginPath();g.arc(x,y,R,0,7);g.fill();};
  const torches=[];
  // память пути: пройденные и открытые проходы видны и вне света, но тускло
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const k=S.cells[r][c];if(!k.rev||!walkable(r,c))continue;hole(c*s+s/2,r*s+s/2,s*0.95,0.5);if(isTorch(r,c,k))torches.push([r,c]);}
  // …и без цвета: холодная серая дымка поверх памяти; там, где горит свет, её снова стирают
  g.globalCompositeOperation='source-over';g.fillStyle='rgba(38,42,54,.42)';
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const k=S.cells[r][c];if(k.rev&&walkable(r,c))g.fillRect(c*s,r*s,s,s);}
  g.globalCompositeOperation='destination-out';
  torches.forEach(([r,c])=>hole(c*s+s/2,r*s+s/2,s*1.9,0.9));
  kob.forEach(([r,c])=>hole(c*s+s/2,r*s+s/2,s*1.5,0.9));   // у кобольда-вора фонарик — его видно в темноте
  S.players.forEach((q,i)=>{if(q.mode==='out'||q.mode==='back')hole(hp[i][1]*s+s/2,hp[i][0]*s+s/2,s*(q===p?3.6:2.4),1);});
  hole(C*s+s/2,C*s+s/2,s*(S.awake?Math.max(4.2,S.fire+1.5):4.2),0.92);
  g.globalCompositeOperation='lighter';
  const warm=(x,y,R,col)=>{const h=g.createRadialGradient(x,y,0,x,y,R);h.addColorStop(0,col);h.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=h;g.beginPath();g.arc(x,y,R,0,7);g.fill();};
  S.players.forEach((q,i)=>{if(q.mode==='out'||q.mode==='back')warm(hp[i][1]*s+s/2,hp[i][0]*s+s/2,s*3,q===p?'rgba(255,140,50,.3)':'rgba(255,140,40,.18)');});
  torches.forEach(([r,c])=>warm(c*s+s/2,r*s+s/2,s*1.6,'rgba(255,130,30,.22)'));
  DARK_TORCH=torches;
  // выход в ещё не открытую клетку — белая стрелка «>» у края плитки (поверх тьмы, видна всегда)
  g.globalCompositeOperation='source-over';
  if(s>=10)for(let r=0;r<N;r++)for(let c=0;c<N;c++){const k=S.cells[r][c];if(!k.rev||!walkable(r,c))continue;
    k.arrows.forEach(d=>{const [dr,dc]=D[d],nr=r+dr,nc=c+dc;if(!walkable(nr,nc)||cell(nr,nc).rev)return;
      const cx=c*s+s/2+dc*s*0.38,cy=r*s+s/2+dr*s*0.38,w=s*0.14;
      const tri=()=>{g.beginPath();g.moveTo(cx+dc*w,cy+dr*w);g.lineTo(cx-dc*w*0.6+dr*w*0.95,cy-dr*w*0.6+dc*w*0.95);g.lineTo(cx-dc*w*0.15,cy-dr*w*0.15);g.lineTo(cx-dc*w*0.6-dr*w*0.95,cy-dr*w*0.6-dc*w*0.95);g.closePath();};
      g.save();g.translate(s*0.012,s*0.018);tri();g.fillStyle='rgba(0,0,0,.6)';g.fill();g.restore();
      tri();g.fillStyle='rgba(255,255,255,.9)';g.fill();});}
  warm(C*s+s/2,C*s+s/2,s*(S.awake?S.fire+2:4.5),S.awake?'rgba(255,90,20,.34)':'rgba(255,70,20,.26)');
  g.globalCompositeOperation='source-over';
  rockBorder(g,s);
}
// граница подземелья: зазубренная скальная кромка по внешнему контуру (видна и в темноте)
function rockBorder(g,s){
  // неровная брусчатка по внешнему контуру: блоки разной длины и толщины, часть выступает наружу или внутрь
  const a=s,b=W-s,t=Math.max(3,s*0.09),gap=Math.max(1,s*0.02);
  const rr=(x,y,w,h,r)=>{g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);};
  g.save();
  const side=(x0,y0,x1,y1,id)=>{const len=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/len,uy=(y1-y0)/len,nx=-uy,ny=ux;let p=-t*0.6,j=0;
    while(p<len+t*0.6){let L=s*(0.18+hsh(id,j,1)*0.24);if(len+t*0.6-p-L<s*0.12)L=len+t*0.6-p;
      const pr=hsh(id,j,5),out=pr<0.18?-1:pr<0.3?1:0;                       // −1 наружу, +1 внутрь
      const th=t*(0.8+hsh(id,j,4)*0.45)*(out?1.6:1),off=(hsh(id,j,6)-0.5)*t*0.4+out*t*(0.6+hsh(id,j,8)*0.4);
      const tilt=(hsh(id,j,7)-0.5)*(out?0.14:0.06),tone=70+Math.floor(hsh(id,j,2)*34),w=L-gap,r=Math.min(th,w)*0.28;
      g.save();g.translate(x0+ux*(p+L/2),y0+uy*(p+L/2));g.transform(ux,uy,nx,ny,0,0);g.translate(0,off);g.rotate(tilt);
      g.fillStyle='rgba(0,0,0,.55)';rr(-w/2+t*0.12,-th/2+t*0.22,w,th,r);g.fill();                 // тень под блоком
      g.fillStyle=`rgb(${tone+6},${tone},${tone-8})`;rr(-w/2,-th/2,w,th,r);g.fill();
      g.fillStyle='rgba(220,200,165,.33)';rr(-w/2+r*0.4,-th/2,w-r*0.8,Math.max(1,th*0.24),r*0.5);g.fill();   // светлая грань
      g.fillStyle='rgba(0,0,0,.32)';rr(-w/2+r*0.4,th/2-Math.max(1,th*0.26),w-r*0.8,Math.max(1,th*0.26),r*0.5);g.fill(); // нижняя тень
      g.strokeStyle='rgba(18,14,10,.85)';g.lineWidth=Math.max(1,s*0.012);rr(-w/2,-th/2,w,th,r);g.stroke();
      if(hsh(id,j,3)<0.25){g.fillStyle='rgba(30,24,18,.6)';g.fillRect(-w*0.15,-th*0.1,w*0.2,Math.max(1,th*0.16));}  // скол
      g.restore();p+=L;j++;}};
  side(a,a,b,a,1);side(b,a,b,b,2);side(b,b,a,b,3);side(a,b,a,a,4);
  g.restore();
}
// зазубренная скальная кромка по прямоугольнику [a..b]×[a..b]; k — толщина относительно клетки
function rockRim(g,s,a,b,seed,ampK,k){
  const step=Math.max(4,s*0.3),amp=s*ampK,pts=[];
  const side=(x0,y0,x1,y1,nx,ny,id0)=>{const id=id0+seed*10;const len=Math.hypot(x1-x0,y1-y0),n=Math.max(2,Math.round(len/step));
    for(let i=0;i<n;i++){const t=i/n,j=(hsh(id,i,3)-0.5)*2*amp+(hsh(id,i>>1,4)-0.5)*amp;pts.push([x0+(x1-x0)*t+nx*j,y0+(y1-y0)*t+ny*j]);}};
  side(a,a,b,a,0,1,1);side(b,a,b,b,1,0,2);side(b,b,a,b,0,1,3);side(a,b,a,a,1,0,4);
  const path=()=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();};
  g.lineJoin='miter';g.miterLimit=3;
  path();g.strokeStyle='rgba(0,0,0,.85)';g.lineWidth=Math.max(6*k,s*0.4*k);g.stroke();          // тень под кромкой
  path();g.strokeStyle='#4f4740';g.lineWidth=Math.max(4*k,s*0.24*k);g.stroke();               // тело скалы
  path();g.strokeStyle='#857a6c';g.lineWidth=Math.max(1,s*0.065*k);g.stroke();             // светлый гребень
  // осколки камней вдоль кромки
  g.fillStyle='#5d544b';
  pts.forEach(([x,y],i)=>{if(hsh(i+seed*97,7,5)<0.25){const r=s*(0.05+hsh(i,8,5)*0.07)*Math.min(1,k*1.6);g.beginPath();for(let k=0;k<5;k++){const an=k/5*6.283+hsh(i,k,6);g.lineTo(x+Math.cos(an)*r,y+Math.sin(an)*r);}g.fill();}});
}
// горящий пепел: летит по диагонали — от пламени вверх и вправо, мерцает и гаснет (только украшение, без RNG партии)
const EMBERS=[];let emberT=0;
function spawnEmber(s,anywhere){
  const f=Math.max(2,S.fire||2),R=(f+3)*s,cx=(C+0.5)*s;anywhere=anywhere||Math.random()<0.3;
  const x=anywhere?Math.random()*W:cx+(Math.random()*2-1)*R,y=anywhere?Math.random()*W:cx+(Math.random()*2-1)*R;
  const sp=s*(0.9+Math.random()*1.4);
  return{x,y,vx:sp*(0.75+Math.random()*0.35),vy:-sp*(0.85+Math.random()*0.4),life:0,max:2.6+Math.random()*3,r:Math.max(1.3,s*(0.03+Math.random()*0.04)),ph:Math.random()*6.28};
}
function drawEmbers(t,s){
  const n=Math.round(Math.min(160,50+N*2.6));
  if(EMBERS.length<n){while(EMBERS.length<n)EMBERS.push(spawnEmber(s,true));emberT=t;}
  const dt=Math.min(0.1,Math.max(0,(t-emberT)/1000));emberT=t;
  ctx.save();
  for(let i=0;i<EMBERS.length;i++){
    let e=EMBERS[i];
    e.life+=dt;e.x+=(e.vx+Math.sin(e.life*3+e.ph)*s*0.25)*dt;e.y+=e.vy*dt;
    if(e.life>e.max||e.x>W+10||e.y<-10){e=EMBERS[i]=spawnEmber(s,false);continue;}
    const fade=Math.min(1,e.life/0.4)*Math.min(1,(e.max-e.life)/0.8),fl=0.65+0.35*Math.sin(t/70+e.ph*5);
    const a=Math.max(0,fade*fl),R=e.r;
    ctx.fillStyle=`rgba(255,110,30,${0.2*a})`;ctx.beginPath();ctx.arc(e.x,e.y,R*2.3,0,7);ctx.fill();
    ctx.fillStyle=`rgba(255,${190+Math.round(50*fl)},${90+Math.round(60*fl)},${0.9*a})`;ctx.beginPath();ctx.arc(e.x,e.y,R,0,7);ctx.fill();
    fxMark(e.x-R*3-2,e.y-R*3-2,R*6+4,R*6+4);
  }
  ctx.restore();
}
// слой анимаций: стираем только то, что рисовали в прошлом кадре
let fxRects=[];
function fxMark(x,y,w,h){fxRects.push([x-3,y-3,w+6,h+6]);}
// туман над бездной вокруг логова: мягкие клубы медленно плывут по кольцу пропасти в обе стороны
const FOG_SP={};
function fogSprite(R,warm){
  const k=(warm?'w':'c')+Math.round(R);if(FOG_SP[k])return FOG_SP[k];
  const cv=document.createElement('canvas');cv.width=cv.height=Math.ceil(R*2);const g=cv.getContext('2d'),rgb=warm?'235,170,130':'200,210,225';
  for(let i=0;i<7;i++){const a=i/7*6.283+hsh(i,3,1),d=R*(i?0.22+hsh(i,4,1)*0.14:0),x=R+Math.cos(a)*d,y=R+Math.sin(a)*d*0.7,r=R*(i?0.4+hsh(i,5,1)*0.18:0.55);
    const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${rgb},.42)`);gr.addColorStop(.55,`rgba(${rgb},.16)`);gr.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=gr;g.fillRect(0,0,cv.width,cv.height);}
  return FOG_SP[k]=cv;
}
// туман рисуется в маленький холст (12 px на клетку) не чаще 15 раз в секунду и растягивается одним drawImage —
// на крупном зуме клубы прямо на большом холсте с обрезкой стоили слабому телефону до 40% кадров
const FOG={cv:null,t:0,warm:null,css:''};
function drawChasmFog(t,s){
  const K=12,M=1.2,span=5+2*M,ox=(C-2-M)*s,pw=Math.ceil(span*K);
  let F=FOG.cv;if(!F){F=FOG.cv=$('fog');}if(F.width!==pw){F.width=F.height=pw;FOG.t=0;}
  const css=`${ox}|${span*s}`;if(FOG.css!==css){FOG.css=css;Object.assign(F.style,{display:'block',left:ox+'px',top:ox+'px',width:span*s+'px',height:span*s+'px'});}
  const warm=!!S.awake;
  if(t-FOG.t>66||FOG.warm!==warm){
    FOG.t=t;FOG.warm=warm;const g=F.getContext('2d'),c0=(2+M+0.5)*K,half=2*K,n=22;
    g.clearRect(0,0,pw,pw);
    for(let i=0;i<n;i++){
      const dir=i%2?1:-1,sp=0.006+hsh(i,1,9)*0.006,u=((i/n+dir*t/1000*sp)%1+1)%1;
      // точка на квадратном контуре со стороной 4 клетки (середина кольца пропасти)
      const q=u*4,side=Math.floor(q),f=q-side,along=-half+f*2*half;
      let x=side===0?along:side===1?half:side===2?-along:-half,y=side===0?-half:side===1?along:side===2?half:-along;
      const wob=Math.sin(t/2300+i*1.7)*K*0.28;if(Math.abs(x)>=half-0.01)x+=Math.sign(x)*wob;if(Math.abs(y)>=half-0.01)y+=Math.sign(y)*wob;
      const R=K*(0.9+hsh(i,2,9)*0.5),im=fogSprite(R,warm);
      g.globalAlpha=(warm?0.4:0.62)*(0.5+0.5*Math.sin(t/1900+i*2.3));
      g.drawImage(im,c0+x-R,c0+y-R);
    }
    // над самим логовом тумана нет
    g.globalAlpha=1;g.globalCompositeOperation='destination-out';g.fillStyle='#000';
    const l0=(1+M)*K+K*0.3;g.fillRect(l0,l0,3*K-K*0.6,3*K-K*0.6);g.globalCompositeOperation='source-over';
  }
}
function drawFx(t){
  ctx=fxx;
  const col=COL,s=W/N;
  for(const r of fxRects)ctx.clearRect(r[0],r[1],r[2],r[3]);
  fxRects=[];
  ctx.textAlign='center';ctx.textBaseline='middle';
  // след текущего героя
  const p=P();
  if(S.phase==='move'&&alive(p)){
    ctx.fillStyle=pcol(p);ctx.globalAlpha=.45;
    p.stack.forEach(([r,c])=>{ctx.beginPath();ctx.arc(c*s+s/2,r*s+s*0.82,s*0.07,0,7);ctx.fill();fxMark(c*s,r*s,s,s);});ctx.globalAlpha=1;
  }
  // логово: только живые эффекты
  const rx=(C-1)*s,rs=3*s,hot=lairHot(t),calm=calmN()>0&&S.players.some(q=>q.mode==='room');
  fxMark(rx,rx,rs,rs);
  // кромка пламени мерцает
  if(S.awake&&S.fire>=2){const f=S.fire;ctx.fillStyle='#ff8a3c';
    for(let r=C-f;r<=C+f;r++)for(let c=C-f;c<=C+f;c++){if(!inB(r,c)||ring(r,c)!==f)continue;
      ctx.globalAlpha=0.12+0.16*(0.5+0.5*Math.sin(t/160+(r*7+c*13)));ctx.fillRect(c*s,r*s,s,s);fxMark(c*s,r*s,s,s);}
    ctx.globalAlpha=1;}
  drawChasmFog(t,s);
  if(t-sleepFx<1500){ctx.fillStyle=col.sleep;ctx.globalAlpha=.35*(1-(t-sleepFx)/1500);ctx.fillRect(rx,rx,rs,rs);ctx.globalAlpha=1;}
  if(!hot){ctx.fillStyle=calm?col.sleep:col.gold;ctx.font=`700 ${s*0.5}px ${col.body}`;ctx.globalAlpha=.85;
    ctx.fillText(calm?'ZZZ':'z'.repeat(1+Math.floor((t/600)%3)),rx+rs*0.8,rx+rs*0.15);ctx.globalAlpha=1;}
  if(S.awake&&!S.over)drawEmbers(t,s);else EMBERS.length=0;
  if(lookFx){const k=(performance.now()-lookFx.t)/1400;
    if(k>=1)lookFx=null;else{const x=lookFx.c*s+s/2,y=lookFx.r*s+s/2,R=s*(0.55+k*0.9);fxMark(x-R-6,y-R-6,R*2+12,R*2+12);
      ctx.strokeStyle=`rgba(255,214,120,${1-k})`;ctx.lineWidth=Math.max(2,s*0.08);ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.stroke();}}
  // куда можно шагнуть
  const pulse=0.55+0.45*Math.sin(t/180);
  let targets=[];
  if(S.phase==='move'&&!busy&&!lockedTurn()&&!NET.sent)targets=TG||(TG=options(p));
  if(S.phase==='tp'&&S.tp&&!lockedTurn()&&!NET.sent)targets=S.tp.spots.map(([r,c])=>({r,c}));
  if(S.phase==='move'&&!busy&&(lockedTurn()||NET.sent))targets=[];
  if(S.phase==='exit')targets=EXITS.map(([r,c])=>({r,c}));
  targets.forEach(o=>{
    const x=o.c*s,y=o.r*s;fxMark(x,y,s,s);
    if(DUN()&&!o.jump){
      fxMark(x-s*0.45,y-s*0.45,s*1.9,s*1.9);   // свечение выходит за клетку — стирать в следующем кадре с запасом
      const cx=x+s/2,cy=y+s/2,cl=o.back?col.sleep:'#ffd36a',rr=Math.max(2,s*0.13);
      // чёткая рамка со свечением: широкий мягкий ореол и тонкая яркая линия
      ctx.save();ctx.shadowColor=o.back?col.sleep:'#ffb020';ctx.shadowBlur=s*(0.13+0.07*pulse);
      ctx.strokeStyle=cl;ctx.globalAlpha=0.75+0.25*pulse;ctx.lineWidth=Math.max(2,s*0.07);
      rrect(x+s*0.08,y+s*0.08,s*0.84,s*0.84,rr);ctx.stroke();
      ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.strokeStyle=o.back?'#d8ecff':'#fff3c4';ctx.lineWidth=Math.max(1,s*0.022);
      rrect(x+s*0.08,y+s*0.08,s*0.84,s*0.84,rr);ctx.stroke();ctx.restore();
      if(o.back){ctx.fillStyle=col.sleep;ctx.font=`800 ${s*0.4}px ${col.body}`;ctx.fillText('↩',x+s*0.74,y+s*0.74);}
      if(o.pick){ctx.fillStyle=col.gold;ctx.globalAlpha=.5+.5*pulse;ctx.font=`800 ${s*0.46}px ${col.body}`;ctx.fillText('⚒',cx,cy);ctx.globalAlpha=1;}
      return;}
    ctx.strokeStyle=o.jump?col.sleep:o.back?col.sleep:col.gold;ctx.globalAlpha=pulse;ctx.lineWidth=Math.max(2.5,s*0.1);
    if(DUN()){ctx.shadowColor=o.jump||o.back?col.sleep:'#ffb030';ctx.shadowBlur=s*0.35;fxMark(x-s*0.8,y-s*0.8,s*2.6,s*2.6);}
    rrect(x+s*0.07,y+s*0.07,s*0.86,s*0.86,Math.max(2,s*0.13));ctx.stroke();
    ctx.shadowBlur=0;ctx.globalAlpha=1;
    if(o.back){ctx.fillStyle=col.sleep;ctx.font=`800 ${s*0.45}px ${col.body}`;ctx.fillText('↩',x+s*0.75,y+s*0.75);}
    if(o.jump){ctx.fillStyle=col.sleep;ctx.globalAlpha=.4+.5*pulse;ctx.font=`800 ${s*0.5}px ${col.body}`;ctx.fillText('⤴',x+s/2,y+s/2);ctx.globalAlpha=1;}
    if(o.pick){ctx.fillStyle=col.gold;ctx.globalAlpha=.5+.5*pulse;ctx.font=`800 ${s*0.46}px ${col.body}`;ctx.fillText('⚒',x+s/2,y+s/2);ctx.globalAlpha=1;}
  });
  // урок: клетки, о которых говорит подсказка, — жёлтое пульсирующее кольцо (2D, если 3D нет)
  if(LHL&&LHL.cells&&!document.body.classList.contains('three')){const k=(t%1250)/1250;
    lessonCells().forEach(([r,c])=>{const x=c*s,y=r*s;fxMark(x-s*0.6,y-s*0.6,s*2.2,s*2.2);ctx.save();
      ctx.strokeStyle='#ffd23a';ctx.shadowColor='#ffb020';ctx.shadowBlur=s*0.4;ctx.globalAlpha=Math.max(0,1-k);ctx.lineWidth=Math.max(2,s*0.09);
      const g=s*(0.02+0.18*k);rrect(x-g,y-g,s+2*g,s+2*g,Math.max(3,s*0.2));ctx.stroke();ctx.restore();});}
  drawFlicker(t);
  if(huntOn())drawHunters(t,s);
  // фишки
  S.players.forEach((q,i)=>{
    if(q.mode==='dead'&&!coopOn())return;   // в «Спуске» герой без сил лежит на поле — его можно поднять
    let x=q.c*s+s/2,y=q.r*s+s/2;
    if(q.mode!=='room'){const a=tokPos(i,q.r,q.c,t);x=a[1]*s+s/2;y=a[0]*s+s/2;}else TOK.delete(i);
    const SPOT=[[0.2,0.82],[0.2,0.2],[0.8,0.2],[0.8,0.82]];
    if(q.mode==='room'){const sp=SPOT[i%4];x=rx+rs*sp[0];y=rx+rs*sp[1];}
    else{const same=S.players.filter(o=>o.mode!=='room'&&o.mode!=='dead'&&o.r===q.r&&o.c===q.c);
      if(same.length>1){const k=same.indexOf(q),a=k/same.length*Math.PI*2-Math.PI*0.75;x+=Math.cos(a)*s*0.2;y+=Math.sin(a)*s*0.2;}}
    const R=s*(S.players.filter(o=>o.mode!=='room'&&o.mode!=='dead'&&o.r===q.r&&o.c===q.c).length>1?0.24:0.3),pc=pcol(q);
    fxMark(x-R*1.75,y-R*1.75,R*3.5,R*3.5);
    if(i===S.cur&&!S.over&&alive(q)&&S.phase!=='intro'){ctx.strokeStyle=pc;ctx.globalAlpha=.4+.3*Math.sin(t/200);ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,R*1.55,0,7);ctx.stroke();ctx.globalAlpha=1;}
    ctx.globalAlpha=q.mode==='dead'?.42:q.mode==='home'?.55:(q.invis>0||q.hidden)?.45:1;
    const im=PORTRAIT_IMG[q.portrait];
    if(im&&im.complete&&im.naturalWidth){
      const Rp=R*1.18;
      ctx.fillStyle=col.bg;ctx.beginPath();ctx.arc(x,y,Rp+Math.max(1.5,s*0.03),0,7);ctx.fill();
      ctx.save();ctx.beginPath();ctx.arc(x,y,Rp,0,7);ctx.clip();ctx.drawImage(im,x-Rp,y-Rp,Rp*2,Rp*2);ctx.restore();
      ctx.strokeStyle=pc;ctx.lineWidth=Math.max(2,s*0.06);ctx.beginPath();ctx.arc(x,y,Rp,0,7);ctx.stroke();
    }else{
      ctx.fillStyle=pc;ctx.beginPath();ctx.arc(x,y,R,0,7);ctx.fill();ctx.strokeStyle=col.bg;ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=col.bg;ctx.font=`800 ${R*1.15}px ${col.body}`;ctx.fillText((q.name||'?').slice(0,1).toUpperCase(),x,y+1);
    }
    if(q.gold>0&&q.mode!=='room'){ctx.fillStyle=col.gold;ctx.beginPath();ctx.arc(x+R*0.85,y-R*0.85,R*0.36,0,7);ctx.fill();}
    ctx.globalAlpha=1;
  });
}
// плавный шаг фишки: позиция в клетках догоняет настоящую за ~0,17 с (телепорт и падение — мгновенно)
const TOK=new Map();let tokUntil=0;
function tokPos(i,r,c,t){
  let a=TOK.get(i);
  if(!a||a.g!==S){a={g:S,r0:r,c0:c,r,c,t0:0,d:1};TOK.set(i,a);return[r,c];}
  const cur=()=>{const k=a.t0?Math.min(1,(t-a.t0)/a.d):1,e=1-Math.pow(1-k,3);return[a.r0+(a.r-a.r0)*e,a.c0+(a.c-a.c0)*e];};
  if(a.r!==r||a.c!==c){
    const [pr,pc]=cur(),dd=Math.hypot(r-pr,c-pc);
    if(dd>3.2||S.phase==='intro'){a.r0=r;a.c0=c;a.t0=0;}
    else{a.r0=pr;a.c0=pc;a.t0=t;a.d=Math.min(320,150+dd*60);tokUntil=Math.max(tokUntil,t+a.d+40);}
    a.r=r;a.c=c;
  }
  return cur();
}
// Кадр: статичный слой — только изменившиеся клетки, анимации — не чаще ~30 раз в секунду,
// а под открытым окном события — ~5 раз в секунду.
let boardDirty=true,boardFull=true,lairState='',lastFx=0;
const lairHot=t=>t-flash<1800||!!(S&&S.awake);
function drawFrame(now){
  if(!S)return;
  if(!COL)COL={fog:css('--fog'),tile:css('--tile'),wall:css('--wall'),ink:css('--ink'),gold:css('--gold'),lair:css('--lair'),fire:css('--fire'),good:css('--good'),muted:css('--muted'),bg:css('--bg'),p1:css('--p1'),p2:css('--p2'),sleep:css('--sleep'),body:css('--body')};
  const t=Date.now(),ls=lairHot(t)+'|'+(calmN()>0&&S.players.some(q=>q.mode==='room'));
  if(boardDirty||ls!==lairState){drawStatic(boardFull);boardDirty=false;boardFull=false;}
  drawDark();
  drawFx(t);
}
function draw(){drawFrame(performance.now());}
(function loop(now){
  requestAnimationFrame(loop);
  if(document.hidden)return;
  const gap=Date.now()<tokUntil?14:$('modal').hidden?33:200;
  if(Date.now()<tokUntil+60)drawDark();
  if(now-lastFx<gap&&!boardDirty)return;
  lastFx=now;drawFrame(now);
})(0);

let cvDown=null;
cv.addEventListener('pointerdown',e=>{cvDown={x:e.clientX,y:e.clientY,intro:!!introOn};});
cv.addEventListener('click',e=>{
  if(!S||!$('modal').hidden||lockedTurn())return;
  const down=cvDown;cvDown=null;
  const dragged=down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>12;
  const b=cv.getBoundingClientRect(),s=b.width/N;
  const c=Math.floor((e.clientX-b.left)/s),r=Math.floor((e.clientY-b.top)/s);
  if(S.phase==='tp'){if(S.tp&&S.tp.spots.some(([a,b2])=>a===r&&b2===c))act('tp',{r,c});return;}
  if(busy)return;
  if(S.phase==='roll'){if(!dragged&&!(down&&down.intro))hintRollDie();return;}
  if(S.phase==='exit'){if(EXITS.some(([a,b2])=>a===r&&b2===c))act('exit',{r,c});return;}
  if(S.phase!=='move'||dragged)return;
  if(typeof canDismantle==='function'&&canDismantle(P(),r,c)){act('dismantle',{r,c});return;}
  if(typeof canMine==='function'&&canMine(P(),r,c)){act('mine',{r,c});return;}   // t244
  const o=options(P()).find(o=>(o.r===r&&o.c===c)||(o.jump&&inRoom(r,c)));
  if(o)act('move',{r:o.r,c:o.c,j:o.jump?1:0});
});
document.addEventListener('keydown',e=>{
  if(e.target&&e.target.closest&&e.target.closest('#chat')){if(e.key==='Escape'){e.preventDefault();chatClose();}return;}   // пишут в чат — горячие клавиши игры молчат
  if($('charsheet')&&!$('charsheet').hidden&&e.key==='Escape'){e.preventDefault();closeCharSheet();return;}
  if(!$('modal').hidden){
    const tag=document.activeElement?.tagName;
    if((e.key==='Enter'||(e.key===' '&&tag!=='INPUT'))&&modalPrimary&&tag!=='BUTTON'){e.preventDefault();modalPrimary.click();}
    return;
  }
  if(!S)return;
  if((e.key==='Escape'||e.key==='Backspace')&&typeof AIM!=='undefined'&&AIM){e.preventDefault();aimOff();render();toast('Выбор цели отменён — ход и перезарядка не потрачены.',1800);return;}   // t258: «Назад» с клавиатуры
  if((e.key===' '||e.key==='Enter')&&S.phase==='roll'&&!lockedTurn()){e.preventDefault();act('roll');return;}
  const d=KEY[e.key];if(!d||S.phase!=='move'||busy||lockedTurn())return;
  const o=options(P()).find(o=>o.d===d);if(o){e.preventDefault();act('move',{r:o.r,c:o.c,j:o.jump?1:0});}
});
