<!--
  The component gallery: each shared part in each static state (005 SC-005, research R19).
  It is not in a release build. The headings are component names, so they have no translation.
  Hover, press, and focus need a person or the keyboard walk.
-->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Button from '../lib/components/Button.svelte';
  import IconButton from '../lib/components/IconButton.svelte';
  import Menu, { type MenuItem } from '../lib/components/Menu.svelte';
  import PaneHeader from '../lib/components/PaneHeader.svelte';
  import Popover from '../lib/components/Popover.svelte';
  import TopBar from '../lib/components/TopBar.svelte';
  import UiIcon, { icons, type IconName } from '../lib/components/icons/UiIcon.svelte';
  import { fillTooltip } from '../lib/components/Tooltip';
  import { createEditor } from '../lib/editor/createEditor';
  import { t, type MessageKey } from '../lib/i18n';
  import { keysOf } from '../lib/shortcuts';
  import { loadSettings } from '../lib/stores/settings';
  import { watchUi } from '../lib/stores/ui';

  const variants: [NonNullable<Parameters<typeof Button>[1]['variant']>, MessageKey][] = [
    ['primary', 'list.new'],
    ['secondary', 'trash.restore'],
    ['danger', 'trash.delete'],
    ['danger-quiet', 'group.delete'],
    ['link', 'settings.open'],
  ];

  const none = () => {};
  const items = $derived<MenuItem[]>([
    {
      label: $t('library.top'),
      onselect: none,
      section: $t('list.move'),
      role: 'menuitemradio',
      checked: true,
    },
    { label: $t('list.star'), onselect: none, role: 'menuitemcheckbox', checked: true },
    { label: $t('list.duplicate'), onselect: none, disabled: true },
    { label: $t('trash.delete'), onselect: none, danger: true },
  ]);
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  let anchor = $state<HTMLElement>();
  let main: HTMLElement;
  let samples: HTMLElement;

  // The samples leave the top layer, so that each one stays in its section.
  async function settle(): Promise<void> {
    await tick();
    for (const panel of samples.querySelectorAll('.floating')) panel.removeAttribute('popover');
    main.scrollTop = 0;
  }

  let manual: HTMLElement;
  let auto: HTMLElement;
  let opener: HTMLButtonElement;
  let narrow: HTMLElement;
  let wide: HTMLElement;
  // The WebKit features that the menus and the top bar need (005 T027).
  let popover = $state('...');
  let query = $state('...');

  const sample = (element: HTMLElement) =>
    fillTooltip(element, { label: $t('toolbar.bold'), keys: keysOf('editor.bold') });

  function checkPopover(): boolean {
    try {
      manual.showPopover();
      opener.click();
      return manual.matches(':popover-open') && auto.matches(':popover-open');
    } catch {
      return false;
    } finally {
      auto.hidePopover?.();
      // The sample in the corner covers the other samples. `.tooltip` sets its own `display`.
      manual.style.display = 'none';
    }
  }

  const answer = (element: HTMLElement) =>
    getComputedStyle(element).getPropertyValue('--gallery-query').trim();

  onMount(() => {
    const offUi = watchUi();
    void settle();
    void loadSettings();
    popover = checkPopover() ? 'pass' : 'fail';
    query = answer(narrow) === 'narrow' && answer(wide) === 'wide' ? 'pass' : 'fail';
    return offUi;
  });
</script>

<main bind:this={main}>
  <section>
    <h2 dir="ltr">UiIcon</h2>
    <ul>
      {#each Object.keys(icons) as name (name)}
        <li><UiIcon name={name as IconName} /><bdi dir="ltr">{name}</bdi></li>
      {/each}
    </ul>
  </section>

  <div>
    <section>
      <h2 dir="ltr">Button</h2>
      {#each variants as [variant, label] (variant)}
        <div class="row">
          <bdi class="name" dir="ltr">{variant}</bdi>
          <Button {variant}>{$t(label)}</Button>
          <Button {variant} disabled>{$t(label)}</Button>
        </div>
      {/each}
    </section>

    <section>
      <h2 dir="ltr">IconButton</h2>
      <div class="row">
        <IconButton icon="settings" label={$t('settings.open')} shortcut="app.settings" />
        <IconButton icon="bold" label={$t('toolbar.bold')} pressed={false} />
        <IconButton icon="bold" label={$t('toolbar.bold')} pressed />
        <IconButton icon="undo" label={$t('toolbar.undo')} disabled />
        <IconButton icon="redo" label={$t('toolbar.redo')} aria-disabled="true" />
      </div>
    </section>

    <section>
      <h2 dir="ltr">PaneHeader</h2>
      <PaneHeader title={$t('library.label')}>
        <IconButton icon="new-group" label={$t('group.new')} shortcut="app.newGroup" />
      </PaneHeader>
      <PaneHeader title="Urban heat and the shade of old streets · الحرارة في المدن">
        <IconButton icon="sort" label={$t('list.sort')} />
        <IconButton icon="new-essay" label={$t('list.new')} shortcut="app.newEssay" />
      </PaneHeader>
    </section>

    <section>
      <h2 dir="ltr">Tooltip</h2>
      {#key $t}
        <div class="tooltip sample" {@attach sample}></div>
      {/key}
    </section>

    <section>
      <h2 dir="ltr">WebKit</h2>
      <p dir="ltr">Popover API: {popover}</p>
      <p dir="ltr">Container query: {query}</p>
      <div class="box narrow"><span bind:this={narrow}></span></div>
      <div class="box"><span bind:this={wide}></span></div>
      <button bind:this={opener} popovertarget="gallery-auto" hidden>auto</button>
      <div bind:this={auto} id="gallery-auto" popover="auto">auto</div>
      <div bind:this={manual} class="tooltip corner" popover="manual" dir="ltr">popover</div>
    </section>
  </div>

  <section class="wide">
    <h2 dir="ltr">TopBar</h2>
    <TopBar {editor} scrolled onsettings={none} />
    <div class="small">
      <TopBar {editor} onsettings={none} onshortcuts={none} />
    </div>
  </section>

  <div class="samples" bind:this={samples}>
    <section>
      <h2 dir="ltr">Menu</h2>
      <Menu label={$t('list.actions')} {items} open />
    </section>

    <section>
      <h2 dir="ltr">Popover</h2>
      <span bind:this={anchor}><IconButton icon="more" label={$t('group.actions')} /></span>
      {#if anchor}
        <Popover opener={anchor} label={$t('group.actions')} onclose={none}>
          <label>{$t('group.name')} <input /></label>
          <Button>{$t('group.rename')}</Button>
        </Popover>
      {/if}
    </section>
  </div>
</main>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-4);
    align-content: start;
    box-sizing: border-box;
    block-size: 100%;
    overflow: auto;
    padding: var(--space-3);
  }

  .wide {
    grid-column: 1 / -1;
  }

  .small {
    max-inline-size: calc(var(--space-12) * 9);
  }

  h2 {
    margin-block: var(--space-2);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li,
  .row {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }

  li,
  .name {
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .row {
    margin-block-end: var(--space-1);
  }

  .name {
    inline-size: calc(var(--space-12) * 2);
    flex: none;
    white-space: nowrap;
  }

  p {
    margin: 0;
  }

  .sample {
    position: static;
    inline-size: fit-content;
  }

  .corner {
    inset-block-end: var(--space-2);
    inset-inline-end: var(--space-2);
  }

  .samples {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-4);
    align-items: start;
  }

  .samples :global(.floating) {
    position: static;
    inline-size: fit-content;
  }

  /* The two boxes are the input of the container query check. */
  .box {
    container-type: inline-size;
    inline-size: 100%;
  }

  .box.narrow {
    inline-size: var(--space-16);
  }

  .box span {
    --gallery-query: wide;
  }

  @container (max-width: 100px) {
    .box span {
      --gallery-query: narrow;
    }
  }
</style>
