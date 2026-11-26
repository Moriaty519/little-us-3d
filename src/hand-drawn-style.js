// Preview-only look: same furniture, positions and base colors, rendered like a
// hand-inked watercolor illustration. Lines come from a screen-space pass over
// normals + depth, so every object gets the same thin, slightly wobbly ink line.
export function applyHandDrawnStyle({scene,room,renderer,sun,fill,sky,THREE},{
  relight=true,ink='#3b2d22',paper='#e0d8c6',paperEdge='#cbc0aa',inkWidth=.85
}={}){
  // Soft two-step cel ramp. Coordinates follow three's toon lookup:
  // x = dot(N,L)*.5+.5, so x<.5 faces away from the sun.
  const ramp=document.createElement('canvas');ramp.width=64;ramp.height=1;
  const rctx=ramp.getContext('2d');
  for(let i=0;i<64;i++){
    const x=(i+.5)/64;
    const step=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
    const v=.16+.42*step(.47,.53,x)+.42*step(.6,.66,x);
    const c=Math.round(v*255);rctx.fillStyle=`rgb(${c},${c},${c})`;rctx.fillRect(i,0,1,1);
  }
  const gradientMap=new THREE.CanvasTexture(ramp);
  gradientMap.minFilter=gradientMap.magFilter=THREE.LinearFilter;
  gradientMap.generateMipmaps=false;gradientMap.colorSpace=THREE.NoColorSpace;

  const toonCache=new Map();
  function toon(source){
    if(toonCache.has(source))return toonCache.get(source);
    const mat=new THREE.MeshToonMaterial({
      color:source.color?source.color.clone():new THREE.Color('#ffffff'),
      map:source.map||null,gradientMap,vertexColors:!!source.vertexColors,
      transparent:!!source.transparent,opacity:source.opacity??1,
      side:source.side??THREE.FrontSide,depthWrite:source.depthWrite!==false,
      polygonOffset:!!source.polygonOffset,polygonOffsetFactor:source.polygonOffsetFactor||0,polygonOffsetUnits:source.polygonOffsetUnits||0
    });
    if(source.emissive){mat.emissive.copy(source.emissive);mat.emissiveIntensity=source.emissiveIntensity??1;}
    toonCache.set(source,mat);return mat;
  }
  const convert=m=>m&&(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial)?toon(m):m;
  room.traverse(object=>{
    if(!object.isMesh)return;
    object.material=Array.isArray(object.material)?object.material.map(convert):convert(object.material);
  });

  // Warm, sunny illustration light: a brighter wash of ambient so shaded sides
  // stay close to the original paint, and a warm key coming from the window side.
  if(relight){
    if(sky){sky.color.set('#fff3e0');sky.groundColor.set('#b8ab92');sky.intensity=1.9;}
    if(sun){sun.color.set('#ffe2b8');sun.intensity=1.85;sun.position.set(-5.2,8.4,4.2);}
    if(fill){fill.color.set('#e2ece6');fill.intensity=.42;}
    renderer.toneMappingExposure=1.0;
    scene.traverse(object=>{if(object.isMesh&&object.material?.isShadowMaterial)object.material.opacity=.07;});
  }
  renderer.shadowMap.needsUpdate=true;

  // ---------- screen-space ink + paper composite ----------
  const size=new THREE.Vector2();
  let colorTarget=null,normalTarget=null;
  function ensureTargets(){
    renderer.getDrawingBufferSize(size);
    const w=Math.max(1,size.x),h=Math.max(1,size.y);
    if(colorTarget&&colorTarget.width===w&&colorTarget.height===h)return;
    colorTarget?.dispose();normalTarget?.dispose();
    colorTarget=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:4});
    // Multisampled too: the resolve averages normals and depth across each
    // pixel, so edges found from it carry sub-pixel coverage instead of
    // stair-stepping (a depth texture can't be multisampled, hence 1/z in blue).
    normalTarget=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:4});
    composite.uniforms.resolution.value.set(w,h);
  }
  // Octahedral view normal in rg, inverse view depth in b, coverage in a.
  // Double-sided so leaves and cloth seen from behind still get outlines.
  const normalMaterial=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexShader:`varying vec3 vN;varying float vZ;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vZ=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 vN;varying float vZ;
      vec2 octWrap(vec2 v){return(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);}
      void main(){
        vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);n/=abs(n.x)+abs(n.y)+abs(n.z);
        gl_FragColor=vec4(n.z>=0.?n.xy:octWrap(n.xy),1./max(vZ,.001),1.);
      }`
  });
  const composite=new THREE.ShaderMaterial({
    uniforms:{
      tColor:{value:null},tNormal:{value:null},
      resolution:{value:new THREE.Vector2(1,1)},
      pixelRatio:{value:1},inkWidth:{value:inkWidth},warmShadow:{value:.55},
      inkColor:{value:new THREE.Color(ink)},
      paperColor:{value:new THREE.Color(paper)},
      paperEdge:{value:new THREE.Color(paperEdge)}
    },
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D tColor,tNormal;
      uniform vec2 resolution;uniform float pixelRatio,inkWidth,warmShadow;
      uniform vec3 inkColor,paperColor,paperEdge;
      varying vec2 vUv;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}
      vec2 octWrap(vec2 v){return(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);}
      // Resolved samples are coverage-weighted against the empty background,
      // so un-premultiply before decoding. xyz = normal, w = inverse depth.
      vec4 nm(vec2 uv,out float cover){
        vec4 s=texture2D(tNormal,uv);cover=s.a;vec3 e=s.xyz/max(s.a,.001);
        vec3 n=vec3(e.xy,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=octWrap(n.xy);
        return vec4(normalize(n),e.z);
      }
      float edgeAt(vec2 uv,float r){
        vec2 o=r/resolution;float ca,la,ra,da,ua;
        vec4 c=nm(uv,ca),l=nm(uv-vec2(o.x,0.),la),rr=nm(uv+vec2(o.x,0.),ra),d=nm(uv-vec2(0.,o.y),da),u=nm(uv+vec2(0.,o.y),ua);
        float sil=abs(la-ra)+abs(da-ua);
        float nEdge=(length(l.xyz-rr.xyz)+length(d.xyz-u.xyz))*ca;
        // Inverse depth is linear across a plane in screen space, so flat
        // surfaces seen at grazing angles stay clean and only real steps ink.
        float dEdge=(abs(l.w+rr.w-2.*c.w)+abs(d.w+u.w-2.*c.w))/max(c.w,.0005)*ca;
        return max(max(smoothstep(.55,1.05,nEdge),smoothstep(.012,.032,dEdge)),smoothstep(.4,.9,sil));
      }
      float inkAt(vec2 uv,float r){
        vec2 p=1./resolution;
        return .5*(edgeAt(uv+vec2(-.25,-.25)*p,r)+edgeAt(uv+vec2(.25,.25)*p,r));
      }
      void main(){
        vec2 px=vUv*resolution/pixelRatio;
        // Hand wobble: lines drift slightly along slow noise, like a pen stroke.
        vec2 wob=(vec2(fbm(px/46.),fbm(px/46.+19.7))-.5)*1.6*pixelRatio/resolution;
        float ink=inkAt(vUv+wob,inkWidth*pixelRatio);
        float wide=edgeAt(vUv,2.6*pixelRatio);
        // Gentle pen pressure; screen-fixed gaps would crawl along lines as the view turns.
        ink*=.82+.18*fbm(px/30.+3.1);
        vec4 sceneColor=texture2D(tColor,vUv);
        float mask=texture2D(tNormal,vUv).a;
        vec3 c=sceneColor.rgb;
        #ifdef TONE_MAPPING
          c=toneMapping(c);
        #endif
        // Painted shading: shadows lean warm brown instead of grey.
        float lum=dot(c,vec3(.299,.587,.114));
        c=mix(c,c*vec3(1.02,.9,.76),smoothstep(.42,.08,lum)*warmShadow);
        // A touch more saturation, like flat gouache fills.
        c=mix(vec3(lum),c,1.1);
        // Watercolor pigment pools at shape edges and granulates on paper.
        c*=1.-.10*wide*mask;
        float grain=fbm(px/2.2)*.6+fbm(px/9.)*.4;
        c*=.93+.1*grain;
        // Paper background with a soft vignette.
        vec2 q=vUv-.5;
        vec3 paper=mix(paperColor,paperEdge,smoothstep(.25,.85,length(q*vec2(1.,.9))));
        paper*=.95+.08*grain;
        vec3 col=mix(paper,c,clamp(mask+sceneColor.a*(1.-mask),0.,1.));
        col=mix(col,inkColor,clamp(ink,0.,1.)*.88);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    depthTest:false,depthWrite:false
  });
  const quadScene=new THREE.Scene();
  const quadCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),composite);quad.frustumCulled=false;quadScene.add(quad);
  composite.uniforms.paperColor.value.convertSRGBToLinear();
  composite.uniforms.paperEdge.value.convertSRGBToLinear();
  composite.uniforms.inkColor.value.convertSRGBToLinear();

  const baseRender=renderer.render.bind(renderer);
  const hidden=[];
  // Wall grooves and plank strips are long slivers; inking them stripes the
  // walls, while the reference keeps walls as plain washes.
  function isSliver(mesh){
    if(mesh.userData.inkSliver!==undefined)return mesh.userData.inkSliver;
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const s=geometry.boundingBox.getSize(new THREE.Vector3()).multiply(mesh.getWorldScale(new THREE.Vector3())).toArray().sort((a,b)=>a-b);
    return mesh.userData.inkSliver=s[1]<.03&&s[2]>.25;
  }
  renderer.render=(target,camera)=>{
    if(target!==scene||renderer.getRenderTarget()!==null){baseRender(target,camera);return;}
    ensureTargets();
    const clear=renderer.getClearColor(new THREE.Color()),clearAlpha=renderer.getClearAlpha();
    renderer.setClearColor(0x000000,0);
    renderer.setRenderTarget(colorTarget);renderer.clear();baseRender(scene,camera);
    // Normal/depth pass: skip translucent washes, contact shadows and glass.
    hidden.length=0;
    scene.traverse(object=>{
      if(!object.visible)return;
      if(object.isLine||object.isPoints){object.visible=false;hidden.push(object);return;}
      if(!object.isMesh)return;
      const m=Array.isArray(object.material)?object.material[0]:object.material;
      if(m&&(m.transparent||m.isShadowMaterial)||isSliver(object)){object.visible=false;hidden.push(object);}
    });
    scene.overrideMaterial=normalMaterial;
    renderer.setRenderTarget(normalTarget);renderer.clear();baseRender(scene,camera);
    scene.overrideMaterial=null;
    for(const object of hidden)object.visible=true;
    renderer.setRenderTarget(null);
    renderer.setClearColor(clear,clearAlpha);
    const u=composite.uniforms;
    u.tColor.value=colorTarget.texture;u.tNormal.value=normalTarget.texture;u.pixelRatio.value=renderer.getPixelRatio();
    baseRender(quadScene,quadCamera);
  };
  return composite.uniforms;
}
