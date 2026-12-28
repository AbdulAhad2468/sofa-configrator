import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { makeFurniture } from './furniture.mjs';

// Three's binary exporter uses FileReader for Blob data, including in Node.js.
class BlobReader {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
}

export function exportFurniture(config) {
  globalThis.FileReader ??= BlobReader;
  return new GLTFExporter().parseAsync(makeFurniture(config), { binary: true });
}
