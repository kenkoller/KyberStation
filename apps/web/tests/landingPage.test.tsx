// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('@/components/shared/MiniSaber', () => ({ MiniSaber: () => null }));

import LandingPage from '@/app/page';

vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
afterEach(cleanup);

it('shows the moving cards right after the hero, with only a heading between', () => {
  render(<LandingPage />);
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
  expect(hero.className).not.toMatch(/min-h-/);
  const cards = document.querySelector('[data-card-key]')!.closest('section')!;
  expect(hero.nextElementSibling).toBe(cards);
  // What the cards are is told below them.
  const told = screen.getByText(/Click one to open it/);
  const lastCard = [...cards.querySelectorAll('[data-card-key]')].at(-1)!;
  expect(lastCard.compareDocumentPosition(told) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('goes to the gallery directly, not by way of the editor', () => {
  render(<LandingPage />);
  const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(hrefs.filter((h) => h?.replace(/\/$/, '') === '/gallery').length).toBeGreaterThanOrEqual(2);
  expect(hrefs.filter((h) => h?.includes('tab=gallery'))).toEqual([]);
});
