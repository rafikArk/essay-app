import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from './createEditor';

let editor: Editor;
let element: HTMLElement;
afterEach(() => {
  editor.destroy();
  element.remove();
});

function paste(html: string): JSONContent {
  element = document.body.appendChild(document.createElement('div'));
  editor = createEditor({ element, lang: 'en' });
  editor.view.pasteHTML(html, new Event('paste') as ClipboardEvent);
  return editor.getJSON();
}

/** The top-level blocks as `type:text`. */
const blocks = (doc: JSONContent) => {
  const out: string[] = [];
  editor.state.doc.forEach((node) =>
    out.push(`${node.type.name}:${node.textBetween(0, node.content.size, '/')}`),
  );
  expect(doc.type).toBe('doc');
  return out.filter((block) => block !== 'paragraph:');
};
const marks = (doc: JSONContent): string[] => [
  ...(doc.marks?.map((mark) => mark.type) ?? []),
  ...(doc.content?.flatMap(marks) ?? []),
];

describe('paste (FR-030)', () => {
  it('keeps the supported blocks', () => {
    const doc = paste(
      '<h1>a</h1><h2>b</h2><h3>c</h3><p>d</p><ul><li>e</li></ul><ol><li>f</li></ol>' +
        '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>g</p></li></ul>' +
        '<blockquote><p>h</p></blockquote>',
    );
    expect(blocks(doc)).toEqual([
      'heading:a',
      'heading:b',
      'heading:c',
      'paragraph:d',
      'bulletList:e',
      'orderedList:f',
      'taskList:g',
      'blockquote:h',
    ]);
  });

  it('keeps the supported formats', () => {
    const doc = paste(
      '<p><strong>a</strong> <em>b</em> <s>c</s> <mark>d</mark> ' +
        '<a href="https://example.com">e</a> <span data-foreign-term="" lang="ar">و</span> ' +
        '<sup data-footnote="note">1</sup></p>',
    );
    expect(marks(doc)).toEqual(['bold', 'italic', 'strike', 'highlight', 'link', 'foreignTerm']);
    expect(JSON.stringify(doc)).toContain('"footnote"');
  });

  it('keeps the text of a table only, with each cell apart', () => {
    const doc = paste(
      '<table><caption>t</caption><thead><tr><th>a</th><th>b</th></tr></thead>' +
        '<tbody><tr><td><p>c</p></td><td><b>d</b></td></tr></tbody></table>',
    );
    expect(blocks(doc)).toEqual(['t', 'a', 'b', 'c', 'd'].map((t) => `paragraph:${t}`));
    expect(marks(doc)).toEqual(['bold']);
  });

  it('keeps the cells apart when the paste starts at a row', () => {
    expect(blocks(paste('<tr><td>a</td><td>b</td></tr>'))).toEqual(['paragraph:a', 'paragraph:b']);
  });

  it('keeps the text of an image only', () => {
    const doc = paste(
      '<p>a <img src="https://example.com/i.png" alt="map"> b<img src="data:image/png;base64,AA=="></p>' +
        '<figure><img src="https://example.com/j.png"><figcaption>caption</figcaption></figure>',
    );
    expect(blocks(doc)).toEqual(['paragraph:a map b', 'paragraph:caption']);
  });

  it('keeps the lines of preformatted text', () => {
    const doc = paste('<pre><code>a\nb</code></pre>');
    expect(blocks(doc)).toEqual(['paragraph:a', 'paragraph:b']);
  });

  it('starts no remote load (FR-008)', () => {
    const remote = 'https://example.com/x';
    const doc = paste(
      `<p>a<img src="${remote}" srcset="${remote} 2x"></p><video src="${remote}"></video>` +
        `<iframe src="${remote}"></iframe><link rel="stylesheet" href="${remote}">` +
        `<p style="background: url(${remote})">b</p><a href="javascript:alert(1)">c</a>`,
    );
    expect(element.querySelector('img[src], video, iframe, link, [style*="url"]')).toBeNull();
    expect(JSON.stringify(doc)).not.toContain('example.com');
    expect(JSON.stringify(doc)).not.toContain('javascript');
  });
});
