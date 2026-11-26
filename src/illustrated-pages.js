import { chinaMapLayout } from './china-map.js';
import { ART, inkOutline, drawIllustratedMap } from './illustrated-room.js';

// Second-level pages of the illustrated preview: 足迹 (map), 朋友幕布 (screen)
// and 相册 (photo wall). Content mirrors the real house pages, filled with
// preview-only sample data; nothing here is saved.
const SLIDES=['sea','couple','flowers','mountain','town','night'];
const TAPES=['#d9c9a8','#b7d0e2','#e5c9c4','#c9d8b8','#e5d2a0'];
export const JOURNEYS=[
  {city:'北京',side:'l',lon:116.4053,lat:39.9049,title:'胡同里的冬天',date:'2025.01.18',note:'第一次一起看雪，鼓楼边上的糖葫芦。',photos:['town','night','couple','flowers']},
  {city:'天津',side:'r',lon:117.2009,lat:39.0842,title:'海河夜游',date:'2025.10.02',note:'',photos:[]},
  {city:'青岛',side:'r',lon:120.3826,lat:36.0671,title:'海边的风',date:'2025.07.06',note:'栈桥、啤酒和一整个傍晚的晚霞。',photos:['sea','couple','town','mountain','flowers']},
  {city:'西宁',side:'r',lon:101.7782,lat:36.6171,title:'去青海湖的路上',date:'2025.08.12',note:'高原的云很低，好像伸手就能碰到。',photos:['mountain','sea','sprout']},
  {city:'海西',side:'l',lon:97.3708,lat:37.3747,title:'茶卡盐湖',date:'2025.08.14',note:'天空之镜，拍了一百张一样的照片。',photos:['mountain','night']}
];
const STORIES=[
  {date:'2025.03.16',title:'把普通的一天，过成喜欢的样子。',note:'早上去菜市场买了一把洋桔梗，下午在阳台晒太阳，晚饭是番茄炖牛腩。',photos:['flowers','town','sprout']},
  {date:'2025.04.02',title:'写给今天，也写给以后的我们。',note:'今天没有什么特别的事，只是想记下来：和你在一起的每个普通日子，都值得被好好收藏。',photos:['couple']},
  {date:'2025.05.20',title:'和你，又走过了一季。',note:'春天快要过完了，楼下的樱花落了一地。',photos:['mountain','sea']},
  {date:'2025.07.06',title:'四张照片，四处风景。',note:'',photos:['sea','town','night','flowers']},
  {date:'2025.08.14',title:'五个瞬间，一段路。',note:'',photos:['mountain','sea','sprout','couple','town']},
  {date:'2025.10.01',title:'六张照片，六段光。',note:'',photos:['night','flowers','sea','couple','mountain','town']}
];
// Polaroid slots per photo count: [left%, top%, width%, rotation°] on a page.
const SLOTS={
  1:[[16,16,68,-2]],
  2:[[8,10,56,-3],[38,44,56,3]],
  3:[[8,8,50,-3],[46,22,46,4],[16,52,48,2]],
  4:[[6,8,44,-3],[52,6,42,3],[8,50,42,2],[50,48,44,-2]],
  5:[[6,6,40,-3],[52,8,40,3],[30,34,40,-1],[6,62,40,2],[54,60,40,-3]],
  6:[[5,6,40,-3],[53,5,40,3],[5,36,40,2],[53,35,40,-2],[5,66,40,-1],[53,65,40,3]]
};

const artCache=new Map();
function artURL(name,w=360,h=270){
  const key=name+w+h;
  if(!artCache.has(key)){
    const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
    ART[name](ctx,w,h);
    artCache.set(key,c.toDataURL('image/png'));
  }
  return artCache.get(key);
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Transform (origin top-left) that moves rect `from`, measured inside an
// untransformed `el`, onto screen rect `to`.
function flipTransform(el,from,to){
  const o=el.getBoundingClientRect(),sx=to.width/from.width,sy=to.height/from.height;
  return `translate(${to.left-o.left-(from.left-o.left)*sx}px,${to.top-o.top-(from.top-o.top)*sy}px) scale(${sx},${sy})`;
}
// Page surfaces take over from their 3D counterpart in place, then glide to
// their own layout; leaving runs the same path backwards.
async function handIn(el,from,to,duration){
  el.style.transition='none';el.style.transform=flipTransform(el,from,to);el.style.opacity='0';el.getBoundingClientRect();
  el.style.transition='opacity .16s linear';el.style.opacity='1';await wait(170);
  el.style.transition=`transform ${duration}ms cubic-bezier(.22,.7,.2,1)`;el.style.transform='none';
}
async function handOut(el,from,to,duration){
  el.style.transition=`transform ${duration}ms cubic-bezier(.45,0,.25,1)`;el.style.transform=flipTransform(el,from,to);
  await wait(duration);
  el.style.transition='opacity .18s linear';el.style.opacity='0';await wait(190);
}
const rectOf=e=>e.getBoundingClientRect();
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};
function polaroid(art,{rot=0,tape=0,caption=''}={}){
  const p=el('figure','ip-polaroid');p.style.setProperty('--rot',rot+'deg');
  p.innerHTML=`<span class="ip-tape" style="background:${TAPES[tape%TAPES.length]}"></span><img alt="" src="${artURL(art)}">${caption?`<figcaption>${caption}</figcaption>`:''}`;
  return p;
}

export function createIllustratedPages({room,notify=()=>{}}){
  document.head.append(el('style',null,CSS));
  const root=el('div','ip-root');document.body.append(root);
  root.innerHTML=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="ip-wobble"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter></svg>`;
  let current=null,busy=false;
  const pages={map:mapPage(),screen:cinemaPage(),photos:albumPage()};
  for(const page of Object.values(pages))root.append(page.node);

  function bar(title,actions=''){
    return `<header class="ip-bar"><button type="button" class="ip-pill ip-back" data-back>‹ 返回小屋</button><h2>${title}</h2><div class="ip-actions">${actions}</div></header>`;
  }
  async function open(id){
    if(busy||current||!pages[id])return false;
    busy=true;current=id;document.body.classList.add('ip-open');
    await pages[id].enter();busy=false;return true;
  }
  async function close(){
    if(busy||!current)return;
    busy=true;const page=pages[current];await page.leave();
    current=null;document.body.classList.remove('ip-open');busy=false;
  }
  root.addEventListener('click',e=>{if(e.target.closest('[data-back]'))close();});
  window.addEventListener('keydown',e=>{
    if(!current||busy)return;
    if(e.key==='Escape'){if(!pages[current].dismiss?.())close();}
    else pages[current].key?.(e);
  });

  // ---------- 足迹 ----------
  function mapPage(){
    const node=el('section','ip-page ip-map');
    node.innerHTML=bar('足迹','<button type="button" class="ip-pill ip-accent" data-add>＋ 添加足迹</button>')+`
      <div class="ip-map-stage"><div class="ip-flip"><div class="ip-map-inner"><canvas></canvas><div class="ip-pins"></div></div></div></div>
      <footer class="ip-foot"><button type="button" class="ip-round" data-zoom="-1" aria-label="缩小">−</button><button type="button" class="ip-round" data-zoom="0" aria-label="复位">↺</button><button type="button" class="ip-round" data-zoom="1" aria-label="放大">＋</button></footer>
      <div class="ip-board" hidden><div class="ip-board-card"></div></div>
      <aside class="ip-drawer" hidden><div class="ip-drawer-card">
        <h3>添加足迹</h3>
        <label>城市<input type="search" placeholder="搜索城市"></label>
        <label>标题（选填）<input type="text" placeholder="给这段旅程起个名字"></label>
        <div class="ip-field">照片<button type="button" class="ip-dashed">＋ 添加照片<small>JPG / PNG / WebP · 20 MB · 最多 36 张</small></button></div>
        <label>内容（选填）<textarea rows="3" placeholder="写点什么"></textarea></label>
        <div class="ip-row"><button type="button" class="ip-pill" data-drawer-close>取消</button><button type="button" class="ip-pill ip-accent" data-save>保存</button></div>
      </div></aside>`;
    const stage=node.querySelector('.ip-map-stage'),flip=node.querySelector('.ip-flip'),inner=node.querySelector('.ip-map-inner'),canvas=node.querySelector('canvas'),pins=node.querySelector('.ip-pins');
    const board=node.querySelector('.ip-board'),boardCard=node.querySelector('.ip-board-card'),drawer=node.querySelector('.ip-drawer');
    let view={k:1,x:0,y:0},size={w:0,h:0};
    function layout(){
      const sw=stage.clientWidth,sh=stage.clientHeight;if(!sw||!sh)return;
      const w=Math.min(sw*.96,sh*.96*1024/720),h=w*720/1024;
      if(Math.abs(w-size.w)<1)return;size={w,h};
      const dpr=Math.min(devicePixelRatio,2);canvas.width=w*dpr;canvas.height=h*dpr;
      Object.assign(inner.style,{width:w+'px',height:h+'px'});
      const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);drawIllustratedMap(ctx,w,h);
      const {project}=chinaMapLayout(w,h);
      pins.innerHTML='';
      JOURNEYS.forEach(j=>{
        const [x,y]=project([j.lon,j.lat]);
        const pin=el('button','ip-pin');pin.type='button';pin.style.left=x+'px';pin.style.top=y+'px';
        pin.innerHTML=`<span class="ip-pin-head"></span><span class="ip-pin-label ${j.side}">${j.city}${j.photos.length?` · ${j.photos.length} 张`:' · 待保存'}</span>`;
        pin.onclick=()=>showBoard(j);pins.append(pin);
      });
    }
    function apply(){inner.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.k})`;inner.style.setProperty('--k',view.k);}
    node.querySelector('.ip-foot').onclick=e=>{
      const z=e.target.closest('[data-zoom]');if(!z)return;const d=+z.dataset.zoom;
      if(d===0)view={k:1,x:0,y:0};else view.k=Math.min(3,Math.max(1,view.k*(d>0?1.3:1/1.3)));
      if(view.k===1){view.x=view.y=0;}apply();
    };
    let drag=null;
    stage.addEventListener('pointerdown',e=>{if(e.target.closest('.ip-pin')||view.k===1)return;drag={x:e.clientX-view.x,y:e.clientY-view.y};stage.setPointerCapture(e.pointerId);});
    stage.addEventListener('pointermove',e=>{if(!drag)return;view.x=e.clientX-drag.x;view.y=e.clientY-drag.y;apply();});
    stage.addEventListener('pointerup',()=>{drag=null;});
    function showBoard(j){
      boardCard.innerHTML=`<header class="ip-bar ip-bar-inline"><button type="button" class="ip-pill" data-board-close>‹ 返回地图</button><h2>${j.city}</h2><div class="ip-actions"><button type="button" class="ip-chip" data-mini aria-label="进入${j.city}微缩场景">微缩场景</button><button type="button" class="ip-round" data-edit aria-label="编辑这条足迹">✎</button></div></header>
        <p class="ip-board-meta"><b>${j.title}</b><span>${j.date}</span></p>${j.note?`<p class="ip-board-note">${j.note}</p>`:''}
        <div class="ip-board-grid"></div>`;
      const grid=boardCard.querySelector('.ip-board-grid');
      if(!j.photos.length)grid.append(el('p','ip-empty','还未上传照片'));
      j.photos.forEach((art,i)=>grid.append(polaroid(art,{rot:((i%5)-2)*1.6,tape:i})));
      board.hidden=false;requestAnimationFrame(()=>board.classList.add('show'));
    }
    function hideBoard(){if(board.hidden)return false;board.classList.remove('show');setTimeout(()=>{board.hidden=true;},220);return true;}
    board.onclick=e=>{
      if(e.target===board||e.target.closest('[data-board-close]'))hideBoard();
      else if(e.target.closest('[data-mini]'))notify('微缩场景在正式小屋里打开');
      else if(e.target.closest('[data-edit]'))notify('预览版不支持编辑');
    };
    node.querySelector('[data-add]').onclick=()=>{drawer.hidden=false;requestAnimationFrame(()=>drawer.classList.add('show'));};
    const hideDrawer=()=>{if(drawer.hidden)return false;drawer.classList.remove('show');setTimeout(()=>{drawer.hidden=true;},240);return true;};
    drawer.onclick=e=>{if(e.target===drawer||e.target.closest('[data-drawer-close]'))hideDrawer();else if(e.target.closest('[data-save]')){hideDrawer();notify('预览版不会保存');}};
    window.addEventListener('resize',()=>{if(node.classList.contains('show'))layout();});
    return {
      node,
      async enter(){
        await room.focus('map',1080);
        node.classList.add('show');view={k:1,x:0,y:0};apply();layout();
        const done=handIn(flip,rectOf(canvas),room.surfaceRect('map'),620);
        await wait(170);node.classList.add('backdrop');await done;await wait(620);
        node.classList.add('ready');room.setPaused(true);
      },
      async leave(){
        hideBoard();hideDrawer();
        if(view.k!==1||view.x||view.y){view={k:1,x:0,y:0};apply();await wait(260);}
        node.classList.remove('ready');await wait(160);
        room.setPaused(false);node.classList.remove('backdrop');
        await handOut(flip,rectOf(canvas),room.surfaceRect('map'),560);
        node.classList.remove('show');flip.style.transform='';
        await room.unfocus(900);
      },
      dismiss:()=>hideBoard()||hideDrawer()
    };
  }

  // ---------- 朋友幕布 ----------
  function cinemaPage(){
    const node=el('section','ip-page ip-cinema');
    node.innerHTML=bar('朋友幕布','<button type="button" class="ip-pill ip-green" data-list>放映清单</button>')+`
      <footer class="ip-foot ip-cinema-foot">
        <button type="button" class="ip-round" data-step="-1" aria-label="上一张">‹</button>
        <button type="button" class="ip-pill ip-play" data-play>▶ 开始放映</button>
        <button type="button" class="ip-round" data-step="1" aria-label="下一张">›</button>
        <span class="ip-count">1 / 6</span>
        <button type="button" class="ip-round" data-mute aria-label="静音">♪</button>
      </footer>
      <div class="ip-dialog" hidden><div class="ip-dialog-card">
        <h3>放映清单</h3>
        <button type="button" class="ip-dashed">＋ 添加照片<small>JPG / PNG / WebP · 20 MB · 最多 60 张</small></button>
        <div class="ip-rail"></div>
        <div class="ip-row ip-tools"><button type="button" class="ip-chip" data-reverse>倒序排列</button><button type="button" class="ip-chip" data-tool>移除占位图</button><button type="button" class="ip-chip" data-tool>清除全部</button></div>
        <div class="ip-music"><span>音乐</span><em>未添加</em><button type="button" class="ip-chip" data-tool>添加</button><small>MP3 / M4A / WAV / OGG · 30 MB</small></div>
        <div class="ip-row"><button type="button" class="ip-pill" data-dialog-close>取消</button><button type="button" class="ip-pill ip-accent" data-dialog-close>保存</button></div>
      </div></div>`;
    let order=[...SLIDES],index=0,playing=false,timer=0,wasNight=false,wipe=null;
    const count=node.querySelector('.ip-count'),play=node.querySelector('[data-play]'),dialog=node.querySelector('.ip-dialog'),rail=node.querySelector('.ip-rail');
    const slides=new Map();
    function slide(name){
      if(!slides.has(name)){
        const c=document.createElement('canvas');c.width=768;c.height=512;const ctx=c.getContext('2d');
        ctx.fillStyle='#f4efe3';ctx.fillRect(0,0,768,512);
        const art=document.createElement('canvas');art.width=640;art.height=440;ART[name](art.getContext('2d'),640,440);inkOutline(art.getContext('2d'),640,440,4);
        ctx.drawImage(art,64,36);slides.set(name,c);
      }
      return slides.get(name);
    }
    function show(next,animate=true){
      const from=order[index];index=(next+order.length)%order.length;const to=order[index];
      count.textContent=`${index+1} / ${order.length}`;
      if(!animate){room.paintFilm((ctx,W,H)=>ctx.drawImage(slide(to),0,0,W,H));return;}
      const start=performance.now(),dir=next>=0?1:-1;cancelAnimationFrame(wipe);
      const step=now=>{
        const t=Math.min(1,(now-start)/180),k=t*t*(3-2*t);
        room.paintFilm((ctx,W,H)=>{
          const edge=dir>0?W*(1-k):W*k;
          ctx.drawImage(slide(from),0,0,W,H);
          ctx.save();ctx.beginPath();dir>0?ctx.rect(edge,0,W-edge,H):ctx.rect(0,0,edge,H);ctx.clip();ctx.drawImage(slide(to),0,0,W,H);ctx.restore();
          if(t<1){ctx.fillStyle='#26301e';ctx.fillRect(edge-3,0,6,H);}
        });
        if(t<1)wipe=requestAnimationFrame(step);
      };
      wipe=requestAnimationFrame(step);
    }
    function setPlaying(on){
      playing=on;clearInterval(timer);play.textContent=on?'❚❚ 暂停放映':'▶ 开始放映';
      if(on)timer=setInterval(()=>show(index+1),2000);
    }
    function renderRail(){rail.innerHTML='';order.forEach((name,i)=>{const t=el('span','ip-thumb');t.innerHTML=`<img alt="" src="${artURL(name,180,120)}"><i>${i+1}</i>`;rail.append(t);});}
    node.querySelector('.ip-cinema-foot').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.step){setPlaying(false);show(index+ +b.dataset.step);}
      else if('play' in b.dataset)setPlaying(!playing);
      else if('mute' in b.dataset){b.classList.toggle('off');notify(b.classList.contains('off')?'已静音':'音乐：未添加');}
    };
    node.querySelector('[data-list]').onclick=()=>{renderRail();dialog.hidden=false;requestAnimationFrame(()=>dialog.classList.add('show'));};
    const hideDialog=()=>{if(dialog.hidden)return false;dialog.classList.remove('show');setTimeout(()=>{dialog.hidden=true;},220);return true;};
    dialog.onclick=e=>{
      if(e.target===dialog||e.target.closest('[data-dialog-close]'))hideDialog();
      else if(e.target.closest('[data-reverse]')){order.reverse();index=order.length-1-index;renderRail();show(index,false);}
      else if(e.target.closest('[data-tool]'))notify('预览版不会修改清单');
    };
    return {
      node,
      async enter(){
        wasNight=room.isNight();room.setNight(true);index=0;show(0,false);
        await room.focus('screen',1080);
        node.classList.add('show');await wait(400);
      },
      async leave(){
        setPlaying(false);hideDialog();node.classList.remove('show');
        await wait(260);room.setNight(wasNight);await room.unfocus(1000);room.paintFilm(null);
      },
      dismiss:()=>hideDialog(),
      key(e){if(e.key==='ArrowRight'){setPlaying(false);show(index+1);}else if(e.key==='ArrowLeft'){setPlaying(false);show(index-1);}else if(e.key===' '){e.preventDefault();setPlaying(!playing);}}
    };
  }

  // ---------- 相册 ----------
  function albumPage(){
    const node=el('section','ip-page ip-album');
    node.innerHTML=`<div class="ip-veil"></div>`+bar('相册','<button type="button" class="ip-pill" data-timeline>时间轴</button><button type="button" class="ip-round" data-write aria-label="写一页">＋</button>')+`
      <nav class="ip-rail-nav"><b>2025 年</b></nav>
      <div class="ip-book-wrap"><div class="ip-flip"><div class="ip-book"><div class="ip-sheet ip-left"></div><div class="ip-sheet ip-right"></div></div></div></div>
      <footer class="ip-foot ip-album-foot"><span class="ip-count">封面</span><button type="button" class="ip-round" data-turn="-1" aria-label="上一页">‹</button><button type="button" class="ip-round" data-turn="1" aria-label="下一页">›</button><button type="button" class="ip-round" data-auto aria-label="自动翻页">▶</button></footer>
      <div class="ip-timeline" hidden><div class="ip-timeline-card"><header class="ip-bar ip-bar-inline"><button type="button" class="ip-pill" data-timeline-close>‹ 返回相册</button><h2>时间轴</h2><div class="ip-actions"></div></header><div class="ip-timeline-list"></div></div></div>
      <aside class="ip-drawer" hidden><div class="ip-drawer-card">
        <h3>添加故事</h3>
        <label>日期<input type="date" value="2025-11-26"></label>
        <label>标题<input type="text" placeholder="今天想记住什么"></label>
        <div class="ip-field">照片 · 0 张<button type="button" class="ip-dashed">＋ 添加照片<small>JPG / HEIC / PNG / WebP · 20 MB · 最多 24 张</small></button></div>
        <label>正文<textarea rows="3" placeholder="写一封短信，或者几句话"></textarea></label>
        <div class="ip-row"><button type="button" class="ip-pill" data-drawer-close>取消</button><button type="button" class="ip-pill ip-accent" data-save>保存</button></div>
      </div></aside>`;
    const flip=node.querySelector('.ip-flip'),book=node.querySelector('.ip-book'),left=node.querySelector('.ip-left'),right=node.querySelector('.ip-right');
    const count=node.querySelector('.ip-count'),nav=node.querySelector('.ip-rail-nav'),timeline=node.querySelector('.ip-timeline'),drawer=node.querySelector('.ip-drawer');
    // Every spread is [left page, right page]; the cover's left side is the endpaper.
    const pages=[coverInside(),coverFront()];
    STORIES.forEach((s,i)=>pages.push(...storyPages(s,i)));
    const spreads=pages.length/2;
    let spread=0,single=0,turning=false,auto=0;
    const narrow=()=>innerWidth<720;
    function coverInside(){const p=el('div','ip-pg ip-endpaper');p.innerHTML='<p>给我们的小日子</p><small>雪海小屋 · 2025</small>';return p;}
    function coverFront(){
      const p=el('div','ip-pg ip-cover');
      p.innerHTML='<div class="ip-cover-title"><b>雪海小屋</b><span>相册</span><small>2025 — 2026</small></div>';
      p.append(polaroid('couple',{rot:-4,tape:1,caption:'我们'}));return p;
    }
    function storyPages(s,i){
      const [y,m,d]=s.date.split('.');
      const a=el('div','ip-pg'),b=el('div','ip-pg');
      a.innerHTML=`<span class="ip-date">${m} 月 ${d} 日<small>${y}</small></span><div class="ip-slots"></div><span class="ip-num">${i*2+1}</span>`;
      const count=s.photos.length,leftCount=count<=2?count:Math.ceil(count/2);
      const leftPhotos=count===1?s.photos:s.photos.slice(0,leftCount),rightPhotos=count===1?[]:s.photos.slice(leftCount);
      const fill=(page,list)=>{const slots=page.querySelector('.ip-slots');(SLOTS[list.length]||[]).forEach(([x,yy,w,r],k)=>{const p=polaroid(list[k],{rot:r,tape:k+i});Object.assign(p.style,{left:x+'%',top:yy+'%',width:w+'%'});slots.append(p);});};
      fill(a,leftPhotos);
      b.innerHTML=`<h4>${s.title}</h4>${s.note?`<p class="ip-letter${rightPhotos.length?'':' tall'}">${s.note}</p>`:''}<div class="ip-slots${s.note?' low':''}"></div><span class="ip-num r">${i*2+2}</span>`;
      fill(b,rightPhotos);
      return [a,b];
    }
    // Month rail: 封面 plus one entry per story month.
    const months=[['封面',0],...STORIES.map((s,i)=>[s.date.split('.')[1]+' 月',i+1])];
    months.forEach(([label,target])=>{const b=el('button','ip-chip',label);b.type='button';b.onclick=()=>jump(target);nav.append(b);});
    function render(){
      left.innerHTML='';right.innerHTML='';
      if(narrow()){book.classList.add('single');right.append(pages[single+1].cloneNode(true));count.textContent=single===0?'封面':`${single} / ${pages.length-2}`;}
      else{book.classList.remove('single');left.append(pages[spread*2].cloneNode(true));right.append(pages[spread*2+1].cloneNode(true));count.textContent=spread===0?'封面':`${spread} / ${spreads-1}`;}
      book.classList.toggle('closed',narrow()?single===0:spread===0);
      nav.querySelectorAll('.ip-chip').forEach((b,i)=>b.classList.toggle('on',months[i][1]===(narrow()?Math.ceil(single/2):spread)));
    }
    function turn(dir){
      if(turning)return Promise.resolve();
      const isNarrow=narrow(),max=isNarrow?pages.length-2:spreads-1,pos=isNarrow?single:spread,next=pos+dir;
      if(next<0||next>max)return Promise.resolve();
      turning=true;
      const leaf=el('div','ip-leaf');
      const front=el('div','ip-leaf-face'),back=el('div','ip-leaf-face back');
      if(isNarrow){
        front.append((dir>0?pages[pos+1]:pages[next+1]).cloneNode(true));back.append(el('div','ip-pg ip-blank'));
      }else if(dir>0){front.append(pages[pos*2+1].cloneNode(true));back.append(pages[next*2].cloneNode(true));}
      else{front.append(pages[next*2+1].cloneNode(true));back.append(pages[pos*2].cloneNode(true));}
      leaf.append(front,back);
      if(isNarrow){if(dir>0){single=next;}right.innerHTML='';right.append(pages[(dir>0?next:pos)+1].cloneNode(true));}
      else if(dir>0){right.innerHTML='';right.append(pages[next*2+1].cloneNode(true));}
      else{left.innerHTML='';left.append(pages[next*2].cloneNode(true));}
      book.classList.remove('closed');
      leaf.classList.add(dir>0?'fwd':'back');book.append(leaf);
      return new Promise(resolve=>{
        leaf.addEventListener('animationend',()=>{leaf.remove();if(isNarrow)single=next;else spread=next;turning=false;render();resolve();},{once:true});
      });
    }
    async function jump(target){
      stopAuto();
      const pos=narrow()?Math.ceil(single/2):spread;
      if(narrow()){single=target===0?0:target*2-1;render();return;}
      for(let s=pos;s!==target;s+=Math.sign(target-pos)){await turn(Math.sign(target-pos));await wait(75);}
    }
    function stopAuto(){clearInterval(auto);auto=0;node.querySelector('[data-auto]').textContent='▶';}
    node.querySelector('.ip-album-foot').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.turn){stopAuto();turn(+b.dataset.turn);}
      else if('auto' in b.dataset){
        if(auto)stopAuto();
        else{b.textContent='❚❚';auto=setInterval(()=>{const end=narrow()?single>=pages.length-2:spread>=spreads-1;if(end)stopAuto();else turn(1);},2600);}
      }
    };
    let touch=null;
    book.addEventListener('pointerdown',e=>{touch=e.clientX;});
    book.addEventListener('pointerup',e=>{if(touch==null)return;const dx=e.clientX-touch;touch=null;if(Math.abs(dx)>40){stopAuto();turn(dx<0?1:-1);}});
    // Timeline: newest first, a mosaic of up to nine photos per story.
    const list=node.querySelector('.ip-timeline-list');
    list.innerHTML='<h5>2025</h5>';
    [...STORIES].reverse().forEach(s=>{
      const [,m,d]=s.date.split('.');const row=el('article','ip-tl-row');
      const mosaic=s.photos.slice(0,9).map(a=>`<img alt="" src="${artURL(a,120,90)}">`).join('')+(s.photos.length>9?`<i>+${s.photos.length-9}</i>`:'');
      row.innerHTML=`<div class="ip-tl-date"><b>${d}</b><small>${m} 月</small></div><div class="ip-tl-body"><div class="ip-tl-mosaic n${Math.min(s.photos.length,4)}">${mosaic}</div><h6>${s.title}</h6>${s.note?`<p>${s.note}</p>`:''}</div>`;
      list.append(row);
    });
    const showPanel=p=>{p.hidden=false;requestAnimationFrame(()=>p.classList.add('show'));};
    const hidePanel=p=>{if(p.hidden)return false;p.classList.remove('show');setTimeout(()=>{p.hidden=true;},240);return true;};
    node.querySelector('[data-timeline]').onclick=()=>showPanel(timeline);
    timeline.onclick=e=>{if(e.target===timeline||e.target.closest('[data-timeline-close]'))hidePanel(timeline);};
    node.querySelector('[data-write]').onclick=()=>showPanel(drawer);
    drawer.onclick=e=>{if(e.target===drawer||e.target.closest('[data-drawer-close]'))hidePanel(drawer);else if(e.target.closest('[data-save]')){hidePanel(drawer);notify('预览版不会保存');}};
    window.addEventListener('resize',()=>{if(node.classList.contains('show')&&!turning)render();});
    return {
      node,
      async enter(){
        spread=0;single=0;book.style.transition='none';render();book.getBoundingClientRect();book.style.transition='';
        await room.focus('photos',960);
        node.classList.add('show');
        const done=handIn(flip,rectOf(right),room.surfaceRect('photos'),720);
        await wait(170);node.classList.add('backdrop');await done;await wait(720);
        node.classList.add('ready');room.setPaused(true);
      },
      async leave(){
        stopAuto();hidePanel(timeline);hidePanel(drawer);
        while(turning)await wait(40);
        node.classList.remove('ready');await wait(160);
        room.setPaused(false);node.classList.remove('backdrop');
        // A closed book returns cover-to-cover; an open one shrinks onto the journal.
        const target=room.surfaceRect('photos'),closed=book.classList.contains('closed');
        const source=rectOf(closed?right:book);
        const to=closed?target:{left:target.left+target.width/2-target.height*source.width/source.height/2,top:target.top,width:target.height*source.width/source.height,height:target.height};
        await handOut(flip,source,to,600);
        node.classList.remove('show');flip.style.transform='';
        await room.unfocus(900);
      },
      dismiss:()=>hidePanel(timeline)||hidePanel(drawer),
      key(e){if(e.key==='ArrowRight'){stopAuto();turn(1);}else if(e.key==='ArrowLeft'){stopAuto();turn(-1);}}
    };
  }

  return {open,close,isOpen:()=>!!current};
}

const CSS=`
.ip-root{position:fixed;inset:0;z-index:10;pointer-events:none;font-family:"Songti SC","Noto Serif SC",ui-serif,Georgia,serif;color:#3a2a1f}
body.ip-open .top,body.ip-open .note{opacity:0;pointer-events:none;transition:opacity .25s}
.top,.note{transition:opacity .25s}
.ip-page{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .4s ease,visibility 0s .4s}
.ip-page.show{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .4s ease}
.ip-bar{position:absolute;left:16px;right:16px;top:14px;display:flex;align-items:center;gap:12px;z-index:3}
.ip-bar h2{flex:1;margin:0;font:600 clamp(18px,2.4vw,24px)/1.2 "Songti SC",serif;letter-spacing:.12em;text-align:center}
.ip-bar-inline{position:relative;left:auto;right:auto;top:auto;margin-bottom:10px}
.ip-actions{display:flex;gap:8px;justify-content:flex-end;min-width:96px}
.ip-pill,.ip-round,.ip-chip{position:relative;border:1.6px solid #3a2a1f;background:#fbf4e6;color:#3a2a1f;cursor:pointer;font:600 14px/1 "Songti SC",serif;
  box-shadow:2px 3px 0 #3a2a1f2e;transition:transform .12s,background .2s}
.ip-pill{padding:9px 15px;border-radius:999px;white-space:nowrap}
.ip-round{width:38px;height:38px;border-radius:50%;font-size:17px;display:inline-grid;place-items:center;padding:0}
.ip-chip{padding:6px 11px;border-radius:999px;font-size:12px;box-shadow:1px 2px 0 #3a2a1f22;white-space:nowrap;flex-shrink:0}
.ip-chip.on{background:#d5a24d;color:#2b1e14}
.ip-pill:active,.ip-round:active,.ip-chip:active{transform:translate(1px,2px);box-shadow:1px 1px 0 #3a2a1f2e}
.ip-accent{background:#d5a24d}
.ip-green{background:#a9c49a}
.ip-foot{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:999px;
  background:#f6eddcde;border:1.6px solid #3a2a1f;box-shadow:3px 4px 0 #3a2a1f26;z-index:3}
.ip-count{font:600 13px/1 "Songti SC",serif;min-width:52px;text-align:center}
.ip-empty{grid-column:1/-1;text-align:center;color:#8a7a63;padding:40px 0;font-size:15px}
.ip-polaroid{position:relative;margin:0;padding:6% 6% 16%;background:#fffef7;border:1.2px solid #3a2a1fb0;box-shadow:2px 4px 0 #3a2a1f1f;transform:rotate(var(--rot,0deg))}
.ip-polaroid img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border:1px solid #3a2a1f66}
.ip-polaroid figcaption{position:absolute;left:0;right:0;bottom:3%;text-align:center;font-size:12px;color:#5a4a38}
.ip-tape{position:absolute;left:50%;top:-8px;width:42%;height:16px;transform:translateX(-50%) rotate(-3deg);opacity:.85;border:1px solid #3a2a1f33}
.ip-dashed{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;padding:14px;border:1.6px dashed #3a2a1f99;border-radius:12px;background:#fffaf0;
  font:600 14px/1.2 "Songti SC",serif;color:#3a2a1f;cursor:pointer}
.ip-dashed small{font:11px/1.3 system-ui,sans-serif;color:#8a7a63}
.ip-row{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
/* sheet-like overlays */
.ip-board,.ip-dialog,.ip-drawer,.ip-timeline{position:absolute;inset:0;z-index:5;opacity:0;transition:opacity .22s}
.ip-board.show,.ip-dialog.show,.ip-drawer.show,.ip-timeline.show{opacity:1}
.ip-board,.ip-dialog,.ip-timeline{display:grid;place-items:center;background:#2c374033;backdrop-filter:blur(5px)}
.ip-board[hidden],.ip-dialog[hidden],.ip-drawer[hidden],.ip-timeline[hidden]{display:none}
.ip-board-card,.ip-dialog-card,.ip-timeline-card,.ip-drawer-card{background:#f8f0e0;border:1.8px solid #3a2a1f;border-radius:18px;box-shadow:5px 7px 0 #3a2a1f2b;padding:16px 18px 20px}
.ip-board-card{width:min(760px,92vw);max-height:84vh;overflow:auto;transform:translateY(10px);transition:transform .22s}
.ip-board.show .ip-board-card{transform:none}
.ip-board-meta{display:flex;justify-content:space-between;gap:10px;margin:2px 4px 6px;font-size:16px}
.ip-board-meta span{font:12px/1.6 system-ui,sans-serif;color:#7a6a55}
.ip-board-note{margin:0 4px 14px;font:14px/1.7 "Songti SC",serif;color:#5a4a38}
.ip-board-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:22px 18px;padding:10px 6px 4px}
.ip-drawer{display:flex;justify-content:flex-end;background:#2c374026}
.ip-drawer-card{width:min(360px,92vw);height:100%;border-radius:18px 0 0 18px;display:flex;flex-direction:column;gap:14px;overflow:auto;transform:translateX(30px);transition:transform .24s}
.ip-drawer.show .ip-drawer-card{transform:none}
.ip-drawer h3,.ip-dialog h3{margin:4px 0 4px;font:600 19px/1.3 "Songti SC",serif;letter-spacing:.08em}
.ip-drawer label,.ip-field{display:flex;flex-direction:column;gap:6px;font:600 13px/1.2 "Songti SC",serif}
.ip-drawer input,.ip-drawer textarea{font:14px/1.4 system-ui,sans-serif;padding:9px 11px;border:1.4px solid #3a2a1f99;border-radius:10px;background:#fffaf0;color:#3a2a1f}
.ip-drawer .ip-row{margin-top:auto}
/* map */
.ip-map,.ip-album{opacity:1;transition:none}
.ip-map.show,.ip-album.show{transition:none}
.ip-map::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#f4eddd,#eae3cf 70%,#ddd3bc);opacity:0;transition:opacity .6s ease}
.ip-map.backdrop::before{opacity:1}
.ip-map .ip-bar,.ip-map .ip-foot,.ip-map .ip-pins{opacity:0;transition:opacity .25s}
.ip-map.ready .ip-bar,.ip-map.ready .ip-foot,.ip-map.ready .ip-pins{opacity:1}
.ip-flip{position:relative;transform-origin:0 0;will-change:transform,opacity}
.ip-map-stage{position:absolute;left:0;right:0;top:64px;bottom:80px;display:grid;place-items:center;overflow:hidden;touch-action:none}
.ip-map-inner{position:relative;transform-origin:50% 50%;transition:transform .25s ease}
.ip-map-inner canvas{display:block;width:100%;height:100%;border:2px solid #3a2a1f;border-radius:6px;box-shadow:6px 8px 0 #3a2a1f22}
.ip-pins{position:absolute;inset:0}
.ip-pin{position:absolute;width:0;height:0;border:0;padding:0;background:none;cursor:pointer;transform:scale(calc(1/var(--k,1)))}
.ip-pin-head{position:absolute;left:-9px;top:-30px;width:18px;height:18px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#e7a66b;border:1.6px solid #3a2a1f;box-shadow:1px 2px 0 #3a2a1f33}
.ip-pin-head::after{content:"";position:absolute;inset:4px;border-radius:50%;background:#f8ecd0;border:1px solid #3a2a1f88}
.ip-pin::before{content:"";position:absolute;left:-4px;top:-3px;width:8px;height:4px;border-radius:50%;background:#3a2a1f44}
.ip-pin-label{position:absolute;top:-34px;white-space:nowrap;padding:4px 9px;border-radius:999px;background:#fbf4e6;border:1.4px solid #3a2a1f;font:600 12px/1 "Songti SC",serif;box-shadow:1px 2px 0 #3a2a1f26}
.ip-pin-label.r{left:14px}.ip-pin-label.l{right:14px}
.ip-pin:hover .ip-pin-head{background:#d5a24d}
/* cinema */
.ip-cinema{background:radial-gradient(ellipse at 50% 42%,transparent 52%,#10131c66 78%,#0b0d14b0 100%)}
.ip-cinema .ip-bar h2{color:#f3e6c8;letter-spacing:.3em;font-size:18px}
.ip-cinema-foot{background:#232838e0;border-color:#f3e6c8aa}
.ip-cinema-foot .ip-count{color:#f3e6c8}
.ip-cinema-foot .ip-round,.ip-cinema-foot .ip-pill{background:#3a4156;color:#f3e6c8;border-color:#f3e6c8aa;box-shadow:2px 3px 0 #0006}
.ip-cinema-foot .ip-play{background:#f0d9a2;color:#3a2a1f}
.ip-cinema-foot .off{opacity:.5}
.ip-dialog-card{width:min(560px,92vw);display:flex;flex-direction:column;gap:12px}
.ip-rail{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 8px}
.ip-thumb{position:relative;flex:0 0 auto;width:96px;border:1.4px solid #3a2a1f;border-radius:6px;overflow:hidden;background:#fffef7;box-shadow:2px 3px 0 #3a2a1f22}
.ip-thumb img{display:block;width:100%;aspect-ratio:3/2}
.ip-thumb i{position:absolute;left:4px;top:4px;font:600 10px/16px system-ui;width:16px;text-align:center;border-radius:50%;background:#3a2a1fcc;color:#fff;font-style:normal}
.ip-tools{justify-content:flex-start}
.ip-music{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1.4px solid #3a2a1f55;border-radius:12px;font:600 13px/1 "Songti SC",serif}
.ip-music em{font-style:normal;color:#8a7a63;font-weight:400}
.ip-music small{flex-basis:100%;font:11px/1.2 system-ui,sans-serif;color:#8a7a63}
/* album */
.ip-veil{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,#f8efde,#eadfc9 75%,#dccfb6);opacity:0;transition:opacity .72s ease}
.ip-album.backdrop .ip-veil{opacity:1}
.ip-album .ip-bar,.ip-album .ip-foot,.ip-rail-nav{opacity:0;transition:opacity .2s}
.ip-album.ready .ip-bar,.ip-album.ready .ip-foot,.ip-album.ready .ip-rail-nav{opacity:1}
.ip-rail-nav{position:absolute;left:18px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:8px;z-index:2}
.ip-rail-nav b{font:600 15px/1 "Songti SC",serif;margin-bottom:4px}
.ip-book-wrap{position:absolute;left:0;right:0;top:66px;bottom:84px;display:grid;place-items:center;perspective:2200px}
.ip-book{position:relative;display:flex;width:min(88vw,(100vh - 170px)*1.42,980px);aspect-ratio:1.42;
  transition:transform .42s cubic-bezier(.4,.1,.3,1);transform-style:preserve-3d;touch-action:pan-y}
.ip-book.closed:not(.single){transform:translateX(-25%)}
.ip-book-wrap .ip-flip{transform-style:preserve-3d}
.ip-book::after{content:"";position:absolute;left:50%;top:0;bottom:0;width:40px;transform:translateX(-50%);background:linear-gradient(90deg,transparent,#3a2a1f1c 45%,#3a2a1f2e 50%,#3a2a1f1c 55%,transparent);pointer-events:none;z-index:2}
.ip-book.closed::after,.ip-book.single::after{display:none}
.ip-sheet{position:relative;flex:1;height:100%}
.ip-book.closed .ip-left{visibility:hidden}
.ip-book.single{width:min(92vw,(100vh - 170px)*.71);aspect-ratio:.71}
.ip-book.single .ip-left{display:none}
.ip-pg{position:absolute;inset:0;background:#fffaf0;border:1.8px solid #3a2a1f;overflow:hidden;box-shadow:4px 6px 0 #3a2a1f22}
.ip-left .ip-pg{border-radius:10px 2px 2px 10px;border-right-width:.9px}
.ip-right .ip-pg,.ip-leaf .ip-pg{border-radius:2px 10px 10px 2px;border-left-width:.9px}
.ip-book.single .ip-right .ip-pg{border-radius:6px 12px 12px 6px}
.ip-pg::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 3px,#3a2a1f05 3px 4px);pointer-events:none}
.ip-endpaper{background:#efe4cf;display:grid;place-content:center;text-align:center;gap:6px}
.ip-endpaper::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 20% 20%,#d5a24d22 0 6%,transparent 7%) 0 0/60px 60px,radial-gradient(circle at 70% 60%,#82a69d22 0 5%,transparent 6%) 0 0/60px 60px}
.ip-endpaper p{margin:0;font:600 18px/1.4 "Songti SC",serif;letter-spacing:.2em}
.ip-endpaper small{font:12px/1 system-ui;color:#7a6a55}
.ip-right .ip-pg.ip-cover{border-left-width:1.8px;border-radius:5px 10px 10px 5px}
.ip-cover{background:#5e8a80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9%}
.ip-cover::before{background:repeating-linear-gradient(90deg,transparent 0 5px,#ffffff0d 5px 6px),repeating-linear-gradient(0deg,transparent 0 5px,#0000000a 5px 6px)}
.ip-cover::after{content:"";position:absolute;inset:5%;border:1.5px solid #f3e6c87a;border-radius:4px;pointer-events:none}
.ip-cover-title{display:flex;flex-direction:column;align-items:center;gap:6px;color:#fbf4e6;text-shadow:1px 2px 0 #3a2a1f33}
.ip-cover-title b{font:600 clamp(18px,3vw,34px)/1 "Songti SC",serif;letter-spacing:.3em}
.ip-cover-title span{font:600 clamp(14px,2vw,22px)/1 "Songti SC",serif;letter-spacing:.6em}
.ip-cover-title small{font:12px/1 system-ui;opacity:.85;letter-spacing:.1em}
.ip-cover .ip-polaroid{width:46%}
.ip-date{position:absolute;left:7%;top:5%;font:600 clamp(12px,1.5vw,16px)/1.2 "Songti SC",serif;z-index:1}
.ip-date small{display:block;font:11px/1.4 system-ui;color:#8a7a63}
.ip-num{position:absolute;left:7%;bottom:4%;font:11px/1 system-ui;color:#8a7a63}.ip-num.r{left:auto;right:7%}
.ip-slots{position:absolute;left:6%;right:6%;top:13%;bottom:8%}
.ip-slots.low{top:44%}
.ip-slots .ip-polaroid{position:absolute;padding:4% 4% 12%}
.ip-pg h4{position:absolute;left:8%;right:8%;top:6%;margin:0;font:600 clamp(13px,1.8vw,19px)/1.45 "Songti SC",serif;letter-spacing:.04em}
.ip-letter{position:absolute;left:8%;right:8%;top:17%;margin:0;font:clamp(11px,1.3vw,14px)/2.1 "Songti SC",serif;color:#5a4a38;
  background:repeating-linear-gradient(transparent 0 calc(2.1em - 1px),#3a2a1f38 calc(2.1em - 1px) 2.1em)}
.ip-letter.tall{bottom:12%}
.ip-letter.tall::after{content:"— 雪海小屋";position:absolute;right:0;bottom:2.1em;font-size:.95em;color:#7a6a55}
.ip-blank{background:#f3e9d6}
.ip-leaf{position:absolute;left:50%;top:0;width:50%;height:100%;transform-origin:0 50%;transform-style:preserve-3d;z-index:4}
.ip-book.single .ip-leaf{left:0;width:100%}
.ip-leaf-face{position:absolute;inset:0;backface-visibility:hidden}
.ip-leaf-face.back{transform:rotateY(180deg)}
.ip-leaf-face.back .ip-pg{border-radius:10px 2px 2px 10px}
.ip-leaf.fwd{animation:ip-turn .42s cubic-bezier(.4,.1,.3,1) forwards}
.ip-leaf.back{animation:ip-turn .42s cubic-bezier(.4,.1,.3,1) reverse forwards}
@keyframes ip-turn{from{transform:rotateY(0)}to{transform:rotateY(-180deg)}}
.ip-timeline-card{width:min(640px,92vw);max-height:84vh;overflow:auto}
.ip-timeline-list h5{margin:6px 4px 12px;font:600 20px/1 "Songti SC",serif;letter-spacing:.1em}
.ip-tl-row{display:flex;gap:16px;padding:14px 4px;border-top:1.4px dashed #3a2a1f44}
.ip-tl-date{flex:0 0 46px;text-align:center}
.ip-tl-date b{display:block;font:600 26px/1 "Songti SC",serif}
.ip-tl-date small{font:12px/1.6 system-ui;color:#8a7a63}
.ip-tl-body{flex:1;min-width:0}
.ip-tl-mosaic{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;max-width:300px}
.ip-tl-mosaic.n1{grid-template-columns:1fr;max-width:200px}.ip-tl-mosaic.n2,.ip-tl-mosaic.n4{grid-template-columns:1fr 1fr;max-width:240px}
.ip-tl-mosaic img{width:100%;aspect-ratio:1;object-fit:cover;border:1.2px solid #3a2a1f88;border-radius:4px}
.ip-tl-body h6{margin:10px 0 4px;font:600 15px/1.4 "Songti SC",serif}
.ip-tl-body p{margin:0;font:13px/1.6 "Songti SC",serif;color:#5a4a38}
@media(max-width:720px){
  .ip-bar{left:10px;right:10px;top:10px;gap:8px}
  .ip-bar h2{font-size:17px;letter-spacing:.08em}
  .ip-actions{min-width:0}
  .ip-pill{padding:8px 11px;font-size:13px}
  .ip-round{width:34px;height:34px}
  .ip-rail-nav{left:0;right:0;top:auto;bottom:76px;transform:none;flex-direction:row;overflow-x:auto;padding:0 12px;gap:6px}
  .ip-rail-nav b{display:none}
  .ip-book-wrap{top:58px;bottom:124px}
  .ip-board-grid{grid-template-columns:repeat(2,1fr);gap:16px 12px}
  .ip-foot{bottom:14px;gap:7px;padding:7px 10px}
}
`;
