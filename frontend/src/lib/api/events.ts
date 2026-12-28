// The only file that listens to Wails events (contracts/events.md).
import { EventsOn } from '../../../wailsjs/runtime/runtime';
import type { StartNotice } from './libraries';

export interface AppEvents {
  'app:flush-request': Record<string, never>;
  'libraries:notice': StartNotice;
  'library:changed': { kind: 'group' | 'sheet'; ids: number[] };
  'system:color-scheme': { scheme: 'light' | 'dark' };
}

type Handler<K extends keyof AppEvents> = (payload: AppEvents[K]) => void;

const handlers: { [K in keyof AppEvents]: Set<Handler<K>> } = {
  'app:flush-request': new Set(),
  'libraries:notice': new Set(),
  'library:changed': new Set(),
  'system:color-scheme': new Set(),
};

let registered = false;

/** Registers one Wails listener for each event. Each bound call runs it first. */
export function registerEvents(): void {
  if (registered) return;
  registered = true;
  for (const name of Object.keys(handlers) as (keyof AppEvents)[]) {
    EventsOn(name, (payload) => {
      for (const handler of handlers[name]) handler(payload as never);
    });
  }
}

/** Adds a subscriber. The result removes it. */
export function onEvent<K extends keyof AppEvents>(name: K, handler: Handler<K>): () => void {
  const set: Set<Handler<K>> = handlers[name];
  set.add(handler);
  return () => set.delete(handler);
}
