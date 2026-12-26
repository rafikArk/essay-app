import { get } from "svelte/store";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GuideState, StatePatch } from "../api";
import { markDone } from "../guide/transitions";
import {
  changeGuide,
  dismissOffer,
  editReadingList,
  guide,
  guideOffered,
  guideReadOnly,
  offerGuide,
} from "./guide";
import { current, flush, locked } from "./sheet";

const fake = vi.hoisted(() => ({
  calls: [] as string[],
  fail: false,
  errors: [] as unknown[],
  /** The sheets with the guide off. */
  off: new Set<number>(),
  /** The stored step of each sheet. */
  steps: new Map<number, number>(),
}));

const stateOf = vi.hoisted(() => (sheetId: number): GuideState => ({
  sheetId,
  enabled: !fake.off.has(sheetId),
  currentStep: fake.steps.get(sheetId) ?? 1,
  stepStates: "nnnnnnnnn",
  step7DoneAt: null,
  finishedAt: null,
  rebuildPhase: null,
  trial: null,
  readingList: `list ${sheetId}`,
  updatedAt: 0,
}));

vi.mock("../api", () => ({
  getGuide: async (id: number) => (fake.calls.push(`get ${id}`), stateOf(id)),
  saveGuide: async (id: number, patch: StatePatch) => {
    fake.calls.push(`save ${id} ${patch.currentStep}`);
    if (fake.fail) throw "ESSAY:storage:x";
    fake.steps.set(id, patch.currentStep!);
    return stateOf(id);
  },
  saveReadingList: async (id: number, text: string) => {
    fake.calls.push(`list ${id} ${text}`);
    if (fake.fail) throw "ESSAY:storage:x";
    return 100;
  },
}));

vi.mock("./library", () => ({
  report: (error: unknown) => fake.errors.push(error),
}));

vi.mock("./sheet", async () => {
  const { writable } = await import("svelte/store");
  const flushers: (() => Promise<void>)[] = [];
  return {
    current: writable(null),
    locked: writable(false),
    addFlusher: (extra: () => Promise<void>) => flushers.push(extra),
    flush: async () =>
      void (await Promise.all(flushers.map((extra) => extra()))),
  };
});

const open = async (id: number | null, trashed = false) => {
  current.set(id === null ? null : ({ id, trashed } as never));
  await vi.advanceTimersByTimeAsync(0);
};

beforeEach(async () => {
  vi.useFakeTimers();
  await open(null);
  locked.set(false);
  fake.calls = [];
  fake.errors = [];
  fake.fail = false;
  fake.steps.clear();
  fake.off.clear();
  dismissOffer();
});

afterEach(() => vi.useRealTimers());

it("loads the guide of the open essay", async () => {
  await open(1);
  expect(get(guide)).toEqual(stateOf(1));
  await open(2);
  expect(get(guide)?.sheetId).toBe(2);
  await open(null);
  expect(get(guide)).toBeNull();
  expect(fake.calls).toEqual(["get 1", "get 2"]);
});

it("saves each patch at once, from the latest state", async () => {
  await open(1);
  void changeGuide(markDone);
  void changeGuide(markDone);
  await vi.advanceTimersByTimeAsync(0);
  expect(fake.calls).toEqual(["get 1", "save 1 2", "save 1 3"]);
  expect(get(guide)?.currentStep).toBe(3);
});

it("keeps the typed reading list when a patch answers", async () => {
  await open(1);
  editReadingList("A book");
  await changeGuide(markDone);
  expect(get(guide)?.readingList).toBe("A book");
});

it("saves the reading list after a pause, and within 2 s", async () => {
  await open(1);
  editReadingList("A");
  editReadingList("AB");
  expect(get(guide)?.readingList).toBe("AB");
  await vi.advanceTimersByTimeAsync(400);
  expect(fake.calls).toEqual(["get 1", "list 1 AB"]);
  fake.calls = [];
  for (let i = 0; i < 20; i++) {
    editReadingList(`text ${i}`);
    await vi.advanceTimersByTimeAsync(100);
  }
  expect(fake.calls.length).toBeGreaterThan(0);
});

it("saves the reading list and the patches in a flush", async () => {
  await open(1);
  editReadingList("A book");
  void changeGuide(markDone);
  await flush();
  expect([...fake.calls].sort()).toEqual([
    "get 1",
    "list 1 A book",
    "save 1 2",
  ]);
});

it("reports a failed save, and a flush rejects for the reading list", async () => {
  await open(1);
  fake.fail = true;
  await changeGuide(markDone);
  expect(fake.errors).toHaveLength(1);
  expect(get(guide)?.currentStep).toBe(1);
  editReadingList("A book");
  await expect(flush()).rejects.toMatchObject({ code: "storage" });
  fake.fail = false;
  await flush();
  expect(fake.calls.at(-1)).toBe("list 1 A book");
});

it("does not change a view-only essay", async () => {
  await open(1, true);
  expect(get(guideReadOnly)).toBe(true);
  await changeGuide(markDone);
  editReadingList("A book");
  await open(2);
  locked.set(true);
  await changeGuide(markDone);
  editReadingList("A book");
  await flush();
  expect(fake.calls).toEqual(["get 1", "get 2"]);
});

it("offers the guide for a new essay until the writer acts", async () => {
  fake.off.add(1);
  await open(1);
  expect(get(guideOffered)).toBe(false);
  offerGuide(1);
  expect(get(guideOffered)).toBe(true);
  dismissOffer();
  expect(get(guideOffered)).toBe(false);
});

it("drops the offer when another essay opens", async () => {
  fake.off.add(1).add(2);
  await open(1);
  offerGuide(1);
  await open(2);
  expect(get(guideOffered)).toBe(false);
  await open(1);
  expect(get(guideOffered)).toBe(false);
});

it("drops the offer when the guide turns on, also from the key", async () => {
  fake.off.add(1);
  await open(1);
  offerGuide(1);
  fake.off.delete(1);
  await changeGuide(markDone);
  expect(get(guideOffered)).toBe(false);
  guide.update((state) => state && { ...state, enabled: false });
  expect(get(guideOffered)).toBe(false);
});

it("does not offer the guide for a view-only essay", async () => {
  fake.off.add(1);
  await open(1, true);
  offerGuide(1);
  expect(get(guideOffered)).toBe(false);
});
