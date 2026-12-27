<!-- The offer of the guide for a new essay (006 research R15, FR-002). -->
<script lang="ts">
  import { t } from '../../i18n';
  import Banner from '../Banner.svelte';
  import Button from '../Button.svelte';

  let { onturnon, onclose }: { onturnon: () => void; onclose: () => void } = $props();
</script>

<Banner kind="info" {onclose}>
  {$t('guide.offer.text')}
  {#snippet actions()}
    <Button onclick={onturnon}>{$t('guide.action.turnOn')}</Button>
  {/snippet}
</Banner>
