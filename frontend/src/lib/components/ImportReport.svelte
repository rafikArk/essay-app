<!-- The result of an import, one row for each file (004 contracts/ui.md "Import report dialog"). -->
<script lang="ts">
  import type { ImportFile, ImportReport } from '../api/import';
  import { language, t, type MessageKey, type Params } from '../i18n';
  import en from '../i18n/en.json';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  let { report, onclose }: { report: ImportReport; onclose: () => void } = $props();

  const id = $props.id();

  /** The text of a code from Go. A code with no message must not stop the dialog. */
  function message(key: string, params?: Params): string {
    return key in en
      ? $t(key as MessageKey, params)
      : $t('error.unknown', { detail: key.slice(key.lastIndexOf('.') + 1) });
  }

  const leftOut = (file: ImportFile): string =>
    $t('import.dropped', {
      list: file.dropped
        .map((code) => message(`import.dropped.${code}`))
        .join($language === 'ar' ? '، ' : ', '),
    });
</script>

<Dialog width="form" aria-labelledby="{id}-title" oncancel={onclose}>
  <h2 id="{id}-title">{$t('import.report.title')}</h2>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the keyboard must scroll a long list) -->
  <ul tabindex="0" aria-labelledby="{id}-title">
    {#each report.files as file, index (index)}
      <li>
        <span class="name" dir="auto">{file.name}</span>
        {#if file.ok}
          <span dir="auto">{file.title || $t('list.untitled')}</span>
          <span class="detail">{$t(`lang.${file.lang}`)}</span>
          {#if file.dropped.length}
            <span class="detail">{leftOut(file)}</span>
          {/if}
        {:else}
          <span class="failed">{message(`import.error.${file.error}`)}</span>
        {/if}
      </li>
    {/each}
  </ul>
  <div class="actions">
    <Button variant="primary" data-autofocus onclick={onclose}>{$t('import.report.close')}</Button>
  </div>
</Dialog>

<style>
  ul {
    overflow-y: auto;
    max-block-size: var(--size-dialog-list);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    padding-block: var(--space-2);
  }

  li + li {
    border-block-start: 1px solid var(--color-separator);
  }

  .name {
    font-weight: 700;
  }

  .detail {
    color: var(--color-text-muted);
  }

  .failed {
    color: var(--color-danger);
  }
</style>
