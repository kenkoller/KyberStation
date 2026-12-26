'use client';

// ─── Live sliders: the examples while there are none, then the list and the settings of one ───

import { useState } from 'react';
import type { SerializedBinding } from '@kyberstation/engine';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { canBoardModulate } from '@/lib/boardProfiles';
import { LIVE_SLIDER_EXAMPLES, type LiveSliderExample } from '@/lib/examples/liveSliders';
import { useBladeStore } from '@/stores/bladeStore';
import { nameNextStep } from '@/stores/pendingHistory';
import { Examples, useFocusNext } from '../composition/ExampleCards';
import { Button } from '../composition/parts';
import { useTryout } from '../composition/useTryout';
import { RoutingColumnA } from './RoutingColumnA';
import { RoutingColumnB } from './RoutingColumnB';

const EMPTY_BINDINGS: readonly SerializedBinding[] = [];
const NEW = '[data-help="route-new"]';

export function RoutingAB(): JSX.Element {
  const bindings = useBladeStore((s) => s.config.modulation?.bindings ?? EMPTY_BINDINGS);
  const addBinding = useBladeStore((s) => s.addBinding);
  const runs = canBoardModulate(useBoardProfile().boardId);
  // The one that is open. None: the form for a new one.
  const [selected, setSelected] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const { move, later, note, say } = useTryout({});
  const { page, focusNext } = useFocusNext();

  const add = (example: LiveSliderExample) => {
    const added = example.make();
    nameNextStep(`Added ${example.name}`);
    added.forEach(addBinding);
    setSelected(added[0]!.id);
    focusNext(`#routing-binding-row-${added[0]!.id}`);
    const { demo } = example;
    if (!demo) say(null);
    else if ('note' in demo) say(demo.note);
    else later(() => move(demo.motion, demo.ms));
  };

  if (bindings.length === 0 && !making) {
    const make = () => {
      setSelected(null);
      setMaking(true);
      focusNext('select, input');
    };
    return (
      <div ref={page} className="contents">
        <MainContentABLayout
          columnA={null}
          columnB={
            <div className="h-full overflow-y-auto p-3">
              <Examples folded={false} examples={LIVE_SLIDER_EXAMPLES} onAdd={add}
                note={runs ? 'A live slider moves by itself, with what your saber feels and hears.' : 'This board can’t run live sliders. Pick a Proffieboard.'}
                own={<Button help="route-new" onClick={make}>New live slider</Button>} />
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div ref={page} className="contents">
      <MainContentABLayout
        columnA={
          <RoutingColumnA
            selectedBindingId={selected}
            onSelect={(id) => { setSelected(id); say(null); }}
            onRemoved={() => { setMaking(false); focusNext(NEW); }}
            onExample={add}
            onBack={() => { setMaking(false); focusNext(NEW); }}
            note={note}
          />
        }
        columnB={
          <RoutingColumnB
            selectedBindingId={selected}
            onClearSelection={() => setSelected(null)}
            onSelect={setSelected}
          />
        }
        resizeLabel="Width of the list"
        listName="Live sliders"
        startOn={making && bindings.length === 0 ? 'settings' : 'list'}
        opens={selected}
      />
    </div>
  );
}
