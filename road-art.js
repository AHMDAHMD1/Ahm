import * as THREE from 'three';

// Keep simulation coordinates straight; bend the rendered ribbons and props together.
export function roadView(scene,width,length,roadMat,gravelMat) {
  function ribbon(w,x,y,mat) {
    const g=new THREE.PlaneGeometry(w,length,2,175);
    g.rotateX(-Math.PI/2);g.translate(x,y,-300);
    const base=g.attributes.position.array.slice();
    const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.frustumCulled=false;scene.add(m);
    return [g.attributes.position,base];
  }
  const ribbons=[ribbon(width,0,0,roadMat),...[-1,1].map(s=>ribbon(2.45,s*(width*.5+1.16),-.04,gravelMat))];
  return function draw(distance, scenery, posts, traffic, obstacles, coins) {
    const phase=distance*4.2;
    const bend=z=>{
      const d=Math.max(0,-z);
      return (1-Math.exp(-((d/49)**2)))*(12*Math.sin(d*.019+phase)+5*Math.sin(d*.031-phase*.68));
    };
    for(const [p,base] of ribbons) {
      for(let i=0;i<p.count;i++)p.setX(i,base[i*3]+bend(base[i*3+2]));
      p.needsUpdate=true;
    }
    for(const pool of [scenery,posts])for(const p of pool)p.position.x=p.userData.roadX+bend(p.position.z);
    for(const pool of [traffic,obstacles,coins])for(const o of pool)if(o.active) {
      o.mesh.position.x=o.x+bend(o.z);
      if(pool===traffic)o.mesh.rotation.y=Math.PI+Math.atan2(bend(o.z+1)-bend(o.z-1),2);
    }
  };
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
