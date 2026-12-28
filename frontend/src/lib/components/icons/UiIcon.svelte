<!-- Original icons on a 16 px grid (docs/design/icons.md). A mirrored icon shows a direction. -->
<script lang="ts" module>
  interface Icon {
    path: string;
    mirror: boolean;
    filled?: boolean;
  }

  const same = (path: string): Icon => ({ path, mirror: false });
  const flips = (path: string): Icon => ({ path, mirror: true });

  const star = 'M8 2l1.8 3.7 4.2.6-3 2.9.7 4.1L8 11.400l-3.700 1.900.7-4.100-3-2.900 4.200-.6z';

  export const icons = {
    'library-pane': flips('M2 3h12v10H2zM6 3v10M3.5 5.5h1M3.5 7.5h1'),
    'sheet-list-pane': flips('M2 3h12v10H2zM6 3v10M8 6h4M8 8h4M8 10h3'),
    settings: same('M2 5h6M11 5h3M9.5 3.5v3M2 11h3M8 11h6M6.5 9.5v3'),
    keyboard: same('M2 4h12v8H2zM4.5 6.5h.5M7.75 6.5h.5M11 6.5h.5M5 9.5h6'),
    'new-essay': same('M9 2H3v12h10V6zM9 2v4h4M8 8v4M6 10h4'),
    'new-group': same('M2 13V3h4l2 2h6v8zM8 7v4M6 9h4'),
    more: same('M3 8h.01M8 8h.01M13 8h.01'),
    'chevron-end': flips('M6 4l4 4-4 4'),
    'chevron-down': same('M4 6l4 4 4-4'),
    back: flips('M14 8H2M7 3L2 8l5 5'),
    forward: flips('M2 8h12M9 3l5 5-5 5'),
    undo: flips('M5 3L2 6l3 3M2 6h8a4 4 0 0 1 0 8H7'),
    redo: flips('M11 3l3 3-3 3M14 6H6a4 4 0 0 0 0 8h3'),
    restore: flips('M2 2v4h4M2.500 6a6 6 0 1 1 0 4'),
    'move-up': same('M8 14V6M5 9l3-3 3 3M3 3h10'),
    'move-down': same('M8 2v8M5 7l3 3 3-3M3 13h10'),
    bold: same('M4 3h5a2.5 2.5 0 0 1 0 5H4zM4 8h5.500a2.500 2.500 0 0 1 0 5H4z'),
    italic: same('M7 3h5M4 13h5M9.500 3l-3 10'),
    strike: same('M12 4.500C11 3.500 9.500 3 8 3 6 3 4.500 4 4.500 5.500S6 7.500 8 8s3.500 1 3.500 2.500S10 13 8 13c-1.500 0-3-.5-4-1.500M2 8h12'),
    highlight: same('M5 8l5-5 3 3-5 5H5zM8 5l3 3M2 14h12'),
    'foreign-term': same('M5 2H2v12h3M11 2h3v12h-3M5.500 11L8 5l2.500 6M6.500 9h3'),
    'bullet-list': flips('M6 4h8M6 8h8M6 12h8M2.500 4h.01M2.500 8h.01M2.500 12h.01'),
    'numbered-list': flips('M7 4h7M7 8h7M7 12h7M2 3l1.500-1v4M2 10h2.500L2 14h2.500'),
    checklist: flips('M2 4l1.500 1.500L6 3M2 11l1.500 1.500L6 10M8 4h6M8 11h6'),
    quote: flips('M3 3v10M6 4h8M6 8h8M6 12h5'),
    link: same('M7 9l2-2M7.500 4.500L9 3a2.800 2.800 0 0 1 4 4l-1.500 1.500M8.500 11.500L7 13a2.800 2.800 0 0 1-4-4l1.500-1.500'),
    footnote: flips('M2 5h7M2 9h12M2 13h12M12 3l1.500-1v4'),
    indent: flips('M2 3h12M8 8h6M2 13h12M2 6l3 2-3 2'),
    search: same('M2.500 7a4.500 4.500 0 1 0 9 0a4.500 4.500 0 1 0-9 0M10.500 10.500L14 14'),
    star: same(star),
    'star-filled': { path: star, mirror: false, filled: true },
    trash: same('M2.500 4h11M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4M9 7v4'),
    close: same('M4 4l8 8M12 4l-8 8'),
    check: same('M3 8.500l3.500 3.500L13 4'),
    info: same('M2 8a6 6 0 1 0 12 0a6 6 0 1 0-12 0M8 7.500V11M8 5h.01'),
    warning: same('M8 2l6 11.500H2zM8 6.500v3M8 11.500h.01'),
    error: same('M2 8a6 6 0 1 0 12 0a6 6 0 1 0-12 0M8 4.500V9M8 11.500h.01'),
    sort: same('M5 3v10M2.500 10.500L5 13l2.500-2.500M11 13V3M8.500 5.500L11 3l2.500 2.500'),
    language: same('M2 8a6 6 0 1 0 12 0a6 6 0 1 0-12 0M2 8h12M8 2c-4 3.500-4 8.500 0 12 4-3.500 4-8.500 0-12'),
    outline: flips('M2 3.500h12M5 8h9M8 12.500h6'),
    note: same('M3 2h7l3 3v9H3zM10 2v3h3'),
    'set-aside': same('M2 9v5h12V9M2 9h3l1 2h4l1-2h3M8 2v6M5.500 5.500L8 8l2.500-2.500'),
    rewrite: same('M2 3h12M2 6.500h8M2 10h4M13 8l1.500 1.500-5 5H8V13z'),
    reorder: same('M5 5.500l3-3 3 3M3 8h10M5 10.500l3 3 3-3'),
    target: same('M2 8a6 6 0 1 0 12 0a6 6 0 1 0-12 0M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M8 8h.01'),
    grip: same('M6 4h.01M6 8h.01M6 12h.01M10 4h.01M10 8h.01M10 12h.01'),
    'method-pane': flips('M2 3h12v10H2zM10 3v10M11.500 5.500h1M11.500 7.500h1'),
    import: same('M8 2v9M4.500 7.500L8 11l3.500-3.500M2 10v4h12v-4'),
    history: same('M2 8a6 6 0 1 0 2-4.500M2 2v3h3M8 5v3.500l2.500 1.500'),
    'match-case': same('M2 12l3-8 3 8M3 9.500h4M14 7.500V12M9 10a2.500 2 0 1 0 5 0a2.500 2 0 1 0-5 0'),
    'ignore-diacritics': same('M2 8c0 3 2 4 6 4s6-1 6-4M8 14.500h.01M6 2l4 4M10 2L6 6'),
    'chevron-up': same('M4 10l4-4 4 4'),
    replace: flips('M2 2h5v4H2zM9 10h5v4H9zM9 4h3v4M10.500 6.500L12 8l1.500-1.500M7 12H4V8M2.500 9.500L4 8l1.500 1.500'),
    guide: flips('M8 2v12M5.500 14h5M3 3.500h8l2.500 2.250L11 8H3z'),
    skip: flips('M2 13h12M3 9.500c1-6 8.500-6.500 10-1M13 4.500v4H9'),
    tour: flips('M4 2v12M4 2.500h8l-2.500 2.250L12 7H4'),
    library: same('M2.500 3v10M5.500 3v10M8.500 3.500l4 9.500M1.500 14h13'),
  } satisfies Record<string, Icon>;

  export type IconName = keyof typeof icons;
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props();

  const icon: Icon = $derived(icons[name]);
</script>

<svg
  class={[icon.mirror && 'icon-mirror']}
  width="16"
  height="16"
  viewBox="0 0 16 16"
  fill={icon.filled ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="1.5"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={icon.path} />
</svg>

<style>
  /* Only the interface direction flips an icon, not the direction of an essay (FR-036). */
  :global(:root[dir='rtl'] .icon-mirror) {
    transform: scaleX(-1);
  }
</style>
