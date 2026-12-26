// ─── Designs driven by their own code ───
//
// A design carries hand-written ProffieOS code in `importedRawCode`, the same
// field an imported style uses, so save, share, undo and every export already
// know it. This file is about making the preview show that code.

import {
  checkCode,
  codeTemplate,
  codeWords,
  formatCode,
  generateStyleCode,
  kindOfName,
  parameterAt,
  parseStyleCode,
  reconstructConfig,
  shortenCode,
  type CodeKind,
  type CodeNode,
} from '@kyberstation/codegen';
import { isRegistered } from '@kyberstation/template-eval';
import type { BladeConfig } from '@kyberstation/engine';

export const LIVE_CODE = 'Live code';
/** `importedSource` of presets that are written in code (`coded.ts` in the presets package). */
export const PRESET_CODE = 'KyberStation';

/** Keep the last few answers: the engine asks every frame. */
function remember<K, V>(work: (key: K) => V, keep = 40): (key: K) => V {
  const answers = new Map<K, V>();
  return (key) => {
    if (answers.has(key)) return answers.get(key)!;
    const answer = work(key);
    if (answers.size >= keep) answers.delete(answers.keys().next().value!);
    answers.set(key, answer);
    return answer;
  };
}

/** The style code this design exports, laid out for reading. */
export function designCode(config: BladeConfig): string {
  if (config.importedRawCode) return config.importedRawCode;
  try {
    return formatCode(generateStyleCode(config, { comments: false }));
  } catch {
    return '';
  }
}

export interface PreviewCode {
  /** What the preview runs. */
  code: string;
  /** Templates in the code that the preview can't run and leaves out. */
  leftOut: string[];
}

// Something harmless of the right kind, so the rest of the style still shows.
const STAND_IN: Record<CodeKind, string> = {
  color: 'AlphaL<Black,Int<0>>',
  function: 'Int<0>',
  transition: 'TrInstant',
  number: '1',
  effect: 'EFFECT_BOOT',
  lockup: 'SaberBase::LOCKUP_NONE',
  fire: 'FireConfig<0,0,0>',
  style: 'Black',
  argument: '1',
  picture: 'AirPicture<1,1,0,0>',
  any: 'Int<0>',
};
const effectNames = new Set(codeWords().filter((w) => w.kind === 'effect').map((w) => w.name));

/** The code with the parts our preview can't run replaced. The export never uses this. */
export const previewCode = remember((code: string): PreviewCode => {
  const { root } = checkCode(code);
  if (!root) return { code, leftOut: [] };
  const swaps: Array<{ start: number; end: number; text: string }> = [];
  const leftOut = new Set<string>();
  const visit = (node: CodeNode, wanted: CodeKind) => {
    const kind = kindOfName(node.name);
    if (kind !== 'number' && kind !== 'argument' && !isRegistered(node.name)) {
      swaps.push({ start: node.start, end: node.end, text: STAND_IN[kind ?? wanted] });
      // An effect that never happens here changes nothing you could miss.
      if (!effectNames.has(node.name)) leftOut.add(node.name);
      return;
    }
    const template = codeTemplate(node.name);
    node.args.forEach((arg, i) => visit(arg, (template && parameterAt(template, i)?.kind) ?? 'any'));
  };
  visit(root, 'color');
  const out = swaps.reduceRight((text, swap) => text.slice(0, swap.start) + swap.text + text.slice(swap.end), code);
  return { code: out, leftOut: [...leftOut] };
});

export interface CodeTiming {
  /** What the preview draws instead of the code's InOutTrL. */
  change: Partial<Pick<BladeConfig, 'ignition' | 'retraction' | 'ignitionMs' | 'retractionMs'>>;
  /** The preview has no picture of this way to light up or turn off. */
  ignitionUnknown: boolean;
  retractionUnknown: boolean;
  /** Nothing in the code turns the blade off. */
  staysLit: boolean;
}

const has = (node: CodeNode, test: RegExp): boolean => test.test(node.name) || node.args.some((arg) => has(arg, test));

/** How the code lights up and turns off. */
export const codeTiming = remember((code: string): CodeTiming => {
  const none: CodeTiming = { change: {}, ignitionUnknown: false, retractionUnknown: false, staysLit: false };
  const { root } = checkCode(code);
  if (!root) return none;
  const readyMade = /^Style(Normal|Fire|Rainbow|Strobe)Ptr$/.test(root.name);
  const staysLit = !readyMade && !has(root, /^(InOut|IgnitionDelay|RetractionDelay)/);
  const { ast } = parseStyleCode(code);
  if (!ast) return { ...none, staysLit };
  const { ignition, retraction, ignitionMs, retractionMs } = reconstructConfig(ast);
  const drawn = has(root, /^InOutTrL$/);
  return {
    change: {
      ...(ignition && { ignition }),
      ...(retraction && { retraction }),
      ...(ignitionMs && { ignitionMs }),
      ...(retractionMs && { retractionMs }),
    },
    ignitionUnknown: drawn && !ignition,
    retractionUnknown: drawn && !retraction,
    staysLit,
  };
});

const seen = new WeakMap<BladeConfig, BladeConfig>();

/**
 * The design as the preview has to play it. The engine draws lighting up and
 * turning off from the design's own settings, so code brings its own here.
 */
export function previewConfig(config: BladeConfig): BladeConfig {
  if (!config.importedRawCode) return config;
  let answer = seen.get(config);
  if (!answer) {
    answer = { ...config, ...codeTiming(config.importedRawCode).change };
    // Code that isn't one StylePtr can't be shortened, on the saber or here.
    if (shortenCode(config.importedRawCode, 0.5) === null) answer.litPart = undefined;
    seen.set(config, answer);
  }
  return answer;
}
