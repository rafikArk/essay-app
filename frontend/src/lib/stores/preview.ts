// The version that the editor pane shows in place of the essay. It is view-only.
// Only `stores/history.ts` sets it. It is a module of its own, so that the notes can read it.
import { writable } from 'svelte/store';
import type { Note } from '../api';
import type { EssayVersion } from '../api/history';

export const preview = writable<EssayVersion | null>(null);

interface TextNode {
  type?: string;
  text?: string;
  content?: TextNode[];
}

const plain = (node: TextNode): string =>
  node.text ??
  (node.content ?? []).map(plain).join(node.content?.some((child) => child.text) ? '' : ' ');

/** The notes of a version in the form of the essay notes. Their ids are only for the list. */
export const previewNotes = (version: EssayVersion): Note[] =>
  version.notes.map((note, at) => ({
    id: at + 1,
    sheetId: version.sheetId,
    target: { kind: note.targetKind, ref: note.targetRef },
    docJson: note.docJson,
    excerpt: [...plain(JSON.parse(note.docJson) as TextNode)].slice(0, 120).join(''),
    revision: 0,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  }));
