import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab, wait } from "./helpers.ts";

export function describeHoverCard(mount: Mount) {
  describe("HoverCard", () => {
    const owner = () => page.getByRole("button", { name: "Owner" });
    const profile = () => page.getByRole("link", { name: "View profile" });
    const activity = () => page.getByRole("link", { name: "View activity" });

    /** Onto the card's trigger with the keyboard, from the control before it. */
    async function tabToOwner() {
      await tab();
      await expect.element(page.getByRole("button", { name: "Previous action" })).toHaveFocus();
      await tab();
      await expect.element(owner()).toHaveFocus();
      await expect.element(profile()).toBeVisible();
      // The card listens for the focus leaving it from the frame after the one it opens in. Keys
      // pressed by a test can go through the whole card before that, which no hand does.
      await wait(50);
    }

    test("keeps interactive content open across the trigger and surface", async () => {
      await mount("hover-card");
      await owner().hover();
      await expect.element(profile()).toBeVisible();
      await profile().hover();
      await expect.element(page.getByText("F2")).toBeVisible();
      await page.getByRole("button", { name: "Next action" }).hover();
      await expect.element(profile()).not.toBeInTheDocument();
    });

    test("the trigger points at its card only while there is one", async () => {
      await mount("hover-card");
      await expect.element(owner()).toBeVisible();
      expect(owner().element().hasAttribute("aria-controls")).toBe(false);
      await owner().hover();
      await expect.element(profile()).toBeVisible();
      const card = document.getElementById(owner().element().getAttribute("aria-controls") ?? "");
      expect(card?.contains(profile().element())).toBe(true);
      // Off the trigger again, where the pointer would hold open the card of the next check.
      await page.getByRole("button", { name: "Next action" }).hover();
      await expect.element(profile()).not.toBeInTheDocument();
      expect(owner().element().hasAttribute("aria-controls")).toBe(false);
    });

    test("keyboard focus reaches the action and returns on Escape", async () => {
      await mount("hover-card");
      await tabToOwner();
      await tab();
      await expect.element(profile()).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(profile()).not.toBeInTheDocument();
      await expect.element(owner()).toHaveFocus();
    });

    test("in the keyboard's order the card comes right after its trigger", async () => {
      await mount("hover-card");
      const next = page.getByRole("button", { name: "Next action" });
      await tabToOwner();
      await tab();
      await expect.element(profile()).toHaveFocus();
      await tab();
      await expect.element(activity()).toHaveFocus();
      // From the card's last control to the one after the trigger, not out of the document,
      // where the card is drawn last. The card closes as the focus leaves it.
      await tab();
      await expect.element(next).toHaveFocus();
      await expect.element(profile()).not.toBeInTheDocument();
      await tab({ shift: true });
      await expect.element(owner()).toHaveFocus();
      await expect.element(profile()).toBeVisible();
      await tab();
      await expect.element(profile()).toHaveFocus();
      // From the card's first control back to the trigger, not to the page's last control. The
      // card stays, as it does while the focus is on its trigger.
      await tab({ shift: true });
      await expect.element(owner()).toHaveFocus();
      await expect.element(profile()).toBeVisible();
    });

    test("closes when the focus leaves its trigger for another control", async () => {
      await mount("hover-card");
      await tabToOwner();
      await tab({ shift: true });
      await expect.element(page.getByRole("button", { name: "Previous action" })).toHaveFocus();
      await expect.element(profile()).not.toBeInTheDocument();
    });

    test("opens for the keyboard's focus, not for focus a press or the window gives back", async () => {
      await mount("hover-card");
      // A press elsewhere, and then the focus a script moves to the trigger, as a dialog does
      // when a press on its backdrop closes it.
      await page.getByRole("button", { name: "Next action" }).click();
      owner().element().focus();
      await expect.element(owner()).toHaveFocus();
      await wait(100);
      await expect.element(profile()).not.toBeInTheDocument();
      // The window losing the focus and getting it back, which puts the focus where it was
      // with no key pressed. A frame of its own has a `focus` that the page's scripts have not
      // wrapped, so the focus it gives looks like the browser's own.
      await userEvent.keyboard("{Escape}");
      owner().element().blur();
      window.dispatchEvent(new Event("blur"));
      const frame = document.body.appendChild(document.createElement("iframe"));
      const realm = frame.contentWindow as (Window & typeof globalThis) | null;
      realm?.HTMLElement.prototype.focus.call(owner().element());
      frame.remove();
      await expect.element(owner()).toHaveFocus();
      await wait(100);
      await expect.element(profile()).not.toBeInTheDocument();
    });

    test("its owner opens and closes it, and is told once of each change it asks for", async () => {
      await mount("hover-card");
      const told = async (text: string) => {
        await expect.element(page.getByText(text)).toBeVisible();
      };
      const card = page.getByText("Reviews on Fridays.");
      await told("Reviewer hidden, told 0 times.");
      await page.getByRole("button", { name: "Reviewer" }).hover();
      await expect.element(card).toBeVisible();
      await told("Reviewer shown, told 1 times.");
      await page.getByRole("button", { name: "Previous action" }).hover();
      await expect.element(card).not.toBeInTheDocument();
      await told("Reviewer hidden, told 2 times.");
      // Opened by its owner, with nothing pointing at its trigger.
      await page.getByRole("button", { name: "Show the reviewer" }).click();
      await expect.element(card).toBeVisible();
      await told("Reviewer shown, told 2 times.");
      await userEvent.keyboard("{Escape}");
      await expect.element(card).not.toBeInTheDocument();
      await told("Reviewer hidden, told 3 times.");
      // One its owner keeps shut asks to open and stays shut.
      await page.getByRole("button", { name: "Kept shut" }).hover();
      await wait(100);
      await expect.element(page.getByText("Never shown.")).not.toBeInTheDocument();
    });

    // behavior: HoverCard.opensFromLink
    test("a link opens it, for the pointer and the keyboard, and stays a link", async () => {
      await mount("hover-card");
      const mention = page.getByRole("link", { name: "@ada" });
      const follow = page.getByRole("link", { name: "Follow Ada" });
      await expect.element(mention).toHaveAttribute("href", "#ada");
      await mention.hover();
      await expect.element(follow).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(follow).not.toBeInTheDocument();
      page.getByRole("button", { name: "Kept shut" }).element().focus();
      await tab();
      await expect.element(mention).toHaveFocus();
      await expect.element(follow).toBeVisible();
      await wait(50);
      await tab();
      await expect.element(follow).toHaveFocus();
    });
  });
}
