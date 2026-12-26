'use client';

import { usePathname } from 'next/navigation';
import { FeatureIcon } from '@/components/marketing/FeatureIcon';
import { placeWithPart, SiteLink, useAddressPart } from '@/components/marketing/SiteLink';
import { NAV_LINKS, type SitePlace } from '@/components/marketing/siteLinks';
import { useShouldShowMobileTabBar } from '@/hooks/useShouldShowMobileTabBar';

/** Which of the four places a page belongs to. None for the home page, What's new and the like. */
function placeOf(pathname: string | null): SitePlace | undefined {
  return NAV_LINKS.find(({ href }) => !href.includes('#') && (pathname === href || pathname?.startsWith(`${href}/`)))?.place;
}

/** The menu of the site at the bottom of a phone, the same four places as in the header on wider screens. */
export function MobileTabBar() {
  const pathname = usePathname();
  const shouldShow = useShouldShowMobileTabBar();
  const here = placeWithPart(placeOf(pathname), useAddressPart());
  if (!shouldShow) return null;

  return (
    <nav
      className="phone:flex hidden fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-bg-deep/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
      aria-label="Primary"
    >
      <ul className="flex w-full">
        {NAV_LINKS.map(({ place, href, label, icon }) => (
          <li key={place} className="flex-1">
            <SiteLink
              href={href}
              current={here === place}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 py-1.5 transition-colors ${
                here === place ? 'text-accent' : 'text-text-secondary active:text-text-primary'
              }`}
            >
              {here === place && <span aria-hidden="true" className="absolute top-0 h-[2px] w-8 rounded-b bg-accent" />}
              <FeatureIcon name={icon} className="h-5 w-5" />
              <span className="text-ui-xs leading-none">{label}</span>
            </SiteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
