// Shared parts of the outline and link tests.
import type { Editor, JSONContent } from '@tiptap/core';
import type { Transaction } from '@tiptap/pm/state';
import { createEditor } from '../editor/createEditor';
import type { OutlineItem } from './types';

/** `a` to `z` give a valid item id of 12 characters. */
export const id = (name: string): string => `item0000000${name}`;

/** `items('a1 b2')` gives item `a` at level 1 and item `b` at level 2. */
export const items = (list: string): OutlineItem[] =>
  list
    .split(' ')
    .filter(Boolean)
    .map(([name, level]) => ({
      id: id(name),
      text: `Topic ${name}.`,
      level: Number(level) as OutlineItem['level'],
      color: null,
      collapsed: false,
    }));

/** A block with the id `block0000000<name>`, linked to the item `link`. */
export const para = (name: string, link?: string, text = `Text ${name}.`): JSONContent => ({
  type: 'paragraph',
  attrs: { id: `block0000000${name}`, outlineItem: link ? id(link) : null },
  content: text ? [{ type: 'text', text }] : [],
});

export const heading = (name: string): JSONContent => ({
  type: 'heading',
  attrs: { id: `block0000000${name}`, level: 2 },
  content: [{ type: 'text', text: `Head ${name}` }],
});

export function open(content: JSONContent[], outline = '', readOnly = false): Editor {
  const list = items(outline);
  return createEditor({
    lang: 'en',
    readOnly,
    content: { type: 'doc', attrs: { outline: list.length ? list : null }, content },
  });
}

/** Sends the transaction of a command. The command must apply. */
export function run(editor: Editor, tr: Transaction | null): void {
  if (!tr) throw new Error('the command did not apply');
  editor.view.dispatch(tr);
}

/** The outline in the form of `items`. */
export const shape = (editor: Editor): string =>
  ((editor.state.doc.attrs.outline ?? []) as OutlineItem[])
    .map((item) => `${item.id.slice(-1)}${item.level}`)
    .join(' ');

/** Each top-level block as type, name, and link: `p1:a h2 p3`. */
export const blocks = (editor: Editor): string => {
  const found: string[] = [];
  editor.state.doc.forEach((node) => {
    const link = node.attrs.outlineItem as string | null;
    found.push(
      `${node.type.name[0]}${String(node.attrs.id).slice(-1)}${link ? `:${link.slice(-1)}` : ''}`,
    );
  });
  return found.join(' ');
};
