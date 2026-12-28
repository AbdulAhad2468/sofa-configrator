'use client';

import { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../lib/catalog.mjs';
import { createStudio, disposeObject, loader } from './studio';

export default function Preview({ model, config, angle, spinning, revision, engine, onReady }) {
  const container = useRef(null);
  const currentConfig = useRef(config);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function contextLost(event) {
      event.preventDefault();
      setError('The 3D preview lost its graphics context.');
      setLoading(false);
      onReady(null);
    }

    try {
      engine.current = createStudio(container.current, contextLost);
    } catch {
      setError('The 3D preview needs WebGL to run on this device.');
      setLoading(false);
    }

    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [attempt, engine, onReady]);

  useEffect(() => {
    currentConfig.current = config;
    engine.current?.apply(config);
  }, [attempt, config, engine]);

  useEffect(() => {
    const studio = engine.current;
    if (!studio) return;
    let active = true;
    onReady(null);
    setLoading(true);
    setError('');
    studio.clearModel();

    loader.loadAsync(assetUrl(model)).then(({ scene }) => {
      if (!active) {
        disposeObject(scene);
        return;
      }
      studio.setModel(scene, model);
      studio.apply(currentConfig.current, true);
      setLoading(false);
      onReady(model.id);
    }).catch(() => {
      if (!active) return;
      setLoading(false);
      setError('This sofa could not be loaded.');
    });

    return () => { active = false; };
  }, [attempt, model, engine, onReady]);

  useEffect(() => { engine.current?.fit(angle); }, [angle, attempt, revision, engine]);
  useEffect(() => { engine.current?.rotate(spinning); }, [spinning, attempt, engine]);

  return (
    <div className="preview" aria-busy={loading}>
      <div className="canvas" ref={container} />
      {loading && <div className="stage-overlay" role="status"><span className="spinner" />Loading 3D model</div>}
      {error && <div className="stage-overlay" role="alert">
        <span>{error}</span>
        <button className="button secondary" onClick={() => { setError(''); setLoading(true); setAttempt((value) => value + 1); }}>Retry preview</button>
      </div>}
    </div>
  );
}
