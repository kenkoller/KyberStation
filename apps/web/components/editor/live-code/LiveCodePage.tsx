'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CODE_SNIPPETS,
  checkCode,
  codeHelp,
  codeTemplate,
  formatCode,
  nodesAt,
  placeAt,
  placeSnippet,
  unreliableForms,
  type CodeProblem,
} from '@kyberstation/codegen';
import { Button } from '@/components/editor/composition/parts';
import { TemplateTreePanel } from '@/components/editor/template-tree/TemplateTreePanel';
import { codeTiming, designCode, previewCode } from '@/lib/liveCode';
import { fromHex, toHex } from '@/lib/simple/design';
import { getPresetLoadCount, useBladeStore } from '@/stores/bladeStore';
import { editorText, openProblems, useLiveCodeStore } from '@/stores/liveCodeStore';
import { useUIStore } from '@/stores/uiStore';
import { CodeEditor, nudged, type CodeEditorHandle } from './CodeEditor';
import { KIND_LABEL } from './complete';
import { writtenColors, type WrittenColor } from './paint';

/** Long enough to finish a number, short enough to feel live. */
const WAIT_MS = 250;
const GROUPS = [...new Set(CODE_SNIPPETS.map((s) => s.group))];
const FIELD = 'min-h-[28px] px-2 py-1 rounded text-ui-sm bg-bg-deep border border-border-light text-text-primary';

/** Write code beside the blade: as text, or as a tree of its parts. */
export function LiveCodePage() {
  const [view, setView] = useState<'text' | 'tree'>('text');
  const driven = useBladeStore((s) => Boolean(s.config.importedRawCode));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1" role="group" aria-label="Show the code as">
        {([['text', 'Text', 'The code itself, to read and type in'], ['tree', 'Parts', 'The same code as a list of parts you can open, move and change']] as const).map(([id, label, title]) => (
          <button key={id} type="button" title={title} aria-pressed={view === id} onClick={() => setView(id)}
            className={`min-h-[28px] px-3 rounded text-ui-sm border transition-colors ${view === id ? 'border-accent text-accent bg-accent-dim' : 'border-border-subtle text-text-secondary hover:text-text-primary'}`}>
            {label}
          </button>
        ))}
      </div>
      {view === 'text' ? <CodeText /> : driven ? <TemplateTreePanel /> : (
        <p className="text-ui-sm text-text-secondary">
          The controls drive this blade. Change something in the text first, then its parts can be moved and edited here.
        </p>
      )}
    </div>
  );
}

function CodeText() {
  const config = useBladeStore((s) => s.config);
  const { draft, ownNames, setAside, type, apply, discard, allowName, useControls, useCodeAgain } = useLiveCodeStore();
  const previewError = useUIStore((s) => s.previewError);
  const editor = useRef<CodeEditorHandle>(null);
  const [cursor, setCursor] = useState(0);
  const [hint, setHint] = useState('');
  const statusId = useId();

  const designText = useMemo(() => designCode(config), [config]);
  const code = editorText(draft, designText);
  const checked = useMemo(() => checkCode(code), [code]);
  const driven = Boolean(config.importedRawCode);
  const problems = useMemo(() => openProblems(checked.problems, code, ownNames), [checked, code, ownNames]);
  const touched = code !== designText;
  // One at a time: a list would cover the code.
  const [shown, setShown] = useState(-1);
  const problem = problems.find((p) => p.start === shown) ?? problems[0];

  // The blade follows once you pause, and when you leave the page.
  useEffect(() => {
    if (!draft) return undefined;
    const timer = setTimeout(apply, WAIT_MS);
    return () => clearTimeout(timer);
  }, [draft, ownNames, apply]);
  useEffect(() => () => { apply(); }, [apply]);

  const change = (text: string) => {
    setHint('');
    type(text);
  };
  const lineOf = (at: number) => code.slice(0, at).split('\n').length;

  const insert = (id: string) => {
    const snippet = CODE_SNIPPETS.find((s) => s.id === id);
    if (!snippet) return;
    const place = placeSnippet(code, cursor, snippet);
    if (place) {
      setHint('');
      editor.current?.replace(place.start, place.end, place.text, [0, place.text.length]);
    } else {
      setHint(
        snippet.kind === 'layer' ? 'Fix the code first, then a layer can be added.'
        : `Put the cursor on the ${snippet.kind} you want to replace, then insert again.`,
      );
    }
  };

  const format = () => {
    const tidy = formatCode(code);
    if (tidy.trim() !== code.trim()) editor.current?.replace(0, code.length, tidy.trimEnd(), [0, 0]);
  };

  // Picking a color must leave the focus in the picker, so this goes around the field.
  const recolor = (color: WrittenColor, hex: string) => {
    const { r, g, b } = fromHex(hex);
    change(`${code.slice(0, color.start)}Rgb<${r},${g},${b}>${code.slice(color.end)}`);
  };

  const colors = useMemo(() => writtenColors(checked.root), [checked]);
  const preview = useMemo(() => (checked.root && problems.length === 0 ? previewCode(code) : null), [checked, problems, code]);
  const unreliable = useMemo(() => unreliableForms(checked.root), [checked]);
  const timing = useMemo(() => (checked.root && problems.length === 0 ? codeTiming(code) : null), [checked, problems, code]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Insert" title="Puts a ready piece of code where the cursor is" value="" onChange={(e) => insert(e.target.value)} className={FIELD}>
          <option value="">Insert…</option>
          {GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {CODE_SNIPPETS.filter((s) => s.group === group).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </optgroup>
          ))}
        </select>
        <Button onClick={format} title="Break the code into indented lines">Format</Button>
        {touched && problems.length > 0 && <Button onClick={discard} title="Go back to the code the blade shows now">Drop my changes</Button>}
        {driven && <Button onClick={useControls} title="The design's own settings drive the blade again">Go back to the controls</Button>}
        {!driven && setAside?.design === getPresetLoadCount() && <Button onClick={useCodeAgain}>Use my code again</Button>}
      </div>

      <p id={statusId} role="status" className={`text-ui-sm ${problems.length > 0 && touched ? 'text-text-primary' : 'text-text-secondary'}`}>
        {hint || (
          problems.length > 0 && touched
            ? `${problems.length === 1 ? 'One thing' : `${problems.length} things`} to fix. Until then the blade, Save and every export keep ${driven ? 'the last code that worked' : 'what the controls make'}.`
            : driven
              ? 'This code drives the blade. Save, share and every export use it. The controls on the other pages don’t change it.'
              : 'The controls drive this blade, and this is the code they make. Change it and your code takes over.'
        )}
      </p>

      <div className="rounded border border-border-light bg-bg-deep">
        <CodeEditor ref={editor} code={code} checked={checked} problems={problems} cursor={Math.min(cursor, code.length)}
          onCursor={setCursor} onChange={change} describedBy={statusId} />
        <div className="sticky bottom-0 z-20 rounded-b bg-bg-surface">
          {problem && (
            <Problem problem={problem} line={lineOf(problem.start)} count={problems.length}
              onShow={() => editor.current?.select(problem.start, problem.end)}
              onNext={() => {
                const next = problems[(problems.indexOf(problem) + 1) % problems.length]!;
                setShown(next.start);
                editor.current?.select(next.start, next.end);
              }}
              onFix={problem.fix ? () => editor.current?.replace(problem.start, problem.end, problem.fix!) : undefined}
              onKeep={problem.unknownName ? () => allowName(code.slice(problem.start, problem.end)) : undefined} />
          )}
        <CursorHelp code={code} cursor={cursor} checkedRoot={checked.root}
          onNudge={(by) => {
            const next = nudged(code, cursor, by);
            if (next) editor.current?.replace(next.start, next.end, next.text, [0, next.text.length]);
          }}
          color={colors.find((c) => cursor >= c.start && cursor <= c.end)} onPick={recolor} />
        </div>
      </div>

      {preview && timing && (
        <Notes
          notes={[
            preview.leftOut.length > 0 &&
              `The preview can’t run ${preview.leftOut.join(', ')} and leaves ${preview.leftOut.length === 1 ? 'it' : 'them'} out. ProffieOS may still play ${preview.leftOut.length === 1 ? 'it' : 'them'} on the saber.`,
            driven && previewError && 'The preview can’t run this code, so the blade shows an approximation. It may still be right for the saber.',
            timing.staysLit && 'Nothing in this code turns the blade off. Add InOutTrL with two transitions as the last layer.',
            (timing.ignitionUnknown || timing.retractionUnknown) &&
              `The preview has no picture of this way to ${timing.ignitionUnknown ? 'light up' : 'turn off'}, so it plays the design’s own. The saber plays your code.`,
            unreliable.length > 0 &&
              `${unreliable.join(' and ')} can miss the effect on a saber. Leave the < > empty and put it in a layer that plays the effect, such as TransitionEffectL, or use Trigger<> instead.`,
            ownNames.some((name) => code.includes(name)) &&
              'This code uses names that are not in ProffieOS 7.12. It compiles only if your copy has them.',
          ].filter((note): note is string => Boolean(note))}
        />
      )}

      <Colors code={code} colors={colors} onPick={recolor} onShow={(c) => editor.current?.select(c.start, c.end)} />

      <p className="text-ui-xs text-text-muted">
        Ctrl+Space suggests names. Alt+Up and Alt+Down change the number at the cursor, with Shift ten times as far.
        Names and rules are those of ProffieOS 7.12.
      </p>
    </div>
  );
}

function Problem({ problem, line, count, onShow, onNext, onFix, onKeep }: {
  problem: CodeProblem; line: number; count: number; onShow: () => void; onNext: () => void; onFix?: () => void; onKeep?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-l-2 border-border-subtle px-2 py-1" style={{ borderLeftColor: 'rgb(var(--status-error))' }}>
      <button type="button" onClick={onShow} title="Show it in the code" className="flex-1 basis-52 min-h-[28px] text-left text-ui-sm text-text-primary hover:text-accent">
        <span className="text-text-secondary">Line {line}: </span>{problem.message}
      </button>
      {onFix && <Button onClick={onFix}>Change to {problem.fix}</Button>}
      {onKeep && <Button onClick={onKeep} title="For a template you added to your own ProffieOS">It’s my own template</Button>}
      {count > 1 && <Button onClick={onNext}>Next of {count}</Button>}
    </div>
  );
}

function Notes({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;
  return (
    <ul aria-label="Good to know" className="flex flex-col gap-1 rounded border border-border-subtle border-l-2 px-3 py-2 text-ui-sm text-text-primary"
      style={{ borderLeftColor: 'rgb(var(--status-warn))' }}>
      {notes.map((note) => <li key={note}>{note}</li>)}
    </ul>
  );
}

/** What the template at the cursor takes, and buttons for the number there. */
function CursorHelp({ code, cursor, checkedRoot, onNudge, color, onPick }: {
  code: string; cursor: number; checkedRoot: ReturnType<typeof checkCode>['root']; onNudge: (by: number) => void;
  color?: WrittenColor; onPick: (color: WrittenColor, hex: string) => void;
}) {
  const path = nodesAt(checkedRoot, cursor);
  const node = path[path.length - 1];
  const number = node && /^-?\d+$/.test(node.name) ? node.name : null;
  // On a name, explain it. Between brackets, explain what they belong to.
  const onName = node && cursor <= node.nameEnd && codeTemplate(node.name) ? node.name : null;
  const place = placeAt(code, cursor);
  const name = onName ?? place?.name;
  const template = name ? codeTemplate(name) : undefined;
  const at = !onName && template && place ? Math.min(place.index, template.takes.length - 1) : -1;

  return (
    <div className="flex min-h-[44px] flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-subtle px-3 py-1 text-ui-xs text-text-secondary">
      {color && (
        <input type="color" aria-label="Change the color at the cursor" value={toHex({ r: color.rgb[0], g: color.rgb[1], b: color.rgb[2] })}
          onChange={(e) => onPick(color, e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-border-light bg-transparent" />
      )}
      {number && (
        <span className="flex items-center gap-1">
          <button type="button" aria-label="Lower the number" onClick={() => onNudge(-1)} className="h-7 w-7 rounded border border-border-light text-ui-sm text-text-primary hover:border-accent">−</button>
          <span className="min-w-[3rem] text-center font-mono text-text-primary">{number}</span>
          <button type="button" aria-label="Raise the number" onClick={() => onNudge(1)} className="h-7 w-7 rounded border border-border-light text-ui-sm text-text-primary hover:border-accent">+</button>
        </span>
      )}
      {template ? (
        <span className="min-w-0 flex-1 basis-60">
          <span className="font-mono text-text-primary">{template.name}</span>
          {template.takes.length > 0 && (
            <span>
              {' takes '}
              {template.takes.map((p, i) => (
                <span key={p.name}>
                  {i > 0 && ', '}
                  <span className={i === at ? 'font-semibold text-text-primary underline underline-offset-2' : ''}>
                    {p.name.toLowerCase().replaceAll('_', ' ')} ({KIND_LABEL[p.kind]}{p.rest ? ', any number' : p.optional ? ', optional' : ''})
                  </span>
                </span>
              ))}.
            </span>
          )}
          {codeHelp(template.name) && <span> {codeHelp(template.name)}</span>}
        </span>
      ) : <span>Put the cursor on a name to see what it does.</span>}
    </div>
  );
}

/** Every color in the code. Picking one changes it in place. */
function Colors({ code, colors, onPick, onShow }: {
  code: string; colors: WrittenColor[]; onPick: (color: WrittenColor, hex: string) => void; onShow: (color: WrittenColor) => void;
}) {
  if (colors.length === 0) return null;
  const MOST = 60;
  return (
    <section aria-label="Colors in the code" className="flex flex-col gap-1">
      <h3 className="text-ui-sm text-text-secondary">Colors in the code</h3>
      <ul className="flex flex-wrap gap-2" data-help="code-color">
        {colors.slice(0, MOST).map((color, i) => {
          const [r, g, b] = color.rgb;
          const text = code.slice(color.start, color.end).replace(/\s+/g, '');
          return (
            <li key={i} className="flex items-center gap-1 rounded border border-border-subtle pr-1">
              <input type="color" aria-label={`Change color ${i + 1}, ${text}`} value={toHex({ r, g, b })}
                onChange={(e) => onPick(color, e.target.value)} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent" />
              <button type="button" onClick={() => onShow(color)} title="Show it in the code"
                className="min-h-[28px] px-1 font-mono text-ui-xs text-text-secondary hover:text-accent">{text}</button>
            </li>
          );
        })}
      </ul>
      {colors.length > MOST && <p className="text-ui-xs text-text-muted">And {colors.length - MOST} more in the text.</p>}
    </section>
  );
}
