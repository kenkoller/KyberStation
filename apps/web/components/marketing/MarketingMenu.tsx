'use client';

import Link from 'next/link';
import { placeWithPart, SiteLink, useAddressPart } from './SiteLink';
import { NAV_LINKS, type SitePlace } from './siteLinks';

export interface MarketingMenuProps {
  /** Where the page belongs. On the gallery the menu itself finds out whether it shows My blades. */
  active?: SitePlace;
  /** Shows the way into the editor as the filled button "Design a blade", in place of the word Editor. */
  button?: boolean;
  className?: string;
}

/** The menu of the site. Phones have the bar at the bottom (MobileTabBar) and only see the button here. */
export function MarketingMenu({ active, button = false, className = '' }: MarketingMenuProps) {
  const here = placeWithPart(active, useAddressPart());
  return (
    <nav aria-label="Pages" className={`flex items-center gap-x-6 md:gap-x-8 ${button ? '' : 'phone:hidden'} ${className}`}>
      {NAV_LINKS.filter((link) => !(button && link.place === 'editor')).map((link) => (
        <SiteLink
          key={link.href}
          href={link.href}
          current={here === link.place}
          className={`inline-flex min-h-11 items-center whitespace-nowrap text-[15px] transition-colors hover:text-text-primary phone:hidden ${
            here === link.place ? 'text-accent' : 'text-text-secondary'
          }`}
        >
          {link.label}
        </SiteLink>
      ))}
      {button && (
        <Link
          href="/editor"
          className="inline-flex min-h-10 items-center whitespace-nowrap rounded-interactive bg-accent px-4 text-[15px] font-semibold text-bg-deep transition-colors hover:bg-accent/90 phone:min-h-11"
        >
          Design a blade
        </Link>
      )}
    </nav>
  );
}
