<!--
  The new outline of a rebuild, in place of the essay column (006 FR-029, screens.md "Rebuild
  outline view"). It shows no essay text.
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { tick } from 'svelte';
  import { endRebuildOutline } from '../../guide/transitions';
  import { t } from '../../i18n';
  import { changeGuide } from '../../stores/guide';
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

  // The view goes away with its buttons, so the focus goes to the essay.
  async function done(): Promise<void> {
    await changeGuide(endRebuildOutline);
    await tick();
    restoreFocus('editor');
  }
</script>

<div class="rebuild-view">
  <OutlineTab {editor} {topic} {lang} place="essay" />
  <div class="actions">
    <Button variant="primary" aria-disabled={readOnly} onclick={() => !readOnly && void done()}>
      {$t('guide.rebuild.outlineDone')}
    </Button>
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
