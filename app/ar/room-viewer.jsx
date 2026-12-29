'use client';

import { useEffect, useRef, useState } from 'react';

export default function RoomViewer({ src, name }) {
  const viewer = useRef(null);
  const [error, setError] = useState('');
  const [supported, setSupported] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const element = viewer.current;
    const handleLoad = () => {
      setLoading(false);
      setSupported(element.canActivateAR);
    };
    const handleError = () => {
      setLoading(false);
      setError('The 3D model could not be loaded.');
    };
    const handleArStatus = ({ detail }) => {
      if (detail.status === 'failed') setError('Could not start AR on this device.');
    };

    element.addEventListener('load', handleLoad);
    element.addEventListener('error', handleError);
    if (element.loaded) handleLoad();
    element.addEventListener('ar-status', handleArStatus);
    import('@google/model-viewer').catch(() => {
      if (active) handleError();
    });
    return () => {
      active = false;
      element.removeEventListener('load', handleLoad);
      element.removeEventListener('error', handleError);
      element.removeEventListener('ar-status', handleArStatus);
    };
  }, []);

  return (
    <div className="room-preview">
      <model-viewer ref={viewer} src={src} alt={name} camera-controls=""
        ar="" ar-placement="floor" ar-scale="fixed" ar-modes="webxr scene-viewer quick-look"
        environment-image="/studio_small_09.hdr" shadow-intensity=".85" shadow-softness=".95" touch-action="pan-y"
        camera-orbit="22deg 69deg 108%" interaction-prompt="none">
        <button slot="ar-button" className="button primary ar-launch">Place in room</button>
      </model-viewer>
      {!loading && !error && supported === false && <p className="ar-help">Open this link in Safari on iPhone or Chrome on an AR-compatible Android phone to place the set.</p>}
      {loading && <p className="room-loading" role="status">Loading your sofa</p>}
      {error && <p className="room-error" role="alert">{error}</p>}
    </div>
  );
}
