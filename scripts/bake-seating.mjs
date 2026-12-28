// Regenerate after changing the furniture geometry: node scripts/bake-seating.mjs
import { encode } from './pack.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Vector3, Matrix3 } from 'three';
import { models, modelDefaults, studioFile, optionsFor, marlowLayouts } from '../lib/catalog.mjs';
import { makeFurniture } from './sculpt.mjs';

const resolution = 320;
const samples = 40;
export function bake(scene,config) {
  scene.updateMatrixWorld();
  const groups = new Map();
  const meshes = [];
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    for (let p=mesh.parent; p; p=p.parent) if (p.name==='Pillows' || p.name==='Ottoman') return;
    const geometry = mesh.geometry;
    const {position,normal,color} = geometry.attributes;
    if (color && !groups.has(geometry)) groups.set(geometry, {
      shade:new Float32Array(position.count), weight:new Float32Array(position.count)
    });
    const normalMatrix = new Matrix3().getNormalMatrix(mesh.matrixWorld);
    const points = Array.from({length:position.count}, (_,i) => ({
      p:new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld),
      n:new Vector3().fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize(),
      x:0,y:0,z:0,
    }));
    meshes.push({ points, indices:geometry.index.array, group:groups.get(geometry) });
  });
  const depth = new Float32Array(resolution*resolution);
  const scale = (resolution-4)/Math.hypot(config.width/100,config.depth/100,config.height/100);
  const origin = new Vector3(0,config.height/200,0);
  for (let s=0;s<samples;s++) {
    const y = (s+.5)*2/samples-1;
    const r = Math.sqrt(1-y*y);
    const dir = new Vector3(r*Math.cos(s*2.399963),y,r*Math.sin(s*2.399963));
    const u = new Vector3(dir.z,0,-dir.x).normalize();
    const v = new Vector3().crossVectors(dir,u);
    depth.fill(-Infinity);
    for (const {points,indices} of meshes) {
      for (const a of points) {
        a.x = (a.p.dot(u)-origin.dot(u))*scale+resolution/2;
        a.y = (a.p.dot(v)-origin.dot(v))*scale+resolution/2;
        a.z = a.p.dot(dir);
      }
      for (let i=0;i<indices.length;i+=3) {
        const a=points[indices[i]], b=points[indices[i+1]], c=points[indices[i+2]];
        const bx=b.x-a.x, by=b.y-a.y, cx=c.x-a.x, cy=c.y-a.y;
        const det=bx*cy-by*cx;
        if (det<=0) continue;
        const hiX=Math.max(a.x,b.x,c.x), hiY=Math.max(a.y,b.y,c.y);
        const loY=Math.ceil(Math.min(a.y,b.y,c.y));
        for (let x=Math.ceil(Math.min(a.x,b.x,c.x));x<=hiX;x++) {
          for (let y=loY;y<=hiY;y++) {
            const l=((x-a.x)*cy-(y-a.y)*cx)/det, m=((y-a.y)*bx-(x-a.x)*by)/det;
            if (l<0 || m<0 || l+m>1) continue;
            const k=x+resolution*y;
            depth[k]=Math.max(depth[k],a.z+(b.z-a.z)*l+(c.z-a.z)*m);
          }
        }
      }
    }
    for (const {points,group} of meshes) {
      if (!group) continue;
      for (let i=0;i<points.length;i++) {
        const a=points[i], weight=a.n.dot(dir);
        if (weight<=0) continue;
        group.weight[i]+=weight;
        const z=depth[Math.round(a.x)+resolution*Math.round(a.y)];
        if (z-a.z > .004+.006/weight) group.shade[i]+=weight;
      }
    }
  }
  for(const [geometry,{shade,weight}] of groups) {
    let values=shade.map((x,i)=> x/Math.max(.001,weight[i]));
    const idx=geometry.index.array;
    for (let pass=0;pass<2;pass++) {
      const sum=new Float32Array(values.length), count=new Uint16Array(values.length);
      for(let i=0;i<idx.length;i+=3) for(let j=0;j<3;j++) {
        const k=idx[i+j];
        sum[k]+=values[idx[i+(j+1)%3]]+values[idx[i+(j+2)%3]];
        count[k]+=2;
      }
      values=values.map((x,i)=>.5*(x+sum[i]/Math.max(1,count[i])));
    }
    const color=geometry.attributes.color;
    values.forEach((x,i)=>{
      const f=1-.65*x;
      color.setXYZ(i,f,f,f);
    });
  }
}

mkdirSync('public/seating',{recursive:true});
for(const model of models) {
  const defaults=modelDefaults(model);
  const variants=optionsFor(model).legs.map(({id:legs})=>({
    ...defaults,legs,legFinish:legs==='metal'?'black':'walnut'
  }));
  if(model.id==='marlow') for(const choice of marlowLayouts) {
    if(choice.seats!==3) variants.push({...defaults,modules:choice.seats,width:choice.width});
  }
  if(model.id==='aster') variants.push({...defaults,chaise:'right'});
  for(const config of variants){
    const scene=makeFurniture({...config,pillows:!model.office,ottoman:!model.office});
    bake(scene,config);
    const bytes=await encode(scene,config);
    writeFileSync('public/seating/'+studioFile(config),bytes);
    console.log(studioFile(config),bytes.length);
  }
}
