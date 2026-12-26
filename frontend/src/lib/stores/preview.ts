// The version that the editor pane shows in place of the essay. It is view-only.
// Only `stores/history.ts` sets it. It is a module of its own, so that the notes can read it.
import { writable } from 'svelte/store';
import type { EssayVersion } from '../api/history';

export const preview = writable<EssayVersion | null>(null);
