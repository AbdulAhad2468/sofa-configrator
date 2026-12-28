'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Box, Camera, Check, ChevronDown, Download, Link2, RotateCcw, ScanLine, Sofa } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { configQuery, defaultConfig, fabrics, finishes, getModel, models, parseConfig } from '../lib/catalog.mjs';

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

function Swatches({ label, value, onChange }) {
  return (
    <fieldset className="swatches">
      <legend>{label} <span>{fabrics.find(({ id }) => id === value).name}</span></legend>
      <div className="swatch-list">
        {fabrics.map(({ id, color, name }) => (
          <button key={id} type="button" className="swatch" aria-pressed={id === value}
            aria-label={`${label}: ${name}`} title={name} style={{ '--swatch': color }}
            onClick={() => onChange(id)}>
            {id === value && <Check size={13} strokeWidth={2.5} />}
          </button>
        ))}
      </div>
    </fieldset>
  );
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
  const dimensions = model.size?.map((value) => Math.round(value * 100)).join(' × ');

  useEffect(() => {
    const updateFromUrl = () => setConfig(parseConfig(new URLSearchParams(window.location.search)));
    updateFromUrl();
    window.addEventListener('popstate', updateFromUrl);
    return () => window.removeEventListener('popstate', updateFromUrl);
  }, []);

  function select(field, value) {
    setConfig((current) => ({ ...current, [field]: value }));
    setNotice('');
  }

  function setView(view) {
    setSpinning(false);
    setAngle(view);
    setRevision((value) => value + 1);
  }

  function configurationUrl() {
    const url = new URL('/', window.location.origin);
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
    const details = [
      'Pentatonic sofa configuration',
      model.name,
      model.collection,
      `Seats: ${model.seats}`,
      dimensions && `Width × height × depth: ${dimensions} cm`,
      `Upholstery: ${fabrics.find(({ id }) => id === config.color).name}`,
      `Finish: ${finishes.find(({ id }) => id === config.finish).name}`,
      `Ottoman: ${config.ottoman ? fabrics.find(({ id }) => id === config.ottomanColor).name : 'None'}`,
      '',
      configurationUrl(),
    ].filter((line) => line !== undefined).join('\n');
    download(new Blob([details], { type: 'text/plain;charset=utf-8' }), `${model.id}-configuration.txt`);
    setNotice('Configuration details downloaded.');
  }

  return (
    <main className="shell">
      <header className="masthead">
        <div className="wordmark"><Sofa size={24} strokeWidth={1.5} /> <span>Pentatonic</span></div>
        <span className="masthead-label">Sofa configurator</span>
        <button className="button secondary share" onClick={share}><Link2 size={16} /> Share<span> configuration</span></button>
      </header>

      <div className="workspace">
        <section className="studio" aria-label="Sofa preview">
          <div className="stage">
            <Preview model={model} config={config} angle={angle} spinning={spinning}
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
            <span>{model.seats} {model.seats === 1 ? 'seat' : 'seats'}{dimensions && <><i />{dimensions} cm <span className="dimension-label">(W × H × D)</span></>}</span>
          </div>
        </section>

        <aside className="panel" aria-label="Sofa configuration">
          <div className="panel-heading">
            <h1>{model.name}</h1>
            <button className="text-button" onClick={() => { setConfig(defaultConfig); setView('perspective'); setNotice('Configuration reset.'); }}>Reset</button>
          </div>
          <div className="section model-section">
            <label htmlFor="sofa-model">Sofa model</label>
            <div className="select-wrap">
              <select id="sofa-model" value={config.model} onChange={(event) => select('model', event.target.value)}>
                <optgroup label="Original collection">
                  {models.filter(({ file }) => file).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </optgroup>
                <optgroup label="Studio collection">
                  {models.filter(({ profile }) => profile).map(({ id, name, collection }) => (
                    <option key={id} value={id}>{name} · {collection}</option>
                  ))}
                </optgroup>
              </select>
              <ChevronDown size={17} />
            </div>
          </div>
          <div className="section material-section">
            <Swatches label="Upholstery" value={config.color} onChange={(id) => select('color', id)} />
            <fieldset className="finish">
              <legend>Finish</legend>
              <div className="finish-options">
                {finishes.map(({ id, name }) => (
                  <button key={id} onClick={() => select('finish', id)} aria-pressed={config.finish === id}>{name}</button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="section ottoman-section">
            <label className="toggle">
              Add ottoman
              <input type="checkbox" checked={config.ottoman} onChange={(event) => select('ottoman', event.target.checked)} />
              <span aria-hidden="true" />
            </label>
            {config.ottoman && <Swatches label="Ottoman colour" value={config.ottomanColor} onChange={(id) => select('ottomanColor', id)} />}
          </div>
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
