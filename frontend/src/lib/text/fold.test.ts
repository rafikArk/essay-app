import { describe, expect, it } from 'vitest';
import cases from '../../../../testdata/text/fold.json';
import { fold } from './fold';

// Go internal/textfold uses the same vectors.
describe('fold', () => {
  it('has vectors', () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(cases)('$name', (c) => {
    expect(fold(c.in)).toBe(c.out);
    expect(fold(c.out)).toBe(c.out);
  });
});
