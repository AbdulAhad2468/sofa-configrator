export const models = [
  { id: 'three-seater', name: '3 Seater Sofa', collection: 'Original collection', seats: 3, file: 'double__sofa.glb' },
  { id: 'single-lounge', name: 'Single Lounge', collection: 'Original collection', seats: 1, file: 'single_sofa.glb' },
  { id: 'harbor', name: 'Harbor', collection: 'Track-arm loveseat', seats: 2, size: [1.66, .87, .9], profile: 'track', finish: '#9c7654' },
  { id: 'cove', name: 'Cove', collection: 'Low-profile three-seater', seats: 3, size: [2.28, .76, 1.02], profile: 'low', finish: '#c2b280' },
  { id: 'arc', name: 'Arc', collection: 'Rounded shelter sofa', seats: 3, size: [2.24, .82, .96], profile: 'shelter', finish: '#a96859' },
  { id: 'atlas', name: 'Atlas', collection: 'Left-chaise sectional', seats: 4, size: [2.96, .86, 1.66], profile: 'chaise-left', finish: '#7e8171' },
  { id: 'dune', name: 'Dune', collection: 'Right-chaise sectional', seats: 4, size: [2.8, .81, 1.64], profile: 'chaise-right', finish: '#c4a47d' },
  { id: 'solstice', name: 'Solstice', collection: 'Open-ended daybed', seats: 2, size: [2.06, .74, .96], profile: 'daybed', finish: '#b3542d' },
  { id: 'vale', name: 'Vale', collection: 'Armless bench sofa', seats: 3, size: [2.1, .8, .82], profile: 'armless', finish: '#7e767d' },
  { id: 'hearth', name: 'Hearth', collection: 'Roll-arm three-seater', seats: 3, size: [2.18, .89, .92], profile: 'roll', finish: '#8e5950' },
  { id: 'grove', name: 'Grove', collection: 'Wood-frame studio sofa', seats: 2, size: [1.82, .87, .87], profile: 'wood', finish: '#6d846e' },
  { id: 'nook', name: 'Nook', collection: 'Oversized lounge chair', seats: 1, size: [1.15, .85, 1.04], profile: 'chair', finish: '#5b82a1' },
];

export const fabrics = [
  { id: 'cognac', name: 'Cognac', color: '#5D4037' },
  { id: 'rust', name: 'Rust', color: '#B3542D' },
  { id: 'ruby', name: 'Ruby', color: '#8E2424' },
  { id: 'obsidian', name: 'Obsidian', color: '#252424' },
  { id: 'heather', name: 'Heather', color: '#7E767D' },
  { id: 'steel', name: 'Steel', color: '#5B82A1' },
  { id: 'sand', name: 'Sand', color: '#C2B280' },
  { id: 'olive', name: 'Olive', color: '#727C58' },
  { id: 'ivory', name: 'Ivory', color: '#DDD1BD' },
];

export const finishes = [
  { id: 'woven', name: 'Woven', roughness: .95, sheen: .24 },
  { id: 'velvet', name: 'Velvet', roughness: .78, sheen: .9 },
  { id: 'leather', name: 'Leather', roughness: .45, sheen: 0 },
];

export const defaultConfig = {
  model: models[0].id,
  color: fabrics[0].id,
  finish: finishes[0].id,
  ottoman: false,
  ottomanColor: fabrics[0].id,
};

export function getModel(id) {
  return models.find((model) => model.id === id || (model.file && model.file === id)) ?? models[0];
}

export function assetUrl(model) {
  return model.file ? `/${model.file}` : `/models/${model.id}.glb`;
}

export function parseConfig(params) {
  return {
    model: getModel(params.get('model')).id,
    color: fabrics.find(({ id }) => id === params.get('color'))?.id ?? defaultConfig.color,
    finish: finishes.find(({ id }) => id === params.get('finish'))?.id ?? defaultConfig.finish,
    ottoman: params.get('ottoman') === '1',
    ottomanColor: fabrics.find(({ id }) => id === params.get('ottomanColor'))?.id ?? defaultConfig.ottomanColor,
  };
}

export function configQuery(config) {
  return new URLSearchParams({ ...config, ottoman: config.ottoman ? '1' : '0' }).toString();
}
