<!-- Exports one essay to a file (004 contracts/ui.md "Export dialog"). -->
<script module lang="ts">
  import type { ExportFormat } from '../api/export';

  // The last format of the session.
  let lastFormat: ExportFormat = 'docx';
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { exportDefaults, exportSheet, type ExportDefaults, type Paper } from '../api/export';
  import { errorText } from '../api/errors';
  import { t } from '../i18n';
  import { flush } from '../stores/sheet';
  import { isolate } from '../text/isolate';
  import Button from './Button.svelte';
  import Checkbox from './Checkbox.svelte';
  import Dialog from './Dialog.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import './field.css';

  let {
    sheet,
    onclose,
    ondone,
  }: {
    sheet: { id: number; title: string };
    onclose: () => void;
    /** The export wrote the file. */
    ondone: (fileName: string) => void;
  } = $props();

  const id = $props.id();
  // Null until Go tells which formats exist.
  let defaults = $state.raw<ExportDefaults | null>(null);
  let format = $state<ExportFormat>('docx');
  let paper = $state<Paper>('a4');
  let includeOutline = $state(false);
  let includeNotes = $state(false);
  let busy = $state(false);
  let failed = $state<string | null>(null);

  // The order of the contract. PDF is there only when the app can make one (FR-050).
  const formats = $derived(
    (['docx', 'pdf', 'html', 'md', 'txt'] satisfies ExportFormat[]).filter(
      (value) => value !== 'pdf' || defaults?.pdfAvailable,
    ),
  );

  onMount(() => {
    exportDefaults().then(
      (got) => {
        paper = got.paper;
        format = lastFormat === 'pdf' && !got.pdfAvailable ? 'docx' : lastFormat;
        defaults = got;
      },
      (raw) => (failed = errorText(raw)),
    );
  });

  // OK goes back to the export dialog. With no defaults, there is none.
  function dismiss(): void {
    if (defaults) failed = null;
    else onclose();
  }

  async function submit(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await flush();
      const result = await exportSheet({
        sheetId: sheet.id,
        format,
        includeOutline,
        includeNotes,
        paper,
        fallbackName: $t('export.untitled'),
      });
      if (!result.canceled) {
        // The path has the separators of the operating system.
        ondone(result.path.split(/[/\\]/).pop()!);
        onclose();
      }
    } catch (raw) {
      failed = errorText(raw);
    } finally {
      busy = false;
    }
  }
</script>

{#if defaults}
  <Dialog width="form" data-tour="export-dialog" aria-labelledby="{id}-title" oncancel={onclose}>
    <form
      onsubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 id="{id}-title">
        {$t('export.title', { name: isolate(sheet.title || $t('list.untitled')) })}
      </h2>
      <div class="fields">
        <label>
          {$t('export.format')}
          <span class="select">
            <select
              class="field"
              name="format"
              data-autofocus
              bind:value={format}
              onchange={() => (lastFormat = format)}
            >
              {#each formats as value (value)}
                <option {value}>{$t(`export.format.${value}`)}</option>
              {/each}
            </select>
            <UiIcon name="chevron-down" />
          </span>
        </label>
        <Checkbox
          name="includeOutline"
          label={$t('export.includeOutline')}
          bind:checked={includeOutline}
        />
        <Checkbox name="includeNotes" label={$t('export.includeNotes')} bind:checked={includeNotes} />
        {#if format === 'pdf'}
          <label>
            {$t('export.paper')}
            <span class="select">
              <select class="field" name="paper" bind:value={paper}>
                <option value="a4">{$t('export.paper.a4')}</option>
                <option value="letter">{$t('export.paper.letter')}</option>
              </select>
              <UiIcon name="chevron-down" />
            </span>
          </label>
        {/if}
      </div>
      <div class="actions">
        <Button class="cancel" onclick={onclose}>{$t('dialog.cancel')}</Button>
        <Button variant="primary" type="submit" aria-busy={busy} aria-disabled={busy}>
          {$t('export.submit')}
        </Button>
      </div>
    </form>
  </Dialog>
{/if}

{#if failed}
  <Dialog width="confirm" role="alertdialog" aria-labelledby="{id}-failed" oncancel={dismiss}>
    <h2 id="{id}-failed">{$t('export.failed')}</h2>
    <p>{failed}</p>
    <div class="actions">
      <Button variant="primary" data-autofocus onclick={dismiss}>{$t('dialog.ok')}</Button>
    </div>
  </Dialog>
{/if}

<style>
  .fields {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
  }

  label:has(select) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
</style>
