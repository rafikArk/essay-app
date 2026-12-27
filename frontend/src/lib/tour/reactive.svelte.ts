// Component tests change the props of a mounted component with this. A `.test.ts` file has no runes.
export function reactive<T extends object>(value: T): T {
  const state = $state(value);
  return state;
}
