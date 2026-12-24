import type { Metadata } from 'next';
import { siteConfig } from '@/lib/siteConfig';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingSaberArray } from '@/components/landing/LandingSaberArray';
import { LandingValueStrip } from '@/components/landing/LandingValueStrip';
import { LandingFeaturePillars } from '@/components/landing/LandingFeaturePillars';
import { LandingTryItNow } from '@/components/landing/LandingTryItNow';
import { LandingBetaNotice } from '@/components/landing/LandingBetaNotice';
import { LandingCredits } from '@/components/landing/LandingCredits';
import { LandingReleaseStrip } from '@/components/landing/LandingReleaseStrip';
import { LandingFooter } from '@/components/landing/LandingFooter';

const OG_IMAGE = `${siteConfig.url}${siteConfig.ogImage}`;

export const metadata: Metadata = {
  title: 'KyberStation: Universal Saber Style Engine',
  description:
    'A visual editor for lightsaber blade styles. See a blade move before you build it, then export ProffieOS code for a Proffieboard. A free hobby project.',
  openGraph: {
    title: 'KyberStation: Universal Saber Style Engine',
    description:
      'Design, preview, and export lightsaber blade styles for Proffieboard. A visual editor with motion sim, audio sync, and ProffieOS code generation.',
    type: 'website',
    url: siteConfig.url,
    siteName: siteConfig.name,
    images: [
      {
        url: OG_IMAGE,
        width: siteConfig.ogImageWidth,
        height: siteConfig.ogImageHeight,
        alt: `${siteConfig.name}: ${siteConfig.tagline}`,
      },
    ],
  },
  twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
};

export default function LandingPage() {
  return (
    <main id="main-content" className="min-h-screen">
      <LandingHero />
      <LandingSaberArray />
      <LandingValueStrip />
      <LandingFeaturePillars />
      <LandingTryItNow />
      <LandingBetaNotice />
      <LandingCredits />
      <LandingReleaseStrip />
      <LandingFooter />
    </main>
  );
}
