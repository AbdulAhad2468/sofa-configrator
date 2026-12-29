export const models = [
  { id: 'briar', name: 'Briar', collection: 'Button-tufted Chesterfield', seats: 3, size: [224, 83, 99], profile: 'chester', color: 'cognac', legs: 'turned' },
  { id: 'marlow', name: 'Marlow', collection: 'Deep-seat modular sofa', seats: 3, size: [246, 80, 110], profile: 'cloud', color: 'oat', legs: 'block' },
  { id: 'ellis', name: 'Ellis', collection: 'Mid-century timber sofa', seats: 3, size: [215, 84, 89], profile: 'timber', color: 'olive', legs: 'tapered' },
  { id: 'celine', name: 'Celine', collection: 'Channel-back shelter sofa', seats: 3, size: [214, 82, 96], profile: 'channel', color: 'clay', legs: 'block' },
  { id: 'aster', name: 'Aster', collection: 'Reversible chaise sectional', seats: 4, size: [295, 87, 175], profile: 'sectional', color: 'stone', legs: 'block' },
  { id: 'flora', name: 'Flora', collection: 'Curved three-seater', seats: 3, size: [236, 83, 115], profile: 'curve', color: 'ivory', legs: 'block' },
  { id: 'arden', name: 'Arden', collection: 'English roll-arm loveseat', seats: 2, size: [167, 89, 99], profile: 'english', color: 'moss', legs: 'turned' },
  { id: 'meridian', name: 'Meridian', collection: 'Tailored tuxedo sofa', seats: 3, size: [222, 85, 92], profile: 'tuxedo', color: 'ink', legs: 'metal' },
  { id: 'linden', name: 'Linden', collection: 'Open-sided daybed', seats: 2, size: [205, 78, 98], profile: 'daybed', color: 'oat', legs: 'tapered' },
  { id: 'wren', name: 'Wren', collection: 'Wingback lounge chair', seats: 1, size: [109, 102, 98], profile: 'wing', color: 'blue', legs: 'tapered' },
  { id: 'axis', name: 'Axis', collection: 'Ergonomic computer chair', office: true, seats: 1, size: [68, 115, 69], profile: 'task', color: 'ink', legs: 'metal' },
  { id: 'director', name: 'Director', collection: 'Executive swivel chair', office: true, seats: 1, size: [73, 124, 74], profile: 'executive', color: 'dune', legs: 'metal' },
  { id: 'lumi', name: 'Lumi', collection: 'Deep two-seat loveseat', seats: 2, size: [181, 83, 106], profile: 'cloud', color: 'ivory', legs: 'block' },
];

export const fabrics = [
  { id: 'oat', name: 'Oat', color: '#d6c5aa' },
  { id: 'ivory', name: 'Ivory', color: '#e6ded0' },
  { id: 'stone', name: 'Stone', color: '#94887c' },
  { id: 'cognac', name: 'Cognac', color: '#79401f' },
  { id: 'clay', name: 'Clay', color: '#79381f' },
  { id: 'olive', name: 'Olive', color: '#66633e' },
  { id: 'moss', name: 'Moss', color: '#535434' },
  { id: 'blue', name: 'Slate blue', color: '#435969' },
  { id: 'ink', name: 'Ink', color: '#383739' },
  { id: 'dune', name: 'Dune', color: '#b47c49' },
];

export const finishes = [
  { id: 'woven', name: 'Linen', roughness: .99, sheen: .26, clearcoat: 0, normal: .82 },
  { id: 'velvet', name: 'Velvet', roughness: .89, sheen: .55, clearcoat: 0, normal: .58 },
  { id: 'boucle', name: 'Bouclé', roughness: 1, sheen: .17, clearcoat: 0, normal: .85 },
  { id: 'leather', name: 'Leather', roughness: .69, sheen: .035, clearcoat: .085, normal: .43 },
];

export const legStyles = [
  { id: 'block', name: 'Block' },
  { id: 'tapered', name: 'Tapered' },
  { id: 'turned', name: 'Turned' },
  { id: 'metal', name: 'Slim metal' },
];

export const legFinishes = [
  { id: 'walnut', name: 'Walnut', color: '#5e3b27', metalness: 0 },
  { id: 'oak', name: 'Natural oak', color: '#b58a5c', metalness: 0 },
  { id: 'black', name: 'Black', color: '#2a2928', metalness: .12 },
  { id: 'brass', name: 'Brass', color: '#b28854', metalness: .68 },
];

export const seatLayouts = [
  { id: 'individual', name: 'Individual' },
  { id: 'split', name: 'Split' },
  { id: 'bench', name: 'Bench' },
];

export const dimensionKeys = ['width', 'height', 'depth'];

export function getModel(id) {
  if (id === 'single_sofa.glb' || id === 'single-lounge') return models.find(({ id }) => id === 'wren');
  return models.find((model) => model.id === id) ?? models[0];
}

export function colorValue(value) {
  return fabrics.find(({ id }) => id === value)?.color ?? value;
}

export function colorLabel(value) {
  return fabrics.find(({ id }) => id === value)?.name ?? value;
}

// Each design has a standard frame and a limited set of compatible feet.
const compatibleLegs = {
  chester: ['turned', 'block'],
  english: ['turned', 'tapered'],
  tuxedo: ['metal', 'tapered'],
  daybed: ['tapered', 'metal'],
  wing: ['tapered', 'turned'],
};

export function optionsFor(model) {
  const legs = compatibleLegs[model.profile] ?? [model.legs];
  const metal = ['black', 'brass'];
  const wood = ['walnut', 'oak', 'black'];
  return {
    legs: legStyles.filter(({ id }) => legs.includes(id)),
    finishes: (style) => legFinishes.filter(({ id }) =>
      (model.office ? ['black'] : style === 'metal' ? metal : wood).includes(id)),
    pillows: !model.office,
    ottoman: !model.office,
  };
}

export function modelDefaults(model) {
  const [width, height, depth] = model.size;
  return {
    model: model.id, color: model.color,
    finish: ({ executive: 'leather', chester: 'leather', cloud: 'boucle', curve: 'boucle', channel: 'velvet' })[model.profile] ?? 'woven',
    width, height, depth, layout: ['daybed', 'channel'].includes(model.profile) ? 'bench' : 'individual',
    legs: model.legs, legFinish: model.legs === 'metal' ? 'black' : 'walnut',
    chaise: 'left', pillows: model.id === 'linden', pillowColor: model.color, ottoman: false, ottomanColor: model.color,
  };
}

export const defaultConfig = modelDefaults(models[0]);

function validColor(value, fallback) {
  return fabrics.some(({ id }) => id === value) || /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback;
}

// The two end units stay fixed. Each centre unit adds 65 cm.
export const marlowLayouts = [
  { seats: 2, width: 181 },
  { seats: 3, width: 246 },
  { seats: 4, width: 311 },
];

export function parseConfig(params) {
  const model = getModel(params.get('model'));
  const config = modelDefaults(model);
  if (model.id === 'marlow') {
    const layout = marlowLayouts.find(item => String(item.seats) === params.get('modules'));
    if (layout && layout.seats !== model.seats) {
      config.modules = layout.seats;
      config.width = layout.width;
    }
  }
  const options = optionsFor(model);
  if (options.legs.some(({ id }) => id === params.get('legs'))) config.legs = params.get('legs');
  const available = options.finishes(config.legs);
  config.legFinish = available.find(({ id }) => id === params.get('legFinish'))?.id ?? available[0].id;
  config.color = validColor(params.get('color'), config.color);
  config.chaise = model.profile === 'sectional' && params.get('chaise') === 'right' ? 'right' : 'left';
  config.pillowColor = config.color;
  config.ottomanColor = config.color;
  if (params.has('pillows')) config.pillows = options.pillows && params.get('pillows') === '1';
  config.ottoman = options.ottoman && params.get('ottoman') === '1';
  return config;
}

export function configQuery(config) {
  return new URLSearchParams(Object.entries(config).map(([key, value]) => [
    key, typeof value === 'boolean' ? Number(value) : value,
  ])).toString();
}

export function floorDepth(config) {
  return config.depth + (config.ottoman && config.model !== 'aster' ? 70 : 0);
}

// Native viewers can reopen the file independently of the browser's query string.
export function assetUrl(config) {
  const parts = [config.model, config.color.replace('#','hex-'), config.legs, config.legFinish,
    config.chaise, config.modules ?? getModel(config.model).seats, Number(config.pillows), Number(config.ottoman)];
  return '/models/' + parts.join('.') + '.glb';
}

export function assetConfig(file) {
  if (!/^[a-zA-Z0-9.-]{1,96}\.glb$/.test(file)) return null;
  const [model, tint, legs, legFinish, chaise, modules, pillows, ottoman] = file.split('.');
  if (!tint) return null;
  const config = parseConfig(new URLSearchParams({
    model, color:tint.replace(/^hex-/,'#'), legs, legFinish, chaise, modules, pillows, ottoman,
  }));
  return assetUrl(config) === '/models/' + file ? config : null;
}

export function studioFile(c) {
  const model=getModel(c.model);
  const layout=model.id==='marlow' && [2,4].includes(c.modules) ? '-'+c.modules :
    model.id==='aster' && c.chaise==='right' ? '-right' : '';
  const style=optionsFor(model).legs.find(l=>l.id===c.legs)?.id ?? model.legs;
  return model.id + layout + (style===model.legs ? '' : '-'+style) + '.glb';
}
