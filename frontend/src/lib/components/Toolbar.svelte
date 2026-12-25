<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { t } from '../i18n';

  let { editor }: { editor: Editor } = $props();

  let foreign = $state(false);
  let editable = $state(true);

  $effect(() => {
    const current = editor;
    const update = () => {
      foreign = current.isActive('foreignTerm');
      editable = current.isEditable;
    };
    update();
    current.on('transaction', update);
    return () => current.off('transaction', update);
  });
</script>

<div class="toolbar" role="toolbar" aria-label={$t('toolbar.label')}>
  <!-- A press must not move the focus out of the editor. -->
  <button
    type="button"
    aria-pressed={foreign}
    aria-keyshortcuts="Control+Shift+L"
    title="{$t('toolbar.foreignTerm')} (Ctrl+Shift+L)"
    disabled={!editable}
    onmousedown={(event) => event.preventDefault()}
    onclick={() => editor.chain().focus().toggleForeignTerm().run()}
  >
    {$t('toolbar.foreignTerm')}
  </button>
</div>
