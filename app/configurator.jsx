'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Box, Camera, Check, ChevronDown, Download, Link2, RotateCcw, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  colorLabel, colorValue, configQuery, defaultConfig, dimensionKeys, dimensionRange, fabrics, finishes,
  getModel, legFinishes, legStyles, modelDefaults, models, parseConfig, seatLayouts,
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

function Swatches({ label, value, onChange }) {
  return (
    <fieldset className="swatches">
      <legend>{label} <span>{colorLabel(value)}</span></legend>
      <div className="swatch-list">
        {fabrics.map(({ id, color, name }) => (
          <button key={id} type="button" className="swatch" aria-pressed={id === value}
            aria-label={`${label}: ${name}`} title={name} style={{ '--swatch': color }}
            onClick={() => onChange(id)}>
            {id === value && <Check size={13} strokeWidth={2.5} />}
          </button>
        ))}
      </div>
      <label className="custom-colour">
        <input type="color" aria-label={`Custom ${label.toLowerCase()}`} value={colorValue(value)}
          onChange={(event) => onChange(event.target.value)} />
        Custom colour
      </label>
    </fieldset>
  );
}

function Choices({ label, options, value, onChange }) {
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      <div className="choice-options">
        {options.map(({ id, name, color }) => (
          <button key={id} type="button" onClick={() => onChange(id)} aria-pressed={value === id}>
            {color && <i style={{ '--choice-color': color }} />}{name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({ label, value, onChange }) {
  return (
    <label className="toggle">
      {label}
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" />
    </label>
  );
}

function Section({ label, initialOpen, children }) {
  return (
    <details className="section accordion" open={initialOpen || undefined}>
      <summary>{label}<ChevronDown size={17} aria-hidden="true" /></summary>
      <div className="accordion-body">{children}</div>
    </details>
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
    setSelection({ ...config, [field]: value });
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
      'Grid & Logic sofa configuration',
      model.name,
      model.collection,
      `Seats: ${model.seats}`,
      `Width × height × depth: ${dimensions} cm`,
      `Upholstery: ${colorLabel(config.color)}`,
      `Fabric: ${nameOf(finishes, config.finish)}`,
      `Seat cushions: ${nameOf(seatLayouts, config.layout)}`,
      `Legs: ${nameOf(legStyles, config.legs)} · ${nameOf(legFinishes, config.legFinish)}`,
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
        <span className="masthead-label">Sofa configurator</span>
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
            <span>{model.seats} {model.seats === 1 ? 'seat' : 'seats'}<i />{dimensions} cm <span className="dimension-label">(W × H × D)</span></span>
          </div>
        </section>

        <aside className="panel" aria-label="Sofa configuration">
          <div className="panel-heading">
            <h1>{model.name}</h1>
            <button className="text-button" onClick={() => {
              setSelection(modelDefaults(model));
              setView('perspective');
              setNotice('Configuration reset.');
            }}>Reset</button>
          </div>
          <div className="section model-section">
            <label htmlFor="sofa-model">Sofa model</label>
            <div className="select-wrap">
              <select id="sofa-model" value={config.model} onChange={(event) => setSelection(modelDefaults(getModel(event.target.value)))}>
                {models.map(({ id, name, collection }) => <option key={id} value={id}>{name} · {collection}</option>)}
              </select>
              <ChevronDown size={17} aria-hidden="true" />
            </div>
          </div>

          <Section label="Upholstery" initialOpen>
            <Swatches label="Sofa colour" value={config.color} onChange={(id) => select('color', id)} />
            <Choices label="Fabric" options={finishes} value={config.finish} onChange={(id) => select('finish', id)} />
          </Section>

          <Section label="Dimensions & seating">
            {dimensionKeys.map((key) => (
              <label className="dimension-control" key={key}>
                <span>{key}</span>
                <output>{config[key]} cm</output>
                <input type="range" aria-label={key[0].toUpperCase() + key.slice(1)} {...dimensionRange(model, key)}
                  step="1" value={config[key]} onChange={(event) => select(key, Number(event.target.value))} />
              </label>
            ))}
            {model.seats > 1 && <Choices label="Seat cushions" options={model.seats > 2 ? seatLayouts : seatLayouts.filter(({ id }) => id !== 'split')}
              value={config.layout} onChange={(id) => select('layout', id)} />}
            {model.profile === 'sectional' && <Choices label="Chaise side" options={chaiseOptions}
              value={config.chaise} onChange={(id) => select('chaise', id)} />}
          </Section>

          <Section label="Legs & frame">
            <Choices label="Leg style" options={legStyles} value={config.legs} onChange={(id) => select('legs', id)} />
            <Choices label="Finish" options={legFinishes} value={config.legFinish} onChange={(id) => select('legFinish', id)} />
          </Section>

          <Section label="Accessories">
            <Toggle label="Add throw pillows" value={config.pillows} onChange={(value) => select('pillows', value)} />
            {config.pillows && <Swatches label="Pillow colour" value={config.pillowColor} onChange={(id) => select('pillowColor', id)} />}
            <Toggle label="Add ottoman" value={config.ottoman} onChange={(value) => select('ottoman', value)} />
            {config.ottoman && <Swatches label="Ottoman colour" value={config.ottomanColor} onChange={(id) => select('ottomanColor', id)} />}
          </Section>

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
