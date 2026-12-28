import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from 'three';
import data from './seating-data.mjs';

const cache = new Map();

// Subdivide along the tangent planes of the original sculpt. Keep UV seams split.
function smooth(vertices, triangles) {
  const edges = new Map();
  const out = [];
  function midpoint(i, j) {
    const key = Math.min(i,j) * 65536 + Math.max(i,j);
    if (edges.has(key)) return edges.get(key);
    const a = vertices[i], b = vertices[j];
    const chord = b.p.clone().sub(a.p);
    const p = a.p.clone().lerp(b.p, .5);
    if (a.n.dot(b.n) > .3) {
      p.addScaledVector(a.n, -.125 * chord.dot(a.n));
      p.addScaledVector(b.n, .125 * chord.dot(b.n));
    }
    const index = vertices.push({ p, n: a.n.clone().add(b.n).normalize(), u:(a.u+b.u)/2, v:(a.v+b.v)/2 }) - 1;
    edges.set(key,index);
    return index;
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i], b = triangles[i+1], c = triangles[i+2];
    const ab = midpoint(a,b), bc = midpoint(b,c), ca = midpoint(c,a);
    out.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca);
  }
  return out;
}

function decode(id) {
  if (cache.has(id)) return cache.get(id);
  const [count, encoded] = data[id];
  const raw = atob(encoded);
  const bytes = new DataView(Uint8Array.from(raw, c => c.charCodeAt(0)).buffer);
  let offset = 0;
  function read() {
    offset += 2;
    return bytes.getInt16(offset-2,true) / 10000;
  }
  const vec = () => new Vector3(read(), read(), read());
  const vertices = Array.from({length:count}, () => ({p:vec(), n:vec().normalize(), u:read(), v:read()}));
  let triangles = [];
  for (;offset < bytes.byteLength;offset += 2) triangles.push(bytes.getUint16(offset,true));
  if (!['left','right','brace'].includes(id)) triangles = smooth(vertices, triangles);
  const geometry = new BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute('position', new Float32BufferAttribute(vertices.flatMap(v => v.p.toArray()),3));
  geometry.setAttribute('normal', new Float32BufferAttribute(vertices.flatMap(v => v.n.toArray()),3));
  geometry.setAttribute('uv', new Float32BufferAttribute(vertices.flatMap(v => [v.u,v.v]),2));
  geometry.computeBoundingBox();
  cache.set(id,geometry);
  return geometry;
}

// Materials are per configuration, so reuse identical parts only within a single build.
const instances = new WeakMap();
export function seatingPart(parent, id, name, material, size, position, shape) {
  if (!instances.has(material)) instances.set(material,new Map());
  const parts = instances.get(material);
  const key = [id,...size].join(',');
  if (!shape && parts.has(key)) {
    const mesh = parts.get(key).clone();
    mesh.name = name;
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }
  const geometry = decode(id).clone();
  const box = geometry.boundingBox;
  const extent = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const {position:points, uv, normal} = geometry.attributes;
  const colours = [];
  const point = new Vector3();
  const tile = material.vertexColors ? Math.max(...size) * 3 : 2;
  for (let i = 0; i < points.count; i++) {
    point.fromBufferAttribute(points,i).sub(center).divide(extent);
    const {x,y,z} = point;
    point.set(x*size[0],y*size[1],z*size[2]);
    shape?.(point,x,y,z);
    points.setXYZ(i,point.x,point.y,point.z);
    uv.setXY(i,uv.getX(i)*tile,uv.getY(i)*tile);
    const shade = .99 - .32 * (.5-y)**4 - .09 * (.5-z)**5;
    colours.push(shade,shade,shade);
  }
  if (material.vertexColors) geometry.setAttribute('color',new Float32BufferAttribute(colours,3));
  if (shape) {
    const original = normal.clone();
    geometry.computeVertexNormals();
    for (let i=0; i<normal.count; i++) {
      if (point.fromBufferAttribute(normal,i).lengthSq() < .01) {
        point.fromBufferAttribute(original,i);
        normal.setXYZ(i,point.x,point.y,point.z);
      }
    }
  }
  else {
    for (let i=0; i<normal.count; i++) {
      point.fromBufferAttribute(normal,i).multiply(extent);
      point.set(point.x/size[0],point.y/size[1],point.z/size[2]).normalize();
      normal.setXYZ(i,point.x,point.y,point.z);
    }
  }
  geometry.computeBoundingBox();
  const mesh = new Mesh(geometry,material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.userData.part = id;
  if (!shape) parts.set(key,mesh);
  parent.add(mesh);
  return mesh;
}
