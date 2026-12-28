import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Color } from 'three';
import { colorValue, legFinishes, studioFile } from './catalog.mjs';

// Edit the GLB scene graph and material factors without re-encoding the model.
export async function exportFurniture(config) {
  const base = await readFile(join(process.cwd(), 'public', 'seating', studioFile(config)));
  const end = 20 + base.readUInt32LE(12);
  const json = JSON.parse(base.toString('utf8',20,end));
  for (const node of json.nodes) {
    if (!node.extras?.optional) continue;
    for (const index of node.extras.optional) {
      const name = json.nodes[index].name;
      if ((name === 'Pillows' && config.pillows) || (name === 'Ottoman' && config.ottoman)) {
        node.children.push(index);
      }
    }
    delete node.extras.optional;
  }
  const finish = legFinishes.find(item=>item.id===config.legFinish);
  for (const material of json.materials) {
    const pbr = material.pbrMetallicRoughness;
    if (material.name === 'Legs and frame') {
      pbr.baseColorFactor = [...new Color(finish.color).toArray(),1];
      pbr.metallicFactor = config.legs==='metal' ? Math.max(.58,finish.metalness) : finish.metalness;
      if (finish.metalness) delete pbr.baseColorTexture;
    }
    if (material.name === 'Upholstery' || material.name === 'Piping') {
      const color = new Color(colorValue(config.color));
      if (material.name==='Piping') color.multiplyScalar(.69);
      pbr.baseColorFactor = [...color.toArray(),1];
    }
  }
  const encoded = Buffer.from(JSON.stringify(json));
  const length = (encoded.length+3)&~3;
  const result = Buffer.alloc(20+length+base.length-end,32);
  base.copy(result,0,0,20);
  result.writeUInt32LE(result.length,8);
  result.writeUInt32LE(length,12);
  encoded.copy(result,20);
  base.copy(result,20+length,end);
  return result;
}
