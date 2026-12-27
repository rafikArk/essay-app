<!-- The banner over a previewed version (specs/003-history-search/contracts/screens.md "Preview"). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import Banner from '../components/Banner.svelte';
  import Button from '../components/Button.svelte';
  import UiIcon from '../components/icons/UiIcon.svelte';
  import { formatDate, language, t } from '../i18n';
  import type { EssayVersion } from '../stores/history';
  import { isolate } from '../text/isolate';

  interface Props {
    version: EssayVersion;
    /** With no value, the version cannot be restored. */
    onrestore?: () => void;
    onclose: () => void;
  }

  let { version, onrestore, onclose }: Props = $props();

  // formatDate reads the interface language, so a change of it must make the date again.
  const message = $derived.by(() => {
    void $language;
    const date = isolate(
      formatDate(version.createdAt, { dateStyle: 'medium', timeStyle: 'short' }),
    );
    return version.name
      ? $t('history.previewBanner', { name: isolate(version.name), date })
      : $t('history.previewBannerUnnamed', { date });
  });

  let root: HTMLElement;

  // The row that opened the preview goes away, so the focus goes to the safe button.
  onMount(() => root.querySelector<HTMLElement>('[data-close]')?.focus());
</script>

<div class="preview-banner" bind:this={root}>
  <Banner kind="info">
    {message}
    {#snippet actions()}
      <Button variant="primary" disabled={!onrestore} onclick={onrestore}>
        <UiIcon name="restore" />
        {$t('history.restoreVersion')}
      </Button>
      <Button data-close onclick={onclose}>{$t('history.closePreview')}</Button>
    {/snippet}
  </Banner>
</div>
