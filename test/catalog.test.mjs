import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { assetUrl, configQuery, defaultConfig, getModel, models, parseConfig } from '../lib/catalog.mjs';

test('configuration links round-trip the selected model and options', () => {
  const config = { model: 'atlas', color: 'olive', finish: 'velvet', ottoman: true, ottomanColor: 'sand' };
  assert.deepEqual(parseConfig(new URLSearchParams(configQuery(config))), config);
});

test('invalid share parameters fall back to safe catalog defaults', () => {
  assert.deepEqual(parseConfig(new URLSearchParams('model=../../bad.glb&color=off&finish=bad&ottoman=0')), defaultConfig);
});

test('legacy AR model filenames still map to the original assets', () => {
  assert.equal(getModel().id, defaultConfig.model);
  assert.equal(assetUrl(getModel('double__sofa.glb')), '/double__sofa.glb');
  assert.equal(assetUrl(getModel('single_sofa.glb')), '/single_sofa.glb');
});

test('the catalog has two legacy sofas and ten distinct, loadable studio assets', async () => {
  assert.equal(models.length, 12);
  assert.equal(models.filter(({ profile }) => profile).length, 10);
  assert.equal(new Set(models.map(({ id }) => id)).size, 12);
  const geometrySignatures = new Set();
  for (const model of models) {
    const bytes = await readFile(new URL(`../public${assetUrl(model)}`, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF', model.id);
    assert.equal(bytes.readUInt32LE(4), 2, model.id);
    assert.equal(bytes.readUInt32LE(8), bytes.length, model.id);
    if (!model.profile) continue;
    const info = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.ok(info.meshes.length > 0, model.id);
    assert.ok(info.materials.some(({ name }) => name === 'Upholstery'), model.id);
    geometrySignatures.add(JSON.stringify({ nodes: info.nodes.slice(1), accessors: info.accessors }));
  }
  assert.equal(geometrySignatures.size, 10);
});
