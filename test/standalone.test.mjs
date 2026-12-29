import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetConfig, assetUrl, floorDepth, parseConfig, models, modelDefaults, optionsFor, marlowLayouts, studioFile } from '../lib/catalog.mjs';
import { exportFurniture } from '../lib/furniture-export.mjs';

async function load(bytes) {
  const end = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8',20,end));
  // Inspect embedded JPEGs and load geometry without a browser image decoder.
  for (const image of json.images) {
    const {byteOffset, byteLength} = json.bufferViews[image.bufferView];
    assert.equal(bytes.readUInt16BE(end+8+byteOffset),0xffd8);
    assert.equal(bytes.readUInt16BE(end+8+byteOffset+byteLength-2),0xffd9);
  }
  for (const m of json.materials) {
    delete m.normalTexture;
    delete m.pbrMetallicRoughness.baseColorTexture;
    delete m.pbrMetallicRoughness.metallicRoughnessTexture;
  }
  delete json.images;
  delete json.textures;
  json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(end+8).toString('base64');
  return new GLTFLoader().parseAsync(JSON.stringify(json),'');
}

test('standalone GLBs load at catalogue scale, including every layout and leg variant',async()=>{
  globalThis.ProgressEvent ??= class {};
  const files=new Set();
  for (const model of models) {
    const base=modelDefaults(model);
    const configs=optionsFor(model).legs.map(({id})=>({...base,legs:id}));
    if(model.id==='marlow') for(const {seats,width} of marlowLayouts){
      if(seats!==3) configs.push({...base,width,modules:seats});
    }
    if(model.id==='aster') configs.push({...base,chaise:'right'});
    for(const config of configs){
      const file=studioFile(config);
      files.add(file);
      const {scene,parser}=await load(await readFile('public/seating/'+file));
      assert.ok(scene.getObjectByName('Sofa'),file);
      assert.equal(scene.getObjectByName('Ottoman'),undefined);
      const size=new Box3().setFromObject(scene,true).getSize(new Vector3());
      assert.deepEqual(size.toArray().map(n=>Math.round(n*100)),[config.width,config.height,config.depth],file);
      let triangles=0;
      const optional=[];
      scene.traverse(node=>{
        for(const id of node.userData.optional??[]) optional.push(parser.getDependency('node',id));
        if(node.isMesh) triangles+=node.geometry.index.count/3;
      });
      assert.ok(triangles>10000,file);
      assert.deepEqual((await Promise.all(optional)).map(n=>n.name).sort(),model.office?[]:['Ottoman','Pillows']);
    }
  }
  assert.equal(files.size,21);
});

test('inactive accessories stay outside the AR scene and upholstery follows the selected colour',async()=>{
  globalThis.ProgressEvent ??= class {};
  const base=modelDefaults(models.find(m=>m.id==='marlow'));
  for(const pillows of [false,true]) {
    const {scene}=await load(await exportFurniture({...base,pillows,ottoman:!pillows,color:'#426a52'}));
    assert.equal(Boolean(scene.getObjectByName('Pillows')),pillows);
    assert.equal(Boolean(scene.getObjectByName('Ottoman')),!pillows);
    scene.traverse(node=>{
      if(node.material?.name==='Upholstery') assert.equal(node.material.color.getHexString(),'426a52');
    });
  }
});

test('AR URLs preserve each catalogue selection and the combined floor depth',async()=>{
  globalThis.ProgressEvent ??= class {};
  for(const {id:model,office} of models) {
    for(const pillows of ['0','1']) for(const ottoman of ['0','1']) {
      const config=parseConfig(new URLSearchParams({model,pillows,ottoman,color:'olive'}));
      const file=assetUrl(config).split('/').pop();
      assert.deepEqual(assetConfig(file),config,file);
      assert.equal(config.pillows,!office && pillows==='1');
      assert.equal(config.ottoman,!office && ottoman==='1');
      if(pillows!=='1'||ottoman!=='1') continue;
      const {scene}=await load(await exportFurniture(config));
      assert.equal(!!scene.getObjectByName('Pillows'),!office,file);
      assert.equal(!!scene.getObjectByName('Ottoman'),!office,file);
      const size=new Box3().setFromObject(scene,true).getSize(new Vector3());
      assert.equal(Math.round(size.z*100),floorDepth(config),file);
    }
  }
});
