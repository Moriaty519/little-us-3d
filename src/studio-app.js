import { studioLoad, studioSave, validStudio } from './studio-storage.js';
import { confirmAction, installDateSelect } from './ui.js';
import { detectHomeMode, homeUploadFile, isHomeMode, isMediaRef } from './home-store.js';

export function createStudioApp({onOpen,onClose}){
  const VIDEO_EXT={mp4:'video/mp4',m4v:'video/x-m4v',webm:'video/webm',ogv:'video/ogg',ogg:'video/ogg',mov:'video/quicktime'};
  const MAX=24;
  const el=id=>document.getElementById('studio-'+id),page=el('page'),player=el('player'),videoEl=el('video'),editor=el('editor');
  installDateSelect('studio-date');
  const PENCIL='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.6 14.4 4.5 10.7 12.8 2.4a1.5 1.5 0 0 1 2.1 0l1.6 1.6a1.5 1.5 0 0 1 0 2.1l-8.3 8.3-3.8.9z"/><path d="m11.2 4 3.9 3.9"/></svg>';
  let record=null,opened=false,loaded=false,processing=false,saving=false,generation=0,index=-1,toastTimer=0,writeQueue=Promise.resolve(),draft=null,editIndex=-1,posterTask=0;
  const ready=studioLoad().then(value=>{record=value?{...value,videos:sortVideos(value.videos)}:value;loaded=true;}).catch(()=>{loaded=false;});
  function toast(message){const node=el('toast');node.textContent=message;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),3500);}
  function write(value){const task=writeQueue.then(()=>studioSave(value));writeQueue=task.catch(()=>{});return task;}
  function videos(){return record?.videos||[];}
  function sortVideos(list){
    return [...list].sort((a,b)=>{
      const ad=a.date||'',bd=b.date||'';
      if(ad!==bd)return bd.localeCompare(ad);
      const at=a.createdAt||'',bt=b.createdAt||'';
      if(at!==bt)return bt.localeCompare(at);
      return 0;
    });
  }
  function status(text){el('status').textContent=text||'';}
  function today(){const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}
  function dateValue(date){
    if(!(date instanceof Date)||Number.isNaN(date.getTime()))return '';
    const year=date.getFullYear();
    if(year<1970||year>2100)return '';
    return `${year}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function findMvhd(bytes){
    for(let i=0;i+12<bytes.length;i++){
      if(bytes[i]===0x6d&&bytes[i+1]===0x76&&bytes[i+2]===0x68&&bytes[i+3]===0x64)return i;
    }
    return -1;
  }
  async function videoDate(file){
    const named=(file.name||'').match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
    const fallback=()=>{
      if(named){
        const date=new Date(Number(named[1]),Number(named[2])-1,Number(named[3]));
        if(date.getMonth()===Number(named[2])-1&&date.getDate()===Number(named[3]))return dateValue(date);
      }
      return dateValue(new Date(file.lastModified||Date.now()))||today();
    };
    try{
      const size=file.size||0;
      const chunks=[[0,Math.min(size,2*1024*1024)]];
      if(size>4*1024*1024)chunks.push([Math.max(0,size-4*1024*1024),size]);
      for(const [start,end] of chunks){
        if(end<=start)continue;
        const buffer=await file.slice(start,end).arrayBuffer();
        const bytes=new Uint8Array(buffer);
        const pos=findMvhd(bytes);
        if(pos<0||pos+12>bytes.length)continue;
        const view=new DataView(buffer);
        const version=view.getUint8(pos+4);
        let seconds=0;
        if(version===1&&pos+16<=bytes.length)seconds=Number(view.getBigUint64(pos+8));
        else if(version===0)seconds=view.getUint32(pos+8);
        if(!seconds)continue;
        const date=new Date(Date.UTC(1904,0,1)+seconds*1000);
        const value=dateValue(date);
        if(value)return value;
      }
    }catch{}
    return fallback();
  }
  function displayTitle(item){
    const title=(item.title||'').trim();
    if(title)return title;
    const name=(item.name||'').trim();
    if(!name||/\.[a-z0-9]{2,4}$/i.test(name))return '未命名';
    return name;
  }
  function displayDate(item){const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(item.date||'');return match?`${match[1]}年${Number(match[2])}月${Number(match[3])}日`:'';}
  function render(){
    const list=videos(),grid=el('grid');
    el('empty').hidden=list.length>0;
    grid.replaceChildren();
    list.forEach((item,i)=>{
      const label=displayTitle(item);
      const card=document.createElement('article');card.className='studio-card';
      const open=document.createElement('button');open.type='button';open.className='studio-card-play';open.setAttribute('aria-label',`播放 ${label}`);
      const thumb=document.createElement('span');thumb.className='studio-thumb';
      if(item.poster){const img=document.createElement('img');img.src=item.poster;img.alt='';thumb.append(img);}
      const play=document.createElement('span');play.className='studio-play';play.setAttribute('aria-hidden','true');
      const name=document.createElement('strong');name.textContent=label;
      const meta=document.createElement('small');meta.textContent=[displayDate(item),item.place||''].filter(Boolean).join(' · ');
      const edit=document.createElement('button');edit.type='button';edit.className='studio-card-edit';edit.setAttribute('aria-label',`编辑 ${label}`);edit.innerHTML=PENCIL;
      thumb.append(play);open.append(thumb,name,meta);open.onclick=()=>openPlayer(i);edit.onclick=()=>openEditor(i);card.append(open,edit);grid.append(card);
    });
    if(index>=0)showPlayer();
  }
  function showPlayer(){
    const list=videos();
    if(!list.length){closePlayer();return;}
    index=Math.max(0,Math.min(index,list.length-1));
    const item=list[index];
    player.hidden=false;videoEl.src=item.src;
    const info=[displayDate(item),item.place||''].filter(Boolean).join(' · ');
    el('player-title').textContent=displayTitle(item);
    el('player-meta').textContent=`第 ${index+1} / ${list.length} 段${info?' · '+info:''}`;
    el('prev').disabled=index<=0;el('next').disabled=index>=list.length-1;
  }
  function openPlayer(i){if(!editor.hidden)return;index=i;showPlayer();videoEl.play().catch(()=>{});}
  function fieldTitle(item){if(!item)return '';const title=(item.title||'').trim();return title||(/\.[a-z0-9]{2,4}$/i.test((item.name||'').trim())?'':displayTitle(item)==='未命名'?'':displayTitle(item));}
  function paintCover(src){const img=el('draft-cover');el('upload').classList.toggle('has-cover',!!src);el('upload-label').textContent=src?'更换视频':'上传视频';el('upload').setAttribute('aria-label',src?'更换视频':'上传视频');if(src){img.hidden=false;img.src=src;}else{img.hidden=true;img.removeAttribute('src');}}
  function editorDirty(){
    if(editor.hidden)return false;
    const title=el('title').value.trim(),date=el('date').value,place=el('place').value.trim();
    if(editIndex<0)return !!(draft?.src||title||place||date!==today());
    const item=videos()[editIndex];
    if(!item)return true;
    return title!==fieldTitle(item)||date!==(item.date||'')||place!==(item.place||'')||(!!draft&&draft.src!==item.src);
  }
  function closePlayer(){index=-1;player.hidden=true;videoEl.pause();videoEl.removeAttribute('src');videoEl.load();}
  function capturePoster(src){
    return new Promise(resolve=>{
      const video=document.createElement('video');
      video.muted=true;video.playsInline=true;video.preload='auto';video.setAttribute('playsinline','');
      video.style.cssText='position:fixed;width:8px;height:8px;left:-9999px;opacity:0;pointer-events:none';
      document.body.append(video);
      let settled=false;
      const done=poster=>{if(settled)return;settled=true;clearTimeout(timer);video.onloadeddata=video.onseeked=video.onerror=null;video.removeAttribute('src');video.load();video.remove();resolve(poster||'');};
      const draw=()=>{
        try{
          const width=video.videoWidth,height=video.videoHeight;
          if(!width||!height)return done('');
          const scale=Math.min(1,480/width),canvas=document.createElement('canvas');
          canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
          canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
          const poster=canvas.toDataURL('image/jpeg',.72);
          done(isMediaRef(poster,'image')?poster:'');
        }catch{done('');}
      };
      const timer=setTimeout(()=>done(''),7000);
      video.onerror=()=>done('');
      video.onloadeddata=()=>{
        const time=Math.min(1,Math.max(.12,(Number.isFinite(video.duration)?video.duration:1)*.08));
        video.onseeked=draw;
        try{video.currentTime=time;}catch{draw();}
      };
      video.src=src;
    });
  }
  function probeVideo(src){
    return new Promise((resolve,reject)=>{
      const test=document.createElement('video');test.preload='metadata';test.muted=true;let settled=false;
      const finish=(error,duration=0)=>{if(settled)return;settled=true;clearTimeout(timer);test.onloadedmetadata=test.onerror=null;test.removeAttribute('src');test.load();error?reject(error):resolve(duration);};
      const timer=setTimeout(()=>finish(null,0),4000);
      test.onloadedmetadata=()=>finish(null,Number.isFinite(test.duration)?test.duration:0);
      test.onerror=()=>finish(new Error('无法读取这个视频，请换一个 MP4、WebM 或 OGG 文件。'));
      test.src=src;
    });
  }
  function videoType(file){
    const ext=(file.name||'').split('.').pop().toLowerCase();
    const raw=(file.type||VIDEO_EXT[ext]||'').split(';')[0].trim().toLowerCase();
    return raw.startsWith('video/')?raw:(VIDEO_EXT[ext]||'');
  }
  function typedSource(src,type){
    if(!src.startsWith('data:')||src.startsWith(`data:${type};base64,`))return src;
    const comma=src.indexOf(',');
    return comma<0?src:`data:${type};base64,${src.slice(comma+1)}`;
  }
  async function readVideo(file){
    const type=videoType(file);
    if(!type.startsWith('video/'))throw new Error('请选择视频文件（MP4 / WebM / OGG / MOV）。');
    await detectHomeMode();
    const date=await videoDate(file);
    let src=isHomeMode()?await homeUploadFile(file,'videos','录音台'):await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('无法读取这个视频文件。'));reader.readAsDataURL(file);});
    src=typedSource(src,type);
    if(!isMediaRef(src,'video'))throw new Error('视频太大，无法保存。请换一段更短的 MP4 或 WebM。');
    let duration=0;try{duration=await probeVideo(src);}catch{duration=0;}
    const poster=await capturePoster(src);
    return {type,date,size:file.size,src,poster,...(duration>0?{duration}:{})};
  }
  function editorError(message){const node=el('editor-error');node.hidden=!message;node.textContent=message||'';}
  function hideEditor(){draft=null;editIndex=-1;editor.hidden=true;el('title').value='';el('place').value='';editorError('');paintCover('');}
  function openEditor(i){
    if(!loaded||processing||saving){toast(loaded?'请稍候，正在处理视频。':'本地存储尚未就绪。');return;}
    closePlayer();
    const item=i>=0?videos()[i]:null;
    editIndex=item?i:-1;draft=item?{...item}:null;editor.hidden=false;
    el('editor-title').textContent=item?'编辑视频':'添加视频';
    el('title').value=fieldTitle(item);el('date').value=item?.date||today();el('place').value=item?.place||'';el('draft-delete').hidden=!item;editorError('');paintCover(item?.poster||'');
    if(item&&!item.poster)capturePoster(item.src).then(poster=>{if(poster&&editIndex===i&&editor.hidden===false&&(!draft||draft.src===item.src)){draft={...draft,poster};paintCover(poster);}});
  }
  async function saveList(nextVideos){
    const next=validStudio({id:'studio-videos',videos:sortVideos(nextVideos).slice(0,MAX),updatedAt:new Date().toISOString()});
    await write(next);record=next;render();
  }
  async function fillMissingPosters(){
    const token=++posterTask,list=videos();
    if(!list.some(item=>!item.poster))return;
    const next=list.map(item=>({...item}));
    let changed=false;
    for(let i=0;i<next.length;i++){
      if(token!==posterTask||!opened)return;
      if(next[i].poster)continue;
      const poster=await capturePoster(next[i].src);
      if(token!==posterTask||!opened)return;
      if(poster){next[i].poster=poster;changed=true;}
    }
    if(changed){try{await saveList(next);}catch{}}
  }
  el('back').onclick=()=>close();
  el('add').onclick=()=>{if(!loaded||processing||saving||!editor.hidden){toast(loaded?'请先完成当前这段视频。':'本地存储尚未就绪。');return;}if(videos().length>=MAX){toast('录音台最多 24 段视频。');return;}openEditor(-1);};
  el('upload').onclick=()=>{if(!processing&&!saving)el('files').click();};
  el('files').onchange=async()=>{
    const file=el('files').files[0];el('files').value='';if(!file||processing||editor.hidden)return;
    const token=++generation;processing=true;el('draft-save').disabled=true;editorError('正在读取视频…');
    try{const item=await readVideo(file);if(token!==generation||editor.hidden)return;draft={...(draft||{}),...item};if(item.date&&(editIndex<0||el('date').value===today()))el('date').value=item.date;paintCover(item.poster);editorError('');}
    catch(error){if(token===generation)editorError(error.message||'视频读取失败，请重试。');}
    finally{if(token===generation){processing=false;el('draft-save').disabled=false;}}
  };
  el('editor-back').onclick=()=>leaveEditor();
  el('draft-delete').onclick=async()=>{
    const item=videos()[editIndex];if(!item||saving||processing)return;
    if(!await confirmAction('删除这段视频？',displayTitle(item),'删除','取消'))return;
    saving=true;
    try{await saveList(videos().filter((_,i)=>i!==editIndex));hideEditor();toast('已删除');}
    catch(error){editorError(error.message||'删除失败，请重试。');}
    finally{saving=false;}
  };
  el('draft').onsubmit=async event=>{
    event.preventDefault();if(saving||processing)return;
    if(!draft?.src){editorError('请先上传视频。');return;}
    const title=el('title').value.trim();
    if(!title){editorError('请填写名称。');el('title').focus();return;}
    const date=el('date').value;
    const place=el('place').value.trim();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){editorError('请选择时间。');return;}
    saving=true;el('draft-save').disabled=true;editorError('');
    try{
      const current=editIndex>=0?videos()[editIndex]:null;
      const item={...current,...draft,name:title,title,date,place,createdAt:current?.createdAt||new Date().toISOString()};
      if(!item.poster&&current?.poster)item.poster=current.poster;
      const next=editIndex>=0?videos().map((video,i)=>i===editIndex?item:video):[...videos(),item];
      await saveList(next);hideEditor();status(`已保存 ${videos().length} 段视频`);toast(current?'修改已保存':'视频已保存');
    }catch(error){editorError(error.name==='QuotaExceededError'?'存储空间不足，请先导出备份并整理视频。':error.message||'保存失败，请重试。');}
    finally{saving=false;el('draft-save').disabled=false;}
  };
  el('player-close').onclick=closePlayer;
  el('player-edit').onclick=()=>{const i=index;if(i>=0)openEditor(i);};
  el('prev').onclick=()=>{if(index>0){index-=1;showPlayer();videoEl.play().catch(()=>{});}};
  el('next').onclick=()=>{if(index<videos().length-1){index+=1;showPlayer();videoEl.play().catch(()=>{});}};
  el('delete').onclick=async()=>{
    const item=videos()[index];if(!item||saving||processing)return;
    if(!await confirmAction('删除这段视频？',displayTitle(item),'删除','取消'))return;
    saving=true;
    try{
      const next=videos().filter((_,i)=>i!==index);
      const removed=index;await saveList(next);
      if(!next.length)closePlayer();else{index=Math.min(removed,next.length-1);showPlayer();}
      toast('已删除');
    }catch(error){toast(error.message||'删除失败，请重试。');}
    finally{saving=false;}
  };
  async function open(updateURL=true){
    if(updateURL){location.hash='#studio';return;}if(opened)return;
    opened=true;page.hidden=false;onOpen?.();await ready;if(opened){render();fillMissingPosters();}
  }
  async function leaveEditor(){
    if(editor.hidden)return true;
    if(processing||saving)return false;
    if(editorDirty()&&!await confirmAction('放弃这次编辑？','还没保存的内容会丢掉。','放弃','继续编辑'))return false;
    hideEditor();return true;
  }
  async function close(updateURL=true){
    if(!opened)return true;
    if(processing||saving)return false;
    if(!await leaveEditor())return false;
    closePlayer();posterTask++;opened=false;page.hidden=true;
    if(updateURL)history.replaceState(null,'',location.pathname+location.search);
    onClose?.();return true;
  }
  function union(current,incoming){
    const clips=[];const seen=new Set();
    const newer=!current||Date.parse(incoming.updatedAt)>=Date.parse(current.updatedAt||0);
    for(const video of (newer?[...incoming.videos,...(current?.videos||[])]:[...(current?.videos||[]),...incoming.videos])){
      if(!video?.src||seen.has(video.src))continue;seen.add(video.src);clips.push(video);if(clips.length>=MAX)break;
    }
    return {id:'studio-videos',videos:clips,updatedAt:newer?incoming.updatedAt:current.updatedAt};
  }
  return {
    ready,toast,open,close,fit(){},
    isOpen:()=>opened,isReady:()=>loaded,isWorking:()=>processing||saving||!editor.hidden,
    getRecord:()=>record,
    prepareImport:async()=>{if(processing||saving)return false;hideEditor();closePlayer();return true;},
    async checkVideos(studioRecord,ktvRecord){
      const list=[...(studioRecord?.videos||[])];
      if(ktvRecord?.video)list.push(ktvRecord.video);
      for(const item of list)if(item?.src)await probeVideo(item.src);
    },
    async replaceRecord(next){
      if(!next)return;
      const merged=union(record,validStudio(next));
      await write(merged);record=merged;if(opened)render();
    }
  };
}
