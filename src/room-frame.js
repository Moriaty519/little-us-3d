// Extra downward shift for the settled living room and KTV. The cameras apply
// this as a negative view offset, which moves the model down on the page.
export const frameDrop=48;

// A perspective lens with one framing distance for the entire rotation range.
export function roomFrame(width,height,{compact=false,mobile=false}={}){
  const fov=38,radius=6.65;
  const top=compact?8:mobile?90:88,bottom=compact?height-8:height-(mobile?145:82);
  const safeWidth=Math.max(1,width-(compact?12:40)),safeHeight=Math.max(1,bottom-top);
  const tangent=Math.tan(fov*Math.PI/360);
  const halfAngle=Math.atan(tangent*Math.min(safeWidth/height,safeHeight/height));
  return {fov,aspect:width/height,distance:radius/Math.sin(halfAngle)*1.025,offsetY:(top+bottom)/2-height/2};
}

// Start directly above the letter; orbit gently as its full paper footprint opens.
// Same lens as the standalone illustrated preview: fov 30, eye distance from a
// 5.5 (desktop) or 6.6 (narrow) world radius, aimed a little below the old target.
export function previewFrame(width,height,{mobile=false}={}){
  const fov=30,half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(width/height,1));
  // A tall phone would otherwise back up to fit the room's width, leaving a
  // small room in a tall screen. Sit closer; the bars still get the view offset.
  const radius=mobile?5.5:(width/height<.8?6.6:5.5);
  const offsetY=(mobile?roomFrame(width,height,{mobile}).offsetY:0)+frameDrop;
  return {fov,aspect:width/height,distance:radius/Math.sin(half),offsetY,targetY:1.85};
}

export function openingFrame(width,height,turn,exit,{mobile=false,spread=turn,home=null}={}){
  const letter=roomFrame(width,height,{mobile}),settled=home||letter,q=Math.max(0,Math.min(1,turn)),p=Math.max(0,Math.min(1,exit));
  const polar=Math.acos(8.9/Math.hypot(12,8.9,14))*q,azimuth=Math.atan2(12,14)*q;
  const direction=[Math.sin(polar)*Math.sin(azimuth),Math.cos(polar),Math.max(.000001,Math.sin(polar)*Math.cos(azimuth))];
  const closedDistance=Math.max(13.8,15.8/letter.aspect)/(2*Math.tan(letter.fov*Math.PI/360))+1;
  const openDistance=Math.max(18.7,25/letter.aspect)/(2*Math.tan(letter.fov*Math.PI/360))+3.5;
  const distance=closedDistance+(openDistance-closedDistance)*Math.max(q,spread);
  return {fov:letter.fov+(settled.fov-letter.fov)*p,aspect:letter.aspect,direction,
    targetY:(2.1+((settled.targetY??2.1)-2.1)*p)*q,
    distance:distance+(settled.distance-distance)*p,
    offsetY:letter.offsetY*(1-p)+(settled.offsetY||0)*p};
}
