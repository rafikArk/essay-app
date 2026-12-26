<!--
  The name of a new version (specs/003-history-search/contracts/screens.md "Save version
  popover"). The History tab and `Ctrl+S` open it.
-->
<script lang="ts">
  import Button from '../components/Button.svelte';
  import '../components/field.css';
  import Popover from '../components/Popover.svelte';
  import { t } from '../i18n';
  import { saveVersion } from '../stores/history';
  import { openMethodPane } from '../stores/ui';

  let { opener, onclose }: { opener: HTMLElement; onclose: () => void } = $props();

  let name = $state('');

  function close(): void {
    opener.focus();
    onclose();
  }

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const sent = name;
    close();
    // The History tab shows the failure.
    if (!(await saveVersion(sent))) openMethodPane('history');
  }
</script>

<Popover {opener} label={$t('history.save')} {onclose}>
  <form onsubmit={save}>
    <label>
      {$t('history.nameLabel')}
      <input
        class="field"
        type="text"
        maxlength="200"
        autocomplete="off"
        dir="auto"
        bind:value={name}
      />
    </label>
    <div class="actions">
      <Button onclick={close}>{$t('dialog.cancel')}</Button>
      <Button variant="primary" type="submit">{$t('history.save')}</Button>
    </div>
  </form>
</Popover>

<style>
  form {
    inline-size: calc(var(--space-12) * 6);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-block-start: var(--space-2);
  }
</style>
