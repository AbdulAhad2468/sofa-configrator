import Image from 'next/image';
import Link from 'next/link';

export default function Brand() {
  return (
    <Link className="wordmark" href="/" aria-label="Grid & Logic home">
      <span className="brand-icon"><Image src="/brand-mark.svg" alt="" width={54} height={54} /></span>
      <span>Grid &amp; Logic</span>
    </Link>
  );
}
