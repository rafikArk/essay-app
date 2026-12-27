// The hold flag of the app tour (007 data-model.md "Hold"). This module imports nothing, so
// that the settings store and the savers can read it without an import cycle.
let on = false;

/** True while the tour runs. View changes and essay text then do not reach Go. */
export const held = (): boolean => on;

export function holdOn(): void {
  on = true;
}

export function holdOff(): void {
  on = false;
}
