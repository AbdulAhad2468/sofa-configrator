import {
  Box3, BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute,
  Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry,
  TorusGeometry, TubeGeometry, Vector2, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { getModel, colorValue, legFinishes, finishes } from '../lib/catalog.mjs';

const pi = Math.PI, {sin,cos,abs,pow} = Math;
const sides = [-1,1];
const V = a => new Vector3(...a);
const rot = [0,0,0];

function surface(n,m,point,reverse=false) {
  const xyz=[], uv=[], indices=[];
  for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) {
    const [x,y,z,u,v] = point(i/n,j/m);
    xyz.push(x,y,z);
    uv.push(u,v);
    const a=j*(n+1)+i,b=a+n+1;
    if(i<n && j<m) indices.push(...(reverse?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1]));
  }
  const g=new BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

// A perimeter of tangent straight sections and quarter circles.
function outline(w,d,r,t) {
  const lengths=[d-2*r,pi*r/2,w-2*r,pi*r/2,d-2*r,pi*r/2,w-2*r,pi*r/2];
  let distance=t*(2*w+2*d+(2*pi-8)*r);
  let x=w/2,z=-d/2+r;
  for(let k=0;k<8;k++){
    const len=lengths[k],a=Math.floor(k/2)*pi/2;
    const part=Math.min(distance,len);
    const angle=a+((k%2)?part/r:0);
    if(k%2){ x+=r*(cos(angle)-cos(a)); z+=r*(sin(angle)-sin(a)); }
    else { x-=part*sin(a); z+=part*cos(a); }
    if(distance<=len || k===7) return [x,z,cos(angle),sin(angle)];
    distance-=len;
  }
}

export function makeFurniture(c) {
  const model=getModel(c.model);
  const W=c.width,H=c.height,D=c.depth;
  const root=new Group(), sofa=new Group();
  root.name=model.name;
  sofa.name='Sofa';
  root.add(sofa);
  const finish=finishes.find(f=>f.id===c.finish);
  const legFinish=legFinishes.find(f=>f.id===c.legFinish);
  const mat=(name,color,roughness=.65,metalness=0)=>new MeshStandardMaterial({name,color,roughness,metalness});
  const cloth=mat('Upholstery',colorValue(c.color),finish.roughness);
  const cord=mat('Piping',colorValue(c.color),.85);
  cord.color.multiplyScalar(.69);
  const frame=mat('Legs and frame',legFinish.color,.42,c.legs==='metal'?.58:legFinish.metalness);
  const iron=mat('Steel','#313135',.32,.62);
  const chrome=mat('Bright hardware','#b6b4ae',.23,.8);
  const rubber=mat('Glides','#19191a',.76);
  const brass=mat('Antique studs','#b38953',.35,.64);
  function add(name,g,pos,material=cloth,rotation=rot,parent=sofa) {
    if (!g.index) g=mergeVertices(g);
    const normals=g.attributes.normal;
    const normal=new Vector3();
    for(let i=0;i<normals.count;i++){
      normal.fromBufferAttribute(normals,i);
      if(normal.lengthSq()<.0001) normal.set(0,g.attributes.position.getY(i)>0?1:-1,0);
      normal.normalize();
      normals.setXYZ(i,normal.x,normal.y,normal.z);
    }
    if (material===cloth) {
      const p=g.attributes.position;
      g.setAttribute('color',new Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3));
      material.vertexColors=true;
    }
    const o=new Mesh(g,material);
    o.name=name;
    o.position.set(...pos);
    o.rotation.set(...rotation);
    parent.add(o);
    return o;
  }
  function block(name,size,pos,r,material=cloth,rotation=rot,parent=sofa){
    const g=new RoundedBoxGeometry(...size,2,r);
    const uv=g.attributes.uv;
    if(material===cloth){
      for(let i=0;i<uv.count;i++){
        const face=Math.floor(i*6/uv.count);
        const u=face<2?size[2]:size[0];
        const v=face===2||face===3?size[2]:size[1];
        uv.setXY(i,uv.getX(i)*u/100,uv.getY(i)*v/100);
      }
    }
    return add(name,g,pos,material,rotation,parent);
  }
  function cylinder(name,r1,r2,h,pos,material,rotation=rot,parent=sofa){
    return add(name,new CylinderGeometry(r1,r2,h,24),pos,material,rotation,parent);
  }
  function rail(name,pts,r,material=cord,parent=sofa,closed=false){
    const path=new CatmullRomCurve3(pts.map(V),closed);
    return add(name,new TubeGeometry(path,Math.max(16,pts.length),r,6,closed),rot,material,rot,parent);
  }
  // Curved boxing, a sprung crown and gathered corners. The welt runs on the same surface.
  function cushion(name,size,pos,options={}) {
    const [w,h,d]=size;
    const {round=8,loft=2.4,rotation=rot,pipe=true,warp,soft=.3,parent=sofa}=options;
    const r=Math.min(round,w*.47,d*.47), perimeter=2*(w+d)+(2*pi-8)*r;
    const n=Math.max(72,Math.ceil(perimeter/2.5));
    const edge=Math.min(h*.385,r*.8);
    // Parallel cloth panels keep the weave and folds aligned across each crown.
    const g=new BoxGeometry(2,2,2,Math.min(46,Math.max(16,Math.ceil(w/2))),10,
      Math.min(42,Math.max(16,Math.ceil(d/2))));
    const {position,normal,uv}=g.attributes;
    const groups=new Map();
    function shape(x,y,z) {
      const u=2*x/w,v=2*z/d;
      const crown=(1-u*u)*(1-v*v);
      const tension=sin(x*1.32+.15*z)*sin(.71*x+.45)*pow(abs(v),11)
        +sin(z*1.6-u)*sin(z*.61+1.2)*pow(abs(u),12);
      const height=y+Math.sign(y)*(loft*crown+soft*.44*tension)*pow(abs(2*y/h),3);
      const p=[x,height,z];
      warp?.(p,u/2,v/2,height/h);
      return p;
    }
    for(let i=0;i<position.count;i++){
      const sx=position.getX(i), sy=position.getY(i), sz=position.getZ(i);
      const x=sx*w/2,z=sz*d/2,y=sy*h/2;
      const cx=Math.max(-w/2+r,Math.min(w/2-r,x));
      const cz=Math.max(-d/2+r,Math.min(d/2-r,z));
      const dist=Math.hypot(x-cx,z-cz);
      const radial=Math.min(dist,r);
      const vertical=Math.max(0,abs(y)-h/2+edge);
      const arc=Math.max(0,radial-r+edge);
      const scale=edge/Math.max(edge,Math.hypot(arc,vertical));
      const inset=radial-arc*(1-scale);
      const side=1+.012*(1-sy*sy);
      const px=(cx+(x-cx)*inset/(dist||1))*side;
      const pz=(cz+(z-cz)*inset/(dist||1))*side;
      const p=shape(px,y-Math.sign(y)*vertical*(1-scale),pz);
      position.setXYZ(i,...p);
      uv.setXY(i,(normal.getX(i)?pz:px)/100,(normal.getY(i)?pz:y)/100);
      const key=[sx,sy,sz].join(',');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(i);
    }
    g.computeVertexNormals();
    for(const ids of groups.values()){
      if(ids.length===1)continue;
      const average=new Vector3();
      for(const i of ids)average.add(new Vector3().fromBufferAttribute(normal,i));
      average.normalize();
      for(const i of ids)normal.setXYZ(i,average.x,average.y,average.z);
    }
    const o=add(name,g,pos,cloth,rotation,parent);
    if(pipe) {
      const welt=Array.from({length:n},(_,i)=>{
        const [x,z]=outline(w,d,r,i/n);
        return shape(1.012*x,h*.095,1.012*z);
      });
      rail('Tailored welt',welt,.23,cord,o,true);
    }
    return o;
  }
  function back(w,h,d,x,y,z,tilt=.18,options={}){
    return cushion('Back cushion',[w,d,h],[x,y,z],{rotation:[pi/2-tilt,0,0],round:6,loft:3.1,soft:.55,...options});
  }
  function foot(x,z,h,parent=sofa){
    const style=c.legs;
    if(style==='turned'){
      const profile=[[0,0],[2.6,0],[3.2,.1],[2.5,.18],[3.2,.23],[2.6,.28],[3.9,.4],[4.3,.53],[3.8,.67],[2.65,.74],[3.5,.8],[4,.86],[4,1],[0,1]];
      add('Turned leg',new LatheGeometry(profile.map(([r,v])=>new Vector2(r,v*h)),28),[x,0,z],frame,rot,parent);
    } else if(style==='block') block('Block foot',[10,h,9],[x,h/2,z],.65,frame,rot,parent);
    else {
      const metal=style==='metal';
      cylinder('Leg',metal?1.65:3.35,metal?1.48:1.8,h,[x,h/2,z],frame,metal?rot:[-.09*Math.sign(z),0,.115*Math.sign(x)],parent);
      if(metal)cylinder('Mount',2.5,2.5,.9,[x,h-.45,z],iron,rot,parent);
    }
    cylinder('Floor glide',1.6,1.5,.45,[x,.08,z],rubber,rot,parent);
  }
  function feet(h,inset=11,depth=D){
    for(const side of sides)for(const end of sides)foot(side*(W/2-inset),-D/2+depth/2+end*(depth/2-inset),h);
  }
  function row(n,span,fn) {
    for(let i=0;i<n;i++) fn(((i+.5)/n-.5)*span,span/n,i);
  }
  function briar(){
    feet(13,14);
    block('Chesterfield rail',[W-6,18,D-5],[0,21,0],4);
    const studs=new SphereGeometry(.52,10,6);
    for(let i=0;i<64;i++) add('Nailhead',studs,[(i-31.5)*3.27,24,47.3],brass);
    // Continuous diamond pulls on a curved, deep-buttoned back.
    const width=W-31;
    const diamond=(u,v)=>{
      const a=u*11,b=v*3;
      const dx=a-Math.round(a),dy=b-Math.round(b);
      const d=Math.min(Math.hypot(dx,dy),Math.hypot(.5-abs(dx),.5-abs(dy)));
      const pleat=pow(abs(cos(pi*(a+b))),16)+pow(abs(cos(pi*(a-b))),16);
      return [(u-.5)*width,37+45*v,-25-10*v-3.1*Math.exp(-d*d*34)-pleat*.51+3*sin(pi*v),u*1.87,v*.45];
    };
    add('Diamond tufting',surface(132,48,diamond,true),rot);
    block('Rear upholstery',[W-24,59,16],[0,50,-41],7);
    cylinder('Rolled crest',8,8,W-24,[0,76,-40],cloth,[0,0,pi/2]);
    const button=new SphereGeometry(1.08,12,8);
    for(let j=1;j<6;j++)for(let i=j%2?1:3;i<22;i+=2){
      const [x,y,z]=diamond((i-(j%2?0:1))/22,j/6);
      add('Covered button',button,[x,y,z+.62],cord);
    }
    for(const side of sides){
      const x=side*(W/2-14);
      block('Arm pedestal',[23,48,92],[x,46,-.5],6);
      cylinder('Scroll',14.3,14.3,95,[x,70,0],cloth,[pi/2,0,0]);
      for(const end of sides){
        add('Leather roll cap',new SphereGeometry(1,36,16),[x,70,end*47.4],cloth).scale.set(12.25,12.25,2);
        add('Arm bead',new TorusGeometry(12.6,.38,8,44),[x,70,end*47.6],cord);
        for(let j=0;j<22;j++){
          const a=pi*2*j/22;
          add('Stud',studs,[x+11*cos(a),70+11*sin(a),end*47.7],brass);
        }
      }
      for(let j=0;j<7;j++) add('Scroll stud',studs,[x-side*9,32+j*3.8,45.6],brass);
    }
    row(3,W-50,(x,w)=>cushion('Seat cushion',[w-.35,14,75],[x,36,9],{round:5,loft:1.6}));
  }

  function marlow(){
    feet(4,13);
    const n=c.modules??3;
    block('Plinth',[W-10,6,D-12],[0,4,0],2,frame);
    row(n,W-48,(x,w,i)=>{
      cushion('Seat cushion',[w-.4,37,106],[x,22,1],{round:9,loft:3,soft:.45,pipe:false});
      block('Rear module',[w,39,20],[x,50,-44],6);
      back(w+.45,42,23,x,58,-26,.24,{pipe:false,round:8,loft:3.5,soft:.48});
    });
    for(const side of sides){
      cushion('Cloud arm',[25,56,D-2],[side*(W/2-12.5),31,0],{pipe:false,round:11,loft:2,
        warp:(p,x,z,y)=>{p[1]+=7*(.5-z)**2;p[0]+=side*y*1.8;}});
    }
  }

  function ellis(){
    // Splayed hardwood trestles carry a narrow seat rail and a raked back.
    for(const s of sides){
      const x=s*(W/2-5);
      for(const t of sides){
        const z=t*34;
        cylinder('Spindle',3.1,1.65,62,[x,30,z],frame,[-t*.155,0,s*.052]);
        cylinder('Brass ferrule',1.9,1.82,3,[x+s*1.5,1.55,z+t*4.4],brass,[-t*.155,0,s*.052]);
      }
      block('Arm cap',[9.3,4.7,82],[x,61,1],2,frame,[.028,0,0]);
      block('Side rail',[5,5,75],[x,27,0],1.3,frame);
      block('Back upright',[5,49,5],[x,48,-34],1.5,frame,[-.22,0,0]);
    }
    for(const z of [-34,35])block('Seat rail',[W-9,6,7],[0,26,z],1.25,frame);
    for(const y of [44,66]) block('Back rail',[W-8,9,4],[0,y,-34-(y-48)*.22],1.4,frame,[-.22,0,0]);
    block('Seat support',[W-17,3,73],[0,29,0],1,frame);
    row(3,W-19,(x,w)=>{
      cushion('Seat cushion',[w-.45,14,74],[x,37,4],{round:5,loft:1.8});
      back(w+.12,43,16,x,62,-24,.23,{round:5,soft:.28,loft:2.4});
    });
  }

  function celine(){
    feet(8,13);
    block('Recessed timber base',[W-12,10,D-10],[0,11,0],3,frame);
    // Vertical individual flutes wrap around both corners of the horseshoe.
    const path=new CatmullRomCurve3([[-98,0,40],[-98,0,-10],[-92,0,-32],[-72,0,-40],[0,0,-40],[72,0,-40],[92,0,-32],[98,0,-10],[98,0,40]].map(V));
    for(let i=0;i<31;i++){
      const t=i/30,p=path.getPointAt(t),q=path.getTangentAt(t);
      const angle=-Math.atan2(q.z,q.x);
      const h=69-6*pow(abs(2*t-1),5);
      block('Velvet flute',[16.5,h,21],[p.x,12+h/2,p.z],5.2,cloth,[0,angle,0]);
    }
    row(14,181,(x,w)=>block('Channel seat',[w+3.1,32,85],[x,28,6],4.4));
    block('Velvet foundation',[181,24,79],[0,26,5],4);
  }

  function aster(){
    const s=c.chaise==='left'?-1:1;
    feet(9,11,100);
    const center=s*(W/2-49);
    for(const x of [center-36,center+36])foot(x,D/2-12,9);
    block('Chaise deck',[98,19,D],[center,18,0],4);
    block('Seat deck',[W-98,19,100],[-s*49,18,-37.5],4);
    block('Rear rail',[W-20,56,16],[0,54,-79],4);
    for(const side of sides)block('Track arm',[15,52,99],[side*(W/2-7.5),35,-37],3.5);
    cushion('Chaise cushion',[83,17,159],[center-s*7.5,36,8],{round:5,loft:2});
    back(83,46,17,center-s*7.5,64,-61,.205);
    row(3,W-113,(x,w)=>{
      const cx=x-s*41.5;
      cushion('Seat cushion',[w-.4,17,83],[cx,36,-29],{round:5,loft:2});
      back(w-.4,46,17,cx,64,-61,.205);
    });
  }

  function flora(){
    feet(6,28);
    // The crescent is continuous through the seat, rail and wraparound back.
    const bend=(p,x,z)=>{p[2]+=60*x*x;};
    cushion('Crescent rail',[224,20,86],[0,17,-6],{round:30,warp:bend,pipe:false,loft:1});
    row(3,203,(x,w)=>{
      cushion('Seat cushion',[w+.8,20,77],[x,35,-1],{pipe:false,round:12,
        warp:(p,u,v)=>{p[2]+=14*pow((p[0]+x)/101,2);p[0]*=1+.045*v;}});
    });
    const arc=new CatmullRomCurve3([[-105,0,43],[-108,0,7],[-92,0,-28],[-53,0,-46],[0,0,-52],[53,0,-46],[92,0,-28],[108,0,7],[105,0,43]].map(V));
    for(let i=0;i<5;i++){
      const stops=[0,.205,.403,.597,.795,1];
      const g=surface(32,44,(u,v)=>{
        const t=stops[i]+(stops[i+1]-stops[i])*u
          + (i>0?-.005*(1-u):0)+(i<4?.005*u:0);
        const a=2*pi*v-pi/2, p=arc.getPointAt(t), tangent=arc.getTangentAt(t);
        const h=64-32*pow(abs(2*t-1),2.7);
        const cap=(i===0 && u<.5)||(i===4 && u>.5);
        const round=Math.sqrt(Math.max(0,1-pow(abs(2*u-1),cap?10:28)));
        const radial=12*Math.sign(cos(a))*pow(abs(cos(a)),.52)*round;
        const y=21+h/2+h/2*Math.sign(sin(a))*pow(abs(sin(a)),.52)*round;
        const x=p.x-tangent.z*radial,z=p.z+tangent.x*radial;
        // Planar grain on the nose stops the weave converging to a single point.
        if(i===0 || i===4) {
          const end=i===0 ? u : 1-u;
          const blend=Math.min(1,end*6);
          const sign=i===0 ? 1 : -1;
          return [x,y,z,(x+sign*105-z*.3*sign*blend)/100,y/100];
        }
        return [x,y,z,t*3.8,v*1.5];
      },true);
      const normals=g.attributes.normal;
      for(const end of [0,32]){
        const tangent=arc.getTangentAt(stops[i+(end?1:0)]).multiplyScalar(end?1:-1);
        for(let j=0;j<=44;j++)normals.setXYZ(j*33+end,tangent.x,0,tangent.z);
      }
      add('Curved shell',g,rot);
    }
  }
  function arden(){
    feet(15,11);
    block('Upholstered apron',[W-8,20,93],[0,24,0],5);
    block('Low back',[W-14,54,18],[0,52,-40],7);
    for(const side of sides){
      const x=side*(W/2-11);
      block('Arm support',[17,35,94],[x-side*2,40,-1],5);
      cylinder('English scroll',11,10,94,[x,56,-1],cloth,[pi/2,0,0]);
      add('Scroll welt',new TorusGeometry(9.4,.32,7,48),[x,56,46.1],cord);
      add('Arm face',new SphereGeometry(1,28,18),[x,56,46],cloth).scale.set(9.5,9.5,2.4);
    }
    row(2,W-40,(x,w)=>{
      cushion('Seat cushion',[w-.25,14,77],[x,40,8],{round:6,loft:2.1});
      back(w+3,46,19,x,65,-25,.23,{soft:.88,loft:5,round:4,
        warp:(p,u,v)=>{p[0]*=1-.065*cos(pi*v);p[2]*=1-.065*cos(pi*u);}});
    });
  }

  function meridian(){
    feet(15,6);
    block('Tuxedo rail',[W,14,D],[0,22,0],2.3);
    block('Straight back',[W,58,15],[0,56,-D/2+7.5],3.3);
    for(const s of sides)block('Square arm',[14,59,D-3],[s*(W-14)/2,55,1.5],3.2);
    row(3,W-28,(x,w)=>{
      cushion('Seat cushion',[w-.5,16,76],[x,37,8],{round:4,loft:1.6});
      back(w-.3,42,13,x,63,-23,.145,{round:4,loft:2.1,soft:.19});
    });
  }

  function linden(){
    feet(18,12);
    block('Daybed platform',[W,14,D],[0,25,0],4);
    block('Left end',[16,45,D],[8-W/2,49,0],4.5);
    block('Short return',[57,47,14],[44-W/2,54,-42],5);
    cushion('Seat cushion',[W-15,17,D-1],[7.5,40,0],{round:12,loft:1.9});
  }

  function wren(){
    feet(18,14);
    block('Chair base',[W-9,17,D-7],[0,26,0],5);
    back(79,75,21,0,66,-33,.16,{pipe:false,round:10,loft:5});
    for(const s of sides){
      cushion('Swept wing',[17,68,45],[s*43,68,-21],{pipe:false,round:8,loft:1.7,
        warp:(p,x,z,y)=>{
          p[0]+=s*(10*y+4*y*y);p[2]+=7*y*y-12*y;
        }});
      cushion('Sloping arm',[18,34,84],[s*43,44,4],{round:8,loft:1.8,pipe:false,
        warp:(p,x,z,y)=>{p[1]+=pow(.5-z,2)*28*(y+.52);}});
    }
    cushion('Seat cushion',[71,18,77],[0,42,8],{round:8,loft:2.8});
  }

  function office(executive){

    for(let i=0;i<5;i++){
      const spoke=new Group();
      sofa.add(spoke);
      spoke.rotation.y=2*pi*i/5;
      rail('Cast spoke',[[0,14,0],[0,13,10],[0,10.3,23],[0,9.5,31]],2,iron,spoke);
      cylinder('Pivot',1.5,1.5,4,[0,7.8,31],iron,rot,spoke);
      block('Fork',[2.4,5,5],[0,5.5,32],1,iron,rot,spoke);
      for(const side of sides){
        cylinder('Caster',3.35,3.35,2.1,[side*1.87,3.4,33],rubber,[0,0,pi/2],spoke);
        cylinder('Hub',1.72,1.72,.35,[side*3,3.4,33],iron,[0,0,pi/2],spoke);
        cylinder('Axle',.63,.63,.42,[side*3.18,3.4,33],chrome,[0,0,pi/2],spoke);
      }
    }
    cylinder('Lift cover',3.5,4.4,17,[0,19,0],iron);
    cylinder('Gas spring',2.45,2.45,13,[0,33,0],chrome);
    cylinder('Collar',3.65,3.65,1.7,[0,27,0],rubber);
    block('Tilt mechanism',[27,7,28],[0,39,0],2,iron);
    rail('Adjustment lever',[[8,38,6],[17,36,6],[25,36,6]],.67,chrome);
    block('Paddle',[8,1.8,4],[24,36,6],.8,rubber);
    block('Seat pan',[50,5,48],[0,43,2],2.4,iron);
    cushion('Seat cushion',[55,10.5,53],[0,49,3],{round:10,loft:2.1,
      warp:(p,x,z)=>{p[1]+=12*x*x-2.6*pow(z+.5,5);}});
    const high=executive?124:115;
    const y=(high+45)/2;
    block('Back shell',[49,high-44,9],[0,y,-24],4,executive?cloth:iron,[-.155,0,0]);
    for(const side of sides){
      const x=side*29;
      rail('Curved arm support',[[side*19,42,1],[x,44,1],[x,57,1],[side*30,67,2]],2.25,iron);
      block('Armature',[9,3,25],[x,67,3],1.45,iron);
      cushion('Arm pad',[10,4,27],[x,69.5,3],{round:4.9,loft:.85,pipe:false});
      back(11,high-59,14,side*21.6,y-2,-17,.16,{pipe:false,round:5,loft:1.5,
        warp:(p,u,v)=>{p[0]+=side*(2*sin(2*pi*v)); p[1]+=5*cos(v*2*pi);}});
      cylinder('Arm fastener',1.1,1.1,.5,[x+side*2.2,51,1],chrome,[0,0,pi/2]);
    }
    const stops=executive?[51,82,104,124]:[51,73,94,115];
    for(let i=0;i<3;i++){
      const mid=(stops[i]+stops[i+1])/2;
      const h=stops[i+1]-stops[i];
      back(i===2?(executive?50:46):39,h+.6,i===2?15:11,0,mid,-12-(mid-52)*.155,.15,
        {round:6,loft:i===2?3.2:2.2,soft:executive?.56:.18,pipe:executive,
          warp:(p,x,z)=>{p[1]+=8*x*x+(executive&&i<2?.94*sin(x*43+z)*pow(2*z,4):0);}});
    }
  }

  function lumi(){
    feet(3,12);
    block('Slipcovered base',[W-3,25,D-3],[0,15,0],6);
    block('Low return',[W-8,58,22],[0,41,-41],9);
    for(const side of sides)cushion('Soft arm',[23,55,D-3],[side*(W/2-11.5),31,0],
      {pipe:false,round:10,loft:2,warp:(p,x,z)=>{p[1]-=4*z;}});
    row(2,W-45,(x,w)=>{
      cushion('Seat cushion',[w,19,86],[x,34,9],{round:9,loft:3,pipe:false});
      back(w+2,43,21,x,62,-22,.22,{round:7,loft:4,pipe:false,soft:.75});
    });
  }

  const designs={briar,marlow,ellis,celine,aster,flora,arden,meridian,linden,wren,
    axis:()=>office(false),director:()=>office(true),lumi};
  designs[model.id]();

  const bounds=new Box3().setFromObject(sofa,true);
  const size=bounds.getSize(new Vector3());
  const center=bounds.getCenter(new Vector3());
  sofa.scale.set(W/size.x,H/size.y,D/size.z).multiplyScalar(.01);
  sofa.position.set(-center.x*sofa.scale.x,-bounds.min.y*sofa.scale.y,-center.z*sofa.scale.z);
  if(c.pillows && !model.office){
    const pillows=new Group();
    pillows.name='Pillows';
    sofa.add(pillows);
    const daybed=model.id==='linden';
    const small=model.seats===1;
    for(const s of small?[1]:sides){
      const x=daybed?(s===1?-38:-60):s*(W/2-(small?36:43));
      const z=-D/2+(daybed?(s===1?47:30):model.id==='briar'||model.id==='celine'||model.id==='flora'?44:57);
      const width=small?32:daybed&&s<0?33:38;
      const height=daybed?(s===1?20:26):width;
      cushion('Throw pillow',[width,13,height],[x,(model.id==='marlow'?41:daybed?49:45)+height*.435,z],{
        parent:pillows,rotation:daybed?[1.36,-s*.09,0]:[1.2,-s*.37,-s*.105],soft:1.1,round:3,loft:5.4,
        warp:(p,x,z)=>{p[0]*=1-.12*cos(pi*z);p[2]*=1-.12*cos(pi*x);}});
    }
  }
  if(c.ottoman && !model.office){
    const ottoman=new Group();
    ottoman.name='Ottoman';
    root.add(ottoman);
    ottoman.scale.setScalar(.01);
    const chaise=model.id==='aster';
    ottoman.position.set((chaise?(c.chaise==='left'?1:-1)*W/4:model.seats===1?0:Math.min(W/5,55))/100,0,D/200+(chaise?-.31:.407));
    for(const x of sides)for(const z of sides)foot(x*25,z*20,8,ottoman);
    block('Ottoman base',[68,24,57],[0,19,0],4,cloth,rot,ottoman);
    cushion('Ottoman cushion',[68,13,58],[0,37,0],{round:6,loft:1.6,parent:ottoman});
  }
  return root;
}
