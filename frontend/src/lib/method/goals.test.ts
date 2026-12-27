import { describe, expect, it } from 'vitest';
import { draftTarget, parseTarget } from './goals';
import * as query from './query';

describe('draftTarget', () => {
  it('is the target x 1.25, rounded up', () => {
    expect(draftTarget(1000)).toBe(1250);
    expect(draftTarget(1001)).toBe(1252);
    expect(draftTarget(1)).toBe(2);
    expect(query.draftTarget).toBe(draftTarget);
  });
});

describe('parseTarget', () => {
  it('takes a whole number from 1 to 1,000,000', () => {
    expect(parseTarget(' 1,000 ')).toBe(1000);
    expect(parseTarget('\u0661\u0660\u0660\u0660')).toBe(1000);
    expect(parseTarget('\u06f2\u06f5')).toBe(25);
    expect(parseTarget('1')).toBe(1);
    expect(parseTarget('1000000')).toBe(1_000_000);
  });

  it('refuses all other texts', () => {
    for (const text of ['', '0', '-5', '1.5', '1000001', 'ten']) {
      expect(parseTarget(text), text).toBeNull();
    }
  });
});
