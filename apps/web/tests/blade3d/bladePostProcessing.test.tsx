import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Its hooks only work inside a <Canvas>. Never mock @react-three/postprocessing:
// that hid a crash that took down the whole editor (see the last test).
vi.mock('@react-three/fiber', () => ({ useFrame: vi.fn(), useThree: vi.fn() }));

import { BASE_BLOOM_INTENSITY, BladePostProcessing, glowFor } from '@/components/editor/blade3d/postprocessing';

describe('the glow in 3D', () => {
  it('is there unless graphics are on low', () => {
    expect(glowFor({})).toBe(BASE_BLOOM_INTENSITY);
    expect(glowFor({ graphicsQuality: 'medium' })).toBe(BASE_BLOOM_INTENSITY);
    expect(glowFor({ graphicsQuality: 'low' })).toBeNull();
    expect(BladePostProcessing({ graphicsQuality: 'low' })).toBeNull();
    expect(BladePostProcessing({})).not.toBeNull();
  });

  it.each([{ reduceBloom: true }, { reducedMotion: true }])('is dimmer with %o', (settings) => {
    expect(glowFor(settings)).toBeCloseTo(BASE_BLOOM_INTENSITY * 0.4);
  });

  it('is the only thing done to the finished picture, so the hilt stays sharp', () => {
    const file = path.resolve(__dirname, '../../components/editor/blade3d/postprocessing/BladePostProcessing.tsx');
    expect(readFileSync(file, 'utf8').match(/addPass\(/g)).toHaveLength(2);
  });
});

// ─── Library compatibility ───────────────────────────────────────────

describe('3D view dependencies', () => {
  it('stays off @react-three/postprocessing while the app runs React 18', () => {
    const webRoot = path.resolve(__dirname, '../..');
    const offenders = ['app', 'components', 'hooks', 'lib']
      .flatMap((dir) =>
        readdirSync(path.join(webRoot, dir), { recursive: true, encoding: 'utf8' }).map((f) =>
          path.join(webRoot, dir, f),
        ),
      )
      .filter((f) => /\.tsx?$/.test(f))
      .filter((f) => /from '@react-three\/postprocessing'/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
