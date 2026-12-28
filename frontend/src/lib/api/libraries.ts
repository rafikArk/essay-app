// The calls of libraries.Service (009 contracts/go-bindings.md). A failed call rejects with an
// AppError.
import * as Libraries from '../../../wailsjs/go/libraries/Service';
import { call } from '.';

/** One library. Its identity is its folder. */
export interface LibraryRef {
  folder: string;
  name: string;
  isDefault: boolean;
}

export interface LibraryItem extends LibraryRef {
  /** "open" is the library of this window. */
  state: 'open' | 'available' | 'notFound';
  openedAt: string | null;
}

export interface LibraryList {
  current: LibraryRef;
  default: LibraryItem;
  /** The newest first. It does not repeat the default library. */
  recent: LibraryItem[];
}

export interface FolderCheck {
  kind: 'library' | 'noLibrary' | 'notFound';
  folder: string;
  name: string;
  isCurrent: boolean;
}

export interface StartNotice {
  kind: '' | 'lastMissing' | 'lastFailed';
  name: string;
  folder: string;
  reason: string;
}

export const listLibraries = () => call<LibraryList>(() => Libraries.List());

export const currentLibrary = () => call<LibraryRef>(() => Libraries.Current());

/** The result is "" when the writer cancels. */
export const chooseFolder = (start: string, title: string) =>
  call<string>(() => Libraries.ChooseFolder(start, title));

export const inspectFolder = (folder: string) =>
  call<FolderCheck>(() => Libraries.Inspect(folder));

export const createLibrary = (parent: string, name: string) =>
  call<LibraryRef>(() => Libraries.Create(parent, name));

export const openLibrary = (folder: string, create: boolean) =>
  call<void>(() => Libraries.Open(folder, create));

export const removeLibrary = (folder: string) => call<LibraryList>(() => Libraries.Remove(folder));

export const showLibraryFolder = () => call<void>(() => Libraries.ShowInFileManager());

export const getStartNotice = () => call<StartNotice>(() => Libraries.StartNotice());
