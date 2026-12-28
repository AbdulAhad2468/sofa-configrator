'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sofa-theme') === 'dark';
      document.documentElement.dataset.theme = saved ? 'dark' : 'light';
      setDark(saved);
    } catch {
      // The theme still works for the current page when storage is unavailable.
    }
  }, []);

  function toggle() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try { localStorage.setItem('sofa-theme', theme); } catch {}
  }

  return <button type="button" className="icon-button theme-button" aria-pressed={dark}
    aria-label="Black theme" title={dark ? 'Switch to white theme' : 'Switch to black theme'} onClick={toggle}>
    {dark ? <Sun size={17} /> : <Moon size={17} />}
  </button>;
}
