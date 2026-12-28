import {
  Box3, BoxGeometry, Color, CylinderGeometry, Group,
  LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  TorusGeometry, Vector2, Vector3,
} from 'three';
import occlusion from './seating-occlusion.mjs';
import { seatingPart } from './seating-parts.mjs';
import { colorValue, finishes, getModel, legFinishes } from './catalog.mjs';

function upholsteryMaterial(name, value, finish, maps) {
  const color = new Color(colorValue(value));
  return new MeshPhysicalMaterial({
    name, color, vertexColors: true, roughness: finish.roughness, sheen: finish.sheen,
    sheenColor: color.clone().lerp(new Color('#e1d7cc'), .47),
    clearcoat: finish.clearcoat, clearcoatRoughness: .65,
    normalScale: new Vector2(finish.normal, finish.normal), ...maps,
  });
}

function paddedGeometry([width, height, depth], radius, loft, tuft) {
  const segments = tuft ? 98 : loft > .01 ? 28 : 18;
  const geometry = new BoxGeometry(2, 2, 2, segments, Math.min(segments, 30), Math.min(segments, 28));
  const points = geometry.attributes.position;
  const faceNormals = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const half = [width, height, depth].map((value) => value / 2);
  const round = Math.min(radius, ...half.map((value) => value * .93));
  const inset = half.map((value) => value - round);
  const shades = [];
  const location = new Vector3();

  for (let index = 0; index < points.count; index++) {
    const uSize = faceNormals.getX(index) ? depth : width;
    const vSize = faceNormals.getY(index) ? depth : height;
    uv.setXY(index, uv.getX(index) * uSize, uv.getY(index) * vSize);
    const unit = [points.getX(index), points.getY(index), points.getZ(index)];
    location.set(...unit.map((value, axis) => value * half[axis] - Math.min(inset[axis], Math.max(-inset[axis], value * half[axis]))));
    location.normalize().multiplyScalar(round);
    const shape = unit.map((value, axis) => Math.min(inset[axis], Math.max(-inset[axis], value * half[axis])) + location.getComponent(axis));
    const [x, y, z] = unit;
    const bow = (a, b) => Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
    shape[0] += loft * x * bow(y, z) * .65;
    shape[1] += loft * y * bow(x, z) * (1 + .27 * Math.sin(x * 4.7 + z * 3.1));
    shape[2] += loft * z * bow(x, y);
    const front = Math.max(0, z) ** 8;
    let tuck = 0;
    if (tuft === 'channel') {
      tuck = Math.exp(-((Math.sin((x + 1) * Math.PI * 7) / .48) ** 2)) * bow(0, y) * front;
      shape[2] -= tuck * .031;
    }
    // Small gathers where the fabric wraps around padded edges.
    if (loft > .01) {
      const gather = Math.sin(52 * x + 7 * y) * Math.sin(29 * x + 6 * z);
      shape[2] += .003 * gather * front * Math.exp(-((Math.abs(y) - .78) ** 2) * 55);
      shape[1] += .0025 * gather * Math.max(0, y) * Math.exp(-((Math.abs(z) - .84) ** 2) * 60);
    }
    if (tuft === 'seatChannels') {
      tuck = Math.exp(-((Math.sin((x+1)*Math.PI*7)/.48)**2));
      shape[1] -= .016*tuck*Math.max(0,y)**4;
      shape[2] -= .014*tuck*front;
    }
    const grain = Math.sin(x * 87 + z * 37) * Math.sin(y * 109 + x * 17);
    const contact = Math.max(0,-y)**3 + .6*Math.max(0,-z)**5;
    const shade = .99 + grain * .016 - contact * .23 - tuck * .32;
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

function legGeometry(style, lift) {
  if (style === 'block') return new BoxGeometry(.094, lift, .086);
  if (style === 'turned') {
    const turned = new LatheGeometry([
    [.0, 0], [.029, 0], [.033, lift * .15], [.024, lift * .38],
    [.049, lift * .65], [.042, lift * .87], [.038, lift], [.0, lift],
  ].map(([x, y]) => new Vector2(x, y - lift / 2)), 28);
    const normals = turned.attributes.normal;
    for (let i=0; i<normals.count; i++) {
      if (new Vector3().fromBufferAttribute(normals,i).lengthSq() < .01) {
        normals.setXYZ(i,0,Math.sign(turned.attributes.position.getY(i)),0);
      }
    }
    return turned;
  }
  return new CylinderGeometry(style === 'metal' ? .019 : .037, style === 'metal' ? .014 : .02, lift, 18);
}

export function makeFurniture(config, maps = {}, woodMap = null, shaded = true) {
  const model = getModel(config.model);
  const profile = profiles[model.profile] ?? profiles.wing;
  const [width, height, fullDepth] = [config.width, config.height, config.depth].map((value) => value / 100);
  const sectional = model.profile === 'sectional';
  const curve = model.profile === 'curve';
  const left = config.chaise === 'left';
  const [depth, arm, edge, lift] = [sectional ? 1.03 : fullDepth, profile.arm, profile.edge, profile.lift];
  const back = -fullDepth / 2;
  const front = back + depth;
  const seatTop = model.profile === 'cloud' ? .43 : .46;
  const modular = model.profile === 'cloud';
  const seatThickness = modular ? .21 : .155;
  const railTop = seatTop - seatThickness + .02;
  const inner = width - arm * (profile.arms === 'bolster' ? 1 : 2);
  const finish = finishes.find(({ id }) => id === config.finish);
  const legFinish = legFinishes.find(({ id }) => id === config.legFinish);
  const fabric = upholsteryMaterial('Upholstery', config.color, finish, maps);
  const seam = new MeshStandardMaterial({ name: 'Welt cord', color: new Color(colorValue(config.color)).multiplyScalar(.82), roughness: .82 });
  const frame = new MeshStandardMaterial({ name: 'Legs and frame', color: legFinish.color,
    map: legFinish.metalness === 0 ? woodMap : null,
    roughness: config.legs === 'metal' ? .32 : .49,
    metalness: config.legs === 'metal' ? Math.max(.48, legFinish.metalness) : legFinish.metalness });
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

  function buildOfficeChair() {
    const executive = model.profile === 'executive';
    const tyre = new MeshStandardMaterial({ color: '#252525', roughness: .7 });
    function cylinder(parent, radius, length, position, material = frame) {
      const part = new Mesh(new CylinderGeometry(radius, radius, length, 24), material);
      part.position.set(...position);
      parent.add(part);
      return part;
    }
    cylinder(sofa, .042, .23, [0,.195,0]);
    cylinder(sofa, .027, .16, [0,.34,0]);
    padded(sofa, 'Tilt mechanism', [.26,.065,.30], [0,.392,0], .025, 0, undefined, frame);
    for (let i = 0; i < 5; i++) {
      const spoke = new Group();
      spoke.rotation.y = i * 2 * Math.PI / 5;
      sofa.add(spoke);
      padded(spoke, 'Caster spoke', [.052,.037,.32], [0,.105,.16], .014, 0, undefined, frame).rotation.x = .14;
      cylinder(spoke,.016,.05,[0,.062,.3]);
      cylinder(spoke,.011,.062,[0,.032,.3]).rotation.z = Math.PI / 2;
      for (const x of [-.014,.014]) {
        cylinder(spoke,.032,.022,[x,.032,.3],tyre).rotation.z = Math.PI / 2;
        cylinder(spoke,.017,.004,[x*1.84,.032,.3]).rotation.z = Math.PI / 2;
      }
    }
    // Fit the shell, liner and seat to the same pivot above the gas lift.
    const seatWidth = executive ? .71 : .66;
    const backHeight = executive ? .775 : .69;
    seatingPart(sofa, 'shell', 'Moulded shell', frame, [seatWidth,.342,.458], [0,.57,.078]);
    seatingPart(sofa, 'bucket', 'Contoured seat', fabric, [seatWidth*.655,.208,.366], [0,.526,.151]);
    seatingPart(sofa, 'spine', 'Back shell', frame, [seatWidth*.76,backHeight,.352], [0,.41+backHeight/2,-.202]);
    seatingPart(sofa, 'liner', 'Lumbar cushion', fabric, [seatWidth*.75,backHeight,.374], [0,.425+backHeight/2,-.164]);
    if (executive) {
      const head = seatingPart(sofa, 'pad', 'Executive headrest', fabric, [.395,.09,.18], [0,1.095,-.226]);
      head.rotation.x = 1.30;
    }
  }

  function buildSofa() {
    if (profile.tuft === 'button') {
      seatingPart(sofa,'tufted','Diamond tufted surround',fabric,[width,height-lift,depth],
        [0,(height+lift)/2,0], (p,x,y) => {
          // Pull the original integral foot tips into the new apron.
          const lower = Math.max(0,-y-.22);
          p.y = Math.max(p.y, -.215);
          p.x *= 1 - lower * .48;
          p.z *= 1 - lower * .6;
        });
      seatingPart(sofa,'bench','Seat cushion',fabric,[width*.79,.166,depth*.65],[0,.419,.145]);
      padded(sofa,'Upholstered apron',[width*.86,.157,depth*.765],[0,.21,.05],.04);
      const feet = legGeometry(config.legs,lift+.025);
      for (const side of [-1,1]) for (const z of [-1,1]) {
        leg(sofa,feet,side*(width/2-.214),lift/2,z*(depth/2-.192));
      }
      return;
    }
    if (curve) {
      for (const direction of [-1, 0, 1]) {
        const base = padded(sofa, 'Curved deck', [width / 3 + .12, railTop - lift, depth - .15],
          [direction * width / 3.2, (railTop + lift) / 2, direction ? .03 : -.1], .10);
        base.rotation.y = direction * -.28;
      }
    } else if (profile.tuft === 'channel') {
      seatingPart(sofa, 'pad', 'Velvet apron', fabric, [width,railTop-lift+.05,depth],
        [0,(railTop+lift)/2,0]);
    } else if (modular) {
      padded(sofa, 'Recessed plinth', [width - .18, .065, depth - .18], [0, lift, 0], .025, 0, undefined, frame);
    } else {
      padded(sofa, 'Upholstered deck', [width, railTop - lift, depth - .045], [0, (railTop + lift) / 2, (back + front) / 2],
        edge * .37, .004, undefined, profile.arms === 'rail' ? frame : fabric);
    }

    const longWidth = Math.min(1.02, width * .32);
    const longX = (left ? -1 : 1) * (width - longWidth) / 2;
    if (sectional) {
      padded(sofa, 'Chaise deck', [longWidth, railTop - lift, fullDepth - depth + .13],
        [longX, (railTop + lift) / 2, (front + fullDepth / 2) / 2 - .065], .075);
    }

    const feet = legGeometry(config.legs, lift);
    for (const direction of [-1, 1]) {
      if (profile.arms === 'rail') continue;
      const inChaise = sectional && (direction < 0) === left;
      for (const z of [back + .16, (inChaise ? fullDepth / 2 : front) - .16]) {
        leg(sofa, feet, direction * (width / 2 - .15), lift / 2, z);
      }
    }
    if (sectional) leg(sofa, feet, longX + (left ? 1 : -1) * (longWidth / 2 - .14), lift / 2, fullDepth / 2 - .14);

    const backZ = back + profile.back / 2 + .01;
    const backTop = height - (profile.arms === 'wing' ? .078 : modular ? .105 : profile.arms === 'rolled' && !profile.tuft ? .09 : .018);
    const backY = (backTop + railTop) / 2;
    const backH = backTop - railTop;
    if (profile.arms === 'rail') {
      seatingPart(sofa,'brace','Timber back rail',frame,[width-arm,.43,.175],[0,.575,back+.103]);
    } else if (curve) {
      const panel = padded(sofa, 'Curved backrest', [width * .94, backH, profile.back],
        [0, backY, backZ], edge, .021);
      const { position, normal } = panel.geometry.attributes;
      const n = new Vector3();
      for (let i = 0; i < position.count; i++) {
        const u = position.getX(i) / (width * .47);
        position.setZ(i, position.getZ(i) + .23 * u*u);
        position.setY(i, position.getY(i) - .062 * u*u);
        n.fromBufferAttribute(normal, i);
        n.x += u * (.124 * n.y - .46 * n.z) / (width * .47);
        n.normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
    } else {
      const daybed = profile.arms === 'bolster';

      const panel = padded(sofa, 'Backrest', [daybed ? width * .36 : width - arm * (profile.tuft ? 1.45 : .78), backH, profile.back],
        [daybed ? -width * .31 : 0, backY, backZ], edge, .012, profile.tuft);
      panel.rotation.x = -.065;

    }

    const count = config.modules ?? Math.min(model.seats, config.layout === 'bench' ? 1 : config.layout === 'split' ? 2 : 3);
    const seatBack = back + (profile.arms === 'bolster' ? .015 : profile.back - .02);
    function seat(x, w, start, end, rotation = 0) {
      const cushion = new Group();
      cushion.position.set(x, seatTop - seatThickness / 2, (start + end) / 2);
      cushion.rotation.y = rotation;
      sofa.add(cushion);
      const d = end - start;
      const r = Math.min(.066, edge);
      if (modular) {
        const span = d + profile.back - .02;
        seatingPart(cushion, 'block', 'Modular base', fabric, [w,seatTop-lift-.086,span],
          [0,(seatThickness-seatTop+lift-.086)/2,-profile.back/2+.01]);
        seatingPart(cushion, 'pad', 'Seat cushion', fabric, [w+.003,.144,span+.008],
          [0,seatThickness/2-.062,-profile.back/2+.01]);
      } else if (profile.tuft === 'channel') {
        padded(cushion, 'Seat cushion', [w-.006, seatThickness, d], [0,0,0], r,.016,'seatChannels');
      } else {
        const chaisePad = profile.arms === 'bolster' || d > 1.15;
        seatingPart(cushion, chaisePad ? 'pad' : 'seat', 'Seat cushion', fabric,
          [w-.003,seatThickness+.04,d], [0,-.019,0]).rotation.x = chaisePad ? 0 : .092;
      }
    }
    function backCushion(x, cushionWidth) {
      const h = height-seatTop;
      const cushion = seatingPart(sofa, 'back', 'Back cushion', fabric,
        [cushionWidth+.005, h*1.09, modular ? .285 : .238],
        [x, seatTop+h*.465, seatBack+(modular ? .092 : .068)]);
      cushion.rotation.z = .012 * Math.sin(x * 8);
    }
    if (sectional) {
      const chaiseWidth = longWidth - arm;
      const chaiseX = longX + (left ? 1 : -1) * arm / 2;
      seat(chaiseX, chaiseWidth, seatBack, fullDepth / 2 - .025);
      backCushion(chaiseX, chaiseWidth);
      const rest = inner - chaiseWidth;
      const pieces = config.layout === 'bench' ? 1 : config.layout === 'split' ? 2 : model.seats - 1;
      for (let i = 0; i < pieces; i++) {
        const x = (left ? -inner / 2 + chaiseWidth : -inner / 2) + (i + .5) * rest / pieces;
        seat(x, rest / pieces, seatBack, front - .025);
        backCushion(x, rest / pieces);
      }
    } else {
      const innerX = profile.arms === 'bolster' ? arm / 2 : 0;
      for (let i = 0; i < count; i++) {
        const x = innerX + (i + .5) * inner / count - inner / 2;
        const shift = curve ? Math.abs(x) / width * .26 : 0;
        seat(x, inner / count, seatBack + shift, front - .025 + shift, curve ? -x * .25 : 0);
        if (!profile.tuft && !curve && profile.arms !== 'bolster') backCushion(x, inner / count);
      }
    }

    for (const direction of profile.arms === 'bolster' ? [-1] : [-1, 1]) {
      const x = direction * (width - arm) / 2;
      const top = height * profile.crown;
      const armBack = back + .055;
      const armFront = front - .034;
      const armDepth = armFront - armBack;
      const z = (armBack + armFront) / 2;
      if (modular) {
        padded(sofa, 'Wide upholstered arm', [arm,top-lift,depth-.025], [x,(top+lift)/2,0], .072,.015);
      } else if (profile.arms === 'rail') {
        seatingPart(sofa, direction === 1 ? 'right' : 'left', 'Solid timber arm', frame,
          [arm*.85,top+.035,depth], [x,(top+.035)/2,0]);
      } else if (profile.arms === 'bolster') {
        padded(sofa, 'Daybed end panel', [arm, top - railTop + .045, armDepth],
          [x, (top + railTop) / 2 - .0225, z], .035);
      } else if (profile.arms === 'rolled') {
        const roll = arm;
        padded(sofa, 'Arm support', [arm * .88, top - railTop + .08, armDepth - .015],
          [x, (top + railTop) / 2 - .04, z], .045);
        const rolled = new Mesh(new TorusGeometry(roll * .34, .0035, 6, 48), seam);
        rolled.name = 'Roll-arm piping';
        rolled.position.set(x, top - .045, armFront + .01);
        sofa.add(rolled);
        padded(sofa, 'Padded arm roll', [roll * 1.11, roll * 1.035, armDepth + .016], [x, top - .045, z], roll / 2, .018);
      } else {
        const side = padded(sofa, 'Tailored arm', [arm, top - railTop + .08, armDepth],
          [x, (top + railTop) / 2 - .04, z], edge, .012);
        if (profile.tuft === 'channel') {
          for (let i=0; i<6; i++) {
            padded(sofa,'Arm channel',[.105,top-railTop+.035,armDepth/6+.002],
              [x-direction*arm*.35, (top+railTop)/2, armBack+armDepth*(i+.5)/6],.052,.006);
          }
        }
        if (curve) {
          side.rotation.y = direction * -.22;
          side.position.z += .085;
        }
        if (profile.arms === 'wing') {
          const wing = padded(sofa, 'Wing', [.145, height * .445, .355],
            [direction * (width / 2 - .125), height * .76, armBack + .19], .065, .018);
          wing.rotation.y = direction * -.32;
          wing.rotation.z = direction * -.125;
          wing.rotation.x = -.18;
        }
      }
    }

  }
  if (model.office) buildOfficeChair();
  else buildSofa();

  const bounds = new Box3().setFromObject(sofa, true);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  sofa.scale.set(config.width / 100 / size.x, config.height / 100 / size.y, config.depth / 100 / size.z);
  sofa.position.set(-center.x * sofa.scale.x, -bounds.min.y * sofa.scale.y, -center.z * sofa.scale.z);

  // Repeated modules share occlusion values averaged across their positions.
  const suffix = config.modules ?? (sectional && !left ? '-right' : '');
  const fields = occlusion[model.id + suffix];
  if (shaded && fields) {
    const seen = new Set();
    sofa.traverse(part => {
      const color = part.geometry?.attributes.color;
      if (!color || seen.has(color)) return;
      const values = fields[seen.size];
      seen.add(color);
      if (!values) return;
      const bytes = atob(values);
      if (bytes.length !== color.count) return;
      for (let i=0; i<color.count; i++) {
        const shade = color.getX(i)*bytes.charCodeAt(i)/255;
        color.setXYZ(i,shade,shade,shade);
      }
    });
  }

  const seatBack = back + profile.back - .02;
  if (config.pillows) {
    const daybed = profile.arms === 'bolster';
    const sides = model.seats === 1 ? [1] : [-1, 1];
    const width = model.seats === 1 ? .32 : .39;
    const height = width * .98;
    for (const direction of sides) {
      const pillow = new Group();
      const x = daybed ? -inner / 2 + (direction < 0 ? .30 : .55) : direction * (inner / 2 - width * .57);
      const forward = daybed ? (direction < 0 ? .16 : .34) : profile.tuft || curve ? .245 : .34;
      pillow.position.set(x, seatTop + height * .445, seatBack + forward);
      pillow.rotation.set(-.15, direction * -.08, direction * -.12);
      sofa.add(pillow);
      seatingPart(pillow, direction < 0 ? 'scatter' : 'pillow', 'Throw pillow', fabric,
        [width, height, .263], [0,0,0]);
    }
  }

  if (config.ottoman) {
    const footstool = new Group();
    const accent = upholsteryMaterial('Ottoman upholstery', config.color, finish, maps);
    seatingPart(footstool,'block','Ottoman base',accent,[.68,.231,.57],[0,.199,0]);
    seatingPart(footstool,'pad','Ottoman cushion',accent,[.675,.143,.574],[0,.377,0]);
    const stoolLegs = legGeometry(config.legs, .09);
    for (const x of [-.247, .247]) {
      for (const z of [-.20, .20]) leg(footstool, stoolLegs, x, .045, z);
    }
    footstool.name = 'Ottoman';
    if (sectional) {
      footstool.position.set((left ? 1 : -1) * config.width / 400, 0, config.depth / 200 - .31);
    } else {
      footstool.position.set(model.seats === 1 ? 0 : Math.min(config.width / 500, .55), 0, config.depth / 200 + .413);
    }
    result.add(footstool);
  }
  return result;
}
