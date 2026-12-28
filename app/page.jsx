import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { finishes } from '../lib/catalog.mjs';
import Collection from './collection';
import { StoreFooter, StoreHeader } from './storefront-chrome';
import './storefront.css';

const materialColors = { woven: '#b39976', velvet: '#9d604f', boucle: '#d9cbb1', leather: '#8e4b2e' };

export default function Home() {
  return (
    <div className="storefront">
      <StoreHeader />
      <main>
        <section className="store-container store-hero" aria-labelledby="store-title">
          <div className="store-hero-copy">
            <h1 id="store-title">A sofa that fits your life.</h1>
            <p>Explore sofas and desk chairs, then choose the upholstery and finishing touches.</p>
            <a className="store-button" href="#collection">Explore collection <ArrowDown size={16} aria-hidden="true" /></a>
          </div>
          <Link className="store-hero-image" href="/sofas/marlow" aria-label="Explore the Marlow sofa">
            <Image src="/collection/marlow-hero.webp" alt="Oat bouclé Marlow sofa in a sunlit, pale limestone room"
              fill preload sizes="(max-width: 760px) 100vw, 65vw" />
            <span>Marlow in oat bouclé <ArrowUpRight size={14} aria-hidden="true" /></span>
          </Link>
        </section>

        <Collection />

        <section className="store-materials" id="materials" aria-labelledby="materials-title">
          <div className="store-container">
            <div className="store-material-intro">
              <h2 id="materials-title">Choose your upholstery</h2>
              <p>Compare textures, try colours and see the material on your sofa as you design it.</p>
            </div>
            <div className="store-material-list">
              {finishes.map(({ id, name }) => (
                <Link href={`/studio?model=${({ woven: 'ellis', velvet: 'celine', boucle: 'marlow', leather: 'briar' })[id]}&finish=${id}`} key={id}>
                  <div className="store-material-sample" style={{
                    backgroundColor: materialColors[id],
                    backgroundImage: `url('/materials/${id}-color.jpg')`,
                  }} />
                  <span>{name} <ArrowUpRight size={15} aria-hidden="true" /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="store-container store-enquiry">
          <div>
            <h2>Have a design in mind?</h2>
            <p>Send us your dimensions, preferred upholstery or a link to your configuration.</p>
          </div>
          <a className="store-button" href="mailto:info@gridandlogic.com?subject=Custom%20sofa%20enquiry">Request a quote <ArrowUpRight size={16} aria-hidden="true" /></a>
        </section>
      </main>
      <StoreFooter />
    </div>
  );
}
