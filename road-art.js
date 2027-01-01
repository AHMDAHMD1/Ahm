import * as THREE from 'three';

// World-anchored bends: transform into the player's forward frame.
const center = s => 34*Math.sin(s/145) + 21*Math.sin(s/83);
export function roadFrame(s) {
  const origin = center(s), slope = 34/145*Math.cos(s/145) + 21/83*Math.cos(s/83);
  return z => center(s-z) - origin + slope*z;
}
export function buildRoad(scene,width,length,roadMat,gravelMat) {
  const ribbons = [];
  function ribbon(w,x,y,mat) {
    const g=new THREE.PlaneGeometry(w,length,1,Math.ceil(length/4));
    g.rotateX(-Math.PI/2);g.translate(x,y,-300);
    const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.frustumCulled=false;scene.add(m);
    ribbons.push([g.attributes.position,x]);
  }
  ribbon(width,0,0,roadMat);
  for(const s of [-1,1]) ribbon(2.45,s*(width*.5+1.16),-.04,gravelMat);
  return bend => {
    for(const [p,x] of ribbons) {
      for(let i=0;i<p.count;i+=2){const mid=x+bend(p.getZ(i)), half=(p.getX(i+1)-p.getX(i))/2; p.setX(i,mid-half);p.setX(i+1,mid+half);}
      p.needsUpdate=true;
    }
  };
}

const radius=.366;
const coinGeo=new THREE.CylinderGeometry(radius,radius,.091,40);
coinGeo.rotateX(Math.PI/2);
const edge=new THREE.MeshBasicMaterial({color:0xb96b20,toneMapped:false});
const map=new THREE.TextureLoader().load('./images/arcade/race-coin-face.webp',t=>{
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
});
const face=new THREE.MeshBasicMaterial({map,color:0xffffff,toneMapped:false});
export function makeCoin() {
  return new THREE.Mesh(coinGeo,[edge,face,face]);
}
