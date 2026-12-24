'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { IMAGE_COLUMNS, IMAGE_ROWS } from '@kyberstation/codegen';
import { useBladeStore } from '@/stores/bladeStore';

const DIRECTIONS = [
  { id: 'left-to-right', label: 'Left side first' },
  { id: 'right-to-left', label: 'Right side first' },
  { id: 'bidirectional', label: 'Both ways', title: 'The half near the hilt starts at the left, the half near the tip at the right' },
] as const;

const REPEATS = [
  { id: 'loop', label: 'Again and again' },
  { id: 'pingpong', label: 'There and back' },
  { id: 'once', label: 'Once' },
] as const;

const DEFAULT_SECONDS = 2;
const MIN_SECONDS = 0.5;
const MAX_SECONDS = 10;
/** Each stored color is the average of this many pixels across and down. */
const CELL = 8;

/** The picture as the saber shows it: rows from hilt (bottom of the picture) to tip. */
export function reducePicture(rgba: ArrayLike<number>, columns: number, rows: number, cell: number): number[] {
  const width = columns * cell;
  const out: number[] = [];
  for (let row = 0; row < rows; row++) {
    const top = (rows - 1 - row) * cell;
    for (let column = 0; column < columns; column++) {
      const sum = [0, 0, 0];
      for (let y = top; y < top + cell; y++) {
        for (let x = column * cell; x < (column + 1) * cell; x++) {
          const i = (y * width + x) * 4;
          // See-through parts of a picture stay dark.
          const alpha = rgba[i + 3] / 255;
          for (let c = 0; c < 3; c++) sum[c] += rgba[i + c] * alpha;
        }
      }
      out.push(...sum.map((v) => Math.round(v / (cell * cell))));
    }
  }
  return out;
}

export function ImageScrollPanel() {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  const { imageData, imageWidth = 0, imageHeight = 0 } = config;
  const hasImage = Boolean(imageData) && imageWidth > 0 && imageHeight > 0;
  const seconds = hasImage ? imageWidth / (config.scrollSpeed ?? 30) : DEFAULT_SECONDS;
  const direction = config.scrollDirection ?? 'left-to-right';
  const repeat = config.scrollRepeatMode ?? 'loop';

  const [problem, setProblem] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const load = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        canvas.width = IMAGE_COLUMNS * CELL;
        canvas.height = IMAGE_ROWS * CELL;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setProblem(null);
        updateConfig({
          imageData: reducePicture(data, IMAGE_COLUMNS, IMAGE_ROWS, CELL),
          imageWidth: IMAGE_COLUMNS,
          imageHeight: IMAGE_ROWS,
          scrollSpeed: IMAGE_COLUMNS / Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, seconds)),
        });
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        setProblem('This file could not be read as a picture. Try a PNG or JPG.');
      };
      image.src = url;
    },
    [seconds, updateConfig],
  );

  // Drawn from the design, so it is there again after a reload.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !hasImage || !imageData) return;
    const pixels = ctx.createImageData(imageWidth, imageHeight);
    for (let y = 0; y < imageHeight; y++) {
      for (let x = 0; x < imageWidth; x++) {
        const from = ((imageHeight - 1 - y) * imageWidth + x) * 3;
        const to = (y * imageWidth + x) * 4;
        for (let c = 0; c < 3; c++) pixels.data[to + c] = imageData[from + c] ?? 0;
        pixels.data[to + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }, [hasImage, imageData, imageWidth, imageHeight]);

  const choice = (active: boolean) =>
    `min-h-[24px] px-2 py-1 rounded text-ui-xs border transition-colors ${
      active ? 'bg-accent-dim border-accent-border text-accent' : 'border-border-subtle text-text-secondary hover:text-text-primary'
    }`;
  const button = 'min-h-[24px] px-2 py-1 rounded text-ui-xs border border-border-subtle text-text-secondary hover:text-text-primary transition-colors';

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={(e) => {
          load(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
        aria-label="Choose a picture for the blade"
      />
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          load(e.dataTransfer.files[0]);
        }}
        className={`rounded border ${dragOver ? 'border-accent' : 'border-border-subtle'} bg-bg-primary p-2`}
      >
        {hasImage ? (
          <div className="space-y-2">
            <canvas
              ref={canvasRef}
              width={imageWidth}
              height={imageHeight}
              role="img"
              aria-label="The picture as the saber shows it"
              className="w-full max-h-48 rounded border border-border-subtle"
              style={{ imageRendering: 'pixelated' }}
            />
            <div className="flex flex-wrap gap-1">
              <button type="button" className={button} onClick={() => fileRef.current?.click()}>
                Another picture
              </button>
              <button
                type="button"
                className={button}
                onClick={() => updateConfig({ imageData: undefined, imageWidth: undefined, imageHeight: undefined })}
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-4 border-2 border-dashed border-border-subtle rounded text-text-secondary hover:text-accent transition-colors text-ui-sm"
          >
            Drop a picture here, or click to choose one
          </button>
        )}
      </div>
      {problem && <p role="alert" className="text-ui-xs text-text-primary">{problem}</p>}

      {hasImage && (
        <div className="space-y-2 bg-bg-primary rounded p-2 border border-border-subtle">
          <label className="flex items-center gap-2 text-ui-xs text-text-secondary">
            <span className="w-16">Takes</span>
            <input
              type="range"
              min={MIN_SECONDS}
              max={MAX_SECONDS}
              step={0.1}
              value={seconds}
              onChange={(e) => updateConfig({ scrollSpeed: imageWidth / Number(e.target.value) })}
              className="flex-1"
              aria-label="Seconds for the whole picture"
            />
            <span className="font-mono w-10 text-right">{seconds.toFixed(1)} s</span>
          </label>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Direction">
            <span className="text-ui-xs text-text-secondary w-16">Direction</span>
            {DIRECTIONS.map((d) => (
              <button key={d.id} type="button" title={'title' in d ? d.title : undefined} aria-pressed={direction === d.id} className={choice(direction === d.id)} onClick={() => updateConfig({ scrollDirection: d.id })}>
                {d.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Repeat">
            <span className="text-ui-xs text-text-secondary w-16">Repeat</span>
            {REPEATS.map((r) => (
              <button key={r.id} type="button" aria-pressed={repeat === r.id} className={choice(repeat === r.id)} onClick={() => updateConfig({ scrollRepeatMode: r.id })}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-ui-xs text-text-secondary">
        The blade shows the picture one column at a time, starting when it lights up. Set a camera to a long exposure and
        move the blade sideways at an even pace to see the whole picture. The saber holds{' '}
        <span className="font-mono">{IMAGE_COLUMNS}</span> by <span className="font-mono">{IMAGE_ROWS}</span> colors, so
        simple shapes with strong colors work best. One picture fills about{' '}
        <span className="font-mono">5%</span> of the saber&rsquo;s memory.
      </p>
    </div>
  );
}
