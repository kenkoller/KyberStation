// The list and its settings on a phone: one at a time.
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MainContentABLayout, type MainContentABLayoutProps } from '@/components/layout/MainContentABLayout';

const NAMES = ['Stable', 'Fire', 'Pulse'];

function Page(props: Partial<MainContentABLayoutProps>) {
  const [chosen, setChosen] = useState('Fire');
  const [mounted] = useState(() => ({ times: 0 }));
  return (
    <MainContentABLayout
      columnA={
        <>
          <button type="button">Something else</button>
          <button type="button" data-opens-settings>New one</button>
          <ul role="listbox" aria-label="All">
            {NAMES.map((name) => (
              <li key={name} role="option" aria-selected={name === chosen} tabIndex={0} onClick={() => setChosen(name)}>
                {name}
                <button type="button" onClick={(e) => e.stopPropagation()}>Remove {name}</button>
              </li>
            ))}
          </ul>
        </>
      }
      columnB={<Settings of={chosen} seen={mounted} />}
      listName="Styles"
      {...props}
    />
  );
}
function Settings({ of, seen }: { of: string; seen: { times: number } }) {
  const [typed, setTyped] = useState('');
  seen.times++;
  return (
    <>
      <h3>{of} settings</h3>
      <input aria-label="Note" value={typed} onChange={(e) => setTyped(e.target.value)} />
    </>
  );
}

const showing = () => document.querySelector('[data-mainab-layout="one"]')?.getAttribute('data-showing');
const row = (name: string) => screen.getAllByRole('option', { hidden: true }).find((o) => o.textContent!.startsWith(name))!;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name, hidden: true }));
const width = (px: number) => { Object.defineProperty(window, 'innerWidth', { value: px, configurable: true, writable: true }); };

beforeEach(() => width(390));
afterEach(() => { cleanup(); width(1024); });

describe('a list and its settings on a phone', () => {
  it('starts with the list, and nothing of the settings', () => {
    render(<Page />);
    expect(showing()).toBe('list');
    expect(screen.queryByText('Fire settings')).toBeNull();
  });

  it('opens the settings of the entry that was tapped, also of the chosen one', () => {
    render(<Page />);
    fireEvent.click(row('Pulse'));
    expect(showing()).toBe('settings');
    screen.getByText('Pulse settings');
    press('Styles');
    expect(showing()).toBe('list');
    fireEvent.click(row('Pulse'));
    expect(showing()).toBe('settings');
  });

  it('opens them with the keyboard too, and takes the focus along both ways', () => {
    render(<Page />);
    fireEvent.keyDown(row('Fire'), { key: 'Enter' });
    expect(showing()).toBe('settings');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Styles' }));
    press('Styles');
    expect(document.activeElement).toBe(row('Fire'));
  });

  it('stays on the list for its other buttons, unless they are made to open something', () => {
    render(<Page />);
    press('Remove Fire');
    press('Something else');
    expect(showing()).toBe('list');
    press('New one');
    expect(showing()).toBe('settings');
  });

  it('keeps what was typed when going back and forth', () => {
    render(<Page />);
    fireEvent.click(row('Fire'));
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'hot' } });
    press('Styles');
    fireEvent.click(row('Stable'));
    expect((screen.getByLabelText('Note') as HTMLInputElement).value).toBe('hot');
  });

  it('goes through the list from the settings, round and round', () => {
    render(<Page browse />);
    fireEvent.click(row('Pulse'));
    press('The next one');
    screen.getByText('Stable settings');
    press('The one before');
    screen.getByText('Pulse settings');
    expect(showing()).toBe('settings');
  });

  it('has a way to the settings that chooses nothing', () => {
    render(<Page settingsName="Settings of this style" />);
    press('Settings of this style');
    screen.getByText('Fire settings');
  });

  it('can start on the settings, and opens them when the app picks something', () => {
    const { rerender } = render(<Page startOn="settings" opens="a" />);
    expect(showing()).toBe('settings');
    press('Styles');
    rerender(<Page startOn="settings" opens={null} />);
    expect(showing()).toBe('list');
    rerender(<Page startOn="settings" opens="b" />);
    expect(showing()).toBe('settings');
  });

  it('has only the page when there is no list, and both beside each other where there is room', () => {
    render(<Page columnA={null} />);
    expect(document.querySelector('[data-mainab-layout="single"]')).not.toBeNull();
    cleanup();
    width(1280);
    render(<Page />);
    expect(document.querySelector('[data-mainab-layout="split"]')).not.toBeNull();
    screen.getByText('Fire settings');
  });
});
