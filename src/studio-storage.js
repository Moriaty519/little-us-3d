import { detectHomeMode, homeGet, homePut, isHomeMode, isMediaRef, memoryTransaction } from './storage.js';
import { ktvLoad } from './ktv-storage.js';

const STUDIO_VIDEO_TYPE=/^video\/[a-z0-9.+-]+$/;
const STUDIO_MAX=24;

function validItem(item){
  const type=String(item?.type||'');
  const title=typeof item?.title==='string'?item.title.trim().slice(0,40):'';
  const name=(typeof item?.name==='string'?item.name:title).trim().slice(0,180);
  if(!name||name.length>180||!STUDIO_VIDEO_TYPE.test(type))throw new Error('录音台视频格式不正确。');
  if(!isMediaRef(item.src,'video')||(item.src.startsWith('data:')&&!item.src.startsWith('data:'+type+';base64,')))throw new Error('录音台视频内容不完整。');
  const video={name,type,src:item.src};
  if(title)video.title=title;
  if(typeof item.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date))video.date=item.date;
  if(typeof item.createdAt==='string'&&Number.isFinite(Date.parse(item.createdAt)))video.createdAt=item.createdAt;
  const place=typeof item.place==='string'?item.place.trim().slice(0,60):'';
  if(place)video.place=place;
  if(typeof item.poster==='string'&&isMediaRef(item.poster,'image'))video.poster=item.poster;
  if(Number.isFinite(item.size)&&item.size>0)video.size=item.size;
  if(Number.isFinite(item.duration)&&item.duration>0)video.duration=item.duration;
  return video;
}

export function validStudio(record){
  if(record===null)return null;
  if(!record||record.id!=='studio-videos'||typeof record.updatedAt!=='string'||!Number.isFinite(Date.parse(record.updatedAt)))throw new Error('录音台内容格式不正确。');
  if(!Array.isArray(record.videos)||record.videos.length>STUDIO_MAX)throw new Error('录音台最多 24 段视频。');
  return {id:'studio-videos',videos:record.videos.map(validItem),updatedAt:record.updatedAt};
}

export async function studioLoad(){
  await detectHomeMode();
  const raw=isHomeMode()?await homeGet('settings','studio-videos'):await memoryTransaction('readonly',s=>s.get('studio-videos'),'settings');
  if(raw)return validStudio(raw);
  try{
    const legacy=await ktvLoad();
    if(legacy?.video)return {id:'studio-videos',videos:[legacy.video],updatedAt:legacy.updatedAt};
  }catch{}
  return null;
}

export async function studioSave(record){
  await detectHomeMode();
  const value=validStudio(record);
  if(isHomeMode()){await homePut('settings',value);return;}
  await memoryTransaction('readwrite',s=>s.put(value),'settings');
}
