import * as THREE from 'three';
import { ALBUM_FOLD_WIDTH,ALBUM_FOLD_HEIGHT,albumTurnColumns } from './album-fold.js';
import { renderAlbumPage,albumCoverOptions,ALBUM_COVER_COLOR } from './album-pages.js';

export const SHELF_ALBUM_WIDTH=.72,SHELF_ALBUM_HEIGHT=ALBUM_FOLD_HEIGHT*SHELF_ALBUM_WIDTH/(ALBUM_FOLD_WIDTH/2);
export const PEGBOARD_CARDS=[[-.96,.55,.49,.55,.09],[-.27,.65,.6,.44,-.04],[.34,-.44,.44,.52,-.07],[-1,-.21,.44,.48,-.08],[-.38,-.17,.53,.47,.06],[1.04,-.23,.36,.4,-.04]];
const PEGBOARD_PINS=['#c4664a','#d5a24d','#5e8a80','#4f6f9a','#c4664a','#d5a24d'];

// The six pinned photo cards and the journal, the parts of the photo wall that
// show live data. `fallback(ctx,W,H,index)` paints a card that has no photo.
// The journal is the album page's own book at half scale: the same curved
// cover face, so the shelf book can hand over to the reading view exactly.
export function createPegboardAlbum({texture,onChange,fallback}){
  const group=new THREE.Group();group.name='Pinned photo cards';
  const paper=new THREE.MeshStandardMaterial({color:'#fbf7ee',roughness:.9});
  function box(parent,x,y,z,w,h,d,material){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  const images=PEGBOARD_CARDS.map(([x,y,w,h,angle],i)=>{
    const card=new THREE.Group();card.position.set(x,y,.04+i*.002);card.rotation.z=angle;group.add(card);
    box(card,0,0,0,w,h,.012,paper);
    const mat=new THREE.MeshBasicMaterial({map:texture((ctx,W,H)=>fallback(ctx,W,H,i),256,256),toneMapped:false});
    const image=new THREE.Mesh(new THREE.PlaneGeometry(w-.05,h-.12),mat);image.position.set(0,.03,.008);image.castShadow=false;image.receiveShadow=true;card.add(image);
    const pin=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:PEGBOARD_PINS[i],roughness:.9}));pin.scale.set(.028,.028,.02);pin.position.set(0,h/2-.04,.02);pin.castShadow=true;card.add(pin);
    return mat;
  });
  const book=new THREE.Group();book.name='The same journal as the reading cover';
  const pages=new THREE.MeshStandardMaterial({color:'#f4ede0',roughness:.9}),coverBack=new THREE.MeshStandardMaterial({color:ALBUM_COVER_COLOR,roughness:.9});
  box(book,0,0,-.025,SHELF_ALBUM_WIDTH,SHELF_ALBUM_HEIGHT,.05,pages);
  box(book,0,0,-.053,SHELF_ALBUM_WIDTH+.012,SHELF_ALBUM_HEIGHT+.012,.014,coverBack);
  box(book,-SHELF_ALBUM_WIDTH/2+.008,0,-.018,.014,SHELF_ALBUM_HEIGHT+.012,.064,coverBack);
  for(let i=0;i<4;i++)box(book,SHELF_ALBUM_WIDTH/2+.003,0,-.042+i*.012,.006,SHELF_ALBUM_HEIGHT-.018,.004,new THREE.MeshStandardMaterial({color:i%2?'#ede8de':'#faf4e6',roughness:.9}));
  const geometry=new THREE.PlaneGeometry(SHELF_ALBUM_WIDTH,SHELF_ALBUM_HEIGHT,32,16),positions=geometry.attributes.position,uv=geometry.attributes.uv,columns=albumTurnColumns(0),scale=SHELF_ALBUM_WIDTH/(ALBUM_FOLD_WIDTH/2);
  for(let i=0;i<positions.count;i++){
    const u=uv.getX(i),point=columns[Math.round(u*32)];positions.setXYZ(i,point[0]*scale-SHELF_ALBUM_WIDTH/2,positions.getY(i),point[1]*scale);uv.setX(i,.5+.5*u);
  }geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const cover=new THREE.MeshBasicMaterial({map:texture((ctx,W,H)=>{ctx.fillStyle=ALBUM_COVER_COLOR;ctx.fillRect(0,0,W,H);},860,622),transparent:true,alphaTest:.02,toneMapped:false});
  const face=new THREE.Mesh(geometry,cover);face.name='Journal cover focus anchor';face.castShadow=false;book.add(face);
  let photoGeneration=0,coverGeneration=0;
  async function setPhotos(memories){
    const generation=++photoGeneration;
    const photos=await Promise.all(memories.slice(0,images.length).map(async record=>{const image=new Image();image.src=record.photo;try{await image.decode();return image;}catch{return null;}}));
    if(generation!==photoGeneration)return;
    images.forEach((mat,i)=>{
      const map=texture((ctx,W,H)=>{
        const image=photos[i];
        if(!image){fallback(ctx,W,H,i);return;}
        ctx.fillStyle='#eee7d3';ctx.fillRect(0,0,W,H);
        const fit=Math.min(W/image.width,H/image.height);ctx.drawImage(image,(W-image.width*fit)/2,(H-image.height*fit)/2,image.width*fit,image.height*fit);
      },300,300);mat.map?.dispose();mat.map=map;mat.needsUpdate=true;
    });onChange();
  }
  async function setPages(pages,coverPhoto=null){
    const generation=++coverGeneration,rendered=await renderAlbumPage({cover:true},{cover:true,...albumCoverOptions(pages,coverPhoto)});if(generation!==coverGeneration)return;
    const map=new THREE.CanvasTexture(rendered.canvas);map.colorSpace=THREE.SRGBColorSpace;cover.map?.dispose();cover.map=map;cover.needsUpdate=true;onChange();
  }
  setPages([]).catch(console.error);
  return {group,book,face,images,cover,setPhotos,setPages};
}
