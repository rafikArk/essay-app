// A drop must not load a file or a link in the webview (FR-024).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { guardDrops } from './dropGuard';

let stop: () => void;
beforeEach(() => {
  document.body.innerHTML = `
    <div class="pane"><span>list</span></div>
    <input />
    <div class="essay-editor"><div class="ProseMirror" contenteditable="true"><p>text</p></div></div>
    <div class="readonly"><div class="ProseMirror" contenteditable="false"><p>text</p></div></div>`;
  stop = guardDrops(window);
});
afterEach(() => stop());

/** jsdom has no `DragEvent`. True means that the app cancelled the event. */
function cancels(type: 'dragover' | 'drop', selector: string, types: string[]): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: { types, dropEffect: 'copy' } });
  document.querySelector(selector)!.dispatchEvent(event);
  return event.defaultPrevented;
}

const places = ['.pane span', 'input', '.essay-editor p', '.readonly p'];
const link = ['text/uri-list', 'text/plain'];

describe.each(['dragover', 'drop'] as const)('%s', (type) => {
  it.each(places)('cancels a file on %s', (place) => {
    expect(cancels(type, place, ['Files'])).toBe(true);
    expect(cancels(type, place, ['Files', 'text/uri-list'])).toBe(true);
  });

  it.each(['.pane span', 'input', '.readonly p'])('cancels a link on %s', (place) => {
    expect(cancels(type, place, link)).toBe(true);
  });

  it('leaves a link to the editable editor', () => {
    expect(cancels(type, '.essay-editor p', link)).toBe(false);
  });

  it.each(places)('leaves a block drag and a text drop on %s', (place) => {
    expect(cancels(type, place, ['text/plain', 'text/html'])).toBe(false);
  });
});

// These are the types that WebKitGTK gives for a file.
it.each(places)('cancels a WebKitGTK file drop on %s', (place) => {
  expect(cancels('dragover', place, ['text/uri-list', 'text/html'])).toBe(true);
  expect(cancels('drop', place, ['text/uri-list', 'text/html'])).toBe(true);
});

it('stops when the app removes it', () => {
  stop();
  expect(cancels('drop', '.pane span', ['Files'])).toBe(false);
});
