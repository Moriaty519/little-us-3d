import { createTapTracker } from './ui.js';
import * as THREE from 'three';
import { OrbitControls } from './assets/OrbitControls.js';
import { createAlbumIsolation } from './album-isolation.js';
import { roomFrame, openingFrame, previewFrame } from './room-frame.js';
import { matchedSurfaceFrame } from './feature-frame.js';
import { createPopUp, popUpPose } from './pop-up.js';
import { createProjectionPlayer } from './projection-art.js';
import { cinemaViewport } from './cinema-frame.js';
import { createRoomLife } from './room-life.js';
import { createBirdTourFlight } from './bird-tour-flight.js';
import { buildIllustratedRoom } from './illustrated-room.js';
import { applyHandDrawnStyle } from './hand-drawn-style.js';

// The living room is the hand-inked illustration from illustrated-room.js;
// this view owns the camera, picking, data, opening, tour and page flights.
export function createRoom(container, onSelect, {projection=false}={}) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  // Ink is off, so one multisampled color pass is enough; match the smooth preview's resolution.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  container.append(renderer.domElement);
  // A closer near plane gives the small layered surfaces enough depth precision.
  const camera = new THREE.PerspectiveCamera(38, 1, projection ? .12 : .5, projection ? 45 : 180);
  camera.position.set(12, 11, 14);
  const controls = new OrbitControls(camera, renderer.domElement);
  let sceneDirty=true,compactPresentation=false,presentationBlend=0,interactive=!projection,baseDistance=0,zoomRatio=1,openingMode=false,openingProgress=0,openingExit=0,featureFocus=null;
  controls.addEventListener('change',()=>{sceneDirty=true;if(interactive&&baseDistance)zoomRatio=camera.position.distanceTo(controls.target)/baseDistance;});
  controls.target.set(0, 2.1, 0);
  controls.enableDamping = true;
  controls.dampingFactor = .075;
  controls.enablePan = false;
  controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.ROTATE,RIGHT:THREE.MOUSE.ROTATE};
  controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_ROTATE};
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = 1.2;
  controls.minAzimuthAngle = -.5;
  controls.maxAzimuthAngle = 1.5;
  controls.update();
  controls.saveState();
  controls.enabled=!projection;
  const room = new THREE.Group();
  scene.add(room);
  function canvasTexture(draw, w = 512, h = 512) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }

  const projectionPlayer=createProjectionPlayer(renderer,()=>sceneDirty=true);
  const built=buildIllustratedRoom({scene,room,renderer,screenTexture:projectionPlayer.texture,
    onChange:()=>{sceneDirty=true;renderer.shadowMap.needsUpdate=true;}});
  const {map,screen,photoWall,pegboard,guitar,studio,bird,house,birdCharacter,baseShadow}=built;
  const mapPlane=built.mapSurface,screenImage=built.filmPlane,guitarPortal=built.guitarPortal,gumball=built.gumball;
  const ink=applyHandDrawnStyle({scene,room,renderer,...built.lights,THREE},{relight:false,ink:'#3a2a1f',inkWidth:.95,transparent:true,drawInk:false});
  built.track(ink.warmShadow,'value',.12);
  // The cinema's copy of the room is always screened at night.
  // The window beam only makes sense once the window wall stands; the
  // opening raises it together with that wall.
  let mood=projection?1:0,moodTarget=mood,moodTime=0,sunScale=1;
  function applyLight(){built.applyMood(mood*mood*(3-2*mood));built.lights.sun.intensity*=sunScale;sceneDirty=true;}
  applyLight();
  function setNight(value){moodTarget=value?1:0;sceneDirty=true;}
  function stepMood(time){
    const dt=moodTime?Math.min(.1,(time-moodTime)/1000):0;moodTime=time;
    // The letter always opens in daylight; the chosen mood follows once the room stands.
    const goal=openingMode?0:moodTarget;if(mood===goal)return;
    mood=goal>mood?Math.min(goal,mood+dt/.9):Math.max(goal,mood-dt/.9);
    applyLight();
  }

  const roomLife=createRoomLife({bird:birdCharacter.group});
  let tourCue=false;
  const tourPoint=(object,offset)=>()=>room.worldToLocal(object.localToWorld(new THREE.Vector3(...offset)));
  const birdTour=createBirdTourFlight({room,bird:birdCharacter.group,camera,controls,
    invalidate:()=>{sceneDirty=true;renderer.shadowMap.needsUpdate=true;},
    targets:{
      bird:{object:bird,point:tourPoint(house,[-.52,.65,1.0])},
      photos:{object:photoWall,point:tourPoint(photoWall,[-1.02,-.55,1.25])},
      studio:{object:studio,point:tourPoint(studio,[0,1.6,.9])},
      guitar:{object:guitar,point:tourPoint(guitar,[-.55,1.10,1.15])},
      map:{object:map,point:tourPoint(map,[-.55,-.42,1.15])},
      screen:{object:screen,point:tourPoint(screen,[1.28,-.36,1.15])},
      home:{object:bird}
    }});
  const reducedLife=window.matchMedia('(prefers-reduced-motion: reduce)');
  reducedLife.addEventListener?.('change',()=>{if(reducedLife.matches){if(!birdTour.isActive())roomLife.reset();sceneDirty=true;renderer.shadowMap.needsUpdate=true;}});

  const popUp=createPopUp({scene,room,...built.popUp,texture:canvasTexture});

  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();const tap=createTapTracker({distance:6});let hoverId=null;
  function hit(event){
    camera.updateMatrixWorld();
    const rect=renderer.domElement.getBoundingClientRect();
    if(birdCharacter){
      const bp=birdCharacter.group.localToWorld(new THREE.Vector3(0,1.3,.85)).project(camera);
      const bx=rect.left+(bp.x+1)*rect.width/2,by=rect.top+(1-bp.y)*rect.height/2;
      if(bp.z>-1&&bp.z<1&&Math.hypot(event.clientX-bx,event.clientY-by)<26)return {userData:{objectId:'bird',action:'bird-tour'}};
    }
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects(room.children,true);
    // Within a small depth band, bird beats birdhouse so overlapping clicks start the tour.
    const near=hits[0]?hits[0].distance+.12:0;
    let houseHit=null;
    for(const h of hits){
      let obj=h.object,picked=null,isBird=false;
      while(obj&&obj!==room){
        if(obj===birdCharacter.group){isBird=true;break;}
        let owner=obj;
        while(owner&&owner!==room&&!owner.userData.objectId)owner=owner.parent;
        if(owner&&owner.userData.objectId){picked=owner;break;}
        obj=obj.parent;
      }
      if(isBird&&h.distance<=near)return {userData:{objectId:'bird',action:'bird-tour'}};
      if(picked){
        if(picked.userData.objectId==='bird'){if(h.distance<=near)houseHit=houseHit||picked;continue;}
        // A closer birdhouse proxy must beat the floor behind it.
        if(houseHit&&h.distance>near)return houseHit;
        return picked;
      }
      // Furniture behind a wall is not clickable.
      if(h.object.material&&h.object.material.transparent!==true){
        if(h.distance<=near&&!houseHit)return null;
        if(h.distance>near)return houseHit;
      }
    }
    return houseHit;
  }
  renderer.domElement.addEventListener('pointerdown',e=>{if(interactive)tap.begin(e);});
  renderer.domElement.addEventListener('pointerup',e=>{if(interactive&&tap.end(e)){const obj=hit(e);if(obj){selectObject(obj.userData.objectId);onSelect(obj.userData.objectId,{action:obj.userData.action});}}});
  // Long-press a pinned wall photo to move it. The press is captured before
  // OrbitControls so a drag never turns the room; a quick tap still opens the
  // full-screen photo. Cards are constrained by pegboard.moveCard().
  const WALL_HOLD=380,WALL_SLOP=6;
  let wallPress=null;
  const wallPoint=new THREE.Vector3(),wallNormal=new THREE.Vector3(),wallOrigin=new THREE.Vector3(),wallPlane=new THREE.Plane();
  function wallLocalPoint(event){
    if(!pegboard?.group)return null;
    pegboard.group.updateWorldMatrix(true,false);
    wallNormal.set(0,0,1).transformDirection(pegboard.group.matrixWorld).normalize();
    wallOrigin.setFromMatrixPosition(pegboard.group.matrixWorld);
    wallPlane.setFromNormalAndCoplanarPoint(wallNormal,wallOrigin);
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    camera.updateMatrixWorld();raycaster.setFromCamera(pointer,camera);
    if(!raycaster.ray.intersectPlane(wallPlane,wallPoint))return null;
    return pegboard.group.worldToLocal(wallPoint.clone());
  }
  function wallCardFor(event){
    const object=hit(event),id=object?.userData?.objectId;
    if(!id?.startsWith('wall-photo-'))return null;
    const card=pegboard?.cards?.find(item=>item.userData.objectId===id);
    return card?{card,id}:null;
  }
  renderer.domElement.addEventListener('pointerdown',event=>{
    if(!interactive||event.button!==0||event.isPrimary===false||wallPress)return;
    const found=wallCardFor(event);if(!found)return;
    const point=wallLocalPoint(event);if(!point)return;
    event.preventDefault();event.stopPropagation();
    const {card,id}=found;
    wallPress={card,id,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,offsetX:card.position.x-point.x,offsetY:card.position.y-point.y,active:false,cancelled:false,timer:0};
    wallPress.timer=setTimeout(()=>{
      if(!wallPress||wallPress.pointerId!==event.pointerId)return;
      wallPress.active=true;wallPress.card.scale.setScalar(1.035);renderer.domElement.style.cursor='grabbing';
      try{renderer.domElement.setPointerCapture(event.pointerId);}catch{}
    },WALL_HOLD);
  },{capture:true});
  renderer.domElement.addEventListener('pointermove',event=>{
    if(!wallPress||event.pointerId!==wallPress.pointerId)return;
    if(!wallPress.active){
      if(Math.hypot(event.clientX-wallPress.startX,event.clientY-wallPress.startY)>WALL_SLOP){clearTimeout(wallPress.timer);wallPress.cancelled=true;wallPress=null;}
      return;
    }
    event.preventDefault();event.stopPropagation();
    const point=wallLocalPoint(event);if(!point)return;
    pegboard.moveCard(wallPress.card,point.x+wallPress.offsetX,point.y+wallPress.offsetY);sceneDirty=true;renderer.shadowMap.needsUpdate=true;
  },{capture:true});
  function finishWallPress(event){
    if(!wallPress||event.pointerId!==wallPress.pointerId)return;
    event.preventDefault();event.stopPropagation();
    const press=wallPress;wallPress=null;clearTimeout(press.timer);
    try{renderer.domElement.releasePointerCapture(press.pointerId);}catch{}
    renderer.domElement.style.cursor='grab';
    if(press.active){press.card.scale.setScalar(1);pegboard.savePositions();sceneDirty=true;renderer.shadowMap.needsUpdate=true;}
    else if(!press.cancelled)onSelect(press.id,{action:'wall-photo'});
  }
  renderer.domElement.addEventListener('pointerup',finishWallPress,{capture:true});
  renderer.domElement.addEventListener('pointercancel',event=>{
    if(!wallPress||event.pointerId!==wallPress.pointerId)return;
    event.preventDefault();event.stopPropagation();
    const press=wallPress;wallPress=null;clearTimeout(press.timer);
    try{renderer.domElement.releasePointerCapture(press.pointerId);}catch{}
    if(press.active)press.card.scale.setScalar(1);renderer.domElement.style.cursor='grab';
  },{capture:true});
  renderer.domElement.addEventListener('contextmenu',event=>{if(wallPress)event.preventDefault();});
  renderer.domElement.addEventListener('pointercancel',e=>tap.cancel(e));
  renderer.domElement.addEventListener('pointermove',e=>{if(!interactive)return;tap.move(e);if(e.buttons)return;const obj=hit(e);hoverId=obj?.userData.objectId;renderer.domElement.style.cursor=hoverId?'pointer':'grab';});
  renderer.domElement.style.cursor='grab';
  // Keep the selection API used by memory panels, without a floor marker.
  function selectObject(){sceneDirty=true;}
  function fit(){
    const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h);
    if(projection){
      const frame=cinemaViewport(w,h,screenImage.getWorldPosition(new THREE.Vector3()).toArray());camera.aspect=frame.aspect;camera.fov=frame.fov;
      camera.position.fromArray(frame.position);controls.target.fromArray(frame.target);
      camera.setViewOffset(w,h,0,frame.offsetY,w,h);camera.lookAt(controls.target);camera.updateProjectionMatrix();sceneDirty=true;return;
    }
    const aspect=w/h,mobile=window.innerWidth<=700;
    if(featureFocus){camera.aspect=aspect;drawFeatureFocus(featureFocus.progress);return;}
    // During the letter flight, blend toward the illustrated preview's lens.
    // Phones keep the same distance and shift the frame up between the bars.
    const fullWidth=compactPresentation?window.innerWidth:w,fullHeight=compactPresentation?window.innerHeight:h;
    const home=previewFrame(w,h,{mobile});
    const normal=home||roomFrame(fullWidth,fullHeight,{mobile}),compact=roomFrame(w,h,{compact:true});
    if(openingMode){
      const pose=popUpPose(openingProgress),frame=openingFrame(w,h,pose.camera,openingExit,{mobile,spread:Math.max(pose.front,pose.back),home});
      baseDistance=frame.distance;camera.fov=frame.fov;camera.aspect=aspect;
      controls.target.set(0,frame.targetY,0);camera.position.fromArray(frame.direction).normalize().multiplyScalar(baseDistance).add(controls.target);
      camera.setViewOffset(w,h,0,-frame.offsetY,w,h);camera.lookAt(controls.target);camera.updateProjectionMatrix();sceneDirty=true;return;
    }
    baseDistance=THREE.MathUtils.lerp(normal.distance,compact.distance,presentationBlend);
    controls.target.set(0,normal.targetY??2.1,0);
    camera.fov=normal.fov;camera.aspect=aspect;
    const offset=normal.offsetY*h/fullHeight*(1-presentationBlend);
    camera.setViewOffset(w,h,0,-offset,w,h);camera.updateProjectionMatrix();
    controls.minDistance=baseDistance/2.4;controls.maxDistance=baseDistance/.7;
    camera.position.sub(controls.target).setLength(baseDistance*(interactive?zoomRatio:1)).add(controls.target);
    camera.lookAt(controls.target);sceneDirty=true;
  }
  fit();window.addEventListener('resize',fit);const sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;sizeObserver?.observe(container);
  async function setPhotos(memories){
    const list=memories.filter(m=>m.photo);
    await pegboard.setPhotos(list);
  }
  // Cache shadows while the room is still; refresh every changed bird pose.
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  let active=!projection,last=0;
  function render(time){
    if(built.updateCabinets&&built.updateCabinets(time))sceneDirty=true;
    requestAnimationFrame(render);if(document.hidden||!active){roomLife.pause();birdTour.pause();return;}if(time-last<(['screen','map','guitar','gumball'].includes(featureFocus?.id)?12:28))return;last=time;
    stepMood(time);
    if(!projection&&!openingMode&&!featureFocus)controls.update();
    birdTour.update(time,reducedLife.matches);
    const life=roomLife.update(time,!projection&&!openingMode&&!featureFocus&&interactive&&!reducedLife.matches&&!birdTour.isActive(),!tourCue);
    if(life.changed)sceneDirty=true;if(life.shadow)renderer.shadowMap.needsUpdate=true;
    if(sceneDirty){
      if(!featureFocus?.isolation?.ready)birdCharacter.update(camera);
      if(featureFocus?.isolation?.ready)featureFocus.isolation.render(camera);
      else{renderer.render(scene,camera);}
      sceneDirty=false;
    }
  }
  requestAnimationFrame(render);
  function present(target,compact=false){sizeObserver?.disconnect();container=target;container.append(renderer.domElement);compactPresentation=compact;presentationBlend=compact?1:0;interactive=!compact;controls.enabled=interactive;renderer.domElement.style.pointerEvents=compact?'none':'';renderer.domElement.style.cursor=compact?'pointer':'grab';tap.reset();sizeObserver?.observe(container);fit();}
  function beginOpening(){birdTour.end();tourCue=false;roomLife.reset();openingMode=true;openingProgress=0;openingExit=0;baseShadow.material.opacity=0;popUp.enable(true);popUp.reset();sunScale=0;applyLight();controls.enabled=false;interactive=false;selectObject(null);fit();renderer.shadowMap.needsUpdate=true;}
  function unfold(progress){openingProgress=THREE.MathUtils.clamp(progress,0,1);const pose=popUp.draw(openingProgress);baseShadow.material.opacity=.32*pose.walls;sunScale=pose.leftWall;applyLight();fit();renderer.shadowMap.needsUpdate=true;}
  function endOpening(){popUp.enable(false);baseShadow.material.opacity=.32;sunScale=1;applyLight();openingMode=false;openingExit=0;zoomRatio=1;controls.target.set(0,2.1,0);fit();reset();renderer.shadowMap.needsUpdate=true;}
  function openingAnchor(){camera.updateMatrixWorld(true);const point=popUp.sealPoint().project(camera);return {x:(point.x+1)*container.clientWidth/2,y:(1-point.y)*container.clientHeight/2};}
  function reset(){const damping=controls.enableDamping;controls.enableDamping=false;controls.update();zoomRatio=1;camera.position.set(12,8.9,14).normalize().multiplyScalar(baseDistance).add(controls.target);controls.update();controls.enableDamping=damping;sceneDirty=true;}
  function zoom(delta){const distance=THREE.MathUtils.clamp(camera.position.distanceTo(controls.target)/delta,controls.minDistance,controls.maxDistance);camera.position.sub(controls.target).setLength(distance).add(controls.target);controls.update();sceneDirty=true;}
  function beginFeatureFocus(id){
    birdTour.end();tourCue=false;
    if(id==='gumball'&&gumball&&!openingMode){
      endFeatureFocus();
      const damping=controls.enableDamping;controls.enableDamping=false;controls.update();controls.enableDamping=damping;
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      const aim=gumball.localToWorld(new THREE.Vector3(0,1.55,0));
      const offset=camera.position.clone().sub(aim);
      const endDist=Math.max(1.35,Math.min(offset.length()*.42,2.15));
      featureFocus={id,dolly:true,position:camera.position.clone(),up:camera.up.clone(),target:controls.target.clone(),zoomRatio,enabled:controls.enabled,interactive,view:camera.view?{...camera.view}:null,fov:camera.fov,far:camera.far,destination:aim.clone().addScaledVector(offset.normalize(),endDist),aim,progress:0,overlayLayers:[]};
      controls.enabled=false;interactive=false;tap.reset();selectObject(null);drawFeatureFocus(0);return true;
    }
    const portal={map:mapPlane,photos:pegboard.face,screen:screenImage,guitar:guitarPortal}[id];if(!portal||openingMode)return false;
    endFeatureFocus();
    const damping=controls.enableDamping;controls.enableDamping=false;controls.update();controls.enableDamping=damping;
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    portal.geometry.computeBoundingBox();
    featureFocus={id,portal,localCenter:portal.geometry.boundingBox.getCenter(new THREE.Vector3()),position:camera.position.clone(),up:camera.up.clone(),target:controls.target.clone(),zoomRatio,enabled:controls.enabled,interactive,view:camera.view?{...camera.view}:null,fov:camera.fov,far:camera.far,mapLens:0,progress:0,bounds:null,isolation:null,overlayLayers:[]};
    controls.enabled=false;interactive=false;tap.reset();selectObject(null);if(id==='photos'||id==='guitar'){featureFocus.isolation=createAlbumIsolation(scene,id==='guitar'?guitar:pegboard.book,renderer);renderer.compile(scene,camera);}drawFeatureFocus(0);return true;
  }
  function drawFeatureFocus(progress){
    if(!featureFocus)return;const focus=featureFocus;
    focus.progress=THREE.MathUtils.clamp(progress,0,1);
    if(focus.dolly){
      const w=container.clientWidth,h=container.clientHeight,p=focus.progress;
      camera.position.lerpVectors(focus.position,focus.destination,p);
      controls.target.lerpVectors(focus.target,focus.aim,p);
      camera.up.lerpVectors(focus.up,new THREE.Vector3(0,1,0),p).normalize();
      camera.setViewOffset(w,h,THREE.MathUtils.lerp(focus.view?.offsetX||0,0,p),THREE.MathUtils.lerp(focus.view?.offsetY||0,0,p),w,h);
      camera.lookAt(controls.target);camera.updateMatrixWorld(true);sceneDirty=true;return;
    }
    const center=focus.portal.localToWorld(focus.localCenter.clone());
    if(focus.id==='screen'){
      // Match the projection page's lens as well as its eye point. Matching
      // only the picture at another distance makes the rails jump on arrival.
      const w=container.clientWidth,h=container.clientHeight,frame=cinemaViewport(w,h,center.toArray());
      camera.aspect=frame.aspect;
      camera.fov=2*Math.atan(THREE.MathUtils.lerp(Math.tan(focus.fov*Math.PI/360),Math.tan(frame.fov*Math.PI/360),focus.progress))*180/Math.PI;
      camera.position.lerpVectors(focus.position,new THREE.Vector3(...frame.position),focus.progress);
      controls.target.lerpVectors(focus.target,center,focus.progress);
      camera.up.lerpVectors(focus.up,new THREE.Vector3(0,1,0),focus.progress).normalize();
      camera.setViewOffset(w,h,THREE.MathUtils.lerp(focus.view?.offsetX||0,0,focus.progress),THREE.MathUtils.lerp(focus.view?.offsetY||0,frame.offsetY,focus.progress),w,h);
      camera.lookAt(controls.target);camera.updateMatrixWorld(true);sceneDirty=true;return;
    }
    const normal=focus.id==='photos'?new THREE.Vector3().fromBufferAttribute(focus.portal.geometry.attributes.normal,0).transformDirection(focus.portal.matrixWorld):new THREE.Vector3(0,0,1).applyQuaternion(focus.portal.getWorldQuaternion(new THREE.Quaternion()));
    const {width,height}=focus.portal.geometry.parameters;
    const w=container.clientWidth,h=container.clientHeight,original=focus.view,bounds=focus.bounds;
    const scale=focus.portal.getWorldScale(new THREE.Vector3());
    // Finish with a near-orthographic lens so the wood frame also matches depth.
    if(focus.id==='map'&&bounds)camera.fov=THREE.MathUtils.lerp(focus.fov,2,focus.mapLens);
    const matched=matchedSurfaceFrame({surfaceHeight:height*scale.y,fov:camera.fov,width:w,height:h,bounds});
    const distance=matched?.distance??Math.max(width/camera.aspect,height)/(2*Math.tan(camera.fov*Math.PI/360)*.72);
    if(focus.id==='map'&&bounds)camera.far=Math.max(focus.far,distance+20);
    const destination=center.clone().addScaledVector(normal,distance);
    camera.position.lerpVectors(focus.position,destination,focus.progress);
    controls.target.lerpVectors(focus.target,center,focus.progress);
    if(bounds){const up=new THREE.Vector3(0,1,0).applyQuaternion(focus.portal.getWorldQuaternion(new THREE.Quaternion()));camera.up.lerpVectors(focus.up,up,focus.progress).normalize();}
    camera.setViewOffset(w,h,THREE.MathUtils.lerp(original?.offsetX||0,matched?.offsetX??0,focus.progress),THREE.MathUtils.lerp(original?.offsetY||0,matched?.offsetY??0,focus.progress),w,h);
    camera.lookAt(controls.target);camera.updateMatrixWorld(true);sceneDirty=true;
  }
  function mapLensProgress(progress){if(featureFocus?.id==='map'){featureFocus.mapLens=THREE.MathUtils.clamp(progress,0,1);drawFeatureFocus(featureFocus.progress);}}
  function featureFocusBounds(bounds){if(['photos','map','guitar'].includes(featureFocus?.id)&&bounds?.height>0){featureFocus.bounds=bounds;drawFeatureFocus(featureFocus.progress);}}
  function albumFade(progress,book){
    const isolation=featureFocus?.isolation;if(!isolation)return;if(book)isolation.transfer(progress);else isolation.background(progress,camera);sceneDirty=true;
  }
  function endFeatureFocus(){
    if(!featureFocus)return;const focus=featureFocus;featureFocus=null;
    focus.isolation?.dispose();focus.overlayLayers.forEach(({node,mask})=>node.layers.mask=mask);
    camera.far=focus.far;camera.position.copy(focus.position);camera.up.copy(focus.up);controls.target.copy(focus.target);zoomRatio=focus.zoomRatio;
    interactive=focus.interactive;controls.enabled=focus.enabled;
    const damping=controls.enableDamping;controls.enableDamping=false;controls.update();controls.enableDamping=damping;
    fit();sceneDirty=true;
  }
  return {birdTourCue:value=>{tourCue=value;if(value){roomLife.reset();renderer.shadowMap.needsUpdate=true;}sceneDirty=true;},beginBirdTour:()=>{if(projection||openingMode||featureFocus||!interactive||!active||birdTour.isActive())return false;roomLife.reset();return birdTour.begin();},flyBirdTour:birdTour.fly,endBirdTour:()=>{birdTour.end();roomLife.reset();sceneDirty=true;renderer.shadowMap.needsUpdate=true;},birdTourAnchor:birdTour.anchor,
    setPhotos,setAlbumPages:pegboard.setPages,setDrawerPhotos:built.setDrawerPhotos,setMapPins:built.setMapPins,setNight,isNight:()=>moodTarget===1,setFurniture:built.setFurniture,furniture:built.furniture,toggleCabinet:built.toggleCabinet,setProjectionPhoto:projectionPlayer.setPhoto,stopProjection:projectionPlayer.stop,preloadProjection:projectionPlayer.preload,fit,selectObject,present,beginOpening,unfold,endOpening,openingAnchor,beginFeatureFocus,featureFocusProgress:drawFeatureFocus,featureFocusBounds,mapLensProgress,albumIsolationProgress:p=>albumFade(p,false),albumTransferProgress:p=>albumFade(p,true),guitarIsolationProgress:p=>albumFade(p,false),guitarTransferProgress:p=>albumFade(p,true),endFeatureFocus,
    openingTransition:progress=>{openingExit=THREE.MathUtils.clamp(progress,0,1);popUp.exit(openingExit);fit();renderer.shadowMap.needsUpdate=true;},
    presentationProgress:progress=>{presentationBlend=1-THREE.MathUtils.clamp(progress,0,1);fit();},setActive:value=>{active=value;if(value){sceneDirty=true;fit();}else{tap.reset();if(projection)projectionPlayer.stop();}},reset,zoom,debug:()=>({meshes:renderer.info.render.calls,triangles:renderer.info.render.triangles,opening:openingMode,progress:openingProgress,projection:projectionPlayer.getSource()})};
}
