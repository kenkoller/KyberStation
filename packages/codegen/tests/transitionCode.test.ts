// The engine draws the signature transitions from their exported code. It can't
// import codegen, so it keeps a copy. After changing one on purpose, run
//   KYBERSTATION_WRITE_FIXTURES=1 npx vitest run tests/transitionCode.test.ts

import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { emitCode, SIGNATURE_IGNITIONS, SIGNATURE_RETRACTIONS } from '../src/index.js';

const FILE = new URL('../../engine/src/ignition/transitionCode.ts', import.meta.url);

const table = (name: string, all: typeof SIGNATURE_IGNITIONS) =>
  `export const ${name}: Readonly<Record<string, string>> = {\n${all
    .map(({ id, build }) => `  '${id}':\n    '${emitCode(build(1000), { minified: true })}',\n`).join('')}};\n`;

it('the engine has the code of every signature transition', () => {
  const wanted = `// Written by packages/codegen/tests/transitionCode.test.ts; don't edit.
// What each signature ignition and retraction exports for 1000 ms.

${table('IGNITION_CODE', SIGNATURE_IGNITIONS)}
${table('RETRACTION_CODE', SIGNATURE_RETRACTIONS)}
/** The ones that take the design's pace. */
export const PACED_CODE: ReadonlySet<string> = new Set([
${[...SIGNATURE_IGNITIONS, ...SIGNATURE_RETRACTIONS].filter((s) => s.paced).map(({ id }) => `  '${id}',\n`).join('')}]);
`;
  if (process.env.KYBERSTATION_WRITE_FIXTURES) writeFileSync(FILE, wanted);
  expect(readFileSync(FILE, 'utf8')).toBe(wanted);
});
