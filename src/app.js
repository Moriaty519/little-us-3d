import { createStudioApp } from './studio-app.js';
import { createGumballApp } from './gumball-app.js';
import { createOpening } from './opening.js';
import { createRoom } from './scene.js';
import { confirmAction,installDateSelect,modalOpen } from './ui.js';
import { memoryLoad, memorySave, memoryRemove, validBackup, detectHomeMode, isHomeMode } from './storage.js';
import { homeUploadDataUrl, homeUploadFile } from './home-store.js';
import { createAlbumApp } from './album-app.js';
import { createBirdTimeline } from './bird-timeline.js';
import { createTravelApp } from './travel-app.js';
import { validFullBackup, mergeRecords, saveFullBackup, CITY_BY_ID } from './travel-storage.js';
import { TRAVEL_LANDMARK_IDS } from './travel-scene.js';
import { createCinemaApp } from './cinema-app.js';
import { mergeCinema } from './cinema-storage.js';
import { createPageTransition } from './page-transition.js';
import { createBirdTour } from './bird-tour.js';
import { BUILT_IN_DRAWER_PHOTOS, BUILT_IN_WALL_PHOTOS, BUILT_IN_VASE_PHOTOS } from './built-in-photos.js';

// A real document refresh always lands back on the opening letter and home.
// Feature clicks use history.pushState and do not reload the document.
if(location.hash)history.replaceState(null,'',location.pathname+location.search);

// Long-press on a phone should orbit or scroll, not open the copy callout.
// Fields stay selectable so titles and stories can still be edited.
// One rule for every control: a pointer click hides the focus ring and drops focus.
// Tab and arrow keys leave keyboard focus rings in place. Text fields stay focused.
const textField='input,textarea,select,[contenteditable="true"]';
function setPointerFocus(on){document.documentElement.classList.toggle('using-pointer',on);}
function blurTouched(control){
  if(!control||control.matches(textField))return;
  const drop=()=>{if(document.activeElement===control)control.blur();};
  drop();setTimeout(drop,0);setTimeout(drop,120);
}
document.addEventListener('pointerdown',()=>setPointerFocus(true),true);
document.addEventListener('touchstart',()=>setPointerFocus(true),{capture:true,passive:true});
// A phone puts focus back on the button after the tap. Clear it again once that has happened.
document.addEventListener('touchend',event=>{
  const control=event.target instanceof Element&&event.target.closest('button,a,summary');
  if(control)blurTouched(control);
},{capture:true,passive:true});
document.addEventListener('click',event=>{
  if(!event.detail)return;
  const control=event.target instanceof Element&&event.target.closest('button,a,summary');
  if(control)blurTouched(control);
});
document.addEventListener('keydown',event=>{if(event.key==='Tab'||event.key.startsWith('Arrow'))setPointerFocus(false);},true);
document.addEventListener('contextmenu',event=>{if(!(event.target instanceof Element)||!event.target.closest('input,textarea,select,[contenteditable="true"]'))event.preventDefault();});
document.addEventListener('selectstart',event=>{if(!(event.target instanceof Element)||!event.target.closest('input,textarea,select,[contenteditable="true"]'))event.preventDefault();});

const $=id=>document.getElementById(id);
const ICONS={mail:'<rect x="2" y="4" width="16" height="12" rx="2"/><path d="m3 5 7 6 7-6"/>',back:'<path d="m10.5 4-6 6 6 6M4.5 10h11"/>',map:'<path d="m2 5 5-2 6 2 5-2v14l-5 2-6-2-5 2ZM7 3v14M13 5v14"/>',search:'<circle cx="8" cy="8" r="5"/><path d="m12 12 5 5"/>',home:'<path d="m3 10 7-7 7 7v7H3z"/><path d="M8 17v-6h4v6"/>',box:'<rect x="3" y="4" width="14" height="13" rx="3"/><path d="M7 4V2h6v2M3 9h14M8 12h4"/>',plus:'<path d="M10 4v12M4 10h12"/>',minus:'<path d="M4 10h12"/>',close:'<path d="m5 5 10 10M15 5 5 15"/>',reset:'<path d="M4 7a7 7 0 1 1-1 6M4 3v4h4"/>',heart:'<path d="M10 17S2 12 2 7a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10Z"/>',music:'<path d="M8 14V4l8-2v10M8 7l8-2"/><ellipse cx="5" cy="15" rx="3" ry="2"/><ellipse cx="13" cy="13" rx="3" ry="2"/>',mic:'<rect x="7" y="2" width="6" height="11" rx="3"/><path d="M4 9v1a6 6 0 0 0 12 0V9M10 16v3M7 19h6"/>',film:'<rect x="2" y="3" width="16" height="12" rx="2"/><path d="m8 6 5 3-5 3ZM10 15v3M6 18h8"/>',bird:'<path d="M4 16c1-3 2-4 3-5V7a4 4 0 0 1 7-3l3 2-3 1c0 7-4 10-10 9Z"/><path d="M7 11c0 2 2 3 4 2M9 16v2M12 16v2"/><circle cx="11" cy="5" r=".6"/>',photo:'<rect x="2" y="3" width="16" height="14" rx="2"/><circle cx="7" cy="7" r="1.5"/><path d="m3 15 5-5 3 3 3-4 4 5"/>',move:'<path d="M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3"/>',arrow:'<path d="M3 10h14m-5-5 5 5-5 5"/>',vase:'<path d="M7 2h6M8 2v3c0 1.6-2 2.2-2 4.1v5c0 1.8 1.6 2.6 4 2.6s4-.8 4-2.6v-5C14 7.2 12 6.6 12 5V2M10 8.4c-1 .7-1.6 1.7-1.7 2.9"/>',moon:'<path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5a6.5 6.5 0 1 0 8.1 8.1Z"/>',sun:'<circle cx="10" cy="10" r="3.4"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/>',download:'<path d="M10 2v11m-4-4 4 4 4-4M3 13v4h14v-4"/>',upload:'<path d="M10 13V2m-4 4 4-4 4 4M3 13v4h14v-4"/>'};
function icon(name){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+(ICONS[name]||ICONS.heart)+'</svg>';}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
installDateSelect('album-date');
installDateSelect('memory-date');
const OBJECTS={guitar:{name:'吉他',icon:'music'},studio:{name:'录音台',icon:'mic'},screen:{name:'幕布',icon:'film'},photos:{name:'照片墙',icon:'photo'},vase:{name:'花瓶',icon:'vase'},bird:{name:'小鸟屋',icon:'home'},sofa:{name:'沙发',icon:'heart'}};
let albumRoomPages=[],memories=[],selectedId=null,roomView,birdTour,travelApp,albumApp,birdTimeline,cinemaApp,studioApp,gumballApp,openingApp,pageTransition,editingId=null,formObjectId=null,draftPhoto=null,photoTask=null,photoGeneration=0,storageReady=false,memoryDirty=false,memorySaving=false,importing=false,photoViewerPhotos=[],photoViewerIndex=0;
let nightChoice=false;try{nightChoice=localStorage.getItem('little-us-mood')==='night';}catch{}
function localDate(){const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}
let toastTimer;
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4000);}
function sortedMemories(){return [...memories].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));}
function addText(parent,tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;parent.append(el);return el;}
function objectMemory(objectId){return sortedMemories().find(record=>record.objectId===objectId)||null;}
function renderDrawerPhotos(){
  $('object-title').textContent='十年前初次相遇珍贵影像';
  const box=$('object-memories');box.replaceChildren();$('object-add').hidden=true;
  const grid=document.createElement('div');grid.className='drawer-photo-grid';
  BUILT_IN_DRAWER_PHOTOS.forEach((photo,index)=>{
    const card=document.createElement('article');card.className='drawer-photo';
    const img=document.createElement('img');img.src=photo.src;img.alt=photo.alt||`抽屉照片${index+1}`;img.loading='lazy';img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','放大查看这张照片');img.onclick=()=>openPhotoViewer(BUILT_IN_DRAWER_PHOTOS,index);card.append(img);grid.append(card);
  });
  box.append(grid);
}
function renderVaseEasterEgg(){
  $('object-title').textContent='给小哭包送的第一束花';
  const box=$('object-memories');box.replaceChildren();$('object-add').hidden=true;
  const wrap=document.createElement('div');wrap.className='vase-photo-single';
  BUILT_IN_VASE_PHOTOS.forEach((photo,index)=>{const img=document.createElement('img');img.src=photo.src;img.alt=photo.alt||'花瓶彩蛋照片';img.loading='lazy';img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','放大查看这张照片');img.onclick=()=>openPhotoViewer(BUILT_IN_VASE_PHOTOS,index);wrap.append(img);});
  box.append(wrap);
}
function openPhotoViewer(list,index=0){const viewer=$('photo-viewer'),image=$('photo-viewer-image');if(!viewer||!image||!list?.length)return;photoViewerPhotos=list;photoViewerIndex=Math.max(0,Math.min(list.length-1,index));const photo=photoViewerPhotos[photoViewerIndex];image.src=photo.src;image.alt=photo.alt||'';$('photo-viewer-count').textContent=`${photoViewerIndex+1} / ${photoViewerPhotos.length}`;$('photo-viewer-prev').disabled=photoViewerIndex===0;$('photo-viewer-next').disabled=photoViewerIndex===photoViewerPhotos.length-1;if(!viewer.open)viewer.showModal();}
function stepPhotoViewer(delta){if(!photoViewerPhotos.length)return;const next=Math.max(0,Math.min(photoViewerPhotos.length-1,photoViewerIndex+delta));if(next===photoViewerIndex)return;openPhotoViewer(photoViewerPhotos,next);}
function renderObject(){
  if(!selectedId)return;
  if(selectedId==='drawer-photos'){renderDrawerPhotos();return;}
  if(selectedId==='vase'){renderVaseEasterEgg();return;}
  $('object-add').lastChild.textContent='添加回忆';
  const object=OBJECTS[selectedId],record=objectMemory(selectedId);
  $('object-title').textContent=object.name;
  $('object-memories').replaceChildren();
  $('object-add').hidden=!!record;
  if(!record){addText($('object-memories'),'div','暂无回忆','object-empty');return;}
  const card=document.createElement('article');card.className='object-memory';
  if(record.photo){const img=document.createElement('img');img.src=record.photo;img.alt=record.title||object.name;card.append(img);}
  const text=[record.title,record.note].filter(Boolean).join('\n');
  if(text)addText(card,'p',text);
  const edit=addText(card,'button','编辑');edit.type='button';edit.className='object-edit';edit.setAttribute('aria-label','编辑'+object.name+'的回忆');edit.onclick=()=>openForm(selectedId,record);
  $('object-memories').append(card);
}
function closeObjectPanel(){const wasDrawer=selectedId==='drawer-photos';$('object-panel').hidden=true;roomView?.selectObject(null);if(wasDrawer&&roomView?.cabinets?.()['tv-drawer-2'])roomView.toggleCabinet('tv-drawer-2');}
function selectObject(id,hit){if(pageTransition?.isActive())return;
  if(id&&(id.startsWith('tv-')||id.startsWith('studio-drawer-'))){
    birdTour?.cancel();$('object-panel').hidden=true;$('furniture-popover').hidden=true;
    if(id==='tv-drawer-2'&&roomView?.cabinets?.()['tv-drawer-2']){
      selectedId='drawer-photos';roomView?.selectObject('drawer-photos');renderDrawerPhotos();$('object-panel').hidden=false;return;
    }
    roomView?.toggleCabinet(id);return;
  }
  if(id==='drawer-photos'){birdTour?.cancel();$('object-panel').hidden=false;$('furniture-popover').hidden=true;selectedId=id;roomView?.selectObject(id);renderDrawerPhotos();return;}
  if(id&&id.startsWith('wall-photo-')){birdTour?.cancel();$('object-panel').hidden=true;$('furniture-popover').hidden=true;const index=Math.max(0,Math.min(BUILT_IN_WALL_PHOTOS.length-1,Number(id.split('-').pop())-1));openPhotoViewer(BUILT_IN_WALL_PHOTOS,index);return;}
  if(id==='sofa'||id==='rug'||id==='table'||id==='wall'||id==='entry-rug'||id==='floor'||id==='cushion-1'||id==='cushion-2'||id==='door'){birdTour?.cancel();$('object-panel').hidden=true;roomView?.selectObject(id);showFurniture(id);return;}if(hit?.action==='bird-tour'){if(!birdTour?.isActive()){if(modalOpen())return;$('object-panel').hidden=true;birdTour?.start();}return;}if(id==='bird'){birdTour?.cancel();$('object-panel').hidden=true;Promise.resolve(birdTimeline?.open()).catch(console.error);return;}birdTour?.cancel();const route={photos:'#album',map:'#map',screen:'#cinema',studio:'#studio',guitar:'#studio',gumball:'#gumball'}[id];if(route){history.pushState(null,'',route);requestRoute();return;}if(!OBJECTS[id])return;selectedId=id;roomView?.selectObject(id);renderObject();$('object-panel').hidden=false;}
function renderMemories(){renderObject();}
function refreshMemories(){renderMemories();}
function showDraftPhoto(){ $('photo-preview').hidden=!draftPhoto;$('upload-placeholder').hidden=!!draftPhoto;$('remove-photo').hidden=!draftPhoto;if(draftPhoto)$('photo-preview').src=draftPhoto;else $('photo-preview').removeAttribute('src');}
function openForm(objectId,record=null){
  if(!objectId||!OBJECTS[objectId])return;
  record=record||objectMemory(objectId);
  if(importing||memorySaving||$('memory-dialog').open)return;if(!storageReady){toast('本地存储尚未就绪。');return;}
  birdTour?.cancel();photoGeneration++;photoTask=null;memoryDirty=false;$('memory-form').inert=false;formObjectId=objectId;editingId=record?.id||null;draftPhoto=record?.photo||null;$('memory-form').reset();
  $('memory-date').value=record?.date||localDate();
  $('memory-title').value=record?.title||'';$('memory-note').value=record?.note||'';
  $('modal-title').textContent=record?'编辑回忆':'添加回忆';$('delete-memory').hidden=!record;$('save-memory').disabled=false;$('save-memory').firstElementChild.textContent='保存';$('form-error').hidden=true;showDraftPhoto();memoryDirty=false;$('memory-dialog').showModal();setTimeout(()=>$('memory-title').focus(),0);
}
function formError(message){$('form-error').textContent=message;$('form-error').hidden=false;}
function fileToDataUrl(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(new Error('无法读取这张照片。'));
    reader.readAsDataURL(file);
  });
}
async function heicToJpeg(file){
  const url=URL.createObjectURL(file),img=new Image();
  try{
    img.src=url;await img.decode();
    const scale=Math.min(1,2200/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fffcf3';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.92);
  }catch{
    throw new Error('无法读取这张 HEIC 照片，请先在系统里转成 JPG 再试。');
  }finally{URL.revokeObjectURL(url);}
}
async function compressPhoto(file, feature='未分类'){
  const okType=['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name||'');
  if(!okType)throw new Error('请选择 JPG、PNG、WebP 或 HEIC 照片。');
  const heic=/heic|heif/i.test(file.type||'')||/\.(heic|heif)$/i.test(file.name||'');
  await detectHomeMode();
  if(isHomeMode()){
    if(!heic)return await homeUploadFile(file,'photos',feature);
    return await homeUploadDataUrl(await heicToJpeg(file),'photos',feature);
  }
  return heic?await heicToJpeg(file):await fileToDataUrl(file);
}
$('memory-form').addEventListener('input',()=>memoryDirty=true);
$('memory-photo').onchange=()=>{memoryDirty=true;const file=$('memory-photo').files[0];if(!file)return;const generation=++photoGeneration;$('form-error').hidden=true;$('save-memory').disabled=true;
  photoTask=compressPhoto(file,'回忆墙').then(photo=>{if(generation===photoGeneration){draftPhoto=photo;showDraftPhoto();}return photo;}).catch(error=>{if(generation===photoGeneration)formError(error.message);return null;}).finally(()=>{if(generation===photoGeneration){$('save-memory').disabled=memorySaving;photoTask=null;$('memory-photo').value='';}});
};
$('remove-photo').onclick=e=>{e.preventDefault();e.stopPropagation();memoryDirty=true;photoGeneration++;photoTask=null;draftPhoto=null;$('memory-photo').value='';$('save-memory').disabled=false;showDraftPhoto();};
$('memory-form').onsubmit=async e=>{
  e.preventDefault();if(memorySaving||importing||!storageReady)return;
  const title=$('memory-title').value.trim();if(!title){formError('请输入标题。');return;}
  const generation=photoGeneration;memorySaving=true;$('memory-form').inert=true;$('save-memory').disabled=true;
  try{
    if(photoTask&&await photoTask===null)return;
    if(generation!==photoGeneration||!$('memory-dialog').open)return;
    const existing=memories.find(m=>m.id===editingId)||objectMemory(formObjectId),now=new Date().toISOString();
    if(!existing&&memories.length>=1000){formError('回忆已满，请先备份并整理。');return;}
    const record={id:existing?.id||(globalThis.crypto?.randomUUID?.()||'memory-'+Date.now()+'-'+Math.random().toString(36).slice(2)),title,date:$('memory-date').value,note:$('memory-note').value.trim(),objectId:formObjectId,photo:draftPhoto,createdAt:existing?.createdAt||now,updatedAt:now};
    validBackup({format:'little-us-backup',version:1,memories:[record]});await memorySave(record);
    const extras=memories.filter(m=>m.objectId===formObjectId&&m.id!==record.id);
    for(const extra of extras)await memoryRemove(extra.id);
    memories=memories.filter(m=>m.objectId!==formObjectId);memories.push(record);
    memoryDirty=false;$('memory-dialog').close();await refreshMemories();toast('已保存');
  }catch(error){formError(error.name==='QuotaExceededError'?'存储空间不足，请先备份并整理照片。':error.message||'保存失败，请重试。');}finally{memorySaving=false;$('memory-form').inert=false;$('save-memory').disabled=false;}
};
async function closeMemoryForm(){if(memorySaving)return false;if(memoryDirty&&!await confirmAction('放弃修改？','未保存的内容会丢失。'))return false;$('memory-dialog').close();return true;}
$('memory-dialog').addEventListener('close',()=>{photoGeneration++;photoTask=null;memoryDirty=false;editingId=null;formObjectId=null;draftPhoto=null;});
$('memory-dialog').addEventListener('cancel',event=>{event.preventDefault();closeMemoryForm();});
$('close-modal').onclick=closeMemoryForm;
$('delete-memory').onclick=async()=>{
  if(memorySaving||!formObjectId)return;
  const name=OBJECTS[formObjectId]?.name||'这件物品';
  if(!await confirmAction('删除回忆？',`${name}的照片和文字会被删除。`,'删除','取消'))return;
  memorySaving=true;
  try{
const ids=memories.filter(m=>m.objectId===formObjectId).map(m=>m.id);
    for(const id of ids)await memoryRemove(id);
    memories=memories.filter(m=>m.objectId!==formObjectId);
    memoryDirty=false;$('memory-dialog').close();await refreshMemories();toast('这段回忆已移除');
  }catch{toast('删除失败，请重试。');}
  finally{memorySaving=false;}
};
window.addEventListener('beforeunload',event=>{if(memoryDirty||memorySaving){event.preventDefault();event.returnValue='';}});
$('object-add').onclick=()=>{if(selectedId==='drawer-photos')return;openForm(selectedId);};
$('close-object').onclick=closeObjectPanel;
$('photo-viewer-close').onclick=()=>$('photo-viewer').close();
$('photo-viewer-prev').onclick=()=>stepPhotoViewer(-1);
$('photo-viewer-next').onclick=()=>stepPhotoViewer(1);
$('photo-viewer').addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();stepPhotoViewer(-1);}if(event.key==='ArrowRight'){event.preventDefault();stepPhotoViewer(1);}});
$('photo-viewer').addEventListener('click',event=>{if(event.target===$('photo-viewer'))$('photo-viewer').close();});
document.addEventListener('keydown',e=>{
  if($('app').hidden||openingApp?.isActive()||modalOpen())return;
  if(e.key==='Escape'){closeObjectPanel();}
});
function backupToast(message){if(studioApp?.isOpen())studioApp.toast(message);else if(cinemaApp?.isOpen())cinemaApp.toast(message);else if(albumApp?.isOpen())albumApp.toast(message);else if(travelApp?.isOpen())travelApp.toast(message);else toast(message);}
function incomingStudio(incoming){
  const videos=[];const seen=new Set();
  const add=video=>{if(video?.src&&!seen.has(video.src)){seen.add(video.src);videos.push(video);}};
  for(const video of incoming.studio?.videos||[])add(video);
  if(!videos.length)return null;
  return {id:'studio-videos',videos,updatedAt:incoming.studio?.updatedAt||new Date().toISOString()};
}
async function exportAll(){
  await Promise.all([memoryReady,travelApp.ready,albumApp.ready,cinemaApp.ready,studioApp.ready]);
  if(!storageReady||!travelApp.isReady()||!albumApp.isReady()||!cinemaApp.isReady()||!studioApp.isReady()){backupToast('本地记录尚未读取完成或存储不可用，请稍后重试。');return;}
  if(importing||memorySaving||travelApp.isWorking()||albumApp.isWorking()||cinemaApp.isWorking()||studioApp.isWorking()){backupToast('请等待保存或照片处理完成。');return;}
  const backup={format:'little-us-backup',version:7,exportedAt:new Date().toISOString(),memories,journeys:travelApp.getRecords(),albums:albumApp.getRecords(),cinema:cinemaApp.getRecord(),studio:studioApp.getRecord()};
  const blob=new Blob([JSON.stringify(backup)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`little-us-全部回忆备份-${localDate()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);backupToast('备份已导出');
}
async function requestImport(){
  if(importing||memorySaving||!$('backup-file'))return;
  if($('memory-dialog').open&&!await closeMemoryForm())return;
  if(!await travelApp.prepareImport()||!await albumApp.prepareImport()||!await cinemaApp.prepareImport()||!await studioApp.prepareImport())return;
  $('backup-file').click();
}
if($('backup-file'))$('backup-file').onchange=async()=>{
  const file=$('backup-file').files[0];if(!file||importing)return;
  importing=true;for(const id of ['app','travel-page','album-page','cinema-page','studio-page','gumball-page'])$(id).inert=true;
  try{
    await Promise.all([memoryReady,travelApp.ready,albumApp.ready,cinemaApp.ready,studioApp.ready]);if(!storageReady||!travelApp.isReady()||!albumApp.isReady()||!cinemaApp.isReady()||!studioApp.isReady())throw new Error('当前浏览器无法保存数据，暂不能导入。');
    if(file.size>150*1024*1024)throw new Error('备份超过 150 MB，请拆分后再导入。');
    const incoming=validFullBackup(JSON.parse(await file.text()));
    const still=src=>typeof src==='string'&&!src.startsWith('data:video/')&&!/\/视频\//.test(src)&&!/\.(mp4|webm|ogv|mov|m4v)(\?|$)/i.test(src);
    const photos=[...incoming.memories.filter(r=>r.photo).map(r=>r.photo),...incoming.journeys.flatMap(r=>r.photos.filter(still)),...incoming.albums.flatMap(r=>r.photos.map(p=>p.src)),...(incoming.cinema?.photos.map(p=>p.src)||[])];
    for(const photo of photos){const img=new Image();img.src=photo;try{await img.decode();}catch{throw new Error('备份里有无法读取的照片，尚未导入任何记录。');}}
    await cinemaApp.checkMusic(incoming.cinema);await studioApp.checkVideos(incoming.studio);
    const mergedMemories=mergeRecords(memories,incoming.memories),mergedJourneys=mergeRecords(travelApp.getRecords(),incoming.journeys),mergedAlbums=mergeRecords(albumApp.getRecords(),incoming.albums);
    const mergedCinema=mergeCinema(cinemaApp.getRecord(),incoming.cinema),mergedStudio=incomingStudio(incoming);
    await saveFullBackup(mergedMemories,mergedJourneys,mergedAlbums,mergedCinema,mergedStudio);memories=mergedMemories;travelApp.replaceRecords(mergedJourneys);updateMapPins();albumApp.replaceRecords(mergedAlbums);await cinemaApp.replaceRecord(mergedCinema);if(mergedStudio)await studioApp.replaceRecord(mergedStudio);await refreshMemories();backupToast('备份已合并');
  }catch(error){backupToast(error instanceof SyntaxError?'这个文件不是有效的回忆备份。':error.message||'导入失败，请重试。');}
  finally{importing=false;for(const id of ['app','travel-page','album-page','cinema-page','studio-page','gumball-page'])$(id).inert=false;$('backup-file').value='';routePage();}
};

const FURNITURE_UI={
  sofa:{name:'沙发',names:['奶油布艺','鼠尾草亚麻','陶土丝绒'],colors:['#e7dbc4','#a9bfa2','#c98c6e']},
  rug:{name:'地毯',names:['奶油格纹','灰绿条纹','陶土菱纹'],colors:['#ebe2cd','#c2d2b9','#c98c6e']},
  table:{name:'茶几',names:['灰米木','原木','胡桃'],colors:['#d9c8ac','#d7a463','#7b4e2d']},
  wall:{name:'墙漆',names:['奶油灰泥','鼠尾草','雾霾蓝'],colors:['#f7f1e6','#e7ecdf','#e3e9ee']},
  'entry-rug':{name:'门口地毯',names:['蓝纹','陶土条纹','灰绿棋盘'],colors:['#5c7386','#c98c6e','#a9bfa2']},
  floor:{name:'地板',names:['暖橡木','灰橡木','胡桃木'],colors:['#d7a463','#cfc4b2','#b0835c']},
  'cushion-1':{name:'左侧坐垫',names:['蓝绿','鼠尾草','奶油'],colors:['#5e8a80','#a9bfa2','#e7dbc4']},
  'cushion-2':{name:'右侧坐垫',names:['芥末','陶土','雾蓝'],colors:['#d5a24d','#c98c6e','#7b93a6']},
  door:{name:'房门',names:['原木','胡桃','奶油'],colors:['#b27e47','#7b4e2d','#f1ead8']}
};
let furnitureChoice={sofa:0,rug:0,table:0};
try{const f=JSON.parse(localStorage.getItem('little-us-furniture')||'{}');for(const k of ['sofa','rug','table','wall','entry-rug','floor','cushion-1','cushion-2','door'])if(Number.isInteger(f[k])&&f[k]>=0&&f[k]<3)furnitureChoice[k]=f[k];}catch{}
function showFurniture(id){
  const cfg=FURNITURE_UI[id];if(!cfg)return;
  $('furniture-title').textContent=cfg.name;
  const box=$('furniture-swatches');box.replaceChildren();
  cfg.colors.forEach((color,i)=>{
    const b=document.createElement('button');
    b.type='button';b.className='furniture-swatch'+(furnitureChoice[id]===i?' active':'');
    b.style.background=color;b.setAttribute('aria-label',cfg.name+'颜色 '+(i+1));
    b.onclick=()=>{
      furnitureChoice[id]=i;roomView?.setFurniture(id,i);
      try{localStorage.setItem('little-us-furniture',JSON.stringify(furnitureChoice));}catch{}
      box.querySelectorAll('.furniture-swatch').forEach((el,j)=>el.classList.toggle('active',j===i));
      const label=$('furniture-current');if(label)label.textContent=(cfg.names||[])[i]||'';
    };
    box.append(b);
  });
  const cur=$('furniture-current');if(cur)cur.textContent=(cfg.names||[])[furnitureChoice[id]]||'';
  $('furniture-popover').hidden=false;
}
$('furniture-close').onclick=()=>{$('furniture-popover').hidden=true;roomView?.selectObject(null);};

try{
  roomView=createRoom($('scene'),selectObject);Promise.resolve(roomView.setDrawerPhotos?.(BUILT_IN_DRAWER_PHOTOS)).catch(console.error);Promise.resolve(roomView.setPhotos?.(BUILT_IN_WALL_PHOTOS.map(photo=>({photo:photo.src})))).catch(console.error);
  birdTour=createBirdTour({room:roomView,home:$('app'),onEnter:id=>selectObject(id)});
  $('mood-toggle').onclick=()=>{nightChoice=!nightChoice;try{localStorage.setItem('little-us-mood',nightChoice?'night':'day');}catch{}showMood(nightChoice);};
  showMood(nightChoice);
  for(const id of ['sofa','rug','table','wall','entry-rug','floor','cushion-1','cushion-2','door'])roomView.setFurniture(id,furnitureChoice[id]);
  $('loading').style.opacity='0';setTimeout(()=>$('loading').hidden=true,550);
}catch(error){console.error(error);$('loading').classList.add('error');$('loading').querySelector('p').textContent='暂时无法显示 3D 小屋。请使用支持 WebGL 的 Chrome、Edge 或 Safari 浏览器，并开启硬件加速。';}
const memoryReady=detectHomeMode().then(async home=>{
  try{
    const records=await memoryLoad();
    memories=validBackup({format:'little-us-backup',version:1,memories:records});
    storageReady=true;
    await refreshMemories();
  }catch(error){
    console.error(error);
    toast(home?'小屋数据读取失败，请查看电脑端服务是否在运行。':'浏览器存储不可用，回忆暂时无法保存。');
  }
});
// The room keeps the chosen mood; 朋友幕布 always screens at night and the
// chosen mood returns once the cinema closes.
function showMood(night){
  roomView?.setNight(night);document.body.classList.toggle('room-night',night);
  const button=$('mood-toggle');button.innerHTML=icon(night?'sun':'moon');button.setAttribute('aria-pressed',String(night));
  button.setAttribute('aria-label',night?'切换到白天':'切换到夜晚');button.title=night?'白天':'夜晚';
}
// The wall map shows the same pins as the 足迹 page.
function updateMapPins(){
  if(!roomView||!travelApp?.isReady())return;
  const ids=new Set([...TRAVEL_LANDMARK_IDS,...travelApp.getRecords().map(record=>record.cityId)]);
  roomView.setMapPins([...ids].map(id=>CITY_BY_ID.get(id)).filter(Boolean).map(city=>[city.lon,city.lat]));
}
function hideRoomForPage(force=false){
  birdTour?.cancel();
  $('object-panel').hidden=true;$('furniture-popover').hidden=true;roomView?.selectObject(null);
  if(!force&&pageTransition?.isActive())return;
  $('app').hidden=true;roomView?.setActive(false);
}
function restoreRoom(){
  if(pageTransition?.isActive()||openingApp?.isActive()||travelApp?.isOpen()||albumApp?.isOpen()||birdTimeline?.isOpen()||cinemaApp?.isOpen()||studioApp?.isOpen()||gumballApp?.isOpen())return;
  $('app').hidden=false;updateMapPins();roomView?.setActive(true);
}
travelApp=createTravelApp({compressPhoto:file=>compressPhoto(file,'足迹'),icon,onOpen:hideRoomForPage,onClose:restoreRoom,onExport:exportAll,onImport:requestImport});
travelApp.ready.then(updateMapPins);
albumApp=createAlbumApp({compressPhoto:file=>compressPhoto(file,'相册'),onCoverChange:(pages,coverPhoto)=>{albumRoomPages=pages;return roomView?.setAlbumPages(pages,coverPhoto);},onOpen:hideRoomForPage,onClose:restoreRoom,onExport:exportAll,onImport:requestImport});
birdTimeline=createBirdTimeline({compressPhoto:file=>compressPhoto(file,'Lumi'),onOpen:hideRoomForPage,onClose:restoreRoom,onPreview:(photos,index)=>openPhotoViewer(photos,index)});
cinemaApp=createCinemaApp({compressPhoto:file=>compressPhoto(file,'影院'),onCoverChange:src=>roomView?.setProjectionPhoto(src),getRoomPhotos:async()=>BUILT_IN_WALL_PHOTOS.map(photo=>({photo:photo.src})),getAlbumPages:async()=>{await albumApp.ready;return albumRoomPages;},onOpen:hideRoomForPage,onClose:restoreRoom,onExport:exportAll,onImport:requestImport});
studioApp=createStudioApp({onOpen:hideRoomForPage,onClose:restoreRoom});
gumballApp=createGumballApp({onOpen:hideRoomForPage,onClose:restoreRoom});
pageTransition=createPageTransition({room:roomView,home:$('app'),hideHome:()=>hideRoomForPage(true)});
async function enterFeature(api,hash,entrance,pageId,focusId){
  birdTour?.cancel();
  if(api.isOpen())return;await api.ready;if(location.hash!==hash)return;
  await pageTransition.enter({entrance,page:$(pageId),open:()=>api.open(false,entrance==='photos'?{cover:true}:undefined),arrivalBounds:()=>entrance==='guitar'?api.guitarBounds?.():entrance==='map'?api.mapBounds?.():api.coverBounds?.(),arrivalProgress:api.arrivalProgress,fit:()=>api.fit(),isCurrent:()=>location.hash===hash,focus:()=>$(focusId).focus({preventScroll:true})});
}
let routing=false,routePending=false;
async function routePage(){
  if(routing){routePending=true;return;}routing=true;
  try{
    if(importing||openingApp?.isActive())return;
    if($('memory-dialog').open&&!await closeMemoryForm()){history.replaceState(null,'',location.pathname+location.search);return;}
    if(location.hash!=='#studio'&&!await studioApp.close(false)){history.replaceState(null,'','#studio');return;}
    if(location.hash!=='#gumball'&&!await gumballApp.close(false)){history.replaceState(null,'','#gumball');return;}
    if(location.hash!=='#cinema'&&!await cinemaApp.close(false)){history.replaceState(null,'','#cinema');return;}
    showMood(nightChoice);
    if(location.hash==='#album'){
      if(!await travelApp.close(false)){history.replaceState(null,'','#map');return;}
      await enterFeature(albumApp,'#album','photos','album-page','album-add');
    }else if(location.hash==='#map'){
      if(!await albumApp.close(false)){history.replaceState(null,'','#album');return;}
      await enterFeature(travelApp,'#map','map','travel-page','travel-add');
    }else if(location.hash==='#cinema'){
      if(!await albumApp.close(false)){history.replaceState(null,'','#album');return;}
      if(!await travelApp.close(false)){history.replaceState(null,'','#map');return;}
      await enterFeature(cinemaApp,'#cinema','screen','cinema-page','cinema-play');
    }else if(location.hash==='#studio'){
      if(!await albumApp.close(false)){history.replaceState(null,'','#album');return;}
      if(!await travelApp.close(false)){history.replaceState(null,'','#map');return;}
      await enterFeature(studioApp,'#studio','studio','studio-page','studio-add');
    }else if(location.hash==='#gumball'){
      if(!await albumApp.close(false)){history.replaceState(null,'','#album');return;}
      if(!await travelApp.close(false)){history.replaceState(null,'','#map');return;}
      await enterFeature(gumballApp,'#gumball','gumball','gumball-page','gumball-back');
    }else{
      if(!await albumApp.close(false)){history.replaceState(null,'','#album');return;}
      if(!await travelApp.close(false)){history.replaceState(null,'','#map');return;}
      restoreRoom();
    }
  }catch(error){console.error(error);pageTransition.cancel();history.replaceState(null,'',location.pathname+location.search);routePending=true;toast('页面加载失败，请重试。');}
  finally{routing=false;if(routePending){routePending=false;routePage();}}
}
function requestRoute(){birdTour?.cancel();pageTransition.cancelIfStale();routePage();}
window.addEventListener('hashchange',requestRoute);window.addEventListener('popstate',requestRoute);
document.addEventListener('keydown',event=>{
  if(!pageTransition.isActive()||event.altKey||event.ctrlKey||event.metaKey)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(event.key==='Escape'){pageTransition.cancel();history.replaceState(null,'',location.pathname+location.search);routePage();}
},true);
openingApp=createOpening({room:roomView,roomContainer:$('scene'),onComplete:()=>{routePage();birdTour?.showCue();}});


$('opening-replay').onclick=()=>{if(importing||memorySaving||modalOpen())return;birdTour?.cancel();$('object-panel').hidden=true;roomView?.selectObject(null);openingApp.start();};

// Keep auxiliary menus out of the way once an action has been selected.
document.addEventListener('click',event=>{for(const menu of document.querySelectorAll('details[open]'))if(!menu.contains(event.target)||event.target.closest('button'))menu.open=false;});
