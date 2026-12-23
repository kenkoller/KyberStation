import { NAMED_COLORS as previewed } from '@kyberstation/template-eval';
import { expect, it } from 'vitest';
import { NAMED_COLORS, reconstructConfig, parseStyleCode } from '../src/index.js';

it('names the same colors as the preview', () => {
  expect(NAMED_COLORS).toEqual(previewed);
});

it('imports a named color as the one ProffieOS shows', () => {
  const { ast } = parseStyleCode('StylePtr<Layers<Orange,InOutTrL<TrWipe<300>,TrWipeIn<500>>>>()');
  expect(reconstructConfig(ast!).baseColor).toEqual({ r: 255, g: 97, b: 0 });
});
