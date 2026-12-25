<script lang="ts">
  import type { ChainedCommands, Editor } from '@tiptap/core';
  import { addFootnote } from '../editor/extensions/footnote';
  import { t, type MessageKey } from '../i18n';

  let { editor }: { editor: Editor } = $props();

  interface Button {
    label: MessageKey;
    /** The shortcut of contracts/ui-shortcuts.md. */
    keys: string;
    run: (chain: ChainedCommands) => unknown;
    /** A button with this has a pressed state. */
    mark?: [name: string, attributes?: Record<string, unknown>];
    /** False when the command can do nothing. */
    can?: () => boolean;
  }

  const heading = (level: 1 | 2 | 3): Button => ({
    label: `toolbar.heading${level}`,
    keys: `Control+Alt+${level}`,
    run: (chain) => chain.toggleHeading({ level }).run(),
    mark: ['heading', { level }],
  });

  const groups: Button[][] = [
    [
      {
        label: 'toolbar.paragraph',
        keys: 'Control+Alt+0',
        run: (chain) => chain.setParagraph().run(),
        mark: ['paragraph'],
      },
      heading(1),
      heading(2),
      heading(3),
      {
        label: 'toolbar.bulletList',
        keys: 'Control+Shift+8',
        run: (chain) => chain.toggleBulletList().run(),
        mark: ['bulletList'],
      },
      {
        label: 'toolbar.orderedList',
        keys: 'Control+Shift+7',
        run: (chain) => chain.toggleOrderedList().run(),
        mark: ['orderedList'],
      },
      {
        label: 'toolbar.taskList',
        keys: 'Control+Shift+9',
        run: (chain) => chain.toggleTaskList().run(),
        mark: ['taskList'],
      },
      {
        label: 'toolbar.blockquote',
        keys: 'Control+Shift+B',
        run: (chain) => chain.toggleBlockquote().run(),
        mark: ['blockquote'],
      },
    ],
    [
      {
        label: 'toolbar.bold',
        keys: 'Control+B',
        run: (chain) => chain.toggleBold().run(),
        mark: ['bold'],
      },
      {
        label: 'toolbar.italic',
        keys: 'Control+I',
        run: (chain) => chain.toggleItalic().run(),
        mark: ['italic'],
      },
      {
        label: 'toolbar.strike',
        keys: 'Control+Shift+X',
        run: (chain) => chain.toggleStrike().run(),
        mark: ['strike'],
      },
      {
        label: 'toolbar.highlight',
        keys: 'Control+Shift+H',
        run: (chain) => chain.toggleHighlight().run(),
        mark: ['highlight'],
      },
      {
        label: 'toolbar.foreignTerm',
        keys: 'Control+Shift+L',
        run: (chain) => chain.toggleForeignTerm().run(),
        mark: ['foreignTerm'],
      },
      {
        label: 'toolbar.footnote',
        keys: 'Control+Alt+F',
        // The popover takes the focus, so no chain command moves it back.
        run: () => addFootnote(editor),
      },
    ],
    [
      {
        label: 'toolbar.moveUp',
        keys: 'Alt+Shift+ArrowUp',
        run: (chain) => chain.moveBlockUp().run(),
        can: () => editor.can().moveBlockUp(),
      },
      {
        label: 'toolbar.moveDown',
        keys: 'Alt+Shift+ArrowDown',
        run: (chain) => chain.moveBlockDown().run(),
        can: () => editor.can().moveBlockDown(),
      },
    ],
    [
      {
        label: 'toolbar.undo',
        keys: 'Control+Z',
        run: (chain) => chain.undo().run(),
        can: () => editor.can().undo(),
      },
      {
        label: 'toolbar.redo',
        keys: 'Control+Shift+Z',
        run: (chain) => chain.redo().run(),
        can: () => editor.can().redo(),
      },
    ],
  ];

  let states = $state.raw(new Map<Button, { pressed?: boolean; disabled: boolean }>());

  $effect(() => {
    const current = editor;
    const update = () => {
      states = new Map(
        groups.flat().map((button) => [
          button,
          {
            pressed: button.mark && current.isActive(...button.mark),
            disabled: !current.isEditable || button.can?.() === false,
          },
        ]),
      );
    };
    update();
    current.on('transaction', update);
    return () => current.off('transaction', update);
  });

  function press(button: Button): void {
    // The focus command of a chain is late. The popover must not lose the focus to it.
    if (button.label === 'toolbar.footnote') button.run(editor.chain());
    else button.run(editor.chain().focus());
  }
</script>

<div class="toolbar" role="toolbar" aria-label={$t('toolbar.label')}>
  {#each groups as group, index (index)}
    <div class="group" role="group">
      {#each group as button (button.label)}
        <!-- A press must not move the focus out of the editor. -->
        <button
          type="button"
          aria-pressed={states.get(button)?.pressed}
          aria-keyshortcuts={button.keys}
          title="{$t(button.label)} ({button.keys.replace('Control', 'Ctrl')})"
          disabled={states.get(button)?.disabled}
          onmousedown={(event) => event.preventDefault()}
          onclick={() => press(button)}
        >
          {$t(button.label)}
        </button>
      {/each}
    </div>
  {/each}
</div>

<style>
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block: var(--space-2);
    padding-inline: var(--column-padding);
  }

  .group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  [aria-pressed='true'] {
    background: var(--color-highlight);
  }
</style>
