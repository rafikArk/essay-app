import { describe, expect, it } from 'vitest';

describe('test setup', () => {
  it('runs with a jsdom document', () => {
    expect(document.createElement('div').tagName).toBe('DIV');
  });
});
