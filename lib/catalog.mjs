export const models = [
  { id: 'briar', name: 'Briar', collection: 'Button-tufted Chesterfield', seats: 3, size: [224, 83, 99], profile: 'chester', color: 'cognac', legs: 'turned' },
  { id: 'marlow', name: 'Marlow', collection: 'Deep-seat modular sofa', seats: 3, size: [246, 80, 110], profile: 'cloud', color: 'oat', legs: 'block' },
  { id: 'ellis', name: 'Ellis', collection: 'Mid-century timber sofa', seats: 3, size: [215, 84, 89], profile: 'timber', color: 'olive', legs: 'tapered' },
  { id: 'celine', name: 'Celine', collection: 'Channel-back shelter sofa', seats: 3, size: [214, 82, 96], profile: 'channel', color: 'clay', legs: 'block' },
  { id: 'aster', name: 'Aster', collection: 'Reversible chaise sectional', seats: 4, size: [295, 87, 175], profile: 'sectional', color: 'stone', legs: 'block' },
  { id: 'flora', name: 'Flora', collection: 'Curved three-seater', seats: 3, size: [236, 83, 115], profile: 'curve', color: 'ivory', legs: 'block' },
  { id: 'arden', name: 'Arden', collection: 'English roll-arm loveseat', seats: 2, size: [167, 89, 99], profile: 'english', color: 'moss', legs: 'turned' },
  { id: 'meridian', name: 'Meridian', collection: 'Tailored tuxedo sofa', seats: 3, size: [222, 85, 92], profile: 'tuxedo', color: 'ink', legs: 'metal' },
  { id: 'linden', name: 'Linden', collection: 'Open-sided daybed', seats: 2, size: [205, 78, 98], profile: 'daybed', color: 'dune', legs: 'tapered' },
  { id: 'wren', name: 'Wren', collection: 'Wingback lounge chair', seats: 1, size: [109, 102, 98], profile: 'wing', color: 'blue', legs: 'tapered' },
  { id: 'axis', name: 'Axis', collection: 'Ergonomic computer chair', office: true, seats: 1, size: [68, 115, 69], profile: 'task', color: 'ink', legs: 'metal' },
  { id: 'director', name: 'Director', collection: 'Executive swivel chair', office: true, seats: 1, size: [73, 124, 74], profile: 'executive', color: 'cognac', legs: 'metal' },
  { id: 'lumi', name: 'Lumi', collection: 'Deep two-seat loveseat', seats: 2, size: [181, 83, 106], profile: 'cloud', color: 'ivory', legs: 'block' },
];

export const fabrics = [
  { id: 'oat', name: 'Oat', color: '#d6c5aa' },
  { id: 'ivory', name: 'Ivory', color: '#e6ded0' },
  { id: 'stone', name: 'Stone', color: '#a49c92' },
  { id: 'cognac', name: 'Cognac', color: '#8e4b2e' },
  { id: 'clay', name: 'Clay', color: '#a96856' },
  { id: 'olive', name: 'Olive', color: '#777b52' },
  { id: 'moss', name: 'Moss', color: '#565f50' },
  { id: 'blue', name: 'Slate blue', color: '#47667b' },
  { id: 'ink', name: 'Ink', color: '#343239' },
  { id: 'dune', name: 'Dune', color: '#ac8967' },
];

export const finishes = [
  { id: 'woven', name: 'Linen', roughness: .99, sheen: .26, clearcoat: 0, normal: .82 },
  { id: 'velvet', name: 'Velvet', roughness: .89, sheen: .95, clearcoat: 0, normal: .58 },
  { id: 'boucle', name: 'Bouclé', roughness: 1, sheen: .17, clearcoat: 0, normal: .85 },
  { id: 'leather', name: 'Leather', roughness: .75, sheen: .035, clearcoat: .16, normal: .74 },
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

export const chairOptions = {
  headrest: ['Compact', 'Wide', 'None'],
  arms: ['Standard', 'Padded', 'None'],
  lumbar: ['Standard', 'Deep', 'Slim'],
  base: ['Casters', 'Glides'],
};

export const panels = { seatColor: 'Seat', backColor: 'Back', trimColor: 'Piping' };

export function modelDefaults(model) {
  const [width, height, depth] = model.size;
  return {
    model: model.id, color: model.color,
    seatColor: model.color, backColor: model.color, trimColor: model.color,
    ...(model.office && {
      headrest: model.profile === 'executive' ? 'Wide' : 'Compact',
      arms: model.profile === 'executive' ? 'Padded' : 'Standard',
      lumbar: 'Standard', base: 'Casters',
    }),
    finish: ({ executive: 'leather', chester: 'leather', cloud: 'boucle', curve: 'boucle', channel: 'velvet' })[model.profile] ?? 'woven',
    width, height, depth, layout: model.profile === 'daybed' ? 'bench' : 'individual',
    legs: model.legs, legFinish: model.legs === 'metal' ? 'black' : 'walnut',
    chaise: 'left', pillows: false, pillowColor: model.color, ottoman: false, ottomanColor: model.color,
  };
}

export const defaultConfig = modelDefaults(models[0]);

function validColor(value, fallback) {
  return fabrics.some(({ id }) => id === value) || /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback;
}

export function parseConfig(params) {
  const model = getModel(params.get('model'));
  const config = modelDefaults(model);
  for (const [key, choices] of [['finish', finishes], ['layout', seatLayouts], ['legs', legStyles], ['legFinish', legFinishes]]) {
    const value = params.get(key);
    if (choices.some(({ id }) => id === value)) config[key] = value;
  }
  if (model.seats < 3 && config.layout === 'split') config.layout = modelDefaults(model).layout;
  for (const key of ['color', 'pillowColor', 'ottomanColor']) config[key] = validColor(params.get(key), config[key]);
  for (const key of Object.keys(panels)) config[key] = validColor(params.get(key), config.color);
  if (model.office) {
    for (const [key, values] of Object.entries(chairOptions)) {
      if (values.includes(params.get(key))) config[key] = params.get(key);
    }
  }
  config.chaise = params.get('chaise') === 'right' ? 'right' : 'left';
  if (!params.has('pillowColor')) config.pillowColor = config.color;
  if (!params.has('ottomanColor')) config.ottomanColor = config.color;
  config.pillows = !model.office && params.get('pillows') === '1';
  config.ottoman = !model.office && params.get('ottoman') === '1';
  return config;
}

export function configQuery(config) {
  return new URLSearchParams(Object.entries(config).map(([key, value]) => [
    key, typeof value === 'boolean' ? Number(value) : value,
  ])).toString();
}

export function assetUrl(config) {
  return `/models/configuration.glb?${configQuery(config)}`;
}
