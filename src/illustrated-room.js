import * as THREE from 'three';
import { OrbitControls } from './assets/OrbitControls.js';
import { RoundedBoxGeometry } from './assets/RoundedBoxGeometry.js';
import { drawChinaMap } from './china-map.js';
import { createBirdCharacter } from './bird-character.js';
import { applyHandDrawnStyle } from './hand-drawn-style.js';
import { createPegboardAlbum } from './pegboard-album.js';
import { BUILT_IN_WALL_PHOTOS } from './built-in-photos.js';

// The living room redrawn as a cozy isometric illustration. Only the layout of
// the original room is kept; every object is rebuilt in the new style. Object
// ids match the real room so interactions can be wired up later.
const FLOOR=.23;
const PROJECTION_X=-1.46;
const C={
  ink:'#3a2a1f',
  oak:'#d7a463',oakLight:'#e4b979',oakDark:'#b27e47',walnut:'#7b4e2d',greige:'#b39d80',
  wall:'#f7f1e6',wallBack:'#ece3d2',teal:'#82a69d',tealDeep:'#5e8a80',trim:'#f6f2ea',
  white:'#f1eee6',cream:'#e7dbc4',slate:'#5c7386',mustard:'#d5a24d',terracotta:'#b96b42',
  charcoal:'#35322f',steel:'#55524d',leaf:'#6e9a4b',leafLight:'#8db65b',leafDark:'#4e7838'
};
export const ROOM_LABELS={photos:'照片墙 · 相册',map:'中国地图 · 旅行',screen:'幕布 · 放映厅',guitar:'吉他',studio:'录音台',gumball:'美食扭蛋机',bird:'小鸟 · 导览',vase:'桌上的花'};

// Small framed paintings and photo prints, drawn with a loose ink outline.
export function inkOutline(ctx,W,H,width=5){ctx.strokeStyle=C.ink;ctx.lineWidth=width;ctx.globalAlpha=.75;ctx.strokeRect(width/2,width/2,W-width,H-width);ctx.globalAlpha=1;}
const CARD_ART=['sea','couple','flowers','mountain','town','night'];
export const ART={
  sea(ctx,W,H){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f4d9ad');g.addColorStop(.55,'#f0c592');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.fillStyle='#f39a5b';ctx.beginPath();ctx.arc(W*.62,H*.5,W*.13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#6fa3b5';ctx.fillRect(0,H*.56,W,H);ctx.strokeStyle='#d9ecef';ctx.lineWidth=3;for(let y=H*.64;y<H;y+=H*.08){ctx.beginPath();ctx.moveTo(W*.15,y);ctx.lineTo(W*.55,y);ctx.stroke();}},
  mountain(ctx,W,H){ctx.fillStyle='#d7e5de';ctx.fillRect(0,0,W,H);ctx.fillStyle='#82a69d';ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(W*.35,H*.3);ctx.lineTo(W*.7,H);ctx.fill();ctx.fillStyle='#5e8a80';ctx.beginPath();ctx.moveTo(W*.3,H);ctx.lineTo(W*.7,H*.42);ctx.lineTo(W*1.05,H);ctx.fill();ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.moveTo(W*.35,H*.3);ctx.lineTo(W*.27,H*.42);ctx.lineTo(W*.43,H*.42);ctx.fill();},
  flowers(ctx,W,H){ctx.fillStyle='#f1e5cc';ctx.fillRect(0,0,W,H);for(let i=0;i<5;i++){const x=W*(.18+i*.16),y=H*(.35+.12*(i%2));ctx.strokeStyle='#6e9a4b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(i-2)*4,H);ctx.stroke();ctx.fillStyle=['#e88f7a','#f3c35e','#e9a6b3','#f3c35e','#e88f7a'][i];for(let p=0;p<5;p++){ctx.beginPath();ctx.arc(x+Math.cos(p*1.257)*W*.05,y+Math.sin(p*1.257)*W*.05,W*.045,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#8a5a34';ctx.beginPath();ctx.arc(x,y,W*.03,0,Math.PI*2);ctx.fill();}},
  couple(ctx,W,H){ctx.fillStyle='#e9dcc0';ctx.fillRect(0,0,W,H);ctx.fillStyle='#b9d2a0';ctx.fillRect(0,H*.72,W,H);ctx.fillStyle='#6e9a4b';ctx.beginPath();ctx.arc(W*.3,H*.38,W*.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7b4e2d';ctx.fillRect(W*.28,H*.5,W*.05,H*.25);for(const [x,c] of [[.6,'#5c7386'],[.75,'#d5a24d']]){ctx.fillStyle=c;ctx.fillRect(W*x-W*.04,H*.5,W*.08,H*.22);ctx.fillStyle='#f0cfae';ctx.beginPath();ctx.arc(W*x,H*.44,W*.045,0,Math.PI*2);ctx.fill();}},
  town(ctx,W,H){ctx.fillStyle='#cfe2ea';ctx.fillRect(0,0,W,H);const houses=[[.08,.5,'#f1e2c4','#b96b42'],[.36,.42,'#efe7d6','#5e8a80'],[.64,.54,'#f3d3a6','#b96b42']];for(const [x,y,wall,roof] of houses){ctx.fillStyle=wall;ctx.fillRect(W*x,H*y,W*.26,H*(.9-y));ctx.fillStyle=roof;ctx.beginPath();ctx.moveTo(W*(x-.03),H*y);ctx.lineTo(W*(x+.13),H*(y-.16));ctx.lineTo(W*(x+.29),H*y);ctx.fill();ctx.fillStyle='#5c7386';ctx.fillRect(W*(x+.09),H*(y+.12),W*.07,H*.09);}ctx.fillStyle='#d7a463';ctx.fillRect(0,H*.9,W,H);},
  night(ctx,W,H){ctx.fillStyle='#3e5270';ctx.fillRect(0,0,W,H);ctx.fillStyle='#f5e8c4';ctx.beginPath();ctx.arc(W*.68,H*.32,W*.14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#3e5270';ctx.beginPath();ctx.arc(W*.74,H*.27,W*.12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f5e8c4';for(let i=0;i<14;i++){ctx.beginPath();ctx.arc(W*((i*.37)%1),H*((i*.53)%.7),2.2,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#2d3b52';ctx.beginPath();ctx.moveTo(0,H);ctx.quadraticCurveTo(W*.4,H*.62,W,H*.8);ctx.lineTo(W,H);ctx.fill();},
  abstract(ctx,W,H){ctx.fillStyle='#ece4d3';ctx.fillRect(0,0,W,H);for(const [x,y,w,h,c] of [[.12,.1,.5,.45,'#4f6f9a'],[.4,.35,.45,.5,'#82a69d'],[.2,.55,.3,.3,'#2f4566'],[.55,.12,.3,.25,'#d5a24d']]){ctx.fillStyle=c;ctx.fillRect(W*x,H*y,W*w,H*h);}},
  sprout(ctx,W,H){ctx.fillStyle='#f0e6d0';ctx.fillRect(0,0,W,H);ctx.fillStyle='#b96b42';ctx.fillRect(W*.36,H*.62,W*.28,H*.24);ctx.strokeStyle='#5f7c3c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(W/2,H*.62);ctx.lineTo(W/2,H*.25);ctx.stroke();ctx.fillStyle='#6e9a4b';for(const s of [-1,1])for(const y of [.32,.48]){ctx.beginPath();ctx.ellipse(W/2+s*W*.12,H*y,W*.12,H*.05,s*.5,0,Math.PI*2);ctx.fill();}}
};
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const DARK=new THREE.Color('#2a1a10'),LIGHT=new THREE.Color('#fff8ec');
function shade(hex,k){const c=new THREE.Color(hex);c.lerp(k<0?DARK:LIGHT,Math.abs(k));return '#'+c.getHexString();}

// Builds the furnished room into `room` and its lights into `scene`, and hands
// back every part the living-room view drives: picking ids, the surfaces that
// show live data, the pop-up hinge groups and the day/night tracks.
// Renderers must use NoToneMapping: the colors are tuned flat.
export function buildIllustratedRoom({scene,room,renderer,mapPins=[],screenTexture=null,onChange=()=>{}}){
  const objects=[],glowing=[];

  // ---------- materials & textures ----------
  const maxAniso=renderer.capabilities.getMaxAnisotropy();
  function canvasTexture(draw,w=512,h=512,repeat=null){
    const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=maxAniso;
    if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);}
    return t;
  }
  const cache=new Map();
  const once=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key);};
  const M=(color,extra={})=>once('c'+color+JSON.stringify(extra),()=>{const m=new THREE.MeshStandardMaterial({color,roughness:.9,...extra});m.userData.baseColor=color;return m;});
  const TM=(texture,extra={})=>new THREE.MeshStandardMaterial({map:texture,roughness:.9,...extra});

  function woodTexture(base,{vertical=false,seed=3,density=1}={}){
    return once(`w${base}${vertical}${seed}${density}`,()=>canvasTexture((ctx,W,H)=>{
      const r=rng(seed);ctx.fillStyle=base;ctx.fillRect(0,0,W,H);
      if(vertical){ctx.translate(W,0);ctx.rotate(Math.PI/2);}
      const L=vertical?H:W,S=vertical?W:H;
      for(let i=0;i<7;i++){ctx.globalAlpha=.3;ctx.fillStyle=shade(base,(r()-.5)*.14);ctx.fillRect(0,r()*S,L,S*(.06+r()*.18));}
      const n=Math.round(24*density);
      for(let i=0;i<n;i++){
        const y0=r()*S,amp=1.5+r()*5,f=(1+r()*2.5)*Math.PI*2/L,ph=r()*6;
        ctx.globalAlpha=.22+r()*.4;ctx.strokeStyle=shade(base,-.2-r()*.25);ctx.lineWidth=.8+r()*1.7;
        ctx.beginPath();
        for(let x=-8;x<=L+8;x+=8){const y=y0+Math.sin(x*f+ph)*amp+Math.sin(x*f*2.7+ph*1.3)*amp*.35;x>-8?ctx.lineTo(x,y):ctx.moveTo(x,y);}
        ctx.stroke();
      }
      for(let i=0;i<2;i++){
        const x=r()*L,y=r()*S;ctx.globalAlpha=.45;ctx.strokeStyle=shade(base,-.35);ctx.lineWidth=1.4;
        for(let k=1;k<4;k++){ctx.beginPath();ctx.ellipse(x,y,k*9,k*3,0,0,Math.PI*2);ctx.stroke();}
      }
      ctx.globalAlpha=1;
    }));
  }
  const wood=(base,options)=>once(`wm${base}${JSON.stringify(options||{})}`,()=>{const m=TM(woodTexture(base,options));m.userData.baseWood=base;m.userData.woodOptions=options||{};return m;});
  function fabricTexture(base,{seed=1,quilt=false,stripe=null}={}){
    return once(`f${base}${seed}${quilt}${stripe}`,()=>canvasTexture((ctx,W,H)=>{
      const r=rng(seed);ctx.fillStyle=base;ctx.fillRect(0,0,W,H);
      for(let i=0;i<1300;i++){
        const x=r()*W,y=r()*H,l=3+r()*7;ctx.globalAlpha=.22;
        ctx.strokeStyle=r()<.5?shade(base,.14):shade(base,-.12);ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l,y+(r()-.5)*2);ctx.stroke();
      }
      if(stripe){ctx.globalAlpha=.8;ctx.fillStyle=stripe;for(let y=26;y<H;y+=64)ctx.fillRect(0,y,W,9);}
      if(quilt){
        ctx.globalAlpha=.5;ctx.strokeStyle=shade(base,-.3);ctx.lineWidth=2;ctx.setLineDash([9,6]);
        const s=W/5;
        for(let k=-6;k<12;k++){ctx.beginPath();ctx.moveTo(k*s,0);ctx.lineTo(k*s+H,H);ctx.stroke();ctx.beginPath();ctx.moveTo(k*s,H);ctx.lineTo(k*s+H,0);ctx.stroke();}
        ctx.setLineDash([]);
      }
      ctx.globalAlpha=1;
    },256,256));
  }
  const fabric=(base,options)=>once(`fm${base}${JSON.stringify(options||{})}`,()=>{const m=TM(fabricTexture(base,options));m.userData.baseFabric=base;return m;});

  // ---------- geometry helpers ----------
  function add(parent,geometry,material,x=0,y=0,z=0){
    const m=new THREE.Mesh(geometry,typeof material==='string'?M(material):material);
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  function box(parent,x,y,z,w,h,d,material,r=.014){
    const geometry=r>0?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)):new THREE.BoxGeometry(w,h,d);
    return add(parent,geometry,material,x,y,z);
  }
  // Invisible-but-pickable volume for objects with holes or transparent shells.
  // It writes no color or depth, so it only affects the raycaster.
  function pickProxy(parent,w,h,d,x=0,y=0,z=0){
    const m=add(parent,new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:0xffffff,colorWrite:false,depthWrite:false}),x,y,z);
    m.castShadow=m.receiveShadow=false;m.renderOrder=-1;return m;
  }
  const cyl=(parent,x,y,z,rt,rb,h,material,sides=28)=>add(parent,new THREE.CylinderGeometry(rt,rb,h,sides),material,x,y,z);
  function sphere(parent,x,y,z,rx,ry,rz,material,ws=22,hs=16){const m=add(parent,new THREE.SphereGeometry(1,ws,hs),material,x,y,z);m.scale.set(rx,ry,rz);return m;}
  const lathe=(parent,profile,material,x=0,y=0,z=0,sides=40)=>add(parent,new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),sides),material,x,y,z);
  function tube(parent,points,radius,material){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return add(parent,new THREE.TubeGeometry(curve,Math.max(8,points.length*6),radius,6,false),material);
  }
  function group(parent,x=0,y=0,z=0,{id,name,ry=0}={}){
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;if(name)g.name=name;parent.add(g);
    if(id){g.userData.objectId=id;objects.push(g);}
    return g;
  }
  const shadowTex=canvasTexture((ctx,W,H)=>{const g=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);g.addColorStop(0,'rgba(70,45,22,.75)');g.addColorStop(.55,'rgba(70,45,22,.3)');g.addColorStop(1,'rgba(70,45,22,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);},128,128);
  function contact(parent,x,z,w,d,opacity=.2,y=FLOOR+.004){
    const m=add(parent,new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,opacity,depthWrite:false}),x,y,z);
    m.rotation.x=-Math.PI/2;m.castShadow=m.receiveShadow=false;return m;
  }

  // Leaves are a bent grid so they can cup and droop like painted foliage.
  function leafGeometry(len,wid,curl=.25,cup=.35){
    const rows=10,cols=6,pos=[],uv=[],index=[];
    for(let i=0;i<=rows;i++){
      const t=i/rows,half=wid*.5*Math.pow(Math.sin(Math.PI*Math.min(t*1.02,1)),.75);
      for(let j=0;j<=cols;j++){
        const s=j/cols*2-1;
        pos.push(s*half,len*t,-curl*len*t*t+cup*half*s*s);uv.push(s*.5+.5,t);
      }
    }
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;index.push(a,b,a+1,b,b+1,a+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g;
  }
  function leafMaterial(base){
    return once('leaf'+base,()=>TM(canvasTexture((ctx,W,H)=>{
      const g=ctx.createLinearGradient(0,H,0,0);g.addColorStop(0,shade(base,-.12));g.addColorStop(1,shade(base,.12));
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      ctx.strokeStyle=shade(base,.35);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(W/2,H);ctx.lineTo(W/2,0);ctx.stroke();
      ctx.lineWidth=1.6;ctx.strokeStyle=shade(base,.22);
      for(let y=H*.85;y>H*.1;y-=H*.12)for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(W/2,y);ctx.quadraticCurveTo(W/2+s*W*.22,y-H*.03,W/2+s*W*.45,y-H*.1);ctx.stroke();}
    },64,128),{side:THREE.DoubleSide}));
  }
  function pottedPlant(parent,x,y,z,{potR=.24,potH=.38,pot=M(C.terracotta),height=1.1,leaves=9,leafLen=.42,leafWid=.24,spread=.45,greens=[C.leaf,C.leafLight,C.leafDark],seed=1,tilt=[.45,1.15],curl=.25,name='Potted plant'}={}){
    const r=rng(seed),g=group(parent,x,y,z,{name});
    lathe(g,[[0,0],[potR*.76,0],[potR*.82,.02],[potR,potH*.9],[potR*1.08,potH*.92],[potR*1.08,potH],[potR*.94,potH],[potR*.9,potH*.75]],pot);
    cyl(g,0,potH*.8,0,potR*.92,potR*.92,.02,M('#5b3f28'),20);
    const stem=M('#5f7c3c');
    for(let i=0;i<leaves;i++){
      const az=i*2.39996+r()*.4,h=potH+(height-potH)*(.3+.7*Math.pow(r(),.8)),out=spread*(.15+.35*r());
      const p=[Math.cos(az)*out,h,Math.sin(az)*out];
      tube(g,[[0,potH*.8,0],[p[0]*.4,(potH+h)*.52,p[2]*.4],p],.012,stem);
      const pivot=group(g,...p);pivot.rotation.y=Math.atan2(Math.cos(az),Math.sin(az));
      const scale=.75+.45*r();
      const leaf=add(pivot,leafGeometry(leafLen*scale,leafWid*scale,curl,.35),leafMaterial(greens[i%greens.length]));
      leaf.rotation.x=tilt[0]+(tilt[1]-tilt[0])*r();leaf.rotation.y=(r()-.5)*.5;
    }
    contact(parent,x,z,potR*3.4,potR*3.4,.22,y+.004);
    return g;
  }
  function blossom(parent,x,y,z,radius,color,center='#e2b955',petals=5){
    const flower=group(parent,x,y,z);
    for(let p=0;p<petals;p++){const a=p*Math.PI*2/petals;const petal=sphere(flower,Math.cos(a)*radius,Math.sin(a)*radius,0,radius*.85,radius*.62,radius*.3,M(color),10,8);petal.rotation.z=a;}
    sphere(flower,0,0,radius*.25,radius*.42,radius*.42,radius*.3,M(center),10,8);
    return flower;
  }
  // A small hand-tied bunch in a glass jar: a few stems with soft blossoms.
  function flowerBunch(parent,x,y,z,{scale=1,seed=1,name='Small flower bunch'}={}){
    const r=rng(seed),g=group(parent,x,y,z,{name});g.scale.setScalar(scale);
    lathe(g,[[0,0],[.07,0],[.08,.02],[.08,.13],[.06,.17],[.055,.2],[.065,.215],[.05,.215],[.045,.19]],M('#c9ddd5'));
    cyl(g,0,.11,0,.074,.074,.006,M('#a9c4b8'),20);
    const stem=M('#6f8a4c'),colors=['#e9a6a0','#f3ead8','#e8c36b','#d98f86','#f6efe2'];
    for(let i=0;i<7;i++){
      const a=i*2.4+r()*.5,out=.06+r()*.1,h=.36+r()*.16,p=[Math.cos(a)*out,h,Math.sin(a)*out];
      tube(g,[[0,.12,0],[p[0]*.4,.26,p[2]*.4],p],.005,stem);
      const f=blossom(g,...p,.026+r()*.012,colors[i%colors.length]);f.rotation.set(-.9+r()*.5,a,0);
      if(i%2)add(g,leafGeometry(.07,.035,.15,.3),leafMaterial(C.leafLight),p[0]*.5,.24,p[2]*.5).rotation.set(.8,a,.3);
    }
    return g;
  }
  // Linen drum lamp. The bulb sits in the middle of the shade and, like the
  // shade, only glows in the night scene. Returns the bulb so a light can follow it.
  function linenLamp(parent,x,y,z,{name,stem=.34,shadeR=.17,shadeH=.24,base=null}={}){
    const g=group(parent,x,y,z,{name});
    cyl(g,0,.025,0,shadeR*.6,shadeR*.7,.05,base||wood(C.walnut,{seed:9}),24);
    cyl(g,0,(stem+shadeH*.5)/2,0,.012,.012,stem+shadeH*.5,M('#c9a45c'),10);
    const linen=M(C.cream,{side:THREE.DoubleSide,emissive:new THREE.Color('#ffc27a'),emissiveIntensity:0});
    glowing.push([lathe(g,[[shadeR,0],[shadeR*.72,shadeH]],linen,0,stem,0,32),0,.95]);
    const bulb=sphere(g,0,stem+shadeH*.5,0,shadeR*.24,shadeR*.3,shadeR*.24,M('#fff1cf',{emissive:new THREE.Color('#ffcf8a'),emissiveIntensity:0}),12,10);
    glowing.push([bulb,0,.55]);
    return bulb;
  }
  // Layered ivory rose: three rings of cupped petals around a tight bud.
  const rosePetal=once('rosePetal',()=>{
    const make=(radius,height)=>{
      const vertices=[],indices=[],cols=8,rows=7;
      for(let v=0;v<=rows;v++)for(let u=0;u<=cols;u++){
        const t=v/rows,a=(u/cols-.5)*1.85,r=radius*(.14+.86*Math.sin(t*Math.PI/2));
        vertices.push(Math.sin(a)*r,height*(t-.32*t*t*t),Math.cos(a)*r);
      }
      for(let v=0;v<rows;v++)for(let u=0;u<cols;u++){const a=v*(cols+1)+u,b=a+cols+1;indices.push(a,b,a+1,b,b+1,a+1);}
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
    };
    return [{geometry:make(.17,.19),n:6,y:0,color:'#f6f1e4'},{geometry:make(.125,.19),n:5,y:.045,color:'#f1eadb'},{geometry:make(.072,.17),n:4,y:.085,color:'#ece3d0'}];
  });
  function rose(parent,x,y,z,size){
    const g=group(parent,x,y,z,{name:'Ivory rose'});g.scale.setScalar(size);
    rosePetal.forEach(({geometry,n,y:ry,color},ring)=>{for(let j=0;j<n;j++){const petal=add(g,geometry,M(color,{side:THREE.DoubleSide}),0,ry,0);petal.rotation.y=j*Math.PI*2/n+ring*.42;}});
    sphere(g,0,.2,0,.03,.036,.03,M('#e9dfc9'));
    return g;
  }
  const artTexture=(name,w=256,h=256)=>once('art'+name+w+h,()=>canvasTexture((ctx,W,H)=>{ART[name](ctx,W,H);inkOutline(ctx,W,H,4);},w,h));
  function framedArt(parent,x,y,z,w,h,art,frame=wood(C.oak)){
    const g=group(parent,x,y,z,{name:'Framed '+art});
    box(g,0,0,0,w,h,.05,frame,.008);
    add(g,new THREE.PlaneGeometry(w*.8,h*.8),TM(artTexture(art)),0,0,.027).castShadow=false;
    return g;
  }

  // ---------- light ----------
  // Painted-interior lighting: two shadowless lights give every object its
  // light/shade sides, and a warm beam enters only through the window to lay
  // bright sun patches on the floor and furniture.
  const sky=new THREE.HemisphereLight('#fff4e4','#c9b08b',1.25);scene.add(sky);
  const key=new THREE.DirectionalLight('#fff1dc',1.35);key.position.set(-4,9,6);scene.add(key);
  const fill=new THREE.DirectionalLight('#eef0ea',.62);fill.position.set(7,5,6);scene.add(fill);
  // Kept far away so the invisible beam stop never falls inside the shadow near plane.
  const sun=new THREE.DirectionalLight('#ffd49a',2.3);sun.position.set(-7.5,6.6,-2.6).multiplyScalar(2.6);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:60});sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;scene.add(sun);
  // Night-only lamps stay in the scene at zero intensity so switching moods
  // never changes the light count (and never recompiles shaders).
  const pointLight=(color,x,y,z,distance)=>{const light=new THREE.PointLight(color,0,distance,2);light.position.set(x,y,z);scene.add(light);return light;};
  const tableLight=pointLight('#ffb35c',0,0,0,6);
  const floorLight=pointLight('#ffb15e',0,0,0,4.5);
  // The floor lamp's shade opens downward: a soft spot pools light on the floor
  // and sofa end, the weak point light only warms the shade's surroundings.
  const floorSpot=new THREE.SpotLight('#ffb15e',0,6,1.2,1,2);scene.add(floorSpot,floorSpot.target);
  // Three soft lights spread along the fairy string wash the board as a band.
  const fairyLights=[1.95,2.8,3.65].map(x=>pointLight('#ffc272',x,3.62,-2.95,2.6));
  const screenLight=pointLight('#ffcf9c',PROJECTION_X,2.3,-2.1,6.5);
  const monitorLight=pointLight('#8fb8ff',2.65,1.95,-2.05,3);

  // ---------- floor, walls ----------
  const floorTexture=canvasTexture((ctx,W,H)=>{
    const r=rng(7),pw=.3*W/9.3,n=4,tones=['#cf9a5c','#c48b4f','#d6a66a','#c99256','#bb8249','#dbae74'];
    ctx.fillStyle='#c48f55';ctx.fillRect(0,0,W,H);
    function plank(x,y,w,h){
      const X=x*pw,Y=y*pw,Wd=w*pw,Hd=h*pw,tone=tones[Math.floor(r()*tones.length)],along=w>h;
      ctx.fillStyle=tone;ctx.fillRect(X,Y,Wd,Hd);
      ctx.globalAlpha=.32;ctx.strokeStyle=shade(tone,-.28);ctx.lineWidth=1.3;
      for(let k=0;k<3;k++){
        const t=.18+r()*.64;ctx.beginPath();
        if(along){const yy=Y+Hd*t;ctx.moveTo(X+5,yy);ctx.bezierCurveTo(X+Wd*.3,yy+(r()-.5)*7,X+Wd*.7,yy+(r()-.5)*7,X+Wd-5,yy+(r()-.5)*3);}
        else{const xx=X+Wd*t;ctx.moveTo(xx,Y+5);ctx.bezierCurveTo(xx+(r()-.5)*7,Y+Hd*.3,xx+(r()-.5)*7,Y+Hd*.7,xx+(r()-.5)*3,Y+Hd-5);}
        ctx.stroke();
      }
      ctx.globalAlpha=.8;ctx.strokeStyle='#6c4524';ctx.lineWidth=2.2;ctx.strokeRect(X,Y,Wd,Hd);ctx.globalAlpha=1;
    }
    ctx.save();ctx.translate(W/2,H/2);ctx.rotate(Math.PI/4);
    const R=Math.ceil(Math.hypot(W,H)/2/pw)+n*2;
    for(let a=-R-n;a<=R+n;a++)for(let b=Math.floor(-R/n)-2;b<=Math.ceil(R/n)+2;b++){
      const ox=a-n*b,oy=a+n*b;if(Math.abs(ox)>R+n||Math.abs(oy)>R+n)continue;
      plank(ox,oy,n,1);plank(ox+n,oy-n+1,1,n);
    }
    ctx.restore();
  },2048,1608);
  const edgeWood=wood('#a8723f',{seed:11});
  const floorTopMats=[TM(floorTexture),TM(floorTexture),TM(floorTexture)];
  floorTopMats[1].color.set('#cfc4b2');floorTopMats[2].color.set('#b0835c');
  const floorBox=box(room,0,FLOOR-.23,0,9.3,.46,7.3,[edgeWood,edgeWood,floorTopMats[0],edgeWood,edgeWood,edgeWood],0);floorBox.name='Herringbone floor';floorBox.userData.objectId='floor';
  const baseShadow=contact(room,0,.1,12.5,10,.32,-.235);

  const trim=M(C.trim);
  // Left wall: local x runs along the wall (world -z), local +z faces into the room.
  let wallPaintMat=null,leftWallMeshRef=null;
  const leftWall=group(room,-4.55,0,0,{name:'Window wall',ry:Math.PI/2});leftWall.userData.objectId='wall';
  {
    const shape=new THREE.Shape();shape.moveTo(-3.65,FLOOR);shape.lineTo(3.45,FLOOR);shape.lineTo(3.45,4.5);shape.lineTo(-3.65,4.5);shape.closePath();
    const hole=new THREE.Path();hole.moveTo(.55,2.075);hole.lineTo(2.35,2.075);hole.lineTo(2.35,3.725);hole.lineTo(.55,3.725);hole.closePath();shape.holes.push(hole);
    const leftWallMesh=add(leftWall,new THREE.ExtrudeGeometry(shape,{depth:.2,bevelEnabled:false}),[M(C.wall),trim],0,0,-.1);leftWallMesh.userData.objectId='wall';wallPaintMat=M(C.wall).clone();leftWallMesh.material=[wallPaintMat,trim];leftWallMeshRef=leftWallMesh;
    box(leftWall,-.1,FLOOR+.08,.12,7.1,.16,.04,trim,.006);
  }
  const backWallTexture=canvasTexture((ctx,W,H)=>{
    const r=rng(21);
    ctx.fillStyle=C.wallBack;ctx.fillRect(0,0,W,H);
    for(let i=0;i<1600;i++){
      const x=r()*W,y=r()*H,l=20+r()*60;
      ctx.globalAlpha=.07;ctx.strokeStyle=r()<.5?shade(C.wallBack,.18):shade(C.wallBack,-.1);ctx.lineWidth=4+r()*8;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l,y+(r()-.5)*6);ctx.stroke();
    }
    ctx.globalAlpha=1;
  },2048,940);
  const backWall=group(room,0,0,0,{name:'Back wall'});backWall.userData.objectId='wall';
  const backWallBox=box(backWall,0,FLOOR+(4.5-FLOOR)/2,-3.55,9.3,4.5-FLOOR,.2,[trim,trim,trim,trim,TM(backWallTexture),trim],0);backWallBox.userData.objectId='wall';
  box(backWall,.1,FLOOR+.085,-3.43,9.1,.17,.04,trim,.006);

  // ---------- window, map, door (all on the left wall) ----------
  const oak=wood(C.oak),oakV=wood(C.oak,{vertical:true,seed:5}),walnut=wood(C.walnut,{seed:9});
  const win=group(leftWall,1.45,2.9,0,{name:'Sunny wooden window'});win.userData.objectId='window';
  let glass=null;
  {
    for(const s of [-1,1])box(win,s*.86,0,-.02,.08,1.65,.1,oakV,.006);
    for(const s of [-1,1])box(win,0,s*.785,-.02,1.64,.08,.09,oak,.006);
    box(win,0,.22,-.02,1.66,.05,.06,M(C.white),.004);box(win,0,0,-.02,.05,1.58,.07,M(C.white),.004);
    glass=add(win,new THREE.PlaneGeometry(1.72,1.57),new THREE.MeshBasicMaterial({color:'#e9f3ef',transparent:true,opacity:.18,depthWrite:false}),0,0,-.03);glass.castShadow=false;
    // Head and apron sit proud of / behind the side casings so no two faces share a plane.
    for(const s of [-1,1])box(win,s*1.02,0,.13,.12,1.95,.05,oakV,.008);
    box(win,0,.98,.135,2.2,.13,.06,oak,.008);
    box(win,0,-.85,.2,2.25,.1,.3,oak,.01);box(win,0,-.96,.125,1.95,.1,.035,oak,.006);
    // Rolled linen blind, lowered a little.
    cyl(win,0,.73,.06,.055,.055,1.78,fabric(C.cream,{seed:6}),18).rotation.z=Math.PI/2;
    box(win,0,.56,.07,1.72,.32,.012,fabric(C.cream,{seed:6}),.004);
    cyl(win,0,.395,.075,.016,.016,1.72,oak,10).rotation.z=Math.PI/2;
    flowerBunch(win,-.74,-.8,.2,{scale:.9,seed:12,name:'Windowsill flower bunch'});
  }

  // The printed face is unlit, exactly like the 足迹 page's map, so the page
  // can take over from it without a color jump; night dims it with a tint.
  let mapSurface=null,mapTexture=null;
  const map=group(leftWall,-1.05,2.82,.1,{id:'map',name:'China map'});
  {
    box(map,0,0,.03,1.66,1.24,.06,oak,.01);
    mapTexture=canvasTexture((ctx,W,H)=>drawChinaMap(ctx,W,H,{pins:mapPins}),1024,720);
    mapSurface=add(map,new THREE.PlaneGeometry(1.5,1.065),new THREE.MeshBasicMaterial({map:mapTexture,toneMapped:false}),0,0,.062);mapSurface.castShadow=false;
    for(const [x,y] of [[-.68,.47],[.68,.47]])sphere(map,x,y,.07,.03,.03,.02,M('#c4664a'));
  }
  function setMapPins(pins){const c=mapTexture.image;drawChinaMap(c.getContext('2d'),c.width,c.height,{pins});mapTexture.needsUpdate=true;}

  // The same door reads from the room and from the outside of this wall.
  // zSign +1 sits on the inner face; -1 sits on the outer face, proud of the plaster.
  function roomDoor(zSign){
    const door=group(leftWall,-2.7,FLOOR,.1*zSign,{id:'door',name:zSign>0?'Wooden room door':'Door on the outside wall'});
    const z=v=>(v+(zSign<0?.008:0))*zSign;
    box(door,0,1.31,z(.03),1.06,2.62,.06,wood(C.oakDark,{vertical:true,seed:14}),.008);
    for(const [y,h] of [[.72,.86],[1.86,1.08]])box(door,0,y,z(.065),.74,h,.02,wood(C.oak,{vertical:true,seed:15}),.006);
    for(const s of [-1,1])box(door,s*.6,1.37,z(.02),.1,2.74,.05,trim,.006);
    box(door,0,2.69,z(.025),1.3,.1,.06,trim,.006);
    sphere(door,.38,1.2,z(.12),.05,.05,.04,M('#c9a45c'));cyl(door,.38,1.2,z(.075),.04,.04,.03,M('#b48d47'),16).rotation.x=Math.PI/2;
    return door;
  }
  const doors=[roomDoor(1),roomDoor(-1)];
  const DOOR_STYLES=[
    [wood(C.oakDark,{vertical:true,seed:14}),wood(C.oak,{vertical:true,seed:15})],
    [wood(C.walnut,{vertical:true,seed:14}),wood(C.walnut,{vertical:true,seed:15})],
    [M('#f1ead8'),M('#e7dcc6')]
  ];

  // ---------- living corner ----------
  const SOFA_FABRICS=[
    fabric(C.cream,{seed:4}),
    fabric('#a9bfa2',{seed:7,stripe:'#c4d4bb'}),
    fabric('#c98c6e',{seed:9,quilt:true})
  ];
  const SOFA_FRAMES=[oak,wood(C.oakDark,{seed:31}),wood(C.walnut,{seed:33})];
  const SOFA_LEGS=[walnut,wood(C.walnut,{seed:32}),M(C.charcoal)];
  const sofaCushions=[],sofaFrames=[],sofaLegs=[],sofaPillowSets=[];
  const sofa=group(room,-3.54,FLOOR,.32,{id:'sofa',name:'Oatmeal sofa',ry:Math.PI/2});
  {
    for(const x of [-1.32,1.32])for(const z of [-.45,.45])sofaLegs.push(cyl(sofa,x,.09,z,.045,.032,.18,SOFA_LEGS[0],12));
    sofaFrames.push(box(sofa,0,.3,0,3.0,.24,1.22,SOFA_FRAMES[0],.02));
    sofaFrames.push(box(sofa,0,.8,-.55,3.0,.78,.14,SOFA_FRAMES[0],.02));
    for(const x of [-.96,0,.96]){sofaCushions.push(box(sofa,x,.53,.07,.95,.22,1.02,SOFA_FABRICS[0],.07));const back=box(sofa,x,.95,-.38,.93,.6,.26,SOFA_FABRICS[0],.1);back.rotation.x=-.12;sofaCushions.push(back);}
    for(const s of [-1,1])sofaFrames.push(box(sofa,s*1.44,.68,0,.2,.52,1.22,SOFA_FRAMES[0],.03));
    const pillow=(x,y,z,w,h,d,mat,rot)=>{const m=box(sofa,x,y,z,w,h,d,mat,.07);m.rotation.set(...rot);return m;};
    sofaPillowSets[0]=[pillow(-.95,.93,-.18,.5,.46,.15,fabric(C.mustard,{seed:2}),[-.25,.12,.12]),pillow(.98,.88,-.16,.46,.42,.15,fabric(C.tealDeep,{seed:3}),[-.25,-.1,-.1])];
    sofaPillowSets[1]=[pillow(-1.0,.92,-.17,.46,.42,.15,fabric(C.cream,{seed:5}),[-.24,.16,.1]),pillow(.02,.9,-.19,.4,.38,.14,fabric('#8fae95',{seed:6}),[-.22,.05,-.08]),pillow(1.0,.93,-.16,.5,.44,.15,fabric(C.mustard,{seed:7}),[-.25,-.12,.1])];
    sofaPillowSets[2]=[pillow(-.2,.88,-.16,1.5,.4,.16,fabric('#e8d3c0',{seed:8}),[-.18,.02,.02]),pillow(1.02,.92,-.17,.44,.4,.15,fabric(C.mustard,{seed:9}),[-.26,-.12,-.08])];
    sofaPillowSets.forEach((set,i)=>set.forEach(m=>{m.visible=i===0;}));
  }
  contact(room,-3.5,.32,2.0,3.5,.3);

  const rugTexture=canvasTexture((ctx,W,H)=>{
    ctx.fillStyle='#ebe2cd';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#d6c8aa';ctx.lineWidth=3;
    const s=78;for(let k=-20;k<30;k++){ctx.beginPath();ctx.moveTo(k*s,0);ctx.lineTo(k*s+H,H);ctx.stroke();ctx.beginPath();ctx.moveTo(k*s,H);ctx.lineTo(k*s+H,0);ctx.stroke();}
    ctx.strokeStyle='#b96b42';ctx.lineWidth=7;ctx.strokeRect(34,34,W-68,H-68);
    ctx.strokeStyle='#82a69d';ctx.lineWidth=4;ctx.strokeRect(52,52,W-104,H-104);
    ctx.strokeStyle='#d6c8aa';ctx.lineWidth=3;for(let y=10;y<H-10;y+=9){for(const x of [0,W-14]){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+14,y+2);ctx.stroke();}}
  },880,692);
  const rugEdge=M('#ddd1b6');
  const rugSageTexture=canvasTexture((ctx,W,H)=>{
    ctx.fillStyle='#e7ead9';ctx.fillRect(0,0,W,H);
    const r=rng(57);
    for(let x=0;x<W;x+=46){ctx.fillStyle='#c2d2b9';ctx.fillRect(x,0,26,H);}
    for(let y=0;y<H;y+=46){ctx.globalAlpha=.25;ctx.fillStyle='#9fb39a';ctx.fillRect(0,y,W,3);}
    ctx.globalAlpha=1;ctx.strokeStyle='#9fb39a';ctx.lineWidth=10;ctx.strokeRect(26,26,W-52,H-52);
    ctx.strokeStyle='#d9c8a6';ctx.lineWidth=4;ctx.strokeRect(44,44,W-88,H-88);
    ctx.globalAlpha=.35;for(let i=0;i<900;i++){ctx.fillStyle=r()<.5?'#ffffff':'#aebfa8';ctx.fillRect(r()*W,r()*H,2,2);}
    ctx.globalAlpha=1;
  },880,692);
  const rugClayTexture=canvasTexture((ctx,W,H)=>{
    ctx.fillStyle='#eed8c5';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#c98c6e';ctx.lineWidth=5;
    const s=92;
    for(let y=-s;y<H+s;y+=s)for(let x=-s;x<W+s;x+=s){ctx.beginPath();ctx.moveTo(x+s/2,y);ctx.lineTo(x+s,y+s/2);ctx.lineTo(x+s/2,y+s);ctx.lineTo(x,y+s/2);ctx.closePath();ctx.stroke();}
    ctx.strokeStyle='#a96a50';ctx.lineWidth=12;ctx.strokeRect(30,30,W-60,H-60);
    ctx.strokeStyle='#e7c9a8';ctx.lineWidth=4;ctx.strokeRect(50,50,W-100,H-100);
    ctx.globalAlpha=.3;for(let i=0;i<800;i++){ctx.fillStyle='#ffffff';ctx.fillRect(rng(77)()*0+ (i*37)%W,(i*53)%H,2,2);}
    ctx.globalAlpha=1;
  },880,692);
  const rugStyles=[{map:rugTexture,edge:'#ddd1b6'},{map:rugSageTexture,edge:'#b7c9b0'},{map:rugClayTexture,edge:'#c98c6e'}];
  // Left edge stops short of the sofa front so the sofa never sits on it.
  const rugTopMats=[TM(rugTexture),TM(rugSageTexture),TM(rugClayTexture)];
  const rug=box(room,-.5375,FLOOR+.012,.35,4.525,.024,3.55,[rugEdge,rugEdge,rugTopMats[0],rugEdge,rugEdge,rugEdge],0);rug.castShadow=false;rug.name='Cream lattice rug';rug.userData.objectId='rug';

  const table=group(room,.62,FLOOR+.024,.75,{id:'table',name:'Coffee table'});
  let tableBulb=null;
  let tableTop=null;
  let tableTopMesh=null,tableShelfMesh=null;
  const tableLegs=[];
  const TABLE_STYLES=[
    {top:wood(C.greige,{vertical:true,seed:17}),leg:M('#ebe5d9')},
    {top:wood(C.oakLight,{vertical:true,seed:41}),leg:wood(C.oak,{seed:42})},
    {top:wood(C.walnut,{vertical:true,seed:43}),leg:wood(C.oakDark,{seed:44})}
  ];
  {
    const top=TABLE_STYLES[0].top,legs=TABLE_STYLES[0].leg;tableTop=top;
    for(const x of [-.42,.42])for(const z of [-.76,.76])tableLegs.push(box(table,x,.36,z,.08,.72,.08,legs,.01));
    tableTopMesh=box(table,0,.75,0,1.08,.07,1.8,top,.012);
    tableShelfMesh=box(table,0,.22,0,.86,.04,1.54,top,.008);
    [['#c4664a',.05],['#5e8a80',.04],['#e3d6b8',.05]].reduce((y,[c,h],i)=>{box(table,-.05+i*.03,y+h/2,-.4,.5,h,.36,M(c),.006).rotation.y=i*.15;return y+h;},.24);
    const magazine=TM(canvasTexture((ctx,W,H)=>{ctx.fillStyle='#f3ece0';ctx.fillRect(0,0,W,H);ctx.fillStyle='#d5a24d';ctx.fillRect(18,20,W-36,H*.42);ctx.fillStyle='#5c7386';ctx.fillRect(18,H*.52,W*.55,16);ctx.fillRect(18,H*.62,W*.4,10);ctx.fillStyle='#c4664a';ctx.beginPath();ctx.arc(W*.7,H*.28,26,0,Math.PI*2);ctx.fill();inkOutline(ctx,W,H,4);},256,320));
    box(table,.2,.794,-.38,.4,.014,.5,[M('#f3ece0'),M('#f3ece0'),magazine,M('#f3ece0'),M('#f3ece0'),M('#f3ece0')],0).rotation.y=.25;
    const sketch=TM(canvasTexture((ctx,W,H)=>{ctx.fillStyle='#f6f0e3';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#cdbd9f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();for(let y=30;y<H-20;y+=18){ctx.beginPath();ctx.moveTo(W*.56,y);ctx.lineTo(W*.92,y);ctx.stroke();}ART.flowers(ctx,W*.45,H*.6);inkOutline(ctx,W,H,4);},320,240));
    box(table,-.12,.794,.42,.5,.014,.66,[M('#f6f0e3'),M('#f6f0e3'),sketch,M('#f6f0e3'),M('#f6f0e3'),M('#f6f0e3')],0).rotation.y=Math.PI/2-.15;
    // Ivory roses, small daisies and round eucalyptus in a stonewashed ceramic vase,
    // the same arrangement as the original room, redrawn at table scale.
    const vase=group(table,-.16,.785,-.4,{id:'vase',name:'Rose and eucalyptus arrangement'});
    vase.scale.setScalar(.62);
    const stoneware=TM(canvasTexture((ctx,W,H)=>{
      ctx.fillStyle='#a6aa9e';ctx.fillRect(0,0,W,H);const r=rng(18);
      for(let i=0;i<260;i++){ctx.globalAlpha=.16;ctx.fillStyle=r()<.5?'#c9ccc0':'#868b80';ctx.beginPath();ctx.ellipse(r()*W,r()*H,6+r()*16,2+r()*5,r()*.4,0,Math.PI*2);ctx.fill();}
      ctx.globalAlpha=.5;ctx.strokeStyle='#8e9387';ctx.lineWidth=2;for(const y of [H*.3,H*.62]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
      ctx.globalAlpha=1;
    },256,256));
    lathe(vase,[[0,0],[.19,0],[.27,.045],[.3,.17],[.295,.32],[.25,.48],[.205,.55],[.205,.61],[.22,.62],[.22,.642],[.18,.642],[.18,.54]],stoneware,0,0,0,40);
    cyl(vase,0,.56,0,.185,.185,.02,M('#4f5a48'),20);
    const stemGreen=M('#5f7a4f');
    [[-.26,.92,.16,.9],[-.03,1.1,.03,1.04],[.28,.98,-.05,.94],[-.2,1.02,-.22,.88],[.22,.88,.23,.96]].forEach(([x,y,z,size],i)=>{
      tube(vase,[[0,.5,0],[x*.6,y*.78,z*.6],[x,y,z]],.012,stemGreen);
      rose(vase,x,y,z,size*.95).rotation.set(.18+.2*(i%2),i*.63,.18*Math.sin(i));
      const leaf=add(vase,leafGeometry(.16,.08,.18,.3),leafMaterial('#6b8a5a'),x*.6,.76,z*.6);leaf.rotation.set(1.1,i*1.3,.2);
    });
    for(const [i,x,y,z] of [[0,-.48,.86,.2],[1,.46,.94,.14],[2,.12,1.25,.28],[3,-.46,1.06,-.28],[4,.22,1.02,-.38],[5,-.25,.76,.42]]){
      tube(vase,[[0,.52,0],[x*.8,y*.72,z*.8],[x,y,z]],.007,M('#6e8a52'));
      blossom(vase,x,y,z,.045,'#fbf8f0','#e5bf4f',8).rotation.set(-.6+i*.11,i*.8,0);
    }
    // Paired round eucalyptus leaves on branches that reach above the roses.
    for(const [branch,tx,ty,tz] of [[0,-.46,1.58,-.14],[1,.32,1.5,-.28],[2,-.48,.98,.16]]){
      tube(vase,[[0,.5,0],[tx*.5,.98,tz*.5],[tx,ty,tz]],.009,M('#596e4e'));
      for(let k=0;k<6;k++){
        const t=.28+k*.135,x=tx*t,y=.5+(ty-.5)*t,z=tz*t;
        for(const side of [-1,1]){const leaf=sphere(vase,x+side*(.068-.026*t),y+side*.023,z,.088-.026*t,.016,.074-.016*t,M(k%2?'#6d8775':'#7f9583'),12,8);leaf.rotation.set(.35+branch*.25,branch*.75,side*.48);}
      }
    }
    // Open-topped mug: coffee sits below the rim, handle loops out from the side.
    const mug=group(table,.18,.785,.25,{name:'Mug'});
    const mugGlaze=M('#f2ece1',{side:THREE.DoubleSide});
    lathe(mug,[[0,0],[.06,0],[.068,.01],[.072,.15],[.064,.15],[.058,.02],[0,.02]],mugGlaze,0,0,0,28);
    cyl(mug,0,.125,0,.063,.063,.006,M('#6e4329'),24);
    const handle=add(mug,new THREE.TorusGeometry(.04,.012,8,20,Math.PI),mugGlaze,.068,.078,0);handle.rotation.z=-Math.PI/2;
    tableBulb=linenLamp(table,.36,.785,.68,{name:'Linen table lamp'});
  }
  contact(room,.62,.75,1.6,2.4,.24,FLOOR+.03);

  // Same machine as the gumball page, now standing straight next to the projector crate.
  const gumball=group(room,-.62,FLOOR,.2,{id:'gumball',name:'Gumball machine',ry:0});
  gumball.scale.setScalar(.21);
  {
    const blue=M('#6f8fb0',{roughness:.46}),blueDark=M('#547494',{roughness:.42}),cream=M('#f5ead6',{roughness:.62});
    const chrome=M('#cfd6dc',{roughness:.28,metalness:.72}),dark=M('#3c2b27',{roughness:.55}),navy=M('#3f4660',{roughness:.4});
    function roundedRect(w,h,r){
      const s=new THREE.Shape(),x=-w/2,y=-h/2;
      s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
      s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
      s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);s.closePath();return s;
    }
    function extrude(shape,depth){return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:2,curveSegments:8});}
    const baseGeo=extrude(roundedRect(2.42,1.92,.3),.14);baseGeo.rotateX(-Math.PI/2);
    add(gumball,baseGeo,cream,0,0,0);
    const bodyGeo=extrude(roundedRect(1.94,1.3,.18),1.18);bodyGeo.translate(0,0,-.59);
    add(gumball,bodyGeo,blue,0,.79,0);
    cyl(gumball,0,1.5,0,.78,.84,.15,blueDark,32);
    const lip=add(gumball,new THREE.TorusGeometry(.8,.045,8,24),blueDark,0,1.575,0);lip.rotation.x=Math.PI/2;
    const candyColors=['#e8635a','#f0a24e','#f2d05f','#86bd7d','#6ea8d8','#a88bd4','#efa7bd','#f3ead7'];
    const ballR=.104,ballGeo=new THREE.SphereGeometry(ballR,10,8);
    const candy=candyColors.map(color=>M(color,{roughness:.32,metalness:.02}));
    // A mound sitting on the collar, with empty glass above it.
    const spots=[];
    for(let layer=0;layer<4;layer++){
      const y=1.60+ballR+layer*ballR*1.55,dy=y-2.08;
      const bowl=Math.sqrt(Math.max(0,.8*.8-dy*dy));
      const heap=bowl*[.9,.58,.32,.12][layer];
      const place=(x,z)=>{if(x*x+dy*dy+z*z<(.8-ballR*.4)**2)spots.push([x,y,z]);};
      place(0,0);
      for(let ring=1;ring*ballR*2.05<heap;ring++){
        const rad=ring*ballR*2.05,n=Math.max(5,Math.round(Math.PI*rad/ballR));
        for(let i=0;i<n;i++){const a=(i+(layer%2)*.5)/n*Math.PI*2;place(Math.cos(a)*rad,Math.sin(a)*rad);}
      }
    }
    spots.forEach(([x,y,z],i)=>{const mesh=add(gumball,ballGeo,candy[i%candy.length],x,y,z);mesh.castShadow=false;});
    const glass=add(gumball,new THREE.SphereGeometry(.92,24,18),new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.04,transparent:true,opacity:.16,depthWrite:false}),0,2.08,0);
    glass.castShadow=glass.receiveShadow=false;glass.renderOrder=4;
    cyl(gumball,0,3,0,.33,.37,.1,blueDark,24);
    const lid=sphere(gumball,0,3.08,0,.33,.11,.33,blue,16,10);
    sphere(gumball,0,3.16,0,.11,.11,.11,blueDark,12,10);
    const plate=canvasTexture((ctx,w,h)=>{
      const round=(x,y,bw,bh,r)=>{ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+bw,y,x+bw,y+bh,r);ctx.arcTo(x+bw,y+bh,x,y+bh,r);ctx.arcTo(x,y+bh,x,y,r);ctx.arcTo(x,y,x+bw,y,r);ctx.closePath();};
      ctx.clearRect(0,0,w,h);ctx.fillStyle='#fbf1dc';round(0,0,w,h,28);ctx.fill();
      ctx.strokeStyle='#e8d7bd';ctx.lineWidth=6;round(10,10,w-20,h-20,22);ctx.stroke();
      ctx.fillStyle='#4a3f33';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 64px "Songti SC",serif';ctx.fillText('美食扭蛋机',w/2,h*.42);
      ctx.fillStyle='#8a7a66';ctx.font='500 22px Georgia,serif';ctx.fillText('GUMBALLS',w/2,h*.72);
    },512,220);
    const nameplate=add(gumball,new THREE.PlaneGeometry(.86,.37),new THREE.MeshStandardMaterial({map:plate,transparent:true,roughness:.82,metalness:0,alphaTest:.02}),0,.99,.66);
    nameplate.castShadow=nameplate.receiveShadow=false;
    const coin=box(gumball,.73,.97,.68,.16,.26,.04,chrome,.03);coin.castShadow=true;
    box(gumball,.73,.95,.71,.03,.1,.02,dark,0);
    const knob=cyl(gumball,.73,.41,.66,.23,.23,.07,chrome,20);knob.rotation.x=Math.PI/2;
    const face=cyl(gumball,.73,.41,.72,.19,.19,.08,navy,20);face.rotation.x=Math.PI/2;
    sphere(gumball,.73,.41,.78,.045,.045,.045,chrome,8,6);
    box(gumball,0,.36,.66,.42,.44,.04,dark,.04);
    box(gumball,0,.2,.82,.6,.055,.34,chrome,.01);
    box(gumball,0,.23,.98,.6,.06,.03,blueDark,0);
    contact(gumball,0,0,2.8,2.3,.2,.02);
    pickProxy(gumball,2.05,3.5,2.05,0,1.75,0);
    lid.castShadow=true;
  }

  const seats=[],cushionMeshes=[],cushionButtons=[];
  for(const [x,z,color,seed,id] of [[-2.02,1.55,C.tealDeep,31,'cushion-1'],[-.80,1.55,C.mustard,32,'cushion-2']]){
    const seat=group(room,x,FLOOR+.024,z,{id,name:'Floor cushion',ry:Math.atan2(x-PROJECTION_X,3.232+z)});
    cushionMeshes.push(box(seat,0,.17,0,.92,.32,.92,fabric(color,{seed}),.14));
    cushionButtons.push(sphere(seat,0,.33,0,.05,.025,.05,M(shade(color,-.2)),12,8));
    contact(seat,0,0,1.2,1.2,.18,.004);seats.push(seat);
  }
  const CUSHION_STYLES={'cushion-1':[C.tealDeep,'#a9bfa2',C.cream],'cushion-2':[C.mustard,'#c98c6e','#7b93a6']};

  // ---------- projection wall ----------
  const screen=group(room,PROJECTION_X,2.72,-3.29,{id:'screen',name:'Pull-down projection screen'});
  let filmPlane=null,film=null;
  {
    cyl(screen,0,.95,.02,.075,.075,2.8,M(C.white),20).rotation.z=Math.PI/2;
    for(const s of [-1,1])box(screen,s*1.43,.95,.02,.08,.18,.18,oak,.01);
    box(screen,0,-.02,0,2.56,1.8,.02,M('#f6f3ec'),.004);
    film=screenTexture||canvasTexture(drawDefaultFilm,768,512);
    // Blank white by day; the projected film fades in when the projector is on.
    filmPlane=add(screen,new THREE.PlaneGeometry(2.4,1.6),new THREE.MeshBasicMaterial({map:film,transparent:true,opacity:0,depthWrite:false,toneMapped:false}),0,-.02,.012);
    filmPlane.castShadow=filmPlane.receiveShadow=false;
    box(screen,0,-.94,.01,2.62,.06,.06,oak,.01);
    tube(screen,[[1.15,-.94,.03],[1.15,-1.25,.03]],.006,M(C.charcoal));sphere(screen,1.15,-1.27,.03,.025,.035,.025,oak);
  }
  function drawDefaultFilm(ctx,W,H){
    {
      const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f7dcb0');g.addColorStop(.6,'#f2bf8c');g.addColorStop(1,'#e9a978');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#fbefcf';ctx.beginPath();ctx.arc(W*.66,H*.42,H*.12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#9bb7ad';ctx.beginPath();ctx.moveTo(0,H*.62);ctx.lineTo(W*.22,H*.4);ctx.lineTo(W*.42,H*.6);ctx.lineTo(W*.58,H*.46);ctx.lineTo(W*.8,H*.64);ctx.lineTo(W,H*.55);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
      ctx.fillStyle='#6f9a93';ctx.fillRect(0,H*.68,W,H);
      ctx.strokeStyle='#f6dcb8';ctx.lineWidth=4;for(let y=H*.74;y<H;y+=H*.06){ctx.beginPath();ctx.moveTo(W*.5,y);ctx.lineTo(W*.82,y);ctx.stroke();}
      ctx.fillStyle='#4b3a2c';ctx.font=`600 ${H*.075}px "Songti SC",serif`;ctx.textAlign='center';ctx.fillText('雪海小屋 · 今晚放映',W/2,H*.18);
    }
  }
  function drawerPhotoSlot(ctx,W,H){
    ctx.fillStyle='#efe6d4';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#d8c9aa';ctx.lineWidth=6;ctx.strokeRect(12,12,W-24,H-24);
    ctx.fillStyle='#d8c9aa';ctx.beginPath();ctx.arc(W*.52,H*.42,H*.09,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(W*.3,H*.72);ctx.lineTo(W*.45,H*.54);ctx.lineTo(W*.58,H*.68);ctx.lineTo(W*.7,H*.48);ctx.lineTo(W*.78,H*.72);ctx.closePath();ctx.fill();
  }
  const consoleDoors=[],consoleDrawers=[],drawerPhotoMats=[],drawerPhotoSlots=[];
  let drawerPhotoGeneration=0;
  const console=group(room,PROJECTION_X,FLOOR,-2.65,{id:'console',name:'Oak media console'});
  {
    for(const x of [-1.1,1.1])for(const z of [-.28,.28])cyl(console,x,.07,z,.04,.03,.14,walnut,10);
    box(console,0,.89,0,2.6,.06,.82,wood(C.oakLight,{seed:22}),.01);
    const front=wood(C.oakLight,{vertical:true,seed:23}),inner=wood(C.oakDark,{seed:61});
    box(console,0,.5,-.355,2.42,.72,.03,inner,.004);
    for(const s of [-1,1])box(console,s*1.23,.5,0,.04,.72,.74,oak,.006);
    box(console,0,.16,0,2.42,.04,.74,inner,.004);
    box(console,0,.84,0,2.42,.04,.74,inner,.004);
    for(const s of [-1,1])box(console,s*.46,.5,0,.03,.66,.7,inner,.004);
    for(const s of [-1,1])box(console,s*.845,.5,0,.7,.025,.7,inner,.004);
    for(const [s,items] of [[-1,[['#4f6f9a',-.96,.33,.05,.34,.28,.5],['#c4664a',-.62,.32,.02,.2,.26,.42],['#d5a24d',-1.02,.65,0,.26,.28,.34]]],[1,[['#5e8a80',.78,.33,0,.5,.3,.44],['#e3d3ad',1.02,.62,0,.3,.22,.38],['#c4664a',.7,.66,0,.22,.2,.3]]]]) for(const [c,x,y,z,w,h,d] of items)box(console,x,y,z,w,h,d,M(c),.008);
    for(const s of [-1,1]){const id=s<0?'tv-door-l':'tv-door-r';const pivot=group(console,s*1.23,.5,.395,{id});box(pivot,-s*.37,0,0,.74,.62,.03,front,.006);box(pivot,-s*.66,0,.015,.03,.18,.03,M(C.walnut),.006);consoleDoors.push({pivot,s,id});}
    for(const [i,y] of [[0,.35],[1,.66]]){const id='tv-drawer-'+(i+1);const g=group(console,0,y,.395,{id});box(g,0,0,0,.86,.28,.03,front,.006);box(g,0,-.13,-.3,.8,.03,.58,inner,.004);for(const sx of [-1,1])box(g,sx*.4,-.02,-.3,.025,.24,.58,inner,.004);box(g,0,-.02,-.585,.8,.24,.02,inner,.004);box(g,0,.06,.02,.2,.03,.03,M(C.walnut),.006);
      if(i===0){box(g,-.24,.02,-.25,.3,.12,.2,M('#4f6f9a'),.01);box(g,.22,.02,-.28,.18,.08,.22,M('#c4664a'),.01);}
      else{
        box(g,0,-.07,-.3,.8,.08,.52,M('#e8dcc4'),.008);
        const photos=group(g,0,0,0,{id:'drawer-photos',name:'Two photos in the top drawer'});
        const slots=[
          {x:-.21,z:-.3,w:.23,h:.307,texW:240,texH:320},
          {x:.13,z:-.3,w:.32,h:.237,texW:320,texH:237}
        ];
        slots.forEach((slot,index)=>{
          const card=group(photos,slot.x,-.015,slot.z,{ry:(index-.5)*.04});card.rotation.x=.1;
          box(card,0,0,0,slot.w,.012,slot.h,M('#fbf7ee'),.004);
          const mat=new THREE.MeshBasicMaterial({map:canvasTexture((ctx,W,H)=>drawerPhotoSlot(ctx,W,H),slot.texW,slot.texH),toneMapped:false});
          const image=add(card,new THREE.PlaneGeometry(slot.w*.86,slot.h*.86),mat,0,.008,0);
          image.rotation.x=-Math.PI/2;image.castShadow=false;image.receiveShadow=true;
          drawerPhotoMats.push(mat);drawerPhotoSlots.push(slot);
        });
      }
      consoleDrawers.push({group:g,id});}
    ['#4f6f9a','#c4664a','#e3d3ad','#5e8a80','#d5a24d'].forEach((c,i)=>{const b=box(console,-1.12+i*.09,1.1+i%2*.02,-.05-i%2*.012,.075,.38+i%2*.04,.3-i%2*.03,M(c),.006);if(i===0)b.rotation.z=.08;if(i===4)b.rotation.z=-.12;});
    // Plates sit against the outer books; the feet slide underneath them.
    for(const [x,dir] of [[-1.186,1],[-.682,-1]]){
      const end=group(console,x,.92,-.06,{name:'Wooden bookend'});
      box(end,0,.15,0,.03,.3,.26,oak,.006);
      box(end,dir*.045,.014,0,.09,.028,.24,oak,.004);
    }
    // Walnut record player where the projector used to sit.
    const player=group(console,.2,.92,-.02,{name:'Record player'});
    box(player,0,.06,0,.56,.12,.42,walnut,.02);
    cyl(player,-.06,.13,0,.17,.17,.02,M(C.charcoal),36);
    cyl(player,-.06,.142,0,.06,.06,.006,M(C.terracotta),24);
    cyl(player,.19,.14,-.13,.025,.025,.04,M('#c9a45c'),12);
    tube(player,[[.19,.165,-.13],[.17,.165,.02],[.06,.165,.08]],.006,M('#d8d2c4'));
    box(player,.2,.125,.15,.06,.01,.04,M('#d8d2c4'),.003);
    pottedPlant(console,1.0,.92,-.05,{potR:.11,potH:.18,pot:M(C.white),height:.55,leaves:8,leafLen:.22,leafWid:.13,spread:.35,seed:24,name:'Console plant'});
  }
  contact(room,PROJECTION_X,-2.6,3.0,1.2,.25);
  framedArt(backWall,-3.55,3.4,-3.43,.56,.72,'abstract');

  // ---------- music corner ----------
  let guitarStrings=null;
  const guitar=group(room,.78,FLOOR,-3.08,{id:'guitar',name:'Acoustic guitar on a stand',ry:-.08});
  {
    const stand=M(C.charcoal);
    for(const s of [-1,1]){const leg=box(guitar,s*.22,.13,.08,.04,.3,.04,stand,.006);leg.rotation.z=s*.3;}
    box(guitar,0,.05,.12,.5,.04,.06,stand,.006);
    const model=group(guitar,0,.06,0);model.rotation.set(-.16,0,-.05);
    const shape=new THREE.Shape();
    shape.moveTo(0,0);shape.bezierCurveTo(-.46,0,-.58,.25,-.42,.52);shape.bezierCurveTo(-.25,.7,-.44,.78,-.27,1.0);
    shape.bezierCurveTo(-.15,1.14,.15,1.14,.27,1.0);shape.bezierCurveTo(.44,.78,.25,.7,.42,.52);shape.bezierCurveTo(.58,.25,.46,0,0,0);
    const topWood=TM(woodTexture('#e4ad62',{vertical:true,seed:27,density:.6}),{});topWood.map=topWood.map.clone();topWood.map.wrapS=topWood.map.wrapT=THREE.RepeatWrapping;
    add(model,new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:2,bevelSize:.02,bevelThickness:.02,curveSegments:28}),[topWood,M('#8a5531')]);
    const front=.2;
    cyl(model,0,.7,front-.005,.12,.12,.012,M('#3b2a1f'),32).rotation.x=Math.PI/2;
    add(model,new THREE.TorusGeometry(.14,.014,6,40),M(C.walnut),0,.7,front);
    box(model,0,.28,front+.012,.32,.06,.035,walnut,.012);
    const guard=sphere(model,.23,.44,front,.085,.13,.008,M('#8a5a34'));guard.rotation.z=-.3;
    box(model,0,1.5,.08,.13,1.0,.09,walnut,.012);
    box(model,0,1.5,.135,.12,.98,.02,M('#3b2a1f'),.004);
    for(let i=0;i<14;i++)box(model,0,1.06+i*.066,.148,.12,.007,.008,M('#e9dcc0'),0);
    box(model,0,2.1,.08,.21,.3,.07,walnut,.02);
    for(const s of [-1,1])for(let i=0;i<3;i++)cyl(model,s*.13,2.02+i*.08,.08,.022,.022,.05,M('#efe6d2'),8).rotation.z=Math.PI/2;
    guitarStrings=new THREE.LineBasicMaterial({color:'#ddd1b8'});const strings=guitarStrings;
    for(let i=0;i<6;i++){const x=(i-2.5)*.016;model.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,.28,front+.035),new THREE.Vector3(x*1.2,1.99,.15)]),strings));}
  }
  // Invisible card in front of the guitar: the camera flight frames it.
  const guitarPortal=new THREE.Mesh(new THREE.PlaneGeometry(.9,2.5),new THREE.MeshBasicMaterial());
  guitarPortal.position.set(0,1.28,.3);guitarPortal.visible=false;guitarPortal.raycast=()=>{};guitar.add(guitarPortal);
  contact(room,.78,-3.0,1.2,.8,.24);

  async function setDrawerPhotos(items=[]){
    const generation=++drawerPhotoGeneration;
    const images=await Promise.all(items.slice(0,2).map(async item=>{
      const image=new Image();image.src=item.src;
      try{await image.decode();return image;}catch{return null;}
    }));
    if(generation!==drawerPhotoGeneration)return;
    const ordered=[...images].sort((a,b)=>(a?a.width/a.height:Infinity)-(b?b.width/b.height:Infinity));
    drawerPhotoMats.forEach((mat,i)=>{
      const slot=drawerPhotoSlots[i];
      const map=canvasTexture((ctx,W,H)=>{
        ctx.fillStyle='#efe6d4';ctx.fillRect(0,0,W,H);
        const image=ordered[i];
        if(!image){drawerPhotoSlot(ctx,W,H);return;}
        const fit=Math.max(W/image.width,H/image.height);
        ctx.drawImage(image,(W-image.width*fit)/2,(H-image.height*fit)/2,image.width*fit,image.height*fit);
      },slot.texW,slot.texH);
      mat.map?.dispose();mat.map=map;mat.needsUpdate=true;
    });
    onChange();
  }
  const studioDrawers=[];
  const studio=group(room,2.8,FLOOR,-2.36,{id:'studio',name:'Recording desk'});
  {
    const legs=M(C.charcoal),white=M('#ecebe4'),whiteFront=M('#f5f4ef');
    box(studio,0,1.22,0,2.45,.07,1.1,oak,.012);
    for(const x of [-1.14,1.14])for(const z of [-.47,.47])box(studio,x,.6,z,.055,1.18,.055,legs,.006);
    box(studio,-1.14,.25,0,.04,.04,.94,legs,.004);
    const studioCabinet=group(studio,.72,.6,.02,{id:'studio-cabinet',name:'Studio cabinet'});
    const cabInner=wood(C.oakDark,{seed:62});
    box(studioCabinet,0,0,-.44,.64,1.0,.03,cabInner,.004);
    for(const s of [-1,1])box(studioCabinet,s*.31,0,0,.02,1.0,.9,white,.004);
    box(studioCabinet,0,.49,0,.64,.03,.9,white,.004);
    box(studioCabinet,0,-.49,0,.64,.03,.9,white,.004);
    for(const [i,y] of [[0,.35],[1,.02],[2,-.32]]){const id='studio-drawer-'+(i+1);const g=group(studioCabinet,0,y,.48,{id});box(g,0,0,0,.58,.3,.02,whiteFront,.006);box(g,0,-.14,-.32,.54,.03,.6,cabInner,.004);for(const sx of [-1,1])box(g,sx*.27,-.02,-.32,.02,.26,.6,cabInner,.004);box(g,0,-.02,-.62,.54,.26,.02,cabInner,.004);box(g,0,.08,.02,.18,.025,.025,legs,.006);
      if(i===0){const cam=group(g,0,.02,-.18,{name:'Small camera'});box(cam,0,0,0,.2,.13,.09,M('#2f2d2b'),.02);cyl(cam,0,0,.055,.07,.07,.08,M('#1f1e1d'),20).rotation.x=Math.PI/2;cyl(cam,0,0,.1,.05,.05,.015,M('#7d8fa3'),16).rotation.x=Math.PI/2;box(cam,-.06,.08,0,.06,.025,.04,M('#c9c4b8'),.006);box(cam,.06,.08,0,.04,.02,.03,M('#c4664a'),.004);tube(cam,[[-.1,.06,0],[-.16,.1,.06],[-.2,.02,.1]],.008,M('#4a4744'));}
      else if(i===1){box(g,-.15,.02,-.2,.3,.16,.24,M('#e3d3ad'),.01);box(g,.15,.02,-.25,.24,.1,.3,M('#5e8a80'),.01);}
      else{box(g,0,.01,-.25,.4,.1,.34,M('#e7dbc4'),.01);box(g,-.12,.07,-.2,.18,.06,.22,M('#c4664a'),.01);}
      studioDrawers.push({group:g,id});}
    const monitor=group(studio,-.15,1.66,-.3,{name:'Monitor'});
    box(monitor,0,0,0,1.0,.62,.05,M(C.charcoal),.02);
    const code=canvasTexture((ctx,W,H)=>{ctx.fillStyle='#22324a';ctx.fillRect(0,0,W,H);ctx.fillStyle='#2f4566';ctx.fillRect(0,0,W*.2,H);const r=rng(41),cols=['#7fb3e0','#a8d5c8','#f1e6cf','#d5a24d'];for(let y=18;y<H-10;y+=14){let x=W*.24+(r()<.3?20:0);while(x<W*.9){const w=12+r()*50;ctx.fillStyle=cols[Math.floor(r()*4)];ctx.globalAlpha=.85;ctx.fillRect(x,y,w,6);x+=w+8;if(r()<.25)break;}}ctx.globalAlpha=1;},384,240);
    add(monitor,new THREE.PlaneGeometry(.92,.54),new THREE.MeshBasicMaterial({map:code}),0,.005,.027).castShadow=false;
    // Stand rises behind the panel and meets it with a short back bracket.
    box(studio,-.15,1.46,-.385,.07,.4,.05,M(C.steel),.01);
    box(studio,-.15,1.66,-.34,.16,.12,.04,M(C.steel),.008);
    box(studio,-.15,1.265,-.37,.36,.02,.22,M(C.steel),.008);
    const keys=canvasTexture((ctx,W,H)=>{ctx.fillStyle='#cfccc4';ctx.fillRect(0,0,W,H);ctx.fillStyle='#f4f2ec';ctx.strokeStyle='#8d8a83';ctx.lineWidth=1.5;for(let y=0;y<5;y++)for(let x=0;x<15;x++){ctx.fillRect(6+x*16.6,6+y*14,13,11);ctx.strokeRect(6+x*16.6,6+y*14,13,11);}},256,80);
    box(studio,-.15,1.272,.12,.78,.03,.24,[M('#cfccc4'),M('#cfccc4'),TM(keys),M('#cfccc4'),M('#cfccc4'),M('#cfccc4')],0);
    sphere(studio,.38,1.27,.14,.045,.025,.07,M('#e8e6e0'),14,10);
    for(const x of [-.95,.62]){
      box(studio,x,1.48,-.32,.28,.44,.28,M('#efe9dd'),.03);
      for(const [y,rad] of [[1.58,.045],[1.42,.085]]){cyl(studio,x,y,-.175,rad,rad,.02,M(C.charcoal),20).rotation.x=Math.PI/2;}
    }
    box(studio,.98,1.285,.22,.32,.06,.22,M('#c4664a'),.012);
    for(const x of [.9,.98,1.06])cyl(studio,x,1.325,.25,.022,.022,.02,M('#f1e6d4'),12);
    const mic=group(studio,1.0,1.255,-.04,{name:'Desk microphone'});
    cyl(mic,0,.015,0,.09,.1,.03,M(C.charcoal),20);cyl(mic,0,.13,0,.014,.014,.22,M(C.steel),10);
    cyl(mic,0,.32,0,.055,.055,.2,M('#4a4744'),20);sphere(mic,0,.42,0,.055,.05,.055,M('#4a4744'),16,10);
    const cup=group(studio,-1.0,1.255,.3,{name:'Pen cup'});
    cyl(cup,0,.09,0,.06,.06,.18,M(C.tealDeep),16);
    for(const [x,z,c] of [[-.02,.01,'#d5a24d'],[.02,-.01,'#c4664a'],[0,.02,'#4f6f9a']]){const pen=cyl(cup,x,.2,z,.008,.008,.22,M(c),6);pen.rotation.z=x*6;}
  }
  contact(room,2.8,-2.3,2.8,1.5,.22);

  const headphones=group(room,4.03,2.0,-3.22,{id:'studio',name:'Wall-hung headphones'});
  {
    box(headphones,0,.2,-.09,.12,.18,.03,oak,.01);cyl(headphones,0,.2,-.03,.018,.018,.12,M(C.walnut),10).rotation.x=Math.PI/2;
    add(headphones,new THREE.TorusGeometry(.19,.026,8,32,Math.PI),M(C.charcoal),0,0,.03);
    for(const s of [-1,1]){box(headphones,s*.19,-.1,.03,.1,.18,.12,M(C.charcoal),.035);box(headphones,s*.15,-.1,.03,.03,.15,.1,M(C.cream),.012);}
  }

  const stool=group(room,2.65,FLOOR,-.81,{name:'Wooden stool'});
  {
    for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,leg=cyl(stool,Math.cos(a)*.22,.36,Math.sin(a)*.22,.03,.04,.74,oakV,10);leg.rotation.set(Math.sin(a)*-.12,0,Math.cos(a)*.12);}
    cyl(stool,0,.73,0,.36,.34,.06,oak,32);
    cyl(stool,0,.8,0,.32,.33,.09,fabric(C.teal,{seed:46}),32);
    cyl(stool,0,.28,0,.2,.2,.03,oak,24);
  }
  contact(room,2.65,-.81,1.0,1.0,.2);

  // ---------- photo wall ----------
  const photoWall=group(room,2.8,2.86,-3.4,{id:'photos',name:'Pegboard photo wall and journal'});
  let fairyHalo=null,pegboard=null;
  {
    const peg=canvasTexture((ctx,W,H)=>{
      const base=woodTexture('#dcb27a',{seed:51,density:.7}).image;ctx.drawImage(base,0,0,W,H);
      for(let row=0;row<11;row++)for(let col=0;col<13;col++){const x=W*(col+.5)/13,y=H*(row+.5)/11;ctx.fillStyle='#6b4a2b';ctx.beginPath();ctx.arc(x,y,4.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e9c592';ctx.beginPath();ctx.arc(x+1,y+1.4,2,0,Math.PI*2);ctx.fill();}
    },512,416);
    const edge=M('#c99a5e');
    box(photoWall,0,0,0,2.6,2.1,.04,[edge,edge,edge,edge,TM(peg),edge],0);
    for(const x of [-1.32,1.32])box(photoWall,x,0,.02,.06,2.16,.08,walnut,.008);
    for(const y of [-1.07,1.07])box(photoWall,0,y,.02,2.7,.06,.07,walnut,.008);
    // Cards and journal carry live data: memory photos and the album cover.
    const wallScale=.000112,wallPad=.032;
    const wallPositions=[{x:-.78,y:.55,angle:.05},{x:-.02,y:.62,angle:-.03},{x:-.88,y:-.28,angle:.04},{x:-.32,y:-.55,angle:-.05},{x:.07,y:-.62,angle:.03}];
    const wallBoosts=[1,1.18,1,1.18,1.18];
    const wallLayout=BUILT_IN_WALL_PHOTOS.map((photo,i)=>{
      const spot=wallPositions[i]||wallPositions[wallPositions.length-1],boost=wallBoosts[i]||1,photoW=photo.width*wallScale*boost,photoH=photo.height*wallScale*boost,base=512,wide=photoW>=photoH;
      return {...spot,photoW,photoH,w:photoW+wallPad*2,h:photoH+wallPad*2,texW:wide?base:Math.max(1,Math.round(base*photoW/photoH)),texH:wide?Math.max(1,Math.round(base*photoH/photoW)):base};
    });
    pegboard=createPegboardAlbum({texture:(draw,w,h)=>canvasTexture(draw,w,h),onChange,
      fallback:(ctx,W,H,i)=>{ART[CARD_ART[i%5]](ctx,W,H);inkOutline(ctx,W,H,4);},layout:wallLayout});
    pegboard.group.userData.objectId='photos';photoWall.add(pegboard.group);
    // Fairy lights strung across the top of the board.
    const bulbs=M('#ffe7a8',{emissive:new THREE.Color('#d99a2e'),emissiveIntensity:.6});
    const string=new THREE.CatmullRomCurve3([[-1.25,.98,.08],[-.6,.86,.1],[0,.92,.1],[.6,.85,.1],[1.25,.98,.08]].map(p=>new THREE.Vector3(...p)));
    add(photoWall,new THREE.TubeGeometry(string,40,.006,5,false),M(C.charcoal));
    for(let i=1;i<12;i++){const p=string.getPoint(i/12);glowing.push([sphere(photoWall,p.x,p.y-.03,p.z+.01,.025,.035,.025,bulbs,10,8),.6,2.0]);}
    // At night the halos overlap into one soft band that follows the sagging string.
    const haloTexture=canvasTexture((ctx,W,H)=>{const g=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);g.addColorStop(0,'rgba(255,214,140,.9)');g.addColorStop(.4,'rgba(255,190,105,.35)');g.addColorStop(1,'rgba(255,170,80,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);},128,128);
    fairyHalo=new THREE.MeshBasicMaterial({map:haloTexture,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    const haloGeometry=new THREE.PlaneGeometry(.62,.34);
    for(let i=0;i<=24;i++){const p=string.getPoint(i/24);const halo=add(photoWall,haloGeometry,fairyHalo,p.x,p.y-.05,.035);halo.castShadow=halo.receiveShadow=false;halo.raycast=()=>{};}
    const shelf=group(photoWall,.75,.12,0,{name:'Journal shelf'});
    box(shelf,0,0,.17,1.0,.05,.3,M('#6b3f28'),.008);
    for(const x of [-.4,.4])box(shelf,x,-.08,.08,.04,.14,.12,walnut,.006);
    const book=pegboard.book;book.scale.setScalar(.5);book.position.set(-.18,.29,.2);book.rotation.x=-.05;shelf.add(book);
    pottedPlant(shelf,.28,.025,.17,{potR:.075,potH:.12,pot:M(C.white),height:.3,leaves:6,leafLen:.14,leafWid:.08,spread:.25,seed:53,name:'Shelf plant',tilt:[.9,1.5],curl:.4});
  }

  // ---------- birdhouse ----------
  const bird=group(room,3.65,FLOOR,2.6,{id:'bird',name:'Little wooden birdhouse',ry:-.18});
  let birdCharacter=null;
  {
    cyl(bird,0,.05,0,.33,.38,.1,walnut,28);box(bird,0,.6,0,.08,1.1,.08,oakV,.012);
    const house=group(bird,0,1.13,0);
    box(house,0,.025,0,1.0,.09,.9,oak,.02);
    for(const x of [-.42,.42])box(house,x,.35,0,.06,.62,.74,wood(C.oakLight,{vertical:true,seed:61}),.01);
    function front(hole){
      const s=new THREE.Shape();s.moveTo(-.42,.07);s.lineTo(.42,.07);s.lineTo(.42,.67);s.lineTo(0,.96);s.lineTo(-.42,.67);s.closePath();
      if(hole){const h=new THREE.Path();h.absarc(0,.45,.13,0,Math.PI*2,true);s.holes.push(h);}
      return new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false,curveSegments:40});
    }
    const faceWood=TM(woodTexture(C.oakLight,{vertical:true,seed:62}));faceWood.map=faceWood.map.clone();faceWood.map.wrapS=faceWood.map.wrapT=THREE.RepeatWrapping;
    add(house,front(true),[faceWood,M(C.oakDark)],0,0,.36);add(house,front(false),[faceWood,M(C.oakDark)],0,0,-.41);
    cyl(house,0,.45,.37,.13,.13,.01,M('#3b2a1f'),32).rotation.x=Math.PI/2;
    const roofTex=canvasTexture((ctx,W,H)=>{ctx.fillStyle=C.tealDeep;ctx.fillRect(0,0,W,H);ctx.strokeStyle=shade(C.tealDeep,-.3);ctx.lineWidth=3;for(let y=0;y<H;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();for(let x=(y/32%2)*24;x<W;x+=48){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+32);ctx.stroke();}}},256,256);
    for(const s of [-1,1]){const roof=box(house,s*.24,.83,0,.62,.07,s<0?1.0:1.03,TM(roofTex),.012);roof.rotation.z=s*-.6;}
    box(house,0,.995,0,.06,.05,1.07,M(C.walnut),.012);
    cyl(house,0,.23,.52,.026,.026,.24,walnut,12).rotation.x=Math.PI/2;
    birdCharacter=createBirdCharacter();
    // Painted as a solid figure: no glassy transmission or see-through down,
    // and the lime green softened a touch so it sits in the muted palette.
    const muted=new THREE.Color('#e4e0cc');
    birdCharacter.group.traverse(node=>{
      if(node.isLine){node.visible=false;return;}
      if(!node.isMesh)return;
      const material=node.material.clone();
      material.transparent=false;material.opacity=1;material.depthWrite=true;
      if('transmission' in material)material.transmission=0;
      if(material.vertexColors)material.color.multiply(muted);
      node.material=material;node.castShadow=node.receiveShadow=true;
    });
    birdCharacter.group.scale.setScalar(.16);birdCharacter.group.position.set(0,.251,.646);birdCharacter.group.rotation.y=.65;
    house.add(birdCharacter.group);
  }
  contact(room,3.65,2.6,1.3,1.2,.26);
  pickProxy(bird,1.18,2.28,.92,0,1.14,-.2);

  // ---------- extra props in the reference spirit ----------
  const tallPlant=pottedPlant(room,-3.72,FLOOR,-2.6,{potR:.26,potH:.44,height:1.95,leaves:14,leafLen:.5,leafWid:.3,spread:.72,seed:71,name:'Tall corner plant',tilt:[.55,1.25]});
  const cornerPlant=pottedPlant(room,4.32,FLOOR,-3.1,{potR:.24,potH:.4,pot:M('#e9e3d6'),height:1.35,leaves:12,leafLen:.4,leafWid:.2,spread:.55,seed:72,greens:[C.leafDark,C.leaf,'#7fa65a'],name:'Photo-wall corner plant',tilt:[.25,.8],curl:.15});
  // Floor lamp at the sofa's back-wall end, where the blanket basket used to be.
  const floorBulb=linenLamp(room,-3.95,FLOOR,-1.72,{name:'Linen floor lamp',stem:1.5,shadeR:.21,shadeH:.32,base:M(C.charcoal)});
  contact(room,-3.95,-1.72,.6,.6,.24);
  // Painted lamplight: a soft warm pool on the floor under the shade and a
  // faint glow on the wall behind it, like the table lamp's halo on the table.
  const lampGlowTexture=canvasTexture((ctx,W,H)=>{const g=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);g.addColorStop(0,'rgba(255,196,120,.85)');g.addColorStop(.45,'rgba(255,178,96,.3)');g.addColorStop(1,'rgba(255,160,80,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);},128,128);
  const lampGlow=new THREE.MeshBasicMaterial({map:lampGlowTexture,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  for(const [geometry,x,y,z,rx,ry] of [[new THREE.PlaneGeometry(2.3,2.3),-3.8,FLOOR+.012,-1.55,-Math.PI/2,0],[new THREE.PlaneGeometry(1.5,1.3),-4.53,FLOOR+1.6,-1.72,0,Math.PI/2]]){
    const glow=add(room,geometry,lampGlow,x,y,z);glow.rotation.set(rx,ry,0);glow.castShadow=glow.receiveShadow=false;glow.raycast=()=>{};
  }

  // Small slate-blue mat inside the door.
  const matTexture=canvasTexture((ctx,W,H)=>{
    ctx.fillStyle='#5c7386';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#e7dbc4';ctx.lineWidth=6;ctx.strokeRect(18,18,W-36,H-36);
    ctx.strokeStyle='#8fa6b4';ctx.lineWidth=3;ctx.strokeRect(34,34,W-68,H-68);
    ctx.fillStyle='#e7dbc4';
    for(let i=0;i<5;i++){const y=H*(.22+i*.14);ctx.beginPath();ctx.moveTo(W/2,y-14);ctx.lineTo(W/2+14,y);ctx.lineTo(W/2,y+14);ctx.lineTo(W/2-14,y);ctx.fill();}
    ctx.strokeStyle='#e7dbc4';ctx.lineWidth=2;for(let x=6;x<W-6;x+=8)for(const y of [0,H-10]){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+1,y+10);ctx.stroke();}
  },256,400);
  const matEdge=M('#4f6676');
  const entryTexture2=canvasTexture((ctx,W,H)=>{ctx.fillStyle='#c98c6e';ctx.fillRect(0,0,W,H);ctx.fillStyle='#e7dbc4';for(let y=10;y<H;y+=26)ctx.fillRect(0,y,W,10);ctx.strokeStyle='#8d4f3b';ctx.lineWidth=8;ctx.strokeRect(12,12,W-24,H-24);},256,400);
  const entryTexture3=canvasTexture((ctx,W,H)=>{ctx.fillStyle='#a9bfa2';ctx.fillRect(0,0,W,H);ctx.fillStyle='#e7dbc4';for(let y=0;y<H;y+=32)for(let x=0;x<W;x+=32)if(((x+y)/32)%2===0)ctx.fillRect(x,y,32,32);ctx.strokeStyle='#6f8f80';ctx.lineWidth=8;ctx.strokeRect(12,12,W-24,H-24);},256,400);
  const entryTopMats=[TM(matTexture),TM(entryTexture2),TM(entryTexture3)];
  const entryEdges=['#4f6676','#c98c6e','#7f9583'];
  const entryMat=box(room,-3.8,FLOOR+.008,2.7,.9,.016,1.4,[matEdge,matEdge,entryTopMats[0],matEdge,matEdge,matEdge],0);entryMat.name='Entry mat';entryMat.userData.objectId='entry-rug';

  // Projector on a little slatted crate just in front of the floor cushions, aimed at the screen.
  const SCREEN_CENTER=new THREE.Vector3(PROJECTION_X,2.7,-3.278);
  const crate=group(room,PROJECTION_X-.1,FLOOR+.024,.2,{id:'screen',name:'Projector crate'});
  {
    for(const x of [-.25,.25])for(const z of [-.2,.2])box(crate,x,.2,z,.05,.4,.05,oakV,.008);
    for(let i=0;i<3;i++){const y=.07+i*.13;
      for(const z of [-.215,.215])box(crate,0,y,z,.5,.08,.025,oak,.006);
      for(const x of [-.265,.265])box(crate,x,y,0,.025,.08,.4,oak,.006);}
    box(crate,0,.415,0,.6,.03,.5,wood(C.oakLight,{seed:66}),.008);
    box(crate,0,.02,0,.52,.02,.42,oakV,.004);
    [['#5c7386',.03],['#e7dbc4',.03]].forEach(([c,h],i)=>box(crate,-.02+i*.02,.06+i*.035,.02,.38,h,.3,M(c),.006));
  }
  contact(room,PROJECTION_X-.1,.2,.9,.8,.22,FLOOR+.03);
  const projector=group(crate,.02,.43,0,{name:'Projector'});
  projector.rotation.order='YXZ';
  projector.rotation.y=Math.atan2(SCREEN_CENTER.x-crate.position.x,SCREEN_CENTER.z-crate.position.z);
  projector.rotation.x=-.1;
  let lensGlow=null;
  {
    box(projector,0,.11,0,.46,.2,.38,M(C.white),.05);
    for(const x of [-.17,.17])for(const z of [-.14,.14])cyl(projector,x,.005,z,.025,.025,.02,M(C.charcoal),10);
    cyl(projector,-.09,.115,.19,.07,.07,.04,M(C.charcoal),24).rotation.x=Math.PI/2;
    lensGlow=cyl(projector,-.09,.115,.212,.048,.048,.006,M('#a8c7c4',{emissive:new THREE.Color('#fff0cf'),emissiveIntensity:0}),24);
    lensGlow.rotation.x=Math.PI/2;glowing.push([lensGlow,0,1.4]);
    for(let i=0;i<4;i++)box(projector,.06+i*.04,.12,.192,.016,.1,.006,M('#b9b3a7'),.003);
    cyl(projector,.13,.215,-.06,.03,.03,.012,M('#d5a24d'),14);
  }

  room.updateMatrixWorld(true);
  tableBulb.getWorldPosition(tableLight.position);floorBulb.getWorldPosition(floorLight.position);floorSpot.position.copy(floorLight.position);floorSpot.target.position.set(floorLight.position.x+.35,FLOOR,floorLight.position.z+.45);floorSpot.target.updateMatrixWorld();
  // Projection beam: a faint additive pyramid from the lens to the film corners.
  const beam=(()=>{
    const lens=lensGlow.getWorldPosition(new THREE.Vector3());
    const corners=[[-1.2,-.8],[1.2,-.8],[1.2,.8],[-1.2,.8]].map(([x,y])=>new THREE.Vector3(SCREEN_CENTER.x+x,SCREEN_CENTER.y+y,SCREEN_CENTER.z+.004));
    const pos=[],col=[],bright=new THREE.Color('#ffe2b0'),dim=new THREE.Color('#120e08');
    for(let i=0;i<4;i++)for(const [p,c] of [[lens,bright],[corners[i],dim],[corners[(i+1)%4],dim]]){pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b);}
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
    mesh.raycast=()=>{};room.add(mesh);return mesh;
  })();
  room.traverse(object=>{if(object.isMesh&&object.material?.transparent){object.castShadow=false;}});
  // Invisible screen above and beyond the window wall: the beam may only reach
  // the room through the window opening, never over the open dollhouse walls.
  const beamStop=add(scene,new THREE.PlaneGeometry(24,16),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}),-4.6,12.5,0);
  beamStop.rotation.y=Math.PI/2;beamStop.receiveShadow=false;beamStop.raycast=()=>{};

  // ---------- day / night ----------
  // Each track blends a value between its day and night setting; colors are
  // linear, matching how the lights and the ink pass store them.
  const tracks=[];
  function track(target,key,night){
    const value=target[key];
    tracks.push(value?.isColor?{target,key,day:value.clone(),night:night.isColor?night:new THREE.Color(night)}:{target,key,day:value,night});
  }
  track(sky,'color','#7d8cbc');track(sky,'groundColor','#2f2b44');track(sky,'intensity',.68);
  // At night the window beam is off entirely (no window shadow on the floor);
  // the shadowless key light becomes a faint, even moonlight wash instead.
  track(key,'color','#8e9dca');track(key,'intensity',.4);
  track(fill,'color','#6c7bb0');track(fill,'intensity',.2);
  track(sun,'intensity',0);
  for(const [light,intensity] of [[tableLight,2.4],[floorLight,1.5],[floorSpot,2.6],[screenLight,2.4],[monitorLight,.9],...fairyLights.map(light=>[light,.85])])track(light,'intensity',intensity);
  for(const [mesh,day,night] of glowing){mesh.material.emissiveIntensity=day;track(mesh.material,'emissiveIntensity',night);}
  track(fairyHalo,'opacity',.6);track(lampGlow,'opacity',.5);track(filmPlane.material,'opacity',1);track(beam.material,'opacity',.16);
  track(glass.material,'color','#55638a');track(guitarStrings,'color','#5d5a5c');
  // Unlit printed surfaces (map, photos, journal cover) dim like lamplit paper.
  for(const material of [mapSurface.material,pegboard.cover,...pegboard.images])track(material,'color','#a39a9c');
  function applyMood(t){
    for(const {target,key,day,night} of tracks){
      if(day?.isColor)target[key].copy(day).lerp(night,t);
      else target[key]=day+(night-day)*t;
    }
  }

  // ---------- furniture colours, cabinets ----------
  const furniture={sofa:0,rug:0,table:0,wall:0,'entry-rug':0,floor:0,'cushion-1':0,'cushion-2':0,door:0};
  const WALL_STYLES=[{wall:'#f7f1e6',tint:'#ffffff'},{wall:'#e7ecdf',tint:'#eaf0e3'},{wall:'#e3e9ee',tint:'#e8eef4'}];
  const backWallPaintMat=backWallBox.material[4].clone();backWallBox.material[4]=backWallPaintMat;
  function setWallStyle(i){
    const lm=leftWallMeshRef&&(Array.isArray(leftWallMeshRef.material)?leftWallMeshRef.material[0]:leftWallMeshRef.material);
    if(lm&&lm.color)lm.color.set(WALL_STYLES[i].wall);
    const bm=Array.isArray(backWallBox.material)?backWallBox.material[4]:backWallBox.material;
    if(bm&&bm.color)bm.color.set(WALL_STYLES[i].tint);
    furniture.wall=i;
  }
  function setEntryStyle(i){entryMat.material[2]=entryTopMats[i];matEdge.color.set(entryEdges[i]);furniture['entry-rug']=i;}
  function setFloorStyle(i){floorBox.material[2]=floorTopMats[i];furniture.floor=i;}
  function setCushionStyle(id,i){const j=id==='cushion-1'?0:1;const c=CUSHION_STYLES[id][i];cushionMeshes[j].material=fabric(c,{seed:31+j});cushionButtons[j].material=M(shade(c,-.2));furniture[id]=i;}
  function setDoorStyle(i){for(const d of doors){d.children[0].material=DOOR_STYLES[i][0];d.children[1].material=DOOR_STYLES[i][1];d.children[2].material=DOOR_STYLES[i][1];}furniture.door=i;}
  function setSofaStyle(index){
    for(const m of sofaCushions)m.material=SOFA_FABRICS[index];
    for(const m of sofaFrames)m.material=SOFA_FRAMES[index];
    for(const m of sofaLegs)m.material=SOFA_LEGS[index];
    sofaPillowSets.forEach((set,i)=>set.forEach(m=>{m.visible=i===index;}));
    furniture.sofa=index;
  }
  function setRugStyle(index){
    rug.material[2]=rugTopMats[index];
    rugEdge.color.set(rugStyles[index].edge);
    furniture.rug=index;
  }
  function setTableStyle(index){
    const st=TABLE_STYLES[index];
    tableTopMesh.material=st.top;
    tableShelfMesh.material=st.top;
    for(const m of tableLegs)m.material=st.leg;
    furniture.table=index;
  }
  function setFurniture(kind,index){
    index=Math.max(0,Math.min(2,index|0));
    if(kind==='sofa')setSofaStyle(index);
    else if(kind==='rug')setRugStyle(index);
    else if(kind==='table')setTableStyle(index);
    else if(kind==='wall')setWallStyle(index);
    else if(kind==='entry-rug')setEntryStyle(index);
    else if(kind==='floor')setFloorStyle(index);
    else if(kind==='cushion-1'||kind==='cushion-2')setCushionStyle(kind,index);
    else if(kind==='door')setDoorStyle(index);
    else return;
    onChange();
  }
  const cabinetTarget={},cabinetValue={};
  for(const d of [...consoleDoors,...consoleDrawers,...studioDrawers]){cabinetTarget[d.id]=0;cabinetValue[d.id]=0;}
  function toggleCabinet(id){if(!(id in cabinetTarget))return false;const open=!cabinetTarget[id];for(const k in cabinetTarget)cabinetTarget[k]=0;cabinetTarget[id]=open?1:0;onChange();return true;}
  let cabinetLast=null;
  function updateCabinets(time){
    const dt=cabinetLast===null?0:Math.min(.06,Math.max(0,(time-cabinetLast)/1000));cabinetLast=time;let changed=false;
    for(const id in cabinetTarget){const goal=cabinetTarget[id],v=cabinetValue[id];const n=Math.abs(goal-v)<.005?goal:v+(goal-v)*Math.min(1,dt*12);if(n!==v){cabinetValue[id]=n;changed=true;}}
    for(const d of consoleDoors)d.pivot.rotation.y=d.s*cabinetValue[d.id]*1.2;
    for(const d of consoleDrawers)d.group.position.z=.375+cabinetValue[d.id]*.42;
    for(const d of studioDrawers)d.group.position.z=.46+cabinetValue[d.id]*.44;
    return changed;
  }
  return {
    objects,lights:{sky,key,fill,sun},track,applyMood,setMapPins,baseShadow,
    setFurniture,furniture:()=>({...furniture}),
    toggleCabinet,updateCabinets,cabinets:()=>({...cabinetTarget}),
    map,mapSurface,screen,filmPlane,film,drawDefaultFilm,SCREEN_CENTER,
    photoWall,pegboard,guitar,guitarPortal,studio,headphones,gumball,bird,birdCharacter,setDrawerPhotos,
    house:birdCharacter.group.parent,
    popUp:{
      leftWall:[leftWall],backWall:[backWall,screen,headphones,photoWall],
      // Order matters to the pop-up: the sofa folds sideways, the birdhouse forwards.
      furniture:[sofa,console,studio,table,gumball,guitar,stool,bird,...seats,crate,floorBulb.parent,tallPlant,cornerPlant],
      floor:[floorBox]
    }
  };
}

export function createIllustratedRoom(container,{onSelect=()=>{},mapPins=[],drawInk=true}={}){
  const scene=new THREE.Scene();
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  // Flat illustration colors: no filmic curve, light intensities are tuned instead.
  renderer.toneMapping=THREE.NoToneMapping;
  container.append(renderer.domElement);
  const camera=new THREE.PerspectiveCamera(30,1,.5,120);
  const controls=new OrbitControls(camera,renderer.domElement);
  let dirty=true,baseDistance=20,framed=false;
  controls.addEventListener('change',()=>{dirty=true;});
  controls.target.set(0,1.85,0);
  controls.enableDamping=true;controls.dampingFactor=.08;controls.enablePan=false;
  controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.ROTATE,RIGHT:THREE.MOUSE.ROTATE};
  controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_ROTATE};
  controls.minPolarAngle=.2;controls.maxPolarAngle=1.2;
  controls.minAzimuthAngle=-.5;controls.maxAzimuthAngle=1.5;
  const room=new THREE.Group();scene.add(room);
  const built=buildIllustratedRoom({scene,room,renderer,mapPins,onChange:()=>{dirty=true;}});
  const {map,mapSurface,photoWall,pegboard,film,drawDefaultFilm,SCREEN_CENTER,birdCharacter,lights:{sky,sun,fill}}=built;
  const ink=applyHandDrawnStyle({scene,room,renderer,sun,fill,sky,THREE},{relight:false,ink:C.ink,paper:'#c3b9a6',paperEdge:'#aea592',inkWidth:.95,drawInk});
  const paperColor=hex=>new THREE.Color(hex).convertSRGBToLinear();
  built.track(ink.paperColor,'value',paperColor('#6e7897'));built.track(ink.paperEdge,'value',paperColor('#4f5876'));
  built.track(ink.warmShadow,'value',.12);
  let mood=0,moodTarget=0;
  function applyMood(t){built.applyMood(t);dirty=true;}
  function setNight(on){moodTarget=on?1:0;dirty=true;}

  // ---------- interaction ----------
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
  function pick(event){
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer,camera);
    for(const hit of raycaster.intersectObjects(room.children,true)){
      if(!hit.object.isMesh||hit.object.material?.transparent)continue;
      for(let o=hit.object;o&&o!==room;o=o.parent)if(o.userData.objectId)return o.userData.objectId;
      return null;
    }
    return null;
  }
  let downAt=null;
  renderer.domElement.addEventListener('pointerdown',e=>{downAt=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!focused&&!flight&&downAt&&Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])<6){const id=pick(e);if(id)onSelect(id,ROOM_LABELS[id]);}
    downAt=null;
  });
  renderer.domElement.addEventListener('pointermove',e=>{if(e.buttons||focused)return;renderer.domElement.style.cursor=pick(e)?'pointer':'grab';});

  // ---------- framing & loop ----------
  const VIEW=new THREE.Vector3(12,8.9,14).normalize();
  function fit(){
    const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h);camera.aspect=w/h;
    const half=Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.min(w/h,1));
    const previous=baseDistance;baseDistance=(w/h<.8?6.6:5.5)/Math.sin(half);
    controls.minDistance=baseDistance/2.4;controls.maxDistance=baseDistance*1.5;
    camera.updateProjectionMatrix();
    if(!framed){framed=true;reset();}
    else if(focused&&!flight){const pose=focusPose(focused);camera.fov=pose.fov;camera.updateProjectionMatrix();camera.position.copy(pose.position);controls.target.copy(pose.target);camera.lookAt(pose.target);if(home)home.position.sub(home.target).multiplyScalar(baseDistance/previous).add(home.target);}
    else if(!focused)camera.position.sub(controls.target).multiplyScalar(baseDistance/previous).add(controls.target);
    if(!focused)controls.update();dirty=true;
  }
  function reset(){camera.position.copy(VIEW).multiplyScalar(baseDistance).add(controls.target);controls.update();dirty=true;}
  function zoom(factor){const d=THREE.MathUtils.clamp(camera.position.distanceTo(controls.target)/factor,controls.minDistance,controls.maxDistance);camera.position.sub(controls.target).setLength(d).add(controls.target);controls.update();dirty=true;}

  // ---------- feature focus (camera flights into the map, screen and journal) ----------
  // Each pose frames a surface head-on; distance is solved so the surface fits
  // both the vertical and horizontal field of view with the given margin.
  const journal=pegboard.book;
  const BASE_FOV=camera.fov;
  function focusPose(id){
    const aspect=camera.aspect;
    // Portrait screens widen the lens so a flight never has to leave the room.
    const fov=Math.min(64,Math.max(BASE_FOV,2*Math.atan(.3/aspect)*180/Math.PI));
    const tan=Math.tan(fov*Math.PI/360);
    const fitDistance=(w,h,margin)=>Math.max(h/(2*tan*margin),w/(2*tan*aspect*margin));
    if(id==='map'){const target=map.getWorldPosition(new THREE.Vector3());return {fov,target,position:target.clone().add(new THREE.Vector3(fitDistance(1.66,1.24,.86),0,0))};}
    if(id==='screen'){
      const target=SCREEN_CENTER.clone().add(new THREE.Vector3(0,-.25,0));
      return {fov,target,position:target.clone().add(new THREE.Vector3(.25,-.45,Math.min(6.6,fitDistance(2.62,1.8,.5))))};
    }
    const target=journal.getWorldPosition(new THREE.Vector3());
    return {fov,target,position:target.clone().add(new THREE.Vector3(.15,.05,fitDistance(.36,.48,.5)))};
  }
  let flight=null,focused=null,home=null,paused=false;
  const ease=t=>t*t*t*(t*(t*6-15)+10);
  function flyTo(position,target,fov,duration){
    const from={position:camera.position.clone(),target:controls.target.clone(),fov:camera.fov};
    return new Promise(resolve=>{flight={from,to:{position,target,fov},start:performance.now(),duration,resolve};dirty=true;});
  }
  function stepFlight(now){
    const t=Math.min(1,(now-flight.start)/flight.duration),k=ease(t);
    camera.position.lerpVectors(flight.from.position,flight.to.position,k);
    controls.target.lerpVectors(flight.from.target,flight.to.target,k);
    camera.fov=THREE.MathUtils.lerp(flight.from.fov,flight.to.fov,k);camera.updateProjectionMatrix();
    camera.lookAt(controls.target);dirty=true;
    if(t>=1){const done=flight.resolve;flight=null;done();}
  }
  async function focus(id,duration=1080){
    if(!focused)home={position:camera.position.clone(),target:controls.target.clone()};
    focused=id;controls.enabled=false;
    const pose=focusPose(id);await flyTo(pose.position,pose.target,pose.fov,duration);
  }
  async function unfocus(duration=900){
    if(!focused)return;
    paused=false;await flyTo(home.position,home.target,BASE_FOV,duration);
    focused=null;controls.enabled=true;controls.update();dirty=true;
  }
  // Pages draw slides straight onto the projected film.
  function paintFilm(draw){const c=film.image,ctx=c.getContext('2d');(draw||drawDefaultFilm)(ctx,c.width,c.height);film.needsUpdate=true;dirty=true;}
  function setPaused(on){paused=on;dirty=true;}
  // Where a page's 3D counterpart sits on screen (CSS px), so a page can
  // take over from it in exactly the same spot.
  function surfaceRect(id){
    const mesh=id==='map'?mapSurface:pegboard.face;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    const b=mesh.geometry.boundingBox,canvas=renderer.domElement.getBoundingClientRect();
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    camera.updateMatrixWorld();
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
      const v=new THREE.Vector3(x,y,z).applyMatrix4(mesh.matrixWorld).project(camera);
      const px=canvas.left+(v.x+1)/2*canvas.width,py=canvas.top+(1-v.y)/2*canvas.height;
      minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
    }
    return {left:minX,top:minY,width:maxX-minX,height:maxY-minY};
  }
  fit();window.addEventListener('resize',fit);
  if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(container);
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  let lastTime=performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.1,(now-lastTime)/1000);lastTime=now;
    if(mood!==moodTarget){
      mood=moodTarget>mood?Math.min(moodTarget,mood+dt/.9):Math.max(moodTarget,mood-dt/.9);
      applyMood(mood*mood*(3-2*mood));
    }
    if(flight)stepFlight(now);
    else if(!focused&&controls.update())dirty=true;
    if(built.updateCabinets(now))dirty=true;
    if(!dirty||paused||document.hidden)return;
    birdCharacter?.update(camera);
    renderer.render(scene,camera);dirty=false;
  }
  requestAnimationFrame(frame);
  return {reset,zoom,fit,setNight,isNight:()=>moodTarget===1,focus,unfocus,paintFilm,setPaused,surfaceRect,setFurniture:built.setFurniture,toggleCabinet:built.toggleCabinet,cabinets:built.cabinets,furniture:built.furniture,debug:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})};
}
