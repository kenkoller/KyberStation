'use client';
import { useState } from 'react';
import { byId as hardwareProfileById } from '@kyberstation/hardware-profiles';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { getPropFileProfile } from '@/lib/propFileProfiles';
import { PROP_FILES, propChoice, propWarnings, resolveProp, type PropFile, type PropFileId } from '@/lib/propFiles';
import { useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { PropDefinesEditor } from './PropDefinesEditor';
import { ButtonRoutingSubTab } from './routing/ButtonRoutingSubTab';

// The Routing tab has its own list of props, with other ids. A prop without an
// entry there has no routing.
const PROFILE_ID_BY_PROP_FILE_ID: Partial<Record<PropFileId, string>> = {
  fett263: 'fett263',
  sa22c: 'sa22c',
  bc: 'bc-button-controls',
  default: 'default-fett',
};

function ButtonMap({ prop }: { prop: PropFile }) {
  const [picked, setPicked] = useState<1 | 2>(2);
  const buttons = prop.actions[1] ? picked : 2;
  const rows = prop.actions[buttons] ?? prop.actions[2];
  return (
    <section aria-label="Button Action Map" className="border border-border-subtle rounded-panel p-2">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h3 className="text-ui-sm text-text-primary font-semibold">What the buttons do</h3>
        {prop.actions[1] ? (
          <div className="flex gap-1" role="group" aria-label="Buttons on the saber">
            {([2, 1] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={buttons === n}
                onClick={() => setPicked(n)}
                className={`min-h-6 px-2 rounded border text-ui-xs ${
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
      <table className="w-full text-ui-xs border-collapse">
        <thead>
          <tr className="text-text-secondary text-left">
            <th className="px-2 py-1 font-semibold">Do this</th>
            <th className="px-2 py-1 font-semibold">Blade off</th>
            <th className="px-2 py-1 font-semibold">Blade on</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([input, off, on]) => (
            <tr key={input} className="border-t border-border-subtle align-top">
              <th scope="row" className="px-2 py-1 text-left font-medium text-text-primary">{input}</th>
              <td className="px-2 py-1 text-text-secondary">{off}</td>
              <td className="px-2 py-1 text-text-secondary">{on}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-ui-xs text-text-secondary mt-2 px-2">
        {buttons === 1 && 'KyberStation exports two buttons for every saber it knows. '}
        A hit is a clash and a stab is the tip pushed into something; both work without buttons.
        {prop.defines.length > 0 && ' The switches below can change this list.'}
      </p>
    </section>
  );
}

type SubTabId = 'defines' | 'routing';

export function GestureControlPanel() {
  const config = useBladeStore((s) => s.config);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const queue = usePresetListStore((s) => s.entries);

  const profileId = saber?.hardwareProfileId;
  const profile = profileId ? hardwareProfileById(profileId) : undefined;
  const choice = propChoice(config);
  const { prop, header, defines, setup, notes } = resolveProp(choice, profile);
  const usual = resolveProp({}, profile);
  const propLabel = prop?.label ?? 'The saber\u2019s own prop';
  const pasted = profileId === 'custom-paste';
  const card = saber?.cardConfigs.find((c) => c.id === saber.activeCardConfigId) ?? saber?.cardConfigs[0];
  const designs = [config, ...queue.map((e) => e.config), ...(card?.entries ?? []).map((e) => e.config)];
  const warnings = propWarnings(choice, profileId, designs);

  // The Routing tab needs a prop its own registry knows.
  const registryId = prop && PROFILE_ID_BY_PROP_FILE_ID[prop.id];
  const routingProfile = registryId ? getPropFileProfile(registryId) : undefined;
  const routingAvailable =
    routingProfile !== undefined && (routingProfile.buttonEvents.length > 0 || routingProfile.gestureEvents.length > 0);

  const [chosenTab, setSubTab] = useState<SubTabId>('defines');
  const subTab = routingAvailable ? chosenTab : 'defines';

  const propCard = (key: string, selected: boolean, title: string, tagline: string, file: string, isUsual: boolean, pick: () => void) => (
    <button
      key={key}
      type="button"
      aria-pressed={selected}
      onClick={pick}
      className={`text-left px-2 py-1.5 rounded-panel border transition-colors ${
        selected ? 'bg-accent-dim border-accent' : 'bg-bg-surface border-border-subtle hover:border-border-light'
      }`}
    >
      <span className="text-ui-sm font-semibold text-text-primary">{title}</span>
      {isUsual && <span className="ml-2 text-ui-xs text-accent">{profile ? 'Usual for your saber' : 'Usual'}</span>}
      <span className="block text-ui-xs text-text-secondary mt-0.5">{tagline}</span>
      <span className="block text-ui-xs text-text-secondary font-mono mt-0.5 truncate">{file}</span>
    </button>
  );

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-ui-sm text-text-primary font-semibold flex items-center gap-1 mb-1.5">
          Prop file
          <HelpTooltip
            text="The part of ProffieOS that decides what buttons and gestures do. Your choice goes into config.h and counts for every preset in it."
            proffie={`#include "../props/${header}"`}
          />
        </h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-1.5">
          {!usual.prop &&
            propCard('own', !prop, 'The saber\u2019s own prop', 'Comes from the maker of your saber, not with ProffieOS.', usual.header, true, () =>
              updateConfig({ propFileId: undefined }),
            )}
          {PROP_FILES.map((p) =>
            propCard(p.id, p === prop, p.label, p.tagline, p.header, p === usual.prop, () => updateConfig({ propFileId: p.id })),
          )}
        </div>
      </div>

      {warnings.map((text) => (
        <p key={text} role="note" className="text-ui-sm text-text-primary border border-[rgb(var(--status-warn))] rounded-panel px-3 py-2">
          {text}
        </p>
      ))}

      {/* ── Sub-tab strip: DEFINES vs ROUTING ───────────────────────── */}
      <div
        role="tablist"
        aria-label="Gesture control sub-tabs"
        className="inline-flex rounded border border-border-subtle bg-bg-deep overflow-hidden"
      >
        <button
          role="tab"
          type="button"
          id="gesture-subtab-defines"
          aria-selected={subTab === 'defines'}
          aria-controls="gesture-subtab-defines-panel"
          onClick={() => setSubTab('defines')}
          className={`px-3 py-1 text-ui-sm transition-colors ${
            subTab === 'defines'
              ? 'bg-accent-dim text-accent'
              : 'text-text-muted hover:text-text-secondary'
          }`}
          title="What the buttons do, and the prop's switches"
        >
          Buttons
        </button>
        <button
          role="tab"
          type="button"
          id="gesture-subtab-routing"
          aria-selected={subTab === 'routing'}
          aria-controls="gesture-subtab-routing-panel"
          onClick={() => setSubTab('routing')}
          disabled={!routingAvailable}
          className={`px-3 py-1 text-ui-sm transition-colors border-l border-border-subtle ${
            subTab === 'routing' && routingAvailable
              ? 'bg-accent-dim text-accent'
              : routingAvailable
                ? 'text-text-muted hover:text-text-secondary'
                : 'text-text-muted cursor-not-allowed'
          }`}
          title={
            routingAvailable
              ? 'Wire button + gesture events to modulation bindings'
              : `${propLabel} doesn't expose button or gesture events for routing.`
          }
        >
          Routing
        </button>
      </div>

      {subTab === 'defines' && (
        <div role="tabpanel" id="gesture-subtab-defines-panel" aria-labelledby="gesture-subtab-defines" className="space-y-3">
          {prop ? (
            <ButtonMap prop={prop} />
          ) : (
            <p className="text-ui-sm text-text-secondary">
              We don&rsquo;t know what the buttons of this prop do. See the manual of your saber.
            </p>
          )}
          {prop && prop.defines.length > 0 && (
            <PropDefinesEditor
              key={prop.id}
              prop={prop}
              activeDefines={choice.gestureDefines ?? []}
              onDefinesChange={(gestureDefines) => updateConfig({ gestureDefines })}
              setup={setup}
              exported={pasted ? [] : defines.filter((d) => !setup.includes(d))}
            />
          )}
          {prop && prop.defines.length === 0 && (
            <p className="text-ui-sm text-text-secondary">This prop has no switches to set.</p>
          )}
          {!pasted && notes.map((note) => <p key={note} className="text-ui-xs text-text-secondary">{note}</p>)}
        </div>
      )}

      {subTab === 'routing' && routingProfile && (
        <div role="tabpanel" id="gesture-subtab-routing-panel" aria-labelledby="gesture-subtab-routing">
          <ButtonRoutingSubTab profile={routingProfile} />
        </div>
      )}
    </div>
  );
}
