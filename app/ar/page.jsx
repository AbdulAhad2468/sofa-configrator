import Link from 'next/link';
import Brand from '../brand';
import ThemeToggle from '../theme-toggle';
import { assetUrl, configQuery, getModel, parseConfig } from '../../lib/catalog.mjs';
import RoomViewer from './room-viewer';

export const metadata = { title: 'View at home' };

export default async function RoomPage({ searchParams }) {
  const query = await searchParams;
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => typeof value === 'string'));
  const config = parseConfig(params);
  const model = getModel(config.model);
  const src = assetUrl(config);

  return (
    <main className="shell room">
      <header className="masthead">
        <Brand />
        <div className="masthead-actions">
          <ThemeToggle />
          <Link className="button secondary" href={`/?${configQuery(config)}`}>Back to studio</Link>
        </div>
      </header>
      <section className="room-content">
        <h1>{model.name}</h1>
        <p>Place your configured sofa in your room with a compatible phone.</p>
        <RoomViewer key={src} src={src} name={model.name} />
        <a className="button secondary room-download" href={src} download={`${model.id}.glb`}>Download 3D model</a>
      </section>
    </main>
  );
}
