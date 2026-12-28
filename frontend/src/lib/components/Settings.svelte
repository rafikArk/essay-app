<!-- The interface language, the theme, and the facts about the app (FR-003, FR-005). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { openLink } from '../editor/linkPolicy';
  import { getAppInfo, type AppInfo, type Settings, type SettingsPatch } from '../api';
  import { t } from '../i18n';
  import { report } from '../stores/library';
  import { settings, updateSettings } from '../stores/settings';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import './field.css';

  let { onclose }: { onclose: () => void } = $props();

  const REPOSITORY = 'https://github.com/rafikArk/essay-app';

  const id = $props.id();
  let info = $state.raw<AppInfo | null>(null);

  const change = (patch: SettingsPatch) => void updateSettings(patch).catch(report);

  onMount(() => {
    getAppInfo()
      .then((value) => (info = value))
      .catch(report);
  });
</script>

<Dialog width="form" data-tour="settings-dialog" aria-labelledby="{id}-title" oncancel={onclose}>
  <h2 id="{id}-title">{$t('settings.title')}</h2>

  <label>
    <span>{$t('settings.language')}</span>
    <span class="select">
    <select
      class="field"
      data-autofocus
      name="language"
      value={$settings?.language ?? 'system'}
      onchange={(event) =>
        change({ language: event.currentTarget.value as Settings['language'] })}
    >
      <option value="system">{$t('settings.system')}</option>
      <option value="en" lang="en">{$t('lang.en')}</option>
      <option value="ar" lang="ar">{$t('lang.ar')}</option>
    </select>
    <UiIcon name="chevron-down" />
    </span>
  </label>

  <label>
    <span>{$t('settings.theme')}</span>
    <span class="select">
    <select
      class="field"
      name="theme"
      value={$settings?.theme ?? 'system'}
      onchange={(event) => change({ theme: event.currentTarget.value as Settings['theme'] })}
    >
      <option value="system">{$t('settings.system')}</option>
      <option value="light">{$t('settings.theme.light')}</option>
      <option value="dark">{$t('settings.theme.dark')}</option>
    </select>
    <UiIcon name="chevron-down" />
    </span>
  </label>

  {#if info}
    <dl>
      <dt>{$t('settings.version')}</dt>
      <dd><bdi dir="ltr">{info.version}</bdi></dd>
      <dt>{$t('settings.libraryName')}</dt>
      <dd><bdi>{info.libraryName}</bdi></dd>
      <dt>{$t('settings.libraryFolder')}</dt>
      <dd><bdi dir="ltr">{info.libraryFolder}</bdi></dd>
      <dt>{$t('settings.libraryPath')}</dt>
      <dd><bdi dir="ltr">{info.libraryPath}</bdi></dd>
    </dl>
  {/if}

  <section aria-labelledby="{id}-about">
    <h3 id="{id}-about">{$t('settings.about')}</h3>
    <p>{$t('settings.about.license')}</p>
    <p>
      <Button variant="link" onclick={() => openLink(REPOSITORY)}>
        {$t('settings.about.source')}
      </Button>
    </p>
    <h4>{$t('settings.about.credits')}</h4>
    <ul>
      <li>{$t('settings.about.wails')}</li>
      <li>{$t('settings.about.fonts')}</li>
    </ul>
  </section>

  <div class="actions">
    <Button onclick={onclose}>{$t('settings.close')}</Button>
  </div>
</Dialog>

<style>
  label {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    justify-content: space-between;
    margin-block-end: var(--space-3);
  }

  .select {
    inline-size: calc(var(--space-16) * 3);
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

  section {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  h3,
  h4 {
    margin: 0;
    color: var(--color-text);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  p {
    margin: 0;
  }

  ul {
    margin-block: 0;
    padding-inline-start: var(--space-4);
  }
</style>
