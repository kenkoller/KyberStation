import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { LATEST_DATE, LATEST_VERSION } from '@/lib/version';

it('the version shown in the app is the newest release in CHANGELOG.md', () => {
  const changelog = readFileSync(resolve(__dirname, '../../../CHANGELOG.md'), 'utf8');
  const newest = changelog.match(/^## \[(\d+\.\d+\.\d+)\] — (\d{4}-\d{2}-\d{2})/m);
  expect([LATEST_VERSION, LATEST_DATE]).toEqual([newest?.[1], newest?.[2]]);
});
