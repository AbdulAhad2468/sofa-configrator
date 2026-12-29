import { assetConfig } from '../../../lib/catalog.mjs';
import { modelResponse } from '../response';

export const runtime = 'nodejs';

export async function GET(request, {params}) {
  const config = assetConfig((await params).file);
  return config ? modelResponse(config) : new Response('Unknown configuration', {status:404});
}
