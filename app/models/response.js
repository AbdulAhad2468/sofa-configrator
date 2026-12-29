import { exportFurniture } from '../../lib/furniture-export.mjs';

export async function modelResponse(config) {
  const bytes = await exportFurniture(config);
  return new Response(bytes, {
    headers: {
      'Content-Type': 'model/gltf-binary',
      'Content-Length': String(bytes.length),
      'Access-Control-Allow-Origin': '*',
      'Content-Disposition': 'inline; filename="' + config.model + '.glb"',
      'Cache-Control': 'public, max-age=600, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
}
