/* =====================================================================
   Peugeot 206 GTi (3-door) — procedural builder
   Units: metres. +Z = forward, +Y = up, +X = car's left side.
   Origin: ground level, centre of wheelbase.
   Returns THREE.Group with named nodes and userData.wheels = [FL, FR, RL, RR].
   ===================================================================== */
import * as THREE from 'three';

/* ---------------- dimensions (spec) ---------------- */
export const CAR_LENGTH = 3.83;
export const CAR_WIDTH = 1.65;
export const CAR_HEIGHT = 1.43;
export const WHEELBASE = 2.44;
export const TRACK_FRONT = 1.43;
export const TRACK_REAR = 1.43;
export const WHEEL_DIAMETER = 0.62;
export const TYRE_WIDTH = 0.205;
export const RIDE_HEIGHT = 0.13;

const WHEEL_R = WHEEL_DIAMETER / 2;   // 0.31
const HALF_WB = WHEELBASE / 2;        // 1.22
const HALF_TRACK_F = TRACK_FRONT / 2; // 0.715
const HALF_TRACK_R = TRACK_REAR / 2;  // 0.715
const BODY_HW = 0.81;                 // half width of lower body

/* ---------------- Iranian licence plate texture ---------------- */
function makePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  if (!x) return null;
  const draw = () => {
    const S = 2; // 2x supersample of the original 512x128 layout
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, 1024, 256);
    x.scale(S, S);
    x.fillStyle = '#f7f7f1'; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = '#121212'; x.lineWidth = 6; x.strokeRect(3, 3, 506, 122);
    // green strip on the right with "ایران"
    x.fillStyle = '#17843a'; x.fillRect(420, 7, 84, 114);
    x.fillStyle = '#ffffff';
    x.font = 'bold 34px Vazir, Vazirmatn, Tahoma, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.save(); x.translate(462, 64); x.rotate(-Math.PI / 2); x.fillText('ایران', 0, 1); x.restore();
    // digits + letter
    x.fillStyle = '#0f0f0f';
    x.font = 'bold 76px Vazir, Vazirmatn, Tahoma, sans-serif';
    x.fillText('ب', 368, 68);
    x.fillText('۳۴۵', 270, 68);
    x.fillText('۱۲', 158, 68);
    // small flag on the left
    x.fillStyle = '#17843a'; x.fillRect(34, 14, 46, 15);
    x.fillStyle = '#ffffff'; x.fillRect(34, 29, 46, 15);
    x.fillStyle = '#da0000'; x.fillRect(34, 44, 46, 15);
    x.fillStyle = '#0f0f0f'; x.font = 'bold 22px Vazir, Vazirmatn, Tahoma, sans-serif';
    x.fillText('۲۰۶', 57, 88);
  };
  draw();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  // redraw once the Persian webfont is available so the glyphs are crisp
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { draw(); t.needsUpdate = true; }).catch(() => {});
  }
  return t;
}

// Sections from tail to nose: z, shoulder height, half-width, crown height,
// crown shoulder width, and amount by which the end wraps around the sides.
const sections = [
  [-1.92,.47,.68,.52,.44,.19],[-1.90,.63,.75,.71,.53,.21],
  [-1.83,.77,.795,.86,.57,.19],[-1.70,.83,.816,.99,.57,.14],
  [-1.52,.86,.822,1.16,.56,.10],[-1.31,.88,.819,1.32,.55,.065],
  [-1.10,.883,.808,1.406,.55,.015],[-.82,.883,.793,1.43,.565,0],
  [-.46,.88,.785,1.424,.576,0],[-.12,.875,.778,1.393,.59,0],
  [.13,.869,.777,1.315,.60,0],[.40,.861,.782,1.176,.62,0],
  [.69,.846,.797,1.015,.65,0],[.94,.821,.814,.901,.66,0],
  [1.24,.782,.825,.854,.655,.01],[1.49,.712,.823,.805,.62,.045],
  [1.68,.643,.807,.745,.57,.125],[1.82,.572,.769,.684,.54,.18],
  [1.90,.474,.707,.606,.48,.20],[1.915,.382,.67,.494,.44,.18],
  [1.88,.30,.65,.365,.42,.15],
];
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
function sample(i, t, k) {
  const a=sections[Math.max(0,i-1)][k], b=sections[i][k];
  const c=sections[i+1][k], d=sections[Math.min(sections.length-1,i+2)][k];
  return b + .5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
function arch(z) {
  const d = Math.min(Math.abs(z-HALF_WB), Math.abs(z+HALF_WB));
  const r=.343;
  return d >= r ? .223 : mix(.223,WHEEL_R+Math.sqrt(r*r-d*d),1-smooth(d,r-.017,r));
}
function shellGeometry() {
  const pos=[], idx=[];
  const nz=(sections.length-1)*8, half=32, stride=half*2+1;
  for(let j=0;j<=nz;j++) {
    const i=Math.min(sections.length-2,Math.floor(j/8)), t=j/8-i;
    const [z,b,w,h,c,wrap]=sections[i].map((_,k)=>sample(i,t,k));
    for(let k=-half;k<=half;k++) {
      const s=Math.sign(k), u=Math.abs(k)/half;
      let x,y;
      if(u<=.73) {
        const a=u/.73;
        x=c*Math.sin(a*Math.PI/2)+(w-c)*a**7;
        y=h-(h-b)*a**5-(.014+.019*smooth(h,.93,1.35))*a*a*(1-a);
      } else {
        const a=(u-.73)/.27;
        x=w*(1 + .028*Math.sin(a*Math.PI) - .104*a**3);
        const sideZ=z-Math.sign(z)*wrap*(x/w)**2.4;
        const floor=Math.min(b-.016,mix(.223,arch(sideZ),1-smooth(Math.abs(z),1.68,1.80)));
        y=mix(b,floor,a);
      }
      const zz=z-Math.sign(z)*wrap*(x/w)**2.4;
      pos.push(s*x,y,zz);
    }
  }
  function quad(a,b,c,d) {idx.push(a,b,d,b,c,d);}
  for(let j=0;j<nz;j++) for(let k=0;k<stride-1;k++) {
    const a=j*stride+k; quad(a,a+stride,a+stride+1,a+1);
  }
  // Hem and inner wheel wells: the opening remains clear at the outer skin.
  for(const k of [0,stride-1]) {
    const inner=pos.length/3;
    for(let j=0;j<=nz;j++) {
      const a=(j*stride+k)*3; pos.push(Math.sign(pos[a])*.55,pos[a+1]-.01,pos[a+2]);
    }
    for(let j=0;j<nz;j++) {
      const a=j*stride+k,b=a+stride,c=inner+j+1,d=inner+j;
      if(k===0) quad(b,a,d,c); else quad(a,b,c,d);
    }
  }
  // Rounded end sections turn under to meet the floor pan.
  for(const j of [0,nz]) {
    const base=pos.length/3;
    for(let k=0;k<stride;k++) {
      const a=(j*stride+k)*3; pos.push(pos[a]*.96,.235,pos[a+2]+(j===0?.10:-.12));
    }
    for(let k=0;k<stride-1;k++) {
      const a=j*stride+k; if(j===0) quad(a,a+1,base+k+1,base+k); else quad(a+1,a,base+k,base+k+1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  return g;
}
const standard=(color,roughness=.65,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const gloss=(color,roughness,metalness=0)=>new THREE.MeshPhysicalMaterial({color,roughness,metalness,clearcoat:1,clearcoatRoughness:.09});
const M={paint:gloss(0xb91320,.25,.39), glass:gloss(0x25343b,.24,.23), trim:standard(0x100f12),
  rubber:standard(0x161618,.87), rim:standard(0x777984,.28,.8), chrome:standard(0xdbe3ec,.22,.74),
  lens:gloss(0x748794,.23,.68), red:gloss(0xad061b,.24,.26), clear:gloss(0xa2a9ab,.27,.49),
  seam:standard(0x360d13), recess:standard(0x08090a), plate:new THREE.MeshStandardMaterial({map:makePlateTexture(),roughness:.55})};
M.paint.side=THREE.DoubleSide;
function add(parent,geo,mat,x=0,y=0,z=0) {
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
const sphere=new THREE.SphereGeometry(1,20,12);
function oval(parent,mat,x,y,z,sx,sy,sz) {const m=add(parent,sphere,mat,x,y,z);m.scale.set(sx,sy,sz);return m;}
function tube(parent,points,mat,r=.006) {
  if(points.length<2)return;
  const m=add(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),Math.max(8,points.length*2),r,5,false),mat);
  m.castShadow=false;return m;
}
function lathe(profile) {const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),48);g.rotateZ(-Math.PI/2);return g;}
const wheelRubber=lathe([[.222,-.088],[.245,-.102],[.269,-.103],[.291,-.093],[.303,-.073],[.31,-.052],[.311,0],[.31,.052],[.303,.073],[.291,.093],[.269,.103],[.245,.102],[.222,.088],[.222,-.088]]);
const wheelLip=lathe([[.218,.088],[.231,.091],[.233,.097],[.228,.105],[.218,.106],[.215,.099],[.218,.088]]);
const treadTexture=(()=>{
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');
  ctx.fillStyle='#313136';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#151519';ctx.lineWidth=4;
  for(let x=-16;x<=528;x+=16){ctx.beginPath();ctx.moveTo(x-5,0);ctx.lineTo(x+4,40);ctx.lineTo(x-2,66);ctx.lineTo(x+5,98);ctx.lineTo(x-4,128);ctx.stroke();}
  for(const y of [31,58,79,103]) {ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
})();
const tyreMat=standard(0x85858a,.9);tyreMat.map=treadTexture;
const tyreUV=wheelRubber.getAttribute('uv');
for(let i=0;i<tyreUV.count;i++)tyreUV.setY(i,(wheelRubber.attributes.position.getX(i)+.104)/.208);
function wheel(side) {
  const pivot=new THREE.Group(), g=new THREE.Group();pivot.add(g);if(side<0)g.rotation.y=Math.PI;
  add(g,wheelRubber,tyreMat);add(g,wheelLip,M.chrome);
  const ax=(r,h,x,mat)=>{const m=add(g,new THREE.CylinderGeometry(r,r,h,32),mat,x);m.rotation.z=-Math.PI/2;};
  ax(.218,.04,.045,M.recess); ax(.170,.015,.071,M.rim);ax(.061,.027,.094,M.rim);ax(.032,.012,.113,M.chrome);
  const shape=new THREE.Shape();shape.moveTo(-.026,.043);shape.quadraticCurveTo(-.038,.088,-.027,.143);
  shape.lineTo(-.015,.221);shape.lineTo(.023,.221);shape.quadraticCurveTo(.043,.145,.029,.047);shape.closePath();
  const spoke=new THREE.ExtrudeGeometry(shape,{depth:.012,bevelEnabled:true,bevelSegments:2,bevelSize:.006,bevelThickness:.005,curveSegments:6});
  spoke.rotateY(Math.PI/2);
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;add(g,spoke,M.rim,.088).rotation.x=a;oval(g,M.chrome,.112,.046*Math.cos(a),.046*Math.sin(a),.007,.007,.007);}
  return pivot;
}

function drawing(points,closed=true) {
  const p=new THREE.Path();p.moveTo(...points[0]);
  for(const a of points.slice(1)) if(a.length===2)p.lineTo(...a);else if(a.length===4)p.quadraticCurveTo(...a);else p.bezierCurveTo(...a);
  if(closed)p.closePath();return p.getPoints(7);
}
const shell=shellGeometry();
// Project the 2D styling drawings to the real curved shell; the glass and
// lamp inserts follow the body instead of sitting in flat floating panels.
function decorate(car,body) {
  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  const grids=new Map();
  function projection(mode,u,b,offset) {
    let bins=grids.get(mode);
    const cell=.065, ix=Math.floor(u/cell), iy=Math.floor(b/cell);
    if(!bins) {
      bins=new Map();grids.set(mode,bins);
      const p=body.geometry.attributes.position, ids=body.geometry.index.array;
      const project=i=>{
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        return mode==='top'?[x,z,y]:mode==='front'?[x,y,z]:mode==='rear'?[x,y,-z]:[z,y,mode*x];
      };
      const points=Array.from({length:p.count},(_,i)=>project(i));
      for(let i=0;i<ids.length;i+=3) {
        const a=points[ids[i]], c=points[ids[i+1]], d=points[ids[i+2]];
        const dx=c[0]-a[0],dy=c[1]-a[1],ex=d[0]-a[0],ey=d[1]-a[1];
        const det=dx*ey-dy*ex;if(Math.abs(det)<1e-9)continue;
        const tri=[a,dx,dy,ex,ey,1/det,c[2]-a[2],d[2]-a[2]];
        for(let x=Math.floor(Math.min(a[0],c[0],d[0])/cell);x<=Math.floor(Math.max(a[0],c[0],d[0])/cell);x++)
          for(let y=Math.floor(Math.min(a[1],c[1],d[1])/cell);y<=Math.floor(Math.max(a[1],c[1],d[1])/cell);y++) {
            const key=x*128+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(tri);
          }
      }
    }
    let h=-Infinity;
    for(const [a,dx,dy,ex,ey,inv,dz,ez] of bins.get(ix*128+iy)||[]) {
      const x=u-a[0],y=b-a[1],s=(x*ey-y*ex)*inv,t=(y*dx-x*dy)*inv;
      if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001)h=Math.max(h,a[2]+s*dz+t*ez);
    }
    if(!Number.isFinite(h)||(typeof mode==='number'&&h<.3))return null;
    h+=offset;
    return mode==='top'?v(u,h,b):mode==='front'?v(u,b,h):mode==='rear'?v(u,b,-h):v(mode*h,b,u);
  }
  function patch(name,mode,commands,mat,offset=.006,depth=2) {
    const path=drawing(commands);path.pop();
    const pts=[],ids=[],vertices=new Map();
    function index(q) {
      const key=`${Math.round(q.x*1e6)},${Math.round(q.y*1e6)}`;
      if(!vertices.has(key)) {
        const p=projection(mode,q.x,q.y,offset);
        if(!p)vertices.set(key,-1);
        else {vertices.set(key,pts.length/3);pts.push(p.x,p.y,p.z);}
      }
      return vertices.get(key);
    }
    function triangle(a,b,c,d) {
      if(d){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);
        triangle(a,ab,ca,d-1);triangle(ab,b,bc,d-1);triangle(ca,bc,c,d-1);triangle(ab,bc,ca,d-1);return;}
      const i=index(a),j=index(b),k=index(c);if(Math.min(i,j,k)<0)return;
      if(mode==='front'||mode===-1)ids.push(i,j,k);else ids.push(i,k,j);
    }
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(path,[]))triangle(path[a],path[b],path[c],depth);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(ids);g.computeVertexNormals();
    // The overlays are open surfaces and do not cast a second shadow on the paint.
    mat.side=THREE.DoubleSide;const m=add(car,g,mat);m.castShadow=false;m.name=name;return m;
  }
  function line(mode,commands,mat,r=.006,offset=.008) {return tube(car,drawing(commands,false).map(p=>projection(mode,p.x,p.y,offset)).filter(Boolean),mat,r);}
  const frontGlass=[[-.655,.85],[-.36,.98,.36,.98,.655,.85],[.624,.56,.601,.18,.543,.026],[.30,-.055,-.30,-.055,-.543,.026],[-.601,.18,-.624,.56,-.655,.85]];
  const rearGlass=[[-.615,-1.62],[-.35,-1.73,.35,-1.73,.615,-1.62],[.61,-1.39,.58,-1.21,.521,-1.14],[.26,-1.103,-.26,-1.103,-.521,-1.14],[-.58,-1.21,-.61,-1.39,-.615,-1.62]];
  const inset=(cmd,cx,cy,sx,sy)=>cmd.map(a=>a.map((v,i)=>i%2?cy+(v-cy)*sy:cx+(v-cx)*sx));
  patch('Windshield seal','top',frontGlass,M.trim,.007,3);
  patch('Curved windshield','top',inset(frontGlass,0,.44,.944,.91),M.glass,.013,3);
  patch('Hatch glass seal','top',rearGlass,M.trim,.008,3);
  patch('Curved hatch glass','top',inset(rearGlass,0,-1.41,.94,.86),M.glass,.015,3);
  line('top',[[-.51,.798],[-.29,.815,-.09,.808,.20,.785]],M.trim,.009,.025);
  line('top',[[.47,.787],[.21,.835,-.02,.816,-.23,.774]],M.trim,.008,.026);
  line('top',[[.045,-1.63],[.19,-1.611,.41,-1.595]],M.trim,.01,.028);
  for(const side of [-1,1]) {
    const front=[[.639,.94],[.55,1.037,.22,1.232,-.036,1.318],[-.175,1.348,-.346,1.351,-.459,1.35],[-.512,.932],[.20,.925,.55,.927,.639,.94]];
    const back=[[-.531,.935],[-.477,1.351],[-.72,1.361,-.955,1.345,-1.116,1.313],[-1.251,1.277,-1.321,1.17,-1.352,1.089],[-1.319,1.008,-1.126,.961,-.952,.944],[-.531,.935]];
    for(const [name,shape,x,y] of [['Door glass',front,-.07,1.12],['Quarter glass',back,-.89,1.13]]) {
      patch(name+' gasket',side,shape,M.trim,.010,3);patch(name,side,inset(shape,x,y,.944,.911),M.glass,.016,3);
    }
    line(side,[[.66,.921],[.73,.85,.767,.77,.755,.681],[.738,.509,.704,.331,.637,.292],[.26,.269,-.36,.27,-.665,.291],[-.765,.317,-.766,.49,-.728,.61],[-.687,.73,-.609,.832,-.528,.923]],M.seam,.004,.006);
    line(side,[[.665,.477],[.25,.462,-.45,.462,-.756,.484]],M.paint,.016,.013);
    line(side,[[.764,.266],[.31,.248,-.35,.247,-.775,.263]],M.paint,.021,.007);
    const handle=projection(side,-.455,.804,.011);if(handle)oval(car,M.trim,...handle.toArray(),.015,.026,.082);
    const mirror=oval(car,M.paint,side*.786,.980,.588,.138,.064,.097);mirror.rotation.y=side*.19;
    oval(car,M.trim,side*.718,.952,.577,.082,.045,.057);
    oval(car,M.chrome,side*.805,.984,.511,.103,.045,.013);
    const lamp=[[.318,.626],[.457,.646,.592,.731,.688,.732],[.742,.734,.78,.693,.754,.642],[.711,.576,.611,.573,.564,.577],[.453,.584,.365,.598,.318,.626]];
    const mirrorShape=a=>a.map(q=>q.map((n,i)=>i%2?n:n*side));
    patch('Swept headlamp seal','front',mirrorShape(lamp),M.trim,.012,3);
    patch('Swept headlamp','front',mirrorShape(inset(lamp,.58,.646,.951,.86)),M.lens,.021,3);
    for(const [u,y,r] of [[.504,.623,.027],[.598,.647,.045],[.687,.659,.04]]){
      const p=projection('front',side*u,y,.023);if(!p)continue;
      const ring=add(car,new THREE.TorusGeometry(r*.79,.0038,7,24),M.chrome,...p.toArray());ring.scale.y=.82;ring.rotation.y=side*.50;
      oval(car,M.clear,p.x,p.y,p.z,r*.66,r*.56,.009).rotation.y=side*.48;
    }
    const tail=[[.545,.744],[.553,.819,.606,.879,.648,.876],[.704,.867,.764,.819,.778,.766],[.775,.709,.727,.678,.649,.681],[.591,.681,.548,.701,.545,.744]];
    patch('Rear lamp trim','rear',mirrorShape(tail),M.trim,.014,3);
    patch('Wraparound red rear lamp','rear',mirrorShape(inset(tail,.66,.76,.95,.92)),M.red,.022,3);
    patch('Rear lamp reflector','rear',mirrorShape([[.565,.734],[.64,.725,.728,.735,.766,.752],[.761,.723,.744,.708,.718,.703],[.654,.694,.602,.699,.572,.714],[.565,.734]]),M.clear,.029,2);
    const fog=projection('front',side*.63,.422,.015);if(fog){oval(car,M.recess,fog.x,fog.y,fog.z,.062,.057,.023);oval(car,M.clear,fog.x,fog.y,fog.z+.022,.040,.039,.014);}
    const refl=projection('rear',side*.63,.341,.016);if(refl)oval(car,M.red,refl.x,refl.y,refl.z,.041,.033,.012);
    patch('Bonnet vent','top',mirrorShape([[.429,1.004],[.47,.951,.53,.944,.551,.961],[.527,1.07,.48,1.093,.441,1.078],[.429,1.004]]),M.trim,.008,2);
    for(let n=0;n<3;n++)line('top',mirrorShape([[.448+n*.022,1.006-n*.012],[.454+n*.021,1.060-n*.010]]),M.rim,.003,.013);
  }
  const intake=[[-.524,.464],[-.344,.482,.344,.482,.524,.464],[.494,.373,.338,.319,.188,.313],[-.188,.313],[-.338,.319,-.494,.373,-.524,.464]];
  patch('Lower front intake','front',intake,M.recess,.011,3);
  for(let n=0;n<5;n++){const y=.343+n*.024, w=.29+n*.044;line('front',[[-w,y],[0,y-.007],[w,y]],M.trim,.005,.018);}
  line('front',[[-.684,.509],[-.44,.485,.44,.485,.684,.509]],M.paint,.023,.015);
  patch('Upper grille opening','front',[[-.404,.586],[-.22,.59,.22,.59,.404,.586],[.38,.543,.195,.546,0,.546],[-.195,.546,-.38,.543,-.404,.586]],M.recess,.013,3);
  line('rear',[[-.734,.521],[-.514,.488,.514,.488,.734,.521]],M.seam,.011,.012);
  line('rear',[[-.706,.494],[-.484,.469,.484,.469,.706,.494]],M.paint,.021,.016);
  patch('Rear diffuser','rear',[[-.56,.28],[-.515,.346,-.45,.357,-.371,.36],[.40,.36],[.49,.352,.55,.329,.586,.268],[-.56,.28]],M.trim,.017,3);
  for(const x of [.30,.406]) {
    const tip=add(car,new THREE.TorusGeometry(.039,.008,8,24),M.chrome,x,.262,-1.88);tip.castShadow=false;
    oval(car,M.recess,x,.262,-1.871,.038,.036,.026);
  }
  for(const [mode,y,sign] of [['front',.302,1],['rear',.408,-1]]) {
    const p=projection(mode,0,y,.043);if(!p)continue;
    const holder=oval(car,M.trim,0,y,p.z-sign*.009,.267,.062,.017);
    holder.name='Plate recess';const plate=add(car,new THREE.PlaneGeometry(.492,.102),M.plate,0,y,p.z+sign*.010);
    plate.rotation.y=sign<0?Math.PI:0;plate.castShadow=false;
  }
  for(const [mode,y,sign] of [['front',.604,1],['rear',.645,-1]]) {
    const p=projection(mode,0,y,.025);if(!p)continue;
    const badge=add(car,new THREE.PlaneGeometry(.113,.106),badgeMaterial,0,y,p.z);badge.rotation.y=sign<0?Math.PI:0;badge.castShadow=false;
  }
  for(const [x,text] of [[-.43,'206'],[.41,'GTi']]) {
    const p=projection('rear',x,.575,.016);if(!p)continue;
    const m=add(car,new THREE.PlaneGeometry(.112,.04),letterMaterial(text),p.x,p.y,p.z);m.rotation.y=Math.PI+x*.42;m.castShadow=false;
  }
  tube(car,[v(-.52,1.322,-1.242),v(-.33,1.358,-1.316),v(0,1.379,-1.349),v(.33,1.358,-1.316),v(.52,1.322,-1.242)],M.paint,.030);
  tube(car,[v(-.225,1.351,-1.361),v(0,1.356,-1.387),v(.225,1.351,-1.361)],M.red,.009);
  oval(car,M.trim,0,1.414,-.99,.023,.018,.035);
  tube(car,[v(0,1.423,-.99),v(0,1.56,-1.10),v(0,1.717,-1.23)],M.trim,.004);
}
const badgeMaterial=new THREE.MeshBasicMaterial({map:new THREE.TextureLoader().load('./images/lion-shield.svg',t=>{t.colorSpace=THREE.SRGBColorSpace;}),transparent:true,alphaTest:.25});
function letterMaterial(text){
  const c=document.createElement('canvas');c.width=128;c.height=48;const ctx=c.getContext('2d');
  ctx.font='italic bold 38px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#e8ebf1';ctx.fillText(text,64,25);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.3});
}
// Cached styling meshes are shared by the showroom and driving instances.
let prototype;
export function buildCar() {
  if(!prototype) {
    prototype=new THREE.Group();prototype.name='Peugeot 206 GTi';
    const body=add(prototype,shell,M.paint);body.name='Sculpted body shell';
    add(prototype,new THREE.BoxGeometry(1.05,.077,3.25),M.recess,0,.203,0);
    decorate(prototype,body);
    for(const [name,x,z] of [['FL',HALF_TRACK_F,HALF_WB],['FR',-HALF_TRACK_F,HALF_WB],['RL',HALF_TRACK_R,-HALF_WB],['RR',-HALF_TRACK_R,-HALF_WB]]) {
      const w=wheel(Math.sign(x));w.name='Wheel_'+name;w.position.set(x,WHEEL_R,z);prototype.add(w);
    }
  }
  const car=prototype.clone(true);
  car.userData.wheels=['FL','FR','RL','RR'].map(n=>car.getObjectByName('Wheel_'+n));
  return car;
}
export default buildCar;
