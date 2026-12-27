<!-- The layer of the app tour (007 contracts/tour-ui.md "Places"). A modal dialog covers the
     window, so the app takes no input. It holds the ring around the targets and the card. The
     gallery gives a `sample`: then the layer is not modal and fills its parent. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { formatNumber, language, t, type MessageKey } from '../i18n';
  import en from '../i18n/en.json';
  import { stopsSelectAll } from '../shortcuts';
  import type { Box } from '../ui/place';
  import { settings } from '../stores/settings';
  import { placeCard } from './placeCard';
  import { buildCapabilities, steps, stepTextKeys, type Prepared } from './steps';
  import { back, exit, finish, next, setTourLanguage, skipSection, tour } from './tour';
  import TourCard from './TourCard.svelte';

  /** The distance from the target to the ring. It is `--space-1`. */
  const PAD = 4;

  // The capture tool builds with this flag (007 contracts/tour-ui.md "Window checks").
  const probing = import.meta.env.VITE_TOUR_PROBE === '1';

  const id = $props.id();
  const titleId = `${id}-title`;
  const bodyId = `${id}-body`;

  let { sample }: { sample?: { index: number; prepared: Prepared } } = $props();

  const now = $derived(sample ?? $tour);
  const visible = $derived(!!sample || $tour.phase === 'showing' || $tour.phase === 'exiting');
  const step = $derived(steps[now.index]);
  const folder = $derived($settings?.tourDemo?.samplesDir ?? null);
  // Until Go tells which formats exist, the text is the one of a full build.
  let pdfAvailable = $state(true);
  const keys = $derived(
    stepTextKeys(step, now.prepared, { pdfAvailable, samplesDir: folder }),
  );
  const number = $derived(now.index + 1);

  // A step with no text shows its key.
  const say = $derived((key: string) => (key in en ? $t(key as MessageKey) : key));

  let layer: HTMLElement | undefined = $state();
  let ring: HTMLElement | undefined = $state();
  let ringed = $state(false);
  /** True after the first place, so that only a later move has a transition. */
  let placed = $state(false);
  let probe = $state('');

  let resize: ResizeObserver | undefined;
  let frame = 0;

  const card = () => layer?.querySelector<HTMLElement>('.tour-card');

  function targets(): Element[] {
    const { prepared } = now;
    if (prepared?.ok && prepared.elements) return prepared.elements;
    const ids = prepared && !prepared.ok ? prepared.fallback : step.targets;
    return ids.flatMap((name) => [...document.querySelectorAll(`[data-tour="${name}"]`)]);
  }

  /** The box that holds all visible targets, in the space of the layer. */
  function ringBox(origin: DOMRect): Box | null {
    const rects = targets()
      .filter((element) => element.checkVisibility?.({ visibilityProperty: true }) ?? true)
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);
    if (!rects.length) return null;
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    return {
      left: left - origin.left - PAD,
      top: top - origin.top - PAD,
      width: Math.max(...rects.map((r) => r.right)) - left + 2 * PAD,
      height: Math.max(...rects.map((r) => r.bottom)) - top + 2 * PAD,
    };
  }

  function setBox(element: HTMLElement, box: Partial<Box>): void {
    for (const [name, value] of Object.entries(box))
      element.style.setProperty(name, `${value}px`);
  }

  function measure(): void {
    const panel = card();
    if (!layer || !panel) return;
    const box = ringBox(layer.getBoundingClientRect());
    ringed = !!box;
    if (box) setBox(ring!, box);
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const at = placeCard(
      box,
      size,
      { width: layer.clientWidth, height: layer.clientHeight },
      document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr',
    );
    setBox(panel, { left: at.left, top: at.top });
    if (probing) {
      const list = (b: Box | null) =>
        (b ? [b.left, b.top, b.width, b.height] : [0, 0, 0, 0]).map(Math.round).join(',');
      probe = `tour-probe card=${list({ ...at, ...size })} ring=${list(box)}`;
    }
  }

  /** Moves the ring and the card at the next frame. */
  function move(): void {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      measure();
      placed = true;
    });
  }

  function watch(): void {
    resize?.disconnect();
    for (const element of [layer, card(), ...targets()]) if (element) resize?.observe(element);
    move();
  }

  const focusCard = (from: Element | null = null) =>
    (from instanceof HTMLElement && layer?.contains(from)
      ? from
      : layer?.querySelector<HTMLElement>('[data-autofocus]')
    )?.focus();

  function showLayer(dialog: HTMLDialogElement): void {
    // jsdom has no showModal.
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  // The last `showModal()` is on top. So the layer opens again over an app dialog
  // (007 research R3). The `close` event of this `close()` is not an exit.
  function raise(): void {
    if ($tour.phase !== 'showing' || !(layer instanceof HTMLDialogElement) || !layer.open) return;
    if (!document.querySelector('dialog[open]:not([data-tour-layer])')) return;
    const focused = document.activeElement;
    layer.close?.();
    showLayer(layer);
    focusCard(focused);
    // WebKitGTK can ignore `focus()` until the next frame after `showModal()`.
    requestAnimationFrame(() => focusCard(focused));
  }

  function open(element: HTMLElement) {
    return untrack(() => {
      layer = element;
      const dialog = element instanceof HTMLDialogElement ? element : null;
      if (dialog) {
        showLayer(dialog);
        focusCard();
      }
      resize = globalThis.ResizeObserver && new ResizeObserver(move);
      const changes = new MutationObserver((records) => {
        const outside = records.filter((record) => !element.contains(record.target));
        if (!outside.length) return;
        const opened = outside.some(
          ({ attributeName, target }) =>
            attributeName === 'open' && target instanceof HTMLDialogElement && target.open,
        );
        if (opened) raise();
        watch();
      });
      // A sample in the gallery does not watch the other samples.
      changes.observe(dialog ? document.body : element, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['open', 'hidden'],
      });
      window.addEventListener('resize', move);
      window.addEventListener('scroll', move, true);
      return () => {
        changes.disconnect();
        resize?.disconnect();
        window.removeEventListener('resize', move);
        window.removeEventListener('scroll', move, true);
        cancelAnimationFrame(frame);
        frame = 0;
        placed = false;
        // A modal dialog that is still open blocks the focus.
        dialog?.close?.();
        layer = undefined;
      };
    });
  }

  // Each step and each language has other targets, texts, and direction.
  $effect(() => {
    void [now.index, now.prepared, $language, layer];
    void tick().then(() =>
      untrack(() => {
        raise();
        watch();
      }),
    );
  });

  $effect(() => {
    if (!visible) return;
    buildCapabilities().then(
      (caps) => (pdfAvailable = caps.pdfAvailable),
      () => {},
    );
  });

  function keydown(event: KeyboardEvent): void {
    // The app handlers of the window get no key during the tour.
    event.stopPropagation();
    if (stopsSelectAll(event)) event.preventDefault();
    // With Shift, WebKitGTK can give another `key` for the Tab key.
    if (event.key === 'Tab' || event.code === 'Tab') {
      const parts = [...layer!.querySelectorAll('button')];
      if (document.activeElement !== parts.at(event.shiftKey ? 0 : -1)) return;
      event.preventDefault();
      parts.at(event.shiftKey ? -1 : 0)?.focus();
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const command = { PageDown: next, PageUp: back }[event.key];
    if (!command) return;
    event.preventDefault();
    if (!event.repeat) void command();
  }
</script>

{#if visible}
  <!-- A dialog element has the role. The gallery sample has no key handler. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <svelte:element
    this={sample ? 'div' : 'dialog'}
    class={['tour-layer', { dim: !ringed, placed, sample }]}
    data-tour-layer={sample ? undefined : ''}
    aria-labelledby={titleId}
    aria-describedby="{bodyId}-text"
    onkeydown={sample ? undefined : keydown}
    oncancel={(event: Event) => {
      event.preventDefault();
      void exit();
    }}
    {@attach open}
  >
    <div class="ring" aria-hidden="true" bind:this={ring} hidden={!ringed}></div>
    <TourCard
      section={step.section}
      {number}
      total={steps.length}
      title={say(keys.title)}
      body={say(keys.body)}
      folder={folder ?? ''}
      {titleId}
      {bodyId}
      onnext={next}
      onback={back}
      onskip={skipSection}
      onexit={exit}
      onfinish={finish}
      onlanguage={setTourLanguage}
      takesFocus={!sample}
    />
    <p class="hidden-text" role="status">
      {$t('tour.announce', {
        number: formatNumber(number),
        total: formatNumber(steps.length),
        section: $t(`tour.section.${step.section}`),
      })}
    </p>
    {#if probing}
      <p class="hidden-text probe">{probe}</p>
    {/if}
  </svelte:element>
{/if}

<style>
  .tour-layer {
    position: fixed;
    inset: 0;
    box-sizing: border-box;
    inline-size: 100%;
    block-size: 100%;
    max-inline-size: none;
    max-block-size: none;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    background: transparent;
  }

  .tour-layer::backdrop {
    background: transparent;
  }

  .tour-layer.sample {
    position: absolute;
    z-index: var(--z-tour);
  }

  .dim {
    background: var(--color-tour-scrim);
  }

  .ring {
    position: absolute;
    box-sizing: border-box;
    border-radius: var(--radius-medium);
    outline: var(--focus-ring-width) solid var(--color-focus);
    box-shadow: var(--shadow-tour-ring);
  }

  .ring[hidden] {
    display: none;
  }

  .tour-layer :global(.tour-card) {
    position: absolute;
  }

  /* With reduced motion, the time is zero. */
  .placed .ring,
  .placed :global(.tour-card) {
    transition: all var(--motion-base) var(--motion-ease);
  }

  .hidden-text {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(100%);
    white-space: nowrap;
  }
</style>
