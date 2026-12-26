'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { useQueuedDesigns } from '@/hooks/useQueuedDesigns';
import { primaryFontFolder } from '@/lib/fontNames';
import {
  decodeScreenImage,
  emptyPixels,
  encodeScreenImage,
  packPixels,
  SCREEN_HEIGHT,
  SCREEN_IMAGES,
  SCREEN_WIDTH,
  unpackPixels,
  type Pixels,
  type ScreenImage,
} from '@/lib/screenImages';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useFontExtrasStore } from '@/stores/fontExtrasStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

type Tool = 'pencil' | 'eraser' | 'line' | 'rect' | 'fill';

const TOOLS: Array<{ id: Tool; label: string }> = [
  { id: 'pencil', label: 'Pencil' },
  { id: 'eraser', label: 'Eraser' },
  { id: 'line', label: 'Line' },
  { id: 'rect', label: 'Box' },
  { id: 'fill', label: 'Fill' },
];

const SCALE = 4;
const DEFAULT_FPS = 8;
const UNDO_STEPS = 20;

// The colors of the screen in the hilt, not of the app's theme: a white
// SSD1306 looks slightly blue, and dark dots are nearly black.
const PIXEL_ON = '#e0e8ff';
const PIXEL_OFF = '#0a0a0a';
const GRID_COLOR = '#1a1a2a';

function floodFill(pixels: boolean[][], x: number, y: number, fillValue: boolean): void {
  const h = pixels.length;
  const w = pixels[0]?.length ?? 0;
  if (x < 0 || x >= w || y < 0 || y >= h) return;
  const target = pixels[y][x];
  if (target === fillValue) return;

  const stack: Array<[number, number]> = [[x, y]];
  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!;
    if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
    if (pixels[cy][cx] !== target) continue;
    pixels[cy][cx] = fillValue;
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
}

/** Any picture, fitted into the screen; what is brighter than half is lit. */
async function pictureToPixels(file: File): Promise<Pixels> {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_WIDTH;
  canvas.height = SCREEN_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser can\u2019t read the picture.');
  const scale = Math.min(SCREEN_WIDTH / image.width, SCREEN_HEIGHT / image.height);
  const [w, h] = [image.width * scale, image.height * scale];
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  ctx.drawImage(image, (SCREEN_WIDTH - w) / 2, (SCREEN_HEIGHT - h) / 2, w, h);
  const { data } = ctx.getImageData(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  return emptyPixels().map((row, y) =>
    row.map((_, x) => {
      const i = (y * SCREEN_WIDTH + x) * 4;
      return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11 > 127;
    }),
  );
}

const BLANK = packPixels(emptyPixels());

/** Pictures for a small screen in the hilt, saved per sound font. */
export function OLEDEditor() {
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const updateProfile = useSaberProfileStore((s) => s.updateProfile);
  const openChassisPicker = useChassisPickerStore((s) => s.open);
  const presets = useQueuedDesigns();
  const openFont = useAudioFontStore((s) => s.fontName);
  const libraryFonts = useAudioFontStore((s) => s.libraryFonts);
  const fonts = useFontExtrasStore((s) => s.fonts);
  const setImage = useFontExtrasStore((s) => s.setImage);
  const setFramesPerSecond = useFontExtrasStore((s) => s.setFramesPerSecond);

  const folders = useMemo(
    () => [
      ...new Set([
        ...presets.map((p, i) => primaryFontFolder(p.fontName, i)),
        ...(openFont ? [openFont] : []),
        ...Object.values(fonts).map((f) => f.folder),
        ...libraryFonts.map((f) => f.name),
      ]),
    ],
    [presets, openFont, fonts, libraryFonts],
  );
  const [chosenFolder, setFolder] = useState<string | null>(null);
  const folder = (chosenFolder ?? folders[0] ?? '').trim();
  const [image, setImageName] = useState<ScreenImage>('font');
  const extras = fonts[folder.toLowerCase()];
  const saved = extras?.images?.[image];
  const frames = saved ?? [BLANK];
  const framesPerSecond = extras?.framesPerSecond ?? DEFAULT_FPS;

  const [index, setIndex] = useState(0);
  const current = Math.min(index, frames.length - 1);
  const [tool, setTool] = useState<Tool>('pencil');
  const [undo, setUndo] = useState<string[][]>([]);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The drawing while the pointer is down. */
  const [draft, setDraft] = useState<Pixels | null>(null);
  const stroke = useRef<{ from: [number, number]; last: [number, number]; value: boolean; base: Pixels } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Another picture has its own steps to go back.
  useEffect(() => {
    setIndex(0);
    setUndo([]);
    setPlaying(false);
    setProblem(null);
  }, [folder, image]);

  const frame = frames[current];
  const pixels = useMemo(() => draft ?? unpackPixels(frame), [draft, frame]);

  const save = useCallback(
    (next: string[]) => {
      if (!folder) return;
      setUndo((steps) => [...steps.slice(1 - UNDO_STEPS), saved ?? []]);
      setImage(folder, image, next);
      // The speed is written next to a moving picture, so the preview can't differ from the saber.
      if (next.length > 1 && extras?.framesPerSecond === undefined) setFramesPerSecond(folder, DEFAULT_FPS);
    },
    [folder, image, saved, setImage, setFramesPerSecond, extras?.framesPerSecond],
  );
  const savePixels = (next: Pixels) => save(frames.map((f, i) => (i === current ? packPixels(next) : f)));

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = GRID_COLOR;
    ctx.fillRect(0, 0, SCREEN_WIDTH * SCALE, SCREEN_HEIGHT * SCALE);
    for (let y = 0; y < SCREEN_HEIGHT; y++) {
      for (let x = 0; x < SCREEN_WIDTH; x++) {
        ctx.fillStyle = pixels[y][x] ? PIXEL_ON : PIXEL_OFF;
        ctx.fillRect(x * SCALE, y * SCALE, SCALE - 0.5, SCALE - 0.5);
      }
    }
  }, [pixels]);

  useEffect(() => {
    if (!playing || frames.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % frames.length), 1000 / framesPerSecond);
    return () => clearInterval(timer);
  }, [playing, frames.length, framesPerSecond]);

  const dotAt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      Math.floor(((e.clientX - rect.left) / rect.width) * SCREEN_WIDTH),
      Math.floor(((e.clientY - rect.top) / rect.height) * SCREEN_HEIGHT),
    ];
  };

  const drawTo = (to: [number, number]): Pixels | null => {
    const s = stroke.current;
    if (!s) return null;
    const shape = tool === 'line' || tool === 'rect';
    const next = (shape ? s.base : pixels).map((row) => [...row]);
    if (tool === 'rect') drawRectOutline(next, ...s.from, ...to);
    else drawLine(next, ...(shape ? s.from : s.last), ...to, s.value);
    s.last = to;
    return next;
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!folder) return;
    setPlaying(false);
    const dot = dotAt(e);
    const lit = pixels[dot[1]]?.[dot[0]] ?? false;
    if (tool === 'fill') {
      const next = pixels.map((row) => [...row]);
      floodFill(next, ...dot, !lit);
      savePixels(next);
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    stroke.current = { from: dot, last: dot, value: tool === 'eraser' ? false : tool === 'pencil' ? !lit : true, base: pixels };
    setDraft(drawTo(dot));
  };
  const finish = () => {
    if (!stroke.current) return;
    stroke.current = null;
    if (draft) savePixels(draft);
    setDraft(null);
  };

  const load = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    try {
      let next: Pixels[] | null = null;
      if (/\.bmp$/i.test(file.name)) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        // One bit per dot is a file made for a screen; other BMPs are pictures.
        if (bytes[28] === 1) next = decodeScreenImage(bytes);
      }
      const packed = (next ?? [await pictureToPixels(file)]).map(packPixels);
      save([...frames.slice(0, current), ...packed, ...frames.slice(current + 1)]);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'This file could not be read as a picture.');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([encodeScreenImage(frames) as Uint8Array<ArrayBuffer>], { type: 'image/bmp' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${image}.bmp`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const button =
    'min-h-[24px] px-2 py-1 rounded text-ui-xs bg-bg-surface border border-border-subtle text-text-secondary hover:text-text-primary disabled:opacity-50';
  const chosen = 'min-h-[24px] px-2 py-1 rounded text-ui-xs border bg-accent-dim border-accent-border text-accent';
  const field = 'min-h-[24px] bg-bg-deep border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary';

  return (
    <div className="space-y-3">
      <h3 className="text-ui-sm text-accent font-semibold flex items-center gap-1">
        Screen pictures
        <HelpTooltip about="Screen pictures" text="Pictures for a small screen in the hilt (SSD1306, 128 by 32 dots). ProffieOS shows them at the moments listed here. Each sound font has its own set." proffie="ENABLE_SSD1306" />
      </h3>

      <div className="space-y-1">
        <label className="flex items-center gap-2 min-h-[24px] text-ui-sm text-text-primary">
          <input
            type="checkbox"
            checked={profile?.hasScreen ?? false}
            disabled={!profile}
            onChange={(e) => profile && updateProfile(profile.id, { hasScreen: e.target.checked || undefined })}
          />
          My saber has a screen of 128 by 32 dots
        </label>
        <p className="text-ui-xs text-text-secondary">
          {profile ? (
            'Tick it only if there is one, then put your blades on the saber once: new software turns the screen on. New pictures later need only the SD card. A screen of 128 by 64 dots needs a config written by hand, and these pictures would play as two halves on it.'
          ) : (
            <>
              <button type="button" onClick={() => openChassisPicker()} className="underline text-accent">
                Pick your saber
              </button>{' '}
              first. This is saved with it.
            </>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-ui-xs text-text-secondary">
          Font folder
          <input list="screen-font-folders" value={chosenFolder ?? folder} onChange={(e) => setFolder(e.target.value)} placeholder="Name of the folder" className={field} />
          <datalist id="screen-font-folders">
            {folders.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1 text-ui-xs text-text-secondary">
          Shown at
          <select value={image} onChange={(e) => setImageName(e.target.value as ScreenImage)} className={field}>
            {(Object.keys(SCREEN_IMAGES) as ScreenImage[]).map((id) => (
              <option key={id} value={id}>
                {SCREEN_IMAGES[id].label}
                {extras?.images?.[id] ? ' (drawn)' : ''}
              </option>
            ))}
          </select>
        </label>
        <p className="text-ui-xs text-text-secondary flex-1 min-w-[10rem]">{SCREEN_IMAGES[image].help}.</p>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {TOOLS.map((t) => (
          <button key={t.id} type="button" aria-pressed={tool === t.id} onClick={() => setTool(t.id)} className={tool === t.id ? chosen : button}>
            {t.label}
          </button>
        ))}
        <span className="w-2" />
        <button
          type="button"
          className={button}
          disabled={undo.length === 0}
          onClick={() => {
            setImage(folder, image, undo[undo.length - 1]);
            setUndo((steps) => steps.slice(0, -1));
          }}
        >
          Undo
        </button>
        <button type="button" className={button} disabled={!folder} onClick={() => savePixels(emptyPixels())}>
          Clear
        </button>
        <button type="button" className={button} disabled={!folder} onClick={() => savePixels(pixels.map((row) => row.map((p) => !p)))}>
          Swap light and dark
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={SCREEN_WIDTH * SCALE}
        height={SCREEN_HEIGHT * SCALE}
        role="img"
        aria-label={`Drawing for ${SCREEN_IMAGES[image].label}, picture ${current + 1} of ${frames.length}`}
        className="w-full rounded border border-border-subtle touch-none"
        style={{ imageRendering: 'pixelated', cursor: folder ? 'crosshair' : 'not-allowed' }}
        onPointerDown={start}
        onPointerMove={(e) => stroke.current && setDraft(drawTo(dotAt(e)))}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      {!folder && <p className="text-ui-xs text-text-secondary">Type the name of a font folder first, or add a preset to your list.</p>}

      <div className="flex flex-wrap items-center gap-1">
        {frames.map((_, i) => (
          <button key={i} type="button" aria-label={`Picture ${i + 1}`} aria-pressed={i === current} className={`${i === current ? chosen : button} min-w-[24px] font-mono`} onClick={() => { setPlaying(false); setIndex(i); }}>
            {i + 1}
          </button>
        ))}
        <button
          type="button"
          className={button}
          disabled={!folder}
          onClick={() => {
            save([...frames.slice(0, current + 1), frame, ...frames.slice(current + 1)]);
            setIndex(current + 1);
          }}
        >
          Copy as next picture
        </button>
        {frames.length > 1 && (
          <>
            <button type="button" className={button} onClick={() => save(frames.filter((_, i) => i !== current))}>
              Delete picture {current + 1}
            </button>
            <button type="button" className={playing ? chosen : button} aria-pressed={playing} onClick={() => setPlaying(!playing)}>
              {playing ? 'Stop' : 'Play'}
            </button>
          </>
        )}
      </div>
      {frames.length > 1 && (
        <label className="flex items-center gap-2 text-ui-xs text-text-secondary">
          Pictures a second
          <input type="range" min={1} max={30} value={framesPerSecond} onChange={(e) => setFramesPerSecond(folder, Number(e.target.value))} className="flex-1 min-w-0" />
          <span className="font-mono w-6 text-right">{framesPerSecond}</span>
          <span>for every moving picture of this font</span>
        </label>
      )}

      <div className="flex flex-wrap gap-1">
        <button type="button" className={button} disabled={!folder} onClick={() => fileRef.current?.click()}>
          Use a picture file
        </button>
        <button type="button" className={button} disabled={!saved} onClick={download}>
          Download {image}.bmp
        </button>
        <button type="button" className={button} disabled={!saved} onClick={() => save([])}>
          Remove from the font
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.bmp"
          aria-label="Choose a picture for the screen"
          className="hidden"
          onChange={(e) => {
            void load(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {problem && <p role="alert" className="text-ui-xs text-text-primary">{problem}</p>}

      <p className="text-ui-xs text-text-secondary">
        Pictures are saved as you draw. They go into the font&rsquo;s folder with the ZIP and with Write to Card on the SD card page.
      </p>
    </div>
  );
}

// ─── Drawing Helpers ───

function drawLine(pixels: boolean[][], x0: number, y0: number, x1: number, y1: number, value = true): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let cx = x0, cy = y0;

  while (true) {
    if (cy >= 0 && cy < pixels.length && cx >= 0 && cx < (pixels[0]?.length ?? 0)) {
      pixels[cy][cx] = value;
    }
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; cx += sx; }
    if (e2 < dx) { err += dx; cy += sy; }
  }
}

function drawRectOutline(pixels: boolean[][], x0: number, y0: number, x1: number, y1: number): void {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  const h = pixels.length;
  const w = pixels[0]?.length ?? 0;

  for (let x = minX; x <= maxX; x++) {
    if (x >= 0 && x < w) {
      if (minY >= 0 && minY < h) pixels[minY][x] = true;
      if (maxY >= 0 && maxY < h) pixels[maxY][x] = true;
    }
  }
  for (let y = minY; y <= maxY; y++) {
    if (y >= 0 && y < h) {
      if (minX >= 0 && minX < w) pixels[y][minX] = true;
      if (maxX >= 0 && maxX < w) pixels[y][maxX] = true;
    }
  }
}
