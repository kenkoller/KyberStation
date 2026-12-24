import { expect, it } from 'vitest';
import { verifyFileContents } from '@/lib/cardDetector';
import { createMemoryDirectory } from './fixtures/runtimePresets/memoryDirectoryHandle';

it('checks files in folders too', async () => {
  const card = createMemoryDirectory();
  card.dirs.set('set', createMemoryDirectory({ 'config.ini': 'volume=5' }));
  expect(await verifyFileContents(card.handle, 'set/config.ini', 'volume=5')).toBe(true);
  expect(await verifyFileContents(card.handle, 'set/config.ini', 'volume=6')).toBe(false);
  expect(await verifyFileContents(card.handle, '1/fontconfig.ini', '')).toBe(false);
});
