<!-- The name and the location of a new library (009 contracts/switcher-ui.md). -->
<script lang="ts">
  import { errorText, parseError } from '../api';
  import { chooseFolder, createLibrary } from '../api/libraries';
  import { t, type MessageKey } from '../i18n';
  import { report } from '../stores/library';
  import { showOpening } from '../stores/openingNotice';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import './field.css';

  let {
    parent,
    onclose,
  }: {
    /** The location at the start: the parent folder of the open library. */
    parent: string;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  // The writer can change the location in the dialog.
  // svelte-ignore state_referenced_locally
  let location = $state(parent);
  let name = $state('');
  let failed = $state.raw<{ field: 'name' | 'location'; text: MessageKey | null; raw: unknown } | null>(
    null,
  );
  let busy = false;
  let input: HTMLInputElement;

  // A Windows path has backslashes. A drive root ends with its separator.
  const full = $derived(
    `${location.replace(/[\\/]$/, '')}${location.includes('\\') ? '\\' : '/'}${name}`,
  );

  const texts: Partial<Record<string, MessageKey>> = {
    invalid_input: 'libraries.nameError',
    conflict: 'libraries.nameTaken',
    not_found: 'libraries.folderMissing',
  };

  async function choose(): Promise<void> {
    try {
      const picked = await chooseFolder(location, $t('libraries.chooseFolder'));
      if (!picked) return;
      location = picked;
      failed = null;
    } catch (error) {
      report(error);
    }
  }

  async function create(): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const made = await createLibrary(location, name);
      showOpening(made.name);
      onclose();
    } catch (error) {
      const { code } = parseError(error);
      failed = {
        field: code === 'invalid_input' ? 'name' : 'location',
        text: texts[code] ?? null,
        raw: error,
      };
      if (failed.field === 'name') input.focus();
    } finally {
      busy = false;
    }
  }

  const failure = $derived(
    failed && (failed.text ? $t(failed.text) : errorText(failed.raw)),
  );
</script>

{#snippet refused(field: 'name' | 'location')}
  {#if failed?.field === field}
    <p class="refused" id="{id}-{field}-error" role="alert">
      <UiIcon name="error" />
      {failure}
    </p>
  {/if}
{/snippet}

<Dialog width="form" aria-labelledby="{id}-title" oncancel={onclose}>
  <form
    onsubmit={(event) => {
      event.preventDefault();
      void create();
    }}
  >
    <h2 id="{id}-title">{$t('libraries.newTitle')}</h2>

    <div data-field="name">
      <label>
        {$t('libraries.name')}
        <input
          class="field"
          type="text"
          dir="auto"
          spellcheck="false"
          autocomplete="off"
          aria-invalid={failed?.field === 'name'}
          aria-describedby={failed?.field === 'name' ? `${id}-name-error` : undefined}
          data-autofocus
          bind:this={input}
          bind:value={name}
          oninput={() => (failed = null)}
        />
      </label>
      {@render refused('name')}
    </div>

    <div data-field="location">
      <span>{$t('libraries.location')}</span>
      <div class="location">
        <bdi dir="ltr">{location}</bdi>
        <Button
          aria-describedby={failed?.field === 'location' ? `${id}-location-error` : undefined}
          onclick={choose}
        >
          {$t('libraries.choose')}
        </Button>
      </div>
      {@render refused('location')}
    </div>

    <p class="target"><bdi dir="ltr">{full}</bdi></p>
    <p class="warning"><UiIcon name="warning" /> <span>{$t('libraries.syncWarning')}</span></p>

    <div class="actions">
      <Button onclick={onclose}>{$t('dialog.cancel')}</Button>
      <Button variant="primary" type="submit">{$t('libraries.create')}</Button>
    </div>
  </form>
</Dialog>

<style>
  label,
  [data-field] {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  [data-field='location'] {
    margin-block-start: var(--space-3);
  }

  .location {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: space-between;
  }

  .location bdi {
    min-inline-size: 0;
  }

  .target {
    color: var(--color-text-muted);
  }

  .warning,
  .refused {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
  }

  .warning {
    margin-block-end: 0;
  }

  .refused {
    margin: 0;
    color: var(--color-danger);
  }
</style>
