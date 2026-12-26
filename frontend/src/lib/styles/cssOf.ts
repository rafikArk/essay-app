// Source scans (css-logical.test.ts, tokens.test.ts) read the CSS parts of a file with this.

/** Gives the CSS of a file. A Svelte file has CSS in three places. */
export function cssOf(path: string, source: string): string[] {
  if (path.endsWith('.css')) return [source];
  const blocks = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  const attributes = [...source.matchAll(/\sstyle=(?:"([^"]*)"|'([^']*)')/g)].map(
    (m) => m[1] ?? m[2],
  );
  const directives = [...source.matchAll(/\sstyle:([-a-z]+)/g)].map((m) => `${m[1]}: 0`);
  return [...blocks, ...attributes, ...directives];
}
