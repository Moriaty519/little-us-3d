import { albumLoad,albumSave,albumRemove,validAlbums } from './album-storage.js';
import { memoryLoad } from './storage.js';
import { resolvePhotoDate } from './photo-date.js';
import { confirmAction,installDateSelect } from './ui.js';

// A standalone vertical photo timeline for Lumi's growth. Bird photos are
// grouped by shooting day: one album-style record per date, with all photos of
// that day inside it. The album book/template UI is not used here.
export function createBirdTimeline({compressPhoto,onOpen,onClose,onPreview=()=>{}}){
  const $=id=>document.getElementById(id);
  const page=$('bird-page'),list=$('bird-timeline'),empty=$('bird-empty'),dialog=$('bird-dialog');
  const form=$('bird-form'),fileInput=$('bird-file');
  let records=[],opened=false,loaded=false,loading=false,editing=null,draftPhotos=[],processing=false,saving=false,toastTimer=0;
  installDateSelect('bird-date');
  const isBirdRecord=record=>String(record?.id||'').startsWith('bird-');
  const today=()=>new Date().toLocaleDateString('sv-SE');
  const uid=()=>globalThis.crypto?.randomUUID?.()||'bird-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const now=()=>new Date().toISOString();
  function toast(text){const el=$('bird-toast');if(!el)return;el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2000);}
  function error(text){$('bird-error').textContent=text;$('bird-error').hidden=false;}
  function clearError(){$('bird-error').hidden=true;$('bird-error').textContent='';}
  function sortRecords(){records.sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));}
  function uniquePhotos(photos){const seen=new Set();return photos.filter(photo=>photo&&photo.src&&!seen.has(photo.src)&&seen.add(photo.src));}
  function previewRecord(record,index){
    const photos=(record.photos||[]).map(photo=>({src:photo.src,alt:record.title||record.date}));
    onPreview(photos,index);
  }
  function makePreviewable(img,record,index){
    img.classList.add('bird-photo-click');img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','放大查看'+(record.title||record.date)+'的照片');
    img.onclick=()=>previewRecord(record,index);
    img.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();previewRecord(record,index);}};
  }
  function dateParts(date){const [year,month,day]=String(date||'').split('-');return {year:year||'',month:month?String(+month):'',day:day?String(+day):''};}

  async function normalizeBirdRecords(){
    const all=await albumLoad();
    const grouped=new Map();
    for(const record of all.filter(isBirdRecord)){
      if(!record?.date)continue;
      if(!grouped.has(record.date))grouped.set(record.date,[]);
      grouped.get(record.date).push(record);
    }
    const next=[];
    for(const [date,group] of grouped){
      group.sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id)));
      const base={...group[0]};
      const photos=uniquePhotos(group.flatMap(record=>Array.isArray(record.photos)?record.photos:[]));
      base.photos=photos;
      base.title=group.map(record=>record.title).find(Boolean)||'';
      base.note=group.map(record=>record.note).find(Boolean)||'';
      base.date=date;base.template=base.template||'letter';base.updatedAt=now();
      try{validAlbums([base]);await albumSave(base);}catch{}
      for(const extra of group.slice(1))try{await albumRemove(extra.id);}catch{}
      next.push(base);
    }
    try{
      const memories=await memoryLoad();
      for(const memory of memories){
        if(!memory||memory.objectId!=='bird'||!memory.photo||!memory.date)continue;
        let record=next.find(item=>item.date===memory.date);
        if(!record){
          record={id:'bird-memory-'+memory.id,date:memory.date,title:memory.title||'小鸟',note:memory.note||'',template:'letter',photos:[],createdAt:memory.createdAt||now(),updatedAt:now()};
          next.push(record);
        }
        if(!record.photos.some(photo=>photo.src===memory.photo))record.photos.push({src:memory.photo,crop:{x:.5,y:.5,zoom:1}});
        if(!record.title&&memory.title)record.title=memory.title;
        if(!record.note&&memory.note)record.note=memory.note;
        try{validAlbums([record]);await albumSave(record);}catch{}
      }
    }catch{}
    records=next.sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));
  }
  async function load(){
    if(loaded||loading)return;loading=true;
    try{await normalizeBirdRecords();loaded=true;render();}
    catch(error){console.error(error);empty.hidden=false;empty.textContent='小鸟照片暂时无法读取，请稍后重试。';}
    finally{loading=false;}
  }
  function render(){
    list.replaceChildren();
    if(!records.length){empty.hidden=false;empty.textContent='还没有小鸟的照片。点右上角「＋」添加第一张吧。';return;}
    empty.hidden=true;let lastYear='';
    for(const record of records){
      if(!record.photos?.length)continue;
      const parts=dateParts(record.date);
      if(parts.year!==lastYear){lastYear=parts.year;const year=document.createElement('div');year.className='bird-year';year.textContent=`${parts.year} 年`;list.append(year);}
      const article=document.createElement('article');article.className='bird-entry';
      const date=document.createElement('div');date.className='bird-date';const day=document.createElement('strong');day.textContent=parts.day;const month=document.createElement('span');month.textContent=`${parts.month} 月`;date.append(day,month);
      const card=document.createElement('div');card.className='bird-card';
      if(record.photos.length===1){
        const img=document.createElement('img');img.src=record.photos[0].src;img.alt=record.title||record.date;img.loading='lazy';img.decoding='async';makePreviewable(img,record,0);card.append(img);
      }else{
        const grid=document.createElement('div');grid.className='bird-photo-grid';grid.dataset.count=String(record.photos.length);
        record.photos.forEach((photo,index)=>{const img=document.createElement('img');img.src=photo.src;img.alt=record.title||record.date;img.loading='lazy';img.decoding='async';makePreviewable(img,record,index);grid.append(img);});
        card.append(grid);
      }
      const body=document.createElement('div');body.className='bird-body';
      const title=document.createElement('h3');title.textContent=record.title||record.date.replaceAll('-','.');body.append(title);
      if(record.note){const note=document.createElement('p');note.textContent=record.note;body.append(note);}
      const count=document.createElement('span');count.className='bird-photo-count';count.textContent=`${record.photos.length} 张照片`;body.append(count);
      const actions=document.createElement('div');actions.className='bird-actions';
      const edit=document.createElement('button');edit.type='button';edit.className='bird-edit';edit.setAttribute('aria-label','编辑 Lumi 的照片');edit.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.6 14.4 4.5 10.7 12.8 2.4a1.5 1.5 0 0 1 2.1 0l1.6 1.6a1.5 1.5 0 0 1 0 2.1l-8.3 8.3-3.8.9z"/><path d="m11.2 4 3.9 3.9"/></svg>';edit.onclick=()=>openEditor(record);actions.append(edit);
      body.append(actions);card.append(body);article.append(date,card);list.append(article);
    }
  }

  function renderDrafts(){
    const box=$('bird-previews');box.replaceChildren();
    $('bird-upload-placeholder').hidden=false;
    const uploadLabel=$('bird-upload-placeholder').querySelector('strong');
    if(uploadLabel)uploadLabel.textContent=draftPhotos.length?'继续添加照片':'选择照片';
    if(!draftPhotos.length){$('bird-photo-summary').hidden=true;$('bird-date-note').hidden=true;return;}
    draftPhotos.forEach((photo,index)=>{
      const item=document.createElement('div');item.className='bird-draft';
      const img=document.createElement('img');img.src=photo.src;img.alt='';item.append(img);
      const date=document.createElement('span');date.textContent=photo.date||'日期待定';item.append(date);
      const remove=document.createElement('button');remove.type='button';remove.className='bird-draft-remove';remove.setAttribute('aria-label','移除这张照片');remove.textContent='×';remove.onclick=()=>{draftPhotos.splice(index,1);renderDrafts();};item.append(remove);
      box.append(item);
    });
    const dates=[...new Set(draftPhotos.map(photo=>photo.date).filter(Boolean))];
    const summary=$('bird-photo-summary');summary.hidden=false;
    if(editing)summary.textContent=`共 ${draftPhotos.length} 张照片 · 保存到 ${$('bird-date').value}`;
    else summary.textContent=`已选 ${draftPhotos.length} 张 · 按日期合并为 ${Math.max(1,dates.length)} 条记录`;
    const note=$('bird-date-note');
    if(editing){
      note.hidden=true;
    }else if(dates.length===1){
      $('bird-date').value=dates[0];note.textContent=`已识别日期：${dates[0]}`;note.hidden=false;
    }else if(dates.length>1){
      $('bird-date').value=dates[0];note.textContent=`识别到 ${dates.length} 个日期，保存时会按日期分别合并`;note.hidden=false;
    }else{
      note.textContent='没有识别到日期，将使用日期栏的日期';note.hidden=false;
    }
  }
  function openEditor(record=null){
    if(processing||saving)return;
    editing=record;
    draftPhotos=record?(record.photos||[]).map(photo=>({src:photo.src,date:record.date})):[];
    form.reset();$('bird-dialog-title').textContent=record?'编辑 Lumi 的照片':'添加 Lumi 的照片';
    $('bird-date').value=record?.date||today();$('bird-title').value=record?.title||'';$('bird-note').value=record?.note||'';
    $('bird-delete').hidden=!record;$('bird-save').disabled=false;$('bird-file').value='';$('bird-error').hidden=true;renderDrafts();
    dialog.showModal();setTimeout(()=>$('bird-title').focus(),0);
  }
  function closeDialog(){if(processing||saving)return;dialog.close();editing=null;draftPhotos=[];}
  async function addFiles(files){
    if(!files?.length||processing||saving)return;
    processing=true;$('bird-save').disabled=true;clearError();
    try{
      for(const file of files){
        try{
          const src=await compressPhoto(file,'小鸟');
          const date=await resolvePhotoDate(file);
          draftPhotos.push({src,date:date||''});
          renderDrafts();
        }catch(error){error(error.message||`${file.name} 读取失败。`);}
      }
    }finally{processing=false;$('bird-save').disabled=false;fileInput.value='';}
  }
  async function save(event){
    event.preventDefault();if(processing||saving)return;clearError();
    const date=$('bird-date').value;if(!date){error('请选择日期。');return;}
    if(!draftPhotos.length){error('请先选择至少一张照片。');return;}
    if(editing&&draftPhotos.length>24){error('一条记录最多保存 24 张照片。');return;}
    saving=true;$('bird-save').disabled=true;$('bird-delete').disabled=true;
    try{
      const title=$('bird-title').value.trim(),note=$('bird-note').value.trim();
      const photos=draftPhotos.map(photo=>({src:photo.src,crop:{x:.5,y:.5,zoom:1}}));
      if(editing){
        const existing=records.find(record=>record.id===editing.id);
        const conflict=records.find(record=>record.id!==editing.id&&record.date===date);
        if(conflict){
          conflict.photos=uniquePhotos([...(conflict.photos||[]),...photos]);
          conflict.title=title||conflict.title;conflict.note=note||conflict.note;conflict.updatedAt=now();
          validAlbums([conflict]);await albumSave(conflict);await albumRemove(editing.id);
          records=records.filter(record=>record.id!==editing.id);records=records.filter(record=>record.id!==conflict.id);records.push(conflict);
        }else{
          const record={id:editing.id,date,title,note,template:existing?.template||'letter',photos,createdAt:existing?.createdAt||now(),updatedAt:now()};
          validAlbums([record]);await albumSave(record);records=records.filter(item=>item.id!==editing.id);records.push(record);
        }
        toast('已保存');
      }else{
        const fallback=date;
        const groups=new Map();
        for(const photo of draftPhotos){const day=photo.date||fallback;if(!groups.has(day))groups.set(day,[]);groups.get(day).push({src:photo.src,crop:{x:.5,y:.5,zoom:1}});}
        for(const [day,dayPhotos] of groups){
          if(dayPhotos.length>24)throw new Error('同一天最多保存 24 张照片。');
          const existing=records.find(record=>record.date===day);
          if(existing){
            existing.photos=uniquePhotos([...(existing.photos||[]),...dayPhotos]);
            existing.title=title||existing.title;existing.note=note||existing.note;existing.updatedAt=now();
            validAlbums([existing]);await albumSave(existing);
          }else{
            const record={id:'bird-'+uid(),date:day,title,note,template:'letter',photos:dayPhotos,createdAt:now(),updatedAt:now()};
            validAlbums([record]);await albumSave(record);records.push(record);
          }
        }
        toast(groups.size>1?`已加入 ${groups.size} 天的小鸟照片`:'照片已加入时间线');
      }
      records=[...new Map(records.map(record=>[record.id,record])).values()];sortRecords();dialog.close();editing=null;draftPhotos=[];render();
    }catch(error){error(error.name==='QuotaExceededError'?'存储空间不足，请先导出备份并整理照片。':error.message||'保存失败，请重试。');}
    finally{saving=false;$('bird-save').disabled=false;$('bird-delete').disabled=false;}
  }
  async function removeRecord(record){
    if(!record||saving)return;
    if(!await confirmAction('删除这一天的照片？',`${record.date} · ${record.photos?.length||0} 张照片会从 Lumi 的家删除。`,'删除','取消'))return;
    try{saving=true;await albumRemove(record.id);records=records.filter(item=>item.id!==record.id);render();toast('照片已删除');}
    catch{toast('删除失败，请重试。');}
    finally{saving=false;}
  }
  async function open(){
    if(opened){page.hidden=false;return true;}
    await load();opened=true;onOpen?.();page.hidden=false;try{$('bird-back').focus({preventScroll:true});}catch{}return true;
  }
  function close(){if(dialog.open)dialog.close();editing=null;draftPhotos=[];opened=false;page.hidden=true;onClose?.();return true;}
  $('bird-back').onclick=close;$('bird-add').onclick=()=>openEditor();
  $('bird-dialog-close').onclick=closeDialog;$('bird-cancel').onclick=closeDialog;
  form.addEventListener('submit',save);
  fileInput.addEventListener('change',()=>addFiles([...fileInput.files]));
  $('bird-delete').onclick=()=>{if(editing)removeRecord(editing).then(()=>{if(!saving)dialog.close();});};
  document.addEventListener('keydown',event=>{if(!opened||event.key!=='Escape')return;if(dialog.open){event.preventDefault();closeDialog();return;}event.preventDefault();close();});
  const ready=load();
  return {open,close,ready,isOpen:()=>opened,render};
}
