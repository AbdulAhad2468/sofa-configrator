import { parseConfig } from '../../../lib/catalog.mjs';
import { modelResponse } from '../response';

export const runtime = 'nodejs';

export async function GET(request) {
  const config = parseConfig(new URL(request.url).searchParams);
  return modelResponse(config);
}
