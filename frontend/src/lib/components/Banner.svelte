<!-- Errors that the writer must see. A save failure stays until a save passes (FR-040). -->
<script lang="ts">
  import type { AppError } from '../api/errors';
  import { t } from '../i18n';
  import type { SaveState } from '../stores/saver';

  let {
    save,
    failure,
    ondismiss,
  }: {
    save: SaveState;
    failure: AppError | null;
    ondismiss: () => void;
  } = $props();
</script>

{#if save.status === 'error' && save.error}
  <div class="banner" role="alert">
    <span>{$t('banner.saveFailed')} {$t(`error.${save.error.code}`, { detail: save.error.detail })}</span>
  </div>
{/if}
{#if failure}
  <div class="banner" role="alert">
    <span>{$t(`error.${failure.code}`, { detail: failure.detail })}</span>
    <button type="button" onclick={ondismiss}>{$t('banner.dismiss')}</button>
  </div>
{/if}

<style>
  .banner {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    justify-content: space-between;
    padding-block: var(--space-2);
    padding-inline: var(--space-4);
    background: var(--color-danger);
    color: var(--color-accent-text);
  }
</style>
