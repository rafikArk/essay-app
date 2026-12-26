<!-- The interface language, the theme, and the facts about the app (FR-003, FR-005). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { getAppInfo, type AppInfo, type Settings, type SettingsPatch } from '../api';
  import { t } from '../i18n';
  import { report } from '../stores/library';
  import { settings, updateSettings } from '../stores/settings';

  let { onclose }: { onclose: () => void } = $props();

  let dialog: HTMLDialogElement;
  let first: HTMLSelectElement;
  let info = $state.raw<AppInfo | null>(null);

  const change = (patch: SettingsPatch) => void updateSettings(patch).catch(report);

  onMount(() => {
    // jsdom has no showModal.
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    first.focus();
    getAppInfo()
      .then((value) => (info = value))
      .catch(report);
  });
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="settings-title"
  oncancel={(event) => {
    event.preventDefault();
    onclose();
  }}
>
  <h2 id="settings-title">{$t('settings.title')}</h2>

  <label>
    <span>{$t('settings.language')}</span>
    <select
      bind:this={first}
      name="language"
      value={$settings?.language ?? 'system'}
      onchange={(event) =>
        change({ language: event.currentTarget.value as Settings['language'] })}
    >
      <option value="system">{$t('settings.system')}</option>
      <option value="en" lang="en">{$t('lang.en')}</option>
      <option value="ar" lang="ar">{$t('lang.ar')}</option>
    </select>
  </label>

  <label>
    <span>{$t('settings.theme')}</span>
    <select
      name="theme"
      value={$settings?.theme ?? 'system'}
      onchange={(event) => change({ theme: event.currentTarget.value as Settings['theme'] })}
    >
      <option value="system">{$t('settings.system')}</option>
      <option value="light">{$t('settings.theme.light')}</option>
      <option value="dark">{$t('settings.theme.dark')}</option>
    </select>
  </label>

  {#if info}
    <dl>
      <dt>{$t('settings.version')}</dt>
      <dd><bdi dir="ltr">{info.version}</bdi></dd>
      <dt>{$t('settings.libraryPath')}</dt>
      <dd><bdi dir="ltr">{info.libraryPath}</bdi></dd>
    </dl>
  {/if}

  <div class="actions">
    <button type="button" onclick={onclose}>{$t('settings.close')}</button>
  </div>
</dialog>

<style>
  dialog {
    inline-size: min(28rem, 100% - 2 * var(--space-4));
    padding: var(--space-6);
    border: 1px solid var(--color-separator);
    border-radius: var(--radius-medium);
    background: var(--color-surface-raised);
    color: var(--color-text);
    box-shadow: var(--shadow-raised);
  }

  h2 {
    margin-block-start: 0;
    font-size: var(--text-body);
    line-height: var(--line-body);
  }

  label {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    justify-content: space-between;
    margin-block-end: var(--space-3);
  }

  dl {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  dd {
    margin-inline-start: 0;
    margin-block-end: var(--space-2);
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
