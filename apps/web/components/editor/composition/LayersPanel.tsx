'use client';
import { useMemo, useState } from 'react';
import { MAX_LAYERS, readyAir, type AirDesign } from '@kyberstation/codegen';
import type { BladeConfig, StyleLayer } from '@kyberstation/engine';
import { AirSettings } from '@/components/air/AirSettings';
import { lighter } from '@/lib/secondColor';
import { newId, newLayer } from '@/lib/composition';
import { LAYER_EXAMPLES } from '@/lib/examples/layers';
import { useBladeStore } from '@/stores/bladeStore';
import { nameNextStep } from '@/stores/pendingHistory';
import { withoutLayer } from '@/lib/firmwareCost';
import { CostBadge } from '../output/CostBadge';
import { getBladeStyle } from '../blade-style/styleCatalog';
import { Examples, useFocusNext } from './ExampleCards';
import { Button, ItemRow, Pick, PickColor, PickStyle, Slide, changeItem, moveItem } from './parts';

const MOVES: ReadonlyArray<{ id: NonNullable<StyleLayer['moves']>; label: string }> = [
  { id: 'none', label: 'Stays in place' },
  { id: 'drift', label: 'Drifts back and forth' },
  { id: 'up', label: 'Runs to the tip, again and again' },
  { id: 'down', label: 'Runs to the hilt, again and again' },
  { id: 'tilt', label: 'Follows the tilt: up is the tip' },
  { id: 'twist', label: 'Follows the roll of the hilt' },
  { id: 'swing', label: 'Pushed to the tip by a swing' },
  { id: 'sound', label: 'Pushed to the tip by the sound' },
];
const BY_ITSELF = new Set<StyleLayer['moves']>(['drift', 'up', 'down']);

const styleName = (id: string) => getBladeStyle(id)?.label ?? id;

function nameOf(layer: StyleLayer): string {
  if (layer.kind === 'air') {
    const { text, picture } = readyAir(layer.air);
    return text ? `“${text}” in the air` : picture ? 'A picture in the air' : 'Light painting';
  }
  const what = layer.kind === 'style' ? styleName(layer.style ?? 'stable') : 'Color';
  const moves = (layer.moves ?? 'none') !== 'none';
  const width = Math.round(Math.abs(layer.to - layer.from));
  return `${what}, ${moves ? `moving, ${width}% wide` : width >= 100 ? 'whole blade' : `${Math.round(Math.min(layer.from, layer.to))} to ${Math.round(Math.max(layer.from, layer.to))}%`}`;
}

/** A word or a picture that shows whenever the blade swings. The photo has the rest of the blade in it too. */
function AirLayer({ layer, onChange }: { layer: StyleLayer; onChange: (change: Partial<StyleLayer>) => void }) {
  const config = useBladeStore((s) => s.config);
  const design = useMemo<BladeConfig>(() => ({ ...config, phases: undefined, otherBlades: undefined }), [config]);
  return (
    <AirSettings air={layer.air as AirDesign | undefined} onAir={(air) => onChange({ air })} design={design}
      first={layer.color} second={layer.second ?? lighter(layer.color, 0.5)}
      onFirst={(color) => onChange({ color })} onSecond={(second) => onChange({ second })}>
      <Slide label="Strength" help="How much of the words you see over your style. At 100% they hide what is below them." value={layer.strength} onChange={(strength) => onChange({ strength })} />
    </AirSettings>
  );
}

export function LayersPanel() {
  const layers = useBladeStore((s) => s.config.layers) ?? [];
  const base = useBladeStore((s) => s.config.style);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const [open, setOpen] = useState<string | null>(null);
  const { page, focusNext } = useFocusNext();
  const set = (next: StyleLayer[]) => updateConfig({ layers: next });
  const full = layers.length >= MAX_LAYERS;
  const empty = layers.length === 0;
  const add = (layer: StyleLayer) => {
    set([...layers, layer]);
    setOpen(layer.id);
    focusNext('[data-help="item-row"][aria-expanded="true"]');
  };
  const own = (
    <>
      <Button help="layer-add-color" onClick={() => add(newLayer('color'))} disabled={full}>Add a color</Button>
      <Button help="layer-add-style" onClick={() => add(newLayer('style'))} disabled={full}>Add a style</Button>
      <Button help="layer-add-air" onClick={() => add(newLayer('air'))} disabled={full}>Add light painting</Button>
    </>
  );

  return (
    <div ref={page} className="space-y-3">
      {!empty && (
        <div className="flex flex-wrap gap-2">
          {own}
          {full && <span className="self-center text-ui-sm text-text-secondary">{MAX_LAYERS} layers is the most a design can hold.</span>}
        </div>
      )}
      <ul className="space-y-1.5" aria-label="Layers, top first" hidden={empty}>
        {[...layers].reverse().map((layer) => {
          const change = (c: Partial<StyleLayer>) => set(changeItem(layers, layer.id, c));
          const at = layers.indexOf(layer);
          const moves = layer.moves ?? 'none';
          return (
            <ItemRow key={layer.id} name={nameOf(layer)} color={layer.color} shown={!layer.hidden} open={open === layer.id}
              onOpen={() => setOpen(open === layer.id ? null : layer.id)}
              onShown={() => change({ hidden: !layer.hidden })}
              onUp={at < layers.length - 1 ? () => set(moveItem(layers, layer.id, 1)) : undefined}
              onDown={at > 0 ? () => set(moveItem(layers, layer.id, -1)) : undefined}
              onCopy={full ? undefined : () => add({ ...layer, id: newId() })}
              onRemove={() => { set(changeItem(layers, layer.id, null)); focusNext('[data-help="layer-add-color"]'); }}
              action={<CostBadge id={layer.id} without={withoutLayer} />}>
              {layer.kind === 'air' ? <AirLayer layer={layer} onChange={change} /> : (<>
              {layer.kind === 'style' && <PickStyle value={layer.style ?? 'stable'} onPick={(style) => change({ style })} />}
              <PickColor value={layer.color} onPick={(color) => change({ color })} />
              <Slide label="Strength" help="How much of this layer you see. At 100% it hides what is below it, at 50% the two mix." value={layer.strength} onChange={(strength) => change({ strength })} />
              <Pick label="Movement" help="A layer can stay in place, run along the blade by itself, or follow how you hold and swing the saber." value={moves} options={MOVES} onPick={(id) => change({ moves: id })} />
              {BY_ITSELF.has(moves) && <Slide label="Trips a minute" help="How often it runs along the blade. 60 is once a second." unit="" min={1} max={120} value={layer.speed ?? 12} onChange={(speed) => change({ speed })} />}
              {moves === 'none' ? (
                <>
                  <Slide label="Starts at" help="Where the layer begins. 0% is the hilt, 100% is the tip." value={layer.from} onChange={(from) => change({ from })} />
                  <Slide label="Ends at" help="Where the layer stops. 0% is the hilt, 100% is the tip." value={layer.to} onChange={(to) => change({ to })} />
                  <Slide label="Soft edges" help="How gently the layer runs into the rest of the blade. At 0% the edge is sharp. A layer over the whole blade has no edges." value={layer.softness} onChange={(softness) => change({ softness })} />
                </>
              ) : (
                <Slide label="Width" help="How much of the blade the layer covers while it moves. Its edges are always soft." min={2} value={Math.abs(layer.to - layer.from)} onChange={(width) => change({ from: 0, to: width })} />
              )}
              </>)}
            </ItemRow>
          );
        })}
        <li className="flex items-center gap-2 rounded border border-dashed border-border-light px-3 py-2 text-ui-sm text-text-secondary">
          {styleName(base)}, your blade style
        </li>
      </ul>
      <Examples folded={!empty} own={own} note="A layer lies on top of your blade." examples={LAYER_EXAMPLES}
        whyNot={() => (full ? 'There is no room for it any more.' : null)}
        onAdd={(example) => {
          nameNextStep(`Added ${example.name}`);
          add(example.make(useBladeStore.getState().config));
        }} />
    </div>
  );
}
