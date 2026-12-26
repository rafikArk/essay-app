// The one line of a place row: the text around a match, with the match in view.
import type { Place } from "../api/search";
import { langOfName } from "../text/bidi";

// The row is narrow. With a longer start, the ellipsis can hide the match.
const START = 12;

export function snippetOf({ before, match, after }: Place) {
  const chars = Array.from(before);
  let start = before;
  if (chars.length > START) {
    let from = chars.length - START;
    // A cut inside a word moves to the next space, so the line keeps whole words.
    if (!/\s/.test(chars[from - 1])) {
      const space = chars.slice(from).findIndex((char) => /\s/.test(char));
      from += space + 1;
    }
    start = `…${chars.slice(from).join('')}`;
  }
  // The text is one line.
  const line = (text: string) => text.replace(/\s+/g, " ");
  const head = line(start);
  const found = line(match);
  const text = head + found + line(after);
  return {
    text,
    lang: langOfName(text),
    mark: { from: head.length, to: head.length + found.length },
  };
}
