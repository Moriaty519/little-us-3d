export function cinemaContain(imageWidth,imageHeight,width,height){
  const scale=Math.min(width/imageWidth,height/imageHeight);
  return {x:(width-imageWidth*scale)/2,y:(height-imageHeight*scale)/2,width:imageWidth*scale,height:imageHeight*scale};
}
export function cinemaFilmOffsets(progress,width,direction=1){
  const p=Math.max(0,Math.min(1,progress)),ease=p*p*(3-2*p);
  return {previous:-direction*ease*width,next:direction*(1-ease)*width,seam:direction>0?(1-ease)*width:ease*width};
}
export function cinemaViewport(width,height,target=[-.75,2.64,-3.232]){
  // Face the fixed 3:2 screen; photos letterbox inside without changing aspect.
  const aspect=width/height;
  const position=[target[0],target[1],-.55],distance=position[2]-target[2];
  const verticalFill=Math.min(.78,Math.max(.38,1-180/height));
  const tangent=Math.max(1.05/distance,1.28/(distance*aspect*.92),.95/(distance*verticalFill));
  const fov=2*Math.atan(tangent)*180/Math.PI;
  return {aspect,fov,position,target,offsetY:Math.min(16,height*.02)};
}
