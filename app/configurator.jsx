'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Box, Camera, Check, Download, Link2, RotateCcw, ScanLine, SlidersHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  colorLabel, colorValue, configQuery, floorDepth, defaultConfig, dimensionKeys, fabrics, finishes,
  getModel, marlowLayouts, optionsFor, legFinishes, legStyles, modelDefaults, parseConfig, seatLayouts,
} from '../lib/catalog.mjs';
import Brand from './brand';
import ThemeToggle from './theme-toggle';

const Preview = dynamic(() => import('./preview'), {
  ssr: false,
  loading: () => <div className="stage-overlay" role="status"><span className="spinner" />Loading 3D studio</div>,
});

const studioDefaults = { hdr:true, reflection:true, fog:false, particles:false, grade:'Neutral' };

function Lighting({value,onChange}) {
  const change = patch => onChange({...value,...patch});
  return <details className="lighting">
    <summary aria-label="Studio lighting and effects"><SlidersHorizontal size={15} /> Effects</summary>
    <div className="lighting-options">
      {Object.entries({hdr:'HDRI lighting',reflection:'Floor reflection',fog:'Volumetric fog',particles:'Dust particles'}).map(([key,label])=>
        <label key={key}>{label}<input type="checkbox" checked={value[key]} onChange={e=>change({[key]:e.target.checked})} /></label>
      )}
      <label>Colour grade
        <select value={value.grade} onChange={e=>change({grade:e.target.value})}>
          {['Neutral','Warm','Cool'].map(name=><option key={name}>{name}</option>)}
        </select>
      </label>
      <button className="text-button" onClick={()=>onChange(studioDefaults)}>Reset effects</button>
    </div>
  </details>;
}

const angles = [
  ['perspective', 'Perspective'],
  ['front', 'Front'],
  ['left', 'Left'],
  ['side', 'Right'],
  ['rear', 'Rear'],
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

function Accessory({ label, enabled, toggle, index }) {
  return (
    <button className="accessory" aria-pressed={enabled} onClick={toggle}>
      <OptionPhoto index={index} />{label}
      {enabled && <Check size={16} />}
    </button>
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
  const [effects,setEffects] = useState(studioDefaults);
  const [spinning, setSpinning] = useState(false);
  const [ready, setReady] = useState(null);
  const [notice, setNotice] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const engine = useRef(null);
  const shareDialog = useRef(null);
  const model = getModel(config.model);
  const options = optionsFor(model);
  const steps = model.office ? ['Upholstery', 'Review'] : ['Layout', 'Upholstery', 'Base', 'Review'];
  const [stepIndex, setStepIndex] = useState(0);
  const step = steps[stepIndex] ?? steps[0];
  const seats = config.modules ?? model.seats;
  const fabric = finishes.find(item => item.id === config.finish).name;
  const base = legFinishes.find(item => item.id === config.legFinish).name;
  const footprint = floorDepth(config);
  const isReady = ready === model.id;
  const dimensions = dimensionKeys.map((key) => config[key]).join(' × ');

  useEffect(() => {
    const restore = () => {
      setStepIndex(0);
      setConfig(parseConfig(new URLSearchParams(window.location.search)));
    };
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
      next.pillowColor = value;
      next.ottomanColor = value;
    }
    if (field === 'legs') {
      const available = options.finishes(value);
      if (!available.some(({ id }) => id === next.legFinish)) next.legFinish = available[0].id;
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
      `Seats: ${seats}`,
      `Width × height × depth: ${dimensions} cm`,
      config.ottoman && 'Overall depth with ottoman: ' + footprint + ' cm',
      `Upholstery: ${colorLabel(config.color)}`,
      `Fabric: ${nameOf(finishes, config.finish)}`,
      !model.office && `Seat cushions: ${nameOf(seatLayouts, config.layout)}`,
      !model.office && `Legs: ${nameOf(legStyles, config.legs)} · ${nameOf(legFinishes, config.legFinish)}`,
      model.office && 'Caster frame · ' + nameOf(legFinishes, config.legFinish),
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
            <Preview effects={effects} config={config} angle={angle} spinning={spinning}
              revision={revision} engine={engine} onReady={setReady} />
            <div className="stage-header">
              <span className="preview-label"><Box size={15} strokeWidth={1.6} />{config.width} × {footprint} cm · W × D</span>
              <Lighting value={effects} onChange={setEffects} />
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
            <span>{seats} {seats === 1 ? 'seat' : 'seats'}</span>
          </div>
        </section>

        <aside className="panel" aria-label="Sofa configuration">
          <div className="panel-heading">
            <h1>{model.name}</h1>
            <button className="text-button" onClick={() => {
              setStepIndex(0);
              setEffects(studioDefaults);
              setSelection(modelDefaults(model));
              setView('perspective');
              setNotice('Configuration reset.');
            }}>Reset</button>
          </div>
          <p className="standard">Standard size · {dimensions} cm (W × H × D)</p>
          {model.office && <p className="standard">Black swivel frame · Five-star caster base</p>}
          <nav className="studio-steps" aria-label="Configuration steps">
            {steps.map((label, i) => <button key={label} aria-current={step === label ? 'step' : undefined}
              onClick={() => setStepIndex(i)}><span>0{i + 1}</span>{label}</button>)}
          </nav>
          {step === 'Layout' && <>
            {model.id === 'marlow' && <fieldset className="module-picker">
              <legend>Seat modules <span>{config.width} cm wide</span></legend>
              {marlowLayouts.map(item => <button key={item.seats} aria-pressed={item.seats === seats}
                onClick={() => {
                  const params = new URLSearchParams(configQuery(config));
                  params.set('modules', String(item.seats));
                  setSelection(parseConfig(params));
                }}>
                <span className="module-plan" aria-hidden="true">{Array.from({ length: item.seats }, (_, i) => <i key={i} />)}</span>
                {item.seats} seats <small>{item.width} cm</small>
              </button>)}
            </fieldset>}
            {model.profile === 'sectional' && <fieldset className="chaise">
              <legend>Chaise side</legend>
              <div className="choice-options">{chaiseOptions.map(({ id, name }) =>
                <button key={id} aria-pressed={config.chaise === id} onClick={() => select('chaise', id)}>{name}</button>)}</div>
            </fieldset>}
            <h2 className="studio-subtitle">Matching accessories</h2>
            <section className="section accessories">
            {options.ottoman && <Accessory label="Ottoman" index={4} enabled={config.ottoman}
              toggle={() => select('ottoman', !config.ottoman)} />}
            {options.pillows && <Accessory label="Pillows" index={5} enabled={config.pillows}
              toggle={() => select('pillows', !config.pillows)} />}
          </section></>}
          {step === 'Upholstery' && <section className="section">
            <Swatches label={finishes.find(({ id }) => id === config.finish).name} value={config.color}
              finish={config.finish} onChange={(id) => select('color', id)} />

            <div className="fabric-detail" style={{backgroundColor: colorValue(config.color),
              backgroundImage: 'url(/materials/' + config.finish + '-color.jpg)'}} />
            <p className="standard">{fabric} · {colorLabel(config.color)}</p>
          </section>}
          {step === 'Base' && <section className="section">
            {options.legs.length > 1 && <fieldset>
              <legend>Leg style</legend>
              <div className="physical-options">{options.legs.map(({ id, name }) =>
                <button key={id} aria-pressed={config.legs === id} onClick={() => select('legs', id)}>
                  <OptionPhoto index={legStyles.findIndex(style => style.id === id)} />{name}
                </button>)}</div>
            </fieldset>}
            <fieldset className="leg-colours">
              <legend>{model.profile === 'timber' ? 'Timber finish' : 'Leg finish'}</legend>
              <div className="physical-options">{options.finishes(config.legs).map(({ id, name, color, metalness }) =>
                <button key={id} aria-pressed={config.legFinish === id} onClick={() => select('legFinish', id)}>
                  <span className="finish-sample" style={{ backgroundColor: color,
                    backgroundImage: metalness === 0 ? 'url(/materials/timber.jpg)' : 'linear-gradient(125deg,#0004, #fff5 39%, transparent 75%)' }} />{name}
                </button>)}</div>
            </fieldset>
          </section>}
          {step === 'Review' && <dl className="studio-review">
            <dt>Seating</dt><dd>{seats} {seats === 1 ? 'seat' : 'seats'}</dd>
            <dt>Upholstery</dt><dd>{fabric} · {colorLabel(config.color)}</dd>
            <dt>Base</dt><dd>{model.office ? 'Caster' : legStyles.find(item => item.id === config.legs).name} · {base}</dd>
            {model.profile === 'sectional' && <><dt>Chaise</dt><dd>{config.chaise}</dd></>}
            {!model.office && <><dt>Accessories</dt><dd>{[config.ottoman && 'Ottoman', config.pillows && 'Pillows'].filter(Boolean).join(' + ') || 'None'}</dd></>}
            <dt>Floor space</dt><dd>{config.width} × {footprint} cm</dd>
          </dl>}
          <div className="step-controls">
            {stepIndex > 0 && <button className="button secondary" onClick={() => setStepIndex(stepIndex - 1)}>Back</button>}
            {step !== 'Review' && <button className="button primary" onClick={() => setStepIndex(stepIndex + 1)}>Next · {steps[stepIndex + 1]} →</button>}
          </div>
          <div className="actions">
            <Link className={step === 'Review' ? 'button primary' : 'button secondary'} href={`/ar?${configQuery(config)}`}><ScanLine size={18} /> View at home</Link>
            {step === 'Review' && <button className="button secondary" onClick={saveSpec}><Download size={17} /> Download configuration</button>}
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
