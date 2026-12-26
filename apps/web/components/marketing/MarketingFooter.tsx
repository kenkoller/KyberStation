import { SiteLink } from './SiteLink';
import { FOOTER_GROUPS, NAV_LINKS } from './siteLinks';

const LINK = 'inline-flex min-h-7 items-center text-[15px] text-text-secondary transition-colors hover:text-text-primary phone:min-h-11';

const GROUPS = [{ title: 'KyberStation', links: NAV_LINKS }, ...FOOTER_GROUPS];

/** The bottom of every page around the editor: the menu again, everything that isn't in it, and what belongs to whom. */
export function MarketingFooter() {
  return (
    <footer className="border-t border-border-subtle py-10 md:py-12">
      <div className="mx-auto max-w-6xl px-6 md:px-8">
        <div className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3">
          {GROUPS.map(({ title, links }) => (
            // Phones have the menu in the bar right below.
            <nav key={title} aria-label={title} className={links === NAV_LINKS ? 'phone:hidden' : undefined}>
              <h2 className="text-[15px] font-semibold text-text-primary">{title}</h2>
              <ul className="mt-2">
                {links.map(({ label, href }) => (
                  <li key={href}>
                    {href.startsWith('/') ? (
                      <SiteLink href={href} className={LINK}>
                        {label}
                      </SiteLink>
                    ) : (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
                        {label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 max-w-3xl space-y-3 text-[13px] leading-relaxed text-text-secondary">
          <p>
            KyberStation source is MIT-licensed. ProffieOS, the firmware it writes
            code for, is GPL-3.0 and not part of this app. Firmware you build with
            the two falls under the GPL-3.0.
          </p>
          <p>
            ProffieOS and Proffieboard are community projects, not affiliated
            with Lucasfilm Ltd. or The Walt Disney Company. &quot;Lightsaber&quot;
            is a registered trademark of Lucasfilm Ltd. KyberStation is fan-made
            tooling for the Proffieboard hobbyist community.
          </p>
        </div>
      </div>
    </footer>
  );
}
