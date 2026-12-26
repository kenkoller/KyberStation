// ─── Ready-made pieces for Live code ───

import { checkCode, kindOfName, nodesAt, parameterAt, codeTemplate, type CodeKind, type CodeNode } from './check.js';

export interface CodeSnippet {
  id: string;
  label: string;
  group: 'A new layer' | 'A color' | 'A function' | 'A transition' | 'A whole blade';
  /** `layer` goes on top of the style, `style` replaces it, the rest replace the value at the cursor. */
  kind: 'layer' | 'style' | Extract<CodeKind, 'color' | 'function' | 'transition'>;
  code: string;
}

const whole = (base: string, ...layers: string[]) =>
  `StylePtr<Layers<${[
    base,
    ...layers,
    'ResponsiveBlastL<White>',
    'SimpleClashL<White>',
    'LockupTrL<AudioFlickerL<Yellow>,TrInstant,TrFade<300>,SaberBase::LOCKUP_NORMAL>',
    'ResponsiveDragL<OrangeRed>',
    'ResponsiveLightningBlockL<Strobe<White,AudioFlicker<White,Blue>,50,1>>',
    'ResponsiveMeltL<>',
    'InOutTrL<TrWipe<300>,TrWipeIn<600>>',
  ].join(',')}>>()`;

/** The heart of our letters, column by column, each from the hilt up. */
const HEART = '16,16,0,1069555456,2146467808,2147254264,1073643518,2147368958,2146992124,2145419248,520110016';

export const CODE_SNIPPETS: readonly CodeSnippet[] = [
  { id: 'swing', label: 'Color when you swing', group: 'A new layer', kind: 'layer', code: 'AlphaL<Cyan,SwingSpeed<400>>' },
  { id: 'sound', label: 'Flicker with the sound', group: 'A new layer', kind: 'layer', code: 'AudioFlickerL<White>' },
  { id: 'sparkle', label: 'Sparkles', group: 'A new layer', kind: 'layer', code: 'SparkleL<White,300,1024>' },
  { id: 'spot', label: 'Spot that drifts', group: 'A new layer', kind: 'layer', code: 'AlphaL<White,Bump<Sin<Int<12>>,Int<9000>>>' },
  { id: 'tip', label: 'Colored tip', group: 'A new layer', kind: 'layer', code: 'AlphaL<DeepPink,SmoothStep<Int<26000>,Int<6000>>>' },
  { id: 'emitter', label: 'Glow at the hilt', group: 'A new layer', kind: 'layer', code: 'AlphaL<White,SmoothStep<Int<2500>,Int<-5000>>>' },
  { id: 'clash', label: 'Clash flash', group: 'A new layer', kind: 'layer', code: 'TransitionEffectL<TrConcat<TrInstant,White,TrFade<200>>,EFFECT_CLASH>' },
  { id: 'wave', label: 'Wave on a clash', group: 'A new layer', kind: 'layer', code: 'TransitionEffectL<TrWaveX<Orange,Int<400>,Int<100>,Int<300>,EffectPosition<>>,EFFECT_CLASH>' },
  { id: 'blast', label: 'Blaster bolt', group: 'A new layer', kind: 'layer', code: 'ResponsiveBlastL<White,Int<400>,Int<100>,Int<400>>' },
  { id: 'lockup', label: 'Lockup', group: 'A new layer', kind: 'layer', code: 'LockupTrL<AudioFlickerL<White>,TrInstant,TrFade<300>,SaberBase::LOCKUP_NORMAL>' },
  // 16 by 16 dots: enough for a shape, and it shows how such a layer is written.
  { id: 'air', label: 'A heart in the air when you swing', group: 'A new layer', kind: 'layer', code: `AlphaL<Red,InTheAirF<AirPicture<${HEART}>,40>>` },
  { id: 'breathe', label: 'Breathing dark', group: 'A new layer', kind: 'layer', code: 'AlphaL<Black,Scale<Sin<Int<20>>,Int<0>,Int<20000>>>' },

  { id: 'rgb', label: 'Your own color', group: 'A color', kind: 'color', code: 'Rgb<0,140,255>' },
  { id: 'mix', label: 'Two colors mixed', group: 'A color', kind: 'color', code: 'Mix<Int<16384>,Blue,Magenta>' },
  { id: 'gradient', label: 'Gradient', group: 'A color', kind: 'color', code: 'Gradient<Blue,Magenta>' },
  { id: 'flicker', label: 'Two colors with the sound', group: 'A color', kind: 'color', code: 'AudioFlicker<Blue,DeepSkyBlue>' },
  { id: 'stripes', label: 'Moving stripes', group: 'A color', kind: 'color', code: 'Stripes<8000,-1500,Blue,DeepSkyBlue,Rgb<0,0,90>>' },
  { id: 'fire', label: 'Fire', group: 'A color', kind: 'color', code: 'StaticFire<Red,Yellow>' },
  { id: 'tilt', label: 'Changes with the angle', group: 'A color', kind: 'color', code: 'Mix<BladeAngle<>,Blue,Red>' },

  { id: 'int', label: 'A fixed number', group: 'A function', kind: 'function', code: 'Int<16384>' },
  { id: 'swing-f', label: 'Follows the swing', group: 'A function', kind: 'function', code: 'SwingSpeed<400>' },
  { id: 'angle-f', label: 'Follows the angle', group: 'A function', kind: 'function', code: 'BladeAngle<>' },
  { id: 'twist-f', label: 'Follows the roll of the hilt', group: 'A function', kind: 'function', code: 'TwistAngle<>' },
  { id: 'sound-f', label: 'Follows the sound', group: 'A function', kind: 'function', code: 'SmoothSoundLevel' },
  { id: 'sin-f', label: 'Swells up and down', group: 'A function', kind: 'function', code: 'Sin<Int<20>>' },
  { id: 'trigger-f', label: 'Rises on a clash', group: 'A function', kind: 'function', code: 'Trigger<EFFECT_CLASH,Int<50>,Int<200>,Int<600>>' },

  { id: 'fade', label: 'Fade', group: 'A transition', kind: 'transition', code: 'TrFade<300>' },
  { id: 'wipe', label: 'Hilt to tip', group: 'A transition', kind: 'transition', code: 'TrWipe<300>' },
  { id: 'wipe-in', label: 'Tip to hilt', group: 'A transition', kind: 'transition', code: 'TrWipeIn<300>' },
  { id: 'center', label: 'From the middle', group: 'A transition', kind: 'transition', code: 'TrCenterWipe<300>' },
  { id: 'spark', label: 'Wipe with a spark', group: 'A transition', kind: 'transition', code: 'TrWipeSparkTip<White,300>' },
  { id: 'steps', label: 'Flash, then fade', group: 'A transition', kind: 'transition', code: 'TrConcat<TrInstant,White,TrFade<300>>' },

  { id: 'steady', label: 'Steady blade', group: 'A whole blade', kind: 'style', code: whole('AudioFlicker<Blue,Rgb<0,0,170>>') },
  { id: 'unstable', label: 'Unstable blade', group: 'A whole blade', kind: 'style', code: whole('StaticFire<BrownNoiseFlicker<Red,Black,50>,RandomPerLEDFlicker<Rgb<90,0,0>,Rgb<60,0,0>>,0,6,10,1000,2>') },
  { id: 'reactive', label: 'Blade that answers a swing', group: 'A whole blade', kind: 'style', code: whole('Mix<SwingSpeed<400>,Rgb<0,60,255>,Cyan>', 'AlphaL<White,Scale<SwingAcceleration<100>,Int<0>,Int<20000>>>') },
];

export interface SnippetEdit {
  start: number;
  end: number;
  text: string;
}

const find = (node: CodeNode, test: (n: CodeNode) => boolean): CodeNode | undefined =>
  test(node) ? node : node.args.map((arg) => find(arg, test)).find(Boolean);

/** Where a snippet goes in this code, or null when the cursor isn't on a value it can replace. */
export function placeSnippet(code: string, cursor: number, snippet: CodeSnippet): SnippetEdit | null {
  const { root } = checkCode(code);
  if (snippet.kind === 'style' || !root) return snippet.kind === 'style' ? { start: 0, end: code.length, text: snippet.code } : null;
  const path = nodesAt(root, cursor);

  if (snippet.kind === 'layer') {
    const layers = [...path].reverse().find((n) => n.name === 'Layers' && n.close !== undefined)
      ?? find(root, (n) => n.name === 'Layers' && n.close !== undefined);
    if (layers) {
      // The layer that lights the blade up has to stay on top.
      const onOff = layers.args.find((n) => /^InOut(TrL|HelperL|SparkTip)/.test(n.name));
      if (onOff) return { start: onOff.start, end: onOff.start, text: `${snippet.code}, ` };
      const last = layers.args[layers.args.length - 1];
      return last ? { start: last.end, end: last.end, text: `, ${snippet.code}` } : null;
    }
    const base = kindOfName(root.name) === 'style' ? root.args[0] : root;
    if (!base || kindOfName(base.name) !== 'color') return null;
    return { start: base.start, end: base.end, text: `Layers<${code.slice(base.start, base.end)}, ${snippet.code}>` };
  }

  // The innermost value at the cursor that this kind of thing may stand in for.
  for (let i = path.length - 1; i > 0; i--) {
    const parent = path[i - 1]!;
    const template = codeTemplate(parent.name);
    const wanted = template && parameterAt(template, parent.args.indexOf(path[i]!))?.kind;
    if (wanted === snippet.kind || (wanted === 'style' && snippet.kind === 'color')) {
      return { start: path[i]!.start, end: path[i]!.end, text: snippet.code };
    }
  }
  return null;
}
