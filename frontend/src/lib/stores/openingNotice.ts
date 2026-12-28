// The "Opening <name>" toast (009 contracts/switcher-ui.md "Flows").
import { showNotice } from '../ui/undoNotice';
import { openingNotice } from './ui';

const OPENING_MS = 3000;

export function showOpening(name: string): void {
  openingNotice.set({ ...showNotice(0, name), remainingMs: OPENING_MS });
}
