<!--
  The component gallery: each shared part in each static state (005 SC-005, research R19).
  It is not in a release build. The headings are component names, so they have no translation.
  Hover, press, and focus need a person or the keyboard walk.
-->
<script lang="ts">
  import { onMount, tick, type ComponentProps } from 'svelte';
  import { writable } from 'svelte/store';
  import type { LibraryItem, LibraryList } from '../lib/api/libraries';
  import Banner from '../lib/components/Banner.svelte';
  import Checkbox from '../lib/components/Checkbox.svelte';
  import LibrarySwitcher from '../lib/components/LibrarySwitcher.svelte';
  import NewLibraryDialog from '../lib/components/NewLibraryDialog.svelte';
  import RemoveLibrariesDialog from '../lib/components/RemoveLibrariesDialog.svelte';
  import ConfirmDialog from '../lib/components/ConfirmDialog.svelte';
  import EmptyState from '../lib/components/EmptyState.svelte';
  import Button from '../lib/components/Button.svelte';
  import Toast from '../lib/components/Toast.svelte';
  import ProgressList from '../lib/components/guide/ProgressList.svelte';
  import ProgressRows from '../lib/components/guide/ProgressRows.svelte';
  import ReadingListField from '../lib/components/guide/ReadingListField.svelte';
  import StatusStepButton from '../lib/components/guide/StatusStepButton.svelte';
  import StepList from '../lib/components/guide/StepList.svelte';
  import StepRow from '../lib/components/guide/StepRow.svelte';
  import StepView from '../lib/components/guide/StepView.svelte';
  import TrialCompare from '../lib/components/guide/TrialCompare.svelte';
  import { showNotice } from '../lib/ui/undoNotice';
  import IconButton from '../lib/components/IconButton.svelte';
  import type { GuideState, SheetSummary } from '../lib/api';
  import GroupIcon from '../lib/components/icons/GroupIcon.svelte';
  import '../lib/components/listRow.css';
  import ItemMenu from '../lib/components/method/ItemMenu.svelte';
  import NoteEditor from '../lib/components/method/NoteEditor.svelte';
  import NoteRow from '../lib/components/method/NoteRow.svelte';
  import OutlineRow from '../lib/components/method/OutlineRow.svelte';
  import ReorderRow from '../lib/components/method/ReorderRow.svelte';
  import SetAsideRow from '../lib/components/method/SetAsideRow.svelte';
  import OutlineTab from '../lib/components/method/OutlineTab.svelte';
  import TabList, { type Tab } from '../lib/components/method/TabList.svelte';
  import TargetPopover from '../lib/components/method/TargetPopover.svelte';
  import VersionCard from '../lib/components/method/VersionCard.svelte';
  import Name from '../lib/components/Name.svelte';
  import SheetRow from '../lib/components/SheetRow.svelte';
  import Menu, { type MenuItem } from '../lib/components/Menu.svelte';
  import PaneHeader from '../lib/components/PaneHeader.svelte';
  import RewriteMode from '../lib/components/method/RewriteMode.svelte';
  import Popover from '../lib/components/Popover.svelte';
  import TopBar from '../lib/components/TopBar.svelte';
  import UiIcon, { icons, type IconName } from '../lib/components/icons/UiIcon.svelte';
  import { fillTooltip } from '../lib/components/Tooltip';
  import { createEditor } from '../lib/editor/createEditor';
  import FindBar from '../lib/find/FindBar.svelte';
  import { setFind, type FindState } from '../lib/find/plugin';
  import type { StepState } from '../lib/guide/types';
  import { t, type MessageKey } from '../lib/i18n';
  import { isolateLtr } from '../lib/text/isolate';
  import { keysOf } from '../lib/shortcuts';
  import { loadSettings } from '../lib/stores/settings';
  import { watchUi } from '../lib/stores/ui';
  import { steps } from '../lib/tour/steps';
  import TourButton from '../lib/tour/TourButton.svelte';
  import TourCard from '../lib/tour/TourCard.svelte';
  import TourLayer from '../lib/tour/TourLayer.svelte';

  const variants: [NonNullable<Parameters<typeof Button>[1]['variant']>, MessageKey][] = [
    ['primary', 'list.new'],
    ['secondary', 'trash.restore'],
    ['danger', 'trash.delete'],
    ['danger-quiet', 'group.delete'],
    ['link', 'settings.open'],
  ];

  const none = () => {};

  // The number, the title, and the body of each card sample.
  const tourCards = $derived([
    { number: 1, title: $t('tour.button'), body: $t('tour.offer') },
    { number: 12, title: $t('tour.button'), body: $t('tour.offer') },
    { number: steps.length, title: $t('tour.button'), body: $t('tour.offer') },
    { number: 9, title: 'جولة طويلة في كل أجزاء التطبيق من المكتبة إلى التصدير', body: $t('tour.offer') },
    { number: 2, title: $t('tour.button'), body: '{key:app.libraryPane} {key:app.newGroup}' },
  ]);
  // The targets of the layer samples. A sample with no target shows the middle fallback.
  let tourTargets = $state<HTMLElement[]>([]);
  const tourSamples = [
    { index: 0, target: false },
    { index: 1, target: true },
    { index: steps.length - 1, target: false },
    { index: 2, target: false },
  ];
  const tabs = $derived<Tab[]>([
    { id: 'outline', name: $t('method.tab.outline'), icon: 'outline' },
    { id: 'notes', name: $t('method.tab.notes'), icon: 'note' },
    { id: 'setAside', name: $t('method.tab.setAside'), icon: 'set-aside' },
  ]);
  // The sample does not time out.
  const notice = writable({ ...showNotice(1, 'How cities keep their cool'), remainingMs: Infinity });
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
  // The rows of one list are: rest, hover, current, starred, and a long mixed name.
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const sheet = (id: number, title: string, excerpt: string, lang: 'en' | 'ar', starred = false) =>
    ({ id, title, topic: '', excerpt, lang, starred, trashed: false }) as SheetSummary;
  const long = 'How cities keep their cool: الأشجار والظل in the old streets of the town';
  const sheetRows: [SheetSummary, number, boolean][] = [
    [sheet(1, 'Rest', 'A short preview.', 'en'), now, false],
    [sheet(2, 'Hover', 'A short preview.', 'en'), now - day, false],
    [sheet(3, 'Selected', 'A short preview.', 'en'), now - 40 * day, true],
    [sheet(4, long, 'A preview of two lines at most. '.repeat(5), 'en', true), 0, false],
    [sheet(5, 'المدن والحرارة: urban heat في الأحياء القديمة والجديدة', '', 'ar'), now, false],
  ];
  const groupNames = ['Rest', 'Hover', 'Selected', long];
  let focused: HTMLElement;
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  let anchor = $state<HTMLElement>();
  const version = (text: string) => [{ type: 'text', text }];
  // Rewrite of the second sentence, with three versions.
  const rewriteEditor = createEditor({
    lang: 'en',
    content: {
      type: 'doc',
      attrs: {
        versions: {
          s1: {
            list: [version('The first try.'), null, version('The third try.')],
            aliases: [],
          },
        },
      },
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'One sentence before. ' },
            { type: 'text', text: 'The chosen try.', marks: [{ type: 'sentenceRef', attrs: { id: 's1' } }] },
          ],
        },
      ],
    },
  });
  rewriteEditor.commands.setTextSelection(rewriteEditor.state.doc.content.size - 2);
  let rewriteOpen = $state(false);
  // The cards are: rest, chosen with a footnote, empty, view-only, and Arabic.
  const versionCards: Array<Omit<ComponentProps<typeof VersionCard>, 'number'>> = [
    { content: version('A rest version. Hover and focus it.'), lang: 'en' },
    {
      content: [
        { type: 'text', text: 'The chosen version', marks: [{ type: 'bold' }] },
        { type: 'footnote', attrs: { id: 'f1', text: 'A note' } },
        { type: 'text', text: '.' },
      ],
      lang: 'en',
      chosen: true,
      footnotesBefore: 2,
    },
    { content: [], lang: 'en' },
    { content: version('A view-only version.'), lang: 'en', readOnly: true },
    {
      content: [
        { type: 'text', text: 'صيغة عربية مع ' },
        { type: 'text', text: 'a term', marks: [{ type: 'foreignTerm' }] },
        { type: 'text', text: ' أجنبي.' },
      ],
      lang: 'ar',
    },
  ];
  // The rows are: rest, colored, sub-item, collapsed, written, current, dragging, drop target,
  // view-only, and Arabic.
  const outlineRows: (Partial<ComponentProps<typeof OutlineRow>> & { text: string })[] = [
    { text: 'Rest' },
    { text: 'Section color', color: 'blue', section: 2 },
    { text: 'Sub-item', level: 2, color: 'blue', section: 2 },
    { text: 'Collapsed item', hasChildren: true, collapsed: true },
    { text: 'Written item', written: true, hasChildren: true },
    { text: 'An item with notes', noted: true, written: true },
    { text: 'The item of the block at the cursor', current: true },
    { text: long, level: 3 },
    { text: 'Dragging', dragging: true },
    { text: 'Drop target: the line is before this row', drop: 'before' },
    { text: 'Drop target: the line is after this row', drop: 'after' },
    { text: 'View-only', readOnly: true, hasChildren: true },
    { text: 'المدن والحرارة: urban heat في الأحياء القديمة', lang: 'ar', color: 'green' },
  ];
  // Hover and focus-visible show on the rest row.
  const reorderRows: ComponentProps<typeof ReorderRow>[] = [
    { text: 'Rest.', lang: 'en' },
    { text: 'Selected.', lang: 'en', selected: true },
    { text: 'Dragging.', lang: 'en', dragging: true },
    { text: 'The drop line is before this row.', lang: 'en', drop: 'before' },
    { text: 'The drop line is after this row.', lang: 'en', drop: 'after' },
    { text: 'A sentence with a note.', lang: 'en', noted: true },
    { text: long, lang: 'en', label: long, oneLine: true },
    { text: 'A section.', lang: 'en', meta: '2 sub-items · 3 blocks' },
    { text: 'View-only.', lang: 'en', readOnly: true },
    { text: 'المدن والحرارة: urban heat في الأحياء.', lang: 'ar', label: 'الأشجار والظل' },
  ];
  // Hover and focus-visible show on the rest row.
  const noteRows: ComponentProps<typeof NoteRow>[] = [
    { excerpt: 'Rest.', lang: 'en' },
    { excerpt: 'Selected, with its editor open.', lang: 'en', open: true },
    { excerpt: '', lang: 'en' },
    { excerpt: long, lang: 'en' },
    { excerpt: 'View-only.', lang: 'en', readOnly: true },
    { excerpt: 'ملاحظة عن urban heat في الأحياء.', lang: 'ar' },
  ];
  // Hover, focus-visible, and the open menu show on the rest row.
  const setAsideRows: ComponentProps<typeof SetAsideRow>[] = [
    { excerpt: 'Rest.', lang: 'en', date: '12 Mar' },
    { excerpt: 'Selected, with its origin item.', lang: 'en', date: 'Yesterday', selected: true, origin: 'Shade' },
    { excerpt: `${long}. ${long}. ${long}.`, lang: 'en', date: '12 Mar 2020', origin: long },
    { excerpt: 'View-only.', lang: 'en', date: '14:05', origin: 'Shade', readOnly: true },
    { excerpt: 'نص عن urban heat في الأحياء.', lang: 'ar', date: '12 Mar', origin: 'الأشجار والظل' },
  ];
  const noteText = (text: string) =>
    JSON.stringify({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    });
  const emptyOutline = createEditor({ lang: 'en', content: '<p></p>' });
  const readOnlyOutline = createEditor({
    lang: 'en',
    readOnly: true,
    content: {
      type: 'doc',
      attrs: {
        outline: [
          {
            id: 'galleryitem1',
            text: 'View-only outline',
            level: 1,
            color: 'red',
            collapsed: false,
          },
        ],
      },
      content: [{ type: 'paragraph', attrs: { id: 'galleryblock1' } }],
    },
  });
  // The find bars are: no query, matches, no match, replace, view-only, and Arabic.
  function findSample(patch: Partial<FindState>, lang: 'en' | 'ar' = 'en', viewOnly = false) {
    const text = lang === 'ar' ? 'كَتَبَ ثم كتب' : 'A cat and a cat.';
    const sample = createEditor({ lang, content: `<p>${text}</p>`, readOnly: viewOnly });
    sample.view.dispatch(setFind(sample.state.tr, { open: true, ...patch }));
    return { editor: sample, lang, viewOnly };
  }
  const findBars = [
    findSample({}),
    findSample({ query: 'cat' }),
    findSample({ query: 'dog' }),
    findSample({ query: 'cat', replace: true, replacement: 'dog' }),
    findSample({ query: 'cat', replace: true }, 'en', true),
    findSample({ query: 'كتب', replace: true }, 'ar'),
  ];
  // Hover and focus-visible show on the rest row.
  const stepRows: ComponentProps<typeof StepRow>[] = [
    { n: 1, id: 'topic', state: 'n' },
    { n: 4, id: 'outline', state: 'n', current: true },
    { n: 2, id: 'length', state: 'd' },
    { n: 3, id: 'reading', state: 's' },
    { n: 5, id: 'draft', state: 'n', met: true },
    { n: 6, id: 'edit', state: 'd', met: false },
    { n: 7, id: 'rewrite', state: 'n', readOnly: true },
  ];
  // The views are: rest, the first step, done, skipped, and view-only.
  const stepViews: { n: number; id: 'topic' | 'outline'; state: StepState; readOnly?: boolean }[] = [
    { n: 4, id: 'outline', state: 'n' },
    { n: 1, id: 'topic', state: 'n' },
    { n: 4, id: 'outline', state: 'd' },
    { n: 4, id: 'outline', state: 's' },
    { n: 4, id: 'outline', state: 'n', readOnly: true },
  ];
  // The rows are: a long excerpt, a short one in the other script, and no text.
  const progressRows = {
    en: [
      { id: 'en1', text: 'Old streets stay cool because trees, stone, and shade work as one. '.repeat(3) },
      { id: 'en2', text: 'الأشجار والظل in the old town' },
      { id: 'en3', text: '' },
    ],
    ar: [
      { id: 'ar1', text: 'تبقى الأحياء القديمة باردة لأن الأشجار والحجر والظل تعمل معا. '.repeat(3) },
      { id: 'ar2', text: 'urban heat في المدينة' },
      { id: 'ar3', text: '' },
    ],
  };
  const essayLangs = ['en', 'ar'] as const;
  const readingLists = {
    en: 'Jane Jacobs, The Death and Life of Great American Cities\nالعمارة والبيئة, 1986',
    ar: 'حسن فتحي، عمارة الفقراء\nJane Jacobs, 1961',
  };
  const trials = {
    en: {
      original: 'A city street in August holds the heat of the whole day.',
      trial: 'In August, a city street keeps the heat of الظهيرة until night.',
    },
    ar: {
      original: 'يختزن شارع المدينة في أغسطس حرارة النهار كله.',
      trial: 'في أغسطس، يحتفظ الشارع بحرارة النهار حتى الليل (urban heat).',
    },
  };
  // After a "Keep" button, the question takes the place of the compare block. Then the answer
  // gives the two step buttons, or the finished mark.
  const finishViews = [
    { question: true, better: false, done: false },
    { question: false, better: true, done: false },
    { question: false, better: false, done: true },
  ].map((view) => ({ ...view, disabled: false, onanswer: none, onstep: none, onremove: none }));
  // The buttons are: rest and finished. Hover and focus-visible show on the rest button.
  const stepButtons = [null, 1].map(
    (finishedAt) => ({ enabled: true, currentStep: 4, finishedAt }) as GuideState,
  );

  // The entries are: the default library, open, not found, and a long mixed name.
  const library = (
    name: string,
    state: LibraryItem['state'],
    folder = `/home/writer/Documents/${name}`,
    isDefault = false,
  ): LibraryItem => ({ folder, name, isDefault, state, openedAt: null });
  const libraryList: LibraryList = {
    current: { folder: '/home/writer/Documents/Novel', name: 'Novel', isDefault: false },
    default: library('essayapp', 'available', '/home/writer/.local/share/essayapp', true),
    recent: [
      library('Novel', 'open'),
      library('مقالات المدينة', 'available'),
      library('Poems', 'notFound', '/media/writer/USB/Poems'),
      library(long, 'available'),
    ],
  };
  // A modal dialog covers the gallery, so a button opens each library dialog.
  let libraryDialog = $state<'new' | 'create' | 'remove' | null>(null);
  const closeLibraryDialog = () => (libraryDialog = null);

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
    // The popover sample takes the focus when it opens, so the row gets it after that. The second
    // pane then shows its selected rows and one focus ring.
    void settle().then(() =>
      focused.querySelector<HTMLElement>('.row')?.focus({ preventScroll: true }),
    );
    void loadSettings();
    popover = checkPopover() ? 'pass' : 'fail';
    query = answer(narrow) === 'narrow' && answer(wide) === 'wide' ? 'pass' : 'fail';
    return offUi;
  });
  // A modal dialog covers the gallery, so a button opens the sample.
  let asking = $state(false);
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
      <h2 dir="ltr">TabList</h2>
      {#each ['rest', 'hover', 'focus-visible', 'disabled', 'icons only'] as state (state)}
        <div class="row">
          <bdi class="name" dir="ltr">{state}</bdi>
          <div class={['tab-sample', state === 'icons only' ? 'short' : state]}>
            <TabList
              tabs={state === 'disabled'
                ? tabs.map((tab) => ({ ...tab, disabled: tab.id !== 'outline' }))
                : tabs}
              selected="outline"
              label={state}
              onselect={none}
            />
          </div>
        </div>
      {/each}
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
      <h2 dir="ltr">Banner</h2>
      <Banner kind="danger">{$t('banner.saveFailed')}</Banner>
      <Banner kind="warning" onclose={none}>{$t('banner.saveFailed')}</Banner>
      <Banner kind="info">
        {$t('trash.notice')}
        {#snippet actions()}
          <Button variant="primary">{$t('trash.restore')}</Button>
          <Button variant="danger-quiet">{$t('trash.delete')}</Button>
        {/snippet}
      </Banner>
    </section>

    <section>
      <h2 dir="ltr">Checkbox</h2>
      <Checkbox label={$t('export.includeNotes')} />
      <Checkbox label={$t('export.includeOutline')} checked />
      <Checkbox label={$t('export.includeNotes')} disabled />
      <Checkbox label={$t('export.includeOutline')} checked disabled />
    </section>

    <section>
      <h2 dir="ltr">Dialog</h2>
      <Button onclick={() => (asking = true)}>{$t('trash.delete')}</Button>
      {#if asking}
        <ConfirmDialog
          title={$t('trash.confirmTitle', { name: $t('list.untitled') })}
          message={$t('trash.confirmMessage')}
          confirmLabel={$t('trash.delete')}
          cancelLabel={$t('dialog.cancel')}
          onconfirm={() => (asking = false)}
          oncancel={() => (asking = false)}
        />
      {/if}
    </section>

    <section>
      <h2 dir="ltr">Toast</h2>
      <Toast store={notice} onundo={none} inline />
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
    <h2 dir="ltr">FindBar: no query, matches, no results, replace, view-only, Arabic</h2>
    {#each findBars as bar, index (index)}
      <FindBar {...bar} />
    {/each}
  </section>

  <section>
    <h2 dir="ltr">TourCard: first, middle, last, long Arabic title, key labels</h2>
    {#each tourCards as card, index (index)}
      <TourCard
        {...card}
        section={steps[card.number - 1].section}
        total={steps.length}
        titleId="tour-card-title-{index}"
        bodyId="tour-card-body-{index}"
        takesFocus={false}
        onnext={none}
        onback={none}
        onskip={none}
        onexit={none}
        onfinish={none}
        onlanguage={none}
      />
    {/each}
  </section>

  <section class="wide">
    <h2 dir="ltr">TourLayer: step 1, a step with a ring, the last step, the middle fallback</h2>
    {#each tourSamples as { index, target }, at (at)}
      <div class="tour-frame">
        <span class="tour-target" bind:this={tourTargets[at]}><UiIcon name="tour" /></span>
        {#if tourTargets[at]}
          <TourLayer
            sample={{ index, prepared: { ok: true, elements: target ? [tourTargets[at]] : [] } }}
          />
        {/if}
      </div>
    {/each}
  </section>

  <section class="wide">
    <h2 dir="ltr">TopBar</h2>
    <TopBar {editor} scrolled onsettings={none} />
    <div class="small">
      <TopBar {editor} onfind={none} onrewrite={none} onreorder={none} onsettings={none} onshortcuts={none} />
    </div>
  </section>

  {#snippet panes(focus: boolean)}
    <div class="pane list-pane">
      <ul class="rows">
        {#each groupNames as name, index (name)}
          <li class={['list-row', { hover: index === 1 }]}>
            <button type="button" class="row-main" aria-current={index === 2}>
              <GroupIcon name="folder" />
              <Name text={name} />
            </button>
            <IconButton class="row-action" icon="more" label={$t('group.actions')} />
          </li>
        {/each}
      </ul>
    </div>
    <div class="pane list-pane">
      <ul class="rows">
        {#each sheetRows as [row, date, current] (row.id)}
          <SheetRow
            sheet={{ ...row, id: focus ? row.id + 10 : row.id }}
            date={date || Date.UTC(2020, 2, 12)}
            {now}
            {current}
            actions={items}
            onopen={none}
            onstar={none}
          />
        {/each}
      </ul>
    </div>
  {/snippet}

  <section>
    <h2 dir="ltr">List rows: pane without focus</h2>
    <div class="panes">{@render panes(false)}</div>
  </section>

  <section bind:this={focused}>
    <h2 dir="ltr">List rows: pane with focus</h2>
    <div class="panes focused">{@render panes(true)}</div>
  </section>

  <div class="samples" bind:this={samples}>
    <section>
      <h2 dir="ltr">TourButton: rest, resume popover</h2>
      <TourButton />
      <TourButton sample={{ kind: 'resume', stepId: steps[11].id, number: 12, total: steps.length }} />
    </section>

    <section>
      <h2 dir="ltr">EmptyState</h2>
      <EmptyState
        title={$t('empty.library.title')}
        reason={$t('empty.library.reason')}
        action={{ label: $t('empty.library.action'), shortcut: 'app.newEssay', onclick: none }}
      />
    </section>

    <section>
      <h2 dir="ltr">EmptyState: no action</h2>
      <EmptyState icon="trash" title={$t('empty.trash.title')} reason={$t('empty.trash.reason')} />
    </section>

    <section>
      <h2 dir="ltr">Menu</h2>
      <Menu label={$t('list.actions')} {items} open />
    </section>

    <section class="switcher-sample">
      <h2 dir="ltr">LibrarySwitcher: menu. The not-found entry opens its dialog.</h2>
      <LibrarySwitcher sample={libraryList} />
    </section>

    <section>
      <h2 dir="ltr">Library dialogs: new, create in a folder, remove from list</h2>
      <div class="row">
        <Button onclick={() => (libraryDialog = 'new')}>{$t('libraries.new')}</Button>
        <Button onclick={() => (libraryDialog = 'create')}>{$t('libraries.createTitle')}</Button>
        <Button onclick={() => (libraryDialog = 'remove')}>{$t('libraries.remove')}</Button>
      </div>
      {#if libraryDialog === 'new'}
        <NewLibraryDialog parent="/home/writer/Documents" onclose={closeLibraryDialog} />
      {:else if libraryDialog === 'create'}
        <ConfirmDialog
          title={$t('libraries.createTitle')}
          message={$t('libraries.createConfirm', {
            folder: isolateLtr('/home/writer/Documents/Essays'),
          })}
          confirmLabel={$t('libraries.create')}
          cancelLabel={$t('dialog.cancel')}
          variant="primary"
          onconfirm={closeLibraryDialog}
          oncancel={closeLibraryDialog}
        />
      {:else if libraryDialog === 'remove'}
        <RemoveLibrariesDialog sample={libraryList} onclose={closeLibraryDialog} />
      {/if}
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

    <section>
      <h2 dir="ltr">TargetPopover: no target, target, view-only</h2>
      {#if anchor}
        {#each [[null, false], [1000, false], [1000, true]] as const as [target, readOnly]}
          <TargetPopover
            opener={anchor}
            {target}
            words={640}
            {readOnly}
            onchange={none}
            onclose={none}
          />
        {/each}
      {/if}
    </section>

    <section>
      <h2 dir="ltr">VersionCard</h2>
      <div role="list">
        {#each versionCards as card, index (index)}
          <VersionCard number={index + 1} {...card} />
        {/each}
      </div>
    </section>
    <section>
      <h2 dir="ltr">RewriteMode</h2>
      <Button variant="secondary" onclick={() => (rewriteOpen = !rewriteOpen)}>
        {$t('rewrite.label')}
      </Button>
      {#if rewriteOpen}
        <RewriteMode editor={rewriteEditor} topic="The topic of the essay" lang="en" />
      {/if}
    </section>
    <section>
      <h2 dir="ltr">ReorderRow</h2>
      <div class="list-pane" role="list">
        {#each reorderRows as row (row.text)}
          <ReorderRow {...row} />
        {/each}
      </div>
    </section>
    <section>
      <h2 dir="ltr">NoteRow</h2>
      <div class="list-pane">
        {#each noteRows as row (row.excerpt)}
          <NoteRow {...row} />
        {/each}
      </div>
    </section>
    <section>
      <h2 dir="ltr">SetAsideRow</h2>
      <div class="list-pane">
        {#each setAsideRows as row (row.excerpt)}
          <SetAsideRow {...row} />
        {/each}
      </div>
    </section>
    <section>
      <h2 dir="ltr">NoteEditor</h2>
      <NoteEditor id={-1} lang="en" docJson={noteText('A note that the writer can change.')} />
      <NoteEditor id={-2} lang="ar" docJson={noteText('ملاحظة للعرض فقط.')} readOnly />
    </section>
    <section>
      <h2 dir="ltr">OutlineRow</h2>
      {#each outlineRows as row, index (row.text)}
        <OutlineRow
          id="row{index}"
          number={index + 1}
          level={1}
          section={1}
          color={null}
          lang="en"
          menu={items}
          {...row}
        />
      {/each}
    </section>

    <section>
      <h2 dir="ltr">OutlineTab: empty, view-only</h2>
      <OutlineTab editor={emptyOutline} topic="" lang="en" />
      <OutlineTab editor={readOnlyOutline} topic="Why do old streets stay cool?" lang="en" />
    </section>

    <section>
      <h2 dir="ltr">StepRow</h2>
      <div class="list-pane">
        {#each stepRows as row (row.n)}
          <StepRow {...row} />
        {/each}
      </div>
    </section>

    <section>
      <h2 dir="ltr">StepList: rest and view-only</h2>
      <StepList states="ddsnnnnnn" current={4} onopen={none} />
      <StepList states="ddsnnnnnn" current={4} readOnly onopen={none} />
    </section>

    <section>
      <h2 dir="ltr">StepView</h2>
      {#each stepViews as view, index (index)}
        <StepView {...view} wordTarget={null} onmarkdone={none} onmarknotdone={none} onskip={none} onback={none} />
      {/each}
    </section>

    <section>
      <h2 dir="ltr">TrialCompare: en, ar, view-only</h2>
      {#each essayLangs as lang (lang)}
        <TrialCompare {...trials[lang]} {lang} onkeep={none} />
      {/each}
      <TrialCompare {...trials.en} lang="en" readOnly onkeep={none} />
    </section>

    <section>
      <h2 dir="ltr">StepView: a kept trial, clearly better, finished</h2>
      {#each finishViews as finish, index (index)}
        <StepView n={9} id="finished" state="n" {finish} wordTarget={null} onmarkdone={none} onmarknotdone={none} onskip={none} onback={none} />
      {/each}
    </section>

    <section>
      <h2 dir="ltr">ProgressList: counts, and counts with Met</h2>
      <ProgressList
        lines={[{ key: 'guide.progress.items', values: { count: 2, min: 3, max: 7 } }]}
        met={false}
      />
      <ProgressList
        lines={[{ key: 'guide.progress.words', values: { count: 1250, draft: 1200 } }]}
        met={true}
      />
    </section>

    <section>
      <h2 dir="ltr">ProgressRows: en and ar</h2>
      {#each essayLangs as lang (lang)}
        <ProgressRows label="guide.list.draft" items={progressRows[lang]} {lang} onopen={none} />
      {/each}
    </section>

    <section>
      <h2 dir="ltr">ReadingListField: en, ar, view-only</h2>
      {#each essayLangs as lang (lang)}
        <ReadingListField value={readingLists[lang]} {lang} />
      {/each}
      <ReadingListField value={readingLists.en} lang="en" readOnly />
    </section>

    <section>
      <h2 dir="ltr">StatusStepButton</h2>
      {#each stepButtons as sample (sample.finishedAt)}
        <StatusStepButton {sample} />
      {/each}
    </section>

    <section>
      <h2 dir="ltr">ItemMenu</h2>
      <ItemMenu editor={readOnlyOutline} blockId="galleryblock1" onclose={none} inline />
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

  /* The open menu does not cover the next section. */
  .switcher-sample {
    min-block-size: calc(var(--space-12) * 11);
  }

  .tour-frame {
    position: relative;
    block-size: calc(var(--space-12) * 10);
    margin-block-end: var(--space-3);
    overflow: hidden;
    border: 1px solid var(--color-separator);
  }

  .tour-target {
    display: inline-flex;
    margin: var(--space-6);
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

  .tab-sample {
    display: flex;
    flex: 1;
    min-inline-size: 0;
  }

  .tab-sample.short {
    flex: none;
    inline-size: calc(var(--space-12) * 3);
  }

  /* The second tab shows the state that needs a pointer or the keyboard. */
  .tab-sample.hover :global([data-tab='notes']) {
    background: var(--color-fill-hover);
    color: var(--color-text);
  }

  .tab-sample.focus-visible :global([data-tab='notes']) {
    outline: var(--focus-ring-width) solid var(--color-focus);
    outline-offset: calc(-1 * var(--focus-ring-width));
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

  .panes {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: var(--space-2);
    align-items: start;
  }

  .pane {
    background: var(--color-surface-pane);
  }

  .rows {
    display: block;
    padding: var(--space-1);
  }

  .rows li {
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .rows .hover,
  .rows :global([data-sheet='2']),
  .rows :global([data-sheet='12']) {
    background: var(--color-fill-hover);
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
