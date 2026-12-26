// The progress of the nine steps for the open essay (006 contracts/guide-api.md).
import type { Editor } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { derived, writable } from "svelte/store";
import { essayLangKey } from "../editor/essayLang";
import { progress } from "../guide/progress";
import type { EssayLang } from "../text/bidi";
import { guide } from "./guide";
import { current } from "./sheet";

const body = writable<{ doc: ProseNode; lang: EssayLang } | null>(null);

/** Null with no editor, and while the guide of the open essay loads. */
export const guideProgress = derived(
  [guide, current, body],
  ([$guide, $current, $body]) => {
    if (!$guide || !$current || !$body || $guide.sheetId !== $current.id)
      return null;
    return progress({
      ...$body,
      topic: $current.topic,
      wordTarget: $current.wordTarget,
      readingList: $guide.readingList,
      rebuildPhase: $guide.rebuildPhase,
      step8Done: $guide.stepStates[7] === "d",
      finishedAt: $guide.finishedAt ?? null,
    });
  },
);

/** Gives the text of one editor to `guideProgress`. Returns the function that stops it. */
export function watchGuideProgress(editor: Editor): () => void {
  let doc: ProseNode | undefined;
  let lang: EssayLang | undefined;
  const read = () => {
    const next = essayLangKey.getState(editor.state)!;
    // A move of the cursor changes no count.
    if (editor.state.doc === doc && next === lang) return;
    doc = editor.state.doc;
    lang = next;
    body.set({ doc, lang });
  };
  read();
  editor.on("transaction", read);
  return () => {
    editor.off("transaction", read);
    body.set(null);
  };
}
