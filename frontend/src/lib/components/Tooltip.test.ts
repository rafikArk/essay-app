import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { tooltip } from './Tooltip';

let button: HTMLButtonElement;
let action: ReturnType<typeof tooltip>;

const tip = () => document.querySelector('.tooltip');
const send = (type: string) => button.dispatchEvent(new Event(type));

beforeEach(() => {
  vi.useFakeTimers();
  button = document.body.appendChild(document.createElement('button'));
  action = tooltip(button, { label: 'Bold', keys: 'Control+B' });
});

afterEach(() => {
  action.destroy();
  button.remove();
  vi.useRealTimers();
});

it('shows the name and the keys after 500 ms of hover', () => {
  send('pointerenter');
  vi.advanceTimersByTime(499);
  expect(tip()).toBeNull();
  vi.advanceTimersByTime(1);
  expect(tip()!.firstChild!.textContent).toBe('Bold');
  const keys = tip()!.querySelector('bdi')!;
  expect(keys.textContent).toBe('Ctrl+B');
  expect(keys.dir).toBe('ltr');
  expect(tip()!.getAttribute('aria-hidden')).toBe('true');
});

it('shows the name only when there is no shortcut', () => {
  action.update({ label: 'Settings' });
  send('pointerenter');
  vi.advanceTimersByTime(500);
  expect(tip()!.textContent).toBe('Settings');
  expect(tip()!.querySelector('bdi')).toBeNull();
});

it('shows at once on keyboard focus, and not on other focus', () => {
  const matches = vi.spyOn(button, 'matches').mockReturnValue(false);
  send('focus');
  expect(tip()).toBeNull();
  matches.mockReturnValue(true);
  send('focus');
  expect(tip()).not.toBeNull();
});

it.each(['pointerleave', 'pointerdown', 'click', 'blur'])('hides on %s', (type) => {
  send('pointerenter');
  vi.advanceTimersByTime(500);
  send(type);
  expect(tip()).toBeNull();
});

it('hides on Escape', () => {
  send('pointerenter');
  vi.advanceTimersByTime(500);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(tip()).toBeNull();
});

it('does not show after the pointer leaves early', () => {
  send('pointerenter');
  send('pointerleave');
  vi.advanceTimersByTime(500);
  expect(tip()).toBeNull();
});

it('goes away with its control', () => {
  send('pointerenter');
  vi.advanceTimersByTime(500);
  action.destroy();
  expect(tip()).toBeNull();
});

it('wraps a long user text (002 D105)', () => {
  action.update({ label: 'A long topic sentence.', wrap: true });
  send('pointerenter');
  vi.advanceTimersByTime(500);
  expect(tip()!.classList.contains('wrap')).toBe(true);
});

it.each([
  ['the name fits', 100, 40, false],
  ['the end of a line is cut', 120, 40, true],
  ['a third line is cut', 100, 62, true],
])('with onlyIfCut, when %s', (_case, scrollWidth, scrollHeight, shown) => {
  const name = button.appendChild(document.createElement('span'));
  name.className = 'cut-name';
  const sizes = { scrollWidth, scrollHeight, clientWidth: 100, clientHeight: 40 };
  for (const [key, value] of Object.entries(sizes)) Object.defineProperty(name, key, { value });
  action.update({ label: 'Name', onlyIfCut: true });
  send('pointerenter');
  vi.advanceTimersByTime(500);
  expect(tip() !== null).toBe(shown);
});
