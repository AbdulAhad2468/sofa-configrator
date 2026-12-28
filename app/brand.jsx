import Image from 'next/image';

export default function Brand() {
  return (
    <a className="wordmark" href="https://gridandlogic.com" aria-label="Grid & Logic home">
      <Image src="/brand-mark.svg" alt="" width={36} height={36} />
      <span>Grid &amp; Logic</span>
    </a>
  );
}
