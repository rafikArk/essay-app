<!-- Errors and notices for the writer. A save failure stays until a save passes (FR-040). -->
<script lang="ts">
  import type { SpellStatus } from '../api';
  import type { AppError } from '../api/errors';
  import { t } from '../i18n';
  import type { SaveState } from '../stores/saver';

  let {
    save,
    failure,
    spell,
    ondismiss,
    onspelldismiss,
  }: {
    save: SaveState;
    failure: AppError | null;
    spell: SpellStatus | null;
    ondismiss: () => void;
    onspelldismiss: () => void;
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
{#if spell}
  <div class="banner info" role="status">
    <span>{$t(`spell.missing.${spell.lang}`, { dictionary: spell.dictionary })}</span>
    <button type="button" onclick={onspelldismiss}>{$t('banner.dismiss')}</button>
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
    color: var(--color-text-on-danger);
  }

  .info {
    background: var(--color-accent);
    color: var(--color-text-on-accent);
  }
</style>
