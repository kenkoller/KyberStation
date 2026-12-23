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
