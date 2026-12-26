import { flushSync, mount, unmount } from "svelte";
import { get } from "svelte/store";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Place, SearchResponse, SearchResult } from "../api/search";
import { openSearch, query, searchLibrary } from "../stores/search";
import LibrarySearch from "./LibrarySearch.svelte";

const fake = vi.hoisted(() => ({
  answer: { results: [], total: 0 } as unknown,
  /** True while a query must not answer. */
  hold: false,
}));

vi.mock("../../../wailsjs/runtime/runtime", () => ({ EventsOn: () => {} }));
vi.mock("../api/search", () => ({
  searchLibrary: () =>
    fake.hold ? new Promise(() => {}) : Promise.resolve(fake.answer),
}));

const place = (
  kind: Place["kind"],
  match: string,
  before = "on the ",
): Place => ({
  kind,
  ref: null,
  term: match,
  before,
  match,
  after: " of it",
});

const result = (
  id: number,
  title: string,
  places: Place[],
  more = 0,
): SearchResult => ({
  sheet: {
    id,
    title,
    topic: "",
    excerpt: "",
    lang: "en",
  } as SearchResult["sheet"],
  groupName: id === 1 ? "Drafts" : "",
  titleMatch: false,
  places,
  morePlaces: more,
});

const two: SearchResponse = {
  results: [
    result(1, "First", [place("title", "river"), place("note", "river")], 2),
    result(2, "", [
      place(
        "setAside",
        "river",
        "a very long start of the sentence before the ",
      ),
    ]),
  ],
  total: 2,
};

let target: HTMLElement;
let view: ReturnType<typeof mount>;
const opened: string[] = [];
let closed = 0;

const settle = async () => {
  await new Promise((done) => setTimeout(done));
  flushSync();
};
const field = () => target.querySelector<HTMLInputElement>("input")!;
const places = () => [...target.querySelectorAll<HTMLButtonElement>(".place")];
const status = () =>
  target.querySelector('[role="status"]')!.textContent!.trim();
const press = async (at: Element, key: string) => {
  at.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
  await settle();
};

beforeEach(async () => {
  await searchLibrary("");
  fake.answer = two;
  fake.hold = false;
  opened.length = 0;
  closed = 0;
  target = document.body.appendChild(document.createElement("div"));
  view = mount(LibrarySearch, {
    target,
    props: {
      onopen: (r: SearchResult, p: Place) =>
        void opened.push(`${r.sheet.id} ${p.kind}`),
      onclose: () => void closed++,
    },
  });
  openSearch();
  await settle();
});

afterEach(() => {
  unmount(view);
  target.remove();
});

it("has the title, the close button, and the focus in the field", async () => {
  expect(target.querySelector("header h2")!.textContent!.trim()).toBe(
    "Search all essays",
  );
  expect(document.activeElement).toBe(field());
  expect(target.textContent).toContain("Type words from a title");
  target
    .querySelector<HTMLElement>('header [aria-label="Close search"]')!
    .click();
  expect(closed).toBe(1);
});

it("shows each essay with its group, places, and marked match", async () => {
  await searchLibrary("river");
  await settle();
  expect(status()).toBe("2 essays");
  const names = [...target.querySelectorAll(".name")].map((e) =>
    e.textContent!.trim(),
  );
  expect(names).toEqual(["First", "Untitled"]);
  const groups = [...target.querySelectorAll(".group")].map((e) =>
    e.textContent!.trim(),
  );
  expect(groups).toEqual(["Drafts", "Top level"]);
  expect(places()).toHaveLength(3);
  expect(places()[0].querySelector(".label")!.textContent).toBe("Title");
  expect(places()[0].querySelector(".snippet")!.textContent!.trim()).toBe(
    "on the river of it",
  );
  expect(places()[0].querySelector("mark")!.textContent).toBe("river");
  expect(target.textContent).toContain("2 more places");
});

it("cuts a long start of a snippet, so the match shows", async () => {
  await searchLibrary("river");
  await settle();
  const text = places()[2].querySelector(".snippet")!.textContent!.trim();
  expect(text).toBe("…sentence before the river of it");
});

it("moves through the places with the arrows, and opens one", async () => {
  await searchLibrary("river");
  await settle();
  await press(field(), "ArrowDown");
  expect(document.activeElement).toBe(places()[0]);
  await press(places()[0], "ArrowDown");
  await press(places()[1], "ArrowDown");
  await press(places()[2], "ArrowDown");
  expect(document.activeElement).toBe(places()[2]);
  // `Enter` on a button makes a click.
  places()[2].click();
  flushSync();
  expect(opened).toEqual(["2 setAside"]);
  expect(places()[2].getAttribute("aria-current")).toBe("true");
  await press(places()[2], "ArrowUp");
  await press(places()[1], "ArrowUp");
  await press(places()[0], "ArrowUp");
  expect(document.activeElement).toBe(field());
});

it("clears the text with the first Escape, and closes with the second", async () => {
  field().value = "river";
  field().dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
  expect(places()).toHaveLength(3);
  await press(field(), "Escape");
  expect(get(query)).toBe("");
  expect(places()).toHaveLength(0);
  expect(closed).toBe(0);
  await press(field(), "Escape");
  expect(closed).toBe(1);
});

it("shows the empty state of no result, which clears the search", async () => {
  fake.answer = { results: [], total: 0 };
  await searchLibrary("zzz");
  await settle();
  expect(target.textContent).toContain("No essays found");
  expect(status()).toBe("");
  target.querySelector<HTMLElement>(".action button")!.click();
  await settle();
  expect(get(query)).toBe("");
  expect(document.activeElement).toBe(field());
});

it("tells that the results are cut", async () => {
  fake.answer = { results: two.results, total: 534 };
  await searchLibrary("river");
  await settle();
  expect(status()).toBe("2 of 534 essays. Add a word to narrow the search.");
});

it("tells that the search is preparing only when the first answer is late", async () => {
  vi.useFakeTimers();
  fake.hold = true;
  void searchLibrary("river");
  await vi.advanceTimersByTimeAsync(0);
  flushSync();
  expect(status()).toBe("");
  await vi.advanceTimersByTimeAsync(300);
  flushSync();
  expect(status()).toBe("Preparing search…");
  vi.useRealTimers();
});
