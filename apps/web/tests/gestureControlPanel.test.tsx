// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describeRoutes, generateStyleCode, type BladeConfig as ExportConfig } from '@kyberstation/codegen';
import type { PropFileEvent } from '@kyberstation/engine';
import { GestureControlPanel } from '@/components/editor/GestureControlPanel';
import { propEvents } from '@/lib/propFileProfiles';
import { PROP_GROUPS, type PropDefine } from '@/lib/propDefineCatalog';
import { PROP_FILES, propChoice, resolveProp } from '@/lib/propFiles';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const config = () => useBladeStore.getState().config;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const saber = (id: string) => useSaberProfileStore.getState().assignChassis(id, 'Test');
const output = () => screen.queryByTestId('own-defines')?.textContent;
const open = (...groups: string[]) => groups.forEach((g) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${g}`), expanded: false })));
const tick = (name: string | RegExp) => fireEvent.click(screen.getByRole('checkbox', { name }));
const ticks = (name: string | RegExp) => screen.queryByRole<HTMLInputElement>('checkbox', { name });

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useBladeStore.setState({ config: { ...DEFAULT_CONFIG } });
});
afterEach(cleanup);

describe('Buttons & Gestures', () => {
  it('shows the saber’s own prop as chosen, and offers the others', () => {
    saber('89sabers-v3.9-bt');
    render(<GestureControlPanel />);
    expect(screen.getByRole('button', { pressed: true, name: /Usual for your saber/ }).textContent).toMatch(/^Fett263/);
    for (const { header } of PROP_FILES) expect(screen.getByText(`Prop file: ${header}`)).toBeTruthy();
    expect(screen.getByText('Button layout: Fett263').parentElement!.textContent).toBe('Button layout: Fett263, the usual one for your saber');
    press(/^BC/);
    expect(config().propFileId).toBe('bc');
    expect(screen.getByText('Button layout: BC').parentElement!.textContent).toBe('Button layout: BC, your own choice');
  });

  it('keeps the switches of a prop while another one is chosen', () => {
    render(<GestureControlPanel />);
    open('Turning on');
    tick(/^Swing to turn on/);
    expect(output()).toContain('#define FETT263_SWING_ON');
    press(/^SA22C/);
    expect(output()).toBeUndefined();
    press(/^Fett263/);
    expect(output()).toContain('#define FETT263_SWING_ON');
  });

  it('starts closed, and says what is on', () => {
    saber('89sabers-v3.9-bt');
    render(<GestureControlPanel />);
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    const groups = screen.getAllByRole('button', { expanded: false }).map((b) => b.textContent);
    expect(groups).toEqual([
      'Turning onSwing, Twist, Stab, Thrust4 on',
      expect.stringMatching(/^Turning offTwist.*on$/),
      expect.stringMatching(/^Fighting/),
      expect.stringMatching(/^Everything else.*on$/),
    ]);
  });

  it('shows the options of a gesture once it is on, and forgets none of them', () => {
    render(<GestureControlPanel />);
    open('Turning on');
    expect(ticks(/^Don’t start Battle Mode/)).toBeNull();
    tick(/^Swing to turn on/);
    tick(/^Don’t start Battle Mode/);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'How fast the swing must be' }), { target: { value: '400' } });
    expect(config().gestureDefines).toEqual(['FETT263_SWING_ON', 'FETT263_SWING_ON_NO_BM', 'FETT263_SWING_ON_SPEED 400']);
    tick(/^Swing to turn on/);
    expect(output()).toBeUndefined();
    tick(/^Swing to turn on/);
    expect(ticks(/^Don’t start Battle Mode/)!.checked).toBe(true);
    press(/back to 250/);
    expect(config().gestureDefines).toEqual(['FETT263_SWING_ON_NO_BM', 'FETT263_SWING_ON']);
  });

  it('writes the preon in place of the plain gesture, never both', () => {
    render(<GestureControlPanel />);
    open('Turning on');
    tick(/^Stab to turn on/);
    tick(/^Play the preon first/);
    expect(config().gestureDefines).toEqual(['FETT263_STAB_ON_PREON']);
    expect(ticks(/^Stab to turn on/)!.checked).toBe(true);
    tick(/^Play the preon first/);
    expect(config().gestureDefines).toEqual(['FETT263_STAB_ON']);
    tick(/^Stab to turn on/);
    expect(config().gestureDefines).toEqual([]);
    // An older design can hold both. The later one reaches the saber.
    act(() => useBladeStore.setState({ config: { ...DEFAULT_CONFIG, gestureDefines: ['FETT263_STAB_ON', 'FETT263_STAB_ON_PREON'] } }));
    expect(ticks(/^Play the preon first/)!.checked).toBe(true);
    expect(output()).toBe('Your choices add one line to config.h, the settings file of the saber#define FETT263_STAB_ON_PREON');
  });

  it('shows what the saber’s own setup turns on, which only its options can change', () => {
    saber('89sabers-v3.9-bt');
    render(<GestureControlPanel />);
    open('Turning on');
    const swing = ticks(/^Swing to turn on.*Your saber’s own setup turns this on/)!;
    expect([swing.checked, swing.disabled]).toEqual([true, true]);
    const speed = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'How fast the swing must be' });
    expect(speed.value).toBe('500');
    fireEvent.change(speed, { target: { value: '300' } });
    expect(output()).toContain('#define FETT263_SWING_ON_SPEED 300');
    press(/back to 500/);
    expect(config().gestureDefines).toEqual([]);
    // The preon takes the place of the gesture in the setup, and goes back to it.
    fireEvent.click(screen.getAllByRole('checkbox', { name: /^Play the preon first/ })[0]!);
    expect(config().gestureDefines).toEqual(['FETT263_SWING_ON_PREON']);
    fireEvent.click(screen.getAllByRole('checkbox', { name: /^Play the preon first/ })[0]!);
    expect(config().gestureDefines).toEqual([]);
  });

  it('says what doesn’t go together, also on a closed group', () => {
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, gestureDefines: ['FETT263_SPIN_MODE', 'FETT263_SAVE_CHOREOGRAPHY'] } });
    render(<GestureControlPanel />);
    expect(screen.getByRole('button', { name: /^Fighting.*2 need attention/ })).toBeTruthy();
    open('Fighting');
    expect(screen.getByText('Can’t be combined with Rehearsals.')).toBeTruthy();
    expect(screen.getByText('Can’t be combined with Spin Mode.')).toBeTruthy();
  });

  it('says what a switch for all gestures still needs', () => {
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, propFileId: 'sa22c' } });
    render(<GestureControlPanel />);
    open('Turning on');
    tick(/^Gestures start Battle Mode/);
    expect(screen.getByText('Needs Swing to turn on, Twist to turn on, Stab to turn on or Thrust to turn on.')).toBeTruthy();
    tick(/^Twist to turn on/);
    expect(screen.queryByText(/^Needs /)).toBeNull();
  });

  it('shows the button map for one and two buttons', () => {
    render(<GestureControlPanel />);
    const map = within(screen.getByRole('region', { name: 'Button Action Map' }));
    expect(map.getByRole('row', { name: /^Click AUX/ }).textContent).toContain('Blast');
    press('1 button');
    expect(map.queryByRole('row', { name: /AUX/ })).toBeNull();
  });

  it('finds a switch by name, and an option by the switch it belongs to', () => {
    render(<GestureControlPanel />);
    const find = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
    find('rehears');
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    find('postoff');
    expect(screen.getByRole('checkbox').parentElement!.textContent).toContain('Twist to turn offTwisting the hilt back and forth turns the blade off.Tick it for: Skip the postoff.');
    find('nothing like this');
    expect(screen.getByText('Nothing matches “nothing like this”.')).toBeTruthy();
  });

  it.each(PROP_FILES.filter((p) => p.defines.length > 0).map((p) => [p.label, p] as const))('%s: every switch can be reached, and writes its own line in config.h', (_, prop) => {
    for (const d of prop.defines) {
      cleanup();
      useBladeStore.setState({ config: { ...DEFAULT_CONFIG, propFileId: prop.id } });
      render(<GestureControlPanel />);
      open(PROP_GROUPS.find((g) => g.id === d.group)!.label);
      const starts = ({ label, description }: PropDefine) => new RegExp(`^${`${label} ${description}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
      const parent = prop.defines.find((p) => p.define === d.under);
      const other = d.max === d.defaultValue ? d.min : d.max;
      if (parent) tick(starts(parent));
      if (d.type === 'boolean') tick(starts(d));
      else fireEvent.change(screen.getByRole('spinbutton', { name: d.label }), { target: { value: String(other) } });
      const line = d.type === 'boolean' ? d.define : `${d.define} ${other}`;
      expect(config().gestureDefines, d.define).toEqual(parent && !d.instead ? [parent.define, line] : [line]);
      // A switch for all gestures needs one of them.
      if (d.requiresAny && !parent) tick(starts(prop.defines.find((p) => p.define === d.requiresAny![0])!));
      expect(resolveProp(propChoice(config())).defines, d.define).toContain(line);
      expect(output(), d.define).toContain(`#define ${line}`);
    }
  });

  it('warns about Sabertrio, a pasted config.h and Two Spells', () => {
    saber('sabertrio-standard');
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, style: 'twoSpells' } });
    render(<GestureControlPanel />);
    expect(screen.getAllByRole('note').map((n) => n.textContent).join()).toMatch(/needs its own prop file.*Two Spells, .* need the Fett263 prop/);
    expect(screen.getByRole('button', { pressed: true, name: /^The saber’s own/ })).toBeTruthy();
    cleanup();
    saber('custom-paste');
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, propFileId: 'bc' } });
    render(<GestureControlPanel />);
    expect(screen.getByRole('note').textContent).toMatch(/You pasted your own config\.h/);
  });
});

/** What the style on the saber has to listen to for each event. */
const SIGNAL: Record<PropFileEvent, string> = {
  click: 'EFFECT_BLAST',
  'double-click': 'EFFECT_BLAST',
  'triple-click': 'EFFECT_BLAST',
  'long-press': 'EFFECT_FORCE',
  hold: 'LOCKUP_MELT',
  'click-and-hold': 'LOCKUP_LIGHTNING_BLOCK',
  'held-plus-other-click': 'LOCKUP_LIGHTNING_BLOCK',
  stab: 'EFFECT_STAB',
  thrust: 'EFFECT_STAB',
  swing: 'SwingSpeed<250>',
  twist: 'TwistAcceleration<20>',
  shake: 'SwingAcceleration<',
};

describe('the Live sliders tab', () => {
  const code = () => generateStyleCode(config() as unknown as ExportConfig, { comments: false });
  const uses = (text: string, signal: string) => text.split(signal).length - 1;

  it.each(PROP_FILES.map((p) => [p.label, p] as const))('%s: a live slider from every row reaches the code', (_, { id }) => {
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, propFileId: id } });
    render(<GestureControlPanel />);
    fireEvent.click(screen.getByRole('tab', { name: 'Live sliders' }));
    const plain = code();
    const buttons = screen.getAllByRole('button', { name: /^Add a live slider for / });
    const events = propEvents(id);
    expect(buttons).toHaveLength(events.length);
    events.forEach((event, i) => {
      act(() => useBladeStore.setState({ config: { ...DEFAULT_CONFIG, propFileId: id } }));
      fireEvent.click(buttons[i]!);
      expect(config().modulation!.bindings).toMatchObject([{ triggerEvent: event.id }]);
      expect(describeRoutes(config() as unknown as ExportConfig), event.id).toMatchObject([{ live: true, note: null }]);
      expect(uses(code(), SIGNAL[event.id]), event.id).toBeGreaterThan(uses(plain, SIGNAL[event.id]));
    });
  });

  it('is off for a maker’s own prop, and says why', () => {
    saber('sabertrio-standard');
    render(<GestureControlPanel />);
    const tab = () => screen.getByRole<HTMLButtonElement>('tab', { name: 'Live sliders' });
    expect(tab().disabled).toBe(true);
    expect(tab().title).toMatch(/^We don’t know what the buttons of this saber do/);
    press(/^Shtok/);
    expect(tab().disabled).toBe(false);
  });

  it('keeps a live slider the next prop can’t set off, says so, and lets you remove it', () => {
    render(<GestureControlPanel />);
    fireEvent.click(screen.getByRole('tab', { name: 'Live sliders' }));
    press('Add a live slider for Force');
    press(/^Caiwyn/);
    expect(screen.getByText(/^The Caiwyn prop file, .* never sends this/)).toBeTruthy();
    press('Remove the live slider for Shimmer on Force');
    expect(config().modulation!.bindings).toEqual([]);
    expect(screen.queryByText(/never sends this/)).toBeNull();
  });
});
