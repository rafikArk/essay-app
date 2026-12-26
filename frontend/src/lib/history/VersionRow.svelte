<!-- One version as a list row (specs/003-history-search/contracts/screens.md "Version row"). -->
<script lang="ts">
  import BidiText from '../components/BidiText.svelte';
  import '../components/listRow.css';
  import Menu, { type MenuItem } from '../components/Menu.svelte';
  import { formatDate, formatNumber, language, t } from '../i18n';
  import type { VersionSummary } from '../stores/history';
  import type { EssayLang } from '../text/bidi';

  interface Props {
    version: VersionSummary;
    lang: EssayLang;
    /** A trashed essay: no rename and no delete. */
    readOnly?: boolean;
    onpreview?: (version: VersionSummary) => void;
    onrename: (version: VersionSummary) => void;
    ondelete: (version: VersionSummary) => void;
  }

  let { version, lang, readOnly = false, onpreview, onrename, ondelete }: Props = $props();

  // formatDate reads the interface language, so a change of it must make the date again.
  const date = $derived.by(() => {
    void $language;
    return formatDate(version.createdAt, { dateStyle: 'medium', timeStyle: 'short' });
  });
  const origin = $derived(
    version.origin === 'writer'
      ? undefined
      : $t(
          version.origin === 'before_restore'
            ? 'history.origin.beforeRestore'
            : 'history.origin.beforeReplaceAll',
        ),
  );

  const items = $derived<MenuItem[]>([
    ...(onpreview
      ? [{ label: $t('history.preview'), keys: 'Enter', onselect: () => onpreview(version) }]
      : []),
    ...(readOnly
      ? []
      : [
          { label: $t('history.rename'), keys: 'F2', onselect: () => onrename(version) },
          {
            label: $t('history.delete'),
            keys: 'Delete',
            danger: true,
            onselect: () => ondelete(version),
          },
        ]),
  ]);

  function keydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || readOnly) return;
    const action = { F2: onrename, Delete: ondelete }[event.key];
    if (!action) return;
    event.preventDefault();
    action(version);
  }
</script>

<div class="version-row list-row" data-version={version.id}>
  <button
    type="button"
    class="row-main"
    aria-keyshortcuts={[onpreview && 'Enter', !readOnly && 'F2 Delete'].filter(Boolean).join(' ')}
    onclick={() => onpreview?.(version)}
    onkeydown={keydown}
  >
    <span class="lines">
      <!-- A date is interface text. Only a name takes the essay direction. -->
      <span class="name" dir={version.name ? (lang === 'ar' ? 'rtl' : 'ltr') : undefined}>
        {#if version.name}<BidiText text={version.name} {lang} />{:else}<bdi>{date}</bdi>{/if}
      </span>
      <span class="detail">
        <bdi>{date}</bdi> ·
        <bdi>{$t('status.words', { count: formatNumber(version.wordCount) })}</bdi>
        {#if origin}· <bdi>{origin}</bdi>{/if}
      </span>
    </span>
  </button>
  {#if items.length}
    <span class="row-action"><Menu label={$t('history.more')} {items} /></span>
  {/if}
</div>

<style>
  .lines {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    unicode-bidi: isolate;
  }

  /* The line wraps, so the origin label is not cut. */
  .detail {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }
</style>
