// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { HiltRenderer } from '@/components/hilt/HiltRenderer';
import { FINISHES, allAssemblies, getAssembly, type HiltDesign } from '@/lib/hilts';

afterEach(cleanup);

const chamber: HiltDesign = {
  parts: ['flat-top', 'chamber-slot', 'plain-grip', 'plain-pommel'].map((partId) => ({ partId })),
};

it('draws several hilts on a page without mixing up their colors', () => {
  const { container } = render(<>{FINISHES.map((f) => <HiltRenderer key={f.id} assembly={{ ...getAssembly('graflex')!, finish: f.id }} />)}</>);
  const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
  expect(ids.length).toBeGreaterThan(FINISHES.length);
  expect(new Set(ids).size).toBe(ids.length);
  const used = [...container.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!);
  expect(used.filter((id) => !ids.includes(id))).toEqual([]);
  // SimpleStage turns the picture into an image, where other characters break.
  for (const id of ids) expect(id).toMatch(/^[\w-]+$/);
});

it('has every paint it uses, in every hilt at every size', () => {
  for (const hilt of allAssemblies()) {
    for (const size of [45, 150, 900]) {
      const { container } = render(<HiltRenderer assembly={hilt} longAxisSize={size} />);
      const ids = new Set([...container.querySelectorAll('[id]')].map((e) => e.id));
      const used = [...container.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!);
      expect(used.filter((id) => !ids.has(id)), `${hilt.id} at ${size}`).toEqual([]);
      const numbers = [...container.querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ');
      expect(numbers, `${hilt.id} at ${size}`).not.toMatch(/NaN|undefined|Infinity/);
      cleanup();
    }
  }
});

it('has the blade in the middle of its short side, standing or lying', () => {
  const { container } = render(<><HiltRenderer assemblyId="kylo" longAxisSize={200} /><HiltRenderer assemblyId="kylo" longAxisSize={200} orientation="horizontal" /></>);
  const [up, flat] = [...container.querySelectorAll('svg')].map((s) => s.getAttribute('viewBox')!.split(' ').map(Number));
  expect(up!.slice(2)).toEqual(flat!.slice(2).reverse());
  expect(container.innerHTML).toContain(`translate(${up![2]! / 2} 0)`);
  expect(container.querySelectorAll('svg')[1]!.getAttribute('width')).toBe('200');
});

it('lights the crystal with the color it is given, and is dark without one', () => {
  const { container, rerender } = render(<HiltRenderer assembly={chamber} />);
  const svg = container.querySelector('svg')!;
  expect(svg.style.getPropertyValue('--hilt-crystal-level')).toBe('');
  rerender(<HiltRenderer assembly={chamber} crystalLight={{ r: 0, g: 64, b: 128 }} />);
  // The LED's color, and apart from it how bright it looks: half the light is 188 of 255.
  expect(svg.style.getPropertyValue('--hilt-crystal')).toBe('rgb(0, 188, 255)');
  expect(Number(svg.style.getPropertyValue('--hilt-crystal-level'))).toBeCloseTo(188 / 255, 2);
  rerender(<HiltRenderer assembly={chamber} crystalLight={{ r: 0, g: 0, b: 0 }} />);
  expect(svg.style.getPropertyValue('--hilt-crystal-level')).toBe('');
});

it('says which hilt it is, or stays quiet when it is only decoration', () => {
  const { container } = render(<><HiltRenderer assemblyId="mpp" /><HiltRenderer assemblyId="mpp" ariaLabel="" /></>);
  expect(screen.getByRole('img', { name: 'MPP hilt' })).toBeTruthy();
  expect(container.querySelectorAll('svg')[1]!.getAttribute('aria-hidden')).toBe('true');
});

it('draws nothing for a hilt without any known part', () => {
  const { container } = render(<><HiltRenderer assemblyId="gone" /><HiltRenderer assembly={{ parts: [{ partId: 'gone' }] }} /></>);
  expect(container.innerHTML).toBe('');
});
