// The status bar step button (006 contracts/screens.md "Layout", FR-010).
import { flushSync, mount, unmount } from "svelte";
import { get } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../../i18n";
import { guide } from "../../stores/guide";
import { methodPane } from "../../stores/ui";
import StatusStepButton from "./StatusStepButton.svelte";

vi.mock("../../stores/guide", async () => {
  const { writable } = await import("svelte/store");
  return { guide: writable(null) };
});

let component: Record<string, unknown> | undefined;

function show(state: Record<string, unknown> | null): void {
  guide.set(state as never);
  component = mount(StatusStepButton, { target: document.body });
  flushSync();
}

beforeEach(() => methodPane.set({ open: false, tab: "outline" }));

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = "";
  setLanguage("en");
});

const button = () => document.querySelector("button");
const click = () => {
  button()!.click();
  flushSync();
};
const on = { enabled: true, currentStep: 4, finishedAt: null };

describe("status bar step button", () => {
  it.each([null, { ...on, enabled: false }])(
    "does not show with the guide %j",
    (state) => {
      show(state);
      expect(button()).toBeNull();
    },
  );

  it("names the current step, with its keys", () => {
    show(on);
    expect(button()!.textContent!.trim()).toBe("Step 4 of 9: Outline");
    expect(button()!.getAttribute("aria-keyshortcuts")).toBe("Control+4");
  });

  it("shows Finished for a finished essay, in the interface language", () => {
    show({ ...on, finishedAt: 5 });
    expect(button()!.textContent!.trim()).toBe("Finished");
    setLanguage("ar");
    flushSync();
    expect(button()!.textContent!.trim()).toBe("مكتمل");
  });

  it("shows and hides the Guide tab", () => {
    show(on);
    click();
    expect(get(methodPane)).toEqual({ open: true, tab: "guide" });
    expect(button()!.getAttribute("aria-expanded")).toBe("true");
    click();
    expect(get(methodPane).open).toBe(false);
    methodPane.set({ open: true, tab: "notes" });
    click();
    expect(get(methodPane)).toEqual({ open: true, tab: "guide" });
  });

  it("shows a sample in place of the open guide, for the gallery", () => {
    guide.set(null);
    component = mount(StatusStepButton, {
      target: document.body,
      props: { sample: on as never },
    });
    flushSync();
    expect(button()!.textContent!.trim()).toBe("Step 4 of 9: Outline");
  });
});
