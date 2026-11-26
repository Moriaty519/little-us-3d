// Always show every on-map city name. Labels stay a fixed pixel size and sit
// at a stable pin-relative slot (above / below / right / left). Overlap only
// switches slots — names are never dropped for density.
const SLOTS=['above','below','right','left'];

export function labelRect(pinX,pinY,w,h,slot,gap=4){
  if(slot==='below')return {x:pinX-w/2,y:pinY+gap,width:w,height:h};
  if(slot==='right')return {x:pinX+gap,y:pinY-h/2,width:w,height:h};
  if(slot==='left')return {x:pinX-gap-w,y:pinY-h/2,width:w,height:h};
  return {x:pinX-w/2,y:pinY-gap-h,width:w,height:h};
}

export function layoutTravelLabels(items,{bounds,obstacles=[],gap=1,pinGap=4}={}){
  const right=r=>r.x+r.width,bottom=r=>r.y+r.height;
  const overlaps=(a,b,pad=0)=>a.x<right(b)+pad&&right(a)>b.x-pad&&a.y<bottom(b)+pad&&bottom(a)>b.y-pad;
  const contains=(r,p)=>p.x>=r.x&&p.x<=right(r)&&p.y>=r.y&&p.y<=bottom(r);
  const inBounds=r=>r.x>=bounds.x-2&&r.y>=bounds.y-2&&right(r)<=right(bounds)+2&&bottom(r)<=bottom(bounds)+2;
  const visible=items.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.width>0&&p.height>0&&contains(bounds,p));
  // Stable order: same city set → same slot assignments when zooming.
  const ordered=[...visible].sort((a,b)=>(b.priority||0)-(a.priority||0)||String(a.id).localeCompare(String(b.id)));
  const placed=[];
  const results=[];
  for(const p of ordered){
    const {x,y,width:w,height:h}=p;
    // Keep the slot already on screen when it still fits. Hover and subpixel
    // camera noise must not flip a name to another side.
    const slots=SLOTS.includes(p.slot)?[p.slot,...SLOTS.filter(slot=>slot!==p.slot)]:SLOTS;
    let chosen=null;
    for(const slot of slots){
      const r=labelRect(x,y,w,h,slot,pinGap);
      if(!inBounds(r))continue;
      if(obstacles.some(o=>overlaps(r,o,gap)))continue;
      if(placed.some(o=>overlaps(r,o,gap)))continue;
      chosen={...r,id:p.id,slot,pinX:x,pinY:y};
      break;
    }
    if(!chosen){
      // Still show: keep above the pin even if it overlaps or clips a little.
      const r=labelRect(x,y,w,h,'above',pinGap);
      chosen={...r,id:p.id,slot:'above',pinX:x,pinY:y};
    }
    placed.push(chosen);
    results.push(chosen);
  }
  return results;
}
