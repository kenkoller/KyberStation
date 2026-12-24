import { describe, expect, it } from 'vitest';
import { BUILT, CUSTOM_CURVE, generateStyleCode } from '@kyberstation/codegen';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';

// The preview draws the older ignitions and retractions its own way. Where the
// saber gets the same code as for a simpler one, the app has to say so.

const CASES = [
  { kind: 'ignition', list: IGNITION_STYLES },
  { kind: 'retraction', list: RETRACTION_STYLES },
] as const;

/** These have code of their own, but only a fade. */
const PLAIN_FADES = ['drip-up', 'spaghettify'];

describe.each(CASES)('what a $kind is on the saber', ({ kind, list }) => {
  const code = (id: string) => generateStyleCode({ ...DEFAULT_CONFIG, [kind]: id });

  it.each(list.filter((s) => s.id !== BUILT && s.id !== CUSTOM_CURVE).map((s) => [s.label, s] as const))('%s', (_, style) => {
    const twin = list.slice(0, list.indexOf(style)).find((s) => code(s.id) === code(style.id));
    if (style.id === 'scroll') {
      expect(twin?.id).toBe('standard');
    } else if (twin) {
      expect(style.onSaber).toContain(twin.label);
    } else {
      expect(Boolean(style.onSaber)).toBe(PLAIN_FADES.includes(style.id));
    }
  });
});
