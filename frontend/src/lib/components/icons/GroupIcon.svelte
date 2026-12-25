<!-- One group icon. The group name gives the text, so screen readers skip the icon. -->
<script lang="ts">
  import { groupIcons } from './groupIcons';

  let { name }: { name: string } = $props();

  const path = $derived(groupIcons[name as keyof typeof groupIcons] ?? groupIcons.folder);
</script>

<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
  <path d={path} />
</svg>

<style>
  svg {
    flex: none;
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
