<!-- All shortcuts of the app, by area (FR-031). It reads the one registry (research R16). -->
<script lang="ts">
  import { t } from '../i18n';
  import { areas, displayKeys, shortcuts } from '../shortcuts';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  let { onclose }: { onclose: () => void } = $props();

  const id = $props.id();
  // A method tool adds its keys with its command. An area with no key does not show.
  const listed = areas.filter((area) => shortcuts.some((entry) => entry.area === area));
</script>

<Dialog width="form" data-tour="shortcut-list" aria-labelledby="{id}-title" oncancel={onclose}>
  <h2 id="{id}-title">{$t('shortcuts.open')}</h2>

  <!-- The list has the first focus, so that the arrow keys scroll it. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="list" role="region" aria-labelledby="{id}-title" tabindex="0" data-autofocus>
    {#each listed as area (area)}
      <h3>{$t(`shortcuts.area.${area}`)}</h3>
      <dl>
        {#each shortcuts.filter((entry) => entry.area === area) as entry (entry.id)}
          <div class="row">
            <dt>{$t(entry.label)}</dt>
            <dd>
              {#each displayKeys(entry.keys).split(' ') as keys (keys)}
                <bdi dir="ltr">{keys}</bdi>
              {/each}
            </dd>
          </div>
        {/each}
      </dl>
    {/each}
  </div>

  <div class="actions">
    <Button onclick={onclose}>{$t('shortcuts.close')}</Button>
  </div>
</Dialog>

<style>
  /* The title and the Close button stay. The list takes the rest of the window height. */
  .list {
    max-block-size: var(--size-dialog-list);
    overflow-y: auto;
    padding-inline: var(--space-2);
  }

  /* The ring is inside, so the scroll area does not cut it. */
  .list:focus-visible {
    outline-offset: calc(-1 * var(--space-1) / 2);
  }

  h3 {
    margin-block: var(--space-3) var(--space-1);
    font-size: var(--text-ui);
    font-weight: 700;
  }

  h3:first-child {
    margin-block-start: var(--space-1);
  }

  dl {
    margin: 0;
  }

  .row {
    display: flex;
    gap: var(--space-4);
    justify-content: space-between;
    padding-block: var(--space-1);
    border-block-end: 1px solid var(--color-separator);
  }

  dd {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    justify-content: flex-end;
    margin: 0;
    color: var(--color-text-muted);
  }
</style>
