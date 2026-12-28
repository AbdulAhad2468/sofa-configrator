import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Brand from './brand';

export function StoreHeader() {
  return (
    <header className="store-header">
      <div className="store-container store-nav">
        <Brand />
        <nav aria-label="Storefront">
          <Link href="/#collection">Collection</Link>
          <Link href="/#materials">Materials</Link>
        </nav>
        <Link className="store-button" href="/studio">Design a sofa <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </header>
  );
}

export function StoreFooter() {
  return (
    <footer className="store-footer">
      <div className="store-container">
        <Brand />
        <nav aria-label="Footer">
          <Link href="/#collection">Collection</Link>
          <Link href="/studio">3D studio</Link>
          <a href="mailto:info@gridandlogic.com?subject=Custom%20sofa%20enquiry">Contact</a>
        </nav>
      </div>
    </footer>
  );
}
