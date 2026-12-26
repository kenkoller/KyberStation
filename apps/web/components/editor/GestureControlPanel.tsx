'use client';
import { useState } from 'react';
import { byId as hardwareProfileById, separateBlades } from '@kyberstation/hardware-profiles';
import { PROP_FILES, propChoice, propWarnings, resolveProp, type PropFile } from '@/lib/propFiles';
import { useWholeDesign } from '@/lib/blades';
import { useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { Fold } from './gestures/Fold';
import { SaberWords } from './gestures/SaberWords';
import { PropDefinesEditor } from './PropDefinesEditor';
import { ButtonRoutingSubTab } from './routing/ButtonRoutingSubTab';

function ButtonMap({ prop }: { prop: PropFile }) {
  const [picked, setPicked] = useState<1 | 2>(2);
  const buttons = prop.actions[1] ? picked : 2;
  const rows = prop.actions[buttons] ?? prop.actions[2];
  return (
    <section aria-label="Button Action Map" className="min-w-0 space-y-2">
      <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2">
        <h3 className="text-ui-base text-text-primary font-semibold">What the buttons do</h3>
        {prop.actions[1] ? (
          <div className="flex gap-1" role="group" aria-label="Buttons on the saber" data-help="number-of-buttons">
            {([2, 1] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={buttons === n}
                onClick={() => setPicked(n)}
                className={`min-h-[28px] px-2.5 rounded border text-ui-xs phone:min-h-[44px] ${
                  buttons === n ? 'border-accent text-accent bg-accent-dim' : 'border-border-subtle text-text-secondary'
                }`}
              >
                {n === 1 ? '1 button' : '2 buttons'}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-ui-xs text-text-secondary">2 buttons</span>
        )}
      </div>
      <div className="rounded-panel border border-border-subtle bg-bg-surface px-1 py-1">
        <table className="w-full border-collapse text-ui-sm">
          <thead>
            <tr className="text-left text-ui-xs text-text-muted">
              <th className="px-2 py-1 font-medium">Do this</th>
              <th className="px-2 py-1 font-medium">Blade off</th>
              <th className="px-2 py-1 font-medium">Blade on</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([input, off, on]) => (
              <tr key={input} className="border-t border-border-subtle align-top">
                <th scope="row" className="px-2 py-1.5 text-left font-medium text-text-primary">{input}</th>
                <td className="px-2 py-1.5 text-text-secondary">{off}</td>
                <td className="px-2 py-1.5 text-text-secondary">{on}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-ui-xs text-text-secondary">
        {buttons === 1 && 'The software KyberStation makes expects two buttons on every saber it knows. '}
        A hit without holding a button is a clash. A stab is the tip pushed into something.
        {prop.defines.length > 0 && ' What you turn on under Gestures and extras can change this list.'}
      </p>
      <SaberWords prop={prop} />
    </section>
  );
}

type SubTabId = 'defines' | 'routing';

export function GestureControlPanel() {
  const config = useWholeDesign();
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));

  const profileId = saber?.hardwareProfileId;
  const profile = profileId ? hardwareProfileById(profileId) : undefined;
  const choice = propChoice(config);
  const { prop, header, defines, setup, notes } = resolveProp(choice, profile);
  const usual = resolveProp({}, profile);
  const pasted = profileId === 'custom-paste';
  const card = saber?.cardConfigs.find((c) => c.id === saber.activeCardConfigId) ?? saber?.cardConfigs[0];
  const designs = [config, ...(card?.entries ?? []).map((e) => e.config)];
  const warnings = propWarnings(choice, profileId, designs, separateBlades(saber?.layout));

  // Nobody told us what a maker's own prop sends.
  const routingAvailable = prop !== undefined;

  const [chosenTab, setSubTab] = useState<SubTabId>('defines');
  const subTab = routingAvailable ? chosenTab : 'defines';

  const layoutName = prop?.label ?? 'the saber\u2019s own';
  const isUsual = header === usual.header;
  const layoutCard = (key: string, selected: boolean, title: string, tagline: string, file: string, usualOne: boolean, pick: () => void) => (
    <button
      key={key}
      type="button"
      aria-pressed={selected}
      data-help="button-layout"
      onClick={pick}
      className={`rounded-panel border px-3 py-2 text-left transition-colors ${
        selected ? 'bg-accent-dim border-accent' : 'bg-bg-surface border-border-subtle hover:border-border-light'
      }`}
    >
      <span className="text-ui-sm font-semibold text-text-primary">{title}</span>
      {usualOne && <span className="ml-2 text-ui-xs text-accent">{profile ? 'Usual for your saber' : 'Usual'}</span>}
      <span className="mt-0.5 block text-ui-xs text-text-secondary">{tagline}</span>
      <span className="mt-0.5 block truncate text-ui-xs text-text-muted">Prop file: {file}</span>
    </button>
  );
  const tab = (id: SubTabId, label: string, title: string, disabled = false) => (
    <button
      role="tab"
      type="button"
      id={`gesture-subtab-${id}`}
      aria-selected={subTab === id}
      aria-controls={`gesture-subtab-${id}-panel`}
      onClick={() => setSubTab(id)}
      disabled={disabled}
      title={title}
      className={`min-h-[32px] px-4 text-ui-sm transition-colors phone:min-h-[44px] ${
        subTab === id ? 'bg-accent-dim text-accent' : disabled ? 'cursor-not-allowed text-text-muted opacity-60' : 'text-text-muted hover:text-text-primary'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      {warnings.map((text) => (
        <p key={text} role="note" className="text-ui-sm text-text-primary border border-[rgb(var(--status-warn))] rounded-panel px-3 py-2">
          {text}
        </p>
      ))}

      <div
        role="tablist"
        aria-label="Gesture control sub-tabs"
        className="inline-flex divide-x divide-border-subtle overflow-hidden rounded border border-border-subtle bg-bg-deep"
      >
        {tab('defines', 'Buttons', 'What the buttons and gestures do')}
        {tab(
          'routing',
          'Live sliders',
          routingAvailable
            ? 'Let a button or a gesture move a slider'
            : 'We don\u2019t know what the buttons of this saber do, so there is nothing to choose here.',
          !routingAvailable,
        )}
      </div>

      {subTab === 'defines' && (
        <div
          role="tabpanel"
          id="gesture-subtab-defines-panel"
          aria-labelledby="gesture-subtab-defines"
          className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-start gap-x-6 gap-y-5"
        >
          {prop ? (
            <ButtonMap prop={prop} />
          ) : (
            <p className="text-ui-sm text-text-secondary">
              This saber has a button layout of its own, and we don&rsquo;t know what its buttons do. The manual of your saber says it.
            </p>
          )}
          {prop && (
            <div className="min-w-0 space-y-2">
              {prop.defines.length > 0 ? (
                <PropDefinesEditor
                  key={prop.id}
                  prop={prop}
                  activeDefines={choice.gestureDefines ?? []}
                  onDefinesChange={(gestureDefines) => updateConfig({ gestureDefines })}
                  setup={setup}
                  usual={resolveProp({ propFileId: choice.propFileId }, profile).setup}
                  exported={pasted ? [] : defines.filter((d) => !setup.includes(d))}
                />
              ) : (
                <p className="text-ui-sm text-text-secondary">There is nothing to turn on or off in this button layout. The table shows all it does.</p>
              )}
              {!pasted && notes.map((note) => <p key={note} className="text-ui-xs text-text-secondary">{note}</p>)}
            </div>
          )}
        </div>
      )}

      {subTab === 'routing' && prop && (
        <div role="tabpanel" id="gesture-subtab-routing-panel" aria-labelledby="gesture-subtab-routing">
          <ButtonRoutingSubTab prop={prop} defines={defines} />
        </div>
      )}

      <Fold
        framed
        testId="button-layout"
        help="button-layout"
        title={
          <>
            <span className="font-medium text-text-primary">Button layout: {layoutName}</span>
            <span className="text-text-secondary">{isUsual ? (profile ? ', the usual one for your saber' : ', the usual one') : ', your own choice'}</span>
          </>
        }
      >
        <div className="space-y-2 px-3 pb-3">
          <p className="text-ui-sm text-text-secondary">
            The rules your buttons follow, named after the people who wrote them. Your choice counts for every preset on
            the saber, and reaches it with the next software you put on it. ProffieOS calls such a set of rules a prop file.
          </p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-2">
            {!usual.prop &&
              layoutCard('own', !prop, 'The saber\u2019s own', 'Comes from the maker of your saber, not with ProffieOS.', usual.header, true, () =>
                updateConfig({ propFileId: undefined }),
              )}
            {PROP_FILES.map((p) =>
              layoutCard(p.id, p === prop, p.label, p.tagline, p.header, p === usual.prop, () => updateConfig({ propFileId: p.id })),
            )}
          </div>
        </div>
      </Fold>
    </div>
  );
}
