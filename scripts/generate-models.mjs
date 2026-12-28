import { mkdir, writeFile } from 'node:fs/promises';
import { CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { models } from '../lib/catalog.mjs';

class BlobReader {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
}

globalThis.FileReader = BlobReader;

function makeSofa(model) {
  const { size: [width, height, fullDepth], seats, profile, finish } = model;
  const group = new Group();
  group.name = model.name;
  const upholstery = new MeshPhysicalMaterial({ name: 'Upholstery', color: finish, roughness: .91 });
  const timber = new MeshStandardMaterial({ name: 'Frame', color: profile === 'wood' ? '#845934' : '#42332a', roughness: .68 });
  const geometryCache = new Map();

  function box(name, dimensions, position, radius, material = upholstery) {
    const key = [...dimensions, radius].join(',');
    if (!geometryCache.has(key)) {
      geometryCache.set(key, new RoundedBoxGeometry(...dimensions, 3, radius));
    }
    const mesh = new Mesh(geometryCache.get(key), material);
    mesh.name = name;
    mesh.position.set(...position);
    group.add(mesh);
    return mesh;
  }

  const chaise = profile.startsWith('chaise');
  const depth = chaise ? .97 : fullDepth;
  const centerZ = (depth - fullDepth) / 2;
  const front = centerZ + depth / 2;
  const back = centerZ - depth / 2;
  const open = profile === 'armless' || profile === 'daybed';
  const wood = profile === 'wood';
  const low = profile === 'low' || profile === 'chaise-right';
  const arm = profile === 'shelter' ? .22 : profile === 'roll' ? .24 : wood ? .095 : .15;
  const armCount = profile === 'armless' ? 0 : profile === 'daybed' ? 1 : 2;
  const deck = low ? .08 : wood ? .21 : .15;
  const seatTop = low ? .4 : .45;
  const baseHeight = wood ? .105 : seatTop - deck - .13;
  const innerWidth = width - arm * armCount;
  const innerX = profile === 'daybed' ? arm / 2 : 0;
  const seatCount = chaise ? 3 : profile === 'armless' || profile === 'daybed' ? 1 : seats;
  const seatWidth = innerWidth / seatCount;
  const chaiseIndex = profile === 'chaise-left' ? 0 : seatCount - 1;

  box('Base', [width, baseHeight, depth], [0, deck + baseHeight / 2, centerZ], low ? .09 : .055, wood ? timber : upholstery);
  if (chaise) {
    const x = (chaiseIndex - (seatCount - 1) / 2) * seatWidth;
    box('Chaise base', [seatWidth + arm, baseHeight, fullDepth - depth + .09],
      [x + (chaiseIndex === 0 ? -arm / 2 : arm / 2), deck + baseHeight / 2, (front + fullDepth / 2) / 2 - .045], .06);
  }

  const legGeometry = new CylinderGeometry(wood ? .038 : .047, wood ? .023 : .035, deck, 12);
  for (const side of [-1, 1]) {
    const legFront = chaise && (side < 0) === (chaiseIndex === 0) ? fullDepth / 2 : front;
    for (const z of [back + .105, legFront - .105]) {
      const leg = new Mesh(legGeometry, timber);
      leg.name = 'Leg';
      leg.position.set(side * (width / 2 - .12), deck / 2, z);
      if (wood) leg.rotation.z = side * -.12;
      group.add(leg);
    }
  }

  const backThickness = profile === 'shelter' ? .23 : .16;
  const backHeight = height - seatTop;
  box('Back rail', [wood ? width - .09 : width - .025, backHeight + .08, backThickness],
    [0, seatTop + (backHeight - .08) / 2, back + backThickness / 2],
    profile === 'shelter' ? .11 : .06, wood ? timber : upholstery);

  for (let i = 0; i < seatCount; i++) {
    const x = innerX + (i - (seatCount - 1) / 2) * seatWidth;
    const end = chaise && i === chaiseIndex ? fullDepth / 2 : front;
    const start = back + backThickness - .025;
    const cushionHeight = seatTop - (deck + baseHeight) + .012;
    box('Seat cushion', [seatWidth - .022, cushionHeight, end - start - .025],
      [x, seatTop - cushionHeight / 2, (end + start) / 2], low ? .075 : .055);

    const pillowHeight = profile === 'daybed' ? backHeight * .68 : backHeight * .91;
    box('Back cushion', [seatWidth - .026, pillowHeight, profile === 'chair' ? .225 : .17],
      [x, seatTop + pillowHeight * .48, start + .057], .085).rotation.x = -.12;
  }

  for (const side of armCount === 2 ? [-1, 1] : armCount === 1 ? [-1] : []) {
    const x = side * (width - arm) / 2;
    const armTop = profile === 'shelter' ? height - .035 : profile === 'chair' ? .705 : seatTop + (low ? .15 : .22);
    if (wood) {
      box('Arm rail', [arm, .065, depth - .07], [x, armTop, centerZ], .028, timber);
      box('Arm post', [.06, armTop - deck, .065], [x, (armTop + deck) / 2, front - .095], .023, timber);
    } else if (profile === 'roll') {
      box('Arm support', [arm * .73, armTop - deck, depth - .085], [x, (armTop + deck) / 2 - .04, centerZ], .065);
      box('Rolled arm', [arm, .195, depth - .045], [x, armTop - .04, centerZ], .105);
    } else {
      const armDepth = open ? depth * .77 : depth - (low ? .045 : .09);
      box('Arm', [arm, armTop - deck, armDepth], [x, (armTop + deck) / 2, back + armDepth / 2 + .02],
        profile === 'shelter' || profile === 'chair' ? .105 : .045);
    }
  }

  return group;
}

const folder = new URL('../public/models/', import.meta.url);
await mkdir(folder, { recursive: true });
const exporter = new GLTFExporter();
for (const model of models.filter(({ profile }) => profile)) {
  const glb = await exporter.parseAsync(makeSofa(model), { binary: true });
  await writeFile(new URL(`${model.id}.glb`, folder), new Uint8Array(glb));
  console.log(`Generated ${model.name}`);
}
