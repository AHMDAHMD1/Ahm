import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Profiles model the LX and the early 131 SE (with side mouldings).
// Front is +Z. Glass, pillars, lights and bumpers are actual geometry.
const specs = {
  samand: { w:.86, end:2.23, axle:1.32, r:.31, belt:.99, roof:1.46, deck:.98, inset:.13,
    glass:[[.72,.91],[.59,.46],[.57,-.64],[.72,-1.19]], lamp:.49, nose:.15, trim:.055 },
  pride: { w:.79, end:1.97, axle:1.17, r:.275, belt:.94, roof:1.42, deck:.94, inset:.105,
    glass:[[.67,.82],[.57,.44],[.56,-.56],[.67,-1.03]], lamp:.38, nose:.10, trim:.073 },
};
const mat=(color,roughness=.45,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const dark=mat(0x1d1e22,.8), rubber=mat(0x131416,.95), silver=mat(0xbac2c9,.32,.5), plate=mat(0xeeeadd,.65);
const red=mat(0xb01923,.26), white=mat(0xcad5df,.22,.32), amber=mat(0xe89925,.38);
const glass=mat(0x263943,.2,.26), gasket=mat(0x11191d,.56);

function shell(sections) {
  const vertices=[],indices=[],n=20;
  for (const [z,w,low,high] of sections) for(let i=0;i<n;i++) {
    const a=i*2*Math.PI/n, c=Math.cos(a), s=Math.sin(a);
    vertices.push(w*Math.sign(c)*Math.abs(c)**.44,(high+low)/2+(high-low)/2*Math.sign(s)*Math.abs(s)**.46,z);
  }
  for(let j=0;j<sections.length-1;j++) for(let i=0;i<n;i++) {
    const a=j*n+i,b=j*n+(i+1)%n; indices.push(a,b,a+n,b,b+n,a+n);
  }
  const last=(sections.length-1)*n;
  for(let i=1;i<n-1;i++) indices.push(0,i+1,i,last,last+i,last+i+1);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function buildTrafficCar(kind,color) {
  const d=specs[kind], lx=kind==='samand', g=new T.Group();
  g.name=lx?'Samand LX':'Pride 131';
  const paint=mat(color,.31,.22), {w,end,axle,r,belt,roof,deck,inset}=d;
  function add(geo,m,x=0,y=0,z=0) {const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o;}
  function box(m,x,y,z,a,b,c,r=.025){return add(new RoundedBoxGeometry(a,b,c,1,r),m,x,y,z);}
  function quad(m,a,b,c,d) {
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();return add(geo,m);
  }
  add(shell([[-end,w-inset,.43,deck-.19],[-end+.08,w-.045,.34,deck-.055],[-end+.24,w-.011,.33,deck],[-1.06,w,.32,deck],[0,w,.32,belt],[1.02,w-.015,.32,belt-.02],[end-.29,w-.05,.33,belt-.09],[end-.075,w-.10,.34,belt-.15],[end,w-.15,.44,belt-.25]]),paint);
  // Cabin outer surface. Bordered panes leave full-width painted pillars.
  const [[a,za],[b,zb],[c,zc],[e,ze]]=d.glass, base=belt-.035;
  const row=[[[a,base,za],[b,roof-.065,zb]],[[e,base,ze],[c,roof-.065,zc]]];
  const lerp=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  function pane(lo0,lo1,hi0,hi1,mirror=false){
    const draw=(material,l,h,pad,offset)=>{
      const mix=(p,q,r,s,u,v)=>lerp(lerp(p,q,u),lerp(r,s,u),v).map((x,i)=>x+offset[i]);
      const p=[mix(lo0,lo1,hi0,hi1,pad,l),mix(lo0,lo1,hi0,hi1,1-pad,l),mix(lo0,lo1,hi0,hi1,1-pad,h),mix(lo0,lo1,hi0,hi1,pad,h)];
      quad(material,...(mirror?p.reverse():p));
    };
    draw(paint,0,1,0,[0,0,0]);
    const off=mirror?-.005:.005;
    // Offset upwards/outwards from the sloping shell so it cannot z-fight.
    draw(gasket,.07,.94,.033,[0,.012,off]);
    draw(glass,.105,.90,.057,[0,.020,off*1.5]);
  }
  for(const [i,[[x,y,z],[xt,yt,zt]]] of row.entries()){
    pane([-x,y,z],[x,y,z],[-xt,yt,zt],[xt,yt,zt],i===1);
  }
  for(const s of [-1,1]){
    const lower=t=>lerp([s*a,base,za],[s*e,base,ze],t);
    const upper=t=>lerp([s*b,roof-.065,zb],[s*c,roof-.065,zc],t);
    // Side quads use their own winding and sit just outside the trim.
    function side(m,l,h,p,q,offset){
      const at=(t,v)=>{const pt=lerp(lower(t),upper(t),v);pt[0]+=s*offset;return pt;};
      const pts=[at(l,p),at(h,p),at(h,q),at(l,q)];quad(m,...(s<0?pts.reverse():pts));
    }
    side(paint,0,1,0,1,0);
    for(const [l,h] of [[.045,.48],[.51,.94]]){
      side(gasket,l,h,.08,.92,.008);side(glass,l+.014,h-.014,.115,.88,.016);
    }
    box(lx?paint:dark,s*(w+.035),1.045,.66,.19,.12,.23,.045);
    const mould=box(dark,s*(w-.015),.62,-.015,.045,d.trim,1.98,.02);mould.rotation.y=s*.006;
    for(const z of [.11,-.72]) box(lx?silver:dark,s*(w-.006),.83,z,.034,.027,.143,.013);
  }
  box(paint,0,roof-.058,(zb+zc)/2,(b+c)*.98,.117,zb-zc+.14,.057);
  for(const sign of [-1,1]){
    const z=sign*(end-.045);
    box(lx?paint:dark,0,.48,z,(w-inset)*2+.13,.23,.24,.078);
    box(dark,0,.48,z+sign*.116,w*1.40,.042,.022,.01);
    box(dark,0,.64,z+sign*.10,.44,.13,.043,.019);
    box(plate,0,.64,z+sign*.128,.366,.093,.019,.008);
    box(mat(0x225a9f),-.158,.64,z+sign*.141,.039,.086,.012,.004);
  }
  box(dark,0,.735,end+.012,lx?.55:.47,.12,.065,.023);
  for(const y of [.70,.734,.768]) box(silver,0,y,end+.048,lx?.48:.39,.009,.013,.004);
  box(silver,0,.747,end+.063,.059,.051,.023,.011);
  box(silver,0,.83,-end-.027,lx?.067:.047,.039,.018,.008);
  for(const s of [-1,1]){
    const head=box(white,s*(w-.27),.766,end-.087,d.lamp,d.nose,.17,lx?.044:.022);head.rotation.y=s*.22;
    const tail=box(red,s*(w-.245),.785,-end+.01,d.lamp,lx?.225:.184,.13,lx?.06:.026);tail.rotation.y=-s*.20;
    const slot=box(lx?white:amber,s*(w-.25),lx?.761:.806,-end-.056,d.lamp*.77,.046,.018,.013);slot.rotation.y=-s*.16;
    if(!lx)box(white,s*(w-.36),.753,-end-.054,.089,.043,.024,.008);
    for(const z of [-axle,axle]){
      const x=s*(w-.085), tire=add(new T.CylinderGeometry(r,r,.192,20),rubber,x,r,z);tire.rotation.z=Math.PI/2;
      const rim=add(new T.CylinderGeometry(r*.67,r*.67,.202,18),silver,x,r,z);rim.rotation.z=Math.PI/2;
      for(let i=0;i<(lx?7:4);i++){
        const a=i*2*Math.PI/(lx?7:4);
        add(new T.SphereGeometry(r*.088,6,4),dark,x+s*.101,r+Math.cos(a)*r*.446,z+Math.sin(a)*r*.446).scale.x=.38;
      }
    }
  }
  g.traverse(o=>{if(o.isMesh){o.castShadow=o.material===paint||o.material===rubber; o.receiveShadow=true;}});
  return g;
}
