'use client';

import { useEffect, useRef, useState } from 'react';
import { createStudio } from './studio';

export default function Preview({ config, angle, spinning, effects, revision, engine, onReady }) {
  const container = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    function contextLost(event) {
      event.preventDefault();
      setError('The 3D preview lost its graphics context.');
      onReady(null);
    }

    try {
      engine.current = createStudio(container.current, contextLost);
    } catch {
      setError('The 3D preview needs WebGL to run on this device.');
    }

    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [attempt, engine, onReady]);

  useEffect(() => {
    let active = true;
    if (!engine.current) return;
    onReady(null);
    const timer = setTimeout(() => { if (active) setLoading(true); }, 140);
    engine.current.apply(config).then(applied => {
      if (active && applied) {
        setError('');
        onReady(config.model);
      }
    }).catch(() => {
      if (active) setError('Could not load this model.');
    })
    .finally(() => { clearTimeout(timer); if (active) setLoading(false); });
    return () => { active=false; clearTimeout(timer); };
  }, [attempt, config, engine, onReady]);

  useEffect(() => { engine.current?.effects(effects); }, [effects, attempt, engine]);
  useEffect(() => { engine.current?.fit(angle); }, [angle, attempt, revision, engine]);
  useEffect(() => { engine.current?.rotate(spinning); }, [spinning, attempt, engine]);

  return (
    <div className="preview">
      <div className="canvas" ref={container} />
      {loading && !error && <div className="stage-overlay" role="status"><span className="spinner" />Loading model</div>}
      {error && <div className="stage-overlay" role="alert">
        <span>{error}</span>
        <button className="button secondary" onClick={() => { setError(''); setAttempt((value) => value + 1); }}>Retry preview</button>
      </div>}
    </div>
  );
}
