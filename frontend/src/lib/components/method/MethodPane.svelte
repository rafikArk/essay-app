<!-- The pane of the method tools (specs/002-method-tools/contracts/screens.md "Layout"). -->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { tick } from 'svelte';
  import type { EssayVersion } from '../../api/history';
  import HistoryTab from '../../history/HistoryTab.svelte';
  import { t } from '../../i18n';
  import { openPreview } from '../../stores/history';
  import { guide } from '../../stores/guide';
  import {
    closeMethodPane,
    essayHidden,
    methodPane,
    tabHidden,
    type MethodTab,
  } from '../../stores/ui';
  import type { EssayLang } from '../../text/bidi';
  import GuideStrip from '../guide/GuideStrip.svelte';
  import GuideTab from '../guide/GuideTab.svelte';
  import IconButton from '../IconButton.svelte';
  import PaneHeader from '../PaneHeader.svelte';
  import NotesTab from './NotesTab.svelte';
  import OutlineTab from './OutlineTab.svelte';
  import SetAsideTab from './SetAsideTab.svelte';
  import TabList, { type Tab } from './TabList.svelte';

  interface Props {
    editor: Editor;
    topic: string;
    lang: EssayLang;
    /** The editor holds this version, view-only. The tools show its data. */
    version?: EssayVersion;
    /** The language of the open essay, for the version list. */
    essayLang?: EssayLang;
  }

  let { editor, topic, lang, version, essayLang = lang }: Props = $props();

  const id = $props.id();
  const tabs = $derived<(Tab & { id: MethodTab })[]>(
    (
      [
        { id: 'guide', name: $t('guide.title'), icon: 'guide' },
        { id: 'outline', name: $t('method.tab.outline'), icon: 'outline' },
        { id: 'notes', name: $t('method.tab.notes'), icon: 'note' },
        { id: 'setAside', name: $t('method.tab.setAside'), icon: 'set-aside' },
        { id: 'history', name: $t('history.tab'), icon: 'history' },
      ] as const
    ).map((tab) => ({ ...tab, disabled: tabHidden(tab.id, $essayHidden) })),
  );
  const select = (tab: string) => methodPane.set({ open: true, tab: tab as MethodTab });

  // The strip goes away with its button, so the tab takes the focus first.
  function showGuide(): void {
    document.getElementById(`${id}-tab-guide`)?.focus();
    select('guide');
  }

  // `Ctrl+PageUp` and `Ctrl+PageDown` go to the tab before and after (FR-042).
  async function keydown(event: KeyboardEvent): Promise<void> {
    if (!event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    const step = { PageUp: -1, PageDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const enabled = tabs.filter((tab) => !tab.disabled);
    const at = enabled.findIndex((tab) => tab.id === $methodPane.tab);
    const next = enabled[(at + step + enabled.length) % enabled.length].id;
    // The focused field goes away with its panel, so the tab takes the focus first.
    document.getElementById(`${id}-tab-${next}`)?.focus();
    select(next);
    await tick();
  }
</script>

<!-- The keys come from the controls inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="method-pane" data-tour="method-pane" role="region" aria-label={$t('pane.method')} onkeydown={keydown}>
  <PaneHeader>
    <TabList
      {tabs}
      selected={$methodPane.tab}
      label={$t('pane.method')}
      prefix={id}
      onselect={select}
    />
    <IconButton icon="close" label={$t('method.close')} onclick={closeMethodPane} />
  </PaneHeader>
  {#if $methodPane.tab !== 'guide' && $guide?.enabled}
    <GuideStrip onopen={showGuide} />
  {/if}
  {#each tabs as tab (tab.id)}
    <div
      class="panel"
      role="tabpanel"
      id="{id}-panel-{tab.id}"
      aria-labelledby="{id}-tab-{tab.id}"
      hidden={$methodPane.tab !== tab.id}
    >
      {#if tab.id === 'guide' && $methodPane.tab === 'guide'}
        <GuideTab {editor} />
      {:else if tab.id === 'outline' && $methodPane.tab === 'outline'}
        <OutlineTab {editor} {topic} {lang} {version} />
      {:else if tab.id === 'notes' && $methodPane.tab === 'notes'}
        <NotesTab {editor} {lang} {version} />
      {:else if tab.id === 'setAside' && $methodPane.tab === 'setAside'}
        <SetAsideTab {editor} {lang} {version} />
      {:else if tab.id === 'history' && $methodPane.tab === 'history'}
        <HistoryTab lang={essayLang} onpreview={(picked) => void openPreview(picked.id)} />
      {/if}
    </div>
  {/each}
</div>

<style>
  .method-pane {
    display: flex;
    flex-direction: column;
    min-block-size: 0;
    background: var(--color-surface-pane);
  }

  .panel {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
  }

  .panel[hidden] {
    display: none;
  }
</style>
