'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AIR_DEGREES, AIR_SMALLEST, airBytes, DEFAULT_AIR_TEXT, isAirStyle, MAX_AIR_TEXT, MAX_COLORS, needsDrawing, readyAir, type AirDesign, type AirFill, type AirStart } from '@kyberstation/codegen';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import { Button, Line, Pick, Slide } from '@/components/editor/composition/parts';
import { BLADE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import type { HelpTopicId } from '@/lib/help/topics';
import { loadAurebesh, loadPicture, pictureDesign, withDrawing, type Source } from '@/lib/air/draw';
import { SHAPES, shapeSource } from '@/lib/air/shapes';
import { kilobytes } from '@/lib/firmwareCost';
import { fromHex, toHex } from '@/lib/ledColor';
import { PhotoHowTo } from './PhotoHowTo';
import { SwingPhoto } from './SwingPhoto';

const LETTERS = [
  { id: 'bold', label: 'Bold' },
  { id: 'thin', label: 'Thin' },
  { id: 'aurebesh', label: 'Aurebesh' },
] as const;
const FILLS: ReadonlyArray<{ id: AirFill; label: string }> = [
  { id: 'color', label: 'One color' },
  { id: 'two', label: 'From one color to another' },
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'style', label: 'A blade style' },
];
const COLORS = [
  { id: '0', label: 'Only its shape' },
  { id: '3', label: '3 colors' },
  { id: '7', label: '7 colors' },
  { id: '15', label: '15 colors' },
] as const;
type Colors = (typeof COLORS)[number]['id'];
const STARTS: ReadonlyArray<{ id: AirStart; label: string }> = [
  { id: 'blast', label: 'When I press blast' },
  { id: 'swing', label: 'On every swing' },
];
const FILL_STYLES = BLADE_STYLES.filter((s) => !isAirStyle(s.id));

/** Files don't belong in a design, so changing a picture's colors after a reload starts from its dots. */
const sources = new Map<string, Source>();

function Choices<T extends string>({ label, help, value, options, onPick }: {
  label: string; help: HelpTopicId; value: T; options: ReadonlyArray<{ id: T; label: string }>; onPick: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} data-help={help} className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => <Button key={o.id} pressed={value === o.id} onClick={() => onPick(o.id)}>{o.label}</Button>)}
    </div>
  );
}

function Check({ label, help, checked, onChange }: { label: string; help: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-secondary phone:min-h-[44px]">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-6 w-6 accent-[rgb(var(--accent))]" />
      <label htmlFor={id}>{label}</label>
      <HelpTooltip about={label} text={help} />
    </div>
  );
}

function ColorInput({ label, value, onPick }: { label: string; value: RGB; onPick: (color: RGB) => void }) {
  return (
    <Line label={label} help={null}>
      {(id) => (
        <input id={id} type="color" value={toHex(value)} onChange={(e) => onPick(fromHex(e.target.value))}
          className="h-7 w-12 cursor-pointer rounded border border-border-subtle bg-transparent phone:h-11" />
      )}
    </Line>
  );
}

export interface AirSettingsProps {
  air: AirDesign | undefined;
  onAir: (next: AirDesign) => void;
  first: RGB;
  second: RGB;
  onFirst: (color: RGB) => void;
  onSecond: (color: RGB) => void;
  /** The design whose swing the photo shows. */
  design: BladeConfig;
  /** Leaves out the finer settings. */
  simple?: boolean;
  /** Below everything else. */
  children?: ReactNode;
}

/** Everything about a word or a picture in the air, and the photo it gives. */
export function AirSettings({ air: given, onAir, first, second, onFirst, onSecond, design, simple = false, children }: AirSettingsProps) {
  const air: AirDesign = given ?? { show: 'words' };
  const ready = readyAir(air);
  // A picture can be asked for before there is one.
  const [asking, setAsking] = useState(false);
  const show = asking ? 'picture' : air.show;
  const text = air.text ?? DEFAULT_AIR_TEXT;
  const letters = air.letters ?? 'bold';
  const [problem, setProblem] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const textId = useId();

  useEffect(() => { if (letters === 'aurebesh') void loadAurebesh(); }, [letters]);

  const set = (change: Partial<AirDesign>) => onAir({ ...air, ...change });
  const write = (change: Partial<AirDesign>) => onAir(withDrawing({ ...air, show: 'words', ...change }));
  const pickLetters = async (id: NonNullable<AirDesign['letters']>) => {
    if (id === 'aurebesh') await loadAurebesh();
    write({ letters: id });
  };

  const source = air.picture && sources.get(air.picture.dots);
  const cutOut = Boolean(source?.paper) && source !== undefined && !keptPaper.has(air.picture!.dots);
  const colors = (COLORS.find((c) => Number(c.id) >= (air.picture?.colors.length ?? 0)) ?? COLORS[3]).id;

  const usePicture = (from: Source, count: number, cut: boolean, change: Partial<AirDesign> = {}) => {
    const next = { ...air, ...change };
    const place = readyAir({ ...next, show: 'picture', picture: BLANK });
    const made = pictureDesign(from, count, cut, place.from, place.to);
    sources.set(made.picture.dots, from);
    if (cut) keptPaper.delete(made.picture.dots);
    else keptPaper.add(made.picture.dots);
    setAsking(false);
    onAir({ ...next, show: 'picture', ...made });
  };
  const open = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const from = await loadPicture(picked);
      setProblem(null);
      // Another picture has another width.
      usePicture(from, from.ink ? 0 : MAX_COLORS, true, { degrees: undefined });
    } catch {
      setProblem('This file could not be read as a picture. Try a PNG or a JPG.');
    }
  };
  /** The part of the blade. A picture is bent anew for it. */
  const move = (change: Pick<AirDesign, 'from' | 'to'>) => {
    if (show === 'picture' && source) usePicture(source, Number(colors) && air.picture!.colors.length ? Number(colors) : 0, cutOut, change);
    else set(change);
  };

  const squeezed = ready.degrees / ready.naturalDegrees;
  const oneColor = show === 'words' || air.picture?.colors.length === 0;
  const fill = air.fill ?? 'color';

  return (
    <div className="space-y-3">
      {/* Stays in sight while the settings below it are changed. */}
      <SwingPhoto config={design} air={air} className="z-10 mx-auto max-w-[540px] tablet:sticky tablet:top-0" />
      <Choices label="What to write" help="air-show" value={show} options={[{ id: 'words', label: 'Words' }, { id: 'picture', label: 'A picture' }]}
        onPick={(id) => { setAsking(id === 'picture' && !air.picture); if (id === 'words' || air.picture) set({ show: id }); }} />

      {show === 'words' ? (
        <>
          <div className="flex items-center gap-3">
            <label htmlFor={textId} className="w-32 shrink-0 text-ui-sm text-text-secondary sm:w-36">Text</label>
            <input id={textId} type="text" data-help="air-text" value={text} maxLength={MAX_AIR_TEXT} autoComplete="off" spellCheck={false}
              placeholder="Type a word" onChange={(e) => write({ text: e.target.value })}
              className="min-h-[32px] min-w-0 flex-1 rounded border border-border-subtle bg-bg-deep px-2 text-ui-base text-text-primary phone:min-h-[44px]" />
          </div>
          <Choices label="Letters" help="air-letters" value={letters} options={LETTERS} onPick={(id) => void pickLetters(id)} />
          {squeezed < 0.55 && (
            <p className="text-ui-sm text-text-secondary">The letters are squeezed to fit into the swing. A shorter text is easier to read{simple ? '' : ', and so is a wider swing'}.</p>
          )}
          {needsDrawing(text, letters) && letters !== 'aurebesh' && (
            <p className="text-ui-sm text-text-secondary">Some of these letters come from your computer’s own font, so all of them do.</p>
          )}
        </>
      ) : (
        <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); void open(e.dataTransfer.files[0]); }}
          className={`space-y-2 rounded border border-dashed p-2 ${dragOver ? 'border-accent' : 'border-border-light'}`}>
          <input ref={file} type="file" accept="image/*" hidden aria-label="Choose a picture for the air" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="flex flex-wrap items-center gap-1.5">
            <Button help="air-picture" onClick={() => file.current?.click()}>Choose a picture</Button>
            {SHAPES.map((shape) => (
              <Button key={shape.id} help="air-shape" onClick={() => { const from = shapeSource(shape.id); if (from) usePicture(from, shape.colors, false, { degrees: undefined }); }}>{shape.name}</Button>
            ))}
          </div>
          <p className="text-ui-sm text-text-secondary">Or drop one here. Simple shapes with strong colors work best. The saber keeps 64 rows of dots and at most {MAX_COLORS} colors.</p>
          {problem && <p role="alert" className="text-ui-sm text-text-primary">{problem}</p>}
          {air.picture && source && (
            <>
              <Choices<Colors> label="Colors of the picture" help="air-colors" value={colors} options={COLORS} onPick={(id) => usePicture(source, Number(id), cutOut)} />
              {source.paper && (
                <Check label="Leave out the background" help="Keeps the paper around your drawing dark, so only the drawing lights up." checked={cutOut}
                  onChange={(on) => usePicture(source, air.picture!.colors.length === 0 ? 0 : Number(colors), on)} />
              )}
            </>
          )}
        </div>
      )}

      {oneColor && (
        <div className="space-y-2">
          <Pick label="Colors" help="What lights up the letters. A blade style makes them burn, sparkle or flow, as that blade does." value={fill}
            options={simple ? FILLS.filter((f) => f.id !== 'style' || fill === 'style') : FILLS}
            onPick={(id) => set({ fill: id, ...(id === 'style' && !air.fillStyle && { fillStyle: 'fire' }) })} />
          {fill === 'style' && !simple && <Pick label="Style" help={null} value={air.fillStyle ?? 'fire'} options={FILL_STYLES} onPick={(id) => set({ fillStyle: id })} />}
          {fill !== 'rainbow' && <ColorInput label={fill === 'two' ? 'It begins in' : 'Color'} value={first} onPick={onFirst} />}
          {fill === 'two' && <ColorInput label="It ends in" value={second} onPick={onSecond} />}
        </div>
      )}

      <div className="space-y-1.5">
        <Choices label="When it paints" help="air-starts" value={ready.starts} options={STARTS} onPick={(starts) => set({ starts })} />
        <p className="text-ui-sm text-text-secondary">
          {ready.starts === 'blast' ? 'Dark until you press the blast button. Then the next swing paints, once.' : 'Every swing paints, on the way back too.'}
        </p>
      </div>

      {!simple && (
        <div className="space-y-2">
          <Slide label="Width" help="How much of the swing it takes, in degrees. From straight up to level is 90. Wider is easier to read, but you have to swing further." unit="°"
            min={AIR_DEGREES.min} max={AIR_DEGREES.max} value={ready.degrees} onChange={(degrees) => set({ degrees })} />
          <Slide label="Starts at" help="Where on the blade the letters stand. 0% is the hilt, 100% is the tip. Higher up they are smaller, and there is more room side by side."
            max={100 - AIR_SMALLEST} value={ready.from} onChange={(from) => move({ from })} />
          <Slide label="Ends at" help="Where on the blade the letters end at the top. 100% is the tip." min={AIR_SMALLEST} value={ready.to} onChange={(to) => move({ to })} />
        </div>
      )}
      <Check label="Mirror" help="Turns it around. Use it when your photo reads backwards, or when you want to swing from your left to your right." checked={air.mirror === true} onChange={(mirror) => set({ mirror })} />
      {ready.picture && (
        <p className="text-ui-sm text-text-secondary">
          Its dots take <span className="font-mono">{kilobytes(airBytes(air))}</span> on the saber. Every other word or picture on it needs room of its own.
        </p>
      )}
      <PhotoHowTo blast={ready.starts === 'blast'} />
      {children}
    </div>
  );
}

/** Pictures whose background stays, by their dots. */
const keptPaper = new Set<string>();
const BLANK = { columns: 1, rows: 1, colors: [], dots: 'AAAAAA==' };
