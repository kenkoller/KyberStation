'use client';

import { bladeStart, designOfBlade, LONGEST_DELAY_MS, ownLook, wholeDesign, withBladeStart, withOthersColor } from '@kyberstation/codegen';
import { BladeLookTools } from '@/components/editor/composition/BladeLookTools';
import { Button } from '@/components/editor/composition/parts';
import { goToBlade, useBlades } from '@/lib/blades';
import { toHex } from '@/lib/simple/design';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';
import { getBladeStyle } from '../blade-style/styleCatalog';
import { ColorOrSame } from './ColorOrSame';
import { NumberField, Part, PickOne } from './parts';

/** The look of one of the other blades, and when it lights up. */
function OtherBlade({ blade, name }: { blade: number; name: string }) {
  const { count } = useBlades();
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  const own = Boolean(ownLook(config, blade)?.look);
  const shown = designOfBlade(config, blade);
  const { delayMs, afterMain } = bladeStart(config, blade);
  const start = afterMain ? 'after' : delayMs ? 'later' : 'together';
  return (
    <section aria-label={name} className="space-y-2 rounded-interactive border border-border-subtle p-2">
      <div className="flex flex-wrap items-center gap-2 text-ui-sm">
        <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-border-light" style={{ backgroundColor: toHex(shown.baseColor) }} />
        <h5 className="font-medium text-text-primary">{name}</h5>
        <span className="min-w-0 flex-1 text-text-secondary">
          {!own ? 'Same as the main blade' : shown.importedRawCode ? 'Its own code' : `Its own look: ${getBladeStyle(shown.style)?.label ?? shown.style}`}
        </span>
        <Button help="blade-edit" onClick={() => {
          goToBlade(blade);
          setActiveSection('blade-style');
        }}>Edit</Button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <PickOne label="Lights up" value={start}
          onPick={(how) => setConfig(withBladeStart(config, blade, count, how === 'after' ? { afterMain: true } : how === 'later' ? { delayMs: delayMs || 300 } : {}))}>
          <option value="together">With the main blade</option>
          <option value="later">A moment later</option>
          <option value="after">When the main blade is out</option>
        </PickOne>
        {start === 'later' && (
          <NumberField label="How much later, in ms" value={delayMs} min={1} max={LONGEST_DELAY_MS} onChange={(ms) => setConfig(withBladeStart(config, blade, count, { delayMs: ms }))} />
        )}
      </div>
      <BladeLookTools blade={blade} />
    </section>
  );
}

const HELP = 'What the other blades show in this design, and when they light up. They look like the main blade until you change them.';

/** What a staff's second blade or a crossguard's side blades show. This is part of the design. */
export function OtherBladesPart() {
  const { names, count, why } = useBlades();
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);
  if (why) return <Part title="Other blades" help={HELP} topic="other-blades"><p className="text-ui-sm text-text-secondary">{why}</p></Part>;
  if (count === 0) return null;
  const others = names.slice(1);
  const followers = others.some((_, i) => !ownLook(config, i + 1)?.look);
  const { otherBlades, baseColor } = wholeDesign(config);
  return (
    <Part title={count > 1 ? 'Side blades' : others[0]!} help={HELP} topic="other-blades">
      <p className="text-ui-xs text-text-muted">
        In this design. {count > 1 && 'Side blade 1 is the first one on the wires. If the looks come out the wrong way round on your saber, swap them.'}
      </p>
      {followers && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ColorOrSame label={count > 1 ? 'Color of side blades without a look of their own' : `Color of the ${others[0]!.toLowerCase()}`} same="Same as the main blade"
            color={otherBlades?.color} start={baseColor} onPick={(color) => setConfig(withOthersColor(config, count, color))} />
        </div>
      )}
      <div className={`grid items-start gap-3 ${others.length > 1 ? '[@media(min-width:1000px)]:grid-cols-2' : ''}`}>
        {others.map((name, i) => <OtherBlade key={name} blade={i + 1} name={name} />)}
      </div>
    </Part>
  );
}
