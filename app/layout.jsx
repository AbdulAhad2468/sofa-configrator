import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';

export const metadata = {
  title: {
    default: 'Sofa Collection | Grid & Logic',
    template: '%s | Grid & Logic',
  },
  description: 'Design and customise sofas and computer chairs in the Grid & Logic 3D studio.',
  applicationName: 'Grid & Logic Sofa Configurator',
  authors: [{ name: 'Grid & Logic', url: 'https://gridandlogic.com' }],
  icons: { icon: '/brand-icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={GeistSans.variable} style={{ '--font-geist-mono': GeistMono.style.fontFamily }}>
      <body>{children}</body>
    </html>
  );
}
