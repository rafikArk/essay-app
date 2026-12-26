// The counts and finish conditions of the nine steps (contracts/guide-api.md). All counts
// come from the 002 queries (FR-027). Nothing here changes the document.
import type { Node as ProseNode } from "@tiptap/pm/model";
import { isLinkedType } from "../editor/extensions/outline-link";
import {
  draftTarget,
  methodCounts,
  outlineItems,
  paragraphs,
  sentenceVersionStats,
  writtenItems,
} from "../method/query";
import type { EssayLang } from "../text/bidi";
import { textOfBlock } from "../text/counts";
import { NUMBERS } from "./steps";
import type { AdviceId, ProgressItem, ProgressLine, StepId } from "./types";

export interface GuideInput {
  doc: ProseNode;
  lang: EssayLang;
  topic: string;
  wordTarget: number | null;
  readingList: string;
  rebuildPhase: "outline" | "place" | null;
  /** With a null phase, step 8 `met` then uses the outline and placement counts only. */
  step8Done: boolean;
  finishedAt: number | null;
}

export interface StepProgress {
  /** Null when the step has no computed condition. */
  met: boolean | null;
  lines: ProgressLine[];
  items?: ProgressItem[];
  advice?: AdviceId[];
}

const HAS_TEXT = /[\p{L}\p{N}]/u;
const DAY_MS = 86_400_000;

const line = (key: string, values: Record<string, number>): ProgressLine => ({
  key: `guide.progress.${key}`,
  values,
});

/** The entries for the word target, in proportion, rounded up (FR-022). */
export function readingRange(wordTarget: number | null): {
  min: number;
  max: number;
  assumed: boolean;
} {
  const target = wordTarget ?? NUMBERS.proposedTarget;
  const entries = (perThousand: number) =>
    Math.max(1, Math.ceil((perThousand * target) / 1000));
  const { min, max } = NUMBERS.readingPerThousand;
  return { min: entries(min), max: entries(max), assumed: wordTarget === null };
}

/** The lines with a letter or a digit. */
export function readingEntries(text: string): number {
  return text.split("\n").filter((entry) => HAS_TEXT.test(entry)).length;
}

const short = (found: ReturnType<typeof paragraphs>): string[] =>
  found
    .filter(
      (p) =>
        p.sentences < NUMBERS.shortSentences && p.words < NUMBERS.shortWords,
    )
    .map((p) => p.blockId);

/** The paragraphs below both limits (FR-025). */
export function shortParagraphs(doc: ProseNode, lang: EssayLang): string[] {
  return short(paragraphs(doc, lang));
}

/** The top-level linkable blocks with text and no outline item (FR-031). */
export function unplacedBlocks(doc: ProseNode): string[] {
  const items = new Set(outlineItems(doc).map((item) => item.id));
  const found: string[] = [];
  doc.forEach((node) => {
    const { id, outlineItem } = node.attrs;
    if (
      isLinkedType(node.type.name) &&
      !items.has(outlineItem) &&
      HAS_TEXT.test(node.textContent)
    )
      found.push(id);
  });
  return found;
}

/** The local calendar days from `fromMs` to `nowMs`, never below 0 (research R13). */
export function daysSince(fromMs: number | null, nowMs: number): number | null {
  if (fromMs === null) return null;
  // The UTC time of the local date has no summer time step.
  const day = (ms: number) => {
    const date = new Date(ms);
    return (
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS
    );
  };
  return Math.max(0, day(nowMs) - day(fromMs));
}

/** The rows of the top-level blocks, in the order of `ids`. */
function blockRows(doc: ProseNode, ids: string[]): ProgressItem[] {
  const texts = new Map<string, string>();
  doc.forEach((node) => {
    const text = node.isTextblock
      ? textOfBlock(node)
      : node.textBetween(0, node.content.size, " ", " ");
    texts.set(node.attrs.id, text);
  });
  return ids.map((id) => ({ id, text: texts.get(id)! }));
}

function countAdvice(topLevel: number, wordTarget: number | null): AdviceId[] {
  const advice: AdviceId[] = [];
  if (topLevel > NUMBERS.items.max) advice.push("tooLong");
  if (wordTarget === null) return advice;
  if (wordTarget > NUMBERS.subOutlineAbove) advice.push("subOutline");
  if (wordTarget < NUMBERS.smallTargetBelow) advice.push("smallTarget");
  return advice;
}

export function progress(input: GuideInput): Record<StepId, StepProgress> {
  const { doc, lang, wordTarget } = input;
  const target = wordTarget ?? NUMBERS.proposedTarget;
  const draft = draftTarget(target);

  const range = readingRange(wordTarget);
  const entries = readingEntries(input.readingList);

  const mainItems = outlineItems(doc).filter((item) => item.level === 1);
  const topLevel = mainItems.length;
  const written = writtenItems(doc);
  const missing = mainItems.filter((item) => !written.has(item.id));
  const enoughItems = topLevel >= NUMBERS.items.min;
  const itemsLine = line("items", { count: topLevel, ...NUMBERS.items });

  const shortIds = short(paragraphs(doc, lang));
  const unplaced = unplacedBlocks(doc);
  const versions = sentenceVersionStats(doc, lang, NUMBERS.versions);
  const rebuilt =
    input.rebuildPhase === "place" || (!input.rebuildPhase && input.step8Done);

  const reading = [
    line("reading", { count: entries, min: range.min, max: range.max }),
  ];
  if (range.assumed) reading.push(line("readingAssumed", { target }));

  return {
    topic: { met: input.topic.trim() !== "", lines: [] },
    length: {
      met: wordTarget !== null,
      lines: [
        line(wordTarget === null ? "proposedTarget" : "draftTarget", {
          target,
          draft,
        }),
      ],
    },
    reading: { met: entries >= range.min, lines: reading },
    outline: {
      met: enoughItems,
      lines: [itemsLine],
      advice: countAdvice(topLevel, wordTarget),
    },
    draft: {
      met: topLevel >= 1 && missing.length === 0,
      lines: [
        line("written", { count: topLevel - missing.length, total: topLevel }),
        line("words", { count: methodCounts(doc, lang).words, draft }),
      ],
      items: missing.map(({ id, text }) => ({ id, text })),
    },
    edit: {
      met: null,
      lines: [line("short", { count: shortIds.length })],
      items: blockRows(doc, shortIds),
    },
    rewrite: {
      met: versions.sentences >= 1 && versions.atLeast === versions.sentences,
      lines: [
        line("versions", {
          count: versions.atLeast,
          total: versions.sentences,
          versions: NUMBERS.versions,
        }),
      ],
    },
    rebuild: {
      met: enoughItems && unplaced.length === 0 && rebuilt,
      lines: [itemsLine, line("unplaced", { count: unplaced.length })],
      items: blockRows(doc, unplaced),
    },
    finished: { met: input.finishedAt !== null, lines: [] },
  };
}
