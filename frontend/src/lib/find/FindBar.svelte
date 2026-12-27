<!-- The find bar of the open essay (contracts/screens.md "Find bar"). The plugin holds its state. -->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { tick, untrack } from 'svelte';
  import Banner from '../components/Banner.svelte';
  import Button from '../components/Button.svelte';
  import IconButton from '../components/IconButton.svelte';
  import '../components/field.css';
  import { formatNumber, t } from '../i18n';
  import { historyBusy, saveVersion } from '../stores/history';
  import { report } from '../stores/library';
  import { settings, updateSettings } from '../stores/settings';
  import { findRequest, replaceNotice, type FindPlace } from '../stores/ui';
  import type { EssayLang } from '../text/bidi';
  import { showNotice } from '../ui/undoNotice';
  import { FIND_REPLACE_ALL, replaceAll, replaceOne } from './commands';
  import { findKey, nextMatch, setFind, type FindState } from './plugin';

  let {
    editor,
    lang,
    viewOnly = false,
  }: {
    editor: Editor;
    /** The essay language gives the direction of the fields. */
    lang: EssayLang;
    /** A trashed essay or a preview: find works, replace does not. */
    viewOnly?: boolean;
  } = $props();

  let find = $state.raw<FindState>();
  let queryField = $state<HTMLInputElement>();
  let replaceField = $state<HTMLInputElement>();
  /** True during the version save of "Replace all". */
  let replacingAll = $state(false);
  /** True after a "Replace all" that had no version. */
  let notSaved = $state(false);

  $effect(() => {
    const current = editor;
    const update = () => (find = current.isDestroyed ? undefined : findKey.getState(current.state));
    update();
    current.on('transaction', update);
    return () => current.off('transaction', update);
  });

  // The options are the same in all essays (FR-007). Each effect runs only when its saved
  // value changes, so a search result keeps its own options.
  const savedCase = $derived($settings?.find?.matchCase);
  const savedMarks = $derived($settings?.find?.ignoreDiacritics);
  const sync = (name: keyof FindState['options'], value: boolean | undefined) => {
    const current = editor;
    untrack(() => {
      if (value !== undefined && !current.isDestroyed) {
        set({ options: { ...now().options, [name]: value } });
      }
    });
  };
  $effect(() => sync('matchCase', savedCase));
  $effect(() => sync('ignoreDiacritics', savedMarks));

  // Ctrl+F, Ctrl+H, and F3 ask for the bar.
  $effect(() => {
    const request = $findRequest;
    if (!request) return;
    findRequest.set(null);
    untrack(() => void open(request));
  });

  async function open({ replace, query, at }: NonNullable<typeof $findRequest>): Promise<void> {
    // The essay column can still be hidden after Rewrite or Reorder.
    await tick();
    if (editor.isDestroyed) return;
    const shown = now();
    // A new open shows a footnote popover that the writer closed before.
    if (at) set({ open: false });
    set({
      open: true,
      replace: replace || (shown.open && shown.replace),
      ...(query === undefined ? {} : { query }),
      // The rule of the library search. The saved options do not change.
      ...(at ? { options: { matchCase: false, ignoreDiacritics: true } } : {}),
    });
    await tick();
    queryField?.focus();
    queryField?.select();
    if (at && !editor.isDestroyed) goTo(at);
  }

  /** Makes the first match of the block or the footnote current. */
  function goTo({ kind, ref }: FindPlace): void {
    let from = -1;
    let to = -1;
    editor.state.doc.descendants((node, pos) => {
      if (from < 0 && node.attrs.id === ref) [from, to] = [pos, pos + node.nodeSize];
      return from < 0;
    });
    const inside = now().matches.map(({ where }, index) => {
      const at = where.kind === 'text' ? where.from : where.pos;
      return { index, kind: where.kind, in: at >= from && at < to };
    });
    // A block result matched the text of the block, not of its footnotes.
    const wanted = kind === 'block' ? 'text' : 'footnote';
    const found =
      inside.find((m) => m.in && m.kind === wanted) ?? inside.find((m) => m.in);
    if (found) set({ current: found.index });
  }

  const dir = $derived(lang === 'ar' ? 'rtl' : 'ltr');
  const total = $derived(find?.matches.length ?? 0);
  const replacing = $derived(!!find?.replace && !viewOnly);
  const position = $derived(
    !find?.query
      ? ''
      : total
        ? $t('find.position', {
            current: formatNumber(find.current + 1),
            total: formatNumber(total),
          })
        : $t('find.noResults'),
  );

  const set = (patch: Partial<FindState>) => editor.view.dispatch(setFind(editor.state.tr, patch));
  const now = () => findKey.getState(editor.state)!;

  function move(step: 1 | -1): void {
    const tr = nextMatch(editor.state, step);
    if (tr) editor.view.dispatch(tr);
  }

  function toggleOption(name: keyof FindState['options']): void {
    const { options } = now();
    const next = { ...options, [name]: !options[name] };
    set({ options: next });
    // Only this option. The other one can be the temporary value of a search result.
    const saved = $settings?.find ?? options;
    updateSettings({ find: { ...saved, [name]: next[name] } }).catch(report);
  }

  function close(): void {
    set({ open: false, ...($settings?.find ? { options: $settings.find } : {}) });
    editor.view.focus();
  }

  function replaceCurrent(): void {
    const { matches, current, replacement } = now();
    const match = matches[current];
    if (!match) return;
    const tr = replaceOne(editor.state, match, replacement, editor.isEditable);
    if (tr) editor.view.dispatch(tr);
    // The button can become disabled. A disabled button loses the focus.
    replaceField?.focus();
  }

  /** The matches of the current text. The list of the plugin can be 100 ms old. */
  function allMatches(): FindState {
    set({ matches: [] });
    return now();
  }

  // The version comes first, so the writer can go back after the undo history is gone (FR-020).
  async function replaceEvery(): Promise<void> {
    const before = allMatches();
    if (replacingAll || $historyBusy || !before.matches.length) return;
    notSaved = false;
    replacingAll = true;
    const saved = await saveVersion('', 'before_replace_all');
    replacingAll = false;
    // A different essay gives a new editor.
    if (editor.isDestroyed) return;
    if (!saved) {
      notSaved = true;
      return;
    }
    const { matches, query, replacement } = allMatches();
    // The writer asked for the texts of the click.
    if (query !== before.query || replacement !== before.replacement) return;
    const tr = replaceAll(editor.state, matches, replacement, editor.isEditable);
    if (!tr) return;
    editor.view.dispatch(tr);
    // After the dispatch: a change of the essay removes an old notice.
    replaceNotice.set({ ...showNotice(0, ''), count: tr.getMeta(FIND_REPLACE_ALL) });
    replaceField?.focus();
  }

  function keydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const alt = event.altKey && !event.ctrlKey && !event.metaKey;
    if (event.key === 'Escape') close();
    // The code is the physical key, for each keyboard layout.
    else if (alt && event.code === 'KeyC') toggleOption('matchCase');
    else if (alt && event.code === 'KeyD') toggleOption('ignoreDiacritics');
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  function findKeys(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    move(event.shiftKey ? -1 : 1);
  }

  function replaceKeys(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (event.ctrlKey) void replaceEvery();
    else replaceCurrent();
  }
</script>

{#if find?.open}
  <!-- The keys of the whole bar. Each control in it can have the focus. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="find-bar" data-tour="find-bar" role="search" aria-label={$t('find.bar')} onkeydown={keydown}>
    <div class="row">
      <input
        bind:this={queryField}
        class="field"
        aria-label={$t('find.field')}
        placeholder={$t('find.field')}
        {dir}
        {lang}
        value={find.query}
        oninput={(event) => set({ query: event.currentTarget.value })}
        onkeydown={findKeys}
      />
      <span class="count" role="status">{position}</span>
      <IconButton
        icon="chevron-up"
        label={$t('find.previous')}
        shortcut="find.previous"
        disabled={!total}
        onclick={() => move(-1)}
      />
      <IconButton
        icon="chevron-down"
        label={$t('find.next')}
        shortcut="find.next"
        disabled={!total}
        onclick={() => move(1)}
      />
      <IconButton
        icon="match-case"
        label={$t('find.matchCase')}
        shortcut="find.matchCase"
        pressed={find.options.matchCase}
        onclick={() => toggleOption('matchCase')}
      />
      <IconButton
        icon="ignore-diacritics"
        label={$t('find.ignoreDiacritics')}
        shortcut="find.diacritics"
        pressed={find.options.ignoreDiacritics}
        onclick={() => toggleOption('ignoreDiacritics')}
      />
      <IconButton
        icon="replace"
        label={$t('find.toggleReplace')}
        tip={viewOnly ? $t('find.viewOnly') : undefined}
        pressed={replacing}
        aria-disabled={viewOnly}
        onclick={() => set({ replace: !now().replace })}
      />
      <IconButton icon="close" label={$t('find.close')} shortcut="find.close" onclick={close} />
    </div>
    {#if replacing}
      <div class="row">
        <input
          bind:this={replaceField}
          class="field"
          aria-label={$t('find.replaceField')}
          placeholder={$t('find.replaceField')}
          {dir}
          {lang}
          value={find.replacement}
          oninput={(event) => set({ replacement: event.currentTarget.value })}
          onkeydown={replaceKeys}
        />
        <Button disabled={!total} onclick={replaceCurrent}>{$t('find.replace')}</Button>
        <Button disabled={!total || replacingAll || $historyBusy} onclick={replaceEvery}>
          {$t('find.replaceAll', { count: formatNumber(total) })}
        </Button>
      </div>
      {#if notSaved}
        <div class="failed">
          <Banner
            kind="danger"
            onclose={() => {
              notSaved = false;
              replaceField?.focus();
            }}
          >
            {$t('find.replaceNotSaved')}
          </Banner>
        </div>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .find-bar {
    box-sizing: border-box;
    inline-size: 100%;
    max-inline-size: calc(var(--editor-measure) + var(--space-16));
    margin-inline: auto;
    padding-inline: var(--space-2);
    border-block-end: 1px solid var(--color-separator);
    border-radius: var(--radius-medium);
    background: var(--color-surface-raised);
    box-shadow: var(--shadow-raised);
    color: var(--color-text);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .row {
    display: flex;
    gap: var(--space-1);
    align-items: center;
    block-size: var(--size-bar);
  }

  /* The bar is the text column already. */
  .failed :global(.column) {
    padding-block: 0 var(--space-2);
    padding-inline: 0;
  }

  .field {
    flex: 1;
    min-inline-size: 0;
  }

  .count {
    flex: none;
    color: var(--color-text-muted);
    white-space: nowrap;
  }
</style>
