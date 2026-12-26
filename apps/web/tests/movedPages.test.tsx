// @vitest-environment jsdom
// /features and /showcase were pages once. Links to them are out there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FeaturesPage, { metadata as features } from '@/app/features/page';
import ShowcasePage, { metadata as showcase } from '@/app/showcase/page';

const replace = vi.hoisted(() => vi.fn());
const leave = vi.fn();
afterEach(() => vi.unstubAllGlobals());
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => '/' }));

it.each([
  ['/features', FeaturesPage, features, '/', 'the home page'],
  ['/showcase', ShowcasePage, showcase, '/gallery', 'the gallery'],
] as const)('%s sends people on, with a link for browsers without scripts', (from, Page, metadata, to, place) => {
  // The home page is loaded afresh: Next asks for a file that GitHub Pages doesn't have.
  vi.stubGlobal('location', { pathname: from, replace: leave });
  render(<Page />);
  expect(to === '/' ? leave : replace).toHaveBeenLastCalledWith(to);
  expect(screen.getByRole('link', { name: place }).getAttribute('href')).toBe(to);
  // Search engines should keep the page it leads to, not this one.
  expect(metadata.robots).toMatchObject({ index: false });
  expect(metadata.alternates?.canonical).toBe(`https://kenkoller.github.io/KyberStation${to === '/' ? '' : to}`);
  expect(readFileSync(join(__dirname, '../public/sitemap.xml'), 'utf8')).not.toContain(`KyberStation${from}<`);
});
