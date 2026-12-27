<!--
  The new outline of a rebuild, in place of the essay column (006 FR-029, screens.md "Rebuild
  outline view"). It shows no essay text.
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { onMount, tick } from 'svelte';
  import { endRebuildOutline } from '../../guide/transitions';
  import { t } from '../../i18n';
  import { outlineItems } from '../../method/query';
  import type { OutlineItem } from '../../method/types';
  import { changeGuide, clearOutline, newestCopyOutline } from '../../stores/guide';
  import { restoreFocus } from '../../stores/ui';
  import type { EssayLang } from '../../text/bidi';
  import Button from '../Button.svelte';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import OutlineTab from '../method/OutlineTab.svelte';

  let {
    editor,
    topic,
    lang,
    readOnly = false,
  }: { editor: Editor; topic: string; lang: EssayLang; readOnly?: boolean } = $props();

  let asking = $state(false);

  // A crash between the copy and the clear leaves the old outline in the essay. The view shows
  // no outline until it knows the outline of the newest copy (FR-029).
  let kept = $state.raw<OutlineItem[]>();
  let live = $state.raw<OutlineItem[]>([]);
  onMount(() => {
    const read = () => (live = outlineItems(editor.state.doc));
    read();
    editor.on('transaction', read);
    void newestCopyOutline().then((outline) => (kept = outline));
    return () => editor.off('transaction', read);
  });
  const shape = (list: OutlineItem[]) =>
    JSON.stringify(list.map(({ id, level, text }) => [id, level, text]));
  const stale = $derived(Boolean(kept?.length) && shape(live) === shape(kept!));

  // The view goes away with its buttons, so the focus goes to the essay.
  async function done(): Promise<void> {
    await changeGuide(endRebuildOutline);
    await tick();
    restoreFocus('editor');
  }
</script>

<div class="rebuild-view">
  {#if stale}
    <div class="actions">
      <p>{$t('guide.rebuild.clear.title')}</p>
      <Button
        variant="primary"
        aria-disabled={readOnly}
        onclick={() => !readOnly && clearOutline(editor)}
      >
        {$t('guide.rebuild.clear.action')}
      </Button>
    </div>
  {:else if kept}
    <OutlineTab {editor} {topic} {lang} place="essay" />
  {/if}
  <div class="actions">
    {#if kept && !stale}
      <Button variant="primary" aria-disabled={readOnly} onclick={() => !readOnly && void done()}>
        {$t('guide.rebuild.outlineDone')}
      </Button>
    {/if}
    <Button aria-disabled={readOnly} onclick={() => (asking = !readOnly)}>
      {$t('guide.rebuild.showEssay.title')}
    </Button>
  </div>
  {#if asking}
    <ConfirmDialog
      title={$t('guide.rebuild.showEssay.title')}
      message={$t('guide.rebuild.showEssay.message')}
      confirmLabel={$t('guide.rebuild.showEssay.title')}
      cancelLabel={$t('dialog.cancel')}
      variant="primary"
      oncancel={() => (asking = false)}
      onconfirm={() => {
        asking = false;
        void done();
      }}
    />
  {/if}
</div>

<style>
  .rebuild-view {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
    min-block-size: 0;
    padding-block: var(--space-2);
  }

  p {
    flex-basis: 100%;
    margin: 0;
  }

  .actions {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block: var(--space-4);
    padding-inline: var(--column-padding);
  }
</style>
