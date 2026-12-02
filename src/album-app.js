import { ALBUM_TEMPLATES,ALBUM_TEMPLATE_CHOICES,albumLoad,albumSave,albumRemove,albumCoverLoad,albumCoverSave,validAlbums } from './album-storage.js';
import { albumPaginate,albumMeasure,albumSampleRecords,albumCropRect,albumSlotAspect,albumCoverOptions,renderAlbumPage } from './album-pages.js';
import { createAlbumScene } from './album-scene.js';
import { resolveAlbumUploadDate } from './photo-date.js';
import { memoryLoad } from './storage.js';
import { confirmAction,modalOpen } from './ui.js';

export function createAlbumApp({compressPhoto,onOpen,onClose,onExport,onImport,onCoverChange}){
  const el=id=>document.getElementById(id),page=el('album-page');
  // Template samples stay available for the in-editor template picker, but are not shown in the book.
  let records=[],samples=albumSampleRecords(),samplesHidden=true,pages=[],index=0,opened=false,loaded=false,view=null,busy=false,editing=false,editingCover=false,coverPhoto=null,editingId=null,draftPhotos=[],draftTemplate='daily',dirty=false,processing=false,saving=false,draftPart=0,generation=0,previewTimer,toastTimer,galleryMode='templates',galleryPart=0,galleryGeneration=0,cropState=null,lightboxRecord=null,lightboxIndex=0,paintVersion=0,pickingFiles=false,feedOpen=false,feedGeneration=0,autoplay=false,autoplayTimer=0,birdMode=false;
  const make=(parent,tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;parent.append(node);return node;};
  const button=(parent,text,action,className)=>{const b=make(parent,'button',text,className);b.type='button';b.onclick=action;return b;};
  const isBirdRecord=record=>String(record?.id||'').startsWith('bird-');
  const isWallRecord=record=>String(record?.id||'').startsWith('wall-');
  function toast(message){el('album-toast').textContent=message;el('album-toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('album-toast').classList.remove('show'),1600);}
  function error(message){el('album-form-error').textContent=message;el('album-form-error').hidden=false;}
  async function guard(){return !saving&&(!dirty||await confirmAction('放弃修改？','未保存的内容会丢失。'));}
  function setBusy(value){busy=value;const editorDelete=el('album-editor-delete');if(editorDelete)editorDelete.disabled=value||saving||!editingId;el('album-year').disabled=value;for(const item of el('album-months').querySelectorAll('button'))item.disabled=value;for(const item of el('album-days').querySelectorAll('button'))item.disabled=value;el('album-prev').disabled=value||index===0;el('album-next').disabled=value||index===pages.length-1;el('album-stage').setAttribute('aria-busy',String(value));page.classList.toggle('album-has-days',!el('album-days').hidden);}
  function rebuild(key=pages[index]?.key){const visible=records.filter(r=>birdMode?isBirdRecord(r):!isBirdRecord(r)&&!isWallRecord(r));pages=[{key:'cover',cover:true},...albumPaginate([...visible,...(birdMode||samplesHidden?[]:samples)],albumMeasure)];index=Math.max(0,pages.findIndex(p=>p.key===key));timeline();updateInfo();if(onCoverChange&&!birdMode)Promise.resolve(onCoverChange(pages,coverPhoto)).catch(console.error);if(opened&&!editing)paint(pages,index);if(feedOpen)renderFeed();}
  function currentCoverPhoto(){return editingCover?(draftPhotos[0]||null):coverPhoto;}
  function timeline(){
    const yearSelect=el('album-year'),chosen=yearSelect.value,years=[...new Set(pages.filter(p=>p.record).map(p=>p.record.date.slice(0,4)))].sort();
    yearSelect.replaceChildren();for(const year of years){const option=make(yearSelect,'option',year+' 年');option.value=year;}if(years.includes(chosen))yearSelect.value=chosen;
    if(!years.length){const option=make(yearSelect,'option','暂无故事');option.value='';}
    renderMonths();
  }
  function renderMonths(){
    const nav=el('album-months');nav.replaceChildren();const cover=button(nav,'',()=>changePage(0,'jump'));make(cover,'strong','封面');cover.classList.toggle('active',index===0);cover.disabled=busy;
    const months=new Map();pages.forEach((p,i)=>{if(p.record&&p.part===0&&p.record.date.slice(0,4)===el('album-year').value){const m=p.record.date.slice(5,7);if(!months.has(m))months.set(m,{index:i,count:0});months.get(m).count++;}});
    for(const [month,info] of months){const b=button(nav,'',()=>changePage(info.index,'jump'));make(b,'strong',month+' 月');b.classList.toggle('active',pages[index]?.record?.date.slice(0,7)===el('album-year').value+'-'+month);b.disabled=busy;b.setAttribute('aria-label',`${el('album-year').value}年${month}月，${info.count}个故事`);}
    renderDays();
  }
  function renderDays(){
    const nav=el('album-days');nav.replaceChildren();
    const year=el('album-year').value,record=pages[index]?.record,month=record?.date.slice(5,7);
    if(!year||!month||pages[index]?.cover){nav.hidden=true;page.classList.remove('album-has-days');return;}
    const prefix=`${year}-${month}`,days=new Map();
    pages.forEach((p,i)=>{
      if(!p.record||p.part!==0||p.record.sample||!p.record.photos?.length||!p.record.date.startsWith(prefix))return;
      const day=p.record.date.slice(8,10);if(!days.has(day))days.set(day,{index:i,date:p.record.date});
    });
    if(!days.size){nav.hidden=true;page.classList.remove('album-has-days');return;}
    nav.hidden=false;page.classList.add('album-has-days');
    const activeDay=record.date.slice(8,10);
    for(const [day,info] of [...days.entries()].sort((a,b)=>a[0].localeCompare(b[0]))){
      const b=button(nav,'',()=>changePage(info.index,'jump'));make(b,'strong',`${Number(day)} 日`);
      b.classList.toggle('active',day===activeDay);b.disabled=busy;
      b.setAttribute('aria-label',`${year}年${Number(month)}月${Number(day)}日`);
    }
  }
  function updatePageEdit(at=index){
    const current=pages[at],record=current?.record,btn=el('album-page-edit');if(!btn)return;
    const show=!editing&&(!!current?.cover||(!!record&&!record.sample));
    btn.hidden=!show;btn.disabled=busy;
    btn.setAttribute('aria-label',current?.cover?'编辑封面':'编辑这一页');
    btn.onclick=()=>{if(pages[index]?.cover)openCoverEditor();else{const r=pages[index]?.record;if(r&&!r.sample)openEditor(r,r.template);}};
    const bounds=view?.pageBounds?.(),stage=el('album-stage').getBoundingClientRect();
    if(!show||!bounds){btn.style.left='';btn.style.top='';btn.style.right='';return;}
    const size=btn.offsetWidth||26;
    const insetX=(10/860)*bounds.width,insetY=(8/622)*bounds.height;
    btn.style.right='auto';
    btn.style.left=`${Math.round(bounds.left-stage.left+bounds.width-insetX-size)}px`;
    btn.style.top=`${Math.round(bounds.top-stage.top+insetY)}px`;
  }
  function updateInfo(){
    const p=pages[index],r=p?.record;el('album-page-number').textContent=index===0?'封面':`${index} / ${pages.length-1}`;setBusy(busy);updatePageEdit();syncAutoplayButton();
    const readable=el('album-readable');readable.replaceChildren();if(r){make(readable,'h2',r.title||r.date);make(readable,'p',p.lines.join('\n'));p.photos.forEach((photo,i)=>{button(readable,`查看第 ${p.photoStart+i+1} 张照片`,()=>showPhoto(r,p.photoStart+i));});if(!p.photos.length)button(readable,r.sample?'用这个模板':'编辑这一页',()=>openEditor(r.sample?null:r,r.template));}
    if(r&&el('album-year').value!==r.date.slice(0,4))el('album-year').value=r.date.slice(0,4);renderMonths();
  }
  async function paint(list,at,options={}){
    if(!opened)return false;const gen=++paintVersion;setBusy(true);
    try{
      if(view){if(!await view.show(list,at,options)){if(gen===paintVersion)toast('页面加载失败，请重试。');return false;}}
      else{const rendered=await renderAlbumPage(list[at],{cover:!!list[at].cover,pageNumber:at,placeholder:!!options.preview,...albumCoverOptions(pages,currentCoverPhoto())});if(gen!==paintVersion||!opened)return false;const stage=el('album-stage');stage.querySelector('canvas')?.remove();rendered.canvas.style.objectFit='contain';stage.prepend(rendered.canvas);}
      updatePageEdit(at);return gen===paintVersion&&opened;
    }catch(e){console.error(e);if(gen===paintVersion)toast('页面加载失败，请重试。');return false;}
    finally{if(gen===paintVersion){el('album-loading').hidden=true;setBusy(false);updatePageEdit(at);}}
  }
  function autoplayIcon(playing){
    return playing
      ?'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4v12M14 4v12"/></svg>'
      :'<svg viewBox="0 0 20 20" aria-hidden="true" style="fill:currentColor;stroke:none"><path d="m7 4 9 6-9 6Z"/></svg>';
  }
  function syncAutoplayButton(){
    const btn=el('album-autoplay');if(!btn)return;
    btn.setAttribute('aria-pressed',String(autoplay));
    btn.innerHTML=autoplayIcon(autoplay);
    btn.setAttribute('aria-label',autoplay?'暂停自动翻页':'自动翻页');
    btn.disabled=editing||pages.length<2;
  }
  function stopAutoplay(){autoplay=false;clearTimeout(autoplayTimer);autoplayTimer=0;syncAutoplayButton();}
  async function autoplayStep(){
    if(!autoplay||!opened||editing||busy)return;
    if(index>=pages.length-1){stopAutoplay();toast('已翻到最后一页');return;}
    await changePage(index+1,true);
    if(autoplay)autoplayTimer=setTimeout(autoplayStep,2600);
  }
  function toggleAutoplay(){
    if(editing||pages.length<2)return;
    if(autoplay){stopAutoplay();return;}
    autoplay=true;syncAutoplayButton();
    if(index>=pages.length-1){changePage(0,false).then(()=>{if(autoplay)autoplayTimer=setTimeout(autoplayStep,900);});}
    else autoplayTimer=setTimeout(autoplayStep,400);
  }
  async function changePage(next,animate=true){if(!opened||editing||busy||!pages.length)return;const target=Math.max(0,Math.min(pages.length-1,next));if(target===index)return;const direction=target>index?1:-1;if(await paint(pages,target,{animate:animate?direction:0,jump:animate==='jump'})){index=target;updateInfo();syncAutoplayButton();}}
  function draftRecord(){const previous=records.find(r=>r.id===editingId),now=new Date().toISOString();return {id:editingId||'album-draft',date:el('album-date').value,title:el('album-title').value.trim(),note:noteSupported()?el('album-note').value.trim():'',template:draftTemplate,photos:draftPhotos.map(p=>({src:p.src,crop:{...p.crop}})),createdAt:previous?.createdAt||now,updatedAt:now};}
  function noteSupported(template=draftTemplate){return ['letter','anniversary','daily'].includes(template);}
  function updateNoteVisibility(){const note=el('album-note'),label=note?.closest('label');const show=noteSupported();if(note)note.hidden=!show;if(label)label.hidden=!show;}
  function updateTemplateButton(){updateNoteVisibility();const button=el('album-templates');if(!button)return;const name=ALBUM_TEMPLATES[draftTemplate].name;button.textContent=`模板：${name} ›`;button.setAttribute('aria-label',`预览并选择模板，当前：${name}`);}
  function schedulePreview(){clearTimeout(previewTimer);previewTimer=setTimeout(preview,100);}
  async function preview(){
    if(!editing)return;
    if(editingCover){el('album-draft-pages').textContent='封面预览';el('album-draft-prev').disabled=true;el('album-draft-next').disabled=true;await paint([{key:'cover',cover:true}],0,{preview:true});return;}
    const list=albumPaginate([draftRecord()],albumMeasure);draftPart=Math.max(0,Math.min(draftPart,list.length-1));el('album-draft-pages').textContent=`预览 ${draftPart+1} / ${list.length}`;el('album-draft-prev').disabled=draftPart===0;el('album-draft-next').disabled=draftPart===list.length-1;await paint(list,draftPart,{preview:true});
  }
  function draftThumbnails(){
    const list=el('album-photo-drafts');list.replaceChildren();el('album-draft-photo-count').textContent=editingCover?`封面照片 · ${draftPhotos.length} / 1`:`照片 · ${draftPhotos.length} 张`;
    draftPhotos.forEach((photo,i)=>{const figure=make(list,'figure');figure.draggable=!editingCover;const img=make(figure,'img');img.src=photo.src;img.alt=`待保存的第 ${i+1} 张照片`;img.draggable=false;
      if(!editingCover){
        figure.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move';figure.classList.add('dragging');});
        figure.addEventListener('dragend',()=>figure.classList.remove('dragging'));
        figure.addEventListener('dragover',e=>{e.preventDefault();figure.classList.add('drag-over');});
        figure.addEventListener('dragleave',()=>figure.classList.remove('drag-over'));
        figure.addEventListener('drop',e=>{e.preventDefault();figure.classList.remove('drag-over');const from=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(from)&&from!==i)movePhotoTo(from,i);});
      }
      const remove=button(figure,'×',()=>{draftPhotos.splice(i,1);dirty=true;if(!editingCover){applyAutoTemplate();updateTemplateButton();}draftThumbnails();schedulePreview();},'album-thumb-remove');remove.setAttribute('aria-label',`移除相册第 ${i+1} 张照片`);remove.disabled=processing||saving;
      const rotate=button(figure,'',()=>rotatePhoto(i),'album-thumb-rotate');rotate.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10a6 6 0 1 0 2-4.5"/><path d="M4 3v4h4"/></svg>';rotate.setAttribute('aria-label',`逆时针旋转第 ${i+1} 张照片`);rotate.disabled=processing||saving;rotate.title='逆时针旋转 90°';
      if(!editingCover){const order=make(figure,'div',undefined,'album-thumb-order');const left=button(order,'←',()=>movePhoto(i,-1)),right=button(order,'→',()=>movePhoto(i,1));left.setAttribute('aria-label',`前移第 ${i+1} 张照片`);right.setAttribute('aria-label',`后移第 ${i+1} 张照片`);left.disabled=i===0||processing||saving;right.disabled=i===draftPhotos.length-1||processing||saving;}
    });
  }
  function setCoverEditorMode(on){
    editingCover=on;page.classList.toggle('album-editing-cover',on);
    for(const id of ['album-date','album-title','album-note']){const field=el(id)?.closest('label');if(field)field.hidden=on;}
    const drafts=el('album-draft-controls');if(drafts)drafts.hidden=on;
    const templates=el('album-templates');if(templates)templates.hidden=on;
  }
  async function rotatePhoto(at){
    const photo=draftPhotos[at];if(!photo||processing||saving)return;
    const gen=++generation;processing=true;dirty=true;el('album-save').disabled=true;el('album-upload').disabled=true;el('album-form-error').hidden=true;draftThumbnails();
    try{
      const image=new Image();image.src=photo.src;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=image.naturalHeight;canvas.height=image.naturalWidth;
      const ctx=canvas.getContext('2d');ctx.translate(0,canvas.height);ctx.rotate(-Math.PI/2);ctx.drawImage(image,0,0);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('旋转失败，请重试。')),'image/jpeg',.88));
      if(gen!==generation||draftPhotos[at]!==photo)return;
      const src=await compressPhoto(new File([blob],`album-rotate-${Date.now()}.jpg`,{type:'image/jpeg'}));
      if(gen!==generation||draftPhotos[at]!==photo)return;
      draftPhotos[at]={src,crop:{x:.5,y:.5,zoom:1}};
      schedulePreview();
    }catch(e){if(gen===generation)error(e.message||'旋转失败，请重试。');}
    finally{if(gen===generation){processing=false;el('album-save').disabled=false;el('album-upload').disabled=false;draftThumbnails();}}
  }
  function movePhoto(i,delta){const next=i+delta;[draftPhotos[i],draftPhotos[next]]=[draftPhotos[next],draftPhotos[i]];dirty=true;draftThumbnails();schedulePreview();}
  function movePhotoTo(from,to){const next=[...draftPhotos];const [photo]=next.splice(from,1);next.splice(from<to?to-1:to,0,photo);draftPhotos=next;dirty=true;draftThumbnails();schedulePreview();}
  function autoTemplateFor(count){if(count<=1)return 'letter';if(count===2)return 'anniversary';if(count===3)return 'daily';if(count===4)return 'quad';if(count===5)return 'five';return 'six';}
  function applyAutoTemplate(){if(!editing||!draftPhotos.length)return;const next=autoTemplateFor(draftPhotos.length);if(next!==draftTemplate){draftTemplate=next;updateTemplateButton();}}
  async function openEditor(record=null,template='daily'){
    if(!await guard())return;if(!loaded){toast('本地存储尚未准备好，请稍后重试。');return;}
    stopAutoplay();generation++;clearTimeout(previewTimer);editing=true;setCoverEditorMode(false);updatePageEdit();editingId=record?.id||null;draftPhotos=(record?.photos||[]).map(p=>({src:p.src,crop:{...p.crop}}));dirty=false;processing=false;draftPart=0;
    el('album-form').reset();el('album-date').value=record?.date||new Date().toLocaleDateString('sv-SE');el('album-title').value=record?.title||'';el('album-note').value=record?.note||'';const selected=record?.template||template;draftTemplate=record?selected:ALBUM_TEMPLATE_CHOICES.includes(selected)?selected:autoTemplateFor(draftPhotos.length);if(!record)applyAutoTemplate();updateTemplateButton();
    el('album-editor-title').textContent=record?(birdMode?'编辑小鸟照片':'编辑故事'):(birdMode?'添加小鸟照片':'添加故事');el('album-form-error').hidden=true;el('album-save').disabled=false;el('album-upload').disabled=false;
    const editorDelete=el('album-editor-delete');if(editorDelete){editorDelete.hidden=!record;editorDelete.disabled=false;}
    el('album-editor').hidden=false;page.classList.add('album-editing');draftThumbnails();await preview();
  }
  async function openCoverEditor(){
    if(!await guard())return;if(!loaded){toast('本地存储尚未准备好，请稍后重试。');return;}
    stopAutoplay();generation++;clearTimeout(previewTimer);editing=true;setCoverEditorMode(true);updatePageEdit();editingId=null;draftPhotos=coverPhoto?[{src:coverPhoto.src,crop:{...(coverPhoto.crop||{x:.5,y:.5,zoom:1})}}]:[];dirty=false;processing=false;draftPart=0;
    el('album-form').reset();el('album-editor-title').textContent='编辑封面';el('album-form-error').hidden=true;el('album-save').disabled=false;el('album-upload').disabled=false;
    const editorDelete=el('album-editor-delete');if(editorDelete)editorDelete.hidden=true;
    el('album-editor').hidden=false;page.classList.add('album-editing');draftThumbnails();await preview();el('album-upload').focus({preventScroll:true});
  }
  function resetEditor(){generation++;paintVersion++;clearTimeout(previewTimer);endFilePick();editing=false;dirty=false;processing=false;draftPhotos=[];editingId=null;setCoverEditorMode(false);el('album-files').value='';const editorDelete=el('album-editor-delete');if(editorDelete)editorDelete.hidden=true;el('album-editor').hidden=true;page.classList.remove('album-editing','album-editing-cover');}
  async function closeEditor(){if(!await guard())return false;resetEditor();updateInfo();await paint(pages,index);return true;}
  el('album-form').addEventListener('input',()=>{dirty=true;schedulePreview();});
  let pickClearTimer=0;
  function endFilePick(){pickingFiles=false;clearTimeout(pickClearTimer);}
  function scheduleEndFilePick(delay=400){
    clearTimeout(pickClearTimer);
    pickClearTimer=setTimeout(()=>{pickingFiles=false;},delay);
  }
  el('album-upload').onclick=()=>{
    pickingFiles=true;clearTimeout(pickClearTimer);
    el('album-files').click();
    // Canceling the system picker often fires Escape as focus returns; keep the
    // guard up briefly so that keypress does not close the whole editor.
    const onReturn=()=>{scheduleEndFilePick(500);window.removeEventListener('focus',onReturn);};
    window.addEventListener('focus',onReturn);
    scheduleEndFilePick(2000);
  };
  el('album-files').onchange=async()=>{
    endFilePick();
    const files=[...el('album-files').files];if(!files.length)return;
    const limit=editingCover?1:24,gen=++generation,room=Math.max(0,limit-draftPhotos.length);
    processing=true;dirty=true;el('album-save').disabled=true;el('album-upload').disabled=true;el('album-form-error').hidden=true;draftThumbnails();const errors=[];
    if(editingCover&&files.length&&draftPhotos.length){draftPhotos=[];}
    const images=files.filter(file=>/^image\//.test(file.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name||''));
    const accept=editingCover?images.slice(0,1):images.slice(0,Math.max(room,0));
    if(!editingCover&&images.length>room)errors.push('一个故事最多 24 张，超出的照片未添加。');
    if(editingCover&&images.length>1)errors.push('封面只能上传 1 张照片。');
    if(!images.length)errors.push('请选择 JPG、PNG、WebP 或 HEIC 照片。');
    const dateFiles=[];
    for(const file of accept){
      try{
        const src=await compressPhoto(file);if(gen!==generation)return;
        const entry={src,crop:{x:.5,y:.5,zoom:1}};
        if(editingCover)draftPhotos=[entry];else draftPhotos.push(entry);
        dateFiles.push(file);
      }catch(e){errors.push(e.message);}
    }
    if(gen!==generation)return;
    if(!editingCover&&dateFiles.length){
      try{const detected=await resolveAlbumUploadDate(dateFiles);if(gen===generation&&detected)el('album-date').value=detected;}catch{}
    }
    processing=false;el('album-save').disabled=false;el('album-upload').disabled=false;el('album-files').value='';if(!editingCover){applyAutoTemplate();updateTemplateButton();}draftThumbnails();schedulePreview();
    if(errors.length)error([...new Set(errors)].join(' '));
  };
  el('album-form').onsubmit=async event=>{
    event.preventDefault();if(processing||saving||!loaded)return;el('album-form-error').hidden=true;
    if(editingCover){
      try{
        saving=true;el('album-form').inert=true;el('album-save').disabled=true;el('album-upload').disabled=true;
        const next=draftPhotos[0]?{src:draftPhotos[0].src,crop:{...draftPhotos[0].crop}}:null;
        await albumCoverSave(next);coverPhoto=next;dirty=false;resetEditor();rebuild('cover');toast(next?'封面已保存':'已恢复默认封面');
      }catch(e){error(e.message||'封面保存失败，请重试。');}
      finally{saving=false;el('album-form').inert=false;el('album-save').disabled=false;el('album-upload').disabled=false;}
      return;
    }
    const previous=records.find(r=>r.id===editingId);if(!previous&&records.length>=1000){error('相册已达到 1000 个故事，请先备份再整理一些内容。');return;}
    const record=draftRecord();if(!record.title&&!record.note&&!record.photos.length){error('请添加照片、标题或正文。');return;}if(!editingId)record.id=(birdMode?'bird-':'')+(globalThis.crypto?.randomUUID?.()||'album-'+Date.now()+'-'+Math.random().toString(36).slice(2));
    try{validAlbums([record]);saving=true;el('album-form').inert=true;el('album-save').disabled=true;el('album-upload').disabled=true;await albumSave(record);records=records.filter(r=>r.id!==record.id);records.push(record);resetEditor();rebuild(record.id+':0');toast('已保存');}catch(e){error(e.name==='QuotaExceededError'?'浏览器空间不足，请先导出备份，再整理一些照片。':e.message||'保存失败，请重试。');}finally{saving=false;el('album-form').inert=false;el('album-save').disabled=false;el('album-upload').disabled=false;}
  };
  async function removeStory(target){
    const r=target||pages[index]?.record;
    if(busy||!r||r.sample)return;
    if(saving||!await confirmAction('删除故事？',`“${r.title||r.date}”及全部照片和续页将被删除。`,'删除','取消'))return;
    saving=true;
    try{
      await albumRemove(r.id);
      records=records.filter(p=>p.id!==r.id);
      if(editing)resetEditor();
      rebuild('cover');
      if(opened&&!editing)await paint(pages,index);
      toast('这个故事已删除');
    }catch{toast('删除失败，请重试。');}
    finally{saving=false;}
  }
  async function showGallery(mode='templates'){if(saving||!editing)return;galleryMode=mode;galleryPart=0;el('album-gallery-title').textContent='模板';el('album-gallery').showModal();await renderGallery();}
  async function renderGallery(){
    const gen=++galleryGeneration,grid=el('album-gallery-grid');grid.replaceChildren();const list=galleryMode==='templates'?ALBUM_TEMPLATE_CHOICES.map(kind=>albumPaginate(samples.filter(r=>r.template===kind),albumMeasure)[0]):pages,per=18,start=galleryPart*per,end=Math.min(start+per,list.length);
    el('album-gallery-prev').disabled=start===0;el('album-gallery-next').disabled=end===list.length;el('album-gallery-count').textContent=`${start+1}—${end} / ${list.length}`;
    for(let i=start;i<end;i++){
      const p=list[i],b=button(grid,'',async()=>{el('album-gallery').close();if(galleryMode==='templates'){if(editing&&draftTemplate!==p.record.template){draftTemplate=p.record.template;updateTemplateButton();dirty=true;draftPart=0;schedulePreview();}}else await changePage(i,false);});if(galleryMode==='templates'){const selected=p.record.template===draftTemplate;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));}const img=make(b,'img');img.alt='';make(b,'strong',galleryMode==='templates'?ALBUM_TEMPLATES[p.record.template].name:p.cover?'相册封面':p.record.title||p.record.date);if(galleryMode!=='templates'&&!p.cover)make(b,'small',p.record.date);
      const rendered=await renderAlbumPage(p,{cover:!!p.cover,pageNumber:i});if(gen!==galleryGeneration||!el('album-gallery').open)return;const thumbnail=document.createElement('canvas');thumbnail.width=430;thumbnail.height=311;const context=thumbnail.getContext('2d');context.fillStyle='#fffaf0';context.fillRect(0,0,430,311);if(p.cover)context.drawImage(rendered.canvas,rendered.canvas.width/2,0,rendered.canvas.width/2,rendered.canvas.height,107.5,0,215,311);else context.drawImage(rendered.canvas,0,0,430,311);img.src=thumbnail.toDataURL('image/jpeg',.86);
    }
  }
  function showPhoto(record,at){if(!record.photos.length)return;lightboxRecord=record;lightboxIndex=at;renderPhoto();el('album-lightbox').showModal();}
  function feedStories(){
    const visible=[...records].filter(r=>!r.sample&&(birdMode?isBirdRecord(r):!isBirdRecord(r)&&!isWallRecord(r)));
    return birdMode?visible.sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)):visible.sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
  }
  function mosaicCount(total){if(total<=0)return 0;return Math.min(9,total);}
  function renderFeed(){
    const root=el('album-feed-scroll');if(!root)return;
    const gen=++feedGeneration;root.replaceChildren();
    const stories=feedStories();
    if(!stories.length){make(root,'p',birdMode?'还没有小鸟的照片。点右上角「＋」添加第一张吧。':'还没有故事。点「写一页」留下第一天吧。','album-feed-empty');return;}
    let lastYear='';
    for(const story of stories){
      if(gen!==feedGeneration)return;
      const year=story.date.slice(0,4);
      if(year!==lastYear){lastYear=year;make(root,'div',`${year}年`,'album-feed-year');}
      const item=make(root,'article',undefined,'album-feed-item');
      item.tabIndex=0;item.setAttribute('role','button');item.setAttribute('aria-label',`${story.date} ${story.title||'相册故事'}`);
      item.onclick=()=>openStoryFromFeed(story);
      item.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openStoryFromFeed(story);}};
      const dateCol=make(item,'div',undefined,'album-feed-date');
      make(dateCol,'span',story.date.slice(8,10),'album-feed-day');
      make(dateCol,'span',`${+story.date.slice(5,7)}月`,'album-feed-month');
      const photos=story.photos||[];
      const shown=mosaicCount(photos.length);
      const mosaic=make(item,'div',undefined,'album-feed-mosaic');
      mosaic.dataset.count=String(shown||1);
      if(!photos.length){
        const blank=make(mosaic,'div');blank.style.cssText='grid-column:1/-1;grid-row:1/-1;background:#e8e2d2';
      }else{
        photos.slice(0,shown).forEach((photo,i)=>{
          const img=make(mosaic,'img');
          img.src=photo.src;img.alt='';img.loading='lazy';
          if(i===shown-1&&photos.length>shown){img.className='album-feed-more';img.dataset.more=`+${photos.length-shown+1}`;}
          img.onclick=event=>{event.stopPropagation();showPhoto(story,i);};
        });
      }
      const copy=make(item,'div',undefined,'album-feed-copy');
      make(copy,'strong',story.title||story.date.replaceAll('-','.'));
      if(story.note)make(copy,'p',story.note);
    }
  }
  async function openStoryFromFeed(story){
    closeFeed();
    const at=pages.findIndex(p=>p.record?.id===story.id&&p.part===0);
    if(at>=0)await changePage(at,false);
  }
  function openFeed(){
    if(!opened||editing||saving)return;
    stopAutoplay();feedOpen=true;page.classList.add('album-feeding');
    el('album-feed').hidden=false;renderFeed();
    el('album-feed-back').focus({preventScroll:true});
  }
  function closeFeed(){
    if(!feedOpen)return;
    feedOpen=false;feedGeneration++;page.classList.remove('album-feeding');
    el('album-feed').hidden=true;el('album-feed-scroll').replaceChildren();
  }
  function renderPhoto(){
    const r=lightboxRecord;if(!r)return;
    const photo=r.photos[lightboxIndex];
    el('album-lightbox-title').textContent=r.title||r.date;
    el('album-lightbox-image').src=photo.src;
    el('album-lightbox-image').alt=(r.title||r.date)+'，第 '+(lightboxIndex+1)+' 张';
    el('album-photo-number').textContent=`${lightboxIndex+1} / ${r.photos.length}`;
    el('album-photo-prev').disabled=lightboxIndex===0;el('album-photo-next').disabled=lightboxIndex===r.photos.length-1;
  }
  function nextPhoto(delta){lightboxIndex=Math.max(0,Math.min(lightboxRecord.photos.length-1,lightboxIndex+delta));renderPhoto();}
  async function openCrop(at){const photo=draftPhotos[at],gen=generation;if(!photo||processing||saving)return;const image=new Image();image.src=photo.src;try{await image.decode();}catch{error('这张照片无法读取。');return;}if(!editing||gen!==generation||draftPhotos[at]!==photo)return;const aspect=albumSlotAspect(draftTemplate,at);cropState={at,image,crop:{...photo.crop},aspect};el('album-crop-zoom').value=cropState.crop.zoom;drawCrop();el('album-crop').showModal();}
  function cropGeometry(){const fw=Math.min(710,420*cropState.aspect),fh=fw/cropState.aspect;return {x:(840-fw)/2,y:(500-fh)/2,width:fw,height:fh};}
  function drawCrop(){
    if(!cropState)return;const c=el('album-crop-canvas'),ctx=c.getContext('2d'),g=cropGeometry(),im=cropState.image,scale=Math.max(g.width/im.naturalWidth,g.height/im.naturalHeight)*cropState.crop.zoom;
    ctx.fillStyle='#e2ddce';ctx.fillRect(0,0,840,500);ctx.drawImage(im,g.x-(im.naturalWidth*scale-g.width)*cropState.crop.x,g.y-(im.naturalHeight*scale-g.height)*cropState.crop.y,im.naturalWidth*scale,im.naturalHeight*scale);
    ctx.fillStyle='rgba(52,62,45,.38)';ctx.fillRect(0,0,840,g.y);ctx.fillRect(0,g.y+g.height,840,500-g.y-g.height);ctx.fillRect(0,g.y,g.x,g.height);ctx.fillRect(g.x+g.width,g.y,840-g.x-g.width,g.height);ctx.strokeStyle='#fffdf0';ctx.lineWidth=2;ctx.strokeRect(g.x,g.y,g.width,g.height);ctx.lineWidth=1;ctx.strokeStyle='rgba(255,251,233,.7)';for(const t of [1/3,2/3]){ctx.beginPath();ctx.moveTo(g.x+g.width*t,g.y);ctx.lineTo(g.x+g.width*t,g.y+g.height);ctx.moveTo(g.x,g.y+g.height*t);ctx.lineTo(g.x+g.width,g.y+g.height*t);ctx.stroke();}
  }
  const cropCanvas=el('album-crop-canvas');let cropDown=null;
  cropCanvas.onpointerdown=event=>{if(!cropState||cropDown)return;cropDown={id:event.pointerId,x:event.clientX,y:event.clientY,crop:{...cropState.crop}};cropCanvas.setPointerCapture(event.pointerId);};
  cropCanvas.onpointermove=event=>{if(!cropDown||!cropState||cropDown.id!==event.pointerId)return;const g=cropGeometry(),im=cropState.image,scale=Math.max(g.width/im.naturalWidth,g.height/im.naturalHeight)*cropState.crop.zoom,ratio=840/cropCanvas.getBoundingClientRect().width,dx=(event.clientX-cropDown.x)*ratio,dy=(event.clientY-cropDown.y)*ratio;const clamp=x=>Math.max(0,Math.min(1,x)),overflowX=im.naturalWidth*scale-g.width,overflowY=im.naturalHeight*scale-g.height;cropState.crop.x=overflowX>.1?clamp(cropDown.crop.x-dx/overflowX):.5;cropState.crop.y=overflowY>.1?clamp(cropDown.crop.y-dy/overflowY):.5;drawCrop();};
  cropCanvas.onpointerup=cropCanvas.onpointercancel=()=>cropDown=null;
  cropCanvas.onkeydown=event=>{if(!cropState)return;const shifts={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]};if(shifts[event.key]){event.preventDefault();const [x,y]=shifts[event.key];cropState.crop.x=Math.max(0,Math.min(1,cropState.crop.x+x));cropState.crop.y=Math.max(0,Math.min(1,cropState.crop.y+y));drawCrop();}};
  el('album-crop-zoom').oninput=()=>{if(cropState){cropState.crop.zoom=+el('album-crop-zoom').value;drawCrop();}};el('album-crop-reset').onclick=()=>{if(cropState){cropState.crop={x:.5,y:.5,zoom:1};el('album-crop-zoom').value=1;drawCrop();}};el('album-crop-apply').onclick=()=>{if(cropState&&draftPhotos[cropState.at]){draftPhotos[cropState.at].crop={...cropState.crop};dirty=true;draftThumbnails();schedulePreview();}el('album-crop').close();};
  el('album-crop-close').onclick=()=>el('album-crop').close();el('album-crop').addEventListener('close',()=>{cropState=null;cropDown=null;});
  async function migrateBirdMemories(){
    let old=[];
    try{old=await memoryLoad();}catch{return;}
    for(const memory of old){
      if(!memory||memory.objectId!=='bird'||!memory.photo)continue;
      const id='bird-memory-'+memory.id;
      if(records.some(r=>r.id===id))continue;
      const record={id,date:memory.date,title:memory.title||'小鸟',note:memory.note||'',template:'letter',photos:[{src:memory.photo,crop:{x:.5,y:.5,zoom:1}}],createdAt:memory.createdAt||new Date().toISOString(),updatedAt:memory.updatedAt||new Date().toISOString()};
      try{validAlbums([record]);await albumSave(record);records.push(record);}catch(error){console.warn('bird memory migration skipped',error);}
    }
  }
  async function openBird(){
    await ready;
    if(!loaded){toast('相册存储还没有准备好，请稍后再试。');return false;}
    if(opened&&!birdMode){if(!await close(false))return false;}
    birdMode=true;samplesHidden=true;page.classList.add('album-bird');
    await migrateBirdMemories();
    el('album-title-heading').textContent='小鸟的成长';
    el('album-feed-title').textContent='成长时间轴';
    el('album-feed-add').hidden=false;
    rebuild('cover');
    if(!opened)await open(false,{cover:true});
    openFeed();
    return true;
  }
  async function closeBird(){
    if(!birdMode)return true;
    if(feedOpen)closeFeed();
    if(!await guard())return false;
    resetEditor();
    opened=false;birdMode=false;page.hidden=true;view?.setActive(false);
    page.classList.remove('album-bird');
    el('album-title-heading').textContent='相册';
    el('album-feed-title').textContent='时间轴';
    el('album-feed-add').hidden=true;
    for(const id of ['album-crop','album-gallery','album-lightbox'])el(id).close();
    onClose();
    return true;
  }
  async function open(updateURL=true,{cover=false}={}){if(opened)return true;if(cover)index=0;opened=true;onOpen();page.hidden=false;if(updateURL&&location.hash!=='#album')history.pushState(null,'','#album');if(!view){try{view=createAlbumScene(el('album-stage'),{onPhoto:at=>{
        const page=pages[index];
        if(page?.cover){
          const cover=currentCoverPhoto();
          if(cover?.src)showPhoto({id:'album-cover',title:'相册封面',date:'',photos:[{src:cover.src}]},0);
          return;
        }
        const r=page?.record;if(r)showPhoto(r,at);
      },onSwipe:dir=>{if(!editing&&!busy){stopAutoplay();changePage(index+dir);}},onState:setBusy,onLayout:bounds=>{page.style.setProperty('--album-book-bottom',`${bounds.bottom}px`);updatePageEdit();},getCoverPhoto:currentCoverPhoto});}catch(e){console.error(e);toast('当前浏览器无法显示 3D，已使用平面阅读模式。');}}view?.setActive(true);timeline();updateInfo();await paint(pages,index);el('album-add').focus({preventScroll:true});return true;}
  async function close(updateURL=true){if(birdMode)return closeBird();if(!opened)return true;if(feedOpen){closeFeed();return true;}if(!await guard())return false;stopAutoplay();resetEditor();opened=false;page.hidden=true;view?.setActive(false);for(const id of ['album-crop','album-gallery','album-lightbox'])el(id).close();galleryGeneration++;if(updateURL&&location.hash==='#album')history.replaceState(null,'',location.pathname+location.search);onClose();return true;}
  el('album-back').onclick=()=>birdMode?closeBird():close();el('album-prev').onclick=()=>{stopAutoplay();changePage(index-1);};el('album-next').onclick=()=>{stopAutoplay();changePage(index+1);};el('album-autoplay').onclick=()=>toggleAutoplay();syncAutoplayButton();el('album-year').onchange=renderMonths;el('album-add').onclick=()=>openEditor();
  el('album-feed-open').onclick=()=>openFeed();el('album-feed-back').onclick=()=>birdMode?closeBird():closeFeed();el('album-feed-add').onclick=()=>openEditor();
  el('album-close-editor').onclick=closeEditor;el('album-draft-prev').onclick=()=>{draftPart--;preview();};el('album-draft-next').onclick=()=>{draftPart++;preview();};
  el('album-editor-delete').onclick=()=>{const r=records.find(item=>item.id===editingId);if(r)removeStory(r);};
  if(el('album-templates'))el('album-templates').onclick=()=>showGallery('templates');el('album-gallery-close').onclick=()=>el('album-gallery').close();el('album-gallery-prev').onclick=()=>{galleryPart--;renderGallery();};el('album-gallery-next').onclick=()=>{galleryPart++;renderGallery();};el('album-gallery').addEventListener('close',()=>galleryGeneration++);
  el('album-lightbox-close').onclick=()=>el('album-lightbox').close();el('album-photo-prev').onclick=()=>nextPhoto(-1);el('album-photo-next').onclick=()=>nextPhoto(1);
  const lightboxMedia=document.querySelector('#album-lightbox .album-lightbox-media');
  if(lightboxMedia){
    let swipe=null;
    lightboxMedia.addEventListener('pointerdown',event=>{
      if(event.pointerType==='mouse'&&event.button!==0)return;
      swipe={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    lightboxMedia.addEventListener('pointerup',event=>{
      if(!swipe||swipe.id!==event.pointerId)return;
      const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y;
      swipe=null;
      if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))nextPhoto(dx<0?1:-1);
    });
    lightboxMedia.addEventListener('pointercancel',()=>{swipe=null;});
  }

  document.addEventListener('keydown',event=>{
    if(!opened)return;
    if(el('album-lightbox').open){if(event.key==='ArrowLeft')nextPhoto(-1);if(event.key==='ArrowRight')nextPhoto(1);return;}
    if(modalOpen())return;
    if(event.key==='Escape'&&birdMode&&!editing&&!modalOpen()){event.preventDefault();closeBird();return;}
    if(event.key==='Escape'&&feedOpen&&!editing){event.preventDefault();closeFeed();return;}
    if(event.key==='Escape'&&editing){
      if(pickingFiles){event.preventDefault();endFilePick();return;}
      event.preventDefault();closeEditor();
    }
  });
  window.addEventListener('beforeunload',event=>{if(dirty||saving){event.preventDefault();event.returnValue='';}});
  rebuild('cover');
  const ready=Promise.all([albumLoad(),albumCoverLoad()]).then(([list,cover])=>{records=validAlbums(list);coverPhoto=cover;samplesHidden=true;loaded=true;rebuild();return true;}).catch(e=>{console.error(e);toast('浏览器存储不可用。请关闭旧版小屋窗口后刷新。');return false;});
  return {open,close,openBird,closeBird,ready,toast,fit:()=>view?.fit(),coverBounds:()=>view?.coverBounds(),isWorking:()=>processing||saving,prepareImport:async()=>{if(saving)return false;return !editing||await closeEditor();},isReady:()=>loaded,isOpen:()=>opened,getRecords:()=>records,getCoverPhoto:()=>coverPhoto,replaceRecords:list=>{records=validAlbums(list);rebuild();}};
}
