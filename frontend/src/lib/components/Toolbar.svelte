<script lang="ts">
  import type { ChainedCommands, Editor } from '@tiptap/core';
  import { addFootnote } from '../editor/extensions/footnote';
  import { applyLink, LINK_REQUEST } from '../editor/linkPolicy';
  import { t, type MessageKey } from '../i18n';
  import { keysOf, labelOf, type ShortcutId } from '../shortcuts';
  import IconButton from './IconButton.svelte';
  import type { IconName } from './icons/UiIcon.svelte';
  import LinkDialog from './LinkDialog.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';

  let { editor }: { editor: Editor } = $props();

  type CommandId = Extract<ShortcutId, `editor.${string}`>;

  interface Command {
    id: CommandId;
    /** The block types have no icon. */
    icon?: IconName;
    run: (chain: ChainedCommands) => unknown;
    /** A command with this has a pressed state. */
    mark?: [name: string, attributes?: Record<string, unknown>];
    /** False when the command can do nothing. */
    can?: () => boolean;
  }

  const toggle = (
    id: CommandId,
    icon: IconName,
    mark: string,
    run: Command['run'],
  ): Command => ({ id, icon, run, mark: [mark] });
  /** The target that the link dialog shows. Null while it is closed. */
  let linkHref = $state<string | null>(null);

  function openLinkDialog(): void {
    linkHref = editor.getAttributes('link').href ?? '';
  }

  // Mod-K in the editor asks for the dialog.
  // A change of essay gives the destroyed editor for a moment. It has no view.
  $effect(() => {
    if (editor.isDestroyed) return;
    const { dom } = editor.view;
    dom.addEventListener(LINK_REQUEST, openLinkDialog);
    return () => dom.removeEventListener(LINK_REQUEST, openLinkDialog);
  });

  // The block types of the block type menu. A narrow bar shows the short label.
  const blocks: (Command & { short: MessageKey })[] = [
    { id: 'editor.paragraph', short: 'toolbar.paragraphShort', run: (chain) => chain.setParagraph().run(), mark: ['paragraph'] },
    ...([1, 2, 3] as const).map((level): Command & { short: MessageKey } => ({
      id: `editor.heading${level}`,
      short: `toolbar.heading${level}Short`,
      run: (chain) => chain.toggleHeading({ level }).run(),
      mark: ['heading', { level }],
    })),
  ];

  // The groups by priority. Group 1 stays in the bar longest (docs/design/components.md).
  const groups: Command[][] = [
    [
      toggle('editor.bold', 'bold', 'bold', (chain) => chain.toggleBold().run()),
      toggle('editor.italic', 'italic', 'italic', (chain) => chain.toggleItalic().run()),
      // The dialog and the popover take the focus, so no chain command moves it back.
      toggle('editor.link', 'link', 'link', openLinkDialog),
    ],
    [
      toggle('editor.bulletList', 'bullet-list', 'bulletList', (chain) =>
        chain.toggleBulletList().run(),
      ),
      toggle('editor.orderedList', 'numbered-list', 'orderedList', (chain) =>
        chain.toggleOrderedList().run(),
      ),
      toggle('editor.taskList', 'checklist', 'taskList', (chain) => chain.toggleTaskList().run()),
      toggle('editor.blockquote', 'quote', 'blockquote', (chain) =>
        chain.toggleBlockquote().run(),
      ),
    ],
    [
      toggle('editor.strike', 'strike', 'strike', (chain) => chain.toggleStrike().run()),
      toggle('editor.highlight', 'highlight', 'highlight', (chain) =>
        chain.toggleHighlight().run(),
      ),
      toggle('editor.foreignTerm', 'foreign-term', 'foreignTerm', (chain) =>
        chain.toggleForeignTerm().run(),
      ),
      { id: 'editor.footnote', icon: 'footnote', run: () => addFootnote(editor) },
    ],
    [
      {
        id: 'editor.undo',
        icon: 'undo',
        run: (chain) => chain.undo().run(),
        can: () => editor.can().undo(),
      },
      {
        id: 'editor.redo',
        icon: 'redo',
        run: (chain) => chain.redo().run(),
        can: () => editor.can().redo(),
      },
      {
        id: 'editor.moveUp',
        icon: 'move-up',
        run: (chain) => chain.moveBlockUp().run(),
        can: () => editor.can().moveBlockUp(),
      },
      {
        id: 'editor.moveDown',
        icon: 'move-down',
        run: (chain) => chain.moveBlockDown().run(),
        can: () => editor.can().moveBlockDown(),
      },
    ],
  ];

  let states = $state.raw(new Map<CommandId, { pressed?: boolean; disabled: boolean }>());
  let editable = $state(false);

  $effect(() => {
    const current = editor;
    const update = () => {
      editable = current.isEditable;
      states = new Map(
        [...blocks, ...groups.flat()].map((command) => [
          command.id,
          {
            pressed: command.mark && current.isActive(...command.mark),
            disabled: !current.isEditable || command.can?.() === false,
          },
        ]),
      );
    };
    update();
    current.on('transaction', update);
    return () => current.off('transaction', update);
  });

  function press(command: CommandId, run: Command['run']): void {
    // The focus command of a chain is late. The popover must not lose the focus to it.
    if (command === 'editor.footnote' || command === 'editor.link') run(editor.chain());
    else run(editor.chain().focus());
  }

  function item(command: Command, role?: MenuItem['role'], priority?: number): MenuItem {
    const state = states.get(command.id);
    return {
      label: $t(labelOf(command.id)),
      keys: keysOf(command.id),
      role: role ?? (command.mark && 'menuitemcheckbox'),
      checked: state?.pressed,
      disabled: state?.disabled,
      icon: role ? undefined : command.icon,
      priority,
      onselect: () => press(command.id, command.run),
    };
  }

  const current = $derived(blocks.find((block) => states.get(block.id)?.pressed) ?? blocks[0]);
  const blockItems = $derived(blocks.map((block) => item(block, 'menuitemradio')));
  const moreItems = $derived(
    groups.flatMap((group, index) =>
      group.map((command) => item(command, undefined, index + 1)),
    ),
  );
</script>

<div class="toolbar" data-tour="toolbar" role="toolbar" aria-label={$t('toolbar.label')}>
  {#each groups as group, index (index)}
    <div class="group" role="group" data-group={index + 1}>
      {#if index === 0}
        <span class="block-type">
          <Menu
            label={$t('toolbar.blockType')}
            text={$t(labelOf(current.id))}
            shortText={$t(current.short)}
            items={blockItems}
            disabled={!editable}
          />
        </span>
      {/if}
      {#each group as command (command.id)}
        <!-- A press must not move the focus out of the editor. -->
        <IconButton
          icon={command.icon!}
          label={$t(labelOf(command.id))}
          shortcut={command.id}
          pressed={states.get(command.id)?.pressed}
          disabled={states.get(command.id)?.disabled}
          onmousedown={(event) => event.preventDefault()}
          onclick={() => press(command.id, command.run)}
        />
      {/each}
    </div>
  {/each}
  <span class="more">
    <Menu label={$t('toolbar.more')} items={moreItems} disabled={!editable} />
  </span>
</div>

{#if linkHref !== null}
  <LinkDialog
    href={linkHref}
    onsave={(address) => applyLink(editor, address)}
    onclose={() => {
      linkHref = null;
      // The dialog returns the focus to its opener. An item of the "more" menu can be gone.
      requestAnimationFrame(() => {
        if (!editor.isDestroyed && document.activeElement === document.body) editor.commands.focus();
      });
    }}
  />
{/if}

<style>
  /* The queries below read the width that the top bar gives to the toolbar. */
  .toolbar {
    display: flex;
    align-items: center;
    min-inline-size: 0;
    container-type: inline-size;
  }

  .group,
  .block-type,
  .more {
    display: flex;
    flex: none;
    gap: var(--space-1);
  }

  .group + .group {
    margin-inline-start: var(--space-1);
    padding-inline-start: var(--space-1);
    border-inline-start: 1px solid var(--color-separator);
  }

  /* With no space for both menu buttons, the block type gets short, so "More" stays in view. */
  [data-group='1'],
  .block-type,
  .block-type :global([aria-haspopup='menu']) {
    flex: 0 1 auto;
    min-inline-size: 0;
  }

  .more {
    display: none;
    margin-inline-start: var(--space-1);
  }

  /* A fixed width, so that the current type does not move the other buttons. These rules are for
     the menu button only. The menu items are buttons too (D91). */
  .block-type :global([aria-haspopup='menu']) {
    gap: var(--space-1);
    inline-size: calc(var(--space-12) * 2 + var(--space-2));
    padding-inline: var(--space-1);
    border-color: transparent;
    color: var(--color-text-muted);
  }

  .block-type :global([aria-haspopup='menu']:hover) {
    color: var(--color-text);
  }

  .block-type :global([aria-haspopup='menu'] bdi) {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* With the full label, group 1 and "More" do not fit. The button then shows the short label.
     This is the case below a window of about 900 px with both panes open. */
  @container (inline-size < 248px) {
    .block-type :global([aria-haspopup='menu']) {
      inline-size: auto;
    }

    .block-type :global([aria-haspopup='menu'] .full-text) {
      display: none;
    }

    .block-type :global([aria-haspopup='menu'] .short-text) {
      display: inline;
    }
  }

  /* At the smallest window, the chevron has no space. */
  @container (inline-size < 96px) {
    .block-type :global([aria-haspopup='menu'] svg) {
      display: none;
    }
  }

  /*
    The widths are sums of the sizes above. Block type 104 px, icon button 32 px, gap 4 px.
    Group 1: 212 px. Groups 2 to 4: 149 px each, with the separator. "More": 36 px.
    All groups: 659 px. Without group 4: 546 px. Without groups 3 and 4: 397 px.
    Group 1 and "More": 248 px. Below that, link, then italic, then bold move into "More".
  */
  @container (inline-size < 659px) {
    [data-group='4'] {
      display: none;
    }

    .more {
      display: flex;
    }
  }

  @container (inline-size < 546px) {
    [data-group='3'] {
      display: none;
    }
  }

  @container (inline-size < 397px) {
    [data-group='2'] {
      display: none;
    }
  }

  @container (inline-size < 248px) {
    [data-group='1'] > :global([aria-keyshortcuts='Control+K']) {
      display: none;
    }
  }

  @container (inline-size < 212px) {
    [data-group='1'] > :global([aria-keyshortcuts='Control+I']) {
      display: none;
    }
  }

  @container (inline-size < 176px) {
    [data-group='1'] > :global([aria-keyshortcuts='Control+B']) {
      display: none;
    }
  }

  /* "More" shows only the commands that are not in the bar. A separator needs a set before it. */
  @container (inline-size >= 248px) {
    .more :global([data-priority='1'][aria-keyshortcuts='Control+K']),
    .more :global([role='separator'][data-priority='2']) {
      display: none;
    }
  }

  @container (inline-size >= 212px) {
    .more :global([data-priority='1'][aria-keyshortcuts='Control+I']) {
      display: none;
    }
  }

  @container (inline-size >= 176px) {
    .more :global([data-priority='1'][aria-keyshortcuts='Control+B']) {
      display: none;
    }
  }

  @container (inline-size >= 546px) {
    .more :global([data-priority='3']),
    .more :global([role='separator'][data-priority='4']) {
      display: none;
    }
  }

  @container (inline-size >= 397px) {
    .more :global([data-priority='2']),
    .more :global([role='separator'][data-priority='3']) {
      display: none;
    }
  }
</style>
