import type { Metadata } from 'next';
import { getSiteLang } from '@/lib/site-data';
import './globals.css';

export const metadata: Metadata = {
  title: 'Company website',
};

const ICONS = 'https://fonts.googleapis.com/icon?family=Material+Icons';

// The icon font is only used by the features section: load it after the page
// has painted instead of holding up every first render for it.
const LOAD_ICONS = `(function(){var l=document.createElement('link');l.rel='stylesheet';l.href='${ICONS}';document.head.appendChild(l)})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The company's chosen language (theme.language). getSiteLang never throws, so
  // an outage still reaches app/error.tsx instead of breaking the root.
  const lang = await getSiteLang();

  return (
    <html lang={lang}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <script dangerouslySetInnerHTML={{ __html: LOAD_ICONS }} />
        <noscript>
          <link href={ICONS} rel="stylesheet" />
        </noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
