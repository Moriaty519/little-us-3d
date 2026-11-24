/** Resolve a calendar date (YYYY-MM-DD) from a photo file. */

function pad2(value){return String(value).padStart(2,'0');}
function daysInMonth(year,month){return new Date(year,month,0).getDate();}
function validDay(year,month,day){
  year=+year;month=+month;day=+day;
  if(!Number.isInteger(year)||!Number.isInteger(month)||!Number.isInteger(day))return null;
  if(year<1990||year>2100||month<1||month>12||day<1||day>daysInMonth(year,month))return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Prefer explicit date tokens in common camera / chat export names. */
export function dateFromFilename(name=''){
  const base=String(name).replace(/\.[^.]+$/,'').replace(/^\uFEFF/,'');
  const patterns=[
    /(?:^|[^\d])(20\d{2}|19\d{2})[-_./年](\d{1,2})[-_./月](\d{1,2})(?:日|[^\d]|$)/,
    /(?:^|[^\d])(20\d{2}|19\d{2})(\d{2})(\d{2})(?:(?:\d{4}|\d{6}))?(?:[^\d]|$)/
  ];
  for(const pattern of patterns){
    const match=pattern.exec(base);
    if(!match)continue;
    const date=validDay(match[1],match[2],match[3]);
    if(date)return date;
  }
  return null;
}

function readAscii(view,at,count){
  let text='';
  for(let i=0;i<count&&at+i<view.byteLength;i++){
    const code=view.getUint8(at+i);
    if(!code)break;
    text+=String.fromCharCode(code);
  }
  return text;
}

function parseExifDate(text){
  const match=/^(\d{4}):(\d{2}):(\d{2})/.exec(String(text||'').trim());
  return match?validDay(match[1],match[2],match[3]):null;
}

function readIfdDates(view,tiffStart,ifdOffset,little){
  if(ifdOffset<=0||tiffStart+ifdOffset+2>view.byteLength)return {dates:[],exifOffset:0};
  const entries=view.getUint16(tiffStart+ifdOffset,little);
  const dates=[],base=tiffStart+ifdOffset+2;
  let exifOffset=0;
  for(let i=0;i<entries;i++){
    const at=base+i*12;if(at+12>view.byteLength)break;
    const tag=view.getUint16(at,little),type=view.getUint16(at+2,little),count=view.getUint32(at+4,little);
    const value=view.getUint32(at+8,little);
    if(tag===0x8769){exifOffset=value;continue;}
    // DateTime / DateTimeOriginal / DateTimeDigitized
    if((tag===0x0132||tag===0x9003||tag===0x9004)&&type===2&&count>=10){
      const dataAt=count>4?tiffStart+value:at+8;
      const date=parseExifDate(readAscii(view,dataAt,count));
      if(date)dates.push(date);
    }
  }
  return {dates,exifOffset};
}

async function datesFromExif(file){
  if(!file||!(file.type==='image/jpeg'||/\.jpe?g$/i.test(file.name||'')))return [];
  const buffer=await file.slice(0,128*1024).arrayBuffer();
  const view=new DataView(buffer);
  if(view.byteLength<4||view.getUint16(0)!==0xFFD8)return [];
  let offset=2;
  while(offset+4<=view.byteLength){
    if(view.getUint8(offset)!==0xFF){offset++;continue;}
    const marker=view.getUint8(offset+1);
    if(marker===0xDA||marker===0xD9)break;
    const size=view.getUint16(offset+2);
    if(size<2||offset+2+size>view.byteLength)break;
    if(marker===0xE1){
      const start=offset+4;
      const header=start+6<=view.byteLength?String.fromCharCode(...new Uint8Array(buffer,start,6)):'';
      if(header==='Exif\0\0'){
        const tiffStart=start+6;
        const little=view.getUint16(tiffStart)===0x4949;
        if(view.getUint16(tiffStart+2,little)!==0x002A)break;
        const ifd0=view.getUint32(tiffStart+4,little);
        const primary=readIfdDates(view,tiffStart,ifd0,little);
        const dates=[...primary.dates];
        if(primary.exifOffset)dates.push(...readIfdDates(view,tiffStart,primary.exifOffset,little).dates);
        return [...new Set(dates.filter(Boolean))];
      }
    }
    offset+=2+size;
  }
  return [];
}

/**
 * Auto date for an uploaded photo.
 * One clear EXIF day wins; otherwise (missing / conflicting EXIF) prefer the filename.
 */
export async function resolvePhotoDate(file){
  const named=dateFromFilename(file?.name||'');
  let exif=[];
  try{exif=await datesFromExif(file);}catch{exif=[];}
  const unique=[...new Set(exif)];
  if(unique.length===1)return unique[0];
  if(named)return named;
  return null;
}

/** Pick one story date from a batch of uploaded files. */
export async function resolveAlbumUploadDate(files){
  const list=[...files].filter(Boolean);
  const dates=[];
  for(const file of list){
    const date=await resolvePhotoDate(file);
    if(date)dates.push(date);
  }
  if(!dates.length)return null;
  const unique=[...new Set(dates)];
  if(unique.length===1)return unique[0];
  const firstNamed=dateFromFilename(list[0]?.name||'');
  if(firstNamed)return firstNamed;
  return dates[0];
}
