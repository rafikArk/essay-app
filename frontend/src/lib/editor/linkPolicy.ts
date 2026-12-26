// All `link` options and the link behavior (FR-024). A link opens in the default browser.
// The webview never follows a link.
import type { Attributes, Editor } from '@tiptap/core';
import { Link } from '@tiptap/extension-link';
import { Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { openExternal, openIPv6Link } from '../api';
import { stripBidiControls } from '../text/sanitize';

const ALLOWED_SCHEMES = /^(https?|mailto):/i;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
// In `example.com:8080`, the colon starts a port and not a scheme.
const TYPED_SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d+([/?#]|$))/i;
const EMAIL = /^[^/?#@:]+@[^/?#@:]+$/;
// Wails `BrowserOpenURL` drops an address that has one of these characters.
const REFUSED = /[;|`$\\<>*{}[\]()~! ]/g;

/** The DOM event that asks for the link dialog. */
export const LINK_REQUEST = 'essay-link';

/** True for the link targets that Go `doc.Sanitize` keeps. */
export function isAllowedHref(href: string): boolean {
  return ALLOWED_SCHEMES.test(href);
}

/** The target for the address that the writer typed, or null if the app refuses it. */
export function normalizeHref(typed: string): string | null {
  let href = stripBidiControls(typed).trim();
  if (!href || /\s/.test(href)) return null;
  if (!TYPED_SCHEME.test(href)) href = `${EMAIL.test(href) ? 'mailto:' : 'https://'}${href}`;
  if (!isAllowedHref(href)) return null;
  try {
    // A `mailto:` with no address has an empty path.
    return new URL(href).pathname ? href : null;
  } catch {
    return null;
  }
}

/** The form of an allowed target that the Wails runtime accepts. */
export function browserUrl(href: string): string {
  return new URL(href).href.replace(
    REFUSED,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
  );
}

const failed = (error: unknown) => console.error('The app cannot open the link.', error);

/** Opens an allowed target in the default browser. */
export function openLink(href: string): void {
  if (!isAllowedHref(href)) return;
  try {
    const url = new URL(href);
    // Only an IPv6 host starts with a bracket.
    if (url.hostname.startsWith('[')) void openIPv6Link(url.href).catch(failed);
    else openExternal(browserUrl(href));
  } catch (error) {
    failed(error);
  }
}

/**
 * Adds or changes the link at the selection. An empty address removes it.
 * False means that the app refuses the address.
 */
export function applyLink(editor: Editor, typed: string): boolean {
  const text = stripBidiControls(typed).trim();
  const href = text ? normalizeHref(text) : '';
  if (href === null) return false;
  const chain = editor.chain().focus();
  if (editor.isActive('link')) chain.extendMarkRange('link');
  if (!href) chain.unsetLink().run();
  else if (editor.state.selection.empty && !editor.isActive('link')) {
    chain.insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] }).run();
  } else chain.setLink({ href }).run();
  return true;
}

const linkAt = (view: EditorView, event: Event) => {
  const target = event.target as Node;
  const element = target instanceof Element ? target : target.parentElement;
  const anchor = element?.closest('a[href]');
  return anchor && view.dom.contains(anchor) ? anchor : null;
};

const linkClicks = new Plugin({
  props: {
    handleDOMEvents: {
      // Ctrl+click must not select the block around the link.
      mousedown: (view, event) => {
        if (!event.ctrlKey || !linkAt(view, event)) return false;
        event.preventDefault();
        return true;
      },
      click: (view, event) => {
        const anchor = linkAt(view, event);
        if (!anchor) return false;
        event.preventDefault();
        if (event.button === 0 && (!view.editable || event.ctrlKey)) {
          openLink(anchor.getAttribute('href')!);
        }
        return true;
      },
      auxclick: (view, event) => {
        if (!linkAt(view, event)) return false;
        event.preventDefault();
        return true;
      },
      // A dropped link can make the webview load it.
      dragstart: (view, event) => {
        if (view.editable || !linkAt(view, event)) return false;
        event.preventDefault();
        return true;
      },
    },
  },
});

export const EssayLink = Link.extend({
  // data-model.md: a link mark holds `href` only.
  addAttributes() {
    const { href } = this.parent!() as Attributes;
    return { href };
  },
  addProseMirrorPlugins() {
    return [...this.parent!(), linkClicks];
  },
  addKeyboardShortcuts() {
    return {
      'Mod-k': () => {
        if (!this.editor.isEditable) return false;
        this.editor.view.dom.dispatchEvent(new CustomEvent(LINK_REQUEST));
        return true;
      },
    };
  },
}).configure({
  openOnClick: false,
  autolink: true,
  defaultProtocol: 'https',
  isAllowedUri: (url) => isAllowedHref(url),
  // The value is the typed text. It can have no scheme, for example `example.com`.
  shouldAutoLink: (value) => !HAS_SCHEME.test(value) || isAllowedHref(value),
});
