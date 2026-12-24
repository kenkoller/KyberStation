'use client';

import { useState } from 'react';

/**
 * Drawings of a Proffieboard's BOOT and RESET buttons, for people who have the
 * board in front of them. Sizes are in millimeters, measured from the maker's
 * own parts drawing of the V3.9 (docs/research/DFU_MODE.md); the V2.2 has the
 * buttons in the same place. The names aren't printed on the board, so the
 * drawing turns to match how it is held.
 */

const BOARD = { width: 33.2, height: 17.8 };
const CENTER = { x: BOARD.width / 2, y: BOARD.height / 2 };
const BOOT = { x: 25.3, y: 5.55 };
const RESET = { x: 25.3, y: 12.25 };

const DIRECTIONS = [
  { id: 'left', label: 'Left', turn: 0, boot: 'top', reset: 'bottom' },
  { id: 'up', label: 'Up', turn: 90, boot: 'right', reset: 'left' },
  { id: 'right', label: 'Right', turn: 180, boot: 'bottom', reset: 'top' },
  { id: 'down', label: 'Down', turn: 270, boot: 'left', reset: 'right' },
] as const;

/** Where a point of the board ends up once the board is turned about its center. */
function turned({ x, y }: { x: number; y: number }, turn: number) {
  const a = (turn * Math.PI) / 180;
  const dx = x - CENTER.x;
  const dy = y - CENTER.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}

function Label({ from, to, turn, children, color }: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  turn: number;
  children: string;
  color: string;
}) {
  const a = turned(from, turn);
  const b = turned(to, turn);
  const sideways = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
  const anchor = !sideways ? 'middle' : b.x > a.x ? 'start' : 'end';
  const text = sideways
    ? { x: b.x + (b.x > a.x ? 0.8 : -0.8), y: b.y + 0.8 }
    : { x: b.x, y: b.y + (b.y > a.y ? 2.4 : -0.9) };
  return (
    <>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={0.35} />
      <text {...text} textAnchor={anchor} fontSize={2.4} fontWeight={700} fill="rgb(var(--text-primary))">
        {children}
      </text>
    </>
  );
}

function PushButton({ at, color }: { at: { x: number; y: number }; color: string }) {
  return (
    <g>
      <rect x={at.x - 2.1} y={at.y - 2.6} width={4.2} height={5.2} rx={0.8} fill="none" stroke={color} strokeWidth={0.45} />
      <rect x={at.x - 1.2} y={at.y - 1.75} width={2.4} height={3.5} rx={0.3} fill="#c9ccd1" />
      <circle cx={at.x} cy={at.y} r={0.75} fill="#2b2f36" />
    </g>
  );
}

const BOOT_COLOR = 'rgb(var(--accent))';
const RESET_COLOR = 'rgb(var(--status-warn))';

export function BoardButtons() {
  const [id, setId] = useState<(typeof DIRECTIONS)[number]['id']>('up');
  const held = DIRECTIONS.find((d) => d.id === id)!;
  const pads = Array.from({ length: 13 }, (_, i) => 1.27 + i * 2.54);

  return (
    <figure className="rounded border border-border-subtle bg-bg-secondary p-4">
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-2 text-ui-base text-text-primary">
          Hold the board with the two small buttons facing you. Which way does the USB plug point?
        </legend>
        {DIRECTIONS.map((d) => (
          <label
            key={d.id}
            className="relative flex min-h-11 cursor-pointer items-center rounded border border-border-light px-4 text-ui-base text-text-primary has-[:checked]:border-accent has-[:checked]:bg-accent-dim has-[:focus-visible]:outline has-[:focus-visible]:outline-2"
          >
            <input
              type="radio"
              name="usb-direction"
              value={d.id}
              checked={d.id === id}
              onChange={() => setId(d.id)}
              className="sr-only"
            />
            {d.label}
          </label>
        ))}
      </fieldset>
      <svg
        viewBox="-30 -24 60 47"
        className="mx-auto mt-3 h-auto w-full max-w-xl"
        role="img"
        aria-label={`A Proffieboard with its USB plug pointing ${held.id}. At the other end are two tiny buttons next to each other. BOOT is the ${held.boot} one, RESET the ${held.reset} one.`}
      >
        <g transform={`rotate(${held.turn}) translate(${-CENTER.x} ${-CENTER.y})`}>
          {/* USB plug */}
          <rect x={-2} y={5.1} width={6.1} height={7.6} rx={0.6} fill="#aeb4bd" />
          <rect width={BOARD.width} height={BOARD.height} rx={0.9} fill="#1f3b33" stroke="#4f7a6c" strokeWidth={0.25} />
          <rect x={0} y={5.1} width={4.1} height={7.6} rx={0.4} fill="#aeb4bd" />
          {pads.flatMap((x) =>
            [1.25, 16.5].map((y) => (
              <g key={`${x}-${y}`}>
                <rect x={x - 0.8} y={y - 0.8} width={1.6} height={1.6} rx={0.2} fill="#c8a24a" />
                <circle cx={x} cy={y} r={0.42} fill="#14231f" />
              </g>
            )),
          )}
          {/* Main chip, charger, motion chip, power chips */}
          <rect x={8.9} y={4.5} width={5.2} height={5.2} rx={0.2} fill="#15181c" />
          <rect x={4.9} y={11.7} width={3.4} height={3.2} rx={0.2} fill="#15181c" />
          <rect x={17.8} y={10.7} width={3.1} height={2.6} rx={0.2} fill="#15181c" />
          {[2.5, 7.3, 12.2].map((y) => (
            <rect key={y} x={28.2} y={y} width={3.6} height={3.1} rx={0.2} fill="#15181c" />
          ))}
          <PushButton at={BOOT} color={BOOT_COLOR} />
          <PushButton at={RESET} color={RESET_COLOR} />
        </g>
        <Label turn={held.turn} color={BOOT_COLOR} from={{ x: BOOT.x, y: 2.9 }} to={{ x: BOOT.x, y: -3 }}>
          BOOT
        </Label>
        <Label turn={held.turn} color={RESET_COLOR} from={{ x: RESET.x, y: 14.9 }} to={{ x: RESET.x, y: 20.8 }}>
          RESET
        </Label>
        <Label turn={held.turn} color="rgb(var(--text-muted))" from={{ x: -2.2, y: CENTER.y }} to={{ x: -3.6, y: CENTER.y }}>
          USB
        </Label>
      </svg>
      <figcaption className="mt-3 text-ui-base text-text-secondary">
        <strong className="text-text-primary">BOOT is the {held.boot} one, RESET the {held.reset} one.</strong> The names
        aren’t printed on the board. This is a Proffieboard V3.9; the V2.2 has them in the same place. A board from
        another maker can look different.
      </figcaption>
    </figure>
  );
}

/** Which button is down when. */
export function ButtonOrder() {
  const row = (y: number, name: string, from: number, to: number, color: string, words: string) => (
    <g>
      <text x={2} y={y + 6} fontSize={13} fontWeight={700} fill="rgb(var(--text-primary))">
        {name}
      </text>
      <line x1={70} x2={398} y1={y + 2} y2={y + 2} stroke="rgb(var(--text-muted))" strokeWidth={1.5} />
      <rect x={from} y={y - 12} width={to - from} height={28} rx={5} fill={color} />
      <text x={(from + to) / 2} y={y + 34} fontSize={13} textAnchor="middle" fill="rgb(var(--text-primary))">
        {words}
      </text>
    </g>
  );
  return (
    <figure className="rounded border border-border-subtle bg-bg-secondary p-4">
      <svg
        viewBox="0 0 400 138"
        className="mx-auto h-auto w-full max-w-xl"
        role="img"
        aria-label="Hold BOOT down the whole time. While it is down, press RESET once and let it go. Let go of BOOT last."
      >
        {row(18, 'BOOT', 90, 350, BOOT_COLOR, 'hold down the whole time')}
        {row(84, 'RESET', 185, 235, RESET_COLOR, 'press once and let go')}
        <line x1={350} x2={350} y1={2} y2={120} stroke="rgb(var(--text-primary))" strokeWidth={1.5} strokeDasharray="4 4" />
        <text x={350} y={134} fontSize={13} textAnchor="middle" fill="rgb(var(--text-primary))">
          BOOT up last
        </text>
      </svg>
    </figure>
  );
}
