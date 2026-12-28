import { parseConfig } from '../../../lib/catalog.mjs';
import { exportFurniture } from '../../../lib/furniture-export.mjs';

export const runtime = 'nodejs';

export async function GET(request) {
  const config = parseConfig(new URL(request.url).searchParams);
  const bytes = await exportFurniture(config);
  return new Response(bytes, {
    headers: {
      'Content-Type': 'model/gltf-binary',
      'Content-Disposition': `inline; filename="${config.model}.glb"`,
      'Cache-Control': 'public, max-age=600, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
}
