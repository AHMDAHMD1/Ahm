import * as THREE from 'three';

// Fixed geometry: only surface textures scroll, never the road vertices.
export function buildRoad(scene,width,length,roadMat,gravelMat) {
  function ribbon(w,x,y,mat) {
    const g=new THREE.PlaneGeometry(w,length);
    g.rotateX(-Math.PI/2);g.translate(x,y,-300);
    const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);
  }
  ribbon(width,0,0,roadMat);
  for(const s of [-1,1]) ribbon(2.45,s*(width*.5+1.16),-.04,gravelMat);
}

const radius=.366;
const coinGeo=new THREE.CylinderGeometry(radius,radius,.091,40);
coinGeo.rotateX(Math.PI/2);
const edge=new THREE.MeshStandardMaterial({color:0xb96b20,metalness:.38,roughness:.35});
const cap=new THREE.MeshBasicMaterial({color:0x91490e,toneMapped:false});
const map=new THREE.TextureLoader().load('./images/star-coin.svg',t=>{
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
});
const face=new THREE.MeshBasicMaterial({map,alphaTest:.35,toneMapped:false});
const faceGeo=new THREE.PlaneGeometry(radius*2,radius*2);
export function makeCoin() {
  const m=new THREE.Mesh(coinGeo,[edge,cap,cap]);
  for (const sign of [-1,1]) {
    const f=new THREE.Mesh(faceGeo,face);f.position.z=sign*.0465;
    if(sign<0)f.rotation.y=Math.PI;
    m.add(f);
  }
  return m;
}
