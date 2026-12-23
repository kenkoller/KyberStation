import { afterEach, describe, it, expect, vi } from 'vitest';
import { withoutTrailingSlash } from '@/lib/basePath';

const from = (pathname: string, search = '', hash = '') =>
  withoutTrailingSlash({ pathname, search, hash });

describe('withoutTrailingSlash', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('keeps a shared design when it fixes the address', () => {
    expect(from('/KyberStation/editor/', '?s=JED.abc', '#x')).toBe('/KyberStation/editor?s=JED.abc#x');
  });

  it('leaves real 404s and the home page alone', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/KyberStation');
    expect(from('/KyberStation/nope')).toBeNull();
    expect(from('/KyberStation/')).toBeNull();
    expect(from('/')).toBeNull();
  });
});
