// What a config.h may contain before we hand it to the compiler.
//
// Compiling doesn't run anything, but C++ can still read files while it
// compiles (`#include "/etc/passwd"`, `asm(".incbin …")`). So a config.h may
// only include ProffieOS's own headers and may not use the few words that
// reach outside the language.

/** The largest deck we have built (99 designs) is about 700 KB. */
export const MAX_BYTES = 1_500_000;

const DIRECTIVES = new Set(['define', 'undef', 'if', 'ifdef', 'ifndef', 'elif', 'else', 'endif', 'include', 'error', 'warning']);
const FORBIDDEN = /\b(asm|__asm|__asm__|_Pragma|__pragma|__has_include\w*|__has_embed|__attribute|__attribute__)\b/;
const BOARDS = { 'proffieboard_v2_config.h': 'v2', 'proffieboard_v3_config.h': 'v3' };
const PROFFIEOS_HEADER = /^\.\.\/((?:props|styles|functions|transitions|blades|buttons|common|display|sound|motion)\/\w+\.h)$/;

/** The code without comments. Texts become `"0"`, `"1"`, … so nothing inside them is taken for code. */
function strip(source) {
  // The compiler joins lines that end in a backslash first, so we do too.
  const text = source.replace(/\\[ \t]*\r?\n/g, '').replace(/\r\n?/g, '\n');
  const texts = [];
  let code = '';
  for (let i = 0; i < text.length; ) {
    const two = text.slice(i, i + 2);
    if (two === '//') {
      const end = text.indexOf('\n', i);
      i = end < 0 ? text.length : end;
    } else if (two === '/*') {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) return { problem: 'A comment starts with /* and never ends.' };
      code += ' ';
      i = end + 2;
    } else if (text[i] === '"' || text[i] === "'") {
      const quote = text[i];
      if (quote === '"' && /(?:^|\W)(?:u8|[uUL])?R$/.test(code.slice(-4))) return { problem: 'Raw strings, R"…", are not allowed.' };
      let end = i + 1;
      while (end < text.length && text[end] !== quote && text[end] !== '\n') end += text[end] === '\\' ? 2 : 1;
      if (text[end] !== quote) {
        const line = code.split('\n').length;
        return { problem: `A text in quotes never ends, around line ${line}.` };
      }
      code += quote + texts.length + quote;
      texts.push(text.slice(i + 1, end));
      i = end + 1;
    } else {
      code += text[i++];
    }
  }
  return { code, texts };
}

/**
 * Checks a config.h.
 * @param {unknown} source the file
 * @param {(header: string) => boolean} exists whether ProffieOS has this header, e.g. `props/saber.h`
 * @returns {{ board: 'v2' | 'v3' } | { problem: string }}
 */
export function checkConfig(source, exists) {
  if (typeof source !== 'string' || !source.trim()) return { problem: 'The settings file is empty.' };
  if (Buffer.byteLength(source) > MAX_BYTES) return { problem: 'The settings file is too long.' };
  if (source.includes('\0')) return { problem: 'This is not a text file.' };

  const { code, texts, problem } = strip(source);
  if (problem) return { problem };
  if (code.includes('\\')) return { problem: 'A backslash outside a text is not allowed.' };
  if (code.includes('##') || code.includes('%:')) return { problem: 'Joining words with ## is not allowed.' };
  const word = FORBIDDEN.exec(code)?.[1];
  if (word) return { problem: `The word ${word} is not allowed.` };

  const boards = new Set();
  for (const line of code.split('\n')) {
    if (!line.trimStart().startsWith('#')) continue;
    const [, name = '', rest = ''] = /^\s*#\s*(\w*)\s*(.*?)\s*$/.exec(line) ?? [];
    if (name === '' && rest === '') continue;
    if (name === 'pragma' && rest === 'once') continue;
    if (!DIRECTIVES.has(name)) return { problem: `#${name || rest} is not allowed.` };
    if (name !== 'include') continue;
    const file = texts[/^"(\d+)"$/.exec(rest)?.[1] ?? -1];
    if (file === undefined) return { problem: 'Only files of ProffieOS can be included.' };
    if (Object.hasOwn(BOARDS, file)) boards.add(BOARDS[file]);
    else {
      const header = PROFFIEOS_HEADER.exec(file)?.[1];
      if (!header || !exists(header)) return { problem: `ProffieOS has no file ${file.slice(0, 80)} to include.` };
    }
  }
  if (boards.size !== 1) return { problem: 'The settings file has to be for a Proffieboard V2 or V3, and say which.' };
  return { board: [...boards][0] };
}
