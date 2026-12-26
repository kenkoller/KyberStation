// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChangelogPage from '@/app/changelog/page';

const RELEASES = ['0.25.0', '0.24.0', '0.3.1'].map((version) => ({
  version, anchor: `v${version.replaceAll('.', '-')}`, name: `Name of ${version}`, date: '2026-12-24', bodyHtml: `<p>About ${version}</p>`,
}));
vi.mock('@/lib/marketing/changelogParser', () => ({ loadChangelog: () => RELEASES }));

const scrolled = vi.fn();
beforeEach(() => {
  Element.prototype.scrollIntoView = function () { scrolled(this.id); };
});
afterEach(() => {
  cleanup();
  window.location.hash = '';
});
const release = (id: string) => document.getElementById(id) as HTMLDetailsElement;

describe('the page with every release', () => {
  it('shows the newest and folds the others, with everything still in the page', () => {
    render(<ChangelogPage />);
    expect(RELEASES.map((r) => release(r.anchor).open)).toEqual([true, false, false]);
    for (const { anchor, version, name } of RELEASES) {
      expect(release(anchor).querySelector('summary')!.textContent).toBe(`${version} ${name}Dec 24, 2026`);
      expect(release(anchor).textContent).toContain(`About ${version}`);
    }
  });

  it('opens the release a link leads to, at once and later', async () => {
    window.location.hash = 'v0-24-0';
    render(<ChangelogPage />);
    expect(release('v0-24-0').open).toBe(true);
    expect(scrolled).toHaveBeenLastCalledWith('v0-24-0');
    act(() => {
      window.location.hash = 'v0-3-1';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(release('v0-3-1').open).toBe(true);
    expect(scrolled).toHaveBeenLastCalledWith('v0-3-1');
  });
});
