'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { models } from '../lib/catalog.mjs';
import ProductArt from './product-art';

const filters = [
  { name: 'All seating', matches: () => true },
  { name: '3-seaters', matches: (model) => model.seats === 3 },
  { name: 'Sectionals', matches: (model) => model.profile === 'sectional' },
  { name: 'Compact', matches: (model) => !model.office && model.seats < 3 },
  { name: 'Computer chairs', matches: (model) => model.office },
];

export default function Collection() {
  const [active, setActive] = useState(filters[0]);
  const visible = models.filter(active.matches);

  return (
    <section className="store-container store-collection" id="collection" aria-labelledby="collection-title">
      <div className="collection-heading">
        <h2 id="collection-title">The seating collection</h2>
        <div className="collection-filters" role="group" aria-label="Filter sofas">
          {filters.map((filter) => (
            <button type="button" key={filter.name} onClick={() => setActive(filter)} aria-pressed={active === filter}>
              {filter.name}
            </button>
          ))}
        </div>
      </div>
      <p className="sr-only" role="status">{visible.length} designs</p>
      <div className="product-grid">
        {visible.map((model) => (
          <article key={model.id}>
            <Link className="product-card" href={`/sofas/${model.id}`}>
              <ProductArt model={model} />
              <div className="product-card-heading">
                <h3>{model.name}</h3>
                <ArrowUpRight size={19} aria-hidden="true" />
              </div>
              <p>{model.collection}</p>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
