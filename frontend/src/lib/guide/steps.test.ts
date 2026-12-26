import { describe, expect, it } from "vitest";
import { STEPS } from "./steps";

describe("STEPS", () => {
  it("has the nine steps in the fixed order", () => {
    expect(STEPS.map((step) => `${step.n} ${step.id} ${step.tool}`)).toEqual([
      "1 topic topicField",
      "2 length targetPopover",
      "3 reading readingListField",
      "4 outline outlineTab",
      "5 draft writeFromItem",
      "6 edit shortParagraph",
      "7 rewrite rewriteOrReorder",
      "8 rebuild rebuild",
      "9 finished trial",
    ]);
    for (const step of STEPS)
      expect(step.textKey).toBe(`guide.step.${step.id}`);
  });

  it("gives the general advice where it applies (FR-014)", () => {
    const advice = Object.fromEntries(
      STEPS.filter((step) => step.advice.length).map((step) => [
        step.id,
        step.advice,
      ]),
    );
    expect(advice).toEqual({
      outline: ["readMore"],
      draft: ["draftFirst", "skipItem", "readMore"],
    });
  });
});
