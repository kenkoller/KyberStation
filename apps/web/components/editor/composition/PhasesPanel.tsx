'use client';
import { MAX_PHASES, PHASE_FADE_MS, PHASE_TRIGGERS, editedBlade, goToPhase, ownLook, type PhaseTrigger } from '@kyberstation/codegen';
import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import type { BladeConfig, Reaction } from '@kyberstation/engine';
import { addPhase, howToSwitch, movePhase, phaseTabs, removePhase, renamePhase } from '@/lib/phases';
import { goToBlade } from '@/lib/blades';
import { AMOUNT_HELP } from '@/lib/composition';
import { propChoice, propWarnings, resolveProp } from '@/lib/propFiles';
import { PHASE_EXAMPLES, type PhaseExample } from '@/lib/examples/phases';
import { toHex } from '@/lib/ledColor';
import { useBladeStore } from '@/stores/bladeStore';
import { nameNextStep } from '@/stores/pendingHistory';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { Examples, useFocusNext } from './ExampleCards';
import { Button, ROW_ICON, Pick, Slide } from './parts';
import { useTryout, type EffectHandlers } from './useTryout';

export function PhasesPanel(props: EffectHandlers) {
  const blade = useBladeStore((s) => editedBlade(s.config));
  return blade > 0 ? <OnlyTheMainBlade blade={blade} /> : <Phases {...props} />;
}

function OnlyTheMainBlade({ blade }: { blade: number }) {
  const own = useBladeStore((s) => Boolean(ownLook(s.config, blade)?.look));
  return (
    <div className="space-y-3">
      <p className="text-ui-sm text-text-primary">Phases belong to the main blade.</p>
      <p className="text-ui-sm text-text-secondary">
        {own
          ? 'The blade you are editing has a look of its own, and keeps it in every phase.'
          : 'The blade you are editing follows the main blade, so it changes phase together with it.'}
      </p>
      <Button help="blade-to-edit" onClick={() => goToBlade(0)}>Go to the main blade</Button>
    </div>
  );
}

function Phases(props: EffectHandlers) {
  const config = useBladeStore((s) => s.config);
  const setConfig = useBladeStore((s) => s.setConfig);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const profileId = useSaberProfileStore((s) => s.getActiveProfile()?.hardwareProfileId);
  const { play, note, say } = useTryout(props);
  const tabs = phaseTabs(config);
  const set = (next: BladeConfig) => setConfig(next as typeof config);

  const by: PhaseTrigger = config.phaseSwitch?.by ?? 'menu';
  const trigger = PHASE_TRIGGERS.find((t) => t.id === by) ?? PHASE_TRIGGERS[0]!;
  const change = (c: Partial<NonNullable<BladeConfig['phaseSwitch']>>) => updateConfig({ phaseSwitch: { by, ...config.phaseSwitch, ...c } });
  const { prop } = resolveProp(propChoice(config), profileId ? hardwareProfileById(profileId) : undefined);
  const how = howToSwitch(by, prop?.id);
  const warnings = by === 'ability' ? propWarnings(propChoice(config), profileId, [config]) : [];

  const tryIt = () => {
    const { isOn, changeColor, castAbility } = useBladeStore.getState();
    if (by !== 'menu' && by !== 'ability') return play({ when: by as Reaction['when'], amount: config.phaseSwitch?.amount });
    if (!isOn) return say('Turn the blade on first.');
    say(null);
    if (by === 'menu') changeColor();
    else castAbility(1);
  };

  const { page, focusNext } = useFocusNext();
  const empty = tabs.length === 0;
  const own = (
    <Button help="phase-add" disabled={tabs.length >= MAX_PHASES}
      onClick={() => { set(addPhase(config)); focusNext('[data-help="phase-add"]'); }}>
      {empty ? 'Add a second phase' : 'Add a phase'}
    </Button>
  );
  const start = (example: PhaseExample) => {
    const { phases: _p, phase: _n, phaseSwitch: _s, ...oneLook } = config;
    nameNextStep(example.keeps && empty ? `Added ${example.name}` : `Started with ${example.name}`);
    set(example.on(oneLook as BladeConfig));
    focusNext('[data-help="phase-add"]');
  };

  return (
    <div ref={page} className="space-y-4">
      {!empty && (
        <>
          <p className="text-ui-sm text-text-secondary">
            Each phase has its own style, colors, effects, layers, reactions and live sliders. Ignition and retraction are the same for all.
          </p>
          {own}
          <ol className="space-y-1.5" aria-label="Phases">
            {tabs.map((t, i) => (
              <li key={t.id} className={`flex flex-wrap items-center gap-2 rounded border bg-bg-surface px-2 py-1.5 ${t.current ? 'border-accent' : 'border-border-subtle'}`}>
                <span aria-hidden className="h-4 w-4 shrink-0 rounded-full border border-border-light" style={{ backgroundColor: toHex(t.color) }} />
                <input value={config.phases?.[i]?.name ?? ''} placeholder={`Phase ${i + 1}`} maxLength={24} aria-label={`Name of phase ${i + 1}`}
                  onChange={(e) => set(renamePhase(config, i, e.target.value))}
                  className="min-h-[28px] phone:min-h-[44px] min-w-0 flex-1 basis-24 rounded border border-border-subtle bg-bg-deep px-2 text-ui-sm text-text-primary" />
                {t.current ? <span className="px-1 text-ui-sm text-accent">Editing</span> : <Button help="phase-edit" onClick={() => set(goToPhase(config, i))}>Edit</Button>}
                <button type="button" className={ROW_ICON} onClick={() => set(movePhase(config, i, -1))} disabled={i === 0} aria-label={`Move up: ${t.name}`} title="Move up">▲</button>
                <button type="button" className={ROW_ICON} onClick={() => set(movePhase(config, i, 1))} disabled={i === tabs.length - 1} aria-label={`Move down: ${t.name}`} title="Move down">▼</button>
                <button type="button" className={ROW_ICON} onClick={() => { set(removePhase(config, i)); focusNext('[data-help="phase-add"]'); }} aria-label={`Remove: ${t.name}`} title="Remove">✕</button>
              </li>
            ))}
          </ol>
          <section aria-label="Switching" className="space-y-2">
            <Pick label="Next phase when" help={null} value={by} options={PHASE_TRIGGERS} onPick={(id) => updateConfig({ phaseSwitch: { by: id, fadeMs: config.phaseSwitch?.fadeMs } })} />
            {trigger.amount && <Slide {...trigger.amount} help={AMOUNT_HELP[by as Reaction['when']] ?? null} value={config.phaseSwitch?.amount ?? trigger.amount.default} onChange={(amount) => change({ amount })} />}
            <Slide label="Blend over" help="How long one phase takes to turn into the next. At 0 it switches at once." unit=" ms" max={3000} step={50} value={config.phaseSwitch?.fadeMs ?? PHASE_FADE_MS} onChange={(fadeMs) => change({ fadeMs })} />
            {how && <p className="text-ui-sm text-text-primary"><strong>On your saber:</strong> {how}</p>}
            {warnings.map((w) => <p key={w} className="text-ui-sm text-text-primary">{w}</p>)}
            <Button onClick={tryIt}>Try it</Button>
            <p role="status" className="min-h-[20px] text-ui-sm text-text-secondary">{note}</p>
            <p className="text-ui-sm text-text-secondary">
              After the last phase comes the first again. Changing a setting takes the preview back to the phase you are editing.
              Every phase takes memory and drawing time on the saber, so a design with many busy ones can be too big.
            </p>
          </section>
        </>
      )}
      <Examples folded={!empty} own={own} examples={PHASE_EXAMPLES} onAdd={start}
        addWord={(example) => (example.keeps && empty ? 'Add' : 'Use instead')}
        note={empty
          ? 'A phase is another look, and your saber goes from one to the next. “Use instead” replaces the blade you have now.'
          : 'They take the place of the phases you have now. Undo brings those back.'} />
    </div>
  );
}
