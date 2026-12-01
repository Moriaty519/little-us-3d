import { createTravelScene } from './travel-scene.js';
import { confirmAction,modalOpen } from './ui.js';
import { detectHomeMode, homeUploadFile, isHomeMode, isMediaRef } from './home-store.js';
import { CITY_BY_ID, cityName, findCities, journeyLoad, journeySave, journeyRemove, validJourneys } from './travel-storage.js';

const VIDEO_EXT={mp4:'video/mp4',m4v:'video/x-m4v',webm:'video/webm',ogv:'video/ogg',ogg:'video/ogg',mov:'video/quicktime'};
function isVideoSrc(src){return typeof src==='string'&&(src.startsWith('data:video/')||src.includes('/media/视频/')||/\.(mp4|m4v|webm|ogv|ogg|mov)(\?|$)/i.test(src));}

const BACK_SVG='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10.5 4-6 6 6 6M4.5 10h11"/></svg>';
export function createTravelApp({compressPhoto,icon,onOpen,onClose,onExport,onImport}){
  const el=id=>document.getElementById(id),page=el('travel-page'),sidebar=el('travel-sidebar'),form=el('journey-form'),overlay=el('travel-drawer-overlay'),focusBack=el('travel-focus-back');
  let records=[],loaded=false,view=null,opened=false,cityId=null,recordId=null,editingId=null,chosenCity=null,draftPhotos=[],dirty=false,processing=false,saving=false,generation=0,toastTimer,focusActive=false,cityEditId=null;
  const make=(parent,tag,content,className)=>{const node=document.createElement(tag);if(content!==undefined)node.textContent=content;if(className)node.className=className;parent.append(node);return node;};
  function action(parent,label,callback,className){const button=make(parent,'button',label,className);button.type='button';button.onclick=callback;return button;}
  function toast(message){el('travel-toast').textContent=message;el('travel-toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('travel-toast').classList.remove('show'),1600);}
  async function guard(){return !saving&&(!dirty||await confirmAction('放弃修改？','未保存的内容会丢失。'));}
  const sorted=list=>[...list].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
  function formError(message){el('journey-error').textContent=message;el('journey-error').hidden=false;}
  function boardMedia(src){
    if(!isVideoSrc(src)){const img=document.createElement('img');img.src=src;img.alt='';img.loading='lazy';return img;}
    const video=document.createElement('video');video.src=src;video.muted=true;video.playsInline=true;video.preload='metadata';video.setAttribute('playsinline','');video.tabIndex=-1;return video;
  }
  async function readJourneyMedia(file){
    const ext=(file.name||'').split('.').pop().toLowerCase();
    const type=(file.type||VIDEO_EXT[ext]||'').split(';')[0].trim();
    if(!type.startsWith('video/'))return compressPhoto(file);
    await detectHomeMode();
    let src;
    if(isHomeMode())src=await homeUploadFile(file,'videos','足迹');
    else src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('无法读取这个视频。'));reader.readAsDataURL(file);});
    if(!isMediaRef(src,'video'))throw new Error('视频太大，无法保存。请换一段更短的 MP4 或 WebM。');
    return src;
  }
  function openDrawer(){
    if(!opened||focusActive)return;
    page.classList.add('drawer-open');overlay.hidden=false;sidebar.inert=false;sidebar.setAttribute('aria-hidden','false');
    requestAnimationFrame(()=>view?.fit());
  }
  function closeDrawer(){
    page.classList.remove('drawer-open');overlay.hidden=true;sidebar.inert=true;sidebar.setAttribute('aria-hidden','true');view?.select(null);
    requestAnimationFrame(()=>view?.fit());
  }
  function setPanel(name){
    for(const id of ['travel-detail-view','travel-form-view']){const section=el(id);if(section)section.hidden=id!==name;}
    page.classList.toggle('form-open',name==='travel-form-view');page.classList.toggle('detail-open',name==='travel-detail-view');
    sidebar.scrollTop=0;requestAnimationFrame(()=>view?.fit());
  }
  const CITY_SCENES=[
    {id:'110000',name:'北京',province:'北京市',lonlat:[116.405285,39.904989],src:'地图/北京/beijing.html'},
    {id:'120000',name:'天津',province:'天津市',lonlat:[117.190182,39.125596],src:'地图/天津/tianjin-island.html'},
    {id:'630100',name:'西宁',province:'青海省',lonlat:[101.778228,36.617144],src:'地图/青海/青海/qinghai-lake.html'},
    {id:'370200',name:'青岛',province:'山东省',lonlat:[120.355173,36.082982],src:'地图/青岛/qingdao-island.html'},
    {id:'632800',name:'海西',province:'青海省',lonlat:[97.3708,37.3747],src:'地图/海西/haixi.html'}
  ];
  const isModelCity=id=>CITY_SCENES.some(scene=>scene.id===id);
  let sceneReturnCity=null;
  function hideCitySceneChrome(frame){
    try{
      const doc=frame.contentDocument;if(!doc)return false;
      let style=doc.getElementById('city-scene-embed-style');
      if(!style){style=doc.createElement('style');style.id='city-scene-embed-style';(doc.head||doc.documentElement).prepend(style);}
      style.textContent=`html,body{margin:0!important;background:#f3ecdb!important;overflow:hidden!important}
        .ui,.vignette,.status,.error,.head,.actions,.legend,.kicker,.sub,.pill,.note,
        .qd-ui,.qd-head,.qd-kicker,.qd-note,.qd-replay,.qd-error,
        header,footer,#replay,#status,#loading,#hud,#error,#btnReplay,#btnReset,#btnFull{display:none!important;opacity:0!important;pointer-events:none!important}
        #stage,canvas{display:block!important;width:100%!important;height:100%!important}`;
      return true;
    }catch{return false;}
  }
  function openCityScene(scene){
    sceneReturnCity=boardCity||scene.id;
    closePhotoBoard();closeDrawer();let layer=el('city-scene-layer');
    if(!layer){
      layer=document.createElement('div');layer.id='city-scene-layer';layer.className='city-scene-layer';layer.hidden=true;
      const close=document.createElement('button');close.type='button';close.className='city-scene-back album-icon-btn';close.setAttribute('aria-label','返回照片墙');close.innerHTML=BACK_SVG;close.onclick=()=>closeCityScene();
      const frame=document.createElement('iframe');frame.className='city-scene-frame';frame.setAttribute('allow','fullscreen');frame.setAttribute('title','城市微缩场景');frame.style.opacity='0';
      frame.addEventListener('load',()=>{
        hideCitySceneChrome(frame);
        requestAnimationFrame(()=>{hideCitySceneChrome(frame);frame.style.opacity='1';});
      });
      layer.append(frame,close);page.append(layer);
    }
    const show=()=>{
      layer.hidden=false;
      const frame=layer.querySelector('iframe');
      frame.style.opacity='0';
      if(frame.dataset.src!==scene.src){frame.dataset.src=scene.src;frame.src=scene.src;}
      else{hideCitySceneChrome(frame);frame.style.opacity='1';}
    };
    if(view&&scene.lonlat){closeDrawer();view.focusCity(scene.lonlat,show);}
    else show();
  }
  function closeCityScene(){
    const layer=el('city-scene-layer');if(!layer)return;
    layer.hidden=true;const frame=layer.querySelector('iframe');frame.src='about:blank';frame.dataset.src='';
    view?.exitDiorama();
    const returnId=sceneReturnCity;sceneReturnCity=null;
    if(returnId)openPhotoBoard(returnId);
  }
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el('city-scene-layer')?.hidden)closeCityScene();});

  /* ---------- polaroid board — entry for every city ---------- */
  let boardLayer=null,boardCity=null;
  function openPhotoBoard(id){
    const city=CITY_BY_ID.get(id);if(!city)return;
    const items=[];
    for(const record of sorted(records.filter(r=>r.cityId===id))){
      (record.photos||[]).forEach((photo,index)=>items.push({photo,record,index}));
    }
    boardCity=id;
    if(!boardLayer){
      boardLayer=document.createElement('div');boardLayer.className='photo-board-layer';boardLayer.hidden=true;
      const back=document.createElement('div');back.className='photo-board-backdrop';
      const board=document.createElement('div');board.className='photo-board';
      const head=document.createElement('div');head.className='photo-board-head';
      const backBtn=document.createElement('button');backBtn.type='button';backBtn.className='photo-board-back album-icon-btn';backBtn.setAttribute('aria-label','返回地图');
      backBtn.innerHTML=BACK_SVG;backBtn.onclick=e=>{e.stopPropagation();closePhotoBoard();};
      const title=document.createElement('h2');title.className='photo-board-title';
      const edit=document.createElement('button');edit.type='button';edit.className='photo-board-edit';edit.setAttribute('aria-label','编辑这条足迹');
      edit.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.6 14.4 4.5 10.7 12.8 2.4a1.5 1.5 0 0 1 2.1 0l1.6 1.6a1.5 1.5 0 0 1 0 2.1l-8.3 8.3-3.8.9z"/><path d="m11.2 4 3.9 3.9"/></svg>';
      edit.onclick=e=>{e.stopPropagation();const cid=boardCity;closePhotoBoard();openCityEdit(cid);};
      head.append(backBtn,title,edit);
      const model=document.createElement('button');model.type='button';model.className='photo-board-model';model.setAttribute('aria-label','进入微缩场景');model.hidden=true;
      model.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 3.8 8v8L12 20.8 20.2 16V8L12 3.2z"/><path d="M12 12.4 3.8 8M12 12.4l8.2-4.4M12 12.4V20.8"/></svg>';
      model.onclick=e=>{e.stopPropagation();const scene=CITY_SCENES.find(s=>s.id===boardCity);if(scene)openCityScene(scene);};
      boardLayer.append(back,head,board,model);page.append(boardLayer);
      boardLayer._board=board;boardLayer._title=title;boardLayer._model=model;
      boardLayer.onclick=()=>closePhotoBoard();
    }
    boardLayer._items=items;
    if(boardLayer._title)boardLayer._title.textContent=cityName(city);
    const board=boardLayer._board;board.replaceChildren();
    if(!items.length){
      const empty=document.createElement('p');empty.className='photo-board-empty';empty.textContent='还未上传照片或视频';
      empty.onclick=e=>e.stopPropagation();
      board.append(empty);
    }else items.forEach((item,index)=>{
      const card=document.createElement('div');card.className='board-card';
      if(isVideoSrc(item.photo))card.classList.add('is-video');
      card.style.setProperty('--photo-rot',(((index%5)-2)*1.6)+'deg');
      card.append(boardMedia(item.photo));
      card.draggable=true;
      card.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',String(index));e.dataTransfer.effectAllowed='move';card.classList.add('dragging');});
      card.addEventListener('dragend',()=>card.classList.remove('dragging'));
      card.addEventListener('dragover',e=>{e.preventDefault();card.classList.add('drag-over');});
      card.addEventListener('dragleave',()=>card.classList.remove('drag-over'));
      card.addEventListener('drop',e=>{e.preventDefault();card.classList.remove('drag-over');const from=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(from)&&from!==index)reorderBoard(from,index);});
      card.onclick=e=>{e.stopPropagation();showPhoto(item.record,item.index);};
      board.append(card);
    });
    const scene=CITY_SCENES.find(s=>s.id===id);
    boardLayer.classList.toggle('has-model',!!scene);
    if(boardLayer._model){boardLayer._model.hidden=!scene;if(scene)boardLayer._model.setAttribute('aria-label',`进入${scene.name}微缩场景`);}
    boardLayer.hidden=false;
    layoutPhotoBoard(board,items.length);
    cityId=id;recordId=null;view?.select(id);
  }
  function layoutPhotoBoard(board,count){
    const desktop=window.matchMedia('(min-width:701px)').matches;
    if(!desktop||!count){
      board.classList.remove('board-fit');
      board.style.width='';board.style.height='';board.style.maxHeight='';board.style.padding='';
      ['--board-gap','--board-cell','--board-row'].forEach(name=>board.style.removeProperty(name));
      return;
    }
    const gap=14,padX=14,padTop=16,padBottom=28;
    const boardW=Math.min(window.innerWidth-20,1720);
    const boardH=Math.max(240,window.innerHeight-96);
    const innerW=boardW-padX*2;
    const innerH=boardH-padTop-padBottom-6;
    const minW=112,minH=84;
    const maxCols=Math.max(1,Math.min(count,Math.floor((innerW+gap)/(minW+gap))));
    let best=null;
    for(let cols=1;cols<=maxCols;cols++){
      const rows=Math.ceil(count/cols);
      const cellW=Math.floor((innerW-gap*(cols-1))/cols);
      const cellH=Math.floor((innerH-gap*(rows-1))/rows);
      if(cellW<minW||cellH<minH)continue;
      const last=count%cols||cols;
      const orphan=last===1&&cols>1?3:0;
      const gaps=cols-last;
      const aspect=cellW/cellH;
      const score=orphan+Math.abs(Math.log(aspect/1.08))+gaps/cols*0.9+rows*0.04;
      if(!best||score<best.score)best={cols,rows,cellW,cellH,score};
    }
    if(count===4){
      const cols=2,rows=2;
      const cellW=Math.floor((innerW-gap*(cols-1))/cols);
      const cellH=Math.floor((innerH-gap*(rows-1))/rows);
      if(cellW>=72&&cellH>=64)best={cols,rows,cellW,cellH};
    }
    if(!best){
      const cols=maxCols;
      const rows=Math.ceil(count/cols);
      best={cols,rows,cellW:Math.max(72,Math.floor((innerW-gap*(cols-1))/cols)),cellH:Math.max(64,Math.floor((innerH-gap*(rows-1))/rows))};
    }
    best.cellW=Math.min(best.cellW,480);
    best.cellH=Math.min(best.cellH,520);
    const packed=best.cellW*best.cols+gap*(best.cols-1)+padX*2;
    board.classList.add('board-fit');
    board.style.width=(count===4?Math.min(boardW,packed):boardW)+'px';
    board.style.height=boardH+'px';
    board.style.maxHeight=boardH+'px';
    board.style.padding=`${padTop}px ${padX}px ${padBottom}px`;
    board.style.setProperty('--board-gap',gap+'px');
    board.style.setProperty('--board-cell',best.cellW+'px');
    board.style.setProperty('--board-row',best.cellH+'px');
  }
  async function reorderBoard(from,to){
    const items=boardLayer?._items||[];if(!items.length||from===to)return;
    const next=[...items];const [moved]=next.splice(from,1);next.splice(from<to?to-1:to,0,moved);
    const groups=new Map();
    for(const entry of next){const record=entry.record;if(!groups.has(record.id))groups.set(record.id,{record,photos:[]});groups.get(record.id).photos.push(entry.photo);}
    try{
      for(const {record,photos} of groups.values()){
        const updated={...record,photos,updatedAt:new Date().toISOString()};
        await journeySave(updated);
        const position=records.findIndex(r=>r.id===record.id);
        if(position>=0)records[position]=updated;else records.push(updated);
      }
      update();const city=boardCity;openPhotoBoard(city);toast('顺序已保存');
    }catch{toast('保存失败，请重试。');}
  }
  function closePhotoBoard(){if(!boardLayer)return;boardLayer.hidden=true;boardCity=null;cityId=null;view?.select(null);}
  window.addEventListener('resize',()=>{if(boardLayer&&!boardLayer.hidden&&boardLayer._board)layoutPhotoBoard(boardLayer._board,boardLayer._items?.length||0);});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&boardLayer&&!boardLayer.hidden)closePhotoBoard();});

  function updateWalk(){
    const count=new Set(records.map(r=>r.cityId).filter(id=>CITY_BY_ID.has(id))).size;
    const node=el('travel-walk-count');if(node)node.textContent=String(count);
  }
  function update(refreshMap=true){if(refreshMap)view?.setRecords(records);updateWalk();}
  function resetForm(){generation++;processing=false;dirty=false;draftPhotos=[];editingId=null;chosenCity=null;cityEditId=null;
    el('journey-photos').value='';el('journey-city-options').hidden=true;el('journey-city').setAttribute('aria-expanded','false');
    el('journey-city').disabled=false;el('travel-form-view').classList.remove('city-photo-edit');el('journey-delete').hidden=true;view?.setPreview(null);}
  async function showList(skipGuard=false){if(!skipGuard&&!await guard())return;closePhotoBoard();resetForm();cityId=null;recordId=null;view?.select(null);closeDrawer();}
  async function showCity(id,skipGuard=false){
    if(!skipGuard&&!await guard())return;
    const city=CITY_BY_ID.get(id);if(!city)return;
    closeDrawer();
    openPhotoBoard(id);
  }
  function showPhoto(record,index){
    const dialog=el('travel-lightbox');dialog._record=record;dialog._index=index;renderPhoto();dialog.showModal();
  }
  function stopLightboxVideo(){const video=el('travel-lightbox-video');if(!video)return;video.pause();video.removeAttribute('src');video.load();}
  function renderPhoto(){
    const dialog=el('travel-lightbox'),record=dialog._record,index=dialog._index;if(!record)return;
    const src=record.photos[index],video=isVideoSrc(src),kind=video?'视频':'照片';
    el('travel-lightbox-title').textContent=record.title||`${cityName(CITY_BY_ID.get(record.cityId))} · ${record.date}`;
    const image=el('travel-lightbox-image'),player=el('travel-lightbox-video');
    if(video){image.hidden=true;image.removeAttribute('src');player.hidden=false;player.src=src;player.play().catch(()=>{});}
    else{stopLightboxVideo();player.hidden=true;image.hidden=false;image.src=src;image.alt=`${el('travel-lightbox-title').textContent}，第 ${index+1} 个${kind}`;}
    el('travel-photo-index').textContent=`${index+1} / ${record.photos.length}`;el('travel-photo-prev').disabled=index===0;el('travel-photo-next').disabled=index===record.photos.length-1;
  }
  function nextPhoto(delta){const dialog=el('travel-lightbox');dialog._index=Math.max(0,Math.min(dialog._record.photos.length-1,dialog._index+delta));renderPhoto();}
  function renderDetail(){
    const city=CITY_BY_ID.get(cityId);if(!city)return;
    const entries=sorted(records.filter(r=>r.cityId===cityId));el('travel-city-title').textContent=cityName(city);
    const media=entries.flatMap(r=>r.photos||[]);
    const videoTotal=media.filter(isVideoSrc).length,photoTotal=media.length-videoTotal;
    el('travel-city-meta').textContent=`${city.province} · ${[photoTotal?`${photoTotal} 张照片`:'',videoTotal?`${videoTotal} 段视频`:''].filter(Boolean).join(' · ')||'还没有内容'}${isModelCity(cityId)?' · 微缩场景':''}`;
    const detail=el('travel-record-detail'),list=el('travel-record-list');detail.replaceChildren();list.replaceChildren();
    if(!entries.length){make(detail,'p','这里还没有回忆。给这座城市留下一段我们的故事吧。','travel-empty');return;}
    const record=entries.find(r=>r.id===recordId)||entries[0];recordId=record.id;
    const article=make(detail,'article',undefined,'travel-record-detail');const date=make(article,'time',record.date.replaceAll('-','.'));date.dateTime=record.date;
    make(article,'h3',record.title||`${cityName(city)}的一次同行`);
    if(record.photos.length){const cover=action(article,'',()=>showPhoto(record,0),'travel-record-cover');cover.setAttribute('aria-label',isVideoSrc(record.photos[0])?'播放视频':'放大查看照片');cover.append(boardMedia(record.photos[0]));}
    if(record.note)make(article,'p',record.note,'travel-record-note');
    if(record.photos.length){const strip=make(article,'div',undefined,'travel-photo-strip');record.photos.forEach((photo,index)=>{const video=isVideoSrc(photo);const button=action(strip,'',()=>showPhoto(record,index));button.setAttribute('aria-label',video?`播放第 ${index+1} 段视频`:`查看第 ${index+1} 张照片`);button.append(boardMedia(photo));});}
    const actions=make(article,'div',undefined,'travel-record-actions');action(actions,'编辑',()=>openForm(cityId,record));action(actions,'删除',()=>removeRecord(record));
  }
  async function removeRecord(record){
    if(saving||!await confirmAction('删除足迹？',`“${record.title||record.date}”及照片、视频将被删除。`,'删除','取消'))return;
    saving=true;
    try{await journeyRemove(record.id);records=records.filter(r=>r.id!==record.id);update();if(records.some(r=>r.cityId===cityId))renderDetail();else await showList(true);toast('已删除');}catch{toast('删除失败，请重试。');}finally{saving=false;}
  }
  function chooseCity(city){chosenCity=city;el('journey-city').value=city.province+' · '+cityName(city);el('journey-city-options').hidden=true;el('journey-city').setAttribute('aria-expanded','false');view?.setPreview(city.id);dirty=true;}
  function suggestions(){
    chosenCity=null;view?.setPreview(null);const query=el('journey-city').value,list=el('journey-city-options');list.replaceChildren();
    const taken=new Set(records.map(r=>r.cityId));
    const results=findCities(query).filter(city=>!taken.has(city.id));
    list.hidden=!query.trim();el('journey-city').setAttribute('aria-expanded',String(!list.hidden));
    if(query.trim()&&!results.length)make(list,'p',taken.size&&findCities(query).some(c=>taken.has(c.id))?'该城市已有足迹，请从地图点开后编辑。':'未找到城市，请尝试完整城市名。');
    for(const city of results){const option=action(list,city.province+' · '+cityName(city),()=>{chooseCity(city);el('journey-upload').focus();});option.setAttribute('role','option');option.tabIndex=-1;}
  }
  function todayDate(){return new Date().toLocaleDateString('sv-SE');}
  async function rotateDraft(index){
    const photo=draftPhotos[index];
    if(!photo||isVideoSrc(photo)||processing)return;
    const gen=++generation;
    processing=true;el('journey-save').disabled=true;el('journey-upload').disabled=true;el('journey-error').hidden=true;draftPreviews();
    try{
      const image=new Image();image.src=photo;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.naturalHeight;canvas.height=image.naturalWidth;
      const ctx=canvas.getContext('2d');ctx.translate(0,canvas.height);ctx.rotate(-Math.PI/2);ctx.drawImage(image,0,0);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(file=>file?resolve(file):reject(new Error('旋转失败，请重试。')),'image/jpeg',.88));
      if(gen!==generation)return;
      const src=await compressPhoto(new File([blob],`journey-rotate-${Date.now()}.jpg`,{type:'image/jpeg'}));
      if(gen!==generation||draftPhotos[index]!==photo)return;
      draftPhotos[index]=src;dirty=true;
    }catch(error){if(gen===generation)formError(error.message||'旋转失败，请重试。');}
    finally{if(gen===generation){processing=false;el('journey-save').disabled=false;el('journey-upload').disabled=false;draftPreviews();}}
  }
  function draftPreviews(){const list=el('journey-photo-previews');list.replaceChildren();draftPhotos.forEach((photo,index)=>{const figure=make(list,'figure');const video=isVideoSrc(photo);const media=video?make(figure,'video'):make(figure,'img');media.src=photo;if(video){media.muted=true;media.playsInline=true;media.preload='metadata';}else media.alt=`待保存照片 ${index+1}`;if(!video){const rotate=action(figure,'',()=>rotateDraft(index),'journey-photo-rotate');rotate.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10a6 6 0 1 0 2-4.5"/><path d="M4 3v4h4"/></svg>';rotate.setAttribute('aria-label',`逆时针旋转第 ${index+1} 张照片`);rotate.title='逆时针旋转 90°';rotate.disabled=processing;}const remove=action(figure,'×',()=>{draftPhotos.splice(index,1);dirty=true;draftPreviews();});remove.setAttribute('aria-label',`移除第 ${index+1} 个${video?'视频':'照片'}`);remove.disabled=processing;});}
  async function openForm(id=null,record=null){
    if(!await guard())return;if(!loaded){toast('浏览器存储不可用或尚未准备好，请稍后重试。');return;}
    closePhotoBoard();resetForm();form.reset();cityId=null;editingId=record?.id||null;chosenCity=CITY_BY_ID.get(record?.cityId||id)||null;draftPhotos=[...(record?.photos||[])];
    el('journey-date').value=record?.date||todayDate();el('journey-title').value=record?.title||'';el('journey-note').value=record?.note||'';el('journey-error').hidden=true;el('journey-save').disabled=false;el('journey-upload').disabled=false;
    el('travel-form-title').textContent=record?'编辑足迹':'添加足迹';el('journey-save').textContent='保存';
    if(chosenCity){el('journey-city').value=chosenCity.province+' · '+cityName(chosenCity);view?.setPreview(chosenCity.id);}
    draftPreviews();setPanel('travel-form-view');openDrawer();
  }
  form.addEventListener('input',()=>dirty=true);
  el('journey-city').addEventListener('input',suggestions);
  el('journey-city').addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();el('journey-city-options').querySelector('button')?.focus();}if(event.key==='Escape'){el('journey-city-options').hidden=true;el('journey-city').setAttribute('aria-expanded','false');event.stopPropagation();}});
  el('journey-city-options').addEventListener('keydown',event=>{const choices=[...el('journey-city-options').querySelectorAll('button')],index=choices.indexOf(document.activeElement);if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();choices[(index+(event.key==='ArrowDown'?1:-1)+choices.length)%choices.length]?.focus();}if(event.key==='Escape'){el('journey-city-options').hidden=true;el('journey-city').setAttribute('aria-expanded','false');el('journey-city').focus();event.stopPropagation();}});
  el('journey-city').addEventListener('blur',()=>setTimeout(()=>{if(!el('journey-city-options').contains(document.activeElement)){el('journey-city-options').hidden=true;el('journey-city').setAttribute('aria-expanded','false');}},150));
  el('journey-upload').onclick=()=>el('journey-photos').click();
  el('journey-photos').onchange=async()=>{
    const files=[...el('journey-photos').files];if(!files.length)return;
    const gen=++generation,room=36-draftPhotos.length;processing=true;dirty=true;el('journey-save').disabled=true;el('journey-upload').disabled=true;el('journey-error').hidden=true;draftPreviews();
    const errors=[];if(files.length>room)errors.push('每个城市最多 36 个照片或视频，超出的未添加。');
    for(const file of files.slice(0,room)){try{const photo=await readJourneyMedia(file);if(gen!==generation)return;draftPhotos.push(photo);}catch(error){errors.push(error.message);}}
    if(gen!==generation)return;processing=false;el('journey-save').disabled=false;el('journey-upload').disabled=false;el('journey-photos').value='';draftPreviews();if(errors.length)formError([...new Set(errors)].join(' '));
  };
  async function openCityEdit(id){
    if(!await guard())return;if(!loaded){toast('浏览器存储不可用或尚未准备好，请稍后重试。');return;}
    closePhotoBoard();resetForm();
    const city=CITY_BY_ID.get(id);if(!city)return;
    const recs=sorted(records.filter(r=>r.cityId===id));
    const photos=[];for(const r of recs)for(const p of (r.photos||[]))photos.push(p);
    cityEditId=id;cityId=id;chosenCity=city;editingId=null;draftPhotos=photos.slice(0,36);
    el('journey-date').value=recs[0]?.date||todayDate();
    el('journey-city').value=city.province+' · '+cityName(city);
    el('journey-city').disabled=true;
    el('journey-title').value='';el('journey-note').value='';
    el('travel-form-title').textContent='编辑足迹';
    el('journey-error').hidden=true;el('journey-save').disabled=false;el('journey-upload').disabled=false;
    el('travel-form-view').classList.add('city-photo-edit');el('journey-delete').hidden=false;
    draftPreviews();view?.setPreview(id);
    setPanel('travel-form-view');openDrawer();
  }
  form.onsubmit=async event=>{
    event.preventDefault();if(processing||saving||!loaded)return;el('journey-error').hidden=true;
    if(cityEditId){
      if(!draftPhotos.length){formError('请至少保留一张照片或一段视频。');return;}
      const existing=records.filter(r=>r.cityId===cityEditId);
      const base=existing[0],now=new Date().toISOString();
      const record={id:base?.id||(globalThis.crypto?.randomUUID?.()||'journey-'+Date.now()+'-'+Math.random().toString(36).slice(2)),cityId:cityEditId,date:base?.date||todayDate(),title:'',note:'',photos:[...draftPhotos],createdAt:base?.createdAt||now,updatedAt:now};
      try{validJourneys([record]);saving=true;form.inert=true;el('journey-save').disabled=true;
        await journeySave(record);
        for(const r of existing){if(r.id!==record.id)await journeyRemove(r.id);}
        records=records.filter(r=>r.cityId!==cityEditId);records.push(record);
        dirty=false;const cid=cityEditId;resetForm();update();closeDrawer();
        openPhotoBoard(cid);toast('已保存');
      }catch(error){formError(error.name==='QuotaExceededError'?'浏览器空间不足，请先导出备份，再整理一些照片。':error.message||'保存失败，请重试。');}
      finally{saving=false;form.inert=false;el('journey-save').disabled=false;}
      return;
    }
    if(!chosenCity){const query=el('journey-city').value.trim(),exact=findCities(query).filter(c=>c.name===query||cityName(c)===query);if(exact.length===1)chooseCity(exact[0]);}
    if(!chosenCity){formError('请从城市列表中选择一个地点。');el('journey-city').focus();suggestions();return;}
    if(records.some(r=>r.cityId===chosenCity.id)){formError('该城市已有足迹，请从地图点开后编辑。');return;}
    if(!draftPhotos.length){formError('请至少上传一张照片或一段视频。');return;}
    const now=new Date().toISOString();
    const record={id:globalThis.crypto?.randomUUID?.()||'journey-'+Date.now()+'-'+Math.random().toString(36).slice(2),cityId:chosenCity.id,date:todayDate(),title:'',note:'',photos:[...draftPhotos],createdAt:now,updatedAt:now};
    try{validJourneys([record]);saving=true;form.inert=true;el('journey-save').disabled=true;await journeySave(record);records.push(record);const savedCity=record.cityId;dirty=false;recordId=record.id;resetForm();update();closeDrawer();openPhotoBoard(savedCity);toast('已保存');}catch(error){formError(error.name==='QuotaExceededError'?'浏览器空间不足，请先导出备份，再整理一些照片。':error.message||'保存失败，请重试。');}finally{saving=false;form.inert=false;el('journey-save').disabled=false;}
  };
  function open(updateURL=true){
    if(opened)return;opened=true;closePhotoBoard();onOpen();page.hidden=false;
    if(updateURL&&location.hash!=='#map')history.pushState(null,'','#map');
    try{
      if(!view)view=createTravelScene(el('travel-map-stage'),id=>{
        if(page.classList.contains('drawer-open')||saving)return;
        if(id)showCity(id);
        else if(view?.isFocused())view.exitDiorama();
        else if(!el('travel-detail-view').hidden)showList();
      },focused=>{
        focusActive=focused;page.classList.toggle('travel-focused',focused);focusBack.hidden=!focused;
        if(focused){closeDrawer();requestAnimationFrame(()=>focusBack.focus({preventScroll:true}));}
        else if(opened){requestAnimationFrame(()=>el('travel-add').focus({preventScroll:true}));}
      });
      view.reset();view.setActive(true);view.setRecords(records);el('travel-map-loading').hidden=true;
    }catch(error){console.error(error);el('travel-map-loading').textContent='3D 地图暂时无法显示，请开启浏览器硬件加速。城市列表和记录仍可使用。';}
    closeDrawer();el('travel-add').focus({preventScroll:true});if(!loaded)toast('正在读取本地足迹…');
  }
  async function close(updateURL=true){
    if(!opened)return true;if(!await guard()){if(!updateURL)history.replaceState(null,'','#map');return false;}
    resetForm();closePhotoBoard();
    const sceneLayer=el('city-scene-layer');if(sceneLayer&&!sceneLayer.hidden){sceneReturnCity=null;sceneLayer.hidden=true;const frame=sceneLayer.querySelector('iframe');if(frame){frame.src='about:blank';frame.dataset.src='';}view?.exitDiorama();}
    closeDrawer();focusActive=false;page.classList.remove('travel-focused');focusBack.hidden=true;opened=false;page.hidden=true;view?.setActive(false);el('travel-lightbox').close();onClose();if(updateURL&&location.hash==='#map')history.replaceState(null,'',location.pathname+location.search);return true;
  }
  el('travel-back').onclick=()=>close();el('travel-add').onclick=()=>openForm();el('travel-city-add').onclick=()=>openForm(cityId);el('travel-close-detail').onclick=async()=>{await showList();};  el('journey-delete').onclick=async()=>{if(!cityEditId||saving)return;const cid=cityEditId;const city=CITY_BY_ID.get(cid),owned=records.filter(r=>r.cityId===cid);if(!owned.length)return;
    if(!await confirmAction('删除这条足迹？',`${cityName(city)}的照片和记录都会被删除，地图上也不再显示。`,'删除','取消'))return;
    saving=true;try{for(const record of owned)await journeyRemove(record.id);records=records.filter(r=>r.cityId!==cid);resetForm();update();closeDrawer();toast('已删除这条足迹');}catch{toast('删除失败，请重试。');}finally{saving=false;}
  };
  el('travel-close-form').onclick=async()=>{
    if(!await guard())return;
    const cid=cityEditId;
    resetForm();
    closeDrawer();
    if(cid)openPhotoBoard(cid);
  };
  async function closeFromOutside(){
    if(el('travel-form-view').hidden){closeDrawer();return;}
    if(!dirty){resetForm();closeDrawer();return;}
    const save=await confirmAction('保存修改？','这条足迹有还没保存的修改。','保存','不保存');
    if(save){form.requestSubmit();return;}
    resetForm();closeDrawer();
  }
  el('travel-drawer-close').onclick=async()=>{
    if(!el('travel-form-view').hidden){await closeFromOutside();return;}
    closeDrawer();
  };
  overlay.onclick=closeFromOutside;
  el('travel-focus-back').onclick=()=>{view?.exitDiorama();focusActive=false;page.classList.remove('travel-focused');focusBack.hidden=true;};
  if(el('travel-backup'))el('travel-backup').onclick=onExport;if(el('travel-import'))el('travel-import').onclick=onImport;
  el('travel-zoom-in').onclick=()=>view?.zoom(1.15);el('travel-zoom-out').onclick=()=>view?.zoom(1/1.15);el('travel-reset').onclick=()=>view?.reset();
  el('travel-lightbox-close').onclick=()=>el('travel-lightbox').close();el('travel-lightbox').addEventListener('close',stopLightboxVideo);el('travel-photo-prev').onclick=()=>nextPhoto(-1);el('travel-photo-next').onclick=()=>nextPhoto(1);
  const travelViewer=el('travel-lightbox');
  if(travelViewer){
    let swipe=null;
    travelViewer.addEventListener('pointerdown',event=>{
      if(event.target.closest('button,video'))return;
      if(event.pointerType==='mouse'&&event.button!==0)return;
      swipe={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    travelViewer.addEventListener('pointerup',event=>{
      if(!swipe||swipe.id!==event.pointerId)return;
      const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y;
      swipe=null;
      if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))nextPhoto(dx<0?1:-1);
    });
    travelViewer.addEventListener('pointercancel',()=>{swipe=null;});
  }
  document.addEventListener('keydown',event=>{
    if(el('travel-lightbox').open){if(event.key==='ArrowLeft')nextPhoto(-1);if(event.key==='ArrowRight')nextPhoto(1);return;}
    if(view?.isFocused()){if(event.key==='Escape'){event.preventDefault();view.exitDiorama();}return;}
    if(!opened||modalOpen())return;
    if(event.key==='Escape'){
      event.preventDefault();
      if(!el('journey-city-options').hidden){el('journey-city-options').hidden=true;el('journey-city').setAttribute('aria-expanded','false');return;}
      if(!el('travel-form-view').hidden&&page.classList.contains('drawer-open')){el('travel-close-form').click();return;}
      if(page.classList.contains('drawer-open')){closeDrawer();return;}
      if(!el('travel-form-view').hidden)el('travel-close-form').click();
    }
  });
  window.addEventListener('beforeunload',event=>{if(dirty||saving){event.preventDefault();event.returnValue='';}});
  const ready=journeyLoad().then(async list=>{records=validJourneys(list);await mergeFootprints();loaded=true;update();return true;}).catch(error=>{console.error(error);toast('浏览器存储不可用，足迹暂时无法保存。请关闭旧窗口后刷新。');return false;});
  async function mergeFootprints(){
    const groups=new Map();for(const record of records){if(!groups.has(record.cityId))groups.set(record.cityId,[]);groups.get(record.cityId).push(record);}
    for(const [city,group] of groups){
      if(group.length<2)continue;
      const ordered=[...group].sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));
      const newest=ordered[ordered.length-1];const photos=[];for(const record of ordered)for(const photo of record.photos||[])photos.push(photo);
      const merged={...newest,title:'',note:'',photos:photos.slice(-36),createdAt:ordered[0].createdAt,updatedAt:new Date().toISOString()};
      try{await journeySave(merged);for(const record of group){if(record.id!==merged.id)await journeyRemove(record.id);}records=records.filter(r=>r.cityId!==city);records.push(merged);}catch(error){console.error(error);}
    }
  }
  return {open,close,ready,toast,mapBounds:()=>view?.mapBounds(),fit:()=>view?.fit(),isWorking:()=>processing||saving,prepareImport:async()=>{if(!await guard())return false;if(page.classList.contains('drawer-open'))await showList(true);return true;},isOpen:()=>opened,isReady:()=>loaded,getRecords:()=>records,replaceRecords:list=>{records=list;update();if(cityId&&!el('travel-detail-view').hidden)renderDetail();}};
}
