// All `link` options (FR-024). Phase 22 adds the open behavior.
import type { Attributes } from '@tiptap/core';
import { Link } from '@tiptap/extension-link';

const ALLOWED_SCHEMES = /^(https?|mailto):/i;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** True for the link targets that Go `doc.Sanitize` keeps. */
export function isAllowedHref(href: string): boolean {
  return ALLOWED_SCHEMES.test(href);
}

export const EssayLink = Link.extend({
  // data-model.md: a link mark holds `href` only.
  addAttributes() {
    const { href } = this.parent!() as Attributes;
    return { href };
  },
}).configure({
  openOnClick: false,
  autolink: true,
  defaultProtocol: 'https',
  isAllowedUri: (url) => isAllowedHref(url),
  // The value is the typed text. It can have no scheme, for example `example.com`.
  shouldAutoLink: (value) => !HAS_SCHEME.test(value) || isAllowedHref(value),
});
