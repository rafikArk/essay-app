<!--
  The read-only copy of an essay from before a rebuild, in place of the essay column (006 FR-028,
  screens.md "Earlier draft view"). The outline of the copy shows above its text.
-->
<script lang="ts">
  import type { JSONContent } from '@tiptap/core';
  import { onMount, untrack } from 'svelte';
  import type { Rebuild } from '../../api';
  import { createEditor } from '../../editor/createEditor';
  import { formatDate, language, t } from '../../i18n';
  import type { OutlineItem } from '../../method/types';
  import '../../styles/editor.css';
  import Banner from '../Banner.svelte';
  import BidiText from '../BidiText.svelte';
  import Button from '../Button.svelte';

  // To show another copy, create a new component.
  let { draft, onclose }: { draft: Rebuild; onclose: () => void } = $props();

  let element: HTMLDivElement;
  const doc = untrack(() => JSON.parse(draft.docJson) as JSONContent);
  const outline = (doc.attrs?.outline ?? []) as OutlineItem[];
  const dir = untrack(() => (draft.lang === 'ar' ? 'rtl' : 'ltr'));
  // `formatDate` reads the language, so the value changes with `$language`.
  const date = (time: number, _lang: string) => ({
    date: formatDate(time, { dateStyle: 'medium' }),
  });

  onMount(() => {
    const editor = createEditor({ element, content: doc, lang: draft.lang, readOnly: true });
    const box = editor.view.dom;
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-multiline', 'true');
    box.setAttribute('aria-readonly', 'true');
    box.setAttribute('aria-label', $t('essay.label'));
    return () => editor.destroy();
  });
</script>

<div class="draft-view">
  <Banner kind="info">
    {$t('guide.draft.notice', date(draft.createdAt, $language))}
    {#snippet actions()}
      <Button onclick={onclose}>{$t('guide.draft.close')}</Button>
    {/snippet}
  </Banner>
  <div class="scroll" {dir}>
    <div class="copy-head" lang={draft.lang}>
      {#if draft.topic.trim()}
        <p class="topic"><BidiText text={draft.topic} lang={draft.lang} /></p>
      {/if}
      {#if outline.length}
        <ul class="copy-outline" aria-label={$t('guide.draft.outline')}>
          {#each outline as item (item.id)}
            <li style:--depth={item.level - 1}>
              <BidiText text={item.text || $t('outline.noText')} lang={draft.lang} />
            </li>
          {/each}
        </ul>
      {/if}
    </div>
    <div class="essay-editor" bind:this={element}></div>
  </div>
</div>

<style>
  .draft-view {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
  }

  .scroll {
    flex: 1;
    overflow-y: auto;
    min-block-size: 0;
  }

  .copy-head {
    box-sizing: border-box;
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block-start: var(--space-4);
    padding-inline: var(--column-padding);
    overflow-wrap: anywhere;
  }

  .topic {
    margin: 0;
    color: var(--color-text-muted);
  }

  ul {
    margin-block: var(--space-3) 0;
    padding: 0;
    padding-block-end: var(--space-3);
    border-block-end: 1px solid var(--color-separator);
    list-style: none;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  li {
    padding-inline-start: calc(var(--depth) * var(--space-4));
  }
</style>
