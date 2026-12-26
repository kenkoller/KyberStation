import Link from 'next/link';
import type { ReactNode } from 'react';

interface NavLink {
  href: string;
  label: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { href: '/gallery', label: 'Gallery' },
  { href: '/features', label: 'Features' },
  { href: '/showcase', label: 'Showcase' },
  { href: '/changelog', label: 'Changelog' },
  { href: '/community', label: 'Community' },
  { href: '/faq', label: 'FAQ' },
  { href: '/docs', label: 'Docs' },
] as const;

interface MarketingHeaderProps {
  /** Slug of the page that's currently active (e.g. "features"). */
  active?: 'features' | 'showcase' | 'changelog' | 'community' | 'faq' | 'docs';
}

/** The pages around the editor. The landing page has it above its title, the others in their header. */
export function MarketingMenu({ active, className = '', children }: MarketingHeaderProps & { className?: string; children?: ReactNode }) {
  return (
    <nav aria-label="Pages" className={`flex flex-wrap items-center gap-x-5 gap-y-2 md:gap-x-6 ${className}`}>
      {NAV_LINKS.map((link) => {
        const isActive = active === link.href.slice(1);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`inline-flex min-h-6 items-center text-[15px] transition-colors hover:text-text-primary ${
              isActive ? 'text-accent' : 'text-text-secondary'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
      {children}
    </nav>
  );
}

/** The top of every page around the editor, except the landing page, which has its own. */
export function MarketingHeader({ active }: MarketingHeaderProps) {
  return (
    <header className="relative border-b border-border-subtle" role="banner">
      <div className="max-w-6xl mx-auto px-6 md:px-8 py-4 md:py-5 flex flex-col lg:flex-row gap-4 lg:gap-6 lg:items-center lg:justify-between">
        <Link
          href="/"
          aria-label="KyberStation home"
          className="font-cinematic text-lg md:text-xl tracking-[0.16em] text-text-primary hover:text-accent transition-colors"
        >
          KYBERSTATION
        </Link>
        <MarketingMenu active={active}>
          <Link
            href="/editor"
            className="inline-flex min-h-9 items-center rounded-interactive bg-accent px-4 text-[15px] font-semibold text-bg-deep transition-colors hover:bg-accent/90"
          >
            Design a blade
          </Link>
        </MarketingMenu>
      </div>
    </header>
  );
}
