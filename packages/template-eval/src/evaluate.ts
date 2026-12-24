// ─── Template Evaluator ───
// Takes a parsed TemplateNode tree and produces a runnable StyleTemplate
// by resolving names through the registry and instantiating classes.

import type { TemplateNode, StyleTemplate } from './types.js';
import { IntegerLiteral } from './BaseStyle.js';
import { getTemplate } from './registry.js';
import { parseTemplateString } from './parser.js';
import { buildStyle } from './templates/core.js';

/**
 * Build a runnable style from a parsed template.
 *
 * @throws Error on an unknown name or arguments that don't fit.
 */
export function evaluateTemplate(node: TemplateNode): StyleTemplate {
  return buildStyle(() => build(node));
}

function build(node: TemplateNode): StyleTemplate {
  if (/^-?\d/.test(node.name)) return new IntegerLiteral(Number(node.name));

  // Edit Mode argument constants (`BASE_COLOR_ARG`, …) in RgbArg / IntArg.
  // Only the menu on the saber uses them; the default value is what shows.
  if (/^[A-Z][A-Z0-9_]*_ARG$/.test(node.name)) return new IntegerLiteral(0);

  // <Base, Color, In, Out, Effect, N> is a layer over Base.
  if (node.name === 'MultiTransitionEffect') {
    const [base, color, begin, end, ...rest] = node.args;
    const call = (name: string, ...args: (TemplateNode | undefined)[]): TemplateNode =>
      ({ name, args: args.filter((a): a is TemplateNode => a !== undefined) });
    return build(call('Layers', base, call('MultiTransitionEffectL', call('TrConcat', begin, color, end), ...rest)));
  }
  // Runs several copies of its transition, so it needs that many built.
  if (node.name === 'MultiTransitionEffectL' && node.args.length >= 2) {
    const [transition, effect, count] = node.args as [TemplateNode, TemplateNode, TemplateNode?];
    const copies = Math.max(1, Math.min(16, Number(count?.name ?? 3) || 3));
    return getTemplate(node.name)!([build(effect), ...Array.from({ length: copies }, () => build(transition))]);
  }

  const create = getTemplate(node.name);
  if (!create) throw new Error(`Unknown template: "${node.name}"`);
  return create(node.args.map(build));
}

/**
 * Parse and evaluate a ProffieOS C++ template string in one call.
 *
 * @param input e.g. "Layers<Red, AudioFlicker<Blue, White>>"
 * @returns A StyleTemplate ready for run() + getColor() per-LED evaluation
 * @throws Error on parse failure or unknown template name
 */
export function evaluateTemplateString(input: string): StyleTemplate {
  const node = parseTemplateString(input);
  if (!node) {
    throw new Error(`Failed to parse template string: "${input}"`);
  }
  return evaluateTemplate(node);
}
