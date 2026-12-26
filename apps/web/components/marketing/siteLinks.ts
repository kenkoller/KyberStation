import type { FeatureIconName } from './FeatureIcon';

/** The four places of the site. */
export type SitePlace = 'gallery' | 'editor' | 'docs' | 'my-blades';

export interface NavLink {
  place: SitePlace;
  href: string;
  label: string;
  icon: FeatureIconName;
}

/** The menu: in the header, on the home page, and in the bar at the bottom of a phone. */
export const NAV_LINKS: readonly NavLink[] = [
  { place: 'gallery', href: '/gallery', label: 'Gallery', icon: 'presets' },
  { place: 'editor', href: '/editor', label: 'Editor', icon: 'blade' },
  { place: 'docs', href: '/docs', label: 'Guides', icon: 'book' },
  { place: 'my-blades', href: '/gallery#my-blades', label: 'My blades', icon: 'heart' },
];

const REPO = 'https://github.com/kenkoller/KyberStation';

export interface FooterLink {
  label: string;
  /** Starts with `/` when it is one of our own pages. */
  href: string;
}

/** Everything that isn't in the menu, at the bottom of every page. */
export const FOOTER_GROUPS: ReadonlyArray<{ title: string; links: readonly FooterLink[] }> = [
  {
    title: 'Help',
    links: [
      { label: 'FAQ', href: '/faq' },
      { label: 'Reference', href: '/docs#reference' },
      { label: 'Flash guide', href: `${REPO}/blob/main/docs/FLASH_GUIDE.md` },
      { label: 'Report a problem', href: `${REPO}/issues` },
    ],
  },
  {
    title: 'More',
    links: [
      { label: 'What’s new', href: '/changelog' },
      { label: 'Saber on your phone', href: '/m' },
      { label: 'Community', href: '/community' },
      { label: 'Source code', href: REPO },
      { label: 'License', href: `${REPO}/blob/main/LICENSE` },
    ],
  },
];
