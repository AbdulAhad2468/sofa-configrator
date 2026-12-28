import {
  Box3, BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, Group,
  LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, RedFormat, RepeatWrapping,
  SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { colorValue, finishes, getModel, legFinishes } from './catalog.mjs';

function surfaceTexture(finish) {
  const size = 64;
  const pixels = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const random = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      const grain = random - Math.floor(random);
      const thread = (Math.sin(x * Math.PI / 2) + Math.sin(y * Math.PI / 2) + 2) / 4;
      const pattern = finish === 'woven' ? thread * .75 + grain * .25 : grain;
      pixels[y * size + x] = 55 + pattern * 145;
    }
  }
  const texture = new DataTexture(pixels, size, size, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function upholsteryMaterial(name, value, finish, texture) {
  const color = new Color(colorValue(value));
  return new MeshPhysicalMaterial({
    name, color, vertexColors: true, roughness: finish.roughness, sheen: finish.sheen,
    sheenColor: color.clone().lerp(new Color('#e1d7cc'), .47),
    clearcoat: finish.clearcoat, clearcoatRoughness: .65, bumpMap: texture,
    bumpScale: finish.id === 'boucle' ? .021 : finish.id === 'woven' ? .011 : .004,
  });
}

const buttonRows = [[.54, [-.75, -.25, .25, .75]], [0, [-.5, 0, .5]], [-.54, [-.75, -.25, .25, .75]]];

function paddedGeometry([width, height, depth], radius, loft, tuft) {
  const segments = tuft ? 32 : 12;
  const geometry = new BoxGeometry(2, 2, 2, segments, segments, segments);
  const points = geometry.attributes.position;
  const half = [width, height, depth].map((value) => value / 2);
  const round = Math.min(radius, ...half.map((value) => value * .93));
  const inset = half.map((value) => value - round);
  const shades = [];
  const location = new Vector3();

  for (let index = 0; index < points.count; index++) {
    const unit = [points.getX(index), points.getY(index), points.getZ(index)];
    location.set(...unit.map((value, axis) => value * half[axis] - Math.min(inset[axis], Math.max(-inset[axis], value * half[axis]))));
    location.normalize().multiplyScalar(round);
    const shape = unit.map((value, axis) => Math.min(inset[axis], Math.max(-inset[axis], value * half[axis])) + location.getComponent(axis));
    const [x, y, z] = unit;
    const bow = (a, b) => Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
    shape[0] += loft * x * bow(y, z) * .65;
    shape[1] += loft * y * bow(x, z);
    shape[2] += loft * z * bow(x, y);
    const front = Math.max(0, z) ** 8;
    let tuck = 0;
    if (tuft === 'channel') {
      tuck = Math.exp(-((Math.sin((x + 1) * Math.PI * 3) / .32) ** 2)) * bow(0, y) * front;
      shape[2] -= tuck * .031;
    }
    if (tuft === 'button') {
      for (const [row, columns] of buttonRows) {
        for (const column of columns) {
          tuck += Math.exp(-(((x - column) / .09) ** 2 + ((y - row) / .175) ** 2)) * front;
        }
      }
      shape[2] -= tuck * .037;
    }
    const grain = Math.sin(x * 87 + z * 37) * Math.sin(y * 109 + x * 17);
    const shade = .95 + grain * .028 - Math.max(0, -y) * .10 - tuck * .16;
    shades.push(shade, shade, shade);
    points.setXYZ(index, ...shape);
  }

  geometry.setAttribute('color', new points.constructor(new Float32Array(shades), 3));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const welded = new Map();
  for (let index = 0; index < points.count; index++) {
    const key = [points.getX(index), points.getY(index), points.getZ(index)].map((value) => value.toFixed(5)).join(',');
    const sum = welded.get(key) ?? { vector: new Vector3(), indices: [] };
    sum.vector.add(location.fromBufferAttribute(normals, index));
    sum.indices.push(index);
    welded.set(key, sum);
  }
  for (const { vector, indices } of welded.values()) {
    if (vector.lengthSq() === 0) vector.set(0, 1, 0);
    vector.normalize();
    for (const index of indices) normals.setXYZ(index, vector.x, vector.y, vector.z);
  }
  return geometry;
}

const profiles = {
  chester:   { arm: .255, edge: .135, lift: .13, back: .23, crown: .99, arms: 'rolled', tuft: 'button' },
  cloud:     { arm: .26,  edge: .145, lift: .055, back: .24, crown: .78, arms: 'wide' },
  timber:    { arm: .13,  edge: .055, lift: .24, back: .18, crown: .72, arms: 'rail' },
  channel:   { arm: .17,  edge: .125, lift: .09, back: .22, crown: .99, arms: 'shelter', tuft: 'channel' },
  sectional: { arm: .20,  edge: .075, lift: .09, back: .20, crown: .74, arms: 'track' },
  curve:     { arm: .18,  edge: .14, lift: .08, back: .23, crown: .9, arms: 'shelter' },
  english:   { arm: .175, edge: .11, lift: .14, back: .19, crown: .69, arms: 'rolled' },
  tuxedo:    { arm: .16,  edge: .044, lift: .15, back: .17, crown: .98, arms: 'track' },
  daybed:    { arm: .18,  edge: .095, lift: .20, back: .18, crown: .78, arms: 'bolster' },
  wing:      { arm: .155, edge: .10, lift: .19, back: .20, crown: .68, arms: 'wing' },
};

function welt(width, depth, radius, y, material) {
  const points = [];
  for (let corner = 0; corner < 4; corner++) {
    const a = corner * Math.PI / 2;
    const cx = Math.sign(Math.cos(a + Math.PI / 4)) * (width / 2 - radius);
    const cz = Math.sign(Math.sin(a + Math.PI / 4)) * (depth / 2 - radius);
    for (let step = 0; step <= 6; step++) {
      const angle = a + step * Math.PI / 12;
      points.push(new Vector3(cx + Math.cos(angle) * radius, y, cz + Math.sin(angle) * radius));
    }
  }
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points, true), 64, .0033, 5, true), material);
}

function legGeometry(style, lift) {
  if (style === 'block') return new BoxGeometry(.094, lift, .086);
  if (style === 'turned') return new LatheGeometry([
    [.0, 0], [.029, 0], [.033, lift * .15], [.024, lift * .38],
    [.049, lift * .65], [.042, lift * .87], [.038, lift], [.0, lift],
  ].map(([x, y]) => new Vector2(x, y - lift / 2)), 18);
  return new CylinderGeometry(style === 'metal' ? .019 : .037, style === 'metal' ? .014 : .02, lift, 18);
}

export function makeFurniture(config, { textured = false } = {}) {
  const model = getModel(config.model);
  const profile = profiles[model.profile];
  const [width, height, fullDepth] = model.size.map((value) => value / 100);
  const sectional = model.profile === 'sectional';
  const curve = model.profile === 'curve';
  const left = config.chaise === 'left';
  const [depth, arm, edge, lift] = [sectional ? 1.03 : fullDepth, profile.arm, profile.edge, profile.lift];
  const back = -fullDepth / 2;
  const front = back + depth;
  const seatTop = model.profile === 'cloud' ? .43 : .46;
  const seatThickness = model.profile === 'cloud' ? .21 : .155;
  const railTop = seatTop - seatThickness + .02;
  const inner = width - arm * (profile.arms === 'bolster' ? 1 : 2);
  const finish = finishes.find(({ id }) => id === config.finish);
  const legFinish = legFinishes.find(({ id }) => id === config.legFinish);
  const texture = textured ? surfaceTexture(config.finish) : null;
  const fabric = upholsteryMaterial('Upholstery', config.color, finish, texture);
  const seam = new MeshStandardMaterial({ name: 'Welt cord', color: new Color(colorValue(config.color)).multiplyScalar(.82), roughness: .82 });
  const frame = new MeshStandardMaterial({ name: 'Legs and frame', color: legFinish.color, roughness: .58 - legFinish.metalness * .34, metalness: legFinish.metalness });
  const result = new Group();
  result.name = model.name;
  const sofa = new Group();
  sofa.name = 'Sofa';
  result.add(sofa);
  const padding = new Map();

  function padded(parent, name, size, position, round, loft = .007, tuft, material = fabric) {
    const key = [...size, round, loft, tuft].join(',');
    if (!padding.has(key)) padding.set(key, paddedGeometry(size, round, loft, tuft));
    const mesh = new Mesh(padding.get(key), material);
    mesh.name = name;
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  function leg(parent, geometry, x, y, z) {
    const base = new Mesh(geometry, frame);
    base.name = 'Leg';
    base.position.set(x, y, z);
    if (config.legs === 'tapered' || config.legs === 'metal') base.rotation.z = Math.sign(x) * .105;
    parent.add(base);
  }

  if (curve) {
    for (const direction of [-1, 0, 1]) {
      const base = padded(sofa, 'Curved deck', [width / 3 + .12, railTop - lift, depth - .15],
        [direction * width / 3.2, (railTop + lift) / 2, direction ? .03 : -.1], .10);
      base.rotation.y = direction * -.28;
    }
  } else {
    padded(sofa, 'Upholstered deck', [width, railTop - lift, depth], [0, (railTop + lift) / 2, (back + front) / 2],
      edge * .67, .006, undefined, profile.arms === 'rail' ? frame : fabric);
  }

  const longWidth = Math.min(1.02, width * .32);
  const longX = (left ? -1 : 1) * (width - longWidth) / 2;
  if (sectional) {
    padded(sofa, 'Chaise deck', [longWidth, railTop - lift, fullDepth - depth + .13],
      [longX, (railTop + lift) / 2, (front + fullDepth / 2) / 2 - .065], .075);
  }

  const feet = legGeometry(config.legs, lift);
  for (const direction of [-1, 1]) {
    const inChaise = sectional && (direction < 0) === left;
    for (const z of [back + .16, (inChaise ? fullDepth / 2 : front) - .16]) {
      leg(sofa, feet, direction * (width / 2 - .15), lift / 2, z);
    }
  }
  if (sectional) leg(sofa, feet, longX + (left ? 1 : -1) * (longWidth / 2 - .14), lift / 2, fullDepth / 2 - .14);

  const backZ = back + profile.back / 2 + .01;
  const backY = (height + railTop) / 2;
  const backH = height - railTop - .018;
  if (curve) {
    for (const direction of [-1, 0, 1]) {
      const panel = padded(sofa, 'Curved backrest', [width * .37, backH - (direction ? .055 : 0), profile.back],
        [direction * width / 3.23, backY - (direction ? .025 : 0), backZ + (direction ? .12 : 0)], edge, .018);
      panel.rotation.y = direction * -.35;
    }
  } else {
    const panel = padded(sofa, 'Backrest', [width - arm * (profile.tuft ? 1.45 : .78), backH, profile.back],
      [0, backY, backZ], edge, .012, profile.tuft);
    panel.rotation.x = -.065;
    if (profile.tuft === 'button') {
      const button = new SphereGeometry(.011, 12, 8);
      const panelWidth = width - arm * 1.45;
      for (const [y, columns] of buttonRows) {
        for (const x of columns) {
          const knot = new Mesh(button, seam);
          knot.name = 'Tuft button';
          knot.scale.z = .48;
          knot.position.set(x * panelWidth / 2, y * backH / 2, profile.back / 2 - .022);
          panel.add(knot);
        }
      }
    }
  }

  const count = Math.min(model.seats, config.layout === 'bench' ? 1 : config.layout === 'split' ? 2 : 3);
  const seatBack = back + profile.back - .02;
  function seat(x, w, start, end, rotation = 0) {
    const cushion = new Group();
    cushion.position.set(x, seatTop - seatThickness / 2, (start + end) / 2);
    cushion.rotation.y = rotation;
    sofa.add(cushion);
    const d = end - start;
    const r = Math.min(.095, edge);
    padded(cushion, 'Seat cushion', [w - .015, seatThickness, d - .014], [0, 0, 0], r,
      model.profile === 'cloud' ? .03 : .016);
    cushion.add(welt(w - .002, d + .006, r, .024, seam));
  }
  if (sectional) {
    const chaiseWidth = longWidth - arm;
    const chaiseX = longX + (left ? 1 : -1) * arm / 2;
    seat(chaiseX, chaiseWidth, seatBack, fullDepth / 2 - .025);
    const rest = inner - chaiseWidth;
    const pieces = config.layout === 'bench' ? 1 : config.layout === 'split' ? 2 : model.seats - 1;
    for (let i = 0; i < pieces; i++) {
      const x = (left ? -inner / 2 + chaiseWidth : -inner / 2) + (i + .5) * rest / pieces;
      seat(x, rest / pieces, seatBack, front - .025);
    }
  } else {
    const innerX = profile.arms === 'bolster' ? arm / 2 : 0;
    for (let i = 0; i < count; i++) {
      const x = innerX + (i + .5) * inner / count - inner / 2;
      const shift = curve ? Math.abs(x) / width * .26 : 0;
      seat(x, inner / count, seatBack + shift, front - .025 + shift, curve ? -x * .25 : 0);
      if (!profile.tuft && !curve && profile.arms !== 'bolster') {
        const pillow = padded(sofa, 'Back cushion', [inner / count - .018, (height - seatTop) * .88, .155],
          [x, seatTop + (height - seatTop) * .40, seatBack + .072], .072, .021);
        pillow.rotation.x = -.16;
      }
    }
  }

  for (const direction of profile.arms === 'bolster' ? [-1] : [-1, 1]) {
    const x = direction * (width - arm) / 2;
    const top = height * profile.crown;
    const armBack = back + .055;
    const armFront = front - (profile.arms === 'bolster' ? .15 : .07);
    const armDepth = armFront - armBack;
    const z = (armBack + armFront) / 2;
    if (profile.arms === 'rail') {
      padded(sofa, 'Solid timber arm', [.083, .065, armDepth], [x, top, z], .027, 0, undefined, frame);
      for (const postZ of [armBack + .075, armFront - .07]) {
        padded(sofa, 'Timber arm support', [.049, top - lift, .054], [x, (top + lift) / 2, postZ], .018, 0, undefined, frame);
      }
    } else if (profile.arms === 'rolled' || profile.arms === 'bolster') {
      const roll = profile.arms === 'bolster' ? .22 : arm;
      padded(sofa, 'Arm support', [arm * .76, top - railTop, armDepth - .035], [x, (top + railTop) / 2, z], .064);
      const rolled = new Mesh(new CylinderGeometry(roll / 2, roll / 2, armDepth, 24), seam);
      rolled.name = 'Roll-arm piping';
      rolled.rotation.x = Math.PI / 2;
      rolled.position.set(x, top - .045, armFront - armDepth / 2);
      rolled.scale.y = .975;
      sofa.add(rolled);
      padded(sofa, 'Padded arm roll', [roll * 1.11, roll * 1.035, armDepth + .016], [x, top - .045, z], roll / 2, .018);
    } else {
      const side = padded(sofa, 'Tailored arm', [arm, top - railTop + .08, armDepth],
        [x, (top + railTop) / 2 - .04, z], edge, .012);
      if (curve) side.rotation.y = direction * -.32;
      if (profile.arms === 'wing') {
        const wing = padded(sofa, 'Wing', [.133, height * .40, .31],
          [direction * (width / 2 - .125), height * .76, armBack + .19], .065, .018);
        wing.rotation.y = direction * -.24;
      }
    }
  }

  const bounds = new Box3().setFromObject(sofa);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  sofa.scale.set(config.width / 100 / size.x, config.height / 100 / size.y, config.depth / 100 / size.z);
  sofa.position.set(-center.x * sofa.scale.x, -bounds.min.y * sofa.scale.y, -center.z * sofa.scale.z);

  if (config.pillows) {
    const accent = upholsteryMaterial('Throw pillow', config.pillowColor, finish, texture);
    const sides = model.seats === 1 ? [1] : [-1, 1];
    for (const direction of sides) {
      const pillow = padded(sofa, 'Throw pillow', [.355, .355, .145],
        [direction * (inner / 2 - .19), seatTop + .155, seatBack + .21], .07, .038, undefined, accent);
      pillow.rotation.set(-.23, direction * -.15, direction * -.31);
    }
  }

  if (config.ottoman) {
    const footstool = new Group();
    const accent = upholsteryMaterial('Ottoman upholstery', config.ottomanColor, finish, texture);
    padded(footstool, 'Ottoman base', [.68, .14, .57], [0, .16, 0], .055, .007, undefined, accent);
    const seat = padded(footstool, 'Ottoman cushion', [.685, .14, .575], [0, .278, 0], .065, .019, undefined, accent);
    seat.add(welt(.675, .565, .065, 0, new MeshStandardMaterial({
      color: new Color(colorValue(config.ottomanColor)).multiplyScalar(.72), roughness: .85,
    })));
    const stoolLegs = legGeometry(config.legs, .09);
    for (const x of [-.247, .247]) {
      for (const z of [-.20, .20]) leg(footstool, stoolLegs, x, .045, z);
    }
    footstool.name = 'Ottoman';
    if (sectional) {
      footstool.position.set((left ? 1 : -1) * config.width / 400, 0, config.depth / 200 - .12);
    } else {
      footstool.position.set(Math.min(config.width / 500, .55), 0, config.depth / 200 + .405);
    }
    result.add(footstool);
  }
  return result;
}
