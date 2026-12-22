// ─── Template Transformations — unit tests ─────────────────────────
//
// Phase 6: AST-to-AST transformation tests for ProffieOS template editing.
// Tests for expandTemplate, layerizeTemplate, argifyTemplate, rotateTemplate,
// and their corresponding isXxx predicate functions.

import { describe, it, expect } from 'vitest';
import {
  expandTemplate,
  isExpandable,
  layerizeTemplate,
  isLayerizable,
  argifyTemplate,
  isArgifiable,
  rotateTemplate,
  isRotatable,
  getApplicableTransformations,
} from '../lib/templateTransformations';
import { templateNodeToString } from '../lib/templateSerializer';
import { parseTemplateString } from '../../../packages/template-eval/src/index';
import { STANDARD_COLOR_ARGS } from '../../../packages/codegen/src/EditArgManager';

// ─── TemplateNode helper ─

interface TemplateNode {
  name: string;
  args: TemplateNode[];
}

function n(name: string, ...args: TemplateNode[]): TemplateNode {
  return { name, args };
}

// ─── 1. Expand ─

describe('expandTemplate', () => {
  it('expands StyleNormalPtr with all 4 args', () => {
    const root = n('StyleNormalPtr',
      n('Red'), n('White'), n('300'), n('500'),
    );
    const result = expandTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].name).toBe('Layers');
    expect(result.args[0].args[0].name).toBe('Red');
    expect(result.args[0].args[1].name).toBe('SimpleClashL');
    expect(result.args[0].args[1].args[0].name).toBe('White');
    expect(result.args[1].name).toBe('TrWipe');
    expect(result.args[1].args[0].name).toBe('300');
    expect(result.args[2].name).toBe('TrWipeIn');
    expect(result.args[2].args[0].name).toBe('500');
  });

  it('expands StyleNormalPtr with defaults when args are missing', () => {
    const root = n('StyleNormalPtr', n('Blue'));
    const result = expandTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].args[0].name).toBe('Blue');
    // Default clash = White
    expect(result.args[0].args[1].args[0].name).toBe('White');
    // Default ignition = 300
    expect(result.args[1].args[0].name).toBe('300');
    // Default retraction = 500
    expect(result.args[2].args[0].name).toBe('500');
  });

  it('expands StylePtr single-arg', () => {
    const root = n('StylePtr', n('AudioFlicker', n('Red'), n('Blue')));
    const result = expandTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].name).toBe('Layers');
    expect(result.args[0].args[0].name).toBe('AudioFlicker');
    expect(result.args[1].name).toBe('TrWipe');
    expect(result.args[1].args[0].name).toBe('300');
    expect(result.args[2].name).toBe('TrWipeIn');
    expect(result.args[2].args[0].name).toBe('500');
  });

  it('returns StylePtr unchanged when no args', () => {
    const root = n('StylePtr');
    const result = expandTemplate(root);
    expect(result.name).toBe('StylePtr');
    expect(result.args.length).toBe(0);
  });

  it('expands StyleFirePtr with defaults', () => {
    const root = n('StyleFirePtr', n('Blue'));
    const result = expandTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].args[0].name).toBe('StyleFire');
    expect(result.args[0].args[0].args[0].name).toBe('Blue');
    // Default C2 = Red
    expect(result.args[0].args[0].args[1].name).toBe('Red');
  });

  it('expands StyleFirePtr with explicit args', () => {
    const root = n('StyleFirePtr', n('Green'), n('Yellow'), n('200'), n('400'));
    const result = expandTemplate(root);
    expect(result.args[0].args[0].args[0].name).toBe('Green');
    expect(result.args[0].args[0].args[1].name).toBe('Yellow');
    expect(result.args[1].args[0].name).toBe('200');
    expect(result.args[2].args[0].name).toBe('400');
  });

  it('expands StyleRainbowPtr with defaults', () => {
    const root = n('StyleRainbowPtr');
    const result = expandTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].args[0].name).toBe('Rainbow');
    expect(result.args[1].args[0].name).toBe('300');
    expect(result.args[2].args[0].name).toBe('500');
  });

  it('expands StyleRainbowPtr with explicit timing', () => {
    const root = n('StyleRainbowPtr', n('150'), n('250'));
    const result = expandTemplate(root);
    expect(result.args[1].args[0].name).toBe('150');
    expect(result.args[2].args[0].name).toBe('250');
  });

  it('expands StyleStrobePtr with all args', () => {
    const root = n('StyleStrobePtr', n('Red'), n('Blue'), n('200'), n('400'));
    const result = expandTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].name).toBe('Layers');
    // Strobe<Red, White, 15, 1>
    const strobe = result.args[0].args[0];
    expect(strobe.name).toBe('Strobe');
    expect(strobe.args[0].name).toBe('Red');
    expect(strobe.args[1].name).toBe('White');
    expect(strobe.args[2].name).toBe('15');
    expect(strobe.args[3].name).toBe('1');
    // SimpleClashL<Blue>
    expect(result.args[0].args[1].name).toBe('SimpleClashL');
    expect(result.args[0].args[1].args[0].name).toBe('Blue');
    expect(result.args[1].args[0].name).toBe('200');
    expect(result.args[2].args[0].name).toBe('400');
  });

  it('returns non-shorthand nodes unchanged', () => {
    const root = n('Layers', n('Red'), n('BlastL', n('White')));
    const result = expandTemplate(root);
    expect(result.name).toBe('Layers');
    expect(result.args.length).toBe(2);
  });

  it('recursively expands nested shorthands', () => {
    // Layers<StyleNormalPtr<Red, White, 300, 500>>
    const root = n('Layers', n('StyleNormalPtr', n('Red'), n('White'), n('300'), n('500')));
    const result = expandTemplate(root);
    expect(result.name).toBe('Layers');
    expect(result.args[0].name).toBe('InOutTrL');
  });

  it('does not mutate the original tree', () => {
    const root = n('StyleNormalPtr', n('Red'), n('White'), n('300'), n('500'));
    const originalName = root.name;
    expandTemplate(root);
    expect(root.name).toBe(originalName);
    expect(root.args.length).toBe(4);
  });
});

describe('isExpandable', () => {
  it('returns true for StyleNormalPtr', () => {
    expect(isExpandable(n('StyleNormalPtr', n('Red')))).toBe(true);
  });

  it('returns true for StylePtr', () => {
    expect(isExpandable(n('StylePtr', n('Red')))).toBe(true);
  });

  it('returns true for StyleFirePtr', () => {
    expect(isExpandable(n('StyleFirePtr', n('Red')))).toBe(true);
  });

  it('returns true for StyleRainbowPtr', () => {
    expect(isExpandable(n('StyleRainbowPtr'))).toBe(true);
  });

  it('returns true for StyleStrobePtr', () => {
    expect(isExpandable(n('StyleStrobePtr', n('Red')))).toBe(true);
  });

  it('returns false for already-expanded Layers', () => {
    expect(isExpandable(n('Layers', n('Red')))).toBe(false);
  });

  it('returns true when child is expandable', () => {
    const root = n('InOutTrL', n('StylePtr', n('Red')));
    expect(isExpandable(root)).toBe(true);
  });

  it('returns false for leaf nodes', () => {
    expect(isExpandable(n('Red'))).toBe(false);
  });
});

// ─── 2. Layerize ─

describe('layerizeTemplate', () => {
  it('returns Layers node unchanged', () => {
    const root = n('Layers', n('Red'), n('BlastL', n('White')));
    const result = layerizeTemplate(root);
    expect(result).toBe(root);
  });

  it('returns InOutTrL with Layers first arg unchanged', () => {
    const root = n('InOutTrL',
      n('Layers', n('Red')),
      n('TrWipe', n('300')),
      n('TrWipeIn', n('500')),
    );
    const result = layerizeTemplate(root);
    expect(result).toBe(root);
  });

  it('wraps InOutTrL with non-Layers first arg', () => {
    const root = n('InOutTrL',
      n('AudioFlicker', n('Red'), n('Blue')),
      n('TrWipe', n('300')),
      n('TrWipeIn', n('500')),
    );
    const result = layerizeTemplate(root);
    expect(result.name).toBe('InOutTrL');
    expect(result.args[0].name).toBe('Layers');
    expect(result.args[0].args[0].name).toBe('AudioFlicker');
    // Transition args preserved
    expect(result.args[1].name).toBe('TrWipe');
    expect(result.args[2].name).toBe('TrWipeIn');
  });

  it('wraps a plain style in Layers', () => {
    const root = n('AudioFlicker', n('Red'), n('Blue'));
    const result = layerizeTemplate(root);
    expect(result.name).toBe('Layers');
    expect(result.args.length).toBe(1);
    expect(result.args[0].name).toBe('AudioFlicker');
  });

  it('wraps a simple color in Layers', () => {
    const root = n('Red');
    const result = layerizeTemplate(root);
    expect(result.name).toBe('Layers');
    expect(result.args[0].name).toBe('Red');
  });

  it('does not mutate the original tree', () => {
    const root = n('AudioFlicker', n('Red'), n('Blue'));
    layerizeTemplate(root);
    expect(root.name).toBe('AudioFlicker');
  });
});

describe('isLayerizable', () => {
  it('returns false for Layers root', () => {
    expect(isLayerizable(n('Layers', n('Red')))).toBe(false);
  });

  it('returns false for InOutTrL with Layers first arg', () => {
    const root = n('InOutTrL', n('Layers', n('Red')), n('TrWipe', n('300')));
    expect(isLayerizable(root)).toBe(false);
  });

  it('returns true for plain style', () => {
    expect(isLayerizable(n('AudioFlicker', n('Red'), n('Blue')))).toBe(true);
  });

  it('returns true for InOutTrL with non-Layers first arg', () => {
    const root = n('InOutTrL', n('Red'), n('TrWipe', n('300')));
    expect(isLayerizable(root)).toBe(true);
  });

  it('returns true for bare color', () => {
    expect(isLayerizable(n('Red'))).toBe(true);
  });
});

// ─── 3. Argify ─

/** Argify written C++, so expectations read like the exported code. */
function argify(code: string): string {
  return templateNodeToString(argifyTemplate(parseTemplateString(code)!));
}

describe('argifyTemplate', () => {
  it('gives each color the argument ProffieOS uses for its job', () => {
    expect(
      argify(
        'Layers<AudioFlicker<Blue,Cyan>,BlastL<White>,SimpleClashL<Yellow>,' +
          'LockupTrL<Orange,TrInstant,TrFade<200>,SaberBase::LOCKUP_DRAG>,' +
          'TransitionEffectL<TrConcat<TrInstant,Green,TrFade<300>>,EFFECT_PREON>,' +
          'InOutTrL<TrWipe<250>,TrWipeIn<600>>>',
      ),
    ).toBe(
      'Layers<AudioFlicker<RgbArg<BASE_COLOR_ARG,Blue>,RgbArg<ALT_COLOR_ARG,Cyan>>,' +
        'BlastL<RgbArg<BLAST_COLOR_ARG,White>>,SimpleClashL<RgbArg<CLASH_COLOR_ARG,Yellow>>,' +
        'LockupTrL<RgbArg<DRAG_COLOR_ARG,Orange>,TrInstant,TrFade<200>,SaberBase::LOCKUP_DRAG>,' +
        'TransitionEffectL<TrConcat<TrInstant,RgbArg<PREON_COLOR_ARG,Green>,TrFade<300>>,EFFECT_PREON>,' +
        'InOutTrL<TrWipeX<IgnitionTime<250>>,TrWipeInX<RetractionTime<600>>>>',
    );
  });

  it('leaves the base of older templates to the blade colors', () => {
    expect(argify('SimpleClash<Lockup<Blast<Blue,White>,Red,Yellow>,Green>')).toBe(
      'SimpleClash<Lockup<Blast<RgbArg<BASE_COLOR_ARG,Blue>,RgbArg<BLAST_COLOR_ARG,White>>,' +
        'RgbArg<LOCKUP_COLOR_ARG,Red>,RgbArg<DRAG_COLOR_ARG,Yellow>>,RgbArg<CLASH_COLOR_ARG,Green>>',
    );
  });

  it('never puts an argument where ProffieOS needs a plain number', () => {
    const code = 'Layers<BlastL<Black,200,100,400>,AlphaL<Black,SwingSpeed<400>>,TrFade<300>>';
    expect(argify(code)).toBe(code);
  });

  it('shares an argument between equal colors and leaves the rest when none is free', () => {
    expect(argify('Stripes<1000,1000,Red,Blue,Red>')).toBe(
      'Stripes<1000,1000,RgbArg<BASE_COLOR_ARG,Red>,RgbArg<ALT_COLOR_ARG,Blue>,RgbArg<BASE_COLOR_ARG,Red>>',
    );
    expect(argify('Layers<BlastL<White>,BlastL<Red>>')).toBe(
      'Layers<BlastL<RgbArg<BLAST_COLOR_ARG,White>>,BlastL<Red>>',
    );
    expect(argify('Stripes<1,1,Red,Blue,Green,White,Yellow>')).toMatch(/ALT_COLOR3_ARG,White>,Yellow>$/);
  });

  it('works around arguments already in the style, by name or number', () => {
    expect(argify('Layers<Red,Mix<Int<9>,RgbArg<1,Blue>,Green>>')).toBe(
      'Layers<RgbArg<ALT_COLOR_ARG,Red>,Mix<Int<9>,RgbArg<1,Blue>,RgbArg<ALT_COLOR2_ARG,Green>>>',
    );
    const timed = 'InOutTrL<TrWipe<300>,TrWipeInX<RetractionTime<0>>>';
    expect(argify(timed)).toBe('InOutTrL<TrWipeX<IgnitionTime<300>>,TrWipeInX<RetractionTime<0>>>');
  });

  it('handles a wipe position, Int<> times, off colors, and leaves 0 ms alone', () => {
    expect(argify('InOutTr<Red,TrCenterWipe<300,8000>,TrWipeInX<Int<500>>,Blue>')).toBe(
      'InOutTr<RgbArg<BASE_COLOR_ARG,Red>,TrCenterWipeX<IgnitionTime<300>,Int<8000>>,' +
        'TrWipeInX<RetractionTime<500>>,RgbArg<OFF_COLOR_ARG,Blue>>',
    );
    expect(argify('InOutTrL<TrWipe<0>,TrInstant>')).toBe('InOutTrL<TrWipe<0>,TrInstant>');
  });

  it('changes nothing the second time, and does not mutate its input', () => {
    const node = parseTemplateString('Layers<Red,BlastL<White>,InOutTrL<TrWipe<300>,TrWipeIn<500>>>');
    const before = JSON.stringify(node);
    const once = argifyTemplate(node!);
    expect(JSON.stringify(node)).toBe(before);
    expect(isArgifiable(node!)).toBe(true);
    expect(isArgifiable(once)).toBe(false);
  });

  it('numbers arguments the way the generator does', () => {
    // ProffieOS `styles/edit_mode.h`: a numbered argument counts as its name.
    for (const { index, name } of STANDARD_COLOR_ARGS) {
      const code = `Layers<RgbArg<${index},Red>,RgbArg<${name},Red>>`;
      expect(argify(code)).toBe(code);
    }
    expect(argify('Layers<RgbArg<9,Red>,BlastL<White>>')).toBe('Layers<RgbArg<9,Red>,BlastL<White>>');
    expect(argify('Layers<RgbArg<22,Red>,TransitionEffectL<TrConcat<TrInstant,Blue,TrInstant>,EFFECT_PREON>>'))
      .not.toContain('PREON_COLOR_ARG');
  });
});

// ─── 4. Rotate ─

describe('rotateTemplate', () => {
  it('rotates ColorChange colors forward', () => {
    const root = n('ColorChange',
      n('TrInstant'),
      n('Red'), n('Green'), n('Blue'),
    );
    const result = rotateTemplate(root, 1);
    expect(result.args[0].name).toBe('TrInstant');
    expect(result.args[1].name).toBe('Green');
    expect(result.args[2].name).toBe('Blue');
    expect(result.args[3].name).toBe('Red');
  });

  it('rotates ColorChange colors backward', () => {
    const root = n('ColorChange',
      n('TrInstant'),
      n('Red'), n('Green'), n('Blue'),
    );
    const result = rotateTemplate(root, -1);
    expect(result.args[0].name).toBe('TrInstant');
    expect(result.args[1].name).toBe('Blue');
    expect(result.args[2].name).toBe('Red');
    expect(result.args[3].name).toBe('Green');
  });

  it('rotates ColorChangeLX the same way', () => {
    const root = n('ColorChangeLX',
      n('TrFade', n('300')),
      n('Cyan'), n('Magenta'), n('Yellow'),
    );
    const result = rotateTemplate(root, 1);
    expect(result.args[1].name).toBe('Magenta');
    expect(result.args[2].name).toBe('Yellow');
    expect(result.args[3].name).toBe('Cyan');
  });

  it('returns unchanged when fewer than 2 colors', () => {
    const root = n('ColorChange', n('TrInstant'), n('Red'));
    const result = rotateTemplate(root, 1);
    expect(result.args[1].name).toBe('Red');
  });

  it('returns unchanged when fewer than 3 args', () => {
    const root = n('ColorChange', n('TrInstant'));
    const result = rotateTemplate(root, 1);
    expect(result).toBe(root);
  });

  it('handles 2-color rotation', () => {
    const root = n('ColorChange', n('TrInstant'), n('Red'), n('Blue'));
    const forward = rotateTemplate(root, 1);
    expect(forward.args[1].name).toBe('Blue');
    expect(forward.args[2].name).toBe('Red');
    const backward = rotateTemplate(root, -1);
    expect(backward.args[1].name).toBe('Blue');
    expect(backward.args[2].name).toBe('Red');
  });

  it('finds ColorChange in children recursively', () => {
    const root = n('InOutTrL',
      n('Layers',
        n('ColorChange', n('TrInstant'), n('Red'), n('Green'), n('Blue')),
      ),
      n('TrWipe', n('300')),
    );
    const result = rotateTemplate(root, 1);
    const cc = result.args[0].args[0];
    expect(cc.args[1].name).toBe('Green');
    expect(cc.args[2].name).toBe('Blue');
    expect(cc.args[3].name).toBe('Red');
  });

  it('returns unchanged when no ColorChange present', () => {
    const root = n('Layers', n('Red'), n('BlastL', n('White')));
    const result = rotateTemplate(root, 1);
    expect(result.args[0].name).toBe('Red');
    expect(result.args[1].name).toBe('BlastL');
  });

  it('does not mutate the original tree', () => {
    const root = n('ColorChange', n('TrInstant'), n('Red'), n('Green'), n('Blue'));
    rotateTemplate(root, 1);
    expect(root.args[1].name).toBe('Red');
    expect(root.args[2].name).toBe('Green');
    expect(root.args[3].name).toBe('Blue');
  });

  it('rotates only the first ColorChange found', () => {
    const root = n('Layers',
      n('ColorChange', n('TrInstant'), n('Red'), n('Green')),
      n('ColorChange', n('TrInstant'), n('Cyan'), n('Magenta')),
    );
    const result = rotateTemplate(root, 1);
    // First one rotated
    expect(result.args[0].args[1].name).toBe('Green');
    expect(result.args[0].args[2].name).toBe('Red');
    // Second unchanged
    expect(result.args[1].args[1].name).toBe('Cyan');
    expect(result.args[1].args[2].name).toBe('Magenta');
  });

  it('full rotation cycle returns to original', () => {
    const root = n('ColorChange', n('TrInstant'), n('Red'), n('Green'), n('Blue'));
    let result = root;
    result = rotateTemplate(result, 1);
    result = rotateTemplate(result, 1);
    result = rotateTemplate(result, 1);
    expect(result.args[1].name).toBe('Red');
    expect(result.args[2].name).toBe('Green');
    expect(result.args[3].name).toBe('Blue');
  });
});

describe('isRotatable', () => {
  it('returns true for ColorChange with 3+ args', () => {
    const root = n('ColorChange', n('TrInstant'), n('Red'), n('Blue'));
    expect(isRotatable(root)).toBe(true);
  });

  it('returns true for ColorChangeLX with 3+ args', () => {
    const root = n('ColorChangeLX', n('TrFade', n('300')), n('Red'), n('Blue'));
    expect(isRotatable(root)).toBe(true);
  });

  it('returns false for ColorChange with < 3 args', () => {
    expect(isRotatable(n('ColorChange', n('TrInstant')))).toBe(false);
  });

  it('returns true when child contains ColorChange', () => {
    const root = n('Layers', n('ColorChange', n('TrInstant'), n('Red'), n('Blue')));
    expect(isRotatable(root)).toBe(true);
  });

  it('returns false when no ColorChange', () => {
    expect(isRotatable(n('Layers', n('Red')))).toBe(false);
  });
});

// ─── 5. getApplicableTransformations ─

describe('getApplicableTransformations', () => {
  it('detects all applicable for StyleNormalPtr with ColorChange', () => {
    const root = n('StyleNormalPtr',
      n('ColorChange', n('TrInstant'), n('Red'), n('Blue')),
      n('White'), n('300'), n('500'),
    );
    const t = getApplicableTransformations(root);
    expect(t.expand).toBe(true);
    expect(t.layerize).toBe(true);
    expect(t.argify).toBe(true);
    expect(t.rotate).toBe(true);
  });

  it('nothing applicable for fully-processed Layers', () => {
    const root = n('Layers',
      n('RgbArg', n('1'), n('Red')),
    );
    const t = getApplicableTransformations(root);
    expect(t.expand).toBe(false);
    expect(t.layerize).toBe(false);
    expect(t.argify).toBe(false);
    expect(t.rotate).toBe(false);
  });

  it('only argify for simple Layers with bare values', () => {
    const root = n('Layers',
      n('AudioFlicker', n('Red'), n('Blue')),
      n('SimpleClashL', n('White')),
    );
    const t = getApplicableTransformations(root);
    expect(t.expand).toBe(false);
    expect(t.layerize).toBe(false);
    expect(t.argify).toBe(true);
    expect(t.rotate).toBe(false);
  });
});

// ─── 6. Integration: compound transformations ─

describe('compound transformations', () => {
  it('expand → layerize pipeline', () => {
    // StylePtr<Red> should already produce Layers after expand
    const root = n('StylePtr', n('Red'));
    const expanded = expandTemplate(root);
    expect(expanded.name).toBe('InOutTrL');
    expect(expanded.args[0].name).toBe('Layers');
    // Already layerized by expand, so layerize is a no-op
    const layerized = layerizeTemplate(expanded);
    expect(layerized).toBe(expanded);
  });

  it('layerize → argify pipeline', () => {
    const root = n('AudioFlicker', n('Red'), n('Rgb', n('0'), n('0'), n('255')));
    const result = argifyTemplate(layerizeTemplate(root));
    expect(templateNodeToString(result)).toBe(
      'Layers<AudioFlicker<RgbArg<BASE_COLOR_ARG,Red>,RgbArg<ALT_COLOR_ARG,Rgb<0,0,255>>>>',
    );
  });
});
