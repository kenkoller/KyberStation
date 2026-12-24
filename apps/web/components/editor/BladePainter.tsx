'use client';
import { useState, useCallback, useRef } from 'react';
import { createStyle, type BladeConfig } from '@kyberstation/engine';
import { useBladeStore } from '@/stores/bladeStore';

interface ColorPosition {
  position: number;
  color: { r: number; g: number; b: number };
  width: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : { r: 0, g: 0, b: 0 };
}

/** What the blade shows until something is painted: its own color toward the tip color. */
function unpainted(config: BladeConfig): ColorPosition[] {
  const { baseColor, gradientEnd } = config;
  const lighter = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.4));
  return [
    { position: 0, color: baseColor, width: 0.05 },
    { position: 1, color: gradientEnd ?? { r: lighter(baseColor.r), g: lighter(baseColor.g), b: lighter(baseColor.b) }, width: 0.05 },
  ];
}

const paintedStyle = createStyle('painted');
const AT_REST = { time: 0, swingSpeed: 0, bladeAngle: 0, twistAngle: 0, soundLevel: 0, batteryLevel: 1, preonProgress: 0, ignitionProgress: 0, retractionProgress: 0 };

// Quick-start templates
const PAINT_TEMPLATES: Array<{ label: string; positions: ColorPosition[] }> = [
  {
    label: 'Two-Tone',
    positions: [
      { position: 0.3, color: { r: 0, g: 100, b: 255 }, width: 0.3 },
      { position: 0.7, color: { r: 255, g: 50, b: 0 }, width: 0.3 },
    ],
  },
  {
    label: 'Tri-Color',
    positions: [
      { position: 0.15, color: { r: 255, g: 0, b: 0 }, width: 0.2 },
      { position: 0.5, color: { r: 255, g: 255, b: 255 }, width: 0.2 },
      { position: 0.85, color: { r: 0, g: 100, b: 255 }, width: 0.2 },
    ],
  },
  {
    label: 'Fade',
    positions: [
      { position: 0.0, color: { r: 0, g: 200, b: 255 }, width: 0.4 },
      { position: 1.0, color: { r: 0, g: 40, b: 120 }, width: 0.4 },
    ],
  },
  {
    label: 'Fire Tip',
    positions: [
      { position: 0.15, color: { r: 255, g: 60, b: 0 }, width: 0.25 },
      { position: 0.55, color: { r: 255, g: 180, b: 0 }, width: 0.3 },
      { position: 0.9, color: { r: 255, g: 255, b: 80 }, width: 0.2 },
    ],
  },
];

export function BladePainter() {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);

  const positions: ColorPosition[] =
    config.colorPositions?.length ? config.colorPositions : unpainted(config);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [brushColor, setBrushColor] = useState('#0066ff');
  const [brushWidth, setBrushWidth] = useState(0.15);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const setPositions = useCallback(
    (newPositions: ColorPosition[]) => {
      updateConfig({ colorPositions: newPositions });
    },
    [updateConfig],
  );

  // Click to paint a new color region
  const handleStripClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (draggingIndex !== null) return;
      if (!stripRef.current) return;
      const rect = stripRef.current.getBoundingClientRect();
      const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

      const tooClose = positions.some((p) => Math.abs(p.position - pos) < 0.05);
      if (tooClose) return;

      const newPositions = [
        ...positions,
        { position: pos, color: hexToRgb(brushColor), width: brushWidth },
      ];
      setPositions(newPositions);
      setSelectedIndex(newPositions.length - 1);
    },
    [positions, brushColor, brushWidth, setPositions, draggingIndex],
  );

  // Drag to reposition
  const handlePointerDown = useCallback(
    (index: number, e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDraggingIndex(index);
      setSelectedIndex(index);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (draggingIndex === null || !stripRef.current) return;
      const rect = stripRef.current.getBoundingClientRect();
      const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const newPositions = positions.map((p, i) =>
        i === draggingIndex ? { ...p, position: Math.round(pos * 1000) / 1000 } : p,
      );
      setPositions(newPositions);
    },
    [draggingIndex, positions, setPositions],
  );

  const handlePointerUp = useCallback(() => {
    setDraggingIndex(null);
  }, []);

  const handleDelete = useCallback(
    (index: number) => {
      if (positions.length <= 1) return;
      const newPositions = positions.filter((_, i) => i !== index);
      setPositions(newPositions);
      setSelectedIndex(null);
    },
    [positions, setPositions],
  );

  const handleUpdateRegion = useCallback(
    (index: number, updates: Partial<ColorPosition>) => {
      const newPositions = positions.map((p, i) =>
        i === index ? { ...p, ...updates } : p,
      );
      setPositions(newPositions);
    },
    [positions, setPositions],
  );

  // The strip shows the same colors as the blade.
  const renderBackground = () => {
    const painted = { ...config, colorPositions: positions, shimmer: 0 };
    const stops = Array.from({ length: 51 }, (_, i) => {
      const { r, g, b } = paintedStyle.getColor(i / 50, 0, { ...AT_REST, config: painted });
      return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)}) ${i * 2}%`;
    });
    return `linear-gradient(to right, ${stops.join(', ')})`;
  };

  return (
    <div
      className="space-y-2"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div className="flex items-center justify-between">
        <h4 className="sr-only">Blade Painter</h4>
        <span className="text-ui-xs text-text-muted">Start from</span>
        <span className="text-ui-xs text-text-muted">{positions.length} region{positions.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Quick-start templates */}
      <div className="flex flex-wrap gap-1">
        {PAINT_TEMPLATES.map((tmpl) => (
          <button
            key={tmpl.label}
            onClick={() => { setPositions(tmpl.positions); setSelectedIndex(null); }}
            className="px-2 py-0.5 rounded text-ui-xs border border-border-subtle text-text-muted hover:text-text-primary hover:border-accent/40 transition-colors touch-target"
          >
            {tmpl.label}
          </button>
        ))}
      </div>

      {/* Painted blade strip */}
      <div
        ref={stripRef}
        onClick={handleStripClick}
        role="application"
        aria-label="Blade from hilt to tip: click to add a color, drag a handle to move it"
        className={`relative h-8 rounded border border-border-subtle ${
          draggingIndex !== null ? 'cursor-grabbing' : 'cursor-crosshair'
        }`}
        style={{ background: renderBackground() }}
      >
        {/* Region markers */}
        {positions.map((region, i) => (
          <div
            key={i}
            className={`absolute top-0 h-full border-x transition-colors ${
              selectedIndex === i ? 'border-accent' : 'border-white/20'
            }`}
            style={{
              left: `${Math.max(0, (region.position - region.width / 2)) * 100}%`,
              width: `${region.width * 100}%`,
            }}
          >
            {/* Center drag handle */}
            <div
              role="slider"
              aria-label={`Color ${i + 1}: move it`}
              aria-valuetext={`${Math.round(region.position * 100)}% from the hilt`}
              aria-valuenow={Math.round(region.position * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              tabIndex={0}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded cursor-grab touch-none flex items-center justify-center"
              onPointerDown={(e) => handlePointerDown(i, e)}
              onClick={(e) => e.stopPropagation()}
              onFocus={() => setSelectedIndex(i)}
              onKeyDown={(e) => {
                const step = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01 }[e.key];
                if (step !== undefined) {
                  e.preventDefault();
                  e.stopPropagation();
                  const position = Math.round((region.position + step) * 100) / 100;
                  handleUpdateRegion(i, { position: Math.max(0, Math.min(1, position)) });
                } else if (e.key === 'Delete' || e.key === 'Backspace') {
                  e.preventDefault();
                  handleDelete(i);
                }
              }}
            >
              <span
                className={`w-2 h-4 rounded-sm border border-black/50 ${selectedIndex === i ? 'bg-accent' : 'bg-white'}`}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Selected region editor — sliders instead of number inputs */}
      {selectedIndex !== null && selectedIndex < positions.length && (
        <div className="bg-bg-primary rounded p-2 border border-border-subtle space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={rgbToHex(
                positions[selectedIndex].color.r,
                positions[selectedIndex].color.g,
                positions[selectedIndex].color.b,
              )}
              onChange={(e) =>
                handleUpdateRegion(selectedIndex, { color: hexToRgb(e.target.value) })
              }
              aria-label="This color"
              className="w-8 h-6 rounded cursor-pointer border border-border-subtle bg-transparent"
            />
            <span className="text-ui-xs text-text-secondary flex-1">
              Color {selectedIndex + 1}
            </span>
            <button
              onClick={() => handleDelete(selectedIndex)}
              disabled={positions.length <= 1}
              aria-label="Delete this color"
              className="min-h-6 text-ui-xs px-1.5 py-0.5 rounded border border-border-subtle text-red-400 hover:bg-red-900/20 disabled:opacity-30 transition-colors"
            >
              Delete
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-ui-xs text-text-muted w-12">Position</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(positions[selectedIndex].position * 100)}
              onChange={(e) =>
                handleUpdateRegion(selectedIndex, {
                  position: Math.max(0, Math.min(1, Number(e.target.value) / 100)),
                })
              }
              aria-label="Where this color is"
              className="flex-1"
            />
            <span className="text-ui-xs text-text-muted font-mono w-7 text-right">
              {Math.round(positions[selectedIndex].position * 100)}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-ui-xs text-text-muted w-12">Width</span>
            <input
              type="range"
              min={5}
              max={50}
              step={1}
              value={Math.round(positions[selectedIndex].width * 100)}
              onChange={(e) =>
                handleUpdateRegion(selectedIndex, {
                  width: Math.max(0.05, Math.min(0.5, Number(e.target.value) / 100)),
                })
              }
              aria-label="How wide this color is"
              className="flex-1"
            />
            <span className="text-ui-xs text-text-muted font-mono w-7 text-right">
              {Math.round(positions[selectedIndex].width * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* Brush for adding new regions */}
      <div className="flex flex-wrap items-center gap-2 text-ui-xs text-text-muted">
        <span>Next color</span>
        <input
          type="color"
          value={brushColor}
          onChange={(e) => setBrushColor(e.target.value)}
          aria-label="Next color"
          className="w-8 h-6 shrink-0 rounded cursor-pointer border border-border-subtle bg-transparent"
        />
        <input
          type="range"
          min={5}
          max={50}
          step={1}
          value={Math.round(brushWidth * 100)}
          onChange={(e) => setBrushWidth(Number(e.target.value) / 100)}
          aria-label="Width of the next color"
          title="Width of the next color"
          className="w-16"
        />
        <span className="font-mono">{Math.round(brushWidth * 100)}%</span>
        <span>Click the strip to add it. The hilt is on the left.</span>
      </div>
    </div>
  );
}
