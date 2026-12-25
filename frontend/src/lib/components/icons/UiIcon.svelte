<!-- Original icons for the pane controls. The pane icons mirror in a right-to-left interface. -->
<script lang="ts">
  const paths = {
    library: 'M2 3h12v10H2zM6 3v10M3.5 5.5h1M3.5 7.5h1',
    sheetList: 'M2 3h12v10H2zM6 3v10M8 6h4M8 8h4M8 10h3',
    settings: 'M2 5h6M11 5h3M9.5 3.5v3M2 11h3M8 11h6M6.5 9.5v3',
  };

  let { name }: { name: keyof typeof paths } = $props();
</script>

<svg
  class={[name !== 'settings' && 'mirror']}
  width="16"
  height="16"
  viewBox="0 0 16 16"
  fill="none"
  stroke="currentColor"
  stroke-width="1.3"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name]} />
</svg>

<style>
  :global([dir='rtl']) .mirror {
    transform: scaleX(-1);
  }
</style>
