import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { withBasePath } from '@/lib/basePath';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import './globals.css';

// UX North Star §5/§6/§8 — Inter (chrome + labels), JetBrains Mono (data /
// numerics / code / identifiers), Orbitron (cinematic titles, §5 ratified
// third ceremonial face), Exo 2 (SW-body fallback paired with Aurebesh).
//
// The files are committed (app/fonts, SIL OFL) instead of using
// next/font/google, which downloads them on every build: a failed Google
// Fonts request broke CI on 2026-09-30, and offline builds couldn't work.
// Each is a variable font holding the Latin subset; other scripts use the
// system fallback.
const inter = localFont({
  src: './fonts/Inter-latin.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-inter',
});

const jetBrainsMono = localFont({
  src: './fonts/JetBrainsMono-latin.woff2',
  weight: '100 800',
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

const orbitron = localFont({
  src: './fonts/Orbitron-latin.woff2',
  weight: '400 900',
  display: 'swap',
  variable: '--font-orbitron',
});

const exo2 = localFont({
  src: './fonts/Exo2-latin.woff2',
  weight: '300 700',
  display: 'swap',
  variable: '--font-exo2',
});

// Aurebesh AF — 4 variants self-hosted via next/font/local so the
// generated @font-face URLs honor `basePath` automatically (the
// previous manual @font-face declarations in globals.css emitted
// root-relative URLs like `/fonts/aurebesh/...` which 404 on the
// `/KyberStation` GitHub Pages deployment — local dev with empty
// basePath worked, production didn't, so the bottom HUD ticker
// silently fell back to monospace in production).
//
// Each variable maps to one variant; `globals.css` resolves
// `--aurebesh-family` to the matching variable based on
// `html.aurebesh-variant-*` and consumers (DataTicker, .sw-aurebesh,
// aurebesh-labels / aurebesh-full immersion modes) read through that
// indirection.
const aurebeshCanon = localFont({
  src: '../public/fonts/aurebesh/AurebeshAF-Canon.otf',
  display: 'swap',
  variable: '--font-aurebesh-canon',
});

const aurebeshCanonTech = localFont({
  src: '../public/fonts/aurebesh/AurebeshAF-CanonTech.otf',
  display: 'swap',
  variable: '--font-aurebesh-canon-tech',
});

const aurebeshLegends = localFont({
  src: '../public/fonts/aurebesh/AurebeshAF-Legends.otf',
  display: 'swap',
  variable: '--font-aurebesh-legends',
});

const aurebeshLegendsTech = localFont({
  src: '../public/fonts/aurebesh/AurebeshAF-LegendsTech.otf',
  display: 'swap',
  variable: '--font-aurebesh-legends-tech',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://kenkoller.github.io/KyberStation'),
  title: 'KyberStation: Lightsaber Style Editor',
  description:
    'Design lightsaber blades, see them move, and put them on your saber',
  manifest: withBasePath('/manifest.json'),
  // Favicon + apple-touch-icon provided via Next's file-based convention:
  // apps/web/app/icon.svg + apps/web/app/apple-icon.svg.
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'KyberStation',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a10',
  width: 'device-width',
  initialScale: 1,
};

/** Ourselves, and the builder that makes software for a saber when the site has one. */
const CONNECT_TO = ["'self'", process.env.NEXT_PUBLIC_BUILDER_URL && new URL(process.env.NEXT_PUBLIC_BUILDER_URL).origin].filter(Boolean).join(' ');

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetBrainsMono.variable} ${orbitron.variable} ${exo2.variable} ${aurebeshCanon.variable} ${aurebeshCanonTech.variable} ${aurebeshLegends.variable} ${aurebeshLegendsTech.variable}`}>
      <head>
        {process.env.NODE_ENV === 'production' && (
          <meta
            httpEquiv="Content-Security-Policy"
            content={`default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src ${CONNECT_TO}; font-src 'self' https://fonts.gstatic.com; worker-src 'self' blob:`}
          />
        )}
      </head>
      <body className="bg-bg-primary text-text-primary font-sans antialiased min-h-screen phone:pb-[calc(56px+env(safe-area-inset-bottom))]">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-accent focus:text-bg-deep focus:font-semibold focus:px-4 focus:py-2 focus:rounded">
          Skip to main content
        </a>
        {children}
        <MobileTabBar />
      </body>
    </html>
  );
}
