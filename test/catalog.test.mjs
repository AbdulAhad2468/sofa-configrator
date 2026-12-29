import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { assetConfig, assetUrl, configQuery, defaultConfig, modelDefaults, models, parseConfig } from '../lib/catalog.mjs';
import { makeFurniture } from '../scripts/sculpt.mjs';
import { exportFurniture } from '../lib/furniture-export.mjs';

const sectional = models.find(({ id }) => id === 'aster');

test('configuration links round-trip custom dimensions, colours, hardware and accessories', () => {
  const config = {
    ...modelDefaults(sectional),  color: '#63846d',
    finish: 'woven', layout: 'individual', legs: 'block', legFinish: 'oak',
    chaise: 'right', ottoman: true, ottomanColor: '#63846d', pillows: true, pillowColor: '#63846d',
  };
  assert.deepEqual(parseConfig(new URLSearchParams(configQuery(config))), config);
  assert.deepEqual(assetConfig(assetUrl(config).split('/').pop()),config);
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
  assert.equal(glb.images.length, 4);
  assert.equal(glb.materials.find(m => m.name === 'Legs and frame').pbrMetallicRoughness.baseColorTexture.index, 3);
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

test('incompatible chair and sofa options cannot override construction', () => {
  const chair = parseConfig(new URLSearchParams('model=director&legFinish=oak&arms=None&finish=woven&ottoman=1'));
  assert.deepEqual(chair, modelDefaults(models.find(model => model.id === 'director')));
  const sofa = parseConfig(new URLSearchParams('model=ellis&legs=turned&legFinish=brass'));
  assert.equal(sofa.legs, 'tapered');
  assert.equal(sofa.legFinish, 'walnut');
});

test('only Marlow supports fixed centre modules and shared layouts retain their geometry', () => {
  for (const [modules, width] of [[2,181],[3,246],[4,311],[99,246]]) {
    const config = parseConfig(new URLSearchParams('model=marlow&width=999&modules=' + modules));
    assert.equal(config.width, width);
    assert.deepEqual(parseConfig(new URLSearchParams(configQuery(config))), config);
    const group = makeFurniture(config);
    const seats = [];
    group.traverse(part => { if (part.name === 'Seat cushion') seats.push(part); });
    assert.equal(seats.length, modules === 99 ? 3 : modules);
    assert.ok(Math.abs(new Box3().setFromObject(group, true).getSize(new Vector3()).x - width / 100) < .001);
  }
  assert.equal(parseConfig(new URLSearchParams('model=wren&modules=4')).modules, undefined);
});

test('room planning depth includes the matching ottoman', () => {
  for (const model of models.filter(item => !item.office)) {
    const group = makeFurniture({...modelDefaults(model), ottoman:true});
    const size = new Box3().setFromObject(group, true).getSize(new Vector3());
    assert.equal(Math.round(size.z * 100), model.size[2] + (model.profile === 'sectional' ? 0 : 70), model.id);
  }
});

test('all authored products retain upholstery, accessories and material maps within the AR file budget', async () => {
  const configurations = models.map(model => ({
    ...modelDefaults(model), pillows: !model.office, ottoman: !model.office,
  }));
  for (const modules of [2,4]) {
    configurations.push(parseConfig(new URLSearchParams('model=marlow&pillows=1&ottoman=1&modules=' + modules)));
  }
  for (const config of configurations) {
    const bytes = Buffer.from(await exportFurniture(config));
    const gltf = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const active = new Set();
    function visit(index) {
      const node = gltf.nodes[index];
      active.add(node.name);
      node.children?.forEach(visit);
    }
    gltf.scenes[gltf.scene].nodes.forEach(visit);
    assert.ok(active.has('Sofa'));
    assert.equal(active.has('Ottoman'),config.ottoman);
    assert.equal(active.has('Pillows'),config.pillows);
    assert.ok(bytes.length < 4500000, config.model + ' export size ' + bytes.length);
    for (const mesh of gltf.meshes) {
      for (const primitive of mesh.primitives) {
        const attrs = primitive.attributes;
        assert.ok(Number.isInteger(attrs.NORMAL), mesh.name);
        const position = gltf.accessors[attrs.POSITION];
        assert.ok([...position.min, ...position.max].every(Number.isFinite));
        if (gltf.materials[primitive.material].name === 'Upholstery') {
          assert.equal(gltf.accessors[attrs.TEXCOORD_0].count, position.count);
          assert.equal(gltf.accessors[attrs.COLOR_0].count, position.count);
        }
      }
    }
  }
});
