import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { colorLabel, finishes, modelDefaults, models } from '../../../lib/catalog.mjs';
import ProductArt from '../../product-art';
import { StoreFooter, StoreHeader } from '../../storefront-chrome';
import '../../storefront.css';

export function generateStaticParams() {
  return models.map(({ id }) => ({ slug: id }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const model = models.find(({ id }) => id === slug);
  return model ? { title: `${model.name} sofa`, description: `${model.collection}. Configure yours in the Grid & Logic studio.` } : {};
}

export default async function SofaPage({ params }) {
  const { slug } = await params;
  const model = models.find(({ id }) => id === slug);
  if (!model) notFound();
  const defaults = modelDefaults(model);
  const fabric = finishes.find(({ id }) => id === defaults.finish).name;
  const quoteSubject = encodeURIComponent(`Quote request: ${model.name} sofa`);

  return (
    <div className="storefront">
      <StoreHeader />
      <main className="store-container product-page">
        <Link className="collection-back" href="/#collection"><ArrowLeft size={16} aria-hidden="true" /> All sofas</Link>
        <article className="product-detail">
          <ProductArt model={model} />
          <div className="product-detail-content">
            <h1>{model.name}</h1>
            <p className="product-detail-lead">{model.collection}</p>
            <dl>
              <div><dt>Seating</dt><dd>{model.seats} {model.seats === 1 ? 'seat' : 'seats'}</dd></div>
              <div><dt>Standard size</dt><dd>{model.size.join(' × ')} cm (W × H × D)</dd></div>
              <div><dt>Shown in</dt><dd>{colorLabel(defaults.color)} {fabric.toLowerCase()}</dd></div>
            </dl>
            <p>Change the size, fabric, leg finish and accessories in the 3D studio.</p>
            <div className="product-detail-actions">
              <Link className="store-button" href={`/studio?model=${model.id}`}>Configure {model.name} <ArrowRight size={16} aria-hidden="true" /></Link>
              <a className="store-button store-button-outline" href={`mailto:info@gridandlogic.com?subject=${quoteSubject}`}>Request a quote <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            <p className="product-visual-note">Product image is a design illustration. The studio shows your selected configuration.</p>
          </div>
        </article>
      </main>
      <StoreFooter />
    </div>
  );
}
