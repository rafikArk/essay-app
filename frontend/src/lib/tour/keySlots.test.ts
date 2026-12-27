import { describe, expect, it } from 'vitest';
import { keySlots } from './keySlots';

describe('keySlots', () => {
  it('keeps text with no slot', () => {
    expect(keySlots('Plain text.')).toEqual([{ text: 'Plain text.' }]);
    expect(keySlots('')).toEqual([]);
  });

  it('fills each slot with the first key of the registry', () => {
    expect(keySlots('Press {key:app.export} or {key:find.next}.')).toEqual([
      { text: 'Press ' },
      { keys: 'Ctrl+Shift+E' },
      { text: ' or ' },
      { keys: 'F3' },
      { text: '.' },
    ]);
  });

  it('fills a slot at each end of Arabic text', () => {
    expect(keySlots('{key:app.newEssay} مقال جديد {key:app.search}')).toEqual([
      { keys: 'Ctrl+N' },
      { text: ' مقال جديد ' },
      { keys: 'Ctrl+Shift+F' },
    ]);
  });

  it('keeps a slot with an unknown id as text', () => {
    expect(keySlots('Press {key:no.such}.')).toEqual([
      { text: 'Press ' },
      { text: '{key:no.such}' },
      { text: '.' },
    ]);
  });
});
