'use client';
import { BUILT, CUSTOM_CURVE, DEFAULT_CURVE, OLDER_PACES, PACES, paceAt, paceOf, takesPace, type CurvePoints, type Pace as PaceShape } from '@kyberstation/codegen';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { useBladeStore } from '@/stores/bladeStore';
import { Pick, Slide } from '../composition/parts';
import type { IgnitionRetractionTab } from './tabState';

const SIDES = {
  ignition: { easingKey: 'ignitionEasing', curveKey: 'ignitionCurve', styles: IGNITION_STYLES, up: 'ignitionUp', down: 'ignitionDown', how: 'lit' },
  retraction: { easingKey: 'retractionEasing', curveKey: 'retractionCurve', styles: RETRACTION_STYLES, up: 'retractionUp', down: 'retractionDown', how: 'dark' },
} as const;
const HANDLES = ['Start, across', 'Start, up', 'End, across', 'End, up'];
const OLDER = 'older';

const [WIDTH, HEIGHT] = [160, 80];
const at = (x: number, y: number) => `${(x * WIDTH).toFixed(1)},${((1 - y) * HEIGHT).toFixed(1)}`;

/** How much of the blade is lit (or dark) over time, from the numbers in the exported code. */
function Plot({ pace, curve, how }: { pace: PaceShape | null; curve?: CurvePoints; how: string }) {
  const line = Array.from({ length: 65 }, (_, i) => at(i / 64, paceAt(pace, i / 64))).join(' ');
  return (
    <figure className="text-ui-xs text-text-secondary">
      <svg viewBox={`-6 -6 ${WIDTH + 12} ${HEIGHT + 12}`} width={WIDTH + 12} height={HEIGHT + 12} aria-hidden="true"
        className="rounded border border-border-subtle bg-bg-deep">
        <polyline points={`${at(0, 0)} ${at(1, 1)}`} fill="none" stroke="rgb(var(--text-muted))" strokeDasharray="2 3" />
        {curve && [[0, 0, curve[0], curve[1]], [1, 1, curve[2], curve[3]]].map(([x, y, toX, toY], i) => (
          <g key={i} stroke="rgb(var(--text-secondary))">
            <polyline points={`${at(x!, y!)} ${at(toX!, toY!)}`} fill="none" />
            <circle cx={toX! * WIDTH} cy={(1 - toY!) * HEIGHT} r="3" fill="rgb(var(--text-secondary))" />
          </g>
        ))}
        <polyline points={line} fill="none" stroke="rgb(var(--accent))" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <figcaption>Left to right: time. Bottom to top: how much is {how}.</figcaption>
    </figure>
  );
}

/** How the ignition or retraction gets going. */
export function Pace({ direction }: { direction: IgnitionRetractionTab }) {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const { easingKey, curveKey, styles, up, down, how } = SIDES[direction];
  const own = config[direction];
  const design = config as Parameters<typeof paceOf>[0];
  // With one for each way you hold the hilt, those are the ones that play.
  const played = [...new Set(config.dualModeIgnition ? [config[up] ?? own, config[down] ?? own] : [own])];
  const paced = played.filter((id) => takesPace(id, direction).any);
  const alone = played.filter((id) => id !== CUSTOM_CURVE && !paced.includes(id));
  const nameOf = (id: string) => styles.find((s) => s.id === id)?.label ?? id;

  const easing = config[easingKey];
  const shown = paced.map((id) => paceOf(design, direction, id)).find((pace) => pace !== null) ?? null;
  const name = easing?.type === 'preset' ? easing.name : OLDER;
  const value = shown === null ? 'linear' : name;
  const options: Array<{ id: string; label: string }> = PACES.filter(({ id }) => id !== 'bounce' || paced.some((p) => takesPace(p, direction).bounce));
  if (!options.some(({ id }) => id === value)) {
    options.push({ id: value, label: OLDER_PACES[value] ? `${OLDER_PACES[value]} (from an older design)` : 'Its own curve' });
  }

  const saved = config[curveKey];
  const curve = Array.isArray(saved) && saved.length === 4 && saved.every(Number.isFinite) ? saved : DEFAULT_CURVE;
  const drawn = played.includes(CUSTOM_CURVE);

  return (
    <section aria-label={`${direction === 'ignition' ? 'Ignition' : 'Retraction'} pace`}
      className="space-y-2 rounded-panel border border-border-subtle bg-bg-surface p-3">
      <h4 className="text-ui-sm font-semibold text-text-primary">Pace</h4>
      {paced.length > 0 && (
        <>
          <Pick label={drawn ? `For ${paced.map(nameOf).join(' and ')}` : 'How it starts'}
            help="How the light gets going within the time you set. The line below shows it." value={value} options={options}
            onPick={(id) => id !== OLDER && updateConfig({ [easingKey]: { type: 'preset', name: id } })} />
          <Plot pace={shown} how={how} />
        </>
      )}
      {drawn && (
        <>
          <p className="text-ui-sm text-text-secondary">Custom Curve is a wipe at the pace you draw. Two handles bend the line, one at the start and one at the end.</p>
          {HANDLES.map((label, i) => (
            <Slide key={label} label={label} help={null} value={Math.round(curve[i]! * 100)}
              onChange={(v) => updateConfig({ [curveKey]: curve.map((x, k) => (k === i ? v / 100 : x)) as CurvePoints })} />
          ))}
          <Plot pace={paceOf(design, direction, CUSTOM_CURVE)} curve={curve} how={how} />
        </>
      )}
      {alone.map((id) => (
        <p key={id} className="text-ui-sm text-text-secondary">
          {id === BUILT ? 'Each of your steps has its own pace.' : `${nameOf(id)} has its own pace.`}
        </p>
      ))}
      {(drawn || shown) && (
        <p className="text-ui-xs text-text-secondary">It needs new software on the saber, and has not been tried on one yet.</p>
      )}
    </section>
  );
}
