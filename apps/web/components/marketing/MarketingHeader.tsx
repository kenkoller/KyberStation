import { HomeLink } from '@/components/shared/HomeLink';
import { MarketingMenu, type MarketingMenuProps } from './MarketingMenu';

export { MarketingMenu } from './MarketingMenu';
export { NAV_LINKS } from './siteLinks';

interface MarketingHeaderProps extends Pick<MarketingMenuProps, 'active' | 'button'> {
  /** As wide as the window, for pages that are too. */
  wide?: boolean;
}

/** The top of every page around the editor. The home page has the menu above its title instead. */
export function MarketingHeader({ active, button = true, wide = false }: MarketingHeaderProps) {
  return (
    <header className="shrink-0 border-b border-border-subtle" role="banner">
      <div className={`flex items-center justify-between gap-4 px-4 py-2 sm:px-6 ${wide ? '' : 'mx-auto max-w-6xl md:px-8'}`}>
        <HomeLink
          aria-label="KyberStation home"
          className="inline-flex min-h-11 items-center font-cinematic text-[clamp(0.95rem,4.6vw,1.25rem)] tracking-[0.16em] text-text-primary transition-colors hover:text-accent"
        >
          KYBERSTATION
        </HomeLink>
        <MarketingMenu active={active} button={button} />
      </div>
    </header>
  );
}
