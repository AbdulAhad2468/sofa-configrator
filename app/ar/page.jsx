import Link from 'next/link';
import Brand from '../brand';
import ThemeToggle from '../theme-toggle';
import { assetUrl, configQuery, dimensionKeys, floorDepth, colorLabel, getModel, parseConfig } from '../../lib/catalog.mjs';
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
          <Link className="button secondary" href={`/studio?${configQuery(config)}`}>Back to studio</Link>
        </div>
      </header>
      <section className="room-content">
        <h1>{model.name}</h1>
        <p>Place your configured seating on the floor at its selected size with a compatible phone.</p>
        <dl className="room-dimensions" aria-label="Space required">
          {dimensionKeys.map((key) => <div key={key}><dt>{key==='depth' && config.ottoman ? 'Total depth' : key}</dt><dd>{key==='depth' ? floorDepth(config) : config[key]} cm</dd></div>)}
        </dl>
        {!model.office && <div className="room-options">
          <span>Matching {colorLabel(config.color)} accessories</span>
          {['pillows','ottoman'].map(key => <Link key={key} scroll={false}
            className={'button ' + (config[key] ? 'primary' : 'secondary')}
            href={'/ar?' + configQuery({...config,[key]:!config[key]})}
            aria-label={(config[key] ? 'Remove ' : 'Add ') + key}>
            {config[key] ? '✓ ' : '+ '}{key==='pillows' ? 'Cushions' : 'Ottoman'}
          </Link>)}
        </div>}
        <RoomViewer key={src} src={src} name={model.name} />
        <a className="button secondary room-download" href={src} download={`${model.id}.glb`}>Download 3D model</a>
      </section>
    </main>
  );
}
