import { describe, expect, it } from 'vitest';
import { saveLabel } from './saveLabel';

describe('saveLabel', () => {
  it.each([
    ['idle', 'status.saved', 'check'],
    ['pending', 'status.saving', undefined],
    ['saving', 'status.saving', undefined],
    ['error', 'status.notSaved', 'error'],
  ] as const)('maps %s', (status, key, icon) => {
    expect(saveLabel(status)).toEqual({ key, icon });
  });
});
