// The words people read on screen: no em dashes, none of our own words for
// things, no version tags. Read from the source, so a new page is covered too.

import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = join(__dirname, '../../..');
const FOLDERS = [
  'apps/web/app', 'apps/web/components', 'apps/web/hooks', 'apps/web/lib', 'apps/web/stores',
  'packages/boards/src', 'packages/engine/src', 'packages/hardware-profiles/src', 'packages/sound/src',
  'packages/codegen/src/emitters/runtimeVerbs.ts', 'packages/codegen/src/parser',
];

/** Being rewritten on another branch (live code page). Take them out of here once that is in. */
const LATER = /editor\/(CodeOutput|ImportStatusBanner)\.tsx$/;
/** Text nobody reads on a page: shader code and tests. */
const SKIP = /postprocessing\/|\/(node_modules|dist|tests|__tests__)\/|\.test\./;

const files = (path: string): string[] =>
  /\.tsx?$/.test(path)
    ? [path]
    : readdirSync(path, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(path, e.name)) : /\.tsx?$/.test(e.name) ? [join(path, e.name)] : []);

interface Text { where: string; text: string }

/** Every string and every piece of JSX text, without imports, console messages and class names. */
function texts(file: string): Text[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const out: Text[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isCallExpression(node) && /^(console\.|import$)/.test(node.expression.getText())) return;
    if (ts.isJsxAttribute(node) && /^(className|id|key|href|htmlFor|d|data-.*)$/.test(node.name.getText())) return;
    if (
      ts.isStringLiteralLike(node) || ts.isJsxText(node) ||
      ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)
    ) {
      out.push({
        where: `${relative(ROOT, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
        text: node.text.replace(/\s+/g, ' ').trim(),
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

const ALL = FOLDERS.flatMap((f) => files(join(ROOT, f))).filter((f) => !SKIP.test(f) && !LATER.test(f)).flatMap(texts);
const found = (pattern: RegExp, sentence = true): string[] =>
  // A single word in quotes is a name in the code; people read phrases.
  ALL.filter((t) => pattern.test(t.text) && (!sentence || t.text.includes(' '))).map((t) => `${t.where} ${t.text.slice(0, 90)}`);

describe('words on screen', () => {
  it('reads a good part of the app', () => {
    expect(ALL.length).toBeGreaterThan(5000);
  });

  it('has no em dashes', () => {
    expect(found(/—|&mdash;/, false)).toEqual([]);
  });

  it('uses no names from our own code', () => {
    expect(found(/\bcolumn [ab]\b|\bworkbench\b|\bcodegen\b|\btopology\b/i)).toEqual([]);
  });

  it('names no version of KyberStation', () => {
    expect(found(/\bv[01]\.\d+(\.\d+)?\b/)).toEqual([]);
  });
});

describe('theme colors', () => {
  it('are written so a browser takes them', () => {
    // They hold "74 158 255", so rgba(var(--accent), 0.5) is no color and the
    // whole rule is dropped. It is rgb(var(--accent) / 0.5).
    const sources = ['app', 'components', 'lib'].flatMap((f) => files(join(ROOT, 'apps/web', f)));
    const wrong = [...sources, join(ROOT, 'apps/web/app/globals.css')].filter((f) => /rgba\(var\(--[\w-]+\),/.test(readFileSync(f, 'utf8')));
    expect(wrong).toEqual([]);
  });
});
