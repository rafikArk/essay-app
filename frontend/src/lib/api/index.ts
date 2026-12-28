// Typed wrappers over the bound Go methods. No component imports wailsjs.
// A failed call rejects with an AppError.
import * as App from '../../../wailsjs/go/app/App';
import * as Guide from '../../../wailsjs/go/guide/Service';
import * as Groups from '../../../wailsjs/go/library/Groups';
import * as Sheets from '../../../wailsjs/go/library/Sheets';
import * as Notes from '../../../wailsjs/go/notes/Service';
import type { guide, library, notes, settings as models } from '../../../wailsjs/go/models';
import * as SettingsService from '../../../wailsjs/go/settings/Service';
import * as Spell from '../../../wailsjs/go/spell/Service';
import { BrowserOpenURL } from '../../../wailsjs/runtime/runtime';
import type { Lang } from '../i18n';
import type { FoldOptions } from '../text/fold';
import { parseError } from './errors';
import { registerEvents } from './events';

export type { Lang };
export { errorText, parseError, type AppError, type ErrorCode } from './errors';
export { onEvent, type AppEvents } from './events';

export interface Panes {
  library: boolean;
  sheetList: boolean;
}

export interface Scope {
  kind: 'all' | 'group' | 'starred' | 'trash';
  groupId?: number | null;
}

export interface Sort {
  field: 'updated' | 'created' | 'name';
  order: 'asc' | 'desc';
}

export interface Settings {
  language: 'system' | Lang;
  resolvedLanguage: Lang;
  theme: 'system' | 'light' | 'dark';
  systemScheme: 'light' | 'dark' | 'unknown';
  panes: Panes;
  lastSheetId: number | null;
  scope: Scope;
  sort: Sort;
  find: FoldOptions;
  /** This run made the library, so this is its first start. */
  newLibrary: boolean;
  guideIntroSeen: boolean;
  tourPosition: TourPosition;
  /** The first-start banner of the tour showed. */
  tourOffered: boolean;
  /** Null in a normal library. */
  tourDemo: DemoMap | null;
}

/** The place of the writer in the app tour. An empty step id means no saved position. */
export interface TourPosition {
  stepId: string;
  finished: boolean;
}

/** Where the demo content is. */
export interface DemoMap {
  samplesDir: string;
  langs: Record<Lang, DemoSet>;
}

/** The demo essays of one language. */
export interface DemoSet {
  writing: number;
  method: number;
  history: number;
  guide: number;
  rewriteRef: string;
  searchWord: string;
}

/** A change to the settings. An absent field stays unchanged. */
export interface SettingsPatch {
  language?: Settings['language'];
  theme?: Settings['theme'];
  panes?: Panes;
  lastSheetId?: number;
  clearLastSheet?: boolean;
  scope?: Scope;
  sort?: Sort;
  find?: FoldOptions;
  guideIntroSeen?: boolean;
  tourPosition?: TourPosition;
  tourOffered?: true;
}

export interface SpellStatus {
  lang: Lang;
  dictionary: 'en_US' | 'ar';
  available: boolean;
}

export interface AppInfo {
  version: string;
  libraryPath: string;
  libraryName: string;
  libraryFolder: string;
}

export interface Group {
  id: number;
  parentId: number | null;
  name: string;
  color: string;
  icon: string;
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface GroupDeletePreview {
  subgroups: number;
  sheets: number;
}

export interface SheetSummary {
  id: number;
  groupId: number | null;
  title: string;
  topic: string;
  excerpt: string;
  lang: Lang;
  starred: boolean;
  trashed: boolean;
  wordCount: number;
  createdAt: number;
  updatedAt: number;
  /** Null when the essay has no word target. */
  wordTarget: number | null;
}

export interface Sheet extends SheetSummary {
  docJson: string;
  revision: number;
  charCount: number;
}

export interface SheetQuery {
  scope: Scope['kind'];
  groupId?: number | null;
  filter: string;
  sort: Sort['field'];
  order: Sort['order'];
}

export interface SaveRequest {
  id: number;
  baseRevision: number;
  docJson: string;
  wordCount: number;
  charCount: number;
}

export interface SaveResult {
  revision: number;
  updatedAt: number;
}

/** A change to the title, topic, language, or word target. An absent field stays unchanged. */
export interface MetaPatch {
  title?: string;
  topic?: string;
  lang?: Lang;
  wordTarget?: number;
  /** Removes the target. Do not give it with `wordTarget`. */
  clearWordTarget?: boolean;
}

/** The part of the essay that a note belongs to. */
export interface NoteTarget {
  kind: 'essay' | 'item' | 'sentence';
  /** Null for "essay". An item id or a sentence id otherwise. */
  ref: string | null;
}

export interface Note {
  id: number;
  sheetId: number;
  target: NoteTarget;
  docJson: string;
  excerpt: string;
  revision: number;
  createdAt: number;
  updatedAt: number;
}

export interface NoteSave {
  id: number;
  baseRevision: number;
  docJson: string;
}

/** A sentence or paragraph that the writer tries to make better. */
export interface Trial {
  kind: 'sentence' | 'paragraph';
  ref?: string;
  originalBlockId?: string;
  trialBlockId?: string;
  startedAt: number;
}

/** The guide of one essay. */
export interface GuideState {
  sheetId: number;
  enabled: boolean;
  currentStep: number;
  stepStates: string;
  step7DoneAt: number | null;
  finishedAt: number | null;
  rebuildPhase: 'outline' | 'place' | null;
  trial: Trial | null;
  readingList: string;
  updatedAt: number;
}

/** A change to the guide state. An absent field stays unchanged. */
export interface StatePatch {
  enabled?: boolean;
  currentStep?: number;
  stepStates?: string;
  finishedAt?: number;
  clearFinished?: boolean;
  rebuildPhase?: 'outline' | 'place';
  clearRebuild?: boolean;
  trial?: Trial;
  clearTrial?: boolean;
  restart?: boolean;
}

export interface RebuildSummary {
  id: number;
  sheetId: number;
  createdAt: number;
  wordCount: number;
}

/** The read-only copy of an essay at the start of a rebuild. */
export interface Rebuild extends RebuildSummary {
  title: string;
  topic: string;
  lang: Lang;
  docJson: string;
}

/** Runs a bound call. The other modules of `api/` use it also. */
export async function call<T>(bound: () => Promise<unknown>): Promise<T> {
  registerEvents();
  try {
    return (await bound()) as T;
  } catch (error) {
    throw parseError(error);
  }
}

export const setSpellLanguage = (lang: Lang) => call<SpellStatus>(() => Spell.SetLanguage(lang));

export const getSettings = () => call<Settings>(() => SettingsService.Get());

// The generated type is a class. Go reads the plain object.
export const saveSettings = (patch: SettingsPatch) =>
  call<Settings>(() => SettingsService.Update(patch as unknown as models.SettingsPatch));

export const getAppInfo = () => call<AppInfo>(() => App.Info());

export const setWindowTitle = (title: string) => call<void>(() => App.SetWindowTitle(title));

export const createSheet = (groupId: number | null, lang: Lang) =>
  call<Sheet>(() => Sheets.Create(groupId, lang));

export const listSheets = (query: SheetQuery) =>
  call<SheetSummary[]>(() => Sheets.List(query as unknown as library.SheetQuery));

export const getSheet = (id: number) => call<Sheet>(() => Sheets.Get(id));

export const saveContent = (request: SaveRequest) =>
  call<SaveResult>(() => Sheets.SaveContent(request as unknown as library.SaveRequest));

export const updateMeta = (id: number, patch: MetaPatch) =>
  call<SheetSummary>(() => Sheets.UpdateMeta(id, patch as unknown as library.MetaPatch));

export const moveSheet = (id: number, groupId: number | null) =>
  call<SheetSummary>(() => Sheets.Move(id, groupId));

export const duplicateSheet = (id: number, title: string) =>
  call<Sheet>(() => Sheets.Duplicate(id, title));

export const setStarred = (id: number, starred: boolean) =>
  call<SheetSummary>(() => Sheets.SetStarred(id, starred));

export const trashSheet = (id: number) => call<SheetSummary>(() => Sheets.Trash(id));

export const restoreSheet = (id: number) => call<SheetSummary>(() => Sheets.Restore(id));

export const deleteForever = (ids: number[]) => call<number>(() => Sheets.DeleteForever(ids));

export const listGroups = () => call<Group[]>(() => Groups.List());

export const createGroup = (parentId: number | null, name: string) =>
  call<Group>(() => Groups.Create(parentId, name));

export const renameGroup = (id: number, name: string) => call<Group>(() => Groups.Rename(id, name));

export const moveGroup = (id: number, parentId: number | null, position: number) =>
  call<Group>(() => Groups.Move(id, parentId, position));

export const setGroupStyle = (id: number, color: string, icon: string) =>
  call<Group>(() => Groups.SetStyle(id, color, icon));

export const previewGroupDelete = (id: number) =>
  call<GroupDeletePreview>(() => Groups.DeletePreview(id));

export const deleteGroup = (id: number) => call<number>(() => Groups.Delete(id));

export const listNotes = (sheetId: number) => call<Note[]>(() => Notes.List(sheetId));

// The generated type is a class. Go reads the plain object.
export const createNote = (sheetId: number, target: NoteTarget) =>
  call<Note>(() => Notes.Create(sheetId, target as unknown as notes.Target));

export const saveNote = (request: NoteSave) => call<SaveResult>(() => Notes.Save(request));

export const retargetNote = (id: number, target: NoteTarget) =>
  call<Note>(() => Notes.Retarget(id, target as unknown as notes.Target));

export const deleteNote = (id: number) => call<void>(() => Notes.Delete(id));

export const getGuide = (sheetId: number) => call<GuideState>(() => Guide.Get(sheetId));

// The generated type is a class. Go reads the plain object.
export const saveGuide = (sheetId: number, patch: StatePatch) =>
  call<GuideState>(() => Guide.Save(sheetId, patch as unknown as guide.StatePatch));

export const saveReadingList = (sheetId: number, text: string) =>
  call<number>(() => Guide.SaveReadingList(sheetId, text));

export const startRebuild = (sheetId: number) => call<Rebuild>(() => Guide.StartRebuild(sheetId));

export const listRebuilds = (sheetId: number) =>
  call<RebuildSummary[]>(() => Guide.ListRebuilds(sheetId));

export const getRebuild = (id: number) => call<Rebuild>(() => Guide.GetRebuild(id));

// The answers to the app:flush-request event.
export const closeNow = () => call<void>(() => App.CloseNow());

export const cancelClose = () => call<void>(() => App.CancelClose());

// Opens the URL with `xdg-open`. Only `editor/linkPolicy.ts` calls these.
export const openExternal = (url: string) => BrowserOpenURL(url);

// Go runs `xdg-open` for an IPv6 host, because `BrowserOpenURL` refuses the brackets.
export const openIPv6Link = (url: string) => call<void>(() => App.OpenLink(url));
