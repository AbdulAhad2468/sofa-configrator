'use client';

import { useEffect, useRef, useState } from 'react';

export default function RoomViewer({ src, name }) {
  const viewer = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const element = viewer.current;
    const handleError = () => setError('The 3D model could not be loaded.');
    const handleArStatus = ({ detail }) => {
      if (detail.status === 'failed') setError('Could not start AR on this device.');
    };

    element.addEventListener('error', handleError);
    element.addEventListener('ar-status', handleArStatus);
    import('@google/model-viewer').catch(() => {
      if (active) handleError();
    });
    return () => {
      active = false;
      element.removeEventListener('error', handleError);
      element.removeEventListener('ar-status', handleArStatus);
    };
  }, []);

  return (
    <div className="room-preview">
      <model-viewer ref={viewer} src={src} alt={name} camera-controls=""
        ar="" ar-scale="fixed" ar-modes="webxr scene-viewer quick-look" shadow-intensity=".75" touch-action="pan-y">
        <button slot="ar-button" className="button primary ar-launch">Place in room</button>
      </model-viewer>
      {error && <p className="room-error" role="alert">{error}</p>}
    </div>
  );
}
