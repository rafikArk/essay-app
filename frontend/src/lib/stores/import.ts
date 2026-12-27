// The import of files (004 contracts/ui.md "Import").
import { tick } from 'svelte';
import { get, writable } from 'svelte/store';
import { importFiles, type ImportReport } from '../api/import';
import { language } from '../i18n';
import { filter, report, scope, selectedGroupId, setFilter, setScope } from './library';
import { openSheet } from './sheet';
import { showImported } from './ui';

/** True while the file dialog or the import runs. */
export const importing = writable(false);

/** The result that the report dialog shows. */
export const importReport = writable<ImportReport | null>(null);

/** Puts the new essays in the list, as for a new essay. */
async function showInList(): Promise<void> {
  if (get(filter)) await setFilter('');
  const { kind } = get(scope);
  if (kind === 'starred' || kind === 'trash') await setScope({ kind: 'all' });
}

/** Asks for files and imports them into the selected group, else into the top level. */
export async function startImport(): Promise<void> {
  if (get(importing)) return;
  importing.set(true);
  try {
    const result = await importFiles(selectedGroupId(), get(language));
    const [first] = result.files;
    // The writer closed the file dialog.
    if (!first) return;
    if (result.createdIds.length) await showInList();
    if (result.files.length === 1 && first.ok && !first.dropped.length) {
      await openSheet(first.sheetId);
      // The status bar of the new essay must exist before it gets the text.
      await tick();
      showImported(first.name);
    } else {
      importReport.set(result);
    }
  } catch (error) {
    report(error);
  } finally {
    importing.set(false);
  }
}

/** Closes the report, then opens the first new essay. */
export async function closeImportReport(): Promise<void> {
  const id = get(importReport)?.createdIds[0];
  importReport.set(null);
  if (id === undefined) return;
  // The dialog gives the focus back first.
  await tick();
  await openSheet(id);
}
