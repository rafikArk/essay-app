// The step list of the Guide tab (006 contracts/screens.md "Guide tab content", FR-012, FR-037).
import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../../i18n";
import StepList from "./StepList.svelte";

let component: Record<string, unknown> | undefined;
const onopen = vi.fn();

function show(props: Partial<Record<string, unknown>> = {}): void {
  component = mount(StepList, {
    target: document.body,
    props: {
      states: "dsnnnnnnn",
      current: 3,
      // Step 1 is done and not met. Step 4 is not started and met.
      met: [false, true, false, true, false, null, null, false, false],
      onopen,
      ...props,
    },
  });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = "";
  onopen.mockReset();
  setLanguage("en");
});

const rows = () => [
  ...document.querySelectorAll<HTMLButtonElement>("ol li button"),
];
const names = () => rows().map((row) => row.getAttribute("aria-label"));

function press(row: number, key: string): void {
  rows()[row].dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
  flushSync();
}

describe("step list", () => {
  it("shows nine rows with the state and the condition in the names", () => {
    show();
    expect(names()).toHaveLength(9);
    expect(names().slice(0, 4)).toEqual([
      "1. Topic, Done, No longer met",
      "2. Length, Skipped",
      "3. Reading list, Not started",
      "4. Outline, Not started, Met",
    ]);
    expect(rows()[0].textContent).toContain("No longer met");
    expect(rows()[3].textContent).toContain("Met");
    // A skipped step shows no condition.
    expect(rows()[1].textContent).not.toContain("Met");
  });

  it("marks done and skipped rows with an icon, and the current row", () => {
    show();
    expect(
      rows()
        .map((row) => row.querySelectorAll("svg").length)
        .slice(0, 3),
    ).toEqual([1, 1, 0]);
    expect(rows().map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(rows().map((row) => row.tabIndex)).toEqual([
      -1, -1, 0, -1, -1, -1, -1, -1, -1,
    ]);
  });

  it("moves the focus with the arrows and stops at the ends", () => {
    show();
    rows()[2].focus();
    press(2, "ArrowDown");
    expect(document.activeElement).toBe(rows()[3]);
    expect(rows()[3].tabIndex).toBe(0);
    press(3, "ArrowUp");
    press(2, "ArrowUp");
    press(1, "ArrowUp");
    press(0, "ArrowUp");
    expect(document.activeElement).toBe(rows()[0]);
    expect(onopen).not.toHaveBeenCalled();
  });

  it("opens a step with Enter or a click", () => {
    show();
    press(4, "Enter");
    rows()[7].click();
    expect(onopen.mock.calls).toEqual([[5], [8]]);
  });

  it("opens no step when the writer cannot change the guide", () => {
    show({ readOnly: true });
    press(4, "Enter");
    rows()[7].click();
    expect(rows()[7].getAttribute("aria-disabled")).toBe("true");
    expect(onopen).not.toHaveBeenCalled();
  });

  it("uses the interface language", () => {
    setLanguage("ar");
    show();
    expect(names()[0]).toBe("1. الموضوع, تمت, لم يعد متحققًا");
  });
});
