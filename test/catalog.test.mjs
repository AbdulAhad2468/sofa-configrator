import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { assetUrl, configQuery, defaultConfig, modelDefaults, models, parseConfig } from '../lib/catalog.mjs';
import { makeFurniture } from '../lib/furniture.mjs';
import { exportFurniture } from '../lib/furniture-export.mjs';

const sectional = models.find(({ id }) => id === 'aster');

test('configuration links round-trip custom dimensions, colours, hardware and accessories', () => {
  const config = {
    ...modelDefaults(sectional),  color: '#63846d', seatColor: 'clay', backColor: 'ink', trimColor: 'blue',
    finish: 'velvet', layout: 'split', legs: 'metal', legFinish: 'brass',
    chaise: 'right', ottoman: true, ottomanColor: 'dune', pillows: true, pillowColor: '#123456',
  };
  assert.deepEqual(parseConfig(new URLSearchParams(configQuery(config))), config);
  assert.match(assetUrl(config), /^\/models\/configuration\.glb\?/);
});

test('invalid links fall back to safe defaults and standard dimensions are enforced', () => {
  assert.deepEqual(parseConfig(new URLSearchParams('model=../../bad.glb&color=css&finish=bad&ottoman=0')), defaultConfig);
  const config = parseConfig(new URLSearchParams('model=aster&width=999&height=20&depth=-21&chaise=middle'));
  assert.equal(config.width, sectional.size[0]);
  assert.equal(config.height, sectional.size[1]);
  assert.equal(config.depth, sectional.size[2]);
  assert.equal(config.chaise, 'left');
  assert.equal(parseConfig(new URLSearchParams('model=single_sofa.glb')).model, 'wren');
});

test('all seating models respect standard dimensions', () => {
  assert.equal(models.length, 13);
  const signatures = new Set();
  for (const model of models) {
    const config = modelDefaults(model);
    const sofa = makeFurniture(config).getObjectByName('Sofa');
    const size = new Box3().setFromObject(sofa, true).getSize(new Vector3()).toArray();
    for (const [index, key] of ['width', 'height', 'depth'].entries()) {
      assert.ok(Math.abs(size[index] - config[key] / 100) < .001, `${model.id} ${key}`);
    }
    const pieces = [];
    sofa.traverse((object) => {
      if (object.isMesh) pieces.push([object.name, ...object.position.toArray(), object.geometry.attributes.position.count]);
    });
    signatures.add(JSON.stringify(pieces));
  }
  assert.equal(signatures.size, 13);
});

test('custom accessory and chaise geometry is included in the downloadable GLB', async () => {
  const config = { ...modelDefaults(sectional), chaise: 'right', pillows: true, ottoman: true };
  const furniture = makeFurniture(config);
  assert.ok(furniture.getObjectByName('Chaise deck').position.x > 0);
  assert.ok(furniture.getObjectByName('Ottoman').position.x < 0);
  const bytes = Buffer.from(await exportFurniture(config));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jsonEnd = 20 + bytes.readUInt32LE(12);
  const glb = JSON.parse(bytes.toString('utf8', 20, jsonEnd));
  assert.equal(glb.images.length, 3);
  for (const image of glb.images) {
    const { byteOffset } = glb.bufferViews[image.bufferView];
    assert.equal(bytes.readUInt16BE(jsonEnd + 8 + byteOffset), 0xffd8);
  }
  const fabric = glb.materials.find(({ name }) => name === 'Upholstery');
  assert.ok(fabric.normalTexture);
  assert.ok(fabric.pbrMetallicRoughness.baseColorTexture);
  assert.ok(fabric.pbrMetallicRoughness.metallicRoughnessTexture);
  for (const name of ['Chaise deck', 'Throw pillow', 'Ottoman']) {
    assert.ok(glb.nodes.some((node) => node.name === name), name);
  }
});

test('chair options survive sharing and change the exported parts', async () => {
  const config = parseConfig(new URLSearchParams('model=director&arms=None&base=Glides&headrest=Compact&lumbar=Deep&seatColor=blue'));
  assert.deepEqual(parseConfig(new URLSearchParams(configQuery(config))), config);
  const chair = makeFurniture(config);
  assert.equal(chair.getObjectByName('Arm support'), undefined);
  assert.ok(chair.getObjectByName('Headrest'));
  const bytes = Buffer.from(await exportFurniture(config));
  const glb = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  for (const name of ['Seat upholstery', 'Back upholstery']) {
    assert.ok(glb.materials.find(material => material.name === name)?.normalTexture);
  }
});
