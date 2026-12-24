// @vitest-environment jsdom
// Lists, the timeline, the painter and help texts without a mouse.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BladePainter } from '@/components/editor/BladePainter';
import { TimelinePanel } from '@/components/editor/TimelinePanel';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { OptionList } from '@/components/shared/OptionList';
import { liveSwing, setSwingSource } from '@/lib/liveSwing';
import { useBladeStore } from '@/stores/bladeStore';
import { useTimelineStore } from '@/stores/timelineStore';

const start = useBladeStore.getState().config;
afterEach(() => {
  cleanup();
  useBladeStore.setState({ config: start });
  useTimelineStore.getState().clearAll();
});

describe('OptionList', () => {
  const list = (names: string[], chosen?: string) => (
    <OptionList aria-label="Looks">
      {names.map((name) => (
        <li key={name} role="option" aria-selected={name === chosen} tabIndex={0}>{name}</li>
      ))}
    </OptionList>
  );
  const stops = () => screen.getAllByRole('option').filter((o) => o.tabIndex === 0).map((o) => o.textContent);

  it('is one Tab stop, on the chosen row, also after the rows change', () => {
    const { rerender } = render(list(['a', 'b', 'c'], 'b'));
    expect(stops()).toEqual(['b']);
    rerender(list(['a', 'c', 'd'], 'b'));
    expect(stops()).toEqual(['a']);
  });

  it('goes through the rows with the arrow keys, Home and End', () => {
    render(list(['a', 'b', 'c'], 'b'));
    const press = (key: string) => {
      fireEvent.keyDown(document.activeElement!, { key });
      return document.activeElement?.textContent;
    };
    screen.getByText('b').focus();
    expect(press('ArrowDown')).toBe('c');
    expect(press('ArrowDown')).toBe('c');
    expect(press('Home')).toBe('a');
    expect(press('End')).toBe('c');
    expect(press('ArrowUp')).toBe('b');
  });
});

describe('HelpTooltip', () => {
  it('each button is described by its own text', () => {
    render(<><HelpTooltip about="Hum" text="About the hum" /><HelpTooltip about="Swing" text="About the swing" /></>);
    const described = screen.getAllByRole('button', { name: /^Help: / }).map((b) => document.getElementById(b.getAttribute('aria-describedby')!)?.textContent);
    expect(described).toEqual(['About the hum', 'About the swing']);
  });
});

describe('Timeline', () => {
  it('adds an effect at the playhead, moves it with the arrow keys and deletes it', () => {
    useTimelineStore.getState().setCurrentTime(2);
    render(<TimelinePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Add effect' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clash' }));
    const event = screen.getByRole('option', { name: /Clash at 2\.0s/ });
    event.focus();
    fireEvent.keyDown(event, { key: 'ArrowRight' });
    expect(useTimelineStore.getState().events[0].startTime).toBeCloseTo(2.1);
    fireEvent.keyDown(event, { key: 'Delete' });
    expect(useTimelineStore.getState().events).toHaveLength(0);
  });
});

describe('Blade Painter', () => {
  it('moves a color with the arrow keys', () => {
    useBladeStore.setState({
      config: { ...start, style: 'painted', colorPositions: [{ position: 0.5, width: 0.2, color: { r: 1, g: 2, b: 3 } }] },
    });
    render(<BladePainter />);
    fireEvent.keyDown(screen.getByRole('slider', { name: /Drag handle/ }), { key: 'ArrowRight' });
    expect(useBladeStore.getState().config.colorPositions![0].position).toBeCloseTo(0.51);
  });
});

describe('the swing the graphs show', () => {
  it('comes from the engine, not from the slider', () => {
    expect(liveSwing()).toBe(0);
    setSwingSource(() => 1.4);
    expect(liveSwing()).toBe(1);
    setSwingSource(null);
    expect(liveSwing()).toBe(0);
  });
});
