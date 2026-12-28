'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Box, Camera, Check, Download, Link2, RotateCcw, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  chairOptions, panels, colorLabel, colorValue, configQuery, defaultConfig, dimensionKeys, fabrics, finishes,
  getModel, legFinishes, legStyles, modelDefaults, parseConfig, seatLayouts,
} from '../lib/catalog.mjs';
import Brand from './brand';
import ThemeToggle from './theme-toggle';

const Preview = dynamic(() => import('./preview'), {
  ssr: false,
  loading: () => <div className="stage-overlay" role="status"><span className="spinner" />Loading 3D studio</div>,
});

const angles = [
  ['perspective', 'Perspective'],
  ['front', 'Front'],
  ['side', 'Side'],
  ['top', 'Top'],
];

const chaiseOptions = [{ id: 'left', name: 'Left' }, { id: 'right', name: 'Right' }];

function Swatches({ label, value, finish, onChange }) {
  return <fieldset>
    <legend>{label} <span>{colorLabel(value)}</span></legend>
    <div className="fabric-grid">
      {fabrics.map(({ id, color, name }) => (
        <button key={id} aria-pressed={id === value} aria-label={label + ' ' + name} title={name}
          style={{ backgroundColor: color, backgroundImage: 'url(/materials/' + finish + '-color.jpg)' }}
          onClick={() => onChange(id)}>
          {id === value && <Check size={16} />}
        </button>
      ))}
    </div>
  </fieldset>;
}

function OptionPhoto({ index }) {
  return <span className="option-photo" style={{ backgroundPosition:
    (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%' }} />;
}

function Accessory({ label, enabled, colour, config, toggle, choose, index }) {
  const matching = colour === config.color;
  return <div>
    <button className="accessory" aria-pressed={enabled} onClick={toggle}>
      <OptionPhoto index={index} />{label}
      {enabled && <Check size={16} />}
    </button>
    {enabled && <>
      <div className="choice-options">
        <button aria-pressed={matching} onClick={() => choose(config.color)}>Match</button>
        <button aria-pressed={!matching} onClick={() => choose(config.color === 'ivory' ? 'ink' : 'ivory')}>Contrast</button>
      </div>
      {!matching && <Swatches label={label} value={colour} finish={config.finish} onChange={choose} />}
    </>}
  </div>;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Configurator() {
  const [zone, setZone] = useState('color');
  const [config, setConfig] = useState(defaultConfig);
  const [angle, setAngle] = useState('perspective');
  const [revision, setRevision] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [ready, setReady] = useState(null);
  const [notice, setNotice] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const engine = useRef(null);
  const shareDialog = useRef(null);
  const model = getModel(config.model);
  const isReady = ready === model.id;
  const dimensions = dimensionKeys.map((key) => config[key]).join(' × ');

  useEffect(() => {
    const restore = () => setConfig(parseConfig(new URLSearchParams(window.location.search)));
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  function setSelection(next) {
    const url = new URL(window.location.href);
    url.search = configQuery(next);
    window.history.replaceState(null, '', url);
    setConfig(next);
    setNotice('');
  }

  function select(field, value) {
    const next = { ...config, [field]: value };
    if (field === 'color') {
      for (const key of Object.keys(panels)) next[key] = value;
      for (const key of ['pillowColor', 'ottomanColor']) {
        if (config[key] === config.color) next[key] = value;
      }
    }
    setSelection(next);
  }

  function setView(view) {
    setSpinning(false);
    setAngle(view);
    setRevision((value) => value + 1);
  }

  function configurationUrl() {
    const url = new URL('/studio', window.location.origin);
    url.search = configQuery(config);
    return url.href;
  }

  async function share() {
    const url = configurationUrl();
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Configuration link copied.');
    } catch {
      setShareUrl(url);
      shareDialog.current.showModal();
    }
  }

  async function saveImage() {
    try {
      const blob = await engine.current?.snapshot();
      if (!blob) throw new Error('No image was produced.');
      download(blob, `${model.id}.png`);
      setNotice('Preview image downloaded.');
    } catch {
      setNotice('Could not download the preview image.');
    }
  }

  function saveSpec() {
    const nameOf = (options, value) => options.find(({ id }) => id === value).name;
    const details = [
      'Grid & Logic seating configuration',
      model.name,
      model.collection,
      `Seats: ${model.seats}`,
      `Width × height × depth: ${dimensions} cm`,
      `Upholstery: ${colorLabel(config.color)}`,
      `Fabric: ${nameOf(finishes, config.finish)}`,
      !model.office && `Seat cushions: ${nameOf(seatLayouts, config.layout)}`,
      !model.office && `Legs: ${nameOf(legStyles, config.legs)} · ${nameOf(legFinishes, config.legFinish)}`,
      ...Object.entries(panels).map(([key, label]) => label + ' · ' + colorLabel(config[key])),
      ...(model.office ? Object.keys(chairOptions).map(key => key + ' · ' + config[key]) : []),
      model.office && 'Frame · ' + nameOf(legFinishes, config.legFinish),
      model.profile === 'sectional' && `Chaise: ${nameOf(chaiseOptions, config.chaise)}`,
      `Throw pillows: ${config.pillows ? colorLabel(config.pillowColor) : 'None'}`,
      `Ottoman: ${config.ottoman ? colorLabel(config.ottomanColor) : 'None'}`,
      '',
      configurationUrl(),
    ].filter((line) => line !== false).join('\n');
    download(new Blob([details], { type: 'text/plain;charset=utf-8' }), `${model.id}-configuration.txt`);
    setNotice('Configuration details downloaded.');
  }

  return (
    <main className="shell">
      <header className="masthead">
        <Brand />
        <Link href="/#collection">Collection</Link>
        <div className="masthead-actions">
          <ThemeToggle />
          <button className="button secondary share" onClick={share}><Link2 size={16} /> Share<span> configuration</span></button>
        </div>
      </header>

      <div className="workspace">
        <section className="studio" aria-label="Sofa preview">
          <div className="stage">
            <Preview config={config} angle={angle} spinning={spinning}
              revision={revision} engine={engine} onReady={setReady} />
            <div className="stage-header">
              <span className="preview-label"><Box size={15} strokeWidth={1.6} /> 3D preview</span>
              <button className="icon-button" onClick={saveImage} disabled={!isReady} aria-label="Download PNG" title="Download PNG"><Camera size={18} /></button>
            </div>
            <div className="stage-footer">
              <p className="stage-hint">Drag to orbit <span>·</span> Scroll or pinch to zoom</p>
              <div className="view-bar" role="group" aria-label="Camera views">
                {angles.map(([id, label]) => (
                  <button key={id} onClick={() => setView(id)} disabled={!isReady}
                    aria-pressed={angle === id && !spinning}>{label}</button>
                ))}
                <button className="rotate" onClick={() => setSpinning(!spinning)} disabled={!isReady}
                  aria-pressed={spinning} title="Auto-rotate" aria-label="Auto-rotate"><RotateCcw size={16} /></button>
              </div>
            </div>
          </div>
          <div className="studio-caption">
            <span>{model.collection}</span>
            <span>{model.seats} {model.seats === 1 ? 'seat' : 'seats'}</span>
          </div>
        </section>

        <aside className="panel" aria-label="Sofa configuration">
          <div className="panel-heading">
            <h1>{model.name}</h1>
            <button className="text-button" onClick={() => {
              setZone('color');
              setSelection(modelDefaults(model));
              setView('perspective');
              setNotice('Configuration reset.');
            }}>Reset</button>
          </div>
          <p className="standard">Standard size · {dimensions} cm (W × H × D)</p>
          {!model.office && <section className="section accessories">
            <Accessory label="Ottoman" index={4} enabled={config.ottoman} colour={config.ottomanColor} config={config}
              toggle={() => select('ottoman', !config.ottoman)} choose={(id) => select('ottomanColor', id)} />
            <Accessory label="Pillows" index={5} enabled={config.pillows} colour={config.pillowColor} config={config}
              toggle={() => select('pillows', !config.pillows)} choose={(id) => select('pillowColor', id)} />
          </section>}
          <section className="section">
            <fieldset className="panel-zones">
              <legend>Upholstery</legend>
              <div className="choice-options">
                {Object.entries({ color: 'All', ...panels }).map(([key, label]) =>
                  <button key={key} aria-pressed={zone === key} onClick={() => setZone(key)}>{label}</button>)}
              </div>
            </fieldset>
            <Swatches label={finishes.find(({ id }) => id === config.finish).name} value={config[zone]}
              finish={config.finish} onChange={(id) => select(zone, id)} />
            {zone !== 'color' && config[zone] !== config.color &&
              <button className="text-button" onClick={() => select(zone, config.color)}>Match main colour</button>}
            {model.profile === 'sectional' && <fieldset className="chaise">
              <legend>Chaise side</legend>
              <div className="choice-options">{chaiseOptions.map(({ id, name }) =>
                <button key={id} aria-pressed={config.chaise === id} onClick={() => select('chaise', id)}>{name}</button>)}</div>
            </fieldset>}
          </section>
          <section className="section">
            {model.office && Object.entries(chairOptions).map(([key, values]) =>
              <fieldset key={key} className="chair-choice">
                <legend>{{ headrest: 'Headrest', arms: 'Armrests', lumbar: 'Lumbar support', base: 'Base' }[key]}</legend>
                <div className="choice-options">
                  {values.map(value => <button key={value} aria-pressed={config[key] === value}
                    onClick={() => select(key, value)}>{value}</button>)}
                </div>
              </fieldset>)}
            {!model.office && <fieldset>
              <legend>Leg style</legend>
              <div className="physical-options">{legStyles.map(({ id, name }, index) =>
                <button key={id} aria-pressed={config.legs === id} onClick={() => select('legs', id)}>
                  <OptionPhoto index={index} />{name}
                </button>)}</div>
            </fieldset>}
            <fieldset className="leg-colours">
              <legend>{model.office ? 'Frame finish' : 'Leg finish'}</legend>
              <div className="physical-options">{legFinishes.map(({ id, name, color }) =>
                <button key={id} aria-pressed={config.legFinish === id} onClick={() => select('legFinish', id)}>
                  <span style={{ backgroundColor: color }} />{name}
                </button>)}</div>
            </fieldset>
          </section>
          <div className="actions">
            <Link className="button primary" href={`/ar?${configQuery(config)}`}><ScanLine size={18} /> View at home</Link>
            <button className="button secondary" onClick={saveSpec}><Download size={17} /> Download configuration</button>
          </div>
          <p className="notice" role="status">{notice}</p>
        </aside>
      </div>

      <dialog ref={shareDialog} className="share-dialog" aria-labelledby="share-title">
        <form method="dialog">
          <h2 id="share-title">Share configuration</h2>
          <label htmlFor="share-url">Configuration link</label>
          <input id="share-url" value={shareUrl} readOnly onFocus={(event) => event.target.select()} />
          <button className="button primary">Done</button>
        </form>
      </dialog>
    </main>
  );
}
