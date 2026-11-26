import { CHINA_REGIONS } from './china-map-data.js';

export const MAP_BOARD_COLOR='#f1e6cf';
export const MAP_REGION_COLORS=['#e6d3a8','#d8c89c','#cfd8b6','#e3c6a0','#c8d4bf','#ecd9b4','#d6cfa6'];
export const MAP_INK='#3a2a1f';

// Drawing and city pins share the same geographic projection and paper margins.
export function chinaMapLayout(width,height){
  const bounds={west:73,east:135.5,south:17.6,north:54};
  const area={x:width*.065,y:height*.135,w:width*.865,h:height*.748};
  const scale=Math.min(area.w/((bounds.east-bounds.west)*.819),area.h/(bounds.north-bounds.south));
  const offsetX=area.x+(area.w-(bounds.east-bounds.west)*.819*scale)/2;
  const offsetY=area.y+(area.h-(bounds.north-bounds.south)*scale)/2;
  return {area,project:([lon,lat])=>[offsetX+(lon-bounds.west)*.819*scale,offsetY+(bounds.north-lat)*scale]};
}

// The travel map as a gouache illustration: warm paper, sandy and sage
// provinces with a soft offset shadow and an ink outline. The room's wall map
// and the 足迹 page draw the same picture, so one can hand over to the other.
// No network requests or external image assets are used by the webpage.
export function drawChinaMap(ctx,W,H,{labels=true,pins=[]}={}){
  ctx.fillStyle=MAP_BOARD_COLOR;ctx.fillRect(0,0,W,H);
  let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<900;i++){ctx.fillStyle=r()<.5?'rgba(120,90,50,.05)':'rgba(255,255,255,.18)';ctx.fillRect(r()*W,r()*H,1.4,1.4);}
  const {area,project}=chinaMapLayout(W,H),s=W/1024;
  const trace=(region,pt)=>{ctx.beginPath();for(const polygon of region.polygons)for(const ring of polygon){ring.forEach((c,i)=>{const [x,y]=pt(c);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();}};
  ctx.save();ctx.beginPath();ctx.rect(area.x,area.y,area.w,area.h);ctx.clip();
  ctx.save();ctx.translate(5*s,6*s);ctx.fillStyle='rgba(96,70,40,.22)';
  for(const region of CHINA_REGIONS){trace(region,project);ctx.fill('evenodd');}
  ctx.restore();
  CHINA_REGIONS.forEach((region,i)=>{trace(region,project);ctx.fillStyle=MAP_REGION_COLORS[i%MAP_REGION_COLORS.length];ctx.fill('evenodd');ctx.strokeStyle='rgba(58,42,31,.72)';ctx.lineWidth=1.1*s;ctx.lineJoin='round';ctx.stroke();});
  ctx.restore();
  // South China Sea inset and a small compass.
  const inset={x:W*.82,y:H*.62,w:W*.13,h:H*.28};
  ctx.fillStyle='#f6eddb';ctx.fillRect(inset.x,inset.y,inset.w,inset.h);
  ctx.strokeStyle='rgba(58,42,31,.7)';ctx.lineWidth=1.4*s;ctx.strokeRect(inset.x,inset.y,inset.w,inset.h);
  ctx.save();ctx.beginPath();ctx.rect(inset.x,inset.y,inset.w,inset.h);ctx.clip();
  const sea=([lon,lat])=>[inset.x+6*s+(lon-105)/20*(inset.w-12*s),inset.y+7*s+(25-lat)/25*(inset.h-24*s)];
  for(const region of CHINA_REGIONS){trace(region,sea);ctx.fillStyle='#d8c89c';ctx.fill('evenodd');}
  ctx.restore();
  const cx=W*.1,cy=H*.8,R=26*s;
  ctx.strokeStyle='rgba(58,42,31,.75)';ctx.lineWidth=1.3*s;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#b96b42';ctx.beginPath();ctx.moveTo(cx,cy-R*.95);ctx.lineTo(cx+R*.2,cy);ctx.lineTo(cx-R*.2,cy);ctx.fill();
  ctx.fillStyle='#82a69d';ctx.beginPath();ctx.moveTo(cx,cy+R*.95);ctx.lineTo(cx+R*.2,cy);ctx.lineTo(cx-R*.2,cy);ctx.fill();
  if(labels){
    ctx.textAlign='center';
    ctx.fillStyle='#7a6a55';ctx.font=`${11*s}px system-ui,sans-serif`;ctx.fillText('南海诸岛',inset.x+inset.w/2,inset.y+inset.h-6*s);
    ctx.fillStyle=MAP_INK;ctx.font=`600 ${13*s}px "Songti SC",serif`;ctx.fillText('北',cx,cy-R-6*s);
    ctx.fillStyle='#4b3a2c';ctx.font=`600 ${30*s}px "Songti SC","Noto Serif SC",serif`;ctx.fillText('中国地图',W/2,H*.085);
    ctx.fillStyle='#6a5a45';ctx.font=`${12*s}px "Songti SC",serif`;ctx.fillText('我们去过的地方 · 雪海小屋',W/2,H*.965);
  }
  // Pins match the 足迹 page markers: an amber drop with a cream eye.
  for(const [lon,lat] of pins){
    const [x,y]=project([lon,lat]),P=12*s;
    ctx.fillStyle='rgba(58,42,31,.28)';ctx.beginPath();ctx.ellipse(x,y,P*.45,P*.2,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-P*.78,y-P*.95);ctx.arc(x,y-P*1.55,P,Math.PI*.8,Math.PI*.2,false);ctx.closePath();
    ctx.fillStyle='#e7a66b';ctx.fill();ctx.strokeStyle=MAP_INK;ctx.lineWidth=1.6*s;ctx.stroke();
    ctx.fillStyle='#f8ecd0';ctx.beginPath();ctx.arc(x,y-P*1.55,P*.42,0,Math.PI*2);ctx.fill();ctx.lineWidth=1*s;ctx.stroke();
  }
  // Loose ink border, like the room's framed paintings.
  const b=6*s;ctx.strokeStyle=MAP_INK;ctx.lineWidth=b;ctx.globalAlpha=.75;ctx.strokeRect(b/2,b/2,W-b,H-b);ctx.globalAlpha=1;
}
