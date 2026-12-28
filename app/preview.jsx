'use client';

import { useEffect, useRef, useState } from 'react';
import { createStudio } from './studio';

export default function Preview({ config, angle, spinning, revision, engine, onReady }) {
  const container = useRef(null);
  const [attempt, setAttempt] = useState(0);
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
    try {
      if (engine.current?.apply(config)) {
        setError('');
        onReady(config.model);
      }
    } catch {
      setError('This sofa could not be rendered.');
      onReady(null);
    }
  }, [attempt, config, engine, onReady]);

  useEffect(() => { engine.current?.fit(angle); }, [angle, attempt, revision, engine]);
  useEffect(() => { engine.current?.rotate(spinning); }, [spinning, attempt, engine]);

  return (
    <div className="preview">
      <div className="canvas" ref={container} />
      {error && <div className="stage-overlay" role="alert">
        <span>{error}</span>
        <button className="button secondary" onClick={() => { setError(''); setAttempt((value) => value + 1); }}>Retry preview</button>
      </div>}
    </div>
  );
}
