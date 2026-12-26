// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

vi.mock('@/components/shared/MiniSaber', () => ({ MiniSaber: () => null }));

import LandingPage from '@/app/page';

vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
afterEach(cleanup);

const hero = () => screen.getByRole('heading', { level: 1 }).closest('section')!;
const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

it('starts with two ways in, the blade first, and a menu', () => {
  render(<LandingPage />);
  const menu = within(hero()).getByRole('navigation', { name: 'Pages' });
  expect(within(menu).getAllByRole('link').map((a) => a.textContent)).toEqual(['Gallery', 'Editor', 'Guides', 'My blades']);
  const links = within(hero()).getAllByRole('link').filter((a) => !menu.contains(a)).map((a) => [a.textContent, a.getAttribute('href')]);
  const ways = links.filter(([, href]) => /^\/editor\/?(\?wizard=1)?$/.test(href!));
  expect(ways.map(([text]) => text)).toEqual(['Design a blade', 'Set up my saber']);
  expect(hero().className).not.toMatch(/min-h-/);
});

it('shows the app next, then the moving blades', () => {
  render(<LandingPage />);
  const picture = screen.getByRole('img', { name: /The editor with/ });
  const cards = document.querySelector('[data-card-key]')!;
  expect(hero().nextElementSibling!.contains(picture)).toBe(true);
  expect(before(picture, cards)).toBe(true);
  expect(before(cards, screen.getByText(/Press one to open it/))).toBe(true);
  const files = [picture.getAttribute('src'), ...[...picture.parentElement!.querySelectorAll('source')].map((s) => s.getAttribute('srcset'))];
  for (const file of files) expect(existsSync(join(__dirname, '../public', file!)), file!).toBe(true);
});

it('says for each saber what it gets and whether it was tried', () => {
  render(<LandingPage />);
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
    '89sabers V3.9-BT', '89sabers V3.9', 'Other sabers with a Proffieboard', 'Xenopixel V3', 'CFX and Golden Harvest',
  ]);
  // Only the two we own have been tried.
  expect(rows.map((r) => r.textContent!.includes('✓'))).toEqual([true, true, false, false, false]);
});

it('goes to the gallery directly, not by way of the editor', () => {
  render(<LandingPage />);
  const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(hrefs.filter((h) => h?.replace(/\/$/, '') === '/gallery').length).toBeGreaterThanOrEqual(2);
  expect(hrefs.filter((h) => h?.includes('tab=gallery'))).toEqual([]);
});
