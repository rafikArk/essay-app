// The shapes of guided mode (006 contracts/guide-api.md).

export type StepId =
  | 'topic'
  | 'length'
  | 'reading'
  | 'outline'
  | 'draft'
  | 'edit'
  | 'rewrite'
  | 'rebuild'
  | 'finished';

export type StepState = 'n' | 'd' | 's';

/** The tool that a step uses (FR-015). */
export type ToolLink =
  | 'topicField'
  | 'targetPopover'
  | 'readingListField'
  | 'outlineTab'
  | 'writeFromItem'
  | 'shortParagraph'
  | 'rewriteOrReorder'
  | 'rebuild'
  | 'trial';

/** The text key of an advice is `guide.advice.<id>`. */
export type AdviceId =
  | 'draftFirst'
  | 'readMore'
  | 'skipItem'
  | 'tooLong'
  | 'subOutline'
  | 'smallTarget';

export interface StepDef {
  n: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  id: StepId;
  textKey: `guide.step.${StepId}`;
  tool: ToolLink;
  /** The general advice of the step (FR-014). `progress` gives the count advice. */
  advice: readonly AdviceId[];
}

/** A count line. The i18n layer formats the values with Western digits. */
export interface ProgressLine {
  key: string;
  values: Record<string, number>;
}

/** A row of a list: an outline item or a block, with its text. */
export interface ProgressItem {
  id: string;
  text: string;
}

export interface StepProgress {
  /** Null when the step has no computed condition. */
  met: boolean | null;
  lines: ProgressLine[];
  items?: ProgressItem[];
  advice?: AdviceId[];
}
