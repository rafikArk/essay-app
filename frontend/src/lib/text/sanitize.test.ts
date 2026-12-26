import { describe, expect, it } from 'vitest';
import { stripBidiControls } from './sanitize';

const controls = [0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069];

describe('stripBidiControls', () => {
  it.each(controls)('removes the code point %i', (code) => {
    const control = String.fromCharCode(code);
    expect(stripBidiControls(`${control}a${control}${control}ب${control}`)).toBe('aب');
  });

  it('keeps joiners, spaces, and marks', () => {
    const text = 'می\u200cخواهم\u200d a\u00a0b\n كَتَبَ 👨\u200d👩';
    expect(stripBidiControls(text)).toBe(text);
  });
});
