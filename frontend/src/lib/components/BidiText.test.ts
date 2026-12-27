import { flushSync, mount, unmount } from "svelte";
import { expect, it } from "vitest";
import BidiText from "./BidiText.svelte";

it("isolates a quote and a foreign run, and adds no characters", () => {
  const target = document.createElement("div");
  const text = "قال «Hello world» ثم C سكت.";
  const view = mount(BidiText, { target, props: { text, lang: "ar" } });
  flushSync();
  expect(target.textContent).toBe(text);
  const isolated = [...target.querySelectorAll("bdi")].map((e) => [
    e.dir,
    e.textContent,
  ]);
  expect(isolated).toContainEqual(["ltr", "Hello world"]);
  expect(isolated).toContainEqual(["ltr", "C"]);
  unmount(view);
});

it("puts a box around each word of a run in a clamped text, and keeps the text", () => {
  const target = document.createElement("div");
  const text = "قال «Hello world» ثم سكت.";
  const view = mount(BidiText, {
    target,
    props: { text, lang: "ar", clamped: true },
  });
  flushSync();
  expect(target.textContent).toBe(text);
  const words = [...target.querySelectorAll(".word")].map((e) => e.textContent);
  expect(words).toContain("Hello");
  expect(words).toContain("world");
  unmount(view);
});

it("marks a range, also across the edge of a run", () => {
  const target = document.createElement("div");
  const text = "قال «Hello world» ثم سكت.";
  const from = text.indexOf("قال");
  const to = text.indexOf("llo");
  const view = mount(BidiText, {
    target,
    props: { text, lang: "ar", mark: { from, to } },
  });
  flushSync();
  expect(target.textContent).toBe(text);
  const marked = [...target.querySelectorAll("mark")].map((e) => e.textContent);
  expect(marked.join("")).toBe(text.slice(from, to));
  unmount(view);
});
