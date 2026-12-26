import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { Chevron } from '@/components/guides/OnThisPage';
import { OpenLinkedFold } from '@/components/guides/OpenLinkedFold';
import { pageMetadata } from '@/lib/marketing/pageMetadata';
import { loadChangelog, type ChangelogRelease } from '@/lib/marketing/changelogParser';

export const metadata = pageMetadata({
  title: 'What’s new',
  description:
    'What changed in KyberStation, version by version.',
  path: '/changelog',
});

const CHANGELOG_URL = 'https://github.com/kenkoller/KyberStation/blob/main/CHANGELOG.md';
const LINK = 'inline-block text-accent underline underline-offset-4 transition-colors hover:text-text-primary';

/** "2026-12-24" as "Dec 24, 2026". */
function readableDate(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(day.getTime()) ? date : day.toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
}

function Release({ release, open }: { release: ChangelogRelease; open: boolean }) {
  return (
    <details id={release.anchor} open={open} className="group scroll-mt-4 border-b border-border-subtle">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 py-3 text-text-primary transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
        <h2 className="min-w-0 flex-1 text-base sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)]">
          <span className="font-semibold tabular-nums">{release.version}</span>{' '}
          <span className="phone:block phone:text-ui-base">{release.name}</span>
        </h2>
        <span className="shrink-0 text-ui-sm tabular-nums text-text-muted">{readableDate(release.date)}</span>
        <Chevron />
      </summary>
      <div
        className="pb-10 pt-1 text-[15px] leading-relaxed text-text-secondary [overflow-wrap:anywhere] [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-4 [&_code]:rounded-chrome [&_code]:bg-bg-surface [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.875em] [&_h3]:mb-2 [&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-text-primary [&_h4]:mb-2 [&_h4]:mt-6 [&_h4]:font-semibold [&_h4]:text-text-primary [&_hr]:hidden [&_p]:my-3 [&_strong]:font-semibold [&_strong]:text-text-primary [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:marker:text-text-muted"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: release.bodyHtml }}
      />
    </details>
  );
}

/** Closed releases stay in the page, so the browser's own search finds and opens them. */
export default function ChangelogPage() {
  const releases = loadChangelog();

  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <OpenLinkedFold />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-semibold text-text-primary">What’s new</h1>
        <p className="mb-6 mt-4 text-base leading-relaxed text-text-secondary">
          Every release, newest first. Press an older one to read it. The list is on{' '}
          <a href={CHANGELOG_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
            GitHub
          </a>{' '}
          too.
        </p>
        {releases.length === 0 ? (
          <p className="text-base text-text-secondary">The list can’t be shown here right now. The one on GitHub is always up to date.</p>
        ) : (
          releases.map((release, i) => <Release key={release.anchor} release={release} open={i === 0} />)
        )}
      </main>
      <MarketingFooter />
    </div>
  );
}
