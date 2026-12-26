// The offer of the guide for a new essay (FR-002, research R15).
import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { translate } from "../../i18n";
import OfferBanner from "./OfferBanner.svelte";

let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = "";
});

describe("offer banner", () => {
  it("asks the writer, with Turn on guide and a close button", () => {
    const actions = { onturnon: vi.fn(), onclose: vi.fn() };
    component = mount(OfferBanner, { target: document.body, props: actions });
    flushSync();
    expect(document.querySelector('[role="status"] p')!.textContent).toBe(
      "Use the step-by-step guide for this essay?",
    );
    const buttons = [...document.querySelectorAll("button")];
    buttons.find((b) => b.textContent!.trim() === "Turn on guide")!.click();
    expect(actions.onturnon).toHaveBeenCalledOnce();
    document
      .querySelector<HTMLButtonElement>(
        `button[aria-label="${translate("banner.dismiss")}"]`,
      )!
      .click();
    expect(actions.onclose).toHaveBeenCalledOnce();
  });
});
