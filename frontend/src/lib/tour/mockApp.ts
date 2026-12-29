// A fake library for the tour tests that mount the whole app. A test file gives these modules
// to `vi.mock` in place of the bound Go calls.

type Json = Record<string, unknown>;

const text = (value: string, ...marks: Json[]) => ({ type: 'text', text: value, marks });
const paragraph = (id: string, ...content: Json[]) => ({
  type: 'paragraph',
  attrs: { id },
  content,
});

export const REF = '00000000-0000-4000-8000-000000000001';

/** An essay with the content of each step: a heading, a foreign term, items, and versions. */
export const fullDoc = {
  type: 'doc',
  attrs: {
    outline: [{ id: 'item-1', text: 'A point.', level: 1, color: null, collapsed: false }],
    versions: { [REF]: { list: [null, [{ type: 'text', text: 'Another way.' }]], aliases: [] } },
  },
  content: [
    { type: 'heading', attrs: { id: 'block-1', level: 1 }, content: [text('Harbor')] },
    paragraph(
      'block-2',
      text('The '),
      text('qasida', { type: 'foreignTerm', attrs: { lang: 'ar' } }),
      text(' is old.'),
    ),
    paragraph(
      'block-3',
      text('First sentence. '),
      text('Second sentence.', { type: 'sentenceRef', attrs: { id: REF } }),
    ),
  ],
};

export const plainDoc = {
  type: 'doc',
  content: [paragraph('block-1', text('Only plain words.'))],
};

export const essay = (id: number, doc: object = fullDoc, fields: Json = {}): Json => ({
  id,
  groupId: null,
  title: `Essay ${id}`,
  topic: '',
  lang: 'en',
  excerpt: '',
  wordTarget: null,
  wordCount: 2,
  charCount: 9,
  starred: false,
  trashed: false,
  revision: 0,
  createdAt: 1,
  updatedAt: 1,
  docJson: JSON.stringify(doc),
  ...fields,
});

/** The data of the fake library, and each call that writes. */
export const library = {
  essays: [] as Json[],
  notes: [] as Json[],
  versions: [] as Json[],
  /** The essays with the guide on. */
  guided: [] as number[],
  settings: {} as Json,
  writes: [] as [string, unknown][],
};

export function reset(essays: Json[] = [essay(1)], settings: Json = {}): void {
  library.essays = essays;
  library.notes = [];
  library.versions = [];
  library.guided = [];
  library.writes = [];
  library.settings = {
    resolvedLanguage: 'en',
    lastSheetId: null,
    scope: { kind: 'all', groupId: null },
    sort: { field: 'updated', order: 'desc' },
    find: { matchCase: false, ignoreDiacritics: true },
    tourPosition: { stepId: '', finished: false },
    tourOffered: true,
    tourDemo: null,
    ...settings,
  };
}

const write =
  (name: string, result: unknown = {}) =>
  async (...args: unknown[]) => {
    library.writes.push([name, args]);
    return result;
  };

export const runtime = { EventsOn: () => {}, BrowserOpenURL: () => {} };

export const settingsService = {
  Get: async () => ({ ...library.settings }),
  Update: async (patch: Json) => {
    library.writes.push(['settings.Update', patch]);
    if (patch.language) library.settings.resolvedLanguage = patch.language;
    return Object.assign(library.settings, patch);
  },
};

export const appService = {
  SetWindowTitle: async () => {},
  CloseNow: async () => {},
  CancelClose: async () => {},
};

export const spellService = {
  SetLanguage: async (lang: string) => ({ lang, dictionary: lang, available: true }),
};

export const sheetsService = {
  List: async () =>
    library.essays
      .filter((sheet) => !sheet.trashed)
      .map((sheet) => ({ ...sheet, docJson: undefined })),
  Get: async (id: number) => ({ ...library.essays.find((sheet) => sheet.id === id) }),
  Create: write('sheets.Create'),
  SaveContent: write('sheets.SaveContent', { revision: 1, updatedAt: 2 }),
  UpdateMeta: write('sheets.UpdateMeta', { updatedAt: 2 }),
  SetStarred: write('sheets.SetStarred'),
  Trash: write('sheets.Trash'),
  Restore: write('sheets.Restore'),
  Duplicate: write('sheets.Duplicate'),
  Move: write('sheets.Move'),
  DeleteForever: write('sheets.DeleteForever'),
};

export const groupsService = {
  List: async () => [],
  Create: write('groups.Create'),
  Rename: write('groups.Rename'),
  SetStyle: write('groups.SetStyle'),
  Move: write('groups.Move'),
  Delete: write('groups.Delete'),
};

export const notesService = {
  List: async (sheetId: number) => library.notes.filter((note) => note.sheetId === sheetId),
  Create: write('notes.Create'),
  Save: write('notes.Save'),
  Delete: write('notes.Delete'),
  Retarget: write('notes.Retarget'),
};

export const guideService = {
  Get: async (sheetId: number) => ({
    sheetId,
    enabled: library.guided.includes(sheetId),
    currentStep: 1,
    stepStates: 'nnnnnnnnn',
    readingList: '',
    rebuildPhase: null,
  }),
  ListRebuilds: async () => [],
  Save: write('guide.Save'),
  SaveReadingList: write('guide.SaveReadingList', 0),
  StartRebuild: write('guide.StartRebuild'),
};

export const historyService = {
  List: async (sheetId: number) =>
    library.versions.filter((version) => version.sheetId === sheetId),
  Save: write('history.Save'),
  Restore: write('history.Restore'),
  Rename: write('history.Rename'),
  Delete: write('history.Delete'),
};

const defaultLibrary = { folder: '/home/writer/essayapp', name: 'essayapp', isDefault: true };

// One library, the default one, which is open.
export const librariesService = {
  List: async () => ({
    current: defaultLibrary,
    default: { ...defaultLibrary, state: 'open', openedAt: null },
    recent: [],
  }),
  Current: async () => defaultLibrary,
  ChooseFolder: async () => '',
  Inspect: async (folder: string) => ({ kind: 'noLibrary', folder, name: '', isCurrent: false }),
  Create: write('libraries.Create', defaultLibrary),
  Open: write('libraries.Open'),
  Remove: write('libraries.Remove'),
  ShowInFileManager: write('libraries.ShowInFileManager'),
  StartNotice: async () => ({ kind: '', name: '', folder: '', reason: '' }),
};

export const searchService = {
  Query: async () => ({ results: [], total: 0, truncated: false }),
};

export const exporterService = {
  Defaults: async () => ({ paper: 'a4', pdfAvailable: false }),
  Export: write('exporter.Export', { path: '', canceled: true }),
};

export const importerService = { Import: write('importer.Import', { files: [], createdIds: [] }) };

// jsdom has no layout. The focus of a card and of an editor reads rectangles.
export function fakeLayout(): void {
  const noRects = () => [] as unknown as DOMRectList;
  Range.prototype.getClientRects ??= noRects;
  (Text.prototype as unknown as Range).getClientRects = noRects;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
}
