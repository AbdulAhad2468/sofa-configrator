import { models } from '../lib/catalog.mjs';

export default function ProductArt({ model }) {
  const index = models.findIndex(({ id }) => id === model.id);
  const firstSheet = index < 6;
  const columns = firstSheet ? 3 : 2;
  const cell = firstSheet ? index : index - 6;
  return (
    <div className="product-art" role="img" aria-label={`${model.name}, ${model.collection}`}>
      <div className={`product-art-tile ${firstSheet ? 'sheet-a' : 'sheet-b'}`} style={{
        '--x': `${(cell % columns) / (columns - 1) * 100}%`,
        '--y': `${Math.floor(cell / columns) * 100}%`,
      }} />
    </div>
  );
}
