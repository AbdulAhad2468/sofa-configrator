import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { finishes } from './catalog.mjs';
import { makeFurniture } from './furniture.mjs';
import { materialMapUrl, textureRepeat } from './material-maps.mjs';

// Three's binary exporter uses FileReader for Blob data, including in Node.js.
class BlobReader {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
}

const align4 = (length) => Math.ceil(length / 4) * 4;
const utf8 = (value) => Buffer.from(value, 'utf8');
const materialNames = new Set(['Upholstery', 'Throw pillow', 'Ottoman upholstery']);

function fileChunk(bytes, type, padding = 0) {
  const length = align4(bytes.length);
  const chunk = Buffer.alloc(8 + length, padding);
  chunk.writeUInt32LE(length, 0);
  chunk.writeUInt32LE(type, 4);
  bytes.copy(chunk, 8);
  return chunk;
}

async function embedMaterials(arrayBuffer, finish) {
  const glb = Buffer.from(arrayBuffer);
  const jsonEnd = 20 + glb.readUInt32LE(12);
  const json = JSON.parse(glb.toString('utf8', 20, jsonEnd));
  const binary = [glb.subarray(jsonEnd + 8)];
  let offset = binary[0].length;
  const textureInfo = {};
  const mapKeys = ['map', 'normalMap', 'roughnessMap'];
  const frame = json.materials.find(material => material.name === 'Legs and frame');
  if (frame?.pbrMetallicRoughness.metallicFactor === 0) mapKeys.push('timber');
  const images = await Promise.all(mapKeys.map(key => readFile(join(process.cwd(), 'public',
    key === 'timber' ? 'materials/timber.jpg' : materialMapUrl(finish.id, key)))));

  json.samplers = [{ wrapS: 10497, wrapT: 10497, magFilter: 9729, minFilter: 9987 }];
  json.images = [];
  json.textures = [];
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), 'KHR_texture_transform'])];

  for (const [index, map] of mapKeys.entries()) {
    const image = images[index];
    const padded = Buffer.alloc(align4(image.length));
    image.copy(padded);
    const bufferView = json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: image.length }) - 1;
    binary.push(padded);
    offset += padded.length;
    json.images.push({ bufferView, mimeType: 'image/jpeg' });
    json.textures.push({ source: index, sampler: 0 });
    textureInfo[map] = { index, extensions: { KHR_texture_transform: { scale: [textureRepeat, textureRepeat] } } };
  }

  if (textureInfo.timber) frame.pbrMetallicRoughness.baseColorTexture = { index: textureInfo.timber.index };
  for (const material of json.materials.filter(({ name }) => materialNames.has(name))) {
    material.pbrMetallicRoughness.baseColorTexture = textureInfo.map;
    material.pbrMetallicRoughness.metallicRoughnessTexture = textureInfo.roughnessMap;
    material.normalTexture = { ...textureInfo.normalMap, scale: finish.normal };
  }
  json.buffers[0].byteLength = offset;
  const jsonChunk = fileChunk(utf8(JSON.stringify(json)), 0x4e4f534a, 0x20);
  const binChunk = fileChunk(Buffer.concat(binary, offset), 0x004e4942);
  const header = glb.subarray(0, 12);
  header.writeUInt32LE(12 + jsonChunk.length + binChunk.length, 8);
  return Buffer.concat([header, jsonChunk, binChunk]);
}

export async function exportFurniture(config) {
  globalThis.FileReader ??= BlobReader;
  const base = await new GLTFExporter().parseAsync(makeFurniture(config), { binary: true });
  const finish = finishes.find(({ id }) => id === config.finish);
  return embedMaterials(base, finish);
}
