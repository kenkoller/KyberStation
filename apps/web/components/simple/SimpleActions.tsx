'use client';

import { memo, useEffect, useRef } from 'react';
import { useBladeStore } from '@/stores/bladeStore';
import styles from './SimpleEditor.module.css';

interface SimpleActionsProps {
  toggle: () => void;
  trigger: (effect: string) => void;
  release: (effect: string) => void;
}

const REST = { swing: 0, angle: 50, twist: 50 };
const MOTIONS = {
  'Point down': { move: { angle: 0 }, ms: 3000, help: 'point-down' },
  Swing: { move: { swing: 100 }, ms: 700, help: 'swing' },
  Tilt: { move: { angle: 100 }, ms: 1600, help: 'tilt' },
  Twist: { move: { twist: 100 }, ms: 1200, help: 'twist' },
};

/** Blades that do something special when they point straight down. */
const POINTS_DOWN = ['fuelGauge', 'hourglass'];

/** The prop's special abilities 3 and 4; see TwoSpellsStyle in the engine. */
const SPELLS = [
  { id: 3, label: 'Freeze' },
  { id: 4, label: 'Set on fire' },
] as const;

/** Moves the blade for a moment, then lets it rest. */
export function useDemoMotion(toggle: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      useBladeStore.getState().setMotionSim(REST);
    },
    [],
  );
  return (name: keyof typeof MOTIONS) => {
    const { isOn, setMotionSim } = useBladeStore.getState();
    if (!isOn) toggle();
    clearTimeout(timer.current);
    setMotionSim({ ...REST, ...MOTIONS[name].move });
    timer.current = setTimeout(() => setMotionSim(REST), MOTIONS[name].ms);
  };
}

export const SimpleActions = memo(function SimpleActions({ toggle, trigger, release }: SimpleActionsProps) {
  const isOn = useBladeStore((s) => s.isOn);
  const style = useBladeStore((s) => s.config.style);
  const move = useDemoMotion(toggle);
  const holding = useRef(false);

  const light = () => {
    if (!useBladeStore.getState().isOn) toggle();
  };
  const hold = () => {
    if (holding.current) return;
    holding.current = true;
    light();
    trigger('lockup');
  };
  const letGo = () => {
    if (!holding.current) return;
    holding.current = false;
    release('lockup');
  };
  const isPress = (key: string) => key === ' ' || key === 'Enter';

  return (
    <div className={styles.actions} role="group" aria-label="Try your blade">
      <button type="button" className={styles.power} data-help="ignite" onClick={toggle}>
        {isOn ? 'Turn off' : 'Ignite'}
      </button>
      {style === 'twoSpells' &&
        SPELLS.map(({ id, label }) => (
          <button key={id} type="button" data-help="spell" onClick={() => { light(); useBladeStore.getState().castAbility(id); }}>
            {label}
          </button>
        ))}
      {(Object.keys(MOTIONS) as Array<keyof typeof MOTIONS>)
        .filter((name) => name !== 'Point down' || POINTS_DOWN.includes(style))
        .map((name) => (
          <button key={name} type="button" data-help={MOTIONS[name].help} onClick={() => move(name)}>
            {name}
          </button>
        ))}
      <button type="button" data-help="clash" onClick={() => { light(); trigger('clash'); }}>
        Clash
      </button>
      <button type="button" data-help="blast" onClick={() => { light(); trigger('blast'); }}>
        Blast
      </button>
      <button
        type="button"
        title="Two blades pressed together. Keep the button down for as long as it should last."
        data-own-press
        onPointerDown={hold}
        onPointerUp={letGo}
        onPointerLeave={letGo}
        onPointerCancel={letGo}
        onBlur={letGo}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (isPress(e.key)) {
            e.preventDefault();
            hold();
          }
        }}
        onKeyUp={(e) => isPress(e.key) && letGo()}
      >
        Hold for lockup
      </button>
    </div>
  );
});
