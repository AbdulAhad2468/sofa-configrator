import Link from 'next/link';
import { assetUrl, configQuery, getModel, parseConfig } from '../../lib/catalog.mjs';
import RoomViewer from './room-viewer';

export const metadata = { title: 'View at home | Pentatonic' };

export default async function RoomPage({ searchParams }) {
  const query = await searchParams;
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => typeof value === 'string'));
  const config = parseConfig(params);
  const model = getModel(config.model);

  return (
    <main className="shell room">
      <header className="masthead">
        <Link className="wordmark" href={`/?${configQuery(config)}`}>Pentatonic</Link>
        <Link className="button secondary" href={`/?${configQuery(config)}`}>Back to configuration</Link>
      </header>
      <section className="room-content">
        <h1>{model.name}</h1>
        <p>Use a compatible phone to place the base model in your room.</p>
        <RoomViewer key={model.id} src={assetUrl(model)} name={model.name} />
      </section>
    </main>
  );
}
